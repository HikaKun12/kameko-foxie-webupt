/* Kode tiket + gambar tiket (dibuat di browser dengan canvas, tanpa AI) */
(function () {
  var KF = (window.KF = {});
  function b64(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
  KF.code = function (o) { return 'KF1.' + b64(JSON.stringify(o)); };
  KF.parse = function (t) {
    var m = /KF1\.([A-Za-z0-9_-]+)/.exec(t || '');
    if (!m) return null;
    try { var o = JSON.parse(unb64(m[1])); return o && typeof o === 'object' ? o : null; } catch (e) { return null; }
  };
  KF.rp = function (n) { return 'Rp ' + String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  KF.newId = function () { return 'KF-' + Math.random().toString(36).slice(2, 8).toUpperCase(); };
  KF.TYPE = { private: 'Private Session', event: 'Event Session', block: 'Diblokir' };
  KF.fmtDate = function (d, short) {
    var x = new Date(d + 'T00:00:00');
    if (isNaN(x)) return d;
    return x.toLocaleDateString('id-ID', short ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  };
  KF.end = function (s, dur) {
    var n = +s.slice(0, 2) * 60 + +s.slice(3) + (+dur || 60);
    return ('0' + (Math.floor(n / 60) % 24)).slice(-2) + ':' + ('0' + (n % 60)).slice(-2);
  };
  function rr(x, a, b, w, h, r) {
    x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r);
    x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
  }
  /* b: {id,type,date,start,dur,name,cosplay,people,venue,event}  o: {confirmed,ig,logo} */
  KF.draw = function (b, o) {
    o = o || {};
    var fonts = document.fonts && document.fonts.load
      ? Promise.all([document.fonts.load('28px "Dela Gothic One"'), document.fonts.load('800 20px "Plus Jakarta Sans"')]).catch(function () {})
      : Promise.resolve();
    var logo = o.logo ? new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = o.logo; }) : Promise.resolve(null);
    return Promise.all([fonts, logo]).then(function (r) {
      var im = r[1], W = 900, H = 660, S = 2, c = document.createElement('canvas');
      c.width = W * S; c.height = H * S;
      var x = c.getContext('2d'); x.scale(S, S);
      var INK = '#1B1534', FOX = '#FF6A2B', SUN = '#FFD23F', MUT = '#5B5478';
      var D = '"Dela Gothic One","Plus Jakarta Sans",sans-serif', P = '"Plus Jakarta Sans",system-ui,sans-serif';
      x.fillStyle = '#F4F1FF'; x.fillRect(0, 0, W, H);
      x.fillStyle = 'rgba(27,21,52,.10)';
      for (var yy = 10; yy < H; yy += 16) for (var xx = 10; xx < W; xx += 16) { x.beginPath(); x.arc(xx, yy, 1.4, 0, 6.3); x.fill(); }
      rr(x, 40, 40, W - 60, H - 60, 22); x.fillStyle = INK; x.fill();
      rr(x, 24, 24, W - 60, H - 60, 22); x.fillStyle = '#fff'; x.fill();
      x.save(); rr(x, 24, 24, W - 60, H - 60, 22); x.clip();
      x.fillStyle = FOX; x.fillRect(24, 24, W - 60, 112);
      x.fillStyle = SUN; x.fillRect(24, 136, W - 60, 8);
      x.restore();
      rr(x, 24, 24, W - 60, H - 60, 22); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
      var tx = 56;
      if (im) {
        var s = Math.min(76 / im.width, 76 / im.height), w = im.width * s, h = im.height * s;
        x.drawImage(im, 52, 42 + (76 - h) / 2, w, h); tx = 52 + w + 16;
      }
      x.fillStyle = INK; x.textBaseline = 'alphabetic';
      x.font = '34px ' + D; x.fillText('KAMEKO FOXIE', tx, 78);
      x.font = '800 18px ' + P; x.fillText(o.confirmed ? 'JADWAL SESI TERKONFIRMASI' : 'TIKET BOOKING', tx, 108);
      x.textAlign = 'right'; x.font = '800 20px ' + P; x.fillText(b.id || '', W - 56, 70);
      x.font = '700 13px ' + P; x.fillText('No. tiket', W - 56, 92); x.textAlign = 'left';
      function fit(t, maxW, size, wt) { var f = size; do { x.font = (wt || 800) + ' ' + f + 'px ' + P; f -= 1; } while (x.measureText(t).width > maxW && f > 12); }
      var dur = +b.dur || 60;
      var rows = [
        ['TANGGAL', KF.fmtDate(b.date)],
        ['JAM', b.start + ' - ' + KF.end(b.start, dur) + ' WIB (' + dur + ' menit' + (b.slots > 1 ? ', ' + b.slots + ' slot' : '') + ')'],
        ['JENIS', (KF.TYPE[b.type] || '') + (b.event ? ' · ' + b.event : '')],
        ['NAMA', b.name || '-'], ['COSPLAY', b.cosplay || '-'], ['JUMLAH', b.people || '-'], ['VENUE', b.venue || '-'], ['PAKET', b.pkg || '-'], ['HARGA', b.priceText || '-']
      ];
      var y = 190;
      rows.forEach(function (rw) {
        x.fillStyle = MUT; x.font = '800 13px ' + P; x.fillText(rw[0], 56, y - 6);
        x.fillStyle = INK; fit(rw[1], 470, 22); x.fillText(rw[1], 150, y);
        y += 44;
      });
      x.save(); x.translate(750, 330); x.rotate(-0.2);
      var st = o.confirmed ? 'TERKONFIRMASI' : 'MENUNGGU DP';
      x.font = '34px ' + D; var sw = x.measureText(st).width + 28;
      x.lineWidth = 5; x.strokeStyle = FOX; rr(x, -sw / 2, -34, sw, 60, 12); x.stroke();
      x.fillStyle = FOX; x.textAlign = 'center'; x.fillText(st, 0, 10); x.restore();
      x.setLineDash([8, 8]); x.lineWidth = 2; x.strokeStyle = MUT; x.beginPath(); x.moveTo(48, H - 92); x.lineTo(W - 72, H - 92); x.stroke(); x.setLineDash([]);
      x.fillStyle = INK; x.textAlign = 'center'; x.font = '700 15px ' + P;
      x.fillText(o.confirmed ? 'Simpan jadwal ini ya kak. Standby 10 menit sebelum sesi · @' + (o.ig || 'kameko_foxie')
        : 'Kirim tiket ini ke email, lalu tunggu info pembayaran di DM @' + (o.ig || 'kameko_foxie'), W / 2 - 18, H - 58);
      return c;
    });
  };
})();
