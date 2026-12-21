# SUKAntin — Prototype Web Pemesanan Kantin

Prototype aplikasi pemesanan makanan/minuman kantin berdasarkan desain Figma **SUKAntin**. Pelanggan memesan lewat tampilan mobile (390×844, dibungkus frame HP saat dibuka di desktop), sementara pengelola mengatur menu, banner, meja/QR, pesanan, kasir tunai, dan pembayaran dari panel admin `/admin`.

> **Status: prototipe.** Seluruh pembayaran dan perubahan status masih disimulasikan (`PAYMENT_SIMULATION=true`). Tidak ada payment gateway yang terhubung. Jangan dipakai untuk transaksi nyata tanpa integrasi pembayaran resmi.

## Fitur Utama

### Customer
- **Beranda** mengikuti desain Figma: logo, pencarian, banner promo carousel, shortcut Menu/Pesanan/Scan QR meja, dan daftar kantin.
- **Banner dinamis** — jumlah banner aktif di beranda mengikuti banner yang aktif di admin, lengkap dengan gambar upload. Mendukung 2 mode: kartu oranye dengan badge/judul/subjudul + gambar di kanan, atau gambar penuh (full-bleed) bila teks dikosongkan.
- **Scan QR meja** — alur utama memakai tombol simulasi sesuai desain (“Simulasikan QR meja terbaca” / “tidak terbaca”), ditambah opsi uji coba kamera sungguhan.
- **Menu & kantin** — lihat menu per kantin, cari menu, tambah ke keranjang, atur jumlah dan catatan, pesan dari beberapa kantin sekaligus.
- **Pembayaran prototipe**:
  - **QRIS** — menampilkan gambar QRIS yang diupload admin atau QR yang dibuat dari payload demo, tombol unduh QR, simulasi berhasil/gagal, batalkan.
  - **Virtual Account** — menampilkan nama bank dan nomor VA dari admin, tombol salin, simulasi berhasil/gagal.
  - **Tunai** — barcode **Code128** per tagihan kantin (bisa dipindai kasir admin) + tombol simulasi pembayaran tunai.
- **Pesanan** — daftar pesanan, status real-time (polling), detail pesanan + nomor antrean per kantin, ajukan pembatalan, simulasi “pesanan siap”, dan rating bintang setelah pesanan siap.

### Admin (`/admin`)
- Login dengan password ter-hash (scrypt) dan cookie sesi HMAC.
- **Dashboard** — ringkasan pesanan, pendapatan lunas, pesanan terbaru, konten aktif, peringatan permintaan pembatalan.
- **Pesanan** — filter status, pencarian, proses pesanan, tandai siap diambil, setujui/tolak permintaan pembatalan.
- **Kasir Tunai** — scan barcode Code128 dengan kamera (butuh HTTPS) atau input token manual, daftar tagihan tunai, tandai lunas.
- **Kelola Menu** — tambah/edit/hapus menu, upload foto, kategori (termasuk buat kategori baru), toggle ketersediaan, harga, estimasi, urutan.
- **Banner Beranda** — live preview dua mode, upload gambar, toggle aktif, atur urutan dan kantin tujuan.
- **Kantin** — edit nama, tagline, gambar, rating, antrean, estimasi, urutan, aktif/nonaktif.
- **Meja & QR** — 10 meja bersama (1-10), generate QR `/scan?table=token`, unduh QR, cetak per meja atau cetak semua.
- **Pengaturan** — upload gambar QRIS statis / payload QRIS demo / nama merchant, atur nama bank & nomor VA, toggle mode simulasi pembayaran.

## Teknologi

- Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4
- SQLite (`better-sqlite3`, file `data/sukantin.db`, mode WAL) + upload di `data/uploads`
- QR: `qrcode`; Barcode Code128: `bwip-js`; Scan kamera: `@zxing/browser`
- Font Plus Jakarta Sans + Inter, ikon `lucide-react`
- Deploy: Docker Compose — app berjalan di port **5090** (LAN langsung), Caddy opsional via profile `proxy` untuk domain/HTTPS. Panduan lengkap di [DEPLOY.md](./DEPLOY.md).

## Menjalankan di Komputer Lokal (tanpa Docker)

Prasyarat: **Node.js 22+** dan npm. Di Debian/Ubuntu, pastikan build tools tersedia untuk `better-sqlite3`:

```bash
sudo apt-get update
sudo apt-get install -y build-essential python3
```

Jalankan:

```bash
cp .env.example .env
# sesuaikan bila perlu; untuk lokal nilai default sudah bisa dipakai
npm ci
npm run dev
```

Buka:

- Customer: <http://localhost:3000>
- Admin: <http://localhost:3000/admin/login>
- Cek kesehatan server: <http://localhost:3000/api/health>

Untuk mode produksi lokal:

```bash
npm run build
npm start
```

Database dan folder upload dibuat otomatis saat pertama kali dijalankan di `./data` (sesuai `DATA_DIR` di `.env`).

### Deploy Docker LAN langsung (port 5090)

Untuk menjalankan di server/container dan mengakses dari device lain di jaringan yang sama, tanpa domain/Caddy:

```bash
cd /opt/sukantin
chmod +x scripts/*.sh
./scripts/deploy.sh --lan
```

Asumsikan `APP_URL=http://IP-LAN-SERVER:5090` di `.env`. Akses customer/admin lewat `http://IP-LAN-SERVER:5090` dan `http://IP-LAN-SERVER:5090/admin/login`. Port 5090/tcp harus terbuka di firewall host/VPS. Kamera scan mungkin perlu HTTPS; gunakan mode domain/HTTPS bila perlu kamera.

### Akun Admin Default (lokal)

| Field | Nilai default |
| --- | --- |
| Email | `admin@sukantin.local` |
| Password | `admin123` |

Akun admin hanya dibuat saat database pertama kali dibuat (folder `data` masih kosong), memakai `ADMIN_EMAIL` dan `ADMIN_PASSWORD` dari `.env`.

> **Penting untuk server produksi:** ganti `SESSION_SECRET` dan `ADMIN_PASSWORD` di `.env` sebelum deploy pertama. Script `scripts/deploy.sh` akan menolak deploy bila nilai default masih dipakai. Setelah database ada, ubah password admin dengan `./scripts/set-admin-password.sh`.

## Mode Simulasi Pembayaran

- Saat pertama kali database dibuat, nilai awal mode simulasi mengikuti `PAYMENT_SIMULATION=true` di `.env`.
- Setelah berjalan, mode simulasi diatur dari **Admin → Pengaturan → Mode Simulasi Pembayaran**.
- Saat simulasi **aktif**, tombol simulasi tampil di halaman pembayaran customer dan halaman status pesanan.
- Saat simulasi **nonaktif**, tombol/API simulasi dinonaktifkan; kasir admin tetap bisa menandai tagihan tunai, dan admin tetap bisa memproses pesanan. Karena belum ada payment gateway, QRIS/VA belum bisa diselesaikan customer pada mode ini.
- QRIS hanya berupa gambar/QR statis dari admin, tanpa verifikasi otomatis. VA hanya menampilkan nomor untuk ditransfer manual. Barcode tunai hanya token tagihan; pelunasan dilakukan kasir di panel admin.

### Catatan Kamera

Browser hanya mengizinkan akses kamera pada **HTTPS** atau `localhost`. Untuk uji coba scan kamera di server produksi, gunakan domain dengan HTTPS (otomatis disediakan Caddy pada panduan deploy). Bila diakses lewat HTTP biasa, tombol simulasi tetap bisa dipakai.

## Deploy ke Server Debian

Panduan langkah demi langkah (DNS, instal Docker, `.env`, deploy, HTTPS otomatis, backup, restore, update, ganti password, troubleshooting) ada di **[DEPLOY.md](./DEPLOY.md)**.

Ringkasan setelah server siap dan kode sudah diupload ke `/opt/sukantin`:

```bash
cd /opt/sukantin
cp .env.example .env
nano .env                 # isi APP_URL sesuai mode, SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
chmod 600 .env
chmod +x scripts/*.sh

# LAN langsung (port 5090, tanpa Caddy):
./scripts/deploy.sh --lan

# Atau domain/HTTPS (app + Caddy):
./scripts/deploy.sh
```

Untuk mode LAN, buka `http://IP-LAN-SERVER:5090` dan `/admin/login`. Untuk mode domain, buka `https://DOMAIN_ANDA` dan `/admin`. `APP_URL` harus sama dengan cara akses yang dipakai.

## Script Operasional

| Script | Fungsi |
| --- | --- |
| `./scripts/deploy.sh` | Validasi `.env`, build image, jalankan `app` + Caddy (mode domain/HTTPS). Dipakai untuk deploy pertama maupun update. |
| `./scripts/deploy.sh --lan` | Validasi `.env`, build image, jalankan hanya `app` di port 5090 (tanpa Caddy) untuk akses LAN. |
| `./scripts/backup.sh` | Backup konsisten database SQLite + folder uploads ke `./backups/sukantin-YYYYMMDD-HHMMSS.tar.gz` (retensi default 14 hari). |
| `./scripts/set-admin-password.sh [email] [password]` | Membuat akun admin baru atau mengganti password admin. Tanpa argumen memakai `ADMIN_EMAIL`/`ADMIN_PASSWORD` dari container. |
| `./scripts/deploy.sh` + `docker compose logs -f app caddy` | Melihat log aplikasi dan Caddy. |

## Struktur Folder Penting

```text
sukantin/
├─ src/
│  ├─ app/                 # halaman customer, admin, dan API route
│  ├─ components/          # komponen UI customer & admin
│  └─ lib/                 # database SQLite, auth, crypto, format, tipe
├─ public/images/          # aset gambar dari desain (logo, foto kantin/menu, banner)
├─ scripts/                # deploy, backup, reset password admin
├─ data/                   # (dibuat saat runtime) database + upload; tidak di-commit
├─ Dockerfile
├─ docker-compose.yml
├─ Caddyfile
├─ .env.example
├─ DEPLOY.md
└─ README.md
```

## Batasan Prototype

- Tidak ada payment gateway; pembayaran QRIS/VA/tunai hanya simulasi atau konfirmasi manual admin.
- Data disimpan di satu file SQLite — cocok untuk satu instance server, jangan dijalankan multi-replica.
- Rate limit login admin disimpan di memori proses (reset saat restart).
- Upload gambar dibatasi 2 MB per file dan hanya format gambar umum (PNG/JPG/WEBP/GIF).
- Belum ada fitur lupa password/email; reset password admin lewat script di server.
- Sebelum dipakai produksi nyata: ganti kredensial default, aktifkan HTTPS, siapkan backup rutin, dan integrasikan payment gateway resmi bila pembayaran otomatis dibutuhkan.
