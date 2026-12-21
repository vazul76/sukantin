"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  ChefHat,
  ClipboardList,
  GalleryHorizontalEnd,
  QrCode,
  ReceiptText,
  ScanBarcode,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";
import type { Banner, MenuItem, Order } from "@/lib/types";
import { rupiah, timeAgo } from "@/lib/format";
import { AdminTitle, LoadingBlock, StatusPill, methodLabel } from "@/components/admin-ui";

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

export default function AdminDashboardPage() {
  const [ordersData, setOrdersData] = useState<OrdersResponse | null>(null);
  const [menus, setMenus] = useState<MenuItem[] | null>(null);
  const [banners, setBanners] = useState<Banner[] | null>(null);

  useEffect(() => {
    let alive = true;
    const loadOrders = () => {
      fetch("/api/admin/orders", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (alive && d.orders) setOrdersData(d);
        })
        .catch(() => {});
    };
    loadOrders();
    const timer = setInterval(loadOrders, 5000);
    Promise.all([
      fetch("/api/admin/menus", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/banners", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([m, b]) => {
        if (!alive) return;
        setMenus(m.menus || []);
        setBanners(b.banners || []);
      })
      .catch(() => {});
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const summary = ordersData?.summary;
  const recent = (ordersData?.orders || []).slice(0, 6);
  const activeBanners = (banners || []).filter((b) => b.is_active).length;
  const availableMenus = (menus || []).filter((m) => m.is_available).length;

  const stats = [
    {
      label: "Pendapatan (Lunas)",
      value: summary ? rupiah(summary.revenue) : "—",
      sub: summary ? `Dari ${summary.total} pesanan` : "Memuat...",
      icon: TrendingUp,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Pesanan Baru",
      value: summary ? String(summary.diterima) : "—",
      sub: "Menunggu diproses kantin",
      icon: ReceiptText,
      color: "bg-primary-soft text-primary",
    },
    {
      label: "Sedang Diproses",
      value: summary ? String(summary.diproses) : "—",
      sub: "Dalam pengerjaan",
      icon: ChefHat,
      color: "bg-amber-50 text-amber-600",
    },
    {
      label: "Siap Diambil",
      value: summary ? String(summary.siap) : "—",
      sub: "Menunggu pelanggan",
      icon: ClipboardList,
      color: "bg-sky-50 text-sky-600",
    },
  ];

  const quickLinks = [
    { href: "/admin/pesanan", label: "Kelola Pesanan", desc: "Proses & ubah status", icon: ClipboardList },
    { href: "/admin/kasir", label: "Kasir Tunai", desc: "Scan barcode pembayaran", icon: ScanBarcode },
    { href: "/admin/menu", label: "Tambah Menu", desc: "Makanan, minuman, gambar", icon: UtensilsCrossed },
    { href: "/admin/banner", label: "Atur Banner", desc: "Promo di beranda customer", icon: GalleryHorizontalEnd },
    { href: "/admin/meja", label: "Meja & QR", desc: "QR meja untuk dipindai", icon: QrCode },
  ];

  return (
    <div>
      <AdminTitle
        title="Dashboard"
        description="Ringkasan aktivitas kantin, pesanan terbaru, dan akses cepat ke fitur admin."
        action={
          <>
            <Link href="/admin/menu" className="a-btn-outline">
              <UtensilsCrossed size={14} /> Tambah Menu
            </Link>
            <Link href="/admin/pesanan" className="a-btn">
              Lihat Pesanan <ArrowUpRight size={14} />
            </Link>
          </>
        }
      />

      {summary && summary.cancelRequested > 0 ? (
        <Link
          href="/admin/pesanan?filter=cancel"
          className="mb-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] font-semibold text-amber-800 transition hover:border-amber-300"
        >
          <AlertTriangle size={17} className="shrink-0 text-amber-600" />
          <span>
            {summary.cancelRequested} permintaan pembatalan pesanan menunggu konfirmasi. Klik untuk meninjau.
          </span>
          <ArrowUpRight size={14} className="ml-auto shrink-0" />
        </Link>
      ) : null}

      {!summary && !ordersData ? (
        <LoadingBlock label="Memuat ringkasan dashboard..." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="a-card p-4 md:p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[11px] font-semibold text-muted">{s.label}</div>
                      <div className="mt-2 text-[24px] font-extrabold leading-none tracking-[-0.5px] text-ink">{s.value}</div>
                    </div>
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.color}`}>
                      <Icon size={19} />
                    </span>
                  </div>
                  <div className="mt-3 text-[10.5px] text-muted">{s.sub}</div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.65fr_1fr]">
            <div className="a-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <div>
                  <h2 className="text-[15px] font-extrabold">Pesanan Terbaru</h2>
                  <p className="mt-0.5 text-[11px] text-muted">6 pesanan terakhir yang masuk.</p>
                </div>
                <Link href="/admin/pesanan" className="text-[11.5px] font-bold text-primary">
                  Lihat semua
                </Link>
              </div>

              {recent.length === 0 ? (
                <div className="px-5 py-12 text-center text-[12px] text-muted">
                  Belum ada pesanan. Pesanan pelanggan akan tampil di sini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left">
                    <thead>
                      <tr className="border-b border-line bg-[#fcfaf8] text-[10px] font-bold uppercase tracking-wide text-muted">
                        <th className="px-5 py-3">Pesanan</th>
                        <th className="px-3 py-3">Meja</th>
                        <th className="px-3 py-3">Metode</th>
                        <th className="px-3 py-3">Total</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recent.map((o) => (
                        <tr key={o.id} className="border-b border-line/70 last:border-b-0">
                          <td className="px-5 py-3.5">
                            <div className="text-[12px] font-bold text-ink">{o.code}</div>
                            <div className="mt-0.5 text-[10.5px] text-muted">
                              {timeAgo(o.created_at)} · {o.items.reduce((s, i) => s + i.qty, 0)} item
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-[12px] font-semibold text-ink">{o.table_number || "-"}</td>
                          <td className="px-3 py-3.5 text-[11.5px] text-muted">{methodLabel(o.payment_method)}</td>
                          <td className="px-3 py-3.5 text-[12px] font-bold text-ink">{rupiah(o.total)}</td>
                          <td className="px-3 py-3.5">
                            <StatusPill status={o.status} />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Link href="/admin/pesanan" className="text-[11px] font-bold text-primary">
                              Detail
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="space-y-5">
              <div className="a-card p-5">
                <h2 className="text-[15px] font-extrabold">Konten Aktif</h2>
                <p className="mt-0.5 text-[11px] text-muted">Data yang tampil di aplikasi customer.</p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Link href="/admin/menu" className="rounded-2xl border border-line bg-[#fcfaf8] p-3.5 transition hover:border-primary-line hover:bg-primary-soft/40">
                    <UtensilsCrossed size={17} className="text-primary" />
                    <div className="mt-2.5 text-[20px] font-extrabold leading-none">{menus ? availableMenus : "—"}</div>
                    <div className="mt-1 text-[10.5px] text-muted">Menu tersedia</div>
                  </Link>
                  <Link href="/admin/banner" className="rounded-2xl border border-line bg-[#fcfaf8] p-3.5 transition hover:border-primary-line hover:bg-primary-soft/40">
                    <GalleryHorizontalEnd size={17} className="text-primary" />
                    <div className="mt-2.5 text-[20px] font-extrabold leading-none">{banners ? activeBanners : "—"}</div>
                    <div className="mt-1 text-[10.5px] text-muted">Banner aktif</div>
                  </Link>
                </div>
                <div className="mt-3 rounded-2xl bg-primary-soft px-3.5 py-3 text-[10.5px] leading-relaxed text-ink">
                  Jumlah banner di beranda otomatis mengikuti banner yang aktif. Upload gambar baru di menu <b>Banner Beranda</b>.
                </div>
              </div>

              <div className="a-card p-5">
                <h2 className="text-[15px] font-extrabold">Akses Cepat</h2>
                <div className="mt-3 space-y-1.5">
                  {quickLinks.map((q) => {
                    const Icon = q.icon;
                    return (
                      <Link
                        key={q.href}
                        href={q.href}
                        className="flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition hover:bg-cream"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                          <Icon size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[12px] font-bold text-ink">{q.label}</span>
                          <span className="block text-[10.5px] text-muted">{q.desc}</span>
                        </span>
                        <ArrowUpRight size={14} className="text-muted" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="a-card flex items-center gap-3 p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Banknote size={18} />
              </span>
              <div>
                <div className="text-[18px] font-extrabold leading-none">{summary?.selesai ?? "—"}</div>
                <div className="mt-1 text-[10.5px] text-muted">Pesanan selesai & dirating</div>
              </div>
            </div>
            <div className="a-card flex items-center gap-3 p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <ScanBarcode size={18} />
              </span>
              <div>
                <div className="text-[18px] font-extrabold leading-none">{summary?.siap ?? "—"}</div>
                <div className="mt-1 text-[10.5px] text-muted">Pesanan siap diambil</div>
              </div>
            </div>
            <div className="a-card flex items-center gap-3 p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <AlertTriangle size={18} />
              </span>
              <div>
                <div className="text-[18px] font-extrabold leading-none">{summary?.cancelRequested ?? "—"}</div>
                <div className="mt-1 text-[10.5px] text-muted">Permintaan pembatalan</div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
