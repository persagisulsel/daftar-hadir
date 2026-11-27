/* ===== Fungsi bersama (peserta & admin) ===== */
const CFG = window.APP_CONFIG || {};
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

async function api(action, data = {}) {
  if (!CFG.API_URL || CFG.API_URL.includes('XXXX')) throw new Error('API_URL belum diisi di config.js');
  let res;
  try {
    res = await fetch(CFG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action }, data))
    });
  } catch (e) {
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet.');
  }
  const j = await res.json();
  if (!j.ok) { const e = new Error(j.msg || 'Terjadi kesalahan'); e.auth = j.auth; throw e; }
  return j;
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function fmtTanggal(s, denganHari = true) {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return s || '';
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return (denganHari ? HARI[d.getDay()] + ', ' : '') + d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear();
}
function fmtWaktu(s) {
  const m = String(s || '').match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}):(\d{2})/);
  return m ? fmtTanggal(m[1], false) + ', ' + m[2] + '.' + m[3] + ' WITA' : (s || '');
}
function fmtJam(s) {
  const m = String(s || '').match(/(\d{2}):(\d{2})/);
  return m ? m[1] + '.' + m[2] : s;
}
function fmtSize(b) {
  if (!b) return '';
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(0) + ' KB';
  return (b / 1048576).toFixed(1) + ' MB';
}
function mimeIcon(m) {
  m = String(m || '');
  if (m === 'link') return '🔗';
  if (m.includes('pdf')) return '📕';
  if (m.includes('presentation') || m.includes('powerpoint')) return '📙';
  if (m.includes('word') || m.includes('document')) return '📘';
  if (m.includes('sheet') || m.includes('excel')) return '📗';
  if (m.includes('image')) return '🖼️';
  if (m.includes('video')) return '🎬';
  return '📄';
}
function safeName(s) { return String(s || '').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 80); }
function getLS(k) { try { return JSON.parse(localStorage.getItem('dh_' + k)); } catch (e) { return null; } }
function setLS(k, v) { try { localStorage.setItem('dh_' + k, JSON.stringify(v)); } catch (e) {} }
function delLS(k) { try { localStorage.removeItem('dh_' + k); } catch (e) {} }

function toast(msg, type) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'show ' + (type || '');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.className = '', 3200);
}
function showLoading(text) { const l = $('#loading'); $('p', l).textContent = text || 'Memproses…'; l.classList.remove('hidden'); }
function hideLoading() { $('#loading').classList.add('hidden'); }

function initHeader() {
  $$('.org-name').forEach(e => e.textContent = CFG.ORG_NAME || '');
  $$('img.lg').forEach(lg => {
    if (CFG.LOGO) { lg.src = CFG.LOGO; lg.onerror = () => lg.style.display = 'none'; } else lg.style.display = 'none';
  });
}
function fileToB64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}
function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Gambar gagal dimuat')); i.src = src; });
}
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Gagal memuat pustaka')); document.head.appendChild(s); });
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); }
  catch (e) { const i = document.createElement('textarea'); i.value = t; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); }
  toast('Disalin ✓', 'ok');
}
const waLink = t => 'https://wa.me/?text=' + encodeURIComponent(t);

/* ===== Sertifikat ===== */
const CERT_FONTS = ['Open Sans', 'Playfair Display', 'Great Vibes', 'Montserrat', 'Poppins', 'Times New Roman', 'Arial'];
const CERT_BUILTIN = [['builtin:sertifikat', 'Sertifikat PERSAGI Sulsel (bawaan)'], ['builtin:piagam', 'Piagam Penghargaan PERSAGI Sulsel (bawaan)']];
const CERT_EL = [['nomor', 'Nomor'], ['kepada', 'Diberikan Kepada'], ['nama', 'Nama'], ['atas', 'Baris "Sebagai"'],
                 ['peran', 'Peran'], ['ket', 'Keterangan kegiatan'], ['kota', 'Tempat & tanggal']];
// kelompok sertifikat
const KELOMPOK = {
  peserta:     { label: 'Peserta',     ikon: '👥', tpl: 'builtin:sertifikat', peran: 'PESERTA' },
  narasumber:  { label: 'Narasumber',  ikon: '🎤', tpl: 'builtin:sertifikat', peran: 'NARASUMBER' },
  penghargaan: { label: 'Penghargaan', ikon: '🏅', tpl: 'builtin:piagam',     peran: '' }
};
const KET_DEFAULT = {
  peserta: 'Pada Kegiatan {kegiatan}\nDengan Tema “{tema}”\nYang diselenggarakan oleh {penyelenggara} pada Tanggal {tanggal}{jp}',
  narasumber: 'Pada Kegiatan {kegiatan}\nDengan Materi “{materi}”\nYang diselenggarakan oleh {penyelenggara} pada Tanggal {tanggal}{jp}',
  penghargaan: '{keterangan}\nPada Kegiatan {kegiatan}\nYang diselenggarakan oleh {penyelenggara} pada Tanggal {tanggal}'
};
// tata letak bawaan, meniru sertifikat BIZIG (posisi dalam % lebar/tinggi desain)
function layoutDefault(kel) {
  const T = (text, y, size, bold, upper) => ({ show: true, text, x: 50, y, size, color: '#111111', font: 'Open Sans', bold, upper: !!upper });
  return {
    nomor:  T('Nomor : {nomor}', 38.5, 1.45, true),
    kepada: T('Diberikan Kepada :', 43, 1.45, true),
    nama:   T('{nama}', 47.6, 2.6, false, true),
    atas:   T(kel === 'penghargaan' ? 'Sebagai :' : 'Atas Partisipasinya Sebagai :', 52, 1.45, true),
    peran:  T('{peran}', 56.2, 2.3, false, true),
    ket:    Object.assign(T(KET_DEFAULT[kel] || KET_DEFAULT.peserta, 63.4, 1.45, true), { wrap: 84 }),
    kota:   T('{kota}, {tanggal_sertifikat}', 70.6, 1.45, true)
  };
}
/* pengaturan satu kelompok: { tpl, nomor, jpl, peran, layout } */
function grupCfg(g, kel) {
  g = g || {};
  const def = layoutDefault(kel), L = {};
  for (const k in def) L[k] = Object.assign({}, def[k], (g.layout || {})[k] || {});
  return { tpl: g.tpl || (KELOMPOK[kel] || KELOMPOK.peserta).tpl, nomor: g.nomor || '', jpl: g.jpl || '', peran: g.peran != null ? g.peran : (KELOMPOK[kel] || {}).peran || '', layout: L };
}
/* data pengisi teks */
function certData(keg, g, p) {
  keg = keg || {}; p = p || {};
  const jpl = String(g.jpl || keg.jpl || '').trim();
  return {
    nama: p.nama || '', peran: p.peran || g.peran || '', materi: p.materi || p.keterangan || '', keterangan: p.keterangan || '',
    nomor: g.nomor || '', kegiatan: keg.nama || '', tema: keg.tema || '', tempat: keg.tempat || '',
    penyelenggara: keg.penyelenggara || '', tanggal: fmtTanggal(keg.tanggal, false),
    tanggal_sertifikat: fmtTanggal(keg.tgl_sertifikat || keg.tanggal, false),
    kota: CFG.KOTA || '', jpl, jp: jpl ? ' (' + jpl + ' JP)' : ''
  };
}
const tplSrc = t => String(t || '').indexOf('builtin:') === 0 ? 'templates/' + t.slice(8) + '.jpg' : t;
/* isi kode {..}; baris yang berisi kode kosong (mis. {tema} belum diisi) otomatis dihilangkan */
function fillLines(t, d) {
  return String(t || '').split('\n').filter(line => {
    const keys = (line.match(/\{(\w+)\}/g) || []).map(x => x.slice(1, -1)).filter(k => k !== 'jp');
    return !keys.some(k => !String(d[k] == null ? '' : d[k]).trim());
  }).map(line => line.replace(/\{(\w+)\}/g, (m, k) => d[k] != null ? d[k] : '').replace(/\s+/g, ' ').trim()).filter(Boolean);
}

async function drawCertEl(ctx, W, Hh, s, lines) {
  let px = W * s.size / 100;
  const f = () => `${s.bold ? 700 : 400} ${px}px "${s.font}"`;
  try { await document.fonts.load(f()); } catch (e) {}
  ctx.font = f();
  ctx.fillStyle = s.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const cx = W * s.x / 100, cy = Hh * s.y / 100;
  let out = lines;
  if (s.wrap) {
    const maxW = W * s.wrap / 100;
    out = [];
    lines.forEach(src => {
      let line = '';
      for (const w of src.split(' ')) {
        const t = line ? line + ' ' + w : w;
        if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
      }
      if (line) out.push(line);
    });
  } else {
    while (out.some(l => ctx.measureText(l).width > W * 0.86) && px > 6) { px *= 0.96; ctx.font = f(); }
  }
  const lh = px * 1.45;
  let y = cy - (out.length - 1) * lh / 2;
  out.forEach(l => { ctx.fillText(l, cx, y); y += lh; });
}
/* img: Image/canvas desain; g: grupCfg(); data: certData() */
async function renderCert(img, g, data) {
  const W = img.naturalWidth || img.width, Hh = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = W; c.height = Hh;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0, W, Hh);
  for (const [k] of CERT_EL) {
    const s = g.layout[k];
    if (!s || !s.show) continue;
    let lines = fillLines(s.text, data);
    if (!lines.length) continue;
    if (s.upper) lines = lines.map(l => l.toUpperCase());
    await drawCertEl(x, W, Hh, s, lines);
  }
  return c;
}
function certPdf(canvas) {
  const { jsPDF } = window.jspdf;
  const w = canvas.width, h = canvas.height, land = w >= h;
  const pw = land ? 297 : 210, ph = pw * h / w;
  const pdf = new jsPDF({ orientation: land ? 'landscape' : 'portrait', unit: 'mm', format: [pw, ph] });
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, ph);
  return pdf;
}
function certToPdf(canvas, filename) { certPdf(canvas).save(filename); }
const waNomor = hp => { let d = String(hp || '').replace(/\D/g, ''); if (d[0] === '0') d = '62' + d.slice(1); return d; };

/* ===== PWA ===== */
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
