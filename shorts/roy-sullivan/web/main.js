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
const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = -5; water.visible = false; // C2: hidden — it still showed as a blue glint band at the horizon (follow shot); the pond uses its own poolMat
water.userData.nd = waterNd; water.receiveShadow = false; scene.add(water);

// ---------- materials for this short ----------
const grassMat = texM(P.grass(6), 40, 40);
const dirtMat = texM(P.dirt(7), 6, 30);
const stoneMat = texM(P.stone(4), 1, 1);
const stoneMossMat = texM(P.mossy(P.stone(4), 5, 1.2), 1, 1);
const woodFloorMat = texM(P.planks(1), 4, 2);
const benchWoodMat = texM(P.planks(11), 1, 1);
const plankMat = texM(P.planks(1), 1, 6);
const timberMat = texM(P.beam(2), 1, 2);
const timberDarkMat = texM(P.beam(3, [28, 36, 30]), 1, 2);
const roofMat = texM(P.roof(9), 2, 2);
const plasterMat = texM(P.plaster(8), 1, 1);
const darkWoodMat = toon({ color: '#4a3524' });
const woodMat = toon({ color: '#7a5434' });
const ironMat = toon({ color: '#5c5a57' });
const brassMat = toon({ color: '#b08a4a' });
const paperMat = toon({ color: '#f2ead8' });
const lampGlowMat = toon({ color: '#ffe8b0' });
const windowLightMat = toon({ color: '#bfe0f0' });
const nightWinMat = toon({ color: '#2a3450' });
const sunGlowMat = toon({ color: '#ffe9a0' });
const rockMat = toon({ color: '#7a7a72' });
const scrubMat = toon({ color: '#4a6a3a' });
const redMat = toon({ color: '#8a2a2a' });
const creamMat = toon({ color: '#e8dcc0' });
const hayMat = toon({ color: '#c9a24a' });
const leafMat = toon({ color: '#7a8a3a' });
const reedMat = toon({ color: '#8a9a4a' }); // lighter green for the pond reeds
const greenMat = toon({ color: '#4a7a3a' });
// the pond water: a flat toon blue, NOT the shared ocean shader — the shader's
// sparkles are tuned for a 1600 m plane and read as big white pills on a 4 m
// pond (cast test f0860)
const poolMat = toon({ color: '#4a9ab8' });
const blueMat = toon({ color: '#3a5a8a' });
const ashMat = toon({ color: '#4a4038' });
const trunkMat = toon({ color: '#5a4030' });
const pineMat = toon({ color: '#3f6b36' });
const pineDarkMat = toon({ color: '#2f5230' });
const truckGreenMat = toon({ color: '#3a5a3a' });
const truckDarkMat = toon({ color: '#2a4028' });
const steelMat = toon({ color: '#8a8a86' });
const canMat = toon({ color: '#9a9a92' });
const troutMat = toon({ color: '#b8c8c8' });
const bearBrownMat = toon({ color: '#6a4a2a' });
const valleyMat = texM(P.dirt(7), 10, 10);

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
  // three NEAR summer clouds (low, over the pond) so the sky is not a blank gradient
  for (const [cx, cy, cz, cs] of [[70, 35, -80, 60], [120, 40, -100, 70], [95, 45, -120, 55]]) {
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
// a pine tree: straight trunk + stacked dark-green cones. The canopy group is
// returned so worldState can sway it.
const pineCanopies = [];
const pine = (x, z, h = 6, y = DECK) => {
  const g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
  add(new THREE.CylinderGeometry(0.14, 0.22, h * 0.4, 6), trunkMat, 0, h * 0.2, 0, g);
  const canopy = new THREE.Group(); canopy.position.set(0, h * 0.35, 0); g.add(canopy);
  for (let i = 0; i < 3; i++) {
    const r = (1.5 - i * 0.35) * (h / 6), ch = h * 0.32;
    add(new THREE.ConeGeometry(r, ch, 8), i % 2 ? pineMat : pineDarkMat, 0, h * 0.18 + i * h * 0.24, 0, canopy, { cast: false });
  }
  pineCanopies.push(canopy); return g;
};
// a lightning bolt on canvas: jagged white-yellow stroke with a hot glow
const boltCanvas = () => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
  g.strokeStyle = '#fff8d0'; g.lineWidth = 10; g.lineCap = 'round'; g.lineJoin = 'round';
  g.shadowColor = '#ffe27a'; g.shadowBlur = 24;
  const r = P.rng(7);
  let x = 128, y = 10; g.beginPath(); g.moveTo(x, y);
  while (y < 490) { x += (r() - 0.5) * 90; y += 40 + r() * 50; g.lineTo(x, y); }
  g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke();
  return c;
};
// the record-book page: cream paper, header, a tally column (left blank for the
// 3D tally strokes), a tiny sketched Roy with his ranger hat, and the Guinness
// line at the bottom. Canvas 1024x768 matches the 2.6x1.95 page plane.
const recordPage = () => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const g = c.getContext('2d');
  g.fillStyle = '#f2ead8'; g.fillRect(0, 0, 1024, 768);
  g.fillStyle = '#e8dfc8'; g.fillRect(508, 0, 8, 768); // centre fold
  g.strokeStyle = 'rgba(60,50,40,.5)'; g.lineWidth = 2;
  for (let y = 90; y < 768; y += 52) { g.beginPath(); g.moveTo(40, y); g.lineTo(984, y); g.stroke(); }
  g.fillStyle = '#2b2118'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 54px DejaVu Serif, serif';
  g.fillText('ROY SULLIVAN', 512, 48);
  g.font = 'bold 34px DejaVu Serif, serif';
  g.fillText('LIGHTNING STRIKES', 250, 140);
  // the tally column: a ruled box, left blank — the 3D tally strokes sit in it
  g.strokeStyle = '#2b2118'; g.lineWidth = 3; g.strokeRect(100, 200, 300, 300);
  // (Round G: the 'STRIKES' label that sat above the box duplicated the header
  // 'LIGHTNING STRIKES' and read like a layout bug — removed, the header says it.)
  // a tiny sketched Roy beside the tally column: bean head, ranger hat, stick body
  g.strokeStyle = '#2b2118'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.arc(700, 300, 42, 0, 7); g.stroke(); // head
  g.beginPath(); g.moveTo(640, 268); g.lineTo(760, 268); g.stroke(); // hat brim
  g.beginPath(); g.moveTo(668, 268); g.lineTo(668, 232); g.lineTo(732, 232); g.lineTo(732, 268); g.stroke(); // hat crown
  g.beginPath(); g.moveTo(700, 342); g.lineTo(700, 470); g.stroke(); // body
  g.beginPath(); g.moveTo(700, 380); g.lineTo(640, 430); g.moveTo(700, 380); g.lineTo(760, 430); g.stroke(); // arms
  g.beginPath(); g.moveTo(700, 470); g.lineTo(660, 550); g.moveTo(700, 470); g.lineTo(740, 550); g.stroke(); // legs
  g.beginPath(); g.arc(688, 292, 4, 0, 7); g.fill(); g.beginPath(); g.arc(712, 292, 4, 0, 7); g.fill(); // dot eyes
  // the Guinness line at the bottom
  g.font = 'bold 40px DejaVu Serif, serif';
  g.fillText('ONLY PERSON STRUCK 7 TIMES', 512, 640);
  g.fillText('— GUINNESS —', 512, 696);
  return c;
};

// the ground: grass planes under everything, always visible (they must NOT live
// in a shot-gated group — Dancing Plague round A: the market shots showed the
// water plane past the dirt patch because the grass lived in streetGroup).
// The mountain road needs a real cliff drop, so the ground is built from slabs
// with a valley gap (x 10..50, z -30..-3) north of the road: the cliff face
// closes the valley's south side and the valley floor sits at y=-4.
// (Mount Pelée's hill formula buried its hills — centre y 2-0.4*hr with
// scale.y 0.35 puts the top BELOW the ground plane. The hills here use
// centre y 2-0.15*hr, scale.y 0.5, so the top is at 2+0.35*hr.)
const groundGroup = new THREE.Group(); scene.add(groundGroup);
add(tbox(260, 0.1, 132.5, 40), grassMat, 60, 1.93, 63.75, groundGroup, { cast: false }); // the main slab south of the valley (z -2.5..130)
add(tbox(260, 0.1, 40, 40), grassMat, 60, 1.93, -50, groundGroup, { cast: false }); // the north slab (z -70..-30)
add(tbox(80, 0.1, 27.5, 40), grassMat, -30, 1.93, -16.25, groundGroup, { cast: false }); // west of the valley (x -70..10)
add(tbox(140, 0.1, 27.5, 40), grassMat, 120, 1.93, -16.25, groundGroup, { cast: false }); // east of the valley (x 50..190)

// ---------- The ridge / lookout tower (shots 1-3) ----------
// Open to the south (camera side): the wooden fire tower on a dirt clearing,
// pines around, ridge hills + distant mountains north, black storm sky.
const ridgeGroup = new THREE.Group(); scene.add(ridgeGroup);
let towerBoard, towerFireGroup, towerSmokeA, towerSmokeB, bootSmoke;
{
  add(new THREE.CircleGeometry(7, 24), dirtMat, 0, 2.02, 0, ridgeGroup, { cast: false }).rotation.x = -Math.PI / 2; // the dirt clearing under the tower
  // the tower: four legs, cross braces, a platform, a cab with windows + a door
  // on the south face, a pyramid roof, a ladder up the south face
  for (const [lx, lz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    const leg = add(tbox(0.25, 7, 0.25, 1), timberDarkMat, lx, 5.5, lz, ridgeGroup);
    leg.rotation.z = -Math.sign(lx) * 0.06; leg.rotation.x = Math.sign(lz) * 0.06;
  }
  for (const by of [4, 7]) for (const s of [-1, 1]) {
    const br = add(tbox(2.6, 0.14, 0.14, 1), timberMat, 0, by, s * 1.15, ridgeGroup, { cast: false });
    br.rotation.z = 0.35;
    const br2 = add(tbox(0.14, 0.14, 2.6, 1), timberMat, s * 1.15, by, 0, ridgeGroup, { cast: false });
    br2.rotation.x = -0.35;
  }
  add(tbox(3.2, 0.2, 3.2, 1), benchWoodMat, 0, 9.1, 0, ridgeGroup); // the platform
  add(tbox(2.6, 2.2, 2.6, 1), plankMat, 0, 10.3, 0, ridgeGroup); // the cab
  add(tbox(2.8, 0.15, 2.8, 1), timberDarkMat, 0, 11.45, 0, ridgeGroup, { cast: false }); // the cab's top trim
  const roof = add(new THREE.ConeGeometry(2.2, 1.6, 4), roofMat, 0, 12.3, 0, ridgeGroup);
  roof.rotation.y = Math.PI / 4;
  // cab windows on all four faces (dark glass, storm light) + the door on the south face
  for (const [wx, wz, ry] of [[0, 1.32, 0], [0, -1.32, Math.PI], [1.32, 0, Math.PI / 2], [-1.32, 0, -Math.PI / 2]]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), nightWinMat);
    win.position.set(wx, 10.6, wz); win.rotation.y = ry; win.userData.ndSkip = true; ridgeGroup.add(win);
    add(tbox(0.06, 0.9, 0.04, 1), darkWoodMat, wx, 10.6, wz, ridgeGroup, { cast: false }).rotation.y = ry;
  }
  add(tbox(0.8, 1.8, 0.08, 1), darkWoodMat, 0, 10.1, 1.34, ridgeGroup, { cast: false }); // the door, south face
  add(new THREE.TorusGeometry(0.07, 0.02, 6, 12), brassMat, 0.28, 10.1, 1.4, ridgeGroup, { cast: false }); // the door handle
  // the ladder up the south face: two rails + rungs
  for (const s of [-1, 1]) add(tbox(0.08, 7, 0.08, 1), timberMat, s * 0.3, 5.5, 1.45, ridgeGroup, { cast: false });
  for (let i = 0; i < 9; i++) add(tbox(0.6, 0.06, 0.06, 1), timberMat, 0, 2.6 + i * 0.75, 1.45, ridgeGroup, { cast: false });
  // a woodpile + an axe stump + a crate at the tower base (foreground dressing)
  for (let i = 0; i < 5; i++) {
    const log = add(new THREE.CylinderGeometry(0.12, 0.12, 1.0, 8), woodMat, -2.5 + (i % 2) * 0.3, 2.15 + Math.floor(i / 2) * 0.25, 2.5, ridgeGroup, { cast: false });
    log.rotation.z = Math.PI / 2; log.rotation.y = 0.2 * i;
  }
  add(new THREE.CylinderGeometry(0.3, 0.35, 0.5, 10), trunkMat, 5.5, 2.25, 1.5, ridgeGroup, { cast: false }); // the axe stump — the old (2.8, 2.2) sat in the boot camera's line of sight as a black box (cast re-check f0250)
  add(tbox(0.7, 0.6, 0.7, 1), benchWoodMat, -2.8, 2.3, -1.5, ridgeGroup);
  // "APRIL 1942 · SHENANDOAH" — diegetic text element 1 of 3: a wooden signpost
  // in the foreground, visible in shot 1 only (gated in worldState). The board
  // sits low (y 3.5) at the bottom of the wide frame.
  const sign = new THREE.Group(); sign.position.set(2.5, 2, 10); ridgeGroup.add(sign);
  add(new THREE.CylinderGeometry(0.09, 0.11, 1.6, 8), darkWoodMat, 0, 0.8, 0, sign, { cast: false });
  towerBoard = wallSign('APRIL 1942 · SHENANDOAH', 2.6, 0.6, 0, 1.5, 0.15, sign);
  // the roof fire: three flame billboards + an orange glow, growing with fireK
  // (worldState). The flames sit on the roof, so the tower reads as torched.
  towerFireGroup = new THREE.Group(); towerFireGroup.position.set(0, 12.6, 0); ridgeGroup.add(towerFireGroup);
  for (const [fx, fz, fs] of [[-0.7, 0, 1.6], [0.3, 0.4, 2.0], [0.8, -0.3, 1.4]]) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(fs, fs * 1.2),
      new THREE.MeshBasicMaterial({ map: P.tex(P.fireGlow(33)), transparent: true, opacity: 0, fog: false, depthWrite: false }));
    fl.position.set(fx, 0.4, fz); fl.userData.ndSkip = true; fl.renderOrder = -1; towerFireGroup.add(fl); clouds.push(fl);
  }
  const fireGlow = new THREE.Mesh(new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,120,30', 0.9)), transparent: true, opacity: 0, fog: false, depthWrite: false }));
  fireGlow.position.set(0, 0.5, 0); fireGlow.userData.ndSkip = true; fireGlow.renderOrder = -1; towerFireGroup.add(fireGlow); clouds.push(fireGlow);
  towerFireGroup.userData.glow = fireGlow;
  // smoke rising off the roof (worldState, fireK)
  towerSmokeA = billboard(P.ashCloud(36), 3, 1.5, -0.5, 14, 0);
  towerSmokeA.material.opacity = 0;
  towerSmokeB = billboard(P.ashCloud(37), 2.5, 1.25, 0.8, 15, -0.5);
  towerSmokeB.material.opacity = 0;
  // ridge hills + distant mountains behind the tower (north)
  for (const [hx, hz, hr] of [[-25, -35, 16], [20, -40, 18], [-45, -32, 14], [45, -35, 16], [0, -50, 20]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), M.hillFar, hx, 2 - hr * 0.15, hz, ridgeGroup, { cast: false });
    h.scale.y = 0.5;
  }
  for (const [mx, mz, mr, mh] of [[-60, -90, 40, 55], [30, -110, 48, 65], [90, -95, 38, 50]]) {
    const g = new THREE.Group(); g.position.set(mx, -5, mz); ridgeGroup.add(g);
    add(new THREE.ConeGeometry(mr, mh, 7), M.mount, 0, mh / 2, 0, g, { cast: false });
    add(new THREE.ConeGeometry(mr * 0.3, mh * 0.3, 7), M.snow, 0, mh * 0.86, 0, g, { cast: false });
  }
  // pines ringing the clearing (round A lesson: foreground dressing inside the half-fov)
  pine(-6, -4, 7); pine(7, -3, 6.5); pine(-8, 4, 6); pine(8, 5, 7.5); pine(-4, 8, 5.5); pine(10, 11, 6);
  pine(-12, -8, 8); pine(12, -10, 7); pine(-14, 2, 6.5);
  for (const [bx, bz] of [[-5, 3], [6, 6], [-3, -6]]) {
    add(new THREE.SphereGeometry(0.7 + Math.abs(bx) * 0.05, 10, 8), M.bush, bx, 2.3, bz, ridgeGroup, { cast: false }).scale.y = 0.7;
  }
  add(new THREE.DodecahedronGeometry(0.45, 0), rockMat, -4.5, 2.2, 5.5, ridgeGroup, { cast: false });
  add(new THREE.DodecahedronGeometry(0.35, 0), rockMat, 4.5, 2.2, -5.5, ridgeGroup, { cast: false });
  // foreground dressing on the run path (the camera sits at z12 looking north —
  // the old foreground was empty dirt, cast test f0150). These sit just off the
  // camera axis as Roy runs east, so they sweep through the bottom of the frame.
  add(new THREE.DodecahedronGeometry(0.5, 0), rockMat, 1, 2.2, 8.5, ridgeGroup, { cast: false });
  add(new THREE.DodecahedronGeometry(0.4, 0), rockMat, 3.5, 2.2, 9, ridgeGroup, { cast: false });
  // low grass clumps on the run path (the old cone tufts read as dark spikes)
  for (const [tx, tz] of [[2, 8], [0.5, 9.5], [4.5, 8.2]]) {
    add(new THREE.SphereGeometry(0.3, 10, 8), greenMat, tx, 2.12, tz, ridgeGroup, { cast: false }).scale.y = 0.55;
  }
  // the boot smoke: a soft ash billboard rising from Roy's burned boot in shot 3
  // (the fxSmoke card drew flat grey balloons, cast test f0250). Driven in worldState.
  bootSmoke = billboard(P.ashCloud(36), 1.2, 1.4, 2.6, 2.6, 3.6);
  bootSmoke.material.opacity = 0;
}

// ---------- The mountain road + the truck (shots 4, 6, 7, 8) ----------
// Dirt road along x (12..48) at z 0, a cliff drop on the north side (the valley
// floor at y=-4, z -30..-3), pines south, storm clouds north. The 1940s pickup
// is one group, positioned per shot from worldAt (truckX/truckZ).
const roadGroup = new THREE.Group(); scene.add(roadGroup);
let truckGroup, truckWheels = [], truckDoor, truckCan, struckTree, stormBills = [];
{
  // the road: a dirt strip with a gentle S-curve (two angled segments dressing the ends)
  add(tbox(36, 0.05, 5, 4), dirtMat, 30, 2.0, 0, roadGroup, { cast: false });
  const segW = add(tbox(14, 0.05, 5, 4), dirtMat, 51, 2.0, 2.5, roadGroup, { cast: false }); segW.rotation.y = -0.4;
  const segE = add(tbox(14, 0.05, 5, 4), dirtMat, 9, 2.0, -2, roadGroup, { cast: false }); segE.rotation.y = 0.35;
  // the cliff: a stone face at z=-3 (x 10..50) dropping to the valley floor at y=-4
  add(tbox(40, 6, 1, 2), stoneMat, 30, -1, -3, roadGroup);
  // the far wall (Round G): a stone face at z=-30 (x 28..190) closing the valley's
  // north side. The valley had no north wall — the follow camera saw sky through
  // the void under the north slab, a flat pale strip under the inked far slab.
  // Starts at x=28 so it stays out of the can shot's west-looking frame.
  add(tbox(162, 6, 1, 2), stoneMat, 109, -1, -30, roadGroup);
  add(tbox(40, 0.1, 27, 4), valleyMat, 30, -4.02, -16.5, roadGroup, { cast: false }); // the valley floor
  for (const [vx, vz, vr] of [[18, -12, 6], [26, -20, 8], [38, -14, 5], [44, -22, 7], [14, -24, 6]]) {
    const h = add(new THREE.SphereGeometry(vr, 12, 8), M.hillFar, vx, -4 - vr * 0.15, vz, roadGroup, { cast: false });
    h.scale.y = 0.5;
  }
  // the far ridge (Round G): distant hills on the north slab, in the follow
  // camera's view cone. Their south slopes face the camera and read as green
  // textured landscape above the valley wall — the old horizon was the bare
  // north slab at a grazing angle, which the ink pass painted a uniform black
  // bar (verified: the #e edge render shows the band fully inked, luma ~244).
  // Kept east of x=80 so no hill intrudes into the stepout frame.
  for (const [vx, vz, vr] of [[86, -48, 16], [105, -46, 14], [128, -53, 15]]) {
    const h = add(new THREE.SphereGeometry(vr, 12, 8), M.hillFar, vx, 2 - vr * 0.15, vz, roadGroup, { cast: false });
    h.scale.y = 0.5;
  }
  // the far treeline (Round G): pines on the north slab's south edge, dark-green
  // silhouettes that break the horizon into a treeline. Built in roadGroup (not
  // pine(), which adds to world and would leak into the pond shots) and kept
  // east of x=60 so they stay out of the stepout frame.
  for (const [px, pz, ph] of [[62, -35, 8], [68, -34, 9], [74, -36, 7.5], [80, -34, 9], [86, -35, 8], [92, -34, 9.5], [98, -36, 8], [104, -34, 9], [110, -35, 7.5], [116, -34, 9], [122, -36, 8], [128, -34, 9], [134, -35, 8]]) {
    const g = new THREE.Group(); g.position.set(px, 2, pz); roadGroup.add(g);
    add(new THREE.CylinderGeometry(0.14, 0.22, ph * 0.4, 6), trunkMat, 0, ph * 0.2, 0, g);
    for (let i = 0; i < 3; i++) add(new THREE.ConeGeometry((1.5 - i * 0.35) * (ph / 6), ph * 0.32, 8), i % 2 ? pineMat : pineDarkMat, 0, ph * 0.5 + i * ph * 0.24, 0, g, { cast: false });
  }
  // the east bank (Round G, take 2): the hills + treeline fixed the horizon, but
  // the east slab in front of the far wall still showed as a ~65-row inked black
  // strip (rows 770-835, #e edge render luma ~240) — the same grazing-angle ink
  // on the flat y=2 plane. Small hills + scrub on the east slab break it into
  // green slopes and bushes. All east of x=50, so they stay out of the truck
  // (due north, ±15 deg) and stepout frames.
  for (const [vx, vz, vr] of [[52, -3, 6], [58, -10, 7], [70, -14, 6], [82, -10, 7], [95, -14, 6]]) {
    const h = add(new THREE.SphereGeometry(vr, 12, 8), M.hillFar, vx, 2 - vr * 0.15, vz, roadGroup, { cast: false });
    h.scale.y = 0.5;
  }
  for (const [bx, bz, br] of [[56, -6, 1.1], [64, -16, 0.9], [72, -5, 1.2], [78, -18, 0.9], [86, -7, 1.1], [92, -16, 0.9], [100, -6, 1.2], [110, -14, 0.9], [120, -7, 1.1], [130, -15, 0.9]]) {
    add(new THREE.SphereGeometry(br, 10, 8), M.bush, bx, 2.3, bz, roadGroup, { cast: false }).scale.y = 0.7;
  }
  for (const [rx, rz] of [[60, -8], [85, -12]]) add(new THREE.DodecahedronGeometry(0.4, 0), rockMat, rx, 2.2, rz, roadGroup, { cast: false });
  for (const [px, pz, ph] of [[16, -10, 6], [22, -16, 7], [34, -12, 6.5], [42, -18, 7], [48, -10, 5.5]]) {
    const g = new THREE.Group(); g.position.set(px, -4, pz); roadGroup.add(g);
    add(new THREE.CylinderGeometry(0.14, 0.22, ph * 0.4, 6), trunkMat, 0, ph * 0.2, 0, g);
    for (let i = 0; i < 3; i++) add(new THREE.ConeGeometry((1.5 - i * 0.35) * (ph / 6), ph * 0.32, 8), i % 2 ? pineMat : pineDarkMat, 0, ph * 0.5 + i * ph * 0.24, 0, g, { cast: false });
  }
  // guard posts + a low rail along the cliff edge (the edge the truck drifts toward)
  for (let x = 16; x <= 44; x += 4) add(tbox(0.14, 0.9, 0.14, 1), timberDarkMat, x, 2.45, -2.2, roadGroup, { cast: false });
  add(tbox(29, 0.12, 0.12, 1), timberMat, 30, 2.85, -2.2, roadGroup, { cast: false });
  // the copse at the cliff edge: the bolt hits the middle tree (f291). The tree
  // is stored so worldState can shake it after the strike.
  const copse = [[24, -2.8, 6.5], [26, -2.8, 7.5], [28, -3.2, 6]];
  for (const [tx, tz, th] of copse) {
    const g = new THREE.Group(); g.position.set(tx, 2, tz); roadGroup.add(g);
    add(new THREE.CylinderGeometry(0.14, 0.22, th * 0.4, 6), trunkMat, 0, th * 0.2, 0, g);
    const can = new THREE.Group(); can.position.set(0, th * 0.35, 0); g.add(can);
    for (let i = 0; i < 3; i++) add(new THREE.ConeGeometry((1.5 - i * 0.35) * (th / 6), th * 0.32, 8), i % 2 ? pineMat : pineDarkMat, 0, th * 0.18 + i * th * 0.24, 0, can, { cast: false });
    if (tx === 26) struckTree = can;
  }
  // pines + rocks + bushes south of the road
  pine(18, 6, 7); pine(24, 8, 6); pine(36, 7, 7.5); pine(42, 5, 6); pine(14, 5, 5.5); pine(46, 8, 6.5);
  for (const [rx, rz] of [[20, 4], [38, 6], [30, -1.5]]) add(new THREE.DodecahedronGeometry(0.4, 0), rockMat, rx, 2.2, rz, roadGroup, { cast: false });
  for (const [bx, bz] of [[16, 4], [44, 4.5], [30, 8]]) { // C7: the (33,5) bush sat 0.5m in front of the stepout camera (33,2.8,5.5) and filled the frame as a blurred green slab (f610-613)
    add(new THREE.SphereGeometry(0.7, 10, 8), M.bush, bx, 2.3, bz, roadGroup, { cast: false }).scale.y = 0.7;
  }
  // the storm front: big dark ash billboards across the northern sky (the cloud
  // the truck outruns in shot 7). They hang high so the road ahead stays clear.
  for (const [sx, sy, sz, ss] of [[5, 30, -55, 26], [25, 34, -60, 30], [45, 30, -45, 24]]) {
    const b = billboard(P.ashCloud(36 + stormBills.length), ss, ss * 0.5, sx, sy, sz);
    b.material.opacity = 0.9; stormBills.push(b);
  }
  // ---------- the 1940s pickup ----------
  // Local origin at the ground under the truck's centre; long axis along x,
  // front (+x) = hood + cab, rear (-x) = bed. The cab is built from panels with
  // the south side OPEN (no panel) and a hinged door, so shot 6 can see the
  // bench seat + the water can through the open door.
  truckGroup = new THREE.Group(); truckGroup.position.set(30, 2, 0); roadGroup.add(truckGroup);
  // wheels (spin with distance in shot 7)
  for (const [wx, wz] of [[1.25, 0.82], [1.25, -0.82], [-1.25, 0.82], [-1.25, -0.82]]) {
    const wh = add(new THREE.CylinderGeometry(0.35, 0.35, 0.18, 14), toon({ color: '#1e1e1e' }), wx, 0.35, wz, truckGroup, { cast: false });
    wh.rotation.x = Math.PI / 2; truckWheels.push(wh);
    add(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 10), steelMat, wx, 0.35, wz, truckGroup, { cast: false }).rotation.x = Math.PI / 2;
  }
  add(tbox(3.4, 0.18, 1.5, 1), truckDarkMat, 0, 0.55, 0, truckGroup); // the chassis
  // the bed (rear): floor + side walls + tailgate
  add(tbox(2.0, 0.12, 1.6, 1), truckGreenMat, -1.25, 0.72, 0, truckGroup);
  for (const s of [-1, 1]) add(tbox(2.0, 0.45, 0.08, 1), truckGreenMat, -1.25, 1.0, s * 0.8, truckGroup, { cast: false });
  add(tbox(0.08, 0.45, 1.6, 1), truckGreenMat, -2.25, 1.0, 0, truckGroup, { cast: false }); // tailgate
  // the hood (front): a rounded box + grille + headlights
  add(tbox(1.1, 0.55, 1.5, 1), truckGreenMat, 1.35, 0.95, 0, truckGroup);
  add(tbox(0.1, 0.5, 1.2, 1), steelMat, 1.92, 0.9, 0, truckGroup, { cast: false }); // grille
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.09, 10, 8), sunGlowMat, 1.9, 1.1, s * 0.55, truckGroup, { cast: false }); // headlights
  // the cab: floor, roof, back + front walls, north wall; the SOUTH side is open.
  add(tbox(1.6, 0.1, 1.7, 1), truckGreenMat, 0.2, 0.68, 0, truckGroup); // cab floor
  add(tbox(1.7, 0.08, 1.8, 1), truckGreenMat, 0.2, 1.78, 0, truckGroup, { cast: false }); // cab roof
  add(tbox(0.1, 1.1, 1.7, 1), truckGreenMat, -0.6, 1.25, 0, truckGroup); // back wall
  add(tbox(1.6, 0.1, 1.7, 1), truckGreenMat, 0.2, 1.7, -0.85, truckGroup, { cast: false }); // north wall (low, below the window line)
  add(tbox(1.6, 0.5, 0.1, 1), truckGreenMat, 0.2, 0.95, -0.85, truckGroup, { cast: false });
  // windshield (front wall, tilted back) + side windows on the north wall
  const shield = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.6), windowLightMat);
  shield.position.set(1.0, 1.45, 0); shield.rotation.y = -Math.PI / 2; shield.userData.ndSkip = true; truckGroup.add(shield);
  const nwin = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5), windowLightMat);
  nwin.position.set(0.2, 1.45, -0.86); nwin.rotation.y = Math.PI; nwin.userData.ndSkip = true; truckGroup.add(nwin);
  // the bench seat + backrest + dashboard + steering wheel inside the cab
  add(tbox(1.2, 0.12, 0.55, 1), toon({ color: '#6a4a30' }), 0.2, 0.78, 0.35, truckGroup); // bench seat
  add(tbox(1.2, 0.55, 0.1, 1), toon({ color: '#6a4a30' }), 0.2, 1.05, 0.62, truckGroup, { cast: false }); // backrest
  add(tbox(0.25, 0.25, 1.5, 1), darkWoodMat, 0.85, 1.05, 0, truckGroup, { cast: false }); // dashboard
  const wheel = add(new THREE.TorusGeometry(0.22, 0.035, 8, 16), darkWoodMat, 0.7, 1.3, 0.35, truckGroup, { cast: false });
  wheel.rotation.set(0.5, 0, 0.3);
  // the driver's door: hinged at its front edge (x 1.0, z 0.85), swings open 70°
  truckDoor = new THREE.Group(); truckDoor.position.set(1.0, 0.7, 0.85); truckGroup.add(truckDoor);
  add(tbox(1.6, 1.05, 0.06, 1), truckGreenMat, -0.8, 0.55, 0, truckDoor, { cast: false });
  const dwin = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.45), windowLightMat);
  dwin.position.set(-0.8, 0.75, 0.04); dwin.userData.ndSkip = true; truckDoor.add(dwin);
  // the water can: a galvanised cylinder + handle, sitting on the bench seat
  // (worldState settles it onto the seat on "can", f446-461). It is a child of
  // the truck so it rides along in shot 7.
  truckCan = new THREE.Group(); truckCan.position.set(0.3, 0.84, 0.35); truckGroup.add(truckCan);
  add(new THREE.CylinderGeometry(0.12, 0.13, 0.30, 12), canMat, 0, 0.15, 0, truckCan); // B5: was 0.22m tall, unreadable at medium distance
  add(new THREE.TorusGeometry(0.09, 0.02, 6, 12), ironMat, 0, 0.32, 0, truckCan, { cast: false }).rotation.x = 0;
  // a crate + a spare tyre in the bed (dressing)
  add(tbox(0.6, 0.5, 0.6, 1), benchWoodMat, -1.6, 1.05, 0.3, truckGroup);
  const spare = add(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 14), toon({ color: '#1e1e1e' }), -0.9, 0.95, -0.4, truckGroup, { cast: false });
  spare.rotation.x = Math.PI / 2;
  // "1973" — diegetic text element 2 of 3: a wooden roadside signpost east of
  // the truck, visible in shot 8 only (gated in worldState)
  const sign73 = new THREE.Group(); sign73.position.set(35, 2, 1.5); roadGroup.add(sign73); // at the roadside where Roy steps out — the old (36.3, 2.1) was 27 deg off the stepout camera axis, out of frame
  add(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 8), darkWoodMat, 0, 1.2, 0, sign73, { cast: false });
  wallSign('1973', 1.0, 0.35, 0, 2.6, 0.15, sign73);
  roadGroup.userData.sign73 = sign73;
}

// ---------- The ranger station interior (shot 5) ----------
// Room x 55..65, z -4..4, floor y=2, ceiling y=6.5, open to the south (camera side).
const stationGroup = new THREE.Group(); scene.add(stationGroup);
let stationLanternGlow;
{
  add(tbox(10, 0.1, 10, 2), woodFloorMat, 60, 1.96, 0, stationGroup, { cast: false }); // floor runs south to z=5, under the camera
  add(tbox(10, 4.5, 0.4, 2), plasterMat, 60, 4.25, -4, stationGroup);          // north wall
  add(tbox(0.4, 4.5, 8, 2), plasterMat, 65, 4.25, 0, stationGroup);         // east wall
  add(tbox(0.4, 4.5, 8, 2), plasterMat, 55, 4.25, 0, stationGroup);         // west wall
  add(tbox(10, 0.15, 8, 2), M.plank, 60, 6.5, 0, stationGroup, { cast: false }); // ceiling
  for (const bz of [-2, 0, 2]) add(tbox(10, 0.3, 0.4, 1), M.beamDark, 60, 6.3, bz, stationGroup, { cast: false }); // ceiling beams (no shadow: the dir light throws a beam shadow as a black band across the north wall, cast test f0390)
  // the desk against the north wall: top + legs + papers + inkwell + lantern
  add(tbox(2.4, 0.1, 1.0, 1), benchWoodMat, 58, 2.85, -3.2, stationGroup);
  for (const [lx, lz] of [[-1.1, -0.4], [1.1, -0.4], [-1.1, 0.4], [1.1, 0.4]])
    add(tbox(0.09, 0.85, 0.09, 1), darkWoodMat, 58 + lx, 2.42, -3.2 + lz, stationGroup, { cast: false });
  for (let i = 0; i < 3; i++) {
    const pg = add(new THREE.PlaneGeometry(0.5, 0.65), paperMat, 57.5 + i * 0.45, 2.92, -3.1 + (i % 2) * 0.25, stationGroup, { cast: false });
    pg.rotation.x = -Math.PI / 2; pg.rotation.z = (i - 1) * 0.25;
  }
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.09, 8), ironMat, 58.9, 2.95, -3.4, stationGroup, { cast: false }); // inkwell
  add(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 8), ironMat, 59.2, 3.05, -3.5, stationGroup, { cast: false }); // the desk lantern
  stationLanternGlow = billboard(P.radial('255,200,110', 0.9), 0.6, 0.8, 59.2, 3.3, -3.5);
  // the park map on the north wall above the desk (a painted map texture), with a
  // red X marking the tower. Small (1.6x1.1) and left, over the desk — the old
  // 2.2x1.5 at the centre competed with Roy (cast test f0390).
  const map = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1),
    new THREE.MeshBasicMaterial({ map: P.tex(P.mapGround(65)), transparent: false, fog: true }));
  map.position.set(58, 4.6, -3.78); map.userData.ndSkip = true; stationGroup.add(map);
  const mapX1 = add(tbox(0.22, 0.03, 0.01, 1), redMat, 58.4, 4.75, -3.76, stationGroup, { cast: false });
  mapX1.rotation.z = Math.PI / 4;
  const mapX2 = add(tbox(0.22, 0.03, 0.01, 1), redMat, 58.4, 4.75, -3.76, stationGroup, { cast: false });
  mapX2.rotation.z = -Math.PI / 4;
  // a framed picture on the north wall right of Roy (the right half of the wall
  // was bare in the station shot, f0360/f0390)
  add(tbox(1.0, 0.8, 0.04, 1), darkWoodMat, 62, 4.6, -3.78, stationGroup, { cast: false });
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.68),
    new THREE.MeshBasicMaterial({ map: P.tex(P.mapGround(67)), transparent: false, fog: true }));
  pic.position.set(62, 4.6, -3.75); pic.userData.ndSkip = true; stationGroup.add(pic);
  // the chair pulled out from the desk
  add(tbox(0.5, 0.08, 0.5, 1), darkWoodMat, 58, 2.45, -1.8, stationGroup, { cast: false });
  add(tbox(0.5, 0.55, 0.06, 1), darkWoodMat, 58, 2.75, -2.08, stationGroup, { cast: false });
  for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]])
    add(tbox(0.05, 0.45, 0.05, 1), darkWoodMat, 58 + lx, 2.22, -1.8 + lz, stationGroup, { cast: false });
  // the stove on the east wall: black iron box + a stovepipe to the ceiling
  add(tbox(0.9, 1.0, 0.9, 1), toon({ color: '#2a2a2a' }), 64.3, 2.5, -2, stationGroup);
  add(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 8), ironMat, 64.3, 4.6, -2, stationGroup, { cast: false });
  add(tbox(0.5, 0.1, 0.5, 1), ironMat, 64.3, 3.05, -2, stationGroup, { cast: false });
  // a window on the west wall with daylight + a coat rack + a hanging jacket
  const swin = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), windowLightMat);
  swin.position.set(55.22, 4.2, 0); swin.rotation.y = Math.PI / 2; swin.userData.ndSkip = true; stationGroup.add(swin);
  add(tbox(0.06, 1.6, 0.06, 1), darkWoodMat, 55.24, 4.2, 0, stationGroup, { cast: false });
  add(tbox(0.06, 0.06, 1.2, 1), darkWoodMat, 55.24, 4.2, 0, stationGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.05, 0.06, 1.8, 8), darkWoodMat, 56, 2.9, -3.5, stationGroup, { cast: false }); // coat rack pole
  for (const s of [-1, 1]) add(tbox(0.3, 0.05, 0.05, 1), darkWoodMat, 56 + s * 0.15, 3.7, -3.5, stationGroup, { cast: false });
  add(tbox(0.7, 1.0, 0.08, 1), toon({ color: '#5a6a3a' }), 56, 3.3, -3.45, stationGroup, { cast: false }); // a spare ranger jacket hanging
  // the water can on the floor by the door (foreshadowing shot 6)
  add(new THREE.CylinderGeometry(0.12, 0.13, 0.28, 12), canMat, 62.5, 2.16, 1.5, stationGroup);
  add(new THREE.TorusGeometry(0.09, 0.02, 6, 12), ironMat, 62.5, 2.32, 1.5, stationGroup, { cast: false });
  // a bookshelf on the east wall + a rug + a bucket
  add(tbox(0.35, 2.0, 1.6, 1), benchWoodMat, 64.7, 3.0, 1.5, stationGroup);
  for (const by of [2.6, 3.2, 3.8]) for (let i = 0; i < 4; i++)
    add(tbox(0.12, 0.35, 0.18, 1), [redMat, blueMat, greenMat, hayMat][i], 64.65, by, 1.0 + i * 0.35, stationGroup, { cast: false });
  add(tbox(2.2, 0.03, 1.4, 1), redMat, 60, 2.03, 1.5, stationGroup, { cast: false }); // the rug
  add(new THREE.CylinderGeometry(0.18, 0.14, 0.35, 10), woodMat, 63.5, 2.18, -3.2, stationGroup, { cast: false }); // a bucket
}

// ---------- The freshwater pool (shots 9, 11, 12) ----------
// A calm pool in a grassy clearing: water disc, dirt bank, reeds, rocks, pines,
// hills behind. Roy fishes at the south edge; the bear comes to the east edge.
// The SAME pond for all three shots (build note: shots 11-12 must read as shot 9's pond).
const pondGroup = new THREE.Group(); scene.add(pondGroup);
let rodGroup, rodTip, troutMesh, shoeMesh;
{
  add(new THREE.CircleGeometry(5.5, 24), dirtMat, 90, 2.02, 0, pondGroup, { cast: false }).rotation.x = -Math.PI / 2; // the dirt bank around the pool
  const pool = new THREE.Mesh(new THREE.CircleGeometry(4, 24), poolMat);
  pool.rotation.x = -Math.PI / 2; pool.position.set(90, 2.05, 0); pool.userData.nd = waterNd; pondGroup.add(pool);
  // reeds at the pool's edge + rocks on the bank
  for (const [rx, rz] of [[86, -3], [87, -3.5], [94, -3], [95, -2.5], [85.5, 2], [95, 3]]) {
    for (let i = 0; i < 4; i++) {
      const reed = add(new THREE.ConeGeometry(0.05, 0.85 + (i % 3) * 0.15, 5), reedMat, rx + (i % 2) * 0.3 + (i * 0.37 % 1) * 0.2, 2.42, rz + Math.floor(i / 2) * 0.3 + (i * 0.53 % 1) * 0.2, pondGroup, { cast: false }); // scattered + tilted so they read as reeds, not a fence of stakes (cast re-check f0930)
      reed.rotation.z = (i - 1.5) * 0.12;
      reed.rotation.z = (i - 1.5) * 0.12;
    }
  }
  for (const [rx, rz, rs] of [[85, 4.5, 0.5], [95.5, 4, 0.4], [84.5, -2, 0.35], [96, -1, 0.45], [91.5, 7.5, 0.35]]) {
    add(new THREE.DodecahedronGeometry(rs, 0), rockMat, rx, 2.2, rz, pondGroup, { cast: false });
  }
  // low grass clumps at the pond's south edge — foreground dressing for the bear
  // and branch cameras (the old cone tufts read as dark spikes)
  for (const [tx, tz] of [[90.8, 7.8], [92.2, 7.8]]) {
    add(new THREE.SphereGeometry(0.3, 10, 8), greenMat, tx, 2.12, tz, pondGroup, { cast: false }).scale.y = 0.55;
  }
  // pines ringing the clearing + hills behind (north)
  pine(82, -6, 7); pine(88, -8, 8); pine(96, -7, 6.5); pine(100, -3, 7); pine(84, 7, 6); pine(98, 8, 7.5); pine(102, 4, 6);
  for (const [hx, hz, hr] of [[80, -25, 16], [95, -30, 18], [110, -22, 14]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), M.hillFar, hx, 2 - hr * 0.15, hz, pondGroup, { cast: false });
    h.scale.y = 0.5;
  }
  for (const [bx, bz] of [[86, 6], [94, 6.5], [99, -1]]) {
    add(new THREE.SphereGeometry(0.7, 10, 8), M.bush, bx, 2.3, bz, pondGroup, { cast: false }).scale.y = 0.7;
  }
  // the fishing rod: pivoted at Roy's hands (90, 2.95, 4.2), a single cylinder
  // from the pivot to the tip at local (0, 2.06, -2.95) — north-up at 35 deg,
  // yawed 0.6 rad east so it reads long from the south cameras (a rod pointing
  // straight north foreshortens to a stub). The old rod had the high end south
  // (near Roy) and the tip group floating 1.5 m above the rod's north end, so
  // the rod passed behind Roy's head and the line hung from thin air
  // (cast re-check f0860). worldState bends it (rodK) and drops it flat in shot 12.
  rodGroup = new THREE.Group(); rodGroup.position.set(90, 2.95, 4.2); rodGroup.rotation.y = -0.6; pondGroup.add(rodGroup);
  const rod = add(new THREE.CylinderGeometry(0.02, 0.035, 3.6, 6), darkWoodMat, 0, 1.03, -1.47, rodGroup, { cast: false });
  rod.rotation.x = -0.96; // the axis points north-up at 35 deg (from the pivot to the tip)
  rodTip = new THREE.Group(); rodTip.position.set(0, 2.06, -2.95); rodGroup.add(rodTip);
  add(new THREE.CylinderGeometry(0.008, 0.008, 3.0, 4), toon({ color: '#e8e8e8' }), 0, -1.5, 0, rodTip, { cast: false }); // the line down to the water (the tip is at y5.01, the water at y2.05)
  // the dropped rod: lying flat on the bank in shot 12 (Roy has let go of it to
  // grab the branch). A separate mesh — the upright rod is hidden in shot 12.
  const rodFlatMesh = add(new THREE.CylinderGeometry(0.02, 0.035, 3.2, 6), darkWoodMat, 94, 2.08, 5, pondGroup, { cast: false });
  rodFlatMesh.rotation.z = Math.PI / 2; rodFlatMesh.rotation.y = 1.2; // lying east-west on the bank, east of Roy — the old (91, 3.5) lay end-on to the camera and read as an axe (cast test f0930)
  pondGroup.userData.rodFlat = rodFlatMesh;
  // the trout: a small silver fish on the line (worldState moves it: jumping in
  // shot 9, hauled to the bear's mouth in shot 11, flopping on the bank in shot 12)
  troutMesh = new THREE.Group(); troutMesh.position.set(90, 2.15, 0.9); pondGroup.add(troutMesh);
  const tbody = add(new THREE.ConeGeometry(0.09, 0.42, 8), troutMat, 0, 0, 0, troutMesh, { cast: false });
  tbody.rotation.z = -Math.PI / 2;
  const ttail = add(new THREE.ConeGeometry(0.09, 0.16, 4), troutMat, -0.26, 0, 0, troutMesh, { cast: false });
  ttail.rotation.z = Math.PI / 2;
  // the shoe that flies off Roy's foot on the strike (shot 8) — it lives in the
  // pond group only because it needs a scene-level ref; worldState gates it to shot 8.
  shoeMesh = new THREE.Group(); shoeMesh.position.set(34, 2.15, 1.6); scene.add(shoeMesh);
  add(tbox(0.28, 0.1, 0.13, 1), darkWoodMat, 0, 0, 0, shoeMesh, { cast: false });
  add(tbox(0.28, 0.04, 0.14, 1), toon({ color: '#1e1e1e' }), 0, -0.06, 0, shoeMesh, { cast: false }); // the sole
  shoeMesh.visible = false;
}

// ---------- The record book (shot 10) ----------
// A desk top with the open record book: the page vertical facing the camera, a
// pencil, the water can beside the desk. Seven tally marks (3D strokes) appear
// one by one on the page (worldState, tallyN).
const bookGroup = new THREE.Group(); scene.add(bookGroup);
let tallyMeshes = [];
{
  add(tbox(4, 0.15, 2.4, 1), benchWoodMat, 120, 2.9, 0, bookGroup); // the desk top
  for (const [lx, lz] of [[-1.8, -1], [1.8, -1], [-1.8, 1], [1.8, 1]])
    add(tbox(0.12, 0.9, 0.12, 1), darkWoodMat, 120 + lx, 2.45, lz, bookGroup, { cast: false });
  // the book: a dark leather cover behind the page, the page itself facing south
  add(tbox(2.8, 2.1, 0.08, 1), toon({ color: '#3a2a1e' }), 120, 4.0, -1.06, bookGroup, { cast: false });
  const page = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.95),
    new THREE.MeshBasicMaterial({ map: P.tex(recordPage()), transparent: false, fog: true }));
  page.position.set(120, 4.0, -1.0); page.userData.ndSkip = true; bookGroup.add(page);
  // the seven tally marks: thin dark strokes on the page, in the tally column
  // (canvas x 100-400, y 200-500 -> plane x 118.95-119.72, y 4.74-3.73).
  // The 5th is diagonal (classic tally bundle).
  for (let i = 0; i < 7; i++) {
    const tm = add(tbox(0.03, 0.5, 0.01, 1), toon({ color: '#2b2118' }), 119.05 + i * 0.11, 4.2, -0.98, bookGroup, { cast: false });
    if (i === 4) tm.rotation.z = 0.5;
    tm.visible = false; tallyMeshes.push(tm);
  }
  // the pencil on the desk + the water can beside the desk + a small lantern
  const pencil = add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), hayMat, 121.5, 3.0, 0.5, bookGroup, { cast: false });
  pencil.rotation.z = Math.PI / 2; pencil.rotation.y = 0.4;
  add(new THREE.CylinderGeometry(0.12, 0.13, 0.28, 12), canMat, 118.3, 3.12, 0.4, bookGroup);
  add(new THREE.TorusGeometry(0.09, 0.02, 6, 12), ironMat, 118.3, 3.28, 0.4, bookGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 8), ironMat, 121.8, 3.12, -0.6, bookGroup, { cast: false });
  const bookGlow = billboard(P.radial('255,200,110', 0.9), 0.5, 0.7, 121.8, 3.3, -0.6);
  bookGlow.material.opacity = 0.8;
  bookGroup.userData.glow = bookGlow;
}

// ---------- the lightning bolt (shared, scene-level) ----------
// One jagged bolt billboard + a glow behind it, moved per strike by worldState
// (worldAt boltPos/boltS). Only visible during the strike windows.
let boltMesh, boltGlow;
{
  boltMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.2),
    new THREE.MeshBasicMaterial({ map: P.tex(boltCanvas()), transparent: true, opacity: 0, fog: false, depthWrite: false }));
  boltMesh.position.set(0, 12, 0); boltMesh.userData.ndSkip = true; boltMesh.renderOrder = -1; scene.add(boltMesh); clouds.push(boltMesh);
  boltGlow = new THREE.Mesh(new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,240,180', 0.9)), transparent: true, opacity: 0, fog: false, depthWrite: false }));
  boltGlow.position.set(0, 12, 0); boltGlow.userData.ndSkip = true; boltGlow.renderOrder = -1; scene.add(boltGlow); clouds.push(boltGlow);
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
  ridgeGroup.visible = ['tower', 'run', 'boot'].includes(S.id);
  roadGroup.visible = ['truck', 'can', 'follow', 'stepout'].includes(S.id);
  stationGroup.visible = S.id === 'station';
  pondGroup.visible = ['pond', 'bear', 'branch'].includes(S.id);
  bookGroup.visible = S.id === 'book';
  // diegetic text: "APRIL 1942 · SHENANDOAH" in shot 1, "1973" in shot 8,
  // the Guinness line is painted on the record-book page (shot 10) — one per frame, never more
  towerBoard.visible = S.id === 'tower';
  roadGroup.userData.sign73.visible = S.id === 'stepout';
  // the tower roof fire: flames + glow + smoke grow with fireK (f94-130, shots 1-2)
  const fk = S.fireK;
  towerFireGroup.visible = fk > 0;
  for (const fl of towerFireGroup.children) {
    if (fl === towerFireGroup.userData.glow) { fl.material.opacity = 0.5 * fk; continue; }
    fl.material.opacity = 0.9 * fk;
    const s = 0.7 + 0.3 * fk + 0.08 * Math.sin(f * 0.9 + fl.position.x * 5);
    fl.scale.set(s, s * (1 + 0.1 * Math.sin(f * 1.3)), 1);
  }
  towerSmokeA.visible = towerSmokeB.visible = fk > 0;
  towerSmokeA.material.opacity = 0.55 * fk;
  towerSmokeB.material.opacity = 0.5 * fk;
  towerSmokeA.position.y = 14 + ((f % 90) / 90) * 3;
  towerSmokeB.position.y = 15 + (((f + 45) % 90) / 90) * 3;
  // the lightning bolt: visible during each strike window, positioned + scaled per shot
  boltMesh.visible = boltGlow.visible = S.boltOn;
  if (S.boltOn) {
    boltMesh.position.set(S.boltPos[0], S.boltPos[1], S.boltPos[2]);
    boltMesh.scale.setScalar(S.boltS);
    boltMesh.material.opacity = 0.95;
    boltGlow.position.set(S.boltPos[0], S.boltPos[1], S.boltPos[2]);
    boltGlow.material.opacity = 0.6;
  }
  // the truck: position + wheels (spin with distance in shot 7) + door (open in shots 6 + 8)
  truckGroup.position.set(S.tX, 2, S.tZ);
  for (const w of truckWheels) w.rotation.y = S.wheelK;
  truckDoor.rotation.y = 1.2 * S.doorK;
  // the water can settles onto the bench seat on "can" (f446-461)
  truckCan.position.set(0.55 - 0.25 * S.canK, 0.85 - 0.01 * S.canK, 1.35 - 1.0 * S.canK); // B6: hand y 1.05->0.85 — the can covered Roy's mouth; now at his waist/hand, level with the seat
  // the storm front churns (shot 7): slow scale breathing
  for (const b of stormBills) b.scale.setScalar(1 + 0.05 * S.cloudK);
  // the struck tree shakes after the bolt (shot 4)
  if (struckTree) struckTree.rotation.z = f >= 291 ? 0.08 * Math.sin(f * 1.2) * Math.max(0, 1 - (f - 291) / 60) : 0;
  // the station lantern flickers (shot 5); the book lantern glows (shot 10)
  stationLanternGlow.material.opacity = S.id === 'station' ? 0.35 + 0.6 * S.lanternK : 0;
  stationLanternGlow.scale.setScalar(0.65 + S.lanternK * 0.55);
  bookGroup.userData.glow.material.opacity = S.id === 'book' ? 0.8 : 0;
  // the fishing rod: bends when the trout bites (rodK), dropped flat in shot 12
  rodGroup.visible = S.id === 'pond' || S.id === 'bear';
  rodGroup.rotation.x = -S.rodK * 0.18;
  pondGroup.userData.rodFlat.visible = S.id === 'branch';
  // the boot smoke: a soft ash wisp rising from the burned boot (shot 3 only).
  // It rises and fades on a 60-frame cycle, never a static blob.
  bootSmoke.visible = S.id === 'boot';
  if (S.id === 'boot') {
    const bk = ((f - 214) % 60) / 60;
    bootSmoke.position.set(2.6 + Math.sin(f * 0.2) * 0.1, 2.15 + bk * 0.25, 3.6); // rises from the boot (y2.15) to y2.4, inside the close-up frame
    bootSmoke.material.opacity = 0.55 * (1 - bk * 0.7);
    bootSmoke.scale.set(0.25, 0.25, 1); // a wisp, not a cloud — the 0.4 scale filled the close-up frame
  } else bootSmoke.material.opacity = 0;
  // the trout: jumping at the line end (shot 9 — the line hangs at z-0.1),
  // hauled to the bear's mouth (shot 11), flopping on the bank (shot 12)
  troutMesh.visible = ['pond', 'bear', 'branch'].includes(S.id);
  if (S.id === 'pond') {
    troutMesh.position.set(91.7, 2.15 + S.troutJump * 0.5, 1.8); // at the line end (the rod tip, yawed east, is at (91.67, 5.01, 1.77))
    troutMesh.rotation.z = -Math.PI / 2 + Math.sin(f * 0.8) * 0.2 * S.troutJump;
  } else if (S.id === 'bear') {
    const mx = lerp(91.7, 93.8, S.troutK), my = lerp(2.15, 3.0, S.troutK), mz = lerp(1.8, 1.8, S.troutK);
    troutMesh.position.set(mx, my, mz);
    troutMesh.rotation.z = -Math.PI / 2 + S.troutK * 0.6;
  } else if (S.id === 'branch') {
    troutMesh.position.set(92, 2.12 + Math.abs(Math.sin(f * 0.8)) * 0.06, 4.3); // on the dirt bank (4.7 m from the pool centre) — the old (91, 3.8) was inside the r4 pool disc (cast re-check f0930)
    troutMesh.rotation.z = -Math.PI / 2 + Math.sin(f * 0.8) * 0.5;
  }
  // the shoe flies off Roy's foot on the strike (shot 8): a parabola + spin, f613-648
  shoeMesh.visible = S.id === 'stepout' && f >= 613;
  if (shoeMesh.visible) {
    const t = S.shoeK;
    shoeMesh.position.set(lerp(34, 37, t), 2.15 + 4 * 1.2 * t * (1 - t), lerp(1.6, 2.8, t));
    shoeMesh.rotation.z = t * 8; shoeMesh.rotation.y = t * 3;
  }
  // the tally marks appear one by one on the record-book page (shot 10)
  for (let i = 0; i < tallyMeshes.length; i++) tallyMeshes[i].visible = S.id === 'book' && i < S.tallyN;
  // the pine canopies sway (a slow breeze)
  for (let i = 0; i < pineCanopies.length; i++) pineCanopies[i].rotation.z = S.swayK * 0.03;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a
  // still image. In the storm shots they dim to dark silhouettes.
  const outdoor = ['tower', 'run', 'boot', 'truck', 'follow', 'stepout', 'pond', 'bear', 'branch'].includes(S.id);
  const stormy = ['tower', 'run', 'boot', 'truck', 'follow', 'stepout'].includes(S.id);
  for (const [ci, c] of clouds.entries()) {
    // only the true drifting clouds are driven here; plumes, glows, wisps, fire
    // flames and ash billboards are scene-level too but are handled above
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    c.material.opacity = stormy ? 0.25 : 0.9; // storm clouds are faint — the old 0.35 read as a grey smudge (cast test f0150)
    c.material.color.set(stormy ? '#5a5a68' : '#ffffff');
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
