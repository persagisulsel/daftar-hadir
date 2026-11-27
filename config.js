/* ===== PENGATURAN APLIKASI — cukup ubah file ini ===== */
window.APP_CONFIG = {
  // URL Web App Apps Script (akhiran /exec)
  API_URL: 'https://script.google.com/macros/s/AKfycbwXPwVU5o8gEDMX4YoO3B6D-RPWUVb1ULLnALKky2LiFlnSee6D2wLUN8h-WJMjCQ6j/exec',

  // Portal SSO (login sekali di portal, langsung masuk ke admin daftar hadir)
  PORTAL_URL: 'https://persagisulsel.github.io/e-office/',

  // Identitas organisasi (tampil di header & kop cetak daftar hadir)
  ORG_NAME: 'DPD PERSAGI Sulawesi Selatan',
  ORG_SUB: 'Persatuan Ahli Gizi Indonesia',
  KOTA: 'Makassar',

  // Format nomor sertifikat: {no} = nomor urut, {bln} = bulan Romawi, {thn} = tahun (dari tanggal sertifikat)
  NOMOR_FORMAT: '{no}/DPD-PERSAGI-SULSEL/{bln}/{thn}',

  // Pilihan jabatan/profesi di form peserta (pilihan "Lainnya" otomatis ditambahkan)
  JABATAN: ['Nutrisionis', 'Dietisien', 'Tenaga Pelaksana Gizi (TPG)', 'Kepala Instalasi Gizi', 'Pengelola Program Gizi',
            'Dosen', 'Guru', 'Mahasiswa', 'Tenaga Kesehatan Lainnya', 'Pengurus PERSAGI'],

  // Logo: simpan file logo.png di repo yang sama (boleh dikosongkan)
  LOGO: 'logo.png'
};
