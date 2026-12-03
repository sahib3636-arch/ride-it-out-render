import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => { const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const M = {
  plank: texM(P.planks(1), 1, 6), beam: texM(P.beam(2), 1, 2), beamDark: texM(P.beam(3, [28, 36, 30]), 1, 2),
  rot: texM(P.rotten(4), 1, 1), rotB: texM(P.rotten(14), 1, 1),
  stone: texM(P.stone(4), 1, 1), stoneMoss: texM(P.mossy(P.stone(4), 5, 1.2), 1, 1),
  grass: texM(P.grass(6), 40, 40), dirt: texM(P.dirt(7), 6, 30), plaster: texM(P.plaster(8), 1, 1), plaster2: texM(P.plaster(18, 28), 1, 1),
  roof: texM(P.roof(9), 2, 2), marble: texM(P.marble(10), 1, 1), marbleTop: toon({ color: '#ece2cf' }),
  trunk: toon({ color: '#6a4a32' }), cypress: toon({ color: '#3f6b36' }), pine: toon({ color: '#5c8a3c' }), bush: toon({ color: '#6c9a42' }),
  hill: toon({ color: '#7aa64c' }), hillFar: toon({ color: '#86ad60' }), mount: toon({ color: '#8fa7b8' }), snow: toon({ color: '#f4f6fa' }),
  iron: toon({ color: '#5c5a57' }), bronze: toon({ color: '#b08a4a' }), wood: toon({ color: '#7a5434' }), door: toon({ color: '#5a3a24' }),
  window: toon({ color: '#2b2430' }), red: toon({ color: '#b8282b' }),
};
M.banner = new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(P.banner()), alphaTest: 0.5, side: THREE.DoubleSide });
// helmet
const helmetIn = P.tex(P.helmetInside()); helmetIn.wrapS = helmetIn.wrapT = THREE.ClampToEdgeWrapping;
M.helmIn = new THREE.MeshToonMaterial({ gradientMap: grad, map: helmetIn, side: THREE.BackSide });
M.helmOut = toon({ color: '#8f8a7e' });

// ---------- ink / normal-depth contract ----------
const NOINK = 'noink'; // userData flag: never outlined (cards, fx, water handled specially)
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
  side: THREE.DoubleSide,
});
const waterNd = new THREE.ShaderMaterial({
  vertexShader: `varying float vD; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying float vD; void main(){ gl_FragColor=vec4(.5,1.,.5,vD); }`,
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = true; parent.add(m); return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const uvScale = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
/** box with world-scaled UVs per face (texel density 1 tile per `t` metres) */
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunSize; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- world ----------
const DECK = 2; // ground level: station tops at y=2, card contact blobs sit on the ground
const world = new THREE.Group(); scene.add(world);
// open water plane at y=0 under everything (kept from the engine: applyLight drives waterU)
const waterU = { t: { value: 0 }, deep: { value: new THREE.Color('#2f6f8f') }, shal: { value: new THREE.Color('#5fa8bf') }, glint: { value: new THREE.Color('#e9f6ff') } };
const waterMat = new THREE.ShaderMaterial({
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...waterU }, fog: true,
  vertexShader: `#include <fog_pars_vertex>
    varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
  fragmentShader: `#include <fog_pars_fragment>
    uniform float t; uniform vec3 deep, shal, glint; varying vec3 vW;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    void main(){ vec2 p = vW.xz*vec2(.35,.12) + vec2(0., -t*.25);
      float n = noise(p) * .6 + noise(p*2.3 + 7.) * .4;
      vec3 c = mix(deep, shal, .35 + .4*n);
      float streak = smoothstep(.78, .85, noise(vW.xz*vec2(1.2,.35) + vec2(0., -t*.6)));
      c = mix(c, glint, streak*.35);
      gl_FragColor = vec4(c,1.);
      #include <fog_fragment>
    }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = 0;
water.userData.nd = waterNd; water.receiveShadow = false; scene.add(water);

// ---------- materials for this short ----------
const cobbleMat = texM(P.cobbles(42), 4, 4);
const plasterMat = texM(P.plaster(8), 1, 1);
const plasterYellow = texM(P.plaster(18, 45), 1, 1);
const plasterPink = texM(P.plaster(28, 10), 1, 1);
const plasterBlue = texM(P.plaster(38, 200), 1, 1);
const timberMat = texM(P.beam(2), 1, 2);
const timberDarkMat = texM(P.beam(3, [28, 36, 30]), 1, 2);
const roofMat = texM(P.roof(9), 2, 2);
const stoneMat = texM(P.stone(4), 1, 1);
const stoneMossMat = texM(P.mossy(P.stone(4), 5, 1.2), 1, 1);
const grassMat = texM(P.grass(6), 40, 40);
const dirtMat = texM(P.dirt(7), 6, 30);
const rubbleMat = texM(P.stone(61, 30, 4, 55), 3, 3);
const volcanoMat = texM(P.volcano(21), 1, 1);
const woodFloorMat = texM(P.planks(1), 4, 2);
const benchWoodMat = texM(P.planks(11), 1, 1);
const darkWoodMat = toon({ color: '#4a3524' });
const woodMat = toon({ color: '#7a5434' });
const ironMat = toon({ color: '#5c5a57' });
const brassMat = toon({ color: '#b08a4a' });
const paperMat = toon({ color: '#f2ead8' });
const lampGlowMat = toon({ color: '#ffe8b0' });
const windowLightMat = toon({ color: '#bfe0f0' });
const nightWinMat = toon({ color: '#2a3450' });
const sunGlowMat = toon({ color: '#ffe9a0' });
const terraMat = toon({ color: '#a06a42' });
const rockMat = toon({ color: '#7a7a72' });
const scrubMat = toon({ color: '#4a6a3a' });
const redMat = toon({ color: '#8a2a2a' });
const creamMat = toon({ color: '#e8dcc0' });
const hayMat = toon({ color: '#c9a24a' });
const leafMat = toon({ color: '#7a8a3a' });
const greenMat = toon({ color: '#4a7a3a' });
const blueMat = toon({ color: '#3a5a8a' });
const ashMat = toon({ color: '#4a4038' }); // round C: was #2e2a28, read as a black hole
const palmTrunkMat = toon({ color: '#6a4a32' });
const palmLeafMat = toon({ color: '#3f7a34' });
const harbourMat = toon({ color: '#2c6c8c' });
const glassGreenMat = toon({ color: '#2a6a3a' });
const glassBlueMat = toon({ color: '#2a4a6a' });
const glassBrownMat = toon({ color: '#6a4a2a' });

// ---------- helpers ----------
const clouds = [];
{ const r = P.rng(90);
  for (let i = 0; i < 10; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
    const a = r() * Math.PI * 2, d = 500 + r() * 250; m.position.set(Math.cos(a) * d, 140 + r() * 120, Math.sin(a) * d); m.scale.setScalar(180 + r() * 120);
    m.userData.baseX = m.position.x;
    m.userData.ndSkip = true; m.userData.isCloud = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  }
  // three NEAR summer clouds (low, over the town) so the sky is not a blank gradient
  for (const [cx, cy, cz, cs] of [[-40, 35, -80, 60], [30, 40, -100, 70], [0, 45, -120, 55]]) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, 3);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
    m.position.set(cx, cy, cz); m.scale.setScalar(cs);
    m.userData.baseX = m.position.x;
    m.userData.ndSkip = true; m.userData.isCloud = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  }
}
const billboard = (canvas, w, h, x, y, z) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: P.tex(canvas), transparent: true, fog: false, depthWrite: false }));
  m.position.set(x, y, z); m.userData.ndSkip = true; m.renderOrder = -1; scene.add(m); clouds.push(m); return m;
};
const textPlaque = (text, w = 1024, h = 256) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = '#f2e6c8'; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 28); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#3a2c1c'; g.stroke();
  g.fillStyle = '#2b2118'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = Math.floor(h * 0.52);
  g.font = `bold ${fs}px DejaVu Serif, serif`;
  while (g.measureText(text).width > w - 80 && fs > 20) { fs -= 4; g.font = `bold ${fs}px DejaVu Serif, serif`; }
  g.fillText(text, w / 2, h / 2 + 4);
  return c;
};
const wallSign = (text, w, h, px, py, pz, parent) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: P.tex(textPlaque(text, 1024, 256)), transparent: false, fog: true }));
  // NO ndSkip (Dancing Plague round E take 2): the board is an opaque surface that
  // must occlude what is behind it in the normal+depth pass — with ndSkip the ink
  // pass drew the timber verticals' outlines straight over the text
  m.position.set(px, py, pz); parent.add(m); return m;
};
// a gable roof: two sloped slabs meeting at a ridge (w = span, h = rise, d = depth)
const gableRoof = (w, h, d, mat, x, y, z, parent) => {
  const slope = Math.hypot(w / 2, h), ang = Math.atan2(h, w / 2);
  for (const s of [-1, 1]) {
    const slab = add(tbox(slope + 0.15, 0.08, d + 0.15, 1), mat, x + s * w / 4, y + h / 2, z, parent, { cast: false });
    slab.rotation.z = -s * ang; // the ridge is at the centre: the outer end hangs low
  }
};
// a thin cylinder between two points (ropes, poles) — parent-local coordinates
const strut = (p1, p2, r, mat, parent) => {
  const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
  const d = b.clone().sub(a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  m.castShadow = false; parent.add(m); return m;
};
// a Caribbean house: pastel plaster body + timber strips + door + shuttered windows + red roof.
// Faces +z (toward the street/camera). w = width, floors = 1 or 2.
const makeHouse = (x, z, w, rotY, parent, opts = {}) => {
  const g = new THREE.Group(); g.position.set(x, 2, z); g.rotation.y = rotY; parent.add(g);
  const floors = opts.floors ?? 2, h1 = 3, h2 = floors === 2 ? 2.6 : 0;
  const bodyMat = opts.plaster || plasterMat;
  add(tbox(w, h1, 3, 2), bodyMat, 0, h1 / 2, 0, g); // ground floor
  if (floors === 2) add(tbox(w + 0.4, h2, 3.3, 2), bodyMat, 0, h1 + h2 / 2, 0, g); // jettied upper floor
  const topY = h1 + h2;
  gableRoof(w + 0.6, 1.6, 3.8, roofMat, 0, topY, 0, g);
  const fz = 1.52, fz2 = 1.67;
  for (const vx of [-w / 2 + 0.3, -w / 6, w / 6, w / 2 - 0.3]) {
    add(tbox(0.12, h1, 0.06, 1), timberDarkMat, vx, h1 / 2, fz, g, { cast: false });
    if (floors === 2) add(tbox(0.12, h2, 0.06, 1), timberDarkMat, vx, h1 + h2 / 2, fz2, g, { cast: false });
  }
  add(tbox(w, 0.12, 0.06, 1), timberDarkMat, 0, h1 - 0.06, fz, g, { cast: false });
  if (floors === 2) add(tbox(w + 0.4, 0.12, 0.06, 1), timberDarkMat, 0, h1 + h2 - 0.06, fz2, g, { cast: false });
  const dx = opts.doorX ?? -w / 4;
  add(tbox(0.9, 1.9, 0.1, 1), darkWoodMat, dx, 0.95, fz + 0.02, g, { cast: false });
  const wins = opts.windows ?? [[w / 4, 1.8], [-w / 4, h1 + 1.3], [w / 4, h1 + 1.3]];
  for (const [wx, wy] of wins) {
    const wz = wy > h1 ? fz2 + 0.01 : fz + 0.01;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), M.window);
    win.position.set(wx, wy, wz); win.userData.ndSkip = true; g.add(win);
    add(tbox(0.06, 0.9, 0.04, 1), darkWoodMat, wx, wy, wz + 0.01, g, { cast: false });
    add(tbox(0.7, 0.06, 0.04, 1), darkWoodMat, wx, wy, wz + 0.01, g, { cast: false });
    for (const s of [-1, 1]) add(tbox(0.3, 0.9, 0.04, 1), woodMat, wx + s * 0.55, wy, wz, g, { cast: false });
  }
  if (opts.chimney !== false) add(tbox(0.5, 1.2, 0.5, 1), stoneMat, w / 4, topY + 1.6, -0.5, g, { cast: false });
  return g;
};
// a palm tree: leaning trunk + a crown of drooping fronds (the frond group is
// returned so worldState can sway it)
const palmFronds = [];
const palm = (x, z, h = 6, y = DECK) => {
  const g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
  const t = add(new THREE.CylinderGeometry(0.14, 0.22, h, 6), palmTrunkMat, 0, h / 2, 0, g); t.rotation.z = 0.08;
  const crown = new THREE.Group(); crown.position.set(0.3, h + 0.2, 0); g.add(crown);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    const fr = add(new THREE.ConeGeometry(0.35, 2.6, 4), palmLeafMat, Math.cos(a) * 1.1, -0.4, Math.sin(a) * 1.1, crown, { cast: false });
    fr.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1 - 0.5); fr.scale.set(1, 1, 0.25);
  }
  add(new THREE.SphereGeometry(0.3, 8, 6), terraMat, 0.3, h - 0.1, 0, g, { cast: false }); // coconuts
  palmFronds.push(crown); return g;
};
// the heavy iron cell door: stone frame + riveted iron door + lock + narrow grating.
// Returns { key } (the turning key mesh) when opts.key is set.
const makeCellDoor = (parent, cx, cy, cz, opts = {}) => {
  const g = new THREE.Group(); g.position.set(cx, cy, cz); parent.add(g);
  const w = opts.w || 1.6, h = opts.h || 3.0;
  add(tbox(w + 0.5, h + 0.4, 0.15, 1), stoneMat, 0, h / 2, 0, g); // stone frame
  add(tbox(w, h, 0.08, 1), ironMat, 0, h / 2, 0.06, g); // the iron door
  for (const s of [-1, 1]) add(tbox(0.06, h - 0.2, 0.02, 1), brassMat, s * w * 0.32, h / 2, 0.11, g, { cast: false }); // hinge straps
  for (let i = 0; i < 6; i++) { // rivets
    const rx = (i % 2 ? 1 : -1) * w * 0.38, ry = 0.4 + Math.floor(i / 2) * (h - 0.8) / 2;
    add(new THREE.SphereGeometry(0.045, 8, 6), brassMat, rx, ry, 0.11, g, { cast: false });
  }
  add(tbox(0.28, 0.28, 0.1, 1), darkWoodMat, -w * 0.28, h * 0.42, 0.12, g, { cast: false }); // the lock box
  // the narrow grating near the top: a dark slot with a faint cool sliver behind it
  add(tbox(0.5, 0.18, 0.03, 1), toon({ color: '#14100e' }), 0, h - 0.45, 0.11, g, { cast: false });
  for (let i = 0; i < 3; i++) add(tbox(0.03, 0.18, 0.02, 1), ironMat, -0.12 + i * 0.12, h - 0.45, 0.13, g, { cast: false }); // grating bars
  let key = null;
  if (opts.key) {
    key = new THREE.Group(); key.position.set(-w * 0.28, h * 0.42, 0.2); g.add(key);
    const ring = add(new THREE.TorusGeometry(0.09, 0.025, 6, 12), brassMat, 0, 0.12, 0, key, { cast: false });
    ring.rotation.x = 0;
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), brassMat, 0, 0, 0.05, key, { cast: false }).rotation.x = Math.PI / 2;
    add(tbox(0.05, 0.04, 0.02, 1), brassMat, 0.03, -0.08, 0.05, key, { cast: false });
  }
  return { key };
};
// the tent stripes: red/white vertical bands on canvas
const tentStripes = () => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f2ead8' : '#b8282b'; g.fillRect(i * 32, 0, 32, 256); }
  return c;
};

// the town ground: one big grass plane under everything, always visible (it must
// NOT live in a shot-gated group — Dancing Plague round A: the market shots showed
// the water plane past the dirt patch because the grass lived in streetGroup)
const groundGroup = new THREE.Group(); scene.add(groundGroup);
add(tbox(260, 0.1, 200, 40), grassMat, 60, 1.93, 30, groundGroup, { cast: false });

// ---------- The town of Saint-Pierre (shots 1-2) ----------
// Open to the south (camera side): houses on the north side and the ends; the
// harbour basin south with boats; Mount Pelée looming behind to the north.
const townGroup = new THREE.Group(); scene.add(townGroup);
let townBoard, pelePlume, shadowPlane;
{
  // cobbles for the street, running south to the quay (z -8..10)
  add(tbox(30, 0.1, 18, 4), cobbleMat, 0, 1.96, 1, townGroup, { cast: false });
  // the harbour basin south of the street: blue water + quay stones + 2 boats.
  // The basin's far edge (z ~12) sits just inside the shot-1 frame's bottom edge.
  // (Round A: the basin at y1.97 sat BELOW the grass plane's top at y1.98, so
  // the water was hidden — it must sit above the grass.)
  add(new THREE.PlaneGeometry(18, 8), harbourMat, 0, 2.02, 14, townGroup, { cast: false }).rotation.x = -Math.PI / 2;
  add(tbox(18.5, 0.3, 0.5, 1), stoneMat, 0, 2.1, 10, townGroup, { cast: false }); // the quay along the street
  for (const [qx, qz] of [[-9, 16], [9, 16], [0, 20]]) add(tbox(qx === 0 ? 18.5 : 0.5, 0.3, qx === 0 ? 0.5 : 8.5, 1), stoneMat, qx, 2.1, qz, townGroup, { cast: false });
  for (const [bx, bz, br] of [[-4, 12, 0.2], [4, 12.5, -0.3]]) {
    const boat = new THREE.Group(); boat.position.set(bx, 2.05, bz); boat.rotation.y = br; townGroup.add(boat);
    add(tbox(2.4, 0.45, 0.9, 1), benchWoodMat, 0, 0.15, 0, boat);
    add(tbox(2.0, 0.3, 0.7, 1), darkWoodMat, 0, 0.45, 0, boat, { cast: false });
    add(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6), darkWoodMat, 0, 1.4, 0, boat, { cast: false });
    const sail = add(new THREE.PlaneGeometry(1.1, 1.4), creamMat, 0.1, 1.6, 0, boat, { cast: false });
    sail.rotation.y = 0.3;
  }
  // north row of pastel houses with red roofs (front faces at z=-5)
  makeHouse(-12, -6.5, 5, 0, townGroup, { plaster: plasterYellow, windows: [[1.2, 1.8], [-1.2, 4.3], [1.2, 4.3]] });
  makeHouse(-6.5, -6.5, 5, 0, townGroup, { plaster: plasterPink, windows: [[1.2, 1.8], [-1.2, 4.3], [1.2, 4.3]] });
  makeHouse(-1, -6.5, 5, 0, townGroup, { plaster: plasterBlue, windows: [[1.2, 1.8], [-1.2, 4.3], [1.2, 4.3]] });
  makeHouse(4.5, -6.5, 5, 0, townGroup, { plaster: plasterMat, windows: [[1.2, 1.8], [-1.2, 4.3], [1.2, 4.3]] });
  // west end: a house turned to face the street
  makeHouse(-15, -6.5, 5, Math.PI / 2, townGroup, { floors: 1, plaster: plasterPink, windows: [[1.2, 1.8], [-1.2, 1.8]] });
  // the church tower at the east end, with a clock face toward the street showing
  // 7:52 — the hour of the eruption (a quiet visual rhyme with the "7:52 AM" text)
  const tower = new THREE.Group(); tower.position.set(10, 2, -3); townGroup.add(tower);
  add(tbox(3, 9, 3, 2), stoneMat, 0, 4.5, 0, tower);
  add(tbox(3.4, 0.4, 3.4, 1), stoneMossMat, 0, 9.1, 0, tower, { cast: false });
  const spire = add(new THREE.ConeGeometry(2.2, 3.5, 4), roofMat, 0, 11, 0, tower);
  spire.rotation.y = Math.PI / 4;
  const clockC = document.createElement('canvas'); clockC.width = 128; clockC.height = 128; const cg = clockC.getContext('2d');
  cg.fillStyle = '#f2ead8'; cg.beginPath(); cg.arc(64, 64, 60, 0, 7); cg.fill();
  cg.strokeStyle = '#2b2118'; cg.lineWidth = 5; cg.beginPath(); cg.arc(64, 64, 58, 0, 7); cg.stroke();
  cg.strokeStyle = '#2b2118'; cg.lineWidth = 4;
  const hA = (7 + 52 / 60) / 12 * Math.PI * 2 - Math.PI / 2, mA = 52 / 60 * Math.PI * 2 - Math.PI / 2;
  cg.beginPath(); cg.moveTo(64, 64); cg.lineTo(64 + Math.cos(hA) * 30, 64 + Math.sin(hA) * 30); cg.stroke();
  cg.beginPath(); cg.moveTo(64, 64); cg.lineTo(64 + Math.cos(mA) * 44, 64 + Math.sin(mA) * 44); cg.stroke();
  const clock = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: P.tex(clockC), transparent: false, fog: true }));
  clock.position.set(-1.52, 7.5, 0); clock.rotation.y = -Math.PI / 2; clock.userData.ndSkip = true; tower.add(clock);
  // "8 MAY 1902" — diegetic text element 1 of 3: a painted board on the north
  // house wall, visible in shot 1 only (gated in worldState). It sits HIGH on the
  // ground floor (y 4.6, just under the jettied upper floor), above every walker's
  // head — the Dancing Plague round E lesson.
  townBoard = wallSign('8 MAY 1902', 3.2, 0.7, 4.5, 4.6, -4.90, townGroup);
  // Mount Pelée looming behind the town to the north: green lower slopes, dark
  // basalt summit with a thin plume. The plume sways (worldState).
  const peleLow = add(new THREE.ConeGeometry(36, 24, 12), M.hill, 0, 14, -110, townGroup, { cast: false });
  peleLow.scale.set(1, 1, 0.7);
  const peleTop = add(new THREE.ConeGeometry(9, 16, 12), volcanoMat, 0, 30, -110, townGroup, { cast: false });
  peleTop.scale.set(1, 1, 0.7);
  { const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, 3);
    pelePlume = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.7, fog: false, depthWrite: false }));
    pelePlume.position.set(0, 48, -110); pelePlume.scale.setScalar(14);
    pelePlume.userData.ndSkip = true; pelePlume.userData.isCloud = false; pelePlume.renderOrder = -1; scene.add(pelePlume); clouds.push(pelePlume);
  }
  // green slopes for the skyline + palms + street dressing (well, stall, barrels,
  // cart, hay, crates — low, south side, so they dress the foreground without
  // blocking the camera)
  for (const [hx, hz, hr] of [[-30, -50, 18], [10, -60, 24], [45, -45, 16], [-55, -30, 20]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), M.hillFar, hx, 2 - hr * 0.4, hz, townGroup, { cast: false });
    h.scale.y = 0.35;
  }
  palm(-18, 2, 6.5); palm(18, 0, 6); palm(-20, -10, 7); palm(20, -12, 6.5); palm(-12, -14, 6); palm(12, -14, 7);
  // dark cypress silhouettes behind the north row (round B: the roofs shot's
  // top strip was bare olive grass — these break it up; they hide behind the
  // houses in shot 1)
  for (const [cx, cz] of [[-10, -14], [-4, -14], [3, -14], [9, -14]]) {
    add(new THREE.ConeGeometry(1.2, 6, 8), M.cypress, cx, 5, cz, townGroup, { cast: false });
  }
  const well = new THREE.Group(); well.position.set(-2.5, 2, 3.5); townGroup.add(well);
  add(new THREE.CylinderGeometry(0.8, 0.85, 0.9, 12), stoneMat, 0, 0.45, 0, well);
  for (const s of [-1, 1]) add(tbox(0.1, 1.8, 0.1, 1), darkWoodMat, s * 0.7, 1.4, 0, well, { cast: false });
  gableRoof(1.9, 0.6, 1.2, roofMat, 0, 2.3, 0, well);
  add(new THREE.CylinderGeometry(0.25, 0.25, 0.3, 10), woodMat, 0, 1.1, 0, well, { cast: false });
  const stall = new THREE.Group(); stall.position.set(6, 2, 4); stall.rotation.y = -0.2; townGroup.add(stall);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.1, 2.2, 0.1, 1), darkWoodMat, sx, 1.1, sz, stall, { cast: false });
  for (let i = 0; i < 4; i++) add(tbox(0.62, 0.06, 2.4, 1), i % 2 ? redMat : creamMat, -0.93 + i * 0.62, 2.3, 0, stall, { cast: false });
  add(tbox(2.4, 0.15, 1.2, 1), benchWoodMat, 0, 0.9, 0, stall);
  for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.09, 8, 6), i % 2 ? redMat : greenMat, -0.8 + i * 0.4, 1.05, 0.1, stall, { cast: false });
  for (const [bx, bz] of [[9, 3.5], [10, 4.2], [-10.5, 3.8]]) {
    add(new THREE.CylinderGeometry(0.35, 0.35, 0.8, 12), woodMat, bx, 2.4, bz, townGroup);
    add(new THREE.TorusGeometry(0.36, 0.03, 6, 12), ironMat, bx, 2.65, bz, townGroup, { cast: false }).rotation.x = Math.PI / 2;
  }
  const cart = new THREE.Group(); cart.position.set(-10, 2, 4.5); cart.rotation.y = 0.4; townGroup.add(cart);
  add(tbox(1.8, 0.3, 1.0, 1), benchWoodMat, 0, 0.7, 0, cart);
  for (const s of [-1, 1]) {
    const wh = add(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 12), darkWoodMat, 0, 0.45, s * 0.55, cart, { cast: false });
    wh.rotation.x = Math.PI / 2;
  }
  for (const [hx, hz] of [[12, -2.5], [12.8, -2.2], [-13, 2.5]]) {
    const hb = add(tbox(0.9, 0.5, 0.6, 1), hayMat, hx, 2.25, hz, townGroup, { cast: false });
    hb.rotation.y = 0.3;
  }
  add(tbox(0.6, 0.5, 0.6, 1), benchWoodMat, 8, 2.25, -3.8, townGroup);
  add(tbox(0.5, 0.4, 0.5, 1), benchWoodMat, 8.7, 2.2, -3.6, townGroup, { cast: false });
  // the black shadow that spreads across the rooftops in shot 2 (dusk): a big
  // dark translucent plane just above the roofs, sweeping west to east (worldState)
  // — built here, gated + driven in worldState.
  shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(44, 26),
    new THREE.MeshBasicMaterial({ color: '#0a0a18', transparent: true, opacity: 0, fog: false, depthWrite: false }));
  shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.position.set(-22, 9.6, 0);
  shadowPlane.userData.ndSkip = true; townGroup.add(shadowPlane);
}

// ---------- The rubble field (shots 9, 12) ----------
// Same station as the town: Saint-Pierre flat grey rubble, one stone block standing.
// The cell-door-in-ruins prop stands at (2,2,-2) for shot 12 only.
const rubbleGroup = new THREE.Group(); scene.add(rubbleGroup);
let ruinsDoor, wispA, wispB;
{
  add(tbox(44, 0.1, 46, 3), rubbleMat, 0, 1.96, 0, rubbleGroup, { cast: false }); // the grey rubble ground (round C: 44x32 left the top band bare grass — now z -23..23)
  const rd = P.rng(71);
  for (let i = 0; i < 44; i++) { // scattered debris: broken stone, beams, twisted iron
    const x = -20 + rd() * 40, z = -20 + rd() * 40, k = rd();
    if (k < 0.45) add(tbox(0.4 + rd() * 0.9, 0.2 + rd() * 0.4, 0.3 + rd() * 0.6, 1), rubbleMat, x, 2.1 + rd() * 0.15, z, rubbleGroup, { cast: false }).rotation.y = rd() * 3;
    else if (k < 0.7) add(new THREE.DodecahedronGeometry(0.25 + rd() * 0.35, 0), rockMat, x, 2.2, z, rubbleGroup, { cast: false });
    else if (k < 0.88) { const b = add(tbox(1.2 + rd() * 1.2, 0.14, 0.14, 1), timberDarkMat, x, 2.15, z, rubbleGroup, { cast: false }); b.rotation.y = rd() * 3; b.rotation.z = (rd() - 0.5) * 0.3; }
    else add(new THREE.CylinderGeometry(0.03, 0.03, 0.8 + rd() * 0.8, 6), ironMat, x, 2.25, z, rubbleGroup, { cast: false }).rotation.z = Math.PI / 2 + (rd() - 0.5) * 0.6;
  }
  for (const [sx, sz, sw, sh, srot] of [[-6, -4, 2.2, 1.6, 0.2], [7, 3, 1.8, 1.2, -0.3], [-7, 5, 1.5, 2.0, 0.1], [11, -5, 2.0, 1.4, 0.4],
    // distant stubs + dead trees at the north edge (round C: the old ones sat
    // outside the 16° half-fov, so the frame's top stayed bare — now within ±7 m)
    [-5, -18, 2.5, 1.8, 0.15], [4, -20, 2.0, 1.5, -0.2]]) {
    const stub = add(tbox(sw, sh, 0.4, 1), stoneMat, sx, 2 + sh / 2, sz, rubbleGroup);
    stub.rotation.y = srot; stub.rotation.z = (srot - 0.2) * 0.08;
  }
  for (const [tx, tz] of [[-6, -19], [5, -21]]) {
    add(new THREE.ConeGeometry(0.5, 3.5, 6), timberDarkMat, tx, 3.7, tz, rubbleGroup, { cast: false });
    add(tbox(0.12, 1.2, 0.12, 1), timberDarkMat, tx + 0.3, 3.0, tz + 0.2, rubbleGroup, { cast: false }).rotation.z = 0.6;
  }
  // the one small stone block that stands in the middle: the surviving prison,
  // with its little iron door and grating on the south face
  add(tbox(2.5, 2.2, 2.5, 1), stoneMat, 0, 3.1, 0, rubbleGroup);
  add(tbox(2.7, 0.25, 2.7, 1), stoneMossMat, 0, 4.3, 0, rubbleGroup, { cast: false });
  add(tbox(0.9, 1.5, 0.08, 1), ironMat, 0, 2.9, 1.28, rubbleGroup, { cast: false });
  add(tbox(0.4, 0.14, 0.03, 1), toon({ color: '#14100e' }), 0, 3.95, 1.28, rubbleGroup, { cast: false });
  // the cell door standing alone in the ruins (shot 12 only — gated in worldState)
  ruinsDoor = new THREE.Group(); ruinsDoor.position.set(2, 2, -2); rubbleGroup.add(ruinsDoor);
  makeCellDoor(ruinsDoor, 0, 0, 0, { w: 1.6, h: 3.0 });
  // rubble at the door's base (round B: the two east rocks sat ~1 m from the
  // ruins camera and read as a giant dark blob across the lower third)
  for (const [dx, dz] of [[-1.4, 0.8], [-0.9, -0.9]]) {
    add(new THREE.DodecahedronGeometry(0.22 + Math.abs(dx) * 0.06, 0), rockMat, dx, 2.15, dz, ruinsDoor, { cast: false });
  }
  // two smoke wisps rising from the rubble (shot 9 only — driven in worldState)
  wispA = billboard(P.ashCloud(36), 3, 1.5, -6, 4, -3);
  wispA.material.opacity = 0.5;
  wispB = billboard(P.ashCloud(37), 2.5, 1.25, 8, 5, 4);
  wispB.material.opacity = 0.45;
}

// ---------- The night bar (shot 3) ----------
// Room x 24..36, z -6..6, floor y=2, ceiling y=7, open to the south (camera side).
const barGroup = new THREE.Group(); scene.add(barGroup);
let noticeBoard, barLanternGlow;
{
  add(tbox(12, 0.1, 14, 2), woodFloorMat, 30, 1.96, 1, barGroup, { cast: false }); // floor runs south to z=8, under the camera
  add(tbox(12, 5, 0.4, 2), plasterMat, 30, 4.5, -6, barGroup);          // north wall
  add(tbox(0.4, 5, 12, 2), plasterMat, 36, 4.5, 0, barGroup);         // east wall
  add(tbox(0.4, 5, 12, 2), plasterMat, 24, 4.5, 0, barGroup);         // west wall
  add(tbox(12, 0.15, 12, 2), M.plank, 30, 7, 0, barGroup, { cast: false }); // ceiling
  for (const bz of [-3, 0, 3]) add(tbox(12, 0.3, 0.4, 1), M.beamDark, 30, 6.8, bz, barGroup); // ceiling beams
  // the bar counter along the north wall + shelves with bottles
  add(tbox(6, 1.0, 0.8, 1), benchWoodMat, 30, 2.5, -5, barGroup);
  add(tbox(6.4, 0.1, 1.0, 1), darkWoodMat, 30, 3.05, -5, barGroup, { cast: false });
  for (const sy of [4.2, 4.9]) add(tbox(4, 0.08, 0.35, 1), benchWoodMat, 28, sy, -5.8, barGroup, { cast: false });
  const bottleCols = [glassGreenMat, glassBlueMat, glassBrownMat];
  for (let i = 0; i < 6; i++) {
    add(new THREE.CylinderGeometry(0.09, 0.11, 0.4, 10), bottleCols[i % 3], 26.5 + i * 0.6, 4.45, -5.8, barGroup, { cast: false });
  }
  for (let i = 0; i < 4; i++) {
    add(new THREE.CylinderGeometry(0.09, 0.11, 0.4, 10), bottleCols[(i + 1) % 3], 27 + i * 0.7, 5.15, -5.8, barGroup, { cast: false });
  }
  // "LUDGER SYLBARIS, 27" — diegetic text element 2 of 3: a paper notice on the
  // north wall above the counter, visible in shot 3 only (gated in worldState)
  noticeBoard = wallSign('LUDGER SYLBARIS, 27', 3.2, 0.7, 31.5, 4.6, -5.78, barGroup);
  // the lantern on the counter: brass holder + flickering glow billboard
  add(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 12), brassMat, 28.5, 3.12, -5, barGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), ironMat, 28.5, 3.3, -5, barGroup, { cast: false });
  barLanternGlow = billboard(P.radial('255,200,110', 0.9), 0.5, 0.7, 28.5, 3.55, -5);
  // a small window on the east wall with night-blue glow
  const bwin = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), nightWinMat);
  bwin.position.set(35.78, 4.5, 0); bwin.rotation.y = -Math.PI / 2; bwin.userData.ndSkip = true; barGroup.add(bwin);
  add(tbox(0.06, 1.6, 0.06, 1), darkWoodMat, 35.76, 4.5, 0, barGroup, { cast: false });
  add(tbox(0.06, 0.06, 1.2, 1), darkWoodMat, 35.76, 4.5, 0, barGroup, { cast: false });
  // the overturned table + tipped chairs in the middle of the room
  const otable = new THREE.Group(); otable.position.set(30, 2, 0.8); barGroup.add(otable);
  const oTop = add(tbox(1.4, 0.08, 1.0, 1), benchWoodMat, 0, 0.35, 0, otable);
  oTop.rotation.set(0.2, 0.3, 0.45);
  for (const [lx, lz] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]]) {
    const leg = add(tbox(0.07, 0.7, 0.07, 1), darkWoodMat, lx, 0.35, lz, otable, { cast: false });
    leg.rotation.z = 0.5;
  }
  // two chairs knocked over in the brawl: seat + back, tipped onto the floor
  // (round B: plain dark cubes read as floating slabs)
  for (const [cx, cz, cr] of [[28.6, 1.8, 0.9], [31.4, -0.2, -0.7]]) {
    const ch = new THREE.Group(); ch.position.set(cx, 2.2, cz); ch.rotation.z = cr; ch.rotation.y = cr * 0.5; barGroup.add(ch);
    add(tbox(0.45, 0.08, 0.45, 1), darkWoodMat, 0, 0, 0, ch, { cast: false });
    add(tbox(0.45, 0.5, 0.06, 1), darkWoodMat, 0, 0.28, -0.22, ch, { cast: false }).rotation.x = -0.25;
    for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]])
      add(tbox(0.05, 0.4, 0.05, 1), darkWoodMat, lx, -0.2, lz, ch, { cast: false });
  }
  // the broken bottle: green shards + a dark puddle on the floorboards
  const puddle = add(new THREE.CircleGeometry(0.35, 12), glassGreenMat, 30.8, 2.02, 1.2, barGroup, { cast: false });
  puddle.rotation.x = -Math.PI / 2; puddle.scale.set(1, 0.7, 1);
  for (let i = 0; i < 5; i++) {
    const sh = add(new THREE.ConeGeometry(0.06, 0.16, 4), glassGreenMat, 30.6 + (i % 3) * 0.18, 2.05, 1.1 + Math.floor(i / 3) * 0.2, barGroup, { cast: false });
    sh.rotation.set(0.4 * i, i, 0.3 * i);
  }
  add(new THREE.CylinderGeometry(0.09, 0.11, 0.35, 10), glassGreenMat, 31.2, 2.2, 0.6, barGroup, { cast: false }).rotation.z = Math.PI / 2 - 0.2; // the bottle's neck, lying on its side
  // stools + a barrel + a spittoon dressing the room
  for (const sx of [28, 32]) {
    add(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10), woodMat, sx, 2.55, -3.5, barGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), darkWoodMat, sx, 2.28, -3.5, barGroup, { cast: false });
  }
  add(new THREE.CylinderGeometry(0.35, 0.35, 0.8, 12), woodMat, 35, 2.4, -4.5, barGroup);
  add(new THREE.TorusGeometry(0.36, 0.03, 6, 12), ironMat, 35, 2.65, -4.5, barGroup, { cast: false }).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.18, 0.12, 0.2, 10), brassMat, 25.5, 2.12, -4, barGroup, { cast: false });
}

// ---------- The stone prison corridor (shot 4) ----------
// Corridor x 54..66, z -3..3, floor y=2, ceiling y=6, open to the south (camera
// side). Iron doors on the north wall, hanging lanterns, a barred window.
const corridorGroup = new THREE.Group(); scene.add(corridorGroup);
let corridorGlows = [];
{
  add(tbox(14, 0.1, 8, 2), stoneMat, 60, 1.96, 0, corridorGroup, { cast: false }); // floor runs south to z=4, under the camera
  add(tbox(14, 4.5, 0.4, 2), stoneMat, 60, 4.25, -3, corridorGroup);          // north wall
  add(tbox(0.4, 4.5, 6.4, 2), stoneMat, 53, 4.25, 0, corridorGroup);         // west end wall
  add(tbox(0.4, 4.5, 6.4, 2), stoneMat, 67, 4.25, 0, corridorGroup);         // east end wall
  add(tbox(14, 0.15, 6.4, 2), M.plank, 60, 6.5, 0, corridorGroup, { cast: false }); // ceiling
  for (const bx of [56, 60, 64]) add(tbox(0.3, 0.3, 6, 1), M.beamDark, bx, 6.3, 0, corridorGroup); // ceiling beams
  // three iron cell doors on the north wall, each with a grating slit + handle
  for (const dx of [56, 60, 64]) {
    add(tbox(1.4, 2.6, 0.08, 1), ironMat, dx, 3.3, -2.78, corridorGroup, { cast: false });
    add(tbox(0.4, 0.12, 0.03, 1), toon({ color: '#14100e' }), dx, 4.4, -2.76, corridorGroup, { cast: false });
    add(new THREE.TorusGeometry(0.09, 0.025, 6, 12), brassMat, dx + 0.45, 3.3, -2.72, corridorGroup, { cast: false });
  }
  // a small barred window on the north wall with a pale moonlight sliver
  const cwin = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), windowLightMat);
  cwin.position.set(58, 4.8, -2.76); cwin.userData.ndSkip = true; corridorGroup.add(cwin);
  for (const s of [-1, 1]) add(tbox(0.05, 1.2, 0.04, 1), ironMat, 58 + s * 0.22, 4.8, -2.74, corridorGroup, { cast: false });
  add(tbox(0.9, 0.05, 0.04, 1), ironMat, 58, 4.8, -2.74, corridorGroup, { cast: false });
  // three hanging lanterns along the corridor, flickering (worldState)
  for (const lx of [56, 60, 64]) {
    add(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 6), ironMat, lx, 6.0, -0.5, corridorGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 8), ironMat, lx, 5.5, -0.5, corridorGroup, { cast: false });
    const glow = billboard(P.radial('255,200,110', 0.9), 0.5, 0.7, lx, 5.5, -0.5);
    corridorGlows.push(glow);
  }
  // a bench against the north wall + a bucket + scattered straw
  add(tbox(1.6, 0.1, 0.5, 1), benchWoodMat, 62, 2.55, -2.5, corridorGroup);
  for (const s of [-1, 1]) add(tbox(0.08, 0.5, 0.08, 1), darkWoodMat, 62 + s * 0.7, 2.25, -2.5, corridorGroup);
  add(new THREE.CylinderGeometry(0.18, 0.14, 0.35, 10), woodMat, 57, 2.18, -2.4, corridorGroup, { cast: false });
  for (let i = 0; i < 6; i++) {
    const st = add(tbox(0.5, 0.02, 0.06, 1), hayMat, 58 + (i % 3) * 0.4, 2.03, -1 + Math.floor(i / 3) * 0.5, corridorGroup, { cast: false });
    st.rotation.y = i * 0.7;
  }
}

// ---------- The cell door (shot 5) ----------
// Small stone cell x 86..94, z -4..4, floor y=2, ceiling y=6, open to the south.
// The heavy iron door fills the frame; a key turns in its lock.
const cellGroup = new THREE.Group(); scene.add(cellGroup);
let cellKey, cellLanternGlow;
{
  add(tbox(8, 0.1, 10, 2), stoneMat, 90, 1.96, 0, cellGroup, { cast: false }); // floor runs south to z=5, under the camera
  add(tbox(8, 4.5, 0.4, 2), stoneMat, 90, 4.25, -4, cellGroup);          // north wall (holds the door)
  add(tbox(0.4, 4.5, 8, 2), stoneMat, 94, 4.25, 0, cellGroup);         // east wall
  add(tbox(0.4, 4.5, 8, 2), stoneMat, 86, 4.25, 0, cellGroup);         // west wall
  add(tbox(8, 0.15, 8, 2), M.plank, 90, 6.5, 0, cellGroup, { cast: false }); // ceiling
  for (const bz of [-2, 0, 2]) add(tbox(8, 0.3, 0.4, 1), M.beamDark, 90, 6.3, bz, cellGroup); // ceiling beams
  // the iron door in the north wall (z -4), with the turning key
  const door = makeCellDoor(cellGroup, 90, 2, -3.85, { w: 1.6, h: 3.0, key: true });
  cellKey = door.key;
  // the straw pallet + folded blanket in the corner + a bucket + a tin cup
  add(tbox(1.4, 0.18, 0.8, 1), hayMat, 87.8, 2.1, -3.2, cellGroup, { cast: false });
  add(tbox(0.7, 0.12, 0.6, 1), redMat, 87.8, 2.24, -3.2, cellGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.18, 0.14, 0.35, 10), woodMat, 92.5, 2.18, -3.2, cellGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 8), ironMat, 91.5, 2.07, -2.0, cellGroup, { cast: false });
  // an iron ring set in the west wall (the cell's only other furniture)
  add(new THREE.TorusGeometry(0.12, 0.025, 6, 12), ironMat, 86.25, 3.2, -1, cellGroup, { cast: false }).rotation.y = Math.PI / 2;
  // a hanging lantern on the west wall (round B: the door was a black rectangle
  // — warm light from the side lifts the iron + stone; gated in worldState)
  add(new THREE.CylinderGeometry(0.015, 0.015, 1.0, 6), ironMat, 89.5, 5.7, -2, cellGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 8), ironMat, 89.5, 5.1, -2, cellGroup, { cast: false });
  cellLanternGlow = billboard(P.radial('255,200,110', 0.9), 0.6, 0.8, 89.5, 5.1, -2);
}

// ---------- The prison cutaway (shot 6) ----------
// Side view: a low, half-buried stone building in a grassy mound. Mount Pelée is
// small on the far left; the door grating sits on the east face (right side),
// facing away from the volcano.
const prisonGroup = new THREE.Group(); scene.add(prisonGroup);
let prisonPlume;
{
  // the grassy mound the prison is half-buried in (round B: r12 filled 55% of
  // the frame with empty grass)
  const mound = add(new THREE.SphereGeometry(9, 20, 12), grassMat, 120, 1.2, 0, prisonGroup, { cast: false });
  mound.scale.y = 0.22;
  // the low stone building: base sunk into the mound, flat stone roof slab
  add(tbox(8, 2.5, 5, 1), stoneMat, 120, 3.0, 0, prisonGroup);
  add(tbox(8.4, 0.3, 5.4, 1), stoneMossMat, 120, 4.35, 0, prisonGroup, { cast: false });
  for (let i = 0; i < 5; i++) { // grass tufts on the roof
    const tuft = add(new THREE.ConeGeometry(0.16, 0.5, 5), scrubMat, 117 + i * 1.5, 4.7, (i % 2 ? 1 : -1) * 1.2, prisonGroup, { cast: false });
    tuft.rotation.z = (i - 2) * 0.15;
  }
  // the iron door + grating on the EAST face (away from Pelée, which is west).
  // Round C: the dark iron read as a black hole — a stone frame + lighter iron
  // so it reads as a door, and a bigger grating slit above it.
  // Parent fix: at shot distance the door still read as a black void (east
  // face in shadow), so brass hinge straps + lock give it door detail.
  add(tbox(1.6, 2.4, 0.06, 1), stoneMat, 123.97, 3.0, 0, prisonGroup, { cast: false }).rotation.y = Math.PI / 2;
  add(tbox(1.2, 2.0, 0.08, 1), toon({ color: '#5a5550' }), 124.05, 3.0, 0, prisonGroup, { cast: false }).rotation.y = Math.PI / 2;
  add(tbox(0.6, 0.2, 0.03, 1), toon({ color: '#2e2a26' }), 124.08, 4.15, 0, prisonGroup, { cast: false }).rotation.y = Math.PI / 2;
  for (const sz of [-0.4, 0.4]) { // brass hinge straps on the door face
    add(tbox(0.06, 2.0, 0.02, 1), toon({ color: '#8a6a30' }), 124.09, 3.0, sz, prisonGroup, { cast: false }).rotation.y = Math.PI / 2;
  }
  add(tbox(0.02, 0.25, 0.18, 1), toon({ color: '#8a6a30' }), 124.09, 2.9, 0, prisonGroup, { cast: false }).rotation.y = Math.PI / 2;
  // a small barred window on the south face (the camera side)
  const pwin = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), M.window);
  pwin.position.set(118, 3.4, 2.53); pwin.userData.ndSkip = true; prisonGroup.add(pwin);
  add(tbox(0.05, 0.9, 0.04, 1), ironMat, 118, 3.4, 2.55, prisonGroup, { cast: false });
  // Mount Pelée, small on the far left (round B: its base was hidden behind the
  // mound, so the dark summit floated — moved + enlarged so the green base reads)
  // Parent fix: the dark summit STILL floated — its base radius (5) was far
  // wider than the green cone at that height (r≈1.1), so it read as a
  // mushroom cap hovering on a spike. Narrowed + sunk so the summit sits
  // inside the green cone (base y 9.5, green r there 2.75 ≥ summit r 2.5).
  const pLow = add(new THREE.ConeGeometry(11, 10, 10), M.hill, 76, 7, -26, prisonGroup, { cast: false });
  pLow.scale.set(1, 1, 0.7);
  const pTop = add(new THREE.ConeGeometry(2.5, 6, 10), volcanoMat, 76, 12.5, -26, prisonGroup, { cast: false });
  pTop.scale.set(1, 1, 0.7);
  { const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, 5);
    prisonPlume = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.7, fog: false, depthWrite: false }));
    prisonPlume.position.set(76, 18, -26); prisonPlume.scale.setScalar(5);
    prisonPlume.userData.ndSkip = true; prisonPlume.userData.isCloud = false; prisonPlume.renderOrder = -1; scene.add(prisonPlume); clouds.push(prisonPlume);
  }
  // palms, rocks and a dirt path dressing the cutaway
  palm(112, 6, 6); palm(130, -6, 6.5);
  add(new THREE.DodecahedronGeometry(0.5, 0), rockMat, 114, 2.3, 4, prisonGroup, { cast: false });
  add(new THREE.DodecahedronGeometry(0.35, 0), rockMat, 128, 2.2, -4, prisonGroup, { cast: false });
  add(tbox(14, 0.05, 1.2, 1), dirtMat, 120, 2.02, 3.2, prisonGroup, { cast: false }); // round C: was z4.5, behind the camera — now in the foreground
  for (const [tx, tz] of [[117, 3.5], [124, 3.8], [128, 3.0]]) { // foreground tufts + a rock to break the empty grass
    add(new THREE.ConeGeometry(0.16, 0.5, 5), scrubMat, tx, 2.25, tz, prisonGroup, { cast: false });
  }
  add(new THREE.DodecahedronGeometry(0.4, 0), rockMat, 126, 2.2, 3.6, prisonGroup, { cast: false });
  for (const [hx, hz, hr] of [[95, -45, 14], [140, -40, 16], [120, -50, 18]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), M.hillFar, hx, 2 - hr * 0.4, hz, prisonGroup, { cast: false });
    h.scale.y = 0.35;
  }
}

// ---------- Mount Pelée (shots 7-8) ----------
// Big cone at (0,2,22): green lower slopes, dark basalt summit, crater. The summit
// splits (a glowing crack overlay + crater glow, worldState); the black cloud
// erupts and races south over the slopes; tiny houses at the foot flatten.
const volcanoGroup = new THREE.Group(); scene.add(volcanoGroup);
let crackCone, craterGlow, craterDisc, cloudGroup, cloudBillA, cloudBillB, cloudBillC, tinyHouses = [], volcanoSign;
{
  // green slopes around the volcano's foot
  for (const [hx, hz, hr] of [[-20, 40, 16], [25, 35, 18], [-30, 75, 20], [30, 80, 16], [0, 90, 22]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), M.hillFar, hx, 2 - hr * 0.4, hz, volcanoGroup, { cast: false });
    h.scale.y = 0.35;
  }
  // the cone: green lower slopes + dark basalt summit
  const vLow = add(new THREE.ConeGeometry(36, 26, 12), M.hill, 0, 15, 22, volcanoGroup, { cast: false });
  vLow.scale.set(1, 1, 0.7);
  const vTop = add(new THREE.ConeGeometry(8, 20, 12), volcanoMat, 0, 30, 22, volcanoGroup, { cast: false });
  vTop.scale.set(1, 1, 0.7);
  // the crater: a dark disc at the summit (gated to shot 7 in worldState —
  // round B: its rim read as a halo ring when seen from below in shot 8)
  craterDisc = add(new THREE.CircleGeometry(2.6, 16), toon({ color: '#1a1412' }), 0, 39.9, 22, volcanoGroup, { cast: false });
  craterDisc.rotation.x = -Math.PI / 2; craterDisc.scale.set(1, 0.7, 1);
  // the glowing crack overlay: a slightly larger cone with the fissure texture,
  // opacity driven by splitK in worldState (the summit splitting open)
  crackCone = new THREE.Mesh(new THREE.ConeGeometry(8.4, 20.5, 12),
    new THREE.MeshBasicMaterial({ map: P.tex(P.volcanoCracks(22)), transparent: true, opacity: 0, fog: true, depthWrite: false }));
  crackCone.position.set(0, 30, 22); crackCone.scale.set(1, 1, 0.7);
  crackCone.userData.ndSkip = true; volcanoGroup.add(crackCone);
  // the crater glow: an orange radial billboard over the crater, same driver
  craterGlow = billboard(P.radial('255,120,30', 0.9), 7, 7, 0, 41, 22);
  craterGlow.material.opacity = 0;
  // the black cloud: a group of dark ash spheres + two big ash billboards.
  // The group is positioned + scaled per frame from worldAt (cloudPos/cloudScale);
  // the billboards are scene-level (in `clouds`) so the render loop faces them at
  // the camera — worldState positions them from the same cloudPos.
  cloudGroup = new THREE.Group(); scene.add(cloudGroup);
  const ashR = P.rng(99);
  for (let i = 0; i < 7; i++) {
    const a = ashR() * Math.PI * 2, d = ashR() * 3.2;
    // round B: radii 1.6-3.2 made one giant featureless black ball — the
    // billboards (below) are the cloud's body now, the spheres its dark core
    const s = add(new THREE.SphereGeometry(1.2 + ashR() * 1.0, 12, 8), ashMat, Math.cos(a) * d, (ashR() - 0.5) * 2.5, Math.sin(a) * d, cloudGroup, { cast: false });
    s.scale.y = 0.7;
  }
  cloudBillA = billboard(P.ashCloud(36), 10, 5, 0, 36, 22);
  cloudBillA.material.opacity = 0.95;
  cloudBillB = billboard(P.ashCloud(37), 8, 4, 0, 36, 22);
  cloudBillB.material.opacity = 0.9;
  cloudBillC = billboard(P.ashCloud(38), 12, 6, 0, 36, 22);
  cloudBillC.material.opacity = 0.92;
  // the tiny houses at the volcano's foot (z 50..58): they flatten as the cloud
  // passes them in shot 8 (worldState, worldAt.flatten). Round B: the house at
  // (0.5,58) sat on the shot-7 camera — the whole row is clear of it now.
  const tinySpots = [[-7, 52], [-5, 54], [5, 51], [6.5, 55.5], [-7, 58]];
  for (const [tx, tz] of tinySpots) {
    const th = new THREE.Group(); th.position.set(tx, 2, tz); volcanoGroup.add(th);
    add(tbox(2, 1.5, 2, 2), plasterMat, 0, 0.75, 0, th);
    gableRoof(2.4, 0.8, 2.4, roofMat, 0, 1.5, 0, th);
    add(tbox(0.5, 0.9, 0.06, 1), darkWoodMat, 0, 0.45, 1.02, th, { cast: false });
    tinyHouses.push(th);
  }
  // "7:52 AM" — diegetic text element 3 of 3: a wooden signpost at the foot of the
  // volcano, visible in shot 7 only (gated in worldState). Round B: it sat at
  // the frame's right edge, half-cut behind the house — moved left + enlarged.
  volcanoSign = new THREE.Group(); volcanoSign.position.set(-3, 2, 58); volcanoGroup.add(volcanoSign);
  add(new THREE.CylinderGeometry(0.07, 0.09, 2.8, 8), darkWoodMat, 0, 1.4, 0, volcanoSign, { cast: false });
  wallSign('7:52 AM', 1.8, 0.55, 0, 2.4, 0.12, volcanoSign);
  // small dark-green trees at the cone's foot, breaking up the flat green
  // expanse (round B: the cone read as a blank green triangle). They sit on
  // flat ground just outside the cone's base radius, so their bases are not buried.
  for (const [tx, tz, ts] of [[-16, 46, 1.2], [18, 44, 1.5], [-28, 40, 1.1], [28, 38, 1.4], [-8, 56, 0.9], [12, 56, 1.0]]) {
    add(new THREE.ConeGeometry(1.1 * ts, 3.2 * ts, 8), M.cypress, tx, 2 + 1.4 * ts, tz, volcanoGroup, { cast: false });
  }
  palm(-12, 55, 6); palm(12, 52, 6.5); palm(-14, 48, 6);
}

// ---------- The rescue pile (shot 10) ----------
// A rubble pile at (60,2,60) with a half-buried stone block (the cell); three
// rescuers stand on top at y=3.4. Distant green slopes behind.
const rescueGroup = new THREE.Group(); scene.add(rescueGroup);
{
  // round B: rubbleMat (cobbles) read as a paved platform, not a rubble pile
  const mound = add(new THREE.SphereGeometry(4, 18, 12), dirtMat, 60, 1.6, 60, rescueGroup, { cast: false });
  mound.scale.y = 0.45;
  const mound2 = add(new THREE.SphereGeometry(2.5, 14, 10), dirtMat, 56.5, 1.8, 62, rescueGroup, { cast: false });
  mound2.scale.y = 0.4;
  const mound3 = add(new THREE.SphereGeometry(2.2, 14, 10), dirtMat, 63.5, 1.8, 57.5, rescueGroup, { cast: false });
  mound3.scale.y = 0.4;
  // the stone block (the cell) half-buried in the pile, iron door on its south face.
  // Round B: it sat dead centre 5 m from the camera and blocked the rescuers —
  // moved east to the pile's edge and shrunk.
  add(tbox(1.3, 1.1, 1.3, 1), stoneMat, 63, 2.6, 57.5, rescueGroup);
  add(tbox(0.7, 0.9, 0.08, 1), ironMat, 63, 2.55, 58.2, rescueGroup, { cast: false });
  add(tbox(0.3, 0.1, 0.03, 1), toon({ color: '#14100e' }), 63, 3.1, 58.2, rescueGroup, { cast: false });
  // debris scattered on the mound top, where the rescuers stand
  for (const [bx, bz, br] of [[59, 59, 0.4], [61, 61, -0.5], [58.5, 60.5, 1.2]]) {
    const b = add(tbox(1.2, 0.14, 0.14, 1), timberDarkMat, bx, 3.3, bz, rescueGroup, { cast: false });
    b.rotation.y = br; b.rotation.z = 0.15;
  }
  // broken wall stubs + fallen beams dressing the pile
  for (const [sx, sz, sw, sh, srot] of [[57, 58.5, 1.8, 1.1, 0.3], [63, 62, 1.5, 0.9, -0.2], [58, 63, 1.2, 1.4, 0.1]]) {
    const stub = add(tbox(sw, sh, 0.35, 1), stoneMat, sx, 2 + sh / 2, sz, rescueGroup);
    stub.rotation.y = srot; stub.rotation.z = 0.06;
  }
  for (const [bx, bz, br] of [[58.5, 59, 0.4], [62, 61.5, -0.5], [60, 63, 1.2]]) {
    const b = add(tbox(1.6, 0.14, 0.14, 1), timberDarkMat, bx, 2.4, bz, rescueGroup, { cast: false });
    b.rotation.y = br; b.rotation.z = 0.15;
  }
  for (const [hx, hz, hr] of [[40, 30, 18], [80, 35, 20], [60, 25, 16]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), M.hillFar, hx, 2 - hr * 0.4, hz, rescueGroup, { cast: false });
    h.scale.y = 0.35;
  }
  palm(52, 66, 6); palm(68, 54, 6.5);
  add(new THREE.DodecahedronGeometry(0.4, 0), rockMat, 55, 2.2, 57, rescueGroup, { cast: false });
  add(new THREE.DodecahedronGeometry(0.3, 0), rockMat, 65, 2.2, 63, rescueGroup, { cast: false });
}

// ---------- The circus tent (shot 11) ----------
// Striped tent (cylinder wall + cone roof, DoubleSide), central pole, small stage
// north, one bench row south, bunting, hanging lanterns. The camera sits inside.
const circusGroup = new THREE.Group(); scene.add(circusGroup);
let circusGlows = [], buntingGroup;
{
  add(new THREE.CircleGeometry(9, 24), dirtMat, 90, 2.01, 60, circusGroup, { cast: false }).rotation.x = -Math.PI / 2; // the sawdust ring
  const tentMat = new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(tentStripes(), 4, 1), side: THREE.DoubleSide });
  const tentWall = add(new THREE.CylinderGeometry(9, 9, 7, 24, 1, true), tentMat, 90, 5.5, 60, circusGroup, { cast: false });
  tentWall.material.side = THREE.DoubleSide;
  const tentRoof = add(new THREE.ConeGeometry(9.5, 4, 24), tentMat, 90, 11, 60, circusGroup, { cast: false });
  tentRoof.material.side = THREE.DoubleSide;
  add(new THREE.CylinderGeometry(0.12, 0.14, 9, 8), darkWoodMat, 90, 6.5, 60, circusGroup, { cast: false }); // the central pole
  const flag = add(new THREE.PlaneGeometry(0.9, 0.6), redMat, 90.45, 13.2, 60, circusGroup, { cast: false });
  flag.rotation.y = 0.4;
  // the small stage at the north end + a step up + a red curtain backdrop
  add(tbox(4.5, 0.9, 3, 1), benchWoodMat, 90, 2.45, 55, circusGroup);
  add(tbox(1.2, 0.45, 0.6, 1), benchWoodMat, 90, 2.22, 57, circusGroup, { cast: false }); // the step
  const curtain = add(new THREE.PlaneGeometry(5, 3.2), redMat, 90, 4.4, 53.4, circusGroup, { cast: false });
  curtain.material = new THREE.MeshToonMaterial({ gradientMap: grad, color: '#8a2a2a', side: THREE.DoubleSide });
  add(tbox(5.2, 0.15, 0.15, 1), brassMat, 90, 6.05, 53.4, circusGroup, { cast: false }); // the curtain rod
  // the bench row between the camera and the watchers (it hides their legs, so
  // they read as seated behind it). Round B: the row was 8 m wide at z64.3,
  // 3 m from the camera — the watchers were giant blurs at the frame edges.
  add(tbox(4, 0.45, 0.5, 1), benchWoodMat, 88.5, 2.25, 61.8, circusGroup);
  for (const s of [-1, 1]) add(tbox(0.1, 0.45, 0.1, 1), darkWoodMat, 88.5 + s * 1.9, 2.0, 61.8, circusGroup, { cast: false });
  // bunting strung across the tent, swaying gently (worldState)
  buntingGroup = new THREE.Group(); buntingGroup.position.set(90, 6.8, 58); circusGroup.add(buntingGroup);
  strut([-8, 0, 0], [8, 0, 0], 0.02, darkWoodMat, buntingGroup);
  const flagCols = [redMat, creamMat, blueMat, hayMat];
  for (let i = 0; i < 9; i++) {
    const tri = add(new THREE.ConeGeometry(0.22, 0.5, 3), flagCols[i % 4], -7.2 + i * 1.8, -0.3, 0, buntingGroup, { cast: false });
    tri.rotation.x = Math.PI; tri.rotation.y = Math.PI / 3;
  }
  // three hanging lanterns, flickering (worldState)
  for (const [lx, ly, lz] of [[86, 5.2, 58], [90, 5.6, 62], [94, 5.2, 58]]) {
    add(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 6), ironMat, lx, ly + 0.7, lz, circusGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 8), ironMat, lx, ly, lz, circusGroup, { cast: false });
    const glow = billboard(P.radial('255,200,110', 0.9), 0.5, 0.7, lx, ly, lz);
    circusGlows.push(glow);
  }
  // a small table with a top hat — the performer's dressing
  add(new THREE.CylinderGeometry(0.4, 0.35, 0.7, 10), darkWoodMat, 87, 2.35, 56, circusGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.09, 0.11, 0.28, 10), toon({ color: '#1a1a1a' }), 87, 2.85, 56, circusGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 12), toon({ color: '#1a1a1a' }), 87, 2.72, 56, circusGroup, { cast: false });
}
// unused in this short; kept so renderFrame's helmetState() has a target
const helmet = new THREE.Group(); scene.add(helmet); helmet.visible = false;

// ---------- cards ----------
const CW = 1200, CH = 2000, CM = 2.25; // canvas px, card height in metres (design 600x1000 -> 2.25 m)
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = P.tex(P.radial('20,14,30', 0.6));
class Card {
  constructor(scale = 1) {
    [this.c, this.g] = (() => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return [c, c.getContext('2d')]; })();
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.mat); this.mesh.userData.nd = cardNd(this.t); this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.userData.ndSkip = true; this.blob.renderOrder = 1;
    scene.add(this.mesh); scene.add(this.blob); this.key = ''; this.mesh.visible = this.blob.visible = false;
  }
  draw(key, fn) {
    if (key === this.key) return; this.key = key;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH); g.setTransform(CW / 600, 0, 0, CH / 1000, 0, 0);
    const p = new T.Pen(g); fn(p); this.t.needsUpdate = true;
  }
}
const cards = []; const getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const inkU = { col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 1.6 }, fogCol: { value: new THREE.Color() },
  sat: { value: 1.08 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.22 }, flash: { value: 0 } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D col, nd; uniform vec2 res; uniform float px, sat, vig, flash; uniform vec3 fogCol, lift, gain; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<16;i++){ float a = float(i)*.785398 + (i>7 ? .39 : 0.); float k = i>7 ? .5 : 1.;
      vec2 o = vec2(cos(a), sin(a))*rr*k/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;            // character cards: never outlined by the world ink
      if (card) ds = 1e4;                        // sky
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.006, .02, (ds - d)/d));                           // depth jump, near side only
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9); // crease
    }
    return e * (1. - smoothstep(140., 520., d)*.8);
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb;
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }` }));
const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
  float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  void main(){
    float c0 = coc(vUv);
    if (cinf < .5 || c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }` }));
// final copy with sRGB handled by the renderer output (we render to screen with linear->sRGB in the shader chunk)
dofScene.children[0].material.toneMapped = false;

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L, f) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop); skyU.hor.value.set(L.skyHor); skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
  waterU.deep.value.set(L.waterDeep); waterU.shal.value.set(L.waterShal); waterU.glint.value.set(L.glint);
}
function placeSun(L, focus) {
  // sun direction from azimuth/elevation in world space
  const az = rx(L.az), el = rx(L.el); tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  skyU.sunDir.value.copy(tmpV);
  sun.position.copy(focus).addScaledVector(tmpV, 80); sun.target.position.copy(focus);
  const ext = L.shadowExt || 30, sc = sun.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
}


function worldState(S, f) {
  const lerp = (a, b, t) => a + (b - a) * t;
  // sets are gated to their own shots (Dancing Plague round A lesson: a set visible
  // from another set's camera reads as a strange building / floating slab)
  townGroup.visible = ['town', 'roofs'].includes(S.id);
  rubbleGroup.visible = ['rubble', 'ruins'].includes(S.id);
  barGroup.visible = S.id === 'bar';
  corridorGroup.visible = S.id === 'corridor';
  cellGroup.visible = S.id === 'celldoor';
  prisonGroup.visible = S.id === 'prison';
  volcanoGroup.visible = ['volcano', 'cloud'].includes(S.id);
  rescueGroup.visible = S.id === 'rescue';
  circusGroup.visible = S.id === 'circus';
  // diegetic text: "8 MAY 1902" in shot 1, "LUDGER SYLBARIS, 27" in shot 3,
  // "7:52 AM" on the volcano signpost in shot 7 — one per frame, never more
  townBoard.visible = S.id === 'town';
  noticeBoard.visible = S.id === 'bar';
  volcanoSign.visible = S.id === 'volcano';
  // the cell door standing alone in the ruins (shot 12 only)
  ruinsDoor.visible = S.id === 'ruins';
  // the black shadow spreads across the dusk rooftops (shot 2, from frame 0):
  // the plane sweeps west to east and darkens as it goes
  shadowPlane.visible = S.id === 'roofs';
  shadowPlane.position.x = lerp(-22, 22, S.shadowK);
  shadowPlane.material.opacity = 0.30 * S.shadowK; // round B: 0.45 read as a blackout once the street was lit
  // the Pelée plumes sway (town + prison shots); hidden elsewhere
  pelePlume.material.opacity = S.id === 'town' ? 0.7 : 0;
  pelePlume.position.x = S.swayK * 0.6;
  prisonPlume.material.opacity = S.id === 'prison' ? 0.7 : 0;
  prisonPlume.position.x = 76 + S.swayK * 0.4;
  // lantern flicker: bar, corridor and circus glows (the glows are scene-level
  // billboards, so they must be gated by opacity here, not by their groups)
  const flick = 0.35 + 0.6 * S.lanternK;
  barLanternGlow.material.opacity = S.id === 'bar' ? flick : 0;
  barLanternGlow.scale.setScalar(0.65 + S.lanternK * 0.55);
  for (const g of corridorGlows) { g.material.opacity = S.id === 'corridor' ? flick : 0; g.scale.setScalar(0.65 + S.lanternK * 0.55); }
  for (const g of circusGlows) { g.material.opacity = S.id === 'circus' ? flick : 0; g.scale.setScalar(0.65 + S.lanternK * 0.55); }
  // the cell's hanging lantern (round B: the door needed warm side light)
  cellLanternGlow.material.opacity = S.id === 'celldoor' ? flick : 0;
  cellLanternGlow.scale.setScalar(0.65 + S.lanternK * 0.55);
  // the key turns in the cell-door lock (shot 5): a quarter-turn with a jiggle
  if (cellKey) cellKey.rotation.z = S.keyK * Math.PI / 2 + S.keyJig;
  // the volcano summit splits (shot 7): glowing cracks + crater glow fade in
  crackCone.material.opacity = S.id === 'volcano' ? S.splitK * 0.9 : 0;
  craterGlow.material.opacity = S.id === 'volcano' ? S.splitK * 0.9 : 0;
  // the crater disc only in shot 7: from below (shot 8) its rim reads as a ring
  craterDisc.visible = false; // round C: ring test — the disc sits inside the cone and only produced a halo ring at the apex
  // the black cloud: positioned + scaled from worldAt (shared with the camera)
  const cloudOn = ['volcano', 'cloud'].includes(S.id);
  cloudGroup.visible = cloudOn;
  cloudGroup.position.set(...S.cloudP);
  cloudGroup.scale.setScalar(S.cloudS);
  cloudBillA.visible = cloudBillB.visible = cloudBillC.visible = cloudOn;
  cloudBillA.position.set(S.cloudP[0], S.cloudP[1] + 1, S.cloudP[2]);
  cloudBillA.scale.setScalar(S.cloudS); // the geometry already carries the 10x5 size
  cloudBillB.position.set(S.cloudP[0] - 2 * S.cloudS, S.cloudP[1] - 1, S.cloudP[2] + 1);
  cloudBillB.scale.setScalar(S.cloudS);
  cloudBillC.position.set(S.cloudP[0] + 2.5 * S.cloudS, S.cloudP[1] + 0.5, S.cloudP[2] - 1);
  cloudBillC.scale.setScalar(S.cloudS);
  // the tiny houses at the volcano's foot flatten as the cloud passes them (shot 8)
  for (let i = 0; i < tinyHouses.length; i++) {
    const k = S.flatten[i] || 0;
    tinyHouses[i].scale.y = 1 - 0.85 * k;
    tinyHouses[i].rotation.z = 0.15 * k;
  }
  // smoke wisps rising from the rubble (shot 9 only): two slow rising loops
  wispA.visible = wispB.visible = S.id === 'rubble';
  wispA.position.set(-6, 3 + S.wispK * 5, -3);
  wispA.material.opacity = 0.5 * (1 - S.wispK);
  wispB.position.set(8, 3.5 + ((S.wispK + 0.5) % 1) * 4, 4);
  wispB.material.opacity = 0.45 * (1 - ((S.wispK + 0.5) % 1));
  // the circus bunting sways gently
  if (buntingGroup) buntingGroup.rotation.z = 0.02 * Math.sin(f * 0.1);
  // the palm fronds sway (a slow breeze — the town and prison shots)
  for (let i = 0; i < palmFronds.length; i++) palmFronds[i].rotation.y = S.swayK * 0.05;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a
  // still image. Clouds show only in the outdoor shots (indoors they are behind
  // walls anyway). In the dusk roofs shot they dim to dark silhouettes.
  const outdoor = ['town', 'roofs', 'prison', 'volcano', 'cloud', 'rubble', 'rescue', 'ruins'].includes(S.id);
  for (const [ci, c] of clouds.entries()) {
    // only the true drifting clouds are driven here; plumes, glows, wisps and
    // ash billboards are scene-level too but are handled above
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    c.material.opacity = S.id === 'roofs' ? 0.3 : 0.9;
  }
  waterU.t.value = f / 30;
}

function drawActors(list, cam) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  list.forEach((a, i) => {
    const c = getCard(i);
    c.draw(a.key, a.draw);
    c.mesh.visible = true; c.mesh.position.set(a.x, a.y, a.z);
    const s = a.s || 1; c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    c.mat.color.set(a.tint || '#ffffff'); c.mat.opacity = a.alpha ?? 1;
    c.mesh.castShadow = a.shadow !== false;
    c.mesh.renderOrder = a.order || 2;
    if (a.blob !== false && a.y < DECK + 0.5) { c.blob.visible = true; c.blob.position.set(a.x, (a.ground ?? DECK) + 0.02, a.z); c.blob.scale.set(0.95 * s, 0.6 * s, 1); }
  });
}

const helmetState = (h) => {
  helmet.visible = !!h; if (!h) return;
  helmet.position.set(h.x, h.y, h.z); helmet.rotation.set(h.rx || 0, h.ry || 0, h.rz || 0); helmet.scale.setScalar(h.s || 0.17);
};

const swapForNd = (on) => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip) { o.userData.vis0 = o.visible; o.visible = false; return; }
      if (o === sky || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
      o.material = o.userData.nd || ndMat;
    } else {
      o.material = o.userData.mat0; if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
    }
  });
};

window.renderFrame = (f) => {
  const S = shotAt(f), L = lightFor(S, f), C = camAt(f);
  applyLight(L, f);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const W_ = worldAt(f); worldState(W_, f);
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)));
  drawActors([...actorsAt(f, T), ...fxAt(f, T)], camera);
  helmetState(W_.helmet);
  sky.position.copy(camera.position);
  for (const c of clouds) c.quaternion.copy(camera.quaternion);
  // pass A: colour
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // pass B: normal + depth
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  if (window.DEBUG_ND) { const dm = new THREE.MeshBasicMaterial({ map: rtNd.texture }); const ds = fs(dm); renderer.setRenderTarget(null); renderer.render(ds, fsCam); return true; }
  // ink + grade
  const D = dofAt(f);
  inkU.px.value = 2.5; inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0); inkU.vig.value = L.vig ?? 0.22;
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  // lens
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf; dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  return true;
};
window.TOTAL = TOTAL;
window.ready = true;
