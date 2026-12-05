import { printSize, type PodTemplate } from "../data/pod";

/** Design texte dessiné dans le navigateur (gratuit, sans IA). */
export interface TextDesign {
  text: string;
  sub: string;
  style: "stack" | "arc" | "badge";
  font: "serif" | "sans" | "mono";
  ink: string;
}

export const FONTS: Record<TextDesign["font"], { label: string; css: string; weight: number }> = {
  serif: { label: "Bodoni", css: '"Bodoni Moda", Georgia, serif', weight: 700 },
  sans: { label: "Grotesk", css: '"Arial Black", "Helvetica Neue", Arial, sans-serif', weight: 900 },
  mono: { label: "Machine", css: '"Courier New", Courier, monospace', weight: 700 },
};

export type DesignSource =
  | { type: "text"; design: TextDesign }
  | { type: "image"; image: HTMLImageElement };

const font = (d: TextDesign, px: number) => `${FONTS[d.font].weight} ${px}px ${FONTS[d.font].css}`;

/** Taille de police qui fait tenir la ligne la plus large dans maxW. */
function fitSize(ctx: CanvasRenderingContext2D, d: TextDesign, lines: string[], maxW: number) {
  ctx.font = font(d, 100);
  const widest = Math.max(1, ...lines.map((l) => ctx.measureText(l).width));
  return (100 * maxW) / widest;
}

function drawSub(ctx: CanvasRenderingContext2D, d: TextDesign, W: number, y: number, maxW: number) {
  if (!d.sub.trim()) return;
  const sub = d.sub.toUpperCase().split("").join(" ");
  const subFont: TextDesign = { ...d, font: d.font === "serif" ? "serif" : "sans" };
  let size = W * 0.05;
  ctx.font = font(subFont, size);
  const w = ctx.measureText(sub).width;
  if (w > maxW) size *= maxW / w;
  ctx.font = font(subFont, size);
  ctx.textBaseline = "top";
  ctx.fillText(sub, W / 2, y);
}

/** Longueur du texte en arc (lettres mesurées + interlettrage), à la police courante. */
function arcLength(ctx: CanvasRenderingContext2D, text: string, track: number) {
  const chars = [...text];
  return chars.reduce((a, c) => a + ctx.measureText(c).width, 0) + track * Math.max(0, chars.length - 1);
}

/** Pose le texte sur le haut d'un cercle (centre cx, cy ; rayon de la ligne de base r), centré sur le sommet. */
function drawArcText(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, r: number, track: number) {
  const chars = [...text];
  let a = -Math.PI / 2 - arcLength(ctx, text, track) / r / 2;
  for (const c of chars) {
    const w = ctx.measureText(c).width;
    const mid = a + w / 2 / r;
    ctx.save();
    ctx.translate(cx + r * Math.cos(mid), cy + r * Math.sin(mid));
    ctx.rotate(mid + Math.PI / 2);
    ctx.fillText(c, 0, 0);
    ctx.restore();
    a += (w + track) / r;
  }
}

/** Dessine le design texte sur un canvas transparent de W×H. Le même code sert à l'aperçu et au fichier final. */
export function drawTextDesign(ctx: CanvasRenderingContext2D, W: number, H: number, d: TextDesign) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = d.ink;
  ctx.strokeStyle = d.ink;
  ctx.textAlign = "center";
  const lines = d.text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return;

  if (d.style === "stack") {
    let size = fitSize(ctx, d, lines, W * 0.92);
    size = Math.min(size, (H * 0.62) / (lines.length * 1.02));
    ctx.font = font(d, size);
    ctx.textBaseline = "top";
    let y = H * 0.06;
    for (const l of lines) {
      ctx.fillText(l, W / 2, y);
      y += size * 1.02;
    }
    drawSub(ctx, d, W, y + size * 0.15, W * 0.8);
    return;
  }

  const word = lines.join(" ").toUpperCase();
  ctx.textBaseline = "alphabetic";
  if (d.style === "arc") {
    const r = W * 0.75;
    let size = W * 0.15;
    // réduire jusqu'à ce que l'arc tienne dans la largeur
    for (let i = 0; i < 40; i++) {
      ctx.font = font(d, size);
      const span = arcLength(ctx, word, size * 0.08) / r;
      if (span <= Math.PI * 0.9 && 2 * r * Math.sin(span / 2) + size <= W * 0.92) break;
      size *= 0.95;
    }
    const base = H * 0.06 + size * 0.8;
    drawArcText(ctx, word, W / 2, base + r, r, size * 0.08);
    // sous le sommet, sous les bouts de l'arc qui descendent
    const drop = r * (1 - Math.cos(Math.min(Math.PI * 0.9, arcLength(ctx, word, size * 0.08) / r) / 2));
    drawSub(ctx, d, W, base + Math.max(size * 0.4, drop * 0.6), W * 0.6);
    return;
  }

  // badge : cercle, texte en arc à l'intérieur, étoile et sous-titre au centre
  const R = Math.min(W * 0.45, H * 0.46);
  const cy = H * 0.03 + R;
  ctx.lineWidth = R * 0.04;
  ctx.beginPath();
  ctx.arc(W / 2, cy, R - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = R * 0.014;
  ctx.beginPath();
  ctx.arc(W / 2, cy, R * 0.88, 0, Math.PI * 2);
  ctx.stroke();
  let size = R * 0.2;
  let rText = 0;
  for (let i = 0; i < 40; i++) {
    ctx.font = font(d, size);
    rText = R * 0.84 - size * 0.78;
    if (arcLength(ctx, word, size * 0.1) / rText <= Math.PI * 1.15) break;
    size *= 0.95;
  }
  drawArcText(ctx, word, W / 2, cy, rText, size * 0.1);
  ctx.beginPath();
  const s = R * 0.22;
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? s * 0.45 : s;
    ctx.lineTo(W / 2 + rr * Math.cos(a), cy - R * 0.08 + rr * Math.sin(a));
  }
  ctx.closePath();
  ctx.fill();
  drawSub(ctx, d, W, cy + R * 0.28, R * 1.1);
}

export interface ImageCheck {
  image: HTMLImageElement;
  w: number;
  h: number;
  hasAlpha: boolean;
  mime: string;
}

/** Lit l'image importée : taille en pixels et présence de transparence. */
export function analyzeImage(file: File): Promise<ImageCheck> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const c = document.createElement("canvas");
      const k = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
      c.width = Math.max(1, Math.round(image.naturalWidth * k));
      c.height = Math.max(1, Math.round(image.naturalHeight * k));
      const ctx = c.getContext("2d")!;
      ctx.drawImage(image, 0, 0, c.width, c.height);
      const px = ctx.getImageData(0, 0, c.width, c.height).data;
      let hasAlpha = false;
      for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { hasAlpha = true; break; }
      resolve({ image, w: image.naturalWidth, h: image.naturalHeight, hasAlpha, mime: file.type });
    };
    image.onerror = () => reject(new Error("Image illisible"));
    image.src = URL.createObjectURL(file);
  });
}

/** Résolution réelle d'une image posée dans la zone d'impression (ajustée sans déformation). */
export function effectiveDpi(t: PodTemplate, w: number, h: number) {
  return Math.floor(Math.min(w / t.areaIn.w, h / t.areaIn.h));
}

/** Dessine la source dans un canvas de W×H : image centrée en largeur, posée en haut. */
export function drawSource(ctx: CanvasRenderingContext2D, W: number, H: number, src: DesignSource) {
  if (src.type === "text") return drawTextDesign(ctx, W, H, src.design);
  ctx.clearRect(0, 0, W, H);
  const { naturalWidth: iw, naturalHeight: ih } = src.image;
  const k = Math.min(W / iw, H / ih);
  ctx.drawImage(src.image, (W - iw * k) / 2, 0, iw * k, ih * k);
}

/** Produit le fichier d'impression PNG transparent à la taille conseillée. */
export async function renderPrintFile(t: PodTemplate, src: DesignSource): Promise<{ blob: Blob; w: number; h: number }> {
  if (src.type === "text") await document.fonts.load(font(src.design, 100));
  const { w, h } = printSize(t);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  drawSource(c.getContext("2d")!, w, h, src);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Export impossible"))), "image/png"));
  return { blob, w, h };
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "design";
