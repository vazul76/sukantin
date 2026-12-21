"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Star } from "lucide-react";
import { PageHeader, PhoneModal, Spinner } from "@/components/ui";
import { useCustomer } from "@/components/customer-provider";
import { rupiah } from "@/lib/format";
import type { Order } from "@/lib/types";

const LABELS = ["", "Kurang banget", "Kurang", "Cukup", "Enak", "Luar biasa!"];

export default function RatingPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const router = useRouter();
  const { notify } = useCustomer();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [thanksOpen, setThanksOpen] = useState(false);

  useEffect(() => {
    if (!Number.isFinite(id) || id <= 0) {
      setError("Pesanan tidak ditemukan");
      return;
    }
    fetch(`/api/orders/${id}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Pesanan tidak ditemukan");
        const o: Order = d.order;
        setOrder(o);
        if (o.rating) setRating(o.rating);
        if (o.rating_note) setNote(o.rating_note);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat pesanan"));
  }, [id]);

  const submit = async () => {
    if (!rating) {
      notify("Pilih bintang rating terlebih dahulu");
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${id}/rate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, note }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal mengirim rating");
      setOrder(d.order);
      setThanksOpen(true);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Terjadi kesalahan");
    } finally {
      setBusy(false);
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

  if (!order) {
    return (
      <div className="min-h-full bg-cream">
        <PageHeader backHref={`/orders/${id}`} />
        <div className="animate-pulse px-5">
          <div className="h-7 w-40 rounded bg-white" />
          <div className="mt-5 h-[330px] rounded-3xl bg-white" />
        </div>
      </div>
    );
  }

  if (!["SIAP", "SELESAI"].includes(order.status)) {
    return (
      <div className="min-h-full bg-cream">
        <PageHeader backHref={`/orders/${id}`} />
        <div className="px-5 py-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Star size={28} />
          </div>
          <h1 className="mt-4 text-[18px] font-extrabold">Rating belum tersedia</h1>
          <p className="mx-auto mt-2 max-w-[260px] text-[12px] leading-relaxed text-muted">
            Kamu bisa memberi rating setelah pesanan siap diambil atau selesai.
          </p>
          <Link href={`/orders/${id}`} className="btn-primary mt-5">Kembali ke Pesanan</Link>
        </div>
      </div>
    );
  }

  const canteenNames = Array.from(new Set(order.bills.map((b) => b.canteen_name))).join(" & ");
  const already = order.status === "SELESAI" && Boolean(order.rating);

  return (
    <div className="min-h-full bg-cream px-5 pb-8">
      <PageHeader backHref={`/orders/${id}`} />
      <h1 className="-mt-1 text-[23px] font-extrabold leading-tight tracking-[-0.3px]">Beri Rating</h1>
      <p className="mt-1.5 text-[12px] text-muted">Bagaimana kualitas pesananmu?</p>

      <div className="mt-4 rounded-[22px] border border-line bg-white p-5 text-center shadow-[0_4px_18px_rgba(33,36,43,0.04)]">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-[22px] font-extrabold text-primary">
          {(canteenNames || "S").slice(0, 1)}
        </div>
        <div className="mt-3 text-[15px] font-extrabold leading-tight">{canteenNames || "SUKAntin"}</div>
        <div className="mt-1 text-[10.5px] text-muted">
          {order.items.reduce((s, i) => s + i.qty, 0)} item · {rupiah(order.total)} · Meja {order.table_number}
        </div>

        <div className="mt-5 flex items-start justify-center gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n} bintang`}
              onClick={() => setRating(n)}
              className="flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-90"
            >
              <Star
                size={34}
                strokeWidth={1.8}
                className={n <= rating ? "text-gold" : "text-[#d9d2cb]"}
                fill={n <= rating ? "currentColor" : "none"}
              />
            </button>
          ))}
        </div>
        <div className={`mt-2 text-[12px] font-bold ${rating ? "text-primary" : "text-muted"}`}>
          {rating ? LABELS[rating] : "Ketuk bintang untuk memberi rating"}
        </div>

        <div className="mt-5 text-left">
          <label className="label" htmlFor="rating-note">Tulis pengalamanmu (opsional)</label>
          <textarea
            id="rating-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={400}
            rows={4}
            placeholder="Contoh: porsinya pas, rasanya enak, pelayanan cepat..."
            className="input"
          />
          <div className="mt-1 text-right text-[9.5px] text-muted">{note.length}/400</div>
        </div>

        <button type="button" onClick={submit} disabled={busy || !rating} className="btn-primary mt-3">
          {busy ? (
            <>
              <Spinner light /> Mengirim rating...
            </>
          ) : already ? (
            "Perbarui Rating"
          ) : (
            "Kirim Rating"
          )}
        </button>
        {already ? (
          <p className="mt-2 text-[10px] text-muted">Kamu sudah pernah memberi rating untuk pesanan ini.</p>
        ) : null}
      </div>

      <p className="mt-4 text-center text-[10px] leading-relaxed text-muted">
        Rating membantu kantin meningkatkan kualitas makanan dan pelayanan.
      </p>

      <PhoneModal open={thanksOpen} onClose={() => setThanksOpen(false)} align="center">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
          </div>
          <h2 className="mt-4 text-[19px] font-extrabold">Terima Kasih!</h2>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            Rating {rating}/5 berhasil dikirim. Pesananmu sudah selesai. Sampai jumpa di pesanan berikutnya!
          </p>
          <button
            type="button"
            onClick={() => {
              setThanksOpen(false);
              router.replace(`/orders/${id}`);
            }}
            className="btn-primary mt-5"
          >
            Kembali ke Pesanan
          </button>
        </div>
      </PhoneModal>
    </div>
  );
}
