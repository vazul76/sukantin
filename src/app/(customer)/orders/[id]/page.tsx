"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Check, ChevronDown, Clock, Star } from "lucide-react";
import { PageHeader, PhoneModal, Spinner } from "@/components/ui";
import { useCustomer } from "@/components/customer-provider";
import { rupiah } from "@/lib/format";
import type { Order } from "@/lib/types";

interface DetailResponse {
  order: Order;
  simulation: boolean;
}

const METHOD_LABEL: Record<string, string> = { qris: "QRIS", va: "Transfer VA", cash: "Tunai" };

function BagIllustration({ muted = false }: { muted?: boolean }) {
  return (
    <div className="relative mx-auto h-[92px] w-[152px]" aria-hidden>
      <div
        className={`absolute left-1/2 top-0 h-[50px] w-[92px] -translate-x-1/2 rounded-t-full ${
          muted ? "bg-slate-300" : "bg-primary"
        }`}
      />
      <div className="absolute left-1/2 top-[11px] h-[18px] w-[34px] -translate-x-1/2 rounded-full bg-cream" />
      <div
        className={`absolute bottom-0 left-0 flex h-[64px] w-[152px] items-center justify-center rounded-[18px] ${
          muted ? "bg-slate-400" : "bg-primary-dark"
        }`}
      >
        <span className="text-[19px] font-extrabold tracking-[-0.2px] text-white">SUKAntin</span>
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const router = useRouter();
  const { notify } = useCustomer();
  const [data, setData] = useState<DetailResponse | null>(null);
  const [error, setError] = useState("");
  const [itemsOpen, setItemsOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [blockedCancelOpen, setBlockedCancelOpen] = useState(false);
  const [busy, setBusy] = useState<"cancel" | "ready" | null>(null);

  const load = useCallback(async () => {
    if (!Number.isFinite(id) || id <= 0) {
      setError("Pesanan tidak ditemukan");
      return;
    }
    try {
      const res = await fetch(`/api/orders/${id}`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Pesanan tidak ditemukan");
      setData(d);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat pesanan");
    }
  }, [id]);

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 4000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const submitCancel = async () => {
    if (busy) return;
    setBusy("cancel");
    try {
      const res = await fetch(`/api/orders/${id}/cancel`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal mengirim permintaan pembatalan");
      setData((prev) => (prev ? { ...prev, order: d.order } : prev));
      setCancelOpen(false);
      notify("Permintaan pembatalan dikirim ke kantin");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Terjadi kesalahan");
    } finally {
      setBusy(null);
    }
  };

  const simulateReady = async () => {
    if (busy) return;
    setBusy("ready");
    try {
      const res = await fetch(`/api/orders/${id}/ready`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal mengubah status");
      setData((prev) => (prev ? { ...prev, order: d.order } : prev));
      notify("Pesanan ditandai siap diambil (simulasi)");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Terjadi kesalahan");
    } finally {
      setBusy(null);
    }
  };

  if (error) {
    return (
      <div className="min-h-full bg-cream">
        <PageHeader backHref="/orders" />
        <div className="px-5 py-10 text-center">
          <p className="text-sm font-semibold text-ink">{error}</p>
          <Link href="/orders" className="btn-primary mt-4">Lihat Pesanan Saya</Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-full bg-cream">
        <PageHeader backHref="/orders" />
        <div className="animate-pulse px-5">
          <div className="mx-auto h-[92px] w-[152px] rounded-[18px] bg-white" />
          <div className="mx-auto mt-4 h-6 w-48 rounded bg-white" />
          <div className="mt-8 h-20 rounded-2xl bg-white" />
          <div className="mt-4 h-40 rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  const { order, simulation } = data;
  const status = order.status;
  const pending = status === "MENUNGGU_PEMBAYARAN";
  const cancelled = status === "DIBATALKAN";
  const ready = status === "SIAP";
  const done = status === "SELESAI";
  const activeFlow = !pending && !cancelled;
  const cancelRequested = order.cancel_state === "requested" && !cancelled;
  const cancelRejected = order.cancel_state === "rejected" && !cancelled;
  const canRequestCancel = status === "DITERIMA" && !cancelRequested;
  const canShowCancel = activeFlow && status !== "SELESAI";

  let title = "Pesanan Diterima";
  if (pending) title = "Menunggu Pembayaran";
  else if (status === "DIPROSES") title = "Pesanan Diproses";
  else if (ready) title = "Pesanan Siap Diambil";
  else if (done) title = "Pesanan Selesai";
  else if (cancelled) title = "Pesanan Dibatalkan";

  const progress = done || ready ? 2 : status === "DIPROSES" ? 1 : 0;
  const payHref = `/pay/${order.payment_method === "qris" ? "qris" : order.payment_method === "va" ? "va" : "cash"}?order=${order.id}`;
  const canteenCount = new Set(order.items.map((i) => i.canteen_id)).size;

  return (
    <div className="min-h-full bg-cream px-5 pb-8">
      <PageHeader backHref="/orders" />

      <div className="pt-1 text-center">
        <BagIllustration muted={cancelled} />
        <h1 className="mt-3.5 text-[20px] font-extrabold leading-tight tracking-[-0.3px]">{title}</h1>
        {cancelRequested ? (
          <div className="mx-auto mt-2.5 max-w-[300px] rounded-xl bg-amber-50 px-3 py-2 text-[10.5px] font-medium leading-relaxed text-amber-700">
            Permintaan pembatalan sedang menunggu konfirmasi kantin.
          </div>
        ) : null}
        {cancelRejected ? (
          <div className="mx-auto mt-2.5 max-w-[300px] rounded-xl bg-red-50 px-3 py-2 text-[10.5px] font-medium leading-relaxed text-red-600">
            Pembatalan ditolak kantin. Pesanan tetap diproses.
          </div>
        ) : null}
      </div>

      {activeFlow ? (
        <div className="relative mx-auto mt-5 flex max-w-[292px] items-start justify-between">
          <div className="absolute left-[16.6%] right-[16.6%] top-[16px] h-[3px] rounded-full bg-[#e6ddd5]" />
          <div
            className="absolute left-[16.6%] top-[16px] h-[3px] rounded-full bg-primary transition-all duration-500"
            style={{ width: progress === 0 ? "0%" : progress === 1 ? "33.4%" : "66.8%" }}
          />
          <StepNode
            label="Diterima"
            state="done"
          />
          <StepNode
            label="Diproses"
            state={status === "DIPROSES" ? "current" : progress >= 1 ? "done" : "upcoming"}
          />
          <StepNode
            label="Siap"
            state={ready || done ? "done" : "upcoming"}
          />
        </div>
      ) : null}

      <div className="mt-5 rounded-[18px] border border-line bg-white p-4 shadow-[0_2px_10px_rgba(33,36,43,0.02)]">
        <div className="text-[9.5px] font-medium text-muted">No. Antrean:</div>
        <div className="mt-1 space-y-1">
          {order.bills.length > 0 ? (
            order.bills.map((b) => (
              <div key={b.id} className="text-[14px] font-extrabold leading-tight text-ink">
                {b.canteen_name} #{b.queue_no}
              </div>
            ))
          ) : (
            <div className="text-[14px] font-extrabold leading-tight text-ink">-</div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setItemsOpen((v) => !v)}
          className="mt-2.5 flex w-full items-center justify-between rounded-[10px] bg-[#fff1e9] px-3 py-2.5 text-[10.5px] font-semibold text-primary"
        >
          Menu pesanan
          <ChevronDown size={15} strokeWidth={2.4} className={`transition-transform ${itemsOpen ? "rotate-180" : ""}`} />
        </button>

        {itemsOpen ? (
          <div className="mt-2 space-y-2 rounded-xl border border-line bg-cream/50 p-2.5">
            {order.items.map((item, idx) => {
              const prev = idx > 0 ? order.items[idx - 1] : null;
              const showCanteen = canteenCount > 1 && (!prev || prev.canteen_id !== item.canteen_id);
              return (
                <div key={item.id}>
                  {showCanteen ? (
                    <div className="mb-1 mt-1 text-[9px] font-bold uppercase tracking-wide text-primary first:mt-0">{item.canteen_name}</div>
                  ) : null}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-semibold leading-snug text-ink">
                        <span className="font-bold text-primary">{item.qty}x</span> {item.name}
                      </div>
                      {item.note ? <div className="mt-0.5 text-[9.5px] italic text-muted">Catatan: {item.note}</div> : null}
                    </div>
                    <div className="shrink-0 text-[11px] font-semibold text-ink">{rupiah(item.price * item.qty)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <div className="text-[9.5px] font-medium text-muted">Meja:</div>
            <div className="mt-0.5 text-[16px] font-extrabold leading-none text-ink">{order.table_number || "-"}</div>
          </div>
          <div className="text-right text-[10.5px] font-medium text-muted">
            Metode: <span className="text-ink">{METHOD_LABEL[order.payment_method] || order.payment_method}</span> ·{" "}
            <span className={order.payment_status === "lunas" ? "font-bold text-emerald-600" : "font-bold text-primary"}>
              {order.payment_status === "lunas" ? "Lunas" : order.payment_status === "gagal" ? "Gagal" : order.payment_status === "batal" ? "Batal" : "Belum Lunas"}
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-[11px]">
          <span className="text-muted">Total pembayaran</span>
          <span className="font-extrabold text-ink">{rupiah(order.total)}</span>
        </div>
      </div>

      {done ? (
        <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-center">
          <div className="flex items-center justify-center gap-0.5 text-gold">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star key={n} size={16} fill={(order.rating || 0) >= n ? "currentColor" : "none"} strokeWidth={2} />
            ))}
          </div>
          <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">
            Terima kasih! Pesanan selesai dengan rating {order.rating || "-"}/5.
          </p>
          {order.rating_note ? <p className="mt-1 text-[10.5px] italic text-emerald-700/80">“{order.rating_note}”</p> : null}
        </div>
      ) : null}

      {cancelled ? (
        <div className="mt-3 rounded-2xl border border-line bg-white p-3.5 text-center text-[11px] leading-relaxed text-muted">
          Pesanan telah dibatalkan{order.cancel_state === "approved" ? " dan disetujui kantin" : ""}. Jika kamu sudah membayar, hubungi admin untuk proses refund.
        </div>
      ) : null}

      {ready ? (
        <div className="mt-3 rounded-2xl border border-primary-line bg-primary-soft p-3.5 text-center text-[11px] font-medium leading-relaxed text-ink">
          Pesananmu sudah siap! Ambil di kantin dengan menunjukkan nomor antrean, lalu beri rating setelah menikmati pesanan.
        </div>
      ) : null}

      {pending ? (
        <p className="mt-3 text-center text-[10.5px] leading-relaxed text-muted">
          Selesaikan pembayaran sebelum batas waktu agar pesanan diproses kantin.
        </p>
      ) : null}

      <div className="mt-4 space-y-2.5">
        {pending ? (
          <Link href={payHref} className="btn-primary">Lanjutkan Pembayaran</Link>
        ) : null}

        {canShowCancel && cancelRequested ? (
          <button type="button" disabled className="inline-flex h-[46px] w-full items-center justify-center rounded-[14px] border border-line bg-[#f4f1ee] text-[12.5px] font-semibold text-muted">
            Menunggu Konfirmasi Pembatalan
          </button>
        ) : null}

        {canShowCancel && canRequestCancel ? (
          <button
            type="button"
            onClick={() => setCancelOpen(true)}
            className="inline-flex h-[46px] w-full items-center justify-center rounded-[14px] border border-[#f3b5b5] bg-white text-[12.5px] font-semibold text-red-600 transition hover:bg-red-50"
          >
            Batalkan Pesanan
          </button>
        ) : null}

        {canShowCancel && !canRequestCancel && !cancelRequested ? (
          <button
            type="button"
            onClick={() => setBlockedCancelOpen(true)}
            className="inline-flex h-[46px] w-full items-center justify-center rounded-[14px] border border-[#f3b5b5] bg-white text-[12.5px] font-semibold text-red-600 transition hover:bg-red-50"
          >
            Batalkan Pesanan
          </button>
        ) : null}

        {activeFlow ? (
          <button type="button" onClick={() => router.push("/orders")} className="btn-dark !h-[48px] !min-h-0">
            Tutup
          </button>
        ) : null}

        {activeFlow && simulation && (status === "DITERIMA" || status === "DIPROSES") ? (
          <button type="button" onClick={simulateReady} disabled={busy === "ready"} className="btn-primary">
            {busy === "ready" ? (
              <>
                <Spinner light /> Memproses...
              </>
            ) : (
              "Simulasikan pesanan siap"
            )}
          </button>
        ) : null}

        {ready ? (
          <Link href={`/orders/${order.id}/rating`} className="btn-primary">
            Beri Rating
          </Link>
        ) : null}

        {done ? (
          <>
            <Link href="/menu" className="btn-primary">Pesan Lagi</Link>
            <button type="button" onClick={() => router.push("/orders")} className="btn-outline">Kembali ke Pesanan Saya</button>
          </>
        ) : null}

        {cancelled ? (
          <>
            <Link href="/menu" className="btn-primary">Pesan Lagi</Link>
            <button type="button" onClick={() => router.push("/orders")} className="btn-outline">Kembali ke Pesanan Saya</button>
          </>
        ) : null}
      </div>

      <PhoneModal open={cancelOpen} onClose={() => setCancelOpen(false)} align="center">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[24px] font-bold text-red-500">!</div>
          <h2 className="mt-3 text-[18px] font-extrabold">Batalkan Pesanan?</h2>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            Permintaan pembatalan akan dikirim ke kantin. Pesanan yang sedang diproses bisa saja ditolak.
          </p>
          <div className="mt-5 flex gap-2.5">
            <button type="button" onClick={() => setCancelOpen(false)} className="btn-outline flex-1">
              Kembali
            </button>
            <button type="button" onClick={submitCancel} disabled={busy === "cancel"} className="btn-primary flex-1 !bg-red-500 hover:!bg-red-600">
              {busy === "cancel" ? "Mengirim..." : "Ajukan Pembatalan"}
            </button>
          </div>
        </div>
      </PhoneModal>

      <PhoneModal open={blockedCancelOpen} onClose={() => setBlockedCancelOpen(false)} align="center">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#fdebe0] text-[28px] font-bold text-primary">!</div>
          <p className="mt-3 text-[10px] font-bold tracking-wide text-primary">PEMBATALAN TIDAK TERSEDIA</p>
          <h2 className="mt-1 text-[18px] font-extrabold">Pesanan tidak dapat dibatalkan</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            Pesanan sudah diproses atau siap diantar. Pembatalan hanya dapat dilakukan saat status pesanan masih Diterima.
          </p>
          <button type="button" onClick={() => setBlockedCancelOpen(false)} className="btn-primary mt-5 w-full">
            Mengerti
          </button>
        </div>
      </PhoneModal>
    </div>
  );
}

function StepNode({ label, state }: { label: string; state: "done" | "current" | "upcoming" }) {
  const base = "relative z-10 flex h-[34px] w-[34px] items-center justify-center rounded-full";
  return (
    <div className="flex w-1/3 flex-col items-center">
      {state === "done" ? (
        <div className={`${base} bg-primary text-white shadow-[0_4px_10px_rgba(233,83,13,0.25)]`}>
          <Check size={16} strokeWidth={3} />
        </div>
      ) : state === "current" ? (
        <div className={`${base} bg-primary text-white shadow-[0_4px_10px_rgba(233,83,13,0.25)]`}>
          <Clock size={16} strokeWidth={2.4} />
        </div>
      ) : (
        <div className={`${base} bg-[#e9e1da] text-[#a79e96]`}>
          {label === "Diproses" ? <Clock size={16} strokeWidth={2.4} /> : <Check size={16} strokeWidth={2.6} />}
        </div>
      )}
      <span className={`mt-2 text-[10px] ${state === "upcoming" ? "font-medium text-muted" : "font-bold text-ink"}`}>{label}</span>
    </div>
  );
}
