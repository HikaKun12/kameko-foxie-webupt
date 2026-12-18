from pathlib import Path
p=Path('/mnt/data/kameko-work/netlify/functions/api.mjs')
s=p.read_text()
insert='''
/* ---------- Booking & schedule ---------- */
const bookingStore = () => store();
const safeText = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const isoDate = (v) => /^\\d{4}-\\d{2}-\\d{2}$/.test(String(v || ''));
const timeMinutes = (v) => { const m = /^(\\d{2}):(\\d{2})$/.exec(String(v || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };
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
      if (!isoDate(date) || mins < 0 || ![30,60,90,120,150,180,240].includes(duration)) return json({ error: 'Tanggal, jam, atau durasi Private Session tidak valid.' }, 400);
      Object.assign(record, { date, startTime, endTime: String(Math.floor((mins+duration)/60)).padStart(2,'0')+':'+String((mins+duration)%60).padStart(2,'0'), duration, venue: safeText(b.venue, 180), venueStatus: safeText(b.venueStatus, 40) });
    }
    await bookingStore().setJSON('bookings/' + record.id + '.json', record);
    return json({ ok: true, ticket: { id: record.id, type: record.type, date: record.date, startTime: record.startTime, endTime: record.endTime, status: record.status } }, 201);
  } catch (e) { console.error('create booking:', e); return json({ error: explain(e) }, 500); }
}
'''
s=s.replace('/* ---------- Pintu masuk ---------- */', insert+'\n/* ---------- Pintu masuk ---------- */')
s=s.replace("  if (pathname === '/api/content') return content(req);", "  if (pathname === '/api/content') return content(req);\n  if (pathname === '/api/events') return publicEvents(req);\n  if (pathname === '/api/booking') return createPublicBooking(req);")
# Add admin actions before default
needle="      default:\n        return json({ error: 'Aksi tidak dikenali.' }, 400);"
replacement='''      case 'listBookings': {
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
        return json({ error: 'Aksi tidak dikenali.' }, 400);'''
if needle not in s: raise Exception('admin switch needle not found')
s=s.replace(needle,replacement)
p.write_text(s)
