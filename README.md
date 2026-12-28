<p align="center">
  <img src="frontend/assets/Ikon%20N%20koral%20di%20latar%20biru%20gelap.png" width="86" alt="Logo NARA">
</p>

<h1 align="center">NARA · Money Track</h1>

<p align="center">
  <strong>Berapa sisa uangmu setelah semua tagihan dibayar?</strong><br>
  Catat pengeluaran, cek pembayaran mendatang, dan atur agenda harian dalam satu aplikasi.
</p>

<p align="center">
  <a href="#fitur">Fitur</a> ·
  <a href="#jalankan-di-komputer">Instalasi</a> ·
  <a href="#konfigurasi-opsional">Integrasi</a> ·
  <a href="#pengujian">Pengujian</a>
</p>

<p align="center">
  <img src="docs/screenshots/quick-entry.png" width="30%" alt="Formulir pengeluaran dengan pilihan untuk mengulang catatan makan siang">
  &nbsp;
  <img src="docs/screenshots/bills.png" width="30%" alt="Tagihan internet bulanan dengan tanggal jatuh tempo dan tombol Sudah bayar">
  &nbsp;
  <img src="docs/screenshots/calendar.png" width="30%" alt="Kalender tugas dengan penanda tugas selesai dan terlambat">
</p>
<p align="center"><sub>Tampilan Expo Web pada ukuran layar ponsel dengan data contoh.</sub></p>

## Fitur

Misalnya, saldo hari ini **Rp2.300.000**. Sebelum gajian ada tagihan internet Rp300.000 dan sisa utang Rp200.000. Buka **Keuangan → Saldo → Lihat uang untuk pembayaran mendatang**. NARA menampilkan rincian kewajiban dan perkiraan sisa **Rp1.800.000**. Kamu bisa mengubah batas tanggal perhitungan.

| Kebutuhan | Yang bisa kamu lakukan |
| --- | --- |
| Mencatat transaksi | Atur saldo awal, catat pemasukan dan pengeluaran, atau gunakan kembali rincian transaksi dari riwayat. |
| Membayar tepat waktu | Pasang pengingat tagihan rutin, catat cicilan, dan cek sisa utang atau piutang. |
| Menyimpan struk | Foto struk rupiah, periksa daftar barang, diskon, dan pajak, lalu konfirmasi untuk menyimpannya sebagai satu transaksi. |
| Merencanakan hari | Lihat tugas di kalender, jadwalkan pengulangan, dan pantau tugas yang terlambat. |
| Mencatat lewat percakapan | Minta bantuan AI, misalnya “Catat makan siang 25 ribu”, lalu periksa usulan sebelum menyimpan. |
| Menjaga privasi | Sembunyikan nominal di layar dan lindungi akses dengan PIN akun atau biometrik pada perangkat yang mendukung. |

## Jalankan di komputer

Panduan ini memakai **PHP 8.4.1+** dengan ekstensi SQLite, **Composer 2**, serta **Node.js 24.11** dan npm. Siapkan dua terminal. Pencatatan manual dan kalender bisa dicoba tanpa kunci API.

### 1. Siapkan API Laravel

```sh
git clone https://github.com/qwertyboyy/Money-Track.git
cd Money-Track/backend
composer install
php -r "file_exists('.env') || copy('.env.example', '.env'); touch('database/database.sqlite');"
php artisan key:generate
```

Di `backend/.env` yang baru dibuat, ubah `DB_CONNECTION=mysql` menjadi `DB_CONNECTION=sqlite` dan **hapus baris** `DB_DATABASE=assistant`. Laravel akan memakai file `database/database.sqlite`. Jika memakai MySQL, buat database `assistant` dan sesuaikan kredensial di bagian `DB_*`.

```sh
php artisan migrate
php artisan serve --host=127.0.0.1 --port=8000
```

Buka [halaman status API](http://127.0.0.1:8000/up) untuk memeriksa server. Biarkan terminal ini berjalan.

### 2. Jalankan aplikasi Expo

Di terminal kedua, mulai dari folder `Money-Track`.

```sh
cd frontend
npm ci
node -e "const fs = require('fs'); fs.existsSync('.env') || fs.copyFileSync('.env.example', '.env')"
```

Sesuaikan `EXPO_PUBLIC_API_URL` di `frontend/.env` dengan perangkat yang dipakai.

| Perangkat | Alamat API |
| --- | --- |
| Browser di komputer yang sama | `http://127.0.0.1:8000/api` |
| Emulator Android Studio | `http://10.0.2.2:8000/api` |
| Ponsel di Wi-Fi yang sama | `http://<IP-LAN-komputer>:8000/api` |

```sh
npm run web
```

Buka alamat yang ditampilkan Expo, pilih **Daftar sekarang**, lalu coba catat pengeluaran pertama di **Keuangan → Uang keluar**.

<details>
<summary><strong>Menjalankan di ponsel atau emulator</strong></summary>

Untuk ponsel fisik, jalankan API dengan `php artisan serve --host=0.0.0.0 --port=8000` pada jaringan tepercaya. Ganti `<IP-LAN-komputer>` dengan alamat komputer dan mulai ulang Expo setelah mengubah `.env`.

Gunakan `npm run android` dengan Android Studio atau `npm run ios` dengan Xcode di macOS untuk membuat build native. Gunakan perangkat yang mendukung untuk menguji biometrik dan notifikasi.

</details>

## Konfigurasi opsional

| Fitur | Pengaturan di backend |
| --- | --- |
| Jadwal berulang | Jalankan `php artisan schedule:work` di terminal terpisah. Untuk sinkronisasi langsung, jalankan `php artisan nara:recurring`. |
| Chat AI dan foto struk | Isi `GEMINI_API_KEY`. Secara bawaan akses AI memerlukan pembelian. Untuk mencoba dengan kuota gratis di lingkungan lokal, setel `NARA_AI_PURCHASE_REQUIRED=false`. |
| Login Google | Isi `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`. Sesuaikan kedua URI pengalihan dengan alamat API dan aplikasi. |
| Email transaksi | Konfigurasikan SMTP, aktifkan `NARA_TRANSACTION_EMAILS_ENABLED=true`, lalu jalankan `php artisan queue:work`. |

Simpan kunci rahasia hanya di `backend/.env`. Nilai `EXPO_PUBLIC_*` dapat dibaca dari aplikasi. Lihat [contoh konfigurasi backend](backend/.env.example) dan [frontend](frontend/.env.example).

## Pengujian

Jalankan perintah dari masing-masing folder. Untuk tes email, gunakan nilai bawaan `NARA_TRANSACTION_EMAILS_ENABLED=false`.

| Folder | Perintah |
| --- | --- |
| [backend](backend) · Laravel 13 dan Sanctum | `php vendor/bin/phpunit` |
| [frontend](frontend) · Expo SDK 57, React Native 0.86 dan TypeScript | `npm test` dan `npm run typecheck` |

Untuk menelusuri kode, mulai dari [layar aplikasi](frontend/src/app), [rute API](backend/routes/api.php), atau [perhitungan saldo](backend/app/Services/FinancialService.php).
