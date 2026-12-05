import { useEffect, useRef, useState } from "react";
import { productById, visibleAt, zoneAt, type GarmentKind, type Look, type Product } from "../data/catalog";

interface Props {
  look: Look;
  /** Bloc qui contient la vidéo du look (on y lit la balise <video>). */
  host: React.RefObject<HTMLDivElement | null>;
  /** La vidéo tourne : les étiquettes changent seules. */
  playing: boolean;
  onPick: (productId: string) => void;
}

const NOUN: Record<GarmentKind, string> = {
  tee: "Tee", hoodie: "Sweat", jacket: "Veste", crop: "Top", pants: "Pantalon", skirt: "Jupe", dress: "Robe", sneakers: "Baskets",
};

/** Point d'accroche dans la zone, en fraction de la boîte : la veste se tague sur un pan, pas sur le tee. */
const ANCHOR: Partial<Record<GarmentKind, [number, number]>> = {
  jacket: [0.2, 0.45], tee: [0.5, 0.4], pants: [0.5, 0.3], sneakers: [0.5, 0.5],
};

const short = (p: Product) => `${NOUN[p.kind]} · ${Math.round(p.price)} ${p.external ? "$" : "€"}`;

/** Une seule couleur pour tous les tags : le tag dit « ici un article », pas quel type d'article. */
const GREEN = "#39ff88";
const CYCLE_MS = 1600;

/**
 * Tags vivants : un point vert qui clignote suit chaque vêtement, image par image.
 * Un seul tag montre sa petite description à la fois. Pas de contour sur le vêtement :
 * le détail se voit dans la story zoom que le tag ouvre.
 */
export default function LiveTags({ look, host, playing, onPick }: Props) {
  const zones = look.video!.zones!;
  const ids = look.tags.map((t) => t.productId).filter((id) => zoneAt(zones, id, 0));
  const [active, setActive] = useState(0);
  const tagRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const activeId = ids[active % ids.length];

  // le tag actif change seul pendant la lecture
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setActive((a) => (a + 1) % ids.length), CYCLE_MS);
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
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ids, zones, host]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {ids.map((id, i) => {
        const p = productById(id);
        const on = id === activeId;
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
            <span className="relative -ml-2 -mt-2 block h-4 w-4">
              <span className="live-dot absolute inset-0 rounded-full" style={{ background: GREEN }} />
              <span className="absolute inset-[3px] rounded-full border-2 border-white" style={{ background: GREEN, boxShadow: `0 0 10px ${GREEN}` }} />
            </span>
            {on && (
              <span className="float-up absolute left-3 top-[-9px] whitespace-nowrap rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-semibold backdrop-blur"
                style={{ boxShadow: `0 0 0 1px ${GREEN}` }}>
                {short(p)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
