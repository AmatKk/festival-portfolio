// KAMERA: 1) kolmý pohľad zhora (90°)  2) prelet nad davom na hlavný stage  3) zastávky.
// Kamera stojí na ZASTÁVKACH: top (pohľad zhora), home (hlavný stage), about (detail hlavnej LED) a jedna zastávka
// pre každú prácu. Práce stoja vedľa seba v rade s hlavným stageom (Martin vľavo, Adam vpravo), spoločné sú
// na druhej strane davu, čelom k nim (content.js -> order, config.js -> slots).
//
// PRESUN (ako v graph editore animátora): poloha aj otočenie majú jeden kľúč prekmitu a za ním plynulé dosadnutie
// (stále plochejšia krivka, bez druhého zakmitnutia). Otočenie je časovo posunuté za polohou (váha hlavy kamery),
// pri presune do strany sa kamera jemne natočí do smeru pohybu a pri otáčaní sa mierne nakloní.
//
// NA ZASTÁVKE: koliesko / dva prsty = priblíženie, myš / ťah jedným prstom (pri priblížení) = obzretie stageu.
// Udalosti na window: festival:depart {id, from}, festival:arrive {id}, festival:focus/unfocus (práca), festival:edge.
// Ladenie cez URL: ?skip=1 (hneď hlavný stage), ?w=<id> (hneď zastávka), ?fly=0.5 (zmrazený prelet),
//                  ?cam=x,h,y&look=x,h,y (voľná kamera v mapových súradniciach)
import * as THREE from 'three';
import { CONFIG, W } from './config.js';
import { CONTENT } from './content.js';

const C = CONFIG.camera;
const T = C.travel;
const Z = C.zoom;
const V = (a) => new THREE.Vector3(...a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const deg = THREE.MathUtils.degToRad;
const Y = new THREE.Vector3(0, 1, 0);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// Krivka jedného kanála: od `start` sa rozbehne, v `peak` je kľúč prekmitu (1 + o),
// potom kriticky tlmené dosadnutie na 1 (začína plocho, slope stále klesá, žiadny návrat pod cieľ).
function channel(s, start, peak, o) {
  if (s <= start) return 0;
  if (s < peak) return (1 + o) * ease(Math.pow((s - start) / (peak - start), 0.82));
  const x = (s - peak) / (1 - peak), k = 6;
  return 1 + o * (1 + k * x) * Math.exp(-k * x);
}

// --- graf zastávok
const O = CONTENT.order;
export const GROUP_OF = {};
for (const g of ['mato', 'adam', 'joint']) O[g].forEach((id) => { GROUP_OF[id] = g; });
// susedia: id | 'edge' (koniec radu – len pruženie) | null (smer nie je)
export function neighbors(id) {
  if (id === 'home' || id === 'about') return { left: O.mato[0], right: O.adam[0], down: O.joint[0], up: null };
  if (!GROUP_OF[id]) return {};
  const g = GROUP_OF[id], list = O[g], i = list.indexOf(id);
  const next = list[i + 1] ?? 'edge', prev = i > 0 ? list[i - 1] : 'home';
  if (g === 'mato') return { left: next, right: prev, up: null, down: null };
  if (g === 'adam') return { right: next, left: prev, up: null, down: null };
  // spoločné stoja čelom k nám: vedľa seba, šípka hore = späť na hlavný stage
  // poradie v content.js = zľava doprava na obrazovke (config.js -> slots.joint má x klesajúce, lebo sa pozeráme na juh)
  return { up: 'home', left: i > 0 ? list[i - 1] : 'edge', right: list[i + 1] ?? 'edge', down: null };
}

// vertikálne FOV: pri užšom okne širšie, aby sa stage zmestil na šírku ako na 16:9
export const baseFov = (aspect, f = C.fov) =>
  Math.min(100, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(deg(f / 2)) * Math.max(1, (16 / 9) / aspect))));

// hlavný stage na výšku: bližšie, konce ramien smú ísť mimo záber (stage by bol inak drobný)
const homeFov = (aspect) => Math.min(88, baseFov(aspect));

export function createRig(camera, dom) {
  const q = new URLSearchParams(location.search);
  const homePos = V(W(C.home.pos[0], C.home.pos[2], C.home.pos[1]));
  const homeLook = V(W(C.home.look[0], C.home.look[2], C.home.look[1]));
  const topPos = V(W(0, C.introCenterY, C.introHeight));
  const topLook = V(W(0, C.introCenterY, 0));
  const m4 = new THREE.Matrix4();
  const quatLooking = (pos, target, up = Y) => new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(pos, target, up));
  const topQuat = quatLooking(topPos, topLook, new THREE.Vector3(0, 0, -1));

  const st = { mode: 'intro', t: 0, at: null, tw: null, nudge: null, pose: null };
  const setFov = (f) => { if (Math.abs(camera.fov - f) > 1e-4) { camera.fov = f; camera.updateProjectionMatrix(); } };
  setFov(baseFov(camera.aspect));

  // let zhora: z výšky dozadu nad dav, klesanie a prelet nad hlavami až na hlavný záber
  const flyCurve = new THREE.CatmullRomCurve3([
    topPos.clone(), V(W(0, C.introCenterY - 60, 330)), V(W(0, 120, 150)), V(W(0, 205, 52)), V(W(0, 252, 24)), homePos.clone(),
  ], false, 'centripetal');
  const look = new THREE.Vector3(), up = new THREE.Vector3();
  function applyIntro() { camera.position.copy(topPos); camera.quaternion.copy(topQuat); setFov(baseFov(camera.aspect)); }
  function applyFly(u) {
    const e = ease(u);
    camera.position.copy(flyCurve.getPoint(e));
    const k = clamp((e - 0.05) / 0.75, 0, 1), kk = k * k * (3 - 2 * k);
    look.lerpVectors(topLook, homeLook, kk);
    up.set(0, 0, -1).lerp(Y, kk).normalize();
    camera.up.copy(up);
    camera.lookAt(look);
    camera.up.set(0, 1, 0);
    setFov(THREE.MathUtils.lerp(baseFov(camera.aspect), homeFov(camera.aspect), kk));
  }

  // --- klikateľné LED (mesh.userData.work = id práce, mesh.userData.stop = 'about')
  let targets = [];
  // náhľady prác na hlavnom stagei (userData.preview) sú len odkaz – zastávka je pri vlastnom stagei práce
  const ledOf = (id) => targets.find((o) => (o.userData.work === id && !o.userData.preview) || o.userData.stop === id);
  const custom = {}; // zastávky bez LED (MMB): id -> () => { pos, look, fov }

  // miesto pred LED: celý stage (frameW/frameH) alebo samotná LED vyplní obraz
  function focusPose(mesh) {
    mesh.updateWorldMatrix(true, false);
    const pa = mesh.geometry.attributes.position;
    const pts = [];
    for (let i = 0; i < pa.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(pa, i).applyMatrix4(mesh.matrixWorld));
    const center = pts.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    const n = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0])).normalize();
    const toward = mesh.userData.front ? mesh.userData.front.clone() : new THREE.Vector3().subVectors(homePos, center).setY(0);
    if (n.dot(toward) < 0) n.negate();
    n.y = 0; n.normalize();
    const right = new THREE.Vector3().crossVectors(Y, n).normalize();
    let w = 0, h = 0;
    for (const p of pts) { const d = p.clone().sub(center); w = Math.max(w, Math.abs(d.dot(right)) * 2); h = Math.max(h, Math.abs(d.y) * 2); }
    const fw = mesh.userData.frameW;
    if (fw) { w = Math.max(w, fw); h = Math.max(h, mesh.userData.frameH ?? 0); }
    if (mesh.userData.row && C.row) {
      // stage v rade: kamera vždy na priamke radu (rovnaká hĺbka a výška), záber sa doladí objektívom
      const dist = (-C.row.eyeY - center.z) / n.z;
      const pos = center.clone().addScaledVector(n, dist);
      pos.y = C.row.eyeH;
      const vNeed = Math.atan(h / 2 / dist / C.stageFill), hNeed = Math.atan(w / 2 / dist / C.stageFill);
      const fov = Math.min(100, THREE.MathUtils.radToDeg(2 * Math.max(vNeed, Math.atan(Math.tan(hNeed) / camera.aspect))));
      const look = center.clone().setY(center.y - 0.6);
      return { pos, quat: quatLooking(pos, look), look, fov };
    }
    const fov = baseFov(camera.aspect);
    const vf = deg(fov) / 2, hf = Math.atan(Math.tan(vf) * camera.aspect);
    const dist = Math.max(h / 2 / Math.tan(vf), w / 2 / Math.tan(hf)) / (fw ? C.stageFill : C.focusFill);
    const pos = center.clone().addScaledVector(n, dist);
    return { pos, quat: quatLooking(pos, center), look: center, fov };
  }
  function poseOf(id) {
    if (id === 'home') return { pos: homePos.clone(), quat: quatLooking(homePos, homeLook), look: homeLook.clone(), fov: homeFov(camera.aspect) };
    if (id === 'top') return { pos: topPos.clone(), quat: topQuat.clone(), look: topLook.clone(), fov: baseFov(camera.aspect), noZoom: true };
    if (custom[id]) {
      const c = custom[id]();
      return { pos: c.pos, quat: quatLooking(c.pos, c.look), look: c.look, fov: baseFov(camera.aspect, c.fov ?? C.fov), via: c.via, lane: c.lane };
    }
    const mesh = ledOf(id);
    if (!mesh) return null;
    const pose = focusPose(mesh);
    // detail hlavnej LED: ľavým tlačidlom sa dá ťahať po celej stene lediek (skilly, pásy), rozsah v metroch
    if (id === 'about') pose.pan = mesh.userData.pan ?? { x: 36, y: 6 };
    return pose;
  }

  // --- PRESUN
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), Zax = new THREE.Vector3(0, 0, 1);
  // via: body trasy (zvonka -> k zastávke). Zastávka vnútri modelu (nádvorie MMB) sa tak nikdy neprejde cez stenu:
  // kamera ide ponad strechy, zostúpi do nádvoria a až potom cúvne na miesto. Pri odchode rovnakou cestou späť.
  function travel(to, from) {
    const p0 = camera.position.clone(), q0 = camera.quaternion.clone();
    // lane: zastávka sa smie dosiahnuť len po priamke (MMB – kamera nesmie prejsť stenou nádvoria).
    // Keď štart nie je na priamke, kamera najprv dôjde na priamku kus vedľa a zvyšok ide čisto bokom.
    const laneVia = (pose, other, out) => {
      if (!pose?.lane) return [];
      const ax = pose.lane.axis, rel = other.clone().sub(pose.pos), along = rel.dot(ax);
      if (rel.clone().addScaledVector(ax, -along).length() < 0.5) return [];
      const sg = Math.sign(along) || 1;
      const pts = [pose.pos.clone().addScaledVector(ax, sg * pose.lane.dist), pose.pos.clone().addScaledVector(ax, sg * pose.lane.dist * 0.55)];
      return out ? pts.reverse() : pts;
    };
    const via = [...(from?.via ? [...from.via].reverse() : []), ...laneVia(from, to.pos, true), ...laneVia(to, p0, false), ...(to.via ?? [])];
    const curve = via.length ? new THREE.CatmullRomCurve3([p0, ...via, to.pos.clone()], false, 'centripetal') : null;
    const dirV = new THREE.Vector3().subVectors(to.pos, p0);
    const dist = curve ? curve.getLength() : dirV.length();
    const dq = to.quat.clone().multiply(q0.clone().invert());
    if (dq.w < 0) { dq.x *= -1; dq.y *= -1; dq.z *= -1; dq.w *= -1; }
    const angle = 2 * Math.acos(clamp(dq.w, -1, 1));
    const axis = angle > 1e-4 ? new THREE.Vector3(dq.x, dq.y, dq.z).normalize() : new THREE.Vector3(0, 1, 0);
    const f0 = new THREE.Vector3(0, 0, -1).applyQuaternion(q0), f1 = new THREE.Vector3(0, 0, -1).applyQuaternion(to.quat);
    const turn = new THREE.Vector3().crossVectors(f0, f1).y; // > 0 = zákruta doľava
    const right0 = new THREE.Vector3(1, 0, 0).applyQuaternion(q0).setY(0).normalize();
    const lateral = dirV.dot(right0); // + = ide doprava
    const rm = reduced.matches;
    st.tw = {
      p0, q0, p1: to.pos, q1: to.quat, dirV, dist, axis, angle, s: 0, curve,
      fov0: camera.fov, fov1: to.fov,
      dur: rm ? 0.5 : clamp(T.minDur + dist / 220 + angle / Math.PI * 0.5, T.minDur, T.maxDur),
      oP: rm || curve || dist < 0.5 ? 0 : clamp(dist * T.overshoot, T.overshootMin, T.overshootMax) / dist, // v stiesnenom priestore bez prekmitu
      oR: rm || angle < deg(4) ? 0 : clamp(angle * 0.03, deg(T.turnOvershoot * 0.3), deg(T.turnOvershoot)) / angle,
      // v rovnakej výške (napr. v rade stageov) bez oblúka: presun ide čisto po jednej osi
      lift: rm || curve || Math.abs(dirV.y) < 0.5 ? 0 : Math.min(T.liftMax, dist * T.lift),
      lead: rm ? 0 : deg(T.lead) * clamp(lateral / 40, -1, 1) * (Math.abs(f0.y) < 0.6 ? 1 : 0),
      bank: rm || curve ? 0 : deg(T.bank) * Math.sign(turn) * clamp(angle / deg(70), 0, 1),
    };
  }
  function stepTravel(dt) {
    const tw = st.tw;
    tw.s = Math.min(1, tw.s + dt / tw.dur);
    const s = tw.s, rm = reduced.matches;
    // poloha vedie, otočenie ide trochu za ňou (prekryv kanálov)
    const uP = rm ? ease(s) : channel(s, 0, 0.74, tw.oP);
    const uR = rm ? ease(s) : channel(s, 0.05, 0.8, tw.oR);
    const main = rm ? ease(s) : Math.min(1, channel(s, 0, 0.74, 0)); // bez prekmitu – oblúk, nádych, FOV
    const bump = Math.sin(Math.PI * main);
    if (tw.curve) camera.position.copy(tw.curve.getPointAt(clamp(uP, 0, 1)));
    else camera.position.copy(tw.p0).addScaledVector(tw.dirV, uP).addScaledVector(Y, tw.lift * bump * bump);
    if (uR <= 1) camera.quaternion.slerpQuaternions(tw.q0, tw.q1, uR);
    else camera.quaternion.copy(tw.q1).premultiply(qA.setFromAxisAngle(tw.axis, (uR - 1) * tw.angle));
    if (tw.lead) camera.quaternion.premultiply(qA.setFromAxisAngle(Y, -tw.lead * bump)); // pohľad trochu vpred do smeru pohybu
    if (tw.bank) camera.quaternion.multiply(qB.setFromAxisAngle(Zax, tw.bank * bump * bump));
    setFov(tw.fov0 + (tw.fov1 - tw.fov0) * main);
    if (s >= 1) { st.tw = null; arrive(); }
  }

  // --- PRIBLÍŽENIE A OBZERANIE na zastávke
  const view = { zoom: 0, zoomT: 0, ox: 0, oy: 0, oxT: 0, oyT: 0, px: 0, py: 0, pxT: 0, pyT: 0 };
  const resetView = () => Object.assign(view, { zoom: 0, zoomT: 0, ox: 0, oy: 0, oxT: 0, oyT: 0, px: 0, py: 0, pxT: 0, pyT: 0 });
  const lookV = new THREE.Vector3(), panR = new THREE.Vector3();
  const tmpV = new THREE.Vector3(), rgt = new THREE.Vector3();
  function applyView(dt) {
    const P = st.pose;
    if (!P) return;
    const k = 1 - Math.exp(-dt / Z.smooth);
    view.zoom += (view.zoomT - view.zoom) * k;
    view.ox += (view.oxT - view.ox) * k;
    view.oy += (view.oyT - view.oy) * k;
    view.px += (view.pxT - view.px) * k;
    view.py += (view.pyT - view.py) * k;
    const panning = P.pan && Math.abs(view.px) + Math.abs(view.py) > 1e-3;
    if (P.noZoom || (!panning && view.zoom < 1e-4 && Math.abs(view.ox) + Math.abs(view.oy) < 1e-4)) {
      camera.position.copy(P.pos); camera.quaternion.copy(P.quat); return;
    }
    // obzeranie rastie s priblížením; pri práci trochu aj bez neho, hlavný záber ostáva 1:1
    const amt = (CONTENT.works[st.at] ? Z.orbitBase : 0) + (1 - (CONTENT.works[st.at] ? Z.orbitBase : 0)) * view.zoom;
    // posun po stene lediek (ťahanie): kamera aj bod pohľadu idú rovnobežne so stenou
    lookV.copy(P.look);
    if (P.pan) { panR.subVectors(P.pos, P.look).cross(Y).normalize().negate(); lookV.addScaledVector(panR, view.px).addScaledVector(Y, view.py); }
    tmpV.subVectors(P.pos, P.look);
    const d = tmpV.length();
    tmpV.applyAxisAngle(Y, -view.ox * deg(Z.orbitYaw) * amt);
    rgt.crossVectors(Y, tmpV).normalize();
    tmpV.applyAxisAngle(rgt, -view.oy * deg(Z.orbitPitch) * amt);
    tmpV.setLength(Math.max(Z.minDist, d * (1 - Z.max * view.zoom)));
    camera.position.copy(lookV).add(tmpV);
    camera.quaternion.copy(quatLooking(camera.position, lookV));
  }

  // --- PORTÁL: prelet do krajnej LED (vstup do galérie, js/gallery.js) a späť von
  // Kamera sa rozbehne priamo k LED, až kým LED nezakryje celú obrazovku; potom sa nad ňou otvorí galéria.
  function coverPose(mesh) {
    mesh.updateWorldMatrix(true, false);
    const pa = mesh.geometry.attributes.position;
    const pts = [];
    for (let i = 0; i < pa.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(pa, i).applyMatrix4(mesh.matrixWorld));
    const center = pts.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    const n = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0])).normalize();
    if (n.dot(new THREE.Vector3().subVectors(camera.position, center)) < 0) n.negate();
    const right = new THREE.Vector3().crossVectors(Y, n).normalize();
    let w = 0, h = 0;
    for (const p of pts) { const d = p.clone().sub(center); w = Math.max(w, Math.abs(d.dot(right)) * 2); h = Math.max(h, Math.abs(d.y) * 2); }
    const fov = camera.fov * 0.9;
    const vf = deg(fov) / 2, hf = Math.atan(Math.tan(vf) * camera.aspect);
    const dist = Math.min(h / 2 / Math.tan(vf), w / 2 / Math.tan(hf)) * 0.96; // LED akurát zakryje celý obraz
    const pos = center.clone().addScaledVector(n, dist);
    return { pos, quat: quatLooking(pos, center), fov };
  }
  function portalIn(mesh, at = 0.65) {
    if (st.mode !== 'stop' || st.at === 'top') return null;
    const to = coverPose(mesh);
    return new Promise((res) => {
      st.portal = { p0: camera.position.clone(), q0: camera.quaternion.clone(), f0: camera.fov, p1: to.pos, q1: to.quat, f1: to.fov,
        s: 0, dur: reduced.matches ? 0.3 : 1.0, back: false, at, res };
      st.mode = 'portal'; setHover(null); syncUI();
    });
  }
  function portalOut(instant = false) {
    if (st.mode !== 'portal' || !st.pose) return;
    resetView();
    st.portal = { p0: camera.position.clone(), q0: camera.quaternion.clone(), f0: camera.fov, p1: st.pose.pos, q1: st.pose.quat, f1: st.pose.fov,
      s: instant ? 1 : 0, dur: reduced.matches ? 0.3 : 1.1, back: true };
    stepPortal(0);
  }
  function stepPortal(dt) {
    const P = st.portal;
    P.s = Math.min(1, P.s + dt / P.dur);
    const s = P.s;
    // dnu: rozbeh (zrýchľuje do LED), von: rýchly odskok a mäkké dosadnutie
    const e = P.back ? 1 - Math.pow(1 - s, 3) : s * s * (1.6 - 0.6 * s);
    camera.position.lerpVectors(P.p0, P.p1, e);
    camera.quaternion.slerpQuaternions(P.q0, P.q1, Math.min(1, e * 1.25));
    setFov(P.f0 + (P.f1 - P.f0) * e);
    if (!P.back && P.res && s >= P.at) { P.res(); P.res = null; }
    if (s >= 1 && P.back) { st.portal = null; st.mode = 'stop'; syncUI(); }
  }

  // --- zastávky
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
  function arrive() {
    st.mode = 'stop';
    st.pose = poseOf(st.at);
    resetView();
    if (st.pose) { camera.position.copy(st.pose.pos); camera.quaternion.copy(st.pose.quat); setFov(st.pose.fov); }
    camera.up.set(0, 1, 0);
    syncUI();
    emit('festival:arrive', { id: st.at });
    if (CONTENT.works[st.at]) emit('festival:focus', { id: st.at });
  }
  function go(id, { push = true, instant = false } = {}) {
    if (st.mode === 'intro' || st.mode === 'fly' || st.mode === 'free' || st.mode === 'portal') return;
    if (id === st.at && st.mode === 'stop') { if (view.zoomT > 0) { view.zoomT = 0; view.oxT = view.oyT = 0; } return; }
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
    const fromPose = st.mode === 'stop' ? st.pose : null;
    st.mode = 'travel'; syncUI();
    travel(pose, fromPose);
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
    const r = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize();
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).setY(0).normalize();
    st.nudge = { d: { left: r.clone().negate(), right: r, up: f, down: f.clone().negate() }[dirName], s: 0 };
    emit('festival:edge', { dir: dirName });
  }

  function enter() {
    if (st.mode === 'intro' || (st.mode === 'stop' && st.at === 'top')) {
      if (st.at === 'top') emit('festival:depart', { id: 'home', from: 'top' });
      st.mode = 'fly'; st.t = 0; syncUI();
    }
  }
  document.getElementById('enter')?.addEventListener('click', enter);

  // --- UI stav (body[data-mode], tooltip)
  const intro = document.getElementById('intro');
  const tip = document.getElementById('tip');
  function syncUI() {
    document.body.dataset.mode = st.mode;
    document.body.dataset.at = st.at ?? '';
    intro?.classList.toggle('gone', !(st.mode === 'intro' || (st.mode === 'stop' && st.at === 'top')));
    if (st.mode !== 'stop') setHover(null);
  }
  let hovered = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const M = { cx: 0, cy: 0, active: false };
  function pick(x, y) {
    if (!targets.length || st.at === 'top') return null;
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(targets, false)[0]?.object ?? null;
    if (!hit) return null;
    // na práce sa ide len šípkami (a lištou) – klik na ich LED/stage v 3D nikam nevedie; klikateľný je len detail hlavnej LED
    if (hit.userData.work) return null;
    const id = hit.userData.stop;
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
  const atIntro = () => st.mode === 'intro' || (st.mode === 'stop' && st.at === 'top');
  const DIVE = 420; // px scrollu po plnom priblížení, kým sa otvorí stránka projektu
  const dive = { v: 0, t: 0 };
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (document.body.dataset.detail === '1') { // stránka projektu je otvorená: zvyšok gesta patrí jej
      emit('festival:pagescroll', { id: st.at, px: e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1) });
      return;
    }
    if (atIntro()) { if (e.deltaY > 0) enter(); return; }
    if (st.mode !== 'stop' || st.pose?.noZoom) return;
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    // pri práci: keď je už celkom priblížené a scrolluje sa ďalej nahor, naplní sa „ponor“ a otvorí sa stránka projektu
    if (CONTENT.works[st.at] && px < 0 && view.zoomT >= 1 && view.zoom > 0.95) {
      dive.v = Math.min(1, dive.v + Math.min(120, -px) / DIVE);
      clearTimeout(dive.t);
      if (dive.v >= 1) { dive.v = 0; emit('festival:overscroll', { v: 0 }); emit('festival:dive', { id: st.at }); return; }
      emit('festival:overscroll', { v: dive.v });
      dive.t = setTimeout(() => { dive.v = 0; emit('festival:overscroll', { v: 0 }); }, 650);
      return;
    }
    // pri práci: úplne oddialené a scrolluje sa ďalej nadol -> stránka projektu je hneď pod prácou a scroll rovno pokračuje
    // do nej (bez plnenia tlačidla). Ďalšie udalosti toho istého gesta (trackpad ich drží na plátne) idú tiež do stránky.
    if (CONTENT.works[st.at] && px > 0 && view.zoomT <= 0 && view.zoom < 0.03) {
      if (dive.v) { dive.v = 0; clearTimeout(dive.t); emit('festival:overscroll', { v: 0 }); }
      emit('festival:pagescroll', { id: st.at, px });
      return;
    }
    if (dive.v) { dive.v = 0; clearTimeout(dive.t); emit('festival:overscroll', { v: 0 }); }
    view.zoomT = clamp(view.zoomT - clamp(px, -120, 120) * Z.wheel, 0, 1);
    if (view.zoomT === 0) view.oxT = view.oyT = 0;
    else if (view.zoomT > 0.05) emit('festival:zoom', { zoom: view.zoomT });
  }, { passive: false });
  const deadzone = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.06) / 0.94;
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    Object.assign(M, { cx: e.clientX, cy: e.clientY, active: true });
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; document.body.classList.add('dragging'); }
      if (drag.moved) panBy(drag, dx, dy);
      return;
    }
    if (st.mode === 'stop' && e.target === dom && !st.pose?.pan) {
      view.oxT = deadzone(clamp((e.clientX / innerWidth) * 2 - 1, -1, 1));
      view.oyT = deadzone(clamp(-((e.clientY / innerHeight) * 2 - 1), -1, 1));
    }
  });
  dom.addEventListener('pointerleave', () => { view.oxT = view.oyT = 0; });
  // ťahanie ľavým tlačidlom (myš) / jedným prstom po stene lediek na zastávke s posunom (about)
  let drag = null, eatClick = false;
  function panBy(d, dx, dy) {
    const P = st.pose; if (!P?.pan) return;
    const dist = P.pos.distanceTo(P.look) * (1 - Z.max * view.zoom);
    const m = 2 * dist * Math.tan(deg(camera.fov) / 2) / innerHeight; // metre na pixel -> stena ide presne za kurzorom
    view.pxT = clamp(d.px - dx * m, -P.pan.x, P.pan.x);
    view.pyT = clamp(d.py + dy * m, -(P.pan.down ?? P.pan.y * 0.5), P.pan.y);
    emit('festival:pan', {});
  }
  dom.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || st.mode !== 'stop' || !st.pose?.pan) return;
    drag = { x: e.clientX, y: e.clientY, px: view.pxT, py: view.pyT, moved: false };
  });
  window.addEventListener('pointerup', () => {
    if (!drag) return;
    eatClick = drag.moved; drag = null;
    document.body.classList.remove('dragging');
  });
  dom.addEventListener('click', (e) => {
    if (eatClick) { eatClick = false; return; }
    if (st.mode !== 'stop') return;
    const hit = pick(e.clientX, e.clientY);
    if (hit) go(hit.userData.work ?? hit.userData.stop);
  });
  // dotyk: ťah = krok (alebo obzeranie pri priblížení), dva prsty = priblíženie, ťuk na LED = presun
  let touch = null;
  dom.addEventListener('touchstart', (e) => {
    const p = e.touches[0];
    touch = { x: p.clientX, y: p.clientY, ox: view.oxT, oy: view.oyT, pinch: null };
    if (e.touches.length === 2) {
      const [a, b] = e.touches;
      touch.pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: view.zoomT };
    }
  }, { passive: true });
  dom.addEventListener('touchmove', (e) => {
    if (!touch || st.mode !== 'stop') return;
    if (e.touches.length === 2 && touch.pinch) {
      const [a, b] = e.touches;
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      view.zoomT = clamp(touch.pinch.z + (d / touch.pinch.d - 1) * 0.9, 0, 1);
      if (view.zoomT > 0.05) emit('festival:zoom', { zoom: view.zoomT });
      touch.moved = true;
    } else if (st.pose?.pan && e.touches.length === 1) {
      const p = e.touches[0];
      if (!touch.pan) touch.pan = { px: view.pxT, py: view.pyT };
      panBy(touch.pan, p.clientX - touch.x, p.clientY - touch.y);
      touch.moved = true;
    } else if (view.zoomT > 0.05 && e.touches.length === 1) {
      const p = e.touches[0];
      view.oxT = clamp(touch.ox - (p.clientX - touch.x) / innerWidth * 2.5, -1, 1);
      view.oyT = clamp(touch.oy + (p.clientY - touch.y) / innerHeight * 2.5, -1, 1);
      touch.moved = true;
    }
  }, { passive: true });
  dom.addEventListener('touchend', (e) => {
    if (!touch) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - touch.x, dy = p.clientY - touch.y, moved = touch.moved; touch = null;
    if (atIntro()) { if (dy < -50) enter(); return; }
    if (moved || e.touches.length) return;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 'right' : 'left');
    else if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.5) step(dy < 0 ? 'down' : 'up');
  });
  window.addEventListener('keydown', (e) => {
    if (document.getElementById('lightbox')?.hidden === false) return;
    if (e.target.closest?.('input, textarea')) return;
    if (atIntro() && (e.key === 'Enter' || e.key === ' ')) { if (document.activeElement?.id !== 'enter') enter(); return; }
    if (e.key === 'Escape' || e.key === 'Home') { go('home'); return; }
    if (st.mode === 'stop' && (e.key === '+' || e.key === '=')) { view.zoomT = clamp(view.zoomT + 0.25, 0, 1); return; }
    if (st.mode === 'stop' && (e.key === '-' || e.key === '_')) { view.zoomT = clamp(view.zoomT - 0.25, 0, 1); return; }
    const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    if (!d || !st.at) return;
    if (!neighbors(st.at)[d]) return;
    e.preventDefault();
    step(d);
  });
  window.addEventListener('popstate', () => {
    const id = new URLSearchParams(location.search).get('w') ?? 'home';
    go(id, { push: false });
  });
  addEventListener('resize', () => { if (st.mode === 'stop') arrive(); else if (!st.tw) setFov(baseFov(camera.aspect)); });

  // --- ladenie cez URL
  const free = q.get('cam');
  const freeze = q.has('fly') ? clamp(+q.get('fly'), 0, 1) : null;
  const startAt = q.get('w') ?? q.get('focus') ?? (q.get('skip') === '1' ? 'home' : null);
  if (freeze !== null) st.mode = 'fly';
  if (free) st.mode = 'free';
  syncUI();

  return {
    state: st, view,
    enter, go, step, neighbors,
    goTop() { go('top'); },
    // z mapy festivalu aj z úvodu (úvod = rovnaký záber ako Drone view, takže sa letí rovno odtiaľ)
    jump(id) { if (st.mode === 'intro') { st.mode = 'stop'; st.at = 'top'; st.pose = poseOf('top'); } go(id); },
    portalIn, portalOut,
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
      if (st.portal) { stepPortal(dt); return; }
      if (st.tw) stepTravel(dt);
      else if (st.mode === 'intro') applyIntro();
      else if (st.mode === 'fly') {
        st.t += dt / C.flyDuration;
        applyFly(freeze ?? Math.min(st.t, 1));
        if (freeze === null && st.t >= 1) { const was = st.at; st.at = 'home'; if (was !== 'top') emit('festival:depart', { id: 'home', from: null }); arrive(); }
      } else if (st.mode === 'stop') {
        applyView(dt);
        if (st.nudge) { // rubber band: odtiahne sa a pruží späť
          const n = st.nudge;
          n.s = Math.min(1, n.s + dt / 0.5);
          const x = n.s - 0.3;
          camera.position.addScaledVector(n.d, 1.6 * (x < 0 ? Math.sin(Math.PI / 2 * n.s / 0.3) : (1 + 9 * x) * Math.exp(-9 * x)));
          if (n.s >= 1) st.nudge = null;
        }
        const over = M.active ? pick(M.cx, M.cy) : null;
        if (over !== hovered) setHover(over);
        if (hovered && tip) placeTip();
      }
    },
  };
}
