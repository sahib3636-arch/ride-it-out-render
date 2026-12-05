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
const grad = (() => { const d = new Uint8Array([140, 140, 140, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
// ROUND 3: the dark toon step was 90/255 (0.35) — every sun-shadowed surface
// (the mast/drop foregrounds, the truck, the skeleton field) clamped to
// near-black no matter how high the hemi went. 140/255 (0.55) lifts the shadow
// floor to a readable dark tone while keeping a clear lit/shadow contrast.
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
// ROUND 6 (s08): a warm fill light under the ship's nose, gated to the drop
// shot only — the drop camera looks down at the near ground (z 2..8), which
// sits in the ship's shadow and far from the tail fire, so the hemi alone
// left it a flat dark field. This is the fire glow / landing-light spill that
// lets the near grass, tufts and dirt read
const dropGlow = new THREE.PointLight('#ffb060', 0, 32, 1); dropGlow.position.set(-2, 5, -1); scene.add(dropGlow);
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
      c = mix(c, glint, streak*.2);
      gl_FragColor = vec4(c,1.);
      #include <fog_fragment>
    }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = -5; water.visible = false; // hidden — the lake uses its own flat toon plane
water.userData.nd = waterNd; water.receiveShadow = false; scene.add(water);

// ---------- materials for this short ----------
const snowGroundMat = texM(P.snowGround(31), 24, 24);
const ashGroundMat = texM(P.ashDebris(102), 24, 24);
const dirtMat = texM(P.dirt(7), 6, 30);
const plankMat = texM(P.planks(1), 1, 6);
const timberMat = texM(P.beam(2), 1, 2);
const roofMat = texM(P.roof(9), 2, 2);
const stoneMat = texM(P.stone(4), 1, 1);
const shipHullMat = texM(P.shipSide(61), 1, 1);
const shipDeckMat = texM(P.shipDeck(62), 1, 1);
const harbourMat = toon({ color: '#46687e' });
const harbourGlintMat = new THREE.MeshBasicMaterial({ color: '#cfe8f8', transparent: true, opacity: 0.35, fog: true, depthWrite: false });
const hillMat = toon({ color: '#6a7a6a' });
const hillFarMat = toon({ color: '#7a8a7c' });
const snowMat = toon({ color: '#f4f6fa' });
const trunkMat = toon({ color: '#4a3a2c' });
const branchMat = toon({ color: '#3a2c22' });
const bushMat = toon({ color: '#5c7a4a' });
const houseWallMat = toon({ color: '#d8cbb2' });
const houseWall2Mat = toon({ color: '#c9b8a0' });
const houseRedMat = toon({ color: '#a83a2a' });
const interiorWallMat = toon({ color: '#d8cbb2' });
const windowWarmMat = toon({ color: '#ffd880' });
const windowDarkMat = toon({ color: '#2b2430' });
const lampMat = toon({ color: '#c9a24a' });
const tableMat = toon({ color: '#6a4a2a' });
const creamMat = toon({ color: '#e8dcc0' });
const ironMat = toon({ color: '#5c5a57' });
const brassMat = toon({ color: '#b08a4a' });
const woodMat = toon({ color: '#7a5434' });
const darkWoodMat = toon({ color: '#4a3524' });
const redMat = toon({ color: '#b8282b' });
const rugMat = texM(P.rugPattern(40), 1, 1); // FIX: patterned rug for the desk shot
const whiteMat = toon({ color: '#f2f2ee' });
const skinMat = toon({ color: '#f5c9a0' });
const funnelMat = toon({ color: '#1e1e22' });
const funnelBandMat = toon({ color: '#a83a2a' });
const mastMat = toon({ color: '#6a6a72' });
const deckWoodMat = toon({ color: '#7a5a3a' });
const rubbleMat = toon({ color: '#7a7570' });
const rubbleTexMat = texM(P.ashDebris(103), 2, 2); // R2: speckled rubble for the ruins piles (the brick pattern read as a stone igloo)
const rubbleDarkMat = toon({ color: '#5a5550' });
const ashMat = toon({ color: '#8a8580' });
const ashDarkMat = toon({ color: '#6a6560' });
const trainGreenMat = toon({ color: '#2e4a3a' });
const locoMat = toon({ color: '#1e1e22' });
const coalMat = toon({ color: '#141414' });
const poleMat = toon({ color: '#5a4a34' });
const wireMat = toon({ color: '#2a2a2e' });
const railMat = toon({ color: '#3a3a3e' });
const sleeperMat = toon({ color: '#4a3524' });
const ballastMat = toon({ color: '#3a3630' });
const townMat1 = toon({ color: '#5a4a3a' });
const townMat2 = toon({ color: '#4a5a6a' });
const chairMat2 = toon({ color: '#5a3a5a' });
const flameMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.flameTongue(33)), transparent: true, opacity: 0, fog: false, depthWrite: false });
const smokeMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.ashCloud(36)), transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide });
const paleSmokeMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.paleSmoke(39)), transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide });

// ---------- helpers ----------
const clouds = [];
{ const r = P.rng(90);
  for (let i = 0; i < 10; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
    const a = r() * Math.PI * 2, d = 500 + r() * 250; m.position.set(Math.cos(a) * d, 220 + r() * 100, Math.sin(a) * d); m.scale.setScalar(120 + r() * 80);
    m.userData.baseX = m.position.x;
    m.userData.ndSkip = true; m.userData.isCloud = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  }
  // three LOW clouds over the harbour so the sky is not a blank gradient.
  // They sit NORTH of the harbour (z -60..-80, past the ships) — never between
  // a camera and its subject (MSH lesson: low clouds in front of the hook
  // camera filled the frame as a peach wash; the same bug recurred here with
  // a southern set at z 55-70 sitting 10 m from the hook camera — removed).
  for (const [cx, cy, cz, cs] of [[-20, 60, -90, 40], [40, 65, -100, 35], [90, 70, -80, 38]]) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, 3);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
    m.position.set(cx, cy, cz); m.scale.setScalar(cs);
    m.userData.baseX = m.position.x;
    m.userData.ndSkip = true; m.userData.isCloud = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  }
  // (No southern low clouds: a set at z 55-70 sat 10 m from the hook camera
  // and washed the whole frame white in the test render.)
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
  m.position.set(px, py, pz); parent.add(m); return m;
};
// a sky title: white bold text on transparent (no plaque) — the shot-1 date card
const skyTitle = (text) => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 256);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(200,220,255,.9)'; g.shadowBlur = 18;
  g.strokeStyle = '#2b2118'; g.lineWidth = 10; g.lineJoin = 'round';
  let fs = 120;
  g.font = `bold ${fs}px DejaVu Sans, sans-serif`;
  while (g.measureText(text).width > 980 && fs > 20) { fs -= 4; g.font = `bold ${fs}px DejaVu Sans, sans-serif`; }
  g.strokeText(text, 512, 132);
  g.fillText(text, 512, 132);
  return c;
};
// a gable roof: two sloped slabs meeting at a ridge (w = span, h = rise, d = depth)
const gableRoof = (w, h, d, mat, x, y, z, parent, wallMat) => {
  const slope = Math.hypot(w / 2, h), ang = Math.atan2(h, w / 2);
  for (const s of [-1, 1]) {
    const slab = add(tbox(slope + 0.15, 0.08, d + 0.15, 1), mat, x + s * w / 4, y + h / 2, z, parent, { cast: false });
    slab.rotation.z = -s * ang;
  }
  // gable-end triangles: the slabs leave the roof ends open (sky shows through)
  const tri = new THREE.Shape();
  tri.moveTo(-w / 2 - 0.05, 0); tri.lineTo(w / 2 + 0.05, 0); tri.lineTo(0, h); tri.closePath();
  const triGeo = new THREE.ShapeGeometry(tri);
  const gN = new THREE.Mesh(triGeo, wallMat); gN.position.set(x, y, z + d / 2 + 0.02); gN.castShadow = true; parent.add(gN);
  const gS = new THREE.Mesh(triGeo, wallMat); gS.position.set(x, y, z - d / 2 - 0.02); gS.rotation.y = Math.PI; gS.castShadow = true; parent.add(gS);
};
// a thin cylinder between two points (ropes, poles, vines, wires) — parent-local coordinates
const strut = (p1, p2, r, mat, parent) => {
  const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
  const d = b.clone().sub(a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  m.castShadow = false; parent.add(m); return m;
};
// a clock face with hands at the given angles (degrees, 0 = 12 o'clock, clockwise)
const clockCanvas = (hourDeg, minDeg) => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#f6ead0'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.lineWidth = 8; g.strokeStyle = '#2b2620'; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2; g.strokeStyle = '#2b2620'; g.lineWidth = i % 3 === 0 ? 6 : 3;
    g.beginPath(); g.moveTo(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104); g.lineTo(128 + Math.sin(a) * 116, 128 - Math.cos(a) * 116); g.stroke();
  }
  const hand = (deg, len, w) => { const a = deg * Math.PI / 180; g.strokeStyle = '#2b2620'; g.lineWidth = w; g.lineCap = 'round';
    g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len); g.stroke(); };
  hand(hourDeg, 62, 10); hand(minDeg, 92, 7);
  g.fillStyle = '#b8282b'; g.beginPath(); g.arc(128, 128, 8, 0, 7); g.fill();
  return c;
};
// a bare winter tree: straight trunk + a few bare branches. The sway group is
// returned so worldState can sway it in the wind.
const bareTrees = [];
const bareTree = (x, z, h = 7, s = 1, parent = scene, baseY = DECK) => {
  const g = new THREE.Group(); g.position.set(x, baseY, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.12 * s, 0.22 * s, h * 0.6, 7), trunkMat, 0, h * 0.3, 0, g);
  const sway = new THREE.Group(); sway.position.set(0, h * 0.55, 0); g.add(sway);
  for (const [bx, bz, len, ang] of [[0.45, 0.1, 2.4, 0.7], [-0.2, 0.25, 1.7, -0.25], [0.1, -0.35, 2.0, 0.15], [-0.5, -0.1, 1.4, -0.6], [0.3, 0.3, 1.2, 0.45]]) { // FIX (Halifax fix round): asymmetric branches — the old symmetric pair read as an A-frame
    const b = add(new THREE.CylinderGeometry(0.05 * s, 0.08 * s, len, 5), branchMat, bx * h * 0.12, len * 0.4, bz * h * 0.12, sway, { cast: false });
    b.rotation.z = ang; b.rotation.x = -ang * 0.5;
  }
  bareTrees.push(sway); return g;
};
// a small snow-dusted house: walls, gable roof, chimney, two warm windows
const makeHouse = (parent, x, z, w = 4, d = 3.5, h = 2.6, wall = houseWallMat, ry = 0) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); g.rotation.y = ry; parent.add(g);
  add(tbox(w, h, d, 2), wall, 0, h / 2, 0, g);
  gableRoof(w, 1.4, d + 0.3, roofMat, 0, h, 0, g, wall);
  add(tbox(0.5, 1.2, 0.5, 1), stoneMat, w * 0.25, h + 1.4, 0, g, { cast: false });
  for (const wx of [-w * 0.25, w * 0.25]) {
    const win = add(tbox(0.8, 0.9, 0.06, 1), new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }), wx, h * 0.55, d / 2 + 0.02, g, { cast: false });
    win.userData.ndSkip = true;
  }
  return g;
};
// a 1917 steamer: black hull (white sheer line, portholes), cream
// superstructure, black funnel with a red band, two masts. Built along the
// z axis with the bow at -z (heading north); rotate the group PI to head south.
const makeShip = (parent, x, z, rotY) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; parent.add(g);
  add(tbox(3.6, 2.2, 11, 5), shipHullMat, 0, 1.2, 0, g);
  const prow = add(tbox(2.6, 2.0, 3.2, 2), shipHullMat, 0, 1.15, -6.8, g);
  prow.rotation.y = Math.PI / 4; prow.scale.x = 0.72;
  add(tbox(3.6, 1.8, 1.2, 2), shipHullMat, 0, 1.0, 5.9, g);
  add(tbox(3.4, 0.25, 14, 1), deckWoodMat, 0, 2.4, -1.2, g, { cast: false }); // deck — FIX: runs the full length over the prow so the bow reads as one deck, not a detached black slab
  add(tbox(2.6, 1.5, 4.2, 1), shipDeckMat, 0, 3.2, -0.8, g); // superstructure
  add(tbox(2.0, 1.1, 2.2, 1), shipDeckMat, 0, 4.4, -1.2, g); // bridge
  add(new THREE.CylinderGeometry(0.5, 0.55, 2.4, 12), funnelMat, 0, 4.6, -3.4, g);
  add(new THREE.CylinderGeometry(0.53, 0.53, 0.5, 12), funnelBandMat, 0, 5.6, -3.4, g, { cast: false });
  for (const mz of [3.6, -5.0]) {
    add(new THREE.CylinderGeometry(0.07, 0.09, 6.5, 6), mastMat, 0, 5.4, mz, g, { cast: false });
    add(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), mastMat, 0, 7.8, mz, g, { cast: false }).rotation.z = Math.PI / 2;
  }
  return g;
};
// a small rowboat with two seated 3D rowers and two oars (oars animate in worldState)
const makeRowboat = (parent, x, z, phase) => {
  const g = new THREE.Group(); g.position.set(x, 1.55, z); parent.add(g);
  add(tbox(3.6, 0.6, 1.5, 1), deckWoodMat, 0, 0.3, 0, g, { cast: false }); // hull — FIX: 1.6x bigger so the boats read as boats with rowers
  add(tbox(3.0, 0.12, 1.2, 1), woodMat, 0, 0.65, 0, g, { cast: false }); // seats
  const oars = [];
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.2, 0.26, 0.7, 8), s < 0 ? townMat1 : townMat2, s * 0.9, 0.95, 0, g, { cast: false });
    add(new THREE.SphereGeometry(0.19, 8, 8), skinMat, s * 0.9, 1.45, 0, g, { cast: false });
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 8), darkWoodMat, s * 0.9, 1.6, 0, g, { cast: false });
    const oar = add(new THREE.CylinderGeometry(0.045, 0.03, 2.4, 5), woodMat, s * 1.3, 0.75, 0.7, g, { cast: false });
    oar.rotation.x = 0.9; oar.userData.phase = phase + (s > 0 ? 0.5 : 0);
    oars.push(oar);
  }
  g.userData.oars = oars; g.userData.baseX = x; g.userData.baseZ = z; g.userData.phase = phase;
  return g;
};
// a steam passenger train: locomotive (front at local x 0, facing +x), tender,
// three cars with lit windows. The group origin is at the track; the parent
// positions it along the line.
const makeTrain = (parent, x, z) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  const boiler = add(new THREE.CylinderGeometry(0.9, 0.9, 4.2, 14), locoMat, -2, 3.1, 0, g);
  boiler.rotation.z = Math.PI / 2;
  add(tbox(2.2, 2.6, 2.6, 1), locoMat, -4.6, 3.3, 0, g); // cab
  add(tbox(2.4, 0.3, 2.8, 1), locoMat, -4.6, 4.7, 0, g, { cast: false }); // cab roof
  add(new THREE.CylinderGeometry(0.22, 0.3, 1.3, 8), locoMat, 0.2, 4.5, 0, g); // chimney
  add(new THREE.ConeGeometry(0.34, 0.4, 8), locoMat, 0.2, 5.2, 0, g, { cast: false });
  const dome = add(new THREE.SphereGeometry(0.5, 10, 8), brassMat, -1.2, 4.0, 0, g, { cast: false });
  dome.scale.y = 0.7;
  const cow = add(tbox(1.0, 0.9, 2.0, 1), redMat, 0.6, 2.5, 0, g, { cast: false }); cow.rotation.z = -0.5;
  add(tbox(0.5, 0.4, 0.5, 1), lampMat, 0.3, 3.9, 0, g, { cast: false }); // headlamp
  for (const wx of [-3.4, -1.8, -0.4]) for (const wz of [-1.0, 1.0]) {
    const wh = add(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 10), coalMat, wx, 2.55, wz, g, { cast: false });
    wh.rotation.x = Math.PI / 2;
  }
  add(tbox(2.6, 1.5, 2.2, 1), locoMat, -7.2, 2.9, 0, g); // tender
  const coal = add(new THREE.SphereGeometry(1.0, 10, 8), coalMat, -7.2, 3.7, 0, g, { cast: false }); coal.scale.set(1.2, 0.45, 0.9);
  for (const wx of [-6.4, -8.0]) for (const wz of [-1.0, 1.0]) {
    const wh = add(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 10), coalMat, wx, 2.55, wz, g, { cast: false });
    wh.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 3; i++) {
    const cx = -11.5 - i * 7.5;
    const car = new THREE.Group(); car.position.set(cx, 0, 0); g.add(car);
    add(tbox(7, 2.6, 2.6, 1), trainGreenMat, 0, 3.7, 0, car);
    add(tbox(7.2, 0.25, 2.8, 1), locoMat, 0, 5.1, 0, car, { cast: false }); // roof
    for (const wz of [-1.0, 1.0]) for (const wx of [-2.6, -1.3, 0, 1.3, 2.6]) {
      const wh = add(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 10), coalMat, wx, 2.55, wz, car, { cast: false });
      wh.rotation.x = Math.PI / 2;
    }
    for (const sz of [-1, 1]) for (const wx of [-2.4, -1.2, 0, 1.2, 2.4]) {
      const win = add(tbox(0.8, 0.7, 0.06, 1), new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }), wx, 3.9, sz * 1.32, car, { cast: false });
      win.userData.ndSkip = true;
    }
    if (i === 0) add(tbox(0.9, 1.9, 0.06, 1), darkWoodMat, 3.1, 3.4, 1.32, car, { cast: false }); // door, south side
  }
  return g;
};
// a telegraph pole: post + two crossarms + insulators
const makePole = (parent, x, z, h = 7) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.09, 0.12, h, 8), poleMat, 0, h / 2, 0, g);
  add(tbox(1.8, 0.12, 0.12, 1), poleMat, 0, h - 0.6, 0, g, { cast: false });
  add(tbox(1.4, 0.1, 0.1, 1), poleMat, 0, h - 1.1, 0, g, { cast: false });
  for (const ix of [-0.8, -0.4, 0.4, 0.8]) add(new THREE.SphereGeometry(0.06, 6, 6), creamMat, ix, h - 0.5, 0, g, { cast: false });
  return g;
};
// a wire span between two pole tops, sagging 0.4 m at the middle
const wireSpan = (parent, p1, p2) => {
  const mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2 - 0.4, (p1[2] + p2[2]) / 2];
  strut(p1, mid, 0.02, wireMat, parent);
  strut(mid, p2, 0.02, wireMat, parent);
};

// ---------- The harbour (shots 1, 2, 3, 4, 9, 10) ----------
// Water x -85..85, z -85..85 at y 1.6; the Halifax (west) shore x -80..-14 and
// the Dartmouth (east) shore x 14..80, both snow-dusted; hills closing the
// horizon north and south. The Narrows channel runs north-south between them.
const harbourGroup = new THREE.Group(); scene.add(harbourGroup);
const waterPlane = add(new THREE.PlaneGeometry(170, 170), harbourMat, 0, 1.6, 0, harbourGroup, { cast: false });
waterPlane.rotation.x = -Math.PI / 2;
for (const [gx, gz, gw] of [[-4, -20, 10], [6, 10, 12], [-2, 30, 8]]) {
  const gl = add(new THREE.PlaneGeometry(gw, 0.3), harbourGlintMat, gx, 1.65, gz, harbourGroup, { cast: false });
  gl.rotation.x = -Math.PI / 2;
}
const westGround = add(new THREE.PlaneGeometry(66, 170), snowGroundMat, -47, DECK, 0, harbourGroup, { cast: false });
westGround.rotation.x = -Math.PI / 2;
const eastGround = add(new THREE.PlaneGeometry(66, 170), snowGroundMat, 47, DECK, 0, harbourGroup, { cast: false });
eastGround.rotation.x = -Math.PI / 2;
const farGround = add(new THREE.PlaneGeometry(2000, 2000), hillFarMat, 0, 1.5, 0, harbourGroup, { cast: false }); // below the water plane (1.6) so the harbour stays visible; FIX: 600 -> 2000 so the ground meets the sky at the horizon
farGround.rotation.x = -Math.PI / 2;
// hills closing the horizon (half-buried spheres, snow-dusted)
{ const r = P.rng(71);
  for (const [hx, hz, hr, hs] of [[-95, -30, 42, 0.42], [-70, 60, 36, 0.38], [85, -40, 44, 0.45], [95, 55, 38, 0.4], [0, -95, 48, 0.35], [-30, -90, 40, 0.4], [45, -95, 42, 0.42], [-110, 10, 40, 0.4], [110, 0, 40, 0.4], [0, 95, 46, 0.38]]) {
    const hill = add(new THREE.SphereGeometry(hr, 16, 12), hr > 40 ? hillFarMat : hillMat, hx, DECK - hr * hs * 0.55, hz, harbourGroup, { cast: false });
    hill.scale.y = hs;
    const cap = add(new THREE.SphereGeometry(hr * 0.45, 12, 8), snowMat, hx, DECK + hr * hs * 0.42, hz, harbourGroup, { cast: false });
    cap.scale.y = hs * 0.8;
  }
}
// ---------- Richmond town (west shore houses + church) ----------
const townGroup = new THREE.Group(); scene.add(townGroup);
makeHouse(townGroup, -30, -25, 4.5, 4, 2.8, houseWallMat, 0.3);
makeHouse(townGroup, -38, -12, 4, 3.5, 2.6, houseWall2Mat, -0.2);
makeHouse(townGroup, -30, 20, 4, 3.5, 2.6, houseWallMat, 0.1);
makeHouse(townGroup, -45, 30, 5, 4, 3, houseWall2Mat, 0.5);
makeHouse(townGroup, -35, -40, 4, 3.5, 2.6, houseWallMat, -0.4);
makeHouse(townGroup, -50, -5, 4.5, 4, 2.8, houseWall2Mat, 0.2);
makeHouse(townGroup, 30, -30, 4.5, 4, 2.8, houseWallMat, 0.4); // Dartmouth shore
makeHouse(townGroup, 38, 10, 4, 3.5, 2.6, houseWall2Mat, -0.3);
makeHouse(townGroup, 28, 35, 4, 3.5, 2.6, houseWallMat, 0.2);
// the Richmond church with a spire
{
  const Cg = new THREE.Group(); Cg.position.set(-42, DECK, -28); townGroup.add(Cg);
  add(tbox(5, 4, 7, 2), houseWallMat, 0, 2, 0, Cg);
  gableRoof(5, 2, 7.3, roofMat, 0, 4, 0, Cg, houseWallMat);
  add(new THREE.ConeGeometry(1.4, 6, 4), houseRedMat, 0, 8, -2, Cg);
  for (const wx of [-1.5, 1.5]) {
    const win = add(tbox(0.8, 1.4, 0.06, 1), new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }), wx, 2.2, 3.52, Cg, { cast: false });
    win.userData.ndSkip = true;
  }
}
// bare winter trees on both shores
for (const [tx, tz, th] of [[-20, -14, 7], [-28, 14, 8], [-36, 2, 6.5], [22, -18, 7.5], [26, 22, 7], [-18, 28, 6.5], [20, -2, 8]]) bareTree(tx, tz, th, 1, harbourGroup);
// ---------- Pier 6 (west shore, jutting east into the Narrows) ----------
const pierGroup = new THREE.Group(); scene.add(pierGroup);
{
  const Pg = pierGroup;
  add(tbox(7, 0.3, 6, 1), plankMat, -11, 2.15, 0, Pg, { cast: false }); // deck x -14.5..-7.5, z -3..3
  for (const [px, pz] of [[-13.8, -2.5], [-13.8, 2.5], [-11, -2.5], [-11, 2.5], [-8.2, -2.5], [-8.2, 2.5]]) {
    add(new THREE.CylinderGeometry(0.15, 0.15, 1.6, 8), darkWoodMat, px, 1.4, pz, Pg, { cast: false });
  }
  for (const [cx, cz] of [[-12.5, -1.5], [-10, 1.5]]) add(tbox(0.9, 0.9, 0.9, 1), woodMat, cx, 2.75, cz, Pg);
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), woodMat, -9.5, 2.75, -1.5, Pg);
}
// broken pier posts left after the blast (ruins shot only)
const pierPostsBroken = new THREE.Group(); scene.add(pierPostsBroken);
for (const [px, pz, ry] of [[-13.8, -2.5, 0.3], [-11, 2.5, -0.4], [-8.2, -2.5, 0.2]]) {
  const p = add(new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8), darkWoodMat, px, 2.0, pz, pierPostsBroken, { cast: false });
  p.rotation.z = ry;
}
pierPostsBroken.visible = false;
// ---------- The Richmond station (exterior, shots 1, 4, 9) ----------
// Small wooden station at (-24,2,6) facing east (toward the harbour): porch,
// door, two warm windows, chimney, platform, crates, barrels, handcart, a
// telegraph pole beside it, tracks running north-south in front.
const stationGroup = new THREE.Group(); scene.add(stationGroup);
{
  const Sg = stationGroup;
  add(tbox(5, 3, 8, 2), plankMat, -24, 3.5, 6, Sg); // walls x -26.5..-21.5, z 2..10
  gableRoof(5, 1.8, 8.4, roofMat, -24, 5, 6, Sg, plankMat);
  add(tbox(2.2, 0.15, 8, 1), timberMat, -20.3, 2.08, 6, Sg, { cast: false }); // porch deck
  for (const pz of [2.6, 9.4]) add(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 6), timberMat, -19.3, 3.3, pz, Sg);
  add(tbox(2.4, 0.12, 8.4, 1), roofMat, -20.3, 4.7, 6, Sg, { cast: false }); // porch roof
  add(tbox(0.12, 2.2, 1.1, 1), darkWoodMat, -21.45, 3.1, 6, Sg); // door on the east face
  for (const wz of [3.5, 8.5]) { // warm windows on the east face: thin boxes
    const win = add(tbox(0.06, 1.1, 1.1, 1), new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }), -21.45, 3.6, wz, Sg, { cast: false });
    win.userData.ndSkip = true;
    add(tbox(0.14, 0.12, 1.3, 1), timberMat, -21.45, 4.2, wz, Sg, { cast: false });
    add(tbox(0.14, 0.12, 1.3, 1), timberMat, -21.45, 3.0, wz, Sg, { cast: false });
  }
  add(tbox(0.6, 1.6, 0.6, 1), stoneMat, -25.5, 6.2, 4, Sg); // chimney
  // crates + barrels + a handcart on the porch
  add(tbox(0.9, 0.9, 0.9, 1), woodMat, -20.2, 2.7, 3.2, Sg);
  add(tbox(0.7, 0.7, 0.7, 1), woodMat, -20.2, 2.6, 9.0, Sg);
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), woodMat, -20.2, 2.6, 9.2, Sg); // R2: moved to the porch's north end — it stood directly in front of the sailor
  add(tbox(1.4, 0.15, 0.8, 1), woodMat, -20.2, 2.4, 7.6, Sg, { cast: false }); // handcart bed
  for (const wz of [7.25, 7.95]) {
    const wh = add(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 10), coalMat, -20.2, 2.3, wz, Sg, { cast: false });
    wh.rotation.x = Math.PI / 2;
  }
  // the rail yard tracks running north-south past the station (x -17.7)
  add(new THREE.PlaneGeometry(3, 60), ballastMat, -17.7, 2.02, 6, Sg, { cast: false }).rotation.x = -Math.PI / 2;
  for (const rx of [-17.2, -18.2]) add(tbox(0.12, 0.08, 60, 1), railMat, rx, 2.1, 6, Sg, { cast: false });
  for (let sz = -22; sz <= 34; sz += 1.2) add(tbox(2.4, 0.06, 0.3, 1), sleeperMat, -17.7, 2.06, sz, Sg, { cast: false });
  // a telegraph pole beside the station
  makePole(Sg, -20, 12, 7);
  // R2: the barrel + crate added in the fix round sat 4 m from the station
  // camera and filled the frame as blurry brown blobs — removed; the tracks
  // and ballast dress the foreground instead.
}
// ---------- The two ships (shots 1, 2, 3) ----------
// Mont-Blanc heads NORTH (-z) toward Bedford Basin; Imo heads SOUTH (+z) out
// to sea. They approach the collision point (0,2,0) through shots 1-2.
const montBlanc = makeShip(scene, 0, 14, 0);
const imo = makeShip(scene, 0, -14, Math.PI);
// flame + smoke on Mont-Blanc's deck near the bow (attached to the ship group,
// so they drift with her). Flame tongues flicker; smoke rises and drifts.
// FIX (Halifax fix round): OPAQUE crossed flame tongues (solid-colour
// ShapeGeometry, no texture). The old flameTongue texture's transparent
// fringe read as giant pink triangles over the town at low fireK.
const flameTongueGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 1.0);
  s.bezierCurveTo(0.12, 0.7, 0.28, 0.5, 0.27, 0.25);
  s.bezierCurveTo(0.26, 0.1, 0.15, 0.0, 0, 0.0);
  s.bezierCurveTo(-0.15, 0.0, -0.26, 0.1, -0.27, 0.25);
  s.bezierCurveTo(-0.28, 0.5, -0.12, 0.7, 0, 1.0);
  return new THREE.ShapeGeometry(s);
})();
const montFlames = [];
for (let i = 0; i < 3; i++) {
  const g = new THREE.Group();
  g.position.set(0.4 + i * 0.4, 2.5, -7.2 - i * 0.3);
  const outer = new THREE.MeshBasicMaterial({ color: '#e86a16', fog: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const inner = new THREE.MeshBasicMaterial({ color: '#ffc838', fog: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  for (let j = 0; j < 2; j++) {
    const o = new THREE.Mesh(flameTongueGeo, outer); o.rotation.y = j * Math.PI / 2; o.userData.ndSkip = true; g.add(o);
    const n = new THREE.Mesh(flameTongueGeo, inner); n.scale.setScalar(0.55); n.position.y = 0.05; n.rotation.y = j * Math.PI / 2 + 0.4; n.userData.ndSkip = true; g.add(n);
  }
  g.userData.outer = outer; g.userData.inner = inner; g.userData.ndSkip = true; g.visible = false;
  montBlanc.add(g); montFlames.push(g);
}
const montSmoke = [];
for (let i = 0; i < 2; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paleSmokeMat());
  m.position.set(0.3 + i * 0.5, 5.5 + i * 1.5, -7); m.scale.setScalar(3 + i);
  m.userData.ndSkip = true; m.renderOrder = 1; m.visible = false;
  montBlanc.add(m); montSmoke.push(m);
}
// ---------- Rowboats (shot 3) ----------
const boatsGroup = new THREE.Group(); scene.add(boatsGroup);
const boats = [
  makeRowboat(boatsGroup, -5, 2, 0),
  makeRowboat(boatsGroup, -1, 8, 1.3),
  makeRowboat(boatsGroup, 3, 4, 2.6),
]; // FIX: moved north, closer to the ships/pier, more central in the drift frame

// ---------- The station office (interior, shots 5, 6, 8) ----------
// Interior set at x 60-72, z -8..4, floor y 2, ceiling y 5.4. Open on the
// south side (the camera sits in the opening, as in the MSH seismo room).
// The desk is at the west end (62.5,2,-2); the door is on the east wall (x 72)
// at z 2; the window and wall clock are on the north wall (z -8).
const interiorGroup = new THREE.Group(); scene.add(interiorGroup);
{
  const Ig = interiorGroup;
  add(tbox(20, 0.2, 12, 2), timberMat, 66, 1.95, -2, Ig, { cast: false }); // floor (room now x 56-76)
  add(tbox(20, 3.4, 0.2, 2), interiorWallMat, 66, 3.7, -8, Ig); // north wall
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 56, 3.7, -2, Ig); // west wall
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 76, 3.7, -2, Ig); // east wall
  add(tbox(20, 0.2, 12, 2), interiorWallMat, 66, 5.4, -2, Ig, { cast: false }); // ceiling
  // the door on the east wall (Lovett walks out through it)
  add(tbox(0.12, 2.2, 1.1, 1), darkWoodMat, 75.9, 3.1, 2, Ig);
  add(tbox(0.14, 0.12, 1.3, 1), timberMat, 75.9, 4.25, 2, Ig, { cast: false });
  // the north window (bright plane + frame) — the harbour and the burning ship
  // are out there; the desk flash comes through it on "exploded"
  add(new THREE.PlaneGeometry(2.2, 1.6), new THREE.MeshBasicMaterial({ color: '#ffe8b8', fog: true }), 66, 3.9, -7.88, Ig, { cast: false }).userData.ndSkip = true;
  add(tbox(2.4, 0.15, 0.1, 1), timberMat, 66, 4.75, -7.85, Ig, { cast: false });
  add(tbox(2.4, 0.15, 0.1, 1), timberMat, 66, 3.05, -7.85, Ig, { cast: false });
  // the wall clock on the north wall — hands at 8:55 (Train No. 10 was due 8:55)
  const clockMat = new THREE.MeshBasicMaterial({ map: P.tex(clockCanvas(267.5, 330)), fog: true });
  const wallClock = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 24), [ironMat, clockMat, ironMat]);
  wallClock.rotation.x = Math.PI / 2; wallClock.position.set(62.0, 3.6, -7.88); wallClock.userData.ndSkip = true; Ig.add(wallClock); // FIX: centred over the desk area so the key/desk cameras keep it fully in frame
  // the desk: top, legs, papers, pencil, inkwell, lamp
  add(tbox(1.6, 0.1, 1.0, 1), tableMat, 62.5, 2.85, -2, Ig);
  for (const [lx, lz] of [[61.9, -2.4], [63.1, -2.4], [61.9, -1.6], [63.1, -1.6]]) add(tbox(0.08, 0.85, 0.08, 1), darkWoodMat, lx, 2.42, lz, Ig, { cast: false });
  for (const [px, pz, ry] of [[62.2, -1.7, 0.3], [63.0, -2.3, -0.4]]) {
    const sh = add(new THREE.PlaneGeometry(0.5, 0.7), creamMat, px, 2.92, pz, Ig, { cast: false });
    sh.rotation.x = -Math.PI / 2; sh.rotation.z = ry;
  }
  const pencil = add(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 5), new THREE.MeshBasicMaterial({ color: '#e8c832', fog: true }), 62.9, 2.93, -1.7, Ig, { cast: false });
  pencil.rotation.z = Math.PI / 2; pencil.rotation.y = 0.5;
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), windowDarkMat, 62.95, 2.95, -1.7, Ig, { cast: false }); // inkwell — FIX: moved west, out of the desk frame's right edge
  // FIX (Halifax fix round): a real lamp — base + stem + truncated-cone shade
  // + warm bulb, not a yellow pyramid
  add(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 10), ironMat, 62.0, 2.92, -2.5, Ig, { cast: false }); // base
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), ironMat, 62.0, 3.08, -2.5, Ig, { cast: false }); // stem
  add(new THREE.SphereGeometry(0.05, 8, 8), windowWarmMat, 62.0, 3.2, -2.5, Ig, { cast: false }); // bulb
  add(new THREE.CylinderGeometry(0.11, 0.19, 0.18, 12), lampMat, 62.0, 3.3, -2.5, Ig, { cast: false }); // shade (truncated cone)
  // the chair west of the desk, facing east (toward the key)
  add(tbox(0.5, 0.08, 0.45, 1), chairMat2, 61.3, 2.45, -2, Ig, { cast: false });
  add(tbox(0.5, 0.7, 0.08, 1), chairMat2, 61.05, 2.85, -2, Ig, { cast: false });
  for (const [lx, lz] of [[-0.2, -0.17], [0.2, -0.17], [-0.2, 0.17], [0.2, 0.17]])
    add(tbox(0.06, 0.25, 0.06, 1), darkWoodMat, 61.3 + lx, 2.32, -2 + lz, Ig, { cast: false });
  // coat rack on the south side + a stove in the corner + a rug
  // FIX: coat rack moved to the north wall (west of the clock) — it stood on
  // the sightline of the new walk-back camera and blocked the desk
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6), ironMat, 58.5, 2.9, -7.5, Ig, { cast: false });
  add(tbox(0.5, 0.9, 0.08, 1), darkWoodMat, 58.2, 3.3, -7.5, Ig, { cast: false });
  add(tbox(0.5, 0.9, 0.08, 1), townMat2, 58.8, 3.3, -7.5, Ig, { cast: false });
  add(tbox(0.6, 0.9, 0.6, 1), ironMat, 62, 2.65, 1.8, Ig, { cast: false }); // stove — FIX: moved so the walk-back camera sees it
  add(new THREE.CylinderGeometry(0.12, 0.16, 2.2, 8), ironMat, 62, 4.2, 1.8, Ig, { cast: false }); // stove pipe
  add(tbox(3.2, 0.05, 2.0, 1), redMat, 66, 2.08, 0, Ig, { cast: false }); // rug
  // FIX: a patterned rug under the desk, so the desk shot's floor is dressed
  add(tbox(2.6, 0.04, 2.2, 1), rugMat, 62.5, 2.07, -2, Ig, { cast: false });
  // a dirt ground plane outside the open south side, so the walk-back
  // foreground is ground, not the brown sky below the horizon
  add(new THREE.PlaneGeometry(20, 14), plankMat, 66, 2.0, 9, Ig, { cast: false }).rotation.x = -Math.PI / 2; // FIX: extended south to z 16 so the walk-back camera (z 14) stands over planks, not void
  // FIX (Halifax fix round): the telegraph wire hugs surfaces — across the
  // desk back edge, down the desk leg, along the floor to the north wall,
  // then up to the window sill. The old route ran in open air across the
  // frame at eye level, right below the clock.
  strut([62.5, 2.98, -2.1], [61.8, 2.98, -2.45], 0.008, wireMat, Ig);
  strut([61.8, 2.98, -2.45], [61.8, 2.08, -2.45], 0.008, wireMat, Ig);
  strut([61.8, 2.08, -2.45], [56.4, 2.08, -2.45], 0.008, wireMat, Ig);
  strut([56.4, 2.08, -2.45], [56.4, 2.08, -7.7], 0.008, wireMat, Ig);
  strut([56.4, 2.08, -7.7], [65.4, 2.08, -7.7], 0.008, wireMat, Ig);
  strut([65.4, 2.08, -7.7], [65.4, 3.12, -7.8], 0.008, wireMat, Ig);
}
// the brass telegraph key on the desk (62.5, 2.9, -2) + the 3D hand resting on it.
// The lever pivots at its back end; the hand dips with it on tapK.
const keyGroup = new THREE.Group(); keyGroup.position.set(62.5, 2.92, -2); scene.add(keyGroup);
let leverPivot;
{
  const Kg = keyGroup;
  add(tbox(0.6, 0.08, 0.36, 1), darkWoodMat, 0, 0, 0, Kg, { cast: false }); // base
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 8), brassMat, -0.22, 0.07, -0.12, Kg, { cast: false }); // terminals
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 8), brassMat, -0.22, 0.07, 0.12, Kg, { cast: false });
  leverPivot = new THREE.Group(); leverPivot.position.set(0, 0.06, -0.14); Kg.add(leverPivot);
  add(tbox(0.07, 0.035, 0.45, 1), brassMat, 0, 0.02, 0.2, leverPivot, { cast: false }); // lever
  add(new THREE.CylinderGeometry(0.06, 0.07, 0.06, 10), brassMat, 0, 0.06, 0.4, leverPivot, { cast: false }); // knob
}
const handGroup = new THREE.Group(); handGroup.position.set(62.5, 3.02, -1.82); scene.add(handGroup); // FIX: z moved so the fingers sit on the knob
{
  const Hg = handGroup;
  // FIX (Halifax fix round): a hand, not a flat peach card — narrow steeply
  // tilted palm, four THICK long fingers with rounded fingertips draped over
  // the knob, a thumb, and a wrist. The old palm hid the thin fingers.
  const palm = add(tbox(0.13, 0.045, 0.16, 1), skinMat, 0, 0.03, -0.04, Hg, { cast: false });
  palm.rotation.x = 0.6;
  for (let i = 0; i < 4; i++) {
    const fx = -0.045 + i * 0.03;
    const f = add(new THREE.CylinderGeometry(0.027, 0.023, 0.17, 6), skinMat, fx, -0.02, 0.05, Hg, { cast: false });
    f.rotation.x = 1.2; f.rotation.z = (i - 1.5) * 0.07;
    add(new THREE.SphereGeometry(0.027, 8, 6), skinMat, fx + (i - 1.5) * 0.01, -0.051, 0.129, Hg, { cast: false });
  }
  const thumb = add(new THREE.CylinderGeometry(0.027, 0.023, 0.11, 6), skinMat, 0.08, -0.005, 0.01, Hg, { cast: false });
  thumb.rotation.z = -1.1; thumb.rotation.x = 0.35;
  const wrist = add(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 8), skinMat, 0, 0.04, -0.13, Hg, { cast: false });
  wrist.rotation.x = 1.25;
}
// ---------- The train line (shot 7) ----------
// Track east-west at z 18, platform south of it, a platform clock at the
// right edge, a thin smoke column from the harbour rising to the north.
const trainSet = new THREE.Group(); scene.add(trainSet);
{
  const Tg = trainSet;
  add(new THREE.PlaneGeometry(70, 3), ballastMat, 0, 2.02, 18, Tg, { cast: false }).rotation.x = -Math.PI / 2;
  for (const rz of [17.3, 18.7]) add(tbox(70, 0.08, 0.14, 1), railMat, 0, 2.1, rz, Tg, { cast: false });
  for (let sx = -34; sx <= 34; sx += 1.2) add(tbox(0.3, 0.06, 2.2, 1), sleeperMat, sx, 2.06, 18, Tg, { cast: false });
  add(tbox(44, 0.4, 3, 1), plankMat, -12, 2.2, 21.5, Tg, { cast: false }); // platform — FIX: extended west to x -34 so it spans the whole train
  // FIX (Halifax fix round): a big snow ground plane under the train set (the
  // old shot's bottom 45% was sky-sphere void) + a foreground track south of
  // the platform + crates on the platform
  add(new THREE.PlaneGeometry(70, 36), snowGroundMat, 0, 2.0, 26, Tg, { cast: false }).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(70, 3), ballastMat, 0, 2.02, 28, Tg, { cast: false }).rotation.x = -Math.PI / 2;
  for (const rz of [27.3, 28.7]) add(tbox(70, 0.08, 0.14, 1), railMat, 0, 2.1, rz, Tg, { cast: false });
  for (let sx = -34; sx <= 34; sx += 1.2) add(tbox(0.3, 0.06, 2.2, 1), sleeperMat, sx, 2.06, 28, Tg, { cast: false });
  add(tbox(0.9, 0.9, 0.9, 1), woodMat, -14, 2.85, 22, Tg);
  add(tbox(0.7, 0.7, 0.7, 1), woodMat, 6, 2.75, 22.2, Tg);
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), woodMat, 10, 2.85, 22, Tg);
  // a bench + a lamp post on the platform
  add(tbox(1.6, 0.08, 0.5, 1), darkWoodMat, -6, 2.6, 22.2, Tg, { cast: false });
  add(tbox(1.6, 0.5, 0.08, 1), darkWoodMat, -6, 2.9, 22.4, Tg, { cast: false });
  add(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6), ironMat, -9, 3.8, 22, Tg, { cast: false });
  add(new THREE.SphereGeometry(0.16, 8, 8), lampMat, -9, 5.5, 22, Tg, { cast: false });
  // the platform clock on a post at the right edge — hands at 8:55
  add(new THREE.CylinderGeometry(0.08, 0.1, 4.5, 8), poleMat, 0.5, 4.2, 21.5, Tg);
  const pClockMat = new THREE.MeshBasicMaterial({ map: P.tex(clockCanvas(267.5, 330)), fog: true });
  const pClock = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 24), [ironMat, pClockMat, ironMat]);
  pClock.rotation.x = Math.PI / 2; pClock.position.set(0.5, 6.2, 21.5); pClock.userData.ndSkip = true; Tg.add(pClock);
  add(tbox(1.4, 0.1, 1.4, 1), ironMat, 0.5, 6.8, 21.5, Tg, { cast: false }); // clock cap
  // a few bare trees + houses behind the platform
  bareTree(-14, 26, 7, 1, Tg);
  bareTree(14, 26, 8, 1, Tg);
  makeHouse(Tg, -22, 28, 4, 3.5, 2.6, houseWall2Mat, 0.2);
  makeHouse(Tg, 20, 28, 4.5, 4, 2.8, houseWallMat, -0.3);
}
const train7 = makeTrain(trainSet, 2, 18);
// chimney smoke puffs above the locomotive (animated in worldState)
const locoSmoke = [];
for (let i = 0; i < 3; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paleSmokeMat());
  m.position.set(2.2 + i * 0.3, 6 + i * 1.2, 18); m.scale.setScalar(2.5 + i);
  m.userData.ndSkip = true; m.renderOrder = 1; m.visible = false;
  trainSet.add(m); locoSmoke.push(m);
}
// the thin smoke column from the harbour, behind the train (north)
const trainSmoke = [];
for (let i = 0; i < 3; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), paleSmokeMat());
  m.position.set(-0.5 + i, 8 + i * 6, -30 - i * 2); m.scale.setScalar(4 + i * 2);
  m.userData.ndSkip = true; m.renderOrder = 1; m.visible = false;
  trainSet.add(m); trainSmoke.push(m);
}
// ---------- The ruins (shot 10) ----------
// Flat rubble shapes, an empty street, bare ground where the station stood.
const ruinsGroup = new THREE.Group(); scene.add(ruinsGroup);
{
  const Rg = ruinsGroup;
  add(new THREE.PlaneGeometry(60, 40), ashGroundMat, -24, 2.0, 6, Rg, { cast: false }).rotation.x = -Math.PI / 2; // FIX: a proper ash ground at deck level — the set had no ground plane, so the stickmen floated 0.5 m over the far ground
  // FIX (Halifax fix round): rubble, not smooth domes — textured stone piles
  // + angular brick/plank debris scattered on and around them
  for (const [rx, rz, rr, ry] of [[-24, 6, 3.5, 0.3], [-20, 10, 2.5, 0.5], [-28, 2, 2, 0.4], [-22, 0, 1.8, 0.6], [-26, 12, 2.2, 0.35]]) {
    const pile = add(new THREE.SphereGeometry(rr, 9, 6), rubbleTexMat, rx, 2.1, rz, Rg, { cast: false });
    pile.scale.y = ry;
  }
  // R2: large tilted wall slabs leaning on the piles, so the domes' smooth
  // silhouettes break up into rubble
  for (const [sx, sy, sz, sw, sh, sd, sry, srz] of [
    [-21.5, 2.8, 5, 1.8, 1.2, 0.3, 0.5, 0.5], [-26.5, 2.7, 7.5, 1.6, 1.0, 0.3, -0.4, -0.45],
    [-19, 2.6, 11.5, 1.5, 0.9, 0.3, 0.9, 0.4], [-27, 2.6, 1, 1.7, 1.1, 0.3, 0.2, -0.5],
  ]) {
    const sl = add(tbox(sw, sh, sd, 1), stoneMat, sx, sy, sz, Rg, { cast: false });
    sl.rotation.y = sry; sl.rotation.z = srz;
  }
  for (const [dx, dy, dz, dw, dh, dd, dm, dry, drz] of [
    [-24, 3.1, 6, 0.9, 0.5, 0.6, 's', 0.4, 0.3], [-22, 2.22, 8, 0.7, 0.4, 0.5, 's', -0.5, 0.2],
    [-26, 2.32, 8.5, 0.8, 0.6, 0.5, 's', 0.9, -0.3], [-18, 2.22, 11, 0.7, 0.4, 0.6, 's', 0.3, 0.5],
    [-28, 2.27, 2, 0.8, 0.5, 0.5, 's', 0.2, -0.4], [-22, 2.22, 0, 0.6, 0.4, 0.5, 's', -0.3, 0.6],
    [-26, 2.27, 12, 0.7, 0.5, 0.6, 's', 0.7, 0.2], [-27.5, 2.22, 4, 0.6, 0.4, 0.5, 's', -0.6, 0.3],
    [-21, 2.06, 4, 1.2, 0.12, 0.35, 'p', 0.5, 0.15], [-25, 2.06, 9, 1.1, 0.1, 0.3, 'p', -0.4, 0.2],
    [-23, 2.06, 3, 0.9, 0.1, 0.3, 'p', 1.0, -0.1], [-18, 2.06, 7, 1.0, 0.1, 0.3, 'p', 0.2, 0.1],
  ]) {
    const db = add(tbox(dw, dh, dd, 1), dm === 's' ? stoneMat : plankMat, dx, dy, dz, Rg, { cast: false });
    db.rotation.y = dry; db.rotation.z = drz;
  }
  for (const [wx, wz, wry] of [[-23, 4, 0.2], [-25, 8, -0.5], [-21, 3, 0.9]]) {
    const stump = add(tbox(1.5, 1.2, 0.4, 1), stoneMat, wx, 2.6, wz, Rg);
    stump.rotation.y = wry;
  }
  for (const [px, pz, pry] of [[-22, 8, 0.4], [-24, 10, -0.7], [-20, 5, 1.1], [-26, 6, 0.2], [-23, 12, -0.3], [-19, 9, 0.8]]) {
    const pl = add(tbox(1.4, 0.08, 0.3, 1), plankMat, px, 2.1, pz, Rg, { cast: false });
    pl.rotation.y = pry;
  }
  // FIX: the 7 m pole slashed diagonally across the whole frame — now a short
  // broken pole along the street edge, plus a broken cart, a puddle and ash
  const fallen = add(new THREE.CylinderGeometry(0.1, 0.12, 3, 8), poleMat, -20, 2.15, 13.5, Rg, { cast: false });
  fallen.rotation.z = Math.PI / 2 - 0.15; fallen.rotation.y = 1.1;
  const cartBed = add(tbox(1.2, 0.1, 0.7, 1), woodMat, -17, 2.25, 9, Rg, { cast: false });
  cartBed.rotation.z = 0.25; cartBed.rotation.y = 0.5;
  for (const [wx, wz] of [[-17.4, 9.3], [-16.6, 8.7]]) {
    const wh = add(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 10), coalMat, wx, 2.35, wz, Rg, { cast: false });
    wh.rotation.x = Math.PI / 2; wh.rotation.z = 0.4;
  }
  add(new THREE.PlaneGeometry(2, 1.2), new THREE.MeshBasicMaterial({ color: '#3a3a3e', transparent: true, opacity: 0.8, fog: true }), -15, 2.04, 10, Rg, { cast: false }).rotation.x = -Math.PI / 2; // puddle
  for (const [ax, az, as] of [[-19, 6, 3], [-24, 4, 2.5], [-17, 12, 2]]) {
    const ap = add(new THREE.PlaneGeometry(as, as * 0.7), ashMat, ax, 2.04, az, Rg, { cast: false });
    ap.rotation.x = -Math.PI / 2;
  }
  add(tbox(0.6, 1.4, 0.6, 1), stoneMat, -25.5, 2.7, 4, Rg); // broken chimney stump
  add(new THREE.PlaneGeometry(3, 30), dirtMat, -16, 2.02, 6, Rg, { cast: false }).rotation.x = -Math.PI / 2; // empty street
}
// thin smoke wisps rising over the ruins
const ruinsWisps = [];
for (let i = 0; i < 3; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), paleSmokeMat());
  m.position.set(-26 + i * 4, 4.5 + i * 0.8, 4 + i * 2); m.scale.setScalar(3 + i);
  m.userData.ndSkip = true; m.renderOrder = 1; m.visible = false;
  scene.add(m); ruinsWisps.push(m);
}
// ---------- Rockingham (shot 11) ----------
// A small station + platform at (-52,2,34); the stopped train on the track at
// z 28; a distant smoke column to the north-east.
const rockinghamSet = new THREE.Group(); scene.add(rockinghamSet);
{
  const Kg = rockinghamSet;
  add(new THREE.PlaneGeometry(220, 220), ashGroundMat, -50, 2.0, -10, Kg, { cast: false }).rotation.x = -Math.PI / 2; // FIX: a ground plane — the old shot's bottom 45% was grey void
  add(new THREE.PlaneGeometry(90, 3), ballastMat, -50, 2.02, 28, Kg, { cast: false }).rotation.x = -Math.PI / 2;
  for (const rz of [27.3, 28.7]) add(tbox(90, 0.08, 0.14, 1), railMat, -50, 2.1, rz, Kg, { cast: false });
  for (let sx = -94; sx <= -6; sx += 1.2) add(tbox(0.3, 0.06, 2.2, 1), sleeperMat, sx, 2.06, 28, Kg, { cast: false });
  // FIX (Halifax fix round): the station moved to the EAST end (x -32), clear
  // of the train — from the new west camera it no longer hides the green car;
  // the platform runs alongside the loco + first car
  add(tbox(6, 3, 4, 2), houseWallMat, -28, 3.5, 34, Kg); // station building — R2: moved east to x -28, clear of the loco
  gableRoof(6, 1.6, 4.4, roofMat, -28, 5, 34, Kg, houseWallMat);
  add(tbox(0.12, 2.2, 1.1, 1), darkWoodMat, -28, 3.1, 31.95, Kg); // door facing the track
  for (const wx of [-30.5, -25.5]) {
    const win = add(tbox(0.06, 1.1, 1.1, 1), new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }), wx, 3.6, 31.95, Kg, { cast: false });
    win.userData.ndSkip = true;
  }
  add(tbox(28, 0.4, 3, 1), plankMat, -40, 2.2, 32.5, Kg, { cast: false }); // platform — R2: extended east to reach the moved station
  add(tbox(1.6, 0.08, 0.5, 1), darkWoodMat, -36, 2.6, 33.2, Kg, { cast: false }); // bench
  add(tbox(1.6, 0.5, 0.08, 1), darkWoodMat, -36, 2.9, 33.4, Kg, { cast: false });
  for (const [cx, cz] of [[-29, 32.5], [-29, 33.8]]) add(tbox(0.9, 0.9, 0.9, 1), woodMat, cx, 2.85, cz, Kg);
  bareTree(-66, 20, 7, 1, Kg);
  bareTree(-36, 20, 8, 1, Kg);
  makeHouse(Kg, -18, 44, 4, 3.5, 2.6, houseWall2Mat, 0.3); // R3: was at (-64,40) — from the west camera it stood directly in front of the loco/first car and hid them; moved east out of frame
}
const rockinghamTrain = makeTrain(rockinghamSet, -40, 28);
// FIX (Halifax fix round): faces in the first car's south windows — the
// passengers look out at the distant smoke. The train does not move in
// this shot, so the planes sit at fixed world coordinates.
const faceInWindow = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = '#f5d8b0'; g.beginPath(); g.ellipse(64, 66, 44, 48, 0, 0, 7); g.fill(); // R3: face fills the canvas — the small face vanished against the lit window
  g.fillStyle = '#3a2c1e'; g.beginPath(); g.ellipse(64, 28, 42, 18, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(48, 62, 7, 0, 7); g.fill(); g.beginPath(); g.arc(80, 62, 7, 0, 7); g.fill();
  g.strokeStyle = '#1a1a1a'; g.lineWidth = 5; g.beginPath(); g.moveTo(52, 88); g.lineTo(76, 88); g.stroke();
  return c;
})();
for (const fx of [-53.9, -51.5, -49.1]) {
  const fp = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: P.tex(faceInWindow), transparent: true, fog: true })); // R3: 0.85 -> 1.0, faces fill their windows
  fp.position.set(fx, 3.9, 29.4); fp.userData.ndSkip = true; rockinghamSet.add(fp);
}
// distant smoke column to the north-east (the harbour burning, 4 miles away)
const rockSmoke = [];
for (let i = 0; i < 2; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), paleSmokeMat());
  m.position.set(15 + i * 3, 14 + i * 9, -45); m.scale.setScalar(13 + i * 5); // FIX: bigger and in the new camera's look direction (north-east, toward Halifax)
  m.userData.ndSkip = true; m.renderOrder = 1; m.visible = false;
  rockinghamSet.add(m); rockSmoke.push(m);
}
// ---------- The telegraph line (shot 12) ----------
// Poles along x -20, z 36..-60, wires sagging between them; snowy fields, a
// fence, a far-off small station at (0,2,-58).
const polesSet = new THREE.Group(); scene.add(polesSet);
{
  const Pg = polesSet;
  add(new THREE.PlaneGeometry(400, 400), snowGroundMat, -20, DECK, -10, Pg, { cast: false }).rotation.x = -Math.PI / 2; // FIX: 140 -> 400 so the ground meets the sky
  add(new THREE.PlaneGeometry(3, 140), dirtMat, -16, 2.02, -20, Pg, { cast: false }).rotation.x = -Math.PI / 2; // dirt path — FIX: extended to the far station
  const poleZs = [36, 24, 12, 0, -12, -24, -36, -48, -60];
  for (const pz of poleZs) makePole(Pg, -20, pz, 7);
  for (let i = 0; i < poleZs.length - 1; i++) {
    for (const ox of [-0.8, 0.8]) {
      wireSpan(Pg, [-20 + ox, 8.4, poleZs[i]], [-20 + ox, 8.4, poleZs[i + 1]]);
    }
  }
  // a fence along the path
  for (let fz = 30; fz >= -50; fz -= 6) add(tbox(0.12, 1.0, 0.12, 1), woodMat, -13, 2.5, fz, Pg, { cast: false });
  for (const fy of [2.7, 3.1]) add(tbox(0.08, 0.08, 82, 1), woodMat, -13, fy, -10, Pg, { cast: false });
  // FIX: trees moved off the pole line's sightline (they read as A-frames
  // beside the poles) and given asymmetric branches (see bareTree)
  bareTree(-36, 26, 8, 1, Pg);
  bareTree(-4, -14, 7, 1, Pg);
  bareTree(-38, -36, 9, 1, Pg);
  bareTree(-2, -50, 7, 1, Pg);
  // FIX: the far-off station moved ONTO the pole line (x -20) and enlarged,
  // so it sits at the end of the line in frame instead of 20 m east of it
  makeHouse(Pg, -20, -58, 6, 4.5, 3, houseWallMat, 0.1);
  add(tbox(8, 0.4, 2.5, 1), plankMat, -20, 2.2, -54.5, Pg, { cast: false });
}
// ---------- The blast smoke column (shots 9, 10) ----------
// A huge column over the harbour at (0,2,-10): pale ash billboards stacked
// and growing with smokeK; a dark base.
const blastSmoke = [];
for (let i = 0; i < 6; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.2), i < 2 ? smokeMat() : paleSmokeMat());
  m.position.set(-2 + i * 0.8, 7 + i * 7, -10 - i * 0.5); m.scale.setScalar(8 + i * 4);
  m.userData.ndSkip = true; m.renderOrder = 1; m.visible = false;
  scene.add(m); blastSmoke.push(m);
}
// ---------- Diegetic text (3 total, one per frame, never more) ----------
// "6 DECEMBER 1917 · HALIFAX HARBOUR" in shot 1 (sky title above the channel)
const dateBoard = billboard(skyTitle('6 DECEMBER 1917 · HALIFAX HARBOUR'), 18, 4.5, -2, 25, -16);
dateBoard.visible = false;
// "VINCENT COLEMAN, 45" in shot 4 (on the station wall above the door)
const colemanBoard = billboard(textPlaque('VINCENT COLEMAN, 45', 1024, 256), 2.4, 0.55, -19.5, 4.32, 6.5); // FIX: lowered so the porch-roof fascia (y 4.64) no longer bisects it
colemanBoard.visible = false;
// "9:04:35 A.M." in shot 9 (sky title above the blast)
const blastBoard = billboard(skyTitle('9:04:35 A.M.'), 12, 3, -4, 22, -12);
blastBoard.visible = false;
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
      // FIX (Halifax fix round): a smooth depth gradient on one flat surface
      // (ground/water at a grazing angle near the horizon) is NOT an edge —
      // it painted a 30-100 px black band at every horizon. Suppress the
      // depth jump only when the samples share a normal AND the jump is
      // small; real occlusions (bigger jump, a normal change, sky behind)
      // still ink.
      if (card || dot(n, ns) < 0.98 || (ds - d)/d > 0.15)
        e = max(e, smoothstep(.006, .02, (ds - d)/d));                         // depth jump, near side only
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
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth = (t) => { t = clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const ramp = (ff, a, b) => clamp01((ff - a) / (b - a));
  // sets are gated to their own shots (Dancing Plague round A lesson: a set visible
  // from another set's camera reads as a strange building / floating slab)
  const harbourShots = ['hook', 'collision', 'drift', 'station', 'blast'];
  const outdoor = S.id !== 'walkback' && S.id !== 'key' && S.id !== 'desk';
  harbourGroup.visible = harbourShots.includes(S.id) || S.id === 'ruins';
  // the west shore turns to grey ash once the blast has passed (ruins shot)
  westGround.material = S.id === 'ruins' ? ashGroundMat : snowGroundMat;
  // the town stands pre-blast; in the ruins shot only rubble remains
  townGroup.visible = harbourShots.includes(S.id);
  stationGroup.visible = harbourShots.includes(S.id);
  pierGroup.visible = harbourShots.includes(S.id);
  pierPostsBroken.visible = S.id === 'ruins';
  ruinsGroup.visible = S.id === 'ruins';
  // the ships approach through shots 1-2 (bow tips touch at f150, on "collided");
  // the burning Mont-Blanc drifts west toward Pier 6 in shot 3.
  const approachK = smooth(ramp(f, 0, 150));
  montBlanc.visible = ['hook', 'collision', 'drift'].includes(S.id);
  imo.visible = ['hook', 'collision', 'drift'].includes(S.id);
  if (montBlanc.visible) {
    montBlanc.position.z = lerp(14, 8.5, approachK);
    montBlanc.position.x = 0 - 6 * S.driftK;
    montBlanc.rotation.y = 0.15 * S.driftK;
  }
  if (imo.visible) imo.position.z = lerp(-14, -8.5, approachK);
  // the deck fire grows from the collision spark (shot 2) through the drift (shot 3)
  // FIX (Halifax fix round): opaque tongue groups — scale (never a faint
  // wash) and per-group opacity, so the fire reads as fire from f150 on
  for (let i = 0; i < montFlames.length; i++) {
    const g = montFlames[i];
    g.visible = S.fireK > 0.02;
    if (g.visible) {
      const s = (0.55 + i * 0.12) * (0.6 + 0.4 * S.fireK) * (0.9 + 0.2 * S.flickerK);
      g.scale.set(s, s * 1.25, s);
      g.userData.outer.opacity = 0.55 + 0.45 * S.fireK;
      g.userData.inner.opacity = 0.6 + 0.4 * S.fireK;
    }
  }
  for (let i = 0; i < montSmoke.length; i++) {
    const m = montSmoke[i];
    m.visible = S.fireK > 0.02;
    if (m.visible) {
      m.material.opacity = 0.35 * S.fireK;
      m.position.y = 5.5 + i * 1.5 + ((f % 90) / 90) * 1.5;
      m.scale.setScalar((1.8 + i * 0.6) * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
    }
  }
  // the rowboats pull away from the burning ship in shot 3: oars dip, hulls bob
  boatsGroup.visible = S.id === 'drift';
  for (const b of boats) {
    if (!boatsGroup.visible) break;
    b.position.x = b.userData.baseX + 3 * S.driftK;
    b.position.z = b.userData.baseZ + 2 * S.driftK;
    b.position.y = 1.55 + 0.05 * Math.sin(f * 0.2 + b.userData.phase);
    for (const o of b.userData.oars) o.rotation.x = 0.9 + 0.35 * Math.sin(f * 0.25 + o.userData.phase * 6);
  }
  // the station office (interior shots only); the 3D hand sits on the key in
  // the close-up and desk shots, not while Coleman is walking
  interiorGroup.visible = ['walkback', 'key', 'desk'].includes(S.id);
  keyGroup.visible = interiorGroup.visible;
  handGroup.visible = S.id === 'key' || S.id === 'desk';
  if (leverPivot) leverPivot.rotation.x = 0.18 * S.tapK;
  if (handGroup.visible) handGroup.position.y = 3.02 - 0.025 * S.tapK;
  // the train line (shot 7): the train creeps east, chimney smoke puffs
  trainSet.visible = S.id === 'train';
  if (trainSet.visible) {
    train7.position.x = -2 + 0.8 * S.trainK;
    for (let i = 0; i < locoSmoke.length; i++) {
      const m = locoSmoke[i];
      m.visible = true;
      m.material.opacity = 0.55;
      m.position.x = -1.8 + i * 0.3 + 0.8 * S.trainK + ((f % 60) / 60) * 0.8;
      m.position.y = 6 + i * 1.2 + ((f % 60) / 60) * 1.0;
      m.scale.setScalar((2.5 + i) * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
    }
    for (let i = 0; i < trainSmoke.length; i++) {
      const m = trainSmoke[i];
      m.visible = true;
      m.material.opacity = 0.5;
      m.position.y = 8 + i * 6 + ((f % 120) / 120) * 2;
      m.scale.setScalar((4 + i * 2) * (0.95 + 0.1 * Math.sin(f * 0.15 + i)));
    }
  } else {
    for (const m of locoSmoke) m.visible = false;
    for (const m of trainSmoke) m.visible = false;
  }
  // the blast smoke column: grows over the harbour in shot 9, hangs over the
  // ruins in shot 10
  for (let i = 0; i < blastSmoke.length; i++) {
    const m = blastSmoke[i];
    const vis = S.id === 'blast' || S.id === 'ruins';
    m.visible = vis;
    if (vis) {
      const k = S.id === 'blast' ? S.smokeK : 0.8;
      m.material.opacity = (i < 2 ? 0.95 : 0.75) * Math.max(0.15, Math.min(1, k * 1.4));
      const s = (8 + i * 4) * (0.55 + 0.45 * k); // FIX: slightly smaller, so the column does not read as flat rectangles
      m.scale.set(s, s * 0.9, 1);
      m.position.y = 7 + i * 7 + k * i * 1.5;
    }
  }
  // thin smoke wisps over the ruins
  for (let i = 0; i < ruinsWisps.length; i++) {
    const m = ruinsWisps[i];
    m.visible = S.id === 'ruins';
    if (m.visible) {
      m.material.opacity = 0.35;
      m.position.y = 4 + i * 0.6 + ((f % 120) / 120) * 1.5;
      m.scale.set((6 + i * 2) * (0.9 + 0.2 * Math.sin(f * 0.18 + i)), (3 + i * 0.5) * (0.9 + 0.2 * Math.sin(f * 0.18 + i)), 1);
    }
  }
  // Rockingham (shot 11): the stopped train, the distant smoke column
  rockinghamSet.visible = S.id === 'rockingham';
  for (let i = 0; i < rockSmoke.length; i++) {
    const m = rockSmoke[i];
    m.visible = S.id === 'rockingham';
    if (m.visible) {
      m.material.opacity = 0.5;
      m.position.y = 14 + i * 9 + ((f % 120) / 120) * 2;
      m.scale.setScalar((13 + i * 5) * (0.95 + 0.1 * Math.sin(f * 0.15 + i)));
    }
  }
  // the telegraph line (shot 12)
  polesSet.visible = S.id === 'poles';
  // diegetic text: "6 DECEMBER 1917 · HALIFAX HARBOUR" in shot 1,
  // "VINCENT COLEMAN, 45" in shot 4, "9:04:35 A.M." in shot 9 — one text per
  // frame, never more
  dateBoard.visible = S.id === 'hook';
  if (dateBoard.visible) dateBoard.material.opacity = 0.95;
  colemanBoard.visible = S.id === 'station';
  if (colemanBoard.visible) colemanBoard.material.opacity = 0.95;
  blastBoard.visible = S.id === 'blast';
  if (blastBoard.visible) blastBoard.material.opacity = 0.95;
  // warm fill light: the office lamp and the station porch lamp spill
  if (S.id === 'walkback' || S.id === 'key' || S.id === 'desk') { dropGlow.intensity = 2.0; dropGlow.position.set(66, 4.5, 0); }
  else if (S.id === 'station') { dropGlow.intensity = 1.0; dropGlow.position.set(-20, 4.5, 6); }
  else dropGlow.intensity = 0;
  // the bare winter trees sway (a slow breeze)
  for (let i = 0; i < bareTrees.length; i++) bareTrees[i].rotation.z = S.swayK * 0.02;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a
  // still image. Ash-grey clouds in the ash shots, white/blue in the day shots.
  const ashen = S.id === 'ruins' || S.id === 'rockingham';
  for (const [ci, c] of clouds.entries()) {
    // only the true drifting clouds are driven here; billboards, glows, flames
    // and smoke are scene-level too but are handled above
    if (!c.userData.isCloud) continue;
    // low clouds hold station over the harbour (they drifted out of frame in an
    // earlier short); the high clouds drift with the wind
    if (c.userData.lowCloud) {
      c.position.x = c.userData.baseX;
      c.visible = outdoor;
      c.material.opacity = ashen ? 0.65 : 0.75;
      c.material.color.set(ashen ? '#9a9a94' : '#ffffff');
      continue;
    }
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    c.material.opacity = ashen ? 0.6 : 0.6;
    c.material.color.set(ashen ? '#8a8a86' : shotAt(f).light === 'winter' ? '#ffffff' : shotAt(f).light === 'day' ? '#ffffff' : '#ffffff');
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
