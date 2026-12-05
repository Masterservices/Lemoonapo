import Figure, { slotForKind } from "./Figure";
import type { Product } from "../data/catalog";

interface Props {
  product: Product;
  color?: string;
  length?: string;
  className?: string;
}

/** Vignette « photo mannequin » générée à partir du vêtement. */
export default function ProductThumb({ product, color, length, className = "" }: Props) {
  if (product.external)
    return (
      <div className={`overflow-hidden bg-white ${className}`}>
        <img src={product.external.images[0]} alt={product.name} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
      </div>
    );
  const slot = slotForKind(product.kind);
  const c = color ?? product.colors[0].hex;
  const defaultLength = product.lengths?.find((l) => l.delta === 0)?.id ?? product.lengths?.[0]?.id;
  return (
    <div className={`overflow-hidden bg-gradient-to-b from-[#2b2b38] to-[#17171f] ${className}`}>
      <Figure
        crop={slot}
        className="h-full w-full"
        look={{ skin: "#cfa88a", hair: "#2a1a14", hairStyle: "short", outfit: { [slot]: { productId: product.id, color: c, length: length ?? defaultLength } } }}
      />
    </div>
  );
}
