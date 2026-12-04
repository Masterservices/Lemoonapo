# Essais — notes avec la grille

Grille et seuil : voir `README.md`, section 6. Seuil : moyenne pondérée ≥ 3,5 et aucun critère < 2.

## Essai A1 — P1 `p1-marche-contre-suivi`, voie A (Blender)

- Date : 2026-12-04.
- Plan : Atelier V-001 (trench sable mi-mollet ouvert), Anima D-001 (marche, 90 bpm), Travelling C-019 (contre-suivi), studio neutre.
- Rendu : `rendu.py`, Cycles CPU, 25 i/s, 125 images (5 s), 9:16.
- Sorties : `studio-video/sorties/p1-marche-contre-suivi/blender/{apercu,final}/` (vidéo, images, `tags.json`, vidéo des tags).

| Critère | Poids | Note | Constat |
|---|---|---|---|
| Fidélité du vêtement | 3 | 3 | Couleur, longueur mi-mollet, devant ouvert, maille crème, pantalon encre fuselé, mocassins : présents. Absents : revers, 6 boutons, pattes d'épaule, empiècement, nœud de ceinture visible. |
| Articulations (Charnière) | 2 | 3 | Genou et coude : pas de peau à travers le tissu. La jupe ne fusionne pas avec le pantalon. Épaule du trench un peu épaisse ; la main peut frôler le pan du trench. |
| Mouvement conforme | 2 | 4 | Attaque talon, déroulé, poussée, rotation du bassin, balancier des bras, 90 bpm exact. Un peu raide : tête fixe, mains sans geste. |
| Caméra conforme | 2 | 5 | Trajectoire C-019 exacte, horizon stable, cadrage en pied constant. |
| Identité et anatomie | 2 | 3 | Même visage et mêmes proportions adultes du début à la fin (rendu calculé). Mais visage de mannequin, cheveux sculptés. |
| Réalisme lumière et tissu | 1 | 2 | Le tissu a du poids et balance ; la lumière est cohérente. L'ensemble reste visiblement en 3D : pas de texture de peau ni de tissage. |
| Prêt pour Lemoon | 1 | 5 | 9:16, 5 s, 25 i/s. Tags exacts à chaque image : trench 125/125, maille 125/125, pantalon 113/125 (caché par le pan du trench). |

**Moyenne pondérée : 46 / 13 = 3,54.** Aucun critère < 2. Le seuil est atteint, de justesse.

Mesures :

| Mesure | Valeur |
|---|---|
| Coût par seconde gardée | 0 USD (calcul local) |
| Temps machine (4 cœurs CPU) | construction + tissu ≈ 1 min ; aperçu 540 × 960 ≈ 18 min ; final 1080 × 1920 (16 échantillons, flou de bouger) ≈ 1 h 30, soit ≈ 43 s par image |
| Temps humain | élevé pour ce premier plan : écrire les fonctions de la tenue, de la marche et de la caméra |
| Taux de rejet | 0 (le rendu est déterministe : même plan, même vidéo) |

Contrôle du rendu final (planche de 8 images et gros plan de l'image 60) :

1. Vidéo : 1080 × 1920, 125 images, 25 i/s, sans erreur de rendu. Tags identiques à l'aperçu.
2. Le tissu ne saute pas d'une image à l'autre. La marche reste régulière.
3. Défaut : sous le haut du trench, on voit encore la forme du buste.
4. Défaut : le bord avant du col a de petites dents.
5. Ces deux défauts entrent déjà dans les notes « Fidélité » (3) et « Réalisme » (2). La note reste 3,54.
6. Correction après la note (commit 5b367f4) : buste, col, revers, cheveux mats. Elle vaut pour tous les plans. La vidéo A1 n'a pas été rendue à nouveau : elle garde l'ancien trench.

Leçons pour la méthode :

1. La voie A gagne sur le contrôle : caméra exacte, identité stable, tags exacts sans détection, coût nul par seconde.
2. La voie A perd sur le réalisme : on voit une image de synthèse. Le critère « Réalisme » ne pèse que 1 dans la grille. Le seuil atteint ne dit donc pas que la vidéo est prête pour un feed de mode : à juger à l'œil.
3. Les fonctions sont réutilisables. P2 (même tenue, autre mouvement) ne demande que la fonction Cadence D-001. Le coût humain baisse à chaque plan.
4. Piste pour le test 2 (plus tard, quand vous le direz) : utiliser la vidéo A comme guide de mouvement et de caméra pour un modèle vidéo-vers-vidéo. Le modèle ajoute le réalisme ; la trajectoire reste celle de A, donc les tags de A restent justes.

## Essai A2 — P2 `p2-bounce-contre-suivi`, voie A (Blender)

- Date : 2026-12-04.
- Plan : Atelier V-001 (tenue corrigée : buste, revers crantés, col), Cadence D-001 (bounce step, 92 bpm, 8 comptes), Travelling C-019, studio neutre.
- Changement par rapport à P1 : la couche mouvement. La tenue a aussi reçu une correction (voir A1, point 6) : la comparaison avec A1 n'est donc pas pure sur le critère « Fidélité ».
- Sorties : `studio-video/sorties/p2-bounce-contre-suivi/blender/{apercu,final}/`. L'aperçu a un rebond de 3 cm ; le final, 5 cm.

| Critère | Poids | Note | Constat |
|---|---|---|---|
| Fidélité du vêtement | 3 | 3 | Mieux que A1 : plus de forme du buste ; revers crantés et col rabattu présents. Absents : 6 boutons, pattes d'épaule, empiècement, pli du pantalon, talon de 3 cm, nœud de ceinture. |
| Articulations (Charnière) | 2 | 3 | Genou de 36° à 63° sans percer le pantalon ; coude plié sans casser la manche. Les mains passent près des pans du trench. |
| Mouvement conforme | 2 | 4 | Les 8 comptes tombent à 92 bpm ; un petit pas par compte, pied au ras du sol (1,8 cm), sans glisser ; rebond en bas sur chaque compte (tête : 4,9 cm) ; bras opposés ; regard qui monte de 5°. Défaut : mouvement mécanique, chaque paire de comptes est identique. |
| Caméra conforme | 2 | 5 | Contre-suivi exact, y compris la dérive de côté du trajet en diagonale ; horizon stable ; cadrage en pied constant. |
| Identité et anatomie | 2 | 3 | Même visage et mêmes proportions du début à la fin. Visage de mannequin. |
| Réalisme lumière et tissu | 1 | 2 | Le trench balance à chaque rebond ; cheveux mats sans reflet blanc. L'image reste en 3D. |
| Prêt pour Lemoon | 1 | 5 | 9:16, 5 s, 25 i/s. Tags exacts à chaque image : trench, maille et pantalon 125/125. |

**Moyenne pondérée : 46 / 13 = 3,54.** Aucun critère < 2. Le seuil est atteint, de justesse. Note donnée sur des images fixes et des mesures : à confirmer à l'œil sur la vidéo.

Mesures :

| Mesure | Valeur |
|---|---|
| Coût par seconde gardée | 0 USD (calcul local) |
| Temps machine (4 cœurs CPU) | contrôle 2 à 5 images ≈ 40 s ; aperçu ≈ 17 min ; final 1080 × 1920 ≈ 57 min, soit ≈ 27 s par image |
| Temps humain | moyen : une seule fonction nouvelle (`bounce_cadence_d001`) ; tenue, caméra et décor réutilisés |
| Taux de rejet | 1 aperçu sur 2 : le rebond de 3 cm se voyait mal ; porté à 5 cm |

Leçons pour la méthode :

1. La réutilisation marche : P2 n'a demandé qu'une fonction de mouvement. Le coût humain a baissé.
2. Une correction de tenue touche tous les plans. Pour garder la comparaison « une couche à la fois », il faut rendre à nouveau les plans déjà notés, ou dater la version de la tenue dans la note.
3. Pour une danse, la conformité à la fiche ne suffit pas : le mouvement doit aussi avoir du style (variation, accents). La grille ne le mesure pas. Piste : un critère « musicalité », ou la voie B pour le style.
