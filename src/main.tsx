import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, MemoryRouter } from "react-router-dom";
import "./index.css";
import App from "./App";
import { StoreProvider } from "./store";
import { syncCountryFromIp } from "./lib/prices";

// pays de l'adresse IP (VPN compris) : les prix des articles affiliés suivent ce pays
void syncCountryFromIp();

// Dans un artifact Claude, le hash de l'URL ne transmet pas les routes : on garde alors la route en mémoire.
const Router = import.meta.env.VITE_ROUTER === "memory" ? MemoryRouter : HashRouter;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Router>
      <StoreProvider>
        <App />
      </StoreProvider>
    </Router>
  </StrictMode>,
);
