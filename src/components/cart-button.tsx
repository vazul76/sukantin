import Link from "next/link";
import { ShoppingCart } from "lucide-react";

export function CartButton({ count }: { count: number }) {
  return (
    <div className="pointer-events-none sticky bottom-[calc(16px+76px+env(safe-area-inset-bottom))] z-20 mt-5 flex justify-end">
      <Link
        href="/cart"
        aria-label="Buka keranjang"
        className="pointer-events-auto relative flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white ring-2 ring-white shadow-[0_10px_24px_rgba(233,83,13,0.4)] transition active:scale-95"
      >
        <ShoppingCart size={22} strokeWidth={2.3} />
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-dark px-1 text-[10px] font-bold text-white">
          {count}
        </span>
      </Link>
    </div>
  );
}