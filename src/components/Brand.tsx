/** Or de la marque, relevé sur le logo Lemoon. */
export const BRAND_GOLD = "#dcb03c";
const INK = "#08080a";

/** Chemins des 8 quartiers noirs de la tranche de citron (centre 50,50). */
const rad = (deg: number) => (deg * Math.PI) / 180;
const pt = (r: number, deg: number) => `${(50 + r * Math.cos(rad(deg))).toFixed(2)} ${(50 + r * Math.sin(rad(deg))).toFixed(2)}`;
export const SEGMENTS = Array.from({ length: 8 }, (_, k) => {
  const a0 = k * 45 - 67.5 + 6.5;
  const a1 = (k + 1) * 45 - 67.5 - 6.5;
  const mid = (a0 + a1) / 2;
  return `M${pt(7, mid)} L${pt(33, a0)} A33 33 0 0 1 ${pt(33, a1)} Z`;
});

/**
 * Le « O » du logo : une tranche de citron dorée dans un anneau.
 * ring : couleur de l'anneau (clair sur fond noir, noir sur fond clair).
 */
export function LemonSlice({ className = "", ring = "#f4f1ea" }: { className?: string; ring?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="46.5" fill={INK} stroke={ring} strokeWidth="6" />
      <circle cx="50" cy="50" r="38" fill={BRAND_GOLD} />
      <g fill={INK} stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
        {SEGMENTS.map((d, i) => <path key={i} d={d} />)}
      </g>
    </svg>
  );
}

/** Logo complet : LEM + deux tranches + N. La taille suit la taille de police (em). */
export function Wordmark({ className = "", tagline = false }: { className?: string; tagline?: boolean }) {
  return (
    <span className={`inline-flex flex-col items-stretch leading-none ${className}`} role="img" aria-label="Lemoon">
      <span className="flex items-center font-semibold tracking-[0.12em] text-[#f4f1ea]" aria-hidden="true">
        LEM
        <LemonSlice className="h-[1.1em] w-[1.1em]" />
        <LemonSlice className="ml-[0.04em] h-[1.1em] w-[1.1em]" />
        <span className="ml-[0.1em]">N</span>
      </span>
      {tagline && (
        <span className="mt-[0.4em] flex items-center gap-[0.6em] whitespace-nowrap text-[0.26em] font-medium tracking-[0.3em]" style={{ color: BRAND_GOLD }} aria-hidden="true">
          <span className="h-px flex-1" style={{ background: BRAND_GOLD }} />
          LUXURY STREETWEAR
          <span className="h-px flex-1" style={{ background: BRAND_GOLD }} />
        </span>
      )}
    </span>
  );
}
