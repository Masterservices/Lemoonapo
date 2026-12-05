import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import Figure from "./Figure";
import type { Look, Slot } from "../data/catalog";

interface Props {
  look: Pick<Look, "skin" | "hair" | "hairStyle" | "outfit" | "bg" | "video">;
  paused?: boolean;
  /** Son coupé par défaut : les navigateurs bloquent la lecture auto avec le son. */
  muted?: boolean;
  highlight?: Slot | null;
  /** Calque posé exactement sur la silhouette (tags, scan). */
  overlay?: ReactNode;
  onFigureClick?: (xPct: number, yPct: number, e: MouseEvent) => void;
  /** Clic sur une vraie vidéo : point en % du cadre vidéo (vx, vy), en % de l'écran (sx, sy), instant t (s). */
  onVideoClick?: (hit: VideoHit, e: MouseEvent) => void;
}

export interface VideoHit {
  vx: number;
  vy: number;
  sx: number;
  sy: number;
  t: number;
}

/** Une vidéo : la vraie vidéo du look si elle existe, sinon la silhouette animée. */
export default function LookScene({ look, paused, muted = true, highlight, overlay, onFigureClick, onVideoClick }: Props) {
  const [c0, c1] = look.bg;
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => {
      /* lecture bloquée par le navigateur : l'image d'attente reste visible */
    });
  }, [paused, look.video?.src]);

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ background: `radial-gradient(120% 75% at 50% 18%, ${c1}, ${c0} 72%)` }}
      onClick={(e) => {
        const v = videoRef.current;
        if (!look.video || !v || !onVideoClick) return;
        // object-cover : la vidéo remplit le cadre et déborde sur un axe.
        const r = e.currentTarget.getBoundingClientRect();
        const vw = v.videoWidth || 720;
        const vh = v.videoHeight || 1280;
        const scale = Math.max(r.width / vw, r.height / vh);
        const dx = (r.width - vw * scale) / 2;
        const dy = (r.height - vh * scale) / 2;
        const px = e.clientX - r.left;
        const py = e.clientY - r.top;
        onVideoClick(
          {
            vx: ((px - dx) / (vw * scale)) * 100,
            vy: ((py - dy) / (vh * scale)) * 100,
            sx: (px / r.width) * 100,
            sy: (py / r.height) * 100,
            t: v.currentTime,
          },
          e,
        );
      }}
    >
      {look.video ? (
        <>
          <video
            ref={videoRef}
            src={look.video.src}
            poster={look.video.poster}
            muted={muted}
            loop
            playsInline
            preload="metadata"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-black/55 to-transparent" />
          {look.video.label && (
            <span className="absolute left-3 top-[max(64px,calc(env(safe-area-inset-top)+56px))] rounded bg-black/50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/90 backdrop-blur">
              {look.video.label}
            </span>
          )}
        </>
      ) : (
        <div className={`absolute inset-0 ${paused ? "paused" : ""}`}>
          <div className="scene-zoom absolute inset-0">
            <div className="beam absolute -top-1/4 left-[10%] h-[140%] w-1/3 bg-gradient-to-b from-white/25 to-transparent blur-2xl" />
            <div className="beam absolute -top-1/4 right-[5%] h-[140%] w-1/4 bg-gradient-to-b from-white/15 to-transparent blur-2xl [animation-delay:-4s]" />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-black/55 to-transparent" />
          <div className="absolute bottom-[17%] left-1/2 aspect-[1/2] h-[72%] -translate-x-1/2">
            <div className="figure-walk h-full w-full">
              <Figure look={look} highlight={highlight} className="h-full w-full" />
            </div>
          </div>
        </div>
      )}
      <div
        className="absolute bottom-[17%] left-1/2 aspect-[1/2] h-[72%] -translate-x-1/2"
        onClick={(e) => {
          // Vraie vidéo : le clic remonte au cadre entier (onVideoClick).
          if (!onFigureClick || look.video) return;
          const r = e.currentTarget.getBoundingClientRect();
          onFigureClick(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100, e);
        }}
      >
        {overlay}
      </div>
    </div>
  );
}
