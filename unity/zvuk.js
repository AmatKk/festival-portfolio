// ZVUK: podkladová hudba zo súborov (vrstvy) a tóny ľudí (syntéza). Všetko ide cez jeden limiter.
// Hudba je dočasná AI skladba len na klauzúry (100 BPM, d mol).
window.UNITY_SKLADBA = {
  bpm: 100, takty: 16, predstih: 0.04,
  // od = koľko ľudí musí byť pripojených, aby sa vrstva pridala. Základ hrá vždy, aj keď tam nie je nikto.
  vrstvy: [
    { subor: 'zaklad.flac', od: 0, hlasitost: 1.5 }, { subor: 'bas.flac', od: 2, hlasitost: 0.42 }, { subor: 'cinely.flac', od: 4, hlasitost: 0.34 },
    { subor: 'kopak.flac', od: 6, hlasitost: 0.4 }, { subor: 'melodia.flac', od: 10, hlasitost: 0.8 },
  ],
  // každá z 8 trubíc má svoj nástroj a tóny z d mol pentatoniky, takže spolu ladia vždy
  hlasy: [
    { nastroj: 'synt', tony: [50, 53, 57, 60] }, { nastroj: 'struna', tony: [57, 62, 65, 69] }, { nastroj: 'marimba', tony: [62, 65, 69, 72] }, { nastroj: 'zvon', tony: [74, 77, 81, 84] },
    { nastroj: 'zvon', tony: [69, 74, 79, 81] }, { nastroj: 'marimba', tony: [65, 69, 74, 77] }, { nastroj: 'struna', tony: [62, 67, 69, 74] }, { nastroj: 'synt', tony: [53, 57, 62, 65] },
  ],
};

window.unityZvuk = function (ctx) {
  const S = window.UNITY_SKLADBA, sr = ctx.sampleRate, hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const master = ctx.createGain(), hudba = ctx.createGain(), limiter = ctx.createDynamicsCompressor(), analyza = ctx.createAnalyser();
  master.gain.value = 0.9; limiter.threshold.value = -5; limiter.ratio.value = 20; limiter.knee.value = 3; limiter.attack.value = 0.002; limiter.release.value = 0.15;
  analyza.fftSize = 2048; analyza.smoothingTimeConstant = 0.6; analyza.minDecibels = -80; analyza.maxDecibels = -18;
  hudba.connect(master); master.connect(limiter); limiter.connect(ctx.destination); hudba.connect(analyza);

  const ir = ctx.createBuffer(2, sr * 2.2, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.45 * t); d[i] = lp * (1 - t) ** 3; } }
  const dozvuk = ctx.createConvolver(), dg = ctx.createGain(); dozvuk.buffer = ir; dg.gain.value = 0.5; dozvuk.connect(dg); dg.connect(master);

  const struny = new Map();
  function struna(midi) { // Karplus-Strong
    if (struny.has(midi)) return struny.get(midi);
    const n = Math.round(sr / hz(midi)), b = ctx.createBuffer(1, sr * 1.6, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * 0.9;
    for (let i = 1; i < n; i++) d[i] = d[i] * 0.45 + d[i - 1] * 0.55;
    for (let i = n; i < d.length; i++) d[i] = 0.4975 * (d[i - n] + d[Math.max(0, i - n - 1)]);
    struny.set(midi, b); return b;
  }
  function vystup(pan, vyslanie) {
    const g = ctx.createGain(), p = ctx.createStereoPanner(), v = ctx.createGain();
    g.gain.value = 0; p.pan.value = pan; v.gain.value = vyslanie; g.connect(p); p.connect(master); p.connect(v); v.connect(dozvuk); return g;
  }
  const osc = (typ, f, t, koniec, kam) => { const o = ctx.createOscillator(); o.type = typ; o.frequency.setValueAtTime(f, t); o.connect(kam); o.start(t); if (koniec) o.stop(koniec); return o; };
  function obalka(g, t, nabeh, sila, dozniev) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(sila, t + nabeh); g.gain.exponentialRampToValueAtTime(0.0001, t + nabeh + dozniev); return t + nabeh + dozniev; }

  // krátky tón = úder nástroja
  const uder = {
    zvon(m, t, s, pan) { const g = vystup(pan, 0.7), e = obalka(g, t, 0.004, 0.46 * s, 1.9), o = osc('sine', hz(m), t, e, g), fm = ctx.createGain(); fm.gain.setValueAtTime(hz(m) * 1.6, t); fm.gain.exponentialRampToValueAtTime(1, t + 0.7); osc('sine', hz(m) * 3.51, t, e, fm); fm.connect(o.frequency); },
    struna(m, t, s, pan) { const g = vystup(pan, 0.35), b = ctx.createBufferSource(); g.gain.setValueAtTime(0.92 * s, t); g.gain.setValueAtTime(0.92 * s, t + 1.2); g.gain.linearRampToValueAtTime(0, t + 1.55); b.buffer = struna(m); b.connect(g); b.start(t); b.stop(t + 1.6); },
    marimba(m, t, s, pan) { const g = vystup(pan, 0.4), e = obalka(g, t, 0.003, 0.81 * s, 0.7), h = ctx.createGain(); osc('sine', hz(m), t, e, g); h.gain.setValueAtTime(0.5, t); h.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); osc('sine', hz(m) * 3.93, t, t + 0.13, h); h.connect(g); },
    synt(m, t, s, pan) { const g = vystup(pan, 0.55), e = obalka(g, t, 0.02, 0.35 * s, 0.9), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200; f.connect(g); osc('square', hz(m), t, e, f); },
  };
  // ťahavý tón = plocha, ktorá sa ozve, keď človek drží dlhšie ako ťuknutie, a znie, kým nepustí
  const farba = { zvon: ['sine', 5000, 0.13], struna: ['sawtooth', 1500, 0.09], marimba: ['triangle', 2600, 0.15], synt: ['square', 1100, 0.07] };
  function plocha(nastroj, m, t, s, pan) {
    const [typ, rez, hlas] = farba[nastroj], g = vystup(pan, 0.6), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(rez * 0.4, t); f.frequency.linearRampToValueAtTime(rez, t + 1.6); f.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(hlas * s, t + 0.35);
    const o = [osc(typ, hz(m), t, 0, f), osc(typ, hz(m), t, 0, f)]; o[0].detune.value = -6; o[1].detune.value = 6;
    const lfo = ctx.createOscillator(), h = ctx.createGain(); lfo.frequency.value = 4.8; h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(7, t + 1.2); lfo.connect(h); h.connect(o[0].detune); h.connect(o[1].detune); lfo.start(t);
    return () => { const k = Math.max(ctx.currentTime, t + 0.02); g.gain.cancelScheduledValues(k); g.gain.setTargetAtTime(0, k, 0.16); for (const x of [...o, lfo]) x.stop(k + 1.2); };
  }

  // ---------- podkladová hudba ----------
  const osmina = 60 / S.bpm / 2, dlzka = S.takty * 8 * osmina, vrstvy = []; let zaciatok = null, dalsia = 0, ludi = 0;
  const pasma = new Uint8Array(analyza.frequencyBinCount), uroven = new Float32Array(8), stred = new Float32Array(8).fill(.3), rozsah = new Float32Array(8).fill(.12);
  const hrany = [30, 70, 140, 280, 560, 1100, 2200, 4400, 11000].map((f) => Math.round(f / (sr / 2048)));
  return {
    async nacitaj() {
      await Promise.all(S.vrstvy.map(async (def) => {
        const r = await fetch(`hudba/${def.subor}`); if (!r.ok) throw new Error(def.subor);
        const g = ctx.createGain(), buffer = await ctx.decodeAudioData(await r.arrayBuffer()); g.gain.value = def.od === 0 ? def.hlasitost : 0; g.connect(hudba); vrstvy.push({ def, g, buffer });
      }));
    },
    spusti() { zaciatok = dalsia = ctx.currentTime + 0.1; this.planuj(); this.pocet(ludi); },
    planuj() { // volá sa stále; ďalšie kolo slučky sa pripraví sekundu vopred
      if (zaciatok === null || dalsia > ctx.currentTime + 1) return;
      if (dalsia < ctx.currentTime - 0.05) { dalsia = zaciatok + Math.ceil((ctx.currentTime - zaciatok) / dlzka) * dlzka; return; } // počítač zaspal
      // Súbory začínajú „predstih“ sekúnd pred prvou dobou a končia krátkym prelínaním, takže šev nepočuť.
      const kedy = Math.max(ctx.currentTime, dalsia - S.predstih);
      for (const v of vrstvy) { const b = ctx.createBufferSource(); b.buffer = v.buffer; b.connect(v.g); b.start(kedy, kedy - (dalsia - S.predstih)); }
      dalsia += dlzka;
    },
    pocet(n) { ludi = n; for (const v of vrstvy) v.g.gain.setTargetAtTime(n >= v.def.od ? v.def.hlasitost : 0, ctx.currentTime, 0.8); },
    // Tón sa ozve na najbližšej šestnástine (najviac o 0,15 s), takže aj náhodné ťukanie sedí do hudby. Vráti funkciu na pustenie.
    ton(trubica, kolky, naraz) {
      const h = S.hlasy[trubica], m = h.tony[kolky % h.tony.length], s = 1 / Math.max(1, naraz) ** 0.35, pan = (trubica - 3.5) / 3.5 * 0.7, k = osmina / 2, teraz = ctx.currentTime + 0.005;
      const t = zaciatok === null ? teraz : zaciatok + Math.ceil((teraz - zaciatok) / k) * k;
      uder[h.nastroj](m, t, s, pan);
      let pusti = null; const cas = setTimeout(() => { pusti = plocha(h.nastroj, m, Math.max(ctx.currentTime, t + 0.1), s, pan); }, 230);
      return () => { clearTimeout(cas); if (pusti) pusti(); };
    },
    // 8 pásiem hudby od basov po výšky, 0..1. Každé sa meria voči vlastnému priemeru, takže sa hýbe aj tiché pásmo.
    urovne() {
      analyza.getByteFrequencyData(pasma);
      for (let i = 0; i < 8; i++) { let x = 0; for (let j = hrany[i]; j <= hrany[i + 1]; j++) x = Math.max(x, pasma[j]); x /= 255;
        stred[i] += (x - stred[i]) * .01; rozsah[i] = Math.max(.05, rozsah[i] * .997, x - stred[i]);
        uroven[i] = x < .02 ? 0 : Math.max(0, Math.min(1, (x - stred[i]) / rozsah[i] * .8 + .2));
      }
      return uroven;
    },
  };
};
