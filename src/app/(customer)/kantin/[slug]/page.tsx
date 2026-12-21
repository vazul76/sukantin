"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Clock, Plus, Star, Users } from "lucide-react";
import type { Canteen, Category, MenuItem } from "@/lib/types";
import { rupiahShort } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { AddToCartSheet } from "@/components/add-to-cart-sheet";
import { CartButton } from "@/components/cart-button";
import { FOOD_NOTE_OPTIONS, getNoteOptions } from "@/lib/note-options";
import { useCustomer } from "@/components/customer-provider";

interface Detail {
  canteen: Canteen;
  categories: Category[];
  menus: MenuItem[];
}

export default function CanteenPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [data, setData] = useState<Detail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [addTarget, setAddTarget] = useState<{ item: MenuItem; canteen: Canteen; quickNotes: string[]; categoryName?: string } | null>(null);
  const { addItem, notify, cartCount } = useCustomer();

  useEffect(() => {
    fetch(`/api/canteens/${slug}`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error("not found");
        return r.json();
      })
      .then((d: Detail) => setData(d))
      .catch(() => setNotFound(true));
  }, [slug]);

  const groups = useMemo(() => {
    if (!data) return [];
    const list: Array<{ id: number; name: string; items: MenuItem[] }> = data.categories
      .map((c) => ({ id: c.id, name: c.name, items: data.menus.filter((m) => m.category_id === c.id) }))
      .filter((g) => g.items.length > 0);
    const uncategorized = data.menus.filter((m) => !m.category_id || !data.categories.some((c) => c.id === m.category_id));
    if (uncategorized.length) list.push({ id: -1, name: "Menu lainnya", items: uncategorized });
    return list;
  }, [data]);

  const openAdd = (m: MenuItem) => {
    if (!data) return;
    const category = data.categories.find((c) => c.id === m.category_id);
    setAddTarget({ item: m, canteen: data.canteen, quickNotes: getNoteOptions(category?.name), categoryName: category?.name });
  };

  const handleAdd = (qty: number, note: string) => {
    if (!addTarget) return;
    addItem({ ...addTarget.item, canteen_name: addTarget.canteen.name, canteen_slug: addTarget.canteen.slug, category_name: addTarget.categoryName }, qty, note);
    notify(`${addTarget.item.name} ditambahkan ke keranjang`);
  };

  if (notFound) {
    return (
      <div>
        <PageHeader backHref="/menu" />
        <div className="px-5 py-12 text-center text-sm text-muted">Kantin tidak ditemukan.</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div>
        <PageHeader backHref="/menu" />
        <div className="animate-pulse space-y-4 px-5">
          <div className="h-8 w-40 rounded bg-white" />
          <div className="h-36 w-full rounded-2xl bg-white" />
          <div className="h-24 w-full rounded-2xl bg-white" />
          <div className="h-24 w-full rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  const c = data.canteen;
  return (
    <div className="min-h-full bg-cream px-5 pb-4">
      <PageHeader backHref="/menu" />
      <div className="-mt-1">
        <h1 className="text-[26px] font-extrabold leading-none tracking-[-0.4px]">{c.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] font-medium text-muted">
          <span className="inline-flex items-center gap-1 font-bold text-gold">
            <Star size={11} fill="currentColor" strokeWidth={0} /> {Number(c.rating).toFixed(1)}
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Users size={11} /> Antrean {c.queue_count} orang
          </span>
          <span>·</span>
          <span>Estimasi {c.est_minutes} mnt</span>
        </div>
      </div>

      <div className="mt-4 h-[138px] w-full overflow-hidden rounded-2xl bg-primary-soft">
        {c.image ? <img src={c.image} alt={c.name} className="h-full w-full object-cover" /> : null}
      </div>

      <div className="mt-5 space-y-5">
        {groups.map((g) => (
          <section key={g.id}>
            <div className="mb-2.5 flex items-baseline justify-between">
              <h2 className="text-[15px] font-extrabold">{g.name}</h2>
              <span className="text-[10.5px] font-medium text-muted">{g.items.length} pilihan</span>
            </div>
            <div className="space-y-2.5">
              {g.items.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-center gap-3 rounded-2xl border border-line bg-white p-3 ${m.is_available ? "" : "opacity-55"}`}
                >
                  <div className="h-[68px] w-[68px] shrink-0 overflow-hidden rounded-xl bg-primary-soft">
                    {m.image ? <img src={m.image} alt={m.name} className="h-full w-full object-cover" loading="lazy" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-bold leading-tight text-ink">{m.name}</div>
                    <p className="mt-1 line-clamp-2 text-[10.5px] leading-[1.35] text-muted">{m.description}</p>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px]">
                      <span className="font-bold text-primary">{rupiahShort(m.price)}</span>
                      <span className="text-muted">·</span>
                      <span className="inline-flex items-center gap-1 text-[10.5px] text-muted">
                        <Clock size={10} /> {m.est_minutes} mnt
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!m.is_available}
                    aria-label={`Tambah ${m.name}`}
                    onClick={() => openAdd(m)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-[0_4px_10px_rgba(233,83,13,0.22)] transition active:scale-90 disabled:bg-slate-300 disabled:shadow-none"
                  >
                    <Plus size={20} strokeWidth={2.6} />
                  </button>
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
    </div>
  );
}
