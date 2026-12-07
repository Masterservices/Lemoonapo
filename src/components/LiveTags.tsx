import { useEffect, useRef, useState } from "react";
import { priceText } from "../lib/prices";
import { productById, visibleAt, zoneAt, type GarmentKind, type Look, type Product } from "../data/catalog";

interface Props {
  look: Look;
  /** Bloc qui contient la vidéo du look (on y lit la balise <video>). */
  host: React.RefObject<HTMLDivElement | null>;
  /** La vidéo tourne : les étiquettes changent seules. */
  playing: boolean;
  onPick: (productId: string) => void;
  /** Article dont le tag est actif : sa bulle photo clignote du même vert. */
  onActive?: (productId: string | null) => void;
}

const NOUN: Record<GarmentKind, string> = {
  tee: "Tee", hoodie: "Sweat", jacket: "Veste", crop: "Top", pants: "Pantalon", skirt: "Jupe", dress: "Robe", sneakers: "Baskets",
};

/** Point d'accroche dans la zone, en fraction de la boîte : la veste se tague sur un pan, pas sur le tee. */
const ANCHOR: Partial<Record<GarmentKind, [number, number]>> = {
  jacket: [0.2, 0.45], tee: [0.5, 0.4], pants: [0.5, 0.3], sneakers: [0.5, 0.5],
};

export const shortLabel = (p: Product) => `${NOUN[p.kind]} · ${p.external ? priceText(p, true) : `${Math.round(p.price)} €`}`;

/** Une couleur par pièce du look : le point, le cercle de sa bulle photo et le cadre de sa story ont la même. */
const PALETTE = ["#39ff88", "#3cc8ff", "#ff5fd2", "#ffd23c", "#ff8a3c", "#b18cff"];

/** Couleur d'une pièce : son rang dans les tags du look (stable d'un écran à l'autre). */
export function tagColor(look: Look, productId: string) {
  const i = look.tags.findIndex((t) => t.productId === productId);
  return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
}
const CYCLE_MS = 1600;

/**
 * Tags vivants : un point de couleur qui clignote suit chaque vêtement, image par image. Une couleur par pièce.
 * Un seul tag est actif à la fois : la bulle photo du produit clignote de la même couleur et le présente.
 * Pas de contour sur le vêtement : le détail se voit dans la story zoom que le tag ouvre.
 */
export default function LiveTags({ look, host, playing, onPick, onActive }: Props) {
  const zones = look.video!.zones!;
  const ids = look.tags.map((t) => t.productId).filter((id) => zoneAt(zones, id, 0));
  const [active, setActive] = useState(0);
  const tagRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const activeId = ids[active % ids.length];

  useEffect(() => {
    onActive?.(activeId);
  }, [activeId, onActive]);
  useEffect(() => () => onActive?.(null), [onActive]);

  // prochain article visible à l'instant présent (un vêtement caché, vu de dos, n'est jamais présenté)
  const nextVisible = (from: number) => {
    const t = host.current?.querySelector("video")?.currentTime ?? 0;
    for (let k = 0; k < ids.length; k++) {
      const i = (from + k) % ids.length;
      if (visibleAt(zones, ids[i], t)) return i;
    }
    return from % ids.length;
  };

  // le tag actif change seul pendant la lecture
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setActive((a) => nextVisible(a + 1)), CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [playing, ids.length]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const v = host.current?.querySelector("video");
      const root = host.current;
      if (!v || !root) return;
      const W = root.clientWidth;
      const H = root.clientHeight;
      const vw = v.videoWidth || 720;
      const vh = v.videoHeight || 1280;
      const s = Math.max(W / vw, H / vh);
      const ox = (W - vw * s) / 2;
      const oy = (H - vh * s) / 2;
      const t = v.currentTime;

      for (const id of ids) {
        const el = tagRefs.current[id];
        if (!el) continue;
        const z = zoneAt(zones, id, t);
        const show = z && visibleAt(zones, id, t);
        el.style.opacity = show ? "1" : "0";
        el.style.pointerEvents = show ? "auto" : "none";
        if (!z) continue;
        const [ax, ay] = ANCHOR[productById(id).kind] ?? [0.5, 0.5];
        const x = ox + ((z[0] + (z[1] - z[0]) * ax) / 100) * vw * s;
        const y = oy + ((z[2] + (z[3] - z[2]) * ay) / 100) * vh * s;
        el.style.transform = `translate(${x}px, ${y}px)`;
      }
      // l'article actif vient de disparaître : on passe au suivant visible
      if (!visibleAt(zones, activeId, t)) {
        const n = nextVisible(ids.indexOf(activeId) + 1);
        if (ids[n] !== activeId) setActive(n);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ids, zones, host, activeId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {ids.map((id, i) => {
        const p = productById(id);
        const on = id === activeId;
        const c = tagColor(look, id);
        return (
          <button
            key={id}
            ref={(el) => { tagRefs.current[id] = el; }}
            onClick={(e) => { e.stopPropagation(); setActive(i); onPick(id); }}
            onPointerEnter={() => setActive(i)}
            aria-label={`Zoom sur ${p.name}`}
            className="absolute left-0 top-0 transition-opacity duration-200"
            style={{ opacity: 0 }}
          >
            <span className={`relative -ml-2 -mt-2 block h-4 w-4 transition-transform duration-200 ${on ? "scale-125" : ""}`}>
              <span className="live-dot absolute inset-0 rounded-full" style={{ background: c }} />
              <span className="absolute inset-[3px] rounded-full border-2 border-white" style={{ background: c, boxShadow: `0 0 10px ${c}` }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
