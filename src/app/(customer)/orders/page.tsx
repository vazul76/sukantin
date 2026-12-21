"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, ClipboardList } from "lucide-react";
import { useCustomer } from "@/components/customer-provider";
import { EmptyState, Logo, StatusBadge } from "@/components/ui";
import { rupiah } from "@/lib/format";
import type { Order } from "@/lib/types";

export default function OrdersPage() {
  const { ready, orderIds } = useCustomer();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const idsKey = orderIds.join(",");

  useEffect(() => {
    if (!ready) return;
    if (!orderIds.length) {
      setOrders([]);
      return;
    }
    let alive = true;
    const ids = orderIds.join(",");

    const fetchOrders = () => {
      if (document.visibilityState === "hidden") return;
      fetch(`/api/orders?ids=${encodeURIComponent(ids)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (alive) setOrders(d.orders || []);
        })
        .catch(() => {
          if (alive) setOrders((prev) => prev ?? []);
        });
    };

    fetchOrders();
    const timer = setInterval(fetchOrders, 4000);
    window.addEventListener("focus", fetchOrders);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("focus", fetchOrders);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, idsKey]);

  const visible = (orders || []).filter((o) => !(o.status === "DIBATALKAN" && o.payment_status === "batal"));

  return (
    <div className="min-h-full bg-cream px-5 pb-8">
      <div className="flex h-[66px] items-center justify-center">
        <Logo />
      </div>
      <h1 className="-mt-1 text-[23px] font-extrabold leading-none tracking-[-0.3px]">Pesanan Saya</h1>

      {!ready || orders === null ? (
        <div className="mt-5 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-[104px] animate-pulse rounded-2xl border border-line bg-white" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="pt-10">
          <EmptyState
            icon={<ClipboardList size={34} strokeWidth={1.8} />}
            title="Belum ada pesanan"
            description="Pesanan yang sudah kamu bayar akan muncul di sini. Yuk mulai pesan dari kantin favoritmu."
            action={
              <Link href="/menu" className="btn-primary">
                Lihat Menu
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {visible.flatMap((o) =>
            (o.bills.length ? o.bills : [null]).map((bill, idx) => {
              const pending = o.status === "MENUNGGU_PEMBAYARAN";
              const payHref = pending
                ? `/pay/${o.payment_method === "qris" ? "qris" : o.payment_method === "va" ? "va" : "cash"}?order=${o.id}`
                : `/orders/${o.id}`;
              const title = bill ? `${bill.canteen_name} #${bill.queue_no}` : `Pesanan ${o.code}`;
              const subtotal = bill ? bill.subtotal : o.total;
              return (
                <div key={`${o.id}-${bill?.id ?? idx}`} className="rounded-2xl border border-line bg-white p-3.5 shadow-[0_2px_8px_rgba(33,36,43,0.02)]">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="truncate text-[14px] font-bold leading-tight text-ink">{title}</h2>
                    <StatusBadge status={o.status} cancelState={o.cancel_state} />
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-2">
                    <div>
                      <div className="text-[9.5px] text-muted">Subtotal</div>
                      <div className="mt-0.5 text-[13px] font-extrabold leading-none text-primary">{rupiah(subtotal)}</div>
                    </div>
                    <Link href={payHref} className="inline-flex items-center gap-0.5 pb-0.5 text-[11px] font-bold text-primary">
                      {pending ? "Lanjutkan bayar" : "Lihat detail"} <ChevronRight size={13} strokeWidth={2.6} />
                    </Link>
                  </div>
                  {pending ? (
                    <p className="mt-2.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[10px] font-medium text-amber-700">
                      Pembayaran belum selesai. Selesaikan sebelum batas waktu 15 menit.
                    </p>
                  ) : null}
                  {o.cancel_state === "rejected" && o.status !== "DIBATALKAN" ? (
                    <p className="mt-2.5 rounded-lg bg-red-50 px-2.5 py-1.5 text-[10px] font-medium text-red-600">
                      Permintaan pembatalan ditolak kantin. Pesanan tetap diproses.
                    </p>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
