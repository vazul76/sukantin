"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ClipboardList, QrCode, Search, Star, UtensilsCrossed } from "lucide-react";
import type { Banner, Canteen } from "@/lib/types";
import { Logo } from "@/components/ui";

interface HomeData {
  banners: Banner[];
  canteens: Canteen[];
}

export default function HomePage() {
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState("");
  const [bannerIndex, setBannerIndex] = useState(0);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const load = () => {
    fetch("/api/home", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: HomeData) => setData(d))
      .catch(() => setError("Gagal memuat beranda."));
  };

  useEffect(() => {
    load();
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 6000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(interval);
    };
  }, []);

  const banners = data?.banners || [];

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      const el = scrollerRef.current;
      if (!el) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % banners.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 4500);
    return () => clearInterval(timer);
  }, [banners.length]);

  const shortcuts = [
    { label: "Menu", icon: UtensilsCrossed, href: "/menu" },
    { label: "Pesanan", icon: ClipboardList, href: "/orders" },
    { label: "Scan QR meja", icon: QrCode, href: "/scan?next=/" },
  ];

  return (
    <div className="min-h-full bg-cream px-5 pb-7">
      <div className="flex h-[70px] items-center justify-center">
        <Logo />
      </div>

      <Link
        href="/search"
        className="flex h-11 w-full items-center gap-2.5 rounded-[22px] border border-line bg-white px-3.5 text-muted shadow-[0_2px_8px_rgba(33,36,43,0.03)]"
      >
        <Search size={18} strokeWidth={2.2} className="shrink-0 text-ink" />
        <span className="text-[13px]">Cari menu makanan...</span>
      </Link>

      {banners.length > 0 ? (
        <div className="mt-3">
          <div
            ref={scrollerRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              if (!el.clientWidth) return;
              setBannerIndex(Math.min(banners.length - 1, Math.round(el.scrollLeft / el.clientWidth)));
            }}
            className="no-scrollbar -mx-0.5 flex snap-x snap-mandatory overflow-x-auto scroll-smooth"
          >
            {banners.map((b) => {
              const hasText = Boolean(b.badge || b.title || b.subtitle);
              const inner = hasText ? (
                <div className="relative h-[118px] w-full overflow-hidden rounded-[20px] bg-primary-dark">
                  {b.image ? (
                    <img
                      src={b.image}
                      alt={b.title || "Banner promo"}
                      className="pointer-events-none absolute bottom-0 right-0 h-[118px] w-[140px] object-contain object-bottom"
                    />
                  ) : null}
                  <div className="relative z-10 flex h-full w-[206px] flex-col justify-center gap-[3px] pl-[18px] pr-1">
                    {b.badge ? (
                      <span className="mb-0.5 inline-flex w-fit items-center rounded-[10px] bg-[#ffe49d] px-2 py-[3px] text-[10px] font-bold uppercase leading-none tracking-[0.9px] text-[#712000]">
                        {b.badge}
                      </span>
                    ) : null}
                    {b.title ? (
                      <div className="font-display text-[29px] font-extrabold leading-[1.08] tracking-[-0.8px] text-white">{b.title}</div>
                    ) : null}
                    {b.subtitle ? <div className="font-display text-[12px] font-medium leading-[1.3] text-[#fff1dd]">{b.subtitle}</div> : null}
                  </div>
                </div>
              ) : (
                <div className="h-[118px] w-full overflow-hidden rounded-[20px] bg-primary-dark">
                  {b.image ? <img src={b.image} alt="Banner promo" className="h-full w-full object-cover" /> : null}
                </div>
              );
              return (
                <div key={b.id} className="w-full shrink-0 snap-center px-0.5">
                  {b.canteen_slug ? (
                    <Link href={`/kantin/${b.canteen_slug}`} className="block">
                      {inner}
                    </Link>
                  ) : (
                    inner
                  )}
                </div>
              );
            })}
          </div>
          {banners.length > 1 ? (
            <div className="mt-3.5 flex items-center justify-center gap-1">
              {banners.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  aria-label={`Banner ${i + 1}`}
                  onClick={() => {
                    const el = scrollerRef.current;
                    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
                  }}
                  className={`h-2.5 rounded-full transition-all ${i === bannerIndex ? "w-2.5 bg-primary" : "w-2.5 bg-[#ded6ce]"}`}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-3" />
      )}

      <div className={`grid grid-cols-3 gap-3 ${banners.length > 0 ? "mt-4" : "mt-5"}`}>
        {shortcuts.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.label}
              href={s.href}
              className="flex h-[92px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-line bg-white transition active:scale-[0.97]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white shadow-[0_4px_10px_rgba(233,83,13,0.22)]">
                <Icon size={21} strokeWidth={2.2} />
              </span>
              <span className="text-center text-[12px] font-bold leading-none text-ink">{s.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="mt-6">
        <h2 className="text-[19px] font-extrabold leading-none tracking-[-0.2px]">Kantin</h2>
      </div>

      {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}

      {!data ? (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-[210px] animate-pulse rounded-2xl border border-line bg-white/70" />
          ))}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {data.canteens.map((c) => (
            <Link
              key={c.id}
              href={`/kantin/${c.slug}`}
              className="overflow-hidden rounded-2xl border border-line bg-white transition active:scale-[0.985]"
            >
              <div className="h-[104px] w-full overflow-hidden bg-primary-soft">
                {c.image ? <img src={c.image} alt={c.name} className="h-full w-full object-cover" loading="lazy" /> : null}
              </div>
              <div className="px-3.5 pb-3.5 pt-3">
                <div className="text-[15px] font-bold leading-tight text-ink">{c.name}</div>
                <div className="mt-1 text-[11px] leading-snug text-muted">{c.tagline}</div>
                <div className="mt-1.5 flex items-center gap-1 text-[11.5px] font-bold text-gold">
                  <Star size={12} fill="currentColor" strokeWidth={0} />
                  {Number(c.rating).toFixed(1)}
                </div>
                <div className="mt-0.5 text-[11.5px] font-medium text-muted">
                  {c.queue_count > 0 ? `Antrean ${c.queue_count}` : "Antrean kosong"}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {data && data.canteens.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-line bg-white p-6 text-center text-sm text-muted">
          Belum ada kantin aktif.
        </div>
      ) : null}

      <div className="h-2" />
    </div>
  );
}
