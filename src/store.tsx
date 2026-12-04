import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { productById, type Comment } from "./data/catalog";

export interface CartLine {
  key: string;
  productId: string;
  color: string; // nom de la couleur
  colorHex: string;
  size: string;
  material: string;
  length?: string;
  unitPrice: number;
  qty: number;
  /** Attribution affiliée : le dernier clic sur un tag de ce produit. */
  source?: { lookId: string; creatorId: string };
}

export interface Click {
  ts: number;
  lookId: string;
  productId: string;
  creatorId: string;
}

export type CommissionStatus = "estimée" | "validée" | "en attente" | "payée";

export interface Order {
  id: string;
  ts: number;
  lines: CartLine[];
  total: number;
  commissions: { creatorId: string; lookId: string; productId: string; amount: number; status: CommissionStatus }[];
}

interface State {
  liked: string[];
  saved: string[];
  following: string[];
  comments: Record<string, Comment[]>;
  cart: CartLine[];
  clicks: Click[];
  orders: Order[];
}

const KEY = "lemoon-poc-v1";
const EMPTY: State = { liked: [], saved: [], following: [], comments: {}, cart: [], clicks: [], orders: [] };

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

/** Fenêtre d'attribution : 7 jours (hypothèse du cadrage, à valider). */
const ATTRIBUTION_WINDOW = 7 * 24 * 3600 * 1000;

interface Store extends State {
  toggle: (field: "liked" | "saved" | "following", id: string) => void;
  addComment: (lookId: string, text: string) => void;
  trackClick: (c: Omit<Click, "ts">) => void;
  addToCart: (line: Omit<CartLine, "key" | "source" | "qty">) => void;
  setQty: (key: string, qty: number) => void;
  checkout: () => Order | null;
  reset: () => void;
  toast: string | null;
  notify: (msg: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(load);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const toggle = useCallback((field: "liked" | "saved" | "following", id: string) => {
    setState((s) => ({ ...s, [field]: s[field].includes(id) ? s[field].filter((x) => x !== id) : [...s[field], id] }));
  }, []);

  const addComment = useCallback((lookId: string, text: string) => {
    setState((s) => ({
      ...s,
      comments: { ...s.comments, [lookId]: [...(s.comments[lookId] ?? []), { id: String(Date.now()), author: "@vous", text }] },
    }));
  }, []);

  const trackClick = useCallback((c: Omit<Click, "ts">) => {
    setState((s) => ({ ...s, clicks: [...s.clicks, { ...c, ts: Date.now() }] }));
  }, []);

  const addToCart = useCallback((line: Omit<CartLine, "key" | "source" | "qty">) => {
    setState((s) => {
      const key = [line.productId, line.colorHex, line.size, line.material, line.length ?? ""].join("|");
      const last = [...s.clicks].reverse().find((c) => c.productId === line.productId && Date.now() - c.ts < ATTRIBUTION_WINDOW);
      const existing = s.cart.find((l) => l.key === key);
      const cart = existing
        ? s.cart.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l))
        : [...s.cart, { ...line, key, qty: 1, source: last ? { lookId: last.lookId, creatorId: last.creatorId } : undefined }];
      return { ...s, cart };
    });
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setState((s) => ({ ...s, cart: qty <= 0 ? s.cart.filter((l) => l.key !== key) : s.cart.map((l) => (l.key === key ? { ...l, qty } : l)) }));
  }, []);

  const checkout = useCallback((): Order | null => {
    const s = stateRef.current;
    if (!s.cart.length) return null;
    const total = s.cart.reduce((a, l) => a + l.unitPrice * l.qty, 0);
    const order: Order = {
      id: "LM-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
      ts: Date.now(),
      lines: s.cart,
      total,
      commissions: s.cart
        .filter((l) => l.source)
        .map((l) => ({
          creatorId: l.source!.creatorId,
          lookId: l.source!.lookId,
          productId: l.productId,
          amount: Math.round(l.unitPrice * l.qty * productById(l.productId).commission * 100) / 100,
          status: "estimée" as const,
        })),
    };
    setState((prev) => ({ ...prev, cart: [], orders: [...prev.orders, order] }));
    return order;
  }, []);

  const reset = useCallback(() => setState(EMPTY), []);

  const value = useMemo<Store>(
    () => ({ ...state, toggle, addComment, trackClick, addToCart, setQty, checkout, reset, toast, notify }),
    [state, toggle, addComment, trackClick, addToCart, setQty, checkout, reset, toast, notify],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore hors du StoreProvider");
  return s;
}
