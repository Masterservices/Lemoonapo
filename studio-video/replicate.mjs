// Lance un plan sur Replicate avec un plafond de budget. Sans --run, rien n'est envoyé : le script affiche la requête et le coût.
//
//   node studio-video/replicate.mjs --plan studio-video/plans/p1-marche-contre-suivi.json --etape image --modele flux-pro
//   node studio-video/replicate.mjs --plan ... --etape video --modele kling-std --image <url ou fichier> --variantes 2 --run
//   node studio-video/replicate.mjs --budget 25        (fixe le budget total en USD, une fois)
//   node studio-video/replicate.mjs --bilan            (dépensé, reste, par plan et par modèle)
//
// Réseau : derrière un proxy, lancer avec NODE_USE_ENV_PROXY=1 (Node >= 22.21).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { construire, lirePlan } from "./plan-vers-prompt.mjs";

const ICI = dirname(fileURLToPath(import.meta.url));
const REGISTRE = join(ICI, "depenses.json");
const API = "https://api.replicate.com/v1";

function args(argv) {
  const a = { variantes: 1 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, "");
    if (["run", "bilan"].includes(k)) a[k] = true;
    else a[k] = argv[++i];
  }
  a.variantes = Number(a.variantes);
  return a;
}

const lireRegistre = () => (existsSync(REGISTRE) ? JSON.parse(readFileSync(REGISTRE, "utf8")) : { budget_usd: null, lignes: [] });
const ecrireRegistre = (r) => writeFileSync(REGISTRE, JSON.stringify(r, null, 2) + "\n");
const arrondi = (n) => Math.round(n * 1000) / 1000;
// Une ligne lancée compte comme dépensée tant qu'elle n'a pas échoué avant l'envoi : en cas de doute, on suppose que Replicate a facturé.
const depense = (r) => arrondi(r.lignes.filter((l) => l.statut !== "echec_avant_envoi").reduce((s, l) => s + l.cout_estime_usd, 0));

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

function imageEnEntree(source) {
  if (!source) return null;
  if (/^https?:\/\//.test(source) || source.startsWith("data:")) return source;
  const ext = extname(source).slice(1).toLowerCase().replace("jpg", "jpeg");
  return `data:image/${ext};base64,${readFileSync(source).toString("base64")}`;
}

async function appeler(chemin, options = {}) {
  const jeton = process.env.REPLICATE_API_TOKEN;
  if (!jeton) throw new Error("REPLICATE_API_TOKEN absent.");
  const rep = await fetch(chemin.startsWith("http") ? chemin : API + chemin, {
    ...options,
    headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json", ...(options.headers ?? {}) },
  });
  const corps = await rep.json().catch(() => ({}));
  if (!rep.ok) throw new Error(`Replicate ${rep.status} : ${corps.detail ?? JSON.stringify(corps)}`);
  return corps;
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

async function main() {
  const a = args(process.argv.slice(2));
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

  const modeles = JSON.parse(readFileSync(join(ICI, "modeles.json"), "utf8"));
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
  const entree = remplir(modele, { prompt, negatif: p.negatif, image: imageEnEntree(a.image), duree, ratio: p.ratio });

  const coutUnitaire = modele.unite === "seconde" ? modele.prix_usd * duree : modele.prix_usd;
  const estime = arrondi(coutUnitaire * a.variantes);
  const d = depense(r);
  console.log(`Plan ${p.id} · ${a.etape} · ${a.modele} (${modele.slug}) · ${a.variantes} variante(s) · coût estimé ${estime} USD${modele.verifie ? "" : " (prix NON vérifié)"}`);
  console.log(`Budget : ${r.budget_usd ?? "non fixé"} USD · déjà dépensé : ${d} USD`);

  if (!a.run) {
    const apercu = { ...entree };
    for (const k of Object.keys(apercu)) if (typeof apercu[k] === "string" && apercu[k].startsWith("data:")) apercu[k] = apercu[k].slice(0, 40) + "…";
    console.log("Essai à blanc (ajoutez --run pour envoyer). Entrée :\n" + JSON.stringify(apercu, null, 2));
    return;
  }

  // Garde-fous : rien ne part sans budget, sans prix vérifié, ou au-delà du plafond.
  if (r.budget_usd == null) throw new Error("Budget non fixé. Lancez d'abord : --budget <USD>");
  if (!modele.verifie) throw new Error(`Prix de « ${a.modele} » non vérifié. Vérifiez la page du modèle puis mettez verifie: true dans modeles.json.`);
  if (d + estime > r.budget_usd) throw new Error(`Refusé : ${d} + ${estime} > budget ${r.budget_usd} USD.`);

  for (let v = 1; v <= a.variantes; v++) {
    const ligne = { date: new Date().toISOString(), plan: p.id, etape: a.etape, modele: a.modele, slug: modele.slug, variante: v, duree_s: modele.unite === "seconde" ? duree : null, cout_estime_usd: arrondi(coutUnitaire), statut: "lance", prediction_id: null, sortie: null };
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
