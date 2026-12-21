"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Clock } from "lucide-react";
import { useCustomer } from "@/components/customer-provider";
import { Spinner } from "@/components/ui";
import { rupiah } from "@/lib/format";
import type { Order } from "@/lib/types";

interface PayData {
  order: Order;
  simulation: boolean;
  qris: { image: string; payload: string; merchant: string };
  va: { number: string; bank: string };
}

function formatClock(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function QrisPaymentPage() {
  const router = useRouter();
  const [orderId, setOrderId] = useState<number | null>(null);
  const [data, setData] = useState<PayData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"success" | "fail" | "cancel" | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [failOpen, setFailOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [deadline, setDeadline] = useState<number | null>(null);
  const [qrSeed, setQrSeed] = useState(0);
  const { clearCart, notify, addOrderId } = useCustomer();

  const load = useCallback(async (id: number, initial = false) => {
    try {
      const res = await fetch(`/api/orders/${id}`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Pesanan tidak ditemukan");
      if (initial && ["lunas", "batal"].includes(d.order?.payment_status || "")) {
        router.replace(`/orders/${id}`);
        return;
      }
      setData(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat pembayaran");
    }
  }, [router]);

  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("order"));
    if (!id) {
      setError("Pesanan tidak ditemukan");
      return;
    }
    setOrderId(id);
    load(id, true);
  }, [load]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!data || deadline !== null) return;
    const expiresAt = data.order.payment_expires_at
      ? new Date(data.order.payment_expires_at).getTime()
      : new Date(data.order.created_at).getTime() + 15 * 60 * 1000;
    setDeadline(expiresAt);
  }, [data, deadline]);

  const remainingSec = useMemo(() => {
    if (!data) return 900;
    const target = deadline ?? new Date(data.order.created_at).getTime() + 15 * 60 * 1000;
    return Math.max(0, Math.floor((target - now) / 1000));
  }, [data, deadline, now]);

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

  const resetQr = async () => {
    if (!orderId || busy) return;
    setBusy("success");
    try {
      const res = await fetch(`/api/orders/${orderId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "new-qr" }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal membuat QR baru");
      setData((prev) => (prev ? { ...prev, order: d.order } : prev));
      setDeadline(
        d.order.payment_expires_at
          ? new Date(d.order.payment_expires_at).getTime()
          : new Date(d.order.created_at).getTime() + 15 * 60 * 1000
      );
      setQrSeed((s) => s + 1);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Gagal membuat QR baru");
    } finally {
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
        <div className="h-6 w-44 rounded bg-white" />
        <div className="mt-5 h-16 rounded-2xl bg-white" />
        <div className="mx-auto mt-5 h-[200px] w-[200px] rounded bg-white" />
      </div>
    );
  }

  const { order, qris, simulation } = data;
  const failed = order.payment_status === "gagal";
  const expired = Boolean(data) && remainingSec === 0 && !failed && order.payment_status === "menunggu";
  const qrSrc = qris.image || `/api/qr?text=${encodeURIComponent(`${qris.payload || "SUKANTIN-DEMO-QRIS"}-${qrSeed}`)}`;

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

      <h1 className="mt-1 text-[17px] font-extrabold leading-tight tracking-[-0.2px]">Pembayaran QRIS</h1>

      <div className="mt-2.5 flex items-center justify-between rounded-[14px] bg-[#fff0e7] px-3.5 py-2.5">
        <div>
          <div className="text-[10px] font-medium text-muted">Total bayar</div>
          <div className="mt-0.5 text-[17px] font-extrabold leading-none text-ink">{rupiah(order.total)}</div>
        </div>
        <div className={`text-[10.5px] font-bold ${remainingSec === 0 ? "text-red-600" : "text-red-500"}`}>
          {formatClock(remainingSec)}
        </div>
      </div>

      <div className="mt-3 flex flex-col items-center">
        <div className="rounded-[18px] border border-line bg-white p-2 shadow-[0_4px_18px_rgba(33,36,43,0.06)]">
          <img src={qrSrc} alt="QRIS Pembayaran" className="h-[196px] w-[196px] object-contain" />
        </div>
        <p className="mt-2.5 text-center text-[10px] text-muted">Scan QR di atas dengan aplikasi pembayaranmu</p>
      </div>

      <div className="mt-4 space-y-2.5">
        {[
          "Buka aplikasi e-wallet / m-banking",
          "Pilih Scan / QRIS",
          "Arahkan kamera ke kode di atas",
          "Konfirmasi pembayaran sesuai total di atas",
        ].map((text, i) => (
          <div key={text} className="flex items-center gap-3">
            <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold leading-none text-white">
              {i + 1}
            </span>
            <span className="text-[11.5px] font-medium leading-snug text-ink">{text}</span>
          </div>
        ))}
      </div>

      <p className={`mt-4 text-center text-[10.5px] font-bold ${failed || expired ? "text-red-600" : "text-primary"}`}>
        Status: {failed ? "Pembayaran gagal" : expired ? "Pembayaran kadaluarsa" : "Menunggu pembayaran"}
      </p>

      <div className="mt-4 space-y-2.5">
        <a
          href={qrSrc}
          download={`qris-sukantin-${order.code}.png`}
          className={`btn-primary !bg-[#cc4a10] hover:!bg-[#b6400c] ${expired ? "pointer-events-none opacity-40" : ""}`}
        >
          Download QR
        </a>
        <button
          type="button"
          onClick={() => setConfirmCancel(true)}
          className="inline-flex h-[46px] w-full items-center justify-center rounded-[14px] border border-[#f3b5b5] bg-white text-[13px] font-semibold text-red-600 transition hover:bg-red-50"
        >
          Batal
        </button>
        {simulation ? (
          <div className="flex gap-2.5 pt-0.5">
            <button type="button" onClick={finishPayment} disabled={Boolean(busy) || expired} className="btn-primary h-[46px] min-h-0 flex-1 !text-[12px] !shadow-none disabled:opacity-50">
              {busy === "success" ? "Memproses..." : "Simulasikan berhasil"}
            </button>
            <button
              type="button"
              onClick={failPayment}
              disabled={Boolean(busy) || expired}
              className="inline-flex h-[46px] flex-1 items-center justify-center rounded-[14px] border border-line bg-white text-[12px] font-semibold text-primary transition hover:border-primary disabled:opacity-50"
            >
              {busy === "fail" ? "Memproses..." : "Uji kendala"}
            </button>
          </div>
        ) : null}
        {simulation ? (
          <button
            type="button"
            onClick={() => setDeadline(Date.now())}
            disabled={Boolean(busy)}
            className="mt-2.5 w-full py-2 text-[11px] font-bold text-muted underline decoration-line underline-offset-2 disabled:opacity-50"
          >
            Uji kedaluwarsa QRIS (simulasi)
          </button>
        ) : null}
      </div>

      {/* Cancel confirmation */}
      {confirmCancel ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-5 md:absolute animate-fade" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirmCancel(false); }}>
          <div className="animate-pop w-full max-w-[320px] rounded-[24px] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500 text-[24px] font-bold">!</div>
            <h2 className="mt-3 text-[17px] font-extrabold">Batalkan Pembayaran?</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">Pesanan akan dibatalkan dan keranjangmu tetap tersimpan. Kamu bisa checkout ulang nanti.</p>
            <div className="mt-5 flex gap-2.5">
              <button type="button" onClick={() => setConfirmCancel(false)} className="btn-outline flex-1">Lanjut Bayar</button>
              <button type="button" onClick={cancelOrder} disabled={busy === "cancel"} className="btn-primary flex-1 !bg-red-500 hover:!bg-red-600">{busy === "cancel" ? "..." : "Ya, Batalkan"}</button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Failure modal */}
      {failOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-5 md:absolute animate-fade">
          <div className="animate-pop w-full max-w-[320px] rounded-[24px] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[26px] font-bold text-red-500">×</div>
            <h2 className="mt-3 text-[18px] font-extrabold">Pembayaran QRIS Gagal</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">Simulasi kendala pembayaran berhasil dijalankan. Kamu bisa mencoba lagi atau membatalkan pesanan.</p>
            <button type="button" onClick={() => setFailOpen(false)} className="btn-primary mt-5">Coba Lagi</button>
            <button type="button" onClick={() => { setFailOpen(false); setConfirmCancel(true); }} className="mt-2.5 w-full py-2 text-[12px] font-bold text-red-600">Batalkan Pembayaran</button>
          </div>
        </div>
      ) : null}

      {/* Expired QR modal */}
      {expired ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-5 md:absolute animate-fade">
          <div className="animate-pop w-full max-w-[350px] rounded-[24px] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
              <Clock size={28} />
            </div>
            <h2 className="mt-3 text-[19px] font-extrabold">QRIS kedaluwarsa</h2>
            <div className="mt-4 rounded-[14px] bg-[#fdf8f4] p-4 text-left">
              <div className="text-[11px] font-bold text-muted">Pesanan belum dibayar</div>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                Kode QR ini sudah tidak berlaku. Buat kode baru untuk melanjutkan pembayaran.
              </p>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[12px]">
                <span className="text-muted">Total bayar</span>
                <span className="font-extrabold">{rupiah(order.total)}</span>
              </div>
            </div>
            <button type="button" onClick={resetQr} disabled={busy === "success"} className="btn-primary mt-4">
              {busy === "success" ? (
                <>
                  <Spinner light /> Memproses...
                </>
              ) : (
                "Buat QR baru"
              )}
            </button>
            <button type="button" onClick={() => router.push("/cart")} className="btn-outline mt-2.5">
              Ganti metode pembayaran
            </button>
            <button
              type="button"
              onClick={failPayment}
              disabled={Boolean(busy)}
              className="mt-2.5 w-full py-2 text-[12px] font-bold text-red-600"
            >
              Uji pembayaran gagal
            </button>
          </div>
        </div>
      ) : null}

      {/* Success modal */}
      {successOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-5 md:absolute animate-fade">
          <div className="animate-pop w-full max-w-[320px] rounded-[24px] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            </div>
            <h2 className="mt-4 text-[19px] font-extrabold">Pembayaran Berhasil!</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">Pembayaran QRIS {rupiah(order.total)} diterima. Pesananmu sudah diteruskan ke kantin.</p>
            <button type="button" onClick={() => router.replace(`/orders/${order.id}`)} className="btn-primary mt-5">Lihat Status Pesanan</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
