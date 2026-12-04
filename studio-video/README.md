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

Outil : Blender 5 en module Python (`bpy`), rendu Cycles sur CPU, sans écran. Le plan sert de cahier des charges.

Installer une fois :

```bash
pip install bpy                                      # Blender 5.x en module Python (Python 3.13)
bash studio-video/blender/telecharger_ressources.sh  # avatar, squelette, poids : projet MakeHuman, licence CC0
```

Rendre :

```bash
# 1. Contrôle : 4 images de la vidéo (environ 1 min)
python3 studio-video/blender/rendu.py --plan studio-video/plans/p1-marche-contre-suivi.json --qualite apercu --images 1,30,60,100
# 2. Aperçu : 540 × 960, 125 images (environ 20 min sur 4 cœurs)
python3 studio-video/blender/rendu.py --plan studio-video/plans/p1-marche-contre-suivi.json --qualite apercu
# 3. Final : 1080 × 1920, flou de bouger
python3 studio-video/blender/rendu.py --plan studio-video/plans/p1-marche-contre-suivi.json --qualite final
# 4. Contrôle des tags : dessine les tags sur la vidéo
python3 studio-video/blender/apercu_tags.py studio-video/sorties/p1-marche-contre-suivi/blender/apercu
# Danse (P2) : mêmes commandes avec --plan studio-video/plans/p2-bounce-contre-suivi.json
```

Sorties dans `studio-video/sorties/<id>/blender/<qualité>/` : la vidéo `<id>.mp4`, les images et `tags.json`.

### Une fonction par fiche

`rendu.py` lit les 5 références du plan. Chaque référence appelle une fonction du registre. Une fiche sans fonction arrête le script avec un message clair.

| Couche | Fiche | Fonction | Ce qu'elle fait |
|---|---|---|---|
| Personnage | V-001#personnage | `Avatar` | Maillage MakeHuman, femme adulte (25 ans, trois origines à 1/3), squelette de 53 os, poids de peau. |
| Tenue | Atelier V-001 | `tenue_v001` | Les vêtements réutilisent les sommets de l'avatar : pantalon fuselé, maille, mocassins, haut du trench, ceinture. Revers crantés et col rabattu. La jupe du trench est un tissu simulé, épinglé de la taille aux hanches. |
| Mouvement | Anima D-001 | `marche_anima_d001` | Marche procédurale : attaque talon, déroulé, poussée ; jambes en IK ; bassin à la hauteur qui garde la jambe d'appui presque tendue ; rotation du bassin, contre-rotation des épaules, balancier des bras. |
| Mouvement | Cadence D-001 | `bounce_cadence_d001` | Bounce step, 8 comptes, en avant-droite (12°) : un pas de 16 cm par compte, pied au ras du sol ; genoux souples ; rebond de 5 cm du bassin et du buste, en bas sur chaque compte ; poids sur le pied qui se pose ; épaules libres ; bras pliés en balancier opposé ; regard qui monte de 5°. |
| Caméra | Travelling C-019, C-021 | `camera_c019`, `camera_c021` | C-019 : la caméra recule à la vitesse du sujet (50 mm, 3,35 m, 1,40 m de haut, plongée 7°). Si le trajet part en diagonale, elle glisse aussi de côté. |
| Décor | libre:studio-neutre | `studio` | Cyclorama gris, trois lumières douces qui suivent le sujet. |

P2 et P3 réutilisent la tenue, le décor et les caméras de P1. Seule la fonction de mouvement est nouvelle.

Points techniques à garder :

1. **Pré-course** : la scène calcule 30 images avant l'image 1 de la vidéo. Le tissu a ainsi le temps de se poser.
2. **Tissu cuit** : `rendu.py` cuit la simulation (bake) avant le rendu. Sans cela, le rendu perd le tissu.
3. **Pôles des genoux** : le script essaie des angles et garde celui où le genou plie droit devant.
4. **Peau** : seule la peau visible existe (visage, cou, mains, chevilles). Elle ne peut donc pas traverser les vêtements.
5. **Tombé du buste** (`draper_haut`) : chaque coupe du corps devient son enveloppe convexe. Dans chaque direction, le tissu descend en ligne droite du haut de la poitrine au buste, puis pend tout droit. Les sommets sont ensuite relâchés sur cette surface. Le manteau ne montre donc plus la forme des seins.
6. **Contrôle d'un remaniement** : comparez l'empreinte de la pose (os, cibles IK, caméra) avant et après. Une fonction partagée qui change ne doit pas changer les plans déjà notés.

### Tags produits exacts

`tags.json` donne, pour chaque image de la vidéo, la position de chaque produit (en % depuis le coin haut-gauche) et sa visibilité :

```json
{ "fps": 25, "largeur": 1080, "hauteur": 1920, "origine": "haut-gauche, en %",
  "images": [ { "i": 1, "tags": { "trench-sable": { "x": 41.2, "y": 38.5, "visible": true } } } ] }
```

Le script projette un point du vêtement sur l'image. Puis il lance un rayon depuis la caméra : si le corps cache le point, `visible` vaut `false`. Le feed Lemoon peut donc poser les tags sans détection ni saisie à la main.

Coût : pas de coût par seconde. Le coût est le temps de calcul et le temps humain.

Limites :

1. L'avatar reste un mannequin : pas de texture de peau, pas de vrais cheveux, un visage neutre.
2. Le trench est simplifié : pas de boutons, de pattes d'épaule ni d'empiècement.
3. Chaque nouvelle fiche (tenue, mouvement, caméra) demande une fonction Python. Le premier plan coûte cher ; les suivants réutilisent les fonctions.

## 5. Test 2 — Replicate (voie B)

Prérequis :

1. Le jeton Replicate. Deux façons :
   - comme **secret réseau** de l'environnement, pour l'hôte `api.replicate.com` (le proxy l'ajoute à chaque requête ; le jeton n'apparaît jamais dans le conteneur) ;
   - ou dans la variable `REPLICATE_API_TOKEN`.
2. L'accès réseau aux hôtes `api.replicate.com`, `replicate.delivery` et `pbxt.replicate.delivery` (fichiers produits).
3. Derrière un proxy : lancer Node avec `NODE_USE_ENV_PROXY=1`. Le script refuse de partir sans cette variable.
4. Les prix confirmés dans `modeles.json` (`verifie: true`). Le script refuse un modèle sans prix ou au prix non vérifié.

Commandes :

```bash
# 1. Contrôle gratuit (aucune génération) : jeton, compte, hôte des fichiers produits,
#    existence de chaque modèle, noms et valeurs des champs d'entrée (9:16, durées)
NODE_USE_ENV_PROXY=1 node studio-video/replicate.mjs --verifier

# 2. Une fois : fixer le budget total (USD)
node studio-video/replicate.mjs --budget 20

# 3. Essai à blanc : affiche la requête et le coût, n'envoie rien
node studio-video/replicate.mjs --plan studio-video/plans/p1-marche-contre-suivi.json --etape image --modele flux-2-pro

# 4. Envoi réel
NODE_USE_ENV_PROXY=1 node studio-video/replicate.mjs --plan … --etape image --modele flux-2-pro --variantes 2 --run
NODE_USE_ENV_PROXY=1 node studio-video/replicate.mjs --plan … --etape video --modele kling-flash --image <image.png> --variantes 3 --run

# 5. Bilan : dépensé, reste, par plan, par modèle
node studio-video/replicate.mjs --bilan
```

Image de départ (`--image`) : une URL, ou un fichier local. Un fichier de 256 Ko ou moins part dans la requête. Un fichier plus grand passe par l'API Files de Replicate, au moment de l'envoi seulement. Une image de la voie A (par exemple `sorties/p2…/blender/final/f_0031.png`) peut servir d'image de départ.

Garde-fous de `--run`, dans cet ordre :

1. Budget fixé.
2. Prix connu et vérifié.
3. Dépensé + coût estimé ≤ budget.
4. `NODE_USE_ENV_PROXY=1` si un proxy est défini.
5. `replicate.delivery` joignable. Sinon, rien ne part : on paierait une vidéo impossible à télécharger.

Le script écrit chaque appel dans `depenses.json` **avant** l'envoi. Un appel interrompu compte donc comme dépensé. Après le succès, il écrit l'URL du fichier produit (`url_sortie`) **avant** le téléchargement : si le téléchargement échoue, le fichier reste récupérable.

### Partage du budget

Prix relevés le 2026-12-04 sur les pages de replicate.com, non vérifiés (voir `modeles.json`) :

| Part | Usage | Modèle | Prix | Coût par tour (P1 à P3) |
|---|---|---|---|---|
| 10 % | images clés (2 par plan) | `flux-2-pro` | ≈ 0,03 USD / image | 6 × 0,03 ≈ 0,18 USD |
| 50 % | exploration (3 variantes de 5 s par plan) | `kling-flash` | 0,094 USD / s | 9 × 0,47 ≈ 4,23 USD |
| 30 % | version finale 1080p du meilleur plan | `kling-4` (ou `veo-lite`) | 0,235 USD / s | 1 à 2 × 1,18 ≈ 1,18 à 2,35 USD |
| 10 % | réserve | — | — | — |

Un tour complet coûte environ 5,6 à 6,8 USD. Un budget de 20 USD permet environ trois tours de correction.

Premier essai de bout en bout : une image `flux-2-pro` (≈ 0,03 USD), puis une vidéo `kling-flash` de 5 s (≈ 0,47 USD).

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
