import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { TOTAL, JAM_F, STING_F, smooth, shotAt, camAt, dofAt, lightFor, actorsAt, worldAt, fxAt } from './story.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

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
const plasterMat2 = texM(P.plaster(18, 28), 1, 1);
const timberMat = texM(P.beam(2), 1, 2);
const timberDarkMat = texM(P.beam(3, [28, 36, 30]), 1, 2);
const roofMat = texM(P.roof(9), 2, 2);
const thatchMat = texM(P.thatch(64), 2, 2);
const brickMat = texM(P.brickWall(41), 2, 2);
const stoneMat = texM(P.stone(4), 1, 1);
const stoneMossMat = texM(P.mossy(P.stone(4), 5, 1.2), 1, 1);
const grassMat = texM(P.grass(6), 40, 40);
const dirtMat = texM(P.dirt(7), 6, 30);
const woodFloorMat = texM(P.planks(1), 4, 2);
const benchWoodMat = texM(P.planks(11), 1, 1);
const ledgerMat = texM(P.ledgerPage(45), 1, 1);
const darkWoodMat = toon({ color: '#4a3524' });
const woodMat = toon({ color: '#7a5434' });
const ironMat = toon({ color: '#5c5a57' });
const brassMat = toon({ color: '#b08a4a' });
const paperMat = toon({ color: '#f2ead8' });
const lampGlowMat = toon({ color: '#ffe8b0' });
const windowLightMat = toon({ color: '#bfe0f0' });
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
  // NO ndSkip (round E take 2): the board is an opaque surface that must occlude
  // what is behind it in the normal+depth pass — with ndSkip the ink pass drew
  // the timber verticals' outlines straight over the text
  m.position.set(px, py, pz); parent.add(m); return m;
};
// a plain medieval banner: red field, gold border, white cross — NOT the kit's
// Roman SPQR banner (round A: the SPQR text was wrong for 1518 Strasbourg)
const redBanner = () => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 320; const g = c.getContext('2d');
  g.fillStyle = '#a8282a'; g.fillRect(0, 0, 128, 320);
  g.strokeStyle = '#d9a845'; g.lineWidth = 8; g.strokeRect(6, 6, 116, 308);
  g.fillStyle = '#f2ead8';
  g.fillRect(58, 60, 12, 130); g.fillRect(28, 100, 72, 12); // a white cross
  g.beginPath(); g.moveTo(0, 320); g.lineTo(32, 280); g.lineTo(64, 320); g.lineTo(96, 280); g.lineTo(128, 320); g.fill();
  return c;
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
// a gable roof: two sloped slabs meeting at a ridge (w = span, h = rise, d = depth)
const gableRoof = (w, h, d, mat, x, y, z, parent) => {
  const slope = Math.hypot(w / 2, h), ang = Math.atan2(h, w / 2);
  for (const s of [-1, 1]) {
    const slab = add(tbox(slope + 0.15, 0.08, d + 0.15, 1), mat, x + s * w / 4, y + h / 2, z, parent, { cast: false });
    slab.rotation.z = -s * ang; // the ridge is at the centre: the outer end hangs low
  }
};
// a half-timbered house: plaster body + timber frame strips + door + windows + roof.
// Faces +z (toward the street/camera). w = width, floors = 1 or 2.
const makeHouse = (x, z, w, rotY, parent, opts = {}) => {
  const g = new THREE.Group(); g.position.set(x, 2, z); g.rotation.y = rotY; parent.add(g);
  const floors = opts.floors ?? 2, h1 = 3, h2 = floors === 2 ? 2.6 : 0;
  const bodyMat = opts.plaster === 2 ? plasterMat2 : plasterMat;
  add(tbox(w, h1, 3, 2), bodyMat, 0, h1 / 2, 0, g); // ground floor
  if (floors === 2) add(tbox(w + 0.4, h2, 3.3, 2), bodyMat, 0, h1 + h2 / 2, 0, g); // jettied upper floor
  const topY = h1 + h2;
  gableRoof(w + 0.6, 1.6, 3.8, opts.roof === 'thatch' ? thatchMat : roofMat, 0, topY, 0, g);
  // timber framing on the front face (z = +1.5 / +1.65)
  const fz = 1.52, fz2 = 1.67;
  for (const vx of [-w / 2 + 0.3, -w / 6, w / 6, w / 2 - 0.3]) {
    add(tbox(0.12, h1, 0.06, 1), timberDarkMat, vx, h1 / 2, fz, g, { cast: false });
    if (floors === 2) add(tbox(0.12, h2, 0.06, 1), timberDarkMat, vx, h1 + h2 / 2, fz2, g, { cast: false });
  }
  add(tbox(w, 0.12, 0.06, 1), timberDarkMat, 0, h1 - 0.06, fz, g, { cast: false });
  add(tbox(w + 0.4, 0.14, 0.06, 1), timberDarkMat, 0, h1 + 0.07, fz2, g, { cast: false });
  if (floors === 2) add(tbox(w + 0.4, 0.12, 0.06, 1), timberDarkMat, 0, h1 + h2 - 0.06, fz2, g, { cast: false });
  // door (front, ground floor, offset to one side unless centred)
  const dx = opts.doorX ?? -w / 4;
  add(tbox(0.9, 1.9, 0.1, 1), darkWoodMat, dx, 0.95, fz + 0.02, g, { cast: false });
  // windows with cross bars + shutters
  const wins = opts.windows ?? [[w / 4, 1.8], [-w / 4, h1 + 1.3], [w / 4, h1 + 1.3]];
  for (const [wx, wy] of wins) {
    const wz = wy > h1 ? fz2 + 0.01 : fz + 0.01;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), M.window);
    win.position.set(wx, wy, wz); win.userData.ndSkip = true; g.add(win);
    add(tbox(0.06, 0.9, 0.04, 1), darkWoodMat, wx, wy, wz + 0.01, g, { cast: false });
    add(tbox(0.7, 0.06, 0.04, 1), darkWoodMat, wx, wy, wz + 0.01, g, { cast: false });
    for (const s of [-1, 1]) add(tbox(0.3, 0.9, 0.04, 1), woodMat, wx + s * 0.55, wy, wz, g, { cast: false });
  }
  // chimney
  if (opts.chimney !== false) add(tbox(0.5, 1.2, 0.5, 1), brickMat, w / 4, topY + 1.6, -0.5, g, { cast: false });
  return g;
};

// the town ground: one big grass plane under everything, always visible (it must
// NOT live in a shot-gated group — round A: the market shots showed the water
// plane past the dirt patch because the grass lived in streetGroup)
const groundGroup = new THREE.Group(); scene.add(groundGroup);
add(tbox(220, 0.1, 220, 40), grassMat, 30, 1.93, 30, groundGroup, { cast: false });

// ---------- The Strasbourg street (shots 1-4, 11) ----------
// Open to the south (camera side): houses only on the north side and the ends;
// the south side holds low props (well, stalls, barrels, cart) that dress the
// foreground without blocking the camera.
const streetGroup = new THREE.Group(); scene.add(streetGroup);
let strasbourgBoard, calGroup, calPivot;
{
  // cobbles for the street, running south under the cameras (z -6..16)
  add(tbox(34, 0.1, 22, 4), cobbleMat, 0, 1.96, 5, streetGroup, { cast: false });
  // north row of half-timbered houses (front faces at z=-5)
  makeHouse(-12, -6.5, 5, 0, streetGroup, { windows: [[1.2, 1.8], [-1.2, 4.3], [1.2, 4.3]] });
  makeHouse(-6.5, -6.5, 5, 0, streetGroup, { plaster: 2, roof: 'thatch', windows: [[1.2, 1.8], [-1.2, 4.3], [1.2, 4.3]] });
  makeHouse(-1, -6.5, 5, 0, streetGroup, { windows: [[1.2, 1.8], [-1.2, 4.3], [1.2, 4.3]] });
  makeHouse(4.5, -6.5, 5, 0, streetGroup, { plaster: 2, windows: [[1.2, 1.8], [-1.2, 4.3], [1.2, 4.3]] });
  makeHouse(10, -6.5, 5, 0, streetGroup, { roof: 'thatch', windows: [[1.2, 1.8], [-1.2, 4.3], [1.2, 4.3]] });
  // west end: a house turned to face the street
  makeHouse(-15, -6.5, 5, Math.PI / 2, streetGroup, { floors: 1, windows: [[1.2, 1.8], [-1.2, 1.8]] });
  // the church tower at the east end, with a clock face toward the street
  const tower = new THREE.Group(); tower.position.set(14.5, 2, -3); streetGroup.add(tower);
  add(tbox(3, 9, 3, 2), stoneMat, 0, 4.5, 0, tower);
  add(tbox(3.4, 0.4, 3.4, 1), stoneMossMat, 0, 9.1, 0, tower, { cast: false });
  const spire = add(new THREE.ConeGeometry(2.4, 3.5, 4), roofMat, 0, 11, 0, tower);
  spire.rotation.y = Math.PI / 4;
  const clockC = document.createElement('canvas'); clockC.width = 128; clockC.height = 128; const cg = clockC.getContext('2d');
  cg.fillStyle = '#f2ead8'; cg.beginPath(); cg.arc(64, 64, 60, 0, 7); cg.fill();
  cg.strokeStyle = '#2b2118'; cg.lineWidth = 5; cg.beginPath(); cg.arc(64, 64, 58, 0, 7); cg.stroke();
  cg.strokeStyle = '#2b2118'; cg.lineWidth = 4;
  cg.beginPath(); cg.moveTo(64, 64); cg.lineTo(64, 30); cg.stroke();
  cg.beginPath(); cg.moveTo(64, 64); cg.lineTo(88, 72); cg.stroke();
  const clock = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: P.tex(clockC), transparent: false, fog: true }));
  clock.position.set(-1.52, 7.5, 0); clock.rotation.y = -Math.PI / 2; clock.userData.ndSkip = true; tower.add(clock);
  // "Strasbourg, mid-July 1518" — diegetic text element 1 of 3: a painted board on
  // the north house wall, visible in shot 1 only (gated in worldState). Round E:
  // it sits HIGH on the ground floor (y 4.6, just under the jettied upper floor),
  // above every walker's head (heads top out at ~4.2) — round B's y 2.7 put it at
  // torso height and the green townswoman hid all but "...ourg" and "...uly 1518".
  strasbourgBoard = wallSign('Strasbourg, mid-July 1518', 3.2, 0.7, 4.5, 4.6, -4.90, streetGroup);
  // the notice post with the flipping calendar page (shot 11 only — the whole group
  // is gated in worldState). The board faces the empty-shot camera (south-west).
  calGroup = new THREE.Group(); calGroup.position.set(-2, 2, 2.5); calGroup.rotation.y = -0.5; streetGroup.add(calGroup);
  add(tbox(0.14, 2.2, 0.14, 1), darkWoodMat, 0, 1.1, 0, calGroup, { cast: false }); // the post
  add(tbox(1.5, 1.8, 0.08, 1), darkWoodMat, 0, 2.6, 0, calGroup); // the board backing
  // the September page underneath (revealed when the July page flips away)
  const septC = document.createElement('canvas'); septC.width = 256; septC.height = 320; const sg = septC.getContext('2d');
  sg.fillStyle = '#f2ead8'; sg.fillRect(0, 0, 256, 320);
  sg.fillStyle = '#2b2118'; sg.textAlign = 'center'; sg.font = 'bold 44px DejaVu Serif, serif';
  sg.fillText('September', 128, 90); sg.fillText('1518', 128, 150);
  sg.fillStyle = '#c98a3a'; // autumn leaves on the page
  for (const [lx, ly] of [[40, 210], [90, 240], [150, 215], [200, 245], [120, 275]]) {
    sg.beginPath(); sg.ellipse(lx, ly, 14, 8, 0.6, 0, 7); sg.fill();
  }
  const septPage = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6),
    new THREE.MeshBasicMaterial({ map: P.tex(septC), transparent: false, fog: true }));
  septPage.position.set(0, 2.6, 0.05); septPage.userData.ndSkip = true; calGroup.add(septPage);
  // the July page on top, hinged at its top edge — it flips up on "By September,".
  // Round B: the page hangs from a pivot GROUP with a blank back plane behind it,
  // so the flipped page shows blank paper instead of mirrored text (round A: the
  // DoubleSide page showed "July 1518" mirrored after flipping).
  const julyC = document.createElement('canvas'); julyC.width = 256; julyC.height = 320; const jg = julyC.getContext('2d');
  jg.fillStyle = '#f2ead8'; jg.fillRect(0, 0, 256, 320);
  jg.fillStyle = '#2b2118'; jg.textAlign = 'center'; jg.font = 'bold 52px DejaVu Serif, serif';
  jg.fillText('July', 128, 100); jg.fillText('1518', 128, 165);
  jg.fillStyle = '#e8b820'; jg.beginPath(); jg.arc(128, 240, 30, 0, 7); jg.fill();
  calPivot = new THREE.Group(); calPivot.position.set(0, 3.4, 0.06); calGroup.add(calPivot);
  const julyGeo = new THREE.PlaneGeometry(1.3, 1.6); julyGeo.translate(0, -0.8, 0); // pivot at the top edge
  const calPage = new THREE.Mesh(julyGeo,
    new THREE.MeshBasicMaterial({ map: P.tex(julyC), transparent: false, fog: true }));
  calPage.position.set(0, 0, 0); calPage.userData.ndSkip = true; calPivot.add(calPage);
  const calBackGeo = new THREE.PlaneGeometry(1.3, 1.6); calBackGeo.translate(0, -0.8, 0);
  const calBack = new THREE.Mesh(calBackGeo, paperMat);
  calBack.position.set(0, 0, -0.01); calBack.rotation.y = Math.PI; calBack.userData.ndSkip = true; calPivot.add(calBack);
  // the well on the south side (low, foreground dressing)
  const well = new THREE.Group(); well.position.set(-6, 2, 3.5); streetGroup.add(well);
  add(new THREE.CylinderGeometry(0.8, 0.85, 0.9, 12), stoneMat, 0, 0.45, 0, well);
  for (const s of [-1, 1]) add(tbox(0.1, 1.8, 0.1, 1), darkWoodMat, s * 0.7, 1.4, 0, well, { cast: false });
  gableRoof(1.9, 0.6, 1.2, thatchMat, 0, 2.3, 0, well);
  add(new THREE.CylinderGeometry(0.25, 0.25, 0.3, 10), woodMat, 0, 1.1, 0, well, { cast: false }); // the bucket
  // a market stall on the south side: posts + striped roof + counter with goods
  const stall = new THREE.Group(); stall.position.set(6, 2, 4); stall.rotation.y = -0.2; streetGroup.add(stall);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.1, 2.2, 0.1, 1), darkWoodMat, sx, 1.1, sz, stall, { cast: false });
  for (let i = 0; i < 4; i++) add(tbox(0.62, 0.06, 2.4, 1), i % 2 ? redMat : creamMat, -0.93 + i * 0.62, 2.3, 0, stall, { cast: false });
  add(tbox(2.4, 0.15, 1.2, 1), benchWoodMat, 0, 0.9, 0, stall);
  for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.09, 8, 6), i % 2 ? redMat : greenMat, -0.8 + i * 0.4, 1.05, 0.1, stall, { cast: false });
  for (let i = 0; i < 3; i++) add(tbox(0.3, 0.12, 0.2, 1), hayMat, 0.5 + i * 0.35, 1.04, -0.3, stall, { cast: false });
  // barrels, a cart, hay bales, crates and sacks dressing the street
  for (const [bx, bz] of [[9, 3.5], [10, 4.2], [-10.5, 3.8]]) {
    add(new THREE.CylinderGeometry(0.35, 0.35, 0.8, 12), woodMat, bx, 2.4, bz, streetGroup);
    add(new THREE.TorusGeometry(0.36, 0.03, 6, 12), ironMat, bx, 2.65, bz, streetGroup, { cast: false }).rotation.x = Math.PI / 2;
  }
  const cart = new THREE.Group(); cart.position.set(-10, 2, 4.5); cart.rotation.y = 0.4; streetGroup.add(cart);
  add(tbox(1.8, 0.3, 1.0, 1), benchWoodMat, 0, 0.7, 0, cart);
  for (const s of [-1, 1]) {
    const wh = add(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 12), darkWoodMat, 0, 0.45, s * 0.55, cart, { cast: false });
    wh.rotation.x = Math.PI / 2;
  }
  add(tbox(1.2, 0.06, 0.06, 1), darkWoodMat, 1.4, 0.6, 0, cart, { cast: false }).rotation.z = -0.3;
  for (const [hx, hz] of [[12, -2.5], [12.8, -2.2], [-13, 2.5]]) {
    const hb = add(tbox(0.9, 0.5, 0.6, 1), hayMat, hx, 2.25, hz, streetGroup, { cast: false });
    hb.rotation.y = 0.3;
  }
  add(tbox(0.6, 0.5, 0.6, 1), benchWoodMat, 8, 2.25, -3.8, streetGroup);
  add(tbox(0.5, 0.4, 0.5, 1), benchWoodMat, 8.7, 2.2, -3.6, streetGroup, { cast: false });
  // distant hills and trees beyond the town, for the skyline
  for (const [hx, hz, hr] of [[-30, -50, 18], [10, -60, 24], [45, -45, 16], [-55, -30, 20]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), M.hillFar, hx, 2 - hr * 0.4, hz, streetGroup, { cast: false });
    h.scale.y = 0.35;
  }
  for (const [tx, tz] of [[-18, -12], [-20, -8], [18, -12], [20, -9], [-14, -14], [14, -14]]) {
    add(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 8), M.trunk, tx, 2.6, tz, streetGroup, { cast: false });
    add(new THREE.ConeGeometry(0.9, 3.2, 8), M.cypress, tx, 4.6, tz, streetGroup, { cast: false });
  }
}

// ---------- The scriptorium (shot 5) ----------
// Room x 24..36, z -6..6, floor y=2, ceiling y=7, open to the south (camera side).
// The desk holds the open chronicle (tally marks + "50 to 400"), a quill, an
// inkwell and a flickering candle.
const scriptoriumGroup = new THREE.Group(); scene.add(scriptoriumGroup);
let candleFlame, chronPageR, writeStroke, quillMesh;
{
  add(tbox(12, 0.1, 14, 2), woodFloorMat, 30, 1.96, 1, scriptoriumGroup, { cast: false }); // floor runs south to z=8, under the camera
  add(tbox(12, 5, 0.4, 2), plasterMat, 30, 4.5, -6, scriptoriumGroup);          // north wall
  add(tbox(0.4, 5, 12, 2), plasterMat, 36, 4.5, 0, scriptoriumGroup);         // east wall
  add(tbox(0.4, 5, 12, 2), plasterMat2, 24, 4.5, 0, scriptoriumGroup);        // west wall
  add(tbox(12, 0.15, 12, 2), M.plank, 30, 7, 0, scriptoriumGroup, { cast: false }); // ceiling
  for (const bz of [-3, 0, 3]) add(tbox(12, 0.3, 0.4, 1), M.beamDark, 30, 6.8, bz, scriptoriumGroup); // ceiling beams
  // a small window on the north wall with warm dusk glow
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), sunGlowMat);
  win.position.set(27, 4.8, -5.78); win.userData.ndSkip = true; scriptoriumGroup.add(win);
  add(tbox(0.06, 1.6, 0.06, 1), darkWoodMat, 27, 4.8, -5.74, scriptoriumGroup, { cast: false });
  add(tbox(1.2, 0.06, 0.06, 1), darkWoodMat, 27, 4.8, -5.74, scriptoriumGroup, { cast: false });
  // the desk mid-room
  add(tbox(1.8, 0.1, 1.0, 1), benchWoodMat, 30, 2.85, 0, scriptoriumGroup); // desk top
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.09, 0.85, 0.09, 1), darkWoodMat, 30 + sx * 0.8, 2.42, sz * 0.4, scriptoriumGroup);
  // the open chronicle book: two angled pages with tally marks and "50 to 400".
  // "50 to 400" — diegetic text element 2 of 3, written on the page, shot 5 only.
  const chronC = document.createElement('canvas'); chronC.width = 512; chronC.height = 640; const cc = chronC.getContext('2d');
  cc.fillStyle = '#f2ead8'; cc.fillRect(0, 0, 512, 640);
  cc.strokeStyle = '#3a2c1c'; cc.lineWidth = 2; cc.strokeRect(14, 14, 484, 612);
  cc.fillStyle = '#2b2118'; cc.textAlign = 'center'; cc.font = 'bold 34px DejaVu Serif, serif';
  cc.fillText('Chronica', 256, 62);
  cc.strokeStyle = '#2b2118'; cc.lineWidth = 2;
  cc.beginPath(); cc.moveTo(120, 80); cc.lineTo(392, 80); cc.stroke();
  // two columns of tally marks (left column: the count grows, right column: the count grows)
  const tally = (x0, y0, n) => {
    cc.strokeStyle = '#3a2c1c'; cc.lineWidth = 3;
    for (let i = 0; i < n; i++) {
      const gx = x0 + (i % 5) * 16, gy = y0 + Math.floor(i / 5) * 22;
      if (i % 5 === 4) { cc.beginPath(); cc.moveTo(gx - 56, gy + 14); cc.lineTo(gx + 6, gy - 8); cc.stroke(); }
      else { cc.beginPath(); cc.moveTo(gx, gy); cc.lineTo(gx + 4, gy + 16); cc.stroke(); }
    }
  };
  tally(60, 120, 34); tally(300, 120, 42);
  cc.font = 'bold 44px DejaVu Serif, serif'; cc.fillStyle = '#2b2118';
  cc.fillText('50 to 400', 256, 560);
  cc.font = 'italic 24px DejaVu Serif, serif';
  cc.fillText('they danced and could not stop', 256, 600);
  for (const [px, ry] of [[-0.45, 0.12], [0.45, -0.12]]) {
    const page = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.75),
      new THREE.MeshBasicMaterial({ map: P.tex(chronC), transparent: false, fog: true }));
    page.rotation.x = -Math.PI / 2 + ry * 0.4; page.rotation.z = px * 0.3;
    page.position.set(30 + px * 1.05, 2.93, 0); page.userData.ndSkip = true; scriptoriumGroup.add(page);
    if (px > 0) chronPageR = page; // the right page, for the writing tally mark below
  }
  // the fresh tally mark the chronicler draws during the shot (QC FIX 3 Dec 2026:
  // the chronicle shot froze — the book must visibly gain a mark while it runs).
  // A thin ink stroke, a child of the right page so it sits exactly on the paper
  // (page-local x 0.08 / y 0.0 = canvas (330, 320), the foot of the right tally
  // column); its geometry pivots at its base, so scaling y grows it upward.
  const strokeGeo = new THREE.PlaneGeometry(0.018, 0.13); strokeGeo.translate(0, 0.065, 0);
  writeStroke = new THREE.Mesh(strokeGeo, new THREE.MeshBasicMaterial({ color: '#2b2118', fog: true }));
  writeStroke.position.set(0.08, 0.0, 0.004); writeStroke.rotation.z = -0.25; writeStroke.userData.ndSkip = true;
  chronPageR.add(writeStroke);
  add(tbox(1.0, 0.08, 0.7, 1), darkWoodMat, 30, 2.88, 0, scriptoriumGroup, { cast: false }); // the book's cover under the pages
  // quill + inkwell beside the book (QC FIX: the quill moves as it writes — see worldState)
  quillMesh = add(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 6), paperMat, 30.7, 2.93, 0.25, scriptoriumGroup, { cast: false });
  quillMesh.rotation.z = Math.PI / 2; quillMesh.rotation.y = 0.5;
  add(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), ironMat, 30.75, 2.95, -0.3, scriptoriumGroup, { cast: false }); // inkwell
  // the candle: brass holder + white candle + flickering flame billboard. QC FIX:
  // the candle sat at x 29.3, z 0.3 — at the frame's left edge with the flame mostly
  // out of frame, and it overlapped the left page's "50 to" text. It now stands at
  // the desk's front-left corner (x 29.6, z 0.45), clear of the book, flame in frame.
  add(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 12), brassMat, 29.6, 2.92, 0.45, scriptoriumGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8), paperMat, 29.6, 3.05, 0.45, scriptoriumGroup, { cast: false });
  candleFlame = billboard(P.radial('255,200,110', 0.9), 0.22, 0.3, 29.6, 3.22, 0.45);
  // bookshelf on the north wall with rows of books + a stool + a scroll
  add(tbox(2.6, 2.0, 0.35, 1), woodMat, 33.5, 3.0, -5.7, scriptoriumGroup);
  const bookCols = ['#a85a3a', '#5a8ab8', '#7aa85a', '#c8a85a', '#9a6aa8'];
  for (let s = 0; s < 3; s++) for (let b = 0; b < 7; b++) {
    add(tbox(0.24, 0.34, 0.18, 1), toon({ color: bookCols[(s * 7 + b) % 5] }), 32.5 + b * 0.3, 2.4 + s * 0.6, -5.5, scriptoriumGroup, { cast: false });
  }
  add(tbox(0.45, 0.06, 0.45, 1), woodMat, 28.5, 2.45, 1.5, scriptoriumGroup, { cast: false }); // the stool
  for (const s of [-1, 1]) add(tbox(0.05, 0.45, 0.05, 1), darkWoodMat, 28.5 + s * 0.18, 2.22, 1.5, scriptoriumGroup, { cast: false });
  const scroll = add(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 10), paperMat, 30.5, 2.94, -0.35, scriptoriumGroup, { cast: false });
  scroll.rotation.z = Math.PI / 2; scroll.rotation.y = 0.3;
  // a wall shelf with jars on the north wall, so the background is not bare plaster
  add(tbox(1.8, 0.08, 0.35, 1), benchWoodMat, 28, 4.5, -5.8, scriptoriumGroup, { cast: false });
  for (let i = 0; i < 3; i++) {
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 10), toon({ color: ['#7a8a3a', '#3a6a8a', '#8a5a3a'][i] }), 27.3 + i * 0.6, 4.67, -5.8, scriptoriumGroup, { cast: false });
  }
  // a rug under the desk
  add(tbox(2.6, 0.02, 3.4, 1), redMat, 30, 2.02, 0.5, scriptoriumGroup, { cast: false });
}

// ---------- The physicians' room (shot 6) ----------
// Room x -6..6, z 54..66, floor y=2, ceiling y=7.5, open to the south (camera side).
// The bed holds the flushed patient; two robed physicians stand beside it; one
// points at the bright-sun window on the east wall.
const doctorsGroup = new THREE.Group(); scene.add(doctorsGroup);
let sunWinMesh, blanketMesh, chestRiseMesh; const herbCones = [];
{
  add(tbox(12, 0.1, 14, 2), woodFloorMat, 0, 1.96, 61, doctorsGroup, { cast: false }); // floor runs south to z=68, under the camera
  add(tbox(12, 5.5, 0.4, 2), plasterMat, 0, 4.75, 54, doctorsGroup);          // north wall
  add(tbox(0.4, 5.5, 12, 2), plasterMat, 6, 4.75, 60, doctorsGroup);         // east wall
  add(tbox(0.4, 5.5, 12, 2), plasterMat2, -6, 4.75, 60, doctorsGroup);       // west wall
  add(tbox(12, 0.15, 12, 2), M.plank, 0, 7.5, 60, doctorsGroup, { cast: false }); // ceiling
  for (const bz of [57, 60, 63]) add(tbox(12, 0.3, 0.4, 1), M.beamDark, 0, 7.3, bz, doctorsGroup); // ceiling beams
  // the bright-sun window on the NORTH wall (round B: it was on the east wall, out
  // of frame — the pointing physician pointed at a window the viewer never saw).
  // A warm glow plane + cross bars, facing the camera. Round E: moved west to
  // x 1.7 (round D's x 2.6 left the window's right side cut at the frame edge).
  sunWinMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.2),
    new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,240,180', 0.95)), transparent: true, fog: false, depthWrite: false }));
  sunWinMesh.position.set(1.7, 4.8, 54.25); sunWinMesh.userData.ndSkip = true; doctorsGroup.add(sunWinMesh);
  add(tbox(0.06, 2.2, 0.06, 1), darkWoodMat, 1.7, 4.8, 54.28, doctorsGroup, { cast: false });
  add(tbox(1.8, 0.06, 0.06, 1), darkWoodMat, 1.7, 4.8, 54.28, doctorsGroup, { cast: false });
  for (const s of [-1, 1]) { // the window frame border (top/bottom/sides, thin strips)
    add(tbox(1.9, 0.08, 0.06, 1), darkWoodMat, 1.7, 4.8 + s * 1.1, 54.28, doctorsGroup, { cast: false });
    add(tbox(0.08, 2.2, 0.06, 1), darkWoodMat, 1.7 + s * 0.95, 4.8, 54.28, doctorsGroup, { cast: false });
  }
  // the bed: frame + mattress + a propped pillow + a headboard + a rounded blanket
  // mound over the patient (round E: the old red BOX mound + flat pillow made the
  // bed read as a podium/counter with the patient standing behind it — the patient
  // now lies under a soft blanket shape, head on the propped pillow, headboard
  // behind her)
  add(tbox(1.3, 0.5, 3.0, 1), darkWoodMat, 0, 2.3, 58, doctorsGroup);
  add(tbox(1.2, 0.15, 2.9, 1), paperMat, 0, 2.6, 58, doctorsGroup, { cast: false }); // the mattress
  add(tbox(1.3, 1.1, 0.08, 1), darkWoodMat, 0, 2.9, 56.46, doctorsGroup, { cast: false }); // the headboard
  const pillow = add(tbox(1.0, 0.75, 0.16, 1), paperMat, 0.1, 2.95, 57.0, doctorsGroup, { cast: false }); // the propped pillow, leaning on the headboard
  pillow.rotation.x = -0.5;
  blanketMesh = add(new THREE.SphereGeometry(1, 20, 14), redMat, 0, 2.75, 58.3, doctorsGroup, { cast: false }); // the blanket over her body
  blanketMesh.scale.set(0.58, 0.24, 1.3);
  chestRiseMesh = add(new THREE.SphereGeometry(1, 16, 12), redMat, 0, 2.85, 57.5, doctorsGroup, { cast: false }); // her chest under the blanket
  chestRiseMesh.scale.set(0.48, 0.22, 0.55);
  // a table with mortar, jars and herbs + a shelf of jars on the north wall.
  // Round B: the table and shelf moved in from the edges (round A had them
  // half-cut at the frame's left edge).
  add(tbox(1.6, 0.1, 0.9, 1), benchWoodMat, -3.2, 2.85, 59.5, doctorsGroup);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.08, 0.85, 0.08, 1), darkWoodMat, -3.2 + sx * 0.7, 2.42, 59.5 + sz * 0.35, doctorsGroup);
  add(new THREE.CylinderGeometry(0.14, 0.1, 0.2, 10), terraMat, -3.5, 3.0, 59.5, doctorsGroup, { cast: false }); // the mortar
  const jarCols = ['#7a8a3a', '#3a6a8a', '#8a5a3a', '#5a7a5a'];
  for (let i = 0; i < 4; i++) {
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 10), toon({ color: jarCols[i] }), -3.1 + (i % 2) * 0.35, 3.04, 59.2 + Math.floor(i / 2) * 0.5, doctorsGroup, { cast: false });
  }
  add(tbox(3, 0.08, 0.4, 1), benchWoodMat, -1.0, 4.2, 54.4, doctorsGroup, { cast: false }); // the shelf (round E: moved east from -1.5, the west bottle was half-cut at the left edge)
  for (let i = 0; i < 5; i++) {
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 10), toon({ color: jarCols[i % 4] }), -2.2 + i * 0.6, 4.37, 54.4, doctorsGroup, { cast: false });
  }
  // hanging herbs from the ceiling + a stool + a basin + a rug
  for (const [hx, hz] of [[-2, 58], [-1.2, 59.5], [-2.8, 59.5]]) {
    add(new THREE.CylinderGeometry(0.015, 0.015, 0.8, 6), ironMat, hx, 6.9, hz, doctorsGroup, { cast: false });
    const herb = add(new THREE.ConeGeometry(0.14, 0.7, 7), leafMat, hx, 6.15, hz, doctorsGroup, { cast: false });
    herbCones.push({ m: herb, x: hx }); // QC FIX: the herbs sway (see worldState)
  }
  add(tbox(0.45, 0.06, 0.45, 1), woodMat, 2.8, 2.45, 59.5, doctorsGroup, { cast: false }); // the stool
  for (const s of [-1, 1]) add(tbox(0.05, 0.45, 0.05, 1), darkWoodMat, 2.8 + s * 0.18, 2.22, 59.5, doctorsGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.3, 0.22, 0.25, 12), terraMat, -2, 2.15, 58.5, doctorsGroup, { cast: false }); // the basin
  add(tbox(2.6, 0.02, 3.6, 1), redMat, 0, 2.02, 60, doctorsGroup, { cast: false }); // the rug
}

// ---------- The market square (shots 7-9, 12) ----------
// Square at (60,2,0): the guildhall facade north (front face z=-6) with an arched
// doorway and steps; the wooden stage platform centre (60,2,0); stalls, a well,
// barrels and banners dressing the square.
const marketGroup = new THREE.Group(); scene.add(marketGroup);
let stagePlanks = [], stageDrum, drumSticks = [], fiddleProp, pipeProp, hornProp, hammers = [], sawhorse, stageRiser;
{
  add(tbox(26, 0.1, 18, 4), dirtMat, 60, 1.96, 0, marketGroup, { cast: false }); // the dirt square
  // the guildhall: big plaster + timber building, front face at z=-6
  const gh = new THREE.Group(); gh.position.set(60, 2, -8); marketGroup.add(gh);
  add(tbox(13, 7, 4, 2), plasterMat, 0, 3.5, 0, gh);
  add(tbox(13.4, 0.2, 4.4, 1), timberDarkMat, 0, 3.5, 0, gh, { cast: false }); // the timber belt course
  for (const vx of [-5, -2.5, 2.5, 5]) add(tbox(0.14, 7, 0.06, 1), timberDarkMat, vx, 3.5, 2.02, gh, { cast: false });
  gableRoof(13.6, 2.2, 4.6, roofMat, 0, 7, 0, gh);
  // the arched doorway: a warm lit interior (round E: the dark-brown recess read as
  // a pure-black void in the council and stage shots) — a warm glow plane inside,
  // a lit lantern hanging from the lintel, and the open door panels at the sides
  const doorDarkMat = toon({ color: '#6a4a30' }); // warm brown, lit from inside
  add(tbox(3.2, 3.6, 0.2, 1), doorDarkMat, 0, 1.8, 2.05, gh, { cast: false }); // the doorway back wall
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.3),
    new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,190,90', 0.9)), transparent: true, fog: true, depthWrite: false }));
  doorGlow.position.set(0, 1.9, 2.16); doorGlow.userData.ndSkip = true; gh.add(doorGlow);
  add(tbox(0.5, 0.08, 0.4, 1), darkWoodMat, 0, 2.3, 2.2, gh, { cast: false }); // a table inside the doorway, lit by the glow
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.3, 8), brassMat, -0.15, 2.5, 2.2, gh, { cast: false }); // a candle on the table
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.3, 8), brassMat, 0.15, 2.5, 2.2, gh, { cast: false });
  add(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 6), ironMat, 0, 3.75, 2.2, gh, { cast: false }); // the lantern chain from the lintel
  const lanternGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.75),
    new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,210,120', 0.95)), transparent: true, fog: true, depthWrite: false }));
  lanternGlow.position.set(0, 3.3, 2.18); lanternGlow.userData.ndSkip = true; gh.add(lanternGlow);
  add(tbox(0.3, 0.45, 0.06, 1), ironMat, 0, 3.3, 2.21, gh, { cast: false }); // the lantern frame, in front of its glow
  for (const s of [-1, 1]) {
    const door = add(tbox(1.4, 3.4, 0.1, 1), darkWoodMat, s * 1.5, 1.7, 2.12, gh, { cast: false });
    door.rotation.y = s * 0.5; // the doors stand open
  }
  add(tbox(3.6, 0.3, 0.3, 1), stoneMat, 0, 3.75, 2.05, gh, { cast: false }); // the arch lintel
  for (const [wx, wy] of [[-4.5, 4.5], [4.5, 4.5], [-4.5, 1.8], [4.5, 1.8]]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), M.window);
    win.position.set(wx, wy, 2.03); win.userData.ndSkip = true; gh.add(win);
    add(tbox(0.06, 1.2, 0.04, 1), darkWoodMat, wx, wy, 2.05, gh, { cast: false });
    add(tbox(0.9, 0.06, 0.04, 1), darkWoodMat, wx, wy, 2.05, gh, { cast: false });
  }
  // the steps in front of the door (z -6..-4.5 in world coords)
  add(tbox(4, 0.15, 1.6, 1), stoneMat, 60, 2.08, -5.2, marketGroup, { cast: false });
  add(tbox(4, 0.15, 0.8, 1), stoneMat, 60, 2.23, -5.6, marketGroup, { cast: false });
  // banner poles flanking the door
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.06, 0.08, 5, 8), darkWoodMat, 60 + s * 2.6, 4.5, -4.6, marketGroup, { cast: false });
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.2),
      new THREE.MeshBasicMaterial({ map: P.tex(redBanner()), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, fog: true }));
    ban.position.set(60 + s * 3.15, 5.2, -4.6); ban.userData.ndSkip = true; marketGroup.add(ban);
  }
  // the stage: a low platform (top y=2.45) of individual planks, so they can come
  // off in the ban shot. Frame: legs + side skirts; planks stored in stagePlanks.
  const stage = new THREE.Group(); stage.position.set(60, 2, 0); marketGroup.add(stage);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) add(tbox(0.12, 0.45, 0.12, 1), darkWoodMat, sx * 2.1, 0.22, sz * 1.4, stage);
  for (const s of [-1, 1]) add(tbox(4.5, 0.45, 0.08, 1), darkWoodMat, 0, 0.22, s * 1.46, stage, { cast: false });
  stageRiser = add(tbox(4.5, 0.9, 1.0, 1), benchWoodMat, 0, 0.93, -1.0, stage, { cast: false }); // the musicians' riser (top y 3.38): round E raised it from 0.5 to 0.9 so the musicians' heads and instruments clear the dancers; hidden in shot 7 (take 2: the tall riser hid the council members' bodies behind it)
  for (let i = 0; i < 6; i++) {
    const pl = add(tbox(4.5, 0.06, 0.5, 1), benchWoodMat, 0, 0.45, -1.25 + i * 0.5, stage, { cast: false });
    pl.userData.baseY = 0.45; pl.userData.baseZ = -1.25 + i * 0.5; pl.userData.baseRX = 0;
    stagePlanks.push(pl);
  }
  // the drum: one mesh, repositioned per shot in worldState (on the stage in shot 8,
  // on the ground beside the council member in shot 9, abandoned in the foreground
  // in shot 12)
  stageDrum = new THREE.Group(); marketGroup.add(stageDrum);
  add(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 14), redMat, 0, 0, 0, stageDrum);
  add(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 14), creamMat, 0, 0.26, 0, stageDrum, { cast: false });
  add(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 14), creamMat, 0, -0.26, 0, stageDrum, { cast: false });
  for (const s of [-1, 1]) { // the rope lacing rings around the shell
    add(new THREE.TorusGeometry(0.35, 0.015, 6, 16), toon({ color: '#d9c8a0' }), 0, s * 0.15, 0, stageDrum, { cast: false }).rotation.x = Math.PI / 2;
  }
  // the drumsticks (shot 8 only): two thin cylinders bobbing above the drum
  for (let i = 0; i < 2; i++) {
    const st = add(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), woodMat, 0, 0, 0, marketGroup, { cast: false });
    st.userData.side = i === 0 ? -1 : 1; drumSticks.push(st);
  }
  // the musicians' instruments (shot 8 only), bobbing on the beat. Round E: all
  // enlarged and raised to face height (y ~4.95, mouth level) so they read above
  // the dancers' heads — at chest height they were hidden behind the dancers.
  // Take 2: the first raise (y 5.1–5.25) put them ABOVE the musicians' heads
  // (heads top out at ~5.16), so the horn bell perched on the head like a hat.
  // the fiddle: a rounded violin body + short neck + bow (round E take 2: the
  // old box body + 0.55 m neck read as a floating brown box with an antenna
  // poking above the fiddler's head — the body is now a rounded violin shape
  // at shoulder height, the neck short and below the head top)
  fiddleProp = new THREE.Group(); marketGroup.add(fiddleProp);
  const fiddleBody = add(new THREE.SphereGeometry(1, 16, 12), woodMat, 0, 0, 0, fiddleProp, { cast: false });
  fiddleBody.scale.set(0.14, 0.19, 0.05);
  const fiddleNeck = add(tbox(0.05, 0.2, 0.05, 1), darkWoodMat, 0.12, 0.1, 0, fiddleProp, { cast: false }); // the neck, short and angled up-left so it stays below the head top (take 2: the 0.28 m neck poked above the head)
  fiddleNeck.rotation.z = -0.5;
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6), darkWoodMat, 0.2, 0.02, 0.02, fiddleProp, { cast: false }).rotation.z = 0.6; // the bow
  // the pipe: a recorder held to the mouth, pointing at the viewer (take 2: the
  // old vertical pipe read as a floating stick — it now lies along the sightline)
  pipeProp = add(new THREE.CylinderGeometry(0.03, 0.04, 0.5, 6), woodMat, 0, 0, 0, marketGroup, { cast: false });
  hornProp = new THREE.Group(); marketGroup.add(hornProp);
  const hornCone = add(new THREE.ConeGeometry(0.14, 0.45, 10), brassMat, 0, 0, 0, hornProp, { cast: false });
  hornCone.rotation.x = Math.PI / 2; // bell faces the viewer (south), apex at the mouth — take 2: the old sideways cone read as a floating brass triangle
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), brassMat, 0, 0, -0.25, hornProp, { cast: false }).rotation.x = Math.PI / 2; // the mouthpiece, from the mouth to the cone
  // the carpenters' hammers (shot 7 only): head + handle, bobbing with the hammer beat
  for (let i = 0; i < 2; i++) {
    const hm = new THREE.Group(); marketGroup.add(hm);
    add(tbox(0.16, 0.08, 0.08, 1), ironMat, 0, 0.16, 0, hm, { cast: false });
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6), woodMat, 0, 0, 0, hm, { cast: false });
    hm.userData.side = i === 0 ? -1 : 1; hammers.push(hm);
  }
  // the sawhorse (shot 7 only, gated in worldState): a plank rests on it while the
  // carpenters build the platform — part of the "half-built" read
  sawhorse = new THREE.Group(); sawhorse.position.set(60, 2, 2.6); marketGroup.add(sawhorse);
  add(tbox(1.2, 0.08, 0.12, 1), benchWoodMat, 0, 0.5, 0, sawhorse, { cast: false }); // the top beam
  for (const [lx, lz, lt] of [[-0.5, -0.12, 0.25], [-0.5, 0.12, -0.25], [0.5, -0.12, 0.25], [0.5, 0.12, -0.25]]) {
    const leg = add(tbox(0.07, 0.55, 0.07, 1), darkWoodMat, lx, 0.25, lz, sawhorse, { cast: false });
    leg.rotation.x = lt;
  }
  // two market stalls + the well + barrels + crates dressing the square
  for (const [sx, srot] of [[54, 0.3], [66, -0.3]]) {
    const st = new THREE.Group(); st.position.set(sx, 2, 4); st.rotation.y = srot; marketGroup.add(st);
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.1, 2.2, 0.1, 1), darkWoodMat, px, 1.1, pz, st, { cast: false });
    for (let i = 0; i < 4; i++) add(tbox(0.62, 0.06, 2.4, 1), i % 2 ? blueMat : creamMat, -0.93 + i * 0.62, 2.3, 0, st, { cast: false });
    add(tbox(2.4, 0.15, 1.2, 1), benchWoodMat, 0, 0.9, 0, st);
    for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(0.09, 8, 6), i % 2 ? redMat : greenMat, -0.7 + i * 0.45, 1.05, 0.1, st, { cast: false });
  }
  const mwell = new THREE.Group(); mwell.position.set(66, 2, -2); marketGroup.add(mwell);
  add(new THREE.CylinderGeometry(0.8, 0.85, 0.9, 12), stoneMat, 0, 0.45, 0, mwell);
  for (const s of [-1, 1]) add(tbox(0.1, 1.8, 0.1, 1), darkWoodMat, s * 0.7, 1.4, 0, mwell, { cast: false });
  gableRoof(1.9, 0.6, 1.2, thatchMat, 0, 2.3, 0, mwell);
  for (const [bx, bz] of [[54, -2], [55, -1.2], [67, 3]]) {
    add(new THREE.CylinderGeometry(0.35, 0.35, 0.8, 12), woodMat, bx, 2.4, bz, marketGroup);
  }
  add(tbox(0.6, 0.5, 0.6, 1), benchWoodMat, 55, 2.25, 3.5, marketGroup);
  add(tbox(0.5, 0.4, 0.5, 1), benchWoodMat, 65, 2.2, 3.2, marketGroup, { cast: false });
}

// ---------- The hill path + St Vitus chapel (shot 10) ----------
// The hill rises northward from the path's foot (z=66, y=2) to the chapel plateau
// (z=54, y~6.2). The slope is a rotated box; the dirt path lies on it.
const hillGroup = new THREE.Group(); scene.add(hillGroup);
{
  const slopeAng = Math.atan2(4.2, 12);
  const slope = add(tbox(22, 0.4, 14, 4), grassMat, 60, 3.9, 60, hillGroup, { cast: false });
  slope.rotation.x = slopeAng;
  // the hill path: a dirt strip on the slope, lifted clear of the slope surface
  // (round B: it was buried 0.05 under the slope top and invisible)
  const path = add(tbox(3, 0.15, 13, 2), dirtMat, 60, 4.15, 60, hillGroup, { cast: false });
  path.rotation.x = slopeAng;
  // the chapel plateau + the small stone chapel (plain stone — round B: the mossy
  // stone read as a green box) with a simple cross
  add(tbox(10, 0.4, 6, 2), grassMat, 60, 6.0, 51.5, hillGroup, { cast: false });
  const ch = new THREE.Group(); ch.position.set(60, 6.2, 51.5); hillGroup.add(ch);
  add(tbox(3.5, 3, 4, 2), stoneMat, 0, 1.5, 0, ch);
  gableRoof(4.0, 1.4, 4.5, roofMat, 0, 3, 0, ch);
  // the gable-end triangles (round E): the roof was two slabs with open triangular
  // ends — from the south-west you could see sky through the gap at the front
  // corner and the roof read as a crooked tilted slab. These close the ends flush
  // with the walls (base y 3.0, apex y 4.4, matching the roof profile).
  for (const s of [-1, 1]) {
    const tri = new THREE.Shape();
    tri.moveTo(-2.0, 3.0); tri.lineTo(2.0, 3.0); tri.lineTo(0, 4.4); tri.closePath();
    const gable = new THREE.Mesh(new THREE.ShapeGeometry(tri), stoneMat);
    gable.position.set(0, 0, s * 1.99); if (s < 0) gable.rotation.y = Math.PI;
    ch.add(gable);
  }
  add(tbox(0.9, 1.8, 0.12, 1), darkWoodMat, 0, 0.9, 2.02, ch, { cast: false }); // the arched door
  const chWin = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.8), M.window);
  chWin.position.set(0, 2.0, 2.03); chWin.userData.ndSkip = true; ch.add(chWin);
  add(tbox(0.06, 0.8, 0.04, 1), darkWoodMat, 0, 2.0, 2.05, ch, { cast: false });
  add(tbox(0.5, 0.06, 0.04, 1), darkWoodMat, 0, 2.0, 2.05, ch, { cast: false });
  // the simple cross on the roof ridge
  add(tbox(0.08, 0.9, 0.08, 1), darkWoodMat, 0, 4.8, 0, ch, { cast: false });
  add(tbox(0.5, 0.08, 0.08, 1), darkWoodMat, 0, 4.95, 0, ch, { cast: false });
  // pines and bushes on the hillside + rocks + distant hills for the horizon.
  // Round E: all moved inside the round E camera's wedge (the old trees at x 53–54
  // and 65–66 were half-cut at both frame edges) and clear of the path.
  for (const [tx, tz] of [[55.6, 54.1], [63, 54]]) {
    const ty = 2 + Math.max(0, 66 - tz) * 0.35;
    add(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 8), M.trunk, tx, ty + 0.6, tz, hillGroup, { cast: false });
    add(new THREE.ConeGeometry(0.9, 3.2, 8), M.cypress, tx, ty + 2.6, tz, hillGroup, { cast: false });
  }
  for (const [bx, bz] of [[56, 60], [54, 62], [53, 61], [54, 60], [55, 58]]) {
    const by = 2 + Math.max(0, 66 - bz) * 0.35;
    add(new THREE.SphereGeometry(0.5, 8, 6), scrubMat, bx, by + 0.2, bz, hillGroup, { cast: false }).scale.y = 0.6;
  }
  add(new THREE.DodecahedronGeometry(0.5, 0), rockMat, 57, 4.65, 59, hillGroup, { cast: false }); // take 2: the old rock at y 2.65 was 2.3 m under the slope surface (hillY(56) = 5.5) and invisible
  for (const [hx, hz, hr] of [[40, 30, 20], [80, 35, 24], [60, 25, 18]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), M.hillFar, hx, 6 - hr * 0.4, hz, hillGroup, { cast: false });
    h.scale.y = 0.35;
  }
  // the mountain: further out with its base below the horizon (round B: it read
  // as a floating pyramid), snow cap stacked on its peak
  const mount = add(new THREE.ConeGeometry(22, 18, 8), M.mount, 95, 2, -5, hillGroup, { cast: false });
  mount.scale.y = 1;
  add(new THREE.ConeGeometry(7, 5, 8), M.snow, 95, 10, -5, hillGroup, { cast: false });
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
      e = max(e, smoothstep(.02, .06, (ds - d)/d));                            // depth jump, near side only (emu-war C: .006 tripped on the grazing ground)
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9); // crease
    }
    return e * (1. - smoothstep(40., 100., d)); // emu-war C: was (60,140) — the band sat at 60-140 m, i.e. inside the fade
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
  // sets are gated to their own shots (round A lesson: a set visible from another
  // set's camera reads as a strange building / floating slab)
  const streetShots = ['street', 'woman', 'feet', 'crowd', 'empty'];
  streetGroup.visible = streetShots.includes(S.id);
  scriptoriumGroup.visible = S.id === 'chronicle';
  doctorsGroup.visible = S.id === 'doctors';
  marketGroup.visible = ['council', 'stage', 'ban', 'physician'].includes(S.id);
  hillGroup.visible = S.id === 'hill';
  // diegetic text: "Strasbourg, mid-July 1518" on the house wall in shot 1,
  // the calendar notice post in shot 11 only
  strasbourgBoard.visible = S.id === 'street';
  calGroup.visible = S.id === 'empty';
  // the July page flips up on "By September," revealing September 1518 beneath
  calPivot.rotation.x = -S.pageFlip * 2.4;
  // the candle on the chronicle desk flickers (its billboard lives in `clouds`,
  // so it is gated by opacity here, not by the clouds loop below). QC FIX (3 Dec
  // 2026): the flame was at the frame's left edge (mostly out of frame) and the old
  // flicker had near-stationary beats — the candle now stands in frame (x 29.6,
  // z 0.45) and the flicker is faster + multi-frequency with a bigger size swing,
  // so the flame visibly pulses every frame.
  candleFlame.material.opacity = S.id === 'chronicle' ? Math.min(1, 0.35 + 0.6 * S.candleK) : 0;
  candleFlame.scale.setScalar(0.65 + S.candleK * 0.55);
  // the chronicler draws a fresh tally mark: the stroke grows across the shot and
  // the quill slides with it (QC FIX: the book gains a mark while the shot runs)
  if (writeStroke) { writeStroke.scale.y = Math.max(0.001, S.writeK || 0); writeStroke.visible = S.id === 'chronicle'; }
  if (quillMesh) {
    const wk = S.writeK || 0;
    quillMesh.position.set(30.7 - 0.08 * wk, 2.93 + 0.01 * wk, 0.25 - 0.23 * wk);
    quillMesh.rotation.z = Math.PI / 2 + 0.1 * Math.sin(f * 0.6) * wk;
  }
  // the patient breathes under the blanket and the window sunlight shimmers (QC FIX:
  // the doctors room sat still between gestures — the blanket rises/falls and the
  // glow pulses through the whole shot). The hanging herbs sway.
  if (S.id === 'doctors') {
    chestRiseMesh.scale.set(0.48, 0.19 + 0.06 * S.breathK, 0.55);
    blanketMesh.scale.set(0.58, 0.235 + 0.02 * S.breathK, 1.3);
    sunWinMesh.material.opacity = 0.85 + 0.15 * S.winK;
    sunWinMesh.scale.setScalar(0.97 + 0.06 * S.winK);
    for (const [i, h] of herbCones.entries()) { h.m.rotation.z = 0.1 * Math.sin(f * 0.12 + i * 2); h.m.position.x = h.x + 0.02 * Math.sin(f * 0.12 + i * 2); }
  }
  // the stage planks: half-built in shot 7 (3 on with GAPS between them so the
  // frame shows through, 1 on the sawhorse, 1 on the ground beside the stage,
  // 1 just placed askew), complete in shot 8, coming off in shot 9,
  // bare frame in shot 12. Round E: the old council layout (3 contiguous on the
  // north half + 2 on the ground) read as a finished bench — the gaps + sawhorse
  // make the under-construction read.
  for (let i = 0; i < stagePlanks.length; i++) {
    const pl = stagePlanks[i];
    if (S.id === 'council') {
      pl.visible = true;
      if (i === 0 || i === 2 || i === 4) { pl.position.set(0, pl.userData.baseY, pl.userData.baseZ); pl.rotation.set(0, 0, 0); }
      else if (i === 1) { pl.position.set(0, 0.55, 2.6); pl.rotation.set(0, 0, 0); } // on the sawhorse
      else if (i === 3) { pl.position.set(0, 0.05, 1.7); pl.rotation.set(0, 0.3, 0); } // on the ground
      else { pl.position.set(0.3, pl.userData.baseY, pl.userData.baseZ); pl.rotation.set(0, 0.15, 0); } // just placed, askew
    } else if (S.id === 'stage') {
      pl.visible = true; pl.position.set(0, pl.userData.baseY, pl.userData.baseZ); pl.rotation.set(0, 0, 0);
    } else if (S.id === 'ban') {
      // planks 2,3,4 lift and tip off as the workers pull them
      const k = i >= 2 && i <= 4 ? S.plankK : 0;
      pl.visible = true;
      pl.position.set(0, pl.userData.baseY + k * 0.8, pl.userData.baseZ + k * 0.5);
      pl.rotation.set(k * 0.7, 0, k * 0.3);
    } else {
      pl.visible = false;
    }
  }
  // the drum: on the riser in front of the drummer (shot 8), on the ground beside
  // the council member (shot 9), abandoned in the foreground (shot 12).
  // Round E: the stage drum sits on the tall riser (y 3.6) at the drummer's west end.
  if (S.id === 'stage') { stageDrum.visible = true; stageDrum.position.set(58.4, 3.6, -0.85); }
  else if (S.id === 'ban') { stageDrum.visible = true; stageDrum.position.set(61.3, 2.25, 2.6); }
  else if (S.id === 'physician') { stageDrum.visible = true; stageDrum.position.set(58.8, 2.25, 3.8); }
  else stageDrum.visible = false;
  // the drumsticks bob above the drum on the beat (shot 8 only)
  for (const st of drumSticks) {
    st.visible = S.id === 'stage';
    st.position.set(58.4 + st.userData.side * 0.15, 4.3 + S.beat * 0.1, -0.85);
    st.rotation.z = st.userData.side * (0.4 + S.beat * 0.3);
  }
  // the musicians' instruments bob on the beat (shot 8 only), at face height so
  // they read above the dancers' heads (round E: they were at chest height and
  // hidden behind the dancers)
  fiddleProp.visible = pipeProp.visible = hornProp.visible = S.id === 'stage';
  fiddleProp.position.set(59.6, 4.95 + S.beat * 0.03, -0.75);
  fiddleProp.rotation.z = 0.3 + S.beat * 0.1;
  pipeProp.position.set(60.7, 4.95, -0.72);
  pipeProp.rotation.x = -Math.PI / 2 - 0.15 + S.beat * 0.05;
  hornProp.position.set(61.7, 4.95 + S.beat * 0.05, -0.75);
  hornProp.rotation.y = S.beat * 0.2;
  // the carpenters' hammers bob with the hammer beat (shot 7 only). Round E: each
  // hammer now follows its own carpenter's raised LEFT hand (x = hx - 0.25, just
  // in front of the card) and rises when that carpenter's arm rises — the old
  // code had the hammers on the wrong side and anti-synced with the arms.
  for (const hm of hammers) {
    hm.visible = S.id === 'council';
    const hx = hm.userData.side < 0 ? 58.3 : 61.7;
    hm.position.set(hx - 0.25, 3.5 - hm.userData.side * S.hammerK * 0.45, 2.75);
    hm.rotation.z = -hm.userData.side * S.hammerK * 0.5;
  }
  // the musicians' riser is built by shot 8 — in shot 7 the stage is half-built
  // and the tall riser hid the council members' bodies behind it (take 2)
  stageRiser.visible = S.id !== 'council';
  // the sawhorse stands in front of the stage only while the platform is being
  // built (shot 7); it is struck with the stage in shots 8, 9 and 12
  sawhorse.visible = S.id === 'council';
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a still
  // image. Clouds show only in the outdoor shots (indoors they are behind walls anyway).
  const outdoor = ['street', 'woman', 'feet', 'crowd', 'council', 'stage', 'ban', 'hill', 'empty', 'physician'].includes(S.id);
  for (const [ci, c] of clouds.entries()) {
    if (c === candleFlame) continue; // handled above
    if (c.userData.isCloud) {
      c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
      c.visible = outdoor;
    }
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
