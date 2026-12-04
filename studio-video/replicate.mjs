// Lance un plan sur Replicate avec un plafond de budget. Sans --run, rien n'est envoyé : le script affiche la requête et le coût.
//
//   node studio-video/replicate.mjs --verifier         (gratuit : jeton, réseau, modèles et champs d'entrée)
//   node studio-video/replicate.mjs --plan studio-video/plans/p1-marche-contre-suivi.json --etape image --modele flux-2-pro
//   node studio-video/replicate.mjs --plan ... --etape video --modele kling-flash --image <url ou fichier> --variantes 2 --run
//   node studio-video/replicate.mjs --budget 25        (fixe le budget total en USD, une fois)
//   node studio-video/replicate.mjs --bilan            (dépensé, reste, par plan et par modèle)
//
// Réseau : derrière un proxy (variable HTTPS_PROXY), lancer avec NODE_USE_ENV_PROXY=1 (Node >= 22.21).
// Hôtes utilisés : api.replicate.com (API, téléversement des images) et replicate.delivery (fichiers produits).
// Jeton : variable REPLICATE_API_TOKEN, ou secret réseau de l'environnement (le proxy l'ajoute lui-même à chaque requête).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { construire, lirePlan } from "./plan-vers-prompt.mjs";

const ICI = dirname(fileURLToPath(import.meta.url));
const REGISTRE = join(ICI, "depenses.json");
const API = "https://api.replicate.com/v1";
const SORTIES = "https://replicate.delivery/";
const DATA_URL_MAX = 256 * 1024; // au-delà, l'image passe par l'API Files de Replicate

function args(argv) {
  const a = { variantes: 1 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, "");
    if (["run", "bilan", "verifier"].includes(k)) a[k] = true;
    else a[k] = argv[++i];
  }
  a.variantes = Number(a.variantes);
  return a;
}

const lireRegistre = () => (existsSync(REGISTRE) ? JSON.parse(readFileSync(REGISTRE, "utf8")) : { budget_usd: null, lignes: [] });
const ecrireRegistre = (r) => writeFileSync(REGISTRE, JSON.stringify(r, null, 2) + "\n");
const arrondi = (n) => Math.round(n * 1000) / 1000;
const lireModeles = () => JSON.parse(readFileSync(join(ICI, "modeles.json"), "utf8"));
// Une ligne lancée compte comme dépensée tant qu'elle n'a pas échoué avant l'envoi : en cas de doute, on suppose que Replicate a facturé.
const depense = (r) => arrondi(r.lignes.filter((l) => l.statut !== "echec_avant_envoi").reduce((s, l) => s + l.cout_estime_usd, 0));
const proxy = () => process.env.HTTPS_PROXY || process.env.https_proxy;

function bilan(r) {
  const comptees = r.lignes.filter((l) => l.statut !== "echec_avant_envoi");
  const par = (cle) => comptees.reduce((m, l) => ((m[l[cle]] = arrondi((m[l[cle]] ?? 0) + l.cout_estime_usd)), m), {});
  const d = depense(r);
  console.log(JSON.stringify({ budget_usd: r.budget_usd, depense_usd: d, reste_usd: r.budget_usd == null ? null : arrondi(r.budget_usd - d), par_plan: par("plan"), par_modele: par("modele"), appels: comptees.length }, null, 2));
}

function remplir(modele, valeurs) {
  const entree = {};
  for (const [champ, v] of Object.entries(modele.entree)) {
    if (typeof v !== "string" || !/^\{\w+\}$/.test(v)) { entree[champ] = v; continue; }
    const cle = v.slice(1, -1);
    if (valeurs[cle] == null) throw new Error(`Le champ « ${champ} » demande {${cle}} : valeur absente (option --${cle} ?)`);
    entree[champ] = valeurs[cle];
  }
  return entree;
}

function jeton() {
  if (process.env.REPLICATE_API_TOKEN) return process.env.REPLICATE_API_TOKEN;
  // Secret réseau : le proxy remplace cette valeur par le vrai jeton. Sans proxy, il n'y a pas de jeton.
  if (proxy()) return "injecte-par-le-proxy";
  throw new Error("Pas de jeton : définissez REPLICATE_API_TOKEN, ou enregistrez le jeton comme secret réseau de l'environnement.");
}

function avertirProxy() {
  if (proxy() && process.env.NODE_USE_ENV_PROXY !== "1") {
    throw new Error("Un proxy HTTPS est défini, mais Node ne l'utilise pas : relancez avec NODE_USE_ENV_PROXY=1.");
  }
}

async function appeler(chemin, options = {}) {
  const json = typeof options.body === "string";
  const url = chemin.startsWith("http") ? chemin : API + chemin;
  let rep;
  try {
    rep = await fetch(url, {
      ...options,
      headers: { Authorization: `Bearer ${jeton()}`, ...(json ? { "Content-Type": "application/json" } : {}), ...(options.headers ?? {}) },
    });
  } catch (e) {
    // fetch échoue sans réponse HTTP : hôte refusé par le proxy, DNS ou coupure réseau.
    throw new Error(`${new URL(url).host} injoignable (refus du proxy ou réseau) : ${e.cause?.message ?? e.message}`);
  }
  const corps = await rep.json().catch(() => ({}));
  if (!rep.ok) throw new Error(`Replicate ${rep.status} : ${corps.detail ?? JSON.stringify(corps)}`);
  return corps;
}

// Un hôte est joignable s'il répond, quel que soit le code HTTP. Un refus du proxy fait échouer fetch.
async function joignable(url) {
  try {
    const rep = await fetch(url, { method: "HEAD" });
    return `HTTP ${rep.status}`;
  } catch {
    return null;
  }
}

const typeImage = (f) => `image/${extname(f).slice(1).toLowerCase().replace("jpg", "jpeg")}`;

// Image de départ : une URL passe telle quelle ; un petit fichier part en data URL ;
// un grand fichier est téléversé par l'API Files de Replicate, au moment de l'envoi seulement.
async function imageEnEntree(source, envoyer) {
  if (!source) return null;
  if (/^https?:\/\//.test(source) || source.startsWith("data:")) return source;
  const octets = readFileSync(source);
  if (octets.length <= DATA_URL_MAX) return `data:${typeImage(source)};base64,${octets.toString("base64")}`;
  if (!envoyer) return `(fichier ${basename(source)}, ${Math.round(octets.length / 1024)} Ko : téléversé à l'envoi)`;
  const form = new FormData();
  form.append("content", new Blob([octets], { type: typeImage(source) }), basename(source));
  const f = await appeler("/files", { method: "POST", body: form });
  return f.urls.get;
}

async function attendre(prediction) {
  const fin = Date.now() + 15 * 60 * 1000;
  let p = prediction;
  while (!["succeeded", "failed", "canceled"].includes(p.status)) {
    if (Date.now() > fin) throw new Error(`Délai dépassé pour ${p.id}`);
    await new Promise((ok) => setTimeout(ok, 5000));
    p = await appeler(p.urls.get);
    process.stdout.write(`  ${p.id} : ${p.status}\n`);
  }
  return p;
}

async function telecharger(url, fichier) {
  const rep = await fetch(url);
  if (!rep.ok) throw new Error(`Téléchargement ${rep.status} : ${url}`);
  mkdirSync(dirname(fichier), { recursive: true });
  writeFileSync(fichier, Buffer.from(await rep.arrayBuffer()));
}

// Replicate décrit souvent une liste de valeurs par une référence : allOf: [{ $ref: "#/components/schemas/aspect_ratio" }].
function resoudre(schemas, p) {
  const ref = p.$ref ?? p.allOf?.[0]?.$ref;
  return ref ? { ...schemas[ref.split("/").pop()], ...p } : p;
}

function controlerValeur(p, v) {
  if (p.enum && !p.enum.includes(v)) return `valeur ${JSON.stringify(v)} refusée (valeurs permises : ${p.enum.join(", ")})`;
  if (typeof v === "number" && ((p.minimum != null && v < p.minimum) || (p.maximum != null && v > p.maximum))) {
    return `valeur ${v} hors de la plage ${p.minimum ?? "…"}–${p.maximum ?? "…"}`;
  }
  if (p.type === "integer" && typeof v !== "number") return `valeur ${JSON.stringify(v)} : un entier est attendu`;
  return null;
}

// Contrôle gratuit (aucune prédiction) : jeton, hôte des fichiers produits, existence des modèles, noms et valeurs des champs.
async function verifier() {
  avertirProxy();
  let ok = true;
  console.log("1. Jeton et compte");
  try {
    const compte = await appeler("/account");
    console.log(`   OK : compte « ${compte.username} » (${compte.type})`);
  } catch (e) {
    console.log(`   ÉCHEC : ${e.message}`);
    console.log("   Sans jeton valide, rien d'autre ne peut être vérifié.");
    process.exitCode = 1;
    return;
  }
  console.log("2. Hôte des fichiers produits");
  const j = await joignable(SORTIES);
  if (j) console.log(`   OK : replicate.delivery répond (${j})`);
  else {
    ok = false;
    console.log("   BLOQUÉ : replicate.delivery. Les fichiers produits ne pourraient pas être téléchargés. Ajoutez cet hôte au réseau de l'environnement.");
  }
  console.log("3. Modèles et champs d'entrée");
  const modeles = lireModeles();
  for (const [etape, liste] of Object.entries(modeles)) {
    if (etape.startsWith("_")) continue;
    for (const [nom, m] of Object.entries(liste)) {
      let info;
      try {
        info = await appeler(`/models/${m.slug}`);
      } catch (e) {
        ok = false;
        console.log(`   ABSENT      ${etape}/${nom} (${m.slug}) : ${e.message}`);
        continue;
      }
      const schemas = info.latest_version?.openapi_schema?.components?.schemas ?? {};
      const props = schemas.Input?.properties ?? {};
      const requis = schemas.Input?.required ?? [];
      const pbs = [];
      for (const [champ, v] of Object.entries(m.entree)) {
        if (!props[champ]) { pbs.push(`champ inconnu « ${champ} »`); continue; }
        const p = resoudre(schemas, props[champ]);
        const valeurs = v === "{duree}" ? (m.durees ?? []) : v === "{ratio}" ? ["9:16"] : (typeof v === "string" && /^\{\w+\}$/.test(v)) ? [] : [v];
        for (const x of valeurs) {
          const err = controlerValeur(p, x);
          if (err) pbs.push(`${champ} : ${err}`);
        }
      }
      for (const r of requis) if (!(r in m.entree)) pbs.push(`champ obligatoire absent : « ${r} »`);
      if (pbs.length) ok = false;
      console.log(`   ${pbs.length ? "À CORRIGER " : "OK         "} ${etape}/${nom} (${m.slug}, version ${info.latest_version?.id?.slice(0, 8) ?? "?"})`);
      for (const x of pbs) console.log(`      - ${x}`);
      if (pbs.length) console.log(`      champs du modèle : ${Object.keys(props).join(", ")}`);
      if (props.negative_prompt && !("negative_prompt" in m.entree)) console.log("      note : le modèle accepte negative_prompt (mieux que le négatif dans le prompt)");
      console.log(`      prix : ${m.prix_usd ?? "?"} USD / ${m.unite} : ${m.verifie ? "vérifié" : "NON vérifié"} (${m.prix_source})`);
    }
  }
  console.log("4. Prix : l'API ne les donne pas. Confirmez-les sur la page de chaque modèle, puis mettez verifie: true dans modeles.json.");
  console.log(ok ? "Bilan : API correcte. Il reste à confirmer les prix." : "Bilan : des points sont à corriger (voir ci-dessus).");
  if (!ok) process.exitCode = 1;
}

async function main() {
  const a = args(process.argv.slice(2));
  if (a.verifier) return verifier();
  const r = lireRegistre();

  if (a.budget != null) {
    r.budget_usd = Number(a.budget);
    ecrireRegistre(r);
    console.log(`Budget fixé : ${r.budget_usd} USD.`);
    return bilan(r);
  }
  if (a.bilan) return bilan(r);
  if (!a.plan || !a.etape || !a.modele) throw new Error("Options requises : --plan, --etape (image|video), --modele");
  if (!(a.variantes >= 1)) throw new Error("--variantes doit être un entier >= 1");

  const modeles = lireModeles();
  const modele = modeles[a.etape]?.[a.modele];
  if (!modele) throw new Error(`Modèle « ${a.modele} » inconnu pour l'étape « ${a.etape} ».`);

  const plan = lirePlan(a.plan);
  const voulue = plan.format?.duree_s;
  let duree = voulue;
  if (modele.durees && !modele.durees.includes(duree)) {
    duree = modele.durees.find((d) => d >= duree) ?? modele.durees.at(-1);
    console.warn(`Durée ${voulue} s non acceptée par ${a.modele} : ${duree} s utilisée.`);
  }
  const p = construire(plan, { duree_s: duree });
  const prompt0 = a.etape === "image" ? p.image : p.video;
  const prompt = modele.negatif_dans_prompt ? `${prompt0} Avoid: ${p.negatif}.` : prompt0;
  const valeurs = { prompt, negatif: p.negatif, duree, ratio: p.ratio };

  const prixConnu = typeof modele.prix_usd === "number";
  const coutUnitaire = prixConnu ? (modele.unite === "seconde" ? modele.prix_usd * duree : modele.prix_usd) : NaN;
  const estime = arrondi(coutUnitaire * a.variantes);
  const d = depense(r);
  console.log(`Plan ${p.id} · ${a.etape} · ${a.modele} (${modele.slug}) · ${a.variantes} variante(s) · coût estimé ${prixConnu ? estime + " USD" : "inconnu"}${modele.verifie ? "" : " (prix NON vérifié)"}`);
  console.log(`Budget : ${r.budget_usd ?? "non fixé"} USD · déjà dépensé : ${d} USD`);

  if (!a.run) {
    const apercu = remplir(modele, { ...valeurs, image: await imageEnEntree(a.image, false) });
    for (const k of Object.keys(apercu)) if (typeof apercu[k] === "string" && apercu[k].startsWith("data:")) apercu[k] = apercu[k].slice(0, 40) + "…";
    console.log("Essai à blanc (ajoutez --run pour envoyer). Entrée :\n" + JSON.stringify(apercu, null, 2));
    return;
  }

  // Garde-fous : rien ne part sans budget, sans prix vérifié, au-delà du plafond, ou si le fichier produit ne pourrait pas être téléchargé.
  if (r.budget_usd == null) throw new Error("Budget non fixé. Lancez d'abord : --budget <USD>");
  if (!prixConnu || !modele.verifie) throw new Error(`Prix de « ${a.modele} » non vérifié. Vérifiez la page du modèle, corrigez prix_usd, puis mettez verifie: true dans modeles.json.`);
  if (d + estime > r.budget_usd) throw new Error(`Refusé : ${d} + ${estime} > budget ${r.budget_usd} USD.`);
  avertirProxy();
  if (!(await joignable(SORTIES))) throw new Error("replicate.delivery est bloqué : le fichier produit ne pourrait pas être téléchargé. Rien n'est envoyé.");
  const entree = remplir(modele, { ...valeurs, image: await imageEnEntree(a.image, true) });

  for (let v = 1; v <= a.variantes; v++) {
    const ligne = { date: new Date().toISOString(), plan: p.id, etape: a.etape, modele: a.modele, slug: modele.slug, variante: v, duree_s: modele.unite === "seconde" ? duree : null, cout_estime_usd: arrondi(coutUnitaire), statut: "lance", prediction_id: null, url_sortie: null, sortie: null };
    r.lignes.push(ligne);
    ecrireRegistre(r);
    try {
      let cree;
      try {
        cree = await appeler(`/models/${modele.slug}/predictions`, { method: "POST", body: JSON.stringify({ input: entree }) });
      } catch (e) {
        ligne.statut = "echec_avant_envoi";
        throw e;
      }
      ligne.prediction_id = cree.id;
      ecrireRegistre(r);
      const fin = await attendre(cree);
      ligne.statut = fin.status;
      const url = Array.isArray(fin.output) ? fin.output[0] : fin.output;
      if (fin.status === "succeeded" && url) {
        ligne.url_sortie = url; // gardée : si le téléchargement échoue, le fichier reste récupérable
        ecrireRegistre(r);
        const ext = extname(new URL(url).pathname) || (a.etape === "video" ? ".mp4" : ".png");
        const fichier = join(ICI, "sorties", p.id, `${a.etape}-${a.modele}-v${v}-${cree.id}${ext}`);
        await telecharger(url, fichier);
        ligne.sortie = fichier.replace(ICI + "/", "");
        console.log(`  → ${ligne.sortie}`);
      } else {
        console.warn(`  échec : ${fin.error ?? fin.status}`);
      }
    } catch (e) {
      if (ligne.statut === "lance") ligne.statut = "erreur";
      console.error(`  ${e.message}`);
    } finally {
      ecrireRegistre(r);
    }
  }
  bilan(r);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
