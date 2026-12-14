// KAMERA: 1) kolmý pohľad zhora (90°)  2) prelet nad davom na hlavný stage  3) zastávky.
// Voľný pohyb (scroll/myš) už nie je. Kamera stojí na ZASTÁVKACH: home (hlavný stage), about (detail hlavnej LED)
// a jedna zastávka pre každú prácu. Medzi nimi sa ide šípkami, hornou lištou alebo klikom na LED:
// švih (rýchly stred, oblúk nad davom, náklon do zákruty) a na konci prekmit + zatrasenie, kamera sa trochu vráti
// a dosadne na miesto. Na konci radu sa kamera len pruží (rubber band).
// Graf: home -> vľavo Martinove práce, vpravo Adamove, dole spoločné (content.js -> order).
// Udalosti na window: festival:depart {id} (odchod), festival:arrive {id} (príchod), festival:focus/unfocus (stránka projektu).
// Ladenie cez URL: ?skip=1 (hneď hlavný stage), ?w=<id> (hneď zastávka), ?fly=0.5 (zmrazený prelet),
//                  ?cam=x,h,y&look=x,h,y (voľná kamera v mapových súradniciach)
import * as THREE from 'three';
import { CONFIG, W } from './config.js';
import { CONTENT } from './content.js';

const C = CONFIG.camera;
const T = C.travel;
const V = (a) => new THREE.Vector3(...a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const deg = THREE.MathUtils.degToRad;
const Y = new THREE.Vector3(0, 1, 0);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// priebeh presunu 0..1 s prekmitom o: švih do 1+o, potom zatrasenie (späť pod cieľ a dosadnutie)
const SWING = 0.58;
function swing(s, o) {
  if (s < SWING) return ease(Math.pow(s / SWING, 0.75)) * (1 + o); // rýchly rozbeh (odozva hneď po kliku)
  const x = (s - SWING) / (1 - SWING);
  return 1 + o * Math.cos(2.5 * Math.PI * x) * Math.exp(-4.2 * x * x);
}

// --- graf zastávok
const O = CONTENT.order;
export const GROUP_OF = {};
for (const g of ['mato', 'adam', 'joint']) O[g].forEach((id) => { GROUP_OF[id] = g; });
// susedia: id | 'edge' (koniec radu – len pruženie) | null (smer nie je)
export function neighbors(id) {
  if (id === 'home' || id === 'about') return { left: O.mato[0], right: O.adam[0], down: O.joint[0], up: null };
  const g = GROUP_OF[id], list = O[g], i = list.indexOf(id);
  const next = list[i + 1] ?? 'edge', prev = i > 0 ? list[i - 1] : 'home';
  if (g === 'mato') return { left: next, right: prev, up: null, down: null };
  if (g === 'adam') return { right: next, left: prev, up: null, down: null };
  return { down: next, up: prev, left: null, right: null };
}

// vertikálne FOV: pri užšom okne širšie, aby sa stage zmestil na šírku ako na 16:9
export const baseFov = (aspect) =>
  Math.min(96, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(deg(C.fov / 2)) * Math.max(1, (16 / 9) / aspect))));

export function createRig(camera, dom) {
  const q = new URLSearchParams(location.search);
  const homePos = V(W(C.home.pos[0], C.home.pos[2], C.home.pos[1]));
  const homeLook = V(W(C.home.look[0], C.home.look[2], C.home.look[1]));
  const topPos = V(W(0, C.introCenterY, C.introHeight));
  const topLook = V(W(0, C.introCenterY, 0));
  const m4 = new THREE.Matrix4();
  const quatLooking = (pos, target) => new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(pos, target, Y));

  const st = { mode: 'intro', t: 0, at: null, tw: null, nudge: null };
  let fov0 = baseFov(camera.aspect);
  const setFov = (f) => { camera.fov = f; camera.updateProjectionMatrix(); };
  setFov(fov0);

  // let zhora: z výšky dozadu nad dav, klesanie a prelet nad hlavami až na hlavný záber
  const flyCurve = new THREE.CatmullRomCurve3([
    topPos.clone(),
    V(W(0, C.introCenterY - 60, 330)),
    V(W(0, 120, 150)),
    V(W(0, 205, 52)),
    V(W(0, 252, 24)),
    homePos.clone(),
  ], false, 'centripetal');
  const look = new THREE.Vector3(), up = new THREE.Vector3();
  function applyIntro() { camera.position.copy(topPos); camera.up.set(0, 0, -1); camera.lookAt(topLook); }
  function applyFly(u) {
    const e = ease(u);
    camera.position.copy(flyCurve.getPoint(e));
    const k = clamp((e - 0.05) / 0.75, 0, 1), kk = k * k * (3 - 2 * k);
    look.lerpVectors(topLook, homeLook, kk);
    up.set(0, 0, -1).lerp(Y, kk).normalize();
    camera.up.copy(up);
    camera.lookAt(look);
  }

  // --- klikateľné LED (mesh.userData.work = id práce, mesh.userData.stop = 'about')
  let targets = [];
  // náhľady prác na hlavnom stagei (userData.preview) sú len odkaz – zastávka je pri vlastnom stagei práce
  const ledOf = (id) => targets.find((o) => (o.userData.work === id && !o.userData.preview) || o.userData.stop === id);
  const custom = {}; // zastávky bez LED (MMB): id -> () => { pos, look }

  // miesto pred LED, odkiaľ LED vyplní obraz
  function focusPose(mesh) {
    mesh.updateWorldMatrix(true, false);
    const pa = mesh.geometry.attributes.position;
    const pts = [];
    for (let i = 0; i < pa.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(pa, i).applyMatrix4(mesh.matrixWorld));
    const center = pts.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    const n = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0])).normalize();
    // líce LED: strana k hlavnej kamere / k uličke
    const toward = new THREE.Vector3().subVectors(homePos, center).setY(0);
    if (Math.abs(center.x) > 20 && center.z > -350) toward.set(-center.x, 0, 0); // bočné stage: k uličke
    const fr = mesh.userData.front; // ak stage vie, kam sa pozerá, má prednosť
    if (fr) toward.copy(fr);
    if (n.dot(toward) < 0) n.negate();
    n.y = 0; n.normalize();
    const right = new THREE.Vector3().crossVectors(Y, n).normalize();
    let w = 0, h = 0;
    for (const p of pts) { const d = p.clone().sub(center); w = Math.max(w, Math.abs(d.dot(right)) * 2); h = Math.max(h, Math.abs(d.y) * 2); }
    const vf = deg(fov0) / 2;
    const hf = Math.atan(Math.tan(vf) * camera.aspect);
    const dist = Math.max(h / 2 / Math.tan(vf), w / 2 / Math.tan(hf)) / (C.focusFill ?? 0.78);
    const pos = center.clone().addScaledVector(n, dist);
    return { pos, quat: quatLooking(pos, center) };
  }
  function poseOf(id) {
    if (id === 'home') return { pos: homePos.clone(), quat: quatLooking(homePos, homeLook) };
    if (custom[id]) { const c = custom[id](); return { pos: c.pos, quat: quatLooking(c.pos, c.look) }; }
    const mesh = ledOf(id);
    return mesh ? focusPose(mesh) : null;
  }

  // --- presun so švihom
  const tmpQ = new THREE.Quaternion(), rollQ = new THREE.Quaternion(), Zax = new THREE.Vector3(0, 0, 1);
  function travel(to) {
    const p0 = camera.position.clone(), q0 = camera.quaternion.clone();
    const dirV = new THREE.Vector3().subVectors(to.pos, p0);
    const dist = dirV.length();
    const dq = to.quat.clone().multiply(q0.clone().invert());
    if (dq.w < 0) { dq.x *= -1; dq.y *= -1; dq.z *= -1; dq.w *= -1; }
    const angle = 2 * Math.acos(clamp(dq.w, -1, 1));
    const axis = angle > 1e-4 ? new THREE.Vector3(dq.x, dq.y, dq.z).normalize() : new THREE.Vector3(0, 1, 0);
    const f0 = new THREE.Vector3(0, 0, -1).applyQuaternion(q0), f1 = new THREE.Vector3(0, 0, -1).applyQuaternion(to.quat);
    const turn = new THREE.Vector3().crossVectors(f0, f1).y; // > 0 = zákruta doľava
    const rm = reduced.matches;
    const span = clamp(dist / 300 + angle / Math.PI * 0.35, 0, 1);
    st.tw = {
      p0, q0, p1: to.pos, q1: to.quat, dirV, dist, axis, angle, s: 0,
      dur: rm ? 0.45 : T.minDur + (T.maxDur - T.minDur) * span,
      oP: rm || dist < 0.01 ? 0 : Math.min(T.overshoot * dist, T.overshootMax) / dist,
      oR: rm || angle < 0.01 ? 0 : Math.min(0.25, deg(T.turnOvershoot) / angle),
      lift: rm ? 0 : Math.min(T.liftMax, dist * T.lift),
      bank: rm ? 0 : deg(T.bank) * Math.sign(turn) * clamp(angle / deg(60), 0, 1),
      kick: rm ? 0 : T.fovKick * clamp(dist / 120, 0, 1),
    };
  }
  function stepTravel(dt) {
    const tw = st.tw;
    tw.s = Math.min(1, tw.s + dt / tw.dur);
    const rm = reduced.matches;
    const uP = rm ? ease(tw.s) : swing(tw.s, tw.oP);
    const uR = rm ? ease(tw.s) : swing(tw.s, tw.oR);
    const u0 = rm ? ease(tw.s) : Math.min(1, swing(tw.s, 0)); // bez prekmitu – pre oblúk, náklon, FOV
    const bump = Math.sin(Math.PI * u0);
    camera.position.copy(tw.p0).addScaledVector(tw.dirV, uP).addScaledVector(Y, tw.lift * bump * bump);
    if (uR <= 1) camera.quaternion.slerpQuaternions(tw.q0, tw.q1, uR);
    else camera.quaternion.copy(tw.q1).premultiply(tmpQ.setFromAxisAngle(tw.axis, (uR - 1) * tw.angle));
    if (tw.bank) camera.quaternion.multiply(rollQ.setFromAxisAngle(Zax, tw.bank * bump));
    setFov(fov0 + tw.kick * bump);
    if (tw.s >= 1) { st.tw = null; setFov(fov0); arrive(); }
  }

  // --- zastávky
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
  function arrive() {
    st.mode = 'stop';
    const pose = poseOf(st.at);
    if (pose) { camera.position.copy(pose.pos); camera.quaternion.copy(pose.quat); }
    camera.up.set(0, 1, 0);
    syncUI();
    emit('festival:arrive', { id: st.at });
    if (CONTENT.works[st.at]) emit('festival:focus', { id: st.at });
  }
  function go(id, { push = true, instant = false } = {}) {
    if (st.mode === 'intro' || st.mode === 'fly' || st.mode === 'free') return;
    if (id === st.at && st.mode === 'stop') return;
    const pose = poseOf(id);
    if (!pose) return;
    const from = st.at;
    st.at = id; st.nudge = null;
    if (from && CONTENT.works[from]) emit('festival:unfocus', { id: from });
    emit('festival:depart', { id, from });
    if (push) {
      const u = new URL(location.href);
      if (id === 'home') u.searchParams.delete('w'); else u.searchParams.set('w', id);
      u.searchParams.delete('focus'); u.searchParams.delete('skip');
      history.pushState({ w: id }, '', u);
    }
    if (instant) { st.tw = null; arrive(); return; }
    st.mode = 'travel'; syncUI();
    travel(pose);
  }
  // šípka: krok v grafe; na konci radu pruženie
  function step(dirName) {
    if (st.mode !== 'stop' && st.mode !== 'travel') return;
    const n = neighbors(st.at)[dirName];
    if (!n) return;
    if (n === 'edge') { nudge(dirName); return; }
    go(n);
  }
  function nudge(dirName) {
    if (st.mode !== 'stop' || reduced.matches) return;
    const r = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).setY(0).normalize();
    const d = { left: r.clone().negate(), right: r, up: f, down: f.clone().negate() }[dirName];
    st.nudge = { base: camera.position.clone(), d, s: 0 };
    emit('festival:edge', { dir: dirName });
  }

  function enter() {
    if (st.mode !== 'intro') return;
    st.mode = 'fly'; st.t = 0; syncUI();
  }
  document.getElementById('enter')?.addEventListener('click', enter);

  // --- UI stav (body[data-mode], tooltip)
  const intro = document.getElementById('intro');
  const tip = document.getElementById('tip');
  function syncUI() {
    document.body.dataset.mode = st.mode;
    document.body.dataset.at = st.at ?? '';
    intro?.classList.toggle('gone', st.mode !== 'intro');
    if (st.mode !== 'stop') setHover(null);
  }
  let hovered = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const M = { cx: 0, cy: 0, active: false };
  function pick(x, y) {
    if (!targets.length) return null;
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(targets, false)[0]?.object ?? null;
    if (!hit) return null;
    const id = hit.userData.work ?? hit.userData.stop;
    return id === st.at ? null : hit; // na LED, pri ktorej stojíme, sa neklikám
  }
  let tipText = () => '';
  function setHover(obj) {
    hovered = obj;
    dom.style.cursor = obj ? 'pointer' : '';
    if (!tip) return;
    tip.hidden = !obj;
    if (obj) { tip.innerHTML = tipText(obj.userData.work ?? obj.userData.stop); placeTip(); }
  }
  function placeTip() {
    tip.style.left = M.cx + 'px'; tip.style.top = M.cy + 'px';
    tip.style.transform = M.cx > innerWidth - 300 ? 'translate(calc(-100% - 14px), 14px)' : '';
  }

  // --- vstupy
  dom.addEventListener('wheel', (e) => {
    if (st.mode === 'intro') { e.preventDefault(); if (e.deltaY > 0) enter(); }
  }, { passive: false });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    Object.assign(M, { cx: e.clientX, cy: e.clientY, active: true });
  });
  dom.addEventListener('click', (e) => {
    if (st.mode !== 'stop') return;
    const hit = pick(e.clientX, e.clientY);
    if (hit) go(hit.userData.work ?? hit.userData.stop);
  });
  // dotyk: ťah doľava/doprava/hore = krok, ťuk na LED = presun
  let touch = null;
  window.addEventListener('touchstart', (e) => { const p = e.touches[0]; touch = { x: p.clientX, y: p.clientY }; }, { passive: true });
  window.addEventListener('touchend', (e) => {
    if (!touch) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - touch.x, dy = p.clientY - touch.y; touch = null;
    if (st.mode === 'intro') { if (dy < -50) enter(); return; }
    if (document.getElementById('lightbox')?.hidden === false) return;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 'right' : 'left');
    else if (e.target === dom && Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.5) step(dy < 0 ? 'down' : 'up');
  }, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (document.getElementById('lightbox')?.hidden === false) return;
    if (st.mode === 'intro' && (e.key === 'Enter' || e.key === ' ')) { if (document.activeElement?.id !== 'enter') enter(); return; }
    if (e.key === 'Escape' || e.key === 'Home') { go('home'); return; }
    const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    if (!d || !st.at) return;
    if (!neighbors(st.at)[d]) return; // napr. šípka dole na stránke projektu ostane scrollom
    e.preventDefault();
    step(d);
  });
  window.addEventListener('popstate', () => {
    const id = new URLSearchParams(location.search).get('w') ?? 'home';
    go(id, { push: false });
  });
  addEventListener('resize', () => {
    fov0 = baseFov(camera.aspect);
    if (st.mode === 'stop') arrive(); else if (!st.tw) setFov(fov0);
  });

  // --- ladenie cez URL
  const free = q.get('cam');
  const freeze = q.has('fly') ? clamp(+q.get('fly'), 0, 1) : null;
  const startAt = q.get('w') ?? q.get('focus') ?? (q.get('skip') === '1' ? 'home' : null);
  if (freeze !== null) st.mode = 'fly';
  if (free) st.mode = 'free';
  syncUI();

  return {
    state: st,
    enter, go, step, neighbors,
    setTipText(fn) { tipText = fn; },
    addStop(id, fn) { custom[id] = fn; },
    setTargets(list) {
      targets = list;
      if (startAt && st.mode === 'intro') { st.mode = 'stop'; st.at = null; go(poseOf(startAt) ? startAt : 'home', { push: false, instant: true }); }
    },
    update(dt) {
      if (free) {
        const [x, h, y] = free.split(',').map(Number);
        const [lx, lh, ly] = (q.get('look') ?? `${C.home.look[0]},${C.home.look[1]},${C.home.look[2]}`).split(',').map(Number);
        camera.position.set(...W(x, y, h)); camera.up.set(0, 1, 0); camera.lookAt(...W(lx, ly, lh));
        return;
      }
      if (st.tw) stepTravel(dt);
      else if (st.mode === 'intro') applyIntro();
      else if (st.mode === 'fly') {
        st.t += dt / C.flyDuration;
        applyFly(freeze ?? Math.min(st.t, 1));
        if (freeze === null && st.t >= 1) { st.at = 'home'; emit('festival:depart', { id: 'home', from: null }); arrive(); }
      } else if (st.mode === 'stop') {
        if (st.nudge) { // rubber band: odtiahne sa a pruží späť
          const n = st.nudge;
          n.s = Math.min(1, n.s + dt / 0.55);
          const off = 1.8 * Math.sin(2.2 * Math.PI * n.s) * Math.exp(-4 * n.s);
          camera.position.copy(n.base).addScaledVector(n.d, off);
          if (n.s >= 1) { camera.position.copy(n.base); st.nudge = null; }
        }
        const over = M.active ? pick(M.cx, M.cy) : null;
        if (over !== hovered) setHover(over);
        if (hovered && tip) placeTip();
      }
    },
  };
}
