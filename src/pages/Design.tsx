import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Download, FileJson, ImageUp, Loader2, Shirt, Type, X } from "lucide-react";
import { PLATFORMS, POD_TEMPLATES, printSize, protectedWords, type PodKind, type PodTemplate } from "../data/pod";
import { FONTS, analyzeImage, download, drawSource, effectiveDpi, renderPrintFile, slug, type DesignSource, type ImageCheck, type TextDesign } from "../lib/printfile";
import { useStore } from "../store";

const INKS = [
  { name: "Noir", hex: "#16161a" },
  { name: "Blanc", hex: "#f7f5f0" },
  { name: "Or lune", hex: "#e0b84f" },
  { name: "Brique", hex: "#b0482c" },
  { name: "Marine", hex: "#22305a" },
];

const STYLES: { id: TextDesign["style"]; label: string }[] = [
  { id: "stack", label: "Empilé" },
  { id: "arc", label: "Arc" },
  { id: "badge", label: "Badge" },
];

/** Formes simples des produits, viewBox 0 0 200 220, et zone d'impression dans ce repère. */
const MOCKUP: Record<PodKind, { body: string; extra?: string; area: { x: number; y: number; w: number } }> = {
  tee: {
    body: "M60 20 L82 12 Q100 26 118 12 L140 20 L180 46 L164 76 L146 66 L146 208 L54 208 L54 66 L36 76 L20 46 Z",
    extra: "M82 12 Q100 30 118 12",
    area: { x: 65, y: 42, w: 70 },
  },
  hoodie: {
    body: "M58 30 Q62 6 100 4 Q138 6 142 30 L182 54 L168 150 L150 146 L148 208 L52 208 L50 146 L32 150 L18 54 Z",
    extra: "M78 30 Q100 52 122 30 M92 40 L90 70 M108 40 L110 70 M70 150 L130 150 L124 178 L76 178 Z",
    area: { x: 64, y: 66, w: 72 },
  },
  tote: {
    body: "M40 70 L160 70 L160 212 L40 212 Z",
    extra: "M70 70 Q70 18 100 18 Q130 18 130 70 M78 70 Q78 28 100 28 Q122 28 122 70",
    area: { x: 55, y: 92, w: 90 },
  },
};

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

type Level = "ok" | "warn" | "error";
interface CheckItem {
  label: string;
  detail: string;
  level: Level;
}

export default function Design() {
  const store = useStore();
  const [tpl, setTpl] = useState<PodTemplate>(POD_TEMPLATES[0]);
  const [garment, setGarment] = useState(POD_TEMPLATES[0].colors[1].hex);
  const [mode, setMode] = useState<"text" | "image">("text");
  const [design, setDesign] = useState<TextDesign>({ text: "LUNE\nNOIRE", sub: "Tunis · 2026", style: "stack", font: "serif", ink: INKS[2].hex });
  const [img, setImg] = useState<ImageCheck | null>(null);
  const [imgError, setImgError] = useState("");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState(POD_TEMPLATES[0].price);
  const [rights, setRights] = useState(false);
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]["id"]>("printify");
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const source: DesignSource | null = mode === "text" ? { type: "text", design } : img ? { type: "image", image: img.image } : null;
  const defaultTitle = mode === "text" ? design.text.replace(/\n/g, " ").trim() : "Design importé";
  const productTitle = (title.trim() || defaultTitle) + ` — ${tpl.name}`;

  // aperçu : même dessin que le fichier final, à petite échelle
  useEffect(() => {
    let live = true;
    (async () => {
      if (!source) return setPreview("");
      if (source.type === "text") await document.fonts.load(`${FONTS[design.font].weight} 40px ${FONTS[design.font].css}`);
      const c = document.createElement("canvas");
      c.width = tpl.areaIn.w * 40;
      c.height = tpl.areaIn.h * 40;
      drawSource(c.getContext("2d")!, c.width, c.height, source);
      if (live) setPreview(c.toDataURL("image/png"));
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tpl, mode, design, img]);

  const pickTemplate = (t: PodTemplate) => {
    setTpl(t);
    setGarment(t.colors.find((c) => c.hex === garment)?.hex ?? t.colors[0].hex);
    setPrice(t.price);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setImgError("");
    try {
      setImg(await analyzeImage(f));
      setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
    } catch {
      setImg(null);
      setImgError("Cette image est illisible. Utilisez un PNG ou un JPG.");
    }
  };

  const checks = useMemo<CheckItem[]>(() => {
    const out: CheckItem[] = [];
    const rec = printSize(tpl);
    if (mode === "text") {
      out.push({ label: "Résolution", detail: `Fichier produit à ${rec.w}×${rec.h} px (${tpl.dpi.rec} DPI).`, level: "ok" });
      out.push({ label: "Fond transparent", detail: "Seul le texte sera imprimé.", level: "ok" });
      const k = contrast(design.ink, garment);
      out.push(
        k >= 3
          ? { label: "Contraste", detail: `Lisible sur ce coloris (rapport ${k.toFixed(1)}).`, level: "ok" }
          : { label: "Contraste", detail: `Encre trop proche du coloris (rapport ${k.toFixed(1)}). Changez l'encre ou le coloris.`, level: "warn" },
      );
    } else if (img) {
      const dpi = effectiveDpi(tpl, img.w, img.h);
      out.push({
        label: "Résolution",
        detail: `${img.w}×${img.h} px → ${dpi} DPI dans la zone. Conseillé : ${rec.w}×${rec.h} px.`,
        level: dpi >= tpl.dpi.rec ? "ok" : dpi >= tpl.dpi.min ? "warn" : "error",
      });
      out.push(
        img.hasAlpha
          ? { label: "Fond transparent", detail: "Le fond ne sera pas imprimé.", level: "ok" }
          : { label: "Fond transparent", detail: "L'image a un fond plein : il sera imprimé en rectangle.", level: "warn" },
      );
      out.push({ label: "Format", detail: img.mime === "image/png" ? "PNG." : `${img.mime || "Inconnu"} : le PNG est conseillé.`, level: img.mime === "image/png" ? "ok" : "warn" });
    } else {
      out.push({ label: "Image", detail: "Importez une image.", level: "error" });
    }
    const words = protectedWords(`${mode === "text" ? `${design.text} ${design.sub}` : ""} ${title}`);
    out.push(
      words.length
        ? { label: "Marques et personnages", detail: `Mot protégé : ${words.join(", ")}. Retirez-le.`, level: "error" }
        : { label: "Marques et personnages", detail: "Aucun mot protégé trouvé.", level: "ok" },
    );
    out.push(
      rights
        ? { label: "Droits", detail: "Vous confirmez posséder les droits du design.", level: "ok" }
        : { label: "Droits", detail: "Cochez la confirmation des droits.", level: "error" },
    );
    return out;
  }, [tpl, mode, design, img, garment, title, rights]);

  const blocked = checks.some((c) => c.level === "error");
  const margin = price - tpl.baseCost;
  const fileName = `lemoon-${slug(title || defaultTitle)}-${tpl.id}.png`;

  const exportPng = async () => {
    if (!source || blocked) return;
    setBusy(true);
    try {
      const { blob, w, h } = await renderPrintFile(tpl, source);
      download(blob, fileName);
      store.notify(`Fichier d'impression prêt : ${w}×${h} px`);
    } finally {
      setBusy(false);
    }
  };

  const exportSpec = () => {
    if (blocked) return;
    const { w, h } = printSize(tpl);
    const spec = {
      platform,
      title: productTitle,
      description: `${productTitle}. Design Lemoon, imprimé à la demande.`,
      product: tpl.id,
      print_area: { position: "front", width_px: w, height_px: h, dpi: tpl.dpi.rec },
      file: fileName,
      colors: [tpl.colors.find((c) => c.hex === garment)?.name ?? garment],
      sizes: tpl.sizes,
      price_eur: price,
      base_cost_eur_estimate: tpl.baseCost,
      created_at: new Date().toISOString(),
    };
    download(new Blob([JSON.stringify(spec, null, 2)], { type: "application/json" }), fileName.replace(/\.png$/, ".json"));
  };

  const m = MOCKUP[tpl.id];
  const areaH = (m.area.w * tpl.areaIn.h) / tpl.areaIn.w;
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm ${on ? "bg-moon font-semibold text-moon-ink" : "bg-white/10 text-white/85"}`;

  return (
    <div className="h-full overflow-y-auto px-4 pb-8 pt-[max(16px,env(safe-area-inset-top))]">
      <header className="mb-4">
        <h1 className="flex items-center gap-2 text-xl font-bold"><Shirt size={22} className="text-moon" /> Print Studio</h1>
        <p className="text-sm text-white/60">Créez un design, contrôlez le fichier, préparez le produit pour l'impression à la demande.</p>
      </header>

      {/* aperçu */}
      <div className="mb-4 grid place-items-center rounded-2xl bg-gradient-to-b from-white/10 to-white/0 p-4">
        <svg viewBox="0 0 200 220" className="h-64 w-auto drop-shadow-xl" aria-label={`Aperçu ${tpl.name}`}>
          <path d={m.body} fill={garment} stroke="rgba(0,0,0,.25)" strokeWidth="1.2" strokeLinejoin="round" />
          {m.extra && <path d={m.extra} fill="none" stroke="rgba(0,0,0,.22)" strokeWidth="1.2" />}
          {preview && <image href={preview} x={m.area.x} y={m.area.y} width={m.area.w} height={areaH} preserveAspectRatio="xMidYMin meet" />}
          <rect x={m.area.x} y={m.area.y} width={m.area.w} height={areaH} fill="none" stroke="rgba(224,184,79,.55)" strokeDasharray="3 3" strokeWidth="0.8" />
        </svg>
        <p className="mt-1 text-[11px] text-white/45">Pointillés : zone d'impression {tpl.areaIn.w}×{tpl.areaIn.h} in (valeur indicative)</p>
      </div>

      <Section title="1. Produit">
        <div className="flex flex-wrap gap-2">
          {POD_TEMPLATES.map((t) => (
            <button key={t.id} className={chip(t.id === tpl.id)} onClick={() => pickTemplate(t)}>{t.name}</button>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          {tpl.colors.map((c) => (
            <button key={c.hex} onClick={() => setGarment(c.hex)} aria-label={c.name} title={c.name}
              className={`h-8 w-8 rounded-full border-2 ${garment === c.hex ? "border-moon" : "border-white/20"}`} style={{ background: c.hex }} />
          ))}
        </div>
      </Section>

      <Section title="2. Design">
        <div className="mb-3 flex gap-2">
          <button className={chip(mode === "text")} onClick={() => setMode("text")}><Type size={14} className="mr-1 inline" />Texte</button>
          <button className={chip(mode === "image")} onClick={() => setMode("image")}><ImageUp size={14} className="mr-1 inline" />Image</button>
        </div>
        {mode === "text" ? (
          <div className="space-y-3">
            <textarea value={design.text} rows={2} maxLength={40} onChange={(e) => setDesign({ ...design, text: e.target.value.split("\n").slice(0, 3).join("\n") })}
              className="w-full rounded-xl bg-white/10 p-3 text-base outline-none focus:ring-2 focus:ring-moon" aria-label="Texte principal" />
            <input value={design.sub} maxLength={30} onChange={(e) => setDesign({ ...design, sub: e.target.value })} placeholder="Sous-titre (facultatif)"
              className="w-full rounded-xl bg-white/10 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-moon" aria-label="Sous-titre" />
            <div className="flex flex-wrap gap-2">
              {STYLES.map((s) => <button key={s.id} className={chip(design.style === s.id)} onClick={() => setDesign({ ...design, style: s.id })}>{s.label}</button>)}
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(FONTS) as TextDesign["font"][]).map((f) => (
                <button key={f} className={chip(design.font === f)} style={{ fontFamily: FONTS[f].css }} onClick={() => setDesign({ ...design, font: f })}>{FONTS[f].label}</button>
              ))}
            </div>
            <div className="flex gap-2">
              {INKS.map((i) => (
                <button key={i.hex} onClick={() => setDesign({ ...design, ink: i.hex })} aria-label={`Encre ${i.name}`} title={i.name}
                  className={`h-8 w-8 rounded-full border-2 ${design.ink === i.hex ? "border-moon" : "border-white/20"}`} style={{ background: i.hex }} />
              ))}
            </div>
          </div>
        ) : (
          <div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            <button onClick={() => fileRef.current?.click()} className="w-full rounded-xl border-2 border-dashed border-white/20 p-4 text-sm text-white/75">
              {img ? `${img.w}×${img.h} px · changer d'image` : "Choisir une image (PNG transparent conseillé)"}
            </button>
            {imgError && <p className="mt-2 text-sm text-rose-300">{imgError}</p>}
          </div>
        )}
      </Section>

      <Section title="3. Contrôle du fichier">
        <ul className="space-y-2">
          {checks.map((c) => (
            <li key={c.label} className="flex gap-2 text-sm">
              <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${c.level === "ok" ? "bg-emerald-500/20 text-emerald-300" : c.level === "warn" ? "bg-amber-500/20 text-amber-300" : "bg-rose-500/20 text-rose-300"}`}>
                {c.level === "ok" ? <Check size={13} /> : c.level === "warn" ? <AlertTriangle size={12} /> : <X size={13} />}
              </span>
              <span><b className="font-semibold">{c.label}</b> <span className="text-white/70">{c.detail}</span></span>
            </li>
          ))}
        </ul>
        <label className="mt-3 flex items-start gap-2 text-sm text-white/85">
          <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-1 accent-[#e0b84f]" />
          Je possède les droits de ce design. Il ne contient aucune marque, aucun logo et aucun personnage protégé.
        </label>
      </Section>

      <Section title="4. Fiche produit">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={defaultTitle}
          className="w-full rounded-xl bg-white/10 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-moon" aria-label="Titre du produit" />
        <div className="mt-3 flex items-center gap-3 text-sm">
          <label className="flex items-center gap-2">Prix
            <input type="number" min={tpl.baseCost} value={price} onChange={(e) => setPrice(Number(e.target.value) || 0)}
              className="w-20 rounded-lg bg-white/10 px-2 py-1 text-right outline-none focus:ring-2 focus:ring-moon" /> €
          </label>
          <span className={margin >= 10 ? "text-emerald-300" : "text-amber-300"}>Marge estimée : {margin} € (coût de base ≈ {tpl.baseCost} €)</span>
        </div>
        <p className="mt-1 text-[11px] text-white/45">Coûts indicatifs, hors livraison. Les vrais prix viendront de la plateforme.</p>
      </Section>

      <Section title="5. Export et publication">
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map((p) => <button key={p.id} className={chip(platform === p.id)} onClick={() => setPlatform(p.id)}>{p.name}</button>)}
        </div>
        <p className="mt-2 text-xs text-white/60">{PLATFORMS.find((p) => p.id === platform)!.note}</p>
        <div className="mt-3 grid gap-2">
          <button disabled={blocked || busy || !source} onClick={exportPng}
            className="flex items-center justify-center gap-2 rounded-full bg-moon py-2.5 font-semibold text-moon-ink disabled:opacity-40">
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />} Fichier d'impression (PNG)
          </button>
          <button disabled={blocked} onClick={exportSpec} className="flex items-center justify-center gap-2 rounded-full bg-white/15 py-2.5 font-semibold disabled:opacity-40">
            <FileJson size={18} /> Fiche produit (JSON)
          </button>
          <button disabled className="rounded-full border border-white/15 py-2.5 text-sm text-white/50">
            Publier sur {PLATFORMS.find((p) => p.id === platform)!.name} — branchement à l'étape suivante
          </button>
        </div>
        {blocked && <p className="mt-2 text-xs text-rose-300">Corrigez les points en rouge pour exporter.</p>}
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-4 rounded-2xl bg-white/5 p-4">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/60">{title}</h2>
      {children}
    </section>
  );
}
