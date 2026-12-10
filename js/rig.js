// KAMERA: 1) kolmý pohľad zhora (90°)  2) prelet nad hlavami davu ku koncu móla  3) prechádzka:
// scroll = kamera ide dozadu uličkou, myš = otočenie k bočným stageom, klik na LED s prácou = priblíženie.
// Pohyb je vždy pomalý a plynulý: rýchlosť otáčania aj posunu má strop (config.js) a veľmi rýchle
// pohyby myši sa ignorujú – kamera počká, kým myš zastane, a až potom sa k nej pomaly otočí.
// Ladenie cez URL: ?skip=1 (hneď prechádzka), ?p=0.4 (pozícia 0..1), ?yaw=-0.8&pitch=0.2 (−1..1), ?fly=0.5 (zmrazený prelet)
//                  ?focus=unity (hneď priblížená práca), ?cam=x,h,y&look=x,h,y (voľná kamera v mapových súradniciach)
import * as THREE from 'three';
import { CONFIG, W } from './config.js';
import { CONTENT } from './content.js';

const C = CONFIG.camera;
const V = (a) => new THREE.Vector3(...a);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const deg = THREE.MathUtils.degToRad;
const Y = new THREE.Vector3(0, 1, 0);

// pružina so stropom rýchlosti: kritické tlmenie (bez prekmitu), rýchlosť nikdy nad vmax
function follow(s, key, target, dt, k, vmax) {
  const vk = key + 'V';
  const want = clamp((target - s[key]) * k, -vmax, vmax);
  s[vk] = (s[vk] ?? 0) + (want - (s[vk] ?? 0)) * (1 - Math.exp(-dt * 4 * k));
  s[key] += s[vk] * dt;
}

export function createRig(camera, dom) {
  const q = new URLSearchParams(location.search);
  const path = new THREE.CatmullRomCurve3(C.scrollPath.map(([x, h, y]) => V(W(x, y, h))), false, 'centripetal');
  const pathLen = path.getLength();
  const stageLook = V(W(C.lookAt[0], C.lookAt[2], C.lookAt[1]));
  const topPos = V(W(0, C.introCenterY, C.introHeight));
  const topLook = V(W(0, C.introCenterY, 0));

  const st = {
    mode: 'intro', // intro | fly | explore | back | toFocus | focus | fromFocus
    t: 0, p: 0, pT: 0,
    yaw: 0, pitch: 0, yawT: 0, pitchT: 0,
    tw: null, focusId: null,
  };
  // myš: poloha (−1..1), vyhladená rýchlosť (obrazovky/s), do kedy sa čaká po rýchlom pohybe
  const M = { x: 0, y: 0, cx: 0, cy: 0, t: 0, speed: 0, hold: 0, active: false, moved: false };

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
  const m4 = new THREE.Matrix4();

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
    up.set(0, 0, -1).lerp(Y, kk).normalize();
    camera.up.copy(up);
    camera.lookAt(look);
  }
  // póza prechádzky (pozícia + kam sa pozerá) pre aktuálne p/yaw/pitch
  function explorePose(outPos, outLook) {
    outPos.copy(path.getPoint(clamp(st.p, 0, 1)));
    dir.subVectors(stageLook, outPos);
    const yaw = Math.atan2(dir.x, -dir.z) + st.yaw * deg(C.maxYaw);
    const pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) + st.pitch * deg(C.maxPitch);
    outLook.set(outPos.x + Math.sin(yaw) * Math.cos(pitch), outPos.y + Math.sin(pitch), outPos.z - Math.cos(yaw) * Math.cos(pitch));
  }
  function applyExplore() {
    explorePose(camera.position, look);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
  }
  const quatLooking = (pos, target) => new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(pos, target, Y));

  // --- UI
  const intro = document.getElementById('intro');
  const topBtn = document.getElementById('top');
  const help = document.getElementById('help');
  const tip = document.getElementById('tip');
  const caption = document.getElementById('caption');
  const setUI = () => {
    document.body.dataset.mode = st.mode;
    intro?.classList.toggle('gone', st.mode !== 'intro');
    if (topBtn) topBtn.hidden = st.mode !== 'explore';
    if (help) help.hidden = st.mode !== 'explore';
    const showCap = st.mode === 'toFocus' || st.mode === 'focus';
    if (caption) {
      caption.hidden = !showCap;
      const w = CONTENT.works[st.focusId];
      if (showCap && w) { caption.querySelector('b').textContent = w.title; caption.querySelector('span').textContent = w.sub ?? ''; }
    }
    if (st.mode !== 'explore') setHover(null);
  };

  // --- klikateľné LED s prácami
  let targets = [];
  let hovered = null;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(clientX, clientY) {
    if (!targets.length) return null;
    ndc.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(targets, false)[0]?.object ?? null;
  }
  function setHover(obj) {
    hovered = obj;
    dom.style.cursor = obj ? 'pointer' : '';
    if (!tip) return;
    tip.hidden = !obj;
    if (obj) {
      const w = CONTENT.works[obj.userData.work];
      tip.innerHTML = `<b>${w?.title ?? ''}</b> · klikni pre priblíženie`;
      placeTip();
    }
  }
  // pri pravom okraji ide popisok naľavo od kurzora, aby sa neorezal
  function placeTip() {
    tip.style.left = M.cx + 'px'; tip.style.top = M.cy + 'px';
    tip.style.transform = M.cx > innerWidth - 300 ? 'translate(calc(-100% - 14px), 14px)' : '';
  }

  // stred, normála a rozmery LED vo svete -> miesto, odkiaľ LED vyplní obraz
  function focusPose(mesh) {
    mesh.updateWorldMatrix(true, false);
    const pa = mesh.geometry.attributes.position;
    const pts = [];
    for (let i = 0; i < pa.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(pa, i).applyMatrix4(mesh.matrixWorld));
    const center = pts.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    const n = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0])).normalize();
    // líce LED: strana k uličke a k divákom (bod na osi uličky o 40 m bližšie k divákom)
    const toAudience = new THREE.Vector3(-center.x, 0, 40);
    if (n.dot(toAudience) < 0) n.negate();
    n.y = 0; n.normalize(); // pozeráme vodorovne
    const right = new THREE.Vector3().crossVectors(Y, n).normalize();
    let w = 0, h = 0;
    for (const p of pts) { const d = p.clone().sub(center); w = Math.max(w, Math.abs(d.dot(right)) * 2); h = Math.max(h, Math.abs(d.y) * 2); }
    const vf = deg(camera.fov) / 2;
    const hf = Math.atan(Math.tan(vf) * camera.aspect);
    const dist = Math.max(h / 2 / Math.tan(vf), w / 2 / Math.tan(hf)) / (C.focusFill ?? 0.8);
    const pos = center.clone().addScaledVector(n, dist);
    return { pos, quat: quatLooking(pos, center) };
  }
  function tween(toPos, toQuat, after) {
    const p0 = camera.position.clone();
    const dist = p0.distanceTo(toPos);
    st.tw = {
      p0, q0: camera.quaternion.clone(), p1: toPos, q1: toQuat, t: 0,
      dur: (C.focusDuration ?? 2.6) * clamp(0.75 + dist / 160, 0.75, 1.3),
      lift: Math.min(10, dist * 0.12), after,
    };
  }
  function stepTween(dt) {
    const tw = st.tw;
    tw.t = Math.min(1, tw.t + dt / tw.dur);
    const u = ease(tw.t);
    camera.position.lerpVectors(tw.p0, tw.p1, u).addScaledVector(Y, tw.lift * Math.sin(Math.PI * u));
    camera.quaternion.slerpQuaternions(tw.q0, tw.q1, u);
    if (tw.t >= 1) { st.tw = null; tw.after(); }
  }
  function focus(mesh, instant = false) {
    if (st.mode !== 'explore' || !mesh) return;
    st.focusId = mesh.userData.work;
    const { pos, quat } = focusPose(mesh);
    st.mode = 'toFocus'; setUI();
    if (instant) { camera.position.copy(pos); camera.quaternion.copy(quat); st.mode = 'focus'; setUI(); return; }
    tween(pos, quat, () => { st.mode = 'focus'; setUI(); });
  }
  function unfocus() {
    if (st.mode !== 'focus' && st.mode !== 'toFocus') return;
    // späť presne tam, kde človek stál, a pohľad tam, kam sa pozeral
    const pos = new THREE.Vector3(), lk = new THREE.Vector3();
    explorePose(pos, lk);
    st.yawT = st.yaw; st.pitchT = st.pitch; st.yawV = st.pitchV = st.pV = 0;
    M.hold = performance.now() + (C.mouseSettle ?? 0.4) * 1000;
    st.mode = 'fromFocus'; setUI();
    tween(pos, quatLooking(pos, lk), () => { st.mode = 'explore'; setUI(); });
  }

  function enter() {
    if (st.mode !== 'intro') return;
    st.mode = 'fly'; st.t = 0; setUI();
  }
  function goTop() {
    if (st.mode !== 'explore') return;
    const p0 = camera.position.clone();
    // krivka ide zhora -> k aktuálnej pozícii; prehráva sa odzadu (u: 1 -> 0)
    st.backCurve = new THREE.CatmullRomCurve3([topPos.clone(), V(W(0, 140, 300)), p0.clone().add(new THREE.Vector3(0, 120, 60)), p0], false, 'centripetal');
    st.mode = 'back'; st.t = 0; setUI();
  }
  document.getElementById('enter')?.addEventListener('click', enter);
  topBtn?.addEventListener('click', goTop);
  document.getElementById('back')?.addEventListener('click', unfocus);

  // --- vstupy
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (st.mode === 'intro') { if (e.deltaY > 0) enter(); return; }
    if (st.mode === 'focus' || st.mode === 'toFocus') { unfocus(); return; }
    if (st.mode !== 'explore') return;
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    const step = C.wheelMaxStep ?? 120;
    st.pT = clamp(st.pT + clamp(px, -step, step) * C.scrollSpeed, 0, 1);
  }, { passive: false });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const nx = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1);
    const ny = clamp(-((e.clientY / innerHeight) * 2 - 1), -1, 1);
    const now = e.timeStamp;
    if (M.t) {
      const dt = clamp(now - M.t, 8, 50) / 1000; // aj prvý skok po pokoji sa počíta ako rýchly
      const inst = Math.hypot(nx - M.x, ny - M.y) / 2 / dt; // obrazovky za sekundu
      M.speed += (inst - M.speed) * (1 - Math.exp(-dt / 0.06));
      // stačí jeden prudký skok alebo vyhladená rýchlosť nad limitom
      if (Math.max(inst, M.speed) > (C.mouseFastSpeed ?? 2.2)) M.hold = now + (C.mouseSettle ?? 0.4) * 1000;
    }
    Object.assign(M, { x: nx, y: ny, cx: e.clientX, cy: e.clientY, t: now, active: true, moved: true });
  });
  dom.addEventListener('click', (e) => {
    if (st.mode === 'focus') { unfocus(); return; }
    if (st.mode === 'explore') focus(pick(e.clientX, e.clientY));
  });
  // dotyk: vodorovne = otáčanie, zvislo = pohyb uličkou, ťuk na LED = priblíženie
  let touch = null;
  dom.addEventListener('touchstart', (e) => { const t = e.touches[0]; M.active = false; touch = { x: t.clientX, y: t.clientY, yaw: st.yawT, p: st.pT }; }, { passive: true });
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
    if (e.key === 'Escape' || e.key === 'Backspace') { unfocus(); return; }
    if (e.key === 'Enter' || e.key === ' ') enter();
    if (st.mode !== 'explore') return;
    const k = e.key;
    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(k)) M.active = false;
    if (k === 'ArrowDown' || k === 's') st.pT = clamp(st.pT + 0.04, 0, 1);
    if (k === 'ArrowUp' || k === 'w') st.pT = clamp(st.pT - 0.04, 0, 1);
    if (k === 'ArrowLeft' || k === 'a') st.yawT = clamp(st.yawT - 0.2, -1, 1);
    if (k === 'ArrowRight' || k === 'd') st.yawT = clamp(st.yawT + 0.2, -1, 1);
    if (k === 'Home') goTop();
  });

  // mŕtva zóna v strede + mäkká krivka -> malé pohyby myši kamerou nehýbu
  const shape = (v) => {
    const dz = C.mouseDeadZone ?? 0;
    const a = Math.max(0, Math.abs(v) - dz) / (1 - dz);
    return Math.sign(v) * a * a * (3 - 2 * a);
  };

  // --- ladenie cez URL
  const free = q.get('cam');
  const freeze = q.has('fly') ? clamp(+q.get('fly'), 0, 1) : null;
  if (q.get('skip') === '1' || q.has('p') || q.has('focus')) {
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
    enter, goTop, focus, unfocus,
    // LED, na ktoré sa dá kliknúť (mesh.userData.work = id práce z content.js)
    setTargets(list) {
      targets = list;
      const f = q.get('focus');
      if (f) { applyExplore(); focus(targets.find((o) => o.userData.work === f), true); }
    },
    update(dt) {
      if (free) {
        const [x, h, y] = free.split(',').map(Number);
        const [lx, lh, ly] = (q.get('look') ?? `0,20,${C.lookAt[2]}`).split(',').map(Number);
        camera.position.set(...W(x, y, h)); camera.up.set(0, 1, 0); camera.lookAt(...W(lx, ly, lh));
        return;
      }
      if (st.tw) stepTween(dt);
      else if (st.mode === 'intro') applyIntro();
      else if (st.mode === 'fly') {
        st.t += dt / C.flyDuration;
        const u = freeze ?? Math.min(st.t, 1);
        applyFly(u);
        if (freeze === null && st.t >= 1) { st.mode = 'explore'; st.p = st.pT = 0; setUI(); }
      } else if (st.mode === 'back') {
        st.t += dt / 3.5;
        applyFly(1 - Math.min(st.t, 1), st.backCurve);
        if (st.t >= 1) { st.mode = 'intro'; st.yaw = st.yawT = 0; st.yawV = 0; setUI(); }
      } else if (st.mode === 'explore') {
        // kurzor nad LED s prácou -> kamera jemne zastane, aby obraz neutiekol spod myši
        const over = M.active ? pick(M.cx, M.cy) : null;
        if (over !== hovered) setHover(over);
        if (over) { st.yawT = st.yaw; st.pitchT = st.pitch; }
        // myš sa berie až keď sa upokojí (rýchle švihnutia sa ignorujú)
        else if (M.active && performance.now() >= M.hold) {
          const want = shape(M.x);
          // na tej istej polovici obrazovky sa kamera nevracia – na opačnú stranu sa otočí,
          // až keď kurzor prejde cez stred stránky
          const side = Math.sign(st.yawT);
          const holdSide = (C.mouseHoldSide ?? true) && side !== 0 && Math.sign(M.x) === side && Math.abs(want) < Math.abs(st.yawT);
          if (!holdSide) st.yawT = want;
          st.pitchT = shape(M.y);
        }
        const ts = C.turnSmooth ?? 1.6, turn = C.maxTurnSpeed ?? 16;
        follow(st, 'yaw', st.yawT, dt, ts, turn / C.maxYaw);
        follow(st, 'pitch', st.pitchT, dt, ts, (turn * 0.5) / Math.max(C.maxPitch, 1));
        follow(st, 'p', st.pT, dt, C.moveSmooth ?? 1.8, (C.maxMoveSpeed ?? 20) / pathLen);
        applyExplore();
        if (hovered && tip) placeTip();
      }
      if (Math.abs(st.p - lastP) > 1e-4) {
        lastP = st.p;
        // pre budúci ohňostroj za hlavným stageom (naviazaný na scroll)
        window.dispatchEvent(new CustomEvent('festival:progress', { detail: { p: st.p } }));
      }
    },
  };
}
