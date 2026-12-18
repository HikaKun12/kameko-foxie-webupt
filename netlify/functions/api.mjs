// Satu-satunya "backend" website: isi web, login admin, unggah foto, dan penyaji foto.
// Tidak perlu diubah.
import { getStore } from '@netlify/blobs';
import { createHash, timingSafeEqual } from 'node:crypto';

export const config = { path: '/api/*' };

/* ---------- Isi awal website (dipakai sebelum kamu menyimpan apa pun) ---------- */
const DEFAULTS = {
  version: 1,
  site: { ig: 'kameko_foxie' },
  banner: { on: false, text: '' },
  hero: {
    tag: 'Slot foto cosplay · @kameko_foxie',
    title: 'Kostum udah siap? Biar aku yang **jepret.**',
    paragraphs: [
      'Halo kakak cosplayer! ✨ Selamat datang di slot foto cosplay Kameko Foxie.',
      'Di sini kakak bisa dapat sesi foto yang santai, rapi, dan fokus ke karakter kesayangan kakak, mau solo atau bareng teman satu geng.',
      'Biar sesinya lancar dan nyaman buat semua, baca aturan mainnya dulu, lalu isi form booking di bawah. Nanti kita lanjut ngobrol lewat DM.',
    ],
  },
  facts: [
    { value: '10 menit', label: 'Standby sebelum sesi, sudah siap kostum' },
    { value: '10 menit', label: 'Toleransi telat dari jadwal' },
    { value: 'DP 50%', label: 'Dari harga jasa, untuk mengamankan slot' },
    { value: '+Rp 30.000', label: 'Per orang untuk sesi pair atau grup' },
  ],
  packages: [],
  portfolio: [],
  rules: [
    {
      title: 'Ketersediaan & waktu sesi',
      items: [
        'Jadwal dan jam ketersediaan slot mengikuti informasi saat pembukaan slot (per event/tanggal) atau sesuai kesepakatan bersama.',
        'Klien wajib standby di titik kumpul minimal **10 menit** sebelum sesi dimulai (sudah siap pakai kostum/wig & properti).',
        'Waktu persiapan/touch-up saat sesi sudah dimulai tetap terhitung dalam durasi pemotretan.',
      ],
    },
    {
      title: 'Keterlambatan & perubahan jam',
      items: [
        'Toleransi keterlambatan dari klien adalah **10 menit** dari jadwal yang disepakati.',
        'Lewat dari 10 menit: sesi tetap berjalan sesuai sisa waktu yang ada dan **tidak dapat** ditambah atau digeser ke belakang agar tidak menabrak jadwal klien berikutnya.',
        'Lewat dari **20 menit** tanpa konfirmasi: slot dianggap batal/hangus dan DP tidak dapat dikembalikan.',
        'Jika keterlambatan terjadi dari pihak fotografer, durasi sesi tetap diberikan penuh sesuai kesepakatan.',
        'Permintaan geser jam (reschedule) di hari-H hanya dilayani apabila masih ada slot kosong lain.',
      ],
    },
    {
      title: 'Jumlah orang: solo, 2 orang, grup',
      items: [
        '1 slot paket reguler berlaku untuk **1 orang (Solo)**.',
        '2 orang (Pair) / Grup: wajib diinfokan saat booking awal. Dikenakan biaya tambahan **+Rp 30.000 per orang** atau penyesuaian paket (tambah durasi).',
        'Foto bareng teman/cosplayer lain yang tidak didaftarkan di awal tidak termasuk hitungan paket. Penambahan orang mendadak di lokasi hanya diterima jika memungkinkan dan tetap mengikuti biaya tambahan serta sisa durasi sesi.',
      ],
    },
    {
      title: 'Booking, DP & pembatalan',
      items: [
        'Sistem booking: siapa cepat konfirmasi **DP 50%** dari harga jasa, dia yang mengamankan slot (belum fix jika baru sekadar tanya atau isi form).',
        'Jika klien batal sepihak, DP tidak dapat dikembalikan, namun bisa dialihkan ke orang lain/teman paling lambat **2 jam sebelum sesi** dengan konfirmasi dulu.',
        'Jika acara dibatalkan atau terjadi force majeure (hujan deras tanpa area indoor), jadwal dapat di-reschedule atau disesuaikan sesuai kesepakatan bersama.',
      ],
    },
    {
      title: 'Kondisi lapangan & properti',
      items: [
        'Properti berukuran besar, senjata berat, atau request konsep/lighting khusus harap diinfokan sejak awal agar persiapan alat & lokasi lebih lancar.',
        'Pelunasan dilakukan saat di lokasi, setelah sesi selesai dan sebelum file dikirim.',
      ],
    },
  ],
  closing: 'Dengan mengisi form booking, kakak dianggap sudah membaca dan menyetujui aturan di atas ya. Thank you! ✨',
};

/* ---------- Pembersih data: apa pun yang masuk, bentuknya dirapikan dulu ---------- */
const str = (v, max, d = '') => (typeof v === 'string' ? v.slice(0, max) : d);
const arr = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const lines = (v, max, len) => arr(v, max).map((x) => str(x, len).trim()).filter(Boolean);
const num = (v) => { const n = Math.round(Number(v)); return n > 0 && n < 20000 ? n : 0; };
const link = (v) => (typeof v === 'string' && /^\/api\/img\/[A-Za-z0-9._-]+\.jpg$/.test(v) ? v : '');
const ident = (v, d) => {
  const s = String(v == null ? '' : v).replace(/^@/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 40);
  return s || d;
};
const rid = () => Math.random().toString(36).slice(2, 10);
const has = (o, k) => !!o && o[k] !== undefined;

function sanitize(input) {
  const i = input && typeof input === 'object' ? input : {};
  const d = DEFAULTS;
  const seen = new Set();
  return {
    version: 1,
    site: { ig: ident(i.site && i.site.ig, d.site.ig) },
    banner: { on: !!(i.banner && i.banner.on), text: str(i.banner && i.banner.text, 300).trim() },
    hero: {
      tag: has(i.hero, 'tag') ? str(i.hero.tag, 80).trim() : d.hero.tag,
      title: has(i.hero, 'title') ? str(i.hero.title, 160).trim() : d.hero.title,
      paragraphs: has(i.hero, 'paragraphs') ? lines(i.hero.paragraphs, 8, 600) : d.hero.paragraphs,
    },
    facts: has(i, 'facts')
      ? arr(i.facts, 8)
          .map((f) => ({ value: str(f && f.value, 24).trim(), label: str(f && f.label, 120).trim() }))
          .filter((f) => f.value || f.label)
      : d.facts,
    packages: has(i, 'packages')
      ? arr(i.packages, 12)
          .map((p) => ({ name: str(p && p.name, 60).trim(), price: str(p && p.price, 40).trim(), desc: str(p && p.desc, 500).trim() }))
          .filter((p) => p.name)
      : d.packages,
    portfolio: has(i, 'portfolio')
      ? arr(i.portfolio, 300)
          .map((p) => {
            let id = str(p && p.id, 40) || rid();
            if (seen.has(id)) id = rid();
            seen.add(id);
            return { id, url: link(p && p.url), caption: str(p && p.caption, 120).trim(), w: num(p && p.w), h: num(p && p.h) };
          })
          .filter((p) => p.url)
      : d.portfolio,
    rules: has(i, 'rules')
      ? arr(i.rules, 12)
          .map((r) => ({ title: str(r && r.title, 80).trim(), items: lines(r && r.items, 20, 700) }))
          .filter((r) => r.title || r.items.length)
      : d.rules,
    closing: has(i, 'closing') ? str(i.closing, 500).trim() : d.closing,
  };
}

/* ---------- Password admin ---------- */
const digest = (x) => createHash('sha256').update(String(x == null ? '' : x)).digest();

function checkPassword(given) {
  const real = (globalThis.Netlify && Netlify.env && Netlify.env.get('ADMIN_PASSWORD')) || process.env.ADMIN_PASSWORD;
  if (!real) return 'unset';
  return timingSafeEqual(digest(given), digest(real)) ? 'ok' : 'bad';
}

/* ---------- Penyimpanan (Netlify Blobs) ---------- */
const store = () => getStore({ name: 'kameko-foxie', consistency: 'strong' });
const IMG_URL = /^\/api\/img\/([A-Za-z0-9._-]+\.jpg)$/;

async function readContent() {
  return await store().get('content.json', { type: 'json' });
}

async function writeContent(obj) {
  await store().setJSON('content.json', obj);
}

async function saveImage(buf) {
  const name = Date.now() + '-' + rid() + '.jpg';
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  await store().set('portfolio/' + name, ab);
  return '/api/img/' + name;
}

async function deleteImage(url) {
  const m = IMG_URL.exec(String(url));
  if (!m) throw new Error('Alamat itu bukan foto portofolio.');
  await store().delete('portfolio/' + m[1]);
}

/* ---------- Pesan error yang bisa dipahami ---------- */
function explain(e) {
  const m = String((e && e.message) || e);
  if (/siteID|not been configured|Blobs/i.test(m)) {
    return 'Penyimpanan Netlify Blobs belum aktif untuk web ini. Pastikan web di-deploy lewat Netlify, lalu coba lagi.';
  }
  return 'Terjadi kesalahan: ' + m.slice(0, 200);
}

/* ---------- Jawaban ---------- */
const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

/* GET /api/content : isi website untuk halaman publik */
async function content(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'Metode tidak didukung.' }, 405);
  let data = null;
  try {
    data = await readContent();
  } catch (e) {
    console.error('readContent gagal:', e && e.message);
  }
  return json(sanitize(data), 200, {
    'Cache-Control': 'public, max-age=0, must-revalidate',
    'Netlify-CDN-Cache-Control': data ? 'public, s-maxage=15, stale-while-revalidate=60' : 'public, s-maxage=5',
    'X-Content-Source': data ? 'stored' : 'defaults',
  });
}

/* GET /api/img/nama.jpg : menyajikan foto portofolio */
async function image(name) {
  let ab = null;
  try {
    ab = await store().get('portfolio/' + name, { type: 'arrayBuffer' });
  } catch (e) {
    console.error('baca foto gagal:', e && e.message);
  }
  if (!ab) return new Response('Foto tidak ditemukan', { status: 404 });
  return new Response(ab, {
    status: 200,
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Netlify-CDN-Cache-Control': 'public, s-maxage=31536000',
    },
  });
}

/* POST /api/admin : masuk, simpan, unggah foto, hapus foto */
async function admin(req) {
  if (req.method !== 'POST') return json({ error: 'Metode tidak didukung.' }, 405);
  let body = {};
  try {
    const b = await req.json();
    if (b && typeof b === 'object') body = b;
  } catch (e) {
    return json({ error: 'Permintaan tidak terbaca.' }, 400);
  }

  const auth = checkPassword(body.password);
  if (auth === 'unset') {
    return json({
      error: 'ADMIN_PASSWORD belum diatur. Di Netlify buka Site configuration, Environment variables, tambahkan ADMIN_PASSWORD, lalu deploy ulang.',
      code: 'no_password',
    }, 503);
  }
  if (auth !== 'ok') {
    await sleep(800); // memperlambat tebak-tebakan password
    return json({ error: 'Password salah.', code: 'bad_password' }, 401);
  }

  try {
    switch (body.action) {
      case 'login': {
        let stored = null;
        let warning = '';
        try {
          stored = await readContent();
        } catch (e) {
          warning = explain(e);
        }
        return json({ ok: true, content: sanitize(stored), warning });
      }

      case 'save': {
        const clean = sanitize(body.content);
        await writeContent(clean);
        return json({ ok: true, content: clean });
      }

      case 'upload': {
        const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data || ''));
        if (!m) return json({ error: 'Format foto tidak dikenali. Gunakan foto JPG.' }, 400);
        const buf = Buffer.from(m[1], 'base64');
        if (buf.length > MAX_IMAGE_BYTES) return json({ error: 'Foto terlalu besar (maksimal 3 MB setelah dikecilkan).' }, 413);
        if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return json({ error: 'Berkas itu bukan foto JPG yang valid.' }, 400);
        const url = await saveImage(buf);
        return json({ ok: true, url });
      }

      case 'delete': {
        await deleteImage(body.url);
        return json({ ok: true });
      }

      case 'listBookings': {
        const [bookings, events] = await Promise.all([getBookings(), getEvents()]);
        return json({ ok: true, bookings: bookings.sort((a,b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.startTime || '').localeCompare(String(b.startTime || ''))), events });
      }
      case 'createEvent': {
        const name = safeText(body.name, 100), date = safeText(body.date, 10), startTime = safeText(body.startTime, 5), endTime = safeText(body.endTime, 5), venue = safeText(body.venue, 180);
        const start = timeMinutes(startTime), end = timeMinutes(endTime);
        if (!name || !isoDate(date) || start < 0 || end <= start || (end-start) % 30 !== 0 || !venue) return json({ error: 'Isi nama, tanggal, venue, dan jam valid. Durasi event harus kelipatan 30 menit.' }, 400);
        const ev = { id: 'EV-' + Date.now().toString(36).toUpperCase() + rid().toUpperCase(), name, date, startTime, endTime, venue, active: true, createdAt: new Date().toISOString() };
        await bookingStore().setJSON('events/' + ev.id + '.json', ev);
        return json({ ok: true, event: ev });
      }
      case 'setBookingStatus': {
        const id = safeText(body.id, 100), status = safeText(body.status, 30), allowed = ['pending_review','awaiting_dp','confirmed','completed','cancelled','rejected'];
        if (!id || !allowed.includes(status)) return json({ error: 'Status booking tidak valid.' }, 400);
        const key = 'bookings/' + id + '.json';
        const record = await bookingStore().get(key, { type: 'json' });
        if (!record) return json({ error: 'Booking tidak ditemukan.' }, 404);
        record.status = status;
        if (body.paymentStatus && ['unpaid','dp_received','paid'].includes(body.paymentStatus)) record.paymentStatus = body.paymentStatus;
        record.updatedAt = new Date().toISOString();
        await bookingStore().setJSON(key, record);
        return json({ ok: true, booking: record });
      }
      case 'setEventActive': {
        const id = safeText(body.id, 100), key = 'events/' + id + '.json';
        const ev = await bookingStore().get(key, { type: 'json' });
        if (!ev) return json({ error: 'Event tidak ditemukan.' }, 404);
        ev.active = !!body.active; await bookingStore().setJSON(key, ev);
        return json({ ok: true, event: ev });
      }

      default:
        return json({ error: 'Aksi tidak dikenali.' }, 400);
    }
  } catch (e) {
    console.error('admin gagal:', e);
    return json({ error: explain(e) }, 500);
  }
}


/* ---------- Booking & schedule ---------- */
const bookingStore = () => store();
const safeText = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const isoDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const timeMinutes = (v) => { const m = /^(\d{2}):(\d{2})$/.exec(String(v || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };
const ticketId = (kind) => 'KF-' + kind + '-' + new Date().getFullYear() + '-' + rid().toUpperCase();
async function listRecords(prefix) {
  const result = await bookingStore().list({ prefix });
  const out = [];
  for (const item of (result.blobs || [])) {
    const value = await bookingStore().get(item.key, { type: 'json' });
    if (value) out.push(value);
  }
  return out;
}
async function getEvents() { return listRecords('events/'); }
async function getBookings() { return listRecords('bookings/'); }
function eventSlots(ev, bookings) {
  const start = timeMinutes(ev.startTime), end = timeMinutes(ev.endTime), slots = [];
  for (let t = start; t >= 0 && t + 30 <= end; t += 30) {
    const hh = String(Math.floor(t / 60)).padStart(2, '0'), mm = String(t % 60).padStart(2, '0');
    const from = hh + ':' + mm;
    const toMin = t + 30;
    const to = String(Math.floor(toMin / 60)).padStart(2, '0') + ':' + String(toMin % 60).padStart(2, '0');
    const occupied = bookings.some(b => b.type === 'event' && b.eventId === ev.id && b.date === ev.date && b.startTime === from && ['pending_review','awaiting_dp','confirmed'].includes(b.status));
    slots.push({ startTime: from, endTime: to, status: occupied ? 'booked' : 'available' });
  }
  return slots;
}
async function publicEvents(req) {
  if (req.method !== 'GET') return json({ error: 'Metode tidak didukung.' }, 405);
  try {
    const [events, bookings] = await Promise.all([getEvents(), getBookings()]);
    const today = new Date().toISOString().slice(0, 10);
    return json({ events: events.filter(e => e.active && e.date >= today).sort((a,b) => (a.date+a.startTime).localeCompare(b.date+b.startTime)).map(e => ({ id:e.id, name:e.name, date:e.date, startTime:e.startTime, endTime:e.endTime, venue:e.venue, slots:eventSlots(e, bookings) })) });
  } catch (e) { console.error('publicEvents:', e); return json({ error: explain(e) }, 500); }
}
async function createPublicBooking(req) {
  if (req.method !== 'POST') return json({ error: 'Metode tidak didukung.' }, 405);
  let b; try { b = await req.json(); } catch { return json({ error: 'Data booking tidak terbaca.' }, 400); }
  // Honeypot sederhana untuk mengurangi spam bot.
  if (b.website) return json({ ok: true });
  const type = b.type === 'private' ? 'private' : b.type === 'event' ? 'event' : '';
  const clientName = safeText(b.clientName, 80), instagram = safeText(b.instagram, 50).replace(/^@/, '');
  const cosplay = safeText(b.cosplay, 140), participants = safeText(b.participants, 40);
  if (!type || !clientName || !instagram || !cosplay || !participants || !b.agreed) return json({ error: 'Lengkapi data wajib dan persetujuan T&C.' }, 400);
  const record = { id: ticketId(type === 'event' ? 'E' : 'P'), type, clientName, instagram, cosplay, participants, notes: safeText(b.notes, 600), status: 'pending_review', paymentStatus: 'unpaid', createdAt: new Date().toISOString() };
  try {
    if (type === 'event') {
      const eventId = safeText(b.eventId, 80), startTime = safeText(b.startTime, 5);
      const [events, bookings] = await Promise.all([getEvents(), getBookings()]);
      const ev = events.find(x => x.id === eventId && x.active);
      if (!ev) return json({ error: 'Event tidak ditemukan atau sudah ditutup.' }, 404);
      const slot = eventSlots(ev, bookings).find(x => x.startTime === startTime);
      if (!slot || slot.status !== 'available') return json({ error: 'Slot baru saja diambil. Silakan pilih jam lain.' }, 409);
      Object.assign(record, { eventId, eventName: ev.name, date: ev.date, startTime, endTime: slot.endTime, venue: ev.venue });
    } else {
      const date = safeText(b.date, 10), startTime = safeText(b.startTime, 5), duration = Number(b.duration);
      const mins = timeMinutes(startTime);
      if (!isoDate(date) || mins < 0 || mins + duration > 1440 || ![30,60,90,120,150,180,240].includes(duration)) return json({ error: 'Tanggal, jam, atau durasi Private Session tidak valid.' }, 400);
      Object.assign(record, { date, startTime, endTime: String(Math.floor((mins+duration)/60)).padStart(2,'0')+':'+String((mins+duration)%60).padStart(2,'0'), duration, venue: safeText(b.venue, 180), venueStatus: safeText(b.venueStatus, 40) });
    }
    await bookingStore().setJSON('bookings/' + record.id + '.json', record);
    return json({ ok: true, ticket: { id: record.id, type: record.type, date: record.date, startTime: record.startTime, endTime: record.endTime, status: record.status } }, 201);
  } catch (e) { console.error('create booking:', e); return json({ error: explain(e) }, 500); }
}

/* ---------- Pintu masuk ---------- */
export default async (req) => {
  const { pathname } = new URL(req.url);
  if (pathname === '/api/content') return content(req);
  if (pathname === '/api/events') return publicEvents(req);
  if (pathname === '/api/booking') return createPublicBooking(req);
  if (pathname === '/api/admin') return admin(req);
  const m = IMG_URL.exec(pathname);
  if (m) return image(m[1]);
  return json({ error: 'Tidak ditemukan.' }, 404);
};
