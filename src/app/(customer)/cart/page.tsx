"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Banknote, ChevronDown, ChevronRight, Clock, MapPin, Minus, Pencil, Plus, QrCode, ShoppingCart, Trash2, Wallet } from "lucide-react";
import type { Canteen, PaymentMethod } from "@/lib/types";
import { rupiah } from "@/lib/format";
import { getNoteOptions } from "@/lib/note-options";
import { EmptyState, PageHeader, PhoneModal, Spinner } from "@/components/ui";
import { useCustomer } from "@/components/customer-provider";

const METHODS: Array<{ id: PaymentMethod; title: string; desc: string; icon: React.ElementType }> = [
  { id: "qris", title: "QRIS", desc: "Scan sekali untuk semua kantin", icon: QrCode },
  { id: "va", title: "Transfer VA", desc: "Transfer virtual account", icon: Wallet },
  { id: "cash", title: "Tunai", desc: "Bayar di kasir tiap kantin dengan barcode", icon: Banknote },
];

export default function CartPage() {
  const router = useRouter();
  const { ready, cart, table, paymentMethod, setPaymentMethod, changeQty, setNote, cartTotal, addOrderId, notify } = useCustomer();
  const [canteens, setCanteens] = useState<Canteen[]>([]);
  const [payOpen, setPayOpen] = useState(false);
  const [noteEdit, setNoteEdit] = useState<{ menuId: number; note: string; name: string; category_name?: string } | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/catalog", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCanteens(d.canteens || []))
      .catch(() => {});
  }, []);

  const groups = useMemo(() => {
    const map = new Map<number, { canteen_id: number; canteen_name: string; items: typeof cart }>();
    for (const item of cart) {
      if (!map.has(item.canteen_id)) map.set(item.canteen_id, { canteen_id: item.canteen_id, canteen_name: item.canteen_name || "Kantin", items: [] });
      map.get(item.canteen_id)!.items.push(item);
    }
    return Array.from(map.values());
  }, [cart]);

  const queueFor = (name: string) => canteens.find((c) => c.name === name)?.queue_count ?? null;
  const selectedMethod = METHODS.find((m) => m.id === paymentMethod) || METHODS[0];
  const noteOptions = useMemo(() => (noteEdit ? getNoteOptions(noteEdit.category_name) : []), [noteEdit]);

  const checkout = async () => {
    if (!ready || submitting) return;
    if (cart.length === 0) return;
    if (!table) {
      notify("Pilih meja dulu sebelum checkout");
      setPayOpen(false);
      router.push("/scan?next=/cart");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableToken: table.token,
          paymentMethod,
          items: cart.map((c) => ({ menuId: c.menuId, qty: c.qty, note: c.note })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Gagal membuat pesanan");
        if (String(data.error || "").toLowerCase().includes("tidak tersedia")) {
          // Keep cart so the customer can review; admin changes are shown in cart after refresh.
        }
        return;
      }
      addOrderId(data.order.id);
      const route = paymentMethod === "qris" ? "/pay/qris" : paymentMethod === "va" ? "/pay/va" : "/pay/cash";
      router.push(`${route}?order=${data.order.id}`);
    } catch {
      notify("Tidak bisa terhubung ke server");
    } finally {
      setSubmitting(false);
    }
  };

  if (!ready) {
    return (
      <div className="px-5 pt-6">
        <div className="h-8 w-48 animate-pulse rounded bg-white" />
        <div className="mt-6 h-40 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-cream px-5 pb-6">
      <PageHeader backHref="/" />
      <h1 className="-mt-1 text-[22px] font-extrabold leading-none tracking-[-0.3px]">Keranjang Pesanan</h1>

      {cart.length === 0 ? (
        <div className="pt-8">
          <EmptyState
            icon={<ShoppingCart size={34} strokeWidth={1.8} />}
            title="Keranjang masih kosong"
            description="Yuk pilih makanan atau minuman dari kantin favoritmu. Pesanan dari beberapa kantin bisa dijadikan satu."
            action={
              <Link href="/menu" className="btn-primary">
                Lihat Menu
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-4 space-y-3">
            {groups.map((g) => {
              const queue = queueFor(g.canteen_name);
              return (
                <div key={g.canteen_id} className="rounded-2xl border border-line bg-white p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="text-[15px] font-bold">{g.canteen_name}</div>
                    {queue !== null ? <div className="text-[10.5px] font-medium text-muted">Antrean {queue}</div> : null}
                  </div>
                  <div className="mt-3 space-y-3">
                    {g.items.map((item) => (
                      <div key={`${item.menuId}-${item.note}`} className="border-b border-line pb-3 last:border-b-0 last:pb-0">
                        <div className="flex items-center gap-3">
                          <div className="h-[60px] w-[60px] shrink-0 overflow-hidden rounded-xl bg-primary-soft">
                            {item.image ? <img src={item.image} alt={item.name} className="h-full w-full object-cover" /> : null}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[13px] font-bold leading-tight">{item.name}</div>
                            <div className="mt-1 text-[12px] font-semibold text-ink">{rupiah(item.price)}</div>
                            <div className="mt-1 flex items-center gap-1 text-[10px] text-muted">
                              <Clock size={10} /> Est: {item.est_minutes} mnt
                            </div>
                          </div>
                          <div className="flex h-9 shrink-0 items-center rounded-full bg-[#f8e9dd] px-1">
                            <button
                              type="button"
                              aria-label={`Kurangi ${item.name}`}
                              onClick={() => changeQty(item.menuId, item.note, -1)}
                              className="flex h-8 w-7 items-center justify-center rounded-full text-ink transition active:scale-90"
                            >
                              <Minus size={13} strokeWidth={2.5} />
                            </button>
                            <span className="w-5 text-center text-[12px] font-bold">{item.qty}</span>
                            <button
                              type="button"
                              aria-label={`Tambah ${item.name}`}
                              onClick={() => changeQty(item.menuId, item.note, 1)}
                              className="flex h-8 w-7 items-center justify-center rounded-full text-ink transition active:scale-90"
                            >
                              <Plus size={13} strokeWidth={2.5} />
                            </button>
                          </div>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2 pl-[72px]">
                          <div className="min-w-0 truncate text-[10.5px] text-muted">
                            <span className="font-medium">Catatan:</span>{" "}
                            {item.note ? <span className="text-ink">{item.note}</span> : <span className="italic">Tidak ada</span>}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              aria-label="Hapus item"
                              onClick={() => changeQty(item.menuId, item.note, -99)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-muted/70 transition hover:bg-red-50 hover:text-red-500"
                            >
                              <Trash2 size={13} />
                            </button>
                            <button
                              type="button"
                              aria-label="Edit catatan"
                              onClick={() => {
                                setNoteEdit({ menuId: item.menuId, note: item.note, name: item.name, category_name: item.category_name });
                                setNoteDraft(item.note);
                              }}
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary transition active:scale-90"
                            >
                              <Pencil size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between rounded-2xl border border-line bg-white px-3.5 py-3.5">
            <span className="text-[13px] font-bold">Total</span>
            <span className="text-[18px] font-extrabold text-primary">{rupiah(cartTotal)}</span>
          </div>

          <button
            type="button"
            onClick={() => setPayOpen(true)}
            className="mt-3 flex w-full items-center justify-between rounded-2xl border border-line bg-white px-3.5 py-3.5 text-left transition active:scale-[0.99]"
          >
            <span>
              <span className="block text-[13px] font-bold text-ink">Pembayaran</span>
              <span className="mt-0.5 block text-[10.5px] font-medium text-muted">{selectedMethod.title} dipilih</span>
            </span>
            <ChevronDown size={18} className="text-muted" />
          </button>

          <Link
            href="/scan?next=/cart"
            className="mt-3 flex w-full items-center justify-between rounded-2xl border border-line bg-white px-3.5 py-3.5 transition active:scale-[0.99]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <MapPin size={16} className={table ? "shrink-0 text-primary" : "shrink-0 text-muted"} />
              <span className="truncate text-[12px] font-medium text-ink">
                {table ? (
                  <>
                    Meja {table.number}
                  </>
                ) : (
                  "Meja belum dipilih"
                )}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-0.5 text-[11.5px] font-semibold text-primary">
              {table ? "Ubah" : "Pilih"} <ChevronRight size={14} />
            </span>
          </Link>

          <div className="mt-6">
            <button type="button" onClick={checkout} disabled={submitting} className="btn-primary">
              {submitting ? (
                <>
                  <Spinner light /> Membuat pesanan...
                </>
              ) : (
                "Checkout"
              )}
            </button>
            <p className="mt-2.5 text-center text-[10.5px] text-muted">Periksa pesanan sebelum melanjutkan pembayaran.</p>
          </div>
        </>
      )}

      <PhoneModal open={payOpen} onClose={() => setPayOpen(false)} align="bottom" showClose>
        <h2 className="text-[17px] font-extrabold">Pilih Pembayaran</h2>
        <p className="mt-1 text-[11.5px] text-muted">Mode prototipe: pembayaran dikonfirmasi lewat tombol simulasi.</p>
        <div className="mt-4 space-y-2.5">
          {METHODS.map((m) => {
            const Icon = m.icon;
            const active = paymentMethod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setPaymentMethod(m.id);
                  setPayOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                  active ? "border-primary bg-primary-soft" : "border-line bg-white"
                }`}
              >
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${active ? "bg-primary text-white" : "bg-cream text-muted"}`}>
                  <Icon size={19} />
                </span>
                <span className="flex-1">
                  <span className="block text-[13px] font-bold">{m.title}</span>
                  <span className="mt-0.5 block text-[10.5px] text-muted">{m.desc}</span>
                </span>
                <span className={`h-4 w-4 rounded-full border-2 ${active ? "border-primary bg-primary ring-2 ring-primary/20" : "border-line"}`} />
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => setPayOpen(false)} className="btn-primary mt-5">
          Simpan Pilihan
        </button>
      </PhoneModal>

      <PhoneModal open={Boolean(noteEdit)} onClose={() => setNoteEdit(null)} align="bottom" showClose>
        <h2 className="text-[17px] font-extrabold">Catatan Pesanan</h2>
        <p className="mt-1 text-[11.5px] text-muted">{noteEdit?.name}</p>
        <textarea
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          maxLength={120}
          rows={3}
          placeholder="Tulis catatan tambahan (opsional)"
          className="input mt-4"
        />
        <div className="mt-3">
          <div className="text-[11px] font-bold text-muted">Opsi cepat</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {noteOptions.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setNoteDraft(option)}
                className={`h-[34px] rounded-[12px] border px-3 text-[11px] font-bold transition ${
                  noteDraft === option ? "border-primary bg-primary-soft text-primary" : "border-[#eadbd0] bg-white text-ink"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 flex gap-2.5">
          <button type="button" onClick={() => setNoteEdit(null)} className="btn-outline flex-1">
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              if (noteEdit) setNote(noteEdit.menuId, noteEdit.note, noteDraft);
              setNoteEdit(null);
            }}
            className="btn-primary flex-1"
          >
            Simpan Catatan
          </button>
        </div>
      </PhoneModal>
    </div>
  );
}
