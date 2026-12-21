"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Copy, Landmark } from "lucide-react";
import { useCustomer } from "@/components/customer-provider";
import { rupiah } from "@/lib/format";
import type { Order } from "@/lib/types";

interface PayData {
  order: Order;
  simulation: boolean;
  qris: { image: string; payload: string; merchant: string };
  va: { number: string; bank: string };
}

export default function VaPaymentPage() {
  const router = useRouter();
  const [orderId, setOrderId] = useState<number | null>(null);
  const [data, setData] = useState<PayData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"success" | "fail" | "cancel" | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [failOpen, setFailOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { clearCart, notify, addOrderId } = useCustomer();

  const load = useCallback(
    async (id: number, initial = false) => {
      try {
        const res = await fetch(`/api/orders/${id}`, { cache: "no-store" });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || "Pesanan tidak ditemukan");
        if (initial && d.order?.payment_status === "lunas") {
          router.replace(`/orders/${id}`);
          return;
        }
        setData(d);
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
    load(id, true);
  }, [load]);

  const finishPayment = async () => {
    if (!orderId || busy) return;
    setBusy("success");
    try {
      const res = await fetch(`/api/orders/${orderId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "success" }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Pembayaran gagal");
      setData((prev) => (prev ? { ...prev, order: d.order } : prev));
      addOrderId(orderId);
      clearCart();
      setSuccessOpen(true);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Terjadi kesalahan");
    } finally {
      setBusy(null);
    }
  };

  const failPayment = async () => {
    if (!orderId || busy) return;
    setBusy("fail");
    try {
      const res = await fetch(`/api/orders/${orderId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "fail" }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal");
      setData((prev) => (prev ? { ...prev, order: d.order } : prev));
      setFailOpen(true);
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

  const copyVa = async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.va.number.replace(/\s+/g, ""));
      setCopied(true);
      notify("Nomor VA disalin");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify("Gagal menyalin. Salin manual dari layar.");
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
        <div className="h-6 w-52 rounded bg-white" />
        <div className="mt-5 h-16 rounded-2xl bg-white" />
        <div className="mt-4 h-44 rounded-2xl bg-white" />
      </div>
    );
  }

  const { order, va, simulation } = data;
  const failed = order.payment_status === "gagal";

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

      <h1 className="mt-1 text-[17px] font-extrabold leading-tight tracking-[-0.2px]">Pembayaran Virtual Account</h1>

      <div className="mt-2.5 rounded-[14px] bg-[#fff0e7] px-3.5 py-2.5">
        <div className="text-[10px] font-medium text-muted">Total bayar</div>
        <div className="mt-0.5 text-[17px] font-extrabold leading-none text-ink">{rupiah(order.total)}</div>
      </div>

      <div className="mt-3.5 rounded-2xl border border-line bg-white p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Landmark size={18} />
          </span>
          <div>
            <div className="text-[12.5px] font-bold leading-tight">{va.bank || "Bank SUKPay"}</div>
            <div className="mt-0.5 text-[10px] text-muted">Virtual Account pembayaran</div>
          </div>
        </div>
        <div className="mt-4 rounded-xl border border-dashed border-primary-line bg-cream px-3.5 py-3">
          <div className="text-[9.5px] font-semibold uppercase tracking-[0.8px] text-muted">Nomor Virtual Account</div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <div className="font-display text-[21px] font-extrabold tracking-[0.6px] text-ink">
              {va.number || "-"}
            </div>
            <button
              type="button"
              onClick={copyVa}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 text-[11px] font-bold text-white transition active:scale-95"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Tersalin" : "Salin"}
            </button>
          </div>
        </div>
        <p className="mt-3 text-center text-[10px] leading-relaxed text-muted">
          Transfer tepat sebesar <span className="font-bold text-ink">{rupiah(order.total)}</span>.
        </p>
      </div>

      <div className="mt-4 space-y-2.5">
        {[
          "Buka aplikasi m-banking milikmu",
          "Pilih menu Transfer ke Virtual Account",
          `Masukkan nomor VA di atas, lalu konfirmasi total ${rupiah(order.total)}`,
          "Pembayaran akan terverifikasi otomatis pada sistem asli",
        ].map((text, i) => (
          <div key={text} className="flex items-center gap-3">
            <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold leading-none text-white">
              {i + 1}
            </span>
            <span className="text-[11.5px] font-medium leading-snug text-ink">{text}</span>
          </div>
        ))}
      </div>

      <p className={`mt-4 text-center text-[10.5px] font-bold ${failed ? "text-red-600" : "text-primary"}`}>
        Status: {failed ? "Pembayaran gagal" : "Menunggu pembayaran"}
      </p>

      <div className="mt-4 space-y-2.5">
        <button type="button" onClick={() => setConfirmCancel(true)} className="inline-flex h-[46px] w-full items-center justify-center rounded-[14px] border border-[#f3b5b5] bg-white text-[13px] font-semibold text-red-600 transition hover:bg-red-50">
          Batal
        </button>
        {simulation ? (
          <div className="flex gap-2.5">
            <button type="button" onClick={finishPayment} disabled={Boolean(busy)} className="btn-primary h-[46px] min-h-0 flex-1 !text-[12px] !shadow-none">
              {busy === "success" ? "Memproses..." : "Simulasikan berhasil"}
            </button>
            <button
              type="button"
              onClick={failPayment}
              disabled={Boolean(busy)}
              className="inline-flex h-[46px] flex-1 items-center justify-center rounded-[14px] border border-line bg-white text-[12px] font-semibold text-primary transition hover:border-primary disabled:opacity-50"
            >
              {busy === "fail" ? "Memproses..." : "Uji kendala"}
            </button>
          </div>
        ) : null}
      </div>

      {confirmCancel ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-5 md:absolute animate-fade" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirmCancel(false); }}>
          <div className="animate-pop w-full max-w-[320px] rounded-[24px] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[24px] font-bold text-red-500">!</div>
            <h2 className="mt-3 text-[17px] font-extrabold">Batalkan Pembayaran?</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">Pesanan akan dibatalkan dan keranjangmu tetap tersimpan.</p>
            <div className="mt-5 flex gap-2.5">
              <button type="button" onClick={() => setConfirmCancel(false)} className="btn-outline flex-1">Lanjut Bayar</button>
              <button type="button" onClick={cancelOrder} disabled={busy === "cancel"} className="btn-primary flex-1 !bg-red-500 hover:!bg-red-600">{busy === "cancel" ? "..." : "Ya, Batalkan"}</button>
            </div>
          </div>
        </div>
      ) : null}

      {failOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-5 md:absolute animate-fade">
          <div className="animate-pop w-full max-w-[320px] rounded-[24px] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[26px] font-bold text-red-500">×</div>
            <h2 className="mt-3 text-[18px] font-extrabold">Pembayaran Gagal</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">Simulasi kendala pembayaran berhasil dijalankan. Kamu bisa mencoba lagi atau membatalkan pesanan.</p>
            <button type="button" onClick={() => setFailOpen(false)} className="btn-primary mt-5">Coba Lagi</button>
            <button type="button" onClick={() => { setFailOpen(false); setConfirmCancel(true); }} className="mt-2.5 w-full py-2 text-[12px] font-bold text-red-600">Batalkan Pembayaran</button>
          </div>
        </div>
      ) : null}

      {successOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-5 md:absolute animate-fade">
          <div className="animate-pop w-full max-w-[320px] rounded-[24px] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            </div>
            <h2 className="mt-4 text-[19px] font-extrabold">Pembayaran Berhasil!</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">Transfer Virtual Account {rupiah(order.total)} diterima. Pesananmu sudah diteruskan ke kantin.</p>
            <button type="button" onClick={() => router.replace(`/orders/${order.id}`)} className="btn-primary mt-5">Lihat Status Pesanan</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
