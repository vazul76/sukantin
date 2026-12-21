"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ScanBarcode,
  Search,
  AlertCircle,
} from "lucide-react";
import type { IScannerControls } from "@zxing/browser";
import type { Order, OrderBill } from "@/lib/types";
import { rupiah } from "@/lib/format";
import { AdminTitle, LoadingBlock, StatusPill, useAdminToast } from "@/components/admin-ui";

interface CashBill extends OrderBill {
  order_code: string;
  table_number: string;
  order_status: string;
}

interface LastResult {
  bill: OrderBill;
  order: Order;
  source: "scan" | "manual" | "list";
}

export default function AdminCashierPage() {
  const [bills, setBills] = useState<CashBill[] | null>(null);
  const [billFilter, setBillFilter] = useState<"unpaid" | "paid" | "all">("unpaid");
  const [query, setQuery] = useState("");
  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [camError, setCamError] = useState("");
  const [manualToken, setManualToken] = useState("");
  const [processing, setProcessing] = useState(false);
  const [scanError, setScanError] = useState("");
  const [lastResult, setLastResult] = useState<LastResult | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const handledRef = useRef(false);
  const processingRef = useRef(false);
  const { notify, toastNode } = useAdminToast();

  const loadBills = useCallback(async (silent = true) => {
    try {
      if (!silent) setRefreshing(true);
      const res = await fetch("/api/admin/cash", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const d = await res.json();
      setBills(d.bills || []);
    } catch {
      if (!silent) setBills((prev) => prev ?? []);
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBills(false);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadBills(true);
    }, 6000);
    const onFocus = () => loadBills(true);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadBills]);

  useEffect(() => {
    return () => {
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, []);

  const processToken = useCallback(
    async (rawToken: string, source: LastResult["source"]) => {
      if (processingRef.current) return;
      const token = rawToken.trim();
      if (!token) {
        setScanError("Token barcode kosong.");
        return;
      }
      processingRef.current = true;
      setProcessing(true);
      setScanError("");
      try {
        const res = await fetch("/api/admin/cash", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || "Gagal memproses pembayaran tunai");
        if (d.bill && d.order) {
          setLastResult({ bill: d.bill, order: d.order, source });
          notify(`Pembayaran ${d.bill.canteen_name} #${d.bill.queue_no} berhasil ditandai lunas`);
          setManualToken("");
          await loadBills(true);
        }
      } catch (err) {
        setScanError(err instanceof Error ? err.message : "Gagal memproses pembayaran tunai");
      } finally {
        setProcessing(false);
        processingRef.current = false;
      }
    },
    [loadBills, notify]
  );

  const stopCamera = useCallback(() => {
    try {
      controlsRef.current?.stop();
    } catch {
      // ignore
    }
    controlsRef.current = null;
    setScanning(false);
  }, []);

  const startCamera = async () => {
    if (starting || scanning) return;
    setCamError("");
    setScanError("");
    handledRef.current = false;
    setStarting(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Browser tidak menyediakan akses kamera. Pastikan situs dibuka lewat HTTPS atau localhost, lalu coba browser modern (Chrome/Edge/Safari)."
        );
      }
      if (!videoRef.current) throw new Error("Elemen kamera belum siap.");
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const reader = new BrowserMultiFormatReader(undefined, {
        delayBetweenScanAttempts: 180,
        delayBetweenScanSuccess: 800,
      });
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } }, audio: false },
        videoRef.current,
        (result) => {
          if (!result || handledRef.current) return;
          handledRef.current = true;
          const text = result.getText();
          try {
            controlsRef.current?.stop();
          } catch {
            // ignore
          }
          controlsRef.current = null;
          setScanning(false);
          processToken(text, "scan");
        }
      );
      if (handledRef.current) {
        controls.stop();
        return;
      }
      controlsRef.current = controls;
      setScanning(true);
    } catch (err) {
      try {
        controlsRef.current?.stop();
      } catch {
        // ignore
      }
      controlsRef.current = null;
      setScanning(false);
      const msg = err instanceof Error ? err.message : "Gagal mengakses kamera";
      if (/denied|notallowed|permission/i.test(msg)) {
        setCamError("Izin kamera ditolak. Izinkan akses kamera di pengaturan browser lalu coba lagi.");
      } else if (/notfound|devicesnotfound|no camera/i.test(msg)) {
        setCamError("Kamera tidak ditemukan di perangkat ini. Gunakan input token manual di bawah.");
      } else {
        setCamError(msg);
      }
    } finally {
      setStarting(false);
    }
  };

  const filteredBills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (bills || []).filter((b) => {
      if (billFilter === "unpaid" && b.cash_status === "lunas") return false;
      if (billFilter === "paid" && b.cash_status !== "lunas") return false;
      if (q) {
        const hay = `${b.canteen_name} ${b.queue_no} ${b.order_code} ${b.table_number} ${b.token}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bills, billFilter, query]);

  const unpaidCount = (bills || []).filter((b) => b.cash_status !== "lunas").length;
  const paidCount = (bills || []).filter((b) => b.cash_status === "lunas").length;
  const tabs: Array<{ key: "unpaid" | "paid" | "all"; label: string; count: number }> = [
    { key: "unpaid", label: "Belum Bayar", count: unpaidCount },
    { key: "paid", label: "Lunas", count: paidCount },
    { key: "all", label: "Semua", count: (bills || []).length },
  ];

  return (
    <div>
      <AdminTitle
        title="Kasir Tunai"
        description="Pindai barcode Code128 dari halaman pembayaran tunai pelanggan, atau masukkan token tagihan secara manual, lalu tandai tagihan lunas."
        action={
          <button type="button" onClick={() => loadBills(false)} disabled={refreshing} className="a-btn-outline">
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Muat ulang
          </button>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-5">
          <div className="a-card p-4 md:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-ink">
                  <ScanBarcode size={18} className="text-primary" /> Scan Barcode Tagihan
                </h2>
                <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                  Arahkan kamera ke barcode pada layar pelanggan. Barcode berformat <b>Code128</b> berisi token tagihan tunai.
                </p>
              </div>
              <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[10px] font-bold text-primary">Code128</span>
            </div>

            <div className="relative mt-4 aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[#14171d]">
              <video
                ref={videoRef}
                className="h-full w-full object-cover"
                muted
                playsInline
              />

              {!scanning ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#14171d] px-6 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-white/80">
                    <Camera size={22} />
                  </span>
                  <div className="text-[12.5px] font-semibold text-white/85">
                    {starting ? "Menyiapkan kamera..." : "Kamera belum aktif"}
                  </div>
                  <div className="max-w-[320px] text-[10.5px] leading-relaxed text-white/50">
                    Klik tombol di bawah untuk mulai memindai barcode tagihan tunai. Diperlukan izin kamera dan koneksi HTTPS (atau localhost).
                  </div>
                </div>
              ) : (
                <>
                  <div className="pointer-events-none absolute inset-0 bg-black/15" />
                  <div className="pointer-events-none absolute left-1/2 top-1/2 h-[36%] w-[74%] -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 border-white/85 shadow-[0_0_0_999px_rgba(0,0,0,0.28)]">
                    <div className="scan-line absolute left-2 right-2 h-[2px] rounded-full bg-primary shadow-[0_0_12px_rgba(233,83,13,0.9)]" />
                  </div>
                  <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-[10px] font-semibold text-white">
                    Arahkan barcode ke dalam kotak
                  </div>
                </>
              )}
            </div>

            <div className="mt-3.5 flex flex-wrap gap-2">
              {scanning ? (
                <button type="button" onClick={stopCamera} className="a-btn-outline">
                  <CameraOff size={15} /> Matikan Kamera
                </button>
              ) : (
                <button type="button" onClick={startCamera} disabled={starting} className="a-btn">
                  {starting ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
                  {starting ? "Menyiapkan..." : "Aktifkan Kamera"}
                </button>
              )}
              {scanning ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Kamera aktif, menunggu barcode...
                </span>
              ) : null}
            </div>

            {camError ? (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-red-600">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>{camError}</span>
              </div>
            ) : null}

            <div className="mt-5 border-t border-line pt-4">
              <label className="label" htmlFor="manual-token">Atau masukkan token tagihan manual</label>
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  processToken(manualToken, "manual");
                }}
              >
                <div className="relative flex-1">
                  <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input
                    id="manual-token"
                    value={manualToken}
                    onChange={(e) => setManualToken(e.target.value)}
                    placeholder="Contoh: PAY-12-3-a1b2c3d4"
                    className="input !pl-9"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </div>
                <button type="submit" disabled={processing || !manualToken.trim()} className="a-btn !h-11">
                  {processing ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                  {processing ? "Memproses..." : "Tandai Lunas"}
                </button>
              </form>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                Token bisa dilihat di daftar tagihan sebelah kanan atau dari isi barcode (tekan lama / lihat detail di halaman pembayaran tunai pelanggan).
              </p>
            </div>

            {scanError ? (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11.5px] font-medium leading-relaxed text-red-600">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>{scanError}</span>
              </div>
            ) : null}

            {lastResult ? (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                    <CheckCircle2 size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-extrabold text-emerald-800">Tagihan Lunas!</div>
                    <div className="mt-0.5 text-[11.5px] text-emerald-800/85">
                      {lastResult.bill.canteen_name} <b>#{lastResult.bill.queue_no}</b> · {rupiah(lastResult.bill.subtotal)}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-emerald-700/80">
                      Pesanan {lastResult.order.code} · Meja {lastResult.order.table_number || "-"} ·{" "}
                      {lastResult.order.payment_status === "lunas"
                        ? "Semua tagihan lunas, pesanan diterima kantin."
                        : "Masih ada tagihan kantin lain yang belum lunas."}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <StatusPill status={lastResult.order.status} />
                      <Link href="/admin/pesanan" className="text-[11px] font-bold text-emerald-700 underline decoration-emerald-300 underline-offset-2">
                        Lihat di halaman Pesanan
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <div className="a-card p-4 text-[11px] leading-relaxed text-muted md:p-5">
            <div className="font-bold text-ink">Cara kerja kasir tunai</div>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4">
              <li>Pelanggan memilih pembayaran tunai lalu menunjukkan barcode tagihan per kantin.</li>
              <li>Kasir memindai barcode dengan kamera, atau menyalin token tagihan ke input manual.</li>
              <li>Tagihan kantin tersebut ditandai lunas. Jika semua tagihan sudah lunas, pesanan otomatis masuk antrean <b>Diterima</b>.</li>
              <li>Jika kamera bermasalah di server produksi, pastikan domain diakses lewat <b>HTTPS</b> (browser memblokir kamera pada HTTP biasa).</li>
            </ol>
          </div>
        </div>

        <div className="a-card flex flex-col overflow-hidden">
          <div className="border-b border-line px-4 py-4 md:px-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-extrabold text-ink">Daftar Tagihan Tunai</h2>
                <p className="mt-0.5 text-[11px] text-muted">Tagihan dari pesanan tunai terbaru. Klik Tandai Lunas untuk menyelesaikan tagihan.</p>
              </div>
              <div className="flex gap-1.5 text-[10px] font-bold">
                <span className="rounded-full bg-primary-soft px-2.5 py-1 text-primary">{unpaidCount} belum bayar</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">{paidCount} lunas</span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="flex gap-1.5 rounded-xl bg-[#f6f1ec] p-1">
                {tabs.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setBillFilter(t.key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      billFilter === t.key ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
                    }`}
                  >
                    {t.label}
                    <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[9px] font-bold text-primary">{t.count}</span>
                  </button>
                ))}
              </div>
              <div className="relative min-w-[150px] flex-1">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari kantin, kode, meja..."
                  className="input !h-9 !rounded-xl !pl-8 !text-[11.5px]"
                />
              </div>
            </div>
          </div>

          {!bills ? (
            <div className="p-4">
              <LoadingBlock label="Memuat tagihan tunai..." />
            </div>
          ) : filteredBills.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <p className="text-[13px] font-bold text-ink">
                {bills.length === 0 ? "Belum ada tagihan tunai" : "Tidak ada tagihan pada filter ini"}
              </p>
              <p className="mx-auto mt-1 max-w-[280px] text-[11px] leading-relaxed text-muted">
                {bills.length === 0
                  ? "Tagihan muncul setelah pelanggan membuat pesanan dengan metode pembayaran tunai."
                  : "Coba pilih tab lain atau ubah kata pencarian."}
              </p>
            </div>
          ) : (
            <div className="max-h-[720px] divide-y divide-line/80 overflow-y-auto">
              {filteredBills.map((b) => {
                const paid = b.cash_status === "lunas";
                return (
                  <div key={b.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 md:px-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[12.5px] font-extrabold text-ink">
                          {b.canteen_name} <span className="text-primary">#{b.queue_no}</span>
                        </span>
                        <StatusPill status={b.order_status} />
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-muted">
                        <span>{b.order_code}</span>
                        <span>Meja {b.table_number || "-"}</span>
                        <span>{b.paid_at ? `Lunas ${new Date(b.paid_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}` : "Belum dibayar"}</span>
                      </div>
                      <div className="mt-1.5 font-mono text-[9.5px] text-muted/80 break-all">{b.token}</div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <div className="text-[13px] font-extrabold leading-none text-ink">{rupiah(b.subtotal)}</div>
                      {paid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                          <CheckCircle2 size={12} /> Lunas
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => processToken(b.token, "list")}
                          disabled={processing}
                          className="a-btn a-btn-sm"
                        >
                          {processing ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                          Tandai Lunas
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {toastNode}
    </div>
  );
}
