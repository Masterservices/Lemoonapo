import { lazy, Suspense } from "react";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import { Home, ShoppingBag, Sparkles, BarChart3, Shirt } from "lucide-react";
import Feed from "./pages/Feed";
import Cart from "./pages/Cart";
import Creator from "./pages/Creator";
import Studio from "./pages/Studio";
import Design from "./pages/Design";
import { useStore } from "./store";

// La page produit charge Three.js : on la charge seulement quand elle est ouverte.
const ProductPage = lazy(() => import("./pages/Product"));

function BottomNav() {
  const { cart } = useStore();
  const count = cart.reduce((a, l) => a + l.qty, 0);
  const item = "flex flex-col items-center gap-0.5 text-[11px] font-medium py-2 flex-1 transition-colors";
  const cls = ({ isActive }: { isActive: boolean }) => `${item} ${isActive ? "text-moon" : "text-white/60 hover:text-white"}`;
  return (
    <nav className="absolute inset-x-0 bottom-0 z-30 flex border-t border-white/10 bg-ink/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <NavLink to="/" end className={cls}><Home size={22} />Feed</NavLink>
      <NavLink to="/design" className={cls}><Shirt size={22} />Design</NavLink>
      <NavLink to="/studio" className={cls}><Sparkles size={22} />AI Studio</NavLink>
      <NavLink to="/cart" className={cls}>
        <span className="relative">
          <ShoppingBag size={22} />
          {count > 0 && (
            <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-moon px-1 text-[10px] font-bold text-moon-ink">{count}</span>
          )}
        </span>
        Panier
      </NavLink>
      <NavLink to="/creator" className={cls}><BarChart3 size={22} />Créateur</NavLink>
    </nav>
  );
}

function Toast() {
  const { toast } = useStore();
  if (!toast) return null;
  return (
    <div role="status" className="float-up pointer-events-none absolute inset-x-0 top-14 z-50 mx-auto w-fit max-w-[85%] rounded-full bg-white px-4 py-2 text-center text-sm font-medium text-ink shadow-xl">
      {toast}
    </div>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const showNav = !pathname.startsWith("/p/");
  return (
    <div className="phone">
      <div className={`absolute inset-x-0 top-0 ${showNav ? "bottom-[57px]" : "bottom-0"}`}>
        <Routes>
          <Route path="/" element={<Feed />} />
          <Route path="/p/:id" element={<Suspense fallback={<div className="grid h-full place-items-center text-sm text-white/50">Chargement de la 3D…</div>}><ProductPage /></Suspense>} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/creator" element={<Creator />} />
          <Route path="/studio" element={<Studio />} />
          <Route path="/design" element={<Design />} />
        </Routes>
      </div>
      {showNav && <BottomNav />}
      <Toast />
    </div>
  );
}
