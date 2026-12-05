/**
 * Impression à la demande (POD) : modèles de produits de base.
 * Valeurs indicatives. Elles seront remplacées par celles de l'API
 * de la plateforme choisie (Printify, Printful…) au branchement.
 */

export type PodKind = "tee" | "hoodie" | "tote";

export interface PodColor {
  name: string;
  hex: string;
}

export interface PodTemplate {
  id: PodKind;
  name: string;
  /** Zone d'impression avant, en pouces. */
  areaIn: { w: number; h: number };
  /** Résolution conseillée et minimale, en points par pouce. */
  dpi: { rec: number; min: number };
  colors: PodColor[];
  sizes: string[];
  /** Coût de base estimé (production, hors livraison) et prix de vente conseillé, en euros. */
  baseCost: number;
  price: number;
}

const COLORS: Record<string, PodColor> = {
  blanc: { name: "Blanc", hex: "#f4f2ee" },
  noir: { name: "Noir", hex: "#1d1d22" },
  sable: { name: "Sable", hex: "#d8c3a0" },
  marine: { name: "Marine", hex: "#1f2a44" },
  sauge: { name: "Sauge", hex: "#9aab8f" },
  naturel: { name: "Naturel", hex: "#e9dfc9" },
};

export const POD_TEMPLATES: PodTemplate[] = [
  {
    id: "tee", name: "T-shirt unisexe", areaIn: { w: 12, h: 16 }, dpi: { rec: 300, min: 150 },
    colors: [COLORS.blanc, COLORS.noir, COLORS.sable, COLORS.marine, COLORS.sauge],
    sizes: ["S", "M", "L", "XL", "2XL"], baseCost: 11, price: 29,
  },
  {
    id: "hoodie", name: "Hoodie unisexe", areaIn: { w: 12, h: 10 }, dpi: { rec: 300, min: 150 },
    colors: [COLORS.noir, COLORS.blanc, COLORS.marine, COLORS.sable],
    sizes: ["S", "M", "L", "XL", "2XL"], baseCost: 25, price: 55,
  },
  {
    id: "tote", name: "Tote bag", areaIn: { w: 14, h: 14 }, dpi: { rec: 300, min: 150 },
    colors: [COLORS.naturel, COLORS.noir],
    sizes: ["Unique"], baseCost: 12, price: 25,
  },
];

export const podById = (id: PodKind) => POD_TEMPLATES.find((t) => t.id === id)!;

/** Taille du fichier d'impression conseillée, en pixels. */
export function printSize(t: PodTemplate, dpi = t.dpi.rec) {
  return { w: Math.round(t.areaIn.w * dpi), h: Math.round(t.areaIn.h * dpi) };
}

/** Mots liés à des marques ou personnages protégés : refusés dans un design. Liste courte, à compléter. */
const PROTECTED = [
  "nike", "adidas", "puma", "gucci", "chanel", "dior", "louis vuitton", "supreme", "balenciaga", "lacoste",
  "disney", "marvel", "pixar", "star wars", "pokemon", "pokémon", "nintendo", "mickey", "hello kitty",
  "harry potter", "naruto", "one piece", "barbie", "coca-cola", "ferrari", "nba", "fifa", "real madrid", "barcelona",
];

export function protectedWords(text: string): string[] {
  const t = text.toLowerCase();
  return PROTECTED.filter((w) => t.includes(w));
}

export const PLATFORMS = [
  { id: "printify", name: "Printify", note: "API produits. Boutique via Shopify, Etsy ou Printify." },
  { id: "printful", name: "Printful", note: "API produits et mockups. Boutique via Shopify, Etsy, WooCommerce." },
  { id: "redbubble", name: "Redbubble", note: "Pas d'API publique d'envoi : dépôt manuel du fichier." },
] as const;
