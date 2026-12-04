import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, CreditCard, Lock, Minus, Plus, ShoppingBag, Truck } from "lucide-react";
import ProductThumb from "../components/ProductThumb";
import { creatorById, eur, productById } from "../data/catalog";
import { useStore, type Order } from "../store";

type Step = "panier" | "livraison" | "paiement" | "ok";

const SHIPPING = 4.9;
const FREE_FROM = 80;

export default function Cart() {
  const store = useStore();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("panier");
  const [order, setOrder] = useState<Order | null>(null);
  const [paying, setPaying] = useState(false);

  const subtotal = store.cart.reduce((a, l) => a + l.unitPrice * l.qty, 0);
  const shipping = subtotal >= FREE_FROM || subtotal === 0 ? 0 : SHIPPING;
  const total = subtotal + shipping;

  if (step === "ok" && order) {
    const commission = order.commissions.reduce((a, c) => a + c.amount, 0);
    return (
      <div className="grid h-full place-items-center px-6 text-center">
        <div className="float-up">
          <CheckCircle2 size={64} className="mx-auto text-emerald-400" />
          <h1 className="mt-4 font-display text-3xl font-bold">Commande confirmée</h1>
          <p className="mt-2 text-white/70">N° {order.id} · {eur(order.total)}</p>
          <p className="mt-1 text-sm text-white/50">Mode démo : aucun paiement réel n'a été fait.</p>
          {commission > 0 && (
            <div className="mt-6 rounded-2xl bg-moon/10 p-4 text-left text-sm">
              <div className="font-semibold text-moon">Affiliation</div>
              {order.commissions.map((c, i) => (
                <div key={i} className="mt-1 flex justify-between gap-3 text-white/80">
                  <span>{creatorById(c.creatorId).handle} · {productById(c.productId).name}</span>
                  <span className="tabular-nums">+{eur(c.amount)}</span>
                </div>
              ))}
              <p className="mt-2 text-xs text-white/50">Commission estimée. Elle est validée après la fin du délai de retour.</p>
            </div>
          )}
          <div className="mt-6 flex justify-center gap-2">
            <Link to="/" className="rounded-full bg-white/10 px-4 py-2.5 text-sm font-semibold">Retour au feed</Link>
            <Link to="/creator" className="rounded-full bg-moon px-4 py-2.5 text-sm font-semibold text-moon-ink">Dashboard créateur</Link>
          </div>
        </div>
      </div>
    );
  }

  if (store.cart.length === 0) {
    return (
      <div className="grid h-full place-items-center px-6 text-center">
        <div>
          <ShoppingBag size={48} className="mx-auto text-white/30" />
          <h1 className="mt-3 text-xl font-semibold">Votre panier est vide</h1>
          <p className="mt-1 text-sm text-white/60">Touchez un vêtement dans une vidéo pour l'ajouter.</p>
          <Link to="/" className="mt-5 inline-block rounded-full bg-moon px-5 py-2.5 font-semibold text-moon-ink">Explorer le feed</Link>
        </div>
      </div>
    );
  }

  const steps: Step[] = ["panier", "livraison", "paiement"];
  const back = () => (step === "panier" ? navigate(-1) : setStep(steps[steps.indexOf(step) - 1]));

  const pay = () => {
    setPaying(true);
    window.setTimeout(() => {
      const o = store.checkout();
      setPaying(false);
      if (o) {
        setOrder(o);
        setStep("ok");
      }
    }, 1400);
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-white/10 px-4 pb-3 pt-[max(14px,env(safe-area-inset-top))]">
        <button onClick={back} aria-label="Retour" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><ArrowLeft size={20} /></button>
        <h1 className="flex-1 text-lg font-semibold capitalize">{step}</h1>
        <div className="flex gap-1">
          {steps.map((s, i) => (
            <span key={s} className={`h-1.5 w-6 rounded-full ${i <= steps.indexOf(step) ? "bg-moon" : "bg-white/15"}`} />
          ))}
        </div>
      </header>

      <div className="no-scrollbar flex-1 overflow-y-auto px-4 py-4">
        {step === "panier" && (
          <div className="grid gap-3">
            {store.cart.map((l) => {
              const p = productById(l.productId);
              return (
                <div key={l.key} className="flex gap-3 rounded-2xl bg-white/5 p-3">
                  <ProductThumb product={p} color={l.colorHex} className="h-24 w-20 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2">
                      <span className="truncate font-semibold">{p.name}</span>
                      <span className="font-semibold tabular-nums">{eur(l.unitPrice * l.qty)}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-white/60">
                      <span className="inline-block h-3 w-3 shrink-0 rounded-full border border-white/30" style={{ background: l.colorHex }} />
                      <span className="truncate">{l.color} · {l.material}{l.length ? ` · ${l.length}` : ""} · T. {l.size}</span>
                    </div>
                    {l.source && (
                      <div className="mt-1 text-[11px] text-moon/90">Via la vidéo de {creatorById(l.source.creatorId).handle}</div>
                    )}
                    <div className="mt-2 flex items-center gap-3">
                      <button onClick={() => store.setQty(l.key, l.qty - 1)} aria-label="Retirer un" className="grid h-7 w-7 place-items-center rounded-full bg-white/10"><Minus size={14} /></button>
                      <span className="w-4 text-center tabular-nums">{l.qty}</span>
                      <button onClick={() => store.setQty(l.key, l.qty + 1)} aria-label="Ajouter un" className="grid h-7 w-7 place-items-center rounded-full bg-white/10"><Plus size={14} /></button>
                    </div>
                  </div>
                </div>
              );
            })}
            {shipping > 0 && (
              <p className="rounded-xl bg-white/5 p-3 text-xs text-white/70">Plus que {eur(Math.round((FREE_FROM - subtotal) * 100) / 100)} pour la livraison offerte.</p>
            )}
          </div>
        )}

        {step === "livraison" && (
          <div className="grid gap-3">
            <Field label="Nom complet" value="Client Démo" />
            <Field label="Adresse" value="12 rue de la Lune" />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Code postal" value="1000" />
              <Field label="Ville" value="Tunis" />
            </div>
            <div className="mt-2 flex items-center gap-3 rounded-xl border border-moon bg-moon/10 p-3 text-sm">
              <Truck size={18} className="text-moon" />
              <span className="flex-1">Standard · 3 à 5 jours</span>
              <span>{shipping ? eur(shipping) : "Offerte"}</span>
            </div>
          </div>
        )}

        {step === "paiement" && (
          <div className="grid gap-3">
            <p className="flex items-center gap-2 rounded-xl bg-amber-500/15 p-3 text-xs text-amber-200">
              <Lock size={14} /> Mode démo : le paiement est simulé. Aucune carte n'est débitée.
            </p>
            <div className="rounded-2xl bg-gradient-to-br from-[#3a3350] to-[#1b1b26] p-5">
              <CreditCard className="text-moon" />
              <div className="mt-6 font-mono text-lg tracking-widest">4242 •••• •••• 4242</div>
              <div className="mt-2 flex justify-between text-xs text-white/60"><span>CLIENT DÉMO</span><span>12/29</span></div>
            </div>
          </div>
        )}
      </div>

      <footer className="border-t border-white/10 bg-ink px-4 py-3">
        <div className="mb-3 grid gap-1 text-sm">
          <Row label="Sous-total" value={eur(subtotal)} />
          <Row label="Livraison" value={shipping ? eur(shipping) : "Offerte"} />
          <Row label="Total" value={eur(total)} strong />
        </div>
        {step === "panier" && <Cta onClick={() => setStep("livraison")}>Commander</Cta>}
        {step === "livraison" && <Cta onClick={() => setStep("paiement")}>Continuer vers le paiement</Cta>}
        {step === "paiement" && <Cta onClick={pay} disabled={paying}>{paying ? "Paiement en cours…" : `Payer ${eur(total)}`}</Cta>}
      </footer>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <label className="grid gap-1 text-xs text-white/60">
      {label}
      <input defaultValue={value} className="rounded-xl bg-white/10 px-3 py-2.5 text-sm text-white outline-none focus:bg-white/15" />
    </label>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "text-base font-semibold" : "text-white/70"}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function Cta({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className="w-full rounded-full bg-moon py-3 font-semibold text-moon-ink disabled:opacity-60">
      {children}
    </button>
  );
}
