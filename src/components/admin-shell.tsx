"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ClipboardList,
  ExternalLink,
  GalleryHorizontalEnd,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  QrCode,
  ScanBarcode,
  Settings,
  Store,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { cn } from "@/lib/format";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/pesanan", label: "Pesanan", icon: ClipboardList },
  { href: "/admin/kasir", label: "Kasir Tunai", icon: ScanBarcode },
  { href: "/admin/menu", label: "Kelola Menu", icon: UtensilsCrossed },
  { href: "/admin/banner", label: "Banner Beranda", icon: GalleryHorizontalEnd },
  { href: "/admin/kantin", label: "Kantin", icon: Store },
  { href: "/admin/meja", label: "Meja & QR", icon: QrCode },
  { href: "/admin/pengaturan", label: "Pengaturan", icon: Settings },
];

function titleFor(pathname: string): string {
  const item = NAV.find((n) => (n.exact ? pathname === n.href : pathname.startsWith(n.href)));
  return item?.label || "Panel Admin";
}

export function AdminShell({ email, children }: { email: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const logout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      // ignore
    }
    router.replace("/admin/login");
    router.refresh();
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-[#1d2027] text-white">
      <div className="flex items-center justify-between px-5 pb-4 pt-5">
        <Link href="/admin" onClick={() => setOpen(false)} className="inline-flex items-center rounded-2xl bg-white px-3.5 py-2 shadow-sm">
          <img src="/images/logo.png" alt="SUKAntin" className="h-[26px] w-auto" />
        </Link>
        <button
          type="button"
          aria-label="Tutup menu"
          onClick={() => setOpen(false)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 md:hidden"
        >
          <X size={18} />
        </button>
      </div>
      <div className="px-5 pb-3">
        <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[1.1px] text-[#ffb38a]">
          Panel Admin
        </span>
      </div>

      <nav className="no-scrollbar flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {NAV.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[12.5px] font-semibold transition",
                active ? "bg-primary text-white shadow-[0_6px_16px_rgba(233,83,13,0.28)]" : "text-[#aeb3bd] hover:bg-white/[0.06] hover:text-white"
              )}
            >
              <Icon size={17} strokeWidth={2.1} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-white/10 px-4 py-4">
        <Link
          href="/"
          target="_blank"
          className="flex items-center justify-between rounded-xl bg-white/[0.06] px-3 py-2.5 text-[11.5px] font-semibold text-white/85 transition hover:bg-white/10"
        >
          Buka Aplikasi Customer <ExternalLink size={13} />
        </Link>
        <div className="flex items-center justify-between gap-2 rounded-xl px-1 pt-1">
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold text-white">{email}</div>
            <div className="text-[9.5px] text-white/45">Administrator</div>
          </div>
          <button
            type="button"
            onClick={logout}
            disabled={loggingOut}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[10.5px] font-semibold text-white/75 transition hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50"
          >
            <LogOut size={13} /> {loggingOut ? "..." : "Keluar"}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[#f6f3ef] text-ink">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] md:block">{sidebar}</aside>

      {open ? (
        <div className="fixed inset-0 z-[70] md:hidden">
          <div className="animate-fade absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[270px] shadow-2xl">{sidebar}</div>
        </div>
      ) : null}

      <div className="flex min-h-dvh flex-col md:pl-[248px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-white/90 px-4 backdrop-blur md:px-7">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Buka menu"
              onClick={() => setOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-white text-ink md:hidden"
            >
              <MenuIcon size={18} />
            </button>
            <div className="text-[13.5px] font-bold text-ink">{titleFor(pathname)}</div>
            <span className="hidden rounded-full bg-primary-soft px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wide text-primary sm:inline-flex">
              Prototype
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" target="_blank" className="hidden items-center gap-1.5 text-[11.5px] font-semibold text-muted transition hover:text-primary sm:inline-flex">
              Lihat Customer <ExternalLink size={13} />
            </Link>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-[12px] font-bold uppercase text-white" title={email}>
              {email.slice(0, 1)}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1480px] flex-1 p-4 md:p-7">{children}</main>
      </div>
    </div>
  );
}
