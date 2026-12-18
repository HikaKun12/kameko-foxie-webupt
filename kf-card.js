/* Kartu stamp, animasi cetak/cap, dan suara. Semua dibuat di browser (canvas + WebAudio), tanpa AI. */
(function () {
  var KF = window.KF;
  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var AC = null;
  function ac() { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; } return AC; }
  function noise(t, dur, freq, vol) {
    var a = ac(); if (!a) return;
    var n = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    var s = a.createBufferSource(); s.buffer = buf;
    var f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.1;
    var g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(a.destination); s.start(t);
  }
  function tone(t, f0, f1, dur, vol, type) {
    var a = ac(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  KF.fx = {
    print: function (ms) {
      var a = ac(); if (!a) return; var t = a.currentTime + 0.02, n = Math.max(2, Math.round(ms / 65));
      for (var i = 0; i < n; i++) noise(t + i * 0.065, 0.045, 1500 + (i % 4) * 350, 0.22);
      tone(t + n * 0.065 + 0.03, 1568, 1568, 0.18, 0.12, 'triangle');
    },
    stamp: function () { var a = ac(); if (!a) return; var t = a.currentTime + 0.01; tone(t, 150, 45, 0.22, 0.9, 'sine'); noise(t, 0.09, 600, 0.6); }
  };

  /* Kertas keluar dari "printer": geser turun patah-patah + suara cetak. paper = elemen .prt-paper */
  KF.printAnim = function (paper) {
    var ms = RM ? 0 : 2000;
    KF.fx.print(ms || 400);
    if (!ms || !paper.animate) return Promise.resolve();
    var h = paper.offsetHeight;
    var an = paper.animate([{ transform: 'translateY(-' + h + 'px)' }, { transform: 'translateY(0)' }], { duration: ms, easing: 'steps(28,end)', fill: 'backwards' });
    return an.finished.then(function () {}, function () {});
  };

  /* ---------- Gambar kartu ---------- */
  var CW = 900, CH = 640, CS = 2, R = 54;
  function slotXY(i) { return { x: 130 + (i % 5) * 160, y: 235 + Math.floor(i / 5) * 140 }; }
  KF.slotPos = function (i) { var p = slotXY(i); return { x: p.x / CW * 100, y: p.y / CH * 100 }; };
  function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function cut(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '\u2026' : s; }
  function fid(id) { return id.slice(0, 5) + '-' + id.slice(5); }
  KF.drawCard = function (card, info, o) {
    o = o || {}; info = info || {};
    var stamps = o.stamps != null ? o.stamps : card.stamps, cl = card.claimed || {};
    var fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('28px "Dela Gothic One"'), document.fonts.load('800 20px "Plus Jakarta Sans"')]).catch(function () {}) : Promise.resolve();
    var logo = o.logo ? new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = o.logo; }) : Promise.resolve(null);
    return Promise.all([fonts, logo]).then(function (r) {
      var im = r[1], c = document.createElement('canvas'); c.width = CW * CS; c.height = CH * CS;
      var x = c.getContext('2d'); x.scale(CS, CS);
      var INK = '#1B1534', FOX = '#FF6A2B', SUN = '#FFD23F', MUT = '#5B5478';
      var D = '"Dela Gothic One","Plus Jakarta Sans",sans-serif', P = '"Plus Jakarta Sans",system-ui,sans-serif';
      x.fillStyle = '#F4F1FF'; x.fillRect(0, 0, CW, CH);
      x.fillStyle = 'rgba(27,21,52,.10)';
      for (var yy = 10; yy < CH; yy += 16) for (var xx = 10; xx < CW; xx += 16) { x.beginPath(); x.arc(xx, yy, 1.4, 0, 6.3); x.fill(); }
      rr(x, 40, 40, CW - 60, CH - 60, 22); x.fillStyle = INK; x.fill();
      rr(x, 24, 24, CW - 60, CH - 60, 22); x.fillStyle = '#fff'; x.fill();
      x.save(); rr(x, 24, 24, CW - 60, CH - 60, 22); x.clip();
      x.fillStyle = FOX; x.fillRect(24, 24, CW - 60, 112); x.fillStyle = SUN; x.fillRect(24, 136, CW - 60, 8);
      x.restore();
      rr(x, 24, 24, CW - 60, CH - 60, 22); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
      var tx = 56;
      if (im) { var s = Math.min(76 / im.width, 76 / im.height), w = im.width * s, h = im.height * s; x.drawImage(im, 52, 42 + (76 - h) / 2, w, h); tx = 52 + w + 16; }
      x.fillStyle = INK; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
      x.font = '34px ' + D; x.fillText('KAMEKO FOXIE', tx, 78);
      x.font = '800 18px ' + P; x.fillText('KARTU STAMP', tx, 108);
      x.textAlign = 'right'; x.font = '34px ' + D; x.fillText(stamps + '/10', CW - 56, 82);
      x.font = '700 13px ' + P; x.fillText('stamp terkumpul', CW - 56, 106);
      for (var i = 0; i < 10; i++) {
        var p = slotXY(i), ms = i === 4 || i === 9, filled = i < stamps;
        x.save(); x.beginPath(); x.arc(p.x, p.y, R, 0, 6.3);
        x.fillStyle = filled ? '#FFF1E8' : (ms ? '#FFF8D6' : '#F4F1FF'); x.fill();
        x.lineWidth = 3; x.strokeStyle = ms ? '#E0A800' : MUT; x.setLineDash(filled ? [] : [7, 6]); x.stroke(); x.setLineDash([]);
        x.textAlign = 'center';
        if (!filled) {
          x.fillStyle = ms ? '#B88A00' : 'rgba(91,84,120,.55)'; x.font = '34px ' + D; x.fillText(String(i + 1), p.x, p.y + (ms ? 4 : 12));
          if (ms) { x.font = '800 13px ' + P; x.fillText(i === 4 ? 'GRATIS' : 'TUKAR', p.x, p.y + 26); }
        } else {
          x.translate(p.x, p.y); x.rotate(((i * 37) % 17 - 8) * 0.03 - 0.1);
          x.strokeStyle = FOX; x.fillStyle = FOX; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, R - 9, 0, 6.3); x.stroke();
          x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, R - 16, 0, 6.3); x.stroke();
          x.font = '28px ' + D; x.fillText('KF', 0, 6); x.font = '800 10px ' + P; x.fillText('FOXIE', 0, 24);
        }
        x.restore();
      }
      x.textAlign = 'left'; x.fillStyle = INK; x.font = '800 15px ' + P;
      x.fillText('Stamp ke-5: GRATIS ' + cut(info.free || 'paket pilihan admin', 30) + (cl[5] ? '  (sudah dipakai)' : ''), 56, 500);
      x.fillText('Stamp ke-10: TUKAR ke ' + cut(info.top || 'paket tertinggi', 30) + (cl[10] ? '  (sudah dipakai)' : ''), 56, 528);
      x.setLineDash([8, 8]); x.lineWidth = 2; x.strokeStyle = MUT; x.beginPath(); x.moveTo(48, 546); x.lineTo(CW - 72, 546); x.stroke(); x.setLineDash([]);
      x.textAlign = 'center'; x.font = '800 18px ' + P; x.fillText('KODE KARTU   ' + fid(card.id), CW / 2 - 18, 580);
      x.font = '700 13px ' + P; x.fillStyle = MUT; x.fillText('Simpan gambar ini. Unggah atau ketik kodenya saat booking lagi supaya stamp bertambah.', CW / 2 - 18, 604);
      return c;
    });
  };

  /* JPEG dengan kode kartu disisipkan sebagai komentar file (dibaca lagi saat "scan") */
  function injectCom(blob, id) {
    return blob.arrayBuffer().then(function (buf) {
      var txt = 'KFCARD1.' + id, len = txt.length + 2, u = new Uint8Array(buf), out = new Uint8Array(u.length + len + 2);
      out.set(u.subarray(0, 2), 0); out[2] = 0xFF; out[3] = 0xFE; out[4] = len >> 8; out[5] = len & 255;
      for (var i = 0; i < txt.length; i++) out[6 + i] = txt.charCodeAt(i);
      out.set(u.subarray(2), 6 + txt.length);
      return new Blob([out], { type: 'image/jpeg' });
    });
  }
  KF.cardJpeg = function (card, info, o) {
    return KF.drawCard(card, info, o).then(function (cv) {
      return new Promise(function (res) {
        cv.toBlob(function (b) {
          if (!b || !b.arrayBuffer) return res({ canvas: cv, blob: null, url: cv.toDataURL('image/jpeg', 0.92) });
          injectCom(b, card.id).then(function (nb) { res({ canvas: cv, blob: nb, url: URL.createObjectURL(nb) }); });
        }, 'image/jpeg', 0.92);
      });
    });
  };
  function readCard(file) {
    return file.slice(0, 2048).arrayBuffer().then(function (ab) {
      var u = new Uint8Array(ab), s = '';
      for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
      var m = /KFCARD1\.([A-Z0-9]{10})/.exec(s);
      return m ? m[1] : '';
    });
  }
  /* Cek kartu ke server: input = File gambar kartu, kode kartu, atau no. tiket (KF-XXXXXX) */
  KF.cardLookup = function (inp) {
    function post(body) {
      return fetch('/api/card', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || 'Kartu belum bisa dicek sekarang.'); return j; }); },
          function () { throw new Error('Koneksi bermasalah. Coba lagi ya kak.'); });
    }
    if (inp && typeof inp === 'object' && inp.slice) {
      return readCard(inp).then(function (id) {
        if (!id) throw new Error('Kode kartu tidak terbaca dari gambar ini (mungkin sudah dikompres atau di-screenshot). Ketik kodenya saja ya.');
        return post({ card: id });
      });
    }
    var t = String(inp || '').trim().toUpperCase();
    if (/^KF-[A-Z0-9]{4,10}$/.test(t)) return post({ ticket: t });
    t = t.replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z0-9]{10}$/.test(t)) return Promise.reject(new Error('Kode kartu (10 karakter) atau no. tiket (KF-XXXXXX) belum benar.'));
    return post({ card: t });
  };

  /* Tampilkan kartu: dicetak keluar dari printer, lalu stamp baru dicap satu per satu */
  KF.showCard = function (box, card, info, o) {
    o = o || {};
    var to = card.stamps, from = Math.max(0, Math.min(o.from == null ? to : o.from, to));
    box.innerHTML = '<div class="prt"><i class="prt-slot"></i><div class="prt-paper"><div class="cd-wrap"><img class="cd-img" alt="Kartu stamp"></div></div></div>';
    var paper = box.querySelector('.prt-paper'), wrap = box.querySelector('.cd-wrap'), img = box.querySelector('.cd-img');
    function put(n) {
      return KF.drawCard(card, info, { stamps: n, logo: o.logo }).then(function (cv) {
        img.src = cv.toDataURL('image/jpeg', 0.9);
        return img.decode ? img.decode().catch(function () {}) : null;
      });
    }
    function step(n) {
      return new Promise(function (res) {
        var p = KF.slotPos(n - 1), el = document.createElement('div');
        el.className = 'cd-stamp'; el.style.left = p.x + '%'; el.style.top = p.y + '%'; el.innerHTML = '<b>KF</b>';
        wrap.appendChild(el);
        function land() {
          KF.fx.stamp();
          put(n).then(function () {
            el.remove();
            if (wrap.animate && !RM) wrap.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(2px,3px)' }, { transform: 'translate(-2px,-1px)' }, { transform: 'translate(0,0)' }], { duration: 220 });
            setTimeout(res, RM ? 0 : 300);
          });
        }
        if (RM || !el.animate) return land();
        var an = el.animate([
          { transform: 'translate(-50%,-50%) translateY(-170%) scale(1.9) rotate(-22deg)', opacity: 0 },
          { opacity: 1, offset: 0.3 },
          { transform: 'translate(-50%,-50%) scale(1) rotate(-8deg)', opacity: 1 }
        ], { duration: 650, easing: 'cubic-bezier(.55,0,.9,.5)', fill: 'forwards' });
        an.onfinish = land;
      });
    }
    function next(n) { return n > to ? Promise.resolve() : step(n).then(function () { return next(n + 1); }); }
    var quiet = o.quiet && from >= to;
    return put(from).then(function () { return quiet ? null : KF.printAnim(paper); })
      .then(function () { return next(from + 1); })
      .then(function () { return KF.cardJpeg(card, info, { logo: o.logo }); });
  };
})();
