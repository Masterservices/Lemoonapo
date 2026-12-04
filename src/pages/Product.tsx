import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, BadgeCheck, Check, Image as ImageIcon, Info, Pause, Play, Rotate3d, ShoppingBag, Wand2 } from "lucide-react";
import Viewer3D, { type View } from "../components/Viewer3D";
import ProductThumb from "../components/ProductThumb";
import { MatchBadge } from "./Feed";
import { PRODUCTS, creatorById, eur, lookById } from "../data/catalog";
import { useStore } from "../store";

const CUSTOM_COLOR_FEE = 9;

export default function ProductPage() {
  const { id = "" } = useParams();
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) {
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div>
          <p>Produit introuvable.</p>
          <Link to="/" className="mt-3 inline-block text-moon underline">Retour au feed</Link>
        </div>
      </div>
    );
  }
  return <ProductView key={p.id} productId={p.id} />;
}

function ProductView({ productId }: { productId: string }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const store = useStore();
  const p = PRODUCTS.find((x) => x.id === productId)!;
  const from = params.get("from");
  const look = from ? lookById(from) : undefined;
  const inLook = look ? Object.values(look.outfit).find((o) => o?.productId === p.id) : undefined;
  const standardLength = p.lengths?.find((l) => l.delta === 0);

  const [colorHex, setColorHex] = useState(inLook?.color ?? p.colors[0].hex);
  const [material, setMaterial] = useState(p.materials[0]);
  const [length, setLength] = useState(p.lengths?.find((l) => l.id === inLook?.length) ?? standardLength);
  const [size, setSize] = useState<string | null>(null);
  const [mode, setMode] = useState<"3d" | "2d">(p.model3d ? "3d" : "2d");
  const [view, setView] = useState<{ name: View; n: number }>({ name: "face", n: 0 });
  const [autoRotate, setAutoRotate] = useState(true);
  const onFail = useCallback(() => setMode("2d"), []);

  const catalogColor = p.colors.find((c) => c.hex === colorHex);
  const customColor = !catalogColor;
  const forbidden = useMemo(() => (length ? (p.forbidden ?? []).includes(`${material.id}:${length.id}`) : false), [p, material, length]);

  const price = p.price + material.delta + (length?.delta ?? 0) + (customColor ? CUSTOM_COLOR_FEE : 0);
  const customized = customColor || material.id !== p.materials[0].id || (length !== undefined && length.id !== standardLength?.id);

  const add = () => {
    if (forbidden) return;
    if (!size) return store.notify("Choisissez une taille");
    store.addToCart({
      productId: p.id,
      color: catalogColor?.name ?? `Sur mesure ${colorHex}`,
      colorHex,
      size,
      material: material.label,
      length: length?.label,
      unitPrice: price,
    });
    store.notify(`${p.name} ajouté au panier`);
  };

  return (
    <div className="flex h-full flex-col bg-ink">
      {/* viewer */}
      <div className="relative h-[48%] shrink-0 bg-[radial-gradient(90%_70%_at_50%_30%,#34344a,#0b0b10)]">
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-3 pt-[max(10px,env(safe-area-inset-top))]">
          <button onClick={() => navigate(-1)} aria-label="Retour" className="grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur"><ArrowLeft size={20} /></button>
          <div className="flex rounded-full bg-black/40 p-1 text-xs font-semibold backdrop-blur">
            <button disabled={!p.model3d} onClick={() => setMode("3d")} className={`flex items-center gap-1 rounded-full px-3 py-1.5 ${mode === "3d" ? "bg-white text-ink" : "text-white/80 disabled:opacity-40"}`}><Rotate3d size={14} />3D</button>
            <button onClick={() => setMode("2d")} className={`flex items-center gap-1 rounded-full px-3 py-1.5 ${mode === "2d" ? "bg-white text-ink" : "text-white/80"}`}><ImageIcon size={14} />Photo</button>
          </div>
          <Link to="/cart" aria-label="Panier" className="relative grid h-10 w-10 place-items-center rounded-full bg-black/40 backdrop-blur">
            <ShoppingBag size={19} />
            {store.cart.length > 0 && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-moon" />}
          </Link>
        </div>

        {mode === "3d" ? (
          <>
            <Viewer3D kind={p.kind} color={colorHex} material={material.id} length={length?.id} view={view} autoRotate={autoRotate} onFail={onFail} />
            <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-1.5 text-xs font-semibold">
              {(["face", "profil", "dos"] as View[]).map((v) => (
                <button key={v} onClick={() => { setAutoRotate(false); setView({ name: v, n: view.n + 1 }); }}
                  className={`rounded-full px-3 py-1.5 capitalize backdrop-blur ${view.name === v && view.n > 0 ? "bg-white text-ink" : "bg-black/40"}`}>{v}</button>
              ))}
              <button onClick={() => setAutoRotate((a) => !a)} aria-label={autoRotate ? "Arrêter la rotation" : "Lancer la rotation"} className="grid h-7 w-7 place-items-center rounded-full bg-black/40 backdrop-blur">
                {autoRotate ? <Pause size={13} /> : <Play size={13} />}
              </button>
            </div>
            <div className="pointer-events-none absolute left-3 top-16 rounded-md bg-black/40 px-2 py-1 text-[10px] text-white/70 backdrop-blur">
              Glissez pour tourner · pincez pour zoomer
            </div>
          </>
        ) : (
          <ProductThumb product={p} color={colorHex} length={length?.id} className="h-full w-full" />
        )}
      </div>

      {/* fiche */}
      <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-28 pt-4">
        {look && (
          <Link to="/" className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs">
            <span className="h-4 w-4 rounded-full" style={{ background: creatorById(look.creatorId).color }} />
            Vu dans la vidéo de {creatorById(look.creatorId).handle}
          </Link>
        )}
        <div className="text-xs uppercase tracking-wider text-white/60">{p.brand}</div>
        <div className="flex items-end justify-between gap-3">
          <h1 className="font-display text-3xl font-bold leading-tight">{p.name}</h1>
          <div className="text-right">
            <div className="text-2xl font-semibold tabular-nums">{eur(price)}</div>
            {price !== p.price && <div className="text-xs text-white/50">base {eur(p.price)}</div>}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-semibold uppercase"><MatchBadge match={p.match} /></div>
        <p className="mt-3 text-sm text-white/75">{p.description}</p>
        <div className="mt-2 flex items-center gap-1 text-xs text-white/70">
          {p.supplierVerified ? <BadgeCheck size={14} className="text-emerald-400" /> : <AlertTriangle size={14} className="text-amber-300" />}
          {p.supplier} {p.supplierVerified ? "· fournisseur vérifié" : "· vérification en cours"}
        </div>

        <h2 className="mt-6 flex items-center gap-2 text-sm font-semibold"><Wand2 size={16} className="text-moon" /> Personnaliser</h2>

        <section className="mt-3">
          <div className="mb-2 text-sm text-white/70">Couleur : <span className="text-white">{catalogColor?.name ?? "Sur mesure"}</span></div>
          <div className="flex flex-wrap items-center gap-2">
            {p.colors.map((c) => (
              <button key={c.hex} onClick={() => setColorHex(c.hex)} aria-label={c.name}
                className={`h-9 w-9 rounded-full border-2 ${c.hex === colorHex ? "border-moon" : "border-white/20"}`} style={{ background: c.hex }} />
            ))}
            <label className={`relative grid h-9 w-9 cursor-pointer place-items-center rounded-full border-2 bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] ${customColor ? "border-moon" : "border-white/20"}`} title="Couleur sur mesure">
              <input type="color" value={colorHex} onChange={(e) => setColorHex(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Couleur sur mesure" />
            </label>
            <span className="text-xs text-white/50">Sur mesure +{CUSTOM_COLOR_FEE} €</span>
          </div>
        </section>

        <section className="mt-4">
          <div className="mb-2 text-sm text-white/70">Matière</div>
          <div className="flex flex-wrap gap-2">
            {p.materials.map((m) => (
              <button key={m.id} onClick={() => setMaterial(m)}
                className={`rounded-full border px-3 py-1.5 text-sm ${material.id === m.id ? "border-moon bg-moon/15 text-moon" : "border-white/20"}`}>
                {m.label}{m.delta ? <span className="ml-1 text-xs opacity-70">{m.delta > 0 ? "+" : ""}{m.delta} €</span> : null}
              </button>
            ))}
          </div>
        </section>

        {p.lengths && length && (
          <section className="mt-4">
            <div className="mb-2 text-sm text-white/70">Longueur</div>
            <div className="flex flex-wrap gap-2">
              {p.lengths.map((l) => (
                <button key={l.id} onClick={() => setLength(l)}
                  className={`rounded-full border px-3 py-1.5 text-sm ${length.id === l.id ? "border-moon bg-moon/15 text-moon" : "border-white/20"}`}>
                  {l.label}{l.delta ? <span className="ml-1 text-xs opacity-70">{l.delta > 0 ? "+" : ""}{l.delta} €</span> : null}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="mt-4">
          <div className="mb-2 text-sm text-white/70">Taille</div>
          <div className="flex flex-wrap gap-2">
            {p.sizes.map((s) => (
              <button key={s} onClick={() => setSize(s)}
                className={`min-w-11 rounded-lg border px-3 py-1.5 text-sm ${size === s ? "border-moon bg-moon text-moon-ink" : "border-white/20"}`}>{s}</button>
            ))}
          </div>
        </section>

        <div className="mt-5 grid gap-2 rounded-2xl bg-white/5 p-4 text-sm">
          {forbidden ? (
            <p className="flex gap-2 text-rose-300"><AlertTriangle size={16} className="shrink-0" /> Combinaison refusée par le fournisseur : {material.label} n'est pas réalisable en longueur {length?.label.toLowerCase()}.</p>
          ) : customized ? (
            <p className="flex gap-2 text-emerald-300"><Check size={16} className="shrink-0" /> Réalisable par {p.supplier}. Fabrication à la demande : 10 à 14 jours.</p>
          ) : (
            <p className="flex gap-2 text-white/70"><Check size={16} className="shrink-0" /> Modèle standard en stock. Livraison 3 à 5 jours.</p>
          )}
          <p className="flex gap-2 text-xs text-white/50"><Info size={14} className="mt-0.5 shrink-0" /> Le modèle 3D sert à la visualisation. Ce n'est pas un fichier de fabrication.</p>
        </div>
      </div>

      {/* barre d'achat */}
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 border-t border-white/10 bg-ink/95 px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="flex-1">
          <div className="text-xs text-white/60">{customized ? "Prix personnalisé" : "Prix"}</div>
          <div className="text-lg font-semibold tabular-nums">{eur(price)}</div>
        </div>
        <button onClick={add} disabled={forbidden}
          className="flex items-center gap-2 rounded-full bg-moon px-6 py-3 font-semibold text-moon-ink disabled:cursor-not-allowed disabled:opacity-40">
          <ShoppingBag size={18} /> Ajouter au panier
        </button>
      </div>
    </div>
  );
}
