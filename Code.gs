/**
 * ============================================================
 *  DAFTAR HADIR KEGIATAN — DPD PERSAGI SULAWESI SELATAN
 *  Backend Google Apps Script (database: Google Sheet ini)
 * ============================================================
 *  Cara pakai singkat:
 *  1. Buat Google Sheet baru → Ekstensi → Apps Script → tempel file ini.
 *  2. Jalankan fungsi  setup  sekali (izinkan akses).
 *  3. Ubah password admin: edit PASSWORD_BARU di fungsi gantiPassword lalu jalankan.
 *  4. Deploy → Deployment baru → Aplikasi web
 *       Jalankan sebagai : Saya
 *       Akses            : Siapa saja
 *     Salin URL /exec ke config.js (API_URL).
 *
 *  5. WAJIB untuk kirim email: isi APP_URL di bawah dengan alamat
 *     GitHub Pages aplikasi (akhiri dengan /).
 *
 *  Sertifikat ada 3 kelompok: peserta, narasumber, penghargaan.
 *  Pengaturan tiap kelompok (desain, nomor, JPL, tata letak) disimpan
 *  di kolom cert_config sheet Kegiatan (format JSON).
 * ============================================================
 */

const TZ = 'Asia/Makassar';
const APP_URL  = 'https://persagisulsel.github.io/daftar-hadir/';   // alamat aplikasi (untuk link di email)
const ORG_NAME = 'DPD PERSAGI Sulawesi Selatan';                     // nama pengirim email
const LOGO_URL = APP_URL + 'logo.png';
const ASPEK_BAWAAN = ['Kesesuaian materi dengan kebutuhan', 'Penyampaian narasumber', 'Ketepatan waktu pelaksanaan',
                      'Tempat / platform kegiatan', 'Pelayanan panitia', 'Kepuasan secara keseluruhan'];
const KELOMPOK = ['peserta', 'narasumber', 'penghargaan'];
const TPL_BAWAAN = { peserta: 'builtin:sertifikat', narasumber: 'builtin:sertifikat', penghargaan: 'builtin:piagam' };
const H = {
  Kegiatan: ['id', 'nama', 'tanggal', 'waktu', 'tempat', 'penyelenggara', 'deskripsi', 'status',
             'sertifikat', 'template_id', 'nomor_sertifikat', 'cert_config', 'dibuat', 'diubah',
             'tema', 'jpl', 'tgl_sertifikat', 'opsi'],
  Hadir:    ['waktu', 'id_kegiatan', 'nama', 'instansi', 'jabatan', 'hp', 'email', 'ttd', 'token', 'email_status'],
  Evaluasi: ['waktu', 'id_kegiatan', 'hp', 'nama', 'nilai', 'narasumber', 'saran'],
  Materi:   ['id', 'id_kegiatan', 'judul', 'file_id', 'url', 'mime', 'ukuran', 'dibuat'],
  Penerima: ['id', 'id_kegiatan', 'kelompok', 'nama', 'peran', 'keterangan', 'hp', 'dibuat']
};

/* ---------------- SETUP ---------------- */
function setup() {
  Object.keys(H).forEach(n => sheet_(n));
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('ADMIN_PASSWORD')) p.setProperty('ADMIN_PASSWORD', 'persagi2026');
  const f = rootFolder_();
  Logger.log('Siap dipakai.');
  Logger.log('Password admin saat ini : ' + p.getProperty('ADMIN_PASSWORD'));
  Logger.log('Folder berkas (Drive)   : ' + f.getUrl());
  Logger.log('Sisa kuota email hari ini: ' + MailApp.getRemainingDailyQuota());   // sekaligus meminta izin kirim email
  Logger.log('APP_URL                 : ' + APP_URL);
}

function gantiPassword() {
  const PASSWORD_BARU = 'GANTI_PASSWORD_DI_SINI';
  PropertiesService.getScriptProperties().setProperty('ADMIN_PASSWORD', PASSWORD_BARU);
  Logger.log('Password admin diganti menjadi: ' + PASSWORD_BARU);
}

/* ---------------- ROUTER ---------------- */
function doGet() {
  return out_({ ok: true, app: 'Daftar Hadir PERSAGI Sulsel' });
}

function doPost(e) {
  let b = {};
  try { b = JSON.parse((e.postData && e.postData.contents) || '{}'); }
  catch (err) { return out_({ ok: false, msg: 'Permintaan tidak valid' }); }

  const publik = { info: info_, hadir: hadir_, cert: cert_, certPenerima: certPenerima_, certToken: certToken_ };
  const admin = {
    login: () => ({ ok: true }),
    listKegiatan: listKeg_, saveKegiatan: saveKeg_, deleteKegiatan: delKeg_,
    listHadir: listHadir_, deleteHadir: delHadir_,
    uploadMateri: upMateri_, deleteMateri: delMateri_,
    uploadTemplate: upTemplate_, template: template_,
    listPenerima: listPenerima_, savePenerima: savePenerima_, deletePenerima: delPenerima_,
    listEvaluasi: listEvaluasi_, kirimEmail: kirimEmail_
  };
  try {
    if (publik[b.action]) return out_(publik[b.action](b));
    if (admin[b.action]) {
      if (!isAdmin_(b.pw)) return out_({ ok: false, auth: false, msg: 'Password admin salah' });
      return out_(admin[b.action](b));
    }
    return out_({ ok: false, msg: 'Aksi tidak dikenal' });
  } catch (err) {
    return out_({ ok: false, msg: String((err && err.message) || err) });
  }
}

/* ---------------- PUBLIK ---------------- */
function info_(b) {
  const k = findKeg_(b.id);
  if (!k) return { ok: false, msg: 'Kegiatan tidak ditemukan. Periksa kembali link atau kode kegiatan.' };
  const materi = rows_('Materi').filter(m => m.id_kegiatan === k.id)
    .map(m => ({ id: m.id, judul: m.judul, url: m.url, mime: m.mime, ukuran: m.ukuran }));
  const narasumber = rows_('Penerima').filter(p => p.id_kegiatan === k.id && p.kelompok === 'narasumber')
    .map(p => ({ id: p.id, nama: p.nama, peran: p.peran || 'NARASUMBER' }));
  return { ok: true, kegiatan: pubKeg_(k), materi, narasumber };
}

function hadir_(b) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let k, row, hasil;
  try {
    k = findKeg_(b.id);
    if (!k) return { ok: false, msg: 'Kegiatan tidak ditemukan' };
    if (k.status !== 'buka') return { ok: false, msg: 'Daftar hadir kegiatan ini sudah ditutup.' };
    const op = opsi_(k);

    const d = b.data || {};
    const nama = clean_(d.nama, 150);
    const hp = normHp_(d.hp);
    const email = clean_(d.email, 120).toLowerCase();
    if (!nama) return { ok: false, msg: 'Nama wajib diisi' };
    if (hp.length < 9) return { ok: false, msg: 'Nomor HP/WA tidak valid' };
    const perluEmail = k.sertifikat === 'aktif' || op.email_otomatis;   // rapat tanpa sertifikat: email opsional
    if ((perluEmail || email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return { ok: false, msg: perluEmail ? 'Alamat email tidak valid' : 'Format email tidak valid (atau kosongkan saja)' };

    const ada = findHadir_(k.id, hp);
    if (ada) return { ok: true, duplikat: true, nama: ada.nama, waktu: ada.waktu, token: ada.token, email: ada.email,
                      email_status: ada.email_status, sertifikat: pubKeg_(k).sertifikat };

    const ev = b.evaluasi || null;
    if (op.evaluasi) {
      const nilai = (ev && ev.nilai) || {};
      const kurang = op.aspek.filter(a => !(+nilai[a] >= 1 && +nilai[a] <= 5));
      if (kurang.length) return { ok: false, msg: 'Evaluasi belum lengkap: ' + kurang[0] };
    }

    let ttd = String(d.ttd || '');
    if (ttd.indexOf('data:image/') !== 0 || ttd.length > 48000) ttd = '';

    const waktu = now_();
    row = {
      waktu, id_kegiatan: k.id, nama,
      instansi: clean_(d.instansi, 200), jabatan: clean_(d.jabatan, 120),
      hp, email, ttd, token: newToken_(), email_status: ''
    };
    write_('Hadir', row);
    row._row = sheet_('Hadir').getLastRow();
    if (op.evaluasi && ev) {
      write_('Evaluasi', {
        waktu, id_kegiatan: k.id, hp, nama,
        nilai: JSON.stringify(ev.nilai || {}), narasumber: JSON.stringify(ev.narasumber || {}),
        saran: clean_(ev.saran, 2000)
      });
    }
    hasil = { ok: true, nama, waktu, token: row.token, email, sertifikat: pubKeg_(k).sertifikat };
  } finally {
    lock.releaseLock();
  }
  // kirim email otomatis (di luar kunci agar peserta lain tidak menunggu)
  if (hasil && hasil.sertifikat && opsi_(k).email_otomatis) {
    hasil.email_status = kirimSatu_(k, row);
  }
  return hasil;
}

/* halaman pribadi peserta dari link email */
function certToken_(b) {
  const k = findKeg_(b.id);
  if (!k) return { ok: false, msg: 'Kegiatan tidak ditemukan' };
  const h = rows_('Hadir').find(r => r.id_kegiatan === k.id && r.token && r.token === String(b.t || ''));
  if (!h) return { ok: false, msg: 'Link tidak valid atau sudah kedaluwarsa.' };
  const materi = rows_('Materi').filter(m => m.id_kegiatan === k.id)
    .map(m => ({ id: m.id, judul: m.judul, url: m.url, mime: m.mime, ukuran: m.ukuran }));
  const o = { ok: true, kegiatan: pubKeg_(k), nama: h.nama, hp: h.hp, materi };
  if (k.sertifikat === 'aktif') { const g = grup_(k, 'peserta'); o.grup = g; o.template = tpl_(g.tpl); }
  return o;
}

/* sertifikat peserta (lewat No. HP) */
function cert_(b) {
  const k = findKeg_(b.id);
  if (!k) return { ok: false, msg: 'Kegiatan tidak ditemukan' };
  const g = grup_(k, 'peserta');
  if (k.sertifikat !== 'aktif') return { ok: false, msg: 'Sertifikat kegiatan ini belum dibuka oleh panitia.' };
  const p = findHadir_(k.id, normHp_(b.hp));
  if (!p) return { ok: false, msg: 'Nomor HP ini tidak tercatat di daftar hadir kegiatan ini.' };
  return { ok: true, nama: p.nama, grup: g, template: tpl_(g.tpl) };
}

/* sertifikat narasumber / penghargaan (lewat link pribadi) */
function certPenerima_(b) {
  const k = findKeg_(b.id);
  if (!k) return { ok: false, msg: 'Kegiatan tidak ditemukan' };
  const p = rows_('Penerima').find(r => r.id === String(b.rid || '') && r.id_kegiatan === k.id);
  if (!p) return { ok: false, msg: 'Link sertifikat tidak valid.' };
  const g = grup_(k, p.kelompok);
  return {
    ok: true, kegiatan: pubKeg_(k), kelompok: p.kelompok,
    penerima: { nama: p.nama, peran: p.peran, keterangan: p.keterangan },
    grup: g, template: tpl_(g.tpl)
  };
}

/* ---------------- ADMIN ---------------- */
function listKeg_() {
  const cnt = {};
  const sh = sheet_('Hadir'), last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 2, last - 1, 1).getValues().forEach(r => {
    const id = cell_(r[0]); cnt[id] = (cnt[id] || 0) + 1;
  });
  const pn = {};
  rows_('Penerima').forEach(r => { pn[r.id_kegiatan] = (pn[r.id_kegiatan] || 0) + 1; });
  const list = rows_('Kegiatan').map(k => {
    const o = Object.assign({}, k);
    delete o._row;
    o.cert_config = parse_(k.cert_config);
    o.opsi = opsi_(k);
    o.jumlah = cnt[k.id] || 0;
    o.jumlah_penerima = pn[k.id] || 0;
    return o;
  }).sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
  return { ok: true, list };
}

function saveKeg_(b) {
  const d = b.data || {};
  const now = now_();
  const k = d.id ? findKeg_(d.id) : null;
  if (d.id && !k) return { ok: false, msg: 'Kegiatan tidak ditemukan' };
  const o = k ? Object.assign({}, k)
              : { id: newId_(), dibuat: now, status: 'buka', sertifikat: 'nonaktif', template_id: '', cert_config: '' };
  ['nama', 'tanggal', 'waktu', 'tempat', 'penyelenggara', 'deskripsi', 'status', 'sertifikat', 'tema', 'jpl', 'tgl_sertifikat']
    .forEach(f => { if (d[f] !== undefined) o[f] = clean_(d[f], f === 'deskripsi' ? 2000 : 400); });
  if (d.cert_config !== undefined) o.cert_config = JSON.stringify(d.cert_config || {});
  if (d.opsi !== undefined) o.opsi = JSON.stringify(d.opsi || {});
  if (!o.nama) return { ok: false, msg: 'Nama kegiatan wajib diisi' };
  o.diubah = now;
  write_('Kegiatan', o, k ? k._row : null);
  return { ok: true, id: o.id };
}

function delKeg_(b) {
  const k = findKeg_(b.id);
  if (!k) return { ok: false, msg: 'Kegiatan tidak ditemukan' };
  delRows_('Hadir', 2, k.id);
  delRows_('Materi', 2, k.id);
  delRows_('Penerima', 2, k.id);
  delRows_('Evaluasi', 2, k.id);
  sheet_('Kegiatan').deleteRow(k._row);
  return { ok: true };
}

function listHadir_(b) {
  const id = String(b.id || '').toUpperCase();
  const list = rows_('Hadir').filter(r => r.id_kegiatan === id).map(r => { delete r._row; return r; });
  return { ok: true, list };
}

function delHadir_(b) {
  const sh = sheet_('Hadir'), last = sh.getLastRow();
  if (last < 2) return { ok: false, msg: 'Data tidak ditemukan' };
  const hp = normHp_(b.hp);
  const v = sh.getRange(2, 1, last - 1, 6).getValues();
  for (let i = v.length - 1; i >= 0; i--) {
    if (cell_(v[i][1]) === b.id && normHp_(cell_(v[i][5])) === hp) { sh.deleteRow(i + 2); return { ok: true }; }
  }
  return { ok: false, msg: 'Data tidak ditemukan' };
}

/* --- Narasumber & Penghargaan --- */
function listPenerima_(b) {
  const list = rows_('Penerima').filter(r => r.id_kegiatan === b.id && (!b.kelompok || r.kelompok === b.kelompok))
    .map(r => { delete r._row; return r; });
  return { ok: true, list };
}

/* b.data = satu objek (tambah/ubah) atau b.list = banyak sekaligus */
function savePenerima_(b) {
  const k = findKeg_(b.id);
  if (!k) return { ok: false, msg: 'Kegiatan tidak ditemukan' };
  const items = b.list || [b.data || {}];
  const semua = rows_('Penerima');
  let n = 0;
  items.forEach(d => {
    const kel = KELOMPOK.indexOf(d.kelompok) > -1 && d.kelompok !== 'peserta' ? d.kelompok : 'narasumber';
    const nama = clean_(d.nama, 150);
    if (!nama) return;
    const lama = d.id ? semua.find(r => r.id === d.id) : null;
    const o = lama ? Object.assign({}, lama) : { id: newRid_(), id_kegiatan: k.id, dibuat: now_() };
    Object.assign(o, {
      kelompok: kel, nama,
      peran: clean_(d.peran, 150), keterangan: clean_(d.keterangan, 400),
      hp: d.hp ? normHp_(d.hp) : ''
    });
    write_('Penerima', o, lama ? lama._row : null);
    n++;
  });
  return { ok: true, jumlah: n };
}

function delPenerima_(b) {
  const p = rows_('Penerima').find(r => r.id === b.rid);
  if (!p) return { ok: false, msg: 'Data tidak ditemukan' };
  sheet_('Penerima').deleteRow(p._row);
  return { ok: true };
}

/* --- Evaluasi --- */
function listEvaluasi_(b) {
  const list = rows_('Evaluasi').filter(r => r.id_kegiatan === b.id).map(r => ({
    waktu: r.waktu, hp: r.hp, nama: r.nama, nilai: parse_(r.nilai), narasumber: parse_(r.narasumber), saran: r.saran
  }));
  return { ok: true, list };
}

/* --- Email sertifikat & materi --- */
/* b.hp diisi = kirim ke satu peserta (kirim ulang); kosong = semua yang belum terkirim */
function kirimEmail_(b) {
  const k = findKeg_(b.id);
  if (!k) return { ok: false, msg: 'Kegiatan tidak ditemukan' };
  if (k.sertifikat !== 'aktif') return { ok: false, msg: 'Aktifkan sertifikat peserta terlebih dahulu (tab Sertifikat).' };
  const target = rows_('Hadir').filter(r => r.id_kegiatan === k.id && r.email &&
    (b.hp ? normHp_(r.hp) === normHp_(b.hp) : String(r.email_status).indexOf('terkirim') !== 0));
  let terkirim = 0, gagal = 0, sisa = 0;
  for (const h of target) {
    if (MailApp.getRemainingDailyQuota() < 1) { sisa = target.length - terkirim - gagal; break; }
    const st = kirimSatu_(k, h);
    if (st.indexOf('terkirim') === 0) terkirim++; else gagal++;
  }
  return { ok: true, terkirim, gagal, sisa, kuota: MailApp.getRemainingDailyQuota() };
}

function kirimSatu_(k, h) {
  let status;
  try {
    if (!APP_URL || APP_URL.indexOf('http') !== 0) throw new Error('APP_URL belum diisi di Code.gs');
    if (!h.token) h.token = newToken_();
    const link = APP_URL + '?k=' + k.id + '&t=' + h.token;
    const materi = rows_('Materi').filter(m => m.id_kegiatan === k.id);
    const tgl = tglIndo_(k.tanggal);
    const e = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const html =
      '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #dde1ee;border-radius:12px;overflow:hidden">' +
      '<div style="background:#0a1a6e;border-bottom:4px solid #f8d018;padding:18px;text-align:center">' +
      '<img src="' + LOGO_URL + '" alt="" style="height:64px;background:#fff;border-radius:10px;padding:4px 8px"><div style="color:#fff;font-weight:bold;margin-top:8px">' + e(ORG_NAME) + '</div></div>' +
      '<div style="padding:22px;color:#141b3a;font-size:14.5px;line-height:1.6">' +
      '<p>Yth. <b>' + e(h.nama) + '</b>,</p>' +
      '<p>Terima kasih telah mengikuti kegiatan <b>' + e(k.nama) + '</b>' + (tgl ? ' pada ' + tgl : '') + '. Sertifikat Anda sudah tersedia.</p>' +
      '<p style="text-align:center;margin:24px 0"><a href="' + link + '" style="background:#0a1a6e;color:#fff;text-decoration:none;padding:12px 26px;border-radius:8px;font-weight:bold;border-bottom:3px solid #f8d018">Unduh Sertifikat</a></p>' +
      (materi.length ? '<p style="margin-bottom:6px"><b>Materi kegiatan:</b></p><ul style="padding-left:18px;margin-top:0">' +
        materi.map(m => '<li><a href="' + e(m.url) + '" style="color:#0a1a6e">' + e(m.judul) + '</a></li>').join('') + '</ul>' : '') +
      '<p style="color:#646b85;font-size:12.5px">Tautan sertifikat dan materi juga dapat dibuka kembali kapan saja melalui:<br><a href="' + link + '" style="color:#646b85">' + link + '</a></p>' +
      '<p>Salam,<br>' + e(ORG_NAME) + '</p></div></div>';
    MailApp.sendEmail({ to: h.email, subject: 'Sertifikat & Materi – ' + k.nama, htmlBody: html, name: ORG_NAME });
    status = 'terkirim ' + now_();
  } catch (err) {
    status = 'gagal: ' + String((err && err.message) || err).slice(0, 120);
  }
  h.email_status = status;
  if (h._row) write_('Hadir', h, h._row);
  return status;
}

/* --- Materi --- */
function upMateri_(b) {
  const k = findKeg_(b.id);
  if (!k) return { ok: false, msg: 'Kegiatan tidak ditemukan' };
  const m = { id: 'M' + Date.now().toString(36).toUpperCase(), id_kegiatan: k.id, dibuat: now_() };
  if (b.url) {
    if (!/^https?:\/\//i.test(b.url)) return { ok: false, msg: 'Link harus diawali http:// atau https://' };
    Object.assign(m, { judul: clean_(b.judul || b.url, 200), file_id: '', url: String(b.url).trim(), mime: 'link', ukuran: '' });
  } else {
    if (!b.b64) return { ok: false, msg: 'File belum dipilih' };
    const blob = Utilities.newBlob(Utilities.base64Decode(b.b64), b.mime || 'application/octet-stream', b.nama_file || 'materi');
    const f = subFolder_(k.id).createFile(blob);
    try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
    Object.assign(m, {
      judul: clean_(b.judul || b.nama_file, 200), file_id: f.getId(),
      url: 'https://drive.google.com/file/d/' + f.getId() + '/view',
      mime: blob.getContentType(), ukuran: String(f.getSize())
    });
  }
  write_('Materi', m);
  return { ok: true, materi: m };
}

function delMateri_(b) {
  const m = rows_('Materi').find(x => x.id === b.mid);
  if (!m) return { ok: false, msg: 'Materi tidak ditemukan' };
  if (m.file_id) { try { DriveApp.getFileById(m.file_id).setTrashed(true); } catch (e) {} }
  sheet_('Materi').deleteRow(m._row);
  return { ok: true };
}

/* --- Desain sertifikat unggahan sendiri --- */
function upTemplate_(b) {
  const k = findKeg_(b.id);
  if (!k) return { ok: false, msg: 'Kegiatan tidak ditemukan' };
  if (!b.b64) return { ok: false, msg: 'File desain belum dipilih' };
  const kel = b.kelompok || 'peserta';
  const blob = Utilities.newBlob(Utilities.base64Decode(b.b64), b.mime || 'image/jpeg', 'desain-' + kel + '-' + k.id + '.jpg');
  const f = subFolder_(k.id).createFile(blob);
  if (b.lama && String(b.lama).indexOf('builtin:') !== 0) { try { DriveApp.getFileById(b.lama).setTrashed(true); } catch (e) {} }
  return { ok: true, tpl: f.getId() };
}

function template_(b) {
  if (!b.tpl) return { ok: false, msg: 'Desain belum ada' };
  return { ok: true, template: tpl_(b.tpl) };
}

/* ---------------- UTILITAS ---------------- */
function opsi_(k) {
  const o = parse_(k.opsi);
  return {
    evaluasi: o.evaluasi !== false,
    aspek: (o.aspek && o.aspek.length) ? o.aspek : ASPEK_BAWAAN,
    nilai_narasumber: o.nilai_narasumber !== false,
    email_otomatis: o.email_otomatis !== false
  };
}
function tglIndo_(s) {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  const B = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  return m ? (+m[3]) + ' ' + B[+m[2] - 1] + ' ' + m[1] : '';
}
function newToken_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 16); }
function grup_(k, kel) {
  const c = parse_(k.cert_config);
  const g = Object.assign({}, c[kel] || {});
  if (kel === 'peserta') {           // kompatibel dengan versi lama
    if (!g.tpl && k.template_id) g.tpl = k.template_id;
    if (!g.nomor && k.nomor_sertifikat) g.nomor = k.nomor_sertifikat;
  }
  if (!g.tpl) g.tpl = TPL_BAWAAN[kel] || 'builtin:sertifikat';
  return g;
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function isAdmin_(pw) {
  const p = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  return !!pw && !!p && String(pw) === p;
}
function sheet_(n) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(n);
  if (!sh) sh = ss.insertSheet(n);
  const hd = sh.getRange(1, 1, 1, H[n].length).getValues()[0];
  if (hd.join('|') !== H[n].join('|')) {
    sh.getRange(1, 1, 1, H[n].length).setValues([H[n]])
      .setFontWeight('bold').setBackground('#0a1a6e').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}
function rows_(n) {
  const v = sheet_(n).getDataRange().getValues(), h = H[n], out = [];
  for (let i = 1; i < v.length; i++) {
    const o = { _row: i + 1 };
    h.forEach((k, j) => o[k] = cell_(v[i][j]));
    if (o[h[0]]) out.push(o);
  }
  return out;
}
function write_(n, o, row) {
  const sh = sheet_(n);
  const arr = H[n].map(k => (o[k] === undefined || o[k] === null) ? '' : String(o[k]));
  const r = row || sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, arr.length).setNumberFormat('@').setValues([arr]);
}
function delRows_(n, col, val) {
  const sh = sheet_(n), last = sh.getLastRow();
  if (last < 2) return 0;
  const v = sh.getRange(2, col, last - 1, 1).getValues();
  let c = 0;
  for (let i = v.length - 1; i >= 0; i--) if (cell_(v[i][0]) === val) { sh.deleteRow(i + 2); c++; }
  return c;
}
function findKeg_(id) {
  id = String(id || '').trim().toUpperCase();
  if (!id) return null;
  return rows_('Kegiatan').find(k => k.id.toUpperCase() === id) || null;
}
function findHadir_(kid, hp) {
  const sh = sheet_('Hadir'), last = sh.getLastRow();
  if (last < 2 || !hp) return null;
  const v = sh.getRange(2, 1, last - 1, H.Hadir.length).getValues();
  for (let i = 0; i < v.length; i++) {
    if (cell_(v[i][1]) === kid && normHp_(cell_(v[i][5])) === hp)
      return { waktu: cell_(v[i][0]), nama: cell_(v[i][2]), email: cell_(v[i][6]), token: cell_(v[i][8]), email_status: cell_(v[i][9]) };
  }
  return null;
}
function pubKeg_(k) {
  return {
    id: k.id, nama: k.nama, tanggal: k.tanggal, waktu: k.waktu, tempat: k.tempat,
    penyelenggara: k.penyelenggara, deskripsi: k.deskripsi, status: k.status,
    tema: k.tema, jpl: k.jpl, tgl_sertifikat: k.tgl_sertifikat, opsi: opsi_(k),
    sertifikat: k.sertifikat === 'aktif'
  };
}
function tpl_(id) {
  if (String(id).indexOf('builtin:') === 0) return id; // desain bawaan di folder templates/ (GitHub)
  const bl = DriveApp.getFileById(id).getBlob();
  return 'data:' + bl.getContentType() + ';base64,' + Utilities.base64Encode(bl.getBytes());
}
function rootFolder_() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder('Daftar Hadir PERSAGI Sulsel - Berkas');
  p.setProperty('FOLDER_ID', f.getId());
  return f;
}
function subFolder_(kid) {
  const r = rootFolder_(), it = r.getFoldersByName(kid);
  return it.hasNext() ? it.next() : r.createFolder(kid);
}
function newId_() {
  const ch = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const ada = rows_('Kegiatan').map(k => k.id);
  let id;
  do { id = ''; for (let i = 0; i < 6; i++) id += ch[Math.floor(Math.random() * ch.length)]; } while (ada.indexOf(id) > -1);
  return id;
}
function newRid_() {
  const ch = 'abcdefghjkmnpqrstuvwxyz23456789';
  let id = 'r';
  for (let i = 0; i < 9; i++) id += ch[Math.floor(Math.random() * ch.length)];
  return id;
}
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function cell_(x) {
  if (x instanceof Date) return Utilities.formatDate(x, TZ, 'yyyy-MM-dd HH:mm:ss');
  return (x === null || x === undefined) ? '' : String(x);
}
function clean_(s, max) { return String(s === undefined || s === null ? '' : s).trim().slice(0, max || 300); }
function normHp_(s) {
  let d = String(s || '').replace(/\D/g, '');
  if (d.indexOf('62') === 0) d = '0' + d.slice(2);
  else if (d.indexOf('8') === 0) d = '0' + d;
  return d;
}
function parse_(s) { try { return s ? JSON.parse(s) : {}; } catch (e) { return {}; } }
