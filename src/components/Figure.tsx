import { useId } from "react";
import { productById, type Look, type Slot } from "../data/catalog";

/**
 * Silhouette de mode en SVG (viewBox 200 × 400).
 * Elle remplace une vraie vidéo dans le POC : chaque vêtement est dessiné
 * à une position connue, ce qui permet de placer les tags produits.
 */

type Outfit = Look["outfit"];

const VB_W = 200;
const VB_H = 400;

const SKIRT_END: Record<string, number> = { mini: 222, midi: 262, longue: 330 };
const DRESS_END: Record<string, number> = { mini: 228, midi: 272, longue: 334 };

export function anchorFor(slot: Slot, outfit: Outfit): { x: number; y: number } {
  const kind = outfit[slot] ? productById(outfit[slot]!.productId).kind : undefined;
  let p = { x: 100, y: 125 };
  if (slot === "top") p = kind === "crop" ? { x: 100, y: 112 } : { x: 104, y: 128 };
  if (slot === "bottom") p = kind === "skirt" ? { x: 104, y: 205 } : { x: 112, y: 250 };
  if (slot === "dress") p = { x: 104, y: 205 };
  if (slot === "shoes") p = { x: 116, y: 344 };
  return { x: (p.x / VB_W) * 100, y: (p.y / VB_H) * 100 };
}

/** Trouve le vêtement sous un point (coordonnées en % de la boîte de la silhouette). */
export function slotAt(xPct: number, yPct: number, outfit: Outfit): Slot | null {
  const x = (xPct / 100) * VB_W;
  const y = (yPct / 100) * VB_H;
  if (x < 40 || x > 160 || y < 70) return null;
  if (y > 330 && outfit.shoes) return "shoes";
  if (outfit.dress) {
    const end = DRESS_END[outfit.dress.length ?? "midi"];
    return y <= end ? "dress" : null;
  }
  const topKind = outfit.top ? productById(outfit.top.productId).kind : undefined;
  const topEnd = topKind === "crop" ? 150 : topKind === "jacket" ? 192 : topKind === "hoodie" ? 182 : 172;
  if (y <= topEnd && outfit.top) return "top";
  if (outfit.bottom) {
    const k = productById(outfit.bottom.productId).kind;
    const end = k === "skirt" ? SKIRT_END[outfit.bottom.length ?? "midi"] : 340;
    if (y >= 158 && y <= end) return "bottom";
  }
  return null;
}

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + amt * 255)));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

interface Props {
  look: Pick<Look, "skin" | "hair" | "hairStyle" | "outfit">;
  highlight?: Slot | null;
  className?: string;
  /** Cadre sur un vêtement (vignette produit). */
  crop?: Slot;
}

const CROPS: Record<Slot, string> = {
  top: "36 58 128 160",
  bottom: "30 150 140 200",
  dress: "30 58 140 290",
  shoes: "62 318 76 40",
};

export function slotForKind(kind: string): Slot {
  if (kind === "pants" || kind === "skirt") return "bottom";
  if (kind === "dress") return "dress";
  if (kind === "sneakers") return "shoes";
  return "top";
}

export default function Figure({ look, highlight, className, crop }: Props) {
  const uid = useId().replace(/:/g, "");
  const { skin, hair, hairStyle, outfit } = look;
  const shadeId = `shade-${uid}`;

  const G = ({ d, color, slot }: { d: string; color: string; slot?: Slot }) => (
    <g className={highlight && slot === highlight ? "garment-hl" : undefined}>
      <path d={d} fill={color} />
      <path d={d} fill={`url(#${shadeId})`} />
    </g>
  );

  const top = outfit.top ? { kind: productById(outfit.top.productId).kind, color: outfit.top.color } : null;
  const bottom = outfit.bottom
    ? { kind: productById(outfit.bottom.productId).kind, color: outfit.bottom.color, length: outfit.bottom.length }
    : null;
  const dress = outfit.dress ?? null;
  const longSleeves = top && (top.kind === "hoodie" || top.kind === "jacket");
  const pantsEnd = bottom?.length === "longue" ? 342 : 332;

  return (
    <svg viewBox={crop ? CROPS[crop] : `0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid meet" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={shadeId} x1="0" x2="1" y1="0" y2="0.2">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.32" />
        </linearGradient>
        <radialGradient id={`floor-${uid}`}>
          <stop offset="0" stopColor="#000" stopOpacity="0.45" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* ombre au sol */}
      <ellipse cx="100" cy="352" rx="54" ry="9" fill={`url(#floor-${uid})`} />

      {/* cheveux arrière */}
      {hairStyle === "long" && <path d="M80 44 Q78 20 100 22 Q122 20 120 44 L126 112 Q100 122 74 112 Z" fill={hair} />}

      {/* jambes */}
      <path d="M90 170 L87 338" stroke={skin} strokeWidth="13" strokeLinecap="round" />
      <path d="M110 170 L113 338" stroke={skin} strokeWidth="13" strokeLinecap="round" />

      {/* buste et bras */}
      <path d="M76 84 L124 84 L122 172 L78 172 Z" fill={skin} />
      <path d="M75 88 Q63 140 63 198" stroke={skin} strokeWidth="10" strokeLinecap="round" fill="none" />
      <path d="M125 88 Q137 140 137 198" stroke={skin} strokeWidth="10" strokeLinecap="round" fill="none" />

      {/* cou et tête */}
      <rect x="93" y="60" width="14" height="26" rx="5" fill={shade(skin, -0.06)} />
      <ellipse cx="100" cy="46" rx="16" ry="19" fill={skin} />
      {hairStyle === "short" && <path d="M83 44 Q82 24 100 24 Q119 24 117 44 Q112 32 100 33 Q88 32 83 44 Z" fill={hair} />}
      {hairStyle === "long" && <path d="M83 46 Q80 25 100 25 Q120 25 117 46 Q110 31 96 34 Q88 37 83 46 Z" fill={hair} />}
      {hairStyle === "bun" && (
        <>
          <circle cx="100" cy="20" r="9" fill={hair} />
          <path d="M84 44 Q82 26 100 26 Q118 26 116 44 Q110 33 100 33 Q90 33 84 44 Z" fill={hair} />
        </>
      )}

      {/* bas */}
      {bottom && bottom.kind === "pants" && (
        <G slot="bottom" color={bottom.color}
          d={`M77 160 L123 160 L127 ${pantsEnd} L104 ${pantsEnd} L100 212 L96 ${pantsEnd} L73 ${pantsEnd} Z`} />
      )}
      {bottom && bottom.kind === "skirt" && (
        <g className="sway">
          <G slot="bottom" color={bottom.color}
            d={`M79 160 L121 160 L142 ${SKIRT_END[bottom.length ?? "midi"]} Q100 ${SKIRT_END[bottom.length ?? "midi"] + 8} 58 ${SKIRT_END[bottom.length ?? "midi"]} Z`} />
          {[88, 100, 112].map((x) => (
            <path key={x} d={`M${x} 166 L${x + (x - 100) * 0.9} ${SKIRT_END[bottom.length ?? "midi"] - 4}`} stroke="#000" strokeOpacity=".14" strokeWidth="1.2" />
          ))}
        </g>
      )}

      {/* robe */}
      {dress && (
        <>
          <path d="M84 84 L86 70 M116 84 L114 70" stroke={dress.color} strokeWidth="3" />
          <G slot="dress" color={dress.color} d="M80 84 Q100 92 120 84 L118 158 L82 158 Z" />
          <g className="sway">
            <G slot="dress" color={dress.color}
              d={`M82 156 L118 156 L148 ${DRESS_END[dress.length ?? "midi"]} Q100 ${DRESS_END[dress.length ?? "midi"] + 10} 52 ${DRESS_END[dress.length ?? "midi"]} Z`} />
            {[90, 100, 110].map((x) => (
              <path key={x} d={`M${x} 162 L${x + (x - 100) * 1.4} ${DRESS_END[dress.length ?? "midi"] - 4}`} stroke="#000" strokeOpacity=".12" strokeWidth="1.2" />
            ))}
          </g>
          <rect x="81" y="153" width="38" height="5" rx="2" fill={shade(dress.color, -0.15)} />
        </>
      )}

      {/* haut */}
      {top && top.kind === "tee" && (
        <>
          <G slot="top" color={top.color} d="M74 84 L126 84 L143 116 L131 124 L125 110 L124 174 L76 174 L75 110 L69 124 L57 116 Z" />
          <path d="M90 84 Q100 94 110 84" stroke={shade(top.color, -0.2)} strokeWidth="3" fill="none" />
        </>
      )}
      {top && top.kind === "crop" && (
        <>
          <G slot="top" color={top.color} d="M76 84 L124 84 L134 104 L126 110 L123 100 L122 150 L78 150 L77 100 L74 110 L66 104 Z" />
          {[88, 96, 104, 112].map((x) => (
            <path key={x} d={`M${x} 92 L${x} 148`} stroke="#000" strokeOpacity=".08" strokeWidth="1.5" />
          ))}
        </>
      )}
      {top && longSleeves && (
        <>
          {/* manches longues */}
          <G slot="top" color={top.color} d="M76 86 L66 96 Q56 150 55 200 L71 200 Q72 150 80 112 Z" />
          <G slot="top" color={top.color} d="M124 86 L134 96 Q144 150 145 200 L129 200 Q128 150 120 112 Z" />
          {top.kind === "hoodie" ? (
            <>
              <G slot="top" color={top.color} d="M72 84 L128 84 L130 182 L70 182 Z" />
              <path d="M82 84 Q100 104 118 84" stroke={shade(top.color, -0.25)} strokeWidth="4" fill="none" />
              <path d="M84 150 L116 150 L112 172 L88 172 Z" fill={shade(top.color, -0.1)} />
              <path d="M96 92 L95 116 M104 92 L105 116" stroke="#fff" strokeOpacity=".7" strokeWidth="1.5" />
            </>
          ) : (
            <>
              <path d="M92 84 L108 84 L108 190 L92 190 Z" fill="#f3efe6" />
              <G slot="top" color={top.color} d="M72 84 L94 84 L100 132 L96 192 L70 192 Z" />
              <G slot="top" color={top.color} d="M128 84 L106 84 L100 132 L104 192 L130 192 Z" />
              <path d="M94 84 L86 112 L98 124 M106 84 L114 112 L102 124" stroke={shade(top.color, -0.3)} strokeWidth="2" fill="none" />
              <circle cx="102" cy="150" r="2" fill={shade(top.color, -0.35)} />
              <circle cx="102" cy="168" r="2" fill={shade(top.color, -0.35)} />
            </>
          )}
        </>
      )}

      {/* chaussures */}
      {outfit.shoes && (
        <g className={highlight === "shoes" ? "garment-hl" : undefined}>
          <path d="M74 338 Q86 334 96 340 L97 349 L73 349 Z" fill={outfit.shoes.color} />
          <path d="M104 340 Q114 334 127 338 L127 349 L103 349 Z" fill={outfit.shoes.color} />
          <path d="M73 349 L97 349 M103 349 L127 349" stroke={shade(outfit.shoes.color, -0.35)} strokeWidth="3" />
        </g>
      )}
    </svg>
  );
}
