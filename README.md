# Lemoon — POC

Proof of concept de l'application Lemoon : du feed vidéo au vêtement.
Le POC sert à **montrer** le parcours et les fonctions attractives. Il ne sert pas à la production.

Toutes les données sont fictives. Le paiement est simulé.

## Lancer le POC

```bash
npm install
npm run dev      # serveur de développement
npm run build    # version de production dans dist/
```

Ouvrez l'adresse affichée dans un navigateur. Sur ordinateur, l'application s'affiche dans un cadre de téléphone.

## Fonctions

**A. Parcours « vidéo vers vêtement »**

| Fonction | Où |
|---|---|
| Feed vertical plein écran, défilement par glissement | Onglet Feed |
| Like, double-tap, commentaire, enregistrer, partager, suivre | Rail à droite de la vidéo |
| Tags produits sur les vêtements (un tag orange = référence non confirmée) | Points sur la silhouette |
| Fiche produit : couleurs, tailles, fournisseur, badge « identique » ou « alternative », comparaison | Toucher un tag |
| Panier, livraison, paiement simulé, confirmation | Onglet Panier |

**B. Fonctions attractives**

| Fonction | Où |
|---|---|
| Viewer 3D : rotation, zoom, vues face / profil / dos | Fiche produit → « 3D & perso » |
| Personnalisation : couleur (même sur mesure), matière, longueur, prix en direct, combinaisons refusées par le fournisseur | Page produit |
| Dashboard créateur : commissions, clics, ventes, graphique 30 jours, historique des commissions | Onglet Créateur |
| Fashion Scan simulé : pause, toucher un vêtement, score de confiance, avertissement si non confirmé | Bouton « Scan » du rail |
| AI Studio (maquette) : produit + avatar virtuel + scène + format, génération simulée, contrôle avant publication | Onglet AI Studio |

## Scénario de démo (3 minutes)

1. Ouvrez le Feed. Montrez la vidéo qui joue.
2. Touchez le tag « Robe Aube ». La fiche s'ouvre.
3. Choisissez la taille M. Touchez « Ajouter ».
4. Touchez « 3D & perso ». Tournez la robe avec le doigt.
5. Choisissez Soie, puis Longue, puis Émeraude. Le prix change.
6. Choisissez Cuir végétal. Le POC refuse la combinaison.
7. Revenez au Feed. Touchez « Scan ». Touchez la robe. Lisez le score.
8. Glissez vers la vidéo 2. Touchez le tag orange du cargo. Lisez l'avertissement.
9. Ouvrez le Panier. Commandez et payez (simulé).
10. Ouvrez Créateur. La commission de la vente apparaît aujourd'hui.
11. Ouvrez AI Studio. Générez une vidéo. Cochez les 4 contrôles.

Pour recommencer, touchez « Réinitialiser la démo » en bas de l'onglet Créateur.

## Choix techniques

- React, TypeScript, Vite, Tailwind CSS.
- Three.js pour la 3D. Les vêtements 3D sont des modèles procéduraux simples.
- Les « vidéos » sont des scènes animées en SVG. Chaque vêtement a une position connue, ce qui permet de placer les tags.
- L'état (panier, likes, clics, commandes) est gardé dans le `localStorage` du navigateur.
- Attribution affiliée : dernier clic sur un tag du produit, fenêtre de 7 jours (hypothèse à valider).

## Limites du POC

- Pas de backend, pas de comptes, pas de vrai paiement.
- Pas de vraies vidéos : à remplacer par des clips réels et des tags posés par le créateur.
- Le Fashion Scan et l'AI Studio sont simulés. Les livres placent ces modules après le MVP.
- Un modèle 3D de visualisation n'est pas un fichier de fabrication.
