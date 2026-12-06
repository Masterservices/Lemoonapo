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

## Essai S1 — Seedance 2.5, un seul prompt

- Date : 2026-12-05. Demande : « une autre danse, un autre vêtement, mouvement, caméra, personnage dans un seul prompt, avec Seedance 2.5 ».
- Modèle : `bytedance/seedance-2.5`, texte seul, 720p, 9:16, 4 s, son généré (graine 1605).
- Prix lu sur la page du modèle : 0,2312 USD/s en 720p, 0,1028 USD/s en 480p (sans vidéo d'entrée). 5 s en 720p = 1,16 USD, au-dessus du plafond : durée ramenée à 4 s.
- Personnage : Nabil, 32 ans, développeur (Atelier, chapitre 10).
- Tenue : Atelier V-005. Surchemise en velours côtelé brique, tee épais écru, pantalon large anthracite, sneakers cuir crème.
- Danse : Cadence D-002 (glissé latéral, comptes 1 à 4), puis D-016 (tour pivot sur demi-pointe, comptes 5 à 8), arrêt net face caméra. 96 BPM.
- Caméra : arc de 90° autour du danseur pendant le glissé, puis avancée lente jusqu'au cadre aux genoux.
- Sorties :
  - [vidéo S1 avec son](https://backend.composio.dev/api/v3/sl/tmDeWoAHF4)
  - [planche de 8 images](https://backend.composio.dev/api/v3/sl/rlrl39D7hW)

Prompt complet (un seul envoi) :

```text
Vertical 9:16 photorealistic fashion dance video, one single adult man. Character: Nabil, 32, studio developer, short dark hair, trimmed beard, calm focused face, slim build. Outfit, identical in every frame: brick-red corduroy overshirt worn open, eight-wale cord, shirt collar, five aged-metal snaps, two flap chest pockets, boxy straight cut to the hip; thick ecru crew-neck tee whose hem shows 3 cm below the overshirt; wide-leg anthracite wool trousers, high waist with one pleat, straight hem 1 cm above the floor, no break; black leather belt; minimalist cream leather sneakers with gum soles and ribbed ecru socks. Dance at 96 BPM, urban style: on beats 1 to 4 a smooth side slide to his left, feet gliding on the floor, knees soft, shoulders level; on beats 5 to 8 a fast pivot turn on the ball of the right foot, head spotting the camera, arms opening at chest height, ending in a sharp freeze facing the camera. The overshirt swings open with the turn and the wide trousers flow and settle. Correct anatomy: one person, two arms, two legs, two feet, five fingers per hand. Camera: starts at full body from his front-left, makes a smooth 90-degree arc around him to his front-right during the slide, then a slow push-in to a knee-up framing on the freeze. Setting: concrete-floored photo studio, warm grey wall, soft key light from the left, subtle shadow on the floor. Audio: instrumental boom-bap beat at 96 BPM, kick on 1 and 3, snare on 2 and 4, sneaker squeak on the pivot. No text, no logos.
```

| Critère | Poids | Note | Constat |
|---|---|---|---|
| Fidélité du vêtement | 3 | 4 | Velours brique, tee écru visible sous l'ourlet, pantalon large anthracite, ceinture noire, sneakers crème. Pressions et pince non contrôlées ; le bas du pantalon touche presque le sol. |
| Articulations (Charnière) | 2 | 4 | Genoux et coudes sans cassure, même dans le tour. |
| Mouvement conforme | 2 | 4 | Tour pivot net avec arrêt face caméra. Le glissé ressemble plutôt à des pas de côté. 96 BPM non mesuré. |
| Caméra conforme | 2 | 4 | Arc visible puis avancée jusqu'au cadre aux genoux, comme demandé. Arc plus court que 90°. |
| Identité et anatomie | 2 | 4 | Même visage sur les 4 s. 2 pieds et 2 mains sur les 8 images. À confirmer à l'œil. |
| Réalisme lumière et tissu | 1 | 5 | La surchemise s'ouvre dans le tour, le pantalon large retombe. Ombres crédibles. |
| Prêt pour Lemoon | 1 | 3 | 9:16 (720 × 1280), 4,06 s, 24 i/s, son AAC. Pas de tags exacts. |

**Moyenne pondérée proposée : 52 / 13 = 4,00.** À confirmer à l'œil.

Coût : 4 s × 0,2312 = 0,925 USD. Calcul : 184 s.

Leçons :

1. Un seul prompt suffit pour 4 couches (personnage, tenue, danse, caméra) sur 4 s, avec un sujet seul.
2. Seedance 2.5 coûte 2,5 fois Kling Flash par seconde (0,231 contre 0,094), mais donne le son et un mouvement de caméra composé.
3. Pour 5 s ou plus sous 1 USD, il faut passer en 480p (0,103 USD/s).

Total dépensé à ce jour : ≈ 2,65 USD sur 5 USD.

## Essai A1 — look affilié, 4 articles réels (Etsy et Amazon)

- Date : 2026-12-05. Demande : « Ok fait le test est choisi avec un bon goût ».
- Idée testée : la vidéo montre des articles qui existent déjà sur une plateforme. Chaque vêtement ouvre sa vraie fiche. « Acheter » ouvre le lien affilié.
- Palette choisie : olive, écru, brun, crème. Style workwear rétro, sobre.

| Pièce | Article | Plateforme | Prix relevé |
|---|---|---|---|
| Veste | Chore jacket française, twill olive, col velours camel (WolfVintageClothing) | Etsy 735960183 | 101,80 USD |
| T-shirt | Tee ivoire Comfort Colors, dessin au trait original (mugteemedley, impression à la demande) | Etsy 4357623244 | 23,06 USD |
| Pantalon | Pantalon large à pinces, brun (Susclude) | Amazon B0F93LNXBJ | 29,99 USD |
| Chaussures | Reebok Club C 85 Vintage, crème, semelle gomme | Amazon B0DP3CXDVS | 84,95 USD |

- Recherche : GetAnyAPI via Composio (recherche Etsy et Amazon, puis fiches). Coût ≈ 0,012 USD.
- Vidéo : `bytedance/seedance-2.5`, 720p, 9:16, 4 s, son généré, graine 2412. Les 4 photos produit sont passées en `reference_images` ([Image1] à [Image4]). Variante facturée : `non_video_in`, donc même prix que le texte seul.
- Coût vidéo : 4 s × 0,2312 = 0,925 USD. Calcul : 149 s.
- Sortie : `public/videos/a1-affilie.mp4` (636 Ko), planche `studio-video/affiliate/a1-planche.jpg`.

Constat :

1. Les 4 articles sont reconnaissables : col velours camel et boutons en bois, dessin au trait sur le tee, pantalon brun large, baskets crème à semelle gomme.
2. Le visage reste le même sur 4 s. Les visages des photos de référence ne sont pas copiés.
3. Danse conforme : pas latéraux, demi-tour de dos, retour et arrêt face caméra, main qui ouvre la veste.
4. Cadre plein pied tenu du début à la fin : les chaussures restent visibles.
5. Le logo Reebok n'apparaît pas (demandé dans le prompt).

Intégration :

1. Nouveau type `Product.external` (plateforme, URL, lien affilié, photos, boutique, note, détails, impression à la demande).
2. Fiche « Acheter sur Etsy / Amazon » : photos réelles, détails, mention du lien affilié, « Complète le look ». Pas de panier Lemoon pour ces articles.
3. Zones de scan relevées sur 16 images : 9 cas sur 9 justes au test.
4. Pas d'étiquette flottante pour les chaussures : les pieds sont sous la légende. Le scan et « Shop the look » y mènent.

Reste à faire : créer les comptes affiliés (Etsy via Awin, Amazon Partenaires), puis remplir `affiliateUrl`. Les prix doivent être relus chaque jour par la même API.

## Essai A1 — stories zoom et tags vivants

1. Stories zoom : la même vidéo rejouée une fois par article. Scan court, puis zoom sur l'article, puis tag et achat. Un bord noir est accepté : l'article reste centré.
2. Tags vivants : un point vert clignote sur chaque vêtement et le suit image par image. Un tag actif à la fois, avec une étiquette courte (« Tee · 23 $ »).
3. Contour vert fluorescent du vêtement actif. Source : 4 masques vidéo SAM 2 (9 essais, ≈ 0,10 $), recomposés avec les zones relevées.
4. Avis utilisateur : le contour fluo est pixelisé et décalé du vêtement. Contour retiré, masques retirés de l'app (gardés dans l'historique git). Les stories zoom sont gardées.
5. Tous les tags ont la même couleur (vert). Un toucher sur un tag ouvre la story zoom de ce vêtement.
6. La bulle photo du produit actif clignote du même vert que son point et affiche « Tee · 23 $ ». Le point n'a plus d'étiquette. Un vêtement caché n'est jamais présenté. Story : cadre et photo dans le même vert.
7. Une couleur par pièce (veste vert, tee bleu, pantalon rose, baskets jaune) : même couleur pour le point, le cercle de la bulle et le cadre de la story.
8. Le short enchaîne seul : plan large (4 s), puis les 4 stories zoom (16 s), puis retour au plan large en boucle. Une fois par visite du short. Plus besoin de toucher les bulles.
9. 5 segments visibles dès le départ : 1 = look complet, 2 à 5 = une pièce chacun. Compteur 2/5 à 5/5. Toucher à gauche sur la 1re pièce : retour au look complet.
10. Retour à une barre globale (le short). Dessous : 4 barres fines, une par pièce, à sa couleur ; la barre de la pièce en cours se remplit pendant son zoom.

## Essai B3 — trench, Seedance 2.5 en direct (sans Blender)

- Date : 2026-12-06. Demande : « C'est le mannequin de Blender, elle marche comme un reptile, remplace par celle de Replicate directement ».
- B2 (Kling guidé par la vidéo Blender) gardait le mouvement de Blender. B1 (Replicate direct) avait 3 pieds et ses liens ont expiré.
- Essai 1 : photo de référence (affiche de B2) refusée par Seedance, « personne réelle ». Échec en 3,6 s.
- Essai 2 : texte seul, 720p, 9:16, 4 s, graine 2207. Marche naturelle face caméra : talon puis pointe, bras opposés, trench ouvert qui flotte. 2 pieds sur les 16 images.
- Zones relevées automatiquement toutes les 0,25 s (fond gris uni), vérifiées sur `affiliate/b3-zones.png`.
- Coût : 0,925 USD.
11. Story : zoom d'origine gardé. Les accolades du cadre restent dans l'écran (sous l'en-tête, au-dessus du panneau produit) : le trench, plus grand que l'écran, a ses 4 coins visibles.
