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
      // FIX (round H2): the moonlight glints were far too strong — big pale blobs
      // all over the river. Now a sparse, faint streak (threshold .88-.95, 8%
      // mix) so the water reads as dark brown flood water, not foam.
      float streak = smoothstep(.88, .95, noise(vW.xz*vec2(2.5,.8) + vec2(0., -t*.6)));
      c = mix(c, glint, streak*.08);
      gl_FragColor = vec4(c,1.);
      #include <fog_fragment>
    }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = -5; water.visible = false; // hidden — the lake uses its own flat toon plane
water.userData.nd = waterNd; water.receiveShadow = false; scene.add(water);


// ---------- materials for this short ----------
const riverMat = toon({ color: '#5a4630' }); // brown Mississippi flood water
const riverGlintMat = new THREE.MeshBasicMaterial({ color: '#c8b090', transparent: true, opacity: 0.18, fog: true, depthWrite: false });
const bankGrassMat = texM(P.grass(6), 40, 40);
const leveeMat = texM(P.dirt(7), 6, 30);
const farGroundMat = toon({ color: '#4a5a3a' });
const riverHillMat = toon({ color: '#3a4a34' });
const riverHillFarMat = toon({ color: '#46543e' });
const leafMat = toon({ color: '#4a7a34' });
const leafMat2 = toon({ color: '#5a8a3c' });
const trunkMat = toon({ color: '#4a3a2c' });
const branchMat = toon({ color: '#3a2c22' });
const whitePaintMat = toon({ color: '#f2ede0' });
const hullMat = texM(P.shipSide(61), 1, 1);
const cabinMat = texM(P.shipDeck(62), 1, 1);
const stackMat = toon({ color: '#1e1e22' });
const stackBandMat = toon({ color: '#a83a2a' });
const wheelMat = toon({ color: '#8a6a3a' });
const paddleMat = toon({ color: '#c8a860' }); // FIX (round H2): was '#a08048' — the blades were the same brown as the drum and read as part of the disc; now light wood, so the paddles stand out
const goldMat = toon({ color: '#d9a845' });
const hatMat = toon({ color: '#2e3a55' }); // FIX (round H2): was '#1e2e4a' — read as flat black; now a dark navy that holds its shape under the firelight
const blackClothMat = toon({ color: '#141416' });
const prairieGrassMat = texM(P.grass(6), 40, 40);
const prairieDirtMat = texM(P.dirt(7), 6, 30);
const flagMat = toon({ color: '#e8dcc0' }); // FIX (round H): was black on black — the flags are now cream, so they read against the black train
const boilerMat = toon({ color: '#5a554e' }); // FIX (round H4): was '#6a655c' — still read as red logs under the fire light. Now darker, and the fire light itself is paler (see story.js)
const patchMat = toon({ color: '#9a9a94' });
const coalMat = toon({ color: '#141414' });
const plankMat = texM(P.planks(1), 1, 6);
const timberMat = texM(P.beam(2), 1, 2);
const roofMat = texM(P.roof(9), 2, 2);
const stoneMat = texM(P.stone(4), 1, 1);
const houseWallMat = toon({ color: '#d8cbb2' });
const houseWall2Mat = toon({ color: '#c9b8a0' });
const houseRedMat = toon({ color: '#a83a2a' });
const interiorWallMat = toon({ color: '#c9b898' });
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
const whiteMat = toon({ color: '#f2f2ee' });
const skinMat = toon({ color: '#f5c9a0' });
const dirtMat = texM(P.dirt(7), 6, 30);
const poleMat = toon({ color: '#5a4a34' });
const railMat = toon({ color: '#3a3a3e' });
const sleeperMat = toon({ color: '#4a3524' });
const ballastMat = toon({ color: '#3a3630' });
const locoMat = toon({ color: '#1e1e22' });
const fireGlowMat = new THREE.MeshBasicMaterial({ color: '#ff8a30', transparent: true, opacity: 0, fog: false, depthWrite: false });
// FIX (round H): a dedicated hot-orange material for the firebox door panels
// (the shared fireGlowMat is driven to 0 outside the boiler shots).
const fireboxGlowMat = new THREE.MeshBasicMaterial({ color: '#ff8a30', transparent: true, opacity: 0.9, fog: false, depthWrite: false });
const flashMat = new THREE.MeshBasicMaterial({ color: '#fff2d8', transparent: true, opacity: 0, fog: false, depthWrite: false });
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
  // three LOW clouds over the river so the night sky is not a blank gradient.
  // They sit NORTH of the river (z -60..-80, past the boat) — never between
  // a camera and its subject (MSH lesson: low clouds in front of the hook
  // camera filled the frame as a peach wash).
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
// a big pale moon low over the river (a radial-gradient plane, billboarded
// with the clouds in renderFrame). Visible in the night shots only.
const moonCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 126);
  gr.addColorStop(0, 'rgba(250,244,220,1)'); gr.addColorStop(0.55, 'rgba(242,234,216,0.95)'); gr.addColorStop(0.75, 'rgba(220,210,190,0.45)'); gr.addColorStop(1, 'rgba(220,210,190,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return c;
})();
const moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 16),
  new THREE.MeshBasicMaterial({ map: P.tex(moonCanvas), transparent: true, opacity: 0.95, fog: false, depthWrite: false }));
// FIX (round H2): was 24m at (-35,12,-38) — a giant disc sitting ON the
// horizon, overlapping the bank and trees. Now 16m, higher and further back,
// so it reads as a big moon in the sky, clear of the horizon.
moonMesh.position.set(-35, 20, -50); moonMesh.userData.ndSkip = true; moonMesh.renderOrder = -1;
moonMesh.visible = false; scene.add(moonMesh); clouds.push(moonMesh);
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
// a bare tree: straight trunk + a few bare branches. The sway group is
// returned so worldState can sway it in the wind.
const bareTrees = [];
const bareTree = (x, z, h = 7, s = 1, parent = scene, baseY = DECK) => {
  const g = new THREE.Group(); g.position.set(x, baseY, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.12 * s, 0.22 * s, h * 0.6, 7), trunkMat, 0, h * 0.3, 0, g);
  const sway = new THREE.Group(); sway.position.set(0, h * 0.55, 0); g.add(sway);
  for (const [bx, bz, len, ang] of [[0.45, 0.1, 2.4, 0.7], [-0.2, 0.25, 1.7, -0.25], [0.1, -0.35, 2.0, 0.15], [-0.5, -0.1, 1.4, -0.6], [0.3, 0.3, 1.2, 0.45]]) {
    const b = add(new THREE.CylinderGeometry(0.05 * s, 0.08 * s, len, 5), branchMat, bx * h * 0.12, len * 0.4, bz * h * 0.12, sway, { cast: false });
    b.rotation.z = ang; b.rotation.x = -ang * 0.5;
  }
  bareTrees.push(sway); return g;
};
// a leafy spring tree (cottonwood): trunk + green canopy blobs. Sways like bareTree.
const leafyTree = (x, z, h = 8, s = 1, parent = scene, baseY = DECK) => {
  const g = new THREE.Group(); g.position.set(x, baseY, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.16 * s, 0.28 * s, h * 0.55, 7), trunkMat, 0, h * 0.28, 0, g);
  const sway = new THREE.Group(); sway.position.set(0, h * 0.55, 0); g.add(sway);
  const blobs = [[0, 1.2, 0, 1.9, leafMat], [1.1, 0.7, 0.4, 1.3, leafMat2], [-1.0, 0.8, -0.3, 1.4, leafMat], [0.2, 2.3, -0.5, 1.2, leafMat2], [-0.4, 0.5, 0.9, 1.1, leafMat]];
  for (const [bx, by, bz, br, bm] of blobs) {
    const b = add(new THREE.SphereGeometry(br * s, 10, 8), bm, bx * s, by * s, bz * s, sway, { cast: false });
    b.scale.y = 0.85;
  }
  bareTrees.push(sway); return g;
};
// a small house: walls, gable roof, chimney, two warm windows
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
// an 1865 side-wheel steamboat, built along the z axis with the bow at -z
// (heading north, upriver). Black hull, white two-deck superstructure, two
// tall black smokestacks, big side paddle wheels, rows of lit windows.
const makeSteamboat = (parent, x, z, rotY = 0) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; parent.add(g);
  add(tbox(5, 2.2, 24, 5), hullMat, 0, 1.9, 0, g); // hull
  const prow = add(tbox(3.6, 2.0, 3.2, 2), hullMat, 0, 1.85, -13.2, g);
  prow.rotation.y = Math.PI / 4; prow.scale.x = 0.72;
  add(tbox(4.6, 2.0, 1.2, 2), hullMat, 0, 1.8, 12.3, g); // stern
  add(tbox(5.2, 0.25, 24, 1), woodMat, 0, 3.05, 0, g, { cast: false }); // main deck
  add(tbox(4.4, 1.5, 18, 2), cabinMat, 0, 3.9, 0, g); // cabin deck (white superstructure)
  add(tbox(4.6, 0.2, 19, 1), woodMat, 0, 4.75, 0, g, { cast: false }); // hurricane deck — FIX (round A): white paint read as a grey runway at night
  add(tbox(2.2, 1.2, 2, 1), whitePaintMat, 0, 5.45, -8.5, g); // pilothouse on the hurricane deck
  for (const wz of [-1, 1]) {
    const pw = add(tbox(0.06, 0.6, 1.2, 1), new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }), wz * 1.12, 5.45, -8.5, g, { cast: false });
    pw.userData.ndSkip = true;
  }
  // lit cabin windows, both sides, two rows
  for (const sz of [-1, 1]) for (const wz of [-8, -6, -4, -2, 0, 2, 4, 6, 8]) {
    const win = add(tbox(0.06, 0.6, 0.9, 1), new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }), sz * 2.22, 3.9, wz, g, { cast: false });
    win.userData.ndSkip = true;
  }
  // railings along the hurricane deck edges
  for (const sz of [-1, 1]) {
    add(tbox(0.08, 0.5, 19, 1), woodMat, sz * 2.28, 5.1, 0, g, { cast: false });
    add(tbox(0.08, 0.08, 19, 1), woodMat, sz * 2.28, 5.35, 0, g, { cast: false });
  }
  // two tall smokestacks (groups, so worldState can tilt them)
  const stacks = [];
  for (const sx of [-1.2, 1.2]) {
    const sg = new THREE.Group(); sg.position.set(sx, 4.85, -4); g.add(sg);
    add(new THREE.CylinderGeometry(0.55, 0.6, 5.6, 12), stackMat, 0, 2.8, 0, sg);
    add(new THREE.CylinderGeometry(0.58, 0.58, 0.5, 12), stackBandMat, 0, 4.6, 0, sg, { cast: false });
    add(new THREE.CylinderGeometry(0.62, 0.55, 0.3, 12), stackMat, 0, 5.7, 0, sg, { cast: false });
    stacks.push(sg);
  }
  // side paddle wheels (groups, so worldState can spin them)
  // FIX (round H): the paddles were buried INSIDE the drum (blades r 2.25,
  // drum r 2.3) and the drum was near-black, so the wheel never read at all.
  // Now the drum is smaller (r 1.9) and lighter, the blades stick out past it
  // (r 2.35) and the wheel reads as a wheel from the side.
  // FIX (round H2): the drum was r 1.9 and the blades were thin slivers
  // (0.16 tangential) in the same brown — the wheel read as a flat disc.
  // Now the drum is r 1.6, the blades are chunky paddles (0.5 tangential) in
  // light wood, and there are 6 dark spokes on the drum's outer face.
  const wheels = [];
  for (const wx of [-2.9, 2.9]) {
    const wg = new THREE.Group(); wg.position.set(wx, 2.6, 0); g.add(wg);
    const drum = add(new THREE.CylinderGeometry(1.6, 1.6, 0.6, 16), wheelMat, 0, 0, 0, wg, { cast: false });
    drum.rotation.z = Math.PI / 2;
    // a hub + spokes on the drum's outer face, so the wheel reads as a wheel, not a disc
    const hub = add(new THREE.CylinderGeometry(0.35, 0.35, 0.7, 10), paddleMat, 0, 0, 0, wg, { cast: false });
    hub.rotation.z = Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = add(tbox(0.05, 1.5, 0.12, 1), toon({ color: '#5c4630' }), 0.32, Math.sin(a) * 0.75, Math.cos(a) * 0.75, wg, { cast: false });
      sp.rotation.x = a;
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const blade = add(tbox(0.7, 0.55, 0.5, 1), paddleMat, 0, Math.sin(a) * 2.35, Math.cos(a) * 2.35, wg, { cast: false });
      blade.rotation.x = a;
    }
    // paddle-box hood over the top of the wheel (the lower two-thirds stay open and visible).
    // NOTE: added to the boat group, NOT the spinning wheel group.
    // FIX (round H): raised to y 4.85 so the bigger blades (top of sweep y 5.22) stay under it.
    add(tbox(0.9, 0.7, 5.4, 1), woodMat, wx, 4.85, 0, g, { cast: false });
    wheels.push(wg);
  }
  // a coil of rope + crates on the main deck, fore and aft
  add(new THREE.CylinderGeometry(0.5, 0.55, 0.4, 10), woodMat, 1.5, 3.35, -10.5, g, { cast: false });
  add(tbox(0.9, 0.9, 0.9, 1), woodMat, -1.5, 3.6, 10.5, g);
  add(tbox(0.7, 0.7, 0.7, 1), woodMat, -1.4, 3.5, 9.2, g);
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), woodMat, 1.6, 3.6, 10.8, g);
  g.userData.stacks = stacks; g.userData.wheels = wheels;
  return g;
};
// a black funeral locomotive, draped in black cloth: loco + tender + three
// black cars. The group origin is at the track; the parent positions it.
const makeFuneralTrain = (parent, x, z) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  const boiler = add(new THREE.CylinderGeometry(0.9, 0.9, 4.2, 14), locoMat, -2, 3.1, 0, g);
  boiler.rotation.z = Math.PI / 2;
  // FIX (round H): the loco was a black silhouette — boiler bands, a brass
  // dome, a headlamp and a cowcatcher, so the locomotive reads as a locomotive.
  for (const bx of [-3.4, -2, -0.6]) {
    const band = add(new THREE.CylinderGeometry(0.93, 0.93, 0.4, 14), brassMat, bx, 3.1, 0, g, { cast: false }); // FIX (round H5): was 0.25 thick — too subtle on the black boiler in shade; now 0.4, so the bands read as rings
    band.rotation.z = Math.PI / 2;
  }
  const cow = add(tbox(0.1, 1.0, 1.8, 1), ironMat, 0.45, 2.4, 0, g, { cast: false }); // cowcatcher at the front
  cow.rotation.z = -0.5;
  const lampBody = add(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 10), brassMat, 0.3, 3.9, 0, g, { cast: false });
  lampBody.rotation.z = Math.PI / 2;
  const lampFace = add(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 10), new THREE.MeshBasicMaterial({ color: '#ffe9a8', fog: true }), 0.42, 3.9, 0, g, { cast: false });
  lampFace.rotation.z = Math.PI / 2; lampFace.userData.ndSkip = true;
  add(tbox(2.2, 2.6, 2.6, 1), locoMat, -4.6, 3.3, 0, g); // cab
  add(tbox(2.4, 0.3, 2.8, 1), blackClothMat, -4.6, 4.7, 0, g, { cast: false }); // black-draped cab roof
  add(new THREE.CylinderGeometry(0.22, 0.3, 1.3, 8), locoMat, 0.2, 4.5, 0, g); // chimney
  add(new THREE.ConeGeometry(0.34, 0.4, 8), locoMat, 0.2, 5.2, 0, g, { cast: false });
  const dome = add(new THREE.SphereGeometry(0.5, 10, 8), brassMat, -1.2, 4.0, 0, g, { cast: false }); // FIX (round H): was black cloth — now brass, so it reads
  dome.scale.y = 0.7;
  // black cloth draped over the boiler: a slab on top with skirts hanging down both sides
  add(tbox(4.2, 0.5, 2.1, 1), blackClothMat, -2, 4.05, 0, g, { cast: false });
  for (const sz of [-1, 1]) add(tbox(4.2, 0.9, 0.1, 1), blackClothMat, -2, 3.6, sz * 1.02, g, { cast: false });
  add(tbox(2.6, 1.5, 2.2, 1), locoMat, -7.2, 2.9, 0, g); // tender
  const coal = add(new THREE.SphereGeometry(1.0, 10, 8), coalMat, -7.2, 3.7, 0, g, { cast: false }); coal.scale.set(1.2, 0.45, 0.9);
  for (const wx of [-3.4, -1.8, -0.4, -6.4, -8.0]) for (const wz of [-1.0, 1.0]) {
    const wh = add(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 10), ironMat, wx, 2.55, wz, g, { cast: false }); // FIX (round H): was coal-black — now iron grey, so the wheels read
    wh.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 3; i++) {
    const cx = -11.5 - i * 7.5;
    const car = new THREE.Group(); car.position.set(cx, 0, 0); g.add(car);
    add(tbox(7, 2.6, 2.6, 1), blackClothMat, 0, 3.7, 0, car); // black-draped car
    add(tbox(7.2, 0.25, 2.8, 1), blackClothMat, 0, 5.1, 0, car, { cast: false }); // draped roof
    // FIX (round H): drape folds — thin vertical strips, slightly lighter than
    // the black cloth, so the drape reads as folded cloth, not a black slab.
    for (const wz of [-1.32, 1.32]) for (const fx of [-2.8, -1.4, 0, 1.4, 2.8]) {
      add(tbox(0.2, 2.4, 0.05, 1), toon({ color: '#454550' }), fx, 3.7, wz, car, { cast: false }); // FIX (round H2): was 0.12 wide '#3a3a40' — too subtle; now wider and lighter, so the folds read
    }
    for (const wz of [-1.0, 1.0]) for (const wx of [-2.6, -1.3, 0, 1.3, 2.6]) {
      const wh = add(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 10), ironMat, wx, 2.55, wz, car, { cast: false });
      wh.rotation.x = Math.PI / 2;
    }
  }
  return g;
};
// opaque crossed flame tongues (Halifax lesson: the flameTongue texture's
// transparent fringe read as giant pink triangles; solid-colour crossed
// ShapeGeometry reads as fire from every angle).
const flameTongueGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 1.0);
  s.bezierCurveTo(0.12, 0.7, 0.28, 0.5, 0.27, 0.25);
  s.bezierCurveTo(0.26, 0.1, 0.15, 0.0, 0, 0.0);
  s.bezierCurveTo(-0.15, 0.0, -0.26, 0.1, -0.27, 0.25);
  s.bezierCurveTo(-0.28, 0.5, -0.12, 0.7, 0, 1.0);
  return new THREE.ShapeGeometry(s);
})();
const makeFlames = (parent, spots) => {
  const out = [];
  for (const [fx, fy, fz, fs] of spots) {
    const g = new THREE.Group();
    g.position.set(fx, fy, fz);
    const outer = new THREE.MeshBasicMaterial({ color: '#e86a16', fog: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const inner = new THREE.MeshBasicMaterial({ color: '#ffc838', fog: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    for (let j = 0; j < 2; j++) {
      const o = new THREE.Mesh(flameTongueGeo, outer); o.rotation.y = j * Math.PI / 2; o.userData.ndSkip = true; g.add(o);
      const n = new THREE.Mesh(flameTongueGeo, inner); n.scale.setScalar(0.55); n.position.y = 0.05; n.rotation.y = j * Math.PI / 2 + 0.4; n.userData.ndSkip = true; g.add(n);
    }
    g.userData.outer = outer; g.userData.inner = inner; g.userData.ndSkip = true; g.userData.baseScale = fs; g.visible = false;
    parent.add(g); out.push(g);
  }
  return out;
};
const makeSmoke = (parent, spots) => {
  const out = [];
  for (const [sx, sy, sz, ss] of spots) {
    // crossed pair, so the puff reads from every camera angle (a single
    // +z-facing plane vanishes edge-on from the east cameras in shots 2/7)
    const g = new THREE.Group(); g.position.set(sx, sy, sz); g.userData.ndSkip = true; parent.add(g);
    for (let j = 0; j < 2; j++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), paleSmokeMat());
      m.rotation.y = j * Math.PI / 2;
      m.userData.ndSkip = true; m.renderOrder = 1; g.add(m);
    }
    g.userData.baseScale = ss; g.scale.setScalar(ss);
    out.push(g);
  }
  return out;
};


// ---------- The Mississippi (shots 1, 2, 3, 7, 8, 10, 11) ----------
// Brown flood water x -90..90, z -90..90 at y 1.6; grassy banks west
// (x -90..-22) and east (x 22..90); hills closing the horizon north and south.
// The river runs north-south; the boat heads NORTH (upriver, -z).
// FIX (round H): the river is now the water SHADER (noise ripples, current
// streaks, per-light glint) instead of a flat toon plane — the flat brown
// plane read as dry land in shots 10/11. The three thin glint planes are
// GONE: at grazing angles they read as stray lines spanning the frame
// (shots 1, 3, 8, 10). The plane is 400x400 so its far edge never shows.
const riverGroup = new THREE.Group(); scene.add(riverGroup);
const riverPlane = add(new THREE.PlaneGeometry(400, 400), waterMat, 0, 1.6, 0, riverGroup, { cast: false });
riverPlane.rotation.x = -Math.PI / 2;
riverPlane.userData.nd = waterNd;
// drifting flood debris on the river (planks, a barrel, a branch) — it dresses
// the lower water in shots 1/2/7/8/10 and gives the current something to carry.
const riverDebris = new THREE.Group(); riverGroup.add(riverDebris);
for (const [dx, dz, dr, ds] of [[-6, -14, 0.4, 1], [5, -22, 1.2, 1.3], [-10, 8, 2.1, 0.8], [9, 18, 0.9, 1.1], [-3, 28, 1.8, 1], [12, -38, 0.2, 1.2], [-14, -32, 2.6, 0.9], [3, 42, 1.5, 1]]) {
  const p = add(tbox(1.4 * ds, 0.1, 0.5 * ds, 1), woodMat, dx, 1.66, dz, riverDebris, { cast: false });
  p.rotation.y = dr; p.userData.driftZ = dz;
}
for (const [bx, bz] of [[-8, 22], [7, -30]]) {
  const b = add(new THREE.CylinderGeometry(0.35, 0.35, 0.8, 10), woodMat, bx, 1.7, bz, riverDebris, { cast: false });
  b.rotation.z = Math.PI / 2; b.rotation.y = 0.5; b.userData.driftZ = bz;
}
{
  const br = add(new THREE.CylinderGeometry(0.09, 0.14, 3.2, 6), branchMat, -12, 1.68, -6, riverDebris, { cast: false });
  br.rotation.z = Math.PI / 2; br.rotation.y = 0.7; br.userData.driftZ = -6;
  const br2 = add(new THREE.CylinderGeometry(0.06, 0.09, 1.4, 6), branchMat, -11.2, 1.7, -6.4, riverDebris, { cast: false });
  br2.rotation.z = Math.PI / 2; br2.rotation.y = 1.9; br2.userData.driftZ = -6.4;
}
const westBank = add(new THREE.PlaneGeometry(68, 180), bankGrassMat, -56, DECK, 0, riverGroup, { cast: false });
westBank.rotation.x = -Math.PI / 2;
const eastBank = add(new THREE.PlaneGeometry(68, 180), bankGrassMat, 56, DECK, 0, riverGroup, { cast: false });
eastBank.rotation.x = -Math.PI / 2;
const farGround = add(new THREE.PlaneGeometry(2000, 2000), farGroundMat, 0, 1.5, 0, riverGroup, { cast: false });
farGround.rotation.x = -Math.PI / 2;
// hills closing the horizon (half-buried spheres)
{ const r = P.rng(71);
  for (const [hx, hz, hr, hs] of [[-95, -30, 42, 0.42], [-70, 60, 36, 0.38], [85, -40, 44, 0.45], [95, 55, 38, 0.4], [0, -95, 48, 0.35], [-30, -90, 40, 0.4], [45, -95, 42, 0.42], [-110, 10, 40, 0.4], [110, 0, 40, 0.4], [0, 95, 46, 0.38]]) {
    const hill = add(new THREE.SphereGeometry(hr, 16, 12), hr > 40 ? riverHillFarMat : riverHillMat, hx, DECK - hr * hs * 0.55, hz, riverGroup, { cast: false });
    hill.scale.y = hs;
  }
}
// leafy cottonwoods along both banks
for (const [tx, tz, th] of [[-26, -14, 9], [-30, 14, 10], [-38, 2, 8], [26, -18, 9], [30, 22, 10], [-24, 28, 8], [24, -2, 9], [-34, -30, 9], [34, 38, 8]]) leafyTree(tx, tz, th, 1, riverGroup);
// FIX (round H): a distant treeline on the far north bank (z -40..-55) so the
// top of the deck shot (shot 3) is not empty dark water. Kept OUT of the
// boat/town corridor (x -30..+40) so it never blocks the Memphis shot.
for (const [tx, tz, th] of [[-45, -45, 9], [-32, -50, 10], [48, -48, 9], [58, -42, 10], [-58, -40, 8], [62, -55, 9]]) leafyTree(tx, tz, th, 1, riverGroup);
// ---------- Memphis (east bank, shot 8) ----------
// A small river town: houses with a few lit windows, a church spire, trees.
const townGroup = new THREE.Group(); scene.add(townGroup);
makeHouse(townGroup, 32, -22, 4.5, 4, 2.8, houseWallMat, 0.3);
makeHouse(townGroup, 40, -30, 4, 3.5, 2.6, houseWall2Mat, -0.2);
makeHouse(townGroup, 30, -38, 4, 3.5, 2.6, houseWallMat, 0.1);
makeHouse(townGroup, 44, -42, 5, 4, 3, houseWall2Mat, 0.5);
makeHouse(townGroup, 36, -14, 4, 3.5, 2.6, houseWallMat, -0.4);
// FIX (round H2): was (26,-48),(30,-56),(38,-52) — too far east to share
// the frame with the boat from the new river camera. Now (20,-52),(22,-58),
// (26,-54), closer to the boat's latitude, so the town reads beside it.
makeHouse(townGroup, 20, -52, 4, 3.5, 2.6, houseWall2Mat, 0.15);
makeHouse(townGroup, 22, -58, 4.5, 4, 2.8, houseWallMat, -0.3);
makeHouse(townGroup, 26, -54, 4, 3.5, 2.6, houseWall2Mat, 0.4);
{
  const Cg = new THREE.Group(); Cg.position.set(42, DECK, -28); townGroup.add(Cg);
  add(tbox(5, 4, 7, 2), houseWallMat, 0, 2, 0, Cg);
  gableRoof(5, 2, 7.3, roofMat, 0, 4, 0, Cg, houseWallMat);
  add(new THREE.ConeGeometry(1.4, 6, 4), houseRedMat, 0, 8, -2, Cg);
  for (const wx of [-1.5, 1.5]) {
    const win = add(tbox(0.8, 1.4, 0.06, 1), new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }), wx, 2.2, 3.52, Cg, { cast: false });
    win.userData.ndSkip = true;
  }
}
for (const [tx, tz, th] of [[28, -26, 8], [46, -34, 9], [34, -44, 7]]) leafyTree(tx, tz, th, 1, townGroup);
// ---------- The Sultana (shots 1, 2, 3, 7, 8, 10) ----------
const sultana = makeSteamboat(scene, 0, 0, 0);
const sultanaStacks = sultana.userData.stacks;
const sultanaWheels = sultana.userData.wheels;
// crates on the hurricane deck for the sitting soldiers in shot 3
for (const [cx, cz] of [[-1.5, 5.5], [1.5, 5.5], [-1.5, 8], [1.5, 8]]) {
  add(tbox(0.8, 0.75, 0.8, 1), woodMat, cx, 5.22, cz, sultana);
}
// FIX (round H): bow dressing on the hurricane deck, so the top of the deck
// shot (shot 3) is not empty deck — crates, a rope coil and a barrel by the pilothouse.
add(tbox(0.8, 0.75, 0.8, 1), woodMat, -1.5, 5.22, -10.5, sultana);
add(tbox(0.7, 0.7, 0.7, 1), woodMat, 1.5, 5.2, -11, sultana);
add(new THREE.CylinderGeometry(0.45, 0.5, 0.35, 10), woodMat, 0, 5.05, -9.5, sultana, { cast: false });
add(new THREE.CylinderGeometry(0.35, 0.35, 0.8, 10), woodMat, 1.6, 5.25, -6.5, sultana, { cast: false });
// midship blast: a big flat white-orange flash + crossed fire tongues at the
// boat's middle (visible in shot 2 on "exploded", and in shot 10 as the hull burns)
const blastFlash = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.5), flashMat);
blastFlash.position.set(0, 4.5, 0); blastFlash.rotation.y = Math.PI / 2; // faces the east camera in shot 2
blastFlash.userData.ndSkip = true; blastFlash.renderOrder = 2; blastFlash.visible = false;
sultana.add(blastFlash);
const midFlames = makeFlames(sultana, [[-0.8, 4.5, 0, 3.0], [0.4, 4.6, 0.6, 3.4], [0, 4.5, -0.8, 2.8], [2.4, 3.2, 0.5, 2.0], [-2.4, 3.2, -0.5, 2.0]]);
// FIX (round H2): the tongues were tall and narrow (uniform scale 3.6-4.4),
// so the burst read as one giant candle teardrop. Now the tongues are WIDE
// and SHORT (5.5x1.7 white, 6.5x2 orange) and the group sits lower (y 5.5,
// just above the cabin roof) — a flat orange-and-white blast across the
// boat's middle, not a vertical flame.
const blastBurst = (() => {
  const g = new THREE.Group(); g.position.set(0, 5.5, 0); g.userData.ndSkip = true; sultana.add(g);
  const mk = (col, sx, sy, ry) => {
    const m = new THREE.MeshBasicMaterial({ color: col, fog: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(flameTongueGeo, m); mesh.scale.set(sx, sy, 1); mesh.rotation.y = ry; mesh.userData.ndSkip = true; g.add(mesh); return m;
  };
  const mats = [];
  for (let j = 0; j < 3; j++) mats.push(mk('#fff6e0', 5.5, 1.7, j * Math.PI / 3));
  for (let j = 0; j < 3; j++) mats.push(mk('#ff7a18', 6.5, 2.0, j * Math.PI / 3 + 0.5));
  g.userData.mats = mats; g.visible = false; return g;
})();
// FIX (round H): blast debris — dark chunks of deck and timber thrown out of
// the midship blast, flying outward while blastK is up (f147-194).
const blastDebris = [];
for (const [dx, dy, dz, ds] of [[1, 0.9, 0.4, 0.5], [-1, 1, -0.3, 0.4], [0.4, 1.1, -1, 0.45], [-0.5, 0.8, 1, 0.35], [1.2, 0.7, -0.8, 0.3], [-1.1, 1.2, 0.6, 0.4]]) {
  const d = add(tbox(0.4 * ds, 0.25 * ds, 0.3 * ds, 1), darkWoodMat, 0, 5, 0, sultana, { cast: false });
  d.userData.dir = [dx, dy, dz]; d.visible = false; blastDebris.push(d);
}
const midSmoke = makeSmoke(sultana, [[0, 8, 0, 4], [0.8, 11, -0.5, 5], [-0.6, 14, 0.5, 6.5]]); // FIX (round H2): was 5/6.5/8 — a huge white pillar dominating the sinking shot; now smaller
// foam at the paddle wheels where they churn the flood water
const wheelFoam = makeSmoke(sultana, [[-3.4, 1.9, 1.5, 2.5], [3.4, 1.9, 1.5, 2.5], [-3.4, 1.9, -1.5, 2.5], [3.4, 1.9, -1.5, 2.5]]);
// ---------- Below deck (shot 4) ----------
// Interior set at x 60-76, z -8..4, floor y 2. The ceiling SAGS (two sloped
// slabs meeting low at the centre) and is propped with timbers. Open on the
// south side (the camera sits in the opening, as in the Halifax office).
const belowDeckGroup = new THREE.Group(); scene.add(belowDeckGroup);
{
  const Bg = belowDeckGroup;
  add(tbox(16, 0.2, 12, 2), timberMat, 68, 1.95, -2, Bg, { cast: false }); // floor x 60-76, z -8..4
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 60, 3.7, -2, Bg); // west wall
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 76, 3.7, -2, Bg); // east wall
  add(tbox(16, 3.4, 0.2, 2), interiorWallMat, 68, 3.7, -8, Bg); // north wall
  // sagging ceiling: two slabs sloping down to a low centre beam at y 4.5
  const ceilL = add(tbox(8.6, 0.15, 12, 2), timberMat, 64, 4.95, -2, Bg, { cast: false });
  ceilL.rotation.z = 0.11;
  const ceilR = add(tbox(8.6, 0.15, 12, 2), timberMat, 72, 4.95, -2, Bg, { cast: false });
  ceilR.rotation.z = -0.11;
  add(tbox(0.4, 0.3, 12, 1), timberMat, 68, 4.5, -2, Bg, { cast: false }); // centre beam
  // propping timbers: vertical beams from floor to the sagging ceiling
  // FIX (round H2): the (72,0)/(72,3) east posts and the (68,2) centre post
  // stood between the camera and the soldiers, hiding 6 of the 10 men. The
  // east posts are gone and the centre post moved to the north wall (68,-4),
  // so the room's centre is open and the soldiers read.
  for (const [tx, tz] of [[62, -6.2], [64, 0], [64, 3], [67, -6.2], [68, -4], [72, -6.2]]) {
    const h = tx === 68 || tx === 67 ? 2.5 : 2.9;
    add(tbox(0.28, h, 0.28, 1), timberMat, tx, 2 + h / 2, tz, Bg);
  }
  // barrels, crates and sacks dressing the hold
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), woodMat, 61.5, 2.45, -6.5, Bg);
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), woodMat, 62.5, 2.45, -6.2, Bg);
  add(tbox(0.9, 0.9, 0.9, 1), woodMat, 74.5, 2.45, -6.5, Bg);
  add(tbox(0.7, 0.7, 0.7, 1), woodMat, 74.3, 2.35, 3.2, Bg);
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), woodMat, 61.8, 2.45, 3.0, Bg);
  for (const [sx, sz, ss] of [[63, -3, 0.5], [70, -6, 0.6], [73, 1, 0.5]]) {
    const sack = add(new THREE.SphereGeometry(ss, 8, 6), leveeMat, sx, 2.3, sz, Bg, { cast: false });
    sack.scale.y = 0.6;
  }
  // FIX (round H): more hold dressing, so the deck reads crowded — bedrolls
  // along the west wall, a crate stack and a barrel in the foreground (south),
  // hanging coats on the north wall, a rope coil by the east wall.
  for (const [rx, rz, ry] of [[61.2, -2, 0.3], [61.2, -0.5, 1.2], [61.2, 1, 2.0]]) {
    const roll = add(new THREE.CylinderGeometry(0.18, 0.18, 0.9, 8), darkWoodMat, rx, 2.2, rz, Bg, { cast: false });
    roll.rotation.z = Math.PI / 2; roll.rotation.y = ry;
  }
  add(tbox(0.8, 0.8, 0.8, 1), woodMat, 73.8, 2.4, 2.2, Bg);
  add(tbox(0.7, 0.7, 0.7, 1), woodMat, 73.7, 3.15, 2.2, Bg, { cast: false });
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), woodMat, 71.5, 2.45, 3.4, Bg);
  for (const [cx, cz] of [[70.5, -7.7], [73, -7.7]]) {
    add(tbox(0.5, 0.9, 0.08, 1), toon({ color: '#2e3a55' }), cx, 3.6, cz, Bg, { cast: false }); // hanging coat
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 5), ironMat, cx, 4.15, cz, Bg, { cast: false });
  }
  const coil = add(new THREE.CylinderGeometry(0.4, 0.45, 0.3, 10), woodMat, 75, 2.2, -1, Bg, { cast: false });
  coil.rotation.x = 0;
  // a hanging lantern: chain + warm lamp.
  // FIX (round H): was at (68, 3.6, 0) — dead centre, where it bisected the
  // plaque AND hid the middle soldier's face. Now it hangs high by the west
  // wall (61.3, 4.1, -3.5), above the men's heads and clear of the plaque.
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 5), ironMat, 61.3, 4.5, -3.5, Bg, { cast: false });
  add(new THREE.SphereGeometry(0.16, 8, 8), windowWarmMat, 61.3, 4.0, -3.5, Bg, { cast: false });
  add(new THREE.CylinderGeometry(0.11, 0.19, 0.18, 12), lampMat, 61.3, 4.1, -3.5, Bg, { cast: false });
  // a dirt ground plane outside the open south side, so the camera foreground
  // is ground, not void
  // FIX (round H2): was light plank wood — read as a big empty floor. Now
  // dark dirt, with a sack and a bedroll in the foreground (south), dressing
  // the dirt at the bottom of the frame.
  add(new THREE.PlaneGeometry(20, 14), dirtMat, 68, 2.0, 11, Bg, { cast: false }).rotation.x = -Math.PI / 2;
  const sackFg = add(new THREE.SphereGeometry(0.35, 8, 6), leveeMat, 69, 2.3, 6, Bg, { cast: false });
  sackFg.scale.y = 0.6;
  const rollFg = add(new THREE.CylinderGeometry(0.18, 0.18, 0.9, 8), darkWoodMat, 70.5, 2.2, 5, Bg, { cast: false });
  rollFg.rotation.z = Math.PI / 2; rollFg.rotation.y = 0.6;
}
// the "LICENSED FOR 376" plaque on the north wall, above the timbers
// FIX (round H2): was x 64.5 — the board's right end was cut at the frame
// edge. Now x 63.5, so the whole board (61.5-65.5) is in frame.
const licenseBoard = wallSign('LICENSED FOR 376', 4.0, 0.9, 63.5, 4.0, -7.88, belowDeckGroup); // FIX (round D): was (3.2, 67) — still cut at the right edge
licenseBoard.visible = false;
// ---------- The pilothouse (shot 5) ----------
// Interior set at x 80-92, z -6..6, floor y 2, ceiling y 5.2. The north wall
// has a big window opening; outside it a dock and a gangplank run down to the
// river, where soldiers line up to board. Open on the south side.
const pilothouseGroup = new THREE.Group(); scene.add(pilothouseGroup);
{
  const Pg = pilothouseGroup;
  add(tbox(12, 0.2, 12, 2), timberMat, 86, 1.95, 0, Pg, { cast: false }); // floor x 80-92, z -6..6
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 80, 3.7, 0, Pg); // west wall
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 92, 3.7, 0, Pg); // east wall
  add(tbox(12, 0.2, 12, 2), interiorWallMat, 86, 5.3, 0, Pg, { cast: false }); // ceiling
  // north wall with a big window opening (x 81.5-88.5, y 2.6-4.4)
  add(tbox(1.5, 3.4, 0.2, 2), interiorWallMat, 80.75, 3.7, -6, Pg); // west segment
  add(tbox(3.5, 3.4, 0.2, 2), interiorWallMat, 90.25, 3.7, -6, Pg); // east segment
  add(tbox(7, 0.9, 0.2, 2), interiorWallMat, 85, 4.85, -6, Pg); // lintel above the window
  add(tbox(7, 0.6, 0.2, 2), interiorWallMat, 85, 2.3, -6, Pg); // sill below the window
  add(tbox(7.2, 0.12, 0.3, 1), timberMat, 85, 2.62, -6, Pg, { cast: false }); // window sill board
  // the ship's wheel: torus + spokes + stand, north of Mason
  const wheel = new THREE.Group(); wheel.position.set(82.5, 3.3, -4.5); Pg.add(wheel);
  add(new THREE.TorusGeometry(0.55, 0.06, 8, 20), woodMat, 0, 0, 0, wheel, { cast: false });
  for (const a of [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4]) {
    const sp = add(tbox(1.1, 0.06, 0.06, 1), woodMat, 0, 0, 0, wheel, { cast: false });
    sp.rotation.z = a;
  }
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 8), brassMat, 0, 0, 0, wheel, { cast: false }).rotation.x = Math.PI / 2;
  add(tbox(0.18, 1.1, 0.18, 1), darkWoodMat, 82.5, 2.55, -4.5, Pg, { cast: false }); // wheel stand
  // coin stack on the window sill + a ledger (Mason, paid per head)
  // FIX (round H2): was r 0.16, 0.05 thick — two tiny yellow boxes. Now
  // r 0.22, 0.07 thick, 8 and 6 high, so the stacks read as gold coins.
  for (let i = 0; i < 8; i++) add(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 12), goldMat, 84.2, 2.72 + i * 0.07, -5.8, Pg, { cast: false });
  for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 12), goldMat, 84.9, 2.72 + i * 0.07, -5.8, Pg, { cast: false });
  for (const [lx, lz] of [[83.6, -5.7], [85.4, -5.9], [84.5, -5.6]]) add(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 12), goldMat, lx, 2.7, lz, Pg, { cast: false });
  add(tbox(0.5, 0.08, 0.35, 1), darkWoodMat, 81.9, 2.68, -5.8, Pg, { cast: false }); // ledger
  // FIX (round H): dress the bare pilothouse walls — a harbour chart and a
  // river chart on the west wall, a speaking tube by the wheel, a coat on a
  // peg, and a framed picture on the east wall.
  const chartMat = new THREE.MeshBasicMaterial({ map: P.tex(P.harbourMap(71)), fog: true });
  const chart1 = add(new THREE.PlaneGeometry(1.1, 1.3), chartMat, 80.12, 3.6, -2, Pg, { cast: false });
  chart1.rotation.y = Math.PI / 2; chart1.userData.ndSkip = true;
  const chart2 = add(new THREE.PlaneGeometry(0.9, 1.1), chartMat, 80.12, 3.5, 1.5, Pg, { cast: false });
  chart2.rotation.y = Math.PI / 2; chart2.userData.ndSkip = true;
  const chart3 = add(new THREE.PlaneGeometry(0.9, 1.1), chartMat, 91.88, 3.5, 2, Pg, { cast: false });
  chart3.rotation.y = -Math.PI / 2; chart3.userData.ndSkip = true;
  // speaking tube: a brass pipe from the ceiling down beside the wheel, with a flared mouth
  // FIX (round H2): was at (84.5,4.5,-4.5) — the same spot as the lamp, so
  // the two read as one long pole with an arrow. Now on the east wall
  // (91.5,4.5,-4.5), with a wall bracket, clear of the lamp.
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), brassMat, 91.5, 4.5, -4.5, Pg, { cast: false });
  add(new THREE.CylinderGeometry(0.12, 0.05, 0.25, 8), brassMat, 91.5, 3.7, -4.5, Pg, { cast: false });
  add(tbox(0.4, 0.06, 0.06, 1), brassMat, 91.7, 4.9, -4.5, Pg, { cast: false }); // wall bracket
  // a coat on a peg on the east wall + a framed picture beside it
  add(tbox(0.5, 0.9, 0.08, 1), toon({ color: '#2e3a55' }), 91.88, 3.6, -2, Pg, { cast: false });
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 5), ironMat, 91.88, 4.15, -2, Pg, { cast: false });
  add(tbox(0.7, 0.9, 0.06, 1), woodMat, 91.88, 3.6, 0.5, Pg, { cast: false });
  add(new THREE.PlaneGeometry(0.5, 0.7), chartMat, 91.84, 3.6, 0.5, Pg, { cast: false }).rotation.y = -Math.PI / 2;
  // FIX (round H2): the camera is now INSIDE the room at (89.5,4,1.5), so
  // the chest/coil/bucket/bench move to the east and north — they dress the
  // floor foreground without sitting on the lens.
  add(tbox(1.0, 0.5, 0.6, 1), woodMat, 90, 2.25, -2.5, Pg);
  add(tbox(1.04, 0.08, 0.64, 1), darkWoodMat, 90, 2.52, -2.5, Pg, { cast: false });
  add(new THREE.CylinderGeometry(0.4, 0.45, 0.3, 10), woodMat, 87.5, 2.2, -2, Pg, { cast: false });
  // FIX (round H5): was (87.5,2.2,-2) — east, out of frame from the SW-corner
  // camera, so the floor foreground was empty. Now (82,2.15,-1), 2.5 m from
  // the camera at the bottom-centre, dressing the foreground floor.
  // FIX (round H6): was dark wood — invisible on the dark floor in Mason's
  // shadow. Now tan rope, so the coil reads.
  add(new THREE.CylinderGeometry(0.4, 0.45, 0.12, 10), toon({ color: '#c8a860' }), 82, 2.15, -1, Pg, { cast: false });
  // FIX (round H4): was (89,2.2,-3) — east, out of frame from the SW-corner
  // camera, so the floor foreground was empty. Was (82.5,2.2,0.5) — 1.5 m
  // from the camera, below the bottom edge. Now (84,2.2,-1.5), 3 m from
  // the camera, at the bottom of the frame.
  add(new THREE.CylinderGeometry(0.25, 0.2, 0.4, 10), ironMat, 84, 2.2, -1.5, Pg, { cast: false });
  // a bench, a lantern and a compass binnacle
  add(tbox(1.6, 0.08, 0.5, 1), darkWoodMat, 91, 2.5, -3.5, Pg, { cast: false });
  add(tbox(1.6, 0.5, 0.08, 1), darkWoodMat, 91, 2.8, -3.25, Pg, { cast: false });
  // FIX (round H): the lamp was a floating yellow ball on a stick — now it has
  // a proper shade (a cone over the bulb) and a cord to the ceiling.
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 5), ironMat, 84, 4.95, -4.5, Pg, { cast: false });
  add(new THREE.CylinderGeometry(0.07, 0.22, 0.18, 12), lampMat, 84, 4.62, -4.5, Pg, { cast: false }); // shade
  add(new THREE.SphereGeometry(0.09, 8, 8), windowWarmMat, 84, 4.5, -4.5, Pg, { cast: false }); // bulb below the shade
  add(new THREE.CylinderGeometry(0.25, 0.3, 0.7, 10), brassMat, 80.8, 2.35, -4.5, Pg, { cast: false }); // binnacle
  const binnTop = add(new THREE.SphereGeometry(0.2, 10, 8), windowWarmMat, 80.8, 2.75, -4.5, Pg, { cast: false });
  binnTop.scale.y = 0.7;
  // the dock outside the north window + the gangplank up to the boat
  add(new THREE.PlaneGeometry(10, 8), plankMat, 82, 2.0, -10, Pg, { cast: false }).rotation.x = -Math.PI / 2;
  for (const [px, pz] of [[77.5, -13.5], [86.5, -13.5], [77.5, -6.5], [86.5, -6.5]]) {
    add(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 8), darkWoodMat, px, 1.5, pz, Pg, { cast: false });
  }
  const plank = add(tbox(1.2, 0.08, 6.5, 1), woodMat, 82, 2.3, -9, Pg, { cast: false });
  plank.rotation.x = 0.1;
  // dark water beyond the dock, so the window view is river, not sky void
  const pw = add(new THREE.PlaneGeometry(30, 20), riverMat, 82, 1.6, -24, Pg, { cast: false });
  pw.rotation.x = -Math.PI / 2;
  // a dirt ground plane outside the open south side
  add(new THREE.PlaneGeometry(16, 10), plankMat, 86, 2.0, 11, Pg, { cast: false }).rotation.x = -Math.PI / 2;
}
// ---------- The boiler room (shots 6, 9) ----------
// Interior set at x 60-76, z 10..22, floor y 2, ceiling y 5.2. Three horizontal
// boilers running fore-aft (axis along z) so their round ends face the camera
// through the open south side; the middle one's south end carries the thin grey
// patch plate over a bulge. Coal pile, pipes, firebox glow, workbench.
// (Round E: the boilers ran along x and the nearest one blocked every camera.)
const boilerGroup = new THREE.Group(); scene.add(boilerGroup);
let bulgeMesh, patchMesh;
{
  const Gg = boilerGroup;
  add(tbox(16, 0.2, 12, 2), timberMat, 68, 1.95, 16, Gg, { cast: false }); // floor x 60-76, z 10..22
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 60, 3.7, 16, Gg); // west wall
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 76, 3.7, 16, Gg); // east wall
  add(tbox(16, 3.4, 0.2, 2), interiorWallMat, 68, 3.7, 10, Gg); // north wall
  add(tbox(16, 0.2, 12, 2), interiorWallMat, 68, 5.3, 16, Gg, { cast: false }); // ceiling
  // three boilers: horizontal cylinders, axis along z, at x 65.5 / 68 / 70.5,
  // centres y 2.9, z 16 (ends z 11.5 and 20.5)
  // FIX (round H): rivet bands around each barrel, a pressure gauge on each
  // south end cap, and a steam pipe along the tops — so the boilers read as
  // boilers, not red logs.
  const boilerXs = [65.5, 68, 70.5];
  for (const bx of boilerXs) {
    const b = add(new THREE.CylinderGeometry(0.9, 0.9, 9, 16), boilerMat, bx, 2.9, 16, Gg);
    b.rotation.x = Math.PI / 2;
    // end caps (a rivet band at each end)
    add(new THREE.CylinderGeometry(0.92, 0.92, 0.15, 16), ironMat, bx, 2.9, 11.6, Gg, { cast: false }).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.92, 0.92, 0.15, 16), ironMat, bx, 2.9, 20.4, Gg, { cast: false }).rotation.x = Math.PI / 2;
    // rivet bands around the barrel (thin dark rings)
    for (const rz of [13.5, 16, 18.5]) {
      add(new THREE.CylinderGeometry(0.93, 0.93, 0.1, 16), ironMat, bx, 2.9, rz, Gg, { cast: false }).rotation.x = Math.PI / 2;
    }
    // a pressure gauge on the south end cap (white dial + needle)
    const dial = add(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 12), whiteMat, bx + 0.5, 3.45, 20.5, Gg, { cast: false });
    dial.rotation.x = Math.PI / 2;
    const needle = add(tbox(0.02, 0.1, 0.02, 1), ironMat, bx + 0.5, 3.48, 20.53, Gg, { cast: false });
    needle.rotation.z = 0.6;
  }
  // a steam pipe along the tops of the three boilers + a valve wheel on the middle one
  const steamPipe = add(new THREE.CylinderGeometry(0.1, 0.1, 6.5, 8), ironMat, 68, 4.0, 16, Gg, { cast: false });
  steamPipe.rotation.z = Math.PI / 2;
  const valve = add(new THREE.TorusGeometry(0.22, 0.04, 6, 14), ironMat, 68, 4.25, 16, Gg, { cast: false });
  valve.rotation.y = Math.PI / 2;
  // the bulge on the middle boiler (a short wider section near its south end)
  // + the thin grey patch plate hammered over it, FLUSH on the south end cap.
  // FIX (round H): was (67.5, 3.1, 20.56) — offset from the bulge and floating
  // 0.09 in front of the cap face, so it read as a grey card. Now centred on
  // the bulge (68, 3.15) and flush (z 20.51), with rivets on its corners.
  bulgeMesh = add(new THREE.CylinderGeometry(1.02, 1.02, 1.2, 16), boilerMat, 68, 2.9, 19.9, Gg, { cast: false });
  bulgeMesh.rotation.x = Math.PI / 2;
  patchMesh = add(tbox(0.9, 0.6, 0.06, 1), patchMat, 68, 3.15, 20.51, Gg, { cast: false });
  for (const [rx, ry] of [[-0.38, -0.22], [0.38, -0.22], [-0.38, 0.22], [0.38, 0.22]]) {
    const riv = add(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8), ironMat, 68 + rx, 3.15 + ry, 20.55, Gg, { cast: false });
    riv.rotation.x = Math.PI / 2;
  }
  // a glowing firebox door low on the middle boiler's south end — a real door:
  // an iron frame with the orange glow recessed inside it, not a flat card.
  // FIX (round H): was a flat orange plane (0.8x0.5) floating on the cap.
  for (const [fx, fy, fw, fh] of [[68, 2.62, 0.9, 0.08], [68, 2.08, 0.9, 0.08], [67.59, 2.35, 0.08, 0.62], [68.41, 2.35, 0.08, 0.62]]) {
    add(tbox(fw, fh, 0.06, 1), ironMat, fx, fy, 20.51, Gg, { cast: false });
  }
  add(new THREE.PlaneGeometry(0.74, 0.46), fireboxGlowMat, 68, 2.35, 20.5, Gg, { cast: false });
  // pipes from each boiler's top up to the ceiling
  for (const bx of boilerXs) {
    add(new THREE.CylinderGeometry(0.12, 0.12, 1.5, 8), ironMat, bx, 4.55, 16, Gg, { cast: false });
  }
  // coal pile in the west corner + a shovel + a bucket
  for (const [cx, cy, cz, cr] of [[62, 2.3, 20.5, 0.5], [62.8, 2.5, 20.2, 0.45], [62.3, 2.7, 20.6, 0.4], [61.8, 2.3, 19.8, 0.45]]) {
    const c = add(new THREE.SphereGeometry(cr, 8, 6), coalMat, cx, cy, cz, Gg, { cast: false });
    c.scale.y = 0.7;
  }
  add(tbox(0.08, 1.1, 0.08, 1), woodMat, 64, 2.6, 20.5, Gg, { cast: false }).rotation.z = 0.5;
  add(new THREE.CylinderGeometry(0.25, 0.2, 0.4, 10), ironMat, 74, 2.2, 20.5, Gg, { cast: false });
  // a workbench with legs on the east side, barrels, and a crate on the west
  add(tbox(1.8, 0.1, 0.7, 1), woodMat, 73.5, 2.6, 16, Gg, { cast: false });
  for (const [lx, lz] of [[72.7, 15.7], [74.3, 15.7], [72.7, 16.3], [74.3, 16.3]]) add(tbox(0.08, 0.6, 0.08, 1), woodMat, lx, 2.3, lz, Gg, { cast: false });
  add(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 12), woodMat, 74.5, 2.45, 13, Gg, { cast: false });
  add(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 12), woodMat, 74, 2.45, 20.5, Gg, { cast: false });
  add(tbox(0.7, 0.7, 0.7, 1), woodMat, 61.5, 2.35, 13, Gg, { cast: false });
  // FIX (round H): ceiling beams and hanging steam pipes, so the top of the
  // boilers shot (shot 9) is dressed, not empty haze; a hanging chain + hook.
  for (const bz of [12, 16, 20]) add(tbox(16, 0.25, 0.3, 1), timberMat, 68, 5.15, bz, Gg, { cast: false });
  for (const px of [64, 72]) {
    const pipe = add(new THREE.CylinderGeometry(0.09, 0.09, 11, 8), ironMat, px, 4.85, 16, Gg, { cast: false });
    pipe.rotation.x = Math.PI / 2;
  }
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 5), ironMat, 68, 4.7, 14, Gg, { cast: false });
  add(new THREE.TorusGeometry(0.12, 0.03, 6, 10), ironMat, 68, 4.2, 14, Gg, { cast: false });
  // FIX (round H2): a hanging lantern over the middle boiler — a warm glowing
  // lamp in the top of the frame, so the ceiling is not a dark empty band.
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5), ironMat, 66, 4.85, 18, Gg, { cast: false });
  add(new THREE.CylinderGeometry(0.07, 0.22, 0.18, 12), lampMat, 66, 4.5, 18, Gg, { cast: false });
  add(new THREE.SphereGeometry(0.1, 8, 8), windowWarmMat, 66, 4.38, 18, Gg, { cast: false });
  // FIX (round H): more boiler-room tools — a shovel leaning by the coal pile,
  // a wrench and a hammer on the workbench, a second coal pile by the east boiler.
  const shovelLean = add(tbox(0.08, 1.3, 0.08, 1), woodMat, 63.5, 2.7, 19.5, Gg, { cast: false });
  shovelLean.rotation.z = 0.35;
  add(tbox(0.5, 0.1, 0.15, 1), ironMat, 73.5, 2.68, 15.8, Gg, { cast: false }); // wrench on the bench
  add(tbox(0.4, 0.08, 0.1, 1), woodMat, 73.5, 2.68, 16.3, Gg, { cast: false }); // hammer handle on the bench
  for (const [cx, cy, cz, cr] of [[74, 2.3, 11.5, 0.4], [74.5, 2.5, 11.8, 0.35]]) {
    const c = add(new THREE.SphereGeometry(cr, 8, 6), coalMat, cx, cy, cz, Gg, { cast: false });
    c.scale.y = 0.7;
  }
  // FIX (round H2): the iron floor plate (6x2.5 m at z 23.5) read as a huge
  // grey band across the foreground — removed. The coal, shovel and bucket
  // stay, so the bottom is dressed floor, not a grey slab.
  for (const [cx, cz, cr] of [[66, 24.5, 0.3], [69.5, 24, 0.28], [67, 23, 0.25], [70, 25, 0.3], [65.5, 23.5, 0.26]]) { // FIX (round H2): was 0.12-0.18 r — invisible dots; now 0.25-0.3 r, so the coal reads
    const c = add(new THREE.SphereGeometry(cr, 8, 6), coalMat, cx, 2.12, cz, Gg, { cast: false });
    c.scale.y = 0.7;
  }
  // FIX (round H4): a barrel in the foreground (south-east), so the bottom
  // of the boiler shot is dressed, not empty floor.
  add(new THREE.CylinderGeometry(0.35, 0.38, 0.8, 12), woodMat, 70.5, 2.5, 25, Gg);
  add(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 12), ironMat, 70.5, 2.75, 25, Gg, { cast: false });
  // FIX (round H2): a coal pile in the foreground (south-west), so the bottom
  // of the boilers shot is dressed, not empty floor.
  for (const [cx, cy, cz, cr] of [[65.5, 2.3, 22.5, 0.4], [66.2, 2.5, 22.8, 0.35], [65.8, 2.3, 23.2, 0.3]]) {
    const c = add(new THREE.SphereGeometry(cr, 8, 6), coalMat, cx, cy, cz, Gg, { cast: false });
    c.scale.y = 0.7;
  }
  const shovelFloor = add(tbox(0.12, 1.2, 0.04, 1), woodMat, 64.5, 2.1, 22.5, Gg, { cast: false });
  shovelFloor.rotation.z = Math.PI / 2 - 0.15; shovelFloor.rotation.y = 0.4;
  add(new THREE.CylinderGeometry(0.25, 0.2, 0.4, 10), ironMat, 72.5, 2.2, 24, Gg, { cast: false });
  // firebox glow: an orange plane under the boilers
  const glow = add(new THREE.PlaneGeometry(12, 8), fireGlowMat, 68, 2.15, 16, Gg, { cast: false });
  glow.rotation.x = -Math.PI / 2;
  // a dirt ground plane outside the open south side
  add(new THREE.PlaneGeometry(16, 10), plankMat, 68, 2.0, 27, Gg, { cast: false }).rotation.x = -Math.PI / 2;
}
// fire tongues at the boilers' south ends (shot 9: the burst boilers burn)
const boilerFlames = makeFlames(boilerGroup, [[65.5, 3.8, 16, 1.0], [68, 3.8, 16, 1.2], [70.5, 3.8, 16, 1.0]]);
// FIX (round H2): was at (68,3.4,19.5) — exactly coplanar with the middle
// boiler's end cap (z 19.5), so the tongues z-fought with the cap and never
// read. Now at z 20.3 (0.8 m in front of the cap) and bigger/wider, so the
// flat white burst is clearly visible on the centre boiler at f804.
const boilerBurst = (() => {
  const g = new THREE.Group(); g.position.set(68, 3.2, 20.3); g.userData.ndSkip = true; boilerGroup.add(g);
  const mats = [];
  for (let j = 0; j < 3; j++) {
    const m = new THREE.MeshBasicMaterial({ color: '#fff8e8', fog: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(flameTongueGeo, m); mesh.scale.set(3.0, 1.8, 1); mesh.rotation.y = j * Math.PI / 3; mesh.userData.ndSkip = true; g.add(mesh); mats.push(m);
  }
  for (let j = 0; j < 2; j++) {
    const m = new THREE.MeshBasicMaterial({ color: '#ff7a18', fog: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(flameTongueGeo, m); mesh.scale.set(3.5, 2.0, 1); mesh.rotation.y = j * Math.PI / 2 + 0.4; mesh.userData.ndSkip = true; g.add(mesh); mats.push(m);
  }
  g.userData.mats = mats; g.visible = false; return g;
})();
// steam jets above the boilers (shot 9, f790+)
const boilerSteam = makeSmoke(boilerGroup, [[65.5, 4.6, 16, 2.5], [68, 5.0, 16, 3], [70.5, 4.6, 16, 2.5]]);
// white flash plane in front of the boilers (shot 9, on "burst")
const boilerFlash = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), flashMat);
boilerFlash.position.set(68, 3.2, 21.5); boilerFlash.userData.ndSkip = true; boilerFlash.renderOrder = 2; boilerFlash.visible = false;
boilerGroup.add(boilerFlash);
// ---------- The river survivors (shot 10) ----------
// Plank boxes floating on the black river for four of the survivors to cling to.
const plankGroup = new THREE.Group(); scene.add(plankGroup);
for (const [px, pz] of [[-5, 10], [4, 5], [-3, -2], [8, -11]]) {
  const p = add(tbox(1.6, 0.12, 0.6, 1), woodMat, px, 1.72, pz, plankGroup, { cast: false });
  p.rotation.y = 0.4;
}
// ---------- The floating hat (shot 11) ----------
// Mason's captain's hat, alone on the dark ripples: brim + crown, navy,
// bobbing gently; orange firelight from the wreck behind it.
const hatGroup = new THREE.Group(); scene.add(hatGroup);
let hatMesh;
{
  hatMesh = new THREE.Group(); hatMesh.position.set(0, 1.68, 0); hatGroup.add(hatMesh);
  // FIX (round H): the hat is 1.5x bigger (brim r 0.57, crown r 0.3) with a
  // wider gold band, so it reads clearly as a captain's hat.
  hatMesh.scale.setScalar(1.5);
  add(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 16), hatMat, 0, 0, 0, hatMesh, { cast: false }); // brim
  add(new THREE.CylinderGeometry(0.2, 0.22, 0.26, 12), hatMat, 0, 0.14, 0, hatMesh, { cast: false }); // crown
  // FIX (round H2): was r 0.21, 0.04 tall — a 6 cm ring, invisible. Now
  // r 0.23, 0.12 tall, so the gold band reads clearly around the crown.
  add(new THREE.CylinderGeometry(0.23, 0.23, 0.12, 12), goldMat, 0, 0.08, 0, hatMesh, { cast: false }); // gold band
  // FIX (round H): the orange was a giant unreadable wall. Now the wreck
  // itself is in the frame — a low burning hull with a tilted stack, flames
  // and smoke, 18 m behind the hat — and the glow plane is smaller, lower
  // and dimmer, so the orange reads as firelight from a real burning boat.
  const wreck = new THREE.Group(); wreck.position.set(0, 0.9, -18); hatGroup.add(wreck);
  add(tbox(7, 1.6, 2.4, 2), toon({ color: '#1a1210' }), 0, 0.6, 0, wreck); // the low hull, awash
  const wst = add(new THREE.CylinderGeometry(0.4, 0.45, 4, 10), stackMat, -1.2, 2.6, 0, wreck);
  wst.rotation.z = 0.35; // the stack, knocked over
  add(tbox(3, 1.2, 2.2, 1), whitePaintMat, 1.5, 1.6, 0, wreck); // a surviving cabin wall
  const wreckFlames = makeFlames(wreck, [[-1.5, 1.4, 0, 1.6], [0.5, 1.5, 0.3, 2.0], [2, 1.3, -0.2, 1.4]]);
  wreck.userData.flames = wreckFlames;
  const wreckSmoke = makeSmoke(wreck, [[0, 4.5, 0, 4], [1, 7, -0.5, 5.5]]);
  wreck.userData.smoke = wreckSmoke;
  hatGroup.userData.wreck = wreck;
  // a floating plank near the hat, so the water has wreckage in it
  const hp = add(tbox(1.6, 0.12, 0.6, 1), woodMat, 1.4, 1.66, 0.9, hatGroup, { cast: false });
  hp.rotation.y = 0.5;
  // fire glow on the horizon behind the hat (the burning wreck, out of focus):
  // a radial gradient, so it fades out instead of ending in a hard rectangle
  const glowCanvas = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 64, 4, 128, 64, 120);
    gr.addColorStop(0, 'rgba(255,150,50,0.95)'); gr.addColorStop(0.5, 'rgba(255,110,30,0.55)'); gr.addColorStop(1, 'rgba(255,110,30,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 128); return c;
  })();
  const hatGlowMat = new THREE.MeshBasicMaterial({ map: P.tex(glowCanvas), transparent: true, opacity: 0, fog: false, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.5), hatGlowMat);
  glow.position.set(0, 2.4, -19); glow.userData.ndSkip = true; glow.renderOrder = 1; hatGroup.add(glow);
  hatGroup.userData.glow = glow; hatGroup.userData.glowMat = hatGlowMat;
}
// ---------- The prairie (shot 12) ----------
// Empty grass prairie, a track running east-west, small black flags along it,
// a few bare trees, a fence. The black-draped funeral train creeps east.
const prairieGroup = new THREE.Group(); scene.add(prairieGroup);
{
  const Rg = prairieGroup;
  add(new THREE.PlaneGeometry(400, 400), prairieGrassMat, -10, DECK, 0, Rg, { cast: false }).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(90, 3), ballastMat, -10, 2.02, 0, Rg, { cast: false }).rotation.x = -Math.PI / 2;
  for (const rz of [-0.7, 0.7]) add(tbox(90, 0.08, 0.14, 1), railMat, -10, 2.1, rz, Rg, { cast: false });
  for (let sx = -54; sx <= 34; sx += 1.2) add(tbox(0.3, 0.06, 2.2, 1), sleeperMat, sx, 2.06, 0, Rg, { cast: false });
  // FIX (round H2): the cream rectangles read as blank signs. Now triangular
  // pennants, so they read as flags.
  const pennant = (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.25); s.lineTo(0.9, 0); s.lineTo(0, -0.25); s.closePath();
    return new THREE.ShapeGeometry(s);
  })();
  const pennantMat = toon({ color: '#e8dcc0' }); pennantMat.side = THREE.DoubleSide;
  for (const fx of [-34, -26, -18, -10, -2, 6, 14]) {
    add(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6), poleMat, fx, 3.6, 4, Rg, { cast: false });
    const fl = add(pennant, pennantMat, fx, 5.0, 4, Rg, { cast: false });
    fl.rotation.y = 0.2;
  }
  // a fence along the south side of the track
  // FIX (round H): moved east (x 14) so it is not right at the new, closer camera.
  for (let fz = -40; fz <= 30; fz += 6) add(tbox(0.12, 1.0, 0.12, 1), woodMat, 14, 2.5, fz, Rg, { cast: false });
  for (const fy of [2.7, 3.1]) add(tbox(0.08, 0.08, 72, 1), woodMat, 14, fy, -5, Rg, { cast: false });
  bareTree(-36, -14, 7, 1, Rg);
  bareTree(16, 16, 8, 1, Rg);
  bareTree(-44, 20, 6.5, 1, Rg);
  // FIX (round H): low clouds over the prairie + three birds, so the top of
  // the train shot is not a big empty sky band. (They are billboarded clouds
  // in the shared `clouds` array; in the day shot they render white.)
  // FIX (round H4): the shared cloud-drift loop moves every cloud in the
  // `clouds` array +/-100 m in x, so these three were drifted behind the
  // camera / above the frame and never read. Now `noDrift` (handled in
  // worldState) keeps them at their base positions, and the east one moves
  // west (40,35,30 was behind the west-looking camera).
  // FIX (round H5): was 38-45 m wide at 57-85 m — one filled the whole top
  // of the frame. Now 25-30 m wide at 80-100 m, so they read as clouds.
  for (const [cx, cy, cz, cs] of [[-80, 35, -60, 30], [-40, 38, -40, 28], [0, 32, -80, 25]]) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, 5);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.75, fog: false, depthWrite: false }));
    m.position.set(cx, cy, cz); m.scale.setScalar(cs);
    m.userData.baseX = m.position.x;
    m.userData.noDrift = true;
    m.userData.ndSkip = true; m.userData.isCloud = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  }
}
// three birds crossing the prairie sky (two thin dark wings in a V), drifting
// slowly east with the frame counter so the sky has motion.
const prairieBirds = [];
// FIX (round H2): was y 22-26 — at the top edge / out of frame. Now y 15-18,
// in the upper frame.
for (const [bx, by, bz] of [[-25, 15, -12], [-14, 18, -6], [-32, 16, 4]]) {
  const b = new THREE.Group(); b.position.set(bx, by, bz); prairieGroup.add(b);
  for (const s of [-1, 1]) {
    const w = add(tbox(0.5, 0.05, 0.08, 1), toon({ color: '#2a2a2e' }), s * 0.25, 0, 0, b, { cast: false });
    w.rotation.z = s * 0.5;
  }
  prairieBirds.push(b);
}
const funeralTrain = makeFuneralTrain(prairieGroup, -20, 0);
// ---------- Diegetic text (3 total, one per frame, never more) ----------
// "27 APRIL 1865" in shot 1 (sky title above the river)
const dateBoard = billboard(skyTitle('27 APRIL 1865'), 14, 3.5, -2, 15, -16); // FIX (round C): was (0,22,-18) — still cut at the top-right edge
dateBoard.visible = false;
// "LICENSED FOR 376" in shot 4 (plaque on the below-deck wall — see licenseBoard above)
// "MORE THAN 1,100 — SOME SAY 1,800" in shot 10 (sky title above the sinking hull)
const tollBoard = billboard(skyTitle('MORE THAN 1,100 — SOME SAY 1,800'), 11, 2.7, -2, 15.5, -8); // FIX (round H2): was 12.5x3.1 at (0,16.5,-8) — the closer sinking camera pushed the "00" off the right edge; now smaller and shifted left, so the whole text fits
tollBoard.visible = false;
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
  const riverShots = ['hook', 'blast', 'deck', 'wheel', 'memphis', 'sinking', 'hat'];
  const outdoor = !['belowdeck', 'pilothouse', 'boiler', 'boilers'].includes(S.id);
  riverGroup.visible = riverShots.includes(S.id);
  townGroup.visible = S.id === 'memphis';
  // the Sultana: glides north in the hook (z 4 -> -2), holds at -2 for the
  // blast, sits at 0 for the deck crowd and the sinking, strains upriver
  // (z 8 -> -8) in the wheel shot, and is a tiny shape far upriver (z -60)
  // in the Memphis shot.
  const boatShots = ['hook', 'blast', 'deck', 'wheel', 'memphis', 'sinking'];
  sultana.visible = boatShots.includes(S.id);
  if (sultana.visible) {
    let bz = 0;
    if (S.id === 'hook') bz = lerp(4, -2, ramp(f, 0, 110));
    else if (S.id === 'blast') bz = -2;
    else if (S.id === 'wheel') bz = lerp(8, -8, S.upriverK);
    else if (S.id === 'memphis') bz = -60;
    else if (S.id === 'sinking') bz = 0;
    sultana.position.z = bz;
    // the burning hull sinks low and lists in shot 10
    // FIX (round H): was -1.3 / 0.14 — the hull still read as sitting ON the
    // water. Now it sinks deeper and lists harder, so it sits LOW in the river.
    sultana.position.y = -1.6 * S.sinkK;
    sultana.rotation.z = 0.2 * S.sinkK;
    sultana.rotation.x = 0.04 * S.sinkK;
    // the paddle wheels turn while the boat is underway, and stop after the blast
    const spin = S.id === 'hook' ? f * 0.06 : S.id === 'deck' ? f * 0.03 : S.id === 'wheel' ? S.wheelK : 0;
    for (const w of sultanaWheels) w.rotation.x = spin;
    // the smokestacks tilt outward with the blast, and list with the sinking hull
    // FIX (round H): was 0.25 — the tilt barely read. Now 0.3 fore/aft plus a
    // 0.18 outward splay, so BOTH stacks clearly lean.
    sultanaStacks[0].rotation.x = 0.3 * S.stackK;
    sultanaStacks[1].rotation.x = -0.3 * S.stackK;
    sultanaStacks[0].rotation.z = 0.18 * S.stackK + 0.2 * S.sinkK;
    sultanaStacks[1].rotation.z = -0.18 * S.stackK - 0.2 * S.sinkK;
    // FIX (round H): the white-hot blast burst above the cabin roof, scaled by
    // blastK — the big flat orange-and-white blast at the boat's middle.
    blastBurst.visible = S.blastK > 0.05;
    if (blastBurst.visible) {
      const bs = 0.5 + 0.5 * S.blastK;
      blastBurst.scale.set(bs, bs * 1.15, bs);
      for (const m of blastBurst.userData.mats) m.opacity = 0.9 * S.blastK;
    }
    // FIX (round H): the blast debris flies outward while the blast is up.
    for (const d of blastDebris) {
      d.visible = S.id === 'blast' && f >= 147;
      if (d.visible) {
        const t = (f - 147) * 0.14;
        d.position.set(d.userData.dir[0] * t, 5 + d.userData.dir[1] * t - 0.02 * t * t, d.userData.dir[2] * t);
        d.rotation.x = t * 0.8; d.rotation.z = t * 0.5;
      }
    }
    // the midship blast flash (shot 2, on "exploded") is the screen flash
    // alone — the white plane whitewashed the boat in rounds A-C
    blastFlash.visible = false;
    // the deck fire after the blast (shot 2 tail) and the burning hull (shot 10)
    for (let i = 0; i < midFlames.length; i++) {
      const g = midFlames[i];
      g.visible = S.fireK > 0.02;
      if (g.visible) {
        const boost = S.id === 'sinking' ? 1.4 : 1; // the sunk hull sits low — bigger flames so the fire still reads
        const s = g.userData.baseScale * (0.6 + 0.4 * S.fireK) * (0.9 + 0.2 * S.flickerK) * boost;
        g.scale.set(s, s * 1.25, s);
        g.userData.outer.opacity = 0.55 + 0.45 * S.fireK;
        g.userData.inner.opacity = 0.6 + 0.4 * S.fireK;
      }
    }
    for (let i = 0; i < midSmoke.length; i++) {
      const g = midSmoke[i];
      g.visible = S.fireK > 0.02;
      if (g.visible) {
        for (const m of g.children) m.material.opacity = 0.28 * S.fireK; // FIX (round H2): was 0.35 — the overlapping planes accumulated to a bright white pillar
        g.position.y = 8 + i * 3 + ((f % 90) / 90) * 1.5;
        g.scale.setScalar(g.userData.baseScale * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
      }
    }
    // foam where the paddle wheels churn the flood water (underway shots)
    // FIX (round H): was 2.5x scale at 0.5 opacity — big white blobs that read
    // as clouds. Now smaller and fainter, and BROWN spray in the wheel shot
    // (the flood water is brown, not white foam).
    const foaming = ['hook', 'deck', 'wheel'].includes(S.id);
    for (let i = 0; i < wheelFoam.length; i++) {
      const g = wheelFoam[i];
      g.visible = foaming;
      if (g.visible) {
        for (const m of g.children) {
          m.material.opacity = S.id === 'wheel' ? 0.45 : 0.3;
          if (S.id === 'wheel') m.material.color.set('#8a6a45');
          else m.material.color.set('#ffffff');
        }
        g.position.y = 1.9 + 0.1 * Math.sin(f * 0.3 + i);
        g.scale.setScalar(g.userData.baseScale * 0.55 * (0.9 + 0.15 * Math.sin(f * 0.25 + i * 2)));
      }
    }
  } else {
    blastFlash.visible = false;
    blastBurst.visible = false;
    for (const d of blastDebris) d.visible = false;
    for (const g of midFlames) g.visible = false;
    for (const g of midSmoke) g.visible = false;
    for (const g of wheelFoam) g.visible = false;
  }
  // below deck (shot 4): the sagging hold, the plaque on the north wall
  belowDeckGroup.visible = S.id === 'belowdeck';
  licenseBoard.visible = S.id === 'belowdeck';
  // the pilothouse (shot 5)
  pilothouseGroup.visible = S.id === 'pilothouse';
  // the boiler room (shots 6 and 9)
  boilerGroup.visible = S.id === 'boiler' || S.id === 'boilers';
  if (boilerGroup.visible) {
    // the boilers glow red and the bulge grows in shot 9 (f762-846)
    const hot = new THREE.Color('#a02818'), cold = new THREE.Color('#5c5a57');
    boilerMat.color.lerpColors(cold, hot, S.glowK);
    bulgeMesh.scale.set(1 + 0.25 * S.glowK, 1, 1 + 0.25 * S.glowK);
    // fire tongues under the boilers once they glow
    for (let i = 0; i < boilerFlames.length; i++) {
      const g = boilerFlames[i];
      g.visible = S.glowK > 0.3;
      if (g.visible) {
        const s = g.userData.baseScale * (0.6 + 0.4 * S.glowK) * (0.9 + 0.2 * S.flickerK);
        g.scale.set(s, s * 1.25, s);
        g.userData.outer.opacity = 0.55 + 0.45 * S.glowK;
        g.userData.inner.opacity = 0.6 + 0.4 * S.glowK;
      }
    }
    // steam jets after the burst (f790+)
    for (let i = 0; i < boilerSteam.length; i++) {
      const g = boilerSteam[i];
      g.visible = S.id === 'boilers' && f >= 790;
      if (g.visible) {
        for (const m of g.children) m.material.opacity = 0.55;
        g.position.y = 4.0 + (i % 2) * 0.3 + ((f % 60) / 60) * 0.8;
        g.scale.setScalar(g.userData.baseScale * 0.6 * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
      }
    }
    // the white flash plane on "burst" read as a grey rectangle in round E —
    // the screen flash alone does the job
    boilerFlash.visible = false;
    // FIX (round H): the white burst at the middle boiler's crack, scaled by
    // flashK — at f804 flashK is still ~0.56, so the burst reads at the
    // mid-shot frame as the boilers cracking open in a flat white burst.
    boilerBurst.visible = S.flashK > 0.05;
    if (boilerBurst.visible) {
      const bs = 0.6 + 0.4 * S.flashK;
      boilerBurst.scale.set(bs, bs * 1.1, bs);
      for (const m of boilerBurst.userData.mats) m.opacity = 0.95 * S.flashK;
    }
  } else {
    boilerFlash.visible = false;
    boilerBurst.visible = false;
    for (const g of boilerFlames) g.visible = false;
    for (const g of boilerSteam) g.visible = false;
  }
  // the river survivors' planks (shot 10)
  plankGroup.visible = S.id === 'sinking';
  // the floating hat (shot 11): bobs gently on the ripples
  hatGroup.visible = S.id === 'hat';
  if (hatGroup.visible) {
    hatMesh.position.y = 1.68 + 0.05 * Math.sin(f * 0.15);
    hatMesh.rotation.z = 0.12 * Math.sin(f * 0.1);
    hatMesh.rotation.x = 0.08 * Math.sin(f * 0.13 + 1);
    // FIX (round H): the wreck behind the hat burns — its flames flicker and
    // its smoke rises, so the orange reads as a burning boat, not a wall.
    const wreck = hatGroup.userData.wreck;
    for (let i = 0; i < wreck.userData.flames.length; i++) {
      const g = wreck.userData.flames[i];
      g.visible = true;
      const s = g.userData.baseScale * (0.9 + 0.2 * S.flickerK);
      g.scale.set(s, s * 1.25, s);
      g.userData.outer.opacity = 0.9;
      g.userData.inner.opacity = 0.95;
    }
    for (let i = 0; i < wreck.userData.smoke.length; i++) {
      const g = wreck.userData.smoke[i];
      g.visible = true;
      for (const m of g.children) m.material.opacity = 0.4;
      g.position.y = 4.5 + i * 2.5 + ((f % 90) / 90) * 1.5;
      g.scale.setScalar(g.userData.baseScale * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
    }
  }
  // the prairie and the funeral train (shot 12): the train creeps east
  prairieGroup.visible = S.id === 'train';
  if (prairieGroup.visible) {
    funeralTrain.position.x = -14 + 8 * S.trainK;
    // FIX (round H): the birds drift slowly east across the sky.
    for (let i = 0; i < prairieBirds.length; i++) {
      const b = prairieBirds[i];
      b.position.x = -25 + i * 11 + ((f - 999) * 0.03);
      b.position.y = 15 + i * 1.5 + 0.3 * Math.sin(f * 0.05 + i); // FIX (round H2): was 22+i*2 — out of frame; now 15+i*1.5
    }
  }
  // the river debris drifts slowly south with the current (a moving element
  // in every river shot) — continuous across shots, so it never jumps.
  if (riverGroup.visible) {
    for (const d of riverDebris.children) d.position.z = d.userData.driftZ + ((f * 0.02) % 15);
  }
  // the moon hangs low over the river in the night shots (hook, deck, wheel, memphis)
  moonMesh.visible = S.light === 'night';
  // diegetic text: "27 APRIL 1865" in shot 1, "MORE THAN 1,100 — SOME SAY
  // 1,800" in shot 10 — one text per frame, never more (the "LICENSED FOR
  // 376" plaque is gated with the below-deck set above)
  dateBoard.visible = S.id === 'hook';
  if (dateBoard.visible) dateBoard.material.opacity = 0.95;
  tollBoard.visible = S.id === 'sinking';
  if (tollBoard.visible) tollBoard.material.opacity = 0.95;
  // warm fill light: the hold lantern, the pilothouse lamp, the boiler-room
  // firebox glow, the firelight on the hat, the burning hull
  // FIX (round H): the wheel shot gets a warm fill at the paddle wheel, so the
  // wheel and the lower water are lit (the night light left them black).
  if (S.id === 'belowdeck') { dropGlow.intensity = 2.0; dropGlow.position.set(68, 4.5, 0); }
  else if (S.id === 'pilothouse') { dropGlow.intensity = 2.0; dropGlow.position.set(86, 4.5, 0); }
  else if (S.id === 'boiler' || S.id === 'boilers') { dropGlow.intensity = 2.0; dropGlow.position.set(68, 4, 16); }
  else if (S.id === 'hat') { dropGlow.intensity = 2.5; dropGlow.position.set(0, 3, -2); } // FIX (round H2): was (0,3,-6) — 6 m from the hat, so the hat stayed black; now 2 m behind it, lighting the hat and the water
  else if (S.id === 'sinking') { dropGlow.intensity = 1.5; dropGlow.position.set(0, 5, 0); }
  else if (S.id === 'wheel') { dropGlow.intensity = 2.5; dropGlow.position.set(6, 4, 0); }
  else if (S.id === 'blast') { dropGlow.intensity = 2.0; dropGlow.position.set(0, 6, 0); } // FIX (round H2): warm firelight at the blast, so the boat and the foreground water are lit by the explosion, not left dark
  else dropGlow.intensity = 0;
  // firebox glow under the boilers (the hat glow has its own radial material)
  fireGlowMat.opacity = (S.id === 'boiler' || S.id === 'boilers') ? 0.45 : 0;
  if (hatGroup.userData.glowMat) hatGroup.userData.glowMat.opacity = S.id === 'hat' ? 0.85 : 0;
  // the trees sway (a slow breeze)
  for (let i = 0; i < bareTrees.length; i++) bareTrees[i].rotation.z = S.swayK * 0.02;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a
  // still image. Dark blue-grey at night, orange-grey over the fire, white by day.
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    if (c.userData.lowCloud) {
      c.position.x = c.userData.baseX;
      c.visible = outdoor;
      c.material.opacity = S.light === 'fire' ? 0.6 : 0.5;
      c.material.color.set(S.light === 'fire' ? '#5a3a28' : '#3a4660');
      continue;
    }
    // FIX (round H4): prairie clouds must not drift (the shared +/-100 m
    // drift moves them behind the camera / above the frame). They stay at
    // baseX, white, and ONLY in the day shot — in the night/fire shots they
    // would be big white blobs in a dark sky.
    if (c.userData.noDrift) {
      c.position.x = c.userData.baseX;
      c.visible = outdoor && S.light === 'day';
      c.material.opacity = 0.75;
      c.material.color.set('#ffffff');
      continue;
    }
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    c.material.opacity = S.light === 'fire' ? 0.55 : S.light === 'day' ? 0.6 : 0.5;
    c.material.color.set(S.light === 'fire' ? '#5a3a28' : S.light === 'day' ? '#ffffff' : S.light === 'blast' ? '#c8b8a0' : '#4a5878');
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
