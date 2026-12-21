"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Loader2, Pencil, Plus, Printer, QrCode, Trash2 } from "lucide-react";
import type { TableRow } from "@/lib/types";
import {
  AdminModal,
  AdminTitle,
  Field,
  LoadingBlock,
  Toggle,
  useAdminToast,
} from "@/components/admin-ui";

interface FormState {
  id: number | null;
  number: string;
  is_active: boolean;
}

function esc(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function openPrintWindow(tables: TableRow[]) {
  const base = window.location.origin;
  const cards = tables
    .map((t) => {
      const scanUrl = `${base}/scan?table=${encodeURIComponent(t.token)}`;
      const qr = `${base}/api/qr?text=${encodeURIComponent(scanUrl)}`;
      return `<div class="card">
        <img src="${qr}" alt="QR Meja ${esc(t.number)}" />
        <div class="no">Meja ${esc(t.number)}</div>
        <div class="help">Scan QR untuk memilih meja ini di SUKAntin</div>
      </div>`;
    })
    .join("");
  const w = window.open("", "_blank", "width=900,height=720");
  if (!w) {
    alert("Popup diblokir browser. Izinkan popup untuk mencetak QR.");
    return;
  }
  w.document.open();
  w.document.write(`<!doctype html>
<html lang="id"><head><meta charset="utf-8"><title>QR Meja — SUKAntin</title>
<style>
  *{box-sizing:border-box} body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:0;padding:24px;background:#fff;color:#21242b}
  h1{font-size:18px;margin:0 0 4px} p.sub{margin:0 0 18px;font-size:12px;color:#5e6673}
  .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
  .card{border:1.5px dashed #d9cec5;border-radius:16px;padding:16px 12px;text-align:center;break-inside:avoid}
  .card img{width:160px;height:160px;object-fit:contain;display:block;margin:0 auto 8px}
  .no{font-size:24px;font-weight:800;margin-top:2px}
  .help{font-size:10px;color:#5e6673;margin-top:4px}
  @media print{body{padding:10mm} @page{margin:10mm}}
</style></head><body>
<h1>QR Meja — SUKAntin</h1>
<p class="sub">Tempelkan QR di meja. Customer memindai QR untuk memilih meja secara otomatis di aplikasi SUKAntin.</p>
<div class="grid">${cards}</div>
<script>
  window.addEventListener('load', function(){ setTimeout(function(){ window.focus(); window.print(); }, 500); });
</script>
</body></html>`);
  w.document.close();
}

export default function AdminTablesPage() {
  const [tables, setTables] = useState<TableRow[] | null>(null);
  const [origin, setOrigin] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>({ id: null, number: "", is_active: true });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const { notify, toastNode } = useAdminToast();

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/tables", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const d = await res.json();
      setTables(d.tables || []);
    } catch {
      setTables([]);
    }
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    load();
  }, [load]);

  const sorted = useMemo(
    () => [...(tables || [])].sort((a, b) => Number(a.number) - Number(b.number) || a.id - b.id),
    [tables]
  );

  const openNew = () => {
    setForm({ id: null, number: "", is_active: true });
    setFormError("");
    setOpen(true);
  };

  const openEdit = (t: TableRow) => {
    setForm({ id: t.id, number: t.number, is_active: Boolean(t.is_active) });
    setFormError("");
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError("");
    if (!form.number.trim()) {
      setFormError("Nomor meja wajib diisi.");
      return;
    }
    const duplicate = (tables || []).some(
      (t) => t.number.toLowerCase() === form.number.trim().toLowerCase() && t.id !== form.id
    );
    if (duplicate) {
      setFormError("Nomor meja tersebut sudah dipakai.");
      return;
    }
    setSaving(true);
    try {
      const body: Record<string, unknown> = { number: form.number.trim() };
      if (form.id) body.is_active = form.is_active;
      const res = await fetch(form.id ? `/api/admin/tables/${form.id}` : "/api/admin/tables", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal menyimpan meja");
      await load();
      setOpen(false);
      notify(form.id ? "Meja berhasil diperbarui" : "Meja baru ditambahkan");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan meja");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (t: TableRow) => {
    setBusyId(t.id);
    try {
      const res = await fetch(`/api/admin/tables/${t.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: t.is_active ? 0 : 1 }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal mengubah meja");
      setTables(d.tables || []);
      notify(t.is_active ? `Meja ${t.number} dinonaktifkan` : `Meja ${t.number} diaktifkan`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal mengubah meja");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (t: TableRow) => {
    if (!window.confirm(`Hapus meja ${t.number}? QR meja ini tidak akan berlaku lagi.`)) return;
    setBusyId(t.id);
    try {
      const res = await fetch(`/api/admin/tables/${t.id}`, { method: "DELETE" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal menghapus meja");
      setTables(d.tables || []);
      notify("Meja dihapus");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal menghapus meja");
    } finally {
      setBusyId(null);
    }
  };

  const total = tables?.length ?? 0;
  const active = tables?.filter((t) => t.is_active).length ?? 0;

  return (
    <div>
      <AdminTitle
        title="Meja & QR Meja"
        description="Kelola 10 meja bersama (1-10) dan cetak QR meja. QR berisi tautan pemilihan meja otomatis; customer juga bisa memakai tombol simulasi di halaman scan."
        action={
          <button type="button" onClick={openNew} className="a-btn">
            <Plus size={15} /> Tambah Meja
          </button>
        }
      />

      {!tables ? (
        <LoadingBlock label="Memuat data meja..." />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-[11.5px] text-muted">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[10.5px] font-bold text-primary">
              <QrCode size={13} /> {total} meja
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10.5px] font-bold text-emerald-700">{active} aktif</span>
            <button
              type="button"
              onClick={() => openPrintWindow((tables || []).filter((t) => t.is_active))}
              disabled={!active}
              className="a-btn a-btn-sm ml-auto"
            >
              <Printer size={13} /> Cetak Semua QR
            </button>
            <span className="w-full text-[10.5px] sm:w-auto">
              QR mengarah ke <code className="rounded bg-cream px-1.5 py-0.5 text-ink">{origin || "..."}/scan?table=…</code>
            </span>
          </div>

          {tables.length === 0 ? (
            <div className="a-card px-5 py-14 text-center text-[12px] text-muted">Belum ada meja. Tambah meja untuk mulai.</div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {sorted.map((t) => {
                const scanUrl = origin ? `${origin}/scan?table=${encodeURIComponent(t.token)}` : "";
                const qrSrc = scanUrl ? `/api/qr?text=${encodeURIComponent(scanUrl)}` : "";
                return (
                  <div key={t.id} className={`a-card flex flex-col p-4 ${t.is_active ? "" : "opacity-60"}`}>
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-primary-soft px-2.5 py-1 text-[10.5px] font-bold text-primary">
                        Meja {t.number}
                      </span>
                      <Toggle
                        checked={Boolean(t.is_active)}
                        onChange={() => toggleActive(t)}
                        label={`Aktifkan meja ${t.number}`}
                      />
                    </div>

                    <div className="mx-auto mt-3 rounded-2xl border border-line bg-white p-2.5">
                      {qrSrc ? (
                        <img src={qrSrc} alt={`QR Meja ${t.number}`} className="h-[136px] w-[136px] object-contain" loading="lazy" />
                      ) : (
                        <div className="h-[136px] w-[136px] animate-pulse rounded-lg bg-cream" />
                      )}
                    </div>
                    <div className="mt-2.5 text-center text-[12px] font-extrabold text-ink">
                      QR Meja {t.number}
                    </div>
                    <div className="mt-0.5 truncate text-center text-[9px] text-muted" title={scanUrl}>
                      {scanUrl || "Menyiapkan tautan..."}
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-1.5">
                      <a
                        href={qrSrc || "#"}
                        download={`qr-meja-${t.number}.png`}
                        className={`a-btn-outline a-btn-sm ${qrSrc ? "" : "pointer-events-none opacity-50"}`}
                      >
                        <Download size={13} /> Unduh QR
                      </a>
                      <button
                        type="button"
                        onClick={() => openPrintWindow([t])}
                        disabled={!t.is_active}
                        className="a-btn a-btn-sm disabled:opacity-50"
                      >
                        <Printer size={13} /> Cetak
                      </button>
                    </div>
                    <div className="mt-1.5 flex gap-1.5">
                      <button type="button" onClick={() => openEdit(t)} className="a-btn-outline a-btn-sm flex-1">
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(t)}
                        disabled={busyId === t.id}
                        className="a-btn-danger a-btn-sm"
                        aria-label={`Hapus meja ${t.number}`}
                      >
                        {busyId === t.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <AdminModal
        open={open}
        onClose={() => !saving && setOpen(false)}
        title={form.id ? "Edit Meja" : "Tambah Meja"}
        description="Setiap meja global punya token unik yang dipakai di QR meja. Nomor meja harus unik dan meja nonaktif tidak bisa dipilih lewat scan."
        maxWidth="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} disabled={saving} className="a-btn-outline">
              Batal
            </button>
            <button type="submit" form="table-form" disabled={saving} className="a-btn">
              {saving ? <Loader2 size={15} className="animate-spin" /> : null}
              {saving ? "Menyimpan..." : form.id ? "Simpan Perubahan" : "Tambah Meja"}
            </button>
          </>
        }
      >
        <form id="table-form" onSubmit={submit} className="space-y-4">
          {formError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11.5px] font-medium text-red-600">{formError}</div>
          ) : null}
          <Field label="Nomor / Nama Meja" hint="Contoh: 1, 2, 10. Nomor meja global dan harus unik.">
            <input
              value={form.number}
              onChange={(e) => setForm({ ...form, number: e.target.value })}
              placeholder="1"
              maxLength={20}
              className="input"
              required
            />
          </Field>
          {form.id ? (
            <div className="flex items-center justify-between rounded-xl border border-line bg-[#fcfaf8] px-3.5 py-3">
              <div>
                <div className="text-[12px] font-bold text-ink">Meja aktif</div>
                <div className="mt-0.5 text-[10.5px] text-muted">Meja nonaktif tidak bisa dipakai scan atau pilihan meja.</div>
              </div>
              <Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label="Meja aktif" />
            </div>
          ) : null}
        </form>
      </AdminModal>

      {toastNode}
    </div>
  );
}