# Panduan Testing API 99 Cloth dengan Postman

## 1. Persiapan
1. Jalankan server Laravel:
   ```powershell
   php artisan serve
   ```
2. Pastikan MySQL aktif dan database sudah terisi:
   ```powershell
   php artisan migrate
   php artisan db:seed
   ```
3. *(Opsional untuk folder Chatbot)* Jalankan server FastAPI chatbot di `http://127.0.0.1:8001` dan isi `CHATBOT_API_KEY` di `.env` jika ingin menguji `POST /api/orders/draft`.

## 2. Cara Import ke Postman
1. Buka **Postman** → klik **Import**.
2. Pilih kedua file berikut:
   - [99Cloth_API.postman_collection.json](file:///d:/LARAVEL/99cloth/docs/postman/99Cloth_API.postman_collection.json)
   - [99Cloth_Local.postman_environment.json](file:///d:/LARAVEL/99cloth/docs/postman/99Cloth_Local.postman_environment.json)
3. Di pojok kanan atas Postman, pilih Environment **`99 Cloth - Local`**.
4. *(Jika memakai `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `CHATBOT_API_KEY` khusus di `.env`)*, sesuaikan nilainya di Environment `99 Cloth - Local`.

## 3. Urutan Pengujian yang Disarankan
1. **Folder `1. Auth (Admin)` → `Login Admin`**  
   Klik **Send**. Script otomatis di tab *Tests* akan menyimpan `admin_token` ke environment, sehingga semua endpoint admin berikutnya langsung terautentikasi.
2. **Folder `2. Master & Publik`**  
   - Jalankan `Katalog Publik` & `Detail Produk (PDH)`.
   - Jalankan `Checkout Web Publik` → `order_code` dan `tracking_token` otomatis tersimpan ke environment.
   - Jalankan `Lacak by Order Code` dan `Lacak by Tracking Token`.
   - Jalankan `Kirim Pesan Kontak`.
3. **Folder `3. Chatbot & Draf`**  
   - Jalankan `Cek Kesehatan Chatbot` dan `Kirim Pesan Chat` (butuh FastAPI aktif di port `8001`).
   - Jalankan `Simpan Draf Chatbot (X-API-Key)` (isi variabel `chatbot_api_key` sesuai `.env`).
4. **Folder `4. Admin - Pesanan & Status`**  
   - Jalankan `Buat Pesanan Manual` → `order_id` otomatis tersimpan ke environment.
   - Jalankan `Daftar Pesanan`, `Detail Pesanan`, dan `Edit Pesanan`.
   - Jalankan `Update Status Pesanan` secara berurutan: `draft` → `konsultasi` → `menunggu_dp` → `desain` (saat ke `desain`, sertakan `down_payment` minimal 50% dari `total_payment`).
5. **Folder `5. Admin - Laporan & Ekspor CSV`**  
   - Jalankan `Ringkasan Laporan` dan `Ekspor CSV` (di Postman klik **Send and Download** untuk menyimpan file `.csv`).
6. **Folder `6. Admin - Pengaturan, Produk & Kontak`**  
   - Uji `Lihat Pengaturan` & `Update Pengaturan`.
   - Uji `Tambah Produk` (otomatis menyimpan `product_id`), `Edit Produk`, dan `Toggle Aktif/Nonaktif Produk`.
   - Uji `Daftar Pesan Masuk` (catat `id` ke `contact_id`), `Tandai Sudah Dibaca`, dan `Hapus Pesan`.
