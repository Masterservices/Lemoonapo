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

const GREEN = "#39ff88";
const CYCLE_MS = 1600;

/**
 * Tags vivants : un point vert qui clignote suit chaque vêtement, image par image.
 * Un seul tag est actif à la fois : petite description + contour vert fluorescent du vêtement.
 * Contour exact si un masque vidéo existe (segmentation), sinon cadre lumineux qui suit la zone.
 */
export default function LiveTags({ look, host, playing, onPick }: Props) {
  const zones = look.video!.zones!;
  const masks = look.video!.masks ?? {};
  const ids = look.tags.map((t) => t.productId).filter((id) => zoneAt(zones, id, 0));
  const [active, setActive] = useState(0);
  const tagRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskRef = useRef<HTMLVideoElement>(null);
  const work = useRef<HTMLCanvasElement | null>(null);
  const activeId = ids[active % ids.length];
  const maskSrc = masks[activeId];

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
      const X = (px: number) => ox + (px / 100) * vw * s;
      const Y = (py: number) => oy + (py / 100) * vh * s;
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
        el.style.transform = `translate(${X(z[0] + (z[1] - z[0]) * ax)}px, ${Y(z[2] + (z[3] - z[2]) * ay)}px)`;
      }

      // contour du vêtement actif
      const z = zoneAt(zones, activeId, t);
      const vis = z && visibleAt(zones, activeId, t);
      const box = boxRef.current;
      const cv = canvasRef.current;
      const m = maskRef.current;
      if (maskSrc && cv && m) {
        if (box) box.style.opacity = "0";
        if (m.readyState >= 2) {
          if (Math.abs(m.currentTime - t) > 0.08) m.currentTime = t;
          if (v.paused !== m.paused) (v.paused ? m.pause() : m.play().catch(() => {}));
          drawOutline(cv, m, W, H, vw * s, vh * s, ox, oy, work);
        }
        cv.style.opacity = vis ? "1" : "0";
      } else if (box && z) {
        if (cv) cv.style.opacity = "0";
        box.style.opacity = vis ? "1" : "0";
        box.style.left = `${X(z[0])}px`;
        box.style.top = `${Y(z[2])}px`;
        box.style.width = `${X(z[1]) - X(z[0])}px`;
        box.style.height = `${Y(z[3]) - Y(z[2])}px`;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ids, zones, activeId, maskSrc, host]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {maskSrc && <video ref={maskRef} key={maskSrc} src={maskSrc} muted playsInline preload="auto" className="hidden" />}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full transition-opacity duration-200" style={{ opacity: 0 }} />
      <div ref={boxRef} className="absolute rounded-2xl border-2 transition-opacity duration-200"
        style={{ opacity: 0, borderColor: GREEN, boxShadow: `0 0 14px 2px ${GREEN}, inset 0 0 14px 1px ${GREEN}88` }} />

      {ids.map((id, i) => {
        const p = productById(id);
        const on = id === activeId;
        return (
          <button
            key={id}
            ref={(el) => { tagRefs.current[id] = el; }}
            onClick={(e) => { e.stopPropagation(); setActive(i); onPick(id); }}
            onPointerEnter={() => setActive(i)}
            aria-label={`Voir ${p.name}`}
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

/** Contour lumineux à partir du masque noir et blanc : on dilate le masque en vert, puis on retire l'intérieur. */
/** dw, dh : taille affichée de la vidéo (le masque peut être plus petit, il est étiré à la même taille). */
function drawOutline(cv: HTMLCanvasElement, m: HTMLVideoElement, W: number, H: number, dw: number, dh: number, ox: number, oy: number, work: React.MutableRefObject<HTMLCanvasElement | null>) {
  const k = 0.5; // demi-résolution : assez pour un contour, léger pour le téléphone
  const cw = Math.round(W * k), ch = Math.round(H * k);
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  const w = (work.current ??= document.createElement("canvas"));
  if (w.width !== cw || w.height !== ch) { w.width = cw; w.height = ch; }
  const wx = w.getContext("2d", { willReadFrequently: true })!;
  wx.clearRect(0, 0, cw, ch);
  wx.drawImage(m, ox * k, oy * k, dw * k, dh * k);
  const img = wx.getImageData(0, 0, cw, ch);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i] > 110 ? 255 : 0; // masque blanc = vêtement
    d[i] = 57; d[i + 1] = 255; d[i + 2] = 136; d[i + 3] = a;
  }
  wx.putImageData(img, 0, 0);

  const ctx = cv.getContext("2d")!;
  ctx.clearRect(0, 0, cw, ch);
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowColor = GREEN;
  ctx.shadowBlur = 10;
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) ctx.drawImage(w, dx, dy);
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = "destination-out";
  ctx.drawImage(w, 0, 0); // l'intérieur reste net : on voit le vêtement, entouré de vert
  ctx.globalCompositeOperation = "source-over";
}
