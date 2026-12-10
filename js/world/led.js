// LED obsah kreslený do canvasu -> textúra. Každý panel má vlastný canvas, takže text nikdy nepretečie cez medzeru.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { CONTENT } from '../content.js';

const FONT = '"Bahnschrift", "DIN Alternate", "Arial Narrow", Arial, sans-serif';
const P = CONFIG.palette;

const loadImg = (src) => new Promise((res) => {
  if (!src) return res(null);
  const im = new Image();
  im.onload = () => res(im);
  im.onerror = () => res(null);
  im.src = src;
});

function rgb(hex, k = 1) {
  const c = new THREE.Color(hex);
  return `rgb(${Math.round(c.r * 255 * k)},${Math.round(c.g * 255 * k)},${Math.round(c.b * 255 * k)})`;
}

function grad(ctx, w, h, c0, c1, diag = false) {
  const g = diag ? ctx.createLinearGradient(0, 0, w * 0.3, h) : ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, c0); g.addColorStop(1, c1);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

// zmenší písmo, kým sa text nezmestí do šírky
function fit(ctx, text, maxW, size, weight = 700) {
  while (size > 8) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    if (ctx.measureText(text).width <= maxW) break;
    size -= 1;
  }
  return size;
}

function cover(ctx, im, x, y, w, h) {
  if (!im) return;
  const s = Math.max(w / im.width, h / im.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h);
}

// LED mriežka (pixely panelu)
function ledGrid(ctx, w, h) {
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let x = 0; x < w; x += 5) ctx.fillRect(x, 0, 1, h);
  for (let y = 0; y < h; y += 5) ctx.fillRect(0, y, w, 1);
}

async function draw(kind) {
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  let w, h;
  if (kind === 'center') {
    w = 1200; h = 750; cv.width = w; cv.height = h;
    grad(ctx, w, h, rgb(P.glow, 0.18), rgb(P.glow, 0.55), true);
    const pw = 320, ph = 400, x0 = (w - 2 * pw - 60) / 2;
    for (let i = 0; i < 2; i++) {
      const person = CONTENT.people[i];
      const x = x0 + i * (pw + 60);
      const im = await loadImg(person.photo);
      if (im) cover(ctx, im, x, 50, pw, ph);
      else {
        ctx.fillStyle = '#322e46'; ctx.fillRect(x, 50, pw, ph);
        ctx.fillStyle = '#55506e';
        ctx.beginPath(); ctx.arc(x + pw / 2, 185, 64, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x + pw / 2, 400, 120, 120, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#aaa5be'; ctx.font = `400 26px ${FONT}`; ctx.textAlign = 'center';
        ctx.fillText('foto Adam', x + pw / 2, 420);
      }
      ctx.fillStyle = P.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      fit(ctx, person.name, pw + 40, 44);
      ctx.fillText(person.name, x + pw / 2, 485);
    }
    ctx.fillStyle = P.acc; ctx.textAlign = 'center';
    fit(ctx, CONTENT.tagline, w - 120, 52, 600);
    ctx.fillText(CONTENT.tagline, w / 2, 580);
    ctx.fillStyle = P.ink; ctx.font = `400 34px ${FONT}`;
    ctx.fillText(CONTENT.school, w / 2, 665);
  } else if (kind === 'skillsL' || kind === 'skillsR') {
    w = 420; h = 840; cv.width = w; cv.height = h;
    const s = kind === 'skillsL' ? CONTENT.skillsLeft : CONTENT.skillsRight;
    grad(ctx, w, h, rgb(P.cool, 0.12), rgb(P.cool, 0.45));
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = P.acc;
    fit(ctx, s.title, w - 60, 40);
    ctx.fillText(s.title, 30, 40);
    ctx.fillRect(30, 96, w - 60, 4);
    const step = (h - 150) / s.items.length;
    ctx.fillStyle = P.ink; ctx.textBaseline = 'middle';
    s.items.forEach((it, i) => { fit(ctx, it, w - 60, 36, 600); ctx.fillText(it, 30, 130 + i * step + step / 2); });
  } else if (kind === 'stripL' || kind === 'stripR') {
    w = 150; h = 960; cv.width = w; cv.height = h;
    const txt = kind === 'stripL' ? CONTENT.stripLeft : CONTENT.stripRight;
    grad(ctx, w, h, rgb(P.glow, 0.6), rgb(P.acc, 0.25));
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = P.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fit(ctx, txt, h - 60, 70); ctx.fillText(txt, 0, 0);
    ctx.restore();
  } else { // work0 / work1 alebo work:<id>
    w = 1040; h = 720; cv.width = w; cv.height = h;
    const id = kind.startsWith('work:') ? kind.slice(5) : CONTENT.mainStageWorks[+kind.slice(-1)];
    const wk = CONTENT.works[id];
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    cover(ctx, await loadImg(wk.image), 0, 0, w, h);
    ctx.fillStyle = 'rgba(64,35,15,0.8)'; ctx.fillRect(0, h - 120, w, 120);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = P.ink; fit(ctx, wk.title, w - 80, 54); ctx.fillText(wk.title, 40, h - 82);
    ctx.fillStyle = P.acc; ctx.font = `400 32px ${FONT}`; ctx.fillText(wk.sub, 42, h - 34);
  }
  ledGrid(ctx, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// LED materiál: neosvetlený, mierne pod prahom bloomu -> text ostáva ostrý
export async function ledMaterial(kind) {
  const map = await draw(kind);
  return new THREE.MeshBasicMaterial({ map, color: new THREE.Color(0.8, 0.8, 0.8), side: THREE.DoubleSide, toneMapped: false, fog: false });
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
