# Ruang Membaca — Perpustakaan Digital & Ruang Baca 3D

**Ruang Membaca** adalah platform perpustakaan digital modern berbasis web yang menghadirkan koleksi buku, artikel jurnal open-access, dan zine dalam satu antarmuka yang interaktif. Pengguna dapat membaca PDF langsung di browser, mencatat dan menandai halaman, meringkas bacaan dengan AI (Gemini), mengajukan diri sebagai penulis untuk menerbitkan karya, hingga menjelajahi perpustakaan virtual dalam mode **Ruang 3D Interaktif**.

---

## Anggota Kelompok

| Nama | NIM |
|---|---|
| Muhammad Dzikri Sagara | 20241320004 |
| Muhammad Alamsyah | 20241320030 |
| Fakhry Ahmad Fauzan | 20241320038 |

---

## Penjelasan Fitur Web

### 1. Katalog & Koleksi Konten
- **Tiga Jenis Konten**: Buku, Artikel Jurnal, dan Zine dengan informasi lisensi & sumber publikasi.
- **Pencarian & Filter Lengkap**: Cari judul/penulis, filter berdasarkan kategori atau jenis konten, urutkan (terbaru, terpopuler, rating tertinggi), serta tampilan grid/list.
- **Landing Page & Beranda**: Carousel kutipan tokoh, buku dot-matrix interaktif (`DotBook`), statistik koleksi, koleksi unggulan, dan rekomendasi bacaan.

### 2. Reader PDF Online & Ringkasan AI
- **Pembaca PDF Terintegrasi (PDF.js)**: Zoom, navigasi halaman, mode malam, fullscreen, dan pengingat halaman terakhir otomatis.
- **Fitur Dengarkan & Ringkasan AI (Gemini)**:
  - Ringkas **halaman yang sedang dibuka** (2–4 kalimat).
  - Ringkas **rentang halaman** tertentu.
  - Ringkas **seluruh buku** (tersimpan di database sehingga dapat dibaca kembali di halaman detail buku maupun reader).
- **Produktivitas Membaca**: Bookmark halaman, catatan pribadi per buku, riwayat bacaan, daftar favorit, dan wishlist.

### 3. Ruang 3D Interaktif (`/ruang-3d`)
- Eksplorasi gedung perpustakaan virtual berbasis **Three.js** lengkap dengan Aula Utama, Ruang Artikel, Ruang Zine, dan halaman luar.
- Rak buku bergilir & Dinding Pilihan yang terhubung langsung ke katalog asli, panel katalog overlay di dalam mode 3D, NPC, serta berbagai objek interaktif.

### 4. Komunitas & Portal Penulis
- **Interaksi Pembaca**: Rating bintang 1–5, ulasan buku, komentar berbalas, notifikasi balasan/status, dan profil publik pengguna (`/pengguna/{id}`).
- **Portal Penulis**: Pengguna dapat mendaftar menjadi penulis (`/jadi-penulis`), mengunggah karya PDF & cover (`/upload-karya`), memantau status publikasi di `/karya-saya`, dan memiliki profil penulis (`/penulis/{id}`).

### 5. Panel Admin (Filament di `/admin`) & Moderasi (`/moderasi`)
- Manajemen Buku/Konten, Penulis, Kategori, Pengguna, Ulasan, Komentar, dan Pengajuan Penulis (`AuthorApplication`).
- Impor metadata buku dari Google Books API serta widget statistik & grafik aktivitas bacaan.

### 6. Autentikasi & Tampilan
- Registrasi, login, lupa password, edit profil + avatar, ubah password, login opsional dengan Google (Socialite), serta dukungan **Dark Mode**.

---

## Teknologi yang Digunakan

- **Backend**: PHP 8.2+, Laravel 12, Filament 4, Laravel Sanctum, Laravel Socialite, Ziggy
- **Frontend**: Inertia.js 2, React 18, Tailwind CSS, Framer Motion, Lucide React
- **Visualisasi & Reader**: `pdfjs-dist` (PDF Reader), `three` (Ruang 3D Interaktif)
- **Database**: MySQL
- **Integrasi Opsional**: Google OAuth (Login Google) & Google Gemini API (Ringkasan AI)

---

## Prasyarat Sistem

Pastikan perangkat sudah terpasang:
1. **PHP 8.2 atau lebih baru** dengan ekstensi **`intl`** dan **`zip`** aktif.
   - *Cara mengaktifkan di XAMPP Windows*: buka `C:\xampp\php\php.ini`, hapus tanda `;` pada baris `;extension=intl` dan `;extension=zip`, simpan, lalu restart terminal. Verifikasi dengan `php -m`.
2. **Composer** (versi terbaru).
3. **Node.js & npm** (disarankan Node.js 18+).
4. **MySQL / MariaDB** (misalnya melalui XAMPP).
5. **Git**.

> **Catatan**: Repository ini sudah menyertakan `composer.lock` yang terkunci untuk PHP 8.2.12. Saat instalasi, jalankan `composer install` (**jangan** menjalankan `composer update`).

---

## Cara Memasang dari Awal

Ikuti langkah berikut secara berurutan di terminal:

### 1. Clone Repository
```bash
git clone https://github.com/NoahMikhailovna/RuangMembaca.git
cd RuangMembaca
```

### 2. Install Dependensi PHP & Node.js
```bash
composer install
npm install
```

### 3. Siapkan File Environment (`.env`)
```bash
# Windows (PowerShell / CMD)
copy .env.example .env

# Linux / macOS
# cp .env.example .env
```

Buka `.env`, lalu sesuaikan konfigurasi database MySQL:
```ini
APP_URL=http://127.0.0.1:8000

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=ruang_membaca
DB_USERNAME=root
DB_PASSWORD=
```

### 4. Generate Application Key
```bash
php artisan key:generate
```

### 5. Buat Database MySQL
Buat database kosong bernama `ruang_membaca` lewat phpMyAdmin atau perintah CLI:
```bash
mysql -u root -e "CREATE DATABASE ruang_membaca CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

### 6. Jalankan Migrasi & Seeder Dasar
```bash
php artisan migrate --seed
```

### 7. Pasang Koleksi Buku, Artikel, & Zine (Seeder Konten)
File PDF (`storage/app/private/books/pdf/`) dan cover (`storage/app/public/covers/`) sudah tersedia di repository. Jalankan seeder berikut secara berurutan agar seluruh katalog terisi lengkap:
```bash
php artisan db:seed --class=AttachClassicPdfsSeeder
php artisan db:seed --class=UpdateClassicCoversSeeder
php artisan db:seed --class=AttachPopularBooksSeeder
php artisan db:seed --class=AttachBukuBaruSeeder
php artisan db:seed --class=AttachBukuLagiSeeder
php artisan db:seed --class=UpdateEjaanModernSeeder
php artisan db:seed --class=AttachBuku2000Seeder
php artisan db:seed --class=AttachKontenBaruSeeder
```

### 8. Link Storage & Build Aset Frontend + Filament
```bash
php artisan storage:link
php artisan filament:assets
npm run build
```

### 9. Jalankan Server Lokal
```bash
php artisan serve
```

Buka browser dan akses:
- **Aplikasi Utama**: `http://127.0.0.1:8000`
- **Panel Admin (Filament)**: `http://127.0.0.1:8000/admin`

---

## Akun Bawaan Hasil Seeder

| Peran | Email | Password |
|---|---|---|
| Admin | `admin@ruangmembaca.id` | `password` |
| Pembaca Demo | `demo@ruangmembaca.id` | `password` |

---

## Konfigurasi Opsional

### A. Ringkasan AI (Google Gemini)
Fitur ringkasan tetap berjalan aman tanpa API key (akan menampilkan pesan bahwa API key belum diatur). Untuk mengaktifkannya:
1. Buat API key di [Google AI Studio](https://aistudio.google.com/apikey).
2. Tambahkan ke `.env`:
   ```ini
   GEMINI_API_KEY=isi_api_key_anda
   GEMINI_MODEL=gemini-flash-lite-latest
   ```
3. Jalankan `php artisan config:clear` dan restart `php artisan serve`.

### B. Login dengan Google (OAuth)
Login email/password biasa tetap berjalan tanpa konfigurasi ini. Untuk mengaktifkan tombol **Masuk dengan Google**:
1. Buat OAuth Client ID (Web application) di [Google Cloud Console](https://console.cloud.google.com).
2. Isi **Authorized redirect URI** dengan: `http://127.0.0.1:8000/auth/google/callback`
3. Isi di `.env`:
   ```ini
   GOOGLE_CLIENT_ID=isi_client_id
   GOOGLE_CLIENT_SECRET=isi_client_secret
   GOOGLE_REDIRECT_URI=http://127.0.0.1:8000/auth/google/callback
   ```
4. Jalankan `php artisan config:clear`.

> **Penting**: Jangan pernah meng-commit file `.env` ke GitHub (sudah otomatis diabaikan oleh `.gitignore`).

---

## Troubleshooting Singkat

| Gejala | Penyebab & Solusi |
|---|---|
| `composer install` gagal karena `ext-intl` / `ext-zip` | Aktifkan `extension=intl` dan `extension=zip` di `php.ini`, lalu buka ulang terminal dan jalankan `composer install`. |
| `composer install` error versi PHP | Pastikan PHP aktif adalah `8.2.x` (`php -v`). |
| `Unsupported cipher or incorrect key length` | `APP_KEY` di `.env` masih kosong — jalankan `php artisan key:generate`. |
| Tampilan admin `/admin` berantakan tanpa CSS | Jalankan `php artisan filament:assets` lalu hard-refresh (`Ctrl+F5`). |
| Cover buku tidak muncul (gambar rusak) | Jalankan `php artisan storage:link`. |
| Katalog masih kosong / belum lengkap | Jalankan seluruh seeder pada langkah 7 secara berurutan. |
| Halaman frontend kosong / error Vite manifest | Jalankan `npm install` lalu `npm run build`. |
