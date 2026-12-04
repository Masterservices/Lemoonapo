"""Contrôle visuel des tags produits : dessine chaque tag de tags.json sur les images rendues, puis monte une vidéo.

Usage :
    python3 studio-video/blender/apercu_tags.py studio-video/sorties/p1-marche-contre-suivi/blender/apercu

Entrées du dossier : tags.json et les images f_####.png de rendu.py (la k-ième image triée = image k de la vidéo).
Sortie : <dossier>/<id>-tags.mp4. Un tag caché (vêtement masqué par le corps ou hors cadre) n'est pas dessiné.
"""
import glob
import json
import os
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFont


def libelle(produit):
    return produit.replace("-", " ").capitalize()


def police(taille):
    for chemin in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"):
        if os.path.exists(chemin):
            return ImageFont.truetype(chemin, taille)
    return ImageFont.load_default()


def dessiner(image, tags):
    d = ImageDraw.Draw(image)
    w, h = image.size
    r = max(4, w // 90)
    f = police(max(10, w // 40))
    for produit, t in tags.items():
        if not t["visible"]:
            continue
        x, y = t["x"] * w / 100, t["y"] * h / 100
        d.ellipse((x - r - 2, y - r - 2, x + r + 2, y + r + 2), fill=(20, 22, 34))
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255))
        texte = libelle(produit)
        tx, ty = x + 2.5 * r, y - r
        g, hh, dr, b = d.textbbox((tx, ty), texte, font=f)
        d.rounded_rectangle((g - 6, hh - 4, dr + 6, b + 4), radius=8, fill=(20, 22, 34))
        d.text((tx, ty), texte, font=f, fill=(255, 255, 255))
    return image


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    dossier = os.path.abspath(sys.argv[1])
    donnees = json.load(open(os.path.join(dossier, "tags.json")))
    images = sorted(glob.glob(os.path.join(dossier, "f_*.png")))
    if len(images) != len(donnees["images"]):
        sys.exit(f"{len(images)} images pour {len(donnees['images'])} entrées dans tags.json : relancez rendu.py.")
    plan = os.path.basename(os.path.dirname(os.path.dirname(dossier)))
    with tempfile.TemporaryDirectory() as tmp:
        for k, (chemin, entree) in enumerate(zip(images, donnees["images"]), start=1):
            dessiner(Image.open(chemin).convert("RGB"), entree["tags"]).save(os.path.join(tmp, f"t_{k:04d}.png"))
        sortie = os.path.join(dossier, f"{plan}-tags.mp4")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(donnees["fps"]), "-i", os.path.join(tmp, "t_%04d.png"),
                        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", sortie], check=True)
    print("→", sortie)


if __name__ == "__main__":
    main()
