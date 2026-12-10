// KAMERA: 1) kolmý pohľad zhora (90°)  2) prelet nad hlavami davu ku koncu móla  3) prechádzka:
// scroll = kamera ide dozadu uličkou, myš = otočenie k bočným stageom (±75°).
// Ladenie cez URL: ?skip=1 (hneď prechádzka), ?p=0.4 (pozícia 0..1), ?yaw=-0.8&pitch=0.2 (−1..1), ?fly=0.5 (zmrazený prelet)
//                  ?cam=x,h,y&look=x,h,y (voľná kamera v mapových súradniciach)
import * as THREE from 'three';
import { CONFIG, W } from './config.js';

const C = CONFIG.camera;
const V = (a) => new THREE.Vector3(...a);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createRig(camera, dom) {
  const q = new URLSearchParams(location.search);
  const path = new THREE.CatmullRomCurve3(C.scrollPath.map(([x, h, y]) => V(W(x, y, h))), false, 'centripetal');
  const stageLook = V(W(C.lookAt[0], C.lookAt[2], C.lookAt[1]));
  const topPos = V(W(0, C.introCenterY, C.introHeight));
  const topLook = V(W(0, C.introCenterY, 0));

  const st = {
    mode: 'intro', // intro | fly | explore | back
    t: 0, p: 0, pT: 0,
    yaw: 0, pitch: 0, yawT: 0, pitchT: 0,
    flyFrom: null,
  };

  // let zhora: z výšky dozadu nad dav, klesanie a prelet nad hlavami až na koniec móla
  const start = path.getPoint(0);
  const flyCurve = new THREE.CatmullRomCurve3([
    topPos.clone(),
    V(W(0, C.introCenterY - 60, 330)),
    V(W(0, 120, 150)),
    V(W(0, 230, 40)),
    V(W(0, 300, 18)),
    start.clone(),
  ], false, 'centripetal');

  const up = new THREE.Vector3(), look = new THREE.Vector3(), dir = new THREE.Vector3();

  function applyIntro() {
    camera.position.copy(topPos);
    camera.up.set(0, 0, -1);
    camera.lookAt(topLook);
  }
  function applyFly(u, curve = flyCurve) {
    const e = ease(u);
    camera.position.copy(curve.getPoint(e));
    const k = clamp((e - 0.05) / 0.75, 0, 1);
    const kk = k * k * (3 - 2 * k);
    look.lerpVectors(topLook, stageLook, kk);
    up.set(0, 0, -1).lerp(new THREE.Vector3(0, 1, 0), kk).normalize();
    camera.up.copy(up);
    camera.lookAt(look);
  }
  function applyExplore() {
    const pos = path.getPoint(clamp(st.p, 0, 1));
    camera.position.copy(pos);
    dir.subVectors(stageLook, pos);
    const baseYaw = Math.atan2(dir.x, -dir.z);
    const basePitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    const yaw = baseYaw + st.yaw * THREE.MathUtils.degToRad(C.maxYaw);
    const pitch = basePitch + st.pitch * THREE.MathUtils.degToRad(C.maxPitch);
    camera.up.set(0, 1, 0);
    look.set(pos.x + Math.sin(yaw) * Math.cos(pitch), pos.y + Math.sin(pitch), pos.z - Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(look);
  }

  const intro = document.getElementById('intro');
  const topBtn = document.getElementById('top');
  const help = document.getElementById('help');
  const setUI = () => {
    document.body.dataset.mode = st.mode;
    intro?.classList.toggle('gone', st.mode !== 'intro');
    if (topBtn) topBtn.hidden = st.mode !== 'explore';
    if (help) help.hidden = st.mode !== 'explore';
  };

  function enter() {
    if (st.mode !== 'intro') return;
    st.mode = 'fly'; st.t = 0; setUI();
  }
  function goTop() {
    if (st.mode !== 'explore') return;
    // spätný let: z aktuálnej pozície hore
    const p0 = camera.position.clone();
    // krivka ide zhora -> k aktuálnej pozícii; prehráva sa odzadu (u: 1 -> 0)
    st.backCurve = new THREE.CatmullRomCurve3([topPos.clone(), V(W(0, 140, 300)), p0.clone().add(new THREE.Vector3(0, 120, 60)), p0], false, 'centripetal');
    st.mode = 'back'; st.t = 0; setUI();
  }
  document.getElementById('enter')?.addEventListener('click', enter);
  topBtn?.addEventListener('click', goTop);

  // --- vstupy
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (st.mode === 'intro') { if (e.deltaY > 0) enter(); return; }
    if (st.mode !== 'explore') return;
    st.pT = clamp(st.pT + e.deltaY * C.scrollSpeed, 0, 1);
  }, { passive: false });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    // mŕtva zóna v strede + mäkká krivka -> malé pohyby myši kamerou nehýbu
    const dz = C.mouseDeadZone ?? 0;
    const shape = (v) => { const a = Math.max(0, Math.abs(v) - dz) / (1 - dz); return Math.sign(v) * a * a * (3 - 2 * a); };
    st.yawT = shape(clamp((e.clientX / innerWidth) * 2 - 1, -1, 1));
    st.pitchT = shape(clamp(-((e.clientY / innerHeight) * 2 - 1), -1, 1));
  });
  // dotyk: vodorovne = otáčanie, zvislo = pohyb uličkou
  let touch = null;
  dom.addEventListener('touchstart', (e) => { const t = e.touches[0]; touch = { x: t.clientX, y: t.clientY, yaw: st.yawT, p: st.pT }; }, { passive: true });
  dom.addEventListener('touchmove', (e) => {
    if (!touch) return;
    const t = e.touches[0];
    const dx = (t.clientX - touch.x) / innerWidth, dy = (t.clientY - touch.y) / innerHeight;
    if (st.mode === 'intro') { if (dy < -0.08) enter(); return; }
    if (st.mode !== 'explore') return;
    st.yawT = clamp(touch.yaw - dx * 2, -1, 1);
    st.pT = clamp(touch.p - dy * 0.6, 0, 1);
  }, { passive: true });
  dom.addEventListener('touchend', () => { touch = null; });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') enter();
    if (st.mode !== 'explore') return;
    if (e.key === 'ArrowDown' || e.key === 's') st.pT = clamp(st.pT + 0.04, 0, 1);
    if (e.key === 'ArrowUp' || e.key === 'w') st.pT = clamp(st.pT - 0.04, 0, 1);
    if (e.key === 'ArrowLeft' || e.key === 'a') st.yawT = clamp(st.yawT - 0.2, -1, 1);
    if (e.key === 'ArrowRight' || e.key === 'd') st.yawT = clamp(st.yawT + 0.2, -1, 1);
    if (e.key === 'Home') goTop();
  });

  // --- ladenie cez URL
  const free = q.get('cam');
  const freeze = q.has('fly') ? clamp(+q.get('fly'), 0, 1) : null;
  if (q.get('skip') === '1' || q.has('p')) {
    st.mode = 'explore';
    st.p = st.pT = clamp(+(q.get('p') ?? 0), 0, 1);
    st.yaw = st.yawT = clamp(+(q.get('yaw') ?? 0), -1, 1);
    st.pitch = st.pitchT = clamp(+(q.get('pitch') ?? 0), -1, 1);
  }
  if (freeze !== null) st.mode = 'fly';
  if (q.has('cam')) st.mode = 'free';
  setUI();

  let lastP = -1;
  return {
    state: st,
    enter, goTop,
    update(dt) {
      if (free) {
        const [x, h, y] = free.split(',').map(Number);
        const [lx, lh, ly] = (q.get('look') ?? `0,20,${C.lookAt[2]}`).split(',').map(Number);
        camera.position.set(...W(x, y, h)); camera.up.set(0, 1, 0); camera.lookAt(...W(lx, ly, lh));
        return;
      }
      if (st.mode === 'intro') applyIntro();
      else if (st.mode === 'fly') {
        st.t += dt / C.flyDuration;
        const u = freeze ?? Math.min(st.t, 1);
        applyFly(u);
        if (freeze === null && st.t >= 1) { st.mode = 'explore'; st.p = st.pT = 0; setUI(); }
      } else if (st.mode === 'back') {
        st.t += dt / 3.5;
        applyFly(1 - Math.min(st.t, 1), st.backCurve);
        if (st.t >= 1) { st.mode = 'intro'; st.yaw = st.yawT = 0; setUI(); }
      } else {
        const a = 1 - Math.exp(-dt * 4);
        st.p += (st.pT - st.p) * a;
        const ts = C.turnSmooth ?? 3;
        st.yaw += (st.yawT - st.yaw) * (1 - Math.exp(-dt * ts));
        st.pitch += (st.pitchT - st.pitch) * (1 - Math.exp(-dt * ts));
        applyExplore();
      }
      if (Math.abs(st.p - lastP) > 1e-4) {
        lastP = st.p;
        // pre budúci ohňostroj za hlavným stageom (naviazaný na scroll)
        window.dispatchEvent(new CustomEvent('festival:progress', { detail: { p: st.p } }));
      }
    },
  };
}
