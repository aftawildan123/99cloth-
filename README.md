# 99 Cloth Surabaya — Sistem Pemesanan, Chatbot & Analitik Konveksi

Platform web full-stack terintegrasi untuk **UMKM 99 Cloth (Cabang Surabaya)** yang menggantikan pencatatan pesanan manual dengan katalog produk custom, formulir pemesanan, pelacakan status produksi, asisten **Chatbot AI**, dashboard admin, serta analitik pesanan dan ekspor dataset Data Science.

## Tautan Live & Dokumentasi

| Layanan | Tautan |
| --- | --- |
| **Aplikasi Web (Frontend)** | https://nine9cloth-frontend.onrender.com |
| **Backend REST API (Laravel)** | https://nine9cloth.onrender.com (`/up` untuk healthcheck) |
| **Layanan API Chatbot** | https://capstone-1vqd.onrender.com/ (`/health` & `/docs`) |
| **Repositori Chatbot** | https://github.com/dhnn05/Capstone |
| **Notebook Analisis Data Science** | https://colab.research.google.com/drive/1Dppk2B_l7LegfsqaHhEs437MzFSFCos5?usp=sharing (salinan lokal: [`data-science/`](data-science/)) |
| **Dokumentasi API (Postman)** | [`docs/postman/`](docs/postman/) |

> **Catatan Free Tier:** Layanan di Render Free Tier akan *sleep* setelah ~15 menit tidak aktif, sehingga akses pertama bisa memakan waktu **30–60 detik** untuk bangun kembali.

---

## Fitur Utama

### Sisi Pembeli (Publik)
- **Beranda & Ticker Produk** (`/`): ringkasan layanan, langkah pemesanan, ticker berjalan kontinu, dan pencarian cepat kode pesanan.
- **Katalog Produk Custom** (`/katalog`, `/katalog/:code`): menampilkan **13 kategori produk** lengkap dengan foto, deskripsi, galeri varian (`JAKET`, `PDH`), pilihan bahan, warna, tabel ukuran (`size chart`), serta panduan ukuran desain Lanyard & ID Card.
- **Formulir Pemesanan Custom** (`/pesan`): pilih produk, bahan, warna, ukuran standar/custom, jadwal pengambilan, dan unggah contoh desain (JPG/PNG/WEBP, maks **5 MB** per file, hingga 5 gambar).
- **Kode Pesanan Berurutan (`ORD-YYYY-NNNN`)**: semua pesanan dari web, input manual admin, maupun chatbot otomatis menggunakan format yang konsisten dan unik per tahun.
- **Pelacakan Pesanan & Nota Digital** (`/lacak`): pantau progres produksi, foto hasil produksi, dan nota digital tanpa membocorkan informasi kontak pribadi.
- **Panduan Pemesanan** (`/cara-pesan`) & **Kontak** (`/kontak`).
- **Chatbot AI Pemesanan** (`/chatbot` & widget **Tanya AI**): diakses aman melalui proxy backend (`/api/chat`) tanpa mengekspos API key ke browser.

### Sisi Admin (`/admin`)
- **Dashboard & Analitik Dataset Hidup**:
  - 4 kartu operasional real-time + pesanan terbaru.
  - 6 kartu KPI analitik DS: Total Pesanan, Total Pcs, Total Omzet, **Rata-rata Transaksi**, Ketepatan Waktu (%), dan Rata-rata Durasi.
  - Grafik **Tren Pesanan & Omzet** dengan mode **Lintas Tahun** (jeda bulan kosong), **Per Bulan**, dan **Per Tahun**.
  - Grafik produk terlaris, ring ketepatan waktu, komposisi pelanggan (`BEM` / `HMP` / `Lainnya`), 10 pelanggan teratas, **7 interval distribusi durasi pengerjaan**, dan tabel **10 pesanan dengan durasi terlama**.
  - Filter lengkap: Sumber Data, Tahun, **Bulan**, Produk, **Ketepatan Waktu**, dan Tipe Pelanggan.
- **Export CSV Siap Pakai untuk DS / Streamlit** (menu **`Unduh CSV ▾`**):
  - `order_final.csv` — 1 baris per pesanan unik, UTF-8 pemisah koma (`,`).
  - `order_item_final.csv` — 1 baris per item, UTF-8 pemisah koma (`,`).
  - `dataset_final.csv` — gabungan pesanan & item, format Excel (`;`).
  - Opsi centang **`Samarkan nama pelanggan`** untuk kebutuhan pengujian & privasi MVP.
- **Manajemen Pesanan** (`/admin/pesanan`): tambah pesanan manual, ubah status berurutan (atau batalkan), atur jadwal ambil, unggah/hapus foto produksi (maks **5 MB**), dan cetak nota digital.
- **Master Data & Operasional**: Produk (`/admin/produk`), Bahan (`/admin/bahan`), Warna (`/admin/warna`), Ukuran (`/admin/ukuran`), Riwayat Chatbot (`/admin/chatbot`), Laporan (`/admin/laporan`), dan Pengaturan Situs (`/admin/pengaturan`).

> **Akses Akun Admin Demo:** Dashboard `/admin` memerlukan login Sanctum. Jangan cantumkan kredensial pada repositori publik — akses akun demo diberikan melalui kanal terbatas kepada asesor/PIC tim.

---

## Arsitektur & Teknologi

| Komponen | Teknologi |
| --- | --- |
| **Frontend** | React 19, Vite 8, React Router 7, Tailwind CSS v4, Nginx (Docker) |
| **Backend** | Laravel 13 (PHP 8.3/8.4), Laravel Sanctum, FormRequest Validation |
| **Database** | MySQL / MariaDB (produksi: **TiDB Cloud Starter** dengan TLS) |
| **Deployment** | Render Free Tier (2 Docker Web Services: `frontend` & `backend`) |
| **Integrasi AI** | Proxy backend `/api/chat` → layanan FastAPI Chatbot (`chatbot/`) |

### Struktur Direktori

```text
99cloth-backend-main/
├── backend/              # Laravel 13 REST API, migrasi, tests, Dockerfile
│   ├── app/              # Controllers, Models, Services, Requests, Resources
│   ├── config/           # Konfigurasi app, database, services (chatbot)
│   ├── database/         # Migrations & Seeders
│   ├── docker/           # Nginx config & entrypoint script
│   ├── storage/app/public/products/  # 18 foto katalog produk (13/13 produk)
│   └── tests/Feature/    # Pengujian otomatis PHPUnit
├── frontend/             # React + Vite + Tailwind CSS SPA, Nginx, Dockerfile
│   └── src/              # Pages (public & admin), components, layouts, lib
├── chatbot/              # Layanan/prototipe chatbot FastAPI (Python)
├── data-science/         # Notebook EDA & dashboard Streamlit tim Data Science
│   ├── Capstone_Asah_DS.ipynb        # Pipeline data wrangling, validasi & EDA
│   ├── dashboard_capstone_asah_ds.py # Aplikasi dashboard analitik Streamlit
│   ├── config.toml                   # Konfigurasi tema Streamlit (taruh di .streamlit/)
│   └── requirements.txt              # Dependensi Python Streamlit & visualisasi
├── docs/postman/         # Koleksi Postman & panduan uji API
└── docker-compose.yml    # Orkestrasi lokal (frontend, backend, mysql)
```

---

## Cara Menjalankan di Lokal

### Opsi 1 — Docker Compose (Direkomendasikan)

Pastikan **Docker Desktop** sudah berjalan (`Engine running`), lalu dari folder root proyek:

```bash
docker compose up -d --build
```

- **Frontend:** http://localhost:8080
- **Backend API:** http://localhost:8000 (`/up` untuk healthcheck)
- **MySQL:** container `99cloth-mysql` (database default `cloth99`)

Untuk menghentikan / menjalankan kembali (tanpa menghapus data volume):

```bash
docker compose stop
docker compose start
```

> **Peringatan:** Jangan gunakan `docker compose down -v` karena flag `-v` akan menghapus volume database (`mysql_data`) dan file upload (`backend_storage`).

Jika memulai dari database kosong, jalankan seeder dan rebuild analitik:

```bash
docker exec 99cloth-backend php artisan db:seed --force
docker exec 99cloth-backend php artisan dataset:rebuild-aktif
```

### Opsi 2 — Manual (XAMPP / PHP + Node.js)

**1. Backend (`backend/`):**

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
# Sesuaikan DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD di .env
# (Opsional) isi CHATBOT_BASE_URL dan CHATBOT_API_KEY
php artisan migrate
php artisan storage:link
php artisan db:seed
php artisan dataset:rebuild-aktif
php artisan serve
```

**2. Frontend (`frontend/`):**

```bash
cd frontend
npm ci
npm run dev
```

Frontend akan berjalan di **http://localhost:5173** dan otomatis mem-proxy `/api` serta `/storage` ke `http://127.0.0.1:8000` (dapat diubah lewat env OS `VITE_API_PROXY`).

### Opsi 3 — Dashboard Streamlit Tim Data Science (`data-science/`)

Untuk menjalankan dashboard analitik interaktif Streamlit secara lokal:

```bash
cd data-science
python -m pip install -r requirements.txt
streamlit run dashboard_capstone_asah_ds.py
```

*(Opsional: salin `config.toml` ke folder `data-science/.streamlit/config.toml` agar tema warna terang biru–pink langsung aktif.)*

Setelah dashboard terbuka di browser, unggah 2 file CSV yang dapat diunduh langsung dari menu **`Unduh CSV ▾`** di **Dashboard Admin (`/admin`)** (centang **`Samarkan nama pelanggan`** bila dipakai untuk pengujian/privasi):
- `order_final.csv` (minimal kolom: `order_id`, `order_date`, `total_payment`)
- `order_item_final.csv` (minimal kolom: `order_id`, `product_type`, `quantity`)

---

## Pengujian

### Automated Test Backend (PHPUnit)

```bash
cd backend
php artisan test --filter="PublicEndpointsTest|ChatbotIntegrationTest|OrderDesignUploadTest"
php artisan test --filter="DatasetAndAnalyticsTest"
```

### Build Produksi Frontend

```bash
cd frontend
npm run build
```

### Uji API dengan Postman
Import file koleksi dan environment dari folder [`docs/postman/`](docs/postman/) lalu ikuti langkah di [`docs/postman/PANDUAN_POSTMAN.md`](docs/postman/PANDUAN_POSTMAN.md).

---

## Deployment (Render + TiDB Cloud — Free Tier)

1. **Database:** Buat cluster **TiDB Cloud Starter** (MySQL-compatible), buat database `cloth99`, dan catat host/port/user/password.
2. **Backend (Render Web Service — Docker):**
   - Root Directory: `backend`, Runtime: `Docker`, Plan: `Free`.
   - Set env wajib: `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY`, `APP_URL`, `FRONTEND_ORIGINS`, `LOG_CHANNEL=stderr`, `PORT=8000`, `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT=4000`, `DB_DATABASE=cloth99`, `DB_USERNAME`, `DB_PASSWORD`, `MYSQL_ATTR_SSL_CA=/etc/ssl/certs/ca-certificates.crt`, `RUN_MIGRATIONS=true`, `CHATBOT_BASE_URL`, `CHATBOT_API_KEY`.
3. **Frontend (Render Web Service — Docker):**
   - Root Directory: `frontend`, Runtime: `Docker`, Plan: `Free`.
   - Set env: `PORT=80` dan `BACKEND_URL=https://<url-backend>.onrender.com` (tanpa `/` di akhir).

> **Catatan keamanan & penyimpanan:** Jangan pernah melakukan commit file `.env`, password, atau API key ke repositori. Pada Render Free Tier tidak tersedia *persistent disk*, sehingga file upload **baru** (desain/foto produksi) bersifat sementara saat container restart/redeploy, sedangkan 13 foto katalog utama sudah ikut tersimpan permanen di repositori.
