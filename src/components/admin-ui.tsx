"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ImagePlus, Loader2, Trash2, UploadCloud, X } from "lucide-react";
import { cn } from "@/lib/format";

export const UPLOAD_SIZE_HINT = "Ukuran disarankan: 800×600 px, maks 2 MB";

/**
 * Rasio tampil customer (acuan untuk crop upload di masa depan; belum diimplementasikan).
 * - Banner: 350×118 (≈3:1) full-bleed; 140×118 (≈6:5) di kanan mode teks.
 * - Foto kantin: 170×104 (≈8:5) di kartu beranda; 350×138 (≈5:2) di hero.
 * - Foto menu: 170×128 (4:3) di kartu beranda; 68×68 (1:1) di daftar kantin;
 *   60×60 (1:1) di keranjang; 62×62 (1:1) di pencarian.
 * - QRIS: 196×196 (1:1); jangan crop ketat karena QR perlu quiet zone.
 * Pratinjau admin memakai object-contain, jadi bukan acuan crop.
 */

export function AdminTitle({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[22px] font-extrabold leading-tight tracking-[-0.3px] text-ink md:text-[26px]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function AdminModal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="animate-fade fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/45 p-4 py-8 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={cn("animate-pop my-auto w-full rounded-[22px] bg-white shadow-2xl", maxWidth)}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-[17px] font-extrabold leading-tight text-ink">{title}</h2>
            {description ? <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{description}</p> : null}
          </div>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cream text-muted transition hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-line bg-[#fcfaf8] px-5 py-3.5">{footer}</div> : null}
      </div>
    </div>,
    document.body
  );
}

export function useAdminToast() {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((msg: string) => {
    setMessage(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 2800);
  }, []);
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  const toastNode = message ? (
    <div className="animate-pop fixed bottom-5 right-5 z-[95] max-w-sm rounded-xl bg-dark px-4 py-3 text-[12px] font-semibold text-white shadow-xl">
      {message}
    </div>
  ) : null;
  return { notify, toastNode };
}

export function ImageUpload({
  value,
  onChange,
  label = "Gambar",
  hint,
  previewClassName = "h-36 w-full",
  compact = false,
}: {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  hint?: string;
  previewClassName?: string;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const upload = async (file: File) => {
    setError("");
    if (file.size > 2 * 1024 * 1024) {
      setError("Ukuran gambar maksimal 2 MB.");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload gagal");
      onChange(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload gagal");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      {label ? <label className="label">{label}</label> : null}
      <div className={cn("flex gap-3", compact ? "items-center" : "flex-col")}>
        <div
          className={cn(
            "relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-line bg-[#faf7f4]",
            value ? "border-solid" : "",
            previewClassName
          )}
        >
          {value ? (
            <img src={value} alt="Preview" className="h-full w-full object-contain" />
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-muted/60">
              <ImagePlus size={compact ? 18 : 26} />
              {!compact ? <span className="text-[10.5px]">Belum ada gambar</span> : null}
            </div>
          )}
          {uploading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-white/75">
              <Loader2 size={22} className="animate-spin text-primary" />
            </div>
          ) : null}
        </div>

        <div className={cn("flex flex-col gap-2", compact ? "items-start" : "")}>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="a-btn-outline a-btn-sm"
            >
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
              {value ? "Ganti Gambar" : "Upload Gambar"}
            </button>
            {value ? (
              <button type="button" onClick={() => onChange("")} className="a-btn-danger a-btn-sm">
                <Trash2 size={13} /> Hapus
              </button>
            ) : null}
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-[10.5px] leading-relaxed text-muted">{UPLOAD_SIZE_HINT}</p>
            {hint ? <p className="text-[10.5px] leading-relaxed text-muted">{hint}</p> : null}
            {error ? <p className="text-[11px] font-medium text-red-600">{error}</p> : null}
          </div>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
        }}
      />
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label || "Toggle"}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
        checked ? "bg-primary" : "bg-[#d9d2cb]"
      )}
    >
      <span
        className={cn(
          "inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-sm transition-transform",
          checked ? "translate-x-[23px]" : "translate-x-[3px]"
        )}
      />
    </button>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      {children}
      {hint ? <p className="mt-1 text-[10.5px] leading-relaxed text-muted">{hint}</p> : null}
    </div>
  );
}

export function LoadingBlock({ label = "Memuat data..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-line bg-white py-14 text-[12.5px] text-muted">
      <Loader2 size={18} className="animate-spin text-primary" /> {label}
    </div>
  );
}

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  MENUNGGU_PEMBAYARAN: { label: "Menunggu Pembayaran", cls: "bg-amber-50 text-amber-700" },
  DITERIMA: { label: "Diterima", cls: "bg-primary-soft text-primary" },
  DIPROSES: { label: "Diproses", cls: "bg-orange-100 text-orange-700" },
  SIAP: { label: "Siap", cls: "bg-sky-50 text-sky-700" },
  SELESAI: { label: "Selesai", cls: "bg-emerald-50 text-emerald-700" },
  DIBATALKAN: { label: "Dibatalkan", cls: "bg-slate-100 text-slate-600" },
};

export function StatusPill({ status }: { status: string }) {
  const s = STATUS_STYLE[status] || { label: status, cls: "bg-slate-100 text-slate-600" };
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold", s.cls)}>
      {s.label}
    </span>
  );
}

export function methodLabel(method: string): string {
  return method === "qris" ? "QRIS" : method === "va" ? "Transfer VA" : method === "cash" ? "Tunai" : method;
}
