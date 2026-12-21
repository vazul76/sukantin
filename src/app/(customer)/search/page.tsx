"use client";

import { useEffect, useRef, useState } from "react";
import { Clock, Plus, Search, SearchX, X } from "lucide-react";
import type { MenuItem } from "@/lib/types";
import { rupiahShort } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { useCustomer } from "@/components/customer-provider";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MenuItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addItem, notify } = useCustomer();

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q") || "";
    if (initial) setQuery(initial);
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => setResults(d.results || []))
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const add = (m: MenuItem) => {
    addItem(m);
    notify(`${m.name} ditambahkan ke keranjang`);
  };

  return (
    <div className="min-h-full bg-cream px-5 pb-8">
      <PageHeader />
      <h1 className="text-[24px] font-extrabold leading-none tracking-[-0.4px]">Pencarian Menu</h1>
      <p className="mt-2 text-[12px] text-muted">Temukan makanan atau minuman favoritmu.</p>

      <div className="relative mt-4">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari menu, kantin, atau minuman..."
          className="h-12 w-full rounded-[22px] border border-line bg-white pl-11 pr-11 text-[13px] outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
          aria-label="Cari menu"
        />
        {query ? (
          <button
            type="button"
            aria-label="Hapus pencarian"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-cream text-muted"
          >
            <X size={15} />
          </button>
        ) : null}
      </div>

      {!query.trim() ? (
        <div className="mt-7">
          <p className="text-[12px] font-bold text-ink">Coba cari</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {["ayam", "es teh", "bakso", "soto", "mie"].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setQuery(s)}
                className="rounded-full border border-line bg-white px-3.5 py-2 text-[11.5px] font-semibold text-muted transition hover:border-primary hover:text-primary"
              >
                {s}
              </button>
            ))}
          </div>
          <div className="mt-8 flex flex-col items-center text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Search size={32} strokeWidth={1.8} />
            </div>
            <p className="mt-4 text-[14px] font-bold">Ada yang ingin kamu makan?</p>
            <p className="mt-1 max-w-[230px] text-[11.5px] leading-relaxed text-muted">
              Ketik nama menu atau kantin di kolom pencarian.
            </p>
          </div>
        </div>
      ) : null}

      {loading && !results ? (
        <div className="mt-6 space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-[80px] animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : null}

      {results && results.length > 0 ? (
        <div className="mt-5">
          <p className="mb-3 text-[11.5px] font-medium text-muted">
            {results.length} menu ditemukan untuk <span className="font-bold text-ink">“{query.trim()}”</span>
          </p>
          <div className="space-y-2.5">
            {results.map((m) => (
              <div key={m.id} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
                <div className="h-[62px] w-[62px] shrink-0 overflow-hidden rounded-xl bg-primary-soft">
                  {m.image ? <img src={m.image} alt={m.name} className="h-full w-full object-cover" loading="lazy" /> : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-primary">{m.canteen_name}</div>
                  <div className="truncate text-[13.5px] font-bold leading-tight">{m.name}</div>
                  <div className="mt-1 flex items-center gap-2 text-[11px]">
                    <span className="font-bold text-primary">{rupiahShort(m.price)}</span>
                    <span className="inline-flex items-center gap-1 text-[10px] text-muted">
                      <Clock size={10} /> {m.est_minutes} mnt
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Tambah ${m.name}`}
                  onClick={() => add(m)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white transition active:scale-90"
                >
                  <Plus size={19} strokeWidth={2.6} />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {results && results.length === 0 && query.trim() ? (
        <div className="mt-8 flex flex-col items-center text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary-soft text-primary">
            <SearchX size={34} strokeWidth={1.8} />
          </div>
          <h2 className="mt-4 text-[16px] font-extrabold">Menu tidak ditemukan</h2>
          <p className="mt-1.5 max-w-[240px] text-[11.5px] leading-relaxed text-muted">
            Tidak ada menu yang cocok dengan “{query.trim()}”. Coba kata kunci lain atau periksa ejaanmu.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="mt-4 rounded-full bg-white px-4 py-2 text-[11.5px] font-bold text-primary ring-1 ring-primary-line"
          >
            Reset pencarian
          </button>
        </div>
      ) : null}
    </div>
  );
}
