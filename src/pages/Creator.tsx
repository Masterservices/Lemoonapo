import { useMemo, useState } from "react";
import { CheckCircle2, Clock, Hourglass, MousePointerClick, RotateCcw, ShoppingCart, Wallet, Wallet2 } from "lucide-react";
import { LOOKS, ME, compact, creatorById, eur, productById } from "../data/catalog";
import { useStore, type CommissionStatus } from "../store";

/* Historique fictif sur 30 jours, stable d'un chargement à l'autre. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

interface Day {
  date: Date;
  clicks: number;
  sales: number;
  revenue: number;
  commission: number;
}

function history(): Day[] {
  const r = seeded(42);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 30 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (29 - i));
    const weekend = date.getDay() === 0 || date.getDay() === 6 ? 1.35 : 1;
    const clicks = Math.round((60 + i * 3.2 + r() * 40) * weekend);
    const sales = Math.round(clicks * (0.03 + r() * 0.025));
    const revenue = sales * (55 + r() * 40);
    return { date, clicks, sales, revenue, commission: Math.round(revenue * 0.11 * 100) / 100 };
  });
}

const STATUS: Record<CommissionStatus, { icon: typeof Clock; cls: string }> = {
  estimée: { icon: Hourglass, cls: "text-white/70 bg-white/10" },
  "en attente": { icon: Clock, cls: "text-amber-200 bg-amber-500/15" },
  validée: { icon: CheckCircle2, cls: "text-sky-200 bg-sky-500/15" },
  payée: { icon: Wallet2, cls: "text-emerald-200 bg-emerald-500/15" },
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export default function Creator() {
  const store = useStore();
  const me = creatorById(ME);
  const base = useMemo(history, []);
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  // événements réels de la session de démo
  const liveClicks = store.clicks.filter((c) => c.creatorId === ME);
  const liveCommissions = store.orders.flatMap((o) => o.commissions.filter((c) => c.creatorId === ME).map((c) => ({ ...c, orderId: o.id, ts: o.ts })));
  const liveRevenue = store.orders.reduce(
    (a, o) => a + o.lines.filter((l) => l.source?.creatorId === ME).reduce((s, l) => s + l.unitPrice * l.qty, 0),
    0,
  );
  const liveCommission = liveCommissions.reduce((a, c) => a + c.amount, 0);

  const days = base.map((d, i) =>
    i === base.length - 1
      ? { ...d, clicks: d.clicks + liveClicks.length, sales: d.sales + liveCommissions.length, revenue: d.revenue + liveRevenue, commission: d.commission + liveCommission }
      : d,
  );

  const sum = (k: keyof Omit<Day, "date">) => days.reduce((a, d) => a + d[k], 0);
  const clicks = sum("clicks"), sales = sum("sales"), revenue = sum("revenue"), commission = sum("commission");
  const conversion = sales / clicks;

  // grand livre : commissions de la démo + historique fictif
  const ledger = [
    ...liveCommissions.map((c) => ({ id: c.orderId + c.productId, label: productById(c.productId).name, date: new Date(c.ts), amount: c.amount, status: c.status, live: true })),
    { id: "h1", label: "Robe Aube ×3", date: days[27].date, amount: 32.04, status: "en attente" as const, live: false },
    { id: "h2", label: "Jupe Marée ×2", date: days[22].date, amount: 10.8, status: "validée" as const, live: false },
    { id: "h3", label: "Top Halo ×4", date: days[18].date, amount: 14.0, status: "validée" as const, live: false },
    { id: "h4", label: "Virement du mois dernier", date: days[5].date, amount: 184.5, status: "payée" as const, live: false },
  ];
  const available = ledger.filter((l) => l.status === "validée").reduce((a, l) => a + l.amount, 0);
  const myLooks = LOOKS.filter((l) => l.creatorId === ME);

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-4 pb-8 pt-[max(16px,env(safe-area-inset-top))]">
      <header className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-full text-lg font-bold text-ink" style={{ background: me.color }}>{me.name[0]}</div>
        <div className="flex-1">
          <div className="font-semibold">{me.handle}</div>
          <div className="text-xs text-white/60">{compact(me.followers + (store.following.includes(ME) ? 1 : 0))} abonnés · Créatrice affiliée</div>
        </div>
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-white/70">30 derniers jours</span>
      </header>

      {/* chiffre principal */}
      <section className="mt-5 rounded-3xl bg-gradient-to-br from-moon/20 to-transparent p-5 ring-1 ring-moon/20">
        <div className="text-sm text-white/70">Commissions gagnées</div>
        <div className="mt-1 font-display text-4xl font-bold tabular-nums">{eur(round2(commission))}</div>
        <div className="mt-1 text-xs text-white/60">sur {eur(Math.round(revenue))} de ventes générées par vos vidéos</div>
        {liveCommissions.length > 0 && (
          <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> +{eur(round2(liveCommission))} aujourd'hui (démo)
          </div>
        )}
      </section>

      {/* tuiles */}
      <section className="mt-3 grid grid-cols-3 gap-2">
        <Tile icon={MousePointerClick} label="Clics produits" value={compact(clicks)} />
        <Tile icon={ShoppingCart} label="Ventes" value={String(sales)} />
        <Tile icon={Wallet} label="Conversion" value={`${(conversion * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`} />
      </section>

      {/* graphique */}
      <section className="mt-5 rounded-3xl bg-panel p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">Commissions par jour</h2>
          <button onClick={() => setShowTable((s) => !s)} className="text-xs text-moon underline-offset-2 hover:underline">
            {showTable ? "Voir le graphique" : "Voir le tableau"}
          </button>
        </div>
        {showTable ? (
          <div className="no-scrollbar mt-3 max-h-56 overflow-y-auto text-xs">
            <table className="w-full">
              <thead className="text-white/50"><tr><th className="py-1 text-left font-normal">Jour</th><th className="text-right font-normal">Clics</th><th className="text-right font-normal">Ventes</th><th className="text-right font-normal">Commission</th></tr></thead>
              <tbody className="tabular-nums">
                {[...days].reverse().map((d) => (
                  <tr key={d.date.toISOString()} className="border-t border-white/5">
                    <td className="py-1">{d.date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</td>
                    <td className="text-right">{d.clicks}</td><td className="text-right">{d.sales}</td><td className="text-right">{eur(round2(d.commission))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <BarChart days={days} hover={hover} setHover={setHover} />
        )}
        <p className="mt-2 text-[10px] text-white/40">Historique simulé pour la démo. Le jour en cours inclut vos actions réelles.</p>
      </section>

      {/* vidéos */}
      <section className="mt-5">
        <h2 className="mb-2 text-sm font-semibold">Vos vidéos</h2>
        <div className="grid grid-cols-1 gap-2">
          {myLooks.map((l, i) => {
            const c = liveClicks.filter((x) => x.lookId === l.id).length + [412, 288][i % 2];
            const s = liveCommissions.filter((x) => x.lookId === l.id).length + [17, 9][i % 2];
            return (
              <div key={l.id} className="flex items-center gap-3 rounded-2xl bg-white/5 p-3">
                <div className="h-14 w-10 shrink-0 rounded-lg" style={{ background: `linear-gradient(${l.bg[1]}, ${l.bg[0]})` }} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{l.caption}</div>
                  <div className="mt-0.5 text-xs text-white/60 tabular-nums">{compact(l.likes * 9)} vues · {c} clics · {s} ventes</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* grand livre */}
      <section className="mt-5">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">Historique des commissions</h2>
          <span className="text-xs text-white/50">non rétroactif</span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {ledger.map((l) => {
            const S = STATUS[l.status];
            return (
              <div key={l.id} className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="truncate">{l.label} {l.live && <span className="ml-1 rounded bg-moon/20 px-1 text-[10px] text-moon">démo</span>}</div>
                  <div className="text-xs text-white/50">{l.date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</div>
                </div>
                <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ${S.cls}`}><S.icon size={12} />{l.status}</span>
                <span className="w-16 text-right tabular-nums">{eur(l.amount)}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-5 flex items-center gap-3 rounded-2xl bg-white/5 p-4">
        <div className="flex-1">
          <div className="text-xs text-white/60">Solde disponible</div>
          <div className="text-xl font-semibold tabular-nums">{eur(round2(available))}</div>
          <div className="text-[11px] text-white/50">Seuil de paiement : 20 €</div>
        </div>
        <button onClick={() => store.notify("Virement demandé (démo)")} className="rounded-full bg-moon px-4 py-2 text-sm font-semibold text-moon-ink">Demander un virement</button>
      </section>

      <button onClick={() => { store.reset(); store.notify("Démo réinitialisée"); }} className="mx-auto mt-6 flex items-center gap-1.5 text-xs text-white/40 hover:text-white/70">
        <RotateCcw size={12} /> Réinitialiser la démo
      </button>
    </div>
  );
}

function Tile({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-panel p-3">
      <Icon size={16} className="text-white/50" />
      <div className="mt-2 text-lg font-semibold tabular-nums">{value}</div>
      <div className="text-[11px] text-white/60">{label}</div>
    </div>
  );
}

function BarChart({ days, hover, setHover }: { days: Day[]; hover: number | null; setHover: (i: number | null) => void }) {
  const W = 320, H = 150, padB = 18, padT = 10, padL = 28;
  const max = Math.max(...days.map((d) => d.commission));
  const nice = Math.ceil(max / 10) * 10;
  const step = (W - padL) / days.length;
  const bw = step - 2; // 2 px d'écart entre les barres
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / nice);
  const h = hover !== null ? days[hover] : null;

  return (
    <div className="relative mt-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Commissions par jour sur 30 jours" onMouseLeave={() => setHover(null)}>
        {[0, nice / 2, nice].map((v) => (
          <g key={v}>
            <line x1={padL} x2={W} y1={y(v)} y2={y(v)} stroke="#ffffff" strokeOpacity={v === 0 ? 0.25 : 0.08} />
            <text x={padL - 4} y={y(v) + 3} textAnchor="end" fontSize="8" fill="#a3a3b2">{v} €</text>
          </g>
        ))}
        {days.map((d, i) => {
          const x = padL + i * step + 1;
          const top = y(d.commission);
          const height = Math.max(0, y(0) - top);
          const r = Math.min(2, height / 2, bw / 2);
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onClick={() => setHover(hover === i ? null : i)}>
              <rect x={padL + i * step} y={padT} width={step} height={H - padT - padB} fill="transparent" />
              <path
                d={`M${x} ${y(0)} V${top + r} Q${x} ${top} ${x + r} ${top} H${x + bw - r} Q${x + bw} ${top} ${x + bw} ${top + r} V${y(0)} Z`}
                fill="#f5d77a"
                opacity={hover === null || hover === i ? 1 : 0.4}
              />
            </g>
          );
        })}
        {[0, 14, 29].map((i) => (
          <text key={i} x={padL + i * step + step / 2} y={H - 4} textAnchor="middle" fontSize="8" fill="#a3a3b2">
            {i === 29 ? "auj." : days[i].date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
          </text>
        ))}
      </svg>
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-ink shadow-lg"
          style={{ left: `${Math.min(80, Math.max(20, ((padL + hover * step + step / 2) / W) * 100))}%` }}
        >
          <div className="font-semibold">{h.date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</div>
          <div className="tabular-nums">{eur(round2(h.commission))} · {h.sales} ventes · {h.clicks} clics</div>
        </div>
      )}
    </div>
  );
}
