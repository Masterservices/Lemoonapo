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
}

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

export interface Look {
  id: string;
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
