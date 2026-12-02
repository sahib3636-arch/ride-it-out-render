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
const seaWallMat = texM(P.plaster(8), 1, 1);
const seaWallMat2 = texM(P.plaster(18, 28), 1, 1);
const woodFloorMat = texM(P.planks(1), 4, 2);
const benchWoodMat = texM(P.planks(11), 1, 1);
const stoneMat = texM(P.stone(4), 1, 1);
const sandMat = texM(P.sand(26), 8, 8);
const marbleMat = texM(P.marble(10), 1, 1);
const corrodedMat = texM(P.corroded(71), 1, 1);
const hullMat = texM(P.planks(11), 2, 1);
const steelMat = toon({ color: '#5c5a57' });
const steelDarkMat = toon({ color: '#3d4148' });
const copperMat = toon({ color: '#b87333' });
const brassMat = toon({ color: '#b08a4a' });
const bronzeMat = toon({ color: '#8a6a34' });
const bronzeBrightMat = toon({ color: '#b08a4a' });
const ironMat = toon({ color: '#5c5a57' });
const darkWoodMat = toon({ color: '#4a3524' });
const woodMat = toon({ color: '#7a5434' });
const ropeMat = toon({ color: '#8a7a5a' });
const canvasMat = toon({ color: '#d8c9a6' });
const paperMat = toon({ color: '#f2ead8' });
const lampGlowMat = toon({ color: '#ffe8b0' });
const windowLightMat = toon({ color: '#bfe0f0' });
const terraMat = toon({ color: '#a06a42' });
const rockMat = toon({ color: '#7a7a72' });
const scrubMat = toon({ color: '#4a6a3a' });
const weedMat = toon({ color: '#3a6a4a' });
const redMat = toon({ color: '#8a2a2a' });
const nightMat = toon({ color: '#16243e' });
const plainWallMat = toon({ color: '#d8cbb0' }); // plain cream wall (the gears back wall — the plaster blotches read as stains there)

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
  const sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,240,200', 0.95)), transparent: true, opacity: 0.95, fog: false, depthWrite: false }));
  sunDisc.position.set(320, 280, -380); sunDisc.scale.setScalar(46);
  sunDisc.userData.ndSkip = true; sunDisc.userData.isSunDisc = true; sunDisc.renderOrder = -1; scene.add(sunDisc); clouds.push(sunDisc);
  // Round B: three NEAR storm clouds (grey-tinted, low) so the storm sky is not a
  // blank gradient — the far clouds at y 140+ never enter the frame.
  for (const [cx, cy, cz, cs] of [[-40, 35, -80, 60], [30, 40, -100, 70], [0, 45, -120, 55]]) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, 3);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.85, fog: false, depthWrite: false, color: '#8a929c' }));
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
  m.position.set(px, py, pz); m.userData.ndSkip = true; parent.add(m); return m;
};
// the Moon: a pale grey disc with a darker rim and crater dots, so it reads as the
// Moon against a pale sky instead of a flat grey blob (round B — v1's Moon was
// invisible in the hall window and a grey blob on the dial)
const moonCanvas = () => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = '#d8dce0'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill();
  g.strokeStyle = '#8a929c'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.stroke();
  g.fillStyle = '#a8adb5';
  for (const [cx, cy, cr] of [[48, 48, 10], [84, 78, 8], [62, 92, 6], [90, 42, 5]]) { g.beginPath(); g.arc(cx, cy, cr, 0, 7); g.fill(); }
  return c;
};
// a thin cylinder between two points (rigging, ropes) — parent-local coordinates
const strut = (p1, p2, r, mat, parent) => {
  const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
  const d = b.clone().sub(a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  m.castShadow = false; parent.add(m); return m;
};
// a bronze gear lying flat (axis Y): toothed rim + hub; spins with rotation.y
const makeGear = (r, teeth, thick = 0.025) => {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, thick, 24), bronzeMat);
  body.castShadow = true; g.add(body);
  for (let i = 0; i < teeth; i++) {
    const a = i / teeth * Math.PI * 2;
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, thick, 0.018), bronzeMat);
    t.position.set(Math.cos(a) * (r + 0.008), 0, Math.sin(a) * (r + 0.008));
    t.rotation.y = -a; t.castShadow = false; g.add(t);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.25, r * 0.25, thick + 0.02, 12), brassMat);
  g.add(hub);
  return g;
};
// a small closed wooden case (the mechanism's shoebox-sized case), 0.5 x 0.35 x 0.2
const makeCase = () => {
  const g = new THREE.Group();
  add(tbox(0.5, 0.06, 0.35, 1), woodMat, 0, 0.03, 0, g); // bottom
  add(tbox(0.5, 0.02, 0.35, 1), darkWoodMat, 0, 0.07, 0, g, { cast: false }); // inner floor
  const lid = add(tbox(0.5, 0.03, 0.35, 1), woodMat, 0, 0.19, -0.02, g); // lid, slightly ajar
  lid.rotation.x = -0.25;
  for (const [cx, cz] of [[-0.23, -0.15], [0.23, -0.15], [-0.23, 0.15], [0.23, 0.15]])
    add(tbox(0.04, 0.05, 0.04, 1), brassMat, cx, 0.09, cz, g, { cast: false }); // brass corners
  add(tbox(0.08, 0.04, 0.02, 1), brassMat, 0, 0.09, 0.18, g, { cast: false }); // clasp
  return g;
};

// ---------- The sea + the sponge-diving boat (shots 1-2, 5) ----------
// Open water (the engine water plane at y=0). The boat floats on it, deck at y=1.6;
// the rocky island stands at the east (x=6, z=-6). The boat group rocks around the
// waterline origin and glides east into the lee in shot 2.
const seaGroup = new THREE.Group(); scene.add(seaGroup);
let boatGroup, sternBoard, deckLumpGroup, foreStay, backStay;
{
  // the island: two rocky cones with stone texture + scrub ON the slopes.
  // Round B: smaller and further east (was r 3.5 at x 6 — a grey pyramid filling
  // the frame) and the scrub no longer floats above the peak.
  const isl = add(new THREE.ConeGeometry(2.8, 3.2, 10), stoneMat, 8, 1.6, -8, seaGroup);
  isl.rotation.y = 0.4;
  const isl2 = add(new THREE.ConeGeometry(1.8, 2.2, 8), stoneMat, 11, 1.1, -4, seaGroup);
  isl2.rotation.y = 0.9;
  for (const [sx, sy, sz, sr] of [[7, 1.0, -7.2, 0.4], [8.8, 1.2, -8.6, 0.35], [8.2, 0.8, -7.0, 0.35], [10.5, 1.4, -4.2, 0.3]])
    add(new THREE.ConeGeometry(sr, sr * 1.6, 7), scrubMat, sx, sy, sz, seaGroup, { cast: false });
  for (const [rx, rz, rr] of [[3.2, -3.2, 0.5], [8.8, -8.2, 0.7], [10.5, -5.5, 0.45]])
    add(new THREE.DodecahedronGeometry(rr, 0), rockMat, rx, 0.3, rz, seaGroup, { cast: false });
  // the boat: hull + bow wedge + deck + rails + mast + furled sail + rigging + crates
  boatGroup = new THREE.Group(); seaGroup.add(boatGroup);
  add(tbox(4.5, 1.4, 1.8, 1), hullMat, 0, 0.9, 0, boatGroup); // hull (spans y 0.2..1.6)
  const bow = add(new THREE.ConeGeometry(0.9, 1.2, 4), hullMat, 2.7, 0.9, 0, boatGroup);
  bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.set(1, 1, 1.1);
  add(tbox(4.4, 0.06, 1.7, 1), benchWoodMat, 0, 1.6, 0, boatGroup, { cast: false }); // deck planks
  for (const s of [-1, 1]) { // rails: posts + top rail along both sides
    for (const px of [-2, -1, 0, 1, 2]) add(tbox(0.06, 0.5, 0.06, 1), darkWoodMat, px, 1.85, s * 0.82, boatGroup, { cast: false });
    add(tbox(4.4, 0.06, 0.08, 1), darkWoodMat, 0, 2.12, s * 0.82, boatGroup, { cast: false });
  }
  add(new THREE.CylinderGeometry(0.07, 0.09, 3.2, 8), woodMat, -0.5, 3.2, 0, boatGroup); // mast
  add(new THREE.CylinderGeometry(0.12, 0.12, 1.8, 8), canvasMat, -0.5, 3.5, 0, boatGroup, { cast: false }).rotation.z = Math.PI / 2; // furled sail bundle
  foreStay = strut([-0.5, 4.75, 0], [2.2, 1.7, 0], 0.02, ropeMat, boatGroup); // fore stay
  backStay = strut([-0.5, 4.75, 0], [-2.2, 1.7, 0], 0.02, ropeMat, boatGroup); // back stay
  const tiller = add(tbox(0.9, 0.06, 0.08, 1), darkWoodMat, -2.4, 1.9, 0, boatGroup, { cast: false });
  tiller.rotation.z = 0.35;
  add(tbox(0.6, 0.5, 0.6, 1), benchWoodMat, -1.5, 1.9, -0.4, boatGroup); // crate
  add(tbox(0.5, 0.4, 0.5, 1), benchWoodMat, 1.5, 1.85, 0.45, boatGroup, { cast: false }); // crate
  for (const [cx, cz] of [[-0.8, 0.5], [1.8, -0.5]]) { // rope coils on the deck
    const coil = add(new THREE.TorusGeometry(0.22, 0.06, 8, 16), ropeMat, cx, 1.66, cz, boatGroup, { cast: false });
    coil.rotation.x = Math.PI / 2;
  }
  add(new THREE.CylinderGeometry(0.22, 0.18, 0.35, 10), terraMat, 0.9, 1.8, -0.55, boatGroup, { cast: false }); // sponge basket
  // "1900" — diegetic text element 1 of 3: painted on a board on the hull's south
  // side near the stern, visible in shot 1 only (gated in worldState)
  sternBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35),
    new THREE.MeshBasicMaterial({ map: P.tex(textPlaque('1900', 1024, 256)), transparent: false, fog: true }));
  sternBoard.position.set(1.6, 1.0, 0.93); sternBoard.userData.ndSkip = true; boatGroup.add(sternBoard);
  // the deck cargo (shot 5 only): the corroded lump + the bronze arm, mid-deck.
  // Round C: the lump is flatter (was a ball) with bronze shards poking out, and the
  // arm is thicker with a bent elbow and a big hand — v2's arm read as two pipes.
  // FIX ROUND (2nd pass): the lump is bigger (r 0.32, was 0.26) and the arm no
  // longer lies ON the lump — it lies on the planks beside it, running north
  // from the lump and bending back south-east at the elbow, so from the
  // along-deck camera both read separately instead of as one dark jumble.
  // 3rd pass: the arm moved west of the lump (was east of it) — the right
  // crewman stands east of the lump and was hiding the arm's hand.
  deckLumpGroup = new THREE.Group(); boatGroup.add(deckLumpGroup);
  const dl = add(new THREE.SphereGeometry(0.32, 12, 10), corrodedMat, 0.15, 1.78, 0.25, deckLumpGroup);
  dl.scale.set(1.3, 0.6, 0.95);
  add(new THREE.TetrahedronGeometry(0.08), bronzeBrightMat, 0.3, 1.96, 0.15, deckLumpGroup, { cast: false });
  add(new THREE.TetrahedronGeometry(0.06), bronzeBrightMat, -0.05, 1.94, 0.3, deckLumpGroup, { cast: false });
  const arm1 = add(new THREE.CylinderGeometry(0.09, 0.10, 0.55, 10), bronzeBrightMat, 0.0, 1.72, -0.35, deckLumpGroup, { cast: false });
  arm1.rotation.x = -Math.PI / 2; // upper arm, lying flat on the deck, pointing north from the lump
  const arm2 = add(new THREE.CylinderGeometry(0.08, 0.09, 0.4, 10), bronzeBrightMat, 0.12, 1.72, -0.465, deckLumpGroup, { cast: false });
  arm2.rotation.x = Math.PI / 2; arm2.rotation.z = -0.64; // forearm, bent back south-east at the elbow
  add(new THREE.SphereGeometry(0.12, 10, 8), bronzeBrightMat, 0.27, 1.74, -0.28, deckLumpGroup, { cast: false }); // the hand
}

// ---------- The seabed (shots 3-4) ----------
// Sand floor at (60,2,0) with rocks, two marble statues, a broken column, amphorae,
// seaweed, the descent rope and the winch rope with the lump.
const seabedGroup = new THREE.Group(); scene.add(seabedGroup);
let bubbles = [], winchLump, hoseMesh, descentRope;
{
  add(tbox(40, 0.1, 40, 8), sandMat, 60, 1.96, 0, seabedGroup, { cast: false }); // sand floor
  // (round B: the sand-ripple boxes are gone — they read as black stripes across the floor)
  // rocks
  for (const [rx, rz, rr] of [[54, -6, 0.8], [66, 3, 0.6], [57, 4, 0.45], [64, -7, 0.9], [70, -2, 0.5], [52, 1, 0.55]])
    add(new THREE.DodecahedronGeometry(rr, 0), rockMat, rx, 2.1, rz, seabedGroup, { cast: false });
  // statue 1: a pale marble figure reclining on the sand, arm outstretched — it looks
  // like a body (the divers' first report). Round C: rotation -0.785, so the head is
  // toward the camera-right and the feet away-left (v2's axis ran away from the
  // camera, foreshortening the figure into a log); the arm reaches UP, and a hair
  // cap marks the head.
  const st1 = new THREE.Group(); st1.position.set(60, 2, -2.5); st1.rotation.y = -0.785; seabedGroup.add(st1);
  const torso = add(new THREE.CylinderGeometry(0.28, 0.36, 1.2, 12), marbleMat, 0, 0.38, 0, st1);
  torso.rotation.z = Math.PI / 2;
  add(new THREE.SphereGeometry(0.38, 12, 10), marbleMat, -0.3, 0.42, 0, st1, { cast: false }).scale.set(1.2, 0.8, 1);
  add(new THREE.SphereGeometry(0.26, 12, 10), marbleMat, 0.85, 0.32, 0.1, st1, { cast: false }); // head
  add(new THREE.SphereGeometry(0.27, 12, 10), toon({ color: '#cfc8b8' }), 0.85, 0.40, 0.1, st1, { cast: false }).scale.set(1, 0.55, 1); // hair cap
  const sNeck = add(new THREE.CylinderGeometry(0.12, 0.14, 0.25, 10), marbleMat, 0.6, 0.3, 0.05, st1, { cast: false });
  sNeck.rotation.z = Math.PI / 2;
  const sArm = add(new THREE.CylinderGeometry(0.08, 0.09, 1.1, 10), marbleMat, 0.25, 0.35, 0.55, st1, { cast: false });
  sArm.rotation.x = Math.PI / 2 - 0.9; // the outstretched arm, reaching up toward the surface
  for (const s of [-1, 1]) { // legs, one slightly bent
    const leg = add(new THREE.CylinderGeometry(0.11, 0.13, 0.9, 10), marbleMat, -0.95, 0.3, s * 0.15, st1, { cast: false });
    leg.rotation.z = Math.PI / 2 + (s === 1 ? 0.2 : 0);
  }
  add(tbox(1.8, 0.15, 0.8, 1), marbleMat, 0, 0.08, 0, st1, { cast: false }); // plinth slab
  // statue 2: half-buried, tilted, at the east
  const st2 = new THREE.Group(); st2.position.set(63.5, 2, 1.5); st2.rotation.y = -0.6; st2.rotation.z = 0.15; seabedGroup.add(st2);
  const t2 = add(new THREE.CylinderGeometry(0.3, 0.34, 1.1, 12), marbleMat, 0, 0.3, 0, st2);
  t2.rotation.z = Math.PI / 2;
  add(new THREE.SphereGeometry(0.19, 12, 10), marbleMat, 0.7, 0.25, 0.05, st2, { cast: false });
  // a broken column lying on its side + its capital
  const col = add(new THREE.CylinderGeometry(0.25, 0.25, 1.6, 12), marbleMat, 57, 2.25, -4.5, seabedGroup);
  col.rotation.z = Math.PI / 2; col.rotation.y = 0.5;
  add(tbox(0.6, 0.15, 0.6, 1), marbleMat, 58.3, 2.15, -4.1, seabedGroup, { cast: false });
  // amphorae, half-buried
  for (const [ax, az] of [[62, -5], [64, -3]]) {
    add(new THREE.CylinderGeometry(0.18, 0.14, 0.5, 10), terraMat, ax, 2.2, az, seabedGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.08, 0.12, 0.25, 8), terraMat, ax, 2.55, az, seabedGroup, { cast: false });
  }
  // seaweed tufts, swaying in worldState (round B: two more, near the statue)
  for (const [wx, wz] of [[55, -3], [66, -5], [58, 5], [63, 6], [70, 4], [59, -4.5], [61.5, 3.5]]) {
    const w = add(new THREE.ConeGeometry(0.15, 0.9, 7), weedMat, wx, 2.45, wz, seabedGroup, { cast: false });
    w.rotation.z = 0.15;
  }
  // the descent rope: from above the frame down to the seabed at (58, 2, -1)
  descentRope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 10, 6), ropeMat);
  descentRope.position.set(58, 7, -1); descentRope.castShadow = false; seabedGroup.add(descentRope);
  // the winch rope + the corroded lump, hauled up in shot 4 (rises f343-375)
  const winchRope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 10, 6), ropeMat);
  winchRope.position.set(62.5, 7, -4); winchRope.castShadow = false; seabedGroup.add(winchRope);
  winchLump = new THREE.Group(); winchLump.position.set(62.5, 2.5, -4); seabedGroup.add(winchLump);
  const wl = add(new THREE.SphereGeometry(0.26, 12, 10), corrodedMat, 0, 0, 0, winchLump);
  wl.scale.set(1.3, 0.6, 0.95);
  add(new THREE.TetrahedronGeometry(0.06), bronzeBrightMat, 0.1, 0.16, 0.05, winchLump, { cast: false }); // bronze shard in the crust
  // Elias's air hose: a thin tube from above the frame down to his helmet, its length
  // driven per frame in worldState (a unit cylinder scaled in Y)
  hoseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 8), ropeMat);
  hoseMesh.castShadow = false; seabedGroup.add(hoseMesh);
  // bubbles rising from the diver's helmet (shot 3-4): small pale spheres, driven in worldState.
  // Round B: smaller and more transparent — v1 read as flat white balls.
  const bubMat = new THREE.MeshBasicMaterial({ color: '#cfe8f0', transparent: true, opacity: 0.45, fog: true });
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.03 + (i % 3) * 0.012, 8, 6), bubMat);
    b.userData.ndSkip = true; seabedGroup.add(b); bubbles.push(b);
  }
}

// ---------- The museum storeroom (shots 6-7) ----------
// Room x -6..6, z 54..66, floor y=2, ceiling y=7.5, open to the south (camera side).
// Long shelves along the north wall hold crates, amphorae and labelled boxes; the
// corroded lump sits small on the lower shelf.
const museumGroup = new THREE.Group(); scene.add(museumGroup);
let museumLump, label1902;
{
  add(tbox(12, 0.1, 14, 2), woodFloorMat, 0, 1.96, 61, museumGroup, { cast: false }); // floor runs south to z=68, under the camera
  add(tbox(12, 5.5, 0.4, 2), seaWallMat, 0, 4.75, 54, museumGroup);          // north wall
  add(tbox(0.4, 5.5, 12, 2), seaWallMat, 6, 4.75, 60, museumGroup);         // east wall
  add(tbox(0.4, 5.5, 12, 2), seaWallMat2, -6, 4.75, 60, museumGroup);       // west wall
  add(tbox(12, 0.15, 12, 2), M.plank, 0, 7.5, 60, museumGroup, { cast: false }); // ceiling
  for (const bz of [57, 60, 63]) add(tbox(12, 0.3, 0.4, 1), M.beamDark, 0, 7.3, bz, museumGroup); // ceiling beams
  // a window with daylight on the east wall
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0), windowLightMat);
  win.position.set(5.78, 4.8, 60); win.rotation.y = -Math.PI / 2; win.userData.ndSkip = true; museumGroup.add(win);
  add(tbox(0.06, 2.0, 0.06, 1), darkWoodMat, 5.74, 4.8, 60, museumGroup, { cast: false });
  add(tbox(0.06, 0.06, 1.6, 1), darkWoodMat, 5.74, 4.8, 60, museumGroup, { cast: false });
  // a hanging lamp over the room. FIX ROUND: it hung at z 60, y 6.5 — over the
  // camera in the closer store shot, out of frame. It now hangs on a long cord
  // over the lump's shelf (z 56.5, shade y 5.3), so it stays in frame above the
  // lump while Stais walks in under it. 2nd pass: x 0.7 (was 0) — at x 0 the
  // shade was half-cut at the left edge of the closer frame.
  add(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), ironMat, 0.7, 6.4, 56.5, museumGroup, { cast: false });
  const mshade = add(new THREE.ConeGeometry(0.35, 0.3, 12), brassMat, 0.7, 5.3, 56.5, museumGroup, { cast: false });
  mshade.rotation.x = Math.PI;
  add(new THREE.SphereGeometry(0.14, 10, 8), lampGlowMat, 0.7, 5.15, 56.5, museumGroup, { cast: false });
  // the long shelves on the north wall: three levels, brackets, crates + amphorae + boxes
  for (const sy of [2.9, 3.9, 4.9]) {
    add(tbox(10, 0.08, 0.6, 1), benchWoodMat, 0, sy, 54.7, museumGroup);
    for (const bx of [-4, 0, 4]) add(tbox(0.08, 0.25, 0.08, 1), darkWoodMat, bx, sy - 0.16, 54.7, museumGroup, { cast: false });
  }
  // the lump on the lower shelf (y=2.94 shelf top) + the gear edge in its crust.
  // Round C: flatter (was a ball) with a bronze shard, and the gear edge faces the
  // camera (its toothed face toward the south) — v2's gear lay flat and read as a
  // slice cut into a melon.
  museumLump = new THREE.Group(); museumLump.position.set(0, 3.16, 54.7); museumGroup.add(museumLump);
  const ml = add(new THREE.SphereGeometry(0.30, 12, 10), corrodedMat, 0, 0, 0, museumLump);
  ml.scale.set(1.3, 0.6, 0.95);
  add(new THREE.TetrahedronGeometry(0.06), bronzeBrightMat, 0.14, 0.16, 0.08, museumLump, { cast: false });
  const gearEdge = makeGear(0.16, 12, 0.02);
  gearEdge.position.set(0.0, 0.08, 0.28); gearEdge.rotation.set(Math.PI / 2 - 0.2, 0, 0.3); museumLump.add(gearEdge);
  // "1902" — diegetic text element 2 of 3: a shelf label card beside the lump,
  // visible in shot 7 only (gated in worldState). Round B: x -0.7 (was -0.9) so it
  // stays inside the stais close-up frame.
  label1902 = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.25),
    new THREE.MeshBasicMaterial({ map: P.tex(textPlaque('1902', 1024, 256)), transparent: false, fog: true }));
  label1902.position.set(-0.7, 3.1, 54.7); label1902.userData.ndSkip = true; museumGroup.add(label1902);
  // crates + labelled boxes + amphorae on the shelves around the lump
  add(tbox(0.7, 0.6, 0.5, 1), benchWoodMat, -3, 3.25, 54.7, museumGroup);
  add(tbox(0.6, 0.5, 0.5, 1), benchWoodMat, -2.2, 3.2, 54.7, museumGroup, { cast: false });
  add(tbox(0.7, 0.6, 0.5, 1), benchWoodMat, 3, 3.25, 54.7, museumGroup);
  add(tbox(0.5, 0.4, 0.4, 1), paperMat, -2.5, 3.15, 54.7, museumGroup, { cast: false }); // a labelled box
  // FIX ROUND (3rd pass): the east labelled box is at x 2.0 (was 2.5) — at 2.5
  // it sat on the right edge of the closer store frame, half-cut behind the ladder.
  add(tbox(0.5, 0.4, 0.4, 1), paperMat, 2.0, 3.15, 54.7, museumGroup, { cast: false });
  for (const [ax, ay] of [[-4, 4.25], [-3.2, 4.25], [3.5, 4.25], [4.3, 4.25]]) {
    add(new THREE.CylinderGeometry(0.16, 0.13, 0.45, 10), terraMat, ax, ay, 54.7, museumGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.07, 0.11, 0.22, 8), terraMat, ax, ay + 0.32, 54.7, museumGroup, { cast: false });
  }
  for (const [ax, ay] of [[-1.5, 5.2], [1.5, 5.2], [3.8, 5.2], [-3.5, 5.2], [0.5, 5.2]]) {
    add(new THREE.CylinderGeometry(0.14, 0.11, 0.4, 10), terraMat, ax, ay, 54.7, museumGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.06, 0.1, 0.2, 8), terraMat, ax, ay + 0.28, 54.7, museumGroup, { cast: false });
  }
  // jars on the middle shelf + a crate stack and a rolled carpet on the floor —
  // round B: v1's wide store shot was a big empty room with bare shelves.
  // FIX ROUND (3rd pass): the west jar is at x -0.4 (was -1) — at -1 it sat
  // exactly on the left edge of the closer store frame, half-cut.
  for (const [jx, jy] of [[-0.4, 4.1], [2, 4.1]]) {
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 10), toon({ color: '#7a8a3a' }), jx, jy, 54.7, museumGroup, { cast: false });
  }
  add(tbox(0.7, 0.6, 0.6, 1), benchWoodMat, 4, 2.3, 62, museumGroup);
  add(tbox(0.6, 0.5, 0.5, 1), benchWoodMat, 4, 2.85, 62, museumGroup, { cast: false });
  const carpet = add(new THREE.CylinderGeometry(0.22, 0.22, 1.6, 10), canvasMat, -3.5, 2.22, 63, museumGroup, { cast: false });
  carpet.rotation.z = Math.PI / 2;
  // shelves on the west wall: jars + coils
  for (const sy of [3.6, 4.6]) add(tbox(0.35, 0.06, 2.4, 1), darkWoodMat, -5.6, sy, 60, museumGroup, { cast: false });
  const jarCols = ['#7a8a3a', '#3a6a8a', '#8a5a3a', '#5a7a5a'];
  for (let i = 0; i < 4; i++) {
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 10), toon({ color: jarCols[i] }), -5.6, 3.78, 59.2 + i * 0.55, museumGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 10), toon({ color: jarCols[(i + 2) % 4] }), -5.6, 4.78, 59.2 + i * 0.55, museumGroup, { cast: false });
  }
  // a ladder leaning on the north wall + a work table with a crate in the middle.
  // FIX ROUND: the ladder stands at x 2.2 (was 4) so it stays in the closer
  // store frame, beside the lump's shelf.
  const lad = new THREE.Group(); lad.position.set(2.2, 2, 55.1); lad.rotation.x = -0.18; museumGroup.add(lad);
  for (const s of [-1, 1]) add(tbox(0.06, 4.4, 0.06, 1), woodMat, s * 0.25, 2.2, 0, lad, { cast: false });
  for (let i = 0; i < 5; i++) add(tbox(0.5, 0.05, 0.05, 1), woodMat, 0, 0.6 + i * 0.8, 0, lad, { cast: false });
  add(tbox(1.8, 0.1, 1.0, 1), benchWoodMat, -2, 2.85, 60, museumGroup);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.08, 0.85, 0.08, 1), darkWoodMat, -2 + sx * 0.8, 2.42, 60 + sz * 0.4, museumGroup);
  add(tbox(0.6, 0.5, 0.5, 1), benchWoodMat, -2, 3.15, 60, museumGroup, { cast: false });
  add(tbox(0.4, 0.02, 0.3, 1), paperMat, -1.4, 2.92, 60, museumGroup, { cast: false });
}

// ---------- The 1959 study (shots 8-9) ----------
// Room x 54..66, z 54..66, floor y=2, ceiling y=7.5. The desk sits mid-room (z=57.5)
// with Price behind it (z=56.3) facing the camera; bookshelves on the north wall,
// a night window on the east wall, a "1959" wall calendar (shot 8 only).
const studyGroup = new THREE.Group(); scene.add(studyGroup);
let studyLampGlow, calendar1959;
{
  add(tbox(12, 0.1, 14, 2), woodFloorMat, 60, 1.96, 61, studyGroup, { cast: false }); // floor runs south to z=68, under the camera
  add(tbox(12, 5.5, 0.4, 2), seaWallMat, 60, 4.75, 54, studyGroup);          // north wall
  add(tbox(0.4, 5.5, 12, 2), seaWallMat, 66, 4.75, 60, studyGroup);         // east wall
  add(tbox(0.4, 5.5, 12, 2), seaWallMat2, 54, 4.75, 60, studyGroup);        // west wall
  add(tbox(12, 0.15, 12, 2), M.plank, 60, 7.5, 60, studyGroup, { cast: false }); // ceiling
  for (const bz of [57, 60, 63]) add(tbox(12, 0.3, 0.4, 1), M.beamDark, 60, 7.3, bz, studyGroup); // ceiling beams
  // the night window on the NORTH wall (round B: it was on the east wall, out of
  // frame in both study shots) — dark blue sky + stars + a crescent moon
  const nightC = document.createElement('canvas'); nightC.width = 256; nightC.height = 320; const ng = nightC.getContext('2d');
  ng.fillStyle = '#16243e'; ng.fillRect(0, 0, 256, 320);
  const nr = P.rng(7); for (let i = 0; i < 26; i++) { ng.fillStyle = `rgba(255,255,255,${0.4 + nr() * 0.6})`; ng.beginPath(); ng.arc(nr() * 256, nr() * 320, 1 + nr() * 2, 0, 7); ng.fill(); }
  ng.fillStyle = '#e8e4d0'; ng.beginPath(); ng.arc(190, 70, 22, 0, 7); ng.fill();
  ng.fillStyle = '#16243e'; ng.beginPath(); ng.arc(182, 64, 18, 0, 7); ng.fill();
  const nwin = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0),
    new THREE.MeshBasicMaterial({ map: P.tex(nightC), transparent: false, fog: true }));
  nwin.position.set(63.5, 4.8, 54.45); nwin.userData.ndSkip = true; studyGroup.add(nwin);
  add(tbox(0.06, 2.0, 0.06, 1), darkWoodMat, 63.5, 4.8, 54.48, studyGroup, { cast: false });
  add(tbox(1.6, 0.06, 0.06, 1), darkWoodMat, 63.5, 4.8, 54.48, studyGroup, { cast: false });
  // "1959" — diegetic text element 3 of 3: a wall calendar above Price's head,
  // visible in shot 8 only (gated in worldState)
  calendar1959 = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.7),
    new THREE.MeshBasicMaterial({ map: P.tex(textPlaque('1959', 1024, 1024)), transparent: false, fog: true }));
  calendar1959.position.set(61.2, 5.6, 54.3); calendar1959.userData.ndSkip = true; studyGroup.add(calendar1959);
  // bookshelves on the north wall: a tall unit + rows of coloured books. Round C:
  // lighter wood (woodMat, was darkWoodMat — v2 read as a black monolith) and
  // brighter book colours, so the shelves read as books, not empty slots.
  add(tbox(3, 2.2, 0.35, 1), woodMat, 58.8, 3.1, 54.4, studyGroup);
  const bookCols = ['#a85a3a', '#5a8ab8', '#7aa85a', '#c8a85a', '#9a6aa8'];
  for (let s = 0; s < 3; s++) for (let b = 0; b < 8; b++) {
    add(tbox(0.24, 0.34, 0.18, 1), toon({ color: bookCols[(s * 8 + b) % 5] }), 57.6 + b * 0.3, 2.45 + s * 0.65, 54.62, studyGroup, { cast: false });
  }
  // the desk mid-room: top + legs + drawers; Price sits behind it (z=56.3).
  // Round C: the top and modesty panel use the lighter floor planks (was benchWoodMat,
  // which read as a black slab in the night study light).
  add(tbox(2.2, 0.1, 1.1, 1), woodFloorMat, 60, 2.85, 57.5, studyGroup); // desk top
  add(tbox(2.2, 0.7, 0.05, 1), woodFloorMat, 60, 2.45, 58.0, studyGroup, { cast: false }); // modesty panel
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.09, 0.85, 0.09, 1), darkWoodMat, 60 + sx * 1.0, 2.42, 57.5 + sz * 0.45, studyGroup);
  add(tbox(0.5, 0.6, 0.9, 1), darkWoodMat, 60.75, 2.55, 57.5, studyGroup, { cast: false }); // drawers
  for (let i = 0; i < 2; i++) add(tbox(0.3, 0.04, 0.06, 1), brassMat, 60.75, 2.45 + i * 0.25, 57.97, studyGroup, { cast: false });
  // the chair behind the desk. Round C: lighter wood (was darkWoodMat — a black slab).
  const chair = new THREE.Group(); chair.position.set(59.6, 2, 55.6); chair.rotation.y = Math.PI; studyGroup.add(chair);
  add(tbox(0.5, 0.06, 0.5, 1), woodMat, 0, 0.45, 0, chair);
  add(tbox(0.4, 0.45, 0.06, 1), woodMat, 0, 0.68, -0.22, chair);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.05, 0.45, 0.05, 1), darkWoodMat, sx * 0.2, 0.22, sz * 0.2, chair);
  // the desk lamp: base + arm + green shade + warm bulb (the glow flickers faintly).
  // Round B: lighter shade (was near-black) and a much smaller glow billboard —
  // v1's glow was a giant yellow blob filling a third of the frame.
  add(new THREE.CylinderGeometry(0.12, 0.14, 0.06, 12), brassMat, 59.2, 2.93, 57.3, studyGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), brassMat, 59.2, 3.2, 57.3, studyGroup, { cast: false });
  const lshade = add(new THREE.ConeGeometry(0.22, 0.2, 12), toon({ color: '#4a7a4a' }), 59.2, 3.5, 57.3, studyGroup, { cast: false });
  lshade.rotation.x = Math.PI;
  add(new THREE.SphereGeometry(0.09, 10, 8), lampGlowMat, 59.2, 3.42, 57.3, studyGroup, { cast: false });
  studyLampGlow = billboard(P.radial('255,200,110', 0.5), 0.7, 0.7, 59.2, 3.45, 57.3);
  // papers + inkwell + the bronze fragment on the desk
  add(tbox(0.4, 0.02, 0.3, 1), paperMat, 59.8, 2.92, 57.6, studyGroup, { cast: false });
  add(tbox(0.35, 0.02, 0.28, 1), paperMat, 59.85, 2.94, 57.65, studyGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 10), ironMat, 60.8, 2.95, 57.2, studyGroup, { cast: false }); // inkwell
  const frag = add(new THREE.SphereGeometry(0.09, 10, 8), corrodedMat, 60.3, 2.95, 57.3, studyGroup, { cast: false });
  frag.scale.set(1.3, 0.7, 1);
  // the diagram sheet (shot 9): hand-drawn circles for the Sun and Moon, linked by a
  // gear sketch — drawn on a canvas, lying on the desk
  const diagC = document.createElement('canvas'); diagC.width = 512; diagC.height = 640; const dg = diagC.getContext('2d');
  dg.fillStyle = '#f2ead8'; dg.fillRect(0, 0, 512, 640);
  dg.strokeStyle = '#3a3a4a'; dg.lineWidth = 4;
  dg.beginPath(); dg.arc(140, 220, 80, 0, 7); dg.stroke(); // the Sun
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; dg.beginPath(); dg.moveTo(140 + Math.cos(a) * 88, 220 + Math.sin(a) * 88); dg.lineTo(140 + Math.cos(a) * 108, 220 + Math.sin(a) * 108); dg.stroke(); }
  dg.beginPath(); dg.arc(372, 220, 70, 0, 7); dg.stroke(); // the Moon
  dg.beginPath(); dg.arc(372, 220, 40, 0, 7); dg.stroke();
  dg.beginPath(); dg.arc(256, 460, 70, 0, 7); dg.stroke(); // the gear sketch
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; dg.beginPath(); dg.moveTo(256 + Math.cos(a) * 70, 460 + Math.sin(a) * 70); dg.lineTo(256 + Math.cos(a) * 86, 460 + Math.sin(a) * 86); dg.stroke(); }
  dg.beginPath(); dg.arc(256, 460, 30, 0, 7); dg.stroke();
  dg.beginPath(); dg.moveTo(200, 280); dg.lineTo(240, 400); dg.moveTo(320, 280); dg.lineTo(275, 400); dg.stroke(); // the links
  for (const [x, y, r] of [[140, 420, 26], [372, 420, 26]]) { dg.beginPath(); dg.arc(x, y, r, 0, 7); dg.stroke(); }
  const diag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9),
    new THREE.MeshBasicMaterial({ map: P.tex(diagC), transparent: false, fog: true }));
  diag.rotation.x = -Math.PI / 2; diag.position.set(59.6, 2.92, 57.2); diag.userData.ndSkip = true; studyGroup.add(diag);
  // the small wooden case on the desk (shot 9): the mechanism's shoebox-sized case
  const deskCase = makeCase(); deskCase.position.set(60.6, 2.9, 57.6); studyGroup.add(deskCase);
  // a rug under the desk + a globe in the corner for dressing
  add(tbox(3, 0.02, 4, 1), redMat, 60, 2.02, 60, studyGroup, { cast: false });
  add(new THREE.SphereGeometry(0.3, 14, 10), toon({ color: '#3a6a8a' }), 64.5, 3.4, 55.5, studyGroup, { cast: false }); // globe
  add(new THREE.CylinderGeometry(0.05, 0.15, 1.2, 8), darkWoodMat, 64.5, 2.6, 55.5, studyGroup, { cast: false }); // globe stand
}

// ---------- The gears inside the case (shot 10) ----------
// The open wooden case sits on a table at (120,2,0) with a plain wall behind it.
// Four bronze gears turn on the case floor; a vertical eclipse dial at the back
// shows the Moon sliding over the Sun.
const gearsGroup = new THREE.Group(); scene.add(gearsGroup);
let gearSpinners = [], dialMoon, dialSun;
{
  add(tbox(6, 0.1, 6, 2), woodFloorMat, 120, 1.96, 0, gearsGroup, { cast: false }); // floor
  add(tbox(6, 4, 0.4, 2), plainWallMat, 120, 4, -2, gearsGroup); // back wall (plain — the plaster blotches read as stains)
  // FIX ROUND: the table is 2.2 x 1.8 (was 1.4 x 1.0) — in the close-up the
  // table top, not bare floor, fills the frame around the case.
  add(tbox(2.2, 0.08, 1.8, 1), benchWoodMat, 120, 1.98, 0, gearsGroup); // table top
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.08, 0.5, 0.08, 1), darkWoodMat, 120 + sx * 0.95, 1.75, sz * 0.75, gearsGroup);
  // the open case: bottom + back + sides + a low front lip + the lid leaning open
  const caseG = new THREE.Group(); caseG.position.set(120, 2.02, 0); gearsGroup.add(caseG);
  add(tbox(0.5, 0.03, 0.35, 1), woodMat, 0, 0.015, 0, caseG); // bottom
  add(tbox(0.5, 0.12, 0.03, 1), woodMat, 0, 0.06, -0.16, caseG); // back
  for (const s of [-1, 1]) add(tbox(0.03, 0.12, 0.35, 1), woodMat, s * 0.235, 0.06, 0, caseG); // sides
  add(tbox(0.5, 0.04, 0.03, 1), woodMat, 0, 0.02, 0.16, caseG, { cast: false }); // low front lip
  const lid = add(tbox(0.5, 0.02, 0.35, 1), darkWoodMat, 0, 0.14, -0.27, caseG);
  lid.rotation.x = -0.9; // leaning open behind the case (FIX ROUND: flatter than
  // round D's -0.7 and hinged lower, so its top edge stays below the dial top
  // and cannot cross the Moon in the close-up)
  // four bronze gears in a cluster on the case floor. FIX ROUND: radii x1.15 —
  // the smallest gear was under a quarter of the frame wide in the close-up.
  const gearDefs = [
    { x: -0.1, z: -0.05, r: 0.104, teeth: 12, rate: 1 },
    { x: 0.05, z: 0.04, r: 0.081, teeth: 10, rate: -1.4 },
    { x: 0.13, z: -0.1, r: 0.063, teeth: 9, rate: 1.6 },
    { x: -0.03, z: 0.1, r: 0.069, teeth: 10, rate: -1.2 },
  ];
  for (const gd of gearDefs) {
    const g = makeGear(gd.r, gd.teeth);
    g.position.set(gd.x, 0.045, gd.z); g.userData.rate = gd.rate;
    caseG.add(g); gearSpinners.push(g);
  }
  // the eclipse dial: a vertical disc at the back of the case, tick ring on its face,
  // a fixed yellow Sun and a grey Moon that slides across it. Round B: dial r 0.10
  // (was 0.14 — it towered over the case like a clock) and the Moon has the rimmed
  // canvas texture, so it reads as the Moon, not a grey blob.
  // FIX ROUND: the dial is tilted back 35 deg (was 9 deg) so its face turns up
  // toward the steep close-up camera instead of reading edge-on — and the Sun
  // and Moon are tilted with it and sit ON the face. The old bug: the Sun and
  // Moon stood in a vertical plane (z -0.14 / -0.135) that cut through the
  // tilted face plane, so the dial face itself hid the Sun's lower half and
  // the Moon's lower edge (that is the half-clipping the parent saw, not the lid).
  const dialC = document.createElement('canvas'); dialC.width = 256; dialC.height = 256; const dc = dialC.getContext('2d');
  dc.fillStyle = '#e8dcc0'; dc.beginPath(); dc.arc(128, 128, 126, 0, 7); dc.fill();
  dc.strokeStyle = '#3a3a4a'; dc.lineWidth = 4; dc.beginPath(); dc.arc(128, 128, 120, 0, 7); dc.stroke();
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; dc.lineWidth = i % 6 === 0 ? 4 : 2; dc.beginPath(); dc.moveTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104); dc.lineTo(128 + Math.cos(a) * (i % 6 === 0 ? 88 : 96), 128 + Math.sin(a) * (i % 6 === 0 ? 88 : 96)); dc.stroke(); }
  dc.beginPath(); dc.arc(128, 128, 60, 0, 7); dc.stroke();
  const dialFaceMat = new THREE.MeshBasicMaterial({ map: P.tex(dialC), transparent: false, fog: true });
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.015, 32), [bronzeMat, dialFaceMat, bronzeMat]);
  dial.rotation.x = Math.PI / 2 - 0.61; // face toward the camera, tilted back 35 deg (FIX ROUND: was 0.15)
  dial.position.set(0.10, 0.21, -0.145); caseG.add(dial); // FIX ROUND: no ndSkip — the dial is real 3D geometry now, and skipping it from the ND pass let the ink shader draw the lid's edges straight across the dial face
  dialSun = new THREE.Mesh(new THREE.CircleGeometry(0.032, 24), new THREE.MeshBasicMaterial({ color: '#e8b820', fog: true }));
  dialSun.rotation.x = -0.61; // tilted with the dial face (FIX ROUND)
  dialSun.position.set(0.10, 0.215, -0.137); caseG.add(dialSun); // FIX ROUND: no ndSkip (same reason)
  dialMoon = new THREE.Mesh(new THREE.CircleGeometry(0.030, 24), new THREE.MeshBasicMaterial({ map: P.tex(moonCanvas()), transparent: true, fog: true }));
  dialMoon.rotation.x = -0.61; // tilted with the dial face (FIX ROUND)
  dialMoon.position.set(0.04, 0.215, -0.137); caseG.add(dialMoon); // FIX ROUND: no ndSkip (same reason)
  // a few tools on the table beside the case for dressing
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), ironMat, 120.45, 2.05, 0.35, gearsGroup, { cast: false }).rotation.z = Math.PI / 2;
  add(tbox(0.3, 0.02, 0.2, 1), paperMat, 119.55, 2.03, 0.3, gearsGroup, { cast: false });
}

// ---------- The long museum hall (shot 11) ----------
// Hall x 114..132, z 54..66, floor y=2, ceiling y=7.5. One pedestal with the case;
// a tall window in the north wall (a real opening) through which the Sun and Moon
// swap places; a bench, a rug and framed pictures for dressing.
const hallGroup = new THREE.Group(); scene.add(hallGroup);
let hallSun, hallMoon;
{
  add(tbox(18, 0.1, 14, 2), woodFloorMat, 123, 1.96, 61, hallGroup, { cast: false }); // floor runs south to z=68, under the camera
  // north wall in segments around the tall window opening (x 120..126, y 3..7)
  add(tbox(6, 5.5, 0.4, 2), seaWallMat, 117, 4.75, 54, hallGroup);          // west of the window
  add(tbox(6, 5.5, 0.4, 2), seaWallMat, 129, 4.75, 54, hallGroup);          // east of the window
  add(tbox(6, 0.5, 0.4, 2), seaWallMat, 123, 7.25, 54, hallGroup);          // above the window
  add(tbox(6, 1, 0.4, 2), seaWallMat, 123, 2.5, 54, hallGroup);             // below the window
  add(tbox(0.4, 5.5, 12, 2), seaWallMat, 132, 4.75, 60, hallGroup);         // east wall
  add(tbox(0.4, 5.5, 12, 2), seaWallMat2, 114, 4.75, 60, hallGroup);        // west wall
  add(tbox(18, 0.15, 12, 2), M.plank, 123, 7.5, 60, hallGroup, { cast: false }); // ceiling
  for (const bz of [57, 60, 63]) add(tbox(18, 0.3, 0.4, 1), M.beamDark, 123, 7.3, bz, hallGroup); // ceiling beams
  // the window frame: bars around the opening + a sill
  for (const s of [-1, 1]) add(tbox(0.08, 4, 0.08, 1), darkWoodMat, 123 + s * 3, 5, 54.1, hallGroup, { cast: false });
  add(tbox(6, 0.08, 0.08, 1), darkWoodMat, 123, 5, 54.1, hallGroup, { cast: false });
  add(tbox(6.2, 0.12, 0.3, 1), marbleMat, 123, 2.95, 54.15, hallGroup, { cast: false }); // the sill
  // the pedestal: a marble column + cap, the closed case on top
  add(tbox(0.8, 1.2, 0.8, 1), marbleMat, 123, 2.6, 58, hallGroup);
  add(tbox(0.9, 0.08, 0.9, 1), marbleMat, 123, 3.24, 58, hallGroup, { cast: false });
  const hallCase = makeCase(); hallCase.position.set(123, 3.28, 58); hallGroup.add(hallCase);
  // a bench on the west wall + a red runner + framed pictures on the east wall.
  // Round B: the runner is 2 x 4 (was 2.5 x 6 — it filled the bottom third).
  add(tbox(1.8, 0.1, 0.5, 1), benchWoodMat, 116, 2.45, 60, hallGroup);
  for (const s of [-1, 1]) add(tbox(0.08, 0.45, 0.4, 1), darkWoodMat, 116 + s * 0.8, 2.22, 60, hallGroup);
  add(tbox(2, 0.02, 4, 1), redMat, 123, 2.02, 61, hallGroup, { cast: false });
  // a velvet rope barrier across the rug's north edge, in front of the pedestal,
  // and a brass plaque on the north wall. Round C: the rope sags between the posts
  // (was a straight bar floating across the pedestal).
  for (const px of [122, 124]) {
    add(new THREE.CylinderGeometry(0.03, 0.04, 0.9, 8), brassMat, px, 2.45, 59.5, hallGroup, { cast: false });
    add(new THREE.SphereGeometry(0.05, 8, 6), brassMat, px, 2.92, 59.5, hallGroup, { cast: false });
  }
  strut([122, 3.0, 59.5], [123, 2.85, 59.5], 0.025, redMat, hallGroup);
  strut([123, 2.85, 59.5], [124, 3.0, 59.5], 0.025, redMat, hallGroup);
  add(tbox(0.5, 0.3, 0.03, 1), brassMat, 118.5, 3.5, 54.45, hallGroup, { cast: false }); // wall plaque
  const picC = document.createElement('canvas'); picC.width = 256; picC.height = 320; const pg = picC.getContext('2d');
  pg.fillStyle = '#a8c8e8'; pg.fillRect(0, 0, 256, 200);
  pg.fillStyle = '#7aa64c'; pg.beginPath(); pg.moveTo(0, 320); pg.lineTo(0, 200); pg.lineTo(128, 140); pg.lineTo(256, 210); pg.lineTo(256, 320); pg.fill();
  pg.fillStyle = '#2a5a8a'; pg.fillRect(0, 260, 256, 60);
  pg.fillStyle = '#e8e4d8'; pg.beginPath(); pg.arc(200, 60, 24, 0, 7); pg.fill();
  pg.strokeStyle = '#3a2c1c'; pg.lineWidth = 12; pg.strokeRect(6, 6, 244, 308); // the frame
  for (const pz of [58, 62]) {
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6),
      new THREE.MeshBasicMaterial({ map: P.tex(picC), transparent: false, fog: true }));
    pic.position.set(131.78, 4.5, pz); pic.rotation.y = -Math.PI / 2; pic.userData.ndSkip = true; hallGroup.add(pic);
  }
  // wall sconces beside the window: brass cups + warm glow
  for (const sx of [118, 128]) {
    add(new THREE.CylinderGeometry(0.08, 0.05, 0.15, 8), brassMat, sx, 4.5, 54.25, hallGroup, { cast: false });
    billboard(P.radial('255,200,110', 0.8), 0.7, 0.7, sx, 4.65, 54.3);
  }
  // the Sun and Moon outside the window (billboards at z=50, driven in worldState).
  // Round B: the Moon uses the rimmed canvas texture and is bigger (1.3) — v1's
  // pale radial Moon was invisible against the pale sky.
  hallSun = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,220,90', 0.95)), transparent: true, fog: false, depthWrite: false }));
  hallSun.position.set(123, 6, 50); hallSun.userData.ndSkip = true; hallSun.renderOrder = -1; hallGroup.add(hallSun);
  hallMoon = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({ map: P.tex(moonCanvas()), transparent: true, fog: false, depthWrite: false }));
  hallMoon.position.set(123, 6, 50); hallMoon.userData.ndSkip = true; hallMoon.renderOrder = -1; hallGroup.add(hallMoon);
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
  const seaShots = ['storm', 'lee', 'deck'];
  seaGroup.visible = seaShots.includes(S.id);
  seabedGroup.visible = S.id === 'descent' || S.id === 'statue';
  museumGroup.visible = S.id === 'store' || S.id === 'stais';
  studyGroup.visible = S.id === 'study' || S.id === 'desk';
  gearsGroup.visible = S.id === 'gears';
  hallGroup.visible = S.id === 'hall';
  // the boat: glides east into the lee, rocking hard in the storm and easing as it goes
  boatGroup.position.x = S.boatX;
  boatGroup.rotation.z = Math.sin(f * 0.5) * 0.06 * S.rockK;
  boatGroup.rotation.x = Math.sin(f * 0.4 + 1) * 0.08 * S.rockK;
  // diegetic text: "1900" on the hull in shot 1, "1902" on the shelf label in shot 7,
  // "1959" on the study calendar in shot 8
  sternBoard.visible = S.id === 'storm';
  label1902.visible = S.id === 'stais';
  calendar1959.visible = S.id === 'study';
  // the deck cargo shows only in the deck shot
  deckLumpGroup.visible = S.id === 'deck';
  // FIX ROUND: the rigging stays are hidden in the deck shot only — from the
  // side camera they crossed the right crewman's face, and in the along-deck
  // shot they would cut diagonally across the lump. The mast and furled sail stay.
  foreStay.visible = backStay.visible = S.id !== 'deck';
  // the descent rope sways gently; the air hose follows Elias's helmet.
  // Round B: Elias stands at x 58.35 in the descent (0.35 m east of the rope) and at
  // (61.3, -1.8) in the statue shot — the hose/bubbles follow him.
  descentRope.rotation.z = Math.sin(f * 0.08) * 0.03;
  const hoseX = S.id === 'statue' ? 61.3 : 58.35 + Math.sin(f * 0.08) * 0.15;
  const hoseTop = 12, hoseBot = S.eliasY + 1.7; // round C: 1.7 (was 2.1) — the hose ended in mid-air above the helmet
  hoseMesh.position.set(hoseX, (hoseTop + hoseBot) / 2, S.id === 'statue' ? -1.8 : -1);
  hoseMesh.scale.y = Math.max(0.1, hoseTop - hoseBot);
  hoseMesh.visible = S.id === 'descent' || S.id === 'statue';
  // bubbles rise from the diver's helmet in the underwater shots
  const bubX = S.id === 'statue' ? 61.3 : 58.35, bubZ = S.id === 'statue' ? -1.8 : -1;
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    b.visible = S.id === 'descent' || S.id === 'statue';
    const rise = ((f * 0.02 + i * 0.9) % 4.5);
    b.position.set(bubX + Math.sin(i * 2.1) * 0.3 + Math.sin(f * 0.08) * 0.1, 2.3 + rise, bubZ + Math.cos(i * 1.7) * 0.25);
    b.scale.setScalar(0.7 + rise * 0.15);
  }
  // the winch lump rests on the sand in the descent, then rises past Elias in shot 4
  winchLump.visible = S.id === 'descent' || S.id === 'statue';
  winchLump.position.y = S.id === 'statue' ? lerp(2.5, 6.0, S.lumpRise) : 2.5;
  // the study lamp glows warm and flickers faintly (its billboard lives in `clouds`,
  // so it is gated by opacity here, not by the clouds loop below)
  studyLampGlow.material.opacity = (S.id === 'study' || S.id === 'desk') ? S.lampK * 0.8 : 0;
  // the gears turn; the Moon slides over the Sun on the eclipse dial
  for (const g of gearSpinners) g.rotation.y = S.gearTurn * g.userData.rate;
  // the Moon slides over the Sun on the eclipse dial. FIX ROUND: the slide ends
  // at 0.165 (was 0.18) so the Moon stays fully on the dial face.
  dialMoon.position.x = lerp(0.04, 0.165, S.moonSlide); // round C: 0.04 (was 0.02) — the Moon starts fully on the dial, not half off its edge
  // the hall Sun and Moon swap places again and again
  hallSun.position.set(S.sunX, S.sunY, 50);
  hallMoon.position.set(S.moonX, S.moonY, 50);
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a still
  // image. Clouds and the sun disc show only in the open-sea shots (in the underwater
  // shots they would hang in the water; indoors they are behind walls anyway).
  for (const [ci, c] of clouds.entries()) {
    if (c === studyLampGlow) continue; // handled above
    if (c.userData.isCloud) {
      c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
      c.visible = seaShots.includes(S.id);
    } else if (c.userData.isSunDisc) {
      c.visible = seaShots.includes(S.id);
    }
    // the hall sconce glows (billboards without isCloud/isSunDisc) are left alone:
    // they sit inside the hall and are only visible from the hall camera.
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
