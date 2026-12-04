// Transforme un plan (5 couches issues des fiches des éditions) en prompts prêts à envoyer.
// Usage : node studio-video/plan-vers-prompt.mjs studio-video/plans/p1-marche-contre-suivi.json
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const COUCHES = ["personnage", "tenue", "mouvement", "camera", "decor"];

// édition:livre:CODE#variante — le livre est obligatoire, car Anima et Cadence ont tous deux des codes D-001.
const REF = /^(libre:[a-z0-9-]+|[a-z]+:[a-z0-9-]+(:[A-Z]{1,3}-\d{3})?(#[a-z-]+)?)$/;

export function verifier(plan) {
  const erreurs = [];
  if (!plan.id) erreurs.push("id manquant");
  if (!plan.format?.ratio) erreurs.push("format.ratio manquant");
  if (!(plan.format?.duree_s > 0)) erreurs.push("format.duree_s doit être > 0");
  for (const c of COUCHES) {
    const couche = plan.couches?.[c];
    if (!couche) { erreurs.push(`couche « ${c} » manquante`); continue; }
    if (!REF.test(couche.ref ?? "")) erreurs.push(`${c}.ref invalide : « ${couche.ref} » (attendu édition:livre:CODE)`);
    if (!couche.prompt?.trim()) erreurs.push(`${c}.prompt vide`);
    if (!Array.isArray(couche.negatif)) erreurs.push(`${c}.negatif doit être une liste`);
  }
  return erreurs;
}

const net = (s) => s.trim().replace(/[.\s]+$/, "");

// options.duree_s : durée imposée par le modèle (ex. 8 s), pour que le prompt dise la vraie durée.
export function construire(plan, options = {}) {
  const erreurs = verifier(plan);
  if (erreurs.length) throw new Error(`Plan « ${plan.id ?? "?"} » invalide :\n- ${erreurs.join("\n- ")}`);
  const k = plan.couches;
  const { ratio } = plan.format;
  const duree_s = options.duree_s ?? plan.format.duree_s;

  // Ordre fixe : qui, quoi porté, quel geste, quelle caméra, où. Le même ordre rend les essais comparables.
  const video = [
    `Vertical ${ratio} video, ${duree_s} seconds, one continuous shot.`,
    `${net(k.personnage.prompt)}.`,
    `Wearing: ${net(k.tenue.prompt)}.`,
    `Motion: ${net(k.mouvement.prompt)}.`,
    `Camera: ${net(k.camera.prompt)}.`,
    `Setting: ${net(k.decor.prompt)}.`,
  ].join(" ");

  // Image clé : la première image de la vidéo, pour les modèles image-vers-vidéo. Pas de mouvement de caméra.
  const image = [
    `Full-body photograph, vertical ${ratio}, the whole body visible from head to shoes.`,
    `${net(k.personnage.prompt)}, standing in the start pose of the motion.`,
    `Wearing: ${net(k.tenue.prompt)}.`,
    `Setting: ${net(k.decor.prompt)}.`,
  ].join(" ");

  const negatif = [...new Set(COUCHES.flatMap((c) => k[c].negatif.map((n) => n.trim().toLowerCase())))].join(", ");
  const refs = Object.fromEntries(COUCHES.map((c) => [c, k[c].ref]));
  return { id: plan.id, ratio, duree_s, video, image, negatif, refs };
}

export function lirePlan(chemin) {
  return JSON.parse(readFileSync(chemin, "utf8"));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const chemin = process.argv[2];
  if (!chemin) { console.error("Usage : node studio-video/plan-vers-prompt.mjs <plan.json>"); process.exit(1); }
  try {
    console.log(JSON.stringify(construire(lirePlan(chemin)), null, 2));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
