"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import type { Canteen, Category, MenuItem } from "@/lib/types";
import { rupiah } from "@/lib/format";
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
  canteen_id: string;
  categoryChoice: string;
  newCategory: string;
  name: string;
  description: string;
  price: string;
  est_minutes: string;
  sort_order: string;
  image: string;
  is_available: boolean;
}

const EMPTY_FORM: FormState = {
  canteen_id: "",
  categoryChoice: "",
  newCategory: "",
  name: "",
  description: "",
  price: "",
  est_minutes: "5",
  sort_order: "",
  image: "",
  is_available: true,
};

export default function AdminMenuPage() {
  const [menus, setMenus] = useState<MenuItem[] | null>(null);
  const [canteens, setCanteens] = useState<Canteen[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [filterCanteen, setFilterCanteen] = useState("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const { notify, toastNode } = useAdminToast();

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/menus", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const d = await res.json();
      setMenus(d.menus || []);
      setCanteens(d.canteens || []);
      setCategories(d.categories || []);
    } catch {
      setMenus([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (menus || []).filter((m) => {
      if (filterCanteen !== "all" && m.canteen_id !== Number(filterCanteen)) return false;
      if (q && !`${m.name} ${m.description} ${m.canteen_name || ""} ${m.category_name || ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menus, filterCanteen, query]);

  const selectedCats = categories.filter((c) => c.canteen_id === Number(form.canteen_id));

  const openNew = () => {
    const canteenId = canteens[0]?.id;
    const cats = categories.filter((c) => c.canteen_id === canteenId);
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      canteen_id: canteenId ? String(canteenId) : "",
      categoryChoice: cats[0] ? String(cats[0].id) : "__new__",
      est_minutes: "5",
      is_available: true,
    });
    setFormError("");
    setOpen(true);
  };

  const openEdit = (m: MenuItem) => {
    const cats = categories.filter((c) => c.canteen_id === m.canteen_id);
    setEditing(m);
    setForm({
      canteen_id: String(m.canteen_id),
      categoryChoice: m.category_id ? String(m.category_id) : cats[0] ? String(cats[0].id) : "__new__",
      newCategory: "",
      name: m.name,
      description: m.description || "",
      price: String(m.price),
      est_minutes: String(m.est_minutes),
      sort_order: String(m.sort_order),
      image: m.image || "",
      is_available: Boolean(m.is_available),
    });
    setFormError("");
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError("");
    if (!form.canteen_id) {
      setFormError("Pilih kantin terlebih dahulu.");
      return;
    }
    if (!form.name.trim()) {
      setFormError("Nama menu wajib diisi.");
      return;
    }
    if (form.price === "" || !Number.isFinite(Number(form.price)) || Number(form.price) < 0) {
      setFormError("Harga tidak valid.");
      return;
    }
    if (form.categoryChoice === "__new__" && !form.newCategory.trim() && editing && Number(form.canteen_id) !== editing.canteen_id) {
      setFormError("Ketik nama kategori baru untuk kantin yang dipilih.");
      return;
    }
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        canteen_id: Number(form.canteen_id),
        name: form.name.trim(),
        description: form.description.trim(),
        price: Math.round(Number(form.price)),
        est_minutes: Number(form.est_minutes) || 5,
        image: form.image.trim(),
        is_available: form.is_available,
      };
      if (form.sort_order !== "") body.sort_order = Number(form.sort_order);
      if (form.categoryChoice === "__new__") {
        if (form.newCategory.trim()) body.new_category = form.newCategory.trim();
      } else if (form.categoryChoice) {
        body.category_id = Number(form.categoryChoice);
      }
      const url = editing ? `/api/admin/menus/${editing.id}` : "/api/admin/menus";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal menyimpan menu");
      await load();
      setOpen(false);
      notify(editing ? "Menu berhasil diperbarui" : "Menu baru berhasil ditambahkan");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan menu");
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailable = async (m: MenuItem) => {
    try {
      const res = await fetch(`/api/admin/menus/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_available: m.is_available ? 0 : 1 }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal mengubah status");
      await load();
      notify(`${m.name} ditandai ${m.is_available ? "habis" : "tersedia"}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal mengubah status");
    }
  };

  const remove = async (m: MenuItem) => {
    if (!window.confirm(`Hapus menu "${m.name}"? Menu yang sudah dihapus tidak tampil di aplikasi customer.`)) return;
    setDeletingId(m.id);
    try {
      const res = await fetch(`/api/admin/menus/${m.id}`, { method: "DELETE" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal menghapus menu");
      await load();
      notify("Menu dihapus");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal menghapus menu");
    } finally {
      setDeletingId(null);
    }
  };

  const total = menus?.length ?? 0;
  const available = menus?.filter((m) => m.is_available).length ?? 0;

  return (
    <div>
      <AdminTitle
        title="Kelola Menu"
        description="Tambah, ubah, atur ketersediaan, dan upload foto menu makanan atau minuman. Perubahan langsung tampil di aplikasi customer."
        action={
          <button type="button" onClick={openNew} className="a-btn" disabled={!canteens.length}>
            <Plus size={15} /> Tambah Menu
          </button>
        }
      />

      {!menus ? (
        <LoadingBlock label="Memuat daftar menu..." />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="a-card px-4 py-3.5">
              <div className="text-[10.5px] font-semibold text-muted">Total Menu</div>
              <div className="mt-1 text-[22px] font-extrabold leading-none">{total}</div>
            </div>
            <div className="a-card px-4 py-3.5">
              <div className="text-[10.5px] font-semibold text-muted">Tersedia</div>
              <div className="mt-1 text-[22px] font-extrabold leading-none text-emerald-600">{available}</div>
            </div>
            <div className="a-card px-4 py-3.5">
              <div className="text-[10.5px] font-semibold text-muted">Habis</div>
              <div className="mt-1 text-[22px] font-extrabold leading-none text-slate-500">{total - available}</div>
            </div>
            <div className="a-card px-4 py-3.5">
              <div className="text-[10.5px] font-semibold text-muted">Kantin</div>
              <div className="mt-1 text-[22px] font-extrabold leading-none text-primary">{canteens.length}</div>
            </div>
          </div>

          <div className="a-card overflow-hidden">
            <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-4 py-3.5">
              <select value={filterCanteen} onChange={(e) => setFilterCanteen(e.target.value)} className="input !h-10 !w-auto !min-w-[150px] !rounded-xl">
                <option value="all">Semua Kantin</option>
                {canteens.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <div className="relative min-w-[180px] flex-1">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari menu..."
                  className="input !h-10 !rounded-xl !pl-9"
                />
              </div>
              <span className="ml-auto text-[11px] font-medium text-muted">{filtered.length} menu</span>
            </div>

            {filtered.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <p className="text-[13px] font-semibold text-ink">Tidak ada menu ditemukan.</p>
                <p className="mt-1 text-[11.5px] text-muted">Ubah filter atau tambahkan menu baru.</p>
                <button type="button" onClick={openNew} className="a-btn mt-4">
                  <Plus size={15} /> Tambah Menu
                </button>
              </div>
            ) : (
              <div className="divide-y divide-line/80">
                {filtered.map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 md:flex-nowrap">
                    <div className="h-[58px] w-[58px] shrink-0 overflow-hidden rounded-xl bg-primary-soft">
                      {m.image ? <img src={m.image} alt={m.name} className="h-full w-full object-cover" loading="lazy" /> : null}
                    </div>
                    <div className="min-w-[170px] flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] font-bold text-ink">{m.name}</span>
                        <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[9.5px] font-bold text-primary">{m.canteen_name}</span>
                        <span className="rounded-full bg-[#f4f1ee] px-2 py-0.5 text-[9.5px] font-medium text-muted">{m.category_name || "Tanpa kategori"}</span>
                      </div>
                      <div className="mt-1 line-clamp-1 text-[11px] text-muted">{m.description || "Tanpa deskripsi"}</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-muted">
                        <span className="text-[12px] font-extrabold text-primary">{rupiah(m.price)}</span>
                        <span>Estimasi {m.est_minutes} mnt</span>
                        <span>Urutan {m.sort_order}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleAvailable(m)}
                        className={`inline-flex h-8 items-center rounded-full px-3 text-[10.5px] font-bold transition ${
                          m.is_available ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                        }`}
                        title="Klik untuk mengubah ketersediaan"
                      >
                        {m.is_available ? "Tersedia" : "Habis"}
                      </button>
                      <button type="button" onClick={() => openEdit(m)} className="a-btn-outline a-btn-icon" title="Edit menu" aria-label={`Edit ${m.name}`}>
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(m)}
                        disabled={deletingId === m.id}
                        className="a-btn-danger a-btn-icon"
                        title="Hapus menu"
                        aria-label={`Hapus ${m.name}`}
                      >
                        {deletingId === m.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <AdminModal
        open={open}
        onClose={() => !saving && setOpen(false)}
        title={editing ? "Edit Menu" : "Tambah Menu"}
        description={editing ? "Perbarui informasi menu lalu simpan." : "Lengkapi data menu baru. Foto dan kategori bisa diatur di sini."}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} disabled={saving} className="a-btn-outline">Batal</button>
            <button type="submit" form="menu-form" disabled={saving} className="a-btn">
              {saving ? <Loader2 size={15} className="animate-spin" /> : null}
              {saving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Tambah Menu"}
            </button>
          </>
        }
      >
        <form id="menu-form" onSubmit={submit} className="space-y-4">
          {formError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11.5px] font-medium text-red-600">{formError}</div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Kantin">
              <select
                value={form.canteen_id}
                onChange={(e) => {
                  const cid = e.target.value;
                  const cats = categories.filter((c) => c.canteen_id === Number(cid));
                  setForm((f) => ({ ...f, canteen_id: cid, categoryChoice: cats[0] ? String(cats[0].id) : "__new__" }));
                }}
                className="input"
                required
              >
                <option value="" disabled>Pilih kantin</option>
                {canteens.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Kategori">
              <select
                value={form.categoryChoice}
                onChange={(e) => setForm((f) => ({ ...f, categoryChoice: e.target.value }))}
                className="input"
              >
                {selectedCats.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
                <option value="__new__">＋ Kategori baru...</option>
              </select>
            </Field>
          </div>

          {form.categoryChoice === "__new__" ? (
            <Field label="Nama Kategori Baru" hint="Kategori akan dibuat otomatis di kantin yang dipilih.">
              <input
                value={form.newCategory}
                onChange={(e) => setForm((f) => ({ ...f, newCategory: e.target.value }))}
                placeholder="Contoh: Paket hemat, Minuman dingin"
                className="input"
              />
            </Field>
          ) : null}

          <Field label="Nama Menu">
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Contoh: Nasi Goreng Spesial"
              className="input"
              required
              maxLength={120}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Harga (Rp)">
              <input
                type="number"
                min={0}
                step={500}
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                placeholder="15000"
                className="input"
                required
              />
            </Field>
            <Field label="Estimasi (menit)">
              <input
                type="number"
                min={1}
                value={form.est_minutes}
                onChange={(e) => setForm((f) => ({ ...f, est_minutes: e.target.value }))}
                className="input"
              />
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

          <Field label="Deskripsi Singkat">
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={2}
              maxLength={400}
              placeholder="Deskripsi singkat menu yang tampil di detail kantin."
              className="input"
            />
          </Field>

          <ImageUpload
            label="Foto Menu"
            value={form.image}
            onChange={(url) => setForm((f) => ({ ...f, image: url }))}
            previewClassName="h-36 w-full sm:w-56"
            hint="Foto menu: 1:1 di daftar kantin/keranjang/pencarian; 4:3 di kartu beranda."
          />

          <div className="flex items-center justify-between rounded-xl border border-line bg-[#fcfaf8] px-3.5 py-3">
            <div>
              <div className="text-[12px] font-bold text-ink">Menu tersedia</div>
              <div className="mt-0.5 text-[10.5px] text-muted">Jika dimatikan, menu berstatus habis dan tidak bisa dipesan.</div>
            </div>
            <Toggle checked={form.is_available} onChange={(v) => setForm((f) => ({ ...f, is_available: v }))} label="Menu tersedia" />
          </div>
        </form>
      </AdminModal>

      {toastNode}
    </div>
  );
}
