"""Test 1 — voie A : rendu 3D d'un plan Lemoon avec Blender (module Python bpy).

Usage :
    python3 studio-video/blender/rendu.py --plan studio-video/plans/p1-marche-contre-suivi.json --qualite apercu
    python3 studio-video/blender/rendu.py --plan ... --qualite apercu --images 1,40,80   (contrôle rapide)
    python3 studio-video/blender/rendu.py --plan ... --qualite final

Le script lit le plan. Chaque couche est servie par une fonction du registre (TENUES, MOUVEMENTS, CAMERAS).
Une fiche absente du registre arrête le script : il faut écrire sa fonction avant de rendre le plan.

Ressources (CC0, projet MakeHuman / MPFB2) dans studio-video/blender/cache/ : voir telecharger_ressources.sh.
"""
import argparse
import gzip
import json
import math
import os
import subprocess
import sys
from collections import defaultdict

import bpy  # doit précéder bmesh, bpy_extras et mathutils (le module bpy les installe)
import bmesh
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Quaternion, Vector
from mathutils.kdtree import KDTree

ICI = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ICI, "cache")
FPS = 25
PREROLL = 30  # images calculées avant la vidéo, pour que le tissu se pose
DEBUT = PREROLL + 1  # image de la scène qui devient l'image 1 de la vidéo (Blender refuse les images négatives)
FIN_ANIM = 10 * FPS

QUALITES = {
    "apercu": {"res": (540, 960), "samples": 12, "flou": False},
    "final": {"res": (1080, 1920), "samples": 16, "flou": True},
}

BRAS = ("upperarm", "lowerarm")
MAINS = ("hand", "thumb", "index", "middle", "ring", "pinky")
JAMBES = ("thigh", "calf")
PIEDS = ("foot", "ball")


# ---------------------------------------------------------------- outils

def lin(c):
    """Couleur sRGB (0-1) vers linéaire, pour les matériaux."""
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def materiau(nom, couleur, rugosite=0.6, sheen=0.0, coat=0.0, sss=0.0, bosse=0.0, speculaire=0.5):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*lin(couleur), 1)
    p.inputs["Roughness"].default_value = rugosite
    p.inputs["Specular IOR Level"].default_value = speculaire
    p.inputs["Sheen Weight"].default_value = sheen
    p.inputs["Coat Weight"].default_value = coat
    if sss:
        p.inputs["Subsurface Weight"].default_value = sss
        p.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.2)
        p.inputs["Subsurface Scale"].default_value = 0.01
    if bosse:
        bruit = nt.nodes.new("ShaderNodeTexNoise")
        bruit.inputs["Scale"].default_value = 900.0
        bruit.inputs["Detail"].default_value = 2.0
        b = nt.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = bosse
        nt.links.new(bruit.outputs["Fac"], b.inputs["Height"])
        nt.links.new(b.outputs["Normal"], p.inputs["Normal"])
    return m


def q_axe(axe, degres):
    return Quaternion(Vector(axe), math.radians(degres))


def rot_os(pb, q_armature):
    """Rotation propre d'un os, exprimée dans l'espace armature au repos (les parents s'y ajoutent)."""
    r = pb.bone.matrix_local.to_quaternion()
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = r.inverted() @ q_armature @ r


def loc_os(pb, d_armature):
    r = pb.bone.matrix_local.to_quaternion()
    pb.location = r.inverted() @ Vector(d_armature)


def lisse(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def attacher_a_os(ob, arm, os_):
    """Rattache un objet à un os. La position de l'objet est donnée dans l'espace du squelette au repos
    (comme les pièces de l'avatar) : on n'utilise pas arm.matrix_world, qui dépend de l'image courante."""
    b = arm.data.bones[os_]
    ob.parent = arm
    ob.parent_type = "BONE"
    ob.parent_bone = os_
    ob.matrix_parent_inverse = (b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted()


# ---------------------------------------------------------------- avatar

class Avatar:
    """Maillage MakeHuman mis en forme (femme adulte), squelette, et pièces qui partagent ses indices de sommets."""

    def __init__(self):
        self.verts, self.faces, self.groupe_face = self._lire_obj(os.path.join(CACHE, "base.obj"))
        self._appliquer_cibles()
        sol = min(self.verts[i][2] for f, g in zip(self.faces, self.groupe_face) if g == "body" for i in f)
        self.verts = [(x, y, z - sol) for x, y, z in self.verts]
        self.groupes = defaultdict(set)
        for f, g in zip(self.faces, self.groupe_face):
            self.groupes[g].update(f)
        poids = json.load(open(os.path.join(CACHE, "weights.game_engine.json")))["weights"]
        self.poids = defaultdict(list)
        for os_, liste in poids.items():
            for i, w in liste:
                self.poids[i].append((os_, w))
        self.dominant = {i: max(l, key=lambda t: t[1])[0] for i, l in self.poids.items()}
        self.rig = json.load(open(os.path.join(CACHE, "rig.game_engine.json")))
        self._coupes = {}

    @staticmethod
    def _lire_obj(chemin):
        verts, faces, gf, cur = [], [], [], None
        for ligne in open(chemin):
            if ligne.startswith("v "):
                x, y, z = map(float, ligne.split()[1:4])
                verts.append((x * 0.1, -z * 0.1, y * 0.1))  # MakeHuman : décimètres, Y vers le haut
            elif ligne.startswith("g "):
                cur = ligne.split()[1]
            elif ligne.startswith("f "):
                faces.append([int(t.split("/")[0]) - 1 for t in ligne.split()[1:]])
                gf.append(cur)
        return verts, faces, gf

    def _appliquer_cibles(self):
        # Femme, « young » (25 ans) dans le système MakeHuman, trois origines à 1/3 : silhouette adulte moyenne.
        v = [list(p) for p in self.verts]
        for nom in ("caucasian", "african", "asian"):
            for ligne in gzip.open(os.path.join(CACHE, f"{nom}-female-young.target.gz"), "rt"):
                if not ligne.strip() or ligne.startswith("#"):
                    continue
                i, dx, dy, dz = ligne.split()
                i = int(i)
                v[i][0] += float(dx) * 0.1 / 3
                v[i][1] += -float(dz) * 0.1 / 3
                v[i][2] += float(dy) * 0.1 / 3
        self.verts = [tuple(p) for p in v]

    def point_rig(self, spec):
        if spec["strategy"] == "CUBE" and spec.get("cube_name") in self.groupes:
            pts = [Vector(self.verts[i]) for i in self.groupes[spec["cube_name"]]]
        elif spec["strategy"] == "MEAN":
            pts = [Vector(self.verts[i]) for i in spec["vertex_indices"]]
        elif spec["strategy"] == "VERTEX":
            pts = [Vector(self.verts[spec["vertex_index"]])]
        else:
            return Vector(spec["default_position"])
        return sum(pts, Vector()) / len(pts)

    def armature(self, scene):
        data = bpy.data.armatures.new("Squelette")
        arm = bpy.data.objects.new("Squelette", data)
        scene.collection.objects.link(arm)
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode="EDIT")
        ebs = {}
        for nom, b in self.rig.items():
            eb = data.edit_bones.new(nom)
            eb.head = self.point_rig(b["head"])
            eb.tail = self.point_rig(b["tail"])
            if (eb.tail - eb.head).length < 1e-4:
                eb.tail = eb.head + Vector((0, 0, 0.02))
            eb.roll = b.get("roll", 0.0)
            ebs[nom] = eb
        for nom, b in self.rig.items():
            if b["parent"]:
                ebs[nom].parent = ebs[b["parent"]]
                ebs[nom].use_connect = bool(b.get("use_connect", False))
        bpy.ops.object.mode_set(mode="OBJECT")
        return arm

    def piece(self, nom, faces, arm, mat, ecart=0.0, subsurf=True, collision=0.0, arrondi=0, forme=None, ecart_poids=None):
        """Crée une pièce avec les sommets de l'avatar qu'elle utilise. Retourne l'objet et la table ancien→nouvel indice.
        arrondi : passes de lissage de la forme.
        forme(indice, Vector) -> Vector : déplace des sommets au repos (tombé d'un manteau, bord droit).
        ecart_poids(Vector) -> 0..1 : module l'écart sommet par sommet (pantalon plus ample à la cuisse qu'à la cheville)."""
        utilises = sorted({i for f in faces for i in f})
        nouv = {old: k for k, old in enumerate(utilises)}
        pos = [tuple(forme(i, Vector(self.verts[i]))) if forme else self.verts[i] for i in utilises]
        me = bpy.data.meshes.new(nom)
        me.from_pydata(pos, [], [[nouv[i] for i in f] for f in faces])
        me.update()
        me.shade_smooth()
        ob = bpy.data.objects.new(nom, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = arm
        groupes = {}
        for old in utilises:
            for os_, w in self.poids.get(old, []):
                if os_ not in groupes:
                    groupes[os_] = ob.vertex_groups.new(name=os_)
                groupes[os_].add([nouv[old]], w, "REPLACE")
        if arrondi:
            lis = ob.modifiers.new("Arrondi", "SMOOTH")
            lis.factor = 1.0
            lis.iterations = arrondi
        if ecart:
            d = ob.modifiers.new("Ecart", "DISPLACE")
            d.direction = "NORMAL"
            d.mid_level = 0.0
            d.strength = ecart
            if ecart_poids:
                g = ob.vertex_groups.new(name="ecart")  # aucun os ne porte ce nom : le squelette l'ignore
                for old in utilises:
                    g.add([nouv[old]], ecart_poids(Vector(self.verts[old])), "REPLACE")
                d.vertex_group = "ecart"
        a = ob.modifiers.new("Armature", "ARMATURE")
        a.object = arm
        if collision:
            ob.modifiers.new("Collision", "COLLISION")
            ob.collision.thickness_outer = collision
            ob.collision.cloth_friction = 5.0
        if subsurf:
            s = ob.modifiers.new("Lissage", "SUBSURF")
            s.levels = 0
            s.render_levels = 1
        me.materials.append(mat)
        return ob, nouv

    def faces_de(self, groupe, filtre=None):
        out = []
        for f, g in zip(self.faces, self.groupe_face):
            if g == groupe and (filtre is None or filtre(self._centre_face(f), self._dom_face(f))):
                out.append(f)
        return out

    def _centre_face(self, f):
        return sum((Vector(self.verts[i]) for i in f), Vector()) / len(f)

    def _dom_face(self, f):
        votes = defaultdict(float)
        for i in f:
            for os_, w in self.poids.get(i, []):
                votes[os_] += w
        return max(votes, key=votes.get) if votes else ""

    def coupe(self, z, demi=0.02):
        """Centre et demi-largeurs du tronc à la hauteur z (bras exclus)."""
        pts = [Vector(self.verts[i]) for i in self.groupes["body"]
               if abs(self.verts[i][2] - z) < demi and not self.dominant.get(i, "").startswith(BRAS + MAINS)]
        cx = sum(p.x for p in pts) / len(pts)
        cy = sum(p.y for p in pts) / len(pts)
        return cx, cy, max(abs(p.x - cx) for p in pts), max(abs(p.y - cy) for p in pts)

    def normales(self):
        """Normale de chaque sommet du corps au repos (moyenne des faces voisines)."""
        if not hasattr(self, "_normales"):
            n = defaultdict(Vector)
            for f, g in zip(self.faces, self.groupe_face):
                if g != "body":
                    continue
                p = [Vector(self.verts[i]) for i in f]
                fn = (p[1] - p[0]).cross(p[2] - p[0])
                for i in f:
                    n[i] += fn
            self._normales = {i: v.normalized() for i, v in n.items() if v.length > 0}
        return self._normales

    def etendue(self, z, cx, cy, demi=0.015):
        """Demi-largeur, profondeur avant et profondeur arrière du corps à la hauteur z, autour du centre (cx, cy). Bras exclus."""
        pts = [self.verts[i] for i in self.groupes["body"]
               if abs(self.verts[i][2] - z) < demi and not self.dominant.get(i, "").startswith(BRAS + MAINS)]
        if not pts:
            return None
        return max(abs(p[0] - cx) for p in pts), max(cy - p[1] for p in pts), max(p[1] - cy for p in pts)

    def poids_tronc(self):
        """Fonction : point -> poids des os du tronc du sommet de corps le plus proche. Une pièce qui suit le tronc
        (jupe épinglée, ceinture) bouge ainsi exactement comme le haut du manteau."""
        tronc = ("pelvis", "spine_01", "spine_02", "spine_03")
        idx = [i for i in self.groupes["body"] if self.dominant.get(i) in tronc]
        kd = KDTree(len(idx))
        for k, i in enumerate(idx):
            kd.insert(self.verts[i], k)
        kd.balance()

        def poids(p):
            _co, k, _d = kd.find(p)
            liste = [(o, w) for o, w in self.poids[idx[k]] if o in tronc]
            total = sum(w for _, w in liste)
            return [(o, w / total) for o, w in liste] if total else [("pelvis", 1.0)]
        return poids


def enveloppe_convexe(points):
    """Enveloppe convexe 2D (chaîne monotone d'Andrew), sens trigonométrique."""
    pts = sorted(set(points))
    if len(pts) < 3:
        return pts

    def tour(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    bas, haut = [], []
    for p in pts:
        while len(bas) >= 2 and tour(bas[-2], bas[-1], p) <= 0:
            bas.pop()
        bas.append(p)
    for p in reversed(pts):
        while len(haut) >= 2 and tour(haut[-2], haut[-1], p) <= 0:
            haut.pop()
        haut.append(p)
    return bas[:-1] + haut[:-1]


def rayon_vers(poly, c, d):
    """Distance du point c au bord du polygone convexe poly, dans la direction d (vecteur unitaire 2D)."""
    best = 0.0
    for k in range(len(poly)):
        px, py = poly[k]
        qx, qy = poly[(k + 1) % len(poly)]
        ex, ey = qx - px, qy - py
        den = d[0] * ey - d[1] * ex
        if abs(den) < 1e-12:
            continue
        wx, wy = px - c[0], py - c[1]
        t = (wx * ey - wy * ex) / den
        u = (wx * d[1] - wy * d[0]) / den
        if t > 0 and -1e-9 <= u <= 1 + 1e-9:
            best = max(best, t)
    return best


def draper_haut(av, faces, bords, z_bas, z_haut, centre, pas_z=0.01, n_dir=144, iterations=30):
    """Tombé du haut du manteau, sans « bonnets » ni plis sous la poitrine.
    1) Chaque coupe horizontale du corps (bras exclus) devient son enveloppe convexe : le tissu fait pont entre les seins.
    2) Dans chaque direction, le profil vertical va en ligne droite du haut de la poitrine au point le plus saillant
       (majorante concave), puis pend tout droit dessous. Près de la ceinture (z_bas), il rentre : manteau ceinturé.
    3) Les sommets sont posés sur cette surface, puis relâchés dessus (lissage + reprojection) : les faces du dessous
       des seins ne se replient plus. Les sommets du bord et ceux hors zone restent fixes.
    Retourne {indice: Vector} : la position au repos des sommets de la zone (z_bas < z < z_haut, bras exclus)."""
    cx, cy = centre
    tranches = defaultdict(list)
    for i in av.groupes["body"]:
        x, y, z = av.verts[i]
        if z_bas - 0.05 < z < z_haut + 0.03 and not av.dominant.get(i, "").startswith(BRAS + MAINS):
            tranches[round(z / pas_z)].append((round(x, 4), round(y, 4)))
    k0, k1 = round(z_bas / pas_z) - 2, round(z_haut / pas_z)
    nk = k1 - k0 + 1
    dirs = [(math.cos(2 * math.pi * j / n_dir), math.sin(2 * math.pi * j / n_dir)) for j in range(n_dir)]
    corps = [[0.0] * nk for _ in range(n_dir)]
    for n in range(nk):
        k = k0 + n
        coque = enveloppe_convexe([p for kk in (k - 1, k, k + 1) for p in tranches.get(kk, ())])
        if len(coque) >= 3:
            for j, d in enumerate(dirs):
                corps[j][n] = rayon_vers(coque, (cx, cy), d)
    manteau = []
    n_min = min(nk - 1, round((z_bas + 0.05) / pas_z) - k0)
    for j in range(n_dir):
        r = corps[j]
        na = max(range(n_min, nk), key=lambda n: r[n])        # point le plus saillant (le buste, devant)
        env = []                                             # enveloppe supérieure des points (z, rayon), au-dessus
        for n in range(na, nk):
            p = ((k0 + n) * pas_z, r[n])
            while len(env) >= 2 and ((env[-1][0] - env[-2][0]) * (p[1] - env[-2][1])
                                     - (env[-1][1] - env[-2][1]) * (p[0] - env[-2][0])) >= 0:
                env.pop()
            env.append(p)
        m = r[:]
        e = 0
        for n in range(na, nk):
            z = (k0 + n) * pas_z
            while e < len(env) - 2 and env[e + 1][0] <= z:
                e += 1
            (za, ra), (zb, rb) = env[e], env[min(e + 1, len(env) - 1)]
            m[n] = max(r[n], ra + (rb - ra) * ((z - za) / (zb - za) if zb > za else 0.0))
        for n in range(na - 1, -1, -1):                      # dessous : le tissu pend
            m[n] = max(r[n], m[n + 1])
        manteau.append(m)

    def rayon(x, y, z):
        jf = (math.atan2(y - cy, x - cx) % (2 * math.pi)) / (2 * math.pi) * n_dir
        j0 = int(jf) % n_dir
        a = jf - int(jf)
        j1 = (j0 + 1) % n_dir
        nf = min(max(z / pas_z - k0, 0.0), nk - 1.0)
        n0 = int(nf)
        b = nf - n0
        n1 = min(n0 + 1, nk - 1)

        def bil(t):
            return (t[j0][n0] * (1 - b) + t[j0][n1] * b) * (1 - a) + (t[j1][n0] * (1 - b) + t[j1][n1] * b) * a
        rc = bil(corps)
        return rc + (bil(manteau) - rc) * lisse((z - z_bas) / 0.10)

    def projeter(p):
        dx, dy = p.x - cx, p.y - cy
        r0 = math.hypot(dx, dy)
        if r0 < 1e-6:
            return p
        r1 = rayon(p.x, p.y, p.z)
        return Vector((cx + dx * r1 / r0, cy + dy * r1 / r0, p.z))

    voisins = defaultdict(set)
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]):
            voisins[a].add(b)
            voisins[b].add(a)
    pos = {i: Vector(av.verts[i]) for i in voisins}
    zone = [i for i in voisins if z_bas < av.verts[i][2] < z_haut and not av.dominant.get(i, "").startswith(BRAS + MAINS)]
    for i in zone:
        pos[i] = projeter(pos[i])
    libres = [i for i in zone if i not in bords]
    for _ in range(iterations):
        nouv = {}
        for i in libres:
            moy = sum((pos[v] for v in voisins[i]), Vector()) / len(voisins[i])
            nouv[i] = projeter(pos[i].lerp(moy, 0.6))
        pos.update(nouv)
    return {i: pos[i] for i in zone}


# ---------------------------------------------------------------- tenues (Atelier)

def tenue_v001(av, arm, scene):
    """Atelier V-001 : trench gabardine sable mi-mollet ouvert, maille crème, pantalon fuselé encre, mocassins encre."""
    rest = {n: (av.point_rig(b["head"]), av.point_rig(b["tail"])) for n, b in av.rig.items()}
    z_cheville = rest["calf_l"][1].z
    z_genou = rest["thigh_l"][1].z
    z_taille = rest["spine_02"][0].z          # taille haute
    z_cou = rest["neck_01"][0].z
    z_poitrine = rest["spine_03"][0].z + 0.06
    z_hanche = rest["thigh_l"][0].z
    epaule = rest["upperarm_l"][0].z

    peau = materiau("Peau", (0.70, 0.50, 0.40), rugosite=0.45, sss=0.25)
    sable = materiau("Gabardine sable", (0.76, 0.66, 0.49), rugosite=0.78, sheen=0.15, bosse=0.04)
    creme = materiau("Mérinos crème", (0.92, 0.88, 0.79), rugosite=0.92, sheen=0.5, bosse=0.08)
    encre = materiau("Laine encre", (0.13, 0.15, 0.24), rugosite=0.72, sheen=0.1, bosse=0.03)
    cuir = materiau("Cuir encre", (0.07, 0.08, 0.12), rugosite=0.32, coat=0.35)
    cheveux = materiau("Cheveux", (0.07, 0.05, 0.035), rugosite=0.8, speculaire=0.0)   # mat : sinon le contre-jour rasant fait une calotte blanche

    objets = {}
    # Peau : seulement ce qui se voit (visage, cou, mains, poignets, chevilles). Sous les vêtements, pas de peau :
    # elle ne peut donc pas traverser le tissu. Pas de collision : les mains ne tirent plus la jupe.
    mains_repos = [rest[f"hand_{s}"][0] for s in "lr"]

    def peau_visible(c, d):
        if d in ("head", "neck_01") or d.startswith(MAINS):
            return True
        if c.z > z_cou - 0.04 and not d.startswith(BRAS):
            return True
        if d.startswith("lowerarm") and min((c - m).length for m in mains_repos) < 0.06:
            return True
        return z_cheville - 0.025 < c.z < z_cheville + 0.06
    objets["peau"], _ = av.piece("Peau", av.faces_de("body", peau_visible), arm, peau)

    # Pantalon fuselé : forme d'aide « collant », coupée à la cheville. Aisance : 1 cm à la taille, 2 cm à la hanche, 1,2 cm à la cheville.
    def ecart_pantalon(z):
        if z >= z_hanche:
            return 0.010 + 0.010 * lisse((z_taille - z) / (z_taille - z_hanche))
        return 0.012 + 0.008 * lisse((z - z_cheville) / (z_hanche - z_cheville))
    pant, idx_pant = av.piece("Pantalon", av.faces_de("helper-tights", lambda c, d: z_cheville + 0.035 < c.z < z_taille + 0.01),
                              arm, encre, ecart=0.020, ecart_poids=lambda p: ecart_pantalon(p.z) / 0.020,
                              collision=0.012, arrondi=3)
    objets["pantalon"] = pant

    # Maille : tronc, de la taille au cou.
    maille, idx_maille = av.piece("Maille", av.faces_de("body", lambda c, d: z_taille - 0.03 < c.z < z_cou - 0.01 and not d.startswith(BRAS + MAINS)),
                                  arm, creme, ecart=0.006)
    objets["maille"] = maille

    # Mocassins : le pied du « collant » n'a pas d'orteils.
    objets["mocassins"], _ = av.piece("Mocassins", av.faces_de("helper-tights", lambda c, d: c.z < z_cheville - 0.01),
                                      arm, cuir, ecart=0.006, arrondi=2)

    # Haut du trench : tronc et manches jusqu'au poignet, devant ouvert, jusqu'à la ceinture (la jupe prend le relais).
    def haut_trench(c, d):
        if d.startswith(MAINS + JAMBES + PIEDS) or d in ("neck_01", "head") or c.z > z_cou - 0.005 or c.z < z_taille - 0.03:
            return False
        if d.startswith(BRAS):
            return True
        return not (c.y < -0.02 and abs(c.x) < 0.055)
    faces_trench = av.faces_de("body", haut_trench)
    aretes = defaultdict(int)
    for f in faces_trench:
        for a, b2 in zip(f, f[1:] + f[:1]):
            aretes[(min(a, b2), max(a, b2))] += 1
    bords = {i for (a, b2), n in aretes.items() if n == 1 for i in (a, b2)}
    # Haut du buste : le point du devant le plus en avant (hors bras).
    devant_torse = [i for i in av.groupes["body"] if 0.04 < abs(av.verts[i][0]) < 0.13 and z_taille < av.verts[i][2] < z_cou - 0.05
                    and not av.dominant.get(i, "").startswith(BRAS + MAINS)]
    z_buste = av.verts[min(devant_torse, key=lambda i: av.verts[i][1])][2]
    cx_t, cy_t, _rx, _ry = av.coupe(z_buste)
    drape = draper_haut(av, faces_trench, bords, z_taille - 0.03, z_cou - 0.03, (cx_t, cy_t))

    # Encolure : le bord du haut suit les faces du maillage et fait des dents. On lisse sa hauteur le long du bord.
    voisins_bord = defaultdict(set)
    for (a, b2), n in aretes.items():
        if n == 1:
            voisins_bord[a].add(b2)
            voisins_bord[b2].add(a)
    encolure = {i: av.verts[i][2] for i in bords if av.verts[i][2] > z_cou - 0.06 and not av.dominant.get(i, "").startswith(BRAS)}
    for _ in range(12):
        encolure = {i: 0.5 * z + 0.5 * sum(encolure.get(v, av.verts[v][2]) for v in voisins_bord[i]) / len(voisins_bord[i])
                    for i, z in encolure.items()}

    # Bord du devant : 1) les sommets du bord (arêtes à une seule face) vont exactement à 6,2 cm du milieu : bord droit ;
    # 2) la bande 3,5–8 cm est ramenée sur 6,8–8 cm (ordre gardé, aucune face ne se replie) ;
    # 3) la bande est mise à plat, au niveau du tissu situé juste à côté (8–11 cm) : plus de pli sur la poitrine.
    def bande(i, x, y, z):
        return y < -0.02 and abs(x) < 0.08 and z_taille - 0.02 < z < z_cou - 0.02 and not av.dominant.get(i, "").startswith(BRAS)
    bord = {i for i in bords if bande(i, *av.verts[i])}
    niveau = defaultdict(lambda: 1e9)   # (côté, tranche de 1 cm) -> y le plus en avant du tissu voisin
    for i in {i for f in faces_trench for i in f}:
        x, y, z = av.verts[i]
        if 0.08 <= abs(x) <= 0.11 and y < -0.02:
            cle = (x > 0, round(z / 0.01))
            niveau[cle] = min(niveau[cle], drape[i].y if i in drape else y)

    def forme_trench(i, p):
        if i in drape:
            p = drape[i].copy()
        if i in encolure:
            p.z = encolure[i]
        x, _y, z = av.verts[i]
        if bande(i, x, p.y, z):
            voisins = [niveau[(x > 0, round(z / 0.01) + k)] for k in (-1, 0, 1)]
            ref = min(voisins)
            if ref < 1e8:
                p.y = min(p.y, ref)
            p.x = math.copysign(0.062 if i in bord else 0.068 + (max(abs(x), 0.035) - 0.035) * (0.08 - 0.068) / (0.08 - 0.035), x)
        return p
    trench, idx_trench = av.piece("Trench", faces_trench, arm, sable, ecart=0.022, forme=forme_trench)
    objets["trench"] = trench

    # Jupe du trench : tissu simulé, de la taille à mi-mollet (108 cm depuis l'épaule).
    # Le haut épouse la taille et les hanches (épinglé), le bas s'évase et s'ouvre devant.
    poids_tronc = av.poids_tronc()
    z_haut = z_taille + 0.005
    z_ourlet = max(0.22, epaule - 1.08)
    cx, cy, _rx, _ry = av.coupe(z_hanche)
    lignes, colonnes = 32, 72
    pts, faces, rangs = [], [], []
    ax = av_ = ar = 0.0
    for r in range(lignes):
        v = r / (lignes - 1)
        z = z_haut + (z_ourlet - z_haut) * v
        e = av.etendue(z, cx, cy) if z > z_genou + 0.12 else None
        if e:
            marge = ecart_pantalon(z) + 0.026        # pantalon, distance de collision, aisance
            ax, av_, ar = max(ax, e[0] + marge), max(av_, e[1] + marge), max(ar, e[2] + marge)
        evase = lisse((z_hanche - z) / (z_hanche - z_ourlet)) if z < z_hanche else 0.0
        rx_r, rv_r, rr_r = ax + 0.09 * evase, av_ + 0.06 * evase, ar + 0.07 * evase
        ouv = 2 * math.asin(min(0.9, 0.062 / rx_r)) + math.radians(24) * v ** 1.2   # le devant s'ouvre vers le bas
        rangs.append((z, rx_r, rv_r, rr_r, ouv))
        for c in range(colonnes):
            a = math.radians(-90) + ouv / 2 + (2 * math.pi - ouv) * c / (colonnes - 1)
            pts.append((cx + rx_r * math.cos(a), cy + (rr_r if math.sin(a) > 0 else rv_r) * math.sin(a), z))
    for r in range(lignes - 1):
        for c in range(colonnes - 1):
            i = r * colonnes + c
            faces.append([i, i + 1, i + colonnes + 1, i + colonnes])
    me = bpy.data.meshes.new("Jupe trench")
    me.from_pydata(pts, [], faces)
    me.shade_smooth()
    jupe = bpy.data.objects.new("Jupe trench", me)
    scene.collection.objects.link(jupe)
    jupe.parent = arm
    groupes = {}
    for k, p in enumerate(pts):
        for o, w in poids_tronc(p):
            if o not in groupes:
                groupes[o] = jupe.vertex_groups.new(name=o)
            groupes[o].add([k], w, "REPLACE")
    g_pin = jupe.vertex_groups.new(name="epingle")
    for r, (z, *_reste) in enumerate(rangs):
        w = 1.0 if z >= z_hanche + 0.03 else 0.85 * lisse((z - (z_hanche - 0.05)) / 0.08)
        if w > 0.01:
            g_pin.add([r * colonnes + c for c in range(colonnes)], w, "REPLACE")
    jupe.modifiers.new("Armature", "ARMATURE").object = arm
    cl = jupe.modifiers.new("Tissu", "CLOTH")
    s = cl.settings
    s.quality = 10
    s.mass = 0.3                       # gabardine 260 g/m² : tissu lourd
    s.tension_stiffness = 30
    s.compression_stiffness = 30
    s.shear_stiffness = 10
    s.bending_stiffness = 6.0          # tombé raide de la gabardine
    s.air_damping = 1.0
    s.vertex_group_mass = "epingle"
    s.pin_stiffness = 1.0
    cl.collision_settings.distance_min = 0.008
    cl.collision_settings.use_self_collision = False
    cl.point_cache.frame_start = 1
    cl.point_cache.frame_end = DEBUT + FIN_ANIM
    jupe.modifiers.new("Epaisseur", "SOLIDIFY").thickness = 0.004
    lis = jupe.modifiers.new("Lissage", "SUBSURF")
    lis.levels = 0
    lis.render_levels = 1
    jupe.data.materials.append(sable)
    objets["jupe"] = jupe

    # Ceinture nouée dans le dos : un anneau ouvert devant, posé sur le haut de la jupe, avec les mêmes poids qu'elle.
    z0, rx0, rv0, rr0, _ouv = rangs[0]
    anneau, n = [], 48
    for k in range(n + 1):
        a = math.radians(-90 + 22 + (360 - 44) * k / n)
        for dz in (-0.022, 0.022):
            anneau.append((cx + (rx0 + 0.008) * math.cos(a), cy + ((rr0 if math.sin(a) > 0 else rv0) + 0.008) * math.sin(a), z0 - 0.02 + dz))
    me = bpy.data.meshes.new("Ceinture")
    me.from_pydata(anneau, [], [[2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1] for k in range(n)])
    me.shade_smooth()
    ceinture = bpy.data.objects.new("Ceinture", me)
    scene.collection.objects.link(ceinture)
    ceinture.parent = arm
    groupes = {}
    for k, p in enumerate(anneau):
        for o, w in poids_tronc(p):
            if o not in groupes:
                groupes[o] = ceinture.vertex_groups.new(name=o)
            groupes[o].add([k], w, "REPLACE")
    ceinture.data.materials.append(sable)
    ceinture.modifiers.new("Armature", "ARMATURE").object = arm
    ceinture.modifiers.new("Epaisseur", "SOLIDIFY").thickness = 0.006

    # Revers crantés et col (fiche : « wide notched lapels »). Ils couvrent le haut du bord avant et l'encolure.
    # Posés sur la surface visible du trench (sommet + écart de 2,2 cm le long de la normale), avec les poids du sommet
    # de trench le plus proche : ils bougent exactement comme le haut du manteau.
    me_t = trench.data
    ancien = {k: old for old, k in idx_trench.items()}
    torse_t = [k for k in ancien if not av.dominant.get(ancien[k], "").startswith(BRAS + MAINS)]
    devant_t = [k for k in torse_t if me_t.vertices[k].normal.y < -0.3 and me_t.vertices[k].co.y < cy_t]
    kd_devant = KDTree(len(devant_t))
    for n, k in enumerate(devant_t):
        kd_devant.insert((me_t.vertices[k].co.x, me_t.vertices[k].co.z, 0.0), n)
    kd_devant.balance()
    kd_torse = KDTree(len(torse_t))
    for n, k in enumerate(torse_t):
        kd_torse.insert(me_t.vertices[k].co, n)
    kd_torse.balance()

    def sur_trench(x, z, jeu=0.003):
        """Point (x, z) posé sur la face avant visible du trench, plus un jeu."""
        acc, tot = Vector(), 0.0
        for _co, n, d in kd_devant.find_n((x, z, 0.0), 4):
            v = me_t.vertices[devant_t[n]]
            w = 1.0 / max(d, 1e-4)
            acc += (v.co + 0.022 * v.normal) * w
            tot += w
        return Vector((x, acc.y / tot - jeu, z))

    def piece_du_trench(nom, pts, faces, epaisseur):
        me = bpy.data.meshes.new(nom)
        me.from_pydata(pts, [], faces)
        me.shade_smooth()
        ob = bpy.data.objects.new(nom, me)
        scene.collection.objects.link(ob)
        ob.parent = arm
        groupes = {}
        for k, p in enumerate(pts):
            _co, n, _d = kd_torse.find(p)
            for o, w in av.poids.get(ancien[torse_t[n]], [("spine_03", 1.0)]):
                if o not in groupes:
                    groupes[o] = ob.vertex_groups.new(name=o)
                groupes[o].add([k], w, "REPLACE")
        ob.modifiers.new("Armature", "ARMATURE").object = arm
        sol = ob.modifiers.new("Epaisseur", "SOLIDIFY")
        sol.thickness, sol.offset = epaisseur, 0.0
        lis = ob.modifiers.new("Lissage", "SUBSURF")
        lis.levels = 0
        lis.render_levels = 1
        me.materials.append(sable)
        return ob

    # Revers : du point de cassure (sous le buste) à l'encolure ; le plus large (7,5 cm) au cran, juste sous l'encolure.
    z_cass, z_gorge, z_cran = z_buste - 0.05, z_cou - 0.03, z_cou - 0.05
    u_cran = (z_cran - z_cass) / (z_gorge - z_cass)
    nu, nv = 18, 6
    gorges = {}
    for s in (1, -1):
        pts = []
        for a in range(nu + 1):
            u = a / nu
            larg = 0.004 + 0.071 * u / u_cran if u <= u_cran else 0.075 - 0.030 * (u - u_cran) / (1 - u_cran)
            for c in range(nv + 1):
                v = c / nv
                z = z_cass + (z_gorge - z_cass) * u + 0.012 * v * min(1.0, u / u_cran)   # bord extérieur un peu relevé
                pts.append(tuple(sur_trench(s * (0.060 + larg * v), z)))
        faces = [[a * (nv + 1) + c, a * (nv + 1) + c + 1, (a + 1) * (nv + 1) + c + 1, (a + 1) * (nv + 1) + c]
                 for a in range(nu) for c in range(nv)]
        if s < 0:
            faces = [f[::-1] for f in faces]   # normale vers l'extérieur des deux côtés
        gorges[s] = Vector(pts[nu * (nv + 1) + nv // 2])   # le col se pose au milieu du haut du revers
        objets[f"revers_{'l' if s > 0 else 'r'}"] = piece_du_trench(f"Revers {'l' if s > 0 else 'r'}", pts, faces, 0.004)

    # Col : il part du haut d'un revers, passe derrière la nuque et rejoint l'autre revers. Profil : un pied de 2,5 cm
    # qui monte, un pli, puis un rabat qui retombe vers l'extérieur sur les épaules.
    nx, ny = rest["neck_01"][0].x, rest["neck_01"][0].y
    cou = av.etendue(z_cou - 0.01, nx, ny)
    rx_c, ry_c = cou[0] + 0.025, cou[2] + 0.028
    profil = [(0.0, 0.0), (0.002, 0.013), (0.004, 0.025), (0.010, 0.033), (0.022, 0.026), (0.034, 0.012)]   # (vers l'extérieur, vers le haut)
    a0 = math.atan2(gorges[1].y - ny, gorges[1].x - nx)
    a1 = math.atan2(gorges[-1].y - ny, gorges[-1].x - nx) % (2 * math.pi)

    def ellipse(a):
        return Vector((nx + rx_c * math.cos(a), ny + ry_c * math.sin(a), 0.0))
    ecart_l, ecart_r = gorges[1] - ellipse(a0), gorges[-1] - ellipse(a1)
    z_nuque = z_cou - 0.015
    n_a, n_h = 48, len(profil) - 1
    pts = []
    for k in range(n_a + 1):
        t = k / n_a
        wl, wr = lisse(1 - 2 * t), lisse(2 * t - 1)
        p = ellipse(a0 + (a1 - a0) * t) + ecart_l * wl + ecart_r * wr
        z0 = z_nuque + (gorges[1].z - z_nuque) * wl + (gorges[-1].z - z_nuque) * wr
        echelle = 1.0 - 0.3 * max(wl, wr)       # col un peu plus bas aux pointes, sur les revers
        d = Vector((p.x - nx, p.y - ny, 0.0)).normalized()
        for dr, dz in profil:
            q = p + d * (dr * echelle)
            pts.append((q.x, q.y, z0 + dz * echelle))
    faces = [[k * (n_h + 1) + m, (k + 1) * (n_h + 1) + m, (k + 1) * (n_h + 1) + m + 1, k * (n_h + 1) + m + 1]
             for k in range(n_a) for m in range(n_h)]
    objets["col"] = piece_du_trench("Col", pts, faces, 0.005)

    # Cheveux tirés en chignon bas, yeux.
    # La forme d'aide est une chevelure longue : on garde le dessus et l'arrière du crâne (cheveux tirés).
    tete = rest["head"][0]
    z_oeil = av.point_rig({"strategy": "CUBE", "cube_name": "helper-l-eye"}).z
    def coiffure(c, d):
        if c.y < tete.y - 0.03:                   # devant : ligne du front dégagée
            return c.z > z_oeil + 0.07
        return c.z > z_oeil + 0.035 or (c.y > tete.y + 0.01 and c.z > z_oeil - 0.03)   # derrière : jusqu'au chignon
    objets["cheveux"], _ = av.piece("Cheveux", av.faces_de("helper-hair", coiffure), arm, cheveux, ecart=0.002)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.038, location=(tete.x, tete.y + 0.09, tete.z - 0.005), segments=32, ring_count=16)
    chignon = bpy.context.active_object
    chignon.name = "Chignon"
    chignon.scale = (1.15, 0.85, 0.9)
    chignon.data.materials.append(cheveux)
    bpy.ops.object.shade_smooth()
    attacher_a_os(chignon, arm, "head")
    for cote in ("l", "r"):
        m = bpy.data.materials.new(f"Oeil {cote}")
        m.use_nodes = True
        nt = m.node_tree
        p = nt.nodes["Principled BSDF"]
        p.inputs["Roughness"].default_value = 0.08
        coord = nt.nodes.new("ShaderNodeTexCoord")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.06
        ramp.color_ramp.elements[0].color = (0.005, 0.004, 0.003, 1)
        ramp.color_ramp.elements[1].position = 0.16
        ramp.color_ramp.elements[1].color = (*lin((0.30, 0.20, 0.12)), 1)
        ramp.color_ramp.elements.new(0.20).color = (*lin((0.90, 0.88, 0.86)), 1)
        nt.links.new(coord.outputs["Generated"], sep.inputs["Vector"])
        nt.links.new(sep.outputs["Y"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
        av.piece(f"Oeil {cote}", av.faces_de(f"helper-{cote}-eye"), arm, m, subsurf=False)

    # Points d'ancrage des tags produits : un sommet du vêtement, face à la caméra, choisi au repos.
    def ancre(ob, nouv, x, z):
        meilleur, dmin = None, 1e9
        for old, k in nouv.items():
            if ob.data.vertices[k].normal.y > -0.4:
                continue
            vx, _vy, vz = av.verts[old]
            d = (vx - x) ** 2 + (vz - z) ** 2
            if d < dmin:
                meilleur, dmin = k, d
        return meilleur
    ancres = {
        "trench-sable": (trench, ancre(trench, idx_trench, 0.11, z_poitrine)),
        "maille-creme": (maille, ancre(maille, idx_maille, 0.0, z_poitrine - 0.02)),
        "pantalon-encre": (pant, ancre(pant, idx_pant, -0.10, (z_genou + z_hanche) / 2)),
    }
    return objets, ancres


# ---------------------------------------------------------------- mouvements (Anima, Cadence)

def angle_pole(base, ik_os, pole):
    """Angle de pôle pour que le genou vise le point « pole » (formule classique de l'IK Blender)."""
    normale = (ik_os.tail_local - base.head_local).cross(pole - base.head_local)
    axe_proj = normale.cross(base.tail_local - base.head_local)
    x = base.matrix_local.to_3x3().col[0]
    a = x.angle(axe_proj)
    return -a if x.cross(axe_proj).dot(base.tail_local - base.head_local) > 0 else a


def jambes_ik(arm, scene):
    """IK des jambes : une cible (empty) par pied, que le pied suit aussi en rotation ; un pôle 50 cm devant chaque
    genou, porté par le squelette. Retourne {côté: cible}."""
    pbs, b = arm.pose.bones, arm.data.bones
    cibles = {}
    for cote in ("l", "r"):
        e = bpy.data.objects.new(f"IK pied {cote}", None)
        e.empty_display_size = 0.05
        scene.collection.objects.link(e)
        e.rotation_mode = "QUATERNION"
        cibles[cote] = e
        g = b[f"calf_{cote}"].head_local
        pole = bpy.data.objects.new(f"Pôle genou {cote}", None)
        scene.collection.objects.link(pole)
        pole.parent = arm
        pole.location = (g.x, g.y - 0.5, g.z)
        ik = pbs[f"calf_{cote}"].constraints.new("IK")
        ik.target = e
        ik.pole_target = pole
        ik.pole_angle = angle_pole(b[f"thigh_{cote}"], b[f"calf_{cote}"], Vector(pole.location))
        ik.chain_count = 2
        ik.use_tail = True
        pbs[f"foot_{cote}"].constraints.new("COPY_ROTATION").target = e
    return cibles


def bras_bas(arm, direction):
    """Le repos MakeHuman est en A. Pour chaque bras : la rotation qui amène le bras vers « direction » (donnée pour
    le bras gauche, en miroir à droite), les directions de repos du bras et de l'avant-bras, l'axe de flexion du coude."""
    b = arm.data.bones
    bras = {}
    for cote, signe in (("l", 1), ("r", -1)):
        u = (b[f"upperarm_{cote}"].tail_local - b[f"upperarm_{cote}"].head_local).normalized()
        f = (b[f"lowerarm_{cote}"].tail_local - b[f"lowerarm_{cote}"].head_local).normalized()
        q_bas = u.rotation_difference(Vector((signe * direction[0], direction[1], direction[2])).normalized())
        bras[cote] = (q_bas, u, f, u.cross(Vector((0, -1, 0))).normalized())
    return bras


def poser_bras(pbs, bras, cote, balance, flexion, image):
    """Balancier du bras (degrés, positif = vers l'avant) et flexion du coude (degrés), avec une clé à l'image donnée."""
    q_bas, u_r, f_r, axe = bras[cote]
    rot_os(pbs[f"upperarm_{cote}"], q_axe((1, 0, 0), -balance) @ q_bas)
    rot_os(pbs[f"lowerarm_{cote}"], f_r.rotation_difference(Quaternion(axe, math.radians(flexion)) @ u_r))
    pbs[f"upperarm_{cote}"].keyframe_insert("rotation_quaternion", frame=image)
    pbs[f"lowerarm_{cote}"].keyframe_insert("rotation_quaternion", frame=image)


def marche_anima_d001(av, arm, scene, bpm):
    """Anima D-001 : marche classique, neutre et régulière. Attaque talon, genou souple, rotation controlatérale du bassin."""
    pas = 60.0 / bpm                  # 90 bpm : 0,667 s par pas
    cycle = 2 * pas
    longueur_pas = 0.56
    vitesse = longueur_pas / pas      # ≈ 0,84 m/s
    appui = 0.58                      # part du cycle où le pied est au sol
    talon, poussee = -14.0, 40.0      # tangage du pied (degrés) : pointe levée à l'attaque, talon levé à la poussée

    pbs = arm.pose.bones
    b = arm.data.bones
    hanche = b["thigh_l"].head_local
    genou = b["calf_l"].head_local
    cheville = b["calf_l"].tail_local
    pointe = b["foot_l"].tail_local
    l_jambe = (genou - hanche).length + (cheville - genou).length
    h_cheville = cheville.z
    avant_pied = (pointe - cheville).length
    levee_max = avant_pied * 0.85 * math.sin(math.radians(poussee))

    cibles = jambes_ik(arm, scene)
    bras = bras_bas(arm, (0.20, 0.03, -1))   # bras le long du corps

    def pied(t, phase):
        u = (t / cycle + phase) % 1.0
        k = math.floor(t / cycle + phase)
        s_contact = vitesse * (k - phase) * cycle + longueur_pas / 2
        if u < appui:
            if u < 0.1:
                tangage = talon * (1 - u / 0.1)
            elif u < 0.38:
                tangage = 0.0
            else:
                tangage = poussee * ((u - 0.38) / (appui - 0.38)) ** 1.6
            return s_contact, h_cheville + avant_pied * 0.85 * math.sin(math.radians(max(0.0, tangage))), tangage
        w = (u - appui) / (1 - appui)
        s = s_contact + vitesse * cycle * lisse(w)
        z = h_cheville + levee_max * (1 - lisse(w)) + 0.055 * math.sin(math.pi * w)
        return s, z, poussee + (talon - poussee) * lisse(w)

    q_pied = {c: b[f"foot_{c}"].matrix_local.to_quaternion() for c in ("l", "r")}
    x_pied = {"l": 0.085, "r": -0.085}

    # Hauteur du bassin : la plus haute qui laisse chaque pied atteindre sa cible, jambe presque tendue (99,5 %).
    # Le bassin monte donc en milieu d'appui et descend au double appui, comme dans une vraie marche.
    portee = 0.995 * l_jambe

    def bassin_brut(t):
        u = (t / cycle) % 1.0
        balan = 0.016 * math.sin(2 * math.pi * u)
        dz = 0.0
        for cote, phase in (("l", 0.0), ("r", 0.5)):
            s, z, _ = pied(t, phase)
            h = b[f"thigh_{cote}"].head_local
            dx = x_pied[cote] - (h.x + balan)
            dy = -s - (h.y - vitesse * t)
            dz = min(dz, z + math.sqrt(max(0.0, portee ** 2 - dx * dx - dy * dy)) - h.z)
        return dz
    brut = {f: bassin_brut((f - DEBUT) / FPS) for f in range(-1, DEBUT + FIN_ANIM + 3)}
    bassin = {f: sum(brut[f + k] for k in range(-2, 3)) / 5 for f in range(1, DEBUT + FIN_ANIM + 1)}  # lissage sur 5 images

    for f in range(1, DEBUT + FIN_ANIM + 1):
        t = (f - DEBUT) / FPS
        u = (t / cycle) % 1.0
        arm.location = (0, -vitesse * t, 0)
        arm.keyframe_insert("location", frame=f)
        for cote, phase in (("l", 0.0), ("r", 0.5)):
            s, z, tangage = pied(t, phase)
            e = cibles[cote]
            e.location = (x_pied[cote], -s, z)
            e.rotation_quaternion = q_axe((1, 0, 0), tangage) @ q_pied[cote]
            e.keyframe_insert("location", frame=f)
            e.keyframe_insert("rotation_quaternion", frame=f)
            rot_os(pbs[f"ball_{cote}"], q_axe((1, 0, 0), -max(0.0, tangage)))
            pbs[f"ball_{cote}"].keyframe_insert("rotation_quaternion", frame=f)
        # Bassin : descente de base, rebond (bas au contact), balancement vers la jambe d'appui, rotation controlatérale.
        lacet = -4.0 * math.cos(2 * math.pi * u)
        loc_os(pbs["pelvis"], (0.016 * math.sin(2 * math.pi * u), 0, bassin[f]))
        rot_os(pbs["pelvis"], q_axe((0, 0, 1), lacet) @ q_axe((0, 1, 0), 2.0 * math.sin(2 * math.pi * u)))
        rot_os(pbs["spine_02"], q_axe((0, 0, 1), -1.4 * lacet))
        rot_os(pbs["neck_01"], q_axe((0, 0, 1), 0.4 * lacet))
        pbs["pelvis"].keyframe_insert("location", frame=f)
        for n in ("pelvis", "spine_02", "neck_01"):
            pbs[n].keyframe_insert("rotation_quaternion", frame=f)
        # Bras : opposés aux jambes, coude souple.
        for cote, signe in (("l", -1), ("r", 1)):
            balance = 14.0 * signe * math.cos(2 * math.pi * u)
            poser_bras(pbs, bras, cote, balance, 12 + 10 * max(0.0, balance / 14.0), f)
    regler_poles(scene, arm, range(DEBUT, DEBUT + int(round(cycle * FPS)), 2))
    return {"vitesse": vitesse}


def bounce_cadence_d001(av, arm, scene, bpm):
    """Cadence D-001 : bounce step urbain sur 8 comptes, en avant-droite. Un petit pas alterné par compte ; genoux souples ;
    rebond élastique du bassin et du buste à chaque transfert d'appui (en bas sur le compte, en haut sur le « et ») ;
    pieds au ras du sol ; épaules libres ; petits balanciers de bras opposés ; regard horizontal qui monte un peu."""
    temps = 60.0 / bpm                 # 92 bpm : 0,652 s par compte ; les comptes 1 à 8 tombent entre 0 et 4,6 s
    cycle = 2 * temps                  # un pas de chaque pied
    longueur_pas = 0.16                # petits pas
    vitesse = longueur_pas / temps     # ≈ 0,25 m/s
    cap = math.radians(12.0)           # trajet vers l'avant-droite de la danseuse (sa droite = −X)
    direction = (-math.sin(cap), -math.cos(cap))
    appui = 0.72                       # part du cycle où le pied est au sol
    pose_avant, decolle = 12.0, 22.0   # tangage du pied : posé sur l'avant du pied, talon levé avant de glisser
    levee = 0.018                      # le pied rase le sol : pas de saut
    descente, rebond = 0.03, 0.05      # genoux souples : bassin 3 cm plus bas qu'à la marche, rebond de 5 cm (visible)

    pbs, b = arm.pose.bones, arm.data.bones
    hanche, genou = b["thigh_l"].head_local, b["calf_l"].head_local
    cheville, pointe = b["calf_l"].tail_local, b["foot_l"].tail_local
    l_jambe = (genou - hanche).length + (cheville - genou).length
    h_cheville = cheville.z
    avant_pied = (pointe - cheville).length

    cibles = jambes_ik(arm, scene)
    bras = bras_bas(arm, (0.30, -0.12, -1))   # bras un peu écartés et devant : posture de danse
    q_pied = {c: b[f"foot_{c}"].matrix_local.to_quaternion() for c in ("l", "r")}
    x_pied = {"l": 0.10, "r": -0.10}
    tourne = Matrix.Rotation(-cap, 3, "Z")
    q_cap = Quaternion((0, 0, 1), -cap)
    arm.rotation_mode = "XYZ"
    arm.rotation_euler = (0.0, 0.0, -cap)

    def bas(t, retard=0.0):
        """1 au bas du rebond (sur le compte), 0 en haut (sur le « et »)."""
        return 0.5 + 0.5 * math.cos(2 * math.pi * (t / temps - retard))

    def pied(t, phase):
        """Avance s, hauteur de cheville z et tangage du pied (degrés, + = talon levé), dans le repère du trajet."""
        u = (t / cycle + phase) % 1.0
        k = math.floor(t / cycle + phase)
        s_contact = vitesse * (k - phase) * cycle + longueur_pas / 2
        if u < appui:
            if u < 0.12:
                tangage = pose_avant * (1 - lisse(u / 0.12))        # le talon descend avec le rebond
            elif u < appui - 0.14:
                tangage = 0.0
            else:
                tangage = decolle * lisse((u - appui + 0.14) / 0.14)
            return s_contact, h_cheville + avant_pied * 0.85 * math.sin(math.radians(tangage)), tangage
        w = (u - appui) / (1 - appui)
        tangage = decolle + (pose_avant - decolle) * lisse(w)
        s = s_contact + vitesse * cycle * lisse(w)
        return s, h_cheville + avant_pied * 0.85 * math.sin(math.radians(tangage)) + levee * math.sin(math.pi * w), tangage

    def balan(t):
        """Le poids passe sur le pied qui vient de se poser (gauche sur les comptes impairs)."""
        return 0.022 * math.cos(math.pi * (t / temps - 0.15))

    # Bassin : rebond voulu (bas sur le compte), jamais plus haut que ce que les jambes permettent (98 % de leur longueur).
    portee = 0.98 * l_jambe

    def bassin_brut(t):
        dz = -descente - rebond * bas(t)
        for cote, phase in (("l", 0.0), ("r", 0.5)):
            s, z, _ = pied(t, phase)
            h = b[f"thigh_{cote}"].head_local
            dx = x_pied[cote] - (h.x + balan(t))
            dy = -s - (h.y - vitesse * t)
            dz = min(dz, z + math.sqrt(max(0.0, portee ** 2 - dx * dx - dy * dy)) - h.z)
        return dz
    brut = {f: bassin_brut((f - DEBUT) / FPS) for f in range(-1, DEBUT + FIN_ANIM + 3)}
    bassin = {f: sum(brut[f + k] for k in range(-2, 3)) / 5 for f in range(1, DEBUT + FIN_ANIM + 1)}

    for f in range(1, DEBUT + FIN_ANIM + 1):
        t = (f - DEBUT) / FPS
        u = (t / cycle) % 1.0
        d = bas(t)
        arm.location = (direction[0] * vitesse * t, direction[1] * vitesse * t, 0.0)
        arm.keyframe_insert("location", frame=f)
        for cote, phase in (("l", 0.0), ("r", 0.5)):
            s, z, tangage = pied(t, phase)
            e = cibles[cote]
            e.location = tourne @ Vector((x_pied[cote], -s, z))
            e.rotation_quaternion = q_cap @ q_axe((1, 0, 0), tangage) @ q_pied[cote]
            e.keyframe_insert("location", frame=f)
            e.keyframe_insert("rotation_quaternion", frame=f)
            rot_os(pbs[f"ball_{cote}"], q_axe((1, 0, 0), -max(0.0, tangage)))
            pbs[f"ball_{cote}"].keyframe_insert("rotation_quaternion", frame=f)
        # Bassin : rebond, poids sur le pied d'appui, petite rotation vers le pas ; la hanche libre descend à peine.
        lacet = -4.0 * math.cos(2 * math.pi * u)
        loc_os(pbs["pelvis"], (balan(t), 0, bassin[f]))
        rot_os(pbs["pelvis"], q_axe((0, 0, 1), lacet) @ q_axe((0, 1, 0), -1.5 * math.sin(2 * math.pi * u)))
        # Buste : un peu en avant, il plonge sur chaque compte (rebond élastique) ; épaules en contre-rotation.
        rot_os(pbs["spine_01"], q_axe((1, 0, 0), 2.0))
        rot_os(pbs["spine_02"], q_axe((0, 0, 1), -1.2 * lacet) @ q_axe((1, 0, 0), 1.0 + 4.0 * d))
        rot_os(pbs["spine_03"], q_axe((0, 0, 1), -0.6 * lacet) @ q_axe((1, 0, 0), 1.0 + 3.0 * d))
        # Tête : compense 70 % du buste (regard horizontal, petit hochement sur le temps) et monte de 5° sur les 8 comptes.
        montee = 5.0 * lisse(t / (8 * temps))
        rot_os(pbs["neck_01"], q_axe((0, 0, 1), 0.4 * lacet) @ q_axe((1, 0, 0), -0.7 * (4.0 + 7.0 * d) - montee))
        pbs["pelvis"].keyframe_insert("location", frame=f)
        for n in ("pelvis", "spine_01", "spine_02", "spine_03", "neck_01"):
            pbs[n].keyframe_insert("rotation_quaternion", frame=f)
        # Bras opposés aux jambes, coudes pliés ; épaules libres : elles descendent juste après le rebond
        # et suivent le bras vers l'avant ou l'arrière.
        epaules = 4.0 * bas(t, 0.12)
        for cote, signe in (("l", -1), ("r", 1)):
            balance = 16.0 * signe * math.cos(2 * math.pi * u)
            poser_bras(pbs, bras, cote, balance, 45 + 15 * d, f)
            cote_x = 1 if cote == "l" else -1
            rot_os(pbs[f"clavicle_{cote}"], q_axe((0, 0, 1), -cote_x * 4.0 * balance / 16.0) @ q_axe((0, 1, 0), cote_x * epaules))
            pbs[f"clavicle_{cote}"].keyframe_insert("rotation_quaternion", frame=f)
    regler_poles(scene, arm, range(DEBUT, DEBUT + int(round(cycle * FPS)), 2))
    return {"vitesse": vitesse, "direction": direction}


def regler_poles(scene, arm, images, pas_deg=5, plage_deg=60):
    """Réglage fin de l'angle de pôle de chaque genou : on essaie des angles autour de la valeur calculée
    et on garde celui où le genou plie droit devant (ni vers l'intérieur, ni vers l'extérieur, jamais vers l'arrière)."""
    pbs = arm.pose.bones
    ik = {c: pbs[f"calf_{c}"].constraints["IK"] for c in "lr"}
    base = {c: ik[c].pole_angle for c in "lr"}
    meilleur = {c: (1e9, 0.0) for c in "lr"}
    for k in range(-plage_deg // pas_deg, plage_deg // pas_deg + 1):
        d = math.radians(k * pas_deg)
        for c in "lr":
            ik[c].pole_angle = base[c] + d
        score = {"l": 0.0, "r": 0.0}
        for f in images:
            scene.frame_set(f)
            for c in "lr":
                h, g, a = pbs[f"thigh_{c}"].head, pbs[f"calf_{c}"].head, pbs[f"calf_{c}"].tail
                axe = (a - h).normalized()
                off = (g - h) - axe * (g - h).dot(axe)
                score[c] += abs(off.x) + (1.0 if off.y > 0 else 0.0)   # off.y > 0 : genou vers l'arrière
        for c in "lr":
            if score[c] < meilleur[c][0]:
                meilleur[c] = (score[c], d)
    for c in "lr":
        ik[c].pole_angle = base[c] + meilleur[c][1]
        print(f"Pôle genou {c} : {math.degrees(ik[c].pole_angle):.0f}° (réglage {math.degrees(meilleur[c][1]):+.0f}°)", flush=True)
    scene.frame_set(1)


# ---------------------------------------------------------------- caméras (Travelling)

def position_sujet(mvt, t):
    """Position au sol du sujet à l'instant t. Le mouvement donne la vitesse et la direction du trajet (défaut : vers −Y)."""
    dx, dy = mvt.get("direction", (0.0, -1.0))
    v = mvt.get("vitesse", 0.0)
    return Vector((dx * v * t, dy * v * t, 0.0))


def camera_c019(scene, cam, mvt, duree):
    """C-019 contre-suivi : la caméra recule face au sujet qui avance, à la même vitesse ; cadrage en pied constant.
    Si le trajet part en diagonale, la caméra glisse aussi de côté : le sujet reste au centre."""
    distance, hauteur, plongee = 3.35, 1.40, 7.0
    for f in range(1, DEBUT + FIN_ANIM + 1):
        p = position_sujet(mvt, (f - DEBUT) / FPS)
        cam.location = (p.x, p.y - distance, hauteur)
        cam.rotation_euler = (math.radians(90 - plongee), 0, 0)
        cam.keyframe_insert("location", frame=f)
        cam.keyframe_insert("rotation_euler", frame=f)


def camera_c021(scene, cam, mvt, duree):
    """C-021 cercle complet : 360° à vitesse et distance constantes autour du sujet."""
    distance, hauteur = 3.2, 1.25
    for f in range(1, DEBUT + FIN_ANIM + 1):
        t = (f - DEBUT) / FPS
        a = 2 * math.pi * max(0.0, t) / duree - math.pi / 2
        p = position_sujet(mvt, t)
        cx, cy = p.x, p.y
        cam.location = (cx + distance * math.cos(a), cy + distance * math.sin(a), hauteur)
        cam.rotation_euler = (Vector((cx, cy, 0.95)) - Vector(cam.location)).to_track_quat("-Z", "Y").to_euler()
        cam.keyframe_insert("location", frame=f)
        cam.keyframe_insert("rotation_euler", frame=f)


# ---------------------------------------------------------------- registre : une fonction par fiche

TENUES = {"atelier:tenues-urbaines-automne:V-001": tenue_v001}
MOUVEMENTS = {"anima:demarche-et-foulee:D-001": marche_anima_d001,
              "cadence:danse-urbaine:D-001": bounce_cadence_d001}
CAMERAS = {"travelling:travellings:C-019": camera_c019, "travelling:travellings:C-021": camera_c021}
DECORS = {"libre:studio-neutre": None}


def registre(dico, ref, couche):
    cle = ref.split("#")[0]
    if cle not in dico:
        sys.exit(f"Couche {couche} : la fiche « {ref} » n'a pas encore de fonction dans le registre de rendu.py.")
    return dico[cle]


# ---------------------------------------------------------------- décor

def studio(scene, suivi):
    gris = materiau("Studio gris", (0.70, 0.70, 0.69), rugosite=0.85)
    # Cyclorama : sol, courbe, fond, derrière le point de départ du sujet (+Y).
    prof = [(-14.0 + k * 1.75, 0.0) for k in range(11)]
    r = 1.6
    prof += [(3.5 + r * math.sin(math.radians(90 * k / 12)), r - r * math.cos(math.radians(90 * k / 12))) for k in range(1, 13)]
    prof.append((3.5 + r, 7.0))
    bm = bmesh.new()
    rangs = [[bm.verts.new((x, y, z)) for y, z in prof] for x in (-6.0, 6.0)]
    for k in range(len(prof) - 1):
        bm.faces.new((rangs[0][k], rangs[0][k + 1], rangs[1][k + 1], rangs[1][k]))
    me = bpy.data.meshes.new("Cyclorama")
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    cyc = bpy.data.objects.new("Cyclorama", me)
    scene.collection.objects.link(cyc)
    cyc.data.materials.append(gris)

    def lampe(nom, energie, taille, pos, cible, couleur):
        l = bpy.data.lights.new(nom, "AREA")
        l.energy, l.size, l.color = energie, taille, couleur
        o = bpy.data.objects.new(nom, l)
        scene.collection.objects.link(o)
        o.parent = suivi
        o.location = pos
        o.rotation_euler = (Vector(cible) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    # Lumière rasante douce depuis la gauche de la caméra (ombres longues), débouchage faible à droite, contre-jour.
    lampe("Clé", 650, 1.8, (-3.2, -1.2, 1.25), (0, 0, 0.9), (1.0, 0.93, 0.84))
    lampe("Débouchage", 120, 3.0, (2.8, -2.5, 1.6), (0, 0, 1.0), (0.92, 0.95, 1.0))
    lampe("Contre", 260, 1.2, (0.6, 2.2, 2.6), (0, 0, 1.3), (1.0, 0.97, 0.92))
    monde = bpy.data.worlds.new("Monde")
    monde.use_nodes = True
    monde.node_tree.nodes["Background"].inputs["Color"].default_value = (0.04, 0.04, 0.045, 1)
    scene.world = monde


# ---------------------------------------------------------------- tags produits

def exporter_tags(scene, cam, ancres, dossier, f0, f1):
    """Position de chaque produit sur l'image, en %, et visibilité (rien entre la caméra et le point)."""
    images = []
    for f in range(f0, f1 + 1):
        scene.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        tags = {}
        for produit, (ob, k) in ancres.items():
            ev = ob.evaluated_get(dg)
            p = ev.matrix_world @ ev.data.vertices[k].co
            ndc = world_to_camera_view(scene, cam, p)
            origine = cam.matrix_world.translation
            vers = p - origine
            touche = scene.ray_cast(dg, origine, vers.normalized(), distance=vers.length - 0.02)[0]
            visible = (not touche) and 0 <= ndc.x <= 1 and 0 <= ndc.y <= 1 and ndc.z > 0
            tags[produit] = {"x": round(ndc.x * 100, 2), "y": round((1 - ndc.y) * 100, 2), "visible": bool(visible)}
        images.append({"i": f - f0 + 1, "tags": tags})  # i = numéro d'image dans la vidéo
    with open(os.path.join(dossier, "tags.json"), "w") as fh:
        json.dump({"fps": FPS, "largeur": scene.render.resolution_x, "hauteur": scene.render.resolution_y,
                   "origine": "haut-gauche, en %", "images": images}, fh)


# ---------------------------------------------------------------- principal

def construire_scene(plan, qualite):
    """Construit toute la scène du plan, sans rien rendre. Retourne la scène, la caméra et les ancres des tags."""
    k = plan["couches"]
    duree = plan["format"]["duree_s"]
    bpm = plan["format"].get("bpm", 90)
    tenue = registre(TENUES, k["tenue"]["ref"], "tenue")
    mouvement = registre(MOUVEMENTS, k["mouvement"]["ref"], "mouvement")
    camera = registre(CAMERAS, k["camera"]["ref"], "camera")
    registre(DECORS, k["decor"]["ref"], "decor")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS

    av = Avatar()
    arm = av.armature(scene)
    mvt = mouvement(av, arm, scene, bpm)   # avant la tenue : le réglage des pôles évalue la scène, plus vite sans vêtements
    _objets, ancres = tenue(av, arm, scene)

    suivi = bpy.data.objects.new("Suivi", None)
    scene.collection.objects.link(suivi)
    for f in range(1, DEBUT + FIN_ANIM + 1):
        suivi.location = position_sujet(mvt, (f - DEBUT) / FPS)
        suivi.keyframe_insert("location", frame=f)
    studio(scene, suivi)

    cam_data = bpy.data.cameras.new("Caméra")
    cam_data.lens = 50
    cam_data.sensor_fit = "VERTICAL"
    cam_data.sensor_height = 36
    cam = bpy.data.objects.new("Caméra", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    camera(scene, cam, mvt, duree)

    q = QUALITES[qualite]
    r = scene.render
    r.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = q["samples"]
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    r.resolution_x, r.resolution_y = q["res"]
    r.resolution_percentage = 100
    r.use_motion_blur = q["flou"]
    r.motion_blur_shutter = 0.4
    r.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except TypeError:
        pass
    scene.frame_start = 1
    scene.frame_end = DEBUT + int(duree * FPS) - 1
    return scene, cam, ancres


def cuire_tissu(scene):
    """Calcule et garde la simulation du tissu (bake). Sans cela, le rendu recalcule la scène et perd le tissu."""
    # Pas de calcul au-delà de la dernière image utile.
    for ob in scene.objects:
        for m in ob.modifiers:
            if m.type == "CLOTH":
                m.point_cache.frame_end = scene.frame_end
    scene.frame_set(1)
    try:
        bpy.ops.ptcache.bake_all(bake=True)
        return
    except RuntimeError as e:
        print("Bake impossible, calcul pas à pas :", e, flush=True)
    for f in range(scene.frame_start, scene.frame_end + 1):
        scene.frame_set(f)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--plan", required=True)
    ap.add_argument("--qualite", choices=list(QUALITES), default="apercu")
    ap.add_argument("--images", default="", help="ex. 1,40,80 : rendre seulement ces images (contrôle rapide)")
    a = ap.parse_args()
    plan = json.load(open(a.plan))
    scene, cam, ancres = construire_scene(plan, a.qualite)
    r = scene.render

    dossier = os.path.abspath(os.path.join(ICI, "..", "sorties", plan["id"], "blender", a.qualite))
    os.makedirs(dossier, exist_ok=True)

    print("Simulation du tissu…", flush=True)
    cuire_tissu(scene)
    print("Export des tags…", flush=True)
    exporter_tags(scene, cam, ancres, dossier, DEBUT, scene.frame_end)

    # Numéros d'image de la vidéo (1 = première image montrée) ; la scène les décale de la pré-course.
    images = [int(x) for x in a.images.split(",") if x.strip()]
    if images:
        for i in images:
            scene.frame_set(DEBUT + i - 1)
            r.filepath = os.path.join(dossier, f"controle_{i:04d}.png")
            bpy.ops.render.render(write_still=True)
            print("→", r.filepath, flush=True)
        return
    scene.frame_start = DEBUT
    r.filepath = os.path.join(dossier, "f_")
    print(f"Rendu de {scene.frame_end - DEBUT + 1} images ({a.qualite})…", flush=True)
    bpy.ops.render.render(animation=True)
    mp4 = os.path.join(dossier, f"{plan['id']}.mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-start_number", str(DEBUT),
                    "-i", os.path.join(dossier, "f_%04d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", mp4], check=True)
    print("→", mp4, flush=True)


if __name__ == "__main__":
    main()
