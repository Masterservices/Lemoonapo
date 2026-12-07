import PRIX from "../data/prix.json";
import type { Product } from "../data/catalog";

/**
 * Prix d'un article affilié pour le pays de l'utilisateur. Aucune conversion.
 *
 * Etsy et Amazon affichent un prix différent selon le pays de l'acheteur.
 * 1. Pays : celui de l'adresse IP, donné par le serveur (/api/pays). Avec un VPN en Allemagne, le pays est DE.
 * 2. Prix : seulement un prix lu sur la plateforme POUR CE PAYS (relevé). Pas de relevé pour ce pays :
 *    pas de prix inventé, on affiche « Voir le prix » et le lien ouvre la plateforme du pays.
 * 3. Fraîcheur : un relevé de plus de joursValide jours est « à vérifier » ; plus de joursMasque jours, il est masqué.
 * 4. Article indisponible dans ce pays : pas de prix, pas de bouton d'achat.
 * Le prix final reste toujours celui de la plateforme.
 */

export interface Reading { devise: string; montant: number; date: string }
interface Listing { plateforme: string; disponible: boolean; releves: Record<string, Reading>; indisponible?: string[] }
const LISTINGS = PRIX.articles as unknown as Record<string, Listing>;
const RULES = PRIX.regles;

export const COUNTRY_NAME: Record<string, string> = {
  FR: "France", BE: "Belgique", DE: "Allemagne", ES: "Espagne", IT: "Italie", NL: "Pays-Bas", CH: "Suisse",
  GB: "Royaume-Uni", US: "États-Unis", CA: "Canada", TN: "Tunisie", MA: "Maroc", DZ: "Algérie",
};

/** Site Amazon du pays (marketplace). Sans site local, Amazon.com. */
const AMAZON: Record<string, string> = {
  FR: "amazon.fr", BE: "amazon.com.be", DE: "amazon.de", ES: "amazon.es", IT: "amazon.it", NL: "amazon.nl",
  GB: "amazon.co.uk", US: "amazon.com", CA: "amazon.ca",
};

const KEY = "lemoon-pays";

/** Pays de secours tant que le serveur n'a pas répondu (ou hors Vercel) : langue du navigateur, sinon France. */
function guessCountry(): string {
  if (typeof window === "undefined") return "FR";
  for (const l of navigator.languages ?? [navigator.language]) {
    const m = /^[a-z]{2,3}-([A-Z]{2})$/.exec(l);
    if (m) return m[1];
  }
  return "FR";
}

/** Pays courant : dernier pays donné par le serveur (adresse IP), gardé pour la visite suivante. */
export let COUNTRY = (typeof window !== "undefined" && localStorage.getItem(KEY)) || guessCountry();

/**
 * Demande au serveur le pays de l'adresse IP. Si le pays change (VPN activé ou coupé), on recharge la page
 * pour que tous les prix suivent. Hors Vercel (démo dans Claude), l'appel échoue et le pays de secours reste.
 */
export async function syncCountryFromIp(): Promise<void> {
  try {
    const r = await fetch("./api/pays", { cache: "no-store" });
    if (!r.ok) return;
    const { pays } = (await r.json()) as { pays?: string };
    if (!pays || !/^[A-Z]{2}$/.test(pays) || pays === COUNTRY) return;
    localStorage.setItem(KEY, pays);
    COUNTRY = pays;
    location.reload();
  } catch {
    /* pas de serveur : on garde le pays de secours */
  }
}

const days = (iso: string, today: Date) => Math.floor((today.getTime() - new Date(iso + "T00:00:00Z").getTime()) / 86400000);

export interface Quote {
  amount: number | null;
  currency: string;
  state: "ok" | "a-verifier" | "masque" | "inconnu" | "indisponible";
  date?: string;
  ageDays?: number;
}

export function quote(p: Product, country = COUNTRY, today = new Date()): Quote {
  if (!p.external) return { amount: p.price, currency: "EUR", state: "ok" };
  const l = LISTINGS[p.id];
  if (!l || !l.disponible || l.indisponible?.includes(country)) return { amount: null, currency: "", state: l ? "indisponible" : "inconnu" };
  const r = l.releves[country];
  if (!r) return { amount: null, currency: "", state: "inconnu" };
  const ageDays = days(r.date, today);
  const state = ageDays > RULES.joursMasque ? "masque" : ageDays > RULES.joursValide ? "a-verifier" : "ok";
  return { amount: r.montant, currency: r.devise, state, date: r.date, ageDays };
}

const fmt = (n: number, currency: string, decimals: boolean) =>
  n.toLocaleString("fr-FR", { style: "currency", currency, minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: decimals ? 2 : 0 });

/** Texte du prix. short : arrondi, pour les bulles. */
export function priceText(p: Product, short = false): string {
  const q = quote(p);
  if (q.state === "indisponible") return "Indisponible";
  if (q.amount === null || q.state === "masque") return "Voir le prix";
  return fmt(short ? Math.round(q.amount) : q.amount, q.currency, !short && !Number.isInteger(q.amount));
}

/** Phrase sous le prix : pays, date du relevé, et rappel que le prix final est celui de la plateforme. */
export function priceNote(p: Product): string {
  if (!p.external) return "Prix Lemoon, TVA comprise.";
  const q = quote(p);
  const plat = p.external.platform;
  const pays = COUNTRY_NAME[COUNTRY] ?? COUNTRY;
  if (q.state === "indisponible") return `Article indisponible sur ${plat} pour : ${pays}.`;
  if (q.state === "inconnu") return `Prix pour : ${pays}. Pas encore relevé : le prix s'affiche sur ${plat}.`;
  const date = new Date(q.date + "T00:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
  const age = q.state === "a-verifier" ? " À vérifier : relevé de plus de 7 jours." : q.state === "masque" ? " Relevé trop ancien : prix masqué." : "";
  return `Prix ${plat} pour : ${pays}, relevé le ${date}. Le prix final est celui de ${plat}.${age}`;
}

/** Total d'un look : seulement si tous les prix sont relevés pour ce pays, dans la même devise. */
export function totalText(items: Product[]): string {
  const qs = items.map((p) => quote(p));
  if (qs.some((q) => q.amount === null || q.state === "masque")) return "Voir les prix";
  const cur = qs[0].currency;
  if (qs.some((q) => q.currency !== cur)) return "Voir les prix";
  const sum = Math.round(qs.reduce((a, q) => a + (q.amount ?? 0), 0) * 100) / 100;
  return fmt(sum, cur, !Number.isInteger(sum));
}

/** Lien vers la plateforme du pays : Amazon change de site (amazon.de…), Etsy choisit la devise lui-même. */
export function localUrl(p: Product): string {
  const x = p.external;
  if (!x) return "";
  const base = x.affiliateUrl || x.url;
  if (x.platform !== "Amazon" || x.affiliateUrl) return base;
  const host = AMAZON[COUNTRY] ?? "amazon.com";
  return base.replace(/amazon\.[a-z.]+/, host);
}
