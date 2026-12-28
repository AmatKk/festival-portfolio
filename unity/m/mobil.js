// MOBIL: celý displej je jeden gombík. Ťuknutie = krátky tón, držanie = ťahavý tón.
// Zámerne bez modulov a novej syntaxe (ES2015), aby to bežalo aj na starších telefónoch.
//   mobil -> plátno: som (každé 4 s), on {k = číslo stlačenia} (počas držania každú sekundu), off, koniec
//   plátno -> mobil: vitaj {trubica, ludi}, ludi, kto (ohlás sa), plno
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, telo = document.body;
  var SK = /^(sk|cs)/i.test(navigator.language || '');
  var T = SK
    ? { tuk: 'Ťukni alebo podrž', hras: 'Hráš', pripajam: 'Pripájam', znova: 'Pripájam znova', plno: 'Je plno, skús o chvíľu', qr: 'Naskenuj QR kód na plátne', caka: 'Čakám na plátno', rada: 'Ťuknutie je krátky tón, držanie dlhý.', ludi: 'Hráčov: ' }
    : { tuk: 'Tap or hold', hras: 'Playing', pripajam: 'Connecting', znova: 'Connecting again', plno: 'Full, try again soon', qr: 'Scan the QR code on the screen', caka: 'Waiting for the screen', rada: 'Tap for a short tone, hold for a long one.', ludi: 'Players: ' };
  document.documentElement.lang = SK ? 'sk' : 'en';
  var kod = (/[?&]s=([0-9][A-Z0-9]{4,8})\b/.exec(location.search) || [])[1];

  // Náhodné číslo telefónu, aby po výpadku ostal na svojej trubici. Nič iné sa neukladá.
  var id = ''; try { id = sessionStorage.getItem('unity-id') || ''; } catch (e) { /* ide aj bez */ }
  if (!/^[a-z0-9]{8,24}$/.test(id)) { id = ''; while (id.length < 14) id += Math.random().toString(36).slice(2, 9); id = id.slice(0, 14); try { sessionStorage.setItem('unity-id', id); } catch (e) { /* ide aj bez */ } }

  var spojene = false, bolo = false, vitany = 0, plno = false, ludi = 0, k = 0, drzi = false, opakuj = null, sp = null;
  function ide() { return spojene && Date.now() - vitany < 13000; }
  function popis() {
    var s = !kod ? T.qr : !spojene ? (bolo ? T.znova : T.pripajam) : plno ? T.plno : !ide() ? T.caka : drzi ? T.hras : T.tuk;
    if ($('slovo').textContent !== s) $('slovo').textContent = s;
    $('pocet').textContent = ide() ? T.ludi + ludi : ''; $('rada').textContent = ide() ? T.rada : '';
    telo.className = (ide() ? '' : 'stoji') + (drzi ? ' hra' : '');
  }
  function som() { if (sp && !document.hidden) sp.posli({ t: 'som', id: id }); }

  // ---------- Gombík ----------
  function stlac() {
    k++; drzi = true; popis(); nezhasni();
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* nevadí */ }
    if (!ide()) return; // tóny sa neodkladajú na neskôr
    sp.posli({ t: 'on', id: id, k: k });
    clearInterval(opakuj); opakuj = setInterval(function () { sp.posli({ t: 'on', id: id, k: k }); }, 1000);
  }
  function pust() { if (!drzi) return; drzi = false; clearInterval(opakuj); if (sp) sp.posli({ t: 'off', id: id }); popis(); }
  var g = $('gombik'), prsty = {};
  function ziadny() { for (var p in prsty) return false; return true; }
  function pustPrst(e) { delete prsty[e.pointerId]; if (ziadny()) pust(); }
  if (window.PointerEvent) {
    g.addEventListener('pointerdown', function (e) { if (e.button) return; prsty[e.pointerId] = 1; stlac(); });
    window.addEventListener('pointerup', pustPrst); window.addEventListener('pointercancel', pustPrst);
  } else {
    g.addEventListener('touchstart', function (e) { e.preventDefault(); stlac(); }, { passive: false });
    window.addEventListener('touchend', function (e) { if (!e.touches.length) pust(); }); window.addEventListener('touchcancel', pust);
    g.addEventListener('mousedown', stlac); window.addEventListener('mouseup', pust);
  }
  g.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) stlac(); } });
  g.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); pust(); } });
  // čítačka obrazovky posiela len „click“ bez dotyku: zahrá krátky tón
  g.addEventListener('click', function (e) { if (e.detail === 0 && !drzi) { stlac(); setTimeout(pust, 150); } });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
  function vsetkoPust() { prsty = {}; pust(); }
  window.addEventListener('blur', vsetkoPust);
  document.addEventListener('visibilitychange', function () { if (document.hidden) vsetkoPust(); else som(); });
  window.addEventListener('pagehide', function () { vsetkoPust(); if (sp) sp.posli({ t: 'koniec', id: id }); });
  window.addEventListener('pageshow', som);
  var zamok = null; // displej nezhasne, ak to telefón dovolí
  function nezhasni() { if (!zamok && navigator.wakeLock) { zamok = true; navigator.wakeLock.request('screen').then(function (z) { zamok = z; z.onrelease = function () { zamok = null; }; }, function () { zamok = null; }); } }

  // ---------- Hadica visí zhora, v strede sa zatočí do slučky (gombík) a padá ďalej ----------
  function kresli() {
    var W = window.innerWidth, H = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2), box = $('hadica'), b = [], i, u, a, r;
    var cx = W / 2, cy = H / 2, R = Math.min(W * 0.34, H * 0.32, 190), kraj = Math.min(W * 0.9, cx + R * 1.18);
    for (i = 0; i <= 26; i++) { u = i / 26; b.push([kraj + (cx + R - kraj) * u * u * (3 - 2 * u) + Math.sin(u * cy / 46) * 4 * (1 - u), -30 + (cy + 30) * u]); }
    for (i = 1; i <= 72; i++) { a = i / 72 * Math.PI * 2; r = R - Math.sin(a / 2) * R * 0.04; b.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    for (i = 1; i <= 26; i++) { u = i / 26; b.push([cx + R + (kraj - cx - R) * u * u * (3 - 2 * u) + Math.sin(u * cy / 46) * 4 * u, cy + (H - cy + 30) * u]); }
    box.textContent = '';
    [['74,30,24', 0, '255,150,125', 0.12], ['232,57,31', 1, '255,170,150', 0.9], ['255,255,255', 0.5, '255,255,255', 1]].forEach(function (v) {
      var c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px';
      g.scale(dpr, dpr); g.lineCap = g.lineJoin = 'round';
      function ciara(sirka, farba) { g.beginPath(); b.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.lineWidth = sirka; g.strokeStyle = farba; g.stroke(); }
      if (v[1]) { ciara(54, 'rgba(' + v[0] + ',' + 0.1 * v[1] + ')'); ciara(30, 'rgba(' + v[0] + ',' + 0.2 * v[1] + ')'); }
      ciara(v[1] === 0.5 ? 9 : 15, 'rgb(' + v[0] + ')'); ciara(5, 'rgba(' + v[2] + ',' + v[3] + ')'); box.appendChild(c);
    });
  }
  window.addEventListener('resize', kresli); kresli();

  // ---------- Spojenie ----------
  if (kod) {
    sp = window.unitySpojenie({ kod: kod, plato: false,
      stav: function (ano) { spojene = ano; if (ano) { bolo = true; som(); } else vsetkoPust(); popis(); },
      sprava: function (m) {
        if (m.t === 'kto') setTimeout(som, Math.random() * 400);
        else if (m.t === 'ludi') ludi = +m.ludi || 0;
        else if (m.id === id && m.t === 'plno') plno = true;
        else if (m.id === id && m.t === 'vitaj') { plno = false; vitany = Date.now(); ludi = +m.ludi || 0; }
        popis();
      } });
    setInterval(function () { som(); popis(); }, 4000);
  }
  popis();
})();
