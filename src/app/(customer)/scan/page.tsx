"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import { AlertTriangle, Camera, CameraOff, CheckCircle2, QrCode, ScanLine } from "lucide-react";
import type { TableRow } from "@/lib/types";
import { PageHeader, PhoneModal, Spinner } from "@/components/ui";
import { useCustomer } from "@/components/customer-provider";

type ModalState =
  | { type: "confirm"; table: TableRow; source: "simulasi" | "kamera" }
  | { type: "error"; title: string; message: string }
  | null;

function tokenFromScan(text: string): string | null {
  const raw = text.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.searchParams.get("table") || url.searchParams.get("token") || null;
  } catch {
    return raw.startsWith("meja-") ? raw : null;
  }
}

export default function ScanPage() {
  const router = useRouter();
  const { setTable, notify } = useCustomer();
  const [nextPath, setNextPath] = useState("/menu");
  const nextRef = useRef("/menu");
  const [tables, setTables] = useState<TableRow[]>([]);
  const [modal, setModal] = useState<ModalState>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [checking, setChecking] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const handlingRef = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/menu";
    setNextPath(safe);
    nextRef.current = safe;

    fetch("/api/tables", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setTables(d.tables || []))
      .catch(() => {});

    const token = params.get("table");
    if (token) {
      fetch(`/api/tables?token=${encodeURIComponent(token)}`, { cache: "no-store" })
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) throw new Error(d.error || "QR meja tidak dikenali.");
          setModal({ type: "confirm", table: d.table, source: "kamera" });
        })
        .catch((e) => setModal({ type: "error", title: "QR meja tidak terbaca", message: String(e.message || e) }));
    }
  }, []);

  const stopCamera = useCallback(() => {
    try {
      controlsRef.current?.stop();
    } catch {
      // ignore
    }
    controlsRef.current = null;
    const video = videoRef.current;
    if (video?.srcObject) {
      const stream = video.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const validateToken = useCallback(
    async (token: string, source: "kamera" | "simulasi") => {
      setChecking(true);
      try {
        const r = await fetch(`/api/tables?token=${encodeURIComponent(token)}`, { cache: "no-store" });
        const d = await r.json();
        if (!r.ok) {
          setModal({ type: "error", title: "QR meja tidak terbaca", message: d.error || "QR tidak dikenali. Pastikan kamu memindai QR meja SUKAntin." });
        } else {
          setModal({ type: "confirm", table: d.table, source });
        }
      } catch {
        setModal({ type: "error", title: "Gagal memeriksa QR", message: "Tidak bisa terhubung ke server. Coba lagi." });
      } finally {
        setChecking(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!cameraActive) return;
    let cancelled = false;
    const video = videoRef.current;
    if (!video) return;
    setCameraLoading(true);
    setCameraError("");
    handlingRef.current = false;

    const reader = new BrowserQRCodeReader();
    reader
      .decodeFromConstraints({ video: { facingMode: { ideal: "environment" } }, audio: false }, video, (result, _error, controls) => {
        controlsRef.current = controls;
        if (cancelled) {
          controls.stop();
          return;
        }
        setCameraLoading(false);
        if (result && !handlingRef.current) {
          const token = tokenFromScan(result.getText());
          if (!token) {
            setModal({
              type: "error",
              title: "QR tidak dikenali",
              message: "Kode yang terbaca bukan QR meja SUKAntin. Coba pindai QR meja yang benar.",
            });
            // keep scanning after dismissing error; stop to avoid repeat noise
            controls.stop();
            controlsRef.current = null;
            setCameraActive(false);
            return;
          }
          handlingRef.current = true;
          controls.stop();
          controlsRef.current = null;
          setCameraActive(false);
          void validateToken(token, "kamera");
        }
      })
      .then((controls) => {
        if (cancelled) controls.stop();
        else {
          controlsRef.current = controls;
          setCameraLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setCameraLoading(false);
        const name = (err as { name?: string })?.name || "";
        const message =
          name === "NotAllowedError" || name === "SecurityError"
            ? "Izin kamera ditolak. Aktifkan izin kamera di browser, lalu coba lagi. Kamu tetap bisa memakai tombol simulasi."
            : name === "NotFoundError"
              ? "Kamera tidak ditemukan di perangkat ini. Gunakan tombol simulasi di bawah."
              : "Kamera tidak bisa diakses. Pastikan halaman dibuka lewat HTTPS atau localhost.";
        setCameraError(message);
        setModal({ type: "error", title: "Kamera tidak dapat diakses", message });
        setCameraActive(false);
      });

    return () => {
      cancelled = true;
      try {
        controlsRef.current?.stop();
      } catch {
        // ignore
      }
      controlsRef.current = null;
    };
  }, [cameraActive, validateToken]);

  const closeCamera = () => {
    stopCamera();
    setCameraActive(false);
  };

  const simulateRead = () => {
    if (checking) return;
    if (tables.length === 0) {
      fetch("/api/tables", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          const list: TableRow[] = d.tables || [];
          setTables(list);
          const preferred = list.find((t) => t.number === "10") || list[0];
          if (preferred) setModal({ type: "confirm", table: preferred, source: "simulasi" });
          else setModal({ type: "error", title: "Belum ada meja", message: "Admin belum membuat data meja." });
        })
        .catch(() => setModal({ type: "error", title: "Gagal memuat meja", message: "Coba lagi sebentar." }));
      return;
    }
    const preferred = tables.find((t) => t.number === "10") || tables[0];
    setModal({ type: "confirm", table: preferred, source: "simulasi" });
  };

  const simulateUnreadable = () => {
    setModal({
      type: "error",
      title: "QR meja tidak terbaca",
      message: "QR tidak terbaca. Pastikan QR berada di dalam kotak dan pencahayaan cukup, lalu coba lagi.",
    });
  };

  const confirmTable = () => {
    if (!modal || modal.type !== "confirm") return;
    const t = modal.table;
    setTable({ id: t.id, number: t.number, token: t.token });
    notify(`Meja ${t.number} dipilih`);
    setModal(null);
    router.push(nextPath || "/menu");
  };

  return (
    <div className="flex min-h-full flex-col bg-cream px-5 pb-7">
      <PageHeader backHref="/" />
      <div className="-mt-1 text-center">
        <h1 className="text-[22px] font-extrabold leading-tight tracking-[-0.3px]">Scan QR Meja</h1>
        <p className="mt-1.5 text-[12px] text-muted">Arahkan kamera ke QR code di mejamu</p>
      </div>

      <div className="relative mx-auto mt-7 aspect-[270/250] w-[270px] max-w-full">
        {cameraActive ? (
          <div className="absolute inset-0 overflow-hidden rounded-[26px] bg-dark">
            <video ref={videoRef} muted playsInline autoPlay className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 bg-black/15" />
            {cameraLoading ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <Spinner light />
              </div>
            ) : null}
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <QrCode size={72} strokeWidth={1.1} className="text-ink/10" />
          </div>
        )}

        {/* corner brackets, matching the Figma layout */}
        <span className="pointer-events-none absolute left-[8px] top-0 h-[12px] w-[70px] rounded-full bg-ink" />
        <span className="pointer-events-none absolute left-[8px] top-0 h-[70px] w-[12px] rounded-full bg-ink" />
        <span className="pointer-events-none absolute right-[8px] top-0 h-[12px] w-[70px] rounded-full bg-ink" />
        <span className="pointer-events-none absolute right-[8px] top-0 h-[70px] w-[12px] rounded-full bg-ink" />
        <span className="pointer-events-none absolute bottom-0 left-[8px] h-[12px] w-[70px] rounded-full bg-ink" />
        <span className="pointer-events-none absolute bottom-0 left-[8px] h-[70px] w-[12px] rounded-full bg-ink" />
        <span className="pointer-events-none absolute bottom-0 right-[8px] h-[12px] w-[70px] rounded-full bg-ink" />
        <span className="pointer-events-none absolute bottom-0 right-[8px] h-[12px] w-[70px] rounded-full bg-ink" />
        <span className="scan-line pointer-events-none absolute left-[8px] right-[8px] top-1/2 h-[5px] rounded-full bg-primary" />
      </div>

      <div className="mt-6 text-center">
        {checking ? (
          <p className="text-[13.5px] font-bold text-primary">Memeriksa QR meja...</p>
        ) : cameraActive ? (
          <p className="text-[13.5px] font-bold text-emerald-600">Kamera aktif — arahkan ke QR meja</p>
        ) : (
          <p className="text-[13.5px] font-bold text-emerald-600">{cameraError ? "Kamera tidak aktif" : "Menunggu pemindaian QR"}</p>
        )}
        <p className="mx-auto mt-1.5 max-w-[280px] text-[11px] leading-relaxed text-muted">
          {cameraActive
            ? "QR akan otomatis terbaca saat berada di dalam kotak."
            : "Gunakan tombol simulasi di bawah untuk mencoba alurnya."}
        </p>
      </div>

      <div className="mt-auto space-y-2.5 pt-6">
        <button type="button" onClick={simulateRead} disabled={checking} className="btn-primary">
          {checking ? <Spinner light /> : null}
          Simulasikan QR meja terbaca
        </button>
        <button type="button" onClick={simulateUnreadable} disabled={checking} className="btn-outline">
          Simulasikan QR tidak terbaca
        </button>

        {cameraActive ? (
          <button type="button" onClick={closeCamera} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-white/70 py-3 text-[11.5px] font-semibold text-muted transition hover:border-primary hover:text-primary">
            <CameraOff size={15} /> Matikan kamera
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setCameraError("");
              setModal(null);
              setCameraActive(true);
            }}
            disabled={checking}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-white/70 py-3 text-[11.5px] font-semibold text-muted transition hover:border-primary hover:text-primary"
          >
            <Camera size={15} /> Uji coba scan kamera (opsional)
          </button>
        )}

        <button type="button" onClick={() => router.push(nextPath || "/")} className="btn-dark">
          Tutup
        </button>
      </div>

      <PhoneModal open={Boolean(modal)} onClose={() => setModal(null)} align="center">
        {modal?.type === "confirm" ? (
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={34} strokeWidth={2} />
            </div>
            <p className="mt-4 text-[11px] font-bold uppercase tracking-[1px] text-muted">
              {modal.source === "simulasi" ? "Simulasi QR terbaca" : "QR meja terdeteksi"}
            </p>
            <h2 className="mt-1.5 text-[24px] font-extrabold leading-tight">Meja {modal.table.number}</h2>
            <div className="mt-4 rounded-2xl bg-cream px-4 py-3 text-[11.5px] leading-relaxed text-muted">
              Pastikan nomor meja sesuai dengan tempat dudukmu. Pesanan akan diantar ke meja ini.
            </div>
            <div className="mt-5 flex gap-2.5">
              <button type="button" onClick={() => setModal(null)} className="btn-outline flex-1">
                Batal
              </button>
              <button type="button" onClick={confirmTable} className="btn-primary flex-1">
                Gunakan Meja
              </button>
            </div>
          </div>
        ) : null}

        {modal?.type === "error" ? (
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-500">
              <AlertTriangle size={32} strokeWidth={2} />
            </div>
            <h2 className="mt-4 text-[19px] font-extrabold leading-tight">{modal.title}</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">{modal.message}</p>
            <button type="button" onClick={() => setModal(null)} className="btn-primary mt-5">
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={() => {
                setModal(null);
                simulateRead();
              }}
              className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-primary"
            >
              <ScanLine size={14} /> Pakai simulasi QR terbaca
            </button>
          </div>
        ) : null}
      </PhoneModal>
    </div>
  );
}
