import { useEffect, useRef, useState } from "react";
import { ExternalLink, ScanLine, X } from "lucide-react";
import ProductThumb from "./ProductThumb";
import { buyUrl, creatorById, priceLabel, productById, zoneAt, type Look } from "../data/catalog";
import { useStore } from "../store";
import { tagColor } from "./LiveTags";

interface Props {
  look: Look;
  /** Article de départ (index dans les stories du look). */
  start: number;
  /** Une feuille est ouverte par-dessus : la story se met en pause. */
  paused: boolean;
  onClose: () => void;
  onOpen: (productId: string) => void;
}

/** Articles du look qui ont des zones relevées : une story chacun. */
export function storyProducts(look: Look): string[] {
  const zones = look.video?.zones;
  if (!zones) return [];
  return look.tags.map((t) => t.productId).filter((id) => zoneAt(zones, id, 0) !== null);
}

// Temps de la story (secondes de vidéo) : vue large + balayage, puis zoom, puis tag.
const SCAN_END = 0.5;
const LOCK = 1.1;

/**
 * Stories « zoom » : la même vidéo rejouée une fois par article.
 * La caméra virtuelle suit la zone de l'article (zones relevées image par image),
 * un scan court l'identifie, puis le tag et l'achat s'affichent.
 */
export default function StoryViewer({ look, start, paused, onClose, onOpen }: Props) {
  const store = useStore();
  const ids = storyProducts(look);
  const [index, setIndex] = useState(Math.min(start, ids.length - 1));
  const [phase, setPhase] = useState<"scan" | "zoom" | "tag">("scan");
  const [held, setHeld] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const holdTimer = useRef<number | undefined>(undefined);
  const wasHeld = useRef(false);
  const cam = useRef<{ s: number; tx: number; ty: number } | null>(null);

  const productId = ids[index];
  const p = productById(productId);
  const creator = creatorById(look.creatorId);
  const zones = look.video!.zones!;
  const color = tagColor(look, productId);

  const next = () => (index < ids.length - 1 ? setIndex(index + 1) : onClose());
  // avant la 1re pièce : retour à la story globale (le short)
  const prev = () => (index > 0 ? setIndex(index - 1) : onClose());

  // nouvelle story : la vidéo repart de zéro, vue large
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    cam.current = null;
    setPhase("scan");
    v.play().catch(() => {});
  }, [index]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (paused || held) v.pause();
    else v.play().catch(() => {});
  }, [paused, held]);

  // caméra virtuelle : chaque image, on cadre la zone de l'article
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const v = videoRef.current;
      const box = boxRef.current;
      if (!v || !box) return;
      const W = box.clientWidth;
      const H = box.clientHeight;
      const vw = v.videoWidth || 720;
      const vh = v.videoHeight || 1280;
      const t = v.currentTime;
      const cover = Math.max(W / vw, H / vh);
      const z = zoneAt(zones, productId, t) ?? [0, 100, 0, 100];
      const bx = (z[0] / 100) * vw, bw = ((z[1] - z[0]) / 100) * vw;
      const by = (z[2] / 100) * vh, bh = ((z[3] - z[2]) / 100) * vh;

      // cible : la zone tient dans 78 % de la largeur et 46 % de la hauteur, centrée à 40 % du haut
      let s = cover;
      let tx = (W - vw * cover) / 2;
      let ty = (H - vh * cover) / 2;
      if (t >= SCAN_END) {
        // la pièce tient dans 78 % de la largeur et 46 % de la hauteur ; une grande pièce (trench) peut descendre sous la vue large
        const fit = Math.min((W * 0.78) / bw, (H * 0.46) / bh);
        // grande pièce : elle peut prendre 90 % de la largeur et 64 % de la hauteur, pour garder un grand cadre
        const fitBig = Math.min((W * 0.9) / bw, (H * 0.64) / bh);
        s = fit >= cover * 1.25 ? Math.min(fit, cover * 3.2) : Math.max(fit, Math.min(fitBig, cover * 1.25));
        tx = W / 2 - (bx + bw / 2) * s;
        ty = H * 0.4 - (by + bh / 2) * s;
      }
      // pas de limite de cadrage : un bord noir est accepté, l'article reste toujours centré
      if (t < SCAN_END) {
        tx = Math.min(0, Math.max(W - vw * s, tx));
        ty = Math.min(0, Math.max(H - vh * s, ty));
      }

      const c = cam.current ?? { s, tx, ty };
      const k = cam.current ? 0.12 : 1; // lissage : pas de saccade d'une image relevée à l'autre
      c.s += (s - c.s) * k;
      c.tx += (tx - c.tx) * k;
      c.ty += (ty - c.ty) * k;
      cam.current = c;
      v.style.width = `${vw}px`;
      v.style.height = `${vh}px`;
      v.style.transform = `translate(${c.tx}px, ${c.ty}px) scale(${c.s})`;

      // cadre du scan autour de l'article, à l'écran
      const f = frameRef.current;
      if (f) {
        // cadre toujours dans l'écran : ses 4 coins restent visibles
        const pad = 6, m = 8;
        const l = Math.max(m, bx * c.s + c.tx - pad);
        const tp = Math.max(108, by * c.s + c.ty - pad); // sous l'en-tête : l'étiquette du cadre reste lisible
        const r = Math.min(W - m, (bx + bw) * c.s + c.tx + pad);
        const b = Math.min(H - m, (by + bh) * c.s + c.ty + pad);
        f.style.left = `${l}px`;
        f.style.top = `${tp}px`;
        f.style.width = `${Math.max(0, r - l)}px`;
        f.style.height = `${Math.max(0, b - tp)}px`;
      }
      if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, t / (v.duration || look.video!.duration))})`;
      const ph = t < SCAN_END ? "scan" : t < LOCK ? "zoom" : "tag";
      setPhase((old) => (old === ph ? old : ph));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [productId, zones, look.video]);

  // tap court : gauche = précédent, droite = suivant ; appui long : pause
  const down = () => {
    wasHeld.current = false;
    holdTimer.current = window.setTimeout(() => {
      wasHeld.current = true;
      setHeld(true);
    }, 220);
  };
  const up = (e: React.PointerEvent) => {
    window.clearTimeout(holdTimer.current);
    if (wasHeld.current) return setHeld(false);
    const r = e.currentTarget.getBoundingClientRect();
    if (e.clientX - r.left < r.width / 3) prev();
    else next();
  };

  const buy = () => {
    store.trackClick({ lookId: look.id, productId, creatorId: look.creatorId });
    window.open(buyUrl(p), "_blank", "noopener,noreferrer");
  };

  return (
    <div className="absolute inset-0 z-30 bg-black" role="dialog" aria-label="Stories zoom">
      <div ref={boxRef} className="absolute inset-0 overflow-hidden" onPointerDown={down} onPointerUp={up} onPointerLeave={() => window.clearTimeout(holdTimer.current)}>
        <video
          ref={videoRef}
          src={look.video!.src}
          poster={look.video!.poster}
          muted
          playsInline
          preload="auto"
          onEnded={next}
          className="absolute left-0 top-0 max-w-none origin-top-left"
        />

        {/* scan : balayage plein écran, puis cadre qui se ferme sur l'article */}
        {phase === "scan" && (
          <div className="pointer-events-none absolute inset-0 bg-moon/10">
            <div className="scanline absolute inset-x-0 h-0.5 bg-moon shadow-[0_0_16px_4px_rgba(245,215,122,.7)]" />
          </div>
        )}
        <div ref={frameRef} className={`pointer-events-none absolute transition-opacity duration-300 ${phase === "scan" ? "opacity-0" : "opacity-100"}`}>
          {["left-0 top-0 border-l-2 border-t-2", "right-0 top-0 border-r-2 border-t-2", "left-0 bottom-0 border-l-2 border-b-2", "right-0 bottom-0 border-r-2 border-b-2"].map((c) => (
            <span key={c} className={`absolute h-5 w-5 rounded-[3px] ${c}`} style={{ borderColor: color, filter: `drop-shadow(0 0 4px ${color})` }} />
          ))}
          {phase === "tag" && (
            <span className="float-up absolute -top-8 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold backdrop-blur">
              <ScanLine size={12} style={{ color }} /> {p.name} · {priceLabel(p)}
            </span>
          )}
        </div>
      </div>

      {/* haut : une barre par article, auteur, fermer */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent px-3 pb-6 pt-[max(10px,env(safe-area-inset-top))]">
        {/* story globale (le short), déjà vue ; dessous, une barre par pièce, à sa couleur */}
        <div className="h-0.5 rounded bg-white" />
        <div className="mt-1 flex gap-1">
          {ids.map((id, i) => {
            const c = tagColor(look, id);
            return (
              <div key={id} className="h-[3px] flex-1 overflow-hidden rounded" style={{ background: `${c}55` }}>
                {i < index && <div className="h-full" style={{ background: c }} />}
                {i === index && <div ref={barRef} className="h-full origin-left" style={{ background: c, transform: "scaleX(0)" }} />}
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex items-center gap-2 text-sm">
          <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-moon text-sm font-bold text-ink" style={{ background: creator.color }}>{creator.name[0]}</span>
          <span className="font-semibold">{creator.handle}</span>
          <span className="text-white/60">Zoom {index + 1}/{ids.length}</span>
          <button onClick={onClose} aria-label="Fermer les stories" className="pointer-events-auto ml-auto grid h-8 w-8 place-items-center rounded-full bg-black/30"><X size={18} /></button>
        </div>
      </div>

      {/* bas : l'article identifié, sa vraie photo, l'achat */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-12">
        {phase === "tag" ? (
          <div className="float-up flex items-center gap-3">
            <span className="live-ring shrink-0 rounded-2xl p-[2px]" style={{ background: color, "--c": color } as React.CSSProperties}><ProductThumb product={p} className="h-20 w-16 rounded-xl" /></span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] uppercase tracking-wider text-white/60">{p.external ? `${p.external.platform} · ${p.external.shop}` : p.brand}</div>
              <div className="truncate font-semibold">{p.name}</div>
              <div className="text-sm text-white/80">{priceLabel(p)}</div>
              <div className="mt-2 flex gap-2">
                {p.external ? (
                  <button onClick={buy} className="flex items-center gap-1.5 rounded-full bg-moon px-3 py-1.5 text-sm font-semibold text-moon-ink">
                    <ExternalLink size={14} /> Acheter sur {p.external.platform}
                  </button>
                ) : null}
                <button onClick={() => onOpen(productId)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${p.external ? "bg-white/15" : "bg-moon text-moon-ink"}`}>Détails</button>
              </div>
            </div>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-white/80"><ScanLine size={16} className="text-moon" /> Scan de l'article {index + 1}…</p>
        )}
        {p.external && phase === "tag" && <p className="mt-2 text-[10px] text-white/45">Lien affilié : Lemoon touche une commission.</p>}
      </div>
    </div>
  );
}
