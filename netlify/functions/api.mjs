// Satu-satunya "backend" website: isi web, login admin, unggah foto, dan penyaji foto.
// Tidak perlu diubah.
import { getStore } from '@netlify/blobs';
import { createHash, timingSafeEqual, randomBytes, randomUUID } from 'node:crypto';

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
const money = (v) => { const n = Math.round(Number(v)); return n > 0 && n < 1e8 ? n : 0; };
const digits = (s) => Number(String(s || '').replace(/\D/g, '')) || 0;
const rp = (n) => 'Rp ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const pidOf = (v, name) => ident(v, '') || createHash('sha1').update(String(name)).digest('hex').slice(0, 8);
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
          .map((p) => {
            const name = str(p && p.name, 60).trim();
            const base = money(p && p.base) || digits(p && p.price);
            let disc = money(p && p.disc); if (disc >= base) disc = 0;
            return { id: pidOf(p && p.id, name), name, price: base ? rp(base) : str(p && p.price, 40).trim(), desc: str(p && p.desc, 500).trim(), img: link(p && p.img), base, disc };
          })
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
    loyalty: { freeId: ident(i.loyalty && i.loyalty.freeId, '') },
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


/* ---------- Jadwal booking ---------- */
const SCHED = 'schedule.json';
const DEFAULT_EMAIL = 'japjapan2@gmail.com';
const hhmm = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? String(v) : '');
const ymd = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : '');
const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
const clk = (n) => String(Math.floor(n / 60) % 24).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
const durOf = (v) => { const n = Math.round(Number(v)); return n >= 15 && n <= 720 ? n : 60; };
const wib = (offsetDays = 0) => new Date(Date.now() + 7 * 3600e3 + offsetDays * 864e5).toISOString().slice(0, 10);

function cleanBooking(b) {
  b = b && typeof b === 'object' ? b : {};
  return {
    id: str(b.id, 40) || rid(),
    type: ['private', 'event', 'block'].includes(b.type) ? b.type : 'private',
    date: ymd(b.date), start: hhmm(b.start), dur: durOf(b.dur),
    name: str(b.name, 80).trim(), cosplay: str(b.cosplay, 120).trim(), people: str(b.people, 40).trim(),
    venue: str(b.venue, 120).trim(), note: str(b.note, 400).trim(),
    eventId: str(b.eventId, 40), ticket: str(b.ticket, 20).trim(),
    status: ['done', 'cancelled'].includes(b.status) ? b.status : 'booked',
    stampAwarded: b.stampAwarded === true, rewardCard: CARDID.test(String(b.rewardCard || '')) ? String(b.rewardCard) : '', couponCode: str(b.couponCode, 40), couponIssuedByBooking: b.couponIssuedByBooking === true,
    pk: ident(b.pk, ''), pkg: str(b.pkg, 60).trim(), price: money(b.price),
    card: CARDID.test(String(b.card)) ? String(b.card) : '', reward: [5, 10].includes(Number(b.reward)) ? Number(b.reward) : 0,
    customer_id: /^[a-f0-9-]{36}$/i.test(String(b.customer_id || '')) ? String(b.customer_id) : '',
  };
}
function genSlots(from, to, dur) {
  const out = [];
  if (!from || !to) return out;
  for (let t = mins(from); t + dur <= mins(to) && out.length < 60; t += dur) out.push(clk(t));
  return out;
}
function cleanEvent(e) {
  e = e && typeof e === 'object' ? e : {};
  const dur = 30, from = hhmm(e.from), to = hhmm(e.to);
  const oldSlots = [...new Set(arr(e.slots, 60).map(hhmm).filter(Boolean))].sort();
  const slots = from && to && mins(to) > mins(from) ? genSlots(from, to, dur)
    : oldSlots.length ? genSlots(oldSlots[0], clk(mins(oldSlots[oldSlots.length - 1]) + dur), dur) : [];
  return {
    id: str(e.id, 40) || rid(), title: str(e.title, 80).trim(), date: ymd(e.date), dur, from, to, slots,
    venue: str(e.venue, 120).trim(), note: str(e.note, 300).trim(),
    poster: /^\/api\/poster\/[A-Za-z0-9._-]+\.jpg$/.test(String(e.poster)) ? e.poster : '',
  };
}
async function readSched(strict) {
  let d = null;
  try { d = await store().get(SCHED, { type: 'json' }); } catch (e) { if (strict) throw e; }
  d = d && typeof d === 'object' ? d : {};
  const st = d.settings && typeof d.settings === 'object' ? d.settings : {};
  return {
    bookings: arr(d.bookings, 3000).map(cleanBooking).filter((b) => b.date && b.start),
    events: arr(d.events, 100).map(cleanEvent).filter((e) => e.title && e.date),
    settings: {
      email: typeof st.email === 'string' ? st.email.slice(0, 120) : DEFAULT_EMAIL,
      logo: /^\/api\/logo\.png\?v=\d+$/.test(String(st.logo)) ? st.logo : '',
    },
  };
}
const writeSched = (s) => store().setJSON(SCHED, s);
function clash(list, b) {
  if (b.status === 'done') return null;
  const s = mins(b.start), e = s + b.dur;
  return list.find((o) => o.id !== b.id && o.status === 'booked' && o.date === b.date && s < mins(o.start) + o.dur && mins(o.start) < e) || null;
}
const byTime = (a, b) => (a.date + a.start < b.date + b.start ? -1 : 1);

/* ---------- Kartu stamp ---------- */
const CARDID = /^[A-Z0-9]{10}$/;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCardId = () => Array.from(randomBytes(10), (x) => ABC[x % 32]).join('');
const baseOf = (p) => p.base || digits(p.price);
const effOf = (p) => { const b = baseOf(p); return p.disc > 0 && p.disc < b ? p.disc : b; };
async function pkgInfo() {
  let ct; try { ct = sanitize(await readContent()); } catch (e) { ct = sanitize(null); }
  const free = ct.packages.find((p) => p.id === ct.loyalty.freeId) || null;
  const top = ct.packages.slice().sort((x, y) => baseOf(y) - baseOf(x))[0] || null;
  return { ct, free, top };
}
async function getCard(id) {
  if (!CARDID.test(String(id))) return null;
  try { const c = await store().get('card/' + id + '.json', { type: 'json' }); return c && typeof c === 'object' ? c : null; } catch (e) { return null; }
}
const putCard = (c) => store().setJSON('card/' + c.id + '.json', c);
async function resolveCard(id) {
  let c = await getCard(id);
  for (let n = 0; c && c.next && n < 5; n++) { const nx = await getCard(c.next); if (!nx) break; c = nx; }
  return c;
}
const blankCard = () => ({ id: newCardId(), stamps: 0, claimed: {}, tickets: [], created: Date.now() });
const slotsN = (sc, b) => { const ev = sc.events.find((e) => e.id === b.eventId); return b.type === 'event' && ev && ev.dur ? Math.max(1, Math.round(b.dur / ev.dur)) : 1; };
function priceFor(b, info, card, n) {
  let pk = info.ct.packages.find((p) => p.id === b.pk) || null;
  let rw = b.reward;
  if (rw && !(card && card.stamps >= rw && !card.claimed[rw])) rw = 0;
  if (rw === 5 && info.free) pk = info.free; else if (rw === 10 && info.top) pk = info.top;
  if (!pk) return { pkg: b.pkg, price: b.price, reward: 0 };
  const u = effOf(pk);
  return { pkg: pk.name, price: Math.max(0, u * n - (rw ? u : 0)), reward: rw };
}
async function applyStamp(b, add, list) {
  if (!add) {
    const c = b.card ? await getCard(b.card) : null;
    if (!c) return null;
    if (c.tickets.includes(b.id)) {
      c.tickets = c.tickets.filter((x) => x !== b.id); c.stamps = Math.max(0, c.stamps - 1);
      for (const k of Object.keys(c.claimed)) if (c.claimed[k] === b.id) delete c.claimed[k];
      await putCard(c);
    }
    if (b.rewardCard && b.rewardCard !== b.card) {
      const rc = await getCard(b.rewardCard);
      if (rc) { for (const k of Object.keys(rc.claimed)) if (rc.claimed[k] === b.id) delete rc.claimed[k]; await putCard(rc); }
    }
    return { id: c.id, stamps: c.stamps };
  }
  let c = b.card ? await resolveCard(b.card) : null;
  // Identitas reward hanya berasal dari customer_id / kartu yang terhubung.
  // Nama pemesan dan nama karakter cosplay tidak pernah dipakai untuk menggabungkan kartu.
  if (!c) c = blankCard();
  const had = c.tickets.includes(b.id);
  if (b.reward && !had && c.stamps >= b.reward && !c.claimed[b.reward]) { c.claimed[b.reward] = b.id; b.rewardCard = c.id; }
  if (!had && c.stamps >= 10 && c.claimed[10]) { const nc = blankCard(); c.next = nc.id; await putCard(c); c = nc; }
  if (!c.tickets.includes(b.id)) { c.tickets.push(b.id); c.stamps = Math.min(10, c.stamps + 1); }
  b.card = c.id; await putCard(c);
  return { id: c.id, stamps: c.stamps };
}
/* ---------- Identitas pelanggan, kupon, panduan, dan aktivitas ---------- */
const CUSTOMER_TOKEN = /^[A-Za-z0-9_-]{40,100}$/;
const tokenHash = (token) => createHash('sha256').update(String(token)).digest('hex');
function customerCookie(req) { const m = /(?:^|;\s*)kf_customer=([A-Za-z0-9_-]{40,100})(?:;|$)/.exec(req.headers.get('cookie') || ''); return m ? m[1] : ''; }
const customerKey = (id) => 'customer/' + id + '.json';
async function getCustomerByToken(token) {
  if (!CUSTOMER_TOKEN.test(String(token || ''))) return null;
  const st = store(), id = await st.get('customer-token/' + tokenHash(token));
  if (!id || !/^[a-f0-9-]{36}$/i.test(id)) return null;
  const c = await st.get(customerKey(id), { type: 'json' });
  return c && typeof c === 'object' ? c : null;
}
async function createCoupon(customerId) {
  for (let i = 0; i < 8; i++) {
    const code = 'KF-' + randomBytes(5).toString('hex').toUpperCase();
    const reserved = await store().set('coupon-code/' + code, customerId, { onlyIfNew: true });
    if (reserved.modified) return { code, used: false, revoked: false, created: Date.now(), booking_id: '' };
  }
  throw new Error('Kode kupon belum bisa dibuat. Coba lagi.');
}
async function initCustomer() {
  const token = randomBytes(36).toString('base64url');
  const id = randomUUID();
  const card = blankCard();
  const c = { customer_id: id, card: card.id, coupon: null, created: Date.now(), tutorialDone: false, lastActive: Date.now(), device: 'unknown' };
  const st = store();
  await st.setJSON(customerKey(id), c, { onlyIfNew: true });
  await putCard({ ...card, customer_id: id });
  await st.set('customer-token/' + tokenHash(token), id, { onlyIfNew: true });
  return { token, customer: { customer_id: id, card: card.id, coupon: c.coupon, stamps: 0, tutorialDone: false } };
}
function deviceType(ua) {
  ua = String(ua || '');
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua)) return 'tablet';
  if (/Mobi|Android|iPhone|iPod/i.test(ua)) return 'smartphone';
  return 'desktop';
}
async function customerApi(req) {
  if (req.method !== 'POST') return json({ error: 'Metode tidak didukung.' }, 405);
  let body = {}; try { body = await req.json(); } catch (e) { return json({ error: 'Permintaan tidak terbaca.' }, 400); }
  try {
    if (body.action === 'init') {
      let token = customerCookie(req), c = await getCustomerByToken(token);
      if (!c) { const created = await initCustomer(); const ua = deviceType(req.headers.get('user-agent')); await store().setJSON('activity/' + created.customer.customer_id + '.json', { customer_id: created.customer.customer_id, device: ua, lastActive: Date.now(), tutorialDone: false }); const response = json({ ok: true, customer: Object.assign({}, created.customer, { device: ua }) }); response.headers.append('Set-Cookie', 'kf_customer=' + created.token + '; Path=/; Max-Age=31536000; HttpOnly' + (new URL(req.url).protocol === 'https:' ? '; Secure' : '') + '; SameSite=Strict'); return response; }
      c.lastActive = Date.now(); c.device = deviceType(req.headers.get('user-agent'));
      await store().setJSON(customerKey(c.customer_id), c);
      await store().setJSON('activity/' + c.customer_id + '.json', { customer_id: c.customer_id, device: c.device, lastActive: c.lastActive, tutorialDone: !!c.tutorialDone });
      const cardData = await resolveCard(c.card);
      return json({ ok: true, customer: { customer_id: c.customer_id, card: cardData ? cardData.id : c.card, coupon: c.coupon, stamps: cardData ? cardData.stamps : 0, tutorialDone: !!c.tutorialDone } });
    }
    const c = await getCustomerByToken(customerCookie(req));
    if (!c) return json({ error: 'Sesi pelanggan tidak valid.' }, 401);
    c.lastActive = Date.now(); c.device = deviceType(req.headers.get('user-agent'));
    if (body.action === 'activity') {
      if (body.event === 'tutorial_done') c.tutorialDone = true;
      await store().setJSON(customerKey(c.customer_id), c);
      await store().setJSON('activity/' + c.customer_id + '.json', { customer_id: c.customer_id, device: c.device, lastActive: c.lastActive, tutorialDone: !!c.tutorialDone });
      return json({ ok: true, tutorialDone: !!c.tutorialDone });
    }
    if (body.action === 'link_card') {
      let cardId = String(body.card || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!CARDID.test(cardId) && body.ticket) {
        const ticket = str(body.ticket, 20).trim().toUpperCase();
        const booking = (await readSched(false)).bookings.find((x) => x.ticket === ticket);
        if (booking && booking.status === 'done') cardId = booking.card || '';
      }
      const card = await resolveCard(cardId);
      if (!card) return json({ error: 'Kartu lama tidak ditemukan. Pastikan kode atau tiket benar.' }, 404);
      if (card.customer_id && card.customer_id !== c.customer_id) return json({ error: 'Kartu ini sudah terhubung dengan pelanggan lain.' }, 409);
      const old = await getCard(c.card);
      if (old && old.id !== card.id && old.stamps === 0 && !(old.tickets || []).length) await store().delete('card/' + old.id + '.json');
      card.customer_id = c.customer_id; await putCard(card); c.card = card.id;
      await store().setJSON(customerKey(c.customer_id), c);
      return json({ ok: true, customer: { customer_id: c.customer_id, card: card.id, stamps: card.stamps, coupon: c.coupon, tutorialDone: !!c.tutorialDone } });
    }
    if (body.action === 'profile') {
      const card = await resolveCard(c.card);
      return json({ ok: true, customer: { customer_id: c.customer_id, coupon: c.coupon, card: card ? card.id : c.card, stamps: card ? card.stamps : 0, tutorialDone: !!c.tutorialDone } });
    }
    return json({ error: 'Aksi tidak dikenali.' }, 400);
  } catch (e) { console.error('customer gagal:', e && e.message); return json({ error: explain(e) }, 500); }
}
const DEFAULT_GUIDE = [
  { id: 'about', title: 'Apa itu Kameko Foxie?', body: 'Kameko Foxie adalah layanan fotografi cosplay. Pilih sesi, tentukan jadwal, lalu isi detail booking.', image: '' },
  { id: 'booking', title: 'Cara melakukan booking', body: 'Pilih tanggal dan jam yang tersedia, isi nama, karakter, paket, lalu setujui aturan sebelum membuat tiket.', image: '' },
  { id: 'session', title: 'Private Session & Event Session', body: 'Private Session mengikuti jadwal privat yang dibuka. Event Session menggunakan slot acara berdurasi 30 menit.', image: '' },
  { id: 'coupon', title: 'Apa itu kupon?', body: 'Kupon memiliki kode unik milik pelanggan. Simpan kode dan gunakan sesuai ketentuan promo yang berlaku.', image: '' },
  { id: 'stamp', title: 'Apa itu stamp?', body: 'Setiap booking yang berhasil langsung mendapat satu stamp agar bisa langsung disimpan sebagai bukti. Jika jadwal dibatalkan admin, stamp dari booking tersebut akan ditarik kembali.', image: '' },
  { id: 'redeem', title: 'Cara menggunakan kupon', body: 'Sampaikan kode kupon kepada admin saat menghubungi Kameko Foxie. Admin akan memeriksa status dan ketentuannya.', image: '' },
  { id: 'proof', title: 'Bukti booking dan kupon', body: 'Unduh tiket dan kupon setelah booking, lalu simpan di perangkatmu sebagai bukti cadangan.', image: '' },
  { id: 'important', title: 'Informasi penting', body: 'Booking baru tercatat setelah server mengonfirmasi. Periksa kembali tanggal, jam, dan detail sebelum mengirim.', image: '' },
];
async function guideApi(req) {
  if (req.method !== 'GET') return json({ error: 'Metode tidak didukung.' }, 405);
  const guide = await store().get('guide.json', { type: 'json' });
  return json({ ok: true, guide: Array.isArray(guide) ? guide : DEFAULT_GUIDE });
}
async function acquireDateLock() {
  // Satu lock global melindungi dokumen jadwal utuh dari lost update antar tanggal.
  const key = 'booking-lock/schedule', token = randomBytes(16).toString('hex'), value = { token, created: Date.now() };
  const st = store(), first = await st.setJSON(key, value, { onlyIfNew: true });
  if (first.modified) return { key, token };
  // Pulihkan lock yang tertinggal karena function mati sebelum finally berjalan.
  const old = await st.getWithMetadata(key, { type: 'json' });
  if (old && old.data && Date.now() - Number(old.data.created || 0) > 10 * 60 * 1000) {
    const swapped = await st.setJSON(key, value, { onlyIfMatch: old.etag });
    if (swapped.modified) return { key, token };
  }
  return null;
}
async function releaseDateLock(lock) {
  if (!lock) return;
  try { const current = await store().get(lock.key, { type: 'json' }); if (current && current.token === lock.token) await store().delete(lock.key); } catch (e) {}
}

/* POST /api/card : cek kartu stamp (pakai kode kartu atau no. tiket) */
async function cardApi(req) {
  if (req.method !== 'POST') return json({ error: 'Metode tidak didukung.' }, 405);
  let body = {};
  try { body = await req.json(); } catch (e) { return json({ error: 'Permintaan tidak terbaca.' }, 400); }
  let c = null;
  const id = String(body.card || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (id) c = await resolveCard(id);
  else if (body.ticket) {
    const t = str(body.ticket, 20).trim().toUpperCase();
    const b = (await readSched(false)).bookings.find((x) => String(x.ticket).toUpperCase() === t);
    if (!b) return json({ error: 'Nomor tiket tidak ditemukan.' }, 404);
    if (!['booked', 'done'].includes(b.status) || !b.card || !b.stampAwarded) return json({ error: 'Stamp dari tiket ini tidak tersedia. Jika booking dibatalkan, stamp ikut ditarik kembali.' }, 404);
    c = await resolveCard(b.card);
  }
  if (!c) return json({ error: 'Kartu tidak ditemukan.' }, 404);
  const info = await pkgInfo();
  return json({ ok: true, card: { id: c.id, stamps: c.stamps, claimed: { 5: !!c.claimed[5], 10: !!c.claimed[10] } }, info: { free: info.free ? info.free.name : '', top: info.top ? info.top.name : '' } });
}

/* GET /api/schedule : jadwal untuk halaman publik (TANPA nama pemesan) */
async function schedule(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'Metode tidak didukung.' }, 405);
  const s = await readSched(false), today = wib(), week = wib(-7);
  return json({
    booked: s.bookings.filter((b) => b.status === 'booked' && b.date >= today).sort(byTime)
      .map((b) => ({ date: b.date, start: b.start, end: clk(mins(b.start) + b.dur), type: b.type === 'block' ? 'block' : 'booked', eventId: b.eventId })),
    recent: s.bookings.filter((b) => b.status === 'done' && b.date >= week && b.type !== 'block').sort(byTime).map((b) => ({ date: b.date, start: b.start })),
    events: s.events.filter((e) => e.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1)),
    settings: s.settings,
  }, 200, {
    'Cache-Control': 'public, max-age=0, must-revalidate',
    'Netlify-CDN-Cache-Control': 'public, s-maxage=10, stale-while-revalidate=30',
  });
}

const POSTER_URL = /^\/api\/poster\/([A-Za-z0-9._-]+\.jpg)$/;
async function posterFile(name) {
  let ab = null;
  try { ab = await store().get('poster/' + name, { type: 'arrayBuffer' }); } catch (e) {}
  if (!ab) return new Response('Poster tidak ditemukan', { status: 404 });
  return new Response(ab, { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'Netlify-CDN-Cache-Control': 'public, s-maxage=31536000' } });
}

async function logoFile() {
  let ab = null;
  try { ab = await store().get('logo.png', { type: 'arrayBuffer' }); } catch (e) {}
  if (!ab) return new Response('Logo tidak ditemukan', { status: 404 });
  return new Response(ab, { status: 200, headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable', 'Netlify-CDN-Cache-Control': 'public, s-maxage=31536000' } });
}


/* POST /api/booking : tiket dari client, dikirim otomatis ke email admin lewat Resend */
const envKey = (k) => (globalThis.Netlify && Netlify.env && Netlify.env.get(k)) || process.env[k];
async function booking(req) {
  if (req.method !== 'POST') return json({ error: 'Metode tidak didukung.' }, 405);
  let body = {}; try { body = await req.json(); } catch (e) { return json({ error: 'Permintaan tidak terbaca.' }, 400); }
  const m = /^KF1\.([A-Za-z0-9_-]{8,3000})$/.exec(String((body && body.code) || ''));
  if (!m) return json({ error: 'Kode tiket tidak valid.' }, 400);
  let o = null; try { o = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8')); } catch (e) {}
  if (!o || typeof o !== 'object') return json({ error: 'Kode tiket tidak valid.' }, 400);
  const customer = await getCustomerByToken(customerCookie(req));
  if (!customer) return json({ error: 'Sesi pelanggan tidak valid. Muat ulang halaman lalu coba lagi.' }, 401);
  const b = cleanBooking({ id: o.i, type: o.t, date: o.d, start: o.s, dur: o.u, name: o.n, cosplay: o.c, people: o.p, venue: o.v, note: o.x, ticket: o.i, eventId: o.e, pk: o.k, card: customer.card, customer_id: customer.customer_id, reward: o.rw });
  if (b.type === 'block' || !b.date || !b.start || !b.name) return json({ error: 'Data tiket belum lengkap.' }, 400);
  if (b.date < wib() || (b.date === wib() && mins(b.start) <= (() => { const d = new Date(Date.now() + 7 * 3600e3); return d.getUTCHours() * 60 + d.getUTCMinutes(); })())) return json({ error: 'Tanggal atau jam booking sudah lewat.' }, 409);
  const lock = await acquireDateLock();
  if (!lock) return json({ error: 'Jadwal sedang diproses pelanggan lain. Tunggu sebentar lalu coba lagi.' }, 409);
  let sc, pr;
  try {
    sc = await readSched(true);
    if (b.type === 'event') {
      const ev = sc.events.find((x) => x.id === b.eventId && x.date === b.date);
      if (!ev || ev.dur !== 30 || !ev.slots.includes(b.start) || b.dur < 30 || b.dur % 30 !== 0) return json({ error: 'Slot Event Session tidak valid. Pilih slot 30 menit yang tersedia.' }, 409);
      const selected = ev.slots.indexOf(b.start);
      for (let i = 0; i < b.dur / 30; i++) if (!ev.slots[selected + i]) return json({ error: 'Jumlah slot yang dipilih melebihi jadwal event.' }, 409);
    }
    if (sc.bookings.some((x) => x.ticket === b.ticket)) return json({ error: 'Tiket ini sudah pernah dikirim.', code: 'duplicate' }, 409);
    if (clash(sc.bookings, { ...b, id: 'new' })) return json({ error: 'Jam itu sudah terisi.', code: 'taken' }, 409);
    const st = store();
    const customerRecord = await st.get(customerKey(customer.customer_id), { type: 'json' }) || customer;
    if (!customerRecord.coupon || customerRecord.coupon.revoked) customerRecord.coupon = await createCoupon(customer.customer_id);
    if (!customerRecord.coupon.booking_id) customerRecord.coupon.booking_id = b.id;
    b.couponCode = customerRecord.coupon.code;
    b.couponIssuedByBooking = customerRecord.coupon.booking_id === b.id;
    const cardNow = await resolveCard(customerRecord.card || customer.card);
    pr = priceFor(b, await pkgInfo(), cardNow, slotsN(sc, b));
    b.pkg = pr.pkg; b.price = pr.price; b.reward = pr.reward;
    const stamp = await applyStamp(b, true, sc.bookings);
    b.stampAwarded = !!stamp;
    if (b.card) customerRecord.card = b.card;
    customerRecord.lastActive = Date.now();
    try {
      await st.setJSON(customerKey(customer.customer_id), customerRecord);
      sc.bookings.push(b);
      await writeSched(sc);
    } catch (e) {
      if (b.stampAwarded) await applyStamp(b, false, sc.bookings).catch(() => {});
      if (b.couponIssuedByBooking && customerRecord.coupon) { customerRecord.coupon.revoked = true; customerRecord.coupon.revokedAt = Date.now(); await st.setJSON(customerKey(customer.customer_id), customerRecord).catch(() => {}); }
      throw e;
    }
  } finally { await releaseDateLock(lock); }
  const key = envKey('RESEND_API_KEY');
  const text = ['Tiket booking baru', '', 'No. tiket: ' + b.ticket, 'Jenis: ' + b.type, 'Tanggal: ' + b.date, 'Jam: ' + b.start + ' - ' + clk(mins(b.start) + b.dur) + ' WIB',
    'Nama: ' + b.name, 'Cosplay: ' + b.cosplay, 'Jumlah: ' + b.people, 'Venue: ' + b.venue, 'Catatan: ' + b.note, 'Paket: ' + (pr.pkg || '-'), 'Harga: ' + (pr.price ? rp(pr.price) : pr.reward ? 'GRATIS (hadiah kartu ' + pr.reward + ' stamp)' : '-'), 'Customer ID: ' + customer.customer_id, 'Kupon: ' + (b.couponCode || customer.coupon.code), 'Kartu stamp: ' + b.card + (b.stampAwarded ? ' (stamp langsung masuk)' : '')].join('\n');
  let mailSent = false;
  if (key && sc.settings.email) {
    try {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'Kameko Foxie <onboarding@resend.dev>', to: [sc.settings.email], subject: 'Tiket Booking ' + b.ticket + ' - ' + b.name, text }) });
      mailSent = r.ok;
      if (!r.ok) console.error('resend gagal:', r.status, (await r.text()).slice(0, 300));
    } catch (e) { console.error('resend error:', e && e.message); }
  }
  const latestCustomer = await store().get(customerKey(customer.customer_id), { type: 'json' }) || customer;
  const latestCard = await resolveCard(latestCustomer.card);
  return json({ ok: true, saved: true, mailSent, booking: { id: b.id, ticket: b.ticket, date: b.date, start: b.start, dur: b.dur, type: b.type }, customer: { customer_id: customer.customer_id, coupon: latestCustomer.coupon, card: latestCustomer.card, stamps: latestCard ? latestCard.stamps : 0 } });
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

      case 'customer_load': {
        const st = store(), out = [];
        const listed = await st.list({ prefix: 'customer/' });
        for (const item of listed.blobs || []) { const c = await st.get(item.key, { type: 'json' }); if (c) { const cd = await resolveCard(c.card); out.push({ customer_id: c.customer_id, card: cd ? cd.id : c.card, stamps: cd ? cd.stamps : 0, coupon: c.coupon, created: c.created, lastActive: c.lastActive, device: c.device, tutorialDone: !!c.tutorialDone }); } }
        return json({ ok: true, customers: out.sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0)) });
      }
      case 'coupon_status': {
        const id = str(body.customer_id, 50);
        if (!/^[a-f0-9-]{36}$/i.test(id)) return json({ error: 'Customer ID tidak valid.' }, 400);
        const c = await store().get(customerKey(id), { type: 'json' });
        if (!c || !c.coupon) return json({ error: 'Pelanggan tidak ditemukan.' }, 404);
        if (c.coupon.revoked) return json({ error: 'Kupon ini sudah hangus karena booking dibatalkan.' }, 409);
        c.coupon.used = body.used === true;
        c.coupon.usedAt = c.coupon.used ? Date.now() : 0;
        await store().setJSON(customerKey(id), c);
        return json({ ok: true, coupon: c.coupon });
      }
      case 'guide_load': {
        const guide = await store().get('guide.json', { type: 'json' });
        return json({ ok: true, guide: Array.isArray(guide) ? guide : DEFAULT_GUIDE });
      }
      case 'guide_save': {
        const guide = arr(body.guide, 40).map((x, i) => ({ id: str(x && x.id, 40) || 'guide-' + i, title: str(x && x.title, 100).trim(), body: str(x && x.body, 2000).trim(), image: link(x && x.image) })).filter((x) => x.title && x.body);
        await store().setJSON('guide.json', guide);
        return json({ ok: true, guide });
      }
      case 'activity_load': {
        const st = store(), listed = await st.list({ prefix: 'activity/' }), out = [];
        for (const item of listed.blobs || []) { const a = await st.get(item.key, { type: 'json' }); if (a) out.push(a); }
        return json({ ok: true, activity: out.sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0)) });
      }
      case 'sched_load':
        return json({ ok: true, ...(await readSched(true)) });

      case 'sched_save': {
        const b = cleanBooking(body.booking);
        if (!b.date || !b.start) return json({ error: 'Tanggal dan jam wajib diisi.' }, 400);
        const lock = await acquireDateLock();
        if (!lock) return json({ error: 'Jadwal sedang diproses. Coba lagi sebentar.' }, 409);
        try {
          const s = await readSched(true);
          if (b.type === 'event') {
            const ev = s.events.find((x) => x.id === b.eventId && x.date === b.date);
            if (!ev || ev.dur !== 30 || !ev.slots.includes(b.start) || b.dur < 30 || b.dur % 30 !== 0) return json({ error: 'Event Session harus memakai slot 30 menit yang valid.' }, 409);
          }
          if (b.ticket && s.bookings.some((o) => o.ticket === b.ticket && o.id !== b.id)) return json({ error: 'Tiket ' + b.ticket + ' sudah pernah diinput.' }, 409);
          const o = clash(s.bookings, b);
          if (o) return json({ error: 'Bentrok dengan ' + (o.name || 'jadwal lain') + ' (' + o.start + ' - ' + clk(mins(o.start) + o.dur) + ').' }, 409);
          const i = s.bookings.findIndex((x) => x.id === b.id);
          if (i >= 0) {
            const old = s.bookings[i];
            b.customer_id = old.customer_id; b.card = old.card; b.stampAwarded = old.stampAwarded; b.rewardCard = old.rewardCard;
            b.couponCode = old.couponCode; b.couponIssuedByBooking = old.couponIssuedByBooking;
          }
          if (i < 0 && b.pk) { const cd = b.card ? await resolveCard(b.card) : null; const pr = priceFor(b, await pkgInfo(), cd, slotsN(s, b)); b.pkg = pr.pkg; b.price = pr.price; b.reward = pr.reward; }
          if (i >= 0) s.bookings[i] = b; else s.bookings.push(b);
          await writeSched(s);
          return json({ ok: true, bookings: s.bookings });
        } finally { await releaseDateLock(lock); }
      }

      case 'sched_status': {
        const lock = await acquireDateLock(); if (!lock) return json({ error: 'Jadwal sedang diproses. Coba lagi sebentar.' }, 409);
        try {
          const s = await readSched(true), b = s.bookings.find((x) => x.id === body.id);
          if (!b) return json({ error: 'Jadwal tidak ditemukan.' }, 404);
          const nextStatus = body.status === 'cancelled' ? 'cancelled' : body.status === 'done' ? 'done' : 'booked';
          const cardBefore = b.card ? await getCard(b.card) : null;
          const rewardCardBefore = b.rewardCard && b.rewardCard !== b.card ? await getCard(b.rewardCard) : null;
          const customerBefore = b.customer_id ? await store().get(customerKey(b.customer_id), { type: 'json' }) : null;
          let couponRevoked = false;
          if (b.status === 'cancelled' && nextStatus !== 'cancelled') return json({ error: 'Booking yang sudah dibatalkan tidak bisa diaktifkan kembali. Buat jadwal baru jika diperlukan.' }, 409);
          if (nextStatus === 'done' && b.type !== 'block' && !b.stampAwarded) {
            await applyStamp(b, true, s.bookings);
            b.stampAwarded = true;
            if (b.customer_id) { const cr = await store().get(customerKey(b.customer_id), { type: 'json' }); if (cr && b.card) { cr.card = b.card; await store().setJSON(customerKey(b.customer_id), cr); } }
          }
          if (nextStatus === 'cancelled' && b.status !== 'cancelled') {
            if (b.type !== 'block' && b.stampAwarded) {
              await applyStamp(b, false, s.bookings);
              b.stampAwarded = false;
            }
            if (b.customer_id && b.couponCode) {
              const customerRecord = await store().get(customerKey(b.customer_id), { type: 'json' });
              if (customerRecord && customerRecord.coupon && customerRecord.coupon.code === b.couponCode && !customerRecord.coupon.revoked) {
                customerRecord.coupon.revoked = true;
                customerRecord.coupon.revokedAt = Date.now();
                customerRecord.coupon.revokeReason = 'booking_cancelled';
                await store().setJSON(customerKey(b.customer_id), customerRecord);
                couponRevoked = true;
              }
            }
            b.cancelledAt = Date.now();
          }
          b.status = nextStatus;
          const o = nextStatus === 'booked' ? clash(s.bookings, b) : null;
          if (o) return json({ error: 'Tidak bisa dibuka lagi: bentrok dengan ' + (o.name || 'jadwal lain') + '.' }, 409);
          try { await writeSched(s); }
          catch (e) { if (cardBefore) await putCard(cardBefore).catch(() => {}); if (rewardCardBefore) await putCard(rewardCardBefore).catch(() => {}); if (customerBefore) await store().setJSON(customerKey(b.customer_id), customerBefore).catch(() => {}); throw e; }
          return json({ ok: true, bookings: s.bookings, stamp: b.card ? (await resolveCard(b.card) ? { id: b.card, stamps: (await resolveCard(b.card)).stamps } : null) : null, cancelled: nextStatus === 'cancelled', couponRevoked });
        } finally { await releaseDateLock(lock); }
      }

      case 'sched_delete': {
        const lock = await acquireDateLock(); if (!lock) return json({ error: 'Jadwal sedang diproses. Coba lagi sebentar.' }, 409);
        try { const s = await readSched(true); const target = s.bookings.find((x) => x.id === body.id); if (target && target.status === 'booked' && target.type !== 'block') return json({ error: 'Batalkan booking terlebih dahulu agar stamp dan kupon ikut diproses dengan benar.' }, 409); s.bookings = s.bookings.filter((x) => x.id !== body.id); await writeSched(s); return json({ ok: true, bookings: s.bookings }); }
        finally { await releaseDateLock(lock); }
      }

      case 'events_save': {
        const lock = await acquireDateLock(); if (!lock) return json({ error: 'Jadwal sedang diproses. Coba lagi sebentar.' }, 409);
        try { const s = await readSched(true); s.events = arr(body.events, 100).map(cleanEvent).filter((e) => e.title && e.date); await writeSched(s); return json({ ok: true, events: s.events }); }
        finally { await releaseDateLock(lock); }
      }

      case 'settings_save': {
        const email = str(body.email, 120).trim();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Format email belum benar.' }, 400);
        const lock = await acquireDateLock(); if (!lock) return json({ error: 'Jadwal sedang diproses. Coba lagi sebentar.' }, 409);
        try { const s = await readSched(true); s.settings.email = email; await writeSched(s); return json({ ok: true, settings: s.settings }); }
        finally { await releaseDateLock(lock); }
      }

      case 'logo_upload': {
        const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data || ''));
        if (!m) return json({ error: 'Format logo tidak dikenali (harus PNG).' }, 400);
        const buf = Buffer.from(m[1], 'base64');
        if (buf.length > 600 * 1024) return json({ error: 'Logo terlalu besar.' }, 413);
        if (!(buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)) return json({ error: 'Berkas bukan PNG yang valid.' }, 400);
        const lock = await acquireDateLock(); if (!lock) return json({ error: 'Jadwal sedang diproses. Coba lagi sebentar.' }, 409);
        try {
          const s = await readSched(true);
          await store().set('logo.png', buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
          s.settings.logo = '/api/logo.png?v=' + Date.now(); await writeSched(s);
          return json({ ok: true, settings: s.settings });
        } finally { await releaseDateLock(lock); }
      }

      case 'poster_upload': {
        const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data || ''));
        if (!m) return json({ error: 'Format poster tidak dikenali.' }, 400);
        const buf = Buffer.from(m[1], 'base64');
        if (buf.length > 1.5 * 1024 * 1024) return json({ error: 'Poster terlalu besar.' }, 413);
        if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return json({ error: 'Berkas bukan JPG yang valid.' }, 400);
        const name = Date.now() + '-' + rid() + '.jpg';
        await store().set('poster/' + name, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
        return json({ ok: true, url: '/api/poster/' + name });
      }

      case 'logo_delete': {
        const lock = await acquireDateLock(); if (!lock) return json({ error: 'Jadwal sedang diproses. Coba lagi sebentar.' }, 409);
        try { const s = await readSched(true); s.settings.logo = ''; await writeSched(s); try { await store().delete('logo.png'); } catch (e) {} return json({ ok: true, settings: s.settings }); }
        finally { await releaseDateLock(lock); }
      }

      default:
        return json({ error: 'Aksi tidak dikenali.' }, 400);
    }
  } catch (e) {
    console.error('admin gagal:', e);
    return json({ error: explain(e) }, 500);
  }
}

/* ---------- Pintu masuk ---------- */
export default async (req) => {
  const { pathname } = new URL(req.url);
  if (pathname === '/api/content') return content(req);
  if (pathname === '/api/admin') return admin(req);
  if (pathname === '/api/schedule') return schedule(req);
  if (pathname === '/api/booking') return booking(req);
  if (pathname === '/api/customer') return customerApi(req);
  if (pathname === '/api/guide') return guideApi(req);
  if (pathname === '/api/card') return cardApi(req);
  if (pathname === '/api/logo.png') return logoFile();
  const pm = POSTER_URL.exec(pathname);
  if (pm) return posterFile(pm[1]);
  const m = IMG_URL.exec(pathname);
  if (m) return image(m[1]);
  return json({ error: 'Tidak ditemukan.' }, 404);
};
