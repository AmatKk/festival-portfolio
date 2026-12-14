// NOC: obloha s hviezdami, hmla, mesiac + slabé ambientné svetlo, zem (tráva, ušliapaná aréna, chodníky).
import * as THREE from 'three';
import { rng, uni } from '../util.js';

export function buildEnvironment(scene, L) {
  // --- obloha
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(4600, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {},
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP;
        void main(){
          float h = max(vP.y, 0.0);
          vec3 zen = vec3(0.003, 0.004, 0.012), hor = vec3(0.03, 0.028, 0.052);
          vec3 c = mix(hor, zen, pow(h, 0.45));
          // teplá žiara festivalu/mesta za hlavným stageom (-Z)
          float back = max(-vP.z, 0.0);
          c += vec3(0.09, 0.04, 0.03) * pow(back, 3.0) * exp(-h * 6.0);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);

  const R = rng(3);
  const sp = [];
  for (let i = 0; i < 2600; i++) {
    const th = uni(R, 0, Math.PI * 2), y = Math.pow(R(), 0.7) * 0.95 + 0.05;
    const r = Math.sqrt(1 - y * y);
    sp.push(Math.cos(th) * r * 4300, y * 4300, Math.sin(th) * r * 4300);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, color: 0xbfc8ff, fog: false, transparent: true, opacity: 0.8 }));
  scene.add(stars);

  scene.fog = new THREE.FogExp2(0x000000, 0.0016);
  scene.fog.color.setRGB(0.03, 0.028, 0.05); // = farba oblohy pri horizonte (lineárne)

  // --- svetlo noci
  scene.add(new THREE.HemisphereLight(0x3a4a70, 0x0a0806, 0.35));
  const moon = new THREE.DirectionalLight(0x9fb4ff, 0.25);
  moon.position.set(-300, 500, 200);
  scene.add(moon);

  // --- zem: textúra 1024 × 1024 m (0,5 m/px) pod areálom
  const X0 = -512, Y1 = 724, SZ = 1024, PX = 2048, k = PX / SZ;
  const cv = document.createElement('canvas'); cv.width = cv.height = PX;
  const ctx = cv.getContext('2d');
  const toC = (x, y) => [(x - X0) * k, (Y1 - y) * k];
  ctx.fillStyle = '#121a10'; ctx.fillRect(0, 0, PX, PX);
  // fľaky trávy
  for (let i = 0; i < 9000; i++) {
    const r = uni(R, 4, 40);
    ctx.fillStyle = `rgba(${R() < 0.5 ? '30,40,22' : '8,12,8'},${uni(R, 0.05, 0.2)})`;
    ctx.beginPath(); ctx.arc(uni(R, 0, PX), uni(R, 0, PX), r, 0, 7); ctx.fill();
  }
  // ušliapaná aréna + ulička
  const M = L.meta, fy = M.main_stage_front_y;
  ctx.fillStyle = '#2b251d';
  ctx.beginPath(); ctx.ellipse(...toC(0, fy), 196 * k, 172 * k, 0, Math.PI, 0, true); ctx.fill();
  ctx.beginPath(); ctx.ellipse(...toC(0, fy - 90), 170 * k, 80 * k, 0, 0, 7); ctx.fill();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#2b251d'; ctx.lineWidth = (M.lane.width + 6) * k;
  ctx.beginPath();
  for (let y = M.lane.y1; y >= M.lane.y0 - 10; y -= 5) ctx.lineTo(...toC(M.lane.wave * Math.sin(y / 40), y));
  ctx.stroke();
  for (const s of M.side_stages) { ctx.beginPath(); ctx.ellipse(...toC(s.p[0] + Math.sin(s.rot) * 31, s.p[1] - Math.cos(s.rot) * 31), 36 * k, 30 * k, 0, 0, 7); ctx.fill(); }
  for (const [sx, sy] of M.small_stages) { ctx.beginPath(); ctx.ellipse(...toC(sx, sy - 14), 22 * k, 17 * k, 0, 0, 7); ctx.fill(); }
  // chodníky
  ctx.strokeStyle = '#3a352c'; ctx.lineWidth = 5 * k;
  for (const p of L.paths) { ctx.beginPath(); p.pts.forEach((q) => ctx.lineTo(...toC(q[0], q[1]))); ctx.stroke(); }
  // zrno
  const img = ctx.getImageData(0, 0, PX, PX), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;

  // jemný detail (bump) dlaždicovaný
  const dc = document.createElement('canvas'); dc.width = dc.height = 256;
  const dctx = dc.getContext('2d'); const di = dctx.createImageData(256, 256);
  for (let i = 0; i < di.data.length; i += 4) { const v = 100 + R() * 155; di.data[i] = di.data[i + 1] = di.data[i + 2] = v; di.data[i + 3] = 255; }
  dctx.putImageData(di, 0, 0);
  const bump = new THREE.CanvasTexture(dc); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(500, 500);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SZ, SZ), new THREE.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: 0.6, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(X0 + SZ / 2, 0, -(Y1 - SZ / 2));
  ground.receiveShadow = true;
  ground.name = 'ground';
  scene.add(ground);
  const outer = new THREE.Mesh(new THREE.CircleGeometry(4000, 64), new THREE.MeshStandardMaterial({ color: 0x0c110a, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05;
  scene.add(outer);

  return { sky, stars };
}
