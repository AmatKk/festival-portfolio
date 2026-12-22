// LED obsah kreslený do canvasu -> textúra. Každý panel má vlastný canvas, takže text nikdy nepretečie cez medzeru.
// Pri zmene jazyka sa všetky LED prekreslia (refreshLEDs).
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { CONTENT } from '../content.js';
import { t } from '../i18n.js';

const FONT = '"Bahnschrift", "DIN Alternate", "Arial Narrow", Arial, sans-serif';
const HEAD = '"Goldman", ' + FONT; // nadpisy (tučné) rovnakým písmom ako na stránke
const P = CONFIG.palette;

const imgCache = new Map();
const loadImg = (src) => {
  if (!src) return Promise.resolve(null);
  if (!imgCache.has(src)) imgCache.set(src, new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  }));
  return imgCache.get(src);
};

function grad(ctx, w, h, c0, c1) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, c0); g.addColorStop(1, c1);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

// zmenší písmo, kým sa text nezmestí do šírky
function fit(ctx, text, maxW, size, weight = 700) {
  while (size > 8) {
    ctx.font = `${weight} ${size}px ${weight >= 700 ? HEAD : FONT}`;
    if (ctx.measureText(text).width <= maxW) break;
    size -= 1;
  }
  return size;
}

// zalomenie odseku do riadkov (najviac maxLines, posledný s …)
function wrap(ctx, text, x, y, maxW, lh, maxLines) {
  const words = String(text).split(/\s+/);
  let line = '', n = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      if (n === maxLines - 1) { ctx.fillText(line + '…', x, y + n * lh); return; }
      ctx.fillText(line, x, y + n * lh); n++; line = words[i];
    } else line = test;
  }
  if (line) ctx.fillText(line, x, y + n * lh);
}

function cover(ctx, im, x, y, w, h) {
  if (!im) return;
  const s = Math.max(w / im.width, h / im.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h);
}

// zástupný obrázok (fotka / práca ešte chýba)
function placeholder(ctx, x, y, w, h, person = false, label = '') {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#2c2842'); g.addColorStop(1, '#1a1828');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#4b4766';
  if (person) {
    const r = Math.min(w, h) * 0.17;
    ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.38, r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + h, r * 1.9, r * 2.1, 0, Math.PI, 0); ctx.fill();
  } else {
    ctx.strokeStyle = '#4b4766'; ctx.lineWidth = Math.max(2, w / 160);
    ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w * 0.38, y + h * 0.45); ctx.lineTo(x + w * 0.62, y + h * 0.72); ctx.lineTo(x + w * 0.78, y + h * 0.55); ctx.lineTo(x + w, y + h * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + w * 0.72, y + h * 0.28, Math.min(w, h) * 0.07, 0, 7); ctx.fill();
  }
  if (label) {
    ctx.fillStyle = '#8e89a8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fit(ctx, label, w - 20, Math.round(h * 0.06), 400);
    ctx.fillText(label, x + w / 2, y + h * 0.9);
  }
}

// LED mriežka (pixely panelu)
function ledGrid(ctx, w, h, step = 5) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = 0; x < w; x += step) ctx.fillRect(x, 0, 1, h);
  for (let y = 0; y < h; y += step) ctx.fillRect(0, y, w, 1);
}

// jemné oblúky ako na referencii (moaré z kamery na LED)
function arcs(ctx, w, h) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 2;
  for (let r = 60; r < w * 1.4; r += 38) { ctx.beginPath(); ctx.arc(w * 0.5, -h * 0.9, r, 0, Math.PI); ctx.stroke(); }
  ctx.restore();
}

// polovica stredovej LED pre jedného z nás: veľká fotka, meno, rola, info, rad ďalších fotiek
async function personHalf(ctx, who, x0, W, H) {
  const p = CONTENT.people[who];
  const pad = 56, pw = 330, ph = 420;
  const px = x0 + pad, py = 62;
  const im = await loadImg(p.photo);
  if (im) cover(ctx, im, px, py, pw, ph); else placeholder(ctx, px, py, pw, ph, true, who === 'adam' ? 'photo · Adam' : 'photo');
  const tx = px + pw + 36, tw = x0 + W - pad - tx;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillStyle = P.ink; fit(ctx, p.name, tw, 50); ctx.fillText(p.name, tx, py + 4);
  ctx.fillStyle = P.acc; fit(ctx, t(p.role), tw, 32, 600); ctx.fillText(t(p.role), tx, py + 70);
  ctx.fillStyle = 'rgba(250,246,240,0.85)'; ctx.font = `400 27px ${FONT}`;
  wrap(ctx, t(p.bio), tx, py + 130, tw, 36, 7);
  // ďalšie fotky
  const n = p.photos.length, gap = 18, th = 190, tw2 = (W - 2 * pad - gap * (n - 1)) / n, ty = H - th - 74;
  for (let i = 0; i < n; i++) {
    const fx = x0 + pad + i * (tw2 + gap);
    const fim = await loadImg(p.photos[i]);
    if (fim) cover(ctx, fim, fx, ty, tw2, th); else placeholder(ctx, fx, ty, tw2, th, false);
  }
  ctx.fillStyle = 'rgba(250,246,240,0.7)'; ctx.font = `400 24px ${FONT}`; ctx.textBaseline = 'top';
  ctx.fillText(t(CONTENT.school), x0 + pad, H - 56);
}

// LED DISK stageu Two-Face: v strede my dvaja (rovnaký blok ako stredná LED pôvodného stageu), okolo grafika:
// vľavo čisté kružnice, vpravo žeravé praskliny. Rozmery v metroch od stredu disku, y hore.
// Kusy pravej polovice (twoFace.js -> pieces) sa lámu okolo bloku ABOUT.
export const DISC_R = 22;
export const ABOUT = { w: 17.5, h: 21.9, top: 12.6 }; // jedna polovica: šírka, výška, horný okraj
let fire = null; // žeravá textúra (počíta sa raz)
function fireTex() {
  if (fire) return fire;
  const W = 300, H = 600, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d'), im = cx.createImageData(W, H);
  const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x / 52, Y = y / 52, wx = X + 1.6 * noise(X * 0.9 + 7, Y * 0.9), wy = Y + 1.6 * noise(X * 0.9, Y * 0.9 + 19);
    const r = Math.abs(noise(wx * 1.5, wy * 1.5) - 0.5) * 2, r2 = Math.abs(noise(wx * 3.4 + 40, wy * 3.4) - 0.5) * 2;
    const v = Math.pow(1 - r, 9) + 0.35 * Math.pow(1 - r2, 12), o = (y * W + x) * 4;
    im.data[o] = 34 + 235 * Math.min(1, v * 1.1); im.data[o + 1] = 7 + 120 * Math.min(1, v * v * 0.9); im.data[o + 2] = 5 + 30 * v * v * v; im.data[o + 3] = 255;
  }
  cx.putImageData(im, 0, 0);
  return (fire = cv);
}
async function drawDisc(ctx, N) {
  const S = N / (2 * DISC_R), X = (m) => N / 2 + m * S, Y = (m) => N / 2 - m * S;
  ctx.fillStyle = '#071127'; ctx.fillRect(0, 0, N / 2, N);
  for (let r = 1.2; r < DISC_R; r += 2.6) { // mäkké svetelné kružnice
    for (const [w, a] of [[1.5, 0.16], [0.8, 0.3], [0.3, 0.75]]) { ctx.strokeStyle = `rgba(120,165,255,${a})`; ctx.lineWidth = w * S; ctx.beginPath(); ctx.arc(N / 2, N / 2, r * S, Math.PI / 2, Math.PI * 1.5); ctx.stroke(); }
  }
  ctx.drawImage(fireTex(), N / 2, 0, N / 2, N);
  for (const [who, s] of [['mato', -1], ['adam', 1]]) {
    ctx.save(); ctx.translate(X(s < 0 ? -ABOUT.w : 0), Y(ABOUT.top)); ctx.scale(ABOUT.w * S / 800, ABOUT.w * S / 800);
    const g = ctx.createLinearGradient(0, 0, 0, 1000);
    if (s < 0) { g.addColorStop(0, 'rgba(20,48,104,0.93)'); g.addColorStop(1, 'rgba(8,20,50,0.93)'); } else { g.addColorStop(0, 'rgba(112,34,14,0.93)'); g.addColorStop(1, 'rgba(44,11,8,0.94)'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, 800, 1000);
    await personHalf(ctx, who, 0, 800, 1000);
    ctx.restore();
  }
}

// zoznam skillov jedného z nás
function skills(ctx, who, w, h) {
  const s = CONTENT.people[who].skills;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = P.acc;
  const title = t(s.title);
  fit(ctx, title, w - 60, 40);
  ctx.fillText(title, 30, 40);
  ctx.fillRect(30, 96, w - 60, 4);
  const step = (h - 150) / s.items.length;
  ctx.fillStyle = P.ink; ctx.textBaseline = 'middle';
  s.items.forEach((it, i) => { fit(ctx, it, w - 60, 36, 600); ctx.fillText(it, 30, 130 + i * step + step / 2); });
}

async function draw(kind) {
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  let w, h;
  if (kind === 'disc') {
    w = h = 2560; cv.width = w; cv.height = h;
    await drawDisc(ctx, w);
  } else if (kind === 'center') {
    w = 1600; h = 1000; cv.width = w; cv.height = h;
    // teplý oranžovo-hnedý podklad ako na referencii
    const g = ctx.createRadialGradient(w / 2, h * 0.45, 60, w / 2, h / 2, w * 0.7);
    g.addColorStop(0, '#b4642a'); g.addColorStop(0.6, '#8a4a1e'); g.addColorStop(1, '#4a2410');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    await personHalf(ctx, 'mato', 0, w / 2, h);
    await personHalf(ctx, 'adam', w / 2, w / 2, h);
    // deliaca čiara medzi nami
    ctx.fillStyle = 'rgba(250,246,240,0.35)'; ctx.fillRect(w / 2 - 1.5, 60, 3, h - 120);
  } else if (kind === 'skillsL' || kind === 'skillsR') {
    w = 420; h = 840; cv.width = w; cv.height = h;
    if (CONFIG.mainStage === 'twoface' && kind === 'skillsR') grad(ctx, w, h, '#6a2010', '#2a0b08'); else grad(ctx, w, h, '#0e1a3c', '#1d3270');
    skills(ctx, kind === 'skillsL' ? 'mato' : 'adam', w, h);
  } else if (kind === 'friezeL' || kind === 'friezeR') { // Two-Face: pás ležiaci nad stenou projektov
    w = 1200; h = 174; cv.width = w; cv.height = h;
    const L = kind === 'friezeL', txt = t(CONTENT.people[L ? 'mato' : 'adam'].strip), g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, L ? '#2a55a8' : '#d04a1e'); g.addColorStop(1, L ? '#3b74dd' : '#7a1a14'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = P.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fit(ctx, txt, w - 110, 84); ctx.fillText(txt, w / 2, h / 2 + 4);
  } else if (kind === 'stripL' || kind === 'stripR') {
    w = 150; h = 960; cv.width = w; cv.height = h;
    const txt = t(CONTENT.people[kind === 'stripL' ? 'mato' : 'adam'].strip);
    grad(ctx, w, h, '#c8461e', '#7a1a14');
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = P.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fit(ctx, txt, h - 60, 70); ctx.fillText(txt, 0, 0);
    ctx.restore();
  } else { // work0 / work1 (krajné panely hlavného stageu) alebo work:<id>
    w = 1040; h = 720; cv.width = w; cv.height = h;
    const id = kind.startsWith('work:') ? kind.slice(5) : (kind === 'work0' ? CONTENT.order.mato[0] : CONTENT.order.adam[0]);
    const wk = CONTENT.works[id];
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    const im = await loadImg(wk.image);
    if (im) cover(ctx, im, 0, 0, w, h); else placeholder(ctx, 0, 0, w, h, false);
    arcs(ctx, w, h);
    const sh = ctx.createLinearGradient(0, h - 220, 0, h);
    sh.addColorStop(0, 'rgba(40,22,10,0)'); sh.addColorStop(1, 'rgba(40,22,10,0.85)');
    ctx.fillStyle = sh; ctx.fillRect(0, h - 220, w, 220);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = P.ink; fit(ctx, t(wk.title), w - 80, 58); ctx.fillText(t(wk.title), 40, h - 84);
    ctx.fillStyle = P.acc; fit(ctx, t(wk.sub), w - 80, 32, 400); ctx.fillText(t(wk.sub), 42, h - 36);
  }
  ledGrid(ctx, w, h);
  return cv;
}

const registry = []; // { kind, mat }
function toTex(cv) {
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// LED materiál: neosvetlený, mierne pod prahom bloomu -> text ostáva ostrý
export async function ledMaterial(kind) {
  const mat = new THREE.MeshBasicMaterial({ map: toTex(await draw(kind)), color: new THREE.Color(0.8, 0.8, 0.8), side: THREE.DoubleSide, toneMapped: false, fog: false });
  registry.push({ kind, mat });
  return mat;
}

// prekreslenie všetkých LED (zmena jazyka)
export async function refreshLEDs() {
  for (const r of registry) {
    const old = r.mat.map;
    r.mat.map = toTex(await draw(r.kind));
    r.mat.needsUpdate = true;
    old?.dispose();
  }
}

// štvoruholník z 4 rohov (TL, TR, BR, BL) s UV 0..1
export function quad(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
  g.setIndex([0, 3, 1, 1, 3, 2]);
  g.computeVertexNormals();
  return g;
}
