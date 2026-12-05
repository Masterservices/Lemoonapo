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

## Essai B1 — P2 `p2-bounce-contre-suivi`, voie B (Replicate, via Composio)

- Date : 2026-12-05. Plafond fixé par l'utilisateur : 1 USD pour ce test.
- Accès : connecteur Replicate de Composio. Le conteneur ne joint pas Replicate (proxy). Les fichiers sont téléchargés et montés sur le poste de travail Composio.
- Chaîne : image clé `flux-2-pro` (prompt image de `plan-vers-prompt.mjs`, graine 92) → vidéo `kling-flash` 5 s (prompt vidéo, image clé en `start_image`) → musique `ace-step-1.5` → montage (son Kling remplacé par la musique, fondu de sortie 0,3 s).
- Musique tirée du livre Cadence (danse urbaine) :
  - Rythme : 92 BPM (fiche D-001 du plan), mesure 4/4, groove boom-bap (chapitre 2 : kick sur le temps fort, caisse claire sur 2 et 4).
  - Extrait : les trois consignes de la fiche D-001 et son compte. Paroles : « Genou souple, centre haut, épaules libres / Un pied gauche, deux pied droit, le rebond respire ».
  - Tempo mesuré sur le fichier produit : 92,3 BPM.
- Sorties (liens Composio durables ; les liens replicate.delivery expirent après 1 heure) :
  - [vidéo avec la musique du livre](https://backend.composio.dev/api/v3/sl/CYjCTbQWCp)
  - [vidéo Kling avec son propre son](https://backend.composio.dev/api/v3/sl/pj_p5-e3DI)
  - [image clé](https://backend.composio.dev/api/v3/sl/-M8HSyXJDK)
  - [musique seule, 10,4 s](https://backend.composio.dev/api/v3/sl/pJnVwL83YL)

| Critère | Poids | Note | Constat |
|---|---|---|---|
| Fidélité du vêtement | 3 | 4 | Trench sable mi-mollet ouvert, croisé, revers crantés, pattes d'épaule ; maille crème ; pantalon encre ; mocassins. La ceinture pend sur les côtés au lieu d'être nouée dans le dos. Boutons non comptés. |
| Articulations (Charnière) | 2 | 4 | Genoux et coudes sans cassure visible sur la planche de 8 images. À confirmer sur la vidéo en pleine taille. |
| Mouvement conforme | 2 | 3 | Petits pas alternés, pieds au sol, bras opposés. Mais on voit surtout une marche vers la caméra : le rebond est peu lisible, la diagonale avant-droite ne se voit pas, et les 8 comptes à 92 bpm ne sont pas contrôlés. |
| Caméra conforme | 2 | 4 | Contre-suivi : cadrage en pied constant, pieds visibles, horizon stable. Le sujet dérive un peu de côté. |
| Identité et anatomie | 2 | 1 | **Corrigé après revue de l'utilisateur :** sur la première image, la mannequin a 3 pieds. Ma revue sur planche ne l'avait pas vu. |
| Réalisme lumière et tissu | 1 | 5 | Photoréaliste : texture du tissu, ombre portée à gauche, studio crédible. |
| Prêt pour Lemoon | 1 | 3 | 9:16 (716 × 1280), 5,04 s, 24 i/s, avec son. Pas de tags exacts : il faut une détection pour placer les produits. |

**Moyenne pondérée : 44 / 13 = 3,38. B1 échoue** : moyenne sous 3,5 et un critère sous 2 (anatomie). Première note (3,85) annulée après la revue de l'utilisateur.

Leçon : une planche de petites images ne suffit pas pour l'anatomie. Il faut compter les pieds et les mains sur des images en pleine taille, et la personne doit voir la vidéo.

Mesures :

| Mesure | Valeur |
|---|---|
| Coût du test | ≈ 0,55 USD au plus (image ≈ 0,03 ; musique ≤ 0,05, 2,5 s de calcul ; vidéo 5,04 s × 0,094 = 0,474) |
| Coût par seconde gardée | ≈ 0,11 USD |
| Temps machine | image 11 s ; musique 2,5 s de calcul (82 s avec la file d'attente) ; vidéo 84 s |
| Temps humain | faible : les prompts viennent du plan sans retouche |
| Taux de rejet | 0 sur 1 (une seule variante) |

Comparaison avec A2 (même plan, voie A) :

| Point | A2 Blender | B1 Replicate |
|---|---|---|
| Note | 3,54 | 3,38 (échec : 3 pieds) |
| Réalisme | 2 | 5 |
| Contrôle du mouvement | 4 (comptes exacts) | 3 (marche avec rebond faible) |
| Tags produits | exacts à chaque image | à détecter |
| Coût | 0 USD, ≈ 1 h de calcul | ≈ 0,55 USD, ≈ 2 min |

Leçons pour la méthode :

1. L'API est correcte : les noms de modèles et de champs de `modeles.json` passent tels quels.
2. Avec moins de 5 USD de crédit, Replicate n'accepte qu'un envoi à la fois (erreur 429). Il faut envoyer les appels l'un après l'autre.
3. L'outil Composio coupe un appel après 60 s : lancer la prédiction sans attendre, puis lire son état par appels courts.
4. Kling Flash produit son propre son. Pour garder le rythme du livre, on remplace la piste son par la musique générée à 92 BPM.
5. Piste pour B2 : donner à Kling la vidéo A2 en `reference_videos` (0,063 USD/s) pour imposer le rebond et la diagonale de la voie A, tout en gardant le réalisme de la voie B.

## Essai B2 — P2 `p2-bounce-contre-suivi`, voie B guidée par la vidéo Blender

- Date : 2026-12-05. Demande : « Lance l'essai B2 avec la vidéo Blender comme guide ».
- Chaîne : `kling-flash` 5 s. Vidéo de base (`@video_1`) : la vidéo A2 de Blender (commit 117dcfb). Image de référence : l'image clé de B1.
- Sorties :
  - [vidéo B2](https://backend.composio.dev/api/v3/sl/kAQkvAyQDa)
  - [planche d'images](https://backend.composio.dev/api/v3/sl/XJv_nmHbN8)

| Critère | Poids | Note | Constat |
|---|---|---|---|
| Fidélité du vêtement | 3 | 4 | Trench sable, maille crème, pantalon encre, comme B1. |
| Articulations (Charnière) | 2 | 4 | Pas de cassure sur les 7 images vues. |
| Mouvement conforme | 2 | 4 | Le rebond et la diagonale suivent mieux la vidéo Blender que B1. |
| Caméra conforme | 2 | 4 | Contre-suivi repris de A2. |
| Identité et anatomie | 2 | 4 | 2 pieds et 2 jambes sur les 7 images vues. Seulement 7 images : à confirmer à l'œil. |
| Réalisme lumière et tissu | 1 | 5 | Photoréaliste. |
| Prêt pour Lemoon | 1 | 3 | 9:16, 5,04 s. Pas de tags exacts. |

**Moyenne pondérée proposée : 52 / 13 = 4,00.** À valider par l'utilisateur après la vidéo (voir la leçon de B1).

Coût : ≈ 0,635 USD (10,08 s facturées à 0,063 USD/s, entrée vidéo).

## Essai G1 — danse de groupe, tenue Atelier V-002

- Date : 2026-12-05. Demande : « essaie un vêtement avec danse de groupe ».
- Tenue (Atelier V-002) : veste de travail en sergé bleu ardoise, chemise oxford écrue à fines rayures, chino terracotta à revers de 4 cm, ceinture et derbies en cuir brun.
- Danse (Cadence, chapitre 22) : step-touch à l'unisson (D-001), puis bras croisés et ouverture d'un coup (D-021), 90 BPM.
- Chaîne : image clé `flux-2-pro` → vidéo `kling-flash` 5 s en `start_image`. Pas de musique générée : la vidéo garde le son de Kling.
- Image 1 (graine 2207) rejetée : 5 danseurs au lieu de 6, et un pantalon beige.
- Image 2 (graine 3311) gardée : 4 danseurs en V. La tenue est juste sur les 4. Le compte de danseurs n'est pas respecté.
- Sorties :
  - [vidéo G1](https://backend.composio.dev/api/v3/sl/Nt-nN6cJQW)
  - [planche de 6 images](https://backend.composio.dev/api/v3/sl/gFhdJYLEfV)
  - [image clé](https://backend.composio.dev/api/v3/sl/qDhJjUk_Qe)

| Critère | Poids | Note | Constat |
|---|---|---|---|
| Fidélité du vêtement | 3 | 4 | Veste ardoise, chemise rayée, chino terracotta à revers, derbies : identiques sur les 4 et stables sur les 5 s. Boutons non comptés. |
| Articulations (Charnière) | 2 | 4 | Bras croisés puis ouverts sans cassure sur la planche. |
| Mouvement conforme | 2 | 3 | Unisson net, bras croisés puis ouverts. Le step-touch est petit et les 90 BPM ne sont pas contrôlés. |
| Caméra conforme | 2 | 4 | Plan fixe, en pied. L'homme du fond est parfois caché. |
| Identité et anatomie | 2 | 3 | Visages stables. 4 danseurs au lieu de 6. Pieds à compter en pleine taille. |
| Réalisme lumière et tissu | 1 | 5 | Photoréaliste, plis du chino crédibles. |
| Prêt pour Lemoon | 1 | 3 | 9:16, 5,04 s. Une seule tenue pour 4 personnes : un tag par tenue suffit, mais il faut une détection. |

**Moyenne pondérée proposée : 48 / 13 = 3,69.** À confirmer à l'œil, surtout les pieds.

Coût : ≈ 0,53 USD (2 images × 0,03 + vidéo 5,04 s × 0,094 = 0,474).

Leçons :

1. Flux ne tient pas un nombre exact de personnes au-delà de 3 ou 4. Pour 6 danseurs, il faut composer l'image (2 rangs de 3) ou partir d'un rendu Blender en guide.
2. Une seule tenue répétée sur un groupe rend la tenue plus lisible qu'en solo.

Total dépensé à ce jour : ≈ 1,72 USD sur 5 USD.
