"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, RefreshCw, Search, Star, XCircle } from "lucide-react";
import type { Order } from "@/lib/types";
import { formatDateTime, rupiah } from "@/lib/format";
import { AdminTitle, LoadingBlock, StatusPill, methodLabel, useAdminToast } from "@/components/admin-ui";

interface OrdersResponse {
  orders: Order[];
  summary: {
    total: number;
    diterima: number;
    diproses: number;
    siap: number;
    selesai: number;
    cancelRequested: number;
    revenue: number;
  };
}

const TABS: Array<{ key: string; label: string }> = [
  { key: "all", label: "Semua" },
  { key: "DITERIMA", label: "Baru" },
  { key: "DIPROSES", label: "Diproses" },
  { key: "SIAP", label: "Siap" },
  { key: "SELESAI", label: "Selesai" },
  { key: "DIBATALKAN", label: "Dibatalkan" },
  { key: "cancel", label: "Minta Batal" },
];

export default function AdminOrdersPage() {
  const [data, setData] = useState<OrdersResponse | null>(null);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { notify, toastNode } = useAdminToast();

  const load = useCallback(async (silent = true) => {
    try {
      if (!silent) setRefreshing(true);
      const res = await fetch("/api/admin/orders", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const d = await res.json();
      if (d.orders) setData(d);
    } catch {
      // ignore polling errors
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const f = new URLSearchParams(window.location.search).get("filter");
    if (f === "cancel") setFilter("cancel");
    load(false);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 4500);
    const onFocus = () => load(true);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const orders = data?.orders || [];

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length, cancel: 0 };
    for (const o of orders) {
      c[o.status] = (c[o.status] || 0) + 1;
      if (o.cancel_state === "requested" && o.status !== "DIBATALKAN") c.cancel += 1;
    }
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === "cancel") {
        if (!(o.cancel_state === "requested" && o.status !== "DIBATALKAN")) return false;
      } else if (filter !== "all" && o.status !== filter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        o.code,
        o.table_number,
        ...o.items.map((i) => i.name),
        ...o.bills.map((b) => `${b.canteen_name} ${b.queue_no}`),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [orders, filter, query]);

  const act = async (order: Order, action: string, successMsg: string) => {
    const key = `${order.id}-${action}`;
    if (busyKey) return;
    if (action === "approve-cancel" && !window.confirm(`Setujui pembatalan pesanan ${order.code}? Pesanan akan dibatalkan.`)) return;
    setBusyKey(key);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal memperbarui pesanan");
      await load(true);
      notify(successMsg);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal memperbarui pesanan");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div>
      <AdminTitle
        title="Pesanan Masuk"
        description="Pantau pesanan real-time, proses pesanan, tandai siap diambil, dan tanggapi permintaan pembatalan pelanggan."
        action={
          <button type="button" onClick={() => load(false)} disabled={refreshing} className="a-btn-outline">
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Muat ulang
          </button>
        }
      />

      {!data ? (
        <LoadingBlock label="Memuat pesanan..." />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-1.5 rounded-2xl border border-line bg-white p-1.5">
            {TABS.map((t) => {
              const active = filter === t.key;
              const count = counts[t.key] || 0;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilter(t.key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-semibold transition ${
                    active ? "bg-primary text-white shadow-[0_4px_10px_rgba(233,83,13,0.22)]" : "text-muted hover:bg-cream hover:text-ink"
                  }`}
                >
                  {t.label}
                  <span className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${active ? "bg-white/20 text-white" : "bg-[#f4f1ee] text-muted"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] max-w-md flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari kode pesanan, meja, menu, kantin..."
                className="input !h-10 !rounded-xl !pl-9"
              />
            </div>
            <div className="ml-auto text-[11px] text-muted">
              Menampilkan <b className="text-ink">{filtered.length}</b> dari {orders.length} pesanan · pendapatan{" "}
              <b className="text-primary">{rupiah(data.summary.revenue)}</b>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="a-card px-5 py-14 text-center">
              <p className="text-[13.5px] font-bold text-ink">Tidak ada pesanan pada filter ini.</p>
              <p className="mt-1 text-[11.5px] text-muted">
                {orders.length === 0 ? "Pesanan pelanggan yang sudah dibayar akan muncul di sini." : "Coba pilih tab lain atau ubah kata pencarian."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((o) => {
                const cancelRequested = o.cancel_state === "requested" && o.status !== "DIBATALKAN";
                const canProcess = o.status === "DITERIMA";
                const canReady = o.status === "DIPROSES";
                const itemCount = o.items.reduce((s, i) => s + i.qty, 0);
                const payStatusLabel =
                  o.payment_status === "lunas" ? "Lunas" : o.payment_status === "menunggu" ? "Belum Lunas" : o.payment_status === "gagal" ? "Gagal" : "Batal";
                return (
                  <div key={o.id} className={`a-card overflow-hidden ${cancelRequested ? "ring-2 ring-amber-300" : ""}`}>
                    <div className="p-4 md:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13.5px] font-extrabold text-ink">#{o.id} · {o.code}</span>
                            <StatusPill status={o.status} />
                            {cancelRequested ? (
                              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">Minta Batal</span>
                            ) : null}
                            {o.cancel_state === "rejected" && o.status !== "DIBATALKAN" ? (
                              <span className="rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-bold text-red-600">Batal ditolak</span>
                            ) : null}
                            {o.rating ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-[10px] font-bold text-amber-700">
                                <Star size={11} fill="currentColor" strokeWidth={0} /> {o.rating}/5
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-muted">
                            <span>{formatDateTime(o.created_at)}</span>
                            <span>Meja <b className="text-ink">{o.table_number || "-"}</b></span>
                            <span>
                              {methodLabel(o.payment_method)} ·{" "}
                              <span className={o.payment_status === "lunas" ? "font-bold text-emerald-600" : "font-bold text-primary"}>{payStatusLabel}</span>
                            </span>
                            <span>{itemCount} item</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[18px] font-extrabold leading-none text-primary">{rupiah(o.total)}</div>
                          {o.payment_method === "cash" && o.bills.length > 0 ? (
                            <div className="mt-1 text-[10px] text-muted">
                              {o.bills.filter((b) => b.cash_status === "lunas").length}/{o.bills.length} tagihan tunai lunas
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {cancelRequested ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11.5px] font-medium text-amber-800">
                          <span>Pelanggan meminta pembatalan pesanan. Setujui untuk membatalkan, atau tolak agar pesanan tetap diproses.</span>
                        </div>
                      ) : null}

                      <div className="mt-3.5 grid gap-3 lg:grid-cols-[1.55fr_1fr]">
                        <div className="rounded-xl border border-line bg-[#fcfaf8] p-3.5">
                          <div className="text-[9.5px] font-bold uppercase tracking-[0.8px] text-muted">Item Pesanan</div>
                          <div className="mt-2 space-y-2">
                            {o.items.map((it) => (
                              <div key={it.id} className="flex items-start justify-between gap-3 text-[11.5px]">
                                <div className="min-w-0">
                                  <div className="font-semibold text-ink">
                                    <span className="font-extrabold text-primary">{it.qty}×</span> {it.name}
                                    <span className="ml-1.5 text-[9.5px] font-medium text-muted">({it.canteen_name})</span>
                                  </div>
                                  {it.note ? <div className="mt-0.5 text-[10px] italic text-muted">Catatan: {it.note}</div> : null}
                                </div>
                                <div className="shrink-0 font-semibold text-ink">{rupiah(it.price * it.qty)}</div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="rounded-xl border border-line p-3.5">
                            <div className="text-[9.5px] font-bold uppercase tracking-[0.8px] text-muted">Antrean Kantin</div>
                            <div className="mt-2 space-y-1.5">
                              {o.bills.map((b) => (
                                <div key={b.id} className="flex items-center justify-between gap-2 text-[11.5px]">
                                  <span className="font-semibold text-ink">
                                    {b.canteen_name} <span className="text-primary">#{b.queue_no}</span>
                                  </span>
                                  <span className="flex items-center gap-2">
                                    <span className="text-[10px] text-muted">{rupiah(b.subtotal)}</span>
                                    {o.payment_method === "cash" ? (
                                      <span
                                        className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                                          b.cash_status === "lunas" ? "bg-emerald-50 text-emerald-700" : "bg-primary-soft text-primary"
                                        }`}
                                      >
                                        {b.cash_status === "lunas" ? "Lunas" : "Belum bayar"}
                                      </span>
                                    ) : null}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {o.rating ? (
                            <div className="rounded-xl border border-gold/30 bg-amber-50/60 p-3">
                              <div className="flex items-center gap-1 text-gold">
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <Star key={n} size={12} fill={o.rating! >= n ? "currentColor" : "none"} strokeWidth={1.8} />
                                ))}
                                <span className="ml-1 text-[10px] font-bold text-amber-800">{o.rating}/5</span>
                              </div>
                              {o.rating_note ? <p className="mt-1 text-[10.5px] italic leading-relaxed text-amber-900/80">“{o.rating_note}”</p> : null}
                            </div>
                          ) : null}

                          {o.status === "SIAP" ? (
                            <div className="rounded-xl bg-sky-50 px-3 py-2.5 text-[10.5px] font-medium text-sky-700">
                              Pesanan sudah siap. Menunggu pelanggan mengambil & memberi rating.
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {cancelRequested || canProcess || canReady ? (
                        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3.5">
                          {cancelRequested ? (
                            <>
                              <button
                                type="button"
                                onClick={() => act(o, "reject-cancel", "Permintaan pembatalan ditolak")}
                                disabled={Boolean(busyKey)}
                                className="a-btn-outline"
                              >
                                {busyKey === `${o.id}-reject-cancel` ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={14} />}
                                Tolak Pembatalan
                              </button>
                              <button
                                type="button"
                                onClick={() => act(o, "approve-cancel", "Pesanan dibatalkan")}
                                disabled={Boolean(busyKey)}
                                className="a-btn-danger"
                              >
                                {busyKey === `${o.id}-approve-cancel` ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                                Setujui Pembatalan
                              </button>
                            </>
                          ) : null}
                          {canProcess ? (
                            <button
                              type="button"
                              onClick={() => act(o, "process", "Pesanan mulai diproses")}
                              disabled={Boolean(busyKey)}
                              className="a-btn"
                            >
                              {busyKey === `${o.id}-process` ? <Loader2 size={14} className="animate-spin" /> : null}
                              Proses Pesanan
                            </button>
                          ) : null}
                          {canReady ? (
                            <button
                              type="button"
                              onClick={() => act(o, "ready", "Pesanan ditandai siap diambil")}
                              disabled={Boolean(busyKey)}
                              className="a-btn"
                            >
                              {busyKey === `${o.id}-ready` ? <Loader2 size={14} className="animate-spin" /> : null}
                              Tandai Siap Diambil
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {toastNode}
    </div>
  );
}
