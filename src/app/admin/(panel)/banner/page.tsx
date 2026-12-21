"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import type { Banner, Canteen } from "@/lib/types";
import {
  AdminModal,
  AdminTitle,
  Field,
  ImageUpload,
  LoadingBlock,
  Toggle,
  useAdminToast,
} from "@/components/admin-ui";

interface FormState {
  badge: string;
  title: string;
  subtitle: string;
  image: string;
  canteen_id: string;
  sort_order: string;
  is_active: boolean;
}

const EMPTY: FormState = { badge: "", title: "", subtitle: "", image: "", canteen_id: "", sort_order: "", is_active: true };

function BannerPreview({ badge, title, subtitle, image }: { badge: string; title: string; subtitle: string; image: string }) {
  const hasText = Boolean(badge || title || subtitle);
  if (!hasText) {
    return (
      <div className="h-[118px] w-full overflow-hidden rounded-[20px] bg-primary-soft">
        {image ? (
          <img src={image} alt="Preview banner" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-[11px] text-muted">Belum ada gambar</div>
        )}
      </div>
    );
  }
  return (
    <div className="relative h-[118px] w-full overflow-hidden rounded-[20px] bg-primary-dark">
      {image ? (
        <img src={image} alt="Preview banner" className="pointer-events-none absolute bottom-0 right-0 h-[118px] w-[140px] object-contain object-bottom" />
      ) : null}
      <div className="relative z-10 flex h-full w-[206px] flex-col justify-center gap-[3px] pl-[18px] pr-1">
        {badge ? (
          <span className="mb-0.5 inline-flex w-fit items-center rounded-[10px] bg-[#ffe49d] px-2 py-[3px] text-[10px] font-bold uppercase leading-none tracking-[0.9px] text-[#712000]">
            {badge}
          </span>
        ) : null}
        {title ? <div className="font-display text-[29px] font-extrabold leading-[1.08] tracking-[-0.8px] text-white">{title}</div> : null}
        {subtitle ? <div className="font-display text-[12px] font-medium leading-[1.3] text-[#fff1dd]">{subtitle}</div> : null}
      </div>
    </div>
  );
}

export default function AdminBannerPage() {
  const [banners, setBanners] = useState<Banner[] | null>(null);
  const [canteens, setCanteens] = useState<Canteen[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const { notify, toastNode } = useAdminToast();

  const load = useCallback(async () => {
    try {
      const [bRes, cRes] = await Promise.all([
        fetch("/api/admin/banners", { cache: "no-store" }),
        fetch("/api/admin/canteens", { cache: "no-store" }),
      ]);
      if (bRes.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const b = await bRes.json();
      const c = await cRes.json();
      setBanners(b.banners || []);
      setCanteens(c.canteens || []);
    } catch {
      setBanners([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY });
    setFormError("");
    setOpen(true);
  };

  const openEdit = (b: Banner) => {
    setEditing(b);
    setForm({
      badge: b.badge || "",
      title: b.title || "",
      subtitle: b.subtitle || "",
      image: b.image || "",
      canteen_id: b.canteen_id ? String(b.canteen_id) : "",
      sort_order: String(b.sort_order ?? ""),
      is_active: Boolean(b.is_active),
    });
    setFormError("");
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError("");
    if (!form.image.trim()) {
      setFormError("Gambar banner wajib diupload.");
      return;
    }
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        badge: form.badge.trim(),
        title: form.title.trim(),
        subtitle: form.subtitle.trim(),
        image: form.image.trim(),
        canteen_id: form.canteen_id ? Number(form.canteen_id) : 0,
        is_active: form.is_active,
      };
      if (form.sort_order !== "") body.sort_order = Number(form.sort_order);
      const res = await fetch(editing ? `/api/admin/banners/${editing.id}` : "/api/admin/banners", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal menyimpan banner");
      await load();
      setOpen(false);
      notify(editing ? "Banner berhasil diperbarui" : "Banner baru berhasil ditambahkan");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan banner");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (b: Banner) => {
    setBusyId(b.id);
    try {
      const res = await fetch(`/api/admin/banners/${b.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: b.is_active ? 0 : 1 }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal mengubah banner");
      setBanners(d.banners || []);
      notify(b.is_active ? "Banner disembunyikan dari beranda" : "Banner ditampilkan di beranda");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal mengubah banner");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (b: Banner) => {
    if (!window.confirm("Hapus banner ini? Tindakan ini tidak bisa dibatalkan.")) return;
    setBusyId(b.id);
    try {
      const res = await fetch(`/api/admin/banners/${b.id}`, { method: "DELETE" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal menghapus banner");
      setBanners(d.banners || []);
      notify("Banner dihapus");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal menghapus banner");
    } finally {
      setBusyId(null);
    }
  };

  const list = banners || [];
  const activeCount = list.filter((b) => b.is_active).length;

  return (
    <div>
      <AdminTitle
        title="Banner Beranda"
        description="Kelola iklan promo yang tampil di beranda customer. Jumlah banner di beranda otomatis mengikuti jumlah banner aktif."
        action={
          <button type="button" onClick={openNew} className="a-btn">
            <Plus size={15} /> Tambah Banner
          </button>
        }
      />

      {!banners ? (
        <LoadingBlock label="Memuat banner..." />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-primary-line bg-primary-soft px-4 py-3 text-[11.5px] leading-relaxed text-ink">
            <span className="rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold text-primary">
              {activeCount} banner aktif
            </span>
            <span>
              Banner aktif tampil bergiliran (carousel) di beranda. Geser otomatis setiap 4,5 detik dan titik indikator mengikuti jumlah banner aktif.
            </span>
          </div>

          {list.length === 0 ? (
            <div className="a-card px-5 py-14 text-center">
              <p className="text-[13.5px] font-bold text-ink">Belum ada banner.</p>
              <p className="mt-1 text-[11.5px] text-muted">Tambahkan banner promo pertama untuk ditampilkan di beranda.</p>
              <button type="button" onClick={openNew} className="a-btn mt-4">
                <Plus size={15} /> Tambah Banner
              </button>
            </div>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {list.map((b) => (
                <div key={b.id} className={`a-card overflow-hidden ${b.is_active ? "" : "opacity-75"}`}>
                  <div className="bg-[#f8f3ee] px-4 py-4">
                    <div className="mx-auto max-w-[350px]">
                      <BannerPreview badge={b.badge} title={b.title} subtitle={b.subtitle} image={b.image} />
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[13.5px] font-extrabold text-ink">{b.title || "(Banner gambar penuh)"}</h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                              b.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {b.is_active ? "Aktif" : "Nonaktif"}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-[11px] text-muted">
                          {b.subtitle || (b.badge || b.title ? "Tanpa subjudul" : "Tanpa teks overlay")}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted">
                          {b.badge ? <span>Badge: {b.badge}</span> : null}
                          <span>Link: {b.canteen_slug ? canteens.find((c) => c.id === b.canteen_id)?.name || b.canteen_slug : "Tidak ada"}</span>
                          <span>Urutan: {b.sort_order}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleActive(b)}
                          disabled={busyId === b.id}
                          className={`a-btn-icon inline-flex items-center justify-center border transition ${
                            b.is_active
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "border-line bg-white text-muted hover:bg-cream"
                          }`}
                          title={b.is_active ? "Sembunyikan dari beranda" : "Tampilkan di beranda"}
                          aria-label={b.is_active ? "Nonaktifkan banner" : "Aktifkan banner"}
                        >
                          {b.is_active ? <Eye size={15} /> : <EyeOff size={15} />}
                        </button>
                        <button type="button" onClick={() => openEdit(b)} className="a-btn-outline a-btn-icon" title="Edit banner" aria-label="Edit banner">
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(b)}
                          disabled={busyId === b.id}
                          className="a-btn-danger a-btn-icon"
                          title="Hapus banner"
                          aria-label="Hapus banner"
                        >
                          {busyId === b.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <AdminModal
        open={open}
        onClose={() => !saving && setOpen(false)}
        title={editing ? "Edit Banner" : "Tambah Banner"}
        description="Upload gambar banner, atur teks promo, dan tentukan kantin tujuan saat banner diklik."
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} disabled={saving} className="a-btn-outline">Batal</button>
            <button type="submit" form="banner-form" disabled={saving} className="a-btn">
              {saving ? <Loader2 size={15} className="animate-spin" /> : null}
              {saving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Tambah Banner"}
            </button>
          </>
        }
      >
        <form id="banner-form" onSubmit={submit} className="space-y-4">
          {formError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11.5px] font-medium text-red-600">{formError}</div>
          ) : null}

          <div>
            <div className="label">Pratinjau di Beranda</div>
            <div className="rounded-2xl border border-line bg-[#f8f3ee] p-3.5">
              <div className="mx-auto max-w-[350px]">
                <BannerPreview badge={form.badge} title={form.title} subtitle={form.subtitle} image={form.image} />
              </div>
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
              <b>Dua mode tampilan:</b> isi badge/judul/subjudul untuk kartu oranye dengan gambar di kanan (gunakan PNG transparan). Kosongkan ketiganya untuk menampilkan gambar banner penuh (full-bleed) tanpa teks.
            </p>
          </div>

          <ImageUpload
            label="Gambar Banner"
            value={form.image}
            onChange={(url) => setForm((f) => ({ ...f, image: url }))}
            previewClassName="h-28 w-full"
            hint="Banner: 350×118 (≈3:1) full-bleed; 140×118 (≈6:5) di kanan kartu oranye. Gunakan PNG transparan untuk mode teks."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Badge Kecil" hint="Contoh: KANTIN A, PROMO, BARU">
              <input
                value={form.badge}
                onChange={(e) => setForm((f) => ({ ...f, badge: e.target.value }))}
                placeholder="KANTIN A"
                maxLength={40}
                className="input"
              />
            </Field>
            <Field label="Judul Besar">
              <input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Menu Baru!"
                maxLength={60}
                className="input"
              />
            </Field>
          </div>

          <Field label="Subjudul / Deskripsi Promo">
            <textarea
              value={form.subtitle}
              onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
              rows={2}
              maxLength={120}
              placeholder="Yuk, cobain nasi ayam geprek."
              className="input"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Kantin Tujuan (saat diklik)">
              <select
                value={form.canteen_id}
                onChange={(e) => setForm((f) => ({ ...f, canteen_id: e.target.value }))}
                className="input"
              >
                <option value="">Tanpa link kantin</option>
                {canteens.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Urutan Tampil">
              <input
                type="number"
                value={form.sort_order}
                onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))}
                placeholder="Otomatis"
                className="input"
              />
            </Field>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-line bg-[#fcfaf8] px-3.5 py-3">
            <div>
              <div className="text-[12px] font-bold text-ink">Tampilkan di beranda</div>
              <div className="mt-0.5 text-[10.5px] text-muted">Banner nonaktif tetap tersimpan tetapi tidak muncul di customer.</div>
            </div>
            <Toggle checked={form.is_active} onChange={(v) => setForm((f) => ({ ...f, is_active: v }))} label="Tampilkan banner" />
          </div>
        </form>
      </AdminModal>

      {toastNode}
    </div>
  );
}
