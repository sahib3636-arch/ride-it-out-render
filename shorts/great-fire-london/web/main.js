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
const cobbleMat = texM(P.cobbles(42), 60, 20);
const streetDirtMat = texM(P.dirt(7), 6, 30);
const ashMat = texM(P.ashDebris(102), 20, 20);
const lawnMat = texM(P.grass(6), 20, 20);
const brickMat = texM(P.brickWall(41), 2, 2);
const stoneMat = texM(P.stone(4), 1, 1);
const plasterMat = texM(P.plaster(8), 1, 1);
const plaster2Mat = texM(P.plaster(18, 28), 1, 1);
const houseWallMat = plasterMat;
const houseWall2Mat = plaster2Mat;
const timberMat = texM(P.beam(2), 1, 2);
const roofMat = texM(P.roof(9), 2, 2);
const thatchMat = texM(P.thatch(64), 2, 2);
const plankMat = texM(P.planks(1), 1, 6);
const farGroundMat = toon({ color: '#3a3630' });
const hillMat = toon({ color: '#2e3226' });
const hillFarMat = toon({ color: '#3a3e32' });
const trunkMat = toon({ color: '#4a3a2c' });
const branchMat = toon({ color: '#3a2c22' });
const leafMat = toon({ color: '#4a7a34' });
const leafMat2 = toon({ color: '#5a8a3c' });
const woodMat = toon({ color: '#7a5434' });
const darkWoodMat = toon({ color: '#4a3524' });
const ironMat = toon({ color: '#5c5a57' });
const brassMat = toon({ color: '#b08a4a' });
const goldMat = toon({ color: '#d9a845' });
const skinMat = toon({ color: '#f5c9a0' });
const whiteMat = toon({ color: '#f2f2ee' });
const creamMat = toon({ color: '#e8dcc0' });
const redMat = toon({ color: '#b8282b' });
const curtainMat = toon({ color: '#7a1e28' });
const rugMat = toon({ color: '#8a2a2a' });
const windowDarkMat = toon({ color: '#2b2430' });
const spireMat = toon({ color: '#4a4a52' });
const churchMat = texM(P.stone(4), 1, 1);
const churchRoofMat = toon({ color: '#5a4a3a' });
const blanketMat = toon({ color: '#8a8578' });
const blanket2Mat = toon({ color: '#7a7568' });
const cheeseMat = toon({ color: '#e8c86a' });
const cheeseRindMat = toon({ color: '#d8bd7a' }); // FIX ROUND: pale rind, not a dark drum hoop
const cheeseTopMat = toon({ color: '#eed27a' }); // pale Parmesan top
const pitWallMat = toon({ color: '#3a2a1c' }); // dark soil inside the pit shaft
const emberMat = new THREE.MeshBasicMaterial({ color: '#ff7a20', fog: true }); // glowing embers in the oven mouth
const soilMat = toon({ color: '#4a3524' });
const doughMat = toon({ color: '#e8dcc0' });
const loafMat = toon({ color: '#b87a3e' });
const interiorWallMat = toon({ color: '#c9b898' });
const tableMat = toon({ color: '#6a4a2a' });
const lampMat = toon({ color: '#c9a24a' });
const chairMat = toon({ color: '#5a1e28' });
const frameGoldMat = toon({ color: '#c9a227' });
const portraitMat = toon({ color: '#6a5a4a' });
const rubbleMat = toon({ color: '#3a3430' });
const burntMat = toon({ color: '#241c18' });
// glowing windows: separate materials so worldState can pulse them
const bakeryWinMat = new THREE.MeshBasicMaterial({ color: '#ff9a30', fog: true });
const whitehallWinMat = new THREE.MeshBasicMaterial({ color: '#ff8a30', fog: true });
const fireGlowMat = new THREE.MeshBasicMaterial({ color: '#ff8a30', transparent: true, opacity: 0, fog: false, depthWrite: false });
const flashMat = new THREE.MeshBasicMaterial({ color: '#fff2d8', transparent: true, opacity: 0, fog: false, depthWrite: false });
const flameMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.flameTongue(33)), transparent: true, opacity: 0, fog: false, depthWrite: false });
const smokeMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.ashCloud(36)), transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide });
const paleSmokeMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.paleSmoke(39)), transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide });
// a radial orange glow canvas (firelight over the garden wall / the bakery window)
const glowCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 64, 4, 128, 64, 120);
  gr.addColorStop(0, 'rgba(255,150,50,0.95)'); gr.addColorStop(0.5, 'rgba(255,110,30,0.55)'); gr.addColorStop(1, 'rgba(255,110,30,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128); return c;
})();
const wallGlowMat = new THREE.MeshBasicMaterial({ map: P.tex(glowCanvas), transparent: true, opacity: 0, fog: false, depthWrite: false });
// a second radial glow, for the bakery window (the garden wallGlowMat is
// driven by worldState for the garden shots, so the bakery needs its own)
const bakeryGlowMat = new THREE.MeshBasicMaterial({ map: P.tex(glowCanvas), transparent: true, opacity: 0.6, fog: false, depthWrite: false });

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


// ---------- The far ground (under every outdoor set, so no horizon void) ----------
const farGround = add(new THREE.PlaneGeometry(2000, 2000), farGroundMat, 0, 1.5, 0, scene, { cast: false });
farGround.rotation.x = -Math.PI / 2;
// dark hills closing the horizon
{ const r = P.rng(71);
  for (const [hx, hz, hr, hs] of [[-95, -40, 42, 0.42], [-70, 55, 36, 0.38], [85, -45, 44, 0.45], [95, 50, 38, 0.4], [0, -95, 48, 0.35], [-30, -90, 40, 0.4], [45, -95, 42, 0.42], [-110, 10, 40, 0.4], [110, 0, 40, 0.4], [0, 95, 46, 0.38]]) {
    const hill = add(new THREE.SphereGeometry(hr, 16, 12), hr > 40 ? hillFarMat : hillMat, hx, DECK - hr * hs * 0.55, hz, scene, { cast: false });
    hill.scale.y = hs;
  }
}

// ---------- a timber-framed London house ----------
// Plaster walls, dark timber frame on the front face, a jettied upper storey
// overhanging the front, gable roof, chimney, windows (warm or dark).
// The front faces +z when ry = 0.
const makeTimberHouse = (parent, x, z, w = 4.5, d = 4, h = 3, ry = 0, opts = {}) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); g.rotation.y = ry; parent.add(g);
  const wall = opts.wall || plasterMat;
  add(tbox(w, h, d, 2), wall, 0, h / 2, 0, g);
  add(tbox(w + 0.5, h * 0.55, d + 0.5, 2), wall, 0, h + h * 0.275, 0.15, g); // jettied upper storey
  gableRoof(w + 0.6, 1.5, d + 0.8, roofMat, 0, h * 1.55, 0, g, wall);
  add(tbox(0.5, 1.4, 0.5, 1), brickMat, w * 0.28, h * 1.55 + 1.6, 0, g, { cast: false }); // chimney
  // timber frame on the front face (z = +d/2): verticals + horizontals
  const fz = d / 2 + 0.03;
  for (const vx of [-w / 2 + 0.3, 0, w / 2 - 0.3]) add(tbox(0.12, h, 0.06, 1), timberMat, vx, h / 2, fz, g, { cast: false });
  add(tbox(w, 0.12, 0.06, 1), timberMat, 0, h * 0.5, fz, g, { cast: false });
  add(tbox(w, 0.12, 0.06, 1), timberMat, 0, h - 0.06, fz, g, { cast: false });
  const ufz = (d + 0.5) / 2 + 0.15 + 0.03;
  for (const vx of [-w / 2 + 0.2, 0, w / 2 - 0.2]) add(tbox(0.12, h * 0.55, 0.06, 1), timberMat, vx, h + h * 0.275, ufz, g, { cast: false });
  add(tbox(w + 0.5, 0.12, 0.06, 1), timberMat, 0, h + h * 0.55 - 0.06, ufz, g, { cast: false });
  // windows on the front: ground floor + jettied floor
  for (const [wx, wy, glow] of [[-w * 0.25, h * 0.55, opts.glowWin === 1], [w * 0.25, h * 0.55, opts.glowWin === 2], [-w * 0.25, h + h * 0.3, false], [w * 0.25, h + h * 0.3, false]]) {
    const wz = wy > h ? ufz : fz;
    const mat = glow ? bakeryWinMat : (opts.lit ? new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }) : windowDarkMat);
    const win = add(tbox(0.7, 0.8, 0.06, 1), mat, wx, wy, wz + 0.01, g, { cast: false });
    win.userData.ndSkip = true;
    // a cross frame over the window
    add(tbox(0.06, 0.8, 0.02, 1), timberMat, wx, wy, wz + 0.05, g, { cast: false });
    add(tbox(0.7, 0.06, 0.02, 1), timberMat, wx, wy, wz + 0.05, g, { cast: false });
  }
  // a door on the front, ground floor centre-right
  add(tbox(0.9, 1.8, 0.08, 1), darkWoodMat, w * 0.05, 0.9, fz + 0.01, g, { cast: false });
  return g;
};

// ---------- Pudding Lane (shots 1, 6, 10) ----------
// Cobbled street along x, timber houses both sides; the bakery house at
// (-6,2,-8) with the glowing window; the Navy Office house at (18,2,-8).
const streetGroup = new THREE.Group(); scene.add(streetGroup);
{
  const Sg = streetGroup;
  add(new THREE.PlaneGeometry(90, 28), cobbleMat, 0, DECK, 0, Sg, { cast: false }).rotation.x = -Math.PI / 2;
  // north row (fronts face +z, toward the street)
  const northRow = [[-30, 4.5, 3], [-22, 4, 2.8], [-14, 5, 3.2], [-6, 5, 3.2], [2, 4.5, 3], [10, 4, 2.8], [18, 7, 4.5], [26, 4.5, 3]];
  const gapHouses = [];
  northRow.forEach(([hx, hw, hh], i) => {
    const o = i === 3 ? { glowWin: 1, lit: true } : i === 6 ? { wall: plaster2Mat, lit: true } : (i % 2 ? { lit: true } : {});
    const hg = makeTimberHouse(Sg, hx, -8, hw, 4, hh, 0, o);
    if (i === 4 || i === 5) { hg.userData.gapHouse = true; gapHouses.push(hg); } // pulled down in shot 10
  });
  streetGroup.userData.gapHouses = gapHouses;
  // FIX ROUND (shot 1): the bakery window was a small pale-yellow box — the
  // bakery did not read. A bigger orange window + a radial fire glow on the
  // bakery's front face, gated to the lane shot in worldState.
  const bakeryWinBig = add(new THREE.PlaneGeometry(1.3, 1.4), bakeryWinMat, -7.25, 3.76, -5.92, Sg, { cast: false });
  bakeryWinBig.userData.ndSkip = true;
  const bakeryGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.2), bakeryGlowMat);
  bakeryGlow.position.set(-7.25, 3.8, -5.88); bakeryGlow.userData.ndSkip = true; bakeryGlow.renderOrder = 1; Sg.add(bakeryGlow);
  streetGroup.userData.bakeryGlow = bakeryGlow; streetGroup.userData.bakeryWinBig = bakeryWinBig;
  // south row (fronts face -z)
  const southRow = [[-26, 4.5, 3], [-18, 4, 2.8], [-10, 5, 3.2], [-2, 4.5, 3], [6, 4, 2.8], [14, 5, 3.2], [22, 4.5, 3], [30, 4, 2.8]];
  southRow.forEach(([hx, hw, hh], i) => {
    makeTimberHouse(Sg, hx, 8, hw, 4, hh, Math.PI, i % 2 ? { lit: true } : {});
  });
  // street props: barrels, crates, a handcart, a ladder against a house
  for (const [bx, bz] of [[-18, 3], [12, -3.5], [24, 2.5], [-26, -3]]) {
    add(new THREE.CylinderGeometry(0.35, 0.38, 0.8, 12), woodMat, bx, DECK + 0.4, bz, Sg);
    add(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 12), ironMat, bx, DECK + 0.62, bz, Sg, { cast: false });
  }
  for (const [cx, cz] of [[-10, 4], [16, -4], [-2, 5]]) {
    add(tbox(0.8, 0.8, 0.8, 1), woodMat, cx, DECK + 0.4, cz, Sg);
    add(tbox(0.7, 0.7, 0.7, 1), woodMat, cx + 0.1, DECK + 0.35, cz + 0.9, Sg);
  }
  // a handcart: bed + two wheels + handles, at the south side
  const cart = new THREE.Group(); cart.position.set(8, DECK, 5); cart.rotation.y = 0.4; Sg.add(cart);
  add(tbox(1.6, 0.12, 0.9, 1), woodMat, 0, 0.55, 0, cart, { cast: false });
  for (const s of [-1, 1]) {
    const wh = add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 12), darkWoodMat, s * 0.5, 0.4, 0, cart, { cast: false });
    wh.rotation.x = Math.PI / 2;
  }
  for (const s of [-1, 1]) add(tbox(0.08, 0.08, 1.2, 1), woodMat, s * 0.3, 0.55, 0.9, cart, { cast: false });
  // a ladder leaning on the bakery house
  const ladder = new THREE.Group(); ladder.position.set(-3.5, DECK, -5.6); ladder.rotation.z = -0.28; ladder.rotation.y = 0.15; Sg.add(ladder);
  for (const s of [-1, 1]) add(tbox(0.08, 4.2, 0.08, 1), woodMat, s * 0.25, 2.1, 0, ladder, { cast: false });
  for (let r = 0; r < 6; r++) add(tbox(0.5, 0.07, 0.07, 1), woodMat, 0, 0.5 + r * 0.65, 0, ladder, { cast: false });
  // a hay pile + a water trough by the south row
  const hay = add(new THREE.SphereGeometry(0.9, 10, 8), thatchMat, -14, DECK + 0.3, 5, Sg, { cast: false }); hay.scale.y = 0.55;
  add(tbox(2.2, 0.5, 0.8, 1), darkWoodMat, 20, DECK + 0.25, 5, Sg);
  // FIX ROUND (shot 1): foreground street dressing along the look axis —
  // the old frame was ~45% bare cobbles. A second handcart + barrels +
  // crates in the near field, north of the townsfolk's running line.
  const cart2 = new THREE.Group(); cart2.position.set(1.5, DECK, -3); cart2.rotation.y = -0.5; Sg.add(cart2);
  add(tbox(1.6, 0.12, 0.9, 1), woodMat, 0, 0.55, 0, cart2, { cast: false });
  for (const s of [-1, 1]) {
    const wh2 = add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 12), darkWoodMat, s * 0.5, 0.4, 0, cart2, { cast: false });
    wh2.rotation.x = Math.PI / 2;
  }
  for (const [bx, bz] of [[5, -2.2], [6.5, -1.8]]) {
    add(new THREE.CylinderGeometry(0.35, 0.38, 0.8, 12), woodMat, bx, DECK + 0.4, bz, Sg);
    add(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 12), ironMat, bx, DECK + 0.62, bz, Sg, { cast: false });
  }
  for (const [cx, cz] of [[2.5, -2], [4, -1.6]]) add(tbox(0.8, 0.8, 0.8, 1), woodMat, cx, DECK + 0.4, cz, Sg);
  // bare trees at the street ends
  bareTree(-38, -11, 7, 1, Sg);
  bareTree(38, 11, 8, 1, Sg);
}
// flames along the north-row fronts (shot 6) + the bakery chimney smoke (shot 1)
const laneSmoke = makeSmoke(streetGroup, [[-4.6, 8.6, -8, 2.2]]);
// FIX ROUND (shot 6): the flames were at y 5.4, hidden behind the roof ridge
// from the low tracking camera (f0500 showed no flames at all). Now at the
// BASE of the house fronts, in front of the plaster, so they read against
// the walls and bend west over the street with the wind.
const pullFlames = makeFlames(streetGroup, [[-14, 2.1, -5.6, 2.2], [-8, 2.1, -5.6, 2.4], [-2, 2.1, -5.6, 2.1], [4, 2.1, -5.6, 2.3], [12, 2.1, -5.6, 2.0]]); // FIX ROUND 2: taller — they rise above the workmen's heads, so they read through the whole tracking shot, not just at f0460
pullFlames.forEach((g) => { g.userData.lean = 1; }); // the east wind bends them west
// the house front the workmen haul at (shot 6): a plaster + timber panel that
// tilts toward the street as pullK rises, with hook poles from the workmen.
const pullFront = new THREE.Group(); pullFront.position.set(-5.5, DECK, -6.2); streetGroup.add(pullFront);
{
  add(tbox(3.2, 3, 0.25, 1), plasterMat, 0, 1.5, 0, pullFront);
  add(tbox(3.2, 0.14, 0.06, 1), timberMat, 0, 1.5, 0.15, pullFront, { cast: false });
  for (const vx of [-1.2, 0, 1.2]) add(tbox(0.14, 3, 0.06, 1), timberMat, vx, 1.5, 0.15, pullFront, { cast: false });
  const win = add(tbox(0.7, 0.8, 0.06, 1), windowDarkMat, -0.8, 1.8, 0.15, pullFront, { cast: false });
  win.userData.ndSkip = true;
}
const pullHooks = [];
for (const hx of [-7, -5.5, -4]) {
  const hook = strut([hx, 3.1, -3.6], [hx + 0.3, 3.6, -6.1], 0.05, darkWoodMat, streetGroup);
  hook.userData.p1 = [hx, 3.1, -3.6]; hook.userData.p2 = [hx + 0.3, 3.6, -6.1];
  pullHooks.push(hook);
}
const pullSmoke = makeSmoke(streetGroup, [[-10, 9, -6, 3], [-2, 10, -6, 3.5], [6, 9, -6, 2.8]]);
// ---------- The ruins + cleared strip (shot 10 only) ----------
const ruinsGroup = new THREE.Group(); scene.add(ruinsGroup);
{
  const Rg = ruinsGroup;
  // burnt wall stubs west of the cleared strip (x -12..2)
  for (const [rx, rz, rw, rh] of [[-12, -7, 3, 2.2], [-8, -6, 2.5, 1.4], [-4, -8, 3.5, 2.6], [0, -6, 2, 1.1]]) {
    add(tbox(rw, rh, 0.5, 1), burntMat, rx, DECK + rh / 2, rz, Rg);
    add(tbox(rw * 0.9, 0.3, 0.55, 1), rubbleMat, rx, DECK + rh + 0.1, rz, Rg, { cast: false });
  }
  // rubble piles + a fallen beam
  // FIX ROUND: the pile at (1,-3) sat exactly on the frame's bottom-left
  // edge in f0882 and read as a dark blob cut by the corner — moved east into
  // the strip, fully in frame.
  for (const [px, pz, pr] of [[-10, -4, 0.9], [-6, -3, 1.1], [-2, -5, 0.8], [3, -4.5, 0.6]]) {
    const p = add(new THREE.SphereGeometry(pr, 8, 6), rubbleMat, px, DECK + 0.15, pz, Rg, { cast: false });
    p.scale.y = 0.45;
  }
  const beam = add(tbox(4, 0.3, 0.3, 1), timberMat, -6, DECK + 0.3, -2, Rg, { cast: false });
  beam.rotation.z = 0.12; beam.rotation.y = 0.4;
  // the cleared dirt strip (the pulled-down gap, x 2..14)
  add(new THREE.PlaneGeometry(12, 10), streetDirtMat, 8, DECK + 0.01, -1, Rg, { cast: false }).rotation.x = -Math.PI / 2;
  // a few pulled-down timbers lying on the strip
  for (const [tx, tz, tr] of [[5, 1, 0.3], [9, -2, 1.1], [11, 2, 0.7]]) {
    const t = add(tbox(1.8, 0.25, 0.25, 1), darkWoodMat, tx, DECK + 0.15, tz, Rg, { cast: false });
    t.rotation.y = tr;
  }
  // FIX ROUND: the cleared strip was a vast empty orange dirt plane — more
  // debris on it (timber offcuts, rubble, a broken cart) so it reads as a
  // pulled-down gap, not a blank.
  for (const [tx, tz, tr] of [[4, -3.5, 0.9], [7, 3, 0.2], [10, 0.5, 1.4], [12, -3, 0.6]]) {
    const t = add(tbox(1.2, 0.2, 0.2, 1), darkWoodMat, tx, DECK + 0.12, tz, Rg, { cast: false });
    t.rotation.y = tr;
  }
  for (const [bx, bz] of [[6, 2.5], [11, -1]]) {
    const b = add(new THREE.SphereGeometry(0.35, 8, 6), rubbleMat, bx, DECK + 0.1, bz, Rg, { cast: false });
    b.scale.y = 0.4;
  }
  // a broken cart on the strip: tilted bed, one wheel off, one handle snapped
  const bcart = new THREE.Group(); bcart.position.set(6, DECK, -1); bcart.rotation.set(0, 0.7, 0.18); Rg.add(bcart); // FIX ROUND 2: on the strip, in frame (was out of frame right)
  add(tbox(1.6, 0.12, 0.9, 1), woodMat, 0, 0.5, 0, bcart, { cast: false });
  const bw = add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 12), darkWoodMat, -0.5, 0.4, 0, bcart, { cast: false });
  bw.rotation.x = Math.PI / 2;
  const bw2 = add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 12), darkWoodMat, 0.9, 0.25, 0.5, bcart, { cast: false });
  bw2.rotation.x = Math.PI / 2; bw2.rotation.z = 0.5;
  add(tbox(0.08, 0.08, 1.0, 1), woodMat, -0.3, 0.55, 0.9, bcart, { cast: false });
  // FIX ROUND 2: a ruined wall stub at the strip's east end, so the east
  // flames have a ruin at their base (the west flames have the stubs at x -12..0)
  add(tbox(2.5, 1.5, 0.5, 1), burntMat, 22, DECK + 0.75, -4, Rg);
  add(tbox(2.2, 0.3, 0.55, 1), rubbleMat, 22, DECK + 1.6, -4, Rg, { cast: false });
}
// FIX ROUND 2: the flames at the ruins' bases (x -11..1) sat behind-left of a
// camera that looks east — all out of frame, none visible in f0882. Now 3D
// tongues ON the cleared strip, flanking the house: west pair at the base of
// the ruined stubs, east pair at a new ruined stub, one small one mid-strip.
// The fire reads as burning in the ruins, stopping at the strip's edge.
const navyFlames = makeFlames(ruinsGroup, [[3, 2.1, -4, 1.9], [4.5, 2.1, -5, 1.7], [20, 2.1, -4, 1.9], [21.5, 2.1, -5.5, 1.7], [12, 2.1, -4.5, 1.5]]);
const navySmoke = makeSmoke(ruinsGroup, [[3, 7, -4, 2.4], [20, 7, -4, 2.2], [12, 8, -4.5, 2]]); // FIX ROUND 2: over the new flame positions

// ---------- The rooftop grid (shot 3) ----------
const roofGroup = new THREE.Group(); scene.add(roofGroup);
{
  const Gg = roofGroup;
  add(new THREE.PlaneGeometry(70, 64), cobbleMat, 0, DECK, -10, Gg, { cast: false }).rotation.x = -Math.PI / 2;
  const r = P.rng(31);
  for (let gx = -24; gx <= 24; gx += 8) for (let gz = -24; gz <= 8; gz += 8) {
    if (gx === 0 && gz === -8) continue; // the burning house goes here, built below
    makeHouse(Gg, gx + (r() - 0.5) * 1.5, gz + (r() - 0.5) * 1.5, 5 + r() * 1.5, 4.5, 2.6 + r() * 0.8, r() > 0.5 ? plasterMat : plaster2Mat, (r() - 0.5) * 0.6);
  }
  // FIX ROUND: a far row of houses at the grid's north edge — the old frame
  // top was a plain brown band of far ground. Now the top of the frame is
  // rooftops and smoke.
  for (let gx = -24; gx <= 24; gx += 8) {
    makeHouse(Gg, gx + (r() - 0.5) * 1.5, -32 + (r() - 0.5) * 1.5, 5 + r() * 1.5, 4.5, 2.6 + r() * 0.8, r() > 0.5 ? plasterMat : plaster2Mat, (r() - 0.5) * 0.6);
  }
  // the burning house at the centre (0,2,-8): taller, with an open glowing roof
  makeTimberHouse(Gg, 0, -8, 5.5, 4.5, 3.4, 0, { glowWin: 1, lit: true });
}
// the centre flame sits on the house's SOUTH roof slope (facing the camera),
// not behind the ridge where the high camera hides it
// FIX ROUND: the centre flames were tiny triangles on the roof (f0226) —
// bigger, and lifted onto the south slope so they clear the ridge.
const roofFlames = makeFlames(roofGroup, [[0, 8.2, -6.2, 2.6], [0.9, 7.8, -6.8, 2.0], [-0.9, 7.8, -9.2, 1.8]]);
// neighbour roofs catch as the glow spreads (scaled by glowK in worldState)
const spreadFlames = makeFlames(roofGroup, [[8, 7, -8, 1.5], [-8, 7, -8, 1.5], [0, 7, -16, 1.5], [8, 7, -16, 1.4], [-8, 7, 0, 1.4], [0, 7, 0, 1.4]]);
const roofSmoke = makeSmoke(roofGroup, [[0, 10, -8, 4.5], [8, 11, -12, 3], [-8, 11, -4, 3], [8, 11, -30, 3], [-8, 11, -30, 3]]);
// FIX ROUND: a spreading orange glow wash over the streets, growing with
// glowK in worldState — the spread reads as firelight, not just small flames.
const roofGlow = new THREE.Mesh(new THREE.PlaneGeometry(40, 40),
  new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,140,50', 0.8)), transparent: true, opacity: 0, fog: false, depthWrite: false }));
roofGlow.rotation.x = -Math.PI / 2; roofGlow.position.set(0, 2.6, -8); roofGlow.userData.ndSkip = true; roofGlow.renderOrder = 1;
roofGroup.add(roofGlow); roofGroup.userData.roofGlow = roofGlow;

// ---------- The bakery interior (shot 2) ----------
// Interior set at x 60-76, z -8..4, floor y 2, ceiling y 5.4. Open on the south
// side (the camera sits in the opening, as in the Halifax office).
const bakeryGroup = new THREE.Group(); scene.add(bakeryGroup);
let ovenGlowPlane;
{
  const Bg = bakeryGroup;
  add(tbox(16, 0.2, 12, 2), timberMat, 68, 1.95, -2, Bg, { cast: false }); // floor x 60-76, z -8..4
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 60, 3.7, -2, Bg); // west wall
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 76, 3.7, -2, Bg); // east wall
  add(tbox(16, 3.4, 0.2, 2), interiorWallMat, 68, 3.7, -8, Bg); // north wall
  add(tbox(16, 0.2, 12, 2), interiorWallMat, 68, 5.3, -2, Bg, { cast: false }); // ceiling
  for (const bz of [-6, -2, 2]) add(tbox(16, 0.25, 0.3, 1), timberMat, 68, 5.15, bz, Bg, { cast: false }); // ceiling beams
  // FIX ROUND: the oven mouth was a flat black card with flat flame decals.
  // Now the oven body is a frame around a REAL opening (0.4 m deep): brick
  // jambs + lintel + sill around the mouth, a dark interior box at the back,
  // an ember bed at the floor, and the glow recessed inside — so the flames
  // burn IN the mouth, not on a card.
  add(tbox(2.8, 0.35, 1.4, 1), brickMat, 68, 2.175, -7, Bg); // below the mouth
  add(tbox(2.8, 0.95, 1.4, 1), brickMat, 68, 3.925, -7, Bg); // above the mouth
  add(tbox(0.8, 1.1, 1.4, 1), brickMat, 67.0, 2.9, -7, Bg); // west jamb
  add(tbox(0.8, 1.1, 1.4, 1), brickMat, 69.0, 2.9, -7, Bg); // east jamb
  add(tbox(3.0, 0.3, 1.6, 1), stoneMat, 68, 4.5, -7, Bg, { cast: false }); // oven top slab
  add(tbox(0.7, 1.6, 0.7, 1), brickMat, 68, 5.2, -7, Bg, { cast: false }); // chimney stub to the ceiling
  // the mouth interior: a dark box at the back of the opening + an ember bed
  add(tbox(1.2, 1.1, 0.4, 1), burntMat, 68, 2.9, -6.9, Bg, { cast: false }); // interior back wall
  ovenGlowPlane = add(new THREE.PlaneGeometry(0.9, 0.8), whitehallWinMat, 68, 2.85, -6.68, Bg, { cast: false });
  ovenGlowPlane.userData.ndSkip = true;
  for (const [ex, ez, er] of [[67.7, -6.7, 0.11], [68.1, -6.65, 0.13], [68.4, -6.7, 0.1]]) {
    const em = add(new THREE.SphereGeometry(er, 8, 6), emberMat, ex, 2.42, ez, Bg, { cast: false });
    em.scale.y = 0.6;
  }
  // the wood plank leaning against the oven's side — the spark lands here.
  // FIX ROUND: moved east (66.4 -> 66.9) so it is fully in frame, not half out.
  const plank = add(tbox(0.5, 2.2, 0.08, 1), plankMat, 66.9, 3.0, -6.2, Bg, { cast: false });
  plank.rotation.z = 0.25;
  // a work table with dough and loaves.
  // FIX ROUND: moved west (71.5 -> 69.3) so the table reads in frame right
  // instead of sitting outside the close-up.
  add(tbox(2.2, 0.12, 1.0, 1), tableMat, 69.3, 2.6, -4.3, Bg, { cast: false });
  for (const [lx, lz] of [[68.7, -4.6], [69.9, -4.6], [68.7, -4.0], [69.9, -4.0]]) add(tbox(0.08, 0.6, 0.08, 1), darkWoodMat, lx, 2.3, lz, Bg, { cast: false });
  for (const [dx, dz, ds] of [[69.0, -4.5, 0.22], [69.6, -4.2, 0.2], [69.3, -4.7, 0.18]]) {
    const d = add(new THREE.SphereGeometry(ds, 8, 6), doughMat, dx, 2.72, dz, Bg, { cast: false });
    d.scale.y = 0.6;
  }
  for (const [lx, lz] of [[68.6, -4.1, 0], [70.0, -4.5, 0.4]]) {
    const l = add(new THREE.SphereGeometry(0.22, 8, 6), loafMat, lx, 2.72, lz, Bg, { cast: false });
    l.scale.set(1.4, 0.6, 0.8); l.rotation.y = lz;
  }
  // flour sacks, a barrel, a peel leaning by the oven, a shelf with pots.
  // FIX ROUND: the old foreground sacks sat too close to the camera and read
  // as giant pale blobs; the west sacks and the barrel were out of frame.
  // Now the sacks flank the oven at mid-ground, the barrel is in the
  // foreground right, the bucket in the foreground left.
  for (const [sx, sz, ss] of [[66.5, -5.0, 0.36], [66.7, -4.6, 0.3], [69.2, -5.5, 0.38]]) {
    const sack = add(new THREE.SphereGeometry(ss, 8, 6), creamMat, sx, 2.25, sz, Bg, { cast: false });
    sack.scale.y = 0.65;
  }
  add(new THREE.CylinderGeometry(0.25, 0.2, 0.4, 10), woodMat, 67.2, 2.2, -4.0, Bg, { cast: false }); // bucket — FIX ROUND 2: mid-ground, was a giant foreground blob
  add(new THREE.CylinderGeometry(0.32, 0.34, 0.75, 12), woodMat, 69.0, 2.38, -5.0, Bg); // barrel — FIX ROUND 2: mid-ground right, was a giant cut-off cylinder
  const peel = add(tbox(0.5, 1.8, 0.06, 1), woodMat, 69.8, 2.9, -6.2, Bg, { cast: false });
  peel.rotation.z = -0.3;
  add(tbox(2.5, 0.08, 0.5, 1), darkWoodMat, 72, 4.2, -7.85, Bg, { cast: false }); // shelf on the north wall
  for (const [px, pz] of [[71.2, -7.8], [72, -7.8], [72.8, -7.8]]) {
    add(new THREE.CylinderGeometry(0.14, 0.12, 0.3, 8), ironMat, px, 4.4, pz, Bg, { cast: false });
  }
  // a candle on the table
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.25, 8), creamMat, 69.0, 2.8, -3.9, Bg, { cast: false });
  // a dirt ground plane outside the open south side
  add(new THREE.PlaneGeometry(20, 14), streetDirtMat, 68, 2.0, 11, Bg, { cast: false }).rotation.x = -Math.PI / 2;
}
// FIX ROUND: three layered tongues burning INSIDE the mouth (bases on the
// ember bed, z -6.35, inside the 0.4 m recess) instead of two flat drops on
// a black card; the inner glow reads through the layered tongues.
const ovenFlames = makeFlames(bakeryGroup, [[68, 2.45, -6.35, 0.7], [68.4, 2.45, -6.35, 0.5], [67.6, 2.45, -6.35, 0.55]]);
const candleFlame = makeFlames(bakeryGroup, [[69.0, 2.95, -3.9, 0.22]]);

// ---------- Whitehall (shots 4, 5) ----------
// Interior set at x 60-76, z -8..4, floor y 2, ceiling y 5.4. The north wall has
// a big window opening with the orange fire glow outside it; the King sits on
// his throne before it. Open on the south side.
const whitehallGroup = new THREE.Group(); scene.add(whitehallGroup);
let winGlowPlane;
{
  const Wg = whitehallGroup;
  add(tbox(16, 0.2, 12, 2), timberMat, 68, 1.95, -2, Wg, { cast: false }); // floor
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 60, 3.7, -2, Wg); // west wall
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 76, 3.7, -2, Wg); // east wall
  add(tbox(16, 0.2, 12, 2), interiorWallMat, 68, 5.3, -2, Wg, { cast: false }); // ceiling
  // north wall with a big window opening (x 69-74, y 2.6-4.4)
  add(tbox(1.5, 3.4, 0.2, 2), interiorWallMat, 60.75, 3.7, -8, Wg); // west segment (x 60-61.5)
  add(tbox(3.5, 3.4, 0.2, 2), interiorWallMat, 74.25, 3.7, -8, Wg); // east segment (x 72.5-76)
  // NOTE: the window opening is x 61.5-72.5; the wall segments above cover the
  // rest — the opening's sides are the segment edges at x 61.5 and 72.5.
  add(tbox(11, 0.9, 0.2, 2), interiorWallMat, 67, 4.85, -8, Wg); // lintel above the window
  add(tbox(11, 0.6, 0.2, 2), interiorWallMat, 67, 2.3, -8, Wg); // sill below the window
  add(tbox(11.2, 0.12, 0.3, 1), timberMat, 67, 2.62, -8, Wg, { cast: false }); // window sill board
  // the orange fire glow outside the window (a plane just behind the opening)
  winGlowPlane = add(new THREE.PlaneGeometry(11, 2.2), whitehallWinMat, 67, 3.5, -8.4, Wg, { cast: false });
  winGlowPlane.userData.ndSkip = true;
  // red curtains either side of the window
  for (const cx of [61.8, 72.2]) {
    add(tbox(0.7, 2.6, 0.15, 1), curtainMat, cx, 3.6, -7.85, Wg, { cast: false });
    add(tbox(0.9, 0.2, 0.18, 1), goldMat, cx, 4.95, -7.85, Wg, { cast: false }); // curtain rod finial
  }
  // the throne: high-backed chair in dark red with gold trim, at (71.5,2,-6.5).
  // The back is low (top 3.8) so the seated King's head clears it and the
  // throne frames him instead of towering over him like a cabinet.
  add(tbox(1.2, 0.5, 1.0, 1), chairMat, 71.5, 2.25, -6.5, Wg); // seat
  add(tbox(1.2, 1.3, 0.15, 1), chairMat, 71.5, 3.15, -6.95, Wg); // back
  add(tbox(1.3, 0.12, 0.12, 1), goldMat, 71.5, 3.85, -6.95, Wg, { cast: false }); // gold crest rail
  for (const s of [-1, 1]) add(tbox(0.12, 0.5, 0.9, 1), goldMat, 71.5 + s * 0.6, 2.75, -6.5, Wg, { cast: false }); // arms
  for (const [lx, lz] of [[71.1, -6.2], [71.9, -6.2], [71.1, -6.8], [71.9, -6.8]]) add(tbox(0.1, 0.5, 0.1, 1), darkWoodMat, lx, 2.25, lz, Wg, { cast: false });
  // a long table with papers + candlesticks, west of the throne
  add(tbox(3.2, 0.12, 1.2, 1), tableMat, 66, 2.65, -2, Wg, { cast: false });
  for (const [lx, lz] of [[64.6, -2.5], [67.4, -2.5], [64.6, -1.5], [67.4, -1.5]]) add(tbox(0.1, 0.65, 0.1, 1), darkWoodMat, lx, 2.3, lz, Wg, { cast: false });
  for (const [px, pz, pr] of [[65.2, -2.1, 0.2], [66.4, -1.8, -0.3], [66.8, -2.3, 0.5]]) {
    const paper = add(new THREE.PlaneGeometry(0.5, 0.35), whiteMat, px, 2.72, pz, Wg, { cast: false });
    paper.rotation.x = -Math.PI / 2; paper.rotation.z = pr;
  }
  add(new THREE.CylinderGeometry(0.06, 0.08, 0.12, 8), ironMat, 65.8, 2.78, -2.4, Wg, { cast: false }); // inkwell
  for (const cx of [64.8, 67.2]) {
    add(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8), goldMat, cx, 2.85, -2, Wg, { cast: false }); // candlestick
  }
  // a red rug under the table + throne
  add(new THREE.PlaneGeometry(7, 4), rugMat, 68.5, 2.06, -3.5, Wg, { cast: false }).rotation.x = -Math.PI / 2;
  // two framed portraits on the west wall + one on the east wall
  for (const [fx, fz, fy] of [[60.12, -4, 3.8], [60.12, -1, 3.8], [75.88, -4, 3.8]]) {
    add(tbox(0.06, 1.1, 0.9, 1), frameGoldMat, fx, fy, fz, Wg, { cast: false });
    const por = add(new THREE.PlaneGeometry(0.7, 0.9), portraitMat, fx + (fx < 70 ? 0.05 : -0.05), fy, fz, Wg, { cast: false });
    por.rotation.y = fx < 70 ? Math.PI / 2 : -Math.PI / 2; por.userData.ndSkip = true;
  }
  // a chandelier hanging from the ceiling, over the King
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), ironMat, 70, 4.95, -4, Wg, { cast: false });
  const chand = add(new THREE.TorusGeometry(0.5, 0.05, 8, 20), brassMat, 70, 4.55, -4, Wg, { cast: false });
  chand.rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    add(new THREE.CylinderGeometry(0.04, 0.05, 0.22, 8), creamMat, 70 + Math.cos(a) * 0.5, 4.68, -4 + Math.sin(a) * 0.5, Wg, { cast: false });
  }
  // a door on the east wall
  add(tbox(0.08, 2.4, 1.2, 1), darkWoodMat, 75.9, 3.2, 1, Wg, { cast: false });
  add(new THREE.SphereGeometry(0.06, 8, 8), goldMat, 75.84, 3.2, 0.6, Wg, { cast: false });
  // a dirt ground plane outside the open south side
  add(new THREE.PlaneGeometry(20, 14), streetDirtMat, 68, 2.0, 11, Wg, { cast: false }).rotation.x = -Math.PI / 2;
}
const whitehallCandles = makeFlames(whitehallGroup, [[64.8, 3.05, -2, 0.25], [67.2, 3.05, -2, 0.25]]);
const chandFlames = makeFlames(whitehallGroup, [[70.5, 4.85, -4, 0.2], [69.5, 4.85, -4, 0.2], [70, 4.85, -3.5, 0.2], [70, 4.85, -4.5, 0.2]]);

// ---------- The steeples (shot 7) ----------
const steepleGroup = new THREE.Group(); scene.add(steepleGroup);
{
  const Tg = steepleGroup;
  add(new THREE.PlaneGeometry(80, 40), rubbleMat, 0, DECK, -10, Tg, { cast: false }).rotation.x = -Math.PI / 2;
  // four spired parish churches (x ±6, ±12 — the outer pair at ±18 fell
  // outside the narrow frame from the z 20 camera)
  for (const [cx, ch] of [[-12, 6], [-6, 7], [6, 6.5], [12, 5.5]]) {
    add(tbox(3, ch, 3, 2), churchMat, cx, DECK + ch / 2, -22, Tg);
    add(tbox(4, 2.5, 7, 2), churchMat, cx, DECK + 1.25, -22, Tg); // nave
    gableRoof(4, 1.2, 7.3, churchRoofMat, cx, DECK + 2.5, -22, Tg, churchMat);
    add(new THREE.ConeGeometry(1.9, 4.5, 4), spireMat, cx, DECK + ch + 2.25, -22, Tg);
    // arched windows, dark
    for (const wz of [-20.4, -23.6]) add(tbox(0.06, 1.2, 0.7, 1), windowDarkMat, cx + 1.52, DECK + 2, wz + 1.6, Tg, { cast: false });
  }
  // old St Paul's: big, dome-less — a long nave, a square tower, a low roof, no spire
  add(tbox(9, 5, 14, 2), churchMat, 0, DECK + 2.5, -26, Tg);
  gableRoof(9, 2, 14.3, churchRoofMat, 0, DECK + 5, -26, Tg, churchMat);
  add(tbox(4, 8, 4, 2), churchMat, 0, DECK + 4, -20, Tg); // the tower
  add(tbox(4.4, 0.4, 4.4, 1), stoneMat, 0, DECK + 8.2, -20, Tg, { cast: false }); // tower cap
  for (const wx of [-3, 0, 3]) {
    const win = add(tbox(0.8, 2.2, 0.06, 1), windowDarkMat, wx, DECK + 2.5, -18.95, Tg, { cast: false });
    win.userData.ndSkip = true;
  }
  // FIX ROUND: the old stubs were black slabs cut by the frame's bottom
  // edges. Now low stepped ruined walls (broken tops, rubble at their bases,
  // a fallen beam) set further back, so they read as ruins, not voids.
  for (const [rx, rz, rw, rh] of [[-7, -10, 3, 1.0], [7, -9, 2.5, 0.7]]) {
    add(tbox(rw, rh, 0.5, 1), rubbleMat, rx, DECK + rh / 2, rz, Tg);
    add(tbox(rw * 0.45, rh * 0.5, 0.5, 1), burntMat, rx - rw * 0.25, DECK + rh + rh * 0.25, rz, Tg, { cast: false }); // broken top step
    const rp = add(new THREE.SphereGeometry(0.7, 8, 6), rubbleMat, rx + rw * 0.6, DECK + 0.12, rz + 0.8, Tg, { cast: false });
    rp.scale.y = 0.4;
  }
  const sbeam = add(tbox(3.5, 0.28, 0.28, 1), timberMat, -7, DECK + 0.25, -8.5, Tg, { cast: false });
  sbeam.rotation.z = 0.1; sbeam.rotation.y = 0.5;
  // ember glows + rubble dressing the near ground (the old foreground was
  // ~40% dark empty)
  for (const [ex, ez] of [[-4, -4], [3, -6], [8, -2]]) {
    const em = add(new THREE.PlaneGeometry(0.7, 0.5), new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,140,50', 0.8)), transparent: true, opacity: 0.55, fog: true, depthWrite: false }), ex, DECK + 0.02, ez, Tg, { cast: false });
    em.rotation.x = -Math.PI / 2; em.userData.ndSkip = true;
  }
  for (const [px, pz, pr] of [[-5, -2, 0.7], [5, -4, 0.9]]) {
    const p = add(new THREE.SphereGeometry(pr, 8, 6), rubbleMat, px, DECK + 0.12, pz, Tg, { cast: false });
    p.scale.y = 0.4;
  }
}
// FIX ROUND: the base flames were at y 4.5, z -20 — behind the nave fronts,
// so only tiny tips showed (f0598). Now tall tongues at the BASE, in front
// of the nave fronts and the tower (z -17.8), so they read clearly.
const steepleFlames = makeFlames(steepleGroup, [[-12, 2.05, -17.8, 2.4], [-6, 2.05, -17.8, 2.7], [0, 2.05, -17.8, 2.8], [6, 2.05, -17.8, 2.4], [12, 2.05, -17.8, 2.2]]);
const steepleSmoke = makeSmoke(steepleGroup, [[-8, 12, -22, 5], [0, 13, -22, 5.5], [8, 12, -22, 4.5]]);
// three birds crossing the red sky (two thin dark wings in a V)
const steepleBirds = [];
for (const [bx, by, bz] of [[-10, 16, -18], [-3, 19, -14], [6, 17, -20]]) {
  const b = new THREE.Group(); b.position.set(bx, by, bz); b.userData.baseX = bx; b.userData.baseY = by; steepleGroup.add(b);
  for (const s of [-1, 1]) {
    const w = add(tbox(0.5, 0.05, 0.08, 1), toon({ color: '#2a2a2e' }), s * 0.25, 0, 0, b, { cast: false });
    w.rotation.z = s * 0.5;
  }
  steepleBirds.push(b);
}

// ---------- The ash street (shot 8) ----------
const ashGroup = new THREE.Group(); scene.add(ashGroup);
{
  const Ag = ashGroup;
  add(new THREE.PlaneGeometry(80, 60), ashMat, 0, DECK, 0, Ag, { cast: false }).rotation.x = -Math.PI / 2;
  // FIX ROUND 2: the diagonal row was too wide for the portrait frame (only
  // 3 of 6 mounds were visible) and the fold cylinders overhung the dome and
  // read as floating bars. Now the row RECEDES along z (near mounds big, far
  // ones small), each mound's long axis along x so it is seen side-on, the
  // folds are small bunches sitting ON the dome's curved surface, and there
  // is a head bulge at the west end and a smaller feet bulge at the east end.
  // Tasteful: grey blankets, no faces, no gore.
  const moundSpots = [[0, 1, 0.5], [0, -0.7, 0.55], [0, -2.4, 0.45], [0, -4.1, 0.6], [0, -5.8, 0.5], [0, -7.5, 0.55]];
  for (let i = 0; i < 6; i++) {
    const [mx, mz, mh] = moundSpots[i];
    const g = new THREE.Group(); g.position.set(mx, DECK, mz); g.rotation.y = Math.PI / 2 + (i % 2 ? 0.06 : -0.06); Ag.add(g);
    const mat = i % 2 ? blanket2Mat : blanketMat;
    const dome = add(new THREE.SphereGeometry(0.7, 12, 8), mat, 0, 0.28, 0, g, { cast: false });
    dome.scale.set(0.75, mh, 1.3); // 1.05 wide, ~0.7 tall, 1.82 long — human-length
    const head = add(new THREE.SphereGeometry(0.34, 10, 8), mat, 0, 0.42, -0.75, g, { cast: false }); // head-end bulge
    head.scale.set(0.9, 0.75, 1);
    const feet = add(new THREE.SphereGeometry(0.2, 10, 8), mat, 0, 0.32, 0.8, g, { cast: false }); // feet-end bulge
    feet.scale.set(0.9, 0.7, 1);
    // cloth folds: small bunches sitting ON the dome's curved surface
    const surf = (fx, fz) => 0.28 + 0.7 * mh * Math.sqrt(Math.max(0, 1 - (fx / 0.525) ** 2 - (fz / 0.91) ** 2));
    for (const fz of [-0.35, 0.15, 0.6]) {
      for (const fx of [-0.28, 0, 0.28]) {
        add(new THREE.SphereGeometry(0.09, 8, 6), mat, fx, surf(fx, fz), fz, g, { cast: false }); // FIX ROUND 3: same material as the dome — the alternate colour read as polka dots
      }
    }
  }
  // FIX ROUND: environment — the old shot had none. Ruined house edges at
  // the sides, a broken cart, rubble, and a horizon of smoke and ruined
  // silhouettes fading in the ash fog.
  for (const [rx, rz, rw, rh] of [[-3.5, -8, 3.5, 1.6], [3.5, -7, 3, 1.1]]) { // FIX ROUND 2: near the axis, so they are in frame (the old ones at x ±9 were outside the portrait frame)
    add(tbox(rw, rh, 0.5, 1), rubbleMat, rx, DECK + rh / 2, rz, Ag); // FIX ROUND 3: rubbleMat — burntMat read as pure black slabs in this light
    add(tbox(rw * 0.5, rh * 0.5, 0.5, 1), burntMat, rx - rw * 0.2, DECK + rh + rh * 0.25, rz, Ag, { cast: false });
  }
  // a broken cart, tilted, one wheel off
  const acart = new THREE.Group(); acart.position.set(2, DECK, -4); acart.rotation.set(0, 0.9, 0.22); Ag.add(acart); // FIX ROUND 3b: beside the 4th mound, fully in frame and clear of the row (at (1.2,-2) its bed sat on the 3rd mound)
  add(tbox(1.6, 0.12, 0.9, 1), woodMat, 0, 0.5, 0, acart, { cast: false });
  const aw = add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 12), darkWoodMat, -0.5, 0.4, 0, acart, { cast: false });
  aw.rotation.x = Math.PI / 2;
  const aw2 = add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 12), darkWoodMat, 0.9, 0.25, 0.5, acart, { cast: false });
  aw2.rotation.x = Math.PI / 2; aw2.rotation.z = 0.5;
  for (const [px, pz, pr] of [[-2.5, 1, 0.8], [2.5, -5, 1.0], [-2, -8, 0.7]]) { // FIX ROUND 2: the (0,-7) pile read as a black hole at frame centre — moved to the left ruin's base
    const p = add(new THREE.SphereGeometry(pr, 8, 6), rubbleMat, px, DECK + 0.12, pz, Ag, { cast: false });
    p.scale.y = 0.4;
  }
  // horizon ruins fading in the fog: burnt stubs + a spire silhouette
  for (const [hx, hz, hw, hh] of [[-5, -26, 4, 3], [-2, -28, 3, 2.2], [3, -27, 3.5, 2.6], [6, -25, 3, 1.8]]) { // FIX ROUND 2: near the axis, so they read as a horizon, not floating cards at the edges
    add(tbox(hw, hh, 0.6, 1), burntMat, hx, DECK + hh / 2, hz, Ag, { cast: false });
  }
  add(tbox(3, 4, 3, 1), burntMat, 0, DECK + 2, -28, Ag); // FIX ROUND 2: a tower base under the spire — the old cone floated above the ground
  add(new THREE.ConeGeometry(1.6, 5, 4), spireMat, 0, DECK + 6, -28, Ag, { cast: false });
  // ember glows in the ash, brighter and more of them
  for (const [ex, ez] of [[-2, -6], [2, -8], [3, -4], [-2, 2], [2, 1]]) { // FIX ROUND 2: near the axis / the mounds, so they are in frame
    const em = add(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,140,50', 0.85)), transparent: true, opacity: 0.65, fog: true, depthWrite: false }), ex, DECK + 0.02, ez, Ag, { cast: false });
    em.rotation.x = -Math.PI / 2; em.userData.ndSkip = true;
  }
}
const sixSmoke = makeSmoke(ashGroup, [[0, 3.5, -3, 2], [-2, 3.5, -6, 1.5], [1.5, 3.5, 0, 1.5]]); // FIX ROUND 2: near the axis, in frame

// ---------- The garden (shots 9, 11) ----------
const gardenGroup = new THREE.Group(); scene.add(gardenGroup);
let cheeseWheel, cheeseHands;
{
  const Gg = gardenGroup;
  // FIX ROUND: the lawn was one solid plane, so the pit could only be a flat
  // black card on top of it. Now the lawn is four strips around a real 1x1 m
  // hole at (48,-1) (UVs scaled so the grass density matches the old plane),
  // and the pit is a shaft with dark interior walls and a bottom 0.6 m down.
  const lawnStrip = (w, h, cx, cz) => {
    const g = uvScale(new THREE.PlaneGeometry(w, h), w / 16, h / 20);
    const m = add(g, lawnMat, cx, DECK, cz, Gg, { cast: false });
    m.rotation.x = -Math.PI / 2;
  };
  lawnStrip(16, 8.5, 48, -5.75); // north of the pit
  lawnStrip(16, 10.5, 48, 4.75); // south of the pit
  lawnStrip(7.5, 1, 43.75, -1); // west of the pit
  lawnStrip(7.5, 1, 52.25, -1); // east of the pit
  // brick garden wall along the north side (z -8) + a lower east wall
  add(tbox(16, 2.2, 0.4, 1), brickMat, 48, DECK + 1.1, -8, Gg);
  add(tbox(0.4, 1.6, 12, 1), brickMat, 56, DECK + 0.8, -2, Gg);
  // a hedge along the west side
  for (const hz of [-6, -2, 2, 6]) {
    const h = add(new THREE.SphereGeometry(1.1, 10, 8), leafMat, 40.5, DECK + 0.7, hz, Gg, { cast: false });
    h.scale.y = 0.8;
  }
  // flower beds along the north wall: small coloured dots
  const flowerCols = ['#c96a5a', '#e8c45a', '#8a5a8a', '#e8e0d0'];
  for (let i = 0; i < 24; i++) {
    const fx = 42 + (i % 12) * 1.0, fz = -6.8 + Math.floor(i / 12) * 0.5;
    add(new THREE.SphereGeometry(0.09, 6, 6), toon({ color: flowerCols[i % 4] }), fx, DECK + 0.1, fz, Gg, { cast: false });
  }
  // two leafy trees in the garden
  leafyTree(42, -5, 8, 1, Gg);
  leafyTree(54, -5, 9, 1, Gg);
  // a wooden bench against the north wall (FIX ROUND: it was cut by the
  // frame's left edge as a dark slab — moved east, fully in frame)
  add(tbox(1.8, 0.08, 0.5, 1), darkWoodMat, 44, DECK + 0.5, -6.5, Gg, { cast: false });
  add(tbox(1.8, 0.5, 0.08, 1), darkWoodMat, 44, DECK + 0.8, -6.75, Gg, { cast: false });
  for (const [lx, lz] of [[43.3, -6.5], [44.7, -6.5]]) add(tbox(0.08, 0.5, 0.08, 1), darkWoodMat, lx, DECK + 0.25, lz, Gg, { cast: false });
  // the pit: a real shaft at (48,2,-1) — four dark interior walls down to a
  // bottom 0.6 m under the lawn — plus an irregular soil rim around the mouth
  // and the soil mound beside it (the wheel lowers into it in shot 9).
  const pitShaft = new THREE.Group(); pitShaft.position.set(48, DECK, -1); Gg.add(pitShaft);
  const pitBottom = add(new THREE.PlaneGeometry(0.8, 0.8), burntMat, 0, -0.55, 0, pitShaft, { cast: false });
  pitBottom.rotation.x = -Math.PI / 2; pitBottom.userData.ndSkip = true;
  for (const [px, pz, ry] of [[0, -0.42, 0], [0, 0.42, Math.PI], [-0.42, 0, -Math.PI / 2], [0.42, 0, Math.PI / 2]]) {
    const w = add(new THREE.PlaneGeometry(0.85, 0.6), pitWallMat, px, -0.28, pz, pitShaft, { cast: false });
    w.rotation.y = ry; w.userData.ndSkip = true;
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, rr = 0.58 + (i % 3) * 0.06;
    add(new THREE.SphereGeometry(0.08 + (i % 3) * 0.02, 6, 6), soilMat, 48 + Math.cos(a) * rr, DECK + 0.05, -1 + Math.sin(a) * rr, Gg, { cast: false });
  }
  const mound = add(new THREE.SphereGeometry(0.7, 10, 8), soilMat, 49.4, DECK + 0.18, -0.2, Gg, { cast: false });
  mound.scale.y = 0.5;
  for (const [cx, cz, cr] of [[47.2, -1.8, 0.12], [49.8, -1.6, 0.1], [48.6, 0.2, 0.14], [47.6, -0.2, 0.09]]) {
    const c = add(new THREE.SphereGeometry(cr, 6, 6), soilMat, cx, DECK + 0.06, cz, Gg, { cast: false });
    c.scale.y = 0.6;
  }
  // a spade stuck in the soil mound + a bucket
  const spade = add(tbox(0.08, 1.3, 0.08, 1), woodMat, 49.4, DECK + 0.8, -0.2, Gg, { cast: false });
  spade.rotation.z = 0.3;
  add(tbox(0.3, 0.4, 0.06, 1), ironMat, 49.25, DECK + 0.25, -0.2, Gg, { cast: false });
  add(new THREE.CylinderGeometry(0.25, 0.2, 0.4, 10), ironMat, 46, DECK + 0.2, 1.5, Gg);
  // FIX ROUND: foreground garden dressing for the empty lawn at the bottom
  // of the frame — bushes + a second bucket between the camera and the pit.
  for (const [bx, bz, br] of [[45.5, 2.5, 0.75], [50.5, 2.8, 0.85], [52.5, 1.8, 0.65], [47.3, 4.3, 0.35], [48.7, 4.3, 0.35]]) { // FIX ROUND 2: two low foreground bushes framing the bottom edge
    const b = add(new THREE.SphereGeometry(br, 10, 8), leafMat, bx, DECK + br * 0.6, bz, Gg, { cast: false });
    b.scale.y = 0.8;
  }
  add(new THREE.CylinderGeometry(0.22, 0.18, 0.35, 10), ironMat, 51.5, DECK + 0.18, 2.2, Gg);
  // a second spade leaning on the garden wall
  const spade2 = add(tbox(0.08, 1.3, 0.08, 1), woodMat, 44.5, DECK + 0.7, -7.6, Gg, { cast: false });
  spade2.rotation.z = -0.25;
  // FIX ROUND: the old wheel read as a drum (flat top + dark rind bands like
  // hoops). Now smaller and flatter (r 0.38, h 0.18), pale rind side, pale
  // yellow top, no bands — rind speckles + soil clods instead.
  cheeseWheel = new THREE.Group(); cheeseWheel.position.set(48, 2.9, -1); Gg.add(cheeseWheel);
  const wheelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.18, 20), [cheeseRindMat, cheeseTopMat, cheeseTopMat]);
  wheelMesh.castShadow = false; cheeseWheel.add(wheelMesh);
  for (const [sx, sy, sz] of [[0.38, 0.02, 0.1], [0.3, -0.04, -0.24], [-0.36, 0.05, -0.15], [-0.2, -0.06, 0.33], [0.05, 0.06, 0.38]]) {
    add(new THREE.SphereGeometry(0.022, 6, 6), toon({ color: '#b89a5a' }), sx, sy, sz, cheeseWheel, { cast: false });
  }
  // soil clods stuck to the wheel (shot 11: it comes out of the dirt)
  for (const [sx, sy, sz, sr] of [[0.3, 0.08, 0.3, 0.07], [-0.35, 0.04, 0.2, 0.06], [0.1, -0.09, -0.35, 0.08], [-0.2, 0.09, -0.3, 0.05]]) {
    add(new THREE.SphereGeometry(sr, 6, 6), soilMat, sx, sy, sz, cheeseWheel, { cast: false });
  }
  // FIX ROUND 2: the forearms angled down toward the camera and came at the
  // lens as giant skin wedges filling the bottom corners; the fingers
  // (rotation.x 1.9) stuck up behind the palm instead of gripping the wheel.
  // Now the forearms angle UP and outward toward the men's shoulders (they
  // exit the frame at the top/sides), and the fingers lie flat on the wheel's
  // top surface, pointing toward its centre.
  const makeHand = (side) => {
    const g = new THREE.Group();
    // forearm: tapered, angling up and outward toward the shoulder
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 8), skinMat);
    fore.position.set(side * 0.25, 0.32, -0.08); fore.rotation.set(-0.25, 0, -side * 0.5); fore.castShadow = false; g.add(fore);
    // soil smudges on the forearm
    add(new THREE.SphereGeometry(0.05, 6, 6), soilMat, side * 0.2, 0.25, -0.05, g, { cast: false });
    // palm on the wheel's rim
    const palm = add(new THREE.SphereGeometry(0.11, 10, 8), skinMat, 0, 0.1, 0, g, { cast: false });
    palm.scale.set(0.9, 0.7, 1.1);
    // fingers lying on the wheel's top surface, pointing toward its centre
    for (let i = 0; i < 4; i++) {
      const f = add(new THREE.CylinderGeometry(0.02, 0.017, 0.2, 6), skinMat, side * 0.05, 0.12, -0.05 + i * 0.033, g, { cast: false });
      f.rotation.z = side * 1.75; // flat on the wheel top, tips toward the centre
      f.rotation.x = (i - 1.5) * 0.12; // fanned
    }
    // thumb on the outer side, pointing down
    const thumb = add(new THREE.CylinderGeometry(0.024, 0.02, 0.13, 6), skinMat, side * 0.12, 0.02, 0.03, g, { cast: false });
    thumb.rotation.z = side * 0.9;
    // soil smudges on the back of the hand
    add(new THREE.SphereGeometry(0.045, 6, 6), soilMat, 0.04, 0.14, 0.04, g, { cast: false });
    return g;
  };
  cheeseHands = new THREE.Group(); cheeseHands.position.set(48, 2.9, -1); Gg.add(cheeseHands);
  const handL = makeHand(-1); handL.position.set(-0.4, 0.02, 0.12); handL.rotation.y = 0.45; cheeseHands.add(handL);
  const handR = makeHand(1); handR.position.set(0.4, 0.02, 0.12); handR.rotation.y = -0.45; cheeseHands.add(handR);
  cheeseHands.visible = false;
  // the orange fire glow over the garden wall (a radial gradient plane)
  const wallGlow = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), wallGlowMat);
  wallGlow.position.set(48, 4.5, -9.5); wallGlow.userData.ndSkip = true; wallGlow.renderOrder = 1; Gg.add(wallGlow);
}
const gardenSmoke = makeSmoke(gardenGroup, [[48, 6, -10, 4], [44, 7, -11, 3]]);

// ---------- Diegetic text (3 total, one per frame, never more) ----------
// "SUNDAY 2 SEPTEMBER 1666" in shot 1 (sky title above Pudding Lane — it
// TRACKS the camera in worldState, like the houses board: 20 m out along the
// look ray, 5.4 m above it, so it sits ~15 deg above the look axis, in the
// sky above the ~8.2 m roof ridge. FIX ROUND 2: the fixed board at (-2, 11,
// -2.8) sat 28.9 deg off the fix-round camera's look axis — past the 28 deg
// vertical half-FOV — and the title fell out of frame (f0048).)
// (initial position = the tracked spot at f0, so frame 0 is right too)
const dateBoard = billboard(skyTitle('SUNDAY 2 SEPTEMBER 1666'), 7, 1.75, -9.6, 9.5, -4.5);
dateBoard.visible = false;
// "13,200 HOUSES" in shot 6 (sky title above the pulldown street — it TRACKS
// the camera in worldState, since the tracking camera moves 12 m)
const housesBoard = billboard(skyTitle('13,200 HOUSES'), 9, 2.25, -6, 11, -10);
housesBoard.visible = false;
// "EVENING, 4 SEPTEMBER" in shot 9 (sky title above the garden)
// FIX ROUND: the board was at y 9 — its top edge sat past the frame top and
// the title clipped (f0811). Lowered to y 7.6 and shrunk so the whole title
// sits inside the frame through the shot.
const eveningBoard = billboard(skyTitle('EVENING, 4 SEPTEMBER'), 5.5, 1.375, 48, 7.6, -7);
eveningBoard.visible = false;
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
  const outdoor = !['bakery', 'whitehall', 'order'].includes(S.id);
  streetGroup.visible = ['lane', 'pulldown', 'navyoffice'].includes(S.id);
  roofGroup.visible = S.id === 'roofs';
  bakeryGroup.visible = S.id === 'bakery';
  whitehallGroup.visible = S.id === 'whitehall' || S.id === 'order';
  steepleGroup.visible = S.id === 'steeples';
  ashGroup.visible = S.id === 'six';
  gardenGroup.visible = S.id === 'garden' || S.id === 'cheese';
  ruinsGroup.visible = S.id === 'navyoffice';
  // the far ground: warm it in the roofs shot so the top of the frame reads
  // as fire-lit ground, not a dead dark band
  farGroundMat.color.setHex(S.id === 'roofs' ? 0x6a4632 : 0x3a3630);
  // the two north-row houses in the cleared gap are pulled down before shot 10
  if (streetGroup.userData.gapHouses) {
    for (const hg of streetGroup.userData.gapHouses) hg.visible = S.id !== 'navyoffice';
  }
  // --- flames: a helper to drive one makeFlames group ---
  const driveFlames = (list, k, baseBoost = 1) => {
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      g.visible = k > 0.02;
      if (g.visible) {
        const s = g.userData.baseScale * (0.6 + 0.4 * k) * (0.9 + 0.2 * S.flickerK) * baseBoost;
        g.scale.set(s, s * 1.25, s);
        g.userData.outer.opacity = 0.55 + 0.45 * k;
        g.userData.inner.opacity = 0.6 + 0.4 * k;
        // the east wind bends the pulldown flames west (lean = rotation about z)
        if (g.userData.lean) g.rotation.z = 0.35 * S.windK;
      }
    }
  };
  // --- smoke: a helper to drive one makeSmoke group ---
  const driveSmoke = (list, k) => {
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      g.visible = k > 0.02;
      if (g.visible) {
        for (const m of g.children) m.material.opacity = 0.18 * k;
        if (g.userData.baseY === undefined) g.userData.baseY = g.position.y;
        g.position.y = g.userData.baseY + ((f % 90) / 90) * 1.5;
        g.scale.setScalar(g.userData.baseScale * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
      }
    }
  };
  // EVERY flame/smoke group is driven every frame (a group left visible by an
  // earlier shot would otherwise leak into the next shot sharing its parent).
  const inWhitehall = S.id === 'whitehall' || S.id === 'order';
  const inGarden = S.id === 'garden' || S.id === 'cheese';
  driveFlames(ovenFlames, S.id === 'bakery' ? S.fireK : 0);
  driveFlames(candleFlame, S.id === 'bakery' ? 0.6 : 0);
  driveFlames(pullFlames, S.id === 'pulldown' ? S.fireK : 0);
  driveFlames(roofFlames, S.id === 'roofs' ? S.fireK : 0);
  driveFlames(spreadFlames, S.id === 'roofs' ? S.fireK * S.glowK : 0);
  driveFlames(whitehallCandles, inWhitehall ? 0.7 : 0);
  driveFlames(chandFlames, inWhitehall ? 0.5 : 0);
  driveFlames(steepleFlames, S.id === 'steeples' ? S.fireK : 0);
  driveFlames(navyFlames, S.id === 'navyoffice' ? S.fireK : 0);
  driveSmoke(laneSmoke, S.id === 'lane' ? S.smokeK : 0);
  driveSmoke(pullSmoke, S.id === 'pulldown' ? S.smokeK : 0);
  driveSmoke(roofSmoke, S.id === 'roofs' ? S.smokeK : 0);
  driveSmoke(steepleSmoke, S.id === 'steeples' ? S.smokeK : 0);
  driveSmoke(sixSmoke, S.id === 'six' ? S.smokeK : 0);
  driveSmoke(gardenSmoke, inGarden ? S.smokeK : 0);
  driveSmoke(navySmoke, S.id === 'navyoffice' ? S.smokeK : 0);
  // the bakery window glow pulses with the fire (shot 1)
  if (S.id === 'lane') {
    bakeryWinMat.color.setHex(0xff9a30).lerp(new THREE.Color('#ffc050'), 0.5 + 0.5 * (S.flickerK - 0.75));
  }
  // the oven mouth glow pulses (shot 2)
  if (S.id === 'bakery') {
    ovenGlowPlane.material.color.setHex(0xff8a30).lerp(new THREE.Color('#ffc050'), 0.5 + 0.5 * (S.flickerK - 0.75));
  }
  // the house front the workmen haul (shot 6): it tilts toward the street as
  // pullK rises, and the hook poles track its top. Hidden in every other shot.
  pullFront.visible = S.id === 'pulldown';
  if (S.id === 'pulldown') {
    pullFront.rotation.x = 0.3 * S.pullK;
    for (const hook of pullHooks) {
      hook.visible = true;
      const p1 = hook.userData.p1, p2 = [hook.userData.p2[0], hook.userData.p2[1], hook.userData.p2[2] + 0.9 * S.pullK];
      const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
      const d = b.clone().sub(a), len = d.length();
      hook.position.copy(a).addScaledVector(d, 0.5);
      hook.scale.y = len / hook.geometry.parameters.height;
      hook.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    }
  } else {
    pullFront.rotation.x = 0;
    for (const hook of pullHooks) hook.visible = false;
  }
  // the Whitehall window glow pulses (shots 4, 5)
  if (inWhitehall) {
    winGlowPlane.material.color.setHex(0xff8a30).lerp(new THREE.Color('#ffb060'), 0.5 + 0.5 * (S.flickerK - 0.75));
  }
  // the steeple birds cross the red sky (shot 7)
  if (S.id === 'steeples') {
    for (let i = 0; i < steepleBirds.length; i++) {
      const b = steepleBirds[i];
      b.position.x = b.userData.baseX + ((f - 563) * 0.04);
      b.position.y = b.userData.baseY + 0.3 * Math.sin(f * 0.05 + i);
    }
  }
  // the garden (shots 9, 11): the wall glow + the Parmesan wheel lowers into
  // the pit (shot 9) / rises out with the hands (shot 11).
  // FIX ROUND: the 3D hands grip the wheel in BOTH shots now — in shot 9
  // they lower it into the pit (the old shot had the wheel floating with no
  // hands on it); in shot 11 they lift it out.
  if (inGarden) {
    wallGlowMat.opacity = 0.7;
    if (S.id === 'garden') {
      cheeseWheel.position.y = 2.75 - 0.7 * S.cheeseK; // FIX ROUND 2: the wheel ends in the pit's mouth (2.05), not floating above it
      cheeseHands.visible = true;
      cheeseHands.position.y = cheeseWheel.position.y;
    } else {
      cheeseWheel.position.y = 2.05 + 0.85 * S.liftK; // FIX ROUND 2: starts in the pit's mouth (2.05), holds at 2.90 — continuous with the garden shot's end
      cheeseHands.visible = true;
      cheeseHands.position.y = cheeseWheel.position.y;
    }
  } else {
    wallGlowMat.opacity = 0;
  }
  // FIX ROUND: the bakery window glow + big window only in the lane shot;
  // the roof-spread glow grows with glowK over the rooftops.
  if (streetGroup.userData.bakeryGlow) {
    streetGroup.userData.bakeryGlow.visible = S.id === 'lane';
    streetGroup.userData.bakeryWinBig.visible = S.id === 'lane';
  }
  if (roofGroup.userData.roofGlow) {
    const rg = roofGroup.userData.roofGlow;
    rg.visible = S.id === 'roofs';
    if (rg.visible) {
      rg.material.opacity = 0.15 + 0.35 * S.glowK;
      rg.scale.setScalar(0.5 + 0.9 * S.glowK);
    }
  }
  // the moon hangs low over Pudding Lane in the night shot
  moonMesh.visible = S.light === 'night';
  // diegetic text: "SUNDAY 2 SEPTEMBER 1666" in shot 1, "13,200 HOUSES" in
  // shot 6, "EVENING, 4 SEPTEMBER" in shot 9 — one text per frame, never more.
  // The pulldown camera tracks 12 m, so the houses board rides the camera's
  // look axis (30 m out, 17 m up — the sightline must clear the 8.8 m roof
  // ridge; the first two placements sat behind the rooftops and only a corner
  // showed) instead of sitting at a fixed spot.
  dateBoard.visible = S.id === 'lane';
  if (dateBoard.visible) {
    dateBoard.material.opacity = 0.95;
    // FIX ROUND 2: rides the camera's look axis (20 m out, 5.4 m above it —
    // ~15 deg above the look axis, top edge ~17.7 deg, inside the 27.5–28 deg
    // vertical half-FOV for the whole shot; horizontal edges ±9.7 deg vs the
    // ~16.3 deg half-FOV). The old fixed spot sat past the frame top.
    const C = camAt(f);
    const dx = C.look[0] - C.pos[0], dy = C.look[1] - C.pos[1], dz = C.look[2] - C.pos[2];
    const dl = Math.hypot(dx, dy, dz);
    dateBoard.position.set(C.pos[0] + dx / dl * 20, C.pos[1] + dy / dl * 20 + 5.4, C.pos[2] + dz / dl * 20);
  }
  housesBoard.visible = S.id === 'pulldown';
  if (housesBoard.visible) {
    housesBoard.material.opacity = 0.95;
    const C = camAt(f);
    const dx = C.look[0] - C.pos[0], dy = C.look[1] - C.pos[1], dz = C.look[2] - C.pos[2];
    const dl = Math.hypot(dx, dy, dz);
    housesBoard.position.set(C.look[0] + dx / dl * 30, C.look[1] + dy / dl * 30 + 17, C.look[2] + dz / dl * 30);
  }
  eveningBoard.visible = S.id === 'garden';
  if (eveningBoard.visible) eveningBoard.material.opacity = 0.95;
  // warm fill light: the oven mouth, the Whitehall candles, the bakery window,
  // the garden wall glow, the firelight on the street
  if (S.id === 'bakery') { dropGlow.intensity = 2.5; dropGlow.position.set(68, 4, -4); }
  else if (inWhitehall) { dropGlow.intensity = 2.0; dropGlow.position.set(68, 4.5, -2); }
  else if (S.id === 'lane') { dropGlow.intensity = 1.5; dropGlow.position.set(-6, 5, -6); }
  else if (S.id === 'pulldown') { dropGlow.intensity = 2.5; dropGlow.position.set(-6, 6, -4); }
  else if (S.id === 'roofs') { dropGlow.intensity = 2.0; dropGlow.position.set(0, 9, -8); }
  else if (S.id === 'steeples') { dropGlow.intensity = 2.0; dropGlow.position.set(0, 7, -18); }
  else if (S.id === 'navyoffice') { dropGlow.intensity = 2.5; dropGlow.position.set(2, 6, -4); }
  else if (inGarden) { dropGlow.intensity = 1.5; dropGlow.position.set(48, 4, -6); }
  else if (S.id === 'six') { dropGlow.intensity = 0.8; dropGlow.position.set(0, 5, 0); }
  else dropGlow.intensity = 0;
  // the trees sway (a slow breeze)
  for (let i = 0; i < bareTrees.length; i++) bareTrees[i].rotation.z = S.swayK * 0.02;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a
  // still image. Dark blue-grey at night, orange-grey over the fire, pale at dusk.
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    if (c.userData.lowCloud) {
      c.position.x = c.userData.baseX;
      c.visible = outdoor;
      c.material.opacity = S.light === 'fire' ? 0.6 : 0.5;
      c.material.color.set(S.light === 'fire' ? '#5a3a28' : '#3a4660');
      continue;
    }
    if (c.userData.noDrift) {
      c.position.x = c.userData.baseX;
      c.visible = outdoor && S.light === 'day';
      c.material.opacity = 0.75;
      c.material.color.set('#ffffff');
      continue;
    }
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    c.material.opacity = S.light === 'fire' || S.light === 'duskFire' ? 0.55 : S.light === 'dusk' ? 0.6 : S.light === 'ash' ? 0.45 : 0.5;
    c.material.color.set(S.light === 'fire' || S.light === 'duskFire' ? '#5a3a28' : S.light === 'dusk' ? '#8a6a7a' : S.light === 'ash' ? '#c8c4bc' : '#4a5878');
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

