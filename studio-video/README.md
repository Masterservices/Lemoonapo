# Studio vidéo Lemoon — méthode « Fiche → Plan → Rendu → Note »

Ce dossier transforme les fiches des éditions en vidéos de mode pour le feed Lemoon.
La même méthode sert à deux tests :

- **Test 1 : motion design 3D réaliste.** Rendu calculé (Blender). Tout est contrôlé.
- **Test 2 : générateur vidéo IA sur Replicate.** Rendu généré, avec un plafond de budget.

Les deux tests partent des **mêmes plans** et reçoivent la **même note**. Vous comparez donc les méthodes, pas les idées.

## 1. Les sources : une couche = une édition

| Couche | Édition | Code des fiches | Exemple |
|---|---|---|---|
| Personnage | Anima, Atelier (bloc « Personnage ») | `D-xxx` (Anima) | `atelier:tenues-urbaines-automne:V-001#personnage` |
| Tenue | Atelier ; contrôle aux articulations : Charnière | `V-xxx` | `atelier:tenues-urbaines-automne:V-001` |
| Mouvement | Cadence (danse), Anima (marche, gestes) | `D-xxx` | `cadence:danse-urbaine:D-001` |
| Caméra | Travelling | `C-001` à `C-040` | `travelling:travellings:C-019` |
| Décor | Horizons (pas de code : chapitre) | — | `horizons:toits-et-terrasses-sous-laverse` |

Attention : Anima et Cadence ont tous les deux une fiche `D-001`. Une référence donne donc toujours **édition:livre:code**. Le script refuse une référence incomplète.

## 2. La méthode en 7 étapes

1. **Choisir une fiche par couche.** Copiez dans le plan le prompt et le négatif de la fiche. Les fiches Atelier ont déjà un prompt anglais et un négatif.
2. **Écrire le plan** dans `plans/<id>.json` (format ci-dessous). Un plan = un plan-séquence de 5 s, en 9:16.
3. **Changer une seule couche à la fois** entre deux plans. P1 → P2 change le mouvement. P2 → P3 change la caméra. Ainsi, une erreur a une seule cause.
4. **Vérifier et construire les prompts :**
   ```bash
   node studio-video/plan-vers-prompt.mjs studio-video/plans/p1-marche-contre-suivi.json
   ```
   Le script vérifie les 5 couches. Il produit le prompt vidéo, le prompt de l'image clé et le négatif fusionné, toujours dans le même ordre.
5. **Rendre** avec la voie A (Blender) ou la voie B (Replicate). Voir les sections 4 et 5.
6. **Noter** chaque rendu avec la grille de la section 6. Écrivez la note dans `essais.md`.
7. **Décider.** Un plan qui passe le seuil devient une **recette** (section 7). Sinon, corrigez une couche et recommencez à l'étape 3.

## 3. Format d'un plan

```json
{
  "id": "p1-marche-contre-suivi",
  "format": { "ratio": "9:16", "duree_s": 5, "bpm": 90 },
  "couches": {
    "personnage": { "ref": "…", "prompt": "…", "negatif": ["…"] },
    "tenue":      { "ref": "…", "prompt": "…", "negatif": ["…"] },
    "mouvement":  { "ref": "…", "prompt": "…", "negatif": ["…"] },
    "camera":     { "ref": "…", "prompt": "…", "negatif": ["…"] },
    "decor":      { "ref": "…", "prompt": "…", "negatif": ["…"] }
  },
  "controles": { "charniere": ["coude", "genou"], "a_verifier": "…" },
  "lemoon": { "produits": ["…"], "createur": "c-ines" }
}
```

Plans prêts :

| Plan | Tenue | Mouvement | Caméra | Ce qui change |
|---|---|---|---|---|
| P1 | V-001 trench sable | Anima D-001 marche, 90 bpm | C-019 contre-suivi | référence |
| P2 | V-001 | Cadence D-001 bounce step, 92 bpm | C-019 | le mouvement |
| P3 | V-001 | D-001 sur place | C-021 cercle 360° | la caméra |

Le trench mi-mollet est un choix voulu : un tissu long montre vite si le rendu respecte le poids et le tombé.

## 4. Test 1 — motion design 3D réaliste (voie A)

Outil : Blender en Python (`pip install bpy`, rendu sans écran). Le plan sert de cahier des charges.

1. **Personnage** : avatar réaliste MPFB (MakeHuman pour Blender, ressources CC0). Proportions adultes selon Anima.
2. **Mouvement** : capture de mouvement libre (fichier BVH) pour la marche. Pour la danse, animation clé par clé, compte par compte, selon la fiche Cadence.
3. **Tenue** : trench modélisé, simulé comme tissu (poids 260 g/m², longueur 108 cm). Contrôle Charnière au coude, à l'épaule, au genou.
4. **Caméra** : trajectoire C-019 en images clés. La caméra recule à la vitesse de la marche (environ 1,5 pas par seconde à 90 bpm).
5. **Rendu** : 1080 × 1920, 25 i/s, 125 images pour 5 s.
6. **Avantage Lemoon** : la position 3D de chaque vêtement est connue. Le script peut donc placer les **tags produits exacts** sur chaque image.

Coût : pas de coût par seconde. Le coût est le temps de calcul et le temps humain.
Limite : le réalisme dépend de la qualité de l'avatar et du tissu. Le téléchargement des ressources demande l'accès réseau aux sites des ressources.

## 5. Test 2 — Replicate (voie B)

Prérequis :

1. Un jeton Replicate dans `REPLICATE_API_TOKEN` (ou injecté par le proxy du conteneur).
2. L'accès réseau à `api.replicate.com`.
3. Les prix vérifiés dans `modeles.json` (`verifie: true`). Le script refuse un prix non vérifié.

Commandes :

```bash
# Une fois : fixer le budget total (USD)
node studio-video/replicate.mjs --budget 20

# Essai à blanc : affiche la requête et le coût, n'envoie rien
node studio-video/replicate.mjs --plan studio-video/plans/p1-marche-contre-suivi.json --etape image --modele flux-pro

# Envoi réel (ajouter NODE_USE_ENV_PROXY=1 derrière un proxy)
node studio-video/replicate.mjs --plan … --etape image --modele flux-pro --variantes 2 --run
node studio-video/replicate.mjs --plan … --etape video --modele kling-std --image studio-video/sorties/p1…/image-….png --variantes 3 --run

# Bilan : dépensé, reste, par plan, par modèle
node studio-video/replicate.mjs --bilan
```

Le script écrit chaque appel dans `depenses.json` **avant** l'envoi. Un appel interrompu compte donc comme dépensé. Le script refuse tout appel qui dépasse le budget.

### Partage du budget

| Part | Usage | Modèle |
|---|---|---|
| 10 % | images clés (2 par plan) | `flux-pro` |
| 50 % | exploration (3 variantes par plan) | `kling-std` |
| 30 % | version finale du meilleur plan | `kling-pro` ou `veo-fast` |
| 10 % | réserve | — |

Ordre de grandeur pour P1 à P3 avec les prix non vérifiés de `modeles.json` : environ 5 USD pour un tour complet. Un budget de 15 à 20 USD permet trois tours de correction.

## 6. Grille de notation (identique pour A et B)

Chaque critère reçoit une note de 0 à 5.

| Critère | Poids | Question |
|---|---|---|
| Fidélité du vêtement | 3 | Couleur, matière, longueur, boutons, détails de la fiche V : tout est là ? |
| Articulations (Charnière) | 2 | Coude, épaule, genou : le tissu ne fusionne pas, ne se déchire pas ? |
| Mouvement conforme | 2 | Comptes, appuis, rebond de la fiche D : on les voit ? |
| Caméra conforme | 2 | Trajectoire de la fiche C, horizon stable, cadrage tenu ? |
| Identité et anatomie | 2 | Même visage du début à la fin, mains justes, proportions adultes ? |
| Réalisme lumière et tissu | 1 | Le tissu a du poids, la lumière est cohérente ? |
| Prêt pour Lemoon | 1 | 9:16, 5 s, tags posables sur les produits ? |

Mesures à noter aussi : coût par seconde **gardée**, temps humain, taux de rejet (variantes rejetées / variantes produites).

**Seuil :** moyenne pondérée ≥ 3,5 et aucun critère < 2.

## 7. Réutiliser : la recette

Un plan qui passe le seuil devient une recette dans `recettes/<id>.json` : le plan, plus le modèle, les paramètres, l'image clé et le coût réel.

Pour une nouvelle vidéo :

1. Copiez la recette.
2. Changez **une** couche (par exemple la tenue `V-001` → `V-014`).
3. Relancez l'étape 4, puis un essai à blanc, puis le rendu.
4. Notez. Si la note baisse, la cause est la couche changée.

Avec 60 tenues Atelier, 40 mouvements Cadence et 40 caméras Travelling, une recette validée donne des centaines de vidéos sans repartir de zéro.
