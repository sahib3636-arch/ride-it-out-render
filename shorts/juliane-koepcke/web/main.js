import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt, boatPos } from './story.js';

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
const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = -5; water.visible = false; // hidden — the creek/river use their own flat toon planes
water.userData.nd = waterNd; water.receiveShadow = false; scene.add(water);

// ---------- materials for this short ----------
const jungleFloorMat = texM(P.jungleFloor(81), 12, 12);
const canopyTopMat = texM(P.canopyTop(82), 4, 4);
const grassMat = texM(P.grass(6), 40, 40);
const dirtMat = texM(P.dirt(7), 6, 30);
const stoneMat = texM(P.stone(4), 1, 1);
const woodFloorMat = texM(P.planks(1), 4, 2);
const benchWoodMat = texM(P.planks(11), 1, 1);
const plankMat = texM(P.planks(1), 1, 6);
const timberMat = texM(P.beam(2), 1, 2);
const timberDarkMat = texM(P.beam(3, [28, 36, 30]), 1, 2);
const thatchMat = texM(P.thatch(64), 2, 2);
const plasterMat = texM(P.plaster(8), 1, 1);
const darkWoodMat = toon({ color: '#4a3524' });
const woodMat = toon({ color: '#7a5434' });
const ironMat = toon({ color: '#5c5a57' });
const brassMat = toon({ color: '#b08a4a' });
const redMat = toon({ color: '#6a2a2a' });
const creamMat = toon({ color: '#e8dcc0' });
const leafMat = toon({ color: '#7a8a3a' });
const greenMat = toon({ color: '#4a7a3a' });
const trunkMat = toon({ color: '#7a5238' });
const trunkDarkMat = toon({ color: '#3a2a1e' });
// giant-tree trunks: unlit flat brown (round C) — the toon trunkDarkMat goes
// near-black under the giant canopy's own shadow, reading as a black monolith
const giantTrunkMat = new THREE.MeshBasicMaterial({ color: '#5a4030' });
const canopyMat = toon({ color: '#3f6b2e' });
const canopyMat2 = toon({ color: '#4a7a32' });
const canopyMat3 = toon({ color: '#2e5226' });
const canopyDarkMat = toon({ color: '#24401c' });
const bushMat = toon({ color: '#4a7a32' });
const fernMat = toon({ color: '#3a6a2a' });
const vineMat = toon({ color: '#5a7a3a' });
const rockMat = toon({ color: '#7a7a72' });
const creekWaterMat = toon({ color: '#2e7a9a' });
const riverWaterMat = toon({ color: '#2a7a9a' });
const foamMat = toon({ color: '#e8f4f8' });
const paperMat = toon({ color: '#f2ead8' });
const seatMat = toon({ color: '#7a8aaa' });
const seatDarkMat = toon({ color: '#3a4a6a' });
const planeWhiteMat = toon({ color: '#e8e8e4' });
const planeBlueMat = toon({ color: '#2e4a7a' });
const planeDarkMat = toon({ color: '#2a2a30' });
// prop blades: unlit pale grey (Round E — the dark toon blades vanished against the
// night sky in the storm shot, so the props never read)
const propBladeMat = new THREE.MeshBasicMaterial({ color: '#d8dce4', fog: true });
const windowMat = toon({ color: '#1a2238' });
const nightSkyMat = toon({ color: '#0a1024' });
const carpetMat = toon({ color: '#e8e0c8' });
const ropeMat = toon({ color: '#c9b078' });
const fuelRedMat = toon({ color: '#a82828' });
const sandalMat = toon({ color: '#6a4a2a' });
const farGroundMat = toon({ color: '#2e4a22' });
const hillMat = toon({ color: '#2a4420' });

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
  // three NEAR clouds (low, over the jungle) so the sky is not a blank gradient
  for (const [cx, cy, cz, cs] of [[-20, 60, -90, 40], [40, 65, -100, 35], [90, 70, -80, 38]]) {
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
  m.position.set(px, py, pz); parent.add(m); return m;
};
// a sky title: white bold text on transparent (no plaque) — the shot-1 date card
const skyTitle = (text) => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 256);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(200,220,255,.9)'; g.shadowBlur = 18;
  let fs = 120;
  g.font = `bold ${fs}px DejaVu Sans, sans-serif`;
  while (g.measureText(text).width > 980 && fs > 20) { fs -= 4; g.font = `bold ${fs}px DejaVu Sans, sans-serif`; }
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
// a thin cylinder between two points (ropes, poles, vines) — parent-local coordinates
const strut = (p1, p2, r, mat, parent) => {
  const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
  const d = b.clone().sub(a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  m.castShadow = false; parent.add(m); return m;
};
// a rainforest tree: straight trunk + three stacked canopy spheres. The canopy
// group is returned so worldState can sway it.
const canopyGroups = [];
const jungleTree = (x, z, h = 9, s = 1, parent = scene, baseY = DECK) => {
  const g = new THREE.Group(); g.position.set(x, baseY, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, h * 0.45, 7), trunkMat, 0, h * 0.22, 0, g);
  const canopy = new THREE.Group(); canopy.position.set(0, h * 0.42, 0); g.add(canopy);
  const mats = [canopyMat, canopyMat2, canopyMat3];
  for (let i = 0; i < 3; i++) {
    const r = (1.7 - i * 0.35) * s * (h / 9);
    add(new THREE.SphereGeometry(r, 10, 8), mats[i % 3], (i % 2 ? 0.5 : -0.4) * s, h * 0.14 + i * h * 0.17, (i % 2 ? -0.3 : 0.4) * s, canopy, { cast: false });
  }
  canopyGroups.push(canopy); return g;
};
// a giant emergent tree for the scientist's clearing (shot 12): trunk + high canopy
const giantTree = (x, z, parent = scene) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.9, 1.4, 14, 8), giantTrunkMat, 0, 7, 0, g);
  // buttress roots flaring at the base
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const root = add(tbox(2.6, 1.6, 0.4, 1), giantTrunkMat, Math.cos(a) * 1.2, 0.8, Math.sin(a) * 1.2, g, { cast: false });
    root.rotation.y = -a;
  }
  const canopy = new THREE.Group(); canopy.position.set(0, 13, 0); g.add(canopy);
  add(new THREE.SphereGeometry(5.5, 12, 9), canopyMat, 0, 2.5, 0, canopy, { cast: false });
  add(new THREE.SphereGeometry(4.2, 12, 9), canopyMat2, 2.5, 4, 1, canopy, { cast: false });
  add(new THREE.SphereGeometry(3.6, 12, 9), canopyMat3, -2.5, 4.5, -1, canopy, { cast: false });
  canopyGroups.push(canopy); return g;
};

// ---------- The jungle (shots 3-12) ----------
// Ground x -50..50, z -35..35, leaf-litter floor; a far dark-green ground plane
// beyond it so the horizon reads as forest, not void; hills closing the horizon.
// Exclusion zones for tree placement: the creek corridor (z 4..8), the river
// (z -20..-30), the hut clearing (x 14..22, z -16..-10), the forest-floor station
// (x -4..3, z -2..3), the canoe camera lane (z -36..-32), the scientist clearing
// (x -24..-16, z -24..-16, giant trees instead).
const jungleGroup = new THREE.Group(); scene.add(jungleGroup);
let canopyCarpet, creekWater, riverWater, hutGroup, dateBoard, hutBoard, sciBoard, ftable;
let signHutGroup, signSciGroup, bubbleBill, sandalMesh, fuelCan, pourStream, maggotDots = [];
let rippleRings = [], foamBills = [], rainBills = [], speedBills = [], flashBills = [];
{
  // the jungle floor: leaf litter, 100 x 70 m
  add(tbox(100, 0.2, 70, 4), jungleFloorMat, 0, 1.95, 0, jungleGroup, { cast: false });
  // far ground beyond the jungle floor (dark green, reads as endless forest)
  const far = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), farGroundMat);
  far.rotation.x = -Math.PI / 2; far.position.set(0, 1.9, 0); far.receiveShadow = false; jungleGroup.add(far);
  // hills closing the northern + eastern horizon — far + flat (round B: the near
  // 52 m domes read as smooth walls at the horizon). Round E: the nearest hill's
  // dome still read as a floating ring/racetrack over the canopy in the aerial
  // shots, so the hills are pushed much farther out, flattened further, and the
  // biggest one gets trees on its crest to break the smooth outline.
  for (const [hx, hz, hr] of [[-55, -105, 26], [10, -115, 30], [65, -95, 24], [-75, -70, 22]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), hillMat, hx, 2 - hr * 0.12, hz, jungleGroup, { cast: false });
    h.scale.y = 0.22;
  }
  // trees on the biggest hill's crest (surface y at the crest ~5.0)
  jungleTree(10, -115, 11, 1.2, jungleGroup, 5.0);
  jungleTree(4, -110, 10, 1.1, jungleGroup, 4.8);
  jungleTree(16, -112, 10, 1.0, jungleGroup, 4.8);
  // the canopy carpet: an undulating dark-green plane at y 9, gated to the aerial
  // shots (1, 3, 5) in worldState — from above it reads as unbroken canopy; from
  // the ground it would read as a green ceiling, so ground shots hide it.
  // Round B: a toon material (lit — dark at night, green by day) instead of an
  // unlit basic material that stayed bright green in the storm.
  canopyCarpet = new THREE.Mesh(new THREE.PlaneGeometry(95, 72), canopyTopMat);
  canopyCarpet.rotation.x = -Math.PI / 2; canopyCarpet.position.set(0, 9, 0); canopyCarpet.userData.ndSkip = true; jungleGroup.add(canopyCarpet);
  // trees: ~45 rainforest trees, deterministic placement with exclusion zones
  const r = P.rng(91);
  const clear = (x, z) => {
    if (z > 3.5 && z < 8.5 && x > -26 && x < 26) return false; // the creek corridor
    if (z > -31 && z < -19) return false; // the river
    if (x > 13 && x < 23 && z > -17 && z < -9) return false; // the hut clearing
    if (x > -4.5 && x < 3.5 && z > -2.5 && z < 3.5) return false; // the forest-floor station
    if (z > -37 && z < -31) return false; // the canoe camera lane
    if (x > -25 && x < -15 && z > -25 && z < -15) return false; // the scientist clearing
    if (Math.hypot(x - 18, z + 14) < 6) return false; // around the hut
    return true;
  };
  let placed = 0, tries = 0;
  while (placed < 45 && tries < 400) {
    tries++;
    const x = -48 + r() * 96, z = -34 + r() * 68;
    if (!clear(x, z)) continue;
    jungleTree(x, z, 8 + r() * 6, 0.9 + r() * 0.5, jungleGroup);
    placed++;
  }
  // framing trees around the forest-floor station (shot 4): close, leafy, low
  jungleTree(-4.5, -3.5, 8, 1.0, jungleGroup); jungleTree(3.5, -2.5, 9, 1.1, jungleGroup);
  jungleTree(-3.5, 4.5, 7.5, 0.9, jungleGroup); jungleTree(4.5, 3.5, 8, 1.0, jungleGroup);
  // undergrowth: bushes, ferns, vines, fallen logs, mushrooms
  for (let i = 0; i < 30; i++) {
    const x = -46 + r() * 92, z = -33 + r() * 66;
    if (!clear(x, z)) continue;
    const br = 0.5 + r() * 0.5;
    add(new THREE.SphereGeometry(br, 8, 6), i % 2 ? bushMat : canopyMat2, x, 2 + br * 0.5, z, jungleGroup, { cast: false }).scale.y = 0.7;
  }
  for (let i = 0; i < 20; i++) {
    const x = -46 + r() * 92, z = -33 + r() * 66;
    if (!clear(x, z)) continue;
    add(new THREE.ConeGeometry(0.35 + r() * 0.2, 0.9 + r() * 0.5, 6), fernMat, x, 2.5, z, jungleGroup, { cast: false });
  }
  for (let i = 0; i < 12; i++) { // vines hanging from the canopy
    const x = -40 + r() * 80, z = -30 + r() * 55;
    if (!clear(x, z)) continue;
    strut([x, 8.5, z], [x + (r() - 0.5), 3 + r() * 2, z + (r() - 0.5)], 0.04, vineMat, jungleGroup);
  }
  for (let i = 0; i < 6; i++) { // fallen logs on the forest floor
    const x = -30 + r() * 55, z = -25 + r() * 45;
    if (!clear(x, z)) continue;
    const log = add(new THREE.CylinderGeometry(0.3, 0.35, 3 + r() * 2, 8), trunkMat, x, 2.3, z, jungleGroup, { cast: false });
    log.rotation.z = Math.PI / 2; log.rotation.y = r() * Math.PI;
  }
  for (const [mx, mz] of [[-2.2, 1.8], [1.8, -1.6], [-0.8, 2.4]]) { // mushrooms by the forest-floor station
    add(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 6), creamMat, mx, 2.15, mz, jungleGroup, { cast: false });
    add(new THREE.SphereGeometry(0.16, 8, 6), redMat, mx, 2.3, mz, jungleGroup, { cast: false }).scale.y = 0.6;
  }
  // leaf litter piles + a soft shadow blob where she lies (shot 4)
  for (const [lx, lz] of [[-1.5, 0.5], [0.5, -1.2], [-2.5, -1.5], [1.5, 1.5]]) {
    add(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshToonMaterial({ gradientMap: grad, color: '#5a4a2e' }), lx, 2.05, lz, jungleGroup, { cast: false }).scale.y = 0.25;
  }
  // ---------- targeted foreground dressing (round B) ----------
  // The random undergrowth skips the shot stations (clear zones), so the creek,
  // floor, hut and canoe foregrounds read bare. Explicit ferns + bushes.
  // Round C: the floor ferns were BEHIND the floor camera (out of frame) and the
  // creek ferns sat on the creek/prod cameras (huge in the foreground) — all
  // repositioned into the frame, 2-3 m from the camera, never on it.
  for (const [fx, fz, fs] of [
    [0.3, 2.2, 0.7], [-0.6, 2.5, 0.8], // floor shot foreground — ON the look axis (the floor camera's horizontal half-fov is only ~15°, so ±0.8 m at 3 m)
    [-3.5, 10.5, 1.1], [-2, 11, 1.0], [4.5, 11.5, 1.1], [5, 10, 0.9], // creek south bank (clear of both creek cameras)
    [13, -1, 1.0], [21, -2, 1.1], [19, -3, 1.0], // hut foreground
    [-6, -32, 1.0], [-2, -31.5, 1.1], [3, -32, 1.0], [6, -31.5, 0.9], // canoe north bank
  ]) add(new THREE.ConeGeometry(0.35 * fs, 1.1 * fs, 6), fernMat, fx, 2.5, fz, jungleGroup, { cast: false });
  for (const [bx, bz, br] of [
    [0.8, 2.8, 0.5], // floor shot (right edge, intruding)
    [-4.5, 9.5, 0.9], [5.5, 12, 0.8], // creek south bank
    [12, -3, 0.9], [14, -5, 0.8], [22, -4, 0.9], [16, -2, 0.9], // hut foreground (centre ground was bare)
    [-4, -32.5, 0.8], [5, -32.5, 0.9], // canoe north bank
  ]) add(new THREE.SphereGeometry(br, 8, 6), bushMat, bx, 2 + br * 0.5, bz, jungleGroup, { cast: false }).scale.y = 0.7;
  // ---------- low foreground dressing for the creek / prod shots (round E) ----------
  // The bottom strip of both shots (the ground between the camera and the creek,
  // z 8.6-10.2 on the look axis) was bare dirt. Low leaf litter, rocks and
  // mushrooms dress it without blocking her or the water; two small ferns sit at
  // the frame edges only (a tall fern on the axis would block the prod close-up).
  for (const [lx, lz] of [[1.2, 9.2], [1.9, 9.0], [0.9, 9.8], [1.5, 10.1], [2.2, 9.4]]) {
    add(new THREE.SphereGeometry(0.55, 8, 6), new THREE.MeshToonMaterial({ gradientMap: grad, color: '#5a4a2e' }), lx, 2.05, lz, jungleGroup, { cast: false }).scale.y = 0.25;
  }
  for (const [rx, rz, rr] of [[1.5, 9.5, 0.22], [2.1, 8.8, 0.18], [0.6, 10.0, 0.2]]) {
    add(new THREE.SphereGeometry(rr, 8, 6), rockMat, rx, 2.1, rz, jungleGroup, { cast: false }).scale.y = 0.6;
  }
  for (const [mx, mz] of [[1.0, 9.4], [2.0, 10.0]]) { // mushrooms in the foreground strip
    add(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 6), creamMat, mx, 2.15, mz, jungleGroup, { cast: false });
    add(new THREE.SphereGeometry(0.16, 8, 6), redMat, mx, 2.3, mz, jungleGroup, { cast: false }).scale.y = 0.6;
  }
  for (const [fx, fz, fs] of [[-0.3, 8.7, 0.55], [1.85, 8.8, 0.55]]) // small ferns, frame edges only
    add(new THREE.ConeGeometry(0.35 * fs, 1.1 * fs, 6), fernMat, fx, 2.5, fz, jungleGroup, { cast: false });
  // ---------- the creek (shots 6-7) ----------
  // A water strip x -25..25 at z 6, with dirt banks + rocks + foam at the edges.
  // Round B: the water sits at y 2.09 — ABOVE the jungle floor top (2.05). At
  // 2.04 it was under the floor and the creek read as a tan dirt path.
  creekWater = new THREE.Mesh(new THREE.PlaneGeometry(50, 2.5), creekWaterMat);
  creekWater.rotation.x = -Math.PI / 2; creekWater.position.set(0, 2.09, 6); creekWater.userData.nd = waterNd; creekWater.receiveShadow = false; jungleGroup.add(creekWater);
  add(tbox(50, 0.15, 1.2, 2), dirtMat, 0, 2.05, 4.6, jungleGroup, { cast: false }); // south bank
  add(tbox(50, 0.15, 1.2, 2), dirtMat, 0, 2.05, 7.4, jungleGroup, { cast: false }); // north bank
  for (const [rx, rz] of [[-6, 4.9], [-2, 7.2], [4, 4.8], [8, 7.3], [-12, 7.1], [14, 4.9]]) {
    add(new THREE.SphereGeometry(0.3 + r() * 0.25, 8, 6), rockMat, rx, 2.1, rz, jungleGroup, { cast: false }).scale.y = 0.6;
  }
  for (const s of [-1, 1]) { // foam strips along the creek edges (shimmer-animated)
    const fb = new THREE.Mesh(new THREE.PlaneGeometry(50, 0.3),
      new THREE.MeshBasicMaterial({ map: P.tex(P.beerFoam(44)), transparent: true, opacity: 0.5, fog: false, depthWrite: false }));
    fb.rotation.x = -Math.PI / 2; fb.position.set(0, 2.11, 6 + s * 1.15); fb.userData.ndSkip = true; fb.renderOrder = -1;
    jungleGroup.add(fb); clouds.push(fb); foamBills.push(fb);
  }
  // ripple rings at the sandal prod point (shot 7): expanding ellipses on the water
  // Round E: at the sandal's new spot by her hand (0.30, 6.75), y 2.12 just above the water (2.09).
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 6, 24),
      new THREE.MeshBasicMaterial({ color: '#d8ecf8', transparent: true, opacity: 0, fog: false, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(0.30, 2.12, 6.75); ring.userData.ndSkip = true; ring.renderOrder = -1;
    jungleGroup.add(ring); clouds.push(ring); rippleRings.push(ring);
  }
  // ---------- the river (shots 8-11) ----------
  // Wider water z -20..-30, x -30..30, with dirt banks. Round B: y 2.09 (was 2.04,
  // under the floor — the river was invisible in shots 8 and 11).
  riverWater = new THREE.Mesh(new THREE.PlaneGeometry(60, 10), riverWaterMat);
  riverWater.rotation.x = -Math.PI / 2; riverWater.position.set(0, 2.09, -25); riverWater.userData.nd = waterNd; riverWater.receiveShadow = false; jungleGroup.add(riverWater);
  // the banks are dirt boxes (their top edge is a depth step the ink pass would
  // outline). Round E: the river + banks are ndSkip — in the aerial shots the
  // canopy carpet is hidden from the ND pass, so the river/bank edges below it
  // drew as two straight ink lines across the canopy (f0402). They are still
  // drawn in the colour pass, so the ground shots (canoe, hut) are unaffected.
  riverWater.userData.ndSkip = true;
  for (const bz of [-19.2, -30.8]) {
    const bank = add(tbox(60, 0.15, 1.5, 2), dirtMat, 0, 2.05, bz, jungleGroup, { cast: false });
    bank.userData.ndSkip = true;
  }
  for (const [rx, rz] of [[-14, -19.5], [2, -30.5], [10, -19.6], [-24, -30.4]]) {
    add(new THREE.SphereGeometry(0.4 + r() * 0.3, 8, 6), rockMat, rx, 2.1, rz, jungleGroup, { cast: false }).scale.y = 0.6;
  }
  // ---------- river detail (round E) ----------
  // The canoe shot's lower half was a featureless flat blue void. Floating leaves
  // and pale current streaks on the water give the river surface something to read.
  for (const [lx, lz, lr] of [[-12, -24, 0.22], [-8, -26, 0.18], [-4, -23, 0.24], [-1, -27, 0.16], [3, -25, 0.2], [6, -23, 0.22], [9, -26, 0.18], [12, -24, 0.24], [-14, -27, 0.2], [14, -28, 0.18], [-6, -28, 0.22], [8, -28, 0.16]]) {
    const lf = add(new THREE.SphereGeometry(lr, 8, 6), leafMat, lx, 2.12, lz, jungleGroup, { cast: false });
    lf.scale.y = 0.3; lf.userData.ndSkip = true; // river detail: keep out of the ND pass (same ink-line cause as the banks)
  }
  for (const sz of [-24, -26.5, -28]) { // pale current streaks running downriver
    const st = new THREE.Mesh(new THREE.PlaneGeometry(28, 0.25),
      new THREE.MeshBasicMaterial({ color: '#b8d8e8', transparent: true, opacity: 0.22, fog: true, depthWrite: false }));
    st.rotation.x = -Math.PI / 2; st.position.set(0, 2.11, sz); st.userData.ndSkip = true; st.renderOrder = -1;
    jungleGroup.add(st); clouds.push(st);
  }
  // ---------- the lumbermen's hut (shots 8-10) ----------
  // A thatch-roofed hut on the south bank at (18, 2, -14), front wall (south, z -12)
  // with a 2 m door opening, open interior visible through the door. Gated to its shots.
  hutGroup = new THREE.Group(); hutGroup.position.set(18, 2, -14); jungleGroup.add(hutGroup);
  add(tbox(5, 0.15, 4.5, 2), woodFloorMat, 0, 0.05, 0, hutGroup, { cast: false }); // floor
  add(tbox(0.15, 3.2, 4.5, 1), timberMat, -2.5, 1.6, 0, hutGroup); // west wall
  add(tbox(0.15, 3.2, 4.5, 1), timberMat, 2.5, 1.6, 0, hutGroup); // east wall
  add(tbox(5, 3.2, 0.15, 1), timberMat, 0, 1.6, -2.25, hutGroup); // north wall (back)
  // south wall (front): two segments + a lintel, leaving a 2 m door opening
  add(tbox(1.5, 3.2, 0.15, 1), timberMat, -1.75, 1.6, 2.25, hutGroup);
  add(tbox(1.5, 3.2, 0.15, 1), timberMat, 1.75, 1.6, 2.25, hutGroup);
  add(tbox(2.0, 0.6, 0.15, 1), timberMat, 0, 2.9, 2.25, hutGroup);
  gableRoof(5.4, 1.6, 4.9, thatchMat, 0, 3.2, 0, hutGroup, timberMat);
  // hut props: a low bunk, a crate, a hanging lantern, firewood stack
  add(tbox(1.8, 0.15, 0.8, 1), benchWoodMat, -1.4, 0.5, -1.6, hutGroup, { cast: false }); // bunk
  for (const [lx, lz] of [[-2.2, -1.6], [2.2, -1.6], [-2.2, -0.8], [2.2, -0.8]])
    add(tbox(0.12, 0.4, 0.12, 1), darkWoodMat, lx, 0.25, lz, hutGroup, { cast: false });
  add(tbox(0.8, 0.7, 0.8, 1), benchWoodMat, 1.8, 0.45, -1.5, hutGroup); // crate
  add(new THREE.CylinderGeometry(0.12, 0.16, 0.3, 8), ironMat, 0, 2.9, 0, hutGroup, { cast: false }); // hanging lantern
  add(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0.9, fog: false }), 0, 2.9, 0, hutGroup, { cast: false });
  for (let i = 0; i < 5; i++) { // firewood stack by the east wall
    const fw = add(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), trunkMat, 2.1, 0.35 + (i % 2) * 0.2, -0.5 + (i % 3) * 0.4, hutGroup, { cast: false });
    fw.rotation.z = Math.PI / 2; fw.rotation.y = 0.2;
  }
  // a woven mat on the hut floor where she sits (shot 9) — centred under her
  // (round B: she sits at (18.3, -13.8), the mat was 0.3 m west of her)
  add(tbox(1.2, 0.04, 0.9, 1), new THREE.MeshToonMaterial({ gradientMap: grad, color: '#c9a24a' }), 0.3, 0.12, -0.2, hutGroup, { cast: false });
  // "ABOUT 9 DAYS" — diegetic text element 2 of 3: a wooden signpost by the hut,
  // gated to shot 8 in worldState. Round D: board 2.2 m wide (was 2.6) and
  // centred at x 16.0 — the 2.6 m board did not fit between the foreground tree
  // trunk (left) and Juliane (right): at 15.8 the "A" was nicked by the trunk.
  // At 16.0/2.2 m the left edge is 9.9° off-axis (clear of the trunk) and the
  // right edge (17.1) clears her head (17.7) by 0.6 m.
  signHutGroup = new THREE.Group(); signHutGroup.position.set(16.0, 2, -10.0); jungleGroup.add(signHutGroup);
  add(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 8), darkWoodMat, 0, 1.2, 0, signHutGroup, { cast: false });
  hutBoard = wallSign('ABOUT 9 DAYS', 2.2, 0.75, 0, 2.2, 0.15, signHutGroup);
  // ---------- the scientist's clearing (shot 12) ----------
  // Three giant emergent trees around (-20, 2, -20) + the research-station sign.
  giantTree(-24, -24, jungleGroup); giantTree(-16, -26, jungleGroup); giantTree(-20, -28, jungleGroup);
  jungleTree(-26, -16, 10, 1.2, jungleGroup); jungleTree(-14, -18, 9, 1.0, jungleGroup);
  signSciGroup = new THREE.Group(); signSciGroup.position.set(-20.2, 2, -18.5); jungleGroup.add(signSciGroup);
  add(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 8), darkWoodMat, 0, 1.2, 0, signSciGroup, { cast: false });
  // Round C: 2.4 m wide (was 2.6) and 0.3 m further west — the "T" of ZOOLOGIST
  // was still cut at the right edge in round B (right edge 18.1° off-axis vs a
  // 16.7° half-fov; now 14.3°).
  sciBoard = wallSign('DR JULIANE DILLER, ZOOLOGIST', 2.4, 0.75, 0, 2.2, 0.15, signSciGroup);
  // a field table with specimen jars by the sign (the scientist's work).
  // Round B: moved in-frame (was half-cut at the left edge).
  // Round E: gated to the scientist shot only — from the aerial shots the table
  // top + jars read as a small sign/plaque with "88" markings (f0265).
  ftable = new THREE.Group(); ftable.position.set(-21.0, 2, -17); jungleGroup.add(ftable);
  add(tbox(1.6, 0.1, 0.9, 1), benchWoodMat, 0, 0.9, 0, ftable);
  for (const [lx, lz] of [[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]])
    add(tbox(0.08, 0.9, 0.08, 1), darkWoodMat, lx, 0.45, lz, ftable, { cast: false });
  for (const [jx, jc] of [[-0.4, '#7ab8a0'], [0, '#a8c8a0'], [0.4, '#8ab8d8']]) {
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 8), new THREE.MeshToonMaterial({ gradientMap: grad, color: jc }), jx, 1.1, 0, ftable, { cast: false });
  }
}

// ---------- The Electra (shots 1, 5) ----------
// Lockheed L-188A Electra (fact 1): white fuselage, blue cheatline, low wings,
// four turboprop nacelles with spinning props. Shot 1: full size at (x, 55, -45),
// flying east. Shot 5: the same group at scale 0.15 (a tiny search plane) at
// (planeX, 30, -10). Position/scale driven in worldState.
let electraGroup, propGroups = [];
{
  electraGroup = new THREE.Group(); electraGroup.position.set(-25, 55, -45); scene.add(electraGroup);
  const fus = add(new THREE.CylinderGeometry(1.8, 1.8, 28, 12), planeWhiteMat, 0, 0, 0, electraGroup);
  fus.rotation.z = Math.PI / 2;
  const nose = add(new THREE.ConeGeometry(1.8, 3.5, 12), planeWhiteMat, 15.5, 0, 0, electraGroup);
  nose.rotation.z = -Math.PI / 2;
  const tail = add(new THREE.ConeGeometry(1.8, 4, 12), planeWhiteMat, -15.5, 0, 0, electraGroup);
  tail.rotation.z = Math.PI / 2;
  // blue cheatline along both sides + a row of windows
  for (const s of [-1, 1]) {
    add(tbox(24, 0.5, 0.1, 1), planeBlueMat, 0, 0.2, s * 1.82, electraGroup, { cast: false });
    add(tbox(20, 0.4, 0.06, 1), windowMat, -1, 0.7, s * 1.84, electraGroup, { cast: false });
  }
  // low wings (span 30) + tailplane + vertical stabilizer
  // Round E: the wing read as nothing from the side view (thin, white on white,
  // edge-on — the plane read as a blimp). Thicker slab, a blue under-stripe, blue
  // wingtips and red/green nav lights so the wing reads from the side; the plane
  // is also yawed ~20 deg in the storm shot (worldState) for a three-quarter view.
  add(tbox(5, 0.5, 30, 2), planeWhiteMat, 1, -0.8, 0, electraGroup);
  add(tbox(5, 0.12, 30, 2), planeBlueMat, 1, -1.1, 0, electraGroup, { cast: false });
  for (const s of [-1, 1]) {
    add(tbox(5, 0.5, 1.6, 1), planeBlueMat, 1, -0.8, s * 14.2, electraGroup, { cast: false });
    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6),
      new THREE.MeshBasicMaterial({ color: s > 0 ? '#2aff5a' : '#ff2a2a', fog: false }));
    nav.position.set(1, -0.8, s * 15.1); electraGroup.add(nav);
  }
  add(tbox(1.5, 0.2, 10, 1), planeWhiteMat, -13, 0.5, 0, electraGroup, { cast: false });
  add(tbox(3, 4, 0.3, 1), planeBlueMat, -13, 2.5, 0, electraGroup, { cast: false });
  // four engine nacelles under the wings, with spinning 3-blade props
  // Round E: pale blades with dark tips + a faint translucent spin disc, so the
  // props read against the night sky at any spin angle.
  for (const pz of [-10, -4, 4, 10]) {
    const nac = add(new THREE.CylinderGeometry(0.9, 0.9, 4, 10), planeWhiteMat, 2.5, -1.2, pz, electraGroup, { cast: false });
    nac.rotation.z = Math.PI / 2;
    const prop = new THREE.Group(); prop.position.set(4.6, -1.2, pz); electraGroup.add(prop);
    add(new THREE.SphereGeometry(0.25, 8, 6), planeDarkMat, 0, 0, 0, prop, { cast: false });
    for (let b = 0; b < 3; b++) { // each blade extends +y from the hub, swept about x
      const bg = tbox(0.06, 2.4, 0.35, 1); bg.translate(0, 1.2, 0);
      const blade = new THREE.Mesh(bg, propBladeMat);
      blade.rotation.x = b * Math.PI * 2 / 3; blade.castShadow = false; prop.add(blade);
      const tipG = tbox(0.07, 0.5, 0.36, 1); tipG.translate(0, 2.2, 0); // dark tip
      const tip = new THREE.Mesh(tipG, planeDarkMat);
      tip.rotation.x = b * Math.PI * 2 / 3; tip.castShadow = false; prop.add(tip);
    }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24),
      new THREE.MeshBasicMaterial({ color: '#c8d4e8', transparent: true, opacity: 0.16, side: THREE.DoubleSide, fog: false, depthWrite: false }));
    disc.rotation.y = Math.PI / 2; disc.position.set(4.6, -1.2, pz); electraGroup.add(disc);
    propGroups.push(prop);
  }
  // lightning flash billboards around the plane (opacity driven by lightningK).
  // Round B: 20-26 m wide read as giant suns at the frame edges; 9-12 m glows.
  for (const [fx, fy, fz, fs] of [[-25, 62, -55, 10], [10, 60, -60, 12], [30, 64, -50, 9]]) {
    const fl = billboard(P.radial('255,240,180', 0.9), fs, fs * 0.6, fx, fy, fz);
    fl.material.opacity = 0; flashBills.push(fl);
  }
  // "24 DECEMBER 1971" — diegetic text element 1 of 3: a sky title card, gated to shot 1
  dateBoard = billboard(skyTitle('24 DECEMBER 1971'), 16, 4, 0, 66, -60);
  dateBoard.material.opacity = 0;
}

// ---------- The falling seat row (shot 3) ----------
// A row of three airline seats with Juliane strapped into the middle one.
// The group falls from y 55 to y 14 with a slight tumble; the card rides it
// through seatY/seatRoll in story.js. Seats face south (+z, toward the camera).
let seatRowGroup;
const buildSeatRow = (parent, x, y, z) => {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  for (let i = -1; i <= 1; i++) {
    const sx = i * 0.9;
    // solid pedestal base (round B): a thin seat base lets a seated card's legs
    // show dangling below it from a high camera; the pedestal hides them.
    add(tbox(0.8, 0.55, 0.8, 1), seatMat, sx, 0.275, 0, g); // seat base / pedestal
    add(tbox(0.8, 1.0, 0.12, 1), seatMat, sx, 1.0, -0.38, g); // seat back
    add(tbox(0.8, 0.12, 0.7, 1), seatDarkMat, sx, 0.62, 0, g, { cast: false }); // cushion
    add(tbox(0.1, 0.25, 0.7, 1), seatDarkMat, sx - 0.45, 0.65, 0, g, { cast: false }); // armrest
    add(tbox(0.1, 0.25, 0.7, 1), seatDarkMat, sx + 0.45, 0.65, 0, g, { cast: false });
    // (no seatbelt: the bar crossed the sitter's chin in round A)
  }
  return g;
};
{
  seatRowGroup = buildSeatRow(scene, 0, 55, 0);
  seatRowGroup.visible = false;
}

// ---------- The cabin interior (shot 2) ----------
// A 3-walled set at x 70-86, z 2-14, floor y 2, ceiling y 5.5; west wall with two
// windows (night sky + lightning flashes outside), north + south walls; the row
// of three seats at (78, 2, 8) facing south (toward the camera); overhead bins,
// aisle carpet, reading lights. The camera sits inside the set.
let cabinGroup, windowFlashBills = [];
{
  cabinGroup = new THREE.Group(); scene.add(cabinGroup);
  add(tbox(16, 0.15, 12, 2), carpetMat, 78, 1.95, 8, cabinGroup, { cast: false }); // floor
  add(tbox(16, 0.15, 12, 2), plasterMat, 78, 5.5, 8, cabinGroup, { cast: false }); // ceiling
  add(tbox(0.15, 3.5, 12, 1), plasterMat, 70, 3.75, 8, cabinGroup); // west wall
  add(tbox(16, 3.5, 0.15, 1), plasterMat, 78, 3.75, 2, cabinGroup); // north wall
  add(tbox(16, 3.5, 0.15, 1), plasterMat, 78, 3.75, 14, cabinGroup); // south wall (behind the camera)
  // night sky behind the west windows + lightning flash planes outside them
  const night = new THREE.Mesh(new THREE.PlaneGeometry(11, 3.2), nightSkyMat);
  night.position.set(69.9, 3.8, 8); night.rotation.y = Math.PI / 2; night.userData.ndSkip = true; cabinGroup.add(night);
  for (const wz of [5, 11]) { // window frames on the west wall
    add(tbox(0.06, 1.1, 1.6, 1), darkWoodMat, 70.1, 3.8, wz, cabinGroup, { cast: false });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), windowMat);
    win.position.set(70.12, 3.8, wz); win.rotation.y = Math.PI / 2; win.userData.ndSkip = true; cabinGroup.add(win);
    const fl = billboard(P.radial('255,240,180', 0.9), 3, 2, 69.5, 3.8, wz);
    fl.material.opacity = 0; windowFlashBills.push(fl);
  }
  // north-wall window (round B): the west windows are out of the cabin camera's
  // frame, so the storm is invisible in shot 2 without this one — night sky +
  // rain + lightning flash behind the seats, above them in frame.
  add(tbox(1.6, 1.1, 0.06, 1), darkWoodMat, 78, 3.8, 2.08, cabinGroup, { cast: false });
  const winN = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), windowMat);
  winN.position.set(78, 3.8, 2.14); winN.userData.ndSkip = true; cabinGroup.add(winN);
  const flN = billboard(P.radial('255,240,180', 0.9), 3, 2, 78, 3.8, 2.3);
  flN.material.opacity = 0; windowFlashBills.push(flN);
  // the row of three seats at (78, 2, 8), facing south
  buildSeatRow(cabinGroup, 78, 2, 8);
  // overhead bins along the west + east sides
  for (const bx of [71.2, 84.8]) add(tbox(0.8, 0.6, 10, 1), seatDarkMat, bx, 4.9, 8, cabinGroup, { cast: false });
  // aisle carpet (dark red strip) + reading lights on the ceiling
  add(tbox(1.4, 0.03, 11, 1), redMat, 78, 2.05, 8, cabinGroup, { cast: false });
  for (const lx of [74, 78, 82]) {
    add(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0.9, fog: false }), lx, 5.4, 8, cabinGroup, { cast: false });
  }
}

// ---------- The canoe (shot 11, moving) + the moored canoe (shot 8) ----------
// A dugout canoe: long narrow hull, thwarts, paddles resting across it. The
// moving canoe group glides downriver (x -8 -> 8) with the crew aboard.
let canoeGroup, mooredCanoe;
const buildCanoe = (parent, x, y, z) => {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  // a dugout canoe: a narrow hull with raised sides (gunwales) and upswept
  // prow/stern, so the crew sit INSIDE it with torsos above the rim. Round E:
  // the old flat slab + flat cone ends read as a raft with people standing on it.
  add(tbox(4.2, 0.12, 0.7, 1), woodMat, 0, 0.06, 0, g); // hull floor
  add(tbox(4.2, 0.1, 0.7, 1), new THREE.MeshToonMaterial({ gradientMap: grad, color: '#4a2e1a' }), 0, 0.14, 0, g, { cast: false }); // dark interior floor
  for (const s of [-1, 1]) { // hull sides + gunwale rim
    add(tbox(4.2, 0.5, 0.08, 1), woodMat, 0, 0.32, s * 0.31, g);
    add(tbox(4.2, 0.07, 0.12, 1), benchWoodMat, 0, 0.6, s * 0.31, g, { cast: false });
  }
  for (const s of [-1, 1]) { // upswept prow/stern wedges + a tip post
    const wedge = add(tbox(0.9, 0.1, 0.6, 1), woodMat, s * 2.25, 0.42, 0, g, { cast: false });
    wedge.rotation.z = s * 0.6;
    const tip = add(tbox(0.1, 0.55, 0.1, 1), woodMat, s * 2.6, 0.62, 0, g, { cast: false });
    tip.rotation.z = s * 0.35;
  }
  for (const tx of [-1.2, 0, 1.2]) add(tbox(0.12, 0.06, 0.62, 1), benchWoodMat, tx, 0.42, 0, g, { cast: false }); // thwarts (seats)
  return g;
};
{
  canoeGroup = buildCanoe(scene, -8, 2.0, -22);
  canoeGroup.visible = false;
  // paddles in the three lumbermen's hands (near side, toward the camera):
  // shafts from the hand down into the water, blades dipping at the surface.
  // The R hand sits ~0.24 m to the figure's right of its seat (dx - 0.24 in world).
  for (const dx of [-1.2, -0.4, 0.4]) {
    strut([dx - 0.24, 0.45, -0.3], [dx - 0.3, 0.02, -1.0], 0.035, benchWoodMat, canoeGroup);
    const blade = add(tbox(0.2, 0.5, 0.04, 1), benchWoodMat, dx - 0.3, 0.12, -1.0, canoeGroup, { cast: false });
    blade.rotation.x = -1.0;
  }
  // wake trailing the stern + bow ripples (they ride with the canoe group)
  for (const s of [-1, 1]) {
    const wk = add(tbox(2.6, 0.02, 0.16, 1), foamMat, -3.4, 0.1, s * 0.55, canoeGroup, { cast: false });
    wk.rotation.y = s * 0.28;
  }
  for (const [bx, br] of [[2.35, 0.35], [2.6, 0.55]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(br, 0.025, 6, 24),
      new THREE.MeshBasicMaterial({ color: '#d8ecf8', transparent: true, opacity: 0.55, fog: false, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(bx, 0.1, 0); ring.userData.ndSkip = true; ring.renderOrder = -1;
    canoeGroup.add(ring); clouds.push(ring);
  }
  // moored canoe by the hut (round B: moved west to (22, -19.5) so it is in frame)
  mooredCanoe = buildCanoe(jungleGroup, 22, 2.0, -19.5);
  mooredCanoe.rotation.y = 0.4;
}

// ---------- The thought bubble (shot 6) ----------
// A composed canvas: white bubble ring + tail, two parent stick figures inside
// (father left, mother right), and a blue downstream arrow below them. No text.
let bubbleCanvas;
{
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 768);
  // bubble ring + faint fill
  g.fillStyle = 'rgba(245,245,240,.12)';
  g.beginPath(); g.ellipse(512, 300, 400, 250, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(245,245,240,.95)'; g.lineWidth = 14;
  g.beginPath(); g.ellipse(512, 300, 400, 250, 0, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(245,245,240,.85)'; g.lineWidth = 10;
  g.beginPath(); g.arc(330, 580, 34, 0, 7); g.stroke();
  g.beginPath(); g.arc(260, 650, 20, 0, 7); g.stroke();
  // two parent stick figures (drawn, not cards — the bubble is a small canvas)
  const fig = (cx, skin, shirt, dress, hair) => {
    g.lineWidth = 10; g.strokeStyle = '#2b2118'; g.lineCap = 'round';
    g.fillStyle = skin;
    g.beginPath(); g.arc(cx, 230, 42, 0, 7); g.fill(); g.stroke(); // bean head
    g.fillStyle = hair; // hair cap
    g.beginPath(); g.arc(cx, 222, 42, Math.PI, 0); g.fill();
    g.strokeStyle = shirt; g.lineWidth = 16; // torso
    g.beginPath(); g.moveTo(cx, 275); g.lineTo(cx, 400); g.stroke();
    if (dress) { // a dress triangle for the mother
      g.fillStyle = dress;
      g.beginPath(); g.moveTo(cx - 55, 400); g.lineTo(cx + 55, 400); g.lineTo(cx, 280); g.closePath(); g.fill();
    }
    g.strokeStyle = '#2b2118'; g.lineWidth = 9; // arms + legs
    g.beginPath(); g.moveTo(cx, 300); g.lineTo(cx - 45, 360); g.moveTo(cx, 300); g.lineTo(cx + 45, 360); g.stroke();
    g.beginPath(); g.moveTo(cx, 400); g.lineTo(cx - 30, 480); g.moveTo(cx, 400); g.lineTo(cx + 30, 480); g.stroke();
    g.fillStyle = '#2b2118'; // dot eyes
    g.beginPath(); g.arc(cx - 15, 228, 5, 0, 7); g.arc(cx + 15, 228, 5, 0, 7); g.fill();
  };
  fig(420, '#f5c9a0', '#4a5a6a', null, '#3b2a20'); // father
  fig(620, '#f8dcc0', '#7a4a6a', '#7a4a6a', '#2b211c'); // mother
  // downstream arrow: a blue arrow pointing right, over two wavy water lines
  g.strokeStyle = '#3a7ab8'; g.lineWidth = 16; g.lineCap = 'round';
  g.beginPath(); g.moveTo(360, 540); g.lineTo(640, 540); g.stroke();
  g.beginPath(); g.moveTo(640, 540); g.lineTo(590, 510); g.moveTo(640, 540); g.lineTo(590, 570); g.stroke();
  g.strokeStyle = '#5aa0c8'; g.lineWidth = 8;
  g.beginPath(); g.moveTo(360, 590); g.quadraticCurveTo(430, 575, 500, 590); g.quadraticCurveTo(570, 605, 640, 590); g.stroke();
  bubbleCanvas = c;
  bubbleBill = billboard(bubbleCanvas, 2.6, 1.95, 0.5, 4.5, 7.0); // round C: was 5.4 — the top was cut by the frame edge
  bubbleBill.material.opacity = 0;
}

// ---------- The sandal (shot 7) + the fuel can (shot 10) ----------
// The sandal Juliane holds to prod the creek bed: a small flat sandal, tilted.
// Round E: moved to her hanging hand (0.30, 2.2, 6.75) — the old spot (0.49,
// 6.90) sat 0.37 m east of her hand and read as a sandal alone at the water's
// edge. Her R hand is ~0.24 m right of her card centre; she kneels at the
// water's edge (story.js prod z 6.9) so the sandal dips into the visible water.
{
  sandalMesh = new THREE.Group(); sandalMesh.position.set(0.30, 2.2, 6.75); scene.add(sandalMesh);
  add(tbox(0.28, 0.04, 0.14, 1), sandalMat, 0, 0, 0, sandalMesh, { cast: false });
  add(tbox(0.04, 0.03, 0.14, 1), darkWoodMat, 0, 0.04, 0.03, sandalMesh, { cast: false });
  add(tbox(0.04, 0.03, 0.14, 1), darkWoodMat, 0, 0.04, -0.03, sandalMesh, { cast: false });
  sandalMesh.rotation.set(0.3, 0.3, 0.9);
  sandalMesh.visible = false;
  // the fuel can: a red jerry can with a handle + spout, tipped over her arm.
  // Round B: smaller (0.3 x 0.38) and at lumber1's reaching hand (18.05, 3.15,
  // -14.05) — in round A it was a giant red slab floating off his hand.
  fuelCan = new THREE.Group(); fuelCan.position.set(18.05, 3.15, -14.05); scene.add(fuelCan);
  add(tbox(0.3, 0.38, 0.15, 1), fuelRedMat, 0, 0, 0, fuelCan, { cast: false });
  add(tbox(0.16, 0.04, 0.04, 1), ironMat, 0, 0.21, 0, fuelCan, { cast: false }); // handle
  const spout = add(new THREE.CylinderGeometry(0.025, 0.035, 0.26, 6), ironMat, 0.19, 0.08, 0, fuelCan, { cast: false });
  spout.rotation.z = -0.9;
  fuelCan.rotation.z = -0.7;
  fuelCan.visible = false;
  // the pour stream: a thin translucent cylinder from the spout straight down to
  // her arm. Round B: thicker + amber (it was invisible pale yellow) and under
  // the spout at his hand.
  pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.65, 6),
    new THREE.MeshBasicMaterial({ color: '#d8a040', transparent: true, opacity: 0, fog: false, depthWrite: false }));
  pourStream.position.set(18.17, 2.68, -14.05); pourStream.userData.ndSkip = true; pourStream.renderOrder = -1;
  scene.add(pourStream); clouds.push(pourStream);
  // the maggots: six tiny dark dots on her arm — subtle, not graphic.
  // Round C: on her torso (x 16.3-16.5, z -13.6), west of her head — at
  // (18.05, -14.1) they projected onto her cheek in round B.
  for (let i = 0; i < 6; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), new THREE.MeshBasicMaterial({ color: '#2a2018', fog: false }));
    d.position.set(16.3 + (i % 3) * 0.12, 2.28, -13.6 + Math.floor(i / 3) * 0.1);
    d.userData.ndSkip = true; scene.add(d); maggotDots.push(d);
  }
}

// ---------- Rain + speed lines ----------
// Rain billboards (shots 1-3): large rain-streak planes that scroll downward.
// Speed lines (shot 3): thin white streaks rushing past the falling seats.
{
  const rainTex = P.tex(P.rainStreaks(35), 2, 2);
  for (const [rx, ry, rz, rw, rh] of [
    [0, 55, -20, 30, 20], [-25, 50, -10, 25, 18], [25, 50, -35, 25, 18], // storm sky (shot 1)
    [68, 4, 8, 8, 6], // outside the cabin windows (shot 2)
    [0, 40, 0, 20, 25], [0, 25, 0, 18, 20], // along the fall path (shot 3)
  ]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh),
      new THREE.MeshBasicMaterial({ map: rainTex, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    m.position.set(rx, ry, rz); m.userData.ndSkip = true; m.renderOrder = -1; scene.add(m); clouds.push(m); rainBills.push(m);
  }
  for (let i = 0; i < 6; i++) {
    // vertical white streaks (round B: these were horizontal 4x0.15 bars — the
    // stray white bar at the left of the round-A falling still)
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 4),
      new THREE.MeshBasicMaterial({ color: '#e8f0f8', transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    st.position.set(-8 + i * 3, 40, 2 + (i % 2) * 4); st.userData.ndSkip = true; st.renderOrder = -1;
    scene.add(st); clouds.push(st); speedBills.push(st);
  }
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
  const jungleShots = ['falling', 'floor', 'search', 'creek', 'prod', 'hut', 'doorway', 'fuel', 'canoe', 'scientist'];
  jungleGroup.visible = jungleShots.includes(S.id) || S.id === 'storm'; // storm needs the canopy below the plane
  cabinGroup.visible = S.id === 'cabin';
  // the canopy carpet only reads from above (shots 1, 3, 5); from the ground it
  // would be a green ceiling at y 9
  canopyCarpet.visible = S.id === 'storm' || S.id === 'falling' || S.id === 'search';
  // the hut only stands in its own shots (8-11); elsewhere it would peek through the trees
  hutGroup.visible = ['hut', 'doorway', 'fuel', 'canoe'].includes(S.id);
  // diegetic text: "24 DECEMBER 1971" in shot 1, "ABOUT 9 DAYS" in shot 8,
  // "DR JULIANE DILLER, ZOOLOGIST" in shot 12 — one per frame, never more
  dateBoard.visible = S.id === 'storm';
  if (dateBoard.visible) dateBoard.material.opacity = 0.95;
  signHutGroup.visible = S.id === 'hut';
  hutBoard.visible = S.id === 'hut';
  signSciGroup.visible = S.id === 'scientist';
  sciBoard.visible = S.id === 'scientist';
  // the field table only stands in the scientist's shot (round E: from the aerial
  // shots its top + jars read as a small sign with "88" markings)
  if (typeof ftable !== 'undefined') ftable.visible = S.id === 'scientist';
  // the Electra: full size crossing the storm sky (shot 1), tiny search plane (shot 5)
  electraGroup.visible = S.id === 'storm' || S.id === 'search';
  if (S.id === 'storm') {
    electraGroup.scale.setScalar(0.7);
    electraGroup.position.set(S.electraX, 55, -45);
    electraGroup.rotation.z = 0;
    electraGroup.rotation.y = 0.35; // yawed ~20 deg: a three-quarter view, so the
    // wings and prop discs read instead of a side-on silver cigar (round E)
  } else if (S.id === 'search') {
    electraGroup.scale.setScalar(0.15);
    electraGroup.position.set(S.planeX, 30, -10);
    electraGroup.rotation.z = 0;
    electraGroup.rotation.y = 0.25; // same three-quarter read for the tiny plane
  }
  // the propellers spin whenever the plane is on screen
  for (const pg of propGroups) pg.rotation.x = S.propSpin;
  // the lightning flash billboards (shot 1) + the cabin window flashes (shot 2)
  for (const fl of flashBills) {
    fl.visible = S.id === 'storm';
    if (fl.visible) fl.material.opacity = 0.5 * S.lightningK;
  }
  for (const fl of windowFlashBills) {
    fl.visible = S.id === 'cabin';
    if (fl.visible) fl.material.opacity = 0.5 * S.lightningK;
  }
  // the falling seat row (shot 3): falls from y 55 to y 14 with a slight tumble
  seatRowGroup.visible = S.id === 'falling';
  if (seatRowGroup.visible) {
    seatRowGroup.position.set(0, S.seatY, 0);
    seatRowGroup.rotation.z = S.seatRoll;
  }
  // the thought bubble (shot 6): bobs gently above her head
  bubbleBill.visible = S.id === 'creek';
  if (bubbleBill.visible) {
    bubbleBill.material.opacity = 0.95;
    bubbleBill.position.y = 4.5 + S.bubbleK * 0.08;
  }
  // the sandal (shot 7): prods the creek bed with a small up-down motion, toe
  // down into the water at her hanging hand (0.49, 2.2, 6.90)
  sandalMesh.visible = S.id === 'prod';
  if (sandalMesh.visible) {
    sandalMesh.position.y = 2.2 + 0.08 * Math.sin((f - 500) * 0.22);
    sandalMesh.rotation.x = 0.3 + 0.1 * Math.sin((f - 500) * 0.22);
    sandalMesh.rotation.z = 0.9;
  }
  // the ripples at the prod point (shot 7): rings expand and fade, cycling
  for (let i = 0; i < rippleRings.length; i++) {
    const ring = rippleRings[i];
    ring.visible = S.id === 'prod';
    if (ring.visible) {
      const ph = (S.rippleK * 2 + i / 3) % 1;
      ring.scale.setScalar(0.4 + ph * 1.3);
      ring.material.opacity = 0.7 * (1 - ph);
    }
  }
  // the fuel can + pour + maggot dots (shot 10)
  fuelCan.visible = S.id === 'fuel';
  if (fuelCan.visible) fuelCan.rotation.z = -0.7 - 0.25 * S.pourK; // tips further as it pours
  pourStream.visible = S.id === 'fuel' && S.pourK > 0;
  if (pourStream.visible) pourStream.material.opacity = 0.9 * S.pourK;
  for (const d of maggotDots) d.visible = S.id === 'fuel';
  // the moving canoe (shot 11): glides downriver with the crew aboard
  canoeGroup.visible = S.id === 'canoe';
  if (canoeGroup.visible) {
    const bp = boatPos(f);
    canoeGroup.position.set(bp[0], bp[1], bp[2]);
    canoeGroup.rotation.z = 0.03 * Math.sin(f * 0.3);
  }
  // rain (shots 1-3): billboards 0-2 storm sky, 3 cabin windows, 4-5 fall path
  for (let i = 0; i < rainBills.length; i++) {
    const rb = rainBills[i];
    rb.visible = (S.id === 'storm' && i < 3) || (S.id === 'cabin' && i === 3) || (S.id === 'falling' && i >= 4);
    if (rb.visible) rb.material.opacity = 0.5;
  }
  if (rainBills.length) rainBills[0].material.map.offset.y = -f * 0.02; // the rain scrolls down
  // speed lines rushing past the falling seats (shot 3): vertical white streaks
  for (let i = 0; i < speedBills.length; i++) {
    const st = speedBills[i];
    st.visible = S.id === 'falling';
    if (st.visible) {
      st.position.set(((f * 1.2 + i * 7) % 24) - 12, S.seatY + 6 - ((f * 0.8 + i * 5) % 12), -2 + (i % 2) * 4);
      st.material.opacity = 0.35;
    }
  }
  // foam at the creek edges shimmers (never a still image)
  for (let i = 0; i < foamBills.length; i++) {
    foamBills[i].material.opacity = 0.4 + 0.15 * Math.sin(f * 0.3 + i * 1.7);
  }
  // the canopy sways (a slow breeze)
  for (let i = 0; i < canopyGroups.length; i++) canopyGroups[i].rotation.z = S.swayK * 0.03;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a
  // still image. In the storm shot they are dark and dense.
  const outdoor = S.id !== 'cabin';
  const stormy = S.id === 'storm';
  for (const [ci, c] of clouds.entries()) {
    // only the true drifting clouds are driven here; billboards, glows, rain and
    // speed lines are scene-level too but are handled above
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    c.material.opacity = stormy ? 0.9 : 0.6;
    c.material.color.set(stormy ? '#3a3a4a' : '#ffffff');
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
