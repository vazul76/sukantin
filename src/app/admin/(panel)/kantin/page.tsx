"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Star, Users } from "lucide-react";
import type { Canteen } from "@/lib/types";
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
  id: number;
  name: string;
  tagline: string;
  image: string;
  rating: string;
  queue_count: string;
  est_minutes: string;
  sort_order: string;
  is_active: boolean;
}

export default function AdminCanteenPage() {
  const [canteens, setCanteens] = useState<Canteen[] | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const { notify, toastNode } = useAdminToast();

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/canteens", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const d = await res.json();
      setCanteens(d.canteens || []);
    } catch {
      setCanteens([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openEdit = (c: Canteen) => {
    setForm({
      id: c.id,
      name: c.name,
      tagline: c.tagline || "",
      image: c.image || "",
      rating: String(c.rating),
      queue_count: String(c.queue_count),
      est_minutes: String(c.est_minutes),
      sort_order: String(c.sort_order),
      is_active: Boolean(c.is_active),
    });
    setFormError("");
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || saving) return;
    setFormError("");
    if (!form.name.trim()) {
      setFormError("Nama kantin wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/canteens", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: form.id,
          name: form.name.trim(),
          tagline: form.tagline.trim(),
          image: form.image.trim(),
          rating: Number(form.rating) || 0,
          queue_count: Number(form.queue_count) || 0,
          est_minutes: Number(form.est_minutes) || 10,
          sort_order: Number(form.sort_order) || 0,
          is_active: form.is_active,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal menyimpan kantin");
      setCanteens(d.canteens || []);
      setOpen(false);
      notify(`${form.name.trim()} berhasil diperbarui`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan kantin");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c: Canteen) => {
    setBusyId(c.id);
    try {
      const res = await fetch("/api/admin/canteens", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: c.id, is_active: c.is_active ? 0 : 1 }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal mengubah kantin");
      setCanteens(d.canteens || []);
      notify(c.is_active ? `${c.name} dinonaktifkan dari customer` : `${c.name} diaktifkan`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal mengubah kantin");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <AdminTitle
        title="Kantin"
        description="Atur informasi, foto, rating, antrean, estimasi waktu, dan status aktif setiap kantin yang tampil di aplikasi customer."
      />

      {!canteens ? (
        <LoadingBlock label="Memuat data kantin..." />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {canteens.map((c) => (
            <div key={c.id} className={`a-card overflow-hidden p-4 ${c.is_active ? "" : "opacity-70"}`}>
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="h-[132px] w-full shrink-0 overflow-hidden rounded-2xl bg-primary-soft sm:h-[112px] sm:w-[158px]">
                  {c.image ? <img src={c.image} alt={c.name} className="h-full w-full object-cover" loading="lazy" /> : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[16px] font-extrabold leading-tight text-ink">{c.name}</h3>
                        <span className={`rounded-full px-2.5 py-0.5 text-[9.5px] font-bold ${c.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                          {c.is_active ? "Tampil di customer" : "Nonaktif"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11.5px] text-muted">{c.tagline || "Tanpa tagline"} · slug <code className="rounded bg-cream px-1">{c.slug}</code></p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Toggle checked={Boolean(c.is_active)} onChange={() => toggleActive(c)} label={`Aktifkan ${c.name}`} />
                      <button type="button" onClick={() => openEdit(c)} className="a-btn-outline a-btn-sm">
                        <Pencil size={13} /> Edit
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-[#fcfaf8] px-2.5 py-2">
                      <div className="flex items-center gap-1 text-[9.5px] text-muted"><Star size={10} className="text-gold" /> Rating</div>
                      <div className="mt-0.5 text-[14px] font-extrabold text-ink">{Number(c.rating).toFixed(1)}</div>
                    </div>
                    <div className="rounded-xl bg-[#fcfaf8] px-2.5 py-2">
                      <div className="flex items-center gap-1 text-[9.5px] text-muted"><Users size={10} /> Antrean</div>
                      <div className="mt-0.5 text-[14px] font-extrabold text-ink">{c.queue_count} org</div>
                    </div>
                    <div className="rounded-xl bg-[#fcfaf8] px-2.5 py-2">
                      <div className="text-[9.5px] text-muted">Estimasi</div>
                      <div className="mt-0.5 text-[14px] font-extrabold text-ink">{c.est_minutes} mnt</div>
                    </div>
                  </div>
                  <div className="mt-2 text-[10px] text-muted">Urutan tampil: {c.sort_order}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminModal
        open={open && Boolean(form)}
        onClose={() => !saving && setOpen(false)}
        title={`Edit ${form?.name || "Kantin"}`}
        description="Perubahan informasi kantin langsung tampil di beranda dan halaman detail kantin customer."
        maxWidth="max-w-xl"
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} disabled={saving} className="a-btn-outline">Batal</button>
            <button type="submit" form="canteen-form" disabled={saving} className="a-btn">
              {saving ? <Loader2 size={15} className="animate-spin" /> : null}
              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </>
        }
      >
        {form ? (
          <form id="canteen-form" onSubmit={submit} className="space-y-4">
            {formError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11.5px] font-medium text-red-600">{formError}</div>
            ) : null}

            <ImageUpload
              label="Foto Kantin"
              value={form.image}
              onChange={(url) => setForm((f) => (f ? { ...f, image: url } : f))}
              previewClassName="h-32 w-full sm:w-52"
              hint="Foto kantin: 170×104 (≈8:5) di kartu beranda; 350×138 (≈5:2) di halaman kantin."
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama Kantin">
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" required maxLength={60} />
              </Field>
              <Field label="Tagline Singkat">
                <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="input" maxLength={100} placeholder="Makanan Lezat" />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Rating (0–5)">
                <input type="number" min={0} max={5} step={0.1} value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })} className="input" />
              </Field>
              <Field label="Jumlah Antrean">
                <input type="number" min={0} value={form.queue_count} onChange={(e) => setForm({ ...form, queue_count: e.target.value })} className="input" />
              </Field>
              <Field label="Estimasi (menit)">
                <input type="number" min={1} value={form.est_minutes} onChange={(e) => setForm({ ...form, est_minutes: e.target.value })} className="input" />
              </Field>
              <Field label="Urutan Tampil">
                <input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} className="input" />
              </Field>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-line bg-[#fcfaf8] px-3.5 py-3">
              <div>
                <div className="text-[12px] font-bold text-ink">Aktif di aplikasi customer</div>
                <div className="mt-0.5 text-[10.5px] text-muted">Jika nonaktif, kantin dan menunya tidak tampil di customer.</div>
              </div>
              <Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label="Aktifkan kantin" />
            </div>
          </form>
        ) : null}
      </AdminModal>

      {toastNode}
    </div>
  );
}
