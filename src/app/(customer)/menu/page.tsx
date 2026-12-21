"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Clock, Plus } from "lucide-react";
import type { Canteen, MenuItem } from "@/lib/types";
import { rupiahShort } from "@/lib/format";
import { Logo } from "@/components/ui";
import { AddToCartSheet } from "@/components/add-to-cart-sheet";
import { CartButton } from "@/components/cart-button";
import { FOOD_NOTE_OPTIONS, getNoteOptions } from "@/lib/note-options";
import { useCustomer } from "@/components/customer-provider";

export default function MenuPage() {
  const [canteens, setCanteens] = useState<Canteen[] | null>(null);
  const [addTarget, setAddTarget] = useState<{ item: MenuItem; canteen: Canteen; quickNotes: string[] } | null>(null);
  const { addItem, notify, cartCount } = useCustomer();

  useEffect(() => {
    fetch("/api/catalog", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCanteens(d.canteens || []))
      .catch(() => setCanteens([]));
  }, []);

  const openAdd = (c: Canteen, m: MenuItem) => {
    setAddTarget({ item: m, canteen: c, quickNotes: getNoteOptions(m.category_name) });
  };

  const handleAdd = (qty: number, note: string) => {
    if (!addTarget) return;
    addItem({ ...addTarget.item, canteen_name: addTarget.canteen.name, canteen_slug: addTarget.canteen.slug, category_name: addTarget.item.category_name }, qty, note);
    notify(`${addTarget.item.name} ditambahkan ke keranjang`);
  };

  return (
    <div className="min-h-full bg-cream px-5 pb-8">
      <div className="flex h-[70px] items-center justify-center">
        <Logo />
      </div>
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-[26px] font-extrabold leading-none tracking-[-0.4px]">Menu</h1>
          <p className="mt-2 text-[12px] text-muted">Pilih makanan dari kantin favoritmu.</p>
        </div>
      </div>

      {!canteens ? (
        <div className="mt-7 space-y-6">
          {[1, 2].map((i) => (
            <div key={i} className="animate-pulse space-y-3">
              <div className="h-5 w-28 rounded bg-white" />
              <div className="grid grid-cols-2 gap-3">
                <div className="h-[209px] rounded-2xl bg-white" />
                <div className="h-[209px] rounded-2xl bg-white" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-6 space-y-7">
        {canteens?.map((c) => (
          <section key={c.id}>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-[18px] font-extrabold leading-none">{c.name}</h2>
                {c.queue_count > 0 ? <p className="mt-1 text-[10.5px] text-muted">Antrean {c.queue_count} orang</p> : null}
              </div>
              <Link href={`/kantin/${c.slug}`} className="flex items-center gap-1 text-[11px] font-semibold text-primary">
                Lihat selengkapnya <ChevronRight size={13} strokeWidth={2.4} />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(c.preview || []).map((m) => (
                <div key={m.id} className="overflow-hidden rounded-2xl border border-line bg-white">
                  <Link href={`/kantin/${c.slug}`} className="block h-[128px] w-full overflow-hidden bg-primary-soft">
                    {m.image ? <img src={m.image} alt={m.name} className="h-full w-full object-cover" loading="lazy" /> : null}
                  </Link>
                  <div className="px-2.5 pb-3 pt-2">
                    <Link href={`/kantin/${c.slug}`} className="truncate text-[12.5px] font-bold leading-snug tracking-[-0.1px] text-ink">
                      {m.name}
                    </Link>
                    <div className="mt-2 flex items-end justify-between gap-1">
                      <div>
                        <div className="text-[12.5px] font-bold leading-none text-primary">{rupiahShort(m.price)}</div>
                        <div className="mt-1.5 flex items-center gap-1 text-[10.5px] text-muted">
                          <Clock size={11} /> {m.est_minutes} mnt
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Tambah ${m.name}`}
                        onClick={() => openAdd(c, m)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-[0_4px_10px_rgba(233,83,13,0.22)] transition active:scale-90"
                      >
                        <Plus size={18} strokeWidth={2.6} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {cartCount > 0 ? <CartButton count={cartCount} /> : null}

      <AddToCartSheet
        key={addTarget ? `${addTarget.item.id}-${addTarget.canteen.id}` : "closed"}
        open={Boolean(addTarget)}
        item={addTarget ? { id: addTarget.item.id, name: addTarget.item.name, price: addTarget.item.price } : null}
        canteenName={addTarget?.canteen.name ?? ""}
        quickNotes={addTarget?.quickNotes ?? FOOD_NOTE_OPTIONS}
        onClose={() => setAddTarget(null)}
        onAdd={handleAdd}
      />

      {canteens && canteens.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line bg-white p-6 text-center text-sm text-muted">
          Belum ada menu yang tersedia.
        </div>
      ) : null}
    </div>
  );
}
