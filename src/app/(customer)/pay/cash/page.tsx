"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCustomer } from "@/components/customer-provider";
import { rupiah } from "@/lib/format";
import type { Order } from "@/lib/types";

interface PayData {
  order: Order;
  simulation: boolean;
  qris: { image: string; payload: string; merchant: string };
  va: { number: string; bank: string };
}

function cashierLabel(name: string): string {
  return /^kantin\s+/i.test(name) ? name.replace(/^kantin\s+/i, "Kasir ") : name;
}

export default function CashPaymentPage() {
  const router = useRouter();
  const [orderId, setOrderId] = useState<number | null>(null);
  const [data, setData] = useState<PayData | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"pay" | "cancel" | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const { clearCart, notify, addOrderId } = useCustomer();

  const load = useCallback(
    async (id: number, initial = false) => {
      try {
        const res = await fetch(`/api/orders/${id}`, { cache: "no-store" });
        const d: PayData & { error?: string } = await res.json();
        if (!res.ok) throw new Error(d.error || "Pesanan tidak ditemukan");
        if (initial && d.order?.payment_status === "lunas") {
          router.replace(`/orders/${id}`);
          return;
        }
        setData(d);
        if (d.order?.bills?.length) {
          const firstUnpaid = d.order.bills.find((b) => b.cash_status !== "lunas") || d.order.bills[0];
          setActiveId((prev) => (prev && d.order.bills.some((b) => b.id === prev) ? prev : firstUnpaid.id));
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Gagal memuat pembayaran");
      }
    },
    [router]
  );

  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("order"));
    if (!id) {
      setError("Pesanan tidak ditemukan");
      return;
    }
    setOrderId(id);
    addOrderId(id);
    load(id, true);
  }, [load, addOrderId]);

  useEffect(() => {
    if (!orderId) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        load(orderId).catch(() => {});
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [orderId, load]);

  const payBill = async () => {
    if (!orderId || !activeId || busy) return;
    setBusy("pay");
    try {
      const res = await fetch(`/api/orders/${orderId}/cash`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billId: activeId }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal memproses pembayaran tunai");
      const updated: Order = d.order;
      setData((prev) => (prev ? { ...prev, order: updated } : prev));
      const nextUnpaid = updated.bills.find((b) => b.cash_status !== "lunas");
      if (!nextUnpaid || updated.payment_status === "lunas") {
        clearCart();
        setSuccessOpen(true);
      } else {
        notify(`Tagihan ${cashierLabel(updated.bills.find((b) => b.id === activeId)?.canteen_name || "kantin")} lunas`);
        setActiveId(nextUnpaid.id);
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : "Terjadi kesalahan");
    } finally {
      setBusy(null);
    }
  };

  const cancelOrder = async () => {
    if (!orderId || busy) return;
    setBusy("cancel");
    try {
      const res = await fetch(`/api/orders/${orderId}/cancel-payment`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal membatalkan pembayaran");
      setConfirmCancel(false);
      router.replace("/cart");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Terjadi kesalahan");
      setBusy(null);
    }
  };

  if (error) {
    return (
      <div className="px-5 py-10 text-center">
        <p className="text-sm font-semibold text-ink">{error}</p>
        <Link href="/cart" className="btn-primary mt-4">Kembali ke Keranjang</Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="animate-pulse px-5 py-8">
        <div className="h-6 w-48 rounded bg-white" />
        <div className="mt-5 h-16 rounded-2xl bg-white" />
        <div className="mt-4 h-9 rounded-2xl bg-white" />
        <div className="mt-4 h-64 rounded-2xl bg-white" />
      </div>
    );
  }

  const { order, simulation } = data;
  const bills = order.bills || [];
  const active = bills.find((b) => b.id === activeId) || bills[0];
  const paid = bills.filter((b) => b.cash_status === "lunas").reduce((s, b) => s + b.subtotal, 0);
  const remaining = Math.max(0, order.total - paid);
  const activeItems = order.items.filter((i) => i.canteen_id === active?.canteen_id);
  const activePaid = active?.cash_status === "lunas";

  return (
    <div className="min-h-full bg-cream px-5 pb-7">
      <div className="relative flex h-[66px] items-center justify-center">
        <button
          type="button"
          aria-label="Kembali"
          onClick={() => router.push("/cart")}
          className="absolute left-1 top-[12px] flex h-10 w-10 items-center justify-center rounded-full hover:bg-white"
        >
          <span className="text-[22px] leading-none text-ink">‹</span>
        </button>
        <Link href="/" className="flex items-center">
          <img src="/images/logo.png" alt="SUKAntin" className="h-[30px] w-auto" />
        </Link>
      </div>

      <h1 className="mt-1 text-[17px] font-extrabold leading-tight tracking-[-0.2px]">Pembayaran Tunai</h1>

      <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-[14px] bg-[#fff0e7] px-3.5 py-3">
        <div>
          <div className="text-[9.5px] font-medium text-muted">Total</div>
          <div className="mt-1 text-[13px] font-extrabold leading-none text-ink">{rupiah(order.total)}</div>
        </div>
        <div>
          <div className="text-[9.5px] font-medium text-muted">Sudah dibayar</div>
          <div className="mt-1 text-[13px] font-extrabold leading-none text-emerald-600">{rupiah(paid)}</div>
        </div>
        <div>
          <div className="text-[9.5px] font-medium text-muted">Sisa tagihan</div>
          <div className="mt-1 text-[13px] font-extrabold leading-none text-primary">{rupiah(remaining)}</div>
        </div>
      </div>

      <div
        className="mt-3 grid gap-2"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, bills.length)}, minmax(0, 1fr))` }}
      >
        {bills.map((b) => {
          const selected = b.id === active?.id;
          const lunas = b.cash_status === "lunas";
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => setActiveId(b.id)}
              className={`relative h-9 truncate rounded-[10px] px-2 text-[11px] font-bold transition ${
                selected
                  ? "bg-[#ffe3d3] text-primary shadow-[inset_0_0_0_1px_rgba(233,83,13,0.1)]"
                  : "bg-[#f3e8df] text-muted hover:text-ink"
              }`}
            >
              {cashierLabel(b.canteen_name)}
              {lunas ? <span className="ml-1 text-emerald-600">✓</span> : null}
            </button>
          );
        })}
      </div>

      {active ? (
        <div className="mt-3 rounded-[18px] border border-line bg-white p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[9.5px] font-medium text-muted">Tagihan aktif</div>
              <div className="mt-0.5 text-[13px] font-extrabold leading-tight">
                {active.canteen_name} #{active.queue_no}
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[9.5px] font-bold ${
                activePaid ? "bg-emerald-50 text-emerald-700" : "bg-primary-soft text-primary"
              }`}
            >
              {activePaid ? "Lunas" : "Belum bayar"}
            </span>
          </div>

          <div className="mt-2.5 flex items-center justify-between">
            <div>
              <div className="text-[10.5px] text-muted">Subtotal kantin ini</div>
              <div className="mt-0.5 text-[10px] text-muted">
                {activeItems.reduce((s, i) => s + i.qty, 0)} item · {activeItems.length} menu
              </div>
            </div>
            <div className="text-[17px] font-extrabold leading-none text-primary">{rupiah(active.subtotal)}</div>
          </div>

          <div className="mt-3 rounded-[14px] bg-[#fdf8f4] px-3 py-3.5 text-center">
            <div className="mx-auto inline-flex flex-col items-center rounded-[14px] bg-white px-4 py-3 shadow-[0_2px_8px_rgba(33,36,43,0.04)]">
              <img
                src={`/api/barcode?text=${encodeURIComponent(active.token)}`}
                alt={`Barcode pembayaran ${active.canteen_name}`}
                className="h-[56px] w-[240px] object-contain"
              />
              <div className="mt-1 text-[8.5px] text-muted">Barcode Bayar</div>
            </div>
            <div className="mt-1.5 text-[11.5px] font-bold text-ink">Meja {order.table_number || "-"}</div>
            <div className="mt-0.5 text-[8.5px] text-muted">
              Kode tagihan: {active.token.slice(0, 18)}...
            </div>
          </div>

          <div className="mt-3.5">
            <div className="text-[10px] font-bold text-muted">Cara bayar</div>
            <div className="mt-2 space-y-1.5">
              {[
                "Datang ke kasir kantin tujuan",
                "Tunjukkan barcode bayar di atas",
                "Bayar tunai sesuai subtotal",
                "Pesanan langsung diproses kantin",
              ].map((text, i) => (
                <div key={text} className="flex items-center gap-2">
                  <span className="flex h-[16px] w-[16px] shrink-0 items-center justify-center rounded-full bg-primary text-[8.5px] font-bold leading-none text-white">
                    {i + 1}
                  </span>
                  <span className="text-[10px] leading-snug text-ink">{text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4 space-y-2.5">
        {simulation ? (
          <button
            type="button"
            onClick={payBill}
            disabled={Boolean(busy) || !active || activePaid}
            className="btn-primary !bg-[#cc4a10] hover:!bg-[#b6400c]"
          >
            {busy === "pay" ? "Memproses..." : activePaid ? "Tagihan ini sudah lunas" : "Simulasikan pembayaran tunai"}
          </button>
        ) : null}
        {activePaid && remaining > 0 ? (
          <p className="text-center text-[10.5px] text-muted">Pilih tab kantin lain yang belum lunas untuk melanjutkan.</p>
        ) : null}
        <button
          type="button"
          onClick={() => setConfirmCancel(true)}
          className="inline-flex h-[46px] w-full items-center justify-center rounded-[14px] border border-line bg-white text-[13px] font-semibold text-ink transition hover:border-red-200 hover:text-red-600"
        >
          Batal
        </button>
        <p className="text-center text-[9.5px] leading-relaxed text-muted">
          Mode prototipe: tombol simulasi menandai tagihan lunas. Di produksi, kasir memindai barcode Code128 ini dari menu Kasir di panel admin.
        </p>
      </div>

      {confirmCancel ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-5 md:absolute animate-fade" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirmCancel(false); }}>
          <div className="animate-pop w-full max-w-[320px] rounded-[24px] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[24px] font-bold text-red-500">!</div>
            <h2 className="mt-3 text-[17px] font-extrabold">Batalkan Pembayaran?</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">Tagihan yang belum dibayar akan dibatalkan dan keranjangmu tetap tersimpan.</p>
            <div className="mt-5 flex gap-2.5">
              <button type="button" onClick={() => setConfirmCancel(false)} className="btn-outline flex-1">Lanjut Bayar</button>
              <button type="button" onClick={cancelOrder} disabled={busy === "cancel"} className="btn-primary flex-1 !bg-red-500 hover:!bg-red-600">{busy === "cancel" ? "..." : "Ya, Batalkan"}</button>
            </div>
          </div>
        </div>
      ) : null}

      {successOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-5 md:absolute animate-fade">
          <div className="animate-pop w-full max-w-[320px] rounded-[24px] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            </div>
            <h2 className="mt-4 text-[19px] font-extrabold">Semua Tagihan Lunas!</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">Pembayaran tunai {rupiah(order.total)} sudah lunas. Pesananmu diterima kantin dan siap diproses.</p>
            <button type="button" onClick={() => router.replace(`/orders/${order.id}`)} className="btn-primary mt-5">Lihat Status Pesanan</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
