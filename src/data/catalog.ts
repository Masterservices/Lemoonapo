// Données fictives du POC. Aucun produit, aucune marque et aucun créateur ne sont réels.

export type GarmentKind = "tee" | "hoodie" | "jacket" | "crop" | "pants" | "skirt" | "dress" | "sneakers";
export type Slot = "top" | "bottom" | "dress" | "shoes";
export type MatchType = "identique" | "alternative";

export interface ColorOption {
  name: string;
  hex: string;
}

export interface MaterialOption {
  id: "coton" | "lin" | "soie" | "denim" | "cuir" | "maille";
  label: string;
  delta: number; // écart de prix en euros
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  supplier: string;
  supplierVerified: boolean;
  price: number;
  kind: GarmentKind;
  colors: ColorOption[];
  sizes: string[];
  materials: MaterialOption[];
  lengths?: { id: string; label: string; delta: number }[];
  /** Combinaisons refusées par le fournisseur : "materialId:lengthId" */
  forbidden?: string[];
  match: MatchType;
  commission: number; // taux d'affiliation
  stock: number;
  model3d: boolean;
  description: string;
  /** Article vendu sur une autre plateforme : Lemoon renvoie vers la fiche par un lien affilié. */
  external?: ExternalListing;
}

export interface ExternalListing {
  platform: "Etsy" | "Amazon";
  /** Fiche du produit sur la plateforme. */
  url: string;
  /** Lien affilié. Vide tant que le compte affilié n'existe pas : on ouvre alors `url`. */
  affiliateUrl?: string;
  currency: "USD";
  images: string[];
  shop: string;
  rating?: number;
  reviews?: number;
  /** Design imprimé à la demande (Printify, Printful…) par le vendeur. */
  printOnDemand?: boolean;
  details: string[];
}

/** Prix affiché, dans la devise de la plateforme pour un article externe. */
export const priceLabel = (p: Product) =>
  p.external
    ? p.price.toLocaleString("fr-FR", { style: "currency", currency: p.external.currency, maximumFractionDigits: 2 })
    : eur(p.price);

/** Lien d'achat d'un article externe : le lien affilié s'il existe. */
export const buyUrl = (p: Product) => p.external?.affiliateUrl || p.external?.url || "";

export interface Creator {
  id: string;
  name: string;
  handle: string;
  color: string;
  followers: number;
}

export interface Comment {
  id: string;
  author: string;
  text: string;
}

export interface LookTag {
  productId: string;
  slot: Slot;
  confirmed: boolean;
}

/** Vraie vidéo à la place de la silhouette animée. */
/** Zone d'un produit sur une image de la vidéo, en % du cadre vidéo : [productId, x0, x1, y0, y1]. */
export type VideoBox = [string, number, number, number, number];

/** Zones relevées à un instant t (s). Ordre = priorité : la première zone touchée gagne. */
export interface VideoZoneFrame {
  t: number;
  boxes: VideoBox[];
}

/** Produit sous le point (x, y) en % du cadre vidéo, à l'instant t. */
export function productAtVideo(zones: VideoZoneFrame[], t: number, x: number, y: number): string | null {
  if (!zones.length) return null;
  let frame = zones[0];
  for (const f of zones) if (Math.abs(f.t - t) < Math.abs(frame.t - t)) frame = f;
  const hit = frame.boxes.find(([, x0, x1, y0, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
  return hit ? hit[0] : null;
}

/** Plus grande zone d'un produit sur une image relevée, ou null. */
function boxOf(f: VideoZoneFrame, productId: string): [number, number, number, number] | null {
  let best: [number, number, number, number] | null = null;
  for (const [id, x0, x1, y0, y1] of f.boxes) {
    if (id !== productId) continue;
    if (!best || (x1 - x0) * (y1 - y0) > (best[1] - best[0]) * (best[3] - best[2])) best = [x0, x1, y0, y1];
  }
  return best;
}

/**
 * Zone d'un produit à l'instant t, interpolée entre les deux images relevées qui l'encadrent.
 * Si le produit est caché (vue de dos), on garde la dernière zone connue. [x0, x1, y0, y1] en % du cadre vidéo.
 */
export function zoneAt(zones: VideoZoneFrame[], productId: string, t: number): [number, number, number, number] | null {
  const seen = zones.map((f) => ({ t: f.t, b: boxOf(f, productId) })).filter((f) => f.b) as { t: number; b: [number, number, number, number] }[];
  if (!seen.length) return null;
  let prev = seen[0];
  let next = seen[seen.length - 1];
  for (const f of seen) {
    if (f.t <= t) prev = f;
    if (f.t >= t) { next = f; break; }
  }
  if (t <= seen[0].t) return seen[0].b;
  if (t >= seen[seen.length - 1].t) return seen[seen.length - 1].b;
  if (next.t - prev.t > 0.3) return prev.b; // trou : produit invisible, on ne glisse pas
  const k = next.t === prev.t ? 0 : (t - prev.t) / (next.t - prev.t);
  return prev.b.map((v, i) => v + (next.b[i] - v) * k) as [number, number, number, number];
}

/** Le produit est-il visible sur l'image relevée la plus proche de t (pas de dos ni de profil caché) ? */
export function visibleAt(zones: VideoZoneFrame[], productId: string, t: number): boolean {
  if (!zones.length) return false;
  let frame = zones[0];
  for (const f of zones) if (Math.abs(f.t - t) < Math.abs(frame.t - t)) frame = f;
  return boxOf(frame, productId) !== null;
}

export interface LookVideo {
  /** Zones des vêtements, relevées image par image (scan). */
  zones?: VideoZoneFrame[];
  /** Masque noir et blanc par produit (segmentation vidéo), même cadence que la vidéo : contour exact. */
  masks?: Record<string, string>;
  /** Chemin dans public/, sans barre au début (base Vite "./"). */
  src: string;
  poster: string;
  /** Durée en secondes, pour la barre de progression. */
  duration: number;
  /** Position des tags par produit, en % de la boîte de la silhouette. Produit absent : pas de tag flottant. */
  anchors: Record<string, { x: number; y: number }>;
  /** Mention affichée sur la vidéo, par exemple « Vidéo générée par IA ». */
  label?: string;
}

export interface Look {
  id: string;
  video?: LookVideo;
  creatorId: string;
  caption: string;
  music: string;
  bg: [string, string];
  skin: string;
  hair: string;
  hairStyle: "short" | "long" | "bun";
  outfit: Partial<Record<Slot, { productId: string; color: string; length?: string }>>;
  tags: LookTag[];
  likes: number;
  shares: number;
  comments: Comment[];
  sponsored?: string;
}

const C = {
  noir: { name: "Noir", hex: "#1d1d22" },
  blanc: { name: "Blanc cassé", hex: "#efe9df" },
  sable: { name: "Sable", hex: "#d8c3a0" },
  olive: { name: "Olive", hex: "#6b7445" },
  bordeaux: { name: "Bordeaux", hex: "#7a2234" },
  cobalt: { name: "Cobalt", hex: "#2b4fb8" },
  rose: { name: "Rose poudré", hex: "#e7a9b6" },
  lavande: { name: "Lavande", hex: "#a99ad8" },
  indigo: { name: "Indigo", hex: "#33426b" },
  terracotta: { name: "Terracotta", hex: "#c0603d" },
  emeraude: { name: "Émeraude", hex: "#1f7a5c" },
  citron: { name: "Citron", hex: "#e8d75a" },
  brique: { name: "Brique", hex: "#9b4a2f" },
  ecru: { name: "Écru", hex: "#e6dcc6" },
  anthracite: { name: "Anthracite", hex: "#3b3b3f" },
  trench: { name: "Trench", hex: "#c9a77c" },
  creme: { name: "Crème", hex: "#efe6d2" },
  encre: { name: "Encre", hex: "#1c2236" },
};

const M = {
  coton: { id: "coton", label: "Coton bio", delta: 0 },
  lin: { id: "lin", label: "Lin", delta: 12 },
  soie: { id: "soie", label: "Soie", delta: 45 },
  denim: { id: "denim", label: "Denim", delta: 8 },
  cuir: { id: "cuir", label: "Cuir végétal", delta: 60 },
  maille: { id: "maille", label: "Maille", delta: 10 },
} satisfies Record<string, MaterialOption>;

export const PRODUCTS: Product[] = [
  {
    id: "p-robe-aube", name: "Robe Aube", brand: "Maison Selva", supplier: "Atelier Selva (Tunis)", supplierVerified: true,
    price: 89, kind: "dress", colors: [C.rose, C.lavande, C.emeraude, C.bordeaux, C.noir], sizes: ["XS", "S", "M", "L", "XL"],
    materials: [M.coton, M.lin, M.soie, M.cuir],
    lengths: [{ id: "mini", label: "Mini", delta: -10 }, { id: "midi", label: "Midi", delta: 0 }, { id: "longue", label: "Longue", delta: 15 }],
    forbidden: ["cuir:longue", "cuir:midi"],
    match: "identique", commission: 0.12, stock: 34, model3d: true,
    description: "Robe évasée, taille marquée, tombé fluide. Coupe et couleur personnalisables.",
  },
  {
    id: "p-tee-orbite", name: "T-shirt Orbite", brand: "Lune Basics", supplier: "Coton Sud (Monastir)", supplierVerified: true,
    price: 29, kind: "tee", colors: [C.blanc, C.noir, C.citron, C.cobalt], sizes: ["S", "M", "L", "XL"],
    materials: [M.coton, M.lin],
    match: "identique", commission: 0.1, stock: 120, model3d: true,
    description: "T-shirt coupe droite, col rond, coton bio 180 g/m².",
  },
  {
    id: "p-jean-comete", name: "Jean Comète", brand: "Lune Basics", supplier: "Denim Lab (Sousse)", supplierVerified: true,
    price: 69, kind: "pants", colors: [C.indigo, C.noir, C.blanc], sizes: ["34", "36", "38", "40", "42"],
    materials: [M.denim, M.coton],
    lengths: [{ id: "cheville", label: "Cheville", delta: 0 }, { id: "longue", label: "Long", delta: 5 }],
    match: "identique", commission: 0.1, stock: 58, model3d: true,
    description: "Jean droit taille haute, denim stretch recyclé.",
  },
  {
    id: "p-hoodie-eclipse", name: "Hoodie Éclipse", brand: "Night Shift", supplier: "Maille & Co (Ksar Hellal)", supplierVerified: true,
    price: 59, kind: "hoodie", colors: [C.lavande, C.noir, C.olive, C.sable], sizes: ["S", "M", "L", "XL"],
    materials: [M.maille, M.coton],
    match: "identique", commission: 0.15, stock: 42, model3d: true,
    description: "Sweat à capuche oversize, molleton brossé.",
  },
  {
    id: "p-cargo-nova", name: "Cargo Nova", brand: "Night Shift", supplier: "Maille & Co (Ksar Hellal)", supplierVerified: false,
    price: 49, kind: "pants", colors: [C.olive, C.sable, C.noir], sizes: ["S", "M", "L"],
    materials: [M.coton, M.denim],
    lengths: [{ id: "cheville", label: "Cheville", delta: 0 }, { id: "longue", label: "Long", delta: 4 }],
    match: "alternative", commission: 0.08, stock: 15, model3d: true,
    description: "Alternative inspirée du pantalon vu dans la vidéo. Ce n'est pas le même produit.",
  },
  {
    id: "p-veste-zenith", name: "Veste Zénith", brand: "Maison Selva", supplier: "Atelier Selva (Tunis)", supplierVerified: true,
    price: 139, kind: "jacket", colors: [C.terracotta, C.noir, C.sable, C.cobalt], sizes: ["S", "M", "L", "XL"],
    materials: [M.lin, M.coton, M.cuir],
    match: "identique", commission: 0.12, stock: 21, model3d: true,
    description: "Veste structurée, épaules nettes, doublure légère.",
  },
  {
    id: "p-jupe-maree", name: "Jupe Marée", brand: "Sel Marin", supplier: "Atelier Bleu (Mahdia)", supplierVerified: true,
    price: 54, kind: "skirt", colors: [C.cobalt, C.blanc, C.terracotta], sizes: ["XS", "S", "M", "L"],
    materials: [M.lin, M.coton, M.soie],
    lengths: [{ id: "mini", label: "Mini", delta: -5 }, { id: "midi", label: "Midi", delta: 0 }, { id: "longue", label: "Longue", delta: 10 }],
    match: "identique", commission: 0.1, stock: 27, model3d: true,
    description: "Jupe trapèze à plis légers.",
  },
  {
    id: "p-crop-halo", name: "Top Halo", brand: "Sel Marin", supplier: "Atelier Bleu (Mahdia)", supplierVerified: true,
    price: 35, kind: "crop", colors: [C.blanc, C.rose, C.citron], sizes: ["XS", "S", "M"],
    materials: [M.coton, M.maille],
    match: "identique", commission: 0.1, stock: 64, model3d: true,
    description: "Top court ajusté, maille côtelée.",
  },
  {
    id: "p-sneak-gravite", name: "Sneakers Gravité", brand: "Pas Léger", supplier: "Chaussures Cap Bon", supplierVerified: true,
    price: 95, kind: "sneakers", colors: [C.blanc, C.noir], sizes: ["37", "38", "39", "40", "41", "42", "43"],
    materials: [M.cuir, M.coton],
    match: "identique", commission: 0.08, stock: 40, model3d: false,
    description: "Sneakers basses, semelle recyclée.",
  },
  {
    id: "p-sneak-alt", name: "Baskets Ondine", brand: "Pas Léger", supplier: "Chaussures Cap Bon", supplierVerified: true,
    price: 59, kind: "sneakers", colors: [C.blanc, C.sable], sizes: ["37", "38", "39", "40", "41", "42"],
    materials: [M.coton],
    match: "alternative", commission: 0.08, stock: 80, model3d: false,
    description: "Alternative plus accessible aux sneakers de la vidéo.",
  },
  {
    id: "p-surchemise-brique", name: "Surchemise Brique", brand: "Night Shift", supplier: "Maille & Co (Ksar Hellal)", supplierVerified: true,
    price: 79, kind: "jacket", colors: [C.brique, C.olive, C.noir], sizes: ["S", "M", "L", "XL"],
    materials: [M.coton, M.lin],
    match: "identique", commission: 0.12, stock: 36, model3d: true,
    description: "Surchemise en velours côtelé, coupe droite et boîte, col chemise, cinq pressions, deux poches à rabat.",
  },
  {
    id: "p-tee-ecru", name: "Tee Épais", brand: "Lune Basics", supplier: "Coton Sud (Monastir)", supplierVerified: true,
    price: 32, kind: "tee", colors: [C.ecru, C.blanc, C.noir], sizes: ["S", "M", "L", "XL"],
    materials: [M.coton],
    match: "identique", commission: 0.1, stock: 140, model3d: true,
    description: "T-shirt épais 220 g/m², col rond côtelé, épaule légèrement tombée.",
  },
  {
    id: "p-pantalon-large", name: "Pantalon Large Ardoise", brand: "Night Shift", supplier: "Maille & Co (Ksar Hellal)", supplierVerified: true,
    price: 75, kind: "pants", colors: [C.anthracite, C.noir, C.sable], sizes: ["36", "38", "40", "42", "44"],
    materials: [M.coton, M.maille],
    lengths: [{ id: "cheville", label: "Cheville", delta: 0 }, { id: "longue", label: "Long", delta: 5 }],
    match: "identique", commission: 0.12, stock: 30, model3d: true,
    description: "Pantalon large taille haute à une pince, tombé lourd, ourlet droit.",
  },
  {
    id: "p-trench-sable", name: "Trench Sable", brand: "Maison Selva", supplier: "Atelier Selva (Tunis)", supplierVerified: true,
    price: 189, kind: "jacket", colors: [C.trench, C.noir, C.olive], sizes: ["34", "36", "38", "40", "42"],
    materials: [M.coton, M.lin],
    match: "identique", commission: 0.1, stock: 18, model3d: true,
    description: "Trench long croisé en gabardine de coton, pattes d'épaule, ceinture nouée, boutons corne.",
  },
  {
    id: "p-maille-creme", name: "Pull Fin Crème", brand: "Lune Basics", supplier: "Maille & Co (Ksar Hellal)", supplierVerified: true,
    price: 49, kind: "tee", colors: [C.creme, C.noir, C.sable], sizes: ["XS", "S", "M", "L"],
    materials: [M.maille, M.coton],
    match: "identique", commission: 0.1, stock: 64, model3d: true,
    description: "Pull col rond en maille fine, coupe droite, à porter sous un manteau.",
  },
  {
    id: "p-pantalon-encre", name: "Pantalon Cigarette Encre", brand: "Maison Selva", supplier: "Atelier Selva (Tunis)", supplierVerified: true,
    price: 69, kind: "pants", colors: [C.encre, C.noir, C.sable], sizes: ["34", "36", "38", "40", "42"],
    materials: [M.coton],
    lengths: [{ id: "cheville", label: "Cheville", delta: 0 }, { id: "longue", label: "Long", delta: 5 }],
    match: "identique", commission: 0.12, stock: 40, model3d: true,
    description: "Pantalon droit taille haute, coupe cigarette à la cheville.",
  },
  {
    id: "p-mocassin-noir", name: "Mocassins Vernis", brand: "Pas Léger", supplier: "Chaussures Cap Bon", supplierVerified: true,
    price: 89, kind: "sneakers", colors: [C.noir, C.indigo], sizes: ["36", "37", "38", "39", "40", "41"],
    materials: [M.cuir],
    match: "alternative", commission: 0.1, stock: 25, model3d: false,
    description: "Mocassins en cuir vernis noir, semelle fine. Alternative proche de la paire vue en vidéo.",
  },

  /* Look affilié A1 : articles réels, relevés le 2026-12-05. Prix en USD, commission indicative. */
  {
    id: "x-chore-olive", name: "Chore jacket olive", brand: "Wolf Vintage", supplier: "WolfVintageClothing (Royaume-Uni)", supplierVerified: true,
    price: 101.8, kind: "jacket", colors: [{ name: "Olive foncé", hex: "#3f3d2a" }], sizes: ["XS", "S", "L", "XL", "2XL", "4XL"],
    materials: [{ id: "coton", label: "Twill de coton", delta: 0 }],
    match: "identique", commission: 0.04, stock: 17, model3d: false,
    description: "Veste de travail style français des années 60. Twill de coton épais, col en velours camel, boutons en bois, coupe ajustée.",
    external: {
      platform: "Etsy", url: "https://www.etsy.com/listing/735960183", currency: "USD", shop: "WolfVintageClothing", rating: 5, reviews: 13,
      images: [
        "https://i.etsystatic.com/6858395/r/il/44371e/1893242853/il_fullxfull.1893242853_9eob.jpg",
        "https://i.etsystatic.com/6858395/r/il/8d71ce/1893243283/il_fullxfull.1893243283_u9ll.jpg",
        "https://i.etsystatic.com/6858395/r/il/e1e336/8041830439/il_fullxfull.8041830439_hey2.jpg",
      ],
      details: ["100 % twill de coton épais", "Col en velours côtelé camel", "Boutons en bois posés à la main", "2 poches avant", "Expédiée du Royaume-Uni"],
    },
  },
  {
    id: "x-tee-lineart", name: "Tee dessin au trait", brand: "Mugteemedley", supplier: "mugteemedley (impression à la demande)", supplierVerified: true,
    price: 23.06, kind: "tee", colors: [{ name: "Ivoire", hex: "#ece3cf" }], sizes: ["S", "M", "L", "XL", "2XL", "3XL", "4XL"],
    materials: [{ id: "coton", label: "Coton", delta: 0 }],
    match: "identique", commission: 0.04, stock: 6993, model3d: false,
    description: "Dessin au trait original de l'artiste Prakash, imprimé en noir sur un tee Comfort Colors® 1717 ivoire.",
    external: {
      platform: "Etsy", url: "https://www.etsy.com/listing/4357623244", currency: "USD", shop: "mugteemedley", printOnDemand: true,
      images: [
        "https://i.etsystatic.com/46094702/r/il/5c009b/7185697023/il_fullxfull.7185697023_e8us.jpg",
        "https://i.etsystatic.com/46094702/r/il/0200da/7185640859/il_fullxfull.7185640859_exkd.jpg",
        "https://i.etsystatic.com/46094702/r/il/35161e/7137679554/il_fullxfull.7137679554_62e4.jpg",
      ],
      details: ["Design original, impression noire", "Comfort Colors® 1717, 100 % coton US", "Teint en pièce, coupe unisexe", "Fait à la commande, expédié sous 1 semaine"],
    },
  },
  {
    id: "x-pantalon-brun", name: "Pantalon brun à pinces", brand: "Susclude", supplier: "Susclude (Amazon)", supplierVerified: true,
    price: 29.99, kind: "pants", colors: [{ name: "Brun", hex: "#6e5238" }], sizes: ["S", "M", "L", "XL", "2XL"],
    materials: [{ id: "coton", label: "Toile fluide", delta: 0 }],
    match: "identique", commission: 0.04, stock: 50, model3d: false,
    description: "Pantalon taille haute, pinces, jambe large et droite. Coupe ample « old money ».",
    external: {
      platform: "Amazon", url: "https://www.amazon.com/dp/B0F93LNXBJ", currency: "USD", shop: "Susclude", rating: 4.2, reviews: 490,
      images: [
        "https://m.media-amazon.com/images/I/6198zfajfGL.jpg",
        "https://m.media-amazon.com/images/I/51DEfYZAxTL.jpg",
        "https://m.media-amazon.com/images/I/41PUjIPt1NL.jpg",
      ],
      details: ["Taille haute à pinces", "Jambe large et droite", "Coupe ample", "Plusieurs couleurs et tailles sur la fiche"],
    },
  },
  {
    id: "x-club-c", name: "Club C 85 Vintage crème", brand: "Reebok", supplier: "Amazon.com", supplierVerified: true,
    price: 84.95, kind: "sneakers", colors: [{ name: "Craie / gomme", hex: "#efe8da" }], sizes: ["40", "41", "42", "43", "44", "45"],
    materials: [{ id: "cuir", label: "Cuir", delta: 0 }],
    match: "identique", commission: 0.04, stock: 50, model3d: false,
    description: "Sneaker de tennis rétro années 80. Cuir souple, semelle en gomme, doublure éponge.",
    external: {
      platform: "Amazon", url: "https://www.amazon.com/dp/B0DP3CXDVS", currency: "USD", shop: "Amazon.com", rating: 4.6, reviews: 2003,
      images: [
        "https://m.media-amazon.com/images/I/71LnEypUMAL.jpg",
        "https://m.media-amazon.com/images/I/71yljcj+NtL.jpg",
        "https://m.media-amazon.com/images/I/416RdHkkNgL.jpg",
      ],
      details: ["Tige en cuir souple", "Semelle extérieure en gomme", "Doublure éponge", "Pointures US 7 à 15"],
    },
  },
];

export const CREATORS: Creator[] = [
  { id: "c-ines", name: "Inès M.", handle: "@ines.style", color: "#e7a9b6", followers: 48200 },
  { id: "c-yanis", name: "Yanis K.", handle: "@yanis.fit", color: "#7fb8a6", followers: 21900 },
  { id: "c-sarah", name: "Sarah B.", handle: "@sarah.atelier", color: "#f5d77a", followers: 93500 },
];

/** Le créateur connecté dans la démo. */
export const ME = "c-ines";

export const LOOKS: Look[] = [
  {
    id: "v-8", creatorId: "c-yanis",
    caption: "Chore jacket olive, tee dessin au trait, pantalon brun à pinces, Club C crème 🤎 Articles réels Etsy et Amazon. Touchez un vêtement.",
    music: "Lo-fi house 100 — Studio Lemoon",
    bg: ["#6f5f4d", "#d9c6ae"], skin: "#8d5a3b", hair: "#15100c", hairStyle: "short",
    video: {
      src: "videos/a1-affilie.mp4",
      poster: "videos/a1-affilie.jpg",
      duration: 4.06,
      label: "Vidéo générée par IA",
      anchors: {
        // pas d'ancre pour les chaussures : les pieds sont sous la légende ; scan et « Shop the look » y mènent
        "x-chore-olive": { x: 8, y: 40 },
        "x-tee-lineart": { x: 57, y: 27 },
        "x-pantalon-brun": { x: 62, y: 66 },
      },
      zones: a1Zones(),
      // masques SAM 2 (pantalon, personne) recomposés avec les zones : contour exact de chaque vêtement
      masks: {
        "x-chore-olive": "videos/a1-mask-veste.mp4",
        "x-tee-lineart": "videos/a1-mask-tee.mp4",
        "x-pantalon-brun": "videos/a1-mask-pantalon.mp4",
        "x-club-c": "videos/a1-mask-chaussures.mp4",
      },
    },
    outfit: {
      top: { productId: "x-chore-olive", color: "#3f3d2a" },
      bottom: { productId: "x-pantalon-brun", color: "#6e5238" },
      shoes: { productId: "x-club-c", color: "#efe8da" },
    },
    tags: [
      { productId: "x-chore-olive", slot: "top", confirmed: true },
      { productId: "x-tee-lineart", slot: "top", confirmed: true },
      { productId: "x-pantalon-brun", slot: "bottom", confirmed: true },
      { productId: "x-club-c", slot: "shoes", confirmed: true },
    ],
    likes: 2870, shares: 61,
    comments: [{ id: "k12", author: "@nour.vtg", text: "Le col velours avec le pantalon brun, parfait 🤎" }],
  },
  {
    id: "v-6", creatorId: "c-yanis", caption: "Glissé puis tour pivot en surchemise velours brique 🔥 Touchez un vêtement pour l'acheter", music: "Boom-bap 96 — Studio Lemoon",
    bg: ["#2a2622", "#8a7f74"], skin: "#c69a7a", hair: "#1a1410", hairStyle: "short",
    video: {
      src: "videos/s1-seedance.mp4",
      poster: "videos/s1-seedance.jpg",
      duration: 4.06,
      label: "Vidéo générée par IA",
      anchors: {
        "p-surchemise-brique": { x: 30, y: 40 },
        "p-tee-ecru": { x: 52, y: 50 },
        "p-pantalon-large": { x: 54, y: 64 },
        "p-sneak-gravite": { x: 60, y: 77 },
      },
      zones: s1Zones(),
    },
    outfit: {
      top: { productId: "p-surchemise-brique", color: "#9b4a2f" },
      bottom: { productId: "p-pantalon-large", color: "#3b3b3f", length: "longue" },
      shoes: { productId: "p-sneak-gravite", color: "#efe9df" },
    },
    tags: [
      { productId: "p-surchemise-brique", slot: "top", confirmed: true },
      { productId: "p-tee-ecru", slot: "top", confirmed: true },
      { productId: "p-pantalon-large", slot: "bottom", confirmed: true },
      { productId: "p-sneak-gravite", slot: "shoes", confirmed: true },
    ],
    likes: 3120, shares: 87,
    comments: [{ id: "k8", author: "@adam.k", text: "Le tour avec la surchemise qui s'ouvre 👌" }],
  },
  {
    id: "v-7", creatorId: "c-sarah", caption: "Trench sable en marche face caméra ✨ Touchez un vêtement pour l'acheter", music: "Pas pressés — Studio Lemoon",
    bg: ["#5b6066", "#c9ccd0"], skin: "#e0b49a", hair: "#4a2c1c", hairStyle: "long",
    video: {
      src: "videos/b2-trench.mp4",
      poster: "videos/b2-trench.jpg",
      duration: 5.04,
      label: "Vidéo générée par IA",
      anchors: {
        "p-trench-sable": { x: 16, y: 50 },
        "p-maille-creme": { x: 50, y: 14 },
        "p-pantalon-encre": { x: 50, y: 62 },
        "p-mocassin-noir": { x: 64, y: 84 },
      },
      zones: b2Zones(),
    },
    outfit: {
      top: { productId: "p-trench-sable", color: "#c9a77c" },
      bottom: { productId: "p-pantalon-encre", color: "#1c2236", length: "cheville" },
      shoes: { productId: "p-mocassin-noir", color: "#1d1d22" },
    },
    tags: [
      { productId: "p-trench-sable", slot: "top", confirmed: true },
      { productId: "p-maille-creme", slot: "top", confirmed: true },
      { productId: "p-pantalon-encre", slot: "bottom", confirmed: true },
      { productId: "p-mocassin-noir", slot: "shoes", confirmed: false },
    ],
    likes: 5410, shares: 164,
    comments: [{ id: "k9", author: "@lina.d", text: "Le trench tombe parfaitement 😍" }],
  },
  {
    id: "v-1", creatorId: "c-ines", caption: "Robe Aube pour un dîner d'été 🌙 Touchez la robe pour la voir en 3D", music: "Lumière douce — Sami R.",
    bg: ["#3b1f3a", "#d77a8a"], skin: "#c98b63", hair: "#2a1a14", hairStyle: "long",
    outfit: { dress: { productId: "p-robe-aube", color: "#e7a9b6", length: "midi" }, shoes: { productId: "p-sneak-gravite", color: "#efe9df" } },
    tags: [{ productId: "p-robe-aube", slot: "dress", confirmed: true }, { productId: "p-sneak-gravite", slot: "shoes", confirmed: true }],
    likes: 12840, shares: 412,
    comments: [
      { id: "k1", author: "@leila", text: "La couleur est parfaite 😍" },
      { id: "k2", author: "@nour.b", text: "Elle existe en longue ?" },
      { id: "k3", author: "@ines.style", text: "Oui ! Vous pouvez la personnaliser sur la fiche." },
    ],
  },
  {
    id: "v-2", creatorId: "c-yanis", caption: "Fit du week-end : hoodie lavande + cargo. Le cargo est une alternative 👇", music: "Night Drive — Kader",
    bg: ["#14162b", "#5a4fb0"], skin: "#8d5a3b", hair: "#111111", hairStyle: "short",
    outfit: { top: { productId: "p-hoodie-eclipse", color: "#a99ad8" }, bottom: { productId: "p-cargo-nova", color: "#6b7445" }, shoes: { productId: "p-sneak-alt", color: "#efe9df" } },
    tags: [{ productId: "p-hoodie-eclipse", slot: "top", confirmed: true }, { productId: "p-cargo-nova", slot: "bottom", confirmed: false }, { productId: "p-sneak-alt", slot: "shoes", confirmed: true }],
    likes: 8420, shares: 230,
    comments: [{ id: "k4", author: "@mehdi", text: "Le hoodie a l'air trop confortable" }],
    sponsored: "Night Shift",
  },
  {
    id: "v-3", creatorId: "c-sarah", caption: "Veste Zénith : coupée dans notre atelier de Tunis ✂️", music: "Atelier — Live session",
    bg: ["#2a1810", "#c0603d"], skin: "#e0b08f", hair: "#6b3b1f", hairStyle: "bun",
    outfit: { top: { productId: "p-veste-zenith", color: "#c0603d" }, bottom: { productId: "p-jean-comete", color: "#33426b" }, shoes: { productId: "p-sneak-gravite", color: "#1d1d22" } },
    tags: [{ productId: "p-veste-zenith", slot: "top", confirmed: true }, { productId: "p-jean-comete", slot: "bottom", confirmed: true }, { productId: "p-sneak-gravite", slot: "shoes", confirmed: true }],
    likes: 23110, shares: 1203,
    comments: [{ id: "k5", author: "@amel", text: "Le travail de l'atelier est incroyable" }, { id: "k6", author: "@rania", text: "Ça taille grand ?" }],
  },
  {
    id: "v-4", creatorId: "c-ines", caption: "Bord de mer : top Halo + jupe Marée 🌊", music: "Sel — Yasmine",
    bg: ["#0f2a3f", "#3ea7c9"], skin: "#c98b63", hair: "#2a1a14", hairStyle: "long",
    outfit: { top: { productId: "p-crop-halo", color: "#efe9df" }, bottom: { productId: "p-jupe-maree", color: "#2b4fb8", length: "midi" }, shoes: { productId: "p-sneak-alt", color: "#d8c3a0" } },
    tags: [{ productId: "p-crop-halo", slot: "top", confirmed: true }, { productId: "p-jupe-maree", slot: "bottom", confirmed: true }],
    likes: 15400, shares: 520,
    comments: [{ id: "k7", author: "@salma", text: "Ce bleu !!" }],
  },
  {
    id: "v-5", creatorId: "c-yanis", caption: "Basique mais propre : t-shirt Orbite + jean Comète", music: "Minimal — Ayoub",
    bg: ["#1a1a1a", "#8f8a7a"], skin: "#8d5a3b", hair: "#111111", hairStyle: "short",
    outfit: { top: { productId: "p-tee-orbite", color: "#e8d75a" }, bottom: { productId: "p-jean-comete", color: "#33426b" }, shoes: { productId: "p-sneak-gravite", color: "#efe9df" } },
    tags: [{ productId: "p-tee-orbite", slot: "top", confirmed: true }, { productId: "p-jean-comete", slot: "bottom", confirmed: false }],
    likes: 5310, shares: 98,
    comments: [],
  },
];

export const productById = (id: string) => PRODUCTS.find((p) => p.id === id)!;
export const creatorById = (id: string) => CREATORS.find((c) => c.id === id)!;
export const lookById = (id: string) => LOOKS.find((l) => l.id === id)!;

export const eur = (n: number) =>
  n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: Number.isInteger(n) ? 0 : 2 });

export const compact = (n: number) =>
  n >= 1000 ? (n / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " k" : String(n);

/**
 * Zones de la vidéo S1 (Seedance), relevées toutes les 0,25 s sur l'image 720×1280.
 * J = surchemise, T = tee, P = pantalon, Pc = pantalon visible entre les pans ouverts, S = sneakers.
 */
function s1Zones(): VideoZoneFrame[] {
  const id: Record<string, string> = { J: "p-surchemise-brique", T: "p-tee-ecru", P: "p-pantalon-large", Pc: "p-pantalon-large", S: "p-sneak-gravite" };
  const raw: [number, [string, number, number, number, number][]][] = [
    [0.0, [["S", 56, 86, 72, 84], ["J", 46, 81, 21, 53], ["P", 47, 80, 50, 79]]],
    [0.25, [["S", 42, 87, 72, 84], ["J", 41, 80, 20, 55], ["P", 43, 81, 52, 79]]],
    [0.5, [["S", 42, 81, 72, 83], ["J", 37, 80, 19, 52], ["P", 39, 78, 50, 79]]],
    [0.75, [["S", 37, 78, 71, 83], ["J", 33, 76, 19, 52], ["P", 37, 71, 50, 78]]],
    [1.0, [["S", 45, 71, 72, 84], ["J", 30, 77, 17, 52], ["P", 37, 69, 50, 79]]],
    [1.25, [["S", 40, 73, 71, 83], ["J", 20, 84, 17, 52], ["P", 34, 70, 50, 78]]],
    [1.5, [["S", 15, 81, 76, 87], ["J", 12, 90, 16, 51], ["P", 19, 77, 45, 82]]],
    [1.75, [["S", 25, 84, 76, 87], ["J", 3, 75, 16, 52], ["P", 29, 74, 46, 80]]],
    [2.0, [["S", 26, 58, 76, 91], ["J", 2, 100, 17, 50], ["P", 33, 70, 46, 82]]],
    [2.25, [["S", 22, 67, 77, 91], ["J", 25, 100, 15, 49], ["P", 28, 67, 45, 82]]],
    [2.5, [["T", 58, 69, 17, 40], ["S", 30, 84, 85, 95], ["J", 28, 98, 15, 49], ["P", 32, 73, 46, 88]]],
    [2.75, [["T", 39, 70, 21, 42], ["S", 32, 90, 89, 98], ["Pc", 40, 70, 42, 100], ["J", 5, 92, 16, 53], ["P", 34, 75, 42, 92]]],
    [3.0, [["T", 37, 69, 18, 43], ["S", 30, 88, 94, 100], ["Pc", 38, 70, 43, 100], ["J", 6, 100, 15, 52], ["P", 34, 84, 42, 96]]],
    [3.25, [["T", 41, 69, 18, 43], ["S", 30, 88, 96, 100], ["Pc", 41, 69, 45, 100], ["J", 14, 92, 14, 57], ["P", 31, 85, 43, 97]]],
    [3.5, [["T", 44, 64, 20, 42], ["Pc", 44, 64, 47, 100], ["J", 18, 88, 17, 61], ["P", 28, 76, 47, 100]]],
    [3.75, [["T", 44, 64, 22, 45], ["Pc", 44, 64, 50, 100], ["J", 17, 85, 19, 65], ["P", 28, 76, 50, 100]]],
  ];
  return raw.map(([t, boxes]) => ({ t, boxes: boxes.map(([k, x0, x1, y0, y1]) => [id[k], x0, x1, y0, y1] as VideoBox) }));
}

/**
 * Zones de la vidéo B2 (trench), relevées toutes les 0,25 s sur l'image 720×1280.
 * Par image : trench [x0, x1, y0, y1], maille, pantalon, mocassins.
 * Priorité : mocassins, maille, pantalon visible entre les pans, trench, pantalon sous l'ourlet.
 */
function b2Zones(): VideoZoneFrame[] {
  type B = [number, number, number, number];
  const raw: [number, B, B, B, B][] = [
    [0.0, [22, 78, 16, 74], [39, 56, 19, 38], [37, 69, 38, 82], [33, 74, 78, 98]],
    [0.25, [21, 76, 16, 72], [39, 56, 18, 38], [37, 66, 38, 82], [37, 65, 82, 97]],
    [0.5, [19, 73, 16, 73], [34, 53, 18, 40], [34, 58, 40, 90], [36, 58, 87, 96]],
    [0.75, [20, 71, 16, 73], [38, 53, 18, 40], [34, 58, 40, 90], [33, 57, 88, 97]],
    [1.0, [16, 77, 15, 73], [37, 55, 17, 40], [37, 59, 40, 87], [36, 58, 83, 95]],
    [1.25, [22, 80, 15, 73], [39, 59, 17, 40], [37, 67, 40, 88], [37, 65, 87, 96]],
    [1.5, [21, 80, 15, 73], [38, 57, 17, 38], [37, 61, 40, 87], [37, 61, 85, 96]],
    [1.75, [19, 80, 14, 73], [39, 56, 17, 38], [33, 61, 37, 87], [35, 61, 86, 98]],
    [2.0, [21, 71, 14, 73], [34, 50, 17, 38], [32, 61, 38, 88], [33, 61, 86, 97]],
    [2.25, [17, 73, 14, 73], [40, 54, 17, 38], [36, 62, 40, 87], [36, 62, 86, 96]],
    [2.5, [21, 77, 14, 73], [40, 57, 17, 38], [36, 66, 40, 87], [36, 62, 86, 96]],
    [2.75, [24, 79, 14, 73], [44, 61, 17, 38], [38, 68, 38, 88], [38, 64, 87, 98]],
    [3.0, [19, 80, 14, 73], [39, 56, 17, 38], [35, 65, 40, 88], [37, 65, 86, 97]],
    [3.25, [21, 84, 14, 73], [37, 54, 17, 38], [32, 61, 38, 88], [34, 61, 87, 97]],
    [3.5, [17, 74, 14, 71], [37, 56, 17, 38], [31, 63, 38, 85], [35, 63, 84, 96]],
    [3.75, [17, 80, 14, 72], [39, 56, 17, 38], [34, 61, 38, 85], [36, 58, 84, 96]],
    [4.0, [23, 78, 14, 73], [41, 60, 17, 36], [34, 64, 38, 88], [38, 64, 86, 97]],
    [4.25, [18, 79, 14, 73], [34, 53, 17, 36], [34, 66, 40, 88], [38, 62, 86, 98]],
    [4.5, [20, 76, 14, 73], [37, 53, 17, 38], [31, 61, 40, 85], [31, 59, 84, 97]],
    [4.75, [19, 72, 14, 73], [39, 56, 17, 38], [30, 61, 40, 85], [31, 63, 84, 97]],
  ];
  return raw.map(([t, j, m, p, s]) => ({
    t,
    boxes: [
      ["p-mocassin-noir", ...s],
      ["p-maille-creme", ...m],
      // pantalon visible entre les pans ouverts : zone resserrée de 4 points de chaque côté
      ["p-pantalon-encre", p[0] + 4, p[1] - 4, p[2], p[3]],
      ["p-trench-sable", ...j],
      ["p-pantalon-encre", ...p],
    ] as VideoBox[],
  }));
}

/**
 * Zones de la vidéo A1 (Seedance, look affilié), relevées toutes les 0,25 s sur l'image 720×1280.
 * Ordre : veste, tee (null si invisible, vue de dos ou de profil), pantalon, chaussures.
 */
function a1Zones(): VideoZoneFrame[] {
  type B = [number, number, number, number];
  const raw: [number, B, B | null, B, B][] = [
    [0.0, [17, 79, 27, 56], [44, 52, 29, 56], [40, 67, 55, 87], [41, 64, 84, 91]],
    [0.25, [21, 80, 27, 56], [50, 59, 29, 56], [42, 73, 55, 87], [41, 72, 84, 91]],
    [0.5, [28, 82, 26, 56], [47, 59, 28, 56], [42, 75, 55, 87], [48, 73, 83, 91]],
    [0.75, [25, 82, 26, 57], [48, 62, 28, 56], [37, 72, 55, 86], [48, 71, 83, 91]],
    [1.0, [25, 85, 27, 57], [45, 58, 29, 56], [33, 62, 56, 89], [34, 59, 85, 93]],
    [1.25, [19, 79, 27, 57], [46, 58, 29, 56], [31, 63, 56, 89], [32, 64, 84, 93]],
    [1.5, [17, 67, 25, 57], [32, 42, 28, 57], [32, 67, 55, 90], [33, 70, 84, 93]],
    [1.75, [13, 57, 24, 57], null, [22, 70, 56, 90], [19, 71, 83, 93]],
    [2.0, [13, 71, 22, 55], null, [29, 63, 54, 89], [30, 61, 84, 93]],
    [2.25, [19, 71, 22, 55], null, [27, 61, 54, 90], [24, 60, 85, 94]],
    [2.5, [24, 72, 21, 55], null, [26, 63, 54, 91], [24, 64, 85, 94]],
    [2.75, [26, 64, 21, 55], null, [28, 68, 54, 91], [29, 69, 86, 95]],
    [3.0, [17, 68, 20, 55], [35, 56, 22, 54], [31, 66, 54, 91], [36, 67, 87, 95]],
    [3.25, [17, 71, 20, 55], [33, 56, 21, 55], [33, 69, 54, 91], [34, 70, 88, 96]],
    [3.5, [17, 75, 19, 56], [32, 58, 20, 55], [33, 69, 55, 92], [37, 70, 89, 97]],
    [3.75, [17, 76, 19, 56], [34, 63, 20, 55], [32, 68, 55, 92], [35, 69, 89, 97]],
  ];
  return raw.map(([t, j, tee, p, s]) => ({
    t,
    boxes: [
      ["x-club-c", ...s],
      ...(tee ? [["x-tee-lineart", ...tee]] : []),
      ["x-pantalon-brun", ...p],
      ["x-chore-olive", ...j],
    ] as VideoBox[],
  }));
}
