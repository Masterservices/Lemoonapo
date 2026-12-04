import { useEffect, useState } from "react";
import { ArrowLeft, Check, Loader2, RefreshCw, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import LookScene from "../components/LookScene";
import ProductThumb from "../components/ProductThumb";
import { slotForKind } from "../components/Figure";
import { PRODUCTS, eur, type Look, type Product } from "../data/catalog";
import { useStore } from "../store";

const AVATARS = [
  { id: "mia", name: "Mia", skin: "#c98b63", hair: "#2a1a14", hairStyle: "long" as const },
  { id: "sami", name: "Sami", skin: "#8d5a3b", hair: "#111111", hairStyle: "short" as const },
  { id: "lina", name: "Lina", skin: "#e0b08f", hair: "#6b3b1f", hairStyle: "bun" as const },
];

const SCENES: { id: string; name: string; bg: [string, string] }[] = [
  { id: "sunset", name: "Rooftop au coucher du soleil", bg: ["#3b1f3a", "#f08a5d"] },
  { id: "plage", name: "Plage à midi", bg: ["#0f2a3f", "#5cc4e0"] },
  { id: "neon", name: "Studio néon", bg: ["#120b2a", "#a13bd6"] },
  { id: "atelier", name: "Atelier de couture", bg: ["#2a1810", "#b98a5a"] },
];

const FORMATS = [
  { id: "9:16", label: "Reel 9:16", ratio: "9 / 16" },
  { id: "1:1", label: "Carré 1:1", ratio: "1 / 1" },
  { id: "4:5", label: "Post 4:5", ratio: "4 / 5" },
];

const STEPS = ["Analyse du vêtement", "Création de l'avatar", "Mise en scène et lumière", "Contrôle de fidélité"];
const INITIAL_CHECKS = { fidelity: false, label: true, music: false, brand: false };

type Phase = "config" | "generating" | "result";

/** Complète la tenue avec des pièces neutres autour du produit choisi. */
function buildOutfit(p: Product, color: string): Look["outfit"] {
  const slot = slotForKind(p.kind);
  const length = p.lengths?.find((l) => l.delta === 0)?.id;
  const outfit: Look["outfit"] = { [slot]: { productId: p.id, color, length } };
  if (slot === "top") outfit.bottom = { productId: "p-jean-comete", color: "#33426b" };
  if (slot === "bottom") outfit.top = { productId: "p-tee-orbite", color: "#efe9df" };
  outfit.shoes = { productId: "p-sneak-gravite", color: "#efe9df" };
  return outfit;
}

export default function Studio() {
  const store = useStore();
  const candidates = PRODUCTS.filter((p) => p.kind !== "sneakers");
  const [product, setProduct] = useState(candidates[0]);
  const [color, setColor] = useState(candidates[0].colors[0].hex);
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [scene, setScene] = useState(SCENES[0]);
  const [format, setFormat] = useState(FORMATS[0]);
  const [phase, setPhase] = useState<Phase>("config");
  const [progress, setProgress] = useState(0);
  const [variant, setVariant] = useState(0);
  const [checks, setChecks] = useState(INITIAL_CHECKS);

  useEffect(() => {
    if (phase !== "generating") return;
    let p = 0;
    setProgress(0);
    const t = window.setInterval(() => {
      p += 4;
      setProgress(p);
      if (p >= 100) {
        window.clearInterval(t);
        setPhase("result");
      }
    }, 110);
    return () => window.clearInterval(t);
  }, [phase, variant]);

  const pick = (p: Product) => {
    setProduct(p);
    setColor(p.colors[0].hex);
  };

  const look = {
    skin: avatar.skin,
    hair: avatar.hair,
    hairStyle: avatar.hairStyle,
    bg: (variant % 2 ? [scene.bg[1], scene.bg[0]] : scene.bg) as [string, string],
    outfit: buildOutfit(product, color),
  };
  const allChecked = Object.values(checks).every(Boolean);

  if (phase === "config") {
    return (
      <div className="no-scrollbar h-full overflow-y-auto px-4 pb-8 pt-[max(16px,env(safe-area-inset-top))]">
        <header>
          <div className="flex items-center gap-2 text-moon"><Sparkles size={18} /><span className="text-xs font-semibold uppercase tracking-widest">AI Content Studio</span></div>
          <h1 className="mt-1 font-display text-3xl font-bold">Créer une vidéo de campagne</h1>
          <p className="mt-1 text-sm text-white/60">Choisissez un vêtement, un avatar virtuel et une scène. Le contenu passe en validation avant publication.</p>
        </header>

        <Section n={1} title="Le vêtement">
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 py-1">
            {candidates.map((p) => (
              <button key={p.id} onClick={() => pick(p)} className={`w-24 shrink-0 rounded-2xl p-1 text-left ${product.id === p.id ? "ring-2 ring-moon" : ""}`}>
                <ProductThumb product={p} color={product.id === p.id ? color : undefined} className="h-28 w-full rounded-xl" />
                <div className="mt-1 truncate px-1 text-xs font-medium">{p.name}</div>
                <div className="px-1 text-[11px] text-white/50">{eur(p.price)}</div>
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            {product.colors.map((c) => (
              <button key={c.hex} onClick={() => setColor(c.hex)} aria-label={c.name}
                className={`h-8 w-8 rounded-full border-2 ${c.hex === color ? "border-moon" : "border-white/20"}`} style={{ background: c.hex }} />
            ))}
          </div>
        </Section>

        <Section n={2} title="L'avatar virtuel">
          <div className="grid grid-cols-3 gap-2">
            {AVATARS.map((a) => (
              <button key={a.id} onClick={() => setAvatar(a)} className={`flex flex-col items-center gap-2 rounded-2xl bg-white/5 py-3 ${avatar.id === a.id ? "ring-2 ring-moon" : ""}`}>
                <span className="relative h-12 w-12 overflow-hidden rounded-full" style={{ background: a.skin }}>
                  <span className="absolute inset-x-0 top-0 h-4" style={{ background: a.hair }} />
                </span>
                <span className="text-sm">{a.name}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-white/50">Avatars 100 % virtuels. Aucun visage réel n'est utilisé.</p>
        </Section>

        <Section n={3} title="La scène">
          <div className="grid grid-cols-2 gap-2">
            {SCENES.map((s) => (
              <button key={s.id} onClick={() => setScene(s)}
                className={`h-16 rounded-2xl px-3 text-left text-sm font-medium ${scene.id === s.id ? "ring-2 ring-moon" : ""}`}
                style={{ background: `linear-gradient(135deg, ${s.bg[0]}, ${s.bg[1]})` }}>{s.name}</button>
            ))}
          </div>
        </Section>

        <Section n={4} title="Le format">
          <div className="flex gap-2">
            {FORMATS.map((f) => (
              <button key={f.id} onClick={() => setFormat(f)}
                className={`rounded-full border px-3 py-1.5 text-sm ${format.id === f.id ? "border-moon bg-moon/15 text-moon" : "border-white/20"}`}>{f.label}</button>
            ))}
          </div>
        </Section>

        <button onClick={() => setPhase("generating")} className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-moon py-3.5 font-semibold text-moon-ink">
          <Wand2 size={18} /> Générer la vidéo
        </button>
        <p className="mt-2 text-center text-[11px] text-white/40">Démo : la génération est simulée.</p>
      </div>
    );
  }

  if (phase === "generating") {
    const current = Math.min(STEPS.length - 1, Math.floor(progress / (100 / STEPS.length)));
    return (
      <div className="grid h-full place-items-center px-8">
        <div className="w-full">
          <div className="relative mx-auto aspect-[9/16] w-40 overflow-hidden rounded-2xl">
            <div className="shimmer absolute inset-0" />
            <div className="absolute inset-0 grid place-items-center"><Sparkles className="animate-pulse text-moon" size={36} /></div>
          </div>
          <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-moon transition-all" style={{ width: `${progress}%` }} />
          </div>
          <ul className="mt-4 grid gap-2 text-sm">
            {STEPS.map((s, i) => (
              <li key={s} className={`flex items-center gap-2 ${i > current ? "text-white/30" : ""}`}>
                {i < current ? <Check size={16} className="text-emerald-400" /> : i === current ? <Loader2 size={16} className="animate-spin text-moon" /> : <span className="h-4 w-4" />}
                {s}
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  const fidelity = 0.93 - (variant % 3) * 0.02;
  return (
    <div className="no-scrollbar h-full overflow-y-auto px-4 pb-8 pt-[max(14px,env(safe-area-inset-top))]">
      <div className="flex items-center gap-2">
        <button onClick={() => setPhase("config")} aria-label="Modifier" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><ArrowLeft size={20} /></button>
        <h1 className="flex-1 font-semibold">Aperçu de la vidéo</h1>
        <button onClick={() => { setVariant((v) => v + 1); setPhase("generating"); }} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold">
          <RefreshCw size={14} /> Variante
        </button>
      </div>

      <div className="relative mx-auto mt-3 w-full max-w-[300px] overflow-hidden rounded-2xl" style={{ aspectRatio: format.ratio }}>
        <LookScene look={look} />
        <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Contenu généré par IA</span>
        <span className="absolute bottom-2 right-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px]">{avatar.name} · {scene.name}</span>
      </div>

      <section className="mt-4 rounded-2xl bg-white/5 p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">Fidélité du vêtement</span>
          <span className="tabular-nums">{Math.round(fidelity * 100)} %</span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px]">
          {["Couleur", "Coupe", "Matière"].map((k) => (
            <div key={k} className="rounded-lg bg-emerald-500/10 py-1.5 text-emerald-200"><Check size={12} className="mx-auto" />{k}</div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-white/50">La vidéo montre {product.name} en {product.colors.find((c) => c.hex === color)?.name.toLowerCase()}. Le rendu reste une illustration : la fiche produit fait foi.</p>
      </section>

      <section className="mt-3 rounded-2xl bg-white/5 p-4">
        <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={16} className="text-moon" /> Validation avant publication</div>
        <div className="mt-3 grid gap-2 text-sm">
          <Check2 checked={checks.fidelity} onChange={(v) => setChecks({ ...checks, fidelity: v })}>Le vêtement montré est fidèle au produit</Check2>
          <Check2 checked={checks.label} onChange={(v) => setChecks({ ...checks, label: v })}>Le label « Contenu généré par IA » est visible</Check2>
          <Check2 checked={checks.music} onChange={(v) => setChecks({ ...checks, music: v })}>La musique est libre de droits ou sous licence</Check2>
          <Check2 checked={checks.brand} onChange={(v) => setChecks({ ...checks, brand: v })}>Le fournisseur {product.brand} a validé la campagne</Check2>
        </div>
      </section>

      <button
        disabled={!allChecked}
        onClick={() => { store.notify("Vidéo envoyée en modération"); setPhase("config"); setChecks(INITIAL_CHECKS); }}
        className="mt-4 w-full rounded-full bg-moon py-3.5 font-semibold text-moon-ink disabled:opacity-40"
      >
        {allChecked ? "Envoyer en modération" : "Cochez les 4 points pour publier"}
      </button>
    </div>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-moon text-[11px] font-bold text-moon-ink">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Check2({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border peer-focus-visible:ring-2 peer-focus-visible:ring-moon ${checked ? "border-moon bg-moon text-moon-ink" : "border-white/30"}`}>
        {checked && <Check size={14} />}
      </span>
      <span className={checked ? "" : "text-white/70"}>{children}</span>
    </label>
  );
}
