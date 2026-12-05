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
      c = mix(c, glint, streak*.35);
      gl_FragColor = vec4(c,1.);
      #include <fog_fragment>
    }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = -5; water.visible = false; // hidden — the lake uses its own flat toon plane
water.userData.nd = waterNd; water.receiveShadow = false; scene.add(water);

// ---------- materials for this short ----------
const grassMat = texM(P.grass(6), 40, 40);
const ashGroundMat = texM(P.ashDebris(102), 24, 24);
const dirtMat = texM(P.dirt(7), 6, 30);
const plankMat = texM(P.planks(1), 1, 6);
const timberMat = texM(P.beam(2), 1, 2);
const roofMat = texM(P.roof(9), 2, 2);
const stoneMat = texM(P.stone(4), 1, 1);
const volcanoMat = texM(P.volcano(21), 4, 2);
const volcanoSkirtMat = texM(P.forestSlope(104), 6, 3);
const seismoPaperMat = texM(P.seismoPaper(101), 1, 1);
const quakeMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.quakeMarks(103)), transparent: true, opacity: 0, fog: true, depthWrite: false });
const trunkMat = toon({ color: '#6a4a32' });
const leafMat = toon({ color: '#4a7a32' });
const leafMat2 = toon({ color: '#5a8a3a' });
const pineMat = toon({ color: '#3a6a2e' });
const pineMat2 = toon({ color: '#4a7a38' });
const bushMat = toon({ color: '#5c8a3c' });
const rockMat = toon({ color: '#7a7a72' });
const hillMat = toon({ color: '#6a7a52' });
const hillFarMat = toon({ color: '#7a8a5c' });
const farGroundMat = toon({ color: '#5a6a42' });
const farAshMat = toon({ color: '#8a8580' });
const snowMat = toon({ color: '#f4f6fa' });
const bulgeMat = toon({ color: '#8a7a62' }); // lighter tan: the swelling flank must stand out from the green skirt
const slabMat = texM(P.slabRock(21), 4, 2); // fresh rock face: mid-grey rock with dark fissures (FIX parent gate: volcanoLight's thin brown streaks read as wood planks at 2 m repeat)
const lakeMat = toon({ color: '#3f7ab0' });
const lakeGlintMat = new THREE.MeshBasicMaterial({ color: '#cfe8f8', transparent: true, opacity: 0.4, fog: true, depthWrite: false });
const ashMat = toon({ color: '#8a8580' });
const ashDarkMat = toon({ color: '#6a6560' });
const interiorWallMat = toon({ color: '#d8cbb2' });
const windowDarkMat = toon({ color: '#2b2430' });
const windowWarmMat = toon({ color: '#ffd880' });
const lampMat = toon({ color: '#c9a24a' });
const tableMat = toon({ color: '#6a4a2a' });
const creamMat = toon({ color: '#e8dcc0' });
const ironMat = toon({ color: '#5c5a57' });
const brassMat = toon({ color: '#b08a4a' });
const woodMat = toon({ color: '#7a5434' });
const darkWoodMat = toon({ color: '#4a3524' });
const redMat = toon({ color: '#b8282b' });
const whiteMat = toon({ color: '#f2f2ee' });
const carMat = toon({ color: '#2a3a5a' });
const carRoofMat = toon({ color: '#d8dce4' });
const tyreMat = toon({ color: '#1e1e22' });
const mastMat = toon({ color: '#6a6a72' });
const radioMat = toon({ color: '#3a3a44' });
const dialMat = toon({ color: '#2a4a3a' });
const bedMat = toon({ color: '#7a4a3a' });
const chairMat = toon({ color: '#5a3a5a' });
const catGreyMat = toon({ color: '#5a5a60' });
const catOrangeMat = toon({ color: '#c98a4a' });
const flameMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.flameTongue(33)), transparent: true, opacity: 0, fog: false, depthWrite: false });
const smokeMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.ashCloud(36)), transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide });
const paleSmokeMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.paleSmoke(39)), transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide });
const waveMat = new THREE.MeshBasicMaterial({ color: '#5a5550', transparent: true, opacity: 0, fog: true, depthWrite: false, side: THREE.DoubleSide });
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
  // three LOW clouds over the valley so the sky is not a blank gradient
  for (const [cx, cy, cz, cs] of [[-20, 60, -90, 40], [40, 65, -100, 35], [90, 70, -80, 38]]) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, 3);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
    m.position.set(cx, cy, cz); m.scale.setScalar(cs);
    m.userData.baseX = m.position.x;
    m.userData.ndSkip = true; m.userData.isCloud = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  }
  // three LOW clouds over the valley so the sky is not a blank gradient.
  // They sit SOUTH of the valley (z +55..70, past the volcano) — an earlier
  // placement at z -40 put them 12 m in front of the hook camera and they
  // filled the whole top of the frame as a peach wash.
  for (const [cx, cy, cz, cs] of [[-15, 16, 60, 26], [5, 18, 70, 30], [20, 15, 55, 24]]) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, 5);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
    m.position.set(cx, cy, cz); m.scale.setScalar(cs);
    m.userData.baseX = m.position.x; m.userData.lowCloud = true;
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
// a field tree: straight trunk + two stacked canopy spheres. The canopy
// group is returned so worldState can sway it.
const canopyGroups = [];
const fieldTree = (x, z, h = 9, s = 1, parent = scene, baseY = DECK) => {
  const g = new THREE.Group(); g.position.set(x, baseY, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, h * 0.45, 7), trunkMat, 0, h * 0.22, 0, g);
  const canopy = new THREE.Group(); canopy.position.set(0, h * 0.42, 0); g.add(canopy);
  const mats = [leafMat, leafMat2];
  for (let i = 0; i < 2; i++) {
    const r = (1.9 - i * 0.5) * s * (h / 9);
    add(new THREE.SphereGeometry(r, 10, 8), mats[i % 2], (i % 2 ? 0.5 : -0.4) * s, h * 0.14 + i * h * 0.2, (i % 2 ? -0.3 : 0.4) * s, canopy, { cast: false });
  }
  canopyGroups.push(canopy); return g;
};
// a conifer pine: trunk + 3 stacked cones (the blast-path forest). The group
// origin is at the base so worldState can rotate it to topple the tree.
const forestTrees = [];
const pineTree = (x, z, h = 8, parent = scene, baseY = DECK) => {
  const g = new THREE.Group(); g.position.set(x, baseY, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.14, 0.22, h * 0.3, 6), trunkMat, 0, h * 0.15, 0, g);
  for (let i = 0; i < 3; i++) {
    const r = (2.2 - i * 0.65) * (h / 8);
    add(new THREE.ConeGeometry(r, h * 0.42, 8), i % 2 ? pineMat2 : pineMat, 0, h * (0.32 + i * 0.22), 0, g, { cast: false });
  }
  g.userData.baseZ = z; forestTrees.push(g); return g;
};
// a small cat: body + head + ears + tail, sitting (or lying) on the porch.
// Cats are background figures only, never named (fact pack).
const catMesh = (x, z, mat, lying = false, parent = scene) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); parent.add(g);
  const body = add(new THREE.SphereGeometry(0.16, 10, 8), mat, 0, lying ? 0.1 : 0.16, 0, g, { cast: false });
  body.scale.set(1.5, 0.75, 0.8);
  add(new THREE.SphereGeometry(0.11, 10, 8), mat, 0.22, lying ? 0.14 : 0.34, 0, g, { cast: false });
  for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.045, 0.09, 4), mat, 0.22 + s * 0.06, lying ? 0.22 : 0.44, 0, g, { cast: false });
  const tail = add(new THREE.CylinderGeometry(0.025, 0.02, 0.3, 5), mat, -0.24, lying ? 0.1 : 0.2, 0, g, { cast: false });
  tail.rotation.z = 0.7;
  g.rotation.y = 0.9; // fixed yaw (deterministic)
  return g;
};
// a microphone: handle + head sphere, on a thin stand (standH 0 = handheld)
const micMesh = (x, y, z, standH = 0, parent = scene) => {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  if (standH > 0) add(new THREE.CylinderGeometry(0.02, 0.02, standH, 6), ironMat, 0, -standH / 2, 0, g, { cast: false });
  const handle = add(new THREE.CylinderGeometry(0.035, 0.045, 0.28, 8), ironMat, 0, 0.1, 0, g, { cast: false });
  handle.rotation.z = 0.35;
  const head = add(new THREE.SphereGeometry(0.085, 10, 8), radioMat, 0.1, 0.28, 0, g, { cast: false });
  head.scale.set(1, 1.15, 1);
  return g;
};
// orange/white striped barrier board texture
const barrierTex = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#e86a20';
  for (let x = -128; x < 640; x += 128) { g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 64, 0); g.lineTo(x + 128, 0); g.lineTo(x + 64, 128); g.closePath(); g.fill(); }
  g.strokeStyle = '#3a2c1c'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 120);
  return c;
})();

// ---------- The valley (shots 1, 2, 3, 4, 5, 6, 8, 9, 10, 12) ----------
// Ground x -80..80, z -60..80; Spirit Lake (x -30..30, z 22..34); the volcano
// cone at (0,2,48); hills closing the horizon; the lodge at (0,2,8).
const valleyGroup = new THREE.Group(); scene.add(valleyGroup);
const ground = add(new THREE.PlaneGeometry(170, 150), grassMat, 0, DECK, 10, valleyGroup, { cast: false });
ground.rotation.x = -Math.PI / 2;
const farGround = add(new THREE.PlaneGeometry(600, 600), farGroundMat, 0, DECK - 0.1, 10, valleyGroup, { cast: false });
farGround.rotation.x = -Math.PI / 2;
// hills closing the horizon (half-buried spheres)
{ const r = P.rng(71);
  for (const [hx, hz, hr, hs] of [[-95, -20, 42, 0.42], [-70, 60, 36, 0.38], [85, -30, 44, 0.45], [95, 55, 38, 0.4], [0, -95, 48, 0.35], [-30, 95, 40, 0.4], [45, 100, 42, 0.42], [-110, 20, 40, 0.4], [110, 10, 40, 0.4]]) {
    const hill = add(new THREE.SphereGeometry(hr, 16, 12), hr > 40 ? hillFarMat : hillMat, hx, DECK - hr * hs * 0.55, hz, valleyGroup, { cast: false });
    hill.scale.y = hs;
  }
}
// Spirit Lake: a flat blue plane between the volcano and the lodge
const lake = add(new THREE.PlaneGeometry(80, 12), lakeMat, 0, DECK + 0.05, 28, valleyGroup, { cast: false });
lake.rotation.x = -Math.PI / 2;
for (const [gx, gz, gw] of [[-16, 26, 8], [8, 30, 10], [24, 25, 6]]) {
  const gl = add(new THREE.PlaneGeometry(gw, 0.25), lakeGlintMat, gx, DECK + 0.08, gz, valleyGroup, { cast: false });
  gl.rotation.x = -Math.PI / 2;
}
// the lake road: a dirt strip east-west at z 16, past the lodge
const road = add(new THREE.PlaneGeometry(56, 2.6), dirtMat, -12, DECK + 0.04, 16, valleyGroup, { cast: false });
road.rotation.x = -Math.PI / 2;
// a dirt path from the foreground to the lodge porch (hook-shot foreground)
const path = add(new THREE.PlaneGeometry(2.4, 32), dirtMat, 0, DECK + 0.03, -12, valleyGroup, { cast: false });
path.rotation.x = -Math.PI / 2;
// near-foreground dressing for the hook shot: bushes + a few pines at the
// frame edges so the bottom of the frame is not empty green field
const bushes = [];
for (const [bx, bz, br] of [[-12, -18, 0.9], [10, -22, 0.8], [-6, -8, 0.7], [14, -10, 0.9], [-18, -6, 0.8], [6, -28, 1.0], [-16, -28, 0.8], [18, -16, 0.7], [-9, -14, 0.6], [4, -20, 0.65]]) {
  const b = add(new THREE.SphereGeometry(br, 10, 8), bushMat, bx, DECK + br * 0.55, bz, valleyGroup, { cast: false });
  b.scale.y = 0.7; bushes.push(b);
}
// ---------- Mount St. Helens (shots 1, 2, 4, 5, 6, 8, 9, 12) ----------
// A steep cone (r 22, h 30) with a snow cap, a green forested skirt at its
// base, a bulging north flank (shot 4), a sliding face slab (shot 8), and a
// shorter smoking cone for the aftermath (shot 12).
const volcanoGroup = new THREE.Group(); scene.add(volcanoGroup);
const cone = add(new THREE.ConeGeometry(22, 30, 24), volcanoMat, 0, 17, 48, volcanoGroup);
const snowCap = add(new THREE.ConeGeometry(5.5, 7, 24), snowMat, 0, 28.5, 48, volcanoGroup);
// the green forested skirt: a truncated cone hugging the main cone's slope
// over y 2..14 (bottom r 22.8, top r 13.6 — slightly proud of the cone all
// the way up, so the lower mountain reads as forested, the top as rock)
const skirt = add(new THREE.CylinderGeometry(11.5, 22.8, 15, 24, 1, true), volcanoSkirtMat, 0, 9.5, 48, volcanoGroup);
// treeline ring: small pines ringing the skirt's top edge so the green/rock
// seam is not a perfect straight circle around the cone
const treeline = [];
{ const r = P.rng(105);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + r() * 0.2, rr = 11.2 + r() * 1.2;
    treeline.push(add(new THREE.ConeGeometry(0.8 + r() * 0.5, 2.2 + r() * 1.2, 7), i % 2 ? pineMat2 : pineMat, Math.cos(a) * rr, 15.2 + r() * 0.8, 48 + Math.sin(a) * rr, volcanoGroup, { cast: false }));
  }
}
// the bulge: a flattened sphere on the north flank, growing with bulgeK
const bulge = add(new THREE.SphereGeometry(6, 16, 12), bulgeMat, 0, 13, 36.5, volcanoGroup);
bulge.scale.set(1, 0.55, 0.6); bulge.visible = false;
// the north-face slab: one grey slab that slips down as a whole (shot 8).
// FIX (parent gate): 20x14 m filled 63% of the frame and read as a wooden
// box. Now 14x10 m, grey fissured rock, and the camera is pulled back.
const slab = add(tbox(14, 10, 3, 4), slabMat, 0, 16, 35, volcanoGroup);
slab.rotation.x = 0.9; slab.visible = false;
// dust puffs at the slab's base as it slides (shot 8 only)
const slideDust = [];
for (let i = 0; i < 3; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.7), paleSmokeMat());
  m.position.set(-6 + i * 6, 4.5, 26); m.scale.setScalar(8 + i * 2); m.userData.ndSkip = true; m.renderOrder = 1; m.visible = false;
  scene.add(m); slideDust.push(m);
}
// the sideways blast: grey ash billboards bursting from the north flank
const blastClouds = [];
for (let i = 0; i < 5; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paleSmokeMat());
  m.position.set([-20, -10, 0, 10, 20][i], [15, 13, 16, 14, 12][i], [30, 32, 28, 31, 33][i]);
  m.scale.setScalar(10 + i * 2); m.userData.ndSkip = true; m.renderOrder = 1; m.visible = false;
  scene.add(m); blastClouds.push(m);
}
// thin smoke columns over the short cone (shot 12) + a steam wisp (shot 1)
const plainSmoke = [];
for (let i = 0; i < 3; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), paleSmokeMat());
  m.position.set(-3 + i * 3, 24, 48); m.scale.setScalar(7); m.userData.ndSkip = true; m.renderOrder = 1; m.visible = false;
  scene.add(m); plainSmoke.push(m);
}
// the shorter aftermath cone (lost ~1,300 ft): r 16, h 18, no snow cap
const shortCone = add(new THREE.ConeGeometry(16, 18, 24), volcanoMat, 0, 11, 48, volcanoGroup);
shortCone.visible = false;
// ---------- The log lodge (shots 1, 2, 3, 4, 5, 6) ----------
// Log walls, shingle gable roof, porch facing north (toward the lake and the
// volcano), door + two warm windows, firewood stack, barrels, two cats.
const lodgeGroup = new THREE.Group(); scene.add(lodgeGroup);
{
  const L = lodgeGroup;
  add(tbox(8, 3, 5, 2), plankMat, 0, 3.5, 8, L); // walls y 2..5, z 5.5..10.5
  gableRoof(8, 1.8, 5.4, roofMat, 0, 5, 8, L, plankMat);
  add(tbox(8, 0.15, 2.6, 1), timberMat, 0, 2.08, 4.2, L, { cast: false }); // porch deck z 2.9..5.5
  for (const px of [-3.8, 3.8]) add(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 6), timberMat, px, 3.3, 3.1, L);
  add(tbox(8, 0.12, 2.6, 1), roofMat, 0, 4.75, 4.2, L, { cast: false }); // porch roof
  add(tbox(1.1, 2.2, 0.12, 1), darkWoodMat, -1.8, 3.1, 5.45, L); // door on the north face
  for (const wx of [-3.2, 2.6]) { // warm windows on the north face: thin boxes
    // (a flat plane faces +z, away from the camera, and is backface-culled)
    const win = add(tbox(1.1, 1.1, 0.06, 1), new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }), wx, 3.6, 5.42, L, { cast: false });
    win.userData.ndSkip = true;
    add(tbox(1.3, 0.12, 0.14, 1), timberMat, wx, 4.2, 5.45, L, { cast: false });
    add(tbox(1.3, 0.12, 0.14, 1), timberMat, wx, 3.0, 5.45, L, { cast: false });
  }
  // firewood stack + barrels at the lodge's east side
  for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 7), timberMat, 4.6, 2.2 + (i % 2) * 0.3, 9.5 + (i % 3) * 0.4, L, { cast: false }).rotation.z = Math.PI / 2;
  for (const [bx, bz] of [[-4.6, 9.8], [-4.6, 8.6]]) add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), woodMat, bx, 2.45, bz, L);
  // a rocking chair on the porch
  add(tbox(0.7, 0.08, 0.6, 1), darkWoodMat, 3.2, 2.5, 4.6, L, { cast: false });
  add(tbox(0.7, 0.9, 0.08, 1), darkWoodMat, 3.2, 3.0, 4.95, L, { cast: false });
}
// the cats: two small background figures on the porch (shots 2 and 5 only)
const cats = [catMesh(-1.8, 4.8, catGreyMat, false, lodgeGroup), catMesh(1.9, 4.9, catOrangeMat, true, lodgeGroup)];
// ---------- Roadblock + patrol car (shot 3) ----------
// A striped barrier across the lake road and a parked patrol car, the lodge
// waiting at the end of the road.
const roadGroup = new THREE.Group(); scene.add(roadGroup);
{
  const Rg = roadGroup;
  for (const px of [-13.2, -10.8]) add(tbox(0.18, 1.1, 0.18, 1), woodMat, px, 2.55, 16, Rg);
  const board = add(new THREE.PlaneGeometry(2.6, 0.55), new THREE.MeshBasicMaterial({ map: P.tex(barrierTex), fog: true }), -12, 3.0, 16, Rg, { cast: false });
  board.userData.ndSkip = true;
  // patrol car: dark blue body, pale roof, red light bar, four wheels
  const car = new THREE.Group(); car.position.set(-10, 0, 16); car.rotation.y = Math.PI / 2; Rg.add(car);
  add(tbox(4.2, 0.65, 1.8, 1), carMat, 0, 2.55, 0, car);
  add(tbox(2.2, 0.55, 1.6, 1), carRoofMat, -0.2, 3.1, 0, car);
  add(tbox(0.9, 0.18, 0.5, 1), redMat, -0.2, 3.45, 0, car, { cast: false });
  for (const [wx, wz] of [[-1.5, 0.95], [1.5, 0.95], [-1.5, -0.95], [1.5, -0.95]]) {
    const wheel = add(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 10), tyreMat, wx, 2.34, wz, car, { cast: false });
    wheel.rotation.x = Math.PI / 2;
  }
  add(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshBasicMaterial({ color: '#cfe8f8', fog: true }), 1.05, 2.9, 0, car, { cast: false }).rotation.y = Math.PI / 2;
}
// ---------- The blast-path forest (shots 4, 10) ----------
// Pine rows on the valley floor north of the lake road; every tree topples
// northward (toward -z) as the grey wave sweeps past it.
const forestGroup = new THREE.Group(); scene.add(forestGroup);
{
  const r = P.rng(55);
  for (const fz of [-8, -14, -20, -26, -32]) {
    for (let fx = -38; fx <= 38; fx += 6) {
      const jx = fx + (r() - 0.5) * 3, jz = fz + (r() - 0.5) * 2.5;
      pineTree(jx, jz, 7 + r() * 3, forestGroup);
    }
  }
}
// the grey blast wave: a solid wall of ash sweeping north across the forest.
// FIX (parent gate, round F2): a flat PLANE reads as a veil (round 1) or a
// diagonal stripe (round 2) from the north-east camera, because it is seen
// nearly edge-on. A BOX has a real north face and an east side face, so it
// reads as a solid grey WALL from any angle. Its north face sits at the
// formula front (z 8 - 55*waveK); the centre is 2 m behind it.
const wavePlane = new THREE.Mesh(new THREE.BoxGeometry(110, 7, 4), waveMat);
wavePlane.position.set(0, 3.5, 10); wavePlane.userData.ndSkip = true; wavePlane.renderOrder = 1; wavePlane.visible = false;
scene.add(wavePlane);
// ---------- Edge trees (outdoor shots) ----------
const edgeTreeGroup = new THREE.Group(); scene.add(edgeTreeGroup);
{ const r = P.rng(77);
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (42 + r() * 28), z = -45 + r() * 100;
    fieldTree(x, z, 8 + r() * 4, 1, edgeTreeGroup);
  }
  for (let i = 0; i < 6; i++) fieldTree(-30 + i * 12, -52 + (i % 2) * 4, 9, 1, edgeTreeGroup);
}
// ---------- Johnston's hilltop post (shot 9) ----------
// A low grass rise north of the lodge, a radio mast with guy ropes, a field
// table with a radio set; the volcano looms behind to the south.
const postGroup = new THREE.Group(); scene.add(postGroup);
{
  const Pg = postGroup;
  const rise = add(new THREE.SphereGeometry(7, 16, 10), hillMat, 0, 1.2, -24, Pg, { cast: false });
  rise.scale.y = 0.22; // flattened: top y 2.74, so the post sits ON the hill
  add(new THREE.CylinderGeometry(0.07, 0.09, 5.5, 8), mastMat, -2.5, 4.7, -27, Pg);
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), mastMat, -2.5, 7.2, -27, Pg).rotation.z = Math.PI / 2;
  strut([-2.5, 7.2, -27], [-4.5, 2, -25], 0.02, ironMat, Pg);
  strut([-2.5, 7.2, -27], [-0.5, 2, -25], 0.02, ironMat, Pg);
  strut([-2.5, 7.2, -27], [-2.5, 2, -29.5], 0.02, ironMat, Pg);
  add(tbox(1.4, 0.1, 0.9, 1), tableMat, 1.6, 3.0, -26, Pg);
  for (const [lx, lz] of [[1.0, -26.3], [2.2, -26.3], [1.0, -25.7], [2.2, -25.7]]) add(tbox(0.08, 0.7, 0.08, 1), darkWoodMat, lx, 2.65, lz, Pg, { cast: false });
  add(tbox(0.7, 0.45, 0.45, 1), radioMat, 1.6, 3.3, -26, Pg);
  add(new THREE.PlaneGeometry(0.4, 0.25), new THREE.MeshBasicMaterial({ color: '#7ad0a0', fog: true }), 1.6, 3.35, -25.76, Pg, { cast: false }).userData.ndSkip = true;
  add(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 5), ironMat, 1.9, 4.2, -26, Pg, { cast: false });
}
// Johnston's hand mic (3D mesh at his raised right hand) + the interview mics.
// FIX (parent gate, round F): the old mic sat 0.55 m screen-LEFT of Johnston
// and read as floating. His raised (reaching) arm is on screen-RIGHT —
// world -x when the camera looks south — so the mic now sits there, at his
// mouth, with its head at his raised hand.
const johnstonMic = micMesh(-0.35, 4.35, -23.85, 0, postGroup);
const reporterMic = micMesh(0.1, 3.3, 4.8, 1.3, lodgeGroup); // stand mic between reporter and Truman
const quoteMic = micMesh(0.05, 2.96, 0.9, 0, lodgeGroup); // FIX round F4: F3 (0.1, 3.2, 0.9) put the ball over his left eye — his head centre is ~y 3.5, not 4.2. The ball now peeks in at the bottom edge, just below his chin (the handle runs off-frame below).
// ---------- The seismograph room (shot 7) ----------
// Interior set at x 60-72, z -8..4: floor, back + side walls, ceiling, a table
// with the drum seismograph, a wall chart, a lamp, a morning window.
const seismoGroup = new THREE.Group(); scene.add(seismoGroup);
let drumGroup, needlePivot;
{
  const Sg = seismoGroup;
  add(tbox(12, 0.2, 12, 2), timberMat, 66, 1.95, -2, Sg, { cast: false }); // floor
  add(tbox(12, 3.4, 0.2, 2), interiorWallMat, 66, 3.7, -8, Sg); // back wall
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 60, 3.7, -2, Sg); // left wall
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 72, 3.7, -2, Sg); // right wall
  add(tbox(12, 0.2, 12, 2), interiorWallMat, 66, 5.4, -2, Sg, { cast: false }); // ceiling
  // morning window in the back wall (bright plane + frame)
  add(new THREE.PlaneGeometry(2.2, 1.6), new THREE.MeshBasicMaterial({ color: '#ffe8b8', fog: true }), 69.5, 3.9, -7.88, Sg, { cast: false }).userData.ndSkip = true;
  add(tbox(2.4, 0.15, 0.1, 1), timberMat, 69.5, 4.75, -7.85, Sg, { cast: false });
  add(tbox(2.4, 0.15, 0.1, 1), timberMat, 69.5, 3.05, -7.85, Sg, { cast: false });
  // the table
  add(tbox(2.6, 0.12, 1.4, 1), tableMat, 66, 2.85, -2, Sg);
  for (const [lx, lz] of [[64.9, -2.6], [67.1, -2.6], [64.9, -1.4], [67.1, -1.4]]) add(tbox(0.1, 0.85, 0.1, 1), darkWoodMat, lx, 2.42, lz, Sg, { cast: false });
  // the seismograph: a paper-wrapped drum turning slowly, on a small stand
  drumGroup = new THREE.Group(); drumGroup.position.set(66, 3.35, -2.2); Sg.add(drumGroup);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.95, 20), seismoPaperMat);
  drum.rotation.z = Math.PI / 2; drum.castShadow = true; drumGroup.add(drum);
  add(tbox(0.12, 0.5, 0.12, 1), ironMat, 65.45, 3.0, -2.2, Sg, { cast: false });
  add(tbox(0.12, 0.5, 0.12, 1), ironMat, 66.55, 3.0, -2.2, Sg, { cast: false });
  // the needle: a thin arm pivoting above the drum, scribbling.
  // FIX (parent gate): the old pivot sat at y 3.95, so the arm's top appeared
  // ABOVE the "8:32 a.m." plaque's bottom in screen space and read as a bar
  // striking through the text. The pivot is lowered so the arm stays clear.
  needlePivot = new THREE.Group(); needlePivot.position.set(66, 3.8, -1.85); Sg.add(needlePivot);
  add(tbox(0.05, 0.75, 0.05, 1), ironMat, 0, -0.32, 0, needlePivot, { cast: false });
  add(new THREE.ConeGeometry(0.05, 0.14, 6), redMat, 0, -0.7, 0, needlePivot, { cast: false }).rotation.x = Math.PI;
  // a paper roll beside the drum + a wall chart + a lamp.
  // FIX (parent gate): the roll sat half out of the frame at the right edge.
  const roll = add(new THREE.CylinderGeometry(0.16, 0.16, 0.7, 12), creamMat, 66.9, 3.05, -2.4, Sg, { cast: false });
  roll.rotation.z = Math.PI / 2;
  add(new THREE.PlaneGeometry(1.6, 1.1), new THREE.MeshBasicMaterial({ map: P.tex(P.seismoPaper(101)), fog: true }), 62.5, 4.1, -7.88, Sg, { cast: false }).userData.ndSkip = true;
  add(new THREE.ConeGeometry(0.22, 0.3, 8), lampMat, 64.6, 3.15, -1.6, Sg, { cast: false });
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), ironMat, 64.6, 2.95, -1.6, Sg, { cast: false });
  // "8:32 a.m." plaque on the back wall above the table.
  // FIX (parent gate): raised to y 4.95 and shifted left so the needle arm
  // can never cross it in screen space (perspective overlap, not a collision).
  wallSign('8:32 a.m.', 2.6, 0.65, 65.2, 4.95, -7.88, Sg);
  // FIX (parent gate): the bottom half of the room was empty wood floor —
  // a rug and scattered paper sheets dress the foreground.
  add(tbox(3.2, 0.05, 2.0, 1), redMat, 66, 2.08, 0.8, Sg, { cast: false });
  for (const [px, pz, ry] of [[65.2, 0.2, 0.4], [66.8, 1.2, -0.3], [64.8, 1.4, 0.9]]) {
    const sh = add(new THREE.PlaneGeometry(0.55, 0.75), creamMat, px, 2.12, pz, Sg, { cast: false });
    sh.rotation.x = -Math.PI / 2; sh.rotation.z = ry;
  }
}
// ---------- The buried lodge cutaway (shot 11) ----------
// Cross-section set at x -70..-58: the lodge half-section (front wall removed,
// bed + table + chairs inside) under a thick grey debris mound, with a striped
// measuring pole marked "150 ft" at the top.
const cutawayGroup = new THREE.Group(); scene.add(cutawayGroup);
{
  const Cg = cutawayGroup;
  // debris mound looming over the lodge.
  // FIX (parent gate): the old mound sat low behind the back wall and read as
  // a grey hill behind the lodge, not burying it. It is RAISED (top y ~10.1)
  // so it towers over the roofline from the camera; its front stays at
  // z -3.5, touching the back wall but NOT intruding into the interior
  // (a forward move would have swallowed the bed/table/chairs).
  const mound = add(new THREE.SphereGeometry(7, 18, 12), ashMat, -64, 4.5, -10.5, Cg, { cast: false });
  mound.scale.set(1.3, 0.8, 1.0); // front at z -3.5, top at y ~10.1 — over the roofline
  const mound2 = add(new THREE.SphereGeometry(4.5, 14, 10), ashDarkMat, -68.5, 2.8, -9, Cg, { cast: false });
  mound2.scale.set(1, 0.5, 0.9);
  // debris spilled around the lodge's front: broken planks and grey chunks
  const chunk1 = add(tbox(0.9, 0.4, 0.6, 1), ashDarkMat, -65.5, 2.2, 0.5, Cg, { cast: false }); chunk1.rotation.y = 0.5;
  const chunk2 = add(tbox(0.7, 0.35, 0.5, 1), ashMat, -62.5, 2.15, 0.8, Cg, { cast: false }); chunk2.rotation.y = -0.4;
  const chunk3 = add(tbox(1.1, 0.3, 0.5, 1), plankMat, -64, 2.2, 1.2, Cg, { cast: false }); chunk3.rotation.y = 0.2;
  // FIX (parent gate): debris chunks sitting ON the roof slope, so the mound
  // reads as burying the lodge rather than standing behind it.
  const roofChunk1 = add(tbox(0.9, 0.35, 0.6, 1), ashDarkMat, -65, 5.15, -2, Cg, { cast: false }); roofChunk1.rotation.set(0.22, 0.3, 0);
  const roofChunk2 = add(tbox(0.7, 0.3, 0.5, 1), ashMat, -63, 5.05, -2.2, Cg, { cast: false }); roofChunk2.rotation.set(0.22, -0.4, 0);
  // FIX (parent gate): the bottom half of the frame was empty grey void — an
  // ash ground plane, a fallen pine and more chunks dress the foreground.
  const ashFloor = add(new THREE.PlaneGeometry(26, 18), ashGroundMat, -64, 2.0, 2, Cg, { cast: false });
  ashFloor.rotation.x = -Math.PI / 2;
  // (A fallen pine was considered for the foreground, but every placement
  // either blocked the cutaway interior or the measuring pole; the ash floor
  // plane + chunks below dress the foreground instead.)
  const chunk4 = add(tbox(0.8, 0.35, 0.55, 1), ashDarkMat, -60.5, 2.2, 3.2, Cg, { cast: false }); chunk4.rotation.y = 0.7;
  const chunk5 = add(tbox(0.6, 0.3, 0.5, 1), ashMat, -67.5, 2.18, 2.5, Cg, { cast: false }); chunk5.rotation.y = -0.6;
  // the lodge half-section: floor, back wall, roof slope, no front wall
  add(tbox(6, 0.2, 3, 2), plankMat, -64, 2.1, -2, Cg, { cast: false });
  add(tbox(6, 2.6, 0.2, 2), plankMat, -64, 3.4, -3.5, Cg);
  add(tbox(0.2, 2.6, 3, 2), plankMat, -67, 3.4, -2, Cg);
  add(tbox(0.2, 2.6, 3, 2), plankMat, -61, 3.4, -2, Cg);
  const roofSlab = add(tbox(6.6, 0.12, 3.4, 1), roofMat, -64, 4.9, -2, Cg, { cast: false });
  roofSlab.rotation.x = 0.22;
  // interior: bed, table, two chairs, a stove
  add(tbox(1.9, 0.35, 0.9, 1), bedMat, -66, 2.4, -3.0, Cg, { cast: false });
  add(tbox(0.5, 0.25, 0.7, 1), creamMat, -66.6, 2.65, -3.0, Cg, { cast: false });
  add(tbox(1.1, 0.1, 0.8, 1), tableMat, -63.5, 2.6, -2.2, Cg, { cast: false });
  for (const [lx, lz] of [[-63.9, -2.5], [-63.1, -2.5], [-63.9, -1.9], [-63.1, -1.9]]) add(tbox(0.07, 0.5, 0.07, 1), darkWoodMat, lx, 2.35, lz, Cg, { cast: false });
  for (const [cx, cz] of [[-62.4, -2.8], [-65.2, -1.6]]) {
    add(tbox(0.5, 0.08, 0.45, 1), chairMat, cx, 2.45, cz, Cg, { cast: false });
    add(tbox(0.5, 0.7, 0.08, 1), chairMat, cx, 2.85, cz + 0.22, Cg, { cast: false });
    // FIX (parent gate): the chairs had no legs and floated against the wall.
    for (const [lx, lz] of [[-0.2, -0.17], [0.2, -0.17], [-0.2, 0.17], [0.2, 0.17]])
      add(tbox(0.06, 0.25, 0.06, 1), darkWoodMat, cx + lx, 2.32, cz + lz, Cg, { cast: false });
  }
  add(tbox(0.6, 0.9, 0.6, 1), ironMat, -61.6, 2.65, -3.1, Cg, { cast: false });
  // the measuring pole: striped, 7 m tall, beside the lodge.
  // FIX (parent gate): the old pole at x -60.2 sat at the frame's right edge
  // and its board was cut off. The pole is moved 1.8 m toward the lodge.
  const pole = add(new THREE.CylinderGeometry(0.09, 0.09, 7, 8), new THREE.MeshBasicMaterial({ map: P.tex(barrierTex), fog: true }), -62.0, 5.5, -2, Cg, { cast: false });
  pole.userData.ndSkip = true;
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.15, 8), redMat, -62.0, 9.0, -2, Cg, { cast: false });
}
// "150 ft" plaque at the top of the pole (a camera-facing billboard).
// FIX (parent gate): moved with the pole and lowered to y 7.6 so it sits
// fully inside the frame (it was at the top-right corner, cut off).
const poleBoard = billboard(textPlaque('150 ft', 1024, 256), 2.4, 0.6, -62.0, 7.6, -1.4);
poleBoard.visible = false;
// "Harry R. Truman, 83" plaque on the lodge wall (a camera-facing billboard)
const trumanBoard = billboard(textPlaque('Harry R. Truman, 83', 1024, 256), 2.2, 0.55, 0, 4.2, 5.4);
trumanBoard.visible = false;
// "18 May 1980" sky title (a camera-facing billboard in the sky, above the cone's apex)
const dateBoard = billboard(skyTitle('18 May 1980'), 13, 3.25, -2, 37, 10);
dateBoard.visible = false;
// quake-mark decals ringing the volcano (the map shot)
const quakeMarks = [];
{ const r = P.rng(103);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r() * 0.5, d = 26 + r() * 14;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(9 + r() * 5, 9 + r() * 5), quakeMat());
    m.rotation.x = -Math.PI / 2; m.position.set(Math.cos(a) * d, DECK + 0.12, 48 + Math.sin(a) * d);
    m.userData.ndSkip = true; m.renderOrder = 1; m.visible = false;
    scene.add(m); quakeMarks.push(m);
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
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  // sets are gated to their own shots (Dancing Plague round A lesson: a set visible
  // from another set's camera reads as a strange building / floating slab)
  const dayShots = ['hook', 'porch', 'road', 'map', 'reporter', 'quote', 'slide', 'johnston'];
  const ashShots = ['trees', 'cutaway', 'plain'];
  const outdoor = S.id !== 'seismo' && S.id !== 'cutaway';
  valleyGroup.visible = S.id !== 'seismo' && S.id !== 'cutaway';
  for (const b of bushes) b.visible = dayShots.includes(S.id);
  // the ground turns to grey ash once the blast has passed (shots 10-12)
  const ashen = ashShots.includes(S.id);
  ground.material = ashen ? ashGroundMat : grassMat;
  farGround.material = ashen ? farAshMat : farGroundMat;
  // the lake is buried / gone after the blast; the lodge stands only pre-blast
  lake.visible = dayShots.includes(S.id);
  volcanoGroup.visible = dayShots.includes(S.id) || S.id === 'plain';
  // the full cone stands in the day shots; the short cone only in the aftermath
  cone.visible = dayShots.includes(S.id);
  snowCap.visible = dayShots.includes(S.id);
  skirt.visible = dayShots.includes(S.id);
  for (const t of treeline) t.visible = dayShots.includes(S.id);
  shortCone.visible = S.id === 'plain';
  // FIX (parent gate): the lodge stood directly behind Johnston at his post
  // (32 m south) and read as "a man shouting in front of his house". The
  // post is 6 miles from the lodge — the lodge is hidden in his shot, so the
  // volcano, mast and radio table carry the background instead.
  lodgeGroup.visible = dayShots.includes(S.id) && S.id !== 'johnston';
  roadGroup.visible = S.id === 'road';
  postGroup.visible = S.id === 'johnston';
  seismoGroup.visible = S.id === 'seismo';
  cutawayGroup.visible = S.id === 'cutaway';
  forestGroup.visible = S.id === 'map' || S.id === 'trees';
  edgeTreeGroup.visible = dayShots.includes(S.id);
  // the cats sit on the porch only while Truman is there (shots 2 and 5)
  for (const c of cats) c.visible = S.id === 'porch' || S.id === 'reporter';
  // diegetic text: "18 May 1980" in shot 1, "Harry R. Truman, 83" in shot 2,
  // "8:32 a.m." is a wall sign in the seismo room (always there, room-gated),
  // "150 ft" at the pole in shot 11 — one text per frame, never more
  dateBoard.visible = S.id === 'hook';
  if (dateBoard.visible) dateBoard.material.opacity = 0.95;
  trumanBoard.visible = S.id === 'porch';
  if (trumanBoard.visible) trumanBoard.material.opacity = 0.95;
  poleBoard.visible = S.id === 'cutaway';
  if (poleBoard.visible) poleBoard.material.opacity = 0.95;
  // the bulge swells on the north flank through the map shot (visible there only).
  // FIX (parent gate): the old bulge was a flat brown disc on the green slope.
  // It is bigger, rounder and prouder of the cone, in a lighter tan.
  bulge.visible = S.id === 'map';
  if (bulge.visible) {
    const k = S.bulgeK;
    bulge.scale.set(1.15 + 0.3 * k, 0.7 + 0.25 * k, 0.9 + 0.9 * k);
    bulge.position.z = 35.5 - 2.5 * k;
  }
  // the quake-mark decals ripple out around the cone in the map shot.
  // FIX (parent gate): the old marks were subtle — thicker and more opaque now.
  for (let i = 0; i < quakeMarks.length; i++) {
    const m = quakeMarks[i];
    m.visible = S.id === 'map';
    if (m.visible) {
      const k = clamp01((S.quakeK * 7 - i) / 2);
      m.material.opacity = 1.0 * k;
      const s = 0.9 + 0.6 * k;
      m.scale.set(s, s, 1);
    }
  }
  // the sideways blast bursts from the north flank in the hook shot
  for (let i = 0; i < blastClouds.length; i++) {
    const m = blastClouds[i];
    m.visible = S.id === 'hook' && S.blastK > 0.02;
    if (m.visible) {
      m.material.opacity = 0.85 * S.blastK;
      const s = (11 + i * 2) * (0.5 + 0.7 * S.blastK);
      m.scale.set(s, s * 0.55, 1);
    }
  }
  // the north-face slab slips down as one piece in the slide shot
  slab.visible = S.id === 'slide';
  if (slab.visible) {
    const k = S.slideK;
    slab.position.set(0, lerp(16, 7, k), lerp(35, 20, k));
    slab.rotation.x = lerp(0.9, -0.3, k);
  }
  // dust puffs billowing at the slab's base as it slides
  for (let i = 0; i < slideDust.length; i++) {
    const m = slideDust[i];
    m.visible = S.id === 'slide' && S.slideK > 0.05;
    if (m.visible) {
      m.material.opacity = 0.7 * S.slideK;
      m.position.y = 4.5 + S.slideK * 2 + i * 0.4;
      m.scale.setScalar((8 + i * 2) * (0.7 + 0.6 * S.slideK));
    }
  }
  // thin smoke over the short cone in the aftermath; a steam wisp in shot 1.
  // FIX (parent gate): the old smoke floated detached above the summit with a
  // gap — it now starts at the summit (y 21, overlapping the cone top at 20).
  for (let i = 0; i < plainSmoke.length; i++) {
    const m = plainSmoke[i];
    m.visible = S.smokeK > 0.02;
    if (m.visible) {
      m.material.opacity = 0.8 * S.smokeK;
      m.position.y = 21 + ((f % 120) / 120) * 2 + i * 0.4;
      m.scale.setScalar(9 * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
    }
  }
  // the forest topples northward as the grey wave sweeps past each tree.
  // FIX (parent gate): the old front travelled 45 m, so the last row never
  // fully fell (it stopped at k 0.5), and at mid-shot only the far row was
  // down. The front now travels 55 m and completes with the sentence.
  // (the wave front runs z 8 -> -47 as waveK runs 0 -> 1)
  for (const t of forestTrees) {
    // the wave front runs z 8 -> -47 as waveK runs 0 -> 1; a tree falls once
    // the front has passed it, over a 10 m fall zone
    const k = S.id === 'trees' ? clamp01((S.waveK * 55 - (8 - t.userData.baseZ)) / 10) : 0;
    t.rotation.x = -1.45 * k;
  }
  // the grey blast wave: a tall translucent wall sweeping north across the forest.
  // FIX (parent gate): the old wall was pale, thin and 34 m away — invisible.
  // It is darker, more opaque, and its front now reaches the camera side.
  wavePlane.visible = S.id === 'trees' && S.waveK > 0.02;
  if (wavePlane.visible) {
    wavePlane.position.z = 10 - 55 * S.waveK;
    wavePlane.material.opacity = 0.8;
  }
  // the seismograph drum turns; the needle scribbles, amplitude ramping with the quake
  if (drumGroup) drumGroup.rotation.x = S.drumSpin;
  if (needlePivot) needlePivot.rotation.z = S.needleK * 0.28 * Math.sin(f * 1.3) + S.needleK * 0.12 * Math.sin(f * 3.7 + 1.1);
  // the interview mics: Johnston's hand mic only in his shot, the stand mic
  // only in the reporter shot, the close-up mic only in the quote shot
  johnstonMic.visible = S.id === 'johnston';
  reporterMic.visible = S.id === 'reporter';
  quoteMic.visible = S.id === 'quote';
  // warm fill light: the seismo-room lamp and the porch lamp spill
  if (S.id === 'seismo') { dropGlow.intensity = 2.0; dropGlow.position.set(66, 4.5, 0); }
  else if (S.id === 'porch' || S.id === 'reporter' || S.id === 'quote') { dropGlow.intensity = 1.0; dropGlow.position.set(0, 4.5, 2); }
  else dropGlow.intensity = 0;
  // the field trees sway (a slow breeze)
  for (let i = 0; i < canopyGroups.length; i++) canopyGroups[i].rotation.z = S.swayK * 0.03;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a
  // still image. Ash-grey clouds in the ash shots, white/blue in the day shots.
  const night = false;
  for (const [ci, c] of clouds.entries()) {
    // only the true drifting clouds are driven here; billboards, glows, flames
    // and smoke are scene-level too but are handled above
    if (!c.userData.isCloud) continue;
    // low clouds hold station over the valley (they drifted out of frame in an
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
    c.material.color.set(ashen ? '#8a8a86' : shotAt(f).light === 'day' ? '#ffffff' : '#ffd0a0');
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
