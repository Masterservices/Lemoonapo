#!/usr/bin/env node
// Vérification des prix affiliés, pays par pays, sans conversion.
//
// Entrée : un fichier de relevés frais, lus sur la plateforme VUE DEPUIS CHAQUE PAYS
// (Etsy Allemagne pour DE, amazon.fr pour FR…) :
//   [{ "id": "x-chore-olive", "pays": "DE", "devise": "EUR", "montant": 94.9, "date": "2026-12-07" },
//    { "id": "x-club-c", "pays": "FR", "montant": null, "date": "2026-12-07" }]   // null = absent dans ce pays
//
// Règles, pour chaque relevé :
//  1. montant null : l'article est marqué indisponible pour ce pays (pas de prix, pas de bouton).
//  2. Pas de relevé avant pour ce pays : on l'ajoute.
//  3. Même devise, écart > ecartAlerte (10 %) : on met à jour ET on signale à un humain.
//  4. Devise différente de l'ancien relevé : on met à jour ET on signale (la plateforme a changé de devise).
//  5. Sinon : on met à jour le montant et la date.
// Les relevés jamais revus vieillissent : l'app les marque « à vérifier » après 7 jours, puis les masque après 30.
//
// Usage : node scripts/verifier-prix.mjs releves.json [--essai]   (--essai : rapport seul, fichier inchangé)

import { readFileSync, writeFileSync } from "node:fs";

const FICHIER = new URL("../src/data/prix.json", import.meta.url);
const [entree, option] = process.argv.slice(2);
if (!entree) {
  console.error("Usage : node scripts/verifier-prix.mjs releves.json [--essai]");
  process.exit(1);
}

const prix = JSON.parse(readFileSync(FICHIER, "utf8"));
const releves = JSON.parse(readFileSync(entree, "utf8"));
const seuil = prix.regles.ecartAlerte;
const rapport = { ajoutes: [], maj: [], alertes: [], indisponibles: [], inconnus: [] };

for (const r of releves) {
  const a = prix.articles[r.id];
  if (!a) { rapport.inconnus.push(r.id); continue; }
  if (!/^[A-Z]{2}$/.test(r.pays) || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) { rapport.inconnus.push(`${r.id} (${r.pays}) : pays ou date invalide`); continue; }
  a.indisponible = (a.indisponible ?? []).filter((p) => p !== r.pays);

  if (r.montant === null) {
    a.indisponible.push(r.pays);
    delete a.releves[r.pays];
    rapport.indisponibles.push(`${r.id} ${r.pays}`);
  } else {
    const avant = a.releves[r.pays];
    if (!avant) rapport.ajoutes.push(`${r.id} ${r.pays} : ${r.montant} ${r.devise}`);
    else if (avant.devise !== r.devise) rapport.alertes.push(`${r.id} ${r.pays} : devise ${avant.devise} → ${r.devise}`);
    else {
      const ecart = (r.montant - avant.montant) / avant.montant;
      const ligne = `${r.id} ${r.pays} : ${avant.montant} → ${r.montant} ${r.devise} (${(ecart * 100).toFixed(1)} %)`;
      if (Math.abs(ecart) > seuil) rapport.alertes.push(ligne);
      else if (ecart !== 0) rapport.maj.push(ligne);
    }
    a.releves[r.pays] = { devise: r.devise, montant: r.montant, date: r.date };
  }
  if (!a.indisponible.length) delete a.indisponible;
}

const titre = {
  ajoutes: "Ajoutés", maj: "Mis à jour", alertes: "À contrôler par un humain (écart > 10 % ou devise changée)",
  indisponibles: "Indisponibles", inconnus: "Ignorés",
};
for (const [k, lignes] of Object.entries(rapport)) {
  if (!lignes.length) continue;
  console.log(`\n${titre[k]} (${lignes.length})`);
  for (const l of lignes) console.log(`  - ${l}`);
}
if (option === "--essai") console.log("\nEssai : prix.json n'est pas modifié.");
else {
  writeFileSync(FICHIER, JSON.stringify(prix, null, 2) + "\n");
  console.log(`\nprix.json mis à jour (${releves.length} relevés).`);
}
process.exit(rapport.alertes.length ? 2 : 0);
