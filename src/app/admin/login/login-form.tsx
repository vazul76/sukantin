"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole, Mail } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login gagal");
      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal");
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#f4eee8] px-4 py-10">
      <div className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-primary/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-gold/15 blur-3xl" />

      <div className="relative w-full max-w-[900px] overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_30px_70px_-30px_rgba(76,43,20,0.35)] md:grid md:grid-cols-[0.95fr_1.05fr]">
        <div className="relative hidden flex-col justify-between overflow-hidden bg-[#d9470f] p-9 text-white md:flex">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <div className="absolute -bottom-20 -left-14 h-64 w-64 rounded-full bg-[#a8360a]/50" />
          <div className="relative">
            <div className="inline-flex rounded-2xl bg-white px-4 py-2.5 shadow-sm">
              <img src="/images/logo.png" alt="SUKAntin" className="h-[30px] w-auto" />
            </div>
            <h1 className="mt-10 font-display text-[34px] font-extrabold leading-[1.1] tracking-[-1px]">
              Kelola kantin
              <br />
              lebih mudah.
            </h1>
            <p className="mt-4 max-w-[280px] text-[13px] leading-relaxed text-white/80">
              Atur menu, banner promo, meja & QR, pesanan, hingga pembayaran tunai dari satu panel admin SUKAntin.
            </p>
          </div>
          <ul className="relative space-y-2.5 text-[12px] font-medium text-white/85">
            {["Banner & menu dinamis dengan upload gambar", "Pesanan real-time + persetujuan pembatalan", "Kasir tunai dengan scan barcode Code128"].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#ffd08f]" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="p-6 sm:p-9">
          <Link href="/" className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted transition hover:text-primary">
            <ArrowLeft size={14} /> Kembali ke aplikasi customer
          </Link>

          <div className="mt-6 md:hidden">
            <img src="/images/logo.png" alt="SUKAntin" className="h-[34px] w-auto" />
          </div>

          <div className="mt-5">
            <span className="inline-flex rounded-full bg-primary-soft px-3 py-1 text-[10px] font-bold uppercase tracking-[1px] text-primary">
              Panel Admin
            </span>
            <h2 className="mt-3 text-[26px] font-extrabold tracking-[-0.4px] text-ink">Masuk ke Dashboard</h2>
            <p className="mt-1.5 text-[12.5px] text-muted">Gunakan akun administrator SUKAntin.</p>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] font-medium text-red-600">
                {error}
              </div>
            ) : null}

            <div>
              <label className="label" htmlFor="email">Email Admin</label>
              <div className="relative">
                <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@sukantin.local"
                  className="input !h-12 !rounded-xl !pl-10"
                />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="password">Password</label>
              <div className="relative">
                <LockKeyhole size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  id="password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="input !h-12 !rounded-xl !pl-10 !pr-11"
                />
                <button
                  type="button"
                  aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
                  onClick={() => setShow((v) => !v)}
                  className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-cream hover:text-ink"
                >
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={busy} className="btn-primary !mt-2 !h-12 !min-h-0 !rounded-xl">
              {busy ? (
                <>
                  <Loader2 size={17} className="animate-spin" /> Memeriksa akun...
                </>
              ) : (
                "Masuk ke Panel Admin"
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-[10.5px] leading-relaxed text-muted">
            Kredensial admin diatur lewat <code className="rounded bg-cream px-1 py-0.5">ADMIN_EMAIL</code> dan{" "}
            <code className="rounded bg-cream px-1 py-0.5">ADMIN_PASSWORD</code> saat pertama kali database dibuat.
          </p>
        </div>
      </div>
    </div>
  );
}
