// SPOJENIE medzi mobilmi a plátnom. Bez knižníc a v starej syntaxi (ES2015), aby to bežalo aj na starších telefónoch.
// Dočasne ide cez verejný MQTT server (len na skúšky, bez záruky). Na klauzúrach ho má nahradiť Adamov relay:
// stačí vymeniť vnútro tohto súboru, správy ostávajú rovnaké.
//   unitySpojenie({ kod, plato, sprava(m), stav(spojene) }) -> { posli(m), kod }
//   kod: 1. znak = poradie servera v zozname, zvyšok = miestnosť (je v QR kóde)
(function () {
  'use strict';
  var SERVERY = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  var ZNAKY = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function nahodne(n) { var s = ''; for (var i = 0; i < n; i++) s += ZNAKY.charAt(Math.floor(Math.random() * ZNAKY.length)); return s; }

  // MQTT 3.1.1, len to, čo treba: pripojiť, odoberať, poslať, ping. Texty sú ASCII (JSON bez diakritiky).
  function text(s) { var b = [s.length >> 8, s.length & 255]; for (var i = 0; i < s.length; i++) b.push(s.charCodeAt(i) & 127); return b; }
  function paket(typ, telo) { var d = telo.length, h = [typ]; do { var x = d % 128; d = (d - x) / 128; h.push(d ? x | 128 : x); } while (d); return new Uint8Array(h.concat(telo)); }

  window.unitySpojenie = function (o) {
    var kod = o.kod, ws = null, hotove = false, pokus = 0, ping = null, server = kod ? +kod.charAt(0) || 0 : 0, izba = kod ? kod.slice(1) : nahodne(5), pevny = !!kod;
    if (server >= SERVERY.length) server = 0;
    var API = { kod: '', posli: function (m) {
      if (!hotove || !ws || ws.readyState !== 1) return false;
      var b = text(tema(o.plato ? 'm' : 'p')), s = JSON.stringify(m);
      for (var i = 0; i < s.length; i++) b.push(s.charCodeAt(i) & 127);
      ws.send(paket(0x30, b)); return true;
    } };
    function tema(komu) { return 'unity-vsmu/' + izba + '/' + komu; } // p = pre plátno, m = pre mobily
    function pripoj() {
      var moj, zvysok = new Uint8Array(0), cas, zavrete = false;
      function koniec() {
        if (zavrete) return; zavrete = true; clearTimeout(cas); clearInterval(ping);
        var bolo = hotove; hotove = false; if (bolo) o.stav(false);
        try { moj.close(); } catch (e) { /* už je zavretý */ }
        if (!pevny) server = (server + 1) % SERVERY.length; // plátno bez kódu skúša ďalší server
        setTimeout(pripoj, Math.min(4000, 300 * Math.pow(1.7, pokus++)) + Math.random() * 300);
      }
      try { moj = ws = new WebSocket(SERVERY[server], 'mqtt'); } catch (e) { zavrete = true; setTimeout(pripoj, 3000); return; }
      moj.binaryType = 'arraybuffer';
      cas = setTimeout(koniec, 4000);
      moj.onopen = function () { moj.send(paket(0x10, text('MQTT').concat([4, 2, 0, 30], text('u' + nahodne(14))))); };
      moj.onclose = moj.onerror = koniec;
      moj.onmessage = function (e) {
        clearTimeout(cas); cas = setTimeout(koniec, 25000); // odpoveď na ping chodí každých 10 s, ticho = mŕtve spojenie
        var n = new Uint8Array(e.data), b = new Uint8Array(zvysok.length + n.length); b.set(zvysok); b.set(n, zvysok.length);
        while (b.length > 1) {
          var d = 0, k = 1, i = 1;
          do { if (i >= b.length) { zvysok = b; return; } d += (b[i] & 127) * k; k *= 128; } while (b[i++] & 128);
          if (b.length < i + d) break;
          paketPrisiel(b[0], b.subarray(i, i + d)); b = b.subarray(i + d);
        }
        zvysok = b;
      };
      function paketPrisiel(typ, t) {
        if (typ >> 4 === 2) { // prijaté spojenie
          if (t[1]) return koniec();
          moj.send(paket(0x82, [0, 1].concat(text(tema(o.plato ? 'p' : 'm')), [0])));
          ping = setInterval(function () { if (moj.readyState === 1) moj.send(new Uint8Array([0xC0, 0])); }, 10000);
        } else if (typ >> 4 === 9) { hotove = true; pevny = true; pokus = 0; API.kod = server + izba; o.stav(true); }
        else if (typ >> 4 === 3) {
          var od = 2 + (t[0] << 8 | t[1]), s = '', m; if (t.length - od > 2000) return;
          for (var i = od; i < t.length; i++) s += String.fromCharCode(t[i]);
          try { m = JSON.parse(s); } catch (e) { return; }
          if (m && typeof m === 'object') o.sprava(m);
        }
      }
    }
    pripoj();
    return API;
  };
})();
