import type { MouseEvent, ReactNode } from "react";
import Figure from "./Figure";
import type { Look, Slot } from "../data/catalog";

interface Props {
  look: Pick<Look, "skin" | "hair" | "hairStyle" | "outfit" | "bg">;
  paused?: boolean;
  highlight?: Slot | null;
  /** Calque posé exactement sur la silhouette (tags, scan). */
  overlay?: ReactNode;
  onFigureClick?: (xPct: number, yPct: number, e: MouseEvent) => void;
}

/** Une « vidéo » animée : fond, lumières, silhouette qui marche. */
export default function LookScene({ look, paused, highlight, overlay, onFigureClick }: Props) {
  const [c0, c1] = look.bg;
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: `radial-gradient(120% 75% at 50% 18%, ${c1}, ${c0} 72%)` }}>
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
      <div
        className="absolute bottom-[17%] left-1/2 aspect-[1/2] h-[72%] -translate-x-1/2"
        onClick={(e) => {
          if (!onFigureClick) return;
          const r = e.currentTarget.getBoundingClientRect();
          onFigureClick(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100, e);
        }}
      >
        {overlay}
      </div>
    </div>
  );
}
