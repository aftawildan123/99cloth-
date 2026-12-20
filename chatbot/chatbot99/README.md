# Chatbot 99 Cloth

**API 1.3.0 · Asah 2026 · Tim A26-CS102 · Next-Gen AI Engineer**

Chatbot membantu pembeli menyusun pesanan produk custom. Model mengenali maksud pesan, lalu aturan percakapan mengumpulkan rincian tiap produk sampai pembeli menyetujui satu draf. Backend website menerima data terstruktur melalui FastAPI.

[Dataset dan sumber](#dataset-dan-sumber) · [Evaluasi model](#evaluasi-model) · [Integrasi backend](#integrasi-backend) · [Bukti pengujian](#bukti-pengujian)

## Deploy di Render

Unggah folder `chatbot99` ke root repositori sehingga berkas `chatbot99/api.py` ada di GitHub. Pada Web Service Python 3, gunakan pengaturan berikut.

| Pengaturan | Nilai |
|---|---|
| Root Directory | `chatbot99` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `python api.py --host 0.0.0.0 --port $PORT` |
| Health Check Path | `/health` |
| PYTHON_VERSION | `3.12.16` |
| KONVEKSI99_API_KEY | Kunci rahasia yang sama di Render dan backend website |

Model 1.400 contoh sudah disertakan. Jika ingin melatih ulang di build, gunakan `pip install -r requirements.txt && python train.py`. Jalankan satu worker agar sesi percakapan tetap berada di proses yang sama. [Dokumentasi Render](https://render.com/docs/deploy-fastapi).

## WhatsApp admin

Semua konsultasi dan konfirmasi menggunakan satu nomor, https://wa.me/6281943312279. Pada setiap respons yang memiliki `handoff`, tampilkan tombol dengan teks `handoff.label` dan tujuan `handoff.url`. Setelah pembeli menyetujui draf, URL berisi kode dan ringkasan. Pembeli menekan Kirim di WhatsApp. Pertahankan ID sesi selama pengisian draf.

### FAQ dan aturan admin

[faq_admin.py](faq_admin.py) memuat jawaban berdasarkan 28 FAQ yang diberikan admin 99 Cloth. Pencocokan frasa khusus melengkapi 14 kelas model. Data rekening untuk jawaban pembayaran berasal dari instruksi admin. Periksa kembali jika data bank berubah. Status progres, repeat order, dan pelacakan resi dijelaskan melalui panduan ke dashboard atau admin. API chatbot tidak membaca riwayat pesanan dari database FS.

- Minimum 12 pcs per desain atau model. Jumlah lebih kecil masih bisa masuk draf untuk konsultasi sampel. Admin mengonfirmasi kelayakan pesanan.
- DP 70%. Estimasi produksi 20–30 hari kerja setelah penerimaan DP dan persetujuan desain.
- Ukuran XS hingga 5XL. Tambahan Rp10.000 per pcs mulai XXL dicantumkan dalam ringkasan. Harga akhir ditentukan admin. Ukuran anak dan pengukuran custom dikonsultasikan dengan admin.
- Pastikan backend FS menerima kode POLO, material baru di [katalog](data/products.json), serta kunci ukuran 5XL. Kode lama yang telah tersimpan di database perlu tetap dapat dibaca.
- Jalankan `python bukti/uji_faq.py` dari folder ini dengan API lokal aktif. Untuk server lain, tentukan `CHATBOT_BASE_URL` dan `KONVEKSI99_API_KEY` di lingkungan penguji.

Uji di `/docs` dengan Authorize dan POST /chat. Gunakan satu ID sesi per percakapan.

```json
{"session_id":"uji-harga-01","text":"Harga 30 kaos berapa?"}
```

Coba juga “Ongkir ke Surabaya berapa?” dan “Bisa kirim desain sendiri?”. Untuk pesanan terkonfirmasi, URL tombol dapat menyertakan kode dan ringkasan melalui parameter text. Nomor admin diatur di `engine.py` melalui ADMIN_WHATSAPP.

## Masalah dan pengguna sasaran

Sebelumnya admin 99 Cloth cabang Surabaya menerima rincian pesanan melalui WhatsApp dan merekapnya secara manual di spreadsheet. Ketika satu pembeli memesan beberapa produk, admin perlu menelusuri percakapan untuk mencocokkan bahan, pembagian ukuran, jumlah, dan jadwal sebelum berkoordinasi dengan vendor pusat di Tulungagung.

- **Pembeli** dapat menyebutkan beberapa produk sekaligus, bertanya tentang bahan atau ukuran, lalu melanjutkan draf yang sama. Pembeli meninjau ringkasan sebelum menyetujui pesanan.
- **Admin cabang** membutuhkan satu kode pesanan beserta rincian setiap produk agar dapat menelusuri pesanan dan menindaklanjuti permintaan pelanggan.

Model membedakan permintaan seperti “mau pesan kaos 50 pcs” dari pertanyaan harga atau bahan. Aturan percakapan menentukan informasi yang masih kurang. Misalnya, pada pesanan 30 kaos dan 20 ID Card, pembagian S 10 dan M 20 berlaku untuk kaos. ID Card memiliki ukuran tersendiri. Penghematan waktu admin masih perlu diukur saat penggunaan operasional.

Sumber kebutuhan bisnis berasal dari [wawancara dan use case 99 Cloth](https://docs.google.com/document/d/1XOE6oyeA8XmjCAWryTAHKEYtcmUhDrrXtPvoAkxfZt8/edit?usp=sharing) dan [Project Plan A26-CS102](https://docs.google.com/document/d/1RlaKkyDGDPv5lMPiyDYKfRwuYrTTRrmVBblzlXl1Tns/edit?usp=sharing).

## Dataset dan sumber

| Sumber | Asal dan penggunaan |
|---|---|
| [data/intents.csv](data/intents.csv) | Korpus sintetis internal proyek 99 Cloth berisi 1.400 contoh pesan dalam 14 kelas. Berkas ini dibaca langsung oleh fungsi `load_data` di [train.py](train.py) untuk pelatihan dan validasi silang. |
| [data/products.json](data/products.json) | Profil perusahaan dan tabel ukuran dari UMKM 99 Cloth, sebagaimana tercatat dalam metadata katalog. Sepuluh kelompok produk beserta bahan, ukuran, dan aturan usaha digunakan untuk jawaban dan validasi. Ukuran dengan `sizes_confirmed=false` masih bersifat sementara. |
| [Data pesanan tim DS](https://docs.google.com/spreadsheets/d/1ixaRfo5YpzhRfOz5lIjThNDiAhKhexRcBv1VE-n2aBE/edit?usp=sharing) | 236 pesanan sintetis untuk analisis dan pengujian rekap dashboard. Pelatihan klasifikasi intent menggunakan pasangan teks dan label dari CSV di atas. |
| [Skenario uji backend](bukti/uji_backend.py) | Pesan sintetis tentang 30 kaos dan 20 ID Card untuk memeriksa respons dan kelanjutan sesi. |

### Format dan distribusi data latih

CSV UTF-8 memiliki dua kolom. Kolom `text` berisi satu pesan simulasi, sedangkan `intent` berisi satu label target. Baris pertama berisi nama kolom. Contoh pasangan data adalah `mau pesan kaos 50 pcs` dan `buat_pesanan`.

| Intent | Jumlah | Contoh pesan dari CSV |
|---|---:|---|
| `buat_pesanan` | 100 | mau pesan kaos 50 pcs |
| `lainnya` | 100 | halo |
| `tanya_bahan` | 100 | bahan kaos apa saja |
| `tanya_cara_order` | 100 | cara pesan gimana |
| `tanya_desain` | 100 | apa perlu desain sendiri |
| `tanya_dp` | 100 | dp nya berapa |
| `tanya_harga` | 100 | harga kaos berapa |
| `tanya_minimum` | 100 | ada moq buat kaos nggak |
| `tanya_pengerjaan` | 100 | biasanya berapa lama pengerjaan kaos |
| `tanya_pengiriman` | 100 | ongkir ke surabaya berapa |
| `tanya_produk` | 100 | selain kaos ada jual apa |
| `tanya_rekomendasi` | 100 | ada kaos apa aja yang paling direkomendasikan |
| `tanya_terlaris` | 100 | kaos paling laris apa ya kak |
| `tanya_ukuran` | 100 | ukuran kaos apa saja |
| **Total** | **1.400** | **14 kelas** |

Tim DS dan AE dapat mencocokkan kolom serta label di atas dengan dataset FAQ/intent yang disepakati. Riwayat penyerahan atau kontribusi setiap tim pada CSV perlu dirujuk ke catatan kerja bersama. Data sintetis belum mencakup seluruh variasi bahasa pelanggan nyata.

### Perangkat lunak dan layanan

| Sumber resmi | Fungsi dalam proyek |
|---|---|
| [Python](https://docs.python.org/3/) | Pemrosesan CSV dan JSON, ekspresi reguler, waktu, serta klien uji HTTP. |
| [scikit-learn](https://scikit-learn.org/stable/) | TF-IDF, Logistic Regression, pipeline, validasi silang, dan macro-F1. |
| [joblib](https://joblib.readthedocs.io/) | Menyimpan dan memuat model lokal. |
| [threadpoolctl](https://pypi.org/project/threadpoolctl/) | Membatasi jumlah thread selama pelatihan. |
| [FastAPI](https://fastapi.tiangolo.com/) | REST API dan dokumentasi OpenAPI interaktif. |
| [Pydantic](https://docs.pydantic.dev/) | Validasi skema permintaan dan respons. |
| [Uvicorn](https://www.uvicorn.org/) | Server ASGI untuk menjalankan FastAPI. |
| [Render](https://render.com/docs/web-services) | Hosting layanan chatbot yang diakses backend website. |

Daftar dependensi langsung tersedia di [requirements.txt](requirements.txt). Klasifikasi intent dan ekstraksi data berjalan secara lokal pada proses API. Pemrosesan ini menggunakan model scikit-learn dan aturan percakapan.

## Preprocessing dan cara kerja

1. [nlp.py](nlp.py) mengubah huruf menjadi huruf kecil, mengganti tanda baca dengan spasi, merapikan spasi, dan memetakan variasi kata. Contohnya, “BRP hrg kaos?” menjadi “berapa harga kaos”.
2. [train.py](train.py) mengubah teks menjadi fitur TF-IDF karakter sepanjang 2–5 karakter dalam batas kata. Dua konfigurasi menambahkan fitur kata tunggal dan pasangan kata. Pipeline mempelajari kosakata serta bobot IDF dari data latih pada tiap lipatan.
3. Logistic Regression menggunakan `class_weight="balanced"` untuk memperhitungkan perbedaan jumlah contoh tiap kelas. Pada saat inferensi, [engine.py](engine.py) memakai fungsi normalisasi yang sama untuk klasifikasi.
4. [order_parser.py](order_parser.py) mengekstraksi rincian pesanan. [knowledge.py](knowledge.py) menyediakan informasi katalog. Logika percakapan memeriksa kelengkapan data dan meminta konfirmasi sebelum menerbitkan kode draf.

## Evaluasi model

Model dengan 1.400 contoh mengklasifikasikan 109 dari 140 pesan uji dengan benar. Versi sebelumnya berhasil pada 86 pesan. Pengujian mencakup prediksi kelas teratas dari model sebelum penerapan ambang keyakinan, aturan percakapan, dan ekstraksi pesanan.

## Data

- [Data awal](data/intents_352.csv) berasal dari paket API chatbot 99 Cloth v1.1.0. Seluruh 352 pasangan teks dan label dipertahankan di awal [data latih baru](data/intents.csv).
- Tambahan 1.048 pesan sintetis dibuat dengan bantuan AI menggunakan pola pertanyaan dan variasi produk, jumlah, bahasa, serta ungkapan percakapan. Setiap kelas kini memiliki 100 contoh. Kolom text berisi pesan dan intent berisi satu label.
- [Data uji](data/uji_140.csv) disusun tersendiri sebelum pelatihan, 10 contoh per kelas. Pesan mencakup pertanyaan tidak langsung, singkatan, dan sebagian bahasa Jawa. Tidak ada teks identik antara latih dan uji sesudah normalisasi oleh nlp.py. Kemiripan makna dan susunan kata tetap mungkin.
- Data latih tambahan dan uji berasal dari proses penyusunan sintetis yang sama. Keduanya belum divalidasi oleh pelanggan atau tim DS. Sebagian label bisa memiliki interpretasi lain.

## Metode dan hasil

Kedua versi memakai train.py dan nlp.py dari paket chatbot. Setiap versi memilih konfigurasi berdasarkan rata-rata macro-F1 pada validasi silang terstratifikasi lima lipatan dengan pengacakan dan seed 42. TF-IDF dipelajari di setiap lipatan pelatihan. Logistic Regression memakai bobot kelas seimbang. Model terpilih dilatih ulang pada semua data latih versinya dan dievaluasi terhadap 140 pesan yang sama.

| Fitur | C | Macro-F1 CV 352 | Macro-F1 CV 1.400 |
|---|---:|---:|---:|
| Karakter 2–5 | 10 | 0,785 | 0,974 |
| Karakter 2–5 | 50 | **0,787** | **0,978** |
| Karakter 2–5 dan kata 1–2 | 10 | 0,762 | 0,968 |
| Karakter 2–5 dan kata 1–2 | 50 | 0,774 | 0,969 |

Kedua versi memilih fitur karakter dengan C = 50. Pola kalimat berulang dengan nama produk berbeda dapat muncul di beberapa lipatan, sehingga skor CV terutama pada data baru cenderung optimistis. Gunakan hasil uji terpisah untuk perbandingan utama.

| Metrik uji | 352 | 1.400 |
|---|---:|---:|
| Benar | 86 | 109 |
| Salah | 54 | 31 |
| Akurasi | 61,43% | 77,86% |
| Precision macro | 0,6838 | 0,8120 |
| Recall macro | 0,6143 | 0,7786 |
| Macro-F1 | 0,6264 | 0,7831 |

Ada 80 pesan yang benar pada kedua versi, 29 kesalahan yang membaik, 6 jawaban benar yang menjadi salah, dan 25 kesalahan yang bertahan. Pada pertanyaan bahan, model baru menganggap “Jaketnya tersedia dalam versi parasut juga kah” sebagai pertanyaan produk. Dengan 10 pesan per kelas, satu perubahan prediksi menggeser recall kelas sebesar 10 poin persentase. Sampel seimbang ini belum mencerminkan frekuensi pertanyaan di toko.

[Laporan per kelas](hasil/evaluasi.txt) · [Prediksi setiap pesan](hasil/prediksi.csv)

Jalankan `python evaluasi.py` untuk mereproduksi perbandingan. Skrip ini menulis ulang model dan hasil lokal.

## Menjalankan dan melatih ulang

Gunakan Python 3.12. Dari folder yang memuat `api.py`, jalankan perintah PowerShell berikut.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe train.py
.\.venv\Scripts\python.exe api.py
```

Perintah pelatihan menampilkan empat skor dan membuat `model.joblib`. API juga melatih model saat cache yang sesuai belum tersedia. Akses [health lokal](http://127.0.0.1:8000/health) dan [Swagger lokal](http://127.0.0.1:8000/docs). Gunakan satu worker karena sesi aktif disimpan di memori dan berakhir ketika proses dimulai ulang.

## Integrasi backend

Tim AE menyediakan layanan FastAPI dan [kontrak OpenAPI](openapi.json). Tim Full-Stack menghubungkan backend website ke layanan, meneruskan sesi percakapan, dan menangani penyimpanan draf. Tim mengonfirmasi bahwa integrasi backend telah selesai.

| Metode dan jalur | Fungsi |
|---|---|
| [GET /health](https://capstone-1vqd.onrender.com/health) | Memeriksa kesiapan layanan. |
| [GET /docs](https://capstone-1vqd.onrender.com/docs) | Membuka Swagger UI untuk mencoba API. |
| `POST /chat` | Menerima satu pesan dan mengembalikan balasan serta informasi draf. |

Gunakan `https://capstone-1vqd.onrender.com` sebagai URL dasar. Backend mengirim `Content-Type: application/json` dan `Authorization: Bearer <KONVEKSI99_API_KEY>`. Simpan kunci di lingkungan server chatbot dan backend FS. Untuk akses di luar localhost, jalankan API dengan kunci terpasang dan perintah Render berikut.

```sh
python api.py --host 0.0.0.0 --port $PORT
```

Contoh permintaan pertama ke `POST /chat` menggunakan sesi khusus percakapan.

```json
{"session_id":"demo-99-001","text":"mau pesan 30 kaos dan 20 ID Card"}
```

1. Backend memakai ID sesi unik yang sama untuk setiap giliran dan mengirim pesan secara berurutan. Sesi baru memerlukan ID baru.
2. Website menampilkan `reply`, `draft.items`, dan pertanyaan lanjutan sesuai `missing_fields`. Pada API 1.3.0, nomor pemesan dinormalisasi ke format `+628…` dalam `customer_whatsapp`. Pembeli dapat mengoreksinya dengan “nomor WA” diikuti nomor baru.
3. Saat `ready_to_submit` bernilai benar, tampilkan ringkasan. Kirim “setuju” setelah pembeli mengonfirmasi. Gunakan keberadaan `order` untuk mengenali hasil akhir.
4. Backend menyimpan header pesanan dan seluruh `order.items` dalam satu transaksi. Jadikan `order_code` unik. Jika penulisan gagal, gunakan kembali objek yang sama agar status yang diperbarui admin tetap terjaga.
5. Tampilkan kode dan ringkasan setelah penyimpanan berhasil. Saat konfirmasi, gunakan tombol WhatsApp untuk melanjutkan diskusi dengan admin jika diperlukan.

### Format data pesanan

| Field | Isi |
|---|---|
| `order.customer_name`, `order.customer_whatsapp` | Nama dan nomor pemesan. Simpan nomor sebagai teks. Data lama dapat memiliki kontak kosong. |
| `order.created_at` | Waktu konfirmasi dari server dalam ISO 8601 dengan offset WIB. |
| `order.deadline`, `order.pickup_time` | Tanggal target YYYYMMDD dan jam HH:MM dalam WIB. Jam dapat kosong. |
| `order.items` | Produk, bahan, jumlah, warna, ukuran, dan catatan per item. Mode ukuran mencakup `chart`, `custom`, dan `none`. |
| `order.order_summary`, `order.status` | Ringkasan dan status awal `draft`. Harga akhir dikonfirmasi admin. |

Daftar produk identik yang dikirim ulang pada draf aktif ditangani sebagai pengulangan. Untuk penambahan disengaja, gunakan “tambah produk” beserta rinciannya. Periksa token untuk HTTP 401 dan bentuk JSON atau teks kosong untuk HTTP 422.

## Bukti pengujian

| Lingkungan | Skenario dan hasil | Bukti |
|---|---|---|
| Render, 9 Desember 2026 | HTTP 200. Draf `DRF-20261209-FA8AA97A7FE2` memuat 30 kaos Cotton Combed (S 10, M 20) dan 20 ID Card berukuran 8,6 × 5,4 cm. Target pengambilan 20 Desember 2026 pukul 15.30 WIB. | [Cuplikan respons uji](bukti/render_cuplikan.json) dari riwayat uji Swagger. |
| Klien Python ke FastAPI lokal, 20 Desember 2026 | Dua permintaan HTTP 200. Balasan kedua mempertahankan jumlah kedua produk dan mencatat bahan Cotton Combed. | [Hasil pengujian lokal](bukti/uji_lokal.json) dan [kode klien](bukti/uji_backend.py). |

### Mengulang uji dari lingkungan backend FS

Setelah variabel rahasia `KONVEKSI99_API_KEY` tersedia di lingkungan backend, jalankan perintah berikut dari folder chatbot. Klien membutuhkan Python dan pustaka standar saja.

```powershell
$env:CHATBOT_BASE_URL = "https://capstone-1vqd.onrender.com"
python .\bukti\uji_backend.py
```

Klien membuat sesi baru, mengirim dua pesan sintetis, dan memeriksa jumlah serta bahan tanpa mengonfirmasi pesanan. Untuk uji lokal, gunakan URL dasar `http://127.0.0.1:8000`. Bukti pemanggilan oleh aplikasi FS dapat diambil dari log backend yang memperlihatkan metode, jalur, kode HTTP, dan hasil tanpa token atau data pribadi.
