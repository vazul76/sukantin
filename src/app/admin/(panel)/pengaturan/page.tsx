"use client";

import { useCallback, useEffect, useState } from "react";
import { CreditCard, Info, Loader2, QrCode, Save, ShieldAlert, Landmark } from "lucide-react";
import {
  AdminTitle,
  Field,
  ImageUpload,
  LoadingBlock,
  Toggle,
  useAdminToast,
} from "@/components/admin-ui";

const DEFAULTS: Record<string, string> = {
  qris_image: "",
  qris_payload: "",
  qris_merchant: "",
  va_number: "",
  va_bank: "",
  simulation_enabled: "1",
};

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, string> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { notify, toastNode } = useAdminToast();

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const d = await res.json();
      setSettings({ ...DEFAULTS, ...(d.settings || {}) });
    } catch {
      setError("Gagal memuat pengaturan.");
      setSettings({ ...DEFAULTS });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (key: string, value: string) => {
    setSettings((prev) => ({ ...(prev || DEFAULTS), [key]: value }));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qris_image: settings.qris_image,
          qris_payload: settings.qris_payload,
          qris_merchant: settings.qris_merchant,
          va_number: settings.va_number,
          va_bank: settings.va_bank,
          simulation_enabled: settings.simulation_enabled === "1" ? "1" : "0",
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Gagal menyimpan pengaturan");
      setSettings({ ...DEFAULTS, ...(d.settings || {}) });
      notify("Pengaturan berhasil disimpan");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan pengaturan");
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <div>
        <AdminTitle title="Pengaturan" description="Atur QRIS, Virtual Account, dan mode simulasi pembayaran." />
        <LoadingBlock label="Memuat pengaturan..." />
      </div>
    );
  }

  const simulationOn = settings.simulation_enabled === "1";
  const qrisPreview = settings.qris_image
    ? settings.qris_image
    : `/api/qr?text=${encodeURIComponent(settings.qris_payload || "SUKANTIN-DEMO-QRIS-STATIC")}`;

  return (
    <form onSubmit={save}>
      <AdminTitle
        title="Pengaturan"
        description="Atur QRIS statis, nomor Virtual Account, dan mode simulasi. Pengaturan ini dipakai halaman pembayaran customer."
        action={
          <button type="submit" disabled={saving} className="a-btn">
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {saving ? "Menyimpan..." : "Simpan Pengaturan"}
          </button>
        }
      />

      {error ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-600">{error}</div>
      ) : null}

      <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-primary-line bg-primary-soft px-4 py-3.5 text-[11.5px] leading-relaxed text-ink">
        <Info size={16} className="mt-0.5 shrink-0 text-primary" />
        <div>
          <b>Semua pembayaran masih berupa prototipe.</b> Tidak ada payment gateway yang terhubung. QRIS hanya menampilkan gambar/QR
          dari data di bawah, VA hanya menampilkan nomor dan instruksi, dan status pembayaran berubah lewat simulasi atau tombol
          kasir tunai. Jangan gunakan untuk transaksi sungguhan tanpa integrasi pembayaran resmi.
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <div className="space-y-5">
          <section className="a-card p-4 md:p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <QrCode size={19} />
              </span>
              <div>
                <h2 className="text-[15px] font-extrabold text-ink">Pembayaran QRIS</h2>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
                  Atur gambar QRIS statis atau payload demo dan nama merchant yang tampil di halaman pembayaran QRIS customer.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <ImageUpload
                label="Gambar QRIS Statis (opsional)"
                value={settings.qris_image}
                onChange={(url) => set("qris_image", url)}
                previewClassName="h-40 w-40"
                hint="Tampil 1:1 (196×196 di customer, 160×160 di pratinjau admin). Jika kosong, QR dibuat otomatis dari payload di bawah."
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama Merchant QRIS">
                  <input
                    value={settings.qris_merchant}
                    onChange={(e) => set("qris_merchant", e.target.value)}
                    placeholder="SUKAntin Demo"
                    maxLength={120}
                    className="input"
                  />
                </Field>
                <Field label="Payload QRIS Demo" hint="String bebas untuk membuat QR demo. Tidak terhubung ke bank/QRIS sungguhan.">
                  <input
                    value={settings.qris_payload}
                    onChange={(e) => set("qris_payload", e.target.value)}
                    placeholder="SUKANTIN-DEMO-QRIS-STATIC"
                    maxLength={300}
                    className="input font-mono !text-[12px]"
                  />
                </Field>
              </div>
            </div>
          </section>

          <section className="a-card p-4 md:p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <Landmark size={19} />
              </span>
              <div>
                <h2 className="text-[15px] font-extrabold text-ink">Virtual Account (Transfer Bank)</h2>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
                  Nomor VA dan nama bank yang tampil di halaman pembayaran Virtual Account customer. Pelanggan bisa menyalin nomor VA.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Nama Bank / Atas Nama">
                <input
                  value={settings.va_bank}
                  onChange={(e) => set("va_bank", e.target.value)}
                  placeholder="Bank SUKPay • a.n. SUKAntin"
                  maxLength={120}
                  className="input"
                />
              </Field>
              <Field label="Nomor Virtual Account">
                <input
                  value={settings.va_number}
                  onChange={(e) => set("va_number", e.target.value)}
                  placeholder="8808 1234 5678 0017"
                  maxLength={60}
                  className="input font-mono"
                />
              </Field>
            </div>
          </section>

          <section className={`a-card p-4 md:p-5 ${simulationOn ? "" : "ring-1 ring-amber-200"}`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${simulationOn ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
                  {simulationOn ? <CreditCard size={19} /> : <ShieldAlert size={19} />}
                </span>
                <div>
                  <h2 className="text-[15px] font-extrabold text-ink">Mode Simulasi Pembayaran</h2>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
                    Saat aktif, tombol simulasi tampil di halaman pembayaran QRIS/VA/Tunai dan halaman status pesanan.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <span className={`text-[11px] font-bold ${simulationOn ? "text-emerald-600" : "text-amber-600"}`}>
                  {simulationOn ? "Aktif" : "Nonaktif"}
                </span>
                <Toggle
                  checked={simulationOn}
                  onChange={(v) => set("simulation_enabled", v ? "1" : "0")}
                  label="Mode simulasi pembayaran"
                />
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-line bg-[#fcfaf8] px-3.5 py-3 text-[11px] leading-relaxed text-muted">
              <div className="font-bold text-ink">Yang terjadi jika mode simulasi dimatikan:</div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                <li>Tombol <b>Simulasikan berhasil</b>, <b>Uji kendala</b>, dan <b>Simulasikan pembayaran tunai</b> di halaman customer disembunyikan.</li>
                <li>Tombol <b>Simulasikan pesanan siap</b> di halaman status pesanan juga disembunyikan.</li>
                <li>API simulasi menolak permintaan, tetapi kasir admin tetap bisa memindai/menandai tagihan tunai dan admin tetap bisa memproses pesanan.</li>
                <li>Karena belum ada payment gateway, pelanggan tidak bisa menyelesaikan pembayaran QRIS/VA di mode ini — ini hanya untuk menguji tampilan tanpa tombol simulasi.</li>
              </ul>
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className="a-card p-5 xl:sticky xl:top-[88px]">
            <h2 className="text-[15px] font-extrabold text-ink">Pratinjau Tampilan Customer</h2>
            <p className="mt-0.5 text-[11px] text-muted">Tampilan kartu QRIS dan Virtual Account yang akan dilihat pelanggan.</p>

            <div className="mt-4 rounded-2xl border border-line bg-[#fffaf6] p-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.8px] text-muted">QRIS</div>
              <div className="mt-2.5 flex flex-col items-center">
                <div className="rounded-[18px] border border-line bg-white p-2 shadow-[0_4px_16px_rgba(33,36,43,0.05)]">
                  <img src={qrisPreview} alt="Pratinjau QRIS aktif" className="h-[176px] w-[176px] object-contain" />
                </div>
                <div className="mt-2 text-[12px] font-bold text-ink">{settings.qris_merchant || "Nama merchant belum diisi"}</div>
                <div className="mt-0.5 text-center text-[10px] leading-relaxed text-muted">
                  {settings.qris_image ? "Sumber: gambar QRIS yang diupload admin." : "Sumber: QR dibuat dari payload demo."}
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-2xl border border-line bg-white p-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.8px] text-muted">Virtual Account</div>
              <div className="mt-2 text-[12px] font-bold text-ink">{settings.va_bank || "Bank belum diisi"}</div>
              <div className="mt-1.5 rounded-xl border border-dashed border-primary-line bg-cream px-3 py-2.5 font-display text-[18px] font-extrabold tracking-[0.5px] text-ink">
                {settings.va_number || "-"}
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-muted">Nomor VA ditampilkan apa adanya dan dapat disalin pelanggan.</p>
            </div>

            <div className="mt-3 rounded-2xl border border-line bg-white p-4 text-[10.5px] leading-relaxed text-muted">
              <div className="text-[10px] font-bold uppercase tracking-[0.8px]">Status simulasi</div>
              <div className={`mt-1 text-[12px] font-extrabold ${simulationOn ? "text-emerald-600" : "text-amber-600"}`}>
                {simulationOn ? "Aktif — tombol simulasi tampil di customer" : "Nonaktif — tombol simulasi disembunyikan"}
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-line pb-2 pt-4">
        <span className="mr-auto text-[11px] text-muted">Perubahan berlaku untuk customer setelah tombol simpan ditekan.</span>
        <button type="button" onClick={load} disabled={saving} className="a-btn-outline">
          Muat Ulang
        </button>
        <button type="submit" disabled={saving} className="a-btn">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {saving ? "Menyimpan..." : "Simpan Pengaturan"}
        </button>
      </div>

      {toastNode}
    </form>
  );
}
