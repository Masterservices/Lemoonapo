import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, BadgeCheck, Bookmark, Box, ExternalLink, Heart, MessageCircle, Music2, Plus, ScanLine, Send, Share2, ShoppingBag, Volume2, VolumeX, X, ZoomIn } from "lucide-react";
import LookScene, { type VideoHit } from "../components/LookScene";
import ProductThumb from "../components/ProductThumb";
import Sheet from "../components/Sheet";
import StoryViewer, { storyProducts } from "../components/StoryViewer";
import LiveTags, { shortLabel, tagColor } from "../components/LiveTags";
import { anchorFor, slotAt, slotForKind } from "../components/Figure";
import { LOOKS, PRODUCTS, buyUrl, compact, creatorById, eur, lookById, priceLabel, productAtVideo, productById, type Look, type Slot } from "../data/catalog";
import { useStore } from "../store";

type SheetState =
  | { type: "product"; productId: string; lookId: string }
  | { type: "comments"; lookId: string }
  | { type: "shop"; lookId: string }
  | null;

export default function Feed() {
  const [active, setActive] = useState(0);
  const [sheet, setSheet] = useState<SheetState>(null);
  // stories zoom : même vidéo, une story par article
  const [story, setStory] = useState<{ lookId: string; index: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  // stories enchaînées seules après le 1er passage du short : une fois par visite du short
  const autoSeen = useRef(new Set<string>());
  useEffect(() => autoSeen.current.clear(), [active]);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.i))),
      { root, threshold: 0.6 },
    );
    root.querySelectorAll("[data-i]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="relative h-full">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-black/50 to-transparent px-4 pb-6 pt-[max(12px,env(safe-area-inset-top))]">
        <div className="pointer-events-auto flex items-center gap-1.5 font-display text-xl font-bold tracking-wide">
          <svg viewBox="0 0 64 64" className="h-6 w-6"><path d="M40 14a18 18 0 1 0 10 32A14 14 0 1 1 40 14z" fill="#f5d77a" /></svg>
          Lemoon
        </div>
        <div className="flex gap-4 text-sm font-semibold">
          <span className="text-white/60">Abonnements</span>
          <span className="border-b-2 border-white pb-0.5">Pour vous</span>
        </div>
      </header>

      <div ref={ref} className="no-scrollbar h-full snap-y snap-mandatory overflow-y-scroll">
        {LOOKS.map((look, i) => (
          <section key={look.id} data-i={i} className="relative h-full w-full snap-start snap-always">
            <VideoCard look={look} active={i === active && !story} onSheet={setSheet} onStory={(index) => setStory({ lookId: look.id, index })}
              autoStory={i === active && !story && !sheet && !autoSeen.current.has(look.id)
                ? () => { autoSeen.current.add(look.id); setStory({ lookId: look.id, index: 0 }); }
                : undefined} />
          </section>
        ))}
      </div>

      {story && (
        <StoryViewer
          key={story.lookId}
          look={lookById(story.lookId)}
          start={story.index}
          paused={sheet !== null}
          onClose={() => setStory(null)}
          onOpen={(productId) => setSheet({ type: "product", productId, lookId: story.lookId })}
        />
      )}
      <Sheet open={sheet?.type === "product"} onClose={() => setSheet(null)} title="Produit" tall>
        {sheet?.type === "product" && (
          productById(sheet.productId).external ? (
            <ExternalSheet productId={sheet.productId} lookId={sheet.lookId} onSwitch={(id) => setSheet({ ...sheet, productId: id })} />
          ) : (
            <ProductSheetBody productId={sheet.productId} lookId={sheet.lookId} onSwitch={(id) => setSheet({ ...sheet, productId: id })} />
          )
        )}
      </Sheet>
      <Sheet open={sheet?.type === "shop"} onClose={() => setSheet(null)} title="Shop the look">
        {sheet?.type === "shop" && <ShopLook lookId={sheet.lookId} onPick={(productId) => setSheet({ type: "product", productId, lookId: sheet.lookId })} />}
      </Sheet>
      <Sheet open={sheet?.type === "comments"} onClose={() => setSheet(null)} title="Commentaires">
        {sheet?.type === "comments" && <Comments lookId={sheet.lookId} />}
      </Sheet>
    </div>
  );
}

/* ---------------------------------------------------------------- */

interface ScanState {
  phase: "aim" | "scanning" | "result";
  slot?: Slot | null;
  /** Produit trouvé (vidéo réelle : zones relevées image par image). */
  productId?: string | null;
  x?: number;
  y?: number;
  /** Point touché en % de l'écran (vidéo réelle). */
  sx?: number;
  sy?: number;
}

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

function VideoCard({ look, active, onSheet, onStory, autoStory }: { look: Look; active: boolean; onSheet: (s: SheetState) => void; onStory: (index: number) => void; autoStory?: () => void }) {
  const store = useStore();
  const creator = creatorById(look.creatorId);
  const [userPaused, setUserPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [scan, setScan] = useState<ScanState | null>(null);
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const lastTap = useRef(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const [liveId, setLiveId] = useState<string | null>(null);
  const tapTimer = useRef<number | undefined>(undefined);

  const liked = store.liked.includes(look.id);
  const saved = store.saved.includes(look.id);
  const following = store.following.includes(look.creatorId);
  const commentCount = look.comments.length + (store.comments[look.id]?.length ?? 0);
  const paused = !active || userPaused || scan !== null;
  const stories = storyProducts(look);

  useEffect(() => {
    if (!active) setScan(null);
  }, [active]);

  // fin du 1er passage en plan large : les stories zoom démarrent seules, sans toucher les bulles
  useEffect(() => {
    const v = cardRef.current?.querySelector("video");
    if (!v || !autoStory || !storyProducts(look).length) return;
    let last = v.currentTime;
    const onTime = () => {
      const t = v.currentTime;
      if (t < last - 1) autoStory(); // la boucle repart à zéro
      last = t;
    };
    v.addEventListener("timeupdate", onTime);
    return () => v.removeEventListener("timeupdate", onTime);
  }, [autoStory, look]);

  const openProduct = (productId: string) => {
    store.trackClick({ lookId: look.id, productId, creatorId: look.creatorId });
    onSheet({ type: "product", productId, lookId: look.id });
  };

  const onSceneTap = (e: React.MouseEvent) => {
    if (scan) return;
    const now = Date.now();
    if (now - lastTap.current < 280) {
      window.clearTimeout(tapTimer.current);
      if (!liked) store.toggle("liked", look.id);
      const r = e.currentTarget.getBoundingClientRect();
      const h = { id: now, x: e.clientX - r.left, y: e.clientY - r.top };
      setHearts((hs) => [...hs, h]);
      window.setTimeout(() => setHearts((hs) => hs.filter((x) => x.id !== h.id)), 900);
    } else {
      tapTimer.current = window.setTimeout(() => setUserPaused((p) => !p), 280);
    }
    lastTap.current = now;
  };

  const onFigureClick = (x: number, y: number, e: React.MouseEvent) => {
    if (!scan || scan.phase !== "aim") return;
    e.stopPropagation();
    const slot = slotAt(x, y, look.outfit);
    setScan({ phase: "scanning", slot, x, y });
    window.setTimeout(() => setScan((s) => (s ? { phase: "result", slot, x, y } : s)), 1300);
  };

  const onVideoClick = (hit: VideoHit, e: React.MouseEvent) => {
    if (!scan || scan.phase !== "aim" || !look.video?.zones) return;
    e.stopPropagation();
    const productId = productAtVideo(look.video.zones, hit.t, hit.vx, hit.vy);
    const slot = productId ? (look.tags.find((t) => t.productId === productId)?.slot ?? null) : null;
    const next: ScanState = { phase: "scanning", slot, productId, sx: hit.sx, sy: hit.sy };
    setScan(next);
    window.setTimeout(() => setScan((s) => (s ? { ...next, phase: "result" } : s)), 1300);
  };

  const share = async () => {
    const url = `${location.origin}${location.pathname}#/?v=${look.id}`;
    try {
      if (navigator.share) await navigator.share({ title: "Lemoon", text: look.caption, url });
      else {
        await navigator.clipboard.writeText(url);
        store.notify("Lien copié");
      }
    } catch {
      /* partage annulé */
    }
  };

  const tags = (
    <>
      {look.tags.map((t) => {
        const a = look.video ? look.video.anchors[t.productId] : anchorFor(t.slot, look.outfit);
        if (!a) return null;
        const p = productById(t.productId);
        const right = a.x < 50;
        return (
          <button
            key={t.productId}
            onClick={(e) => {
              e.stopPropagation();
              openProduct(t.productId);
            }}
            className="group absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${a.x}%`, top: `${a.y}%` }}
            aria-label={`Voir ${p.name}`}
          >
            <span className="relative block h-4 w-4">
              <span className={`pulse-ring absolute inset-0 rounded-full ${t.confirmed ? "bg-white/70" : "bg-amber-300/70"}`} />
              <span className={`absolute inset-0.5 rounded-full border-2 border-white ${t.confirmed ? "bg-black/40" : "bg-amber-500/60"}`} />
            </span>
            <span
              className={`absolute top-1/2 flex -translate-y-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium backdrop-blur ${right ? "left-5" : "right-5"}`}
            >
              {!t.confirmed && <AlertTriangle size={11} className="text-amber-300" />}
              {p.name} · {priceLabel(p)}
            </span>
          </button>
        );
      })}
    </>
  );

  const scanOverlay = scan && (
    <>
      {scan.phase === "aim" && <div className="absolute inset-0 rounded-xl border-2 border-dashed border-moon/70" />}
      {scan.phase === "scanning" && (
        <>
          <div className="absolute inset-0 overflow-hidden rounded-xl bg-moon/10">
            <div className="scanline absolute inset-x-0 h-0.5 bg-moon shadow-[0_0_16px_4px_rgba(245,215,122,.7)]" />
          </div>
          {scan.x !== undefined && (
            <div className="pulse-ring absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-moon" style={{ left: `${scan.x}%`, top: `${scan.y}%` }} />
          )}
        </>
      )}
    </>
  );

  const scanTag = scan?.productId
    ? look.tags.find((t) => t.productId === scan.productId)
    : scan?.slot
      ? look.tags.find((t) => t.slot === scan.slot)
      : undefined;

  return (
    <div ref={cardRef} className="absolute inset-0 select-none" onClick={onSceneTap}>
      <LookScene
        look={look}
        paused={paused}
        muted={!soundOn}
        highlight={scan && scan.phase !== "aim" ? scan.slot : null}
        onFigureClick={onFigureClick}
        onVideoClick={onVideoClick}
        overlay={
          <>
            {!scan && !look.video?.zones && tags}
            {scanOverlay}
          </>
        }
      />

      {/* tags vivants : point vert qui suit le vêtement ; la bulle photo du tag actif clignote du même vert */}
      {active && look.video?.zones && !scan && <LiveTags look={look} host={cardRef} playing={!paused} onActive={setLiveId} onPick={(id) => { const i = stories.indexOf(id); if (i >= 0) onStory(i); else openProduct(id); }} />}

      {scan?.phase === "scanning" && scan.sx !== undefined && (
        <div className="pulse-ring pointer-events-none absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-moon" style={{ left: `${scan.sx}%`, top: `${scan.sy}%` }} />
      )}

      {/* barre de progression : une barre pour la story globale ; dessous, une barre par pièce, à sa couleur */}
      <div className="absolute inset-x-3 top-[max(52px,calc(env(safe-area-inset-top)+44px))]">
        <div className={`h-0.5 overflow-hidden rounded bg-white/20 ${paused ? "paused" : ""}`}>
          {active && <div className="progress h-full bg-white/90" style={look.video ? { animationDuration: `${look.video.duration}s` } : undefined} />}
        </div>
        {stories.length > 0 && (
          <div className="mt-1 flex gap-1">
            {stories.map((id) => {
              const c = tagColor(look, id);
              return <div key={id} className="h-[3px] flex-1 rounded" style={{ background: `${c}55` }} />;
            })}
          </div>
        )}
      </div>

      {userPaused && !scan && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="grid h-16 w-16 place-items-center rounded-full bg-black/40 text-3xl">▶</div>
        </div>
      )}
      {hearts.map((h) => (
        <Heart key={h.id} size={84} className="heart-pop pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 fill-rose-500 text-rose-500" style={{ left: h.x, top: h.y }} />
      ))}

      {/* stories zoom : une bulle par article, sous la mention IA */}
      {stories.length > 0 && !scan && (
        <div className="absolute left-3 top-[max(92px,calc(env(safe-area-inset-top)+84px))] z-10 flex gap-1.5" onClick={(e) => e.stopPropagation()} aria-label="Stories zoom">
          {stories.map((id, i) => {
            const sp = productById(id);
            const live = active && liveId === id;
            const c = tagColor(look, id);
            return (
              <button key={id} onClick={() => onStory(i)} aria-label={`Zoom sur ${sp.name}`}
                className={`flex items-center rounded-full transition-all duration-300 ${live ? "live-ring bg-black/60 pr-2.5 backdrop-blur" : ""}`} style={{ "--c": c } as React.CSSProperties}>
                <span className="rounded-full p-[2px]" style={{ background: c }}>
                  <ProductThumb product={sp} color={Object.values(look.outfit).find((o) => o?.productId === id)?.color} className="h-8 w-8 rounded-full border-2 border-ink" />
                </span>
                {live && <span className="float-up ml-1.5 whitespace-nowrap text-[11px] font-semibold">{shortLabel(sp)}</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* rail d'actions */}
      <div className="absolute bottom-24 right-2 z-10 flex flex-col items-center gap-4" onClick={(e) => e.stopPropagation()}>
        <div className="relative mb-2">
          {stories.length > 0 ? (
            <button onClick={() => onStory(0)} aria-label="Stories zoom du créateur" className="rounded-full bg-gradient-to-tr from-moon via-rose-400 to-moon p-[2.5px]">
              <span className="grid h-12 w-12 place-items-center rounded-full border-2 border-ink text-lg font-bold text-ink" style={{ background: creator.color }}>
                {creator.name[0]}
              </span>
            </button>
          ) : (
            <div className="grid h-12 w-12 place-items-center rounded-full border-2 border-white text-lg font-bold text-ink" style={{ background: creator.color }}>
              {creator.name[0]}
            </div>
          )}
          <button
            onClick={() => {
              store.toggle("following", creator.id);
              store.notify(following ? `Vous ne suivez plus ${creator.handle}` : `Vous suivez ${creator.handle}`);
            }}
            aria-label={following ? "Ne plus suivre" : "Suivre"}
            className={`absolute -bottom-2 left-1/2 grid h-5 w-5 -translate-x-1/2 place-items-center rounded-full ${following ? "bg-white text-ink" : "bg-rose-500 text-white"}`}
          >
            {following ? <BadgeCheck size={14} /> : <Plus size={14} />}
          </button>
        </div>
        <RailButton label={compact(look.likes + (liked ? 1 : 0))} onClick={() => store.toggle("liked", look.id)} aria={liked ? "Je n'aime plus" : "J'aime"}>
          <Heart size={30} className={liked ? "fill-rose-500 text-rose-500" : ""} />
        </RailButton>
        <RailButton label={String(commentCount)} onClick={() => onSheet({ type: "comments", lookId: look.id })} aria="Commentaires">
          <MessageCircle size={30} />
        </RailButton>
        <RailButton label={saved ? "Enregistré" : "Enregistrer"} onClick={() => store.toggle("saved", look.id)} aria="Enregistrer">
          <Bookmark size={28} className={saved ? "fill-moon text-moon" : ""} />
        </RailButton>
        <RailButton label={compact(look.shares)} onClick={share} aria="Partager">
          <Share2 size={28} />
        </RailButton>
        {look.video && (
          <RailButton label={soundOn ? "Son" : "Muet"} onClick={() => setSoundOn((s) => !s)} aria={soundOn ? "Couper le son" : "Activer le son"}>
            {soundOn ? <Volume2 size={28} /> : <VolumeX size={28} />}
          </RailButton>
        )}
        <RailButton label="Scan" onClick={() => setScan(scan ? null : { phase: "aim" })} aria="Fashion Scan" highlight={!!scan}>
          <ScanLine size={28} />
        </RailButton>
      </div>

      {/* visée du scan : en haut, pour laisser le bas (chaussures) libre */}
      {scan?.phase === "aim" && (
        <div className="float-up absolute left-1/2 top-[max(88px,calc(env(safe-area-inset-top)+80px))] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-black/70 py-1.5 pl-3 pr-2 text-xs backdrop-blur" onClick={(e) => e.stopPropagation()}>
          <ScanLine size={14} className="text-moon" />
          <span>Touchez un vêtement</span>
          <button onClick={() => setScan(null)} aria-label="Quitter le scan" className="grid h-5 w-5 place-items-center rounded-full bg-white/15"><X size={12} /></button>
        </div>
      )}

      {/* bas : légende ou résultat du scan */}
      <div className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-4 pb-4 pt-10 pr-20 ${scan?.phase === "aim" ? "hidden" : ""}`}>
        <div className="pointer-events-auto" onClick={(e) => e.stopPropagation()}>
        {scan ? (
          <ScanPanel scan={scan} look={look} tagConfirmed={scanTag?.confirmed} onClose={() => setScan(null)} onOpen={openProduct}
            onZoom={(id) => { const i = stories.indexOf(id); if (i >= 0) { setScan(null); onStory(i); } }} />
        ) : (
          <>
            <div className="flex items-center gap-2 font-semibold">
              {creator.handle}
              {look.tags.some((t) => productById(t.productId).external) && (
                <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Liens affiliés</span>
              )}
              {look.sponsored && <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Sponsorisé · {look.sponsored}</span>}
            </div>
            <p className="mt-1 text-sm leading-snug text-white/90">{look.caption}</p>
            <div className="mt-2 flex items-center gap-2 text-xs text-white/80">
              <Music2 size={14} />
              <span className="flex h-3 items-end gap-0.5">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`eq-bar w-0.5 bg-white ${paused ? "paused" : ""}`} style={{ animationDelay: `${i * -0.3}s` }} />
                ))}
              </span>
              <span className="truncate">{look.music}</span>
            </div>
            <button
              onClick={() => onSheet({ type: "shop", lookId: look.id })}
              className="mt-3 flex items-center gap-2 rounded-full bg-moon px-3.5 py-1.5 text-sm font-semibold text-moon-ink shadow-lg"
            >
              <ShoppingBag size={16} /> Shop the look · {look.tags.length} articles
            </button>
          </>
        )}
        </div>
      </div>
    </div>
  );
}

function RailButton({ children, label, onClick, aria, highlight }: { children: React.ReactNode; label: string; onClick: () => void; aria: string; highlight?: boolean }) {
  return (
    <button onClick={onClick} aria-label={aria} className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold drop-shadow ${highlight ? "text-moon" : ""}`}>
      {children}
      <span>{label}</span>
    </button>
  );
}

function ScanPanel({ scan, look, tagConfirmed, onClose, onOpen, onZoom }: { scan: ScanState; look: Look; tagConfirmed?: boolean; onClose: () => void; onOpen: (id: string) => void; onZoom: (id: string) => void }) {
  const store = useStore();
  if (scan.phase === "aim")
    return (
      <div className="float-up rounded-2xl bg-black/70 p-4 backdrop-blur">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-semibold text-moon"><ScanLine size={18} /> Fashion Scan</span>
          <button onClick={onClose} aria-label="Quitter le scan"><X size={18} /></button>
        </div>
        <p className="mt-1 text-sm text-white/85">La vidéo est en pause. Touchez un vêtement sur la personne.</p>
      </div>
    );
  if (scan.phase === "scanning")
    return (
      <div className="float-up rounded-2xl bg-black/70 p-4 backdrop-blur">
        <p className="text-sm font-semibold">Analyse du vêtement…</p>
        <div className="shimmer mt-2 h-2 rounded-full" />
        <p className="mt-2 text-xs text-white/60">Segmentation · couleur · forme · recherche dans le catalogue</p>
      </div>
    );

  const outfitItem = scan.slot ? look.outfit[scan.slot] : undefined;
  const item =
    scan.productId !== undefined
      ? scan.productId
        ? { productId: scan.productId, color: outfitItem?.productId === scan.productId ? outfitItem.color : productById(scan.productId).colors[0]?.hex }
        : undefined
      : outfitItem;
  if (!item)
    return (
      <div className="float-up rounded-2xl bg-black/70 p-4 backdrop-blur">
        <p className="font-semibold">Aucun vêtement reconnu ici</p>
        <p className="mt-1 text-sm text-white/75">Touchez une autre zone ou demandez un tag manuel au créateur.</p>
        <div className="mt-3 flex gap-2">
          <button onClick={() => onClose()} className="rounded-full bg-white/15 px-3 py-1.5 text-sm">Fermer</button>
          <button onClick={() => { store.notify("Demande de tag envoyée au créateur"); onClose(); }} className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-ink">Demander un tag</button>
        </div>
      </div>
    );

  const p = productById(item.productId);
  const h = hash(look.id + (scan.productId ?? scan.slot));
  const confirmed = tagConfirmed ?? false;
  const confidence = confirmed ? 0.9 + (h % 8) / 100 : 0.58 + (h % 14) / 100;
  const low = confidence < 0.75;

  return (
    <div className="float-up rounded-2xl bg-black/75 p-3 backdrop-blur">
      <div className="flex items-start gap-3">
        <ProductThumb product={p} color={item.color} className="h-20 w-16 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-semibold">{p.name}</span>
            <button onClick={onClose} aria-label="Fermer"><X size={16} /></button>
          </div>
          <div className="text-xs text-white/70">{p.brand} · {priceLabel(p)}</div>
          <div className="mt-1.5 flex items-center gap-2 text-xs">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div className={`h-full rounded-full ${low ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${confidence * 100}%` }} />
            </div>
            <span className="tabular-nums">{Math.round(confidence * 100)} %</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-semibold uppercase">
            <MatchBadge match={p.match} />
          </div>
        </div>
      </div>
      {low && (
        <p className="mt-2 flex gap-1.5 rounded-lg bg-amber-500/15 p-2 text-xs text-amber-200">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          Référence non confirmée par le créateur. Vérifiez la fiche avant d'acheter.
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <button onClick={() => onOpen(p.id)} className="flex-1 rounded-full bg-moon py-1.5 text-sm font-semibold text-moon-ink">Voir le produit</button>
        {storyProducts(look).includes(p.id) && (
          <button onClick={() => onZoom(p.id)} className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-sm"><ZoomIn size={14} /> Zoom</button>
        )}
        <button onClick={() => { store.notify("Merci : correction envoyée au créateur"); onClose(); }} className="rounded-full bg-white/15 px-3 py-1.5 text-sm">Signaler une erreur</button>
      </div>
    </div>
  );
}

export function MatchBadge({ match }: { match: "identique" | "alternative" }) {
  return match === "identique" ? (
    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">Produit identique</span>
  ) : (
    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">Alternative similaire</span>
  );
}

/* ---------------------------------------------------------------- */

function ProductSheetBody({ productId, lookId, onSwitch }: { productId: string; lookId: string; onSwitch: (id: string) => void }) {
  const store = useStore();
  const navigate = useNavigate();
  const p = productById(productId);
  const look = lookById(lookId);
  const tag = look.tags.find((t) => t.productId === productId);
  const inLook = Object.values(look.outfit).find((o) => o?.productId === productId);
  const initialColor = () => p.colors.find((c) => c.hex === inLook?.color) ?? p.colors[0];
  const [color, setColor] = useState(initialColor);
  const [size, setSize] = useState<string | null>(null);
  const alternatives = PRODUCTS.filter((x) => x.id !== p.id && slotForKind(x.kind) === slotForKind(p.kind));
  const material = p.materials[0];
  const length = p.lengths?.find((l) => l.id === inLook?.length) ?? p.lengths?.find((l) => l.delta === 0);

  useEffect(() => {
    setColor(initialColor());
    setSize(null);
  }, [productId]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = () => {
    if (!size) return store.notify("Choisissez une taille");
    store.addToCart({ productId: p.id, color: color.name, colorHex: color.hex, size, material: material.label, length: length?.label, unitPrice: p.price });
    store.notify(`${p.name} ajouté au panier`);
  };

  return (
    <div className="grid gap-4">
      <div className="flex gap-4">
        <ProductThumb product={p} color={color.hex} length={length?.id} className="h-40 w-32 shrink-0 rounded-2xl" />
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wider text-white/60">{p.brand}</div>
          <div className="font-display text-2xl font-bold leading-tight">{p.name}</div>
          <div className="mt-1 text-xl font-semibold">{eur(p.price)}</div>
          <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-semibold uppercase">
            <MatchBadge match={p.match} />
            {p.model3d && <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-300">3D disponible</span>}
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs text-white/70">
            {p.supplierVerified ? <BadgeCheck size={14} className="text-emerald-400" /> : <AlertTriangle size={14} className="text-amber-300" />}
            {p.supplier} {p.supplierVerified ? "· vérifié" : "· vérification en cours"}
          </div>
        </div>
      </div>

      {tag && !tag.confirmed && (
        <p className="flex gap-2 rounded-xl bg-amber-500/15 p-3 text-xs text-amber-200">
          <AlertTriangle size={16} className="shrink-0" /> Ce tag n'est pas confirmé. Le produit peut différer de celui de la vidéo.
        </p>
      )}
      {p.match === "alternative" && (
        <p className="rounded-xl bg-white/5 p-3 text-xs text-white/75">
          Ce n'est pas le vêtement exact de la vidéo. C'est une alternative proche, d'une marque autorisée.
        </p>
      )}

      <div>
        <div className="mb-2 text-sm text-white/70">Couleur : <span className="text-white">{color.name}</span></div>
        <div className="flex gap-2">
          {p.colors.map((c) => (
            <button key={c.hex} onClick={() => setColor(c)} aria-label={c.name}
              className={`h-8 w-8 rounded-full border-2 ${c.hex === color.hex ? "border-moon" : "border-white/20"}`} style={{ background: c.hex }} />
          ))}
        </div>
      </div>
      <div>
        <div className="mb-2 text-sm text-white/70">Taille</div>
        <div className="flex flex-wrap gap-2">
          {p.sizes.map((s) => (
            <button key={s} onClick={() => setSize(s)}
              className={`min-w-11 rounded-lg border px-3 py-1.5 text-sm ${size === s ? "border-moon bg-moon text-moon-ink" : "border-white/20"}`}>{s}</button>
          ))}
        </div>
        <div className="mt-2 text-xs text-white/50">{p.stock < 20 ? `Plus que ${p.stock} en stock` : "En stock"} · Livraison 3–5 jours</div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button onClick={add} className="flex items-center justify-center gap-2 rounded-full bg-moon py-3 font-semibold text-moon-ink">
          <ShoppingBag size={18} /> Ajouter
        </button>
        <button onClick={() => navigate(`/p/${p.id}?from=${lookId}`)} className="flex items-center justify-center gap-2 rounded-full border border-white/25 py-3 font-semibold">
          <Box size={18} /> {p.model3d ? "3D & perso" : "Fiche"}
        </button>
      </div>

      {alternatives.length > 0 && (
        <div>
          <div className="mb-2 text-sm font-semibold">Comparer</div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto">
            {alternatives.map((a) => (
              <button key={a.id} onClick={() => onSwitch(a.id)} className="w-24 shrink-0 text-left">
                <ProductThumb product={a} className="h-28 w-24 rounded-xl" />
                <div className="mt-1 truncate text-xs font-medium">{a.name}</div>
                <div className="text-xs text-white/60">{eur(a.price)}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Fiche d'un article vendu sur une autre plateforme : photos réelles, détails, achat par lien affilié. */
function ExternalSheet({ productId, lookId, onSwitch }: { productId: string; lookId: string; onSwitch: (id: string) => void }) {
  const store = useStore();
  const p = productById(productId);
  const x = p.external!;
  const look = lookById(lookId);
  const others = look.tags.map((t) => productById(t.productId)).filter((o) => o.id !== p.id);
  const buy = () => {
    store.trackClick({ lookId, productId: p.id, creatorId: look.creatorId });
    window.open(buyUrl(p), "_blank", "noopener,noreferrer");
  };
  return (
    <div className="grid gap-4">
      <div className="no-scrollbar -mx-1 flex snap-x gap-2 overflow-x-auto px-1">
        {x.images.map((src, i) => (
          <img key={src} src={src} alt={`${p.name}, photo ${i + 1}`} loading="lazy" referrerPolicy="no-referrer"
            className="h-56 w-44 shrink-0 snap-start rounded-2xl bg-white object-cover" />
        ))}
      </div>
      <div>
        <div className="text-xs uppercase tracking-wider text-white/60">{x.platform} · {x.shop}</div>
        <div className="font-display text-2xl font-bold leading-tight">{p.name}</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-xl font-semibold">{priceLabel(p)}</span>
          {x.rating !== undefined && (
            <span className="text-xs text-white/70">★ {x.rating.toLocaleString("fr-FR")}{x.reviews ? ` · ${compact(x.reviews)} avis` : ""}</span>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-semibold uppercase">
          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">Article de la vidéo</span>
          {x.printOnDemand && <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-300">Design imprimé à la demande</span>}
        </div>
      </div>
      <p className="text-sm text-white/80">{p.description}</p>
      <ul className="grid gap-1 text-sm text-white/80">
        {x.details.map((d) => (
          <li key={d} className="flex gap-2"><span className="text-moon">•</span>{d}</li>
        ))}
      </ul>
      <p className="text-xs text-white/60">Tailles : {p.sizes.join(" · ")}. Vous choisissez la taille et vous payez sur {x.platform}.</p>
      <button onClick={buy} className="flex items-center justify-center gap-2 rounded-full bg-moon py-3 font-semibold text-moon-ink">
        <ExternalLink size={18} /> Acheter sur {x.platform}
      </button>
      <p className="text-[11px] leading-snug text-white/50">
        Lien affilié : si vous achetez, Lemoon et le créateur touchent une commission, sans surcoût pour vous. Prix relevé le 5 déc. 2026 ; le prix final est celui de {x.platform}.
        {!x.affiliateUrl && " Démo : le compte affilié n'est pas encore activé, le bouton ouvre la fiche normale."}
      </p>
      {others.length > 0 && (
        <div>
          <div className="mb-2 text-sm font-semibold">Complète le look</div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto">
            {others.map((o) => (
              <button key={o.id} onClick={() => onSwitch(o.id)} className="w-24 shrink-0 text-left">
                <ProductThumb product={o} className="h-28 w-24 rounded-xl" />
                <div className="mt-1 truncate text-xs font-medium">{o.name}</div>
                <div className="text-xs text-white/60">{priceLabel(o)}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ShopLook({ lookId, onPick }: { lookId: string; onPick: (productId: string) => void }) {
  const store = useStore();
  const look = lookById(lookId);
  const items = look.tags.map((t) => productById(t.productId));
  const total = Math.round(items.reduce((a, p) => a + p.price, 0) * 100) / 100;
  // même devise pour tout le look : on formate le total comme le premier article
  const totalLabel = priceLabel({ ...items[0], price: total });
  return (
    <div className="grid gap-3">
      {look.tags.map((t) => {
        const p = productById(t.productId);
        const color = Object.values(look.outfit).find((o) => o?.productId === p.id)?.color;
        return (
          <button key={t.productId} onClick={() => { store.trackClick({ lookId, productId: p.id, creatorId: look.creatorId }); onPick(p.id); }}
            className="flex items-center gap-3 rounded-2xl bg-white/5 p-2 text-left hover:bg-white/10">
            <ProductThumb product={p} color={color} className="h-16 w-14 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{p.name}</div>
              <div className="text-xs text-white/60">{p.brand}</div>
              <div className="mt-1 text-[10px] font-semibold uppercase"><MatchBadge match={p.match} /></div>
            </div>
            <div className="font-semibold">{priceLabel(p)}</div>
          </button>
        );
      })}
      <div className="flex justify-between border-t border-white/10 pt-3 text-sm text-white/70">
        <span>Le look complet</span>
        <span className="font-semibold text-white">{totalLabel}</span>
      </div>
    </div>
  );
}

function Comments({ lookId }: { lookId: string }) {
  const store = useStore();
  const look = lookById(lookId);
  const [text, setText] = useState("");
  const all = [...look.comments, ...(store.comments[lookId] ?? [])];
  return (
    <div className="grid gap-3">
      {all.length === 0 && <p className="text-sm text-white/60">Aucun commentaire. Soyez le premier.</p>}
      {all.map((c) => (
        <div key={c.id} className="text-sm">
          <span className="font-semibold text-white/70">{c.author}</span> {c.text}
        </div>
      ))}
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          store.addComment(lookId, text.trim());
          setText("");
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ajouter un commentaire…" aria-label="Commentaire"
          className="flex-1 rounded-full bg-white/10 px-4 py-2 text-sm outline-none placeholder:text-white/40 focus:bg-white/15" />
        <button aria-label="Envoyer" className="grid h-9 w-9 place-items-center rounded-full bg-moon text-moon-ink"><Send size={16} /></button>
      </form>
    </div>
  );
}
