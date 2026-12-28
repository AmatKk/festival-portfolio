// PLÁTNO: QR kód, hudba, obraz v pixeloch a dáta pre 8 Astier pod plátnom.
// Adresa:  ?live=1  posiela farby do Adamovho programu na tomto počítači (popis pri „Astery“ dole).
// Skúška bez mobilu: klávesy 1–8 hrajú na trubiciach (ťuknúť alebo držať).
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
  const LIVE = Q.get('live') === '1', TRUBIC = 8, MAX_LUDI = 100;
  let jazyk = Q.get('lang'); try { jazyk = jazyk || localStorage.getItem('festival-lang'); } catch { /* ide aj bez */ }
  const SK = jazyk ? jazyk === 'sk' : /^(sk|cs)/i.test(navigator.language || '');
  const T = SK
    ? { spust: 'Spustiť hudbu', nacitavam: 'Načítavam hudbu', znova: 'Hudba sa nenačítala, skúsiť znova', vyzva: 'Naskenuj a hraj', spat: 'Späť na portfólio', ludi: (n) => (n === 1 ? 'človek hrá s nami' : n > 1 && n < 5 ? 'ľudia hrajú s nami' : 'ľudí hrá s nami'), bez: 'Spájam sa s mobilmi' }
    : { spust: 'Start the music', nacitavam: 'Loading the music', znova: 'The music did not load, try again', vyzva: 'Scan and play', spat: 'Back to the portfolio', ludi: (n) => (n === 1 ? 'person is playing' : 'people are playing'), bez: 'Connecting to phones' };
  document.documentElement.lang = SK ? 'sk' : 'en';
  $('spust').textContent = T.spust; $('vyzva').textContent = T.vyzva; $('spat').textContent = T.spat; $('kolko').textContent = T.bez;

  // ---------- Ľudia a tóny ----------
  const ludia = new Map(); // id -> { trubica, videny, ton }
  const tony = [];         // { trubica, od, do (null = drží), pusti, obnovene, drzi }
  const kolky = Array(TRUBIC).fill(0);
  let zvuk = null, spojene = false;
  const teraz = () => performance.now();
  function zahraj(trubica) {
    const naraz = tony.filter((x) => x.do === null).length + 1;
    const t = { trubica, od: teraz(), do: null, obnovene: teraz(), pusti: zvuk ? zvuk.ton(trubica, kolky[trubica]++, naraz) : null };
    tony.push(t); if (tony.length > 400) tony.splice(0, tony.length - 400);
    return t;
  }
  function pusti(t) { if (!t || t.do !== null) return; t.do = teraz(); if (t.pusti) t.pusti(); }

  function pocet() {
    $('n').textContent = ludia.size; $('kolko').textContent = spojene ? T.ludi(ludia.size) : T.bez;
    if (zvuk) zvuk.pocet(ludia.size);
  }
  function sprava(m) { // z mobilu, cudzí vstup: všetko sa kontroluje
    if (typeof m.id !== 'string' || !/^[a-z0-9]{8,24}$/i.test(m.id)) return;
    let c = ludia.get(m.id);
    if (!c && (m.t === 'som' || m.t === 'on')) {
      if (ludia.size >= MAX_LUDI) return sp.posli({ t: 'plno', id: m.id });
      const obsadene = Array(TRUBIC).fill(0); for (const x of ludia.values()) obsadene[x.trubica]++;
      const najmenej = Math.min(...obsadene), volne = obsadene.flatMap((x, i) => (x === najmenej ? [i] : []));
      c = { trubica: volne[Math.floor(Math.random() * volne.length)], ton: null, k: null, zetony: 12, cas: teraz() }; ludia.set(m.id, c); pocet();
    }
    if (!c) return;
    c.videny = teraz();
    if (m.t === 'som') sp.posli({ t: 'vitaj', id: m.id, trubica: c.trubica + 1, ludi: ludia.size });
    else if (m.t === 'on') {
      if (c.ton && c.ton.do === null && c.k === m.k) { c.ton.obnovene = teraz(); return; } // stále drží
      c.zetony = Math.min(12, c.zetony + (teraz() - c.cas) / 1000 * 12); c.cas = teraz(); if (c.zetony < 1) return; c.zetony--; // najviac 12 tónov za sekundu
      pusti(c.ton); c.k = m.k; c.ton = zahraj(c.trubica);
    } else if (m.t === 'off') pusti(c.ton);
    else if (m.t === 'koniec') { pusti(c.ton); ludia.delete(m.id); pocet(); }
  }
  setInterval(() => {
    for (const [id, c] of ludia) {
      if (c.ton && c.ton.do === null && teraz() - c.ton.obnovene > 2500) pusti(c.ton); // mobil zmizol uprostred tónu
      if (teraz() - c.videny > 12000) { pusti(c.ton); ludia.delete(id); pocet(); }
    }
  }, 500);
  let poslany = -1; setInterval(() => { if (poslany !== ludia.size && sp.posli({ t: 'ludi', ludi: ludia.size })) poslany = ludia.size; }, 1000);

  // ---------- Spojenie a QR kód ----------
  let kod = ''; try { kod = sessionStorage.getItem('unity-kod') || ''; } catch { /* nič */ } // po obnovení stránky ostáva ten istý QR kód
  const sp = window.unitySpojenie({ kod, plato: true, sprava, stav(ano) {
    spojene = ano; pocet();
    if (!ano) return; // QR ostáva, spojenie sa vráti samo
    try { sessionStorage.setItem('unity-kod', sp.kod); } catch { /* nič */ }
    const adresa = new URL(`m/?s=${sp.kod}`, location.href).href, qr = window.qrcode(0, 'M'); qr.addData(adresa); qr.make();
    $('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 12, scalable: true }); $('qr').setAttribute('aria-label', adresa); $('vstup').hidden = false;
    poslany = -1; sp.posli({ t: 'kto' }); // mobily, ktoré tu už sú, sa hneď ohlásia
  } });

  // ---------- Štart: prehliadač pustí zvuk až po kliknutí ----------
  let ctx = null;
  $('spust').onclick = async () => {
    const b = $('spust'); b.disabled = true; b.textContent = T.nacitavam;
    document.documentElement.requestFullscreen?.().catch(() => {});
    try {
      ctx = ctx || new AudioContext(); await ctx.resume();
      const z = window.unityZvuk(ctx); await z.nacitaj(); zvuk = z; z.pocet(ludia.size); z.spusti(); b.remove();
      new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),200)']))).onmessage = () => z.planuj(); // tiká aj na pozadí
    } catch (e) { console.error(e); b.disabled = false; b.textContent = T.znova; }
  };
  let pokoj; const hyb = () => { document.body.classList.remove('tiche'); clearTimeout(pokoj); pokoj = setTimeout(() => { if (zvuk) document.body.classList.add('tiche'); }, 3000); };
  addEventListener('mousemove', hyb); addEventListener('keydown', hyb); hyb();
  const klavesy = {};
  addEventListener('keydown', (e) => { const i = +e.key - 1; if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || !(i >= 0 && i < TRUBIC) || klavesy[i]) return; klavesy[i] = zahraj(i); });
  addEventListener('keyup', (e) => { const i = +e.key - 1; if (klavesy[i]) { pusti(klavesy[i]); klavesy[i] = null; } });
  addEventListener('blur', () => { for (const i in klavesy) { pusti(klavesy[i]); klavesy[i] = null; } });

  // ---------- Obraz: 8 hadíc rastie z pódia. Zľava doprava = Astera 1 až 8. ----------
  const c = $('c'), g = c.getContext('2d', { alpha: false, willReadFrequently: true }), N = 120, HORE = 1100; // ms, kým svetlo vybehne hadicou
  const VSTUP = LIVE ? 250 : 0;                                                  // ms, kým prejde Asterou pod plátnom
  const KONCE = [[.17, .72], [.27, .52], [.355, .24], [.455, .08], [.55, .11], [.64, .25], [.735, .5], [.85, .68]];
  let W, H, hadice = [];
  function rozmer() {
    const dpr = devicePixelRatio || 1, bod = Math.max(3, Math.round(innerWidth * dpr / (innerWidth > innerHeight ? 240 : 110))) / dpr; // bod = celý počet pixelov displeja
    W = c.width = Math.ceil(innerWidth / bod); H = c.height = Math.ceil(innerHeight / bod); c.style.width = `${W * bod}px`; c.style.height = `${H * bod}px`;
    const m = Math.max(1, Math.round(bod * dpr * 0.2)) / dpr;
    $('sito').style.background = `linear-gradient(90deg,transparent ${bod - m}px,#000 0) 0 0/${bod}px 100%,linear-gradient(transparent ${bod - m}px,#000 0) 0 0/100% ${bod}px`;
    hadice = KONCE.map(([ex, ey], i) => {
      const X = ex * W, Y = ey * H, sx = W * (.5 + (i - 3.5) * .012), sy = H + 3, c1 = [W * (.5 + (ex - .5) * .12), H * .62], c2 = [X + (W * .5 - X) * .35, Y + H * .16], b = [];
      for (let j = 0; j <= N; j++) { const u = j / N, v = 1 - u, vl = Math.sin(u * 20 + i) * W * .007 * Math.sin(u * Math.PI); b.push([v ** 3 * sx + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u ** 3 * X + vl, v ** 3 * sy + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u ** 3 * Y]); }
      return b;
    });
  }
  addEventListener('resize', rozmer); rozmer();

  const R = 232, G = 57, B = 31, iskry = [], hladina = new Float32Array(TRUBIC), biele = new Float32Array(N + 1), astera = new Uint8Array(4 + TRUBIC * 16 * 3);
  // Kde je tón práve rozsvietený: 0 = začiatok hadice, 1 = koniec. Krátke ťuknutie je krátky pulz, držanie súvislé svetlo.
  function usek(t, cas, dlzka) {
    const hlava = (cas - t.od) / dlzka, koniec = t.do === null ? cas : Math.max(t.do, t.od + 170);
    return [Math.max(0, (cas - koniec) / dlzka), hlava];
  }
  const pokojne = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let minule = 0, snimok = 0, odoslane = 0;
  function snimka(cas) {
    requestAnimationFrame(snimka);
    const dt = Math.min(.05, (cas - minule) / 1000); minule = cas;
    while (tony.length && tony[0].do !== null && cas - tony[0].do > HORE + VSTUP + 400) tony.shift();
    const u = zvuk ? zvuk.urovne() : null;
    for (let i = 0; i < TRUBIC; i++) { // hudba hýbe svetlom, aj keď nikto nehrá; bez hudby pomaly dýcha
      const ciel = u ? u[i] : .22 + .12 * Math.sin(cas / 1400 + i * .8); hladina[i] += (ciel - hladina[i]) * (ciel > hladina[i] ? .5 : .12);
    }
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
    hadice.forEach((b, i) => {
      const h = hladina[i], jas = .16 + .84 * h; biele.fill(0); let zije = 0;
      for (const t of tony) if (t.trubica === i) {
        const [od, po] = usek(t, cas - VSTUP, HORE); if (po <= 0 || od > 1.05) continue; zije = Math.max(zije, 1);
        for (let j = Math.max(0, Math.floor(od * N)); j <= Math.min(N, po * N); j++) biele[j] = Math.max(biele[j], t.do === null ? .78 + .22 * Math.sin(cas / 70 - j * .35) : 1);
        if (po >= 1 && od <= 1 && !pokojne) for (let k = 0; k < 2; k++) if (Math.random() < dt * 45) { const [x, y] = b[N], a = -Math.PI / 2 + (Math.random() - .5) * 2.6, v = W * (.05 + Math.random() * .13); iskry.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, z: 1 }); }
      }
      const ciara = (od, po, sirka, farba) => { g.beginPath(); for (let j = od; j <= po; j++) g.lineTo(b[j][0], b[j][1]); g.lineWidth = sirka; g.strokeStyle = farba; g.stroke(); };
      const f = (a) => `rgba(${R},${G},${B},${a})`;
      ciara(0, N, 9 + 6 * h, f(.05 + .10 * h + .05 * zije)); ciara(0, N, 4.5, f(.10 + .16 * h)); ciara(0, N, 1.6, f(Math.min(1, jas + .25 * zije)));
      // vlnky hudby bežia hadicou nahor
      if (u) for (let j = 0; j <= N; j += 1) { const w = Math.max(0, Math.sin(cas / 260 - j * .16 + i)) ** 6 * h; if (w > .08) { g.fillStyle = `rgba(255,150,110,${w * .8})`; g.fillRect(Math.round(b[j][0] - .5), Math.round(b[j][1] - .5), 1, 1); } }
      for (let j = 0; j <= N; j++) if (biele[j]) { let k = j; while (k < N && biele[k + 1]) k++; ciara(j, k, 7, f(.4)); ciara(j, k, 3.4, 'rgba(255,200,180,.35)'); for (let q = j; q <= k; q++) { g.fillStyle = `rgba(255,255,255,${biele[q]})`; g.fillRect(Math.round(b[q][0] - 1), Math.round(b[q][1] - 1), 2, 2); } j = k; }
    });
    for (let i = iskry.length - 1; i >= 0; i--) { const p = iskry[i]; p.z -= dt * .75; if (p.z <= 0) { iskry.splice(i, 1); continue; } p.vy += H * .16 * dt; p.x += p.vx * dt; p.y += p.vy * dt; g.fillStyle = `rgba(255,${Math.round(60 + 195 * p.z)},${Math.round(30 + 225 * p.z * p.z)},${p.z})`; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
    if (iskry.length > 1500) iskry.splice(0, iskry.length - 1500);
    if (LIVE && cas - odoslane >= 24) { odoslane = cas; posliAstery(cas); }
  }
  requestAnimationFrame(snimka);

  // ---------- Astery (?live=1) ----------
  // ws://localhost:8080/astery, asi 30-krát za sekundu 388 bajtov, rovnaké poradie ako v Adamovom /pixels:
  //   4 bajty číslo snímky (little endian), potom 8 trubíc × 16 pixelov × R G B. Trubica 1 = vľavo, pixel 1 = koniec ďalej od plátna.
  // Pri každom tóne navyše text { t:"ton", trubica:1..8, on:true|false }.
  let ap = null;
  if (LIVE) (function pripoj() { ap = new WebSocket(Q.get('astery') || 'ws://localhost:8080/astery'); ap.onclose = () => { ap = null; setTimeout(pripoj, 1000); }; })();
  const hlasene = new Set();
  function posliAstery(cas) {
    if (!ap || ap.readyState !== 1 || ap.bufferedAmount > 4000) return;
    new DataView(astera.buffer).setUint32(0, ++snimok, true);
    for (let i = 0; i < TRUBIC; i++) {
      const moje = tony.filter((t) => t.trubica === i).map((t) => usek(t, cas, VSTUP));
      for (let p = 0; p < 16; p++) {
        const y = p / 16, w = moje.some(([od, po]) => po >= y && od <= y + .5) ? 1 : 0, z = .06 + .6 * hladina[i] * (.6 + .4 * Math.sin(cas / 260 - p * .5 + i)), k = 4 + (i * 16 + p) * 3;
        astera[k] = R * z + (255 - R * z) * w; astera[k + 1] = G * z + (255 - G * z) * w; astera[k + 2] = B * z + (255 - B * z) * w;
      }
    }
    ap.send(astera);
    for (const t of tony) {
      if (!hlasene.has(t)) { hlasene.add(t); ap.send(JSON.stringify({ t: 'ton', trubica: t.trubica + 1, on: true })); }
      if (t.do !== null && !t.hotovo) { t.hotovo = true; ap.send(JSON.stringify({ t: 'ton', trubica: t.trubica + 1, on: false })); }
    }
    for (const t of hlasene) if (!tony.includes(t)) hlasene.delete(t);
  }
})();
