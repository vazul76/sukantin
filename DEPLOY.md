# Panduan Deploy SUKAntin ke Server Debian

Panduan ini menjelaskan cara menjalankan SUKAntin di server **Debian 12/13**. Ada dua mode:

- **LAN langsung (tanpa domain)**: aplikasi Docker di-port **5090**, diakses dari device lain di jaringan yang sama dengan `http://IP-LAN-SERVER:5090`. Caddy/HTTPS tidak dipakai. Cocok untuk uji internal/papan tulis.
- **Domain/HTTPS (produksi)**: aplikasi Docker di-port internal **5090**, Caddy menerima **80/443** dan meneruskan ke `app:5090`. Caddy mengurus sertifikat HTTPS. Mode ini diperlukan jika ingin memakai kamera scan QR/barcode dan cookie admin `secure`.

Arsitektur singkat:

- Container `app` — aplikasi Next.js SUKAntin di port **5090** (terpublish ke host `5090:5090`), data tersimpan di folder host `./data` (di-mount ke `/data`).
- Container `caddy` (opsional, profile `proxy`) — menerima akses port `80` dan `443`, otomatis mengurus sertifikat HTTPS untuk domain Anda, lalu meneruskan request ke `app:5090`.
- File `.env` di folder project menjadi sumber konfigurasi domain, URL, secret, dan akun admin awal.

---

## 1. Kebutuhan

- Server Debian 12/13 dengan akses SSH dan user yang bisa `sudo`.
- Domain (atau subdomain) yang bisa diatur DNS-nya, misalnya `kantin.sekolah.id` — **wajib** hanya untuk mode HTTPS/produksi. Untuk LAN langsung tanpa domain, domain tidak diperlukan.
- Mode LAN langsung butuh akses dari device lain ke port **5090/tcp** di firewall server dan firewall cloud/VPS (Hetzner, DigitalOcean, AWS Security Group, dll.).
- Mode domain/HTTPS butuh port **80 dan 443** terbuka di firewall server dan firewall cloud/VPS.
- RAM disarankan minimal 1 GB (2 GB lebih nyaman saat build pertama). Bila RAM 1 GB, tambahkan swap 1–2 GB.
- Docker Engine + Docker Compose Plugin (langkah instalasi di bawah).

Cek DNS domain sebelum mulai (khusus mode domain/HTTPS):

```bash
dig +short kantin.sekolah.id
```

Hasilnya harus IP publik server Anda. Jika memakai Cloudflare, sebaiknya mode DNS **DNS only (awan abu-abu)** dulu saat deploy pertama agar penerbitan sertifikat tidak terganggu.

---

## 2. Instal Docker di Debian

Jalankan di server:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git ufw

# Repository resmi Docker
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
```

Izinkan user saat ini menjalankan Docker tanpa `sudo`, lalu **logout/login SSH** (atau jalankan `newgrp docker`):

```bash
sudo usermod -aG docker "$USER"
```

Cek:

```bash
docker --version
docker compose version
```

### Firewall (bila memakai UFW)

```bash
sudo ufw allow OpenSSH
sudo ufw allow 5090/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw enable
sudo ufw status
```

> Buka 5090/tcp untuk akses LAN langsung atau publik via IP:5090. Buka 80/443 untuk mode domain/HTTPS. Jangan lupa membuka port yang dipakai di panel firewall penyedia VPS. Mode LAN saja tidak butuh 80/443; mode HTTPS saja tidak butuh 5090 dari internet (tetapi port 5090 tetap terpublish di host, bisa di-tutup firewall kalau tidak dipakai).

---

## 3. Upload Kode ke Server

Di server, siapkan folder:

```bash
sudo mkdir -p /opt/sukantin
sudo chown "$USER":"$USER" /opt/sukantin
```

Dari komputer lokal Anda (di folder project SUKAntin), kirim kode tanpa `node_modules`, `.next`, `data`, `backups`, dan `.env`:

```bash
rsync -avz \
  --exclude node_modules \
  --exclude .next \
  --exclude data \
  --exclude backups \
  --exclude .env \
  ./ user@IP_SERVER:/opt/sukantin/
```

Alternatif: upload lewat SFTP/SCP atau `git clone` bila kode sudah ada di repository.

> **Jangan menyalin folder `data/` dari komputer lokal** bila ingin mulai dengan database bersih. Folder `data/` akan dibuat otomatis saat container pertama kali berjalan.

---

## 4. Buat File `.env`

Di server:

```bash
cd /opt/sukantin
cp .env.example .env
openssl rand -hex 32
nano .env
```

Isi `.env` sesuai mode. Contoh mode LAN langsung (ganti `192.168.1.50` dengan IP server):

```env
DOMAIN=localhost
APP_URL=http://192.168.1.50:5090
SESSION_SECRET=HASIL_OPENSSL_RAND_HEX_32_DI_SINI
ADMIN_EMAIL=admin@sekolah.id
ADMIN_PASSWORD=GantiDenganPasswordKuat123
DATA_DIR=./data
PORT=5090
PAYMENT_SIMULATION=true
TZ=Asia/Jakarta
```

Contoh mode domain/HTTPS:

```env
DOMAIN=kantin.sekolah.id
APP_URL=https://kantin.sekolah.id
SESSION_SECRET=HASIL_OPENSSL_RAND_HEX_32_DI_SINI
ADMIN_EMAIL=admin@sekolah.id
ADMIN_PASSWORD=GantiDenganPasswordKuat123
DATA_DIR=./data
PORT=5090
PAYMENT_SIMULATION=true
TZ=Asia/Jakarta
```

Keterangan:
- `DOMAIN` — untuk mode domain/HTTPS, domain publik tanpa `https://` dan tanpa garis miring penutup; harus mengarah ke IP server. Untuk mode LAN, `localhost` aman dan Caddy tidak dipakai.
- `APP_URL` — **wajib sama dengan cara akses yang dipakai**. LAN langsung pakai `http://IP-LAN:5090`; domain pakai `https://DOMAIN`. Jika `APP_URL` diawali `https`, cookie admin memakai flag `secure`; membuka dengan HTTP akan membuat login admin kembali ke halaman login.
- `SESSION_SECRET` — tempel hasil `openssl rand -hex 32` (wajib acak, minimal 32 karakter). Jangan memakai contoh di atas.
- `ADMIN_EMAIL` dan `ADMIN_PASSWORD` — akun admin yang dibuat saat database **pertama kali** dibuat. Password minimal 8 karakter dan bukan `admin123` (script deploy akan menolak default). Hindari karakter spasi/`$` agar mudah dibaca Docker Compose.
- `DATA_DIR` — untuk Docker otomatis diarahkan ke `/data` oleh `docker-compose.yml`; baris ini terutama untuk pemakaian lokal/non-Docker.
- `PORT` — dipakai untuk run non-Docker/systemd dan konsistensi dokumentasi; Docker sudah memakai 5090 di Dockerfile/compose.
- `PAYMENT_SIMULATION` — nilai awal mode simulasi saat database dibuat. Setelah berjalan, ubah lewat **Admin → Pengaturan**.

Amankan file `.env`:

```bash
chmod 600 .env
```

> Jika database sudah pernah ada di `data/`, perubahan `ADMIN_EMAIL`/`ADMIN_PASSWORD` di `.env` tidak mengubah akun lama. Gunakan `./scripts/set-admin-password.sh` (lihat bagian [Mengganti Password Admin](#9-mengganti-password-admin)).

---

## 5. Deploy

Pilih satu mode.

### A. LAN langsung (port 5090, tanpa Caddy/HTTPS)

Cocok untuk menguji dari phone/laptop di jaringan yang sama. Server diakses via IP LAN, bukan domain.

```bash
cd /opt/sukantin
chmod +x scripts/*.sh
./scripts/deploy.sh --lan
```

Script akan:

1. Memastikan `.env` ada dan nilainya aman (`SESSION_SECRET` panjang, password admin bukan default). `DOMAIN` bisa tetap `localhost` di mode ini.
2. Menjalankan `docker compose up -d --build --remove-orphans app` — hanya container `app`, tanpa Caddy.
3. Menampilkan status container dan URL LAN.

Build pertama bisa memakan waktu beberapa menit. Cek:

```bash
docker compose ps
docker compose logs --tail=100 app
curl -I http://SERVER_IP:5090/api/health
```

Buka dari device lain di jaringan yang sama:

- Customer: `http://SERVER_IP:5090`
- Admin: `http://SERVER_IP:5090/admin/login`

Pastikan `APP_URL` di `.env` sama dengan `http://SERVER_IP:5090` (bukan `localhost`), supaya cookie admin dan tautan konsisten. Cek IP server dengan `hostname -I`. Jika device lain tidak terbuka, cek firewall host/VPS untuk **5090/tcp** dan pastikan server dan device di jaringan yang sama (bukan terpisah oleh VLAN/guest network).

### B. Domain/HTTPS (app + Caddy)

Untuk produksi dengan domain, atau jika ingin memakai kamera scan QR/barcode.

```bash
cd /opt/sukantin
chmod +x scripts/*.sh
./scripts/deploy.sh
```

Script akan:

1. Memastikan `.env` ada dan nilainya aman (`DOMAIN` bukan `localhost`, `SESSION_SECRET` panjang, password admin bukan default).
2. Menjalankan `docker compose up -d --build --remove-orphans` untuk build image `app` lalu menyalakan `app` + `caddy`.
3. Menampilkan status container.

Build pertama bisa memakan waktu beberapa menit. Bila selesai, cek:

```bash
docker compose ps
docker compose logs --tail=100 app
docker compose logs --tail=100 caddy
```

Tunggu hingga `app` berstatus `healthy` dan `caddy` berjalan. Caddy akan meminta sertifikat HTTPS otomatis begitu DNS mengarah ke server dan port 80/443 terbuka (biasanya beberapa detik hingga 1 menit).

Uji dari komputer Anda:

```bash
curl -I https://kantin.sekolah.id/api/health
```

Atau buka di browser:

- Customer: `https://kantin.sekolah.id`
- Admin: `https://kantin.sekolah.id/admin/login`

Login admin memakai `ADMIN_EMAIL` dan `ADMIN_PASSWORD` yang Anda tulis di `.env`.

### Setelah Berhasil Masuk Admin

1. Cek **Kelola Menu** — tambah/edit menu dan upload foto.
2. Cek **Banner Beranda** — atur banner promo dan gambar.
3. Cek **Meja & QR** — unduh/cetak QR meja untuk setiap meja. QR mengarah ke URL yang dipakai saat halaman admin dibuka: `http://SERVER_IP:5090/scan?table=token` di mode LAN, atau `https://DOMAIN/scan?table=token` di mode domain/HTTPS.
4. Cek **Pengaturan** — atur QRIS (upload gambar QRIS asli Anda atau payload demo), nama merchant, nomor VA, dan mode simulasi.
5. Uji alur customer: scan QR meja (atau simulasi) → pilih menu → checkout → halaman pembayaran → simulasi → status pesanan.

QR meja berisi alamat domain yang sedang dibuka saat halaman admin diakses. Jika nanti ganti domain, cetak ulang QR meja dari domain baru.

---

## 6. Melihat Log & Menghentikan Aplikasi

```bash
cd /opt/sukantin

# Log realtime (Ctrl+C untuk keluar, aplikasi tetap jalan)
docker compose logs -f app
# Mode domain/HTTPS juga:
docker compose logs -f caddy

# Status container
docker compose ps

# Restart aplikasi
docker compose restart app

# Stop sementara (data di ./data tetap aman)
docker compose down

# Nyalakan lagi:
# - LAN: hanya app
docker compose up -d app
# - Domain/HTTPS: app + Caddy (profile proxy)
docker compose --profile proxy up -d
```

Untuk deploy ulang setelah update, pakai `./scripts/deploy.sh` (mode domain/HTTPS) atau `./scripts/deploy.sh --lan` (mode LAN). Script memilih service yang sesuai dan membangun ulang image.

---

## 7. Update Aplikasi

Selalu backup dulu sebelum update:

```bash
cd /opt/sukantin
./scripts/backup.sh
```

Kirim kode terbaru dari komputer lokal **tanpa menghapus `.env` maupun `data/`** (contoh rsync tanpa `--delete`):

```bash
rsync -avz \
  --exclude node_modules \
  --exclude .next \
  --exclude data \
  --exclude backups \
  --exclude .env \
  ./ user@IP_SERVER:/opt/sukantin/
```

Lalu di server:

```bash
cd /opt/sukantin
# Mode LAN:
./scripts/deploy.sh --lan
# Mode domain/HTTPS:
./scripts/deploy.sh
docker compose logs --tail=100 app
```

Database, menu, pesanan, dan gambar upload tetap tersimpan di `./data` karena berada di volume di luar image.

---

## 8. Backup & Restore

### Backup manual

```bash
cd /opt/sukantin
./scripts/backup.sh
```

Hasil disimpan di `./backups/sukantin-YYYYMMDD-HHMMSS.tar.gz`. Isi arsip:

- `sukantin.db` — hasil backup online SQLite yang konsisten (aman dilakukan saat aplikasi berjalan).
- `uploads/` — gambar QRIS, banner, menu, dsb. yang diupload lewat admin.

Backup lama (default lebih dari 14 hari) dihapus otomatis. Atur lokasi dan retensi lewat env:

```bash
BACKUP_DIR=/opt/backups/sukantin KEEP_DAYS=30 ./scripts/backup.sh
```

**Simpan juga salinan backup di luar server** (komputer lain/object storage) agar aman bila server rusak. Contoh cron harian jam 02.00:

```bash
mkdir -p /opt/backups/sukantin
crontab -e
```

Tambahkan baris (ganti `USER` dengan user Anda):

```cron
0 2 * * * cd /opt/sukantin && BACKUP_DIR=/opt/backups/sukantin KEEP_DAYS=14 ./scripts/backup.sh >> /home/USER/sukantin-backup.log 2>&1
```

### Restore dari backup

```bash
cd /opt/sukantin
docker compose down

# Simpan data lama sebagai cadangan, lalu siapkan folder kosong
mv data "data-lama-$(date +%Y%m%d-%H%M%S)" 2>/dev/null || true
mkdir -p data

# Ganti nama file sesuai backup yang dipilih
tar -xzf backups/sukantin-YYYYMMDD-HHMMSS.tar.gz -C data

# Pastikan berisi sukantin.db (dan uploads/)
ls -la data

# Nyalakan kembali
docker compose up -d
docker compose logs --tail=100 app
```

Kepemilikan file di `/data` akan diperbaiki otomatis oleh entrypoint container saat start.

---

## 9. Mengganti Password Admin

Karena database menyimpan password ter-hash, mengubah `ADMIN_PASSWORD` di `.env` tidak otomatis mengubah akun yang sudah ada. Gunakan script:

```bash
cd /opt/sukantin

# Memakai ADMIN_EMAIL & ADMIN_PASSWORD dari container
./scripts/set-admin-password.sh

# Atau tentukan sendiri (password minimal 8 karakter)
./scripts/set-admin-password.sh admin@sekolah.id 'PasswordBaruYangKuat!'
```

Lalu login ulang di `/admin/login`.

Jika lupa password, gunakan perintah kedua dengan email admin Anda. Jika ingin **memaksa semua sesi admin logout** (misalnya curiga cookie bocor), ganti `SESSION_SECRET` di `.env` dengan hasil `openssl rand -hex 32` baru, lalu:

```bash
docker compose up -d
```

Semua admin harus login ulang.

---

## 10. Troubleshooting

| Gejala | Pemeriksaan & solusi |
| --- | --- |
| `docker: permission denied` | User belum masuk grup `docker`. Jalankan `sudo usermod -aG docker "$USER"`, logout/login SSH, atau prefix perintah dengan `sudo`. |
| `./scripts/deploy.sh` menolak `.env` | Mode domain/HTTPS meminta `DOMAIN` bukan `localhost`. Untuk LAN langsung, pakai `./scripts/deploy.sh --lan` dan biarkan `DOMAIN=localhost`; pastikan `SESSION_SECRET` hasil `openssl rand -hex 32` dan `ADMIN_PASSWORD` bukan `admin123` minimal 8 karakter. |
| Caddy belum mendapat sertifikat HTTPS | Cek `dig +short DOMAIN` harus IP server, port 80/443 terbuka di UFW & firewall cloud, dan lihat `docker compose logs caddy`. Matikan nginx/apache di host bila memakai port 80/443 (`sudo ss -tulpn \| grep -E ':80\|:443'`). |
| `app` berstatus `unhealthy` | Lihat `docker compose logs app`. Pastikan build selesai tanpa error dan volume `./data` bisa ditulis (entrypoint memperbaiki otomatis). Coba `docker compose up -d --build`. |
| Login admin gagal padahal `.env` benar | Akun dibuat saat database pertama kali ada. Jalankan `./scripts/set-admin-password.sh ADMIN_EMAIL 'PASSWORD_BARU'`. |
| Login berhasil tapi kembali ke halaman login | Pastikan `APP_URL` sama dengan cara akses. Untuk LAN HTTP, set `APP_URL=http://IP-LAN:5090`; cookie admin tidak `secure`. Untuk domain/HTTPS, set `APP_URL=https://DOMAIN` dan buka dengan HTTPS. Jika `APP_URL` https tetapi dibuka HTTP, cookie `secure` tidak terkirim. |
| Web tidak terbuka dari device lain | Cek `docker compose ps` (app harus running/healthy), `ss -ltnp \\| grep 5090` (terbind 0.0.0.0:5090), firewall host/VPS untuk 5090/tcp, `APP_URL` di `.env`, dan pastikan device/server di jaringan yang sama (bukan VLAN/guest terpisah). Buka `http://IP-LAN-SERVER:5090`, bukan `localhost`. |
| Kamera scan tidak bisa diakses | Browser mewajibkan HTTPS (atau localhost). Di mode LAN HTTP ke IP server, kamera mungkin diblokir; gunakan mode domain/HTTPS, atau tombol simulasi. Tombol simulasi tetap bisa dipakai tanpa kamera. |
| Build gagal / server hang saat build | RAM 1 GB sering kurang. Tambahkan swap: `sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile`, lalu ulangi deploy. |
| Ingin reset total ke data seed | **Menghapus semua pesanan, menu, banner, dan upload.** Jalankan `docker compose down && rm -rf data && ./scripts/deploy.sh` (mode domain/HTTPS) atau `./scripts/deploy.sh --lan` (mode LAN). Database akan dibuat ulang dan akun admin diambil dari `.env`. |
| Error saat upload gambar | Maksimal 2 MB, format PNG/JPG/WEBP/GIF. Cek `docker compose logs app`. |

---

## 11. Reset ke Kondisi Awal (Opsional)

Untuk memulai ulang dari data contoh (4 kantin, 19 menu contoh: 7 menu Kantin A + 4 menu masing-masing untuk Kantin B/C/D, 3 banner, dan 10 meja bersama (1-10)) dan akun admin dari `.env`:

```bash
cd /opt/sukantin
docker compose down
rm -rf data
# Mode LAN:
./scripts/deploy.sh --lan
# Mode domain/HTTPS:
./scripts/deploy.sh
```

> Semua data lama di folder `data/` akan hilang permanen. Backup dulu bila perlu.

---

## 12. Lampiran — Deploy Tanpa Docker (Node.js + systemd + Caddy)

Cara ini opsional bila Anda tidak ingin memakai Docker. Anda perlu mengelola proses, HTTPS, dan backup sendiri.

```bash
# Di server Debian
sudo apt-get update
sudo apt-get install -y curl ca-certificates git build-essential python3
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v   # pastikan v22+

sudo useradd --system --home-dir /opt/sukantin --shell /usr/sbin/nologin sukantin || true
sudo chown -R sukantin:sukantin /opt/sukantin
```

Upload kode ke `/opt/sukantin`, buat `/opt/sukantin/.env` seperti langkah 4 (isi `DATA_DIR=./data`, `PORT=5090`, `HOSTNAME=0.0.0.0`, dan `APP_URL` sesuai mode), lalu pastikan kepemilikan file dan build:

```bash
cd /opt/sukantin
sudo chown -R sukantin:sukantin /opt/sukantin
sudo chmod 600 .env
sudo -u sukantin npm ci
sudo -u sukantin npm run build
```

Buat service systemd `/etc/systemd/system/sukantin.service`:

```ini
[Unit]
Description=SUKAntin
After=network.target

[Service]
Type=simple
User=sukantin
WorkingDirectory=/opt/sukantin
EnvironmentFile=/opt/sukantin/.env
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Aktifkan:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now sukantin
sudo systemctl status sukantin
```

Pasang Caddy sebagai reverse proxy HTTPS (port 80/443 terbuka):

```bash
sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt-get update && sudo apt-get install -y caddy
```

Isi `/etc/caddy/Caddyfile` (mode domain/HTTPS; untuk LAN langsung tanpa Caddy, buka langsung `http://SERVER_IP:5090`):

```caddyfile
kantin.sekolah.id {
    encode zstd gzip
    reverse_proxy 127.0.0.1:5090
}
```

Lalu:

```bash
sudo systemctl reload caddy
sudo journalctl -u sukantin -f
```

Backup manual tanpa Docker: hentikan sementara service lalu salin `data/sukantin.db*` dan `data/uploads`. Untuk backup online yang konsisten, gunakan `node scripts/backup-db.cjs data/sukantin.db /tmp/sukantin-backup.db` (jalankan dari folder project dengan Node terpasang dan `npm ci` sudah dieksekusi).

---

## Catatan Keamanan & Batasan Prototype

- Aplikasi ini **prototype**: pembayaran QRIS/VA/tunai tidak terhubung ke payment gateway dan dikonfirmasi lewat simulasi atau kasir admin. Jangan gunakan untuk transaksi sungguhan tanpa integrasi pembayaran resmi.
- Untuk produksi/publik, gunakan HTTPS (Caddy mengurus ini otomatis) agar cookie admin aman dan kamera bisa diakses. Mode LAN HTTP ke IP server boleh untuk pengujian internal, tapi kamera mungkin diblokir dan cookie admin tidak `secure`.
- Ganti `ADMIN_PASSWORD` dan `SESSION_SECRET` sebelum deploy pertama; jangan bagikan file `.env`.
- SQLite hanya cocok untuk satu instance aplikasi. Jangan menaikkan `replicas`/menjalankan beberapa container `app` bersamaan ke folder data yang sama.
- Lakukan backup rutin dan simpan salinannya di luar server.
