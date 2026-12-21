"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ClipboardList, Home, ShoppingCart, UtensilsCrossed, X } from "lucide-react";
import { cn } from "@/lib/format";
import { useCustomer } from "./customer-provider";

export function Logo({ className = "" }: { className?: string }) {
  return <img src="/images/logo.png" alt="SUKAntin" className={cn("h-[36px] w-auto select-none", className)} draggable={false} />;
}

export function PageHeader({
  back = true,
  backHref,
  right,
}: {
  back?: boolean;
  backHref?: string;
  right?: React.ReactNode;
}) {
  const router = useRouter();
  const goBack = () => {
    if (backHref) router.push(backHref);
    else if (window.history.length > 1) router.back();
    else router.push("/");
  };
  return (
    <div className="relative flex h-[70px] shrink-0 items-center justify-center">
      {back ? (
        <button
          type="button"
          aria-label="Kembali"
          onClick={goBack}
          className="absolute left-1.5 top-[13px] flex h-11 w-11 items-center justify-center rounded-full text-ink transition hover:bg-white active:scale-95"
        >
          <ChevronLeft size={23} strokeWidth={2.4} />
        </button>
      ) : null}
      <Logo />
      {right ? <div className="absolute right-4 top-4">{right}</div> : null}
    </div>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const { cartCount } = useCustomer();

  let active: "home" | "menu" | "orders" | "cart" | null = null;
  if (pathname === "/") active = "home";
  else if (pathname === "/menu" || pathname.startsWith("/kantin/")) active = "menu";
  else if (pathname === "/orders") active = "orders";
  else if (pathname === "/cart") active = "cart";
  if (!active) return null;

  const tabs = [
    { key: "home", href: "/", label: "Beranda", icon: Home },
    { key: "menu", href: "/menu", label: "Menu", icon: UtensilsCrossed },
    { key: "orders", href: "/orders", label: "Pesanan", icon: ClipboardList },
    { key: "cart", href: "/cart", label: "Keranjang", icon: ShoppingCart },
  ] as const;

  return (
    <nav className="bottom-nav z-30 shrink-0 border-t border-line bg-white px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-1.5">
      <div className="flex items-center justify-between">
        {tabs.map((t) => {
          const isActive = active === t.key;
          const Icon = t.icon;
          return (
            <Link
              key={t.key}
              href={t.href}
              className={cn(
                "relative flex h-[54px] flex-1 flex-col items-center justify-center gap-1 rounded-[14px] text-[10px] font-medium transition",
                isActive ? "bg-primary-soft text-primary" : "text-muted hover:bg-cream"
              )}
            >
              <span className="relative">
                <Icon size={20} strokeWidth={isActive ? 2.4 : 1.9} />
                {t.key === "cart" && cartCount > 0 ? (
                  <span className="absolute -right-2.5 -top-2 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold leading-none text-white">
                    {cartCount > 99 ? "99+" : cartCount}
                  </span>
                ) : null}
              </span>
              <span className="leading-none">{t.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function PhoneModal({
  open,
  onClose,
  children,
  align = "center",
  closeOnOverlay = true,
  showClose = false,
}: {
  open: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  align?: "center" | "bottom";
  closeOnOverlay?: boolean;
  showClose?: boolean;
}) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setContainer(document.getElementById("phone-screen"));
  }, []);
  if (!open || !container) return null;

  return createPortal(
    <div
      className={cn(
        "animate-fade absolute inset-0 z-[70] flex justify-center bg-black/45 backdrop-blur-[1px]",
        align === "center" ? "items-center p-5" : "items-end"
      )}
      onMouseDown={(e) => {
        if (closeOnOverlay && e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={cn(
          "relative bg-white shadow-2xl",
          align === "center"
            ? "animate-pop w-full max-w-[322px] rounded-[24px] p-6"
            : "animate-sheet max-h-[88%] w-full overflow-y-auto rounded-t-[26px] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-5"
        )}
      >
        {showClose && onClose ? (
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-cream text-muted hover:text-ink"
          >
            <X size={18} />
          </button>
        ) : null}
        {children}
      </div>
    </div>,
    container
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary-soft text-primary">{icon}</div>
      <h2 className="text-[18px] font-extrabold text-ink">{title}</h2>
      {description ? <p className="mt-1.5 max-w-[260px] text-[12px] leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-5 w-full max-w-[240px]">{action}</div> : null}
    </div>
  );
}

export function Spinner({ light = false }: { light?: boolean }) {
  return (
    <span
      className={cn(
        "inline-block h-4 w-4 animate-spin rounded-full border-2 border-t-transparent",
        light ? "border-white/40 border-t-white" : "border-primary/30 border-t-primary"
      )}
    />
  );
}

export function StatusBadge({ status, cancelState }: { status: string; cancelState?: string }) {
  let label = status;
  let cls = "bg-primary-soft text-primary";
  if (cancelState === "requested" && status !== "DIBATALKAN") {
    label = "Menunggu konfirmasi";
    cls = "bg-amber-50 text-amber-700";
  } else if (status === "DITERIMA") {
    label = "Diterima";
  } else if (status === "DIPROSES") {
    label = "Diproses";
  } else if (status === "SIAP") {
    label = "Siap";
  } else if (status === "SELESAI") {
    label = "Selesai";
    cls = "bg-emerald-50 text-emerald-700";
  } else if (status === "DIBATALKAN") {
    label = "Dibatalkan";
    cls = "bg-slate-100 text-slate-600";
  } else if (status === "MENUNGGU_PEMBAYARAN") {
    label = "Menunggu Pembayaran";
    cls = "bg-amber-50 text-amber-700";
  }
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-3 py-1.5 text-[10px] font-bold", cls)}>{label}</span>;
}
