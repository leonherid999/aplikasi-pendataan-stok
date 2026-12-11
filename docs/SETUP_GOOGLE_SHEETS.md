# Panduan Setup Google Sheets & Multi-Device

Aplikasi ini menggunakan **Google Sheets** sebagai database terpusat melalui **Google Apps Script (GAS)** sehingga data stok dan harga beli otomatis sinkron di semua HP/device.

## 1. Google Sheets Database
- **Spreadsheet aktif:** [Database Pendataan Stok](https://docs.google.com/spreadsheets/d/1QiRG8mFIwJpbeBklmftqfymhWAmS0jIi3aF8xpPfDgc/edit) (sudah dibuat otomatis dengan tab `Barang` dan `Riwayat`, header bold, freeze baris 1, zona waktu `Asia/Jakarta`).
- **Folder tujuan di Google Drive:** [Folder Database Stok](https://drive.google.com/drive/folders/1Dm7hIrN4ZBWnKEnhqQFxsrh1obis6C0f?usp=drive_link) (pindahkan file lewat menu `File > Move` di Google Sheets jika ingin menaruhnya di dalam folder tersebut).

## 2. Pasang Google Apps Script
1. Di Google Sheets, klik menu **Extensions** > **Apps Script**.
2. Hapus kode bawaan di `Code.gs`, lalu salin seluruh isi file `gas/Code.gs` dari proyek ini ke dalamnya.
3. Simpan proyek (`Ctrl + S`).

## 3. Deploy sebagai Web App
1. Klik tombol **Deploy** > **New deployment**.
2. Pada bagian **Select type**, pilih **Web app**.
3. Isi konfigurasi berikut:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
4. Klik **Deploy**, lalu izinkan akses (*Authorize access*) jika diminta.
5. Salin **Web app URL** yang muncul (berakhiran `/exec`).

## 4. Hubungkan ke Aplikasi di HP
1. Host folder proyek ini secara gratis (misalnya via GitHub Pages, Netlify, atau Vercel) atau jalankan di server lokal untuk uji coba.
2. Buka URL aplikasi di browser HP (Chrome/Safari).
3. Tekan tombol **Pengaturan**, tempel **Web app URL** tadi, lalu klik **Simpan URL**.
4. Ulangi langkah 3 di HP lain yang ingin ikut mengakses data yang sama.
5. Untuk memasang sebagai aplikasi di HP, pilih menu browser **Add to Home Screen** / **Install App**.
