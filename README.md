# Daftar Hadir Kegiatan — DPD PERSAGI Sulawesi Selatan

PWA untuk **daftar hadir**, **materi**, dan **sertifikat (opsional)** kegiatan.
Hosting di GitHub Pages, database di Google Sheet (Apps Script).

## Isi folder
| File | Fungsi |
|---|---|
| `index.html` | Halaman peserta (isi daftar hadir, unduh materi, ambil sertifikat) |
| `admin.html` | Halaman panitia (kelola kegiatan, link/QR, rekap, materi, sertifikat) |
| `config.js` | **Satu-satunya file yang perlu diubah**: URL API, nama organisasi, kota, logo |
| `common.js`, `style.css` | Kode bersama & tampilan |
| `manifest.json`, `sw.js`, `icon-*.png` | Supaya bisa dipasang seperti aplikasi (PWA) |
| `logo.png` | Logo PERSAGI (header, kop cetak, ikon aplikasi) |
| `templates/` | Desain bawaan: `sertifikat.jpg` dan `piagam.jpg` |
| `Code.gs` | Backend, ditempel di Apps Script (tidak diunggah ke GitHub) |

## Langkah pemasangan

### A. Google Sheet + Apps Script
1. Buat Google Sheet baru, beri nama mis. **DB Daftar Hadir PERSAGI Sulsel**.
2. Menu **Ekstensi → Apps Script**, hapus isi bawaan, tempel seluruh `Code.gs`.
3. Di baris atas `Code.gs`, isi **`APP_URL`** dengan alamat GitHub Pages aplikasi (akhiri dengan `/`), mis. `https://persagisulsel.github.io/daftar-hadir/`. Ini dipakai untuk link di email peserta.
4. Simpan → pilih fungsi **setup** → **Jalankan** → izinkan akses (Sheet, Drive, **kirim email**).
   Sheet *Kegiatan, Hadir, Materi, Penerima, Evaluasi* dan folder Drive dibuat otomatis. Password admin awal: `persagi2026`.
5. Ganti password: di fungsi `gantiPassword`, ubah `GANTI_PASSWORD_DI_SINI`, lalu jalankan fungsi itu.
6. **Terapkan → Deployment baru → Aplikasi web** — Jalankan sebagai: **Saya**, Akses: **Siapa saja**. Salin URL `/exec`.

> Memperbarui versi lama: tempel `Code.gs` baru → jalankan **setup** sekali (menambah kolom/sheet baru & meminta izin email) → **Kelola deployment → Edit → Versi baru**. Data lama tetap aman.

### B. GitHub Pages
1. Buka `config.js`, tempel URL `/exec` di `API_URL`.
2. Logo PERSAGI (`logo.png`) dan folder `templates/` sudah disertakan — ikut diunggah.
3. Unggah semua file (kecuali `Code.gs` dan `README.md` boleh ikut/tidak) ke repo, mis. `persagisulsel/daftar-hadir`.
4. **Settings → Pages → Deploy from branch → main / root**.
5. Alamatnya:
   - Peserta : `https://persagisulsel.github.io/daftar-hadir/?k=KODE`
   - Admin   : `https://persagisulsel.github.io/daftar-hadir/admin.html`

> Bila nanti `Code.gs` diubah, lakukan **Kelola deployment → Edit → Versi baru** supaya URL tetap sama.

## Alur peserta
Buka link/QR → **① Identitas** (nama, instansi, jabatan, No. HP, **email wajib**) → **② Evaluasi** (bintang 1–5 per aspek + per narasumber + saran) → **③ Tanda tangan & Kirim**.
Setelah kirim: sertifikat bisa langsung diunduh (bila aktif) **dan** sertifikat + link materi dikirim ke email peserta. Tab Materi baru terbuka setelah peserta mengisi daftar hadir.
Untuk rapat, evaluasi bisa dimatikan → alurnya hanya Identitas → Tanda tangan.

## Alur admin (menu di kiri)
1. **+ Kegiatan Baru** → isi nama, tema, tanggal, JPL, tanggal sertifikat, tempat. Centang/hapus centang:
   - *Evaluasi wajib* (matikan untuk rapat),
   - *Kirim email otomatis saat submit*.
2. **🔗 Link & Info**: link, QR siap cetak, bagikan WA, buka/tutup daftar hadir.
3. **👥 Daftar Hadir**: rekap + TTD + status email tiap peserta; Cetak, Excel, Sertifikat (ZIP), **📧 Kirim email** (ke semua yang belum terkirim) dan ✉️ kirim ulang per orang.
4. **📊 Evaluasi**: atur aspek yang dinilai, lihat rata-rata per aspek & per narasumber, daftar saran, unduh Excel (sheet Rekap + Jawaban).
5. **🎤 Narasumber** & **🏅 Penghargaan**: input satu-satu atau tempel banyak sekaligus; ⬇ PDF, WA, link pribadi, ZIP.
6. **📚 Materi**: unggah file (maks. 20 MB) atau tempel link — ikut terkirim di email peserta.
7. **🎓 Sertifikat**: atur per kelompok (Peserta/Narasumber/Penghargaan): desain, nomor, JPL khusus, tata letak. Centang **Aktif** untuk peserta.

**Email:** dikirim dari akun Google pemilik Apps Script. Kuota ±**100 email/hari** (Gmail biasa) atau 1.500/hari (Google Workspace). Bila peserta banyak dan kuota habis, sisanya tertunda — klik **📧 Kirim email** lagi keesokan harinya.
Peserta yang mengisi sebelum sertifikat diaktifkan: aktifkan sertifikat, lalu klik **📧 Kirim email**.

**Aturan otomatis:** baris yang kodenya kosong tidak dicetak — tema kosong → baris “Dengan Tema” hilang; JPL kosong → “(2 JP)” hilang; materi kosong → baris “Dengan Materi” hilang.

## Catatan
- Peserta mengambil sertifikat dengan **No. HP** yang diisi saat absen; satu No. HP hanya tercatat sekali per kegiatan.
- Data isian peserta diingat di HP-nya, jadi di kegiatan berikutnya form sudah terisi otomatis.
- Menghapus kegiatan menghapus baris Hadir & Materi-nya di Sheet; file di Drive tetap ada (bisa dihapus manual).
- Desain sertifikat dikompres otomatis (lebar maks. 3000 px) supaya cepat dimuat di HP peserta.
