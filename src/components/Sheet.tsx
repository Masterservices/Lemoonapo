import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  tall?: boolean;
}

/** Panneau qui monte du bas de l'écran. */
export default function Sheet({ open, onClose, title, children, tall }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/50" />
      <div
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`float-up relative flex flex-col rounded-t-3xl bg-panel text-white shadow-2xl ${tall ? "max-h-[88%]" : "max-h-[75%]"}`}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/25" />
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Fermer" className="rounded-full p-1.5 text-white/70 hover:bg-white/10">
            <X size={20} />
          </button>
        </div>
        <div className="no-scrollbar overflow-y-auto px-5 pb-6">{children}</div>
      </div>
    </div>
  );
}
