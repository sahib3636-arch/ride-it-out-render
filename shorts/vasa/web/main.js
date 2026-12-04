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
const plaster2Mat = texM(P.plaster(18, 28), 1, 1);
const oakMat = texM(P.planks(71), 1, 6); // the Vasa's oak hull planking
const oakDarkMat = texM(P.planks(72), 1, 4);
const sailMat = texM(P.sailCloth(72), 1, 1);
const darkWoodMat = toon({ color: '#4a3524' });
const woodMat = toon({ color: '#7a5434' });
const ironMat = toon({ color: '#5c5a57' });
const brassMat = toon({ color: '#b08a4a' });
const goldMat = toon({ color: '#d9a845' });
const goldDarkMat = toon({ color: '#a87a28' });
const paperMat = toon({ color: '#f2ead8' });
const rockMat = toon({ color: '#7a7a72' });
const scrubMat = toon({ color: '#4a6a3a' });
const redMat = toon({ color: '#8a2a2a' });
const creamMat = toon({ color: '#e8dcc0' });
const hayMat = toon({ color: '#c9a24a' });
const leafMat = toon({ color: '#7a8a3a' });
const greenMat = toon({ color: '#4a7a3a' });
const blueMat = toon({ color: '#3a5a8a' });
// harbour water: a flat toon blue, NOT the shared ocean shader — the shader's
// sparkles are tuned for a 1600 m plane and read as big white pills on a small
// pool (cast test f0860). The plane is finite and closed by the bluffs + headlands
// so no grazing-angle ink band shows at the horizon (Roy Sullivan round G).
const harbourWaterMat = toon({ color: '#4a8ab0' });
const foamMat = toon({ color: '#e8f4f8' });
const mudMat = toon({ color: '#5a4632' });
const mudDarkMat = toon({ color: '#4a3826' });
const museumHullMat = texM(P.planks(73), 1, 6);
const trunkMat = toon({ color: '#5a4030' });
const pineMat = toon({ color: '#3f6b36' });
const pineDarkMat = toon({ color: '#2f5230' });
const windowLightMat = toon({ color: '#bfe0f0' });
const nightWinMat = toon({ color: '#2a3450' });
const sunGlowMat = toon({ color: '#ffe9a0' });
const steelMat = toon({ color: '#8a8a86' });
const ropeMat = toon({ color: '#c9b078' });
const hullRedMat = toon({ color: '#7a2a20' }); // the Vasa's red-painted upper works
const gunportMat = toon({ color: '#1a1410' });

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
  // three NEAR clouds (low, over the harbour) so the sky is not a blank gradient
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
const pine = (x, z, h = 6, y = DECK, parent = scene) => {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.14, 0.22, h * 0.4, 6), trunkMat, 0, h * 0.2, 0, g);
  const canopy = new THREE.Group(); canopy.position.set(0, h * 0.35, 0); g.add(canopy);
  for (let i = 0; i < 3; i++) {
    const r = (1.5 - i * 0.35) * (h / 6), ch = h * 0.32;
    add(new THREE.ConeGeometry(r, ch, 8), i % 2 ? pineMat : pineDarkMat, 0, h * 0.18 + i * h * 0.24, 0, canopy, { cast: false });
  }
  pineCanopies.push(canopy); return g;
};

// ---------- The harbour (shots 1-9) ----------
// Water north (z < 0), stone quay along z 0..16, waterfront houses south,
// Södermalm bluffs far north closing the horizon, headlands east + west.
// The Vasa rides at anchor at (shipX, 2, -8), bow east, gilded stern west.
const harbourGroup = new THREE.Group(); scene.add(harbourGroup);
let vasaGroup, sailsGroup, smokeBill, gustBills = [], floodJets = [], foamBills = [], bucketMesh, ropeMesh;
let dateBoard, raiseBoard, signGroup, sign2Group;
{
  // the harbour water: a finite flat toon plane, closed by bluffs + headlands
  const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(170, 100), harbourWaterMat);
  waterPlane.rotation.x = -Math.PI / 2; waterPlane.position.set(20, 1.95, -25);
  waterPlane.userData.nd = waterNd; waterPlane.receiveShadow = false; harbourGroup.add(waterPlane);
  // the quay: stone top + a north face wall down to the water (no gap, no void)
  add(tbox(150, 0.3, 16, 2), stoneMat, 20, 1.9, 8, harbourGroup, { cast: false }); // quay top (z 0..16)
  add(tbox(150, 1.4, 0.6, 2), stoneMossMat, 20, 1.3, 0, harbourGroup); // quay north face
  // ground south of the quay, under the houses
  add(tbox(150, 0.1, 30, 4), dirtMat, 20, 1.93, 31, harbourGroup, { cast: false });
  // waterfront houses along the quay (backs to the camera, fronts to the water)
  for (const [hx, hw, hd, hc] of [[-28, 10, 7, '#c96a4a'], [-12, 8, 6, '#e8dcc0'], [8, 9, 7, '#d9a441'], [26, 10, 6, '#e8dcc0'], [44, 8, 7, '#8a5a4a']]) {
    const hg = new THREE.Group(); hg.position.set(hx, 2, 21); harbourGroup.add(hg);
    add(tbox(hw, 4.5, hd, 1), plasterMat, 0, 2.25, 0, hg);
    gableRoof(hw, 2.2, hd + 0.4, roofMat, 0, 4.5, 0, hg, plasterMat);
    add(tbox(0.6, 1.6, 0.4, 1), darkWoodMat, 0, 5.6, -hd / 2 + 1, hg, { cast: false }); // chimney, rising past the ridge
    for (const [wx, wy] of [[-hw / 4, 2.8], [hw / 4, 2.8], [-hw / 4, 1.2], [hw / 4, 1.2]]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), nightWinMat);
      win.position.set(wx, wy, -hd / 2 - 0.02); win.rotation.y = Math.PI; win.userData.ndSkip = true; hg.add(win);
    }
    add(tbox(1.0, 2.0, 0.1, 1), darkWoodMat, 0, 1.0, -hd / 2 - 0.03, hg, { cast: false }); // door, water side
  }
  // a warehouse with a hoist beam at the east end of the quay
  const wh = new THREE.Group(); wh.position.set(56, 2, 21); harbourGroup.add(wh);
  add(tbox(12, 5.5, 8, 1), timberMat, 0, 2.75, 0, wh);
  gableRoof(12, 2.6, 8.4, roofMat, 0, 5.5, 0, wh, timberMat);
  add(tbox(3, 0.25, 0.25, 1), timberDarkMat, 0, 5.2, -4.6, wh, { cast: false }); // hoist beam
  // Södermalm bluffs: three big hills closing the northern horizon, houses on top
  // (hill formula: centre y 2-0.15*hr, scale.y 0.5, top at 2+0.35*hr — the Mount
  // Pelée formula buried its hills, this one does not)
  for (const [hx, hz, hr] of [[-30, -60, 20], [5, -66, 24], [38, -58, 18]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), M.hillFar, hx, 2 - hr * 0.15, hz, harbourGroup, { cast: false });
    h.scale.y = 0.5;
  }
  for (const [hx, hy, hz] of [[-32, 8.5, -58], [-24, 9.5, -62], [4, 10, -64], [14, 9, -62], [38, 8, -56]]) {
    const hg = new THREE.Group(); hg.position.set(hx, hy, hz); harbourGroup.add(hg);
    add(tbox(2.2, 1.6, 2, 1), plasterMat, 0, 0.8, 0, hg, { cast: false });
    gableRoof(2.2, 0.9, 2.2, roofMat, 0, 1.6, 0, hg, plasterMat);
  }
  // headlands closing the water's east + west horizon (no grazing-angle ink band)
  for (const [hx, hz, hr] of [[-62, -35, 16], [82, -38, 18]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), M.hillFar, hx, 2 - hr * 0.15, hz, harbourGroup, { cast: false });
    h.scale.y = 0.5;
  }
  // pines on the bluffs + along the quay's south edge
  pine(-20, -45, 8, 2, harbourGroup); pine(15, -48, 9, 2, harbourGroup); pine(45, -42, 7, 2, harbourGroup);
  pine(-38, 16, 6, 2, harbourGroup); pine(52, 16, 6.5, 2, harbourGroup);
  // quay dressing: barrels, crates, rope coils, bollards, capstan, baskets, cart
  for (const [bx, bz] of [[-14, 2], [-13, 3.2], [14, 2.5], [15.5, 3.5], [22, 2], [-24, 3]]) {
    add(new THREE.CylinderGeometry(0.35, 0.38, 0.9, 10), woodMat, bx, 2.5, bz, harbourGroup, { cast: false });
    add(new THREE.TorusGeometry(0.36, 0.02, 6, 14), ironMat, bx, 2.75, bz, harbourGroup, { cast: false }).rotation.x = Math.PI / 2;
  }
  for (const [cx, cz] of [[-18, 4], [18, 4.5], [30, 3], [-8, 2.5]]) add(tbox(0.8, 0.7, 0.8, 1), benchWoodMat, cx, 2.4, cz, harbourGroup);
  for (const [rx, rz] of [[-10, 1.5], [10, 1.8], [26, 1.5]]) {
    const coil = add(new THREE.TorusGeometry(0.45, 0.12, 8, 16), ropeMat, rx, 2.15, rz, harbourGroup, { cast: false });
    coil.rotation.x = Math.PI / 2;
  }
  for (let x = -36; x <= 48; x += 12) add(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 8), ironMat, x, 2.35, 1, harbourGroup, { cast: false }); // bollards
  add(new THREE.CylinderGeometry(0.5, 0.6, 1.0, 10), darkWoodMat, -20, 2.5, 6, harbourGroup, { cast: false }); // capstan
  for (let i = 0; i < 4; i++) { const bar = add(tbox(1.6, 0.08, 0.08, 1), woodMat, -20, 2.9, 6, harbourGroup, { cast: false }); bar.rotation.y = i * Math.PI / 4; }
  for (const [fx, fz] of [[-6, 3], [34, 5]]) add(new THREE.CylinderGeometry(0.4, 0.3, 0.5, 10), hayMat, fx, 2.3, fz, harbourGroup, { cast: false }); // fish baskets
  // a hand cart near the chart table
  add(tbox(1.4, 0.1, 0.8, 1), benchWoodMat, 6, 2.5, 10, harbourGroup);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 12), darkWoodMat, 6.5, 2.35, 10 + s * 0.45, harbourGroup, { cast: false }).rotation.x = Math.PI / 2;
  // "10 August 1628" — diegetic text element 1 of 3: a wooden signpost on the quay
  // in the foreground of shot 1 (gated in worldState). Board 3.2 m wide at y 4.2.
  signGroup = new THREE.Group(); signGroup.position.set(0, 2, 9); harbourGroup.add(signGroup);
  add(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 8), darkWoodMat, 0, 1.2, 0, signGroup, { cast: false });
  dateBoard = wallSign('10 August 1628', 2.6, 0.75, 0, 2.2, 0.15, signGroup);
  // the chart table (shot 3): table + the painted harbour map + compass + rope + rolls
  const table = new THREE.Group(); table.position.set(-6, 2, 9); harbourGroup.add(table);
  add(tbox(3.6, 0.12, 2.4, 1), benchWoodMat, 0, 0.95, 0, table);
  for (const [lx, lz] of [[-1.6, -1], [1.6, -1], [-1.6, 1], [1.6, 1]])
    add(tbox(0.1, 0.95, 0.1, 1), darkWoodMat, lx, 0.48, lz, table, { cast: false });
  const mapPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.25),
    new THREE.MeshBasicMaterial({ map: P.tex(P.harbourMap(71)), transparent: false, fog: true }));
  mapPlane.rotation.x = -Math.PI / 2; mapPlane.position.set(0, 1.03, 0); mapPlane.userData.ndSkip = true; table.add(mapPlane);
  add(new THREE.TorusGeometry(0.22, 0.03, 8, 20), brassMat, -1.2, 1.05, 0.7, table, { cast: false }).rotation.x = Math.PI / 2; // compass
  add(tbox(0.3, 0.02, 0.04, 1), ironMat, -1.2, 1.07, 0.7, table, { cast: false }).rotation.y = 0.6;
  const coil2 = add(new THREE.TorusGeometry(0.3, 0.08, 8, 16), ropeMat, 1.3, 1.06, -0.7, table, { cast: false });
  coil2.rotation.x = Math.PI / 2;
  for (const [px, pz] of [[-1.35, -0.75], [-1.2, -0.6]]) {
    const roll = add(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 8), paperMat, px, 1.1, pz, table, { cast: false });
    roll.rotation.z = Math.PI / 2; roll.rotation.y = 0.4;
  }
}

// ---------- The Vasa (shots 1, 2, 4-9) ----------
// Ship-local coords: origin at the waterline centre, x along the ship (bow east),
// y above the waterline, z off the centreline (south rail +z). Hull 18 m long,
// 4.6 m beam, deck at local y 1.8, bulwark top 2.4, masts to local y 12.
// The group is positioned + rolled from worldAt (shipX / heel / sinkY).
vasaGroup = new THREE.Group(); vasaGroup.position.set(0, 2, -8); scene.add(vasaGroup);
{
  // the hull: oak planks, red upper works, a gold sheer line
  add(tbox(18, 3.4, 4.6, 2), oakMat, 0, 0.7, 0, vasaGroup);
  add(tbox(18.1, 0.7, 4.7, 2), hullRedMat, 0, 1.9, 0, vasaGroup, { cast: false }); // red upper strake
  add(tbox(18.1, 0.12, 4.72, 1), goldMat, 0, 2.28, 0, vasaGroup, { cast: false }); // gold sheer line
  add(tbox(18.1, 0.5, 4.7, 1), mudDarkMat, 0, -0.85, 0, vasaGroup, { cast: false }); // dark below the waterline
  // the deck: planks at local y 1.8, inside the bulwark
  add(tbox(17.6, 0.1, 4.4, 2), benchWoodMat, 0, 1.8, 0, vasaGroup, { cast: false });
  // the bow: a tapered forepeak + the bowsprit angling up to the east
  const bow = add(new THREE.ConeGeometry(2.3, 3.2, 4), oakMat, 10.2, 0.7, 0, vasaGroup);
  bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4;
  const sprit = add(new THREE.CylinderGeometry(0.12, 0.18, 4.5, 8), woodMat, 11.5, 3.2, 0, vasaGroup, { cast: false });
  sprit.rotation.z = -0.7;
  // the gold lion figurehead at the bow
  const lion = new THREE.Group(); lion.position.set(12.2, 2.2, 0); vasaGroup.add(lion);
  add(new THREE.ConeGeometry(0.35, 1.0, 8), goldMat, 0.3, 0.2, 0, lion, { cast: false }).rotation.z = -Math.PI / 2;
  add(new THREE.SphereGeometry(0.32, 10, 8), goldMat, 0.9, 0.35, 0, lion, { cast: false });
  add(new THREE.ConeGeometry(0.12, 0.5, 6), goldDarkMat, 1.15, 0.55, 0, lion, { cast: false });
  // the stern castle: two tiers rising over the transom, gold sculptures on it
  add(tbox(3.2, 2.0, 4.6, 1), oakMat, -7.4, 3.4, 0, vasaGroup);
  add(tbox(2.6, 1.8, 4.2, 1), hullRedMat, -7.6, 5.3, 0, vasaGroup);
  add(tbox(2.7, 0.12, 4.3, 1), goldMat, -7.6, 6.2, 0, vasaGroup, { cast: false });
  // stern windows: three small dark panes on the transom (x -9.05, facing west)
  for (const wz of [-1.2, 0, 1.2]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), nightWinMat);
    win.position.set(-9.06, 4.2, wz); win.rotation.y = -Math.PI / 2; win.userData.ndSkip = true; vasaGroup.add(win);
  }
  // gilded stern sculptures: a cluster of gold figures on the transom + stern top
  const gilt = new THREE.Group(); gilt.position.set(-9.1, 5.2, 0); vasaGroup.add(gilt);
  for (let gi = 0; gi < 5; gi++) {
    const gz = -1.4 + gi * 0.7;
    add(tbox(0.12, 0.34, 0.22, 1), goldMat, 0, 0.17, gz, gilt, { cast: false });
    add(new THREE.SphereGeometry(0.12, 10, 8), goldMat, 0, 0.45, gz, gilt, { cast: false });
    add(new THREE.ConeGeometry(0.1, 0.26, 8), goldDarkMat, 0, 0.6, gz, gilt, { cast: false });
  }
  add(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), goldDarkMat, -9.1, 6.6, 0, vasaGroup, { cast: false }).rotation.x = Math.PI / 2; // stern lantern post
  add(new THREE.SphereGeometry(0.22, 10, 8), sunGlowMat, -9.1, 6.6, 0.9, vasaGroup, { cast: false }); // stern lantern
  // two rows of gunports on both sides: 14 per row per side = 56 dark openings
  // (the script never counts them; the rows suggest the 64 guns). Lower row just
  // above the waterline — the row that floods in shot 9.
  for (const s of [-1, 1]) for (const gy of [0.5, 1.5]) for (let i = 0; i < 14; i++) {
    const gx = -7.8 + i * 1.2;
    add(tbox(0.67, 0.67, 0.04, 1), goldMat, gx, gy, s * 2.36, vasaGroup, { cast: false });
    add(tbox(0.55, 0.55, 0.06, 1), gunportMat, gx, gy, s * 2.38, vasaGroup, { cast: false });
  }
  // bronze cannon run out of the lower row (south side, the camera side): eight
  // barrels protruding, plus the hero cannon at local x 2 for the shot-7 close-up
  for (const cx of [-7.8, -5.2, -2.6, 2, 4.6, 7.2]) {
    const barrel = add(new THREE.CylinderGeometry(0.14, 0.17, 1.3, 10), brassMat, cx, 0.5, 2.75, vasaGroup, { cast: false });
    barrel.rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(0.17, 0.035, 8, 14), ironMat, cx, 0.5, 3.35, vasaGroup, { cast: false }); // muzzle ring
  }
  for (const cx of [-6.5, -1.3, 3.3, 6.5]) {
    const barrel = add(new THREE.CylinderGeometry(0.14, 0.17, 1.0, 10), brassMat, cx, 0.5, -2.6, vasaGroup, { cast: false });
    barrel.rotation.x = Math.PI / 2;
  }
  // masts: main (0), fore (6), mizzen (-6) + yards + tops
  const mast = (mx, top) => {
    add(new THREE.CylinderGeometry(0.14, 0.22, top - 2.2, 8), woodMat, mx, (top + 2.2) / 2, 0, vasaGroup);
    add(tbox(0.7, 0.12, 0.7, 1), woodMat, mx, top - 0.6, 0, vasaGroup, { cast: false }); // the top platform
    return top;
  };
  mast(0, 12); mast(6, 10.5); mast(-6, 9);
  for (const [yx, yy, yl] of [[0, 8.6, 5.2], [0, 10.8, 4.0], [6, 7.8, 4.4], [6, 9.6, 3.4], [-6, 7.2, 3.6]]) {
    const yard = add(new THREE.CylinderGeometry(0.09, 0.09, yl, 8), woodMat, yx, yy, 0, vasaGroup, { cast: false });
    yard.rotation.x = Math.PI / 2;
  }
  // four sails set (the fact pack: four of her ten sails): two courses + two
  // topsails on the fore and main masts, a lateen on the mizzen. Square sails
  // face fore/aft (plane rotated y 90 deg, width along z).
  sailsGroup = new THREE.Group(); vasaGroup.add(sailsGroup);
  const sail = (sx, sy, w, h, rz = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: P.tex(P.sailCloth(72)), transparent: false, fog: true, side: THREE.DoubleSide }));
    m.position.set(sx, sy, 0); m.rotation.y = Math.PI / 2; m.rotation.z = rz; m.userData.ndSkip = true; sailsGroup.add(m); return m;
  };
  sail(0.3, 7.2, 4.6, 3.0); // main course
  sail(0.3, 10.0, 3.6, 2.2); // main topsail
  sail(6.3, 6.6, 4.0, 2.6); // fore course
  sail(6.3, 9.0, 3.0, 2.0); // fore topsail
  sail(-6.3, 6.4, 2.4, 2.0, 0.5); // mizzen lateen, canted
  // rigging: stays from the mast tops to the bow, stern and deck
  strut([0, 11.8, 0], [9, 3.5, 0], 0.03, ropeMat, vasaGroup);
  strut([0, 11.8, 0], [-9, 6.5, 0], 0.03, ropeMat, vasaGroup);
  strut([6, 10.3, 0], [12.5, 4.5, 0], 0.03, ropeMat, vasaGroup);
  strut([6, 10.3, 0], [-6, 8.8, 0], 0.03, ropeMat, vasaGroup);
  strut([-6, 8.8, 0], [0, 11.8, 0], 0.03, ropeMat, vasaGroup);
  strut([0, 11.8, 0], [3, 1.9, 2.2], 0.02, ropeMat, vasaGroup);
  strut([0, 11.8, 0], [3, 1.9, -2.2], 0.02, ropeMat, vasaGroup);
  strut([6, 10.3, 0], [8, 1.9, 2.2], 0.02, ropeMat, vasaGroup);
  strut([6, 10.3, 0], [8, 1.9, -2.2], 0.02, ropeMat, vasaGroup);
  // deck props: capstan, barrels, rope coils, a hatch, the sliding bucket (shot 5)
  add(new THREE.CylinderGeometry(0.45, 0.55, 0.9, 10), darkWoodMat, -3, 2.25, 0, vasaGroup, { cast: false }); // capstan
  for (let i = 0; i < 4; i++) { const bar = add(tbox(1.4, 0.07, 0.07, 1), woodMat, -3, 2.6, 0, vasaGroup, { cast: false }); bar.rotation.y = i * Math.PI / 4; }
  for (const [bx, bz] of [[-5, 1.5], [5, -1.5], [8.5, -1.2]]) {
    add(new THREE.CylinderGeometry(0.32, 0.35, 0.8, 10), woodMat, bx, 2.2, bz, vasaGroup, { cast: false });
    add(new THREE.TorusGeometry(0.33, 0.02, 6, 14), ironMat, bx, 2.45, bz, vasaGroup, { cast: false }).rotation.x = Math.PI / 2;
  }
  const coil3 = add(new THREE.TorusGeometry(0.4, 0.11, 8, 16), ropeMat, -1.5, 1.9, -1.5, vasaGroup, { cast: false });
  coil3.rotation.x = Math.PI / 2;
  add(tbox(1.6, 0.5, 1.2, 1), benchWoodMat, 3.5, 2.05, 0, vasaGroup, { cast: false }); // the hatch
  bucketMesh = new THREE.Group(); bucketMesh.position.set(1, 2.1, -1.5); vasaGroup.add(bucketMesh);
  add(new THREE.CylinderGeometry(0.24, 0.19, 0.5, 10), darkWoodMat, 0, 0.25, 0, bucketMesh, { cast: false });
  add(new THREE.TorusGeometry(0.24, 0.025, 6, 12), ironMat, 0, 0.45, 0, bucketMesh, { cast: false }).rotation.x = Math.PI / 2;
  // the swinging deck rope (shot 5): hangs from the main yard, swings with ropeK
  ropeMesh = new THREE.Group(); ropeMesh.position.set(7, 7.8, -1.8); vasaGroup.add(ropeMesh);
  add(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), ropeMat, 0, -1.1, 0, ropeMesh, { cast: false });
  // the salute smoke (shot 7): a soft ash puff at the hero gunport muzzle (local x 2)
  smokeBill = billboard(P.ashCloud(36), 1.6, 1.2, 6, 2.6, -4.6);
  smokeBill.material.opacity = 0;
  // the gust streaks (shot 8): pale streaks above the ship, driven in worldState
  for (let i = 0; i < 6; i++) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.2),
      new THREE.MeshBasicMaterial({ color: '#e8f0f8', transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    st.position.set(-14 + i * 6, 9 + (i % 3) * 2.5, -8); st.userData.ndSkip = true; st.renderOrder = -1;
    scene.add(st); clouds.push(st); gustBills.push(st);
  }
  // the flood jets (shot 9): chunky white water streams pouring through the
  // lower gunports — tapered cylinders (wide at the splash end), NOT flat
  // planes: the planes went edge-on and invisible once the heel passed ~0.4
  // rad, and the first box version read as flat white boards. The gunports dip
  // to the waterline as she heels, so the streams must read as solid masses in
  // front of the ports. Children of the ship group so they ride the heel.
  // Jet x positions sit between the run-out cannon (clear by >=0.07 m).
  for (const jx of [-4.2, -1.8, 0.6, 3.0, 5.4]) {
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.62, 3.0, 10),
      new THREE.MeshBasicMaterial({ color: '#e8f6fd', transparent: true, opacity: 0, fog: false, depthWrite: false }));
    jet.position.set(jx, 0.3, 2.7); jet.rotation.x = -0.12; jet.userData.ndSkip = true; jet.renderOrder = -1;
    vasaGroup.add(jet); clouds.push(jet); floodJets.push(jet);
  }
  // foam at the waterline along both sides of the hull (shimmer-animated)
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const fb = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.35),
      new THREE.MeshBasicMaterial({ map: P.tex(P.beerFoam(44)), transparent: true, opacity: 0.55, fog: false, depthWrite: false }));
    fb.position.set(-6.5 + i * 4.2, 0.05, s * 2.45); fb.rotation.x = s > 0 ? 0 : 0; fb.userData.ndSkip = true; fb.renderOrder = -1;
    vasaGroup.add(fb); clouds.push(fb); foamBills.push(fb);
  }
}

// ---------- The raising (shot 10) ----------
// Two A-frame cranes on a wooden barge lift the muddy hull out of the harbour.
// The hull rises with raiseK; the cables stretch to meet it.
const raiseGroup = new THREE.Group(); scene.add(raiseGroup);
let mudHull, mudDrips = [], cables = [], craneJibs = [];
{
  // the barge: a wooden platform floating at the harbour's east end
  add(tbox(16, 1.0, 10, 2), benchWoodMat, 60, 1.5, -6, raiseGroup);
  add(tbox(16.2, 0.3, 10.2, 1), timberDarkMat, 60, 1.05, -6, raiseGroup, { cast: false });
  // two A-frame cranes: legs + crossbeam + a jib reaching over the hull
  for (const cx of [54, 66]) {
    const cg = new THREE.Group(); cg.position.set(cx, 2, -6); raiseGroup.add(cg);
    for (const s of [-1, 1]) strut([-1.6, 0, s * 2.2], [0, 9, 0], 0.2, timberDarkMat, cg);
    add(tbox(0.3, 0.3, 4.6, 1), timberMat, 0, 5.5, 0, cg, { cast: false }); // crossbeam
    const jib = strut([0, 9, 0], [cx < 60 ? 3.2 : -3.2, 10.5, 0], 0.18, timberMat, cg); // jib over the hull
    craneJibs.push(jib);
    add(new THREE.CylinderGeometry(0.3, 0.35, 0.8, 10), ironMat, 0, 0.4, 0, cg, { cast: false }); // winch drum
  }
  // the muddy hull: dark wet oak, tilted, dripping (drips driven in worldState)
  mudHull = new THREE.Group(); mudHull.position.set(60, 1.5, -6); mudHull.rotation.z = 0.08; mudHull.rotation.x = 0.05; raiseGroup.add(mudHull);
  add(tbox(12, 2.6, 3.4, 2), mudMat, 0, 1.3, 0, mudHull);
  add(tbox(12.1, 0.5, 3.5, 1), mudDarkMat, 0, 0.1, 0, mudHull, { cast: false });
  add(tbox(2.4, 1.8, 3.4, 1), mudMat, -5, 3.2, 0, mudHull); // a broken stern castle stub
  for (let i = 0; i < 8; i++) { // mud streaks down the hull sides
    const st = add(tbox(0.25, 1.2, 0.05, 1), mudDarkMat, -5 + i * 1.5, 1.2, 1.72, mudHull, { cast: false });
    st.rotation.z = (i % 2 ? 1 : -1) * 0.1;
  }
  for (let mi = 0; mi < 6; mi++) // faint gunports on the raised hull (it must read as a ship, not a wall)
    add(tbox(0.5, 0.5, 0.06, 1), mudDarkMat, -5 + mi * 2, 1.0, 1.72, mudHull, { cast: false });
  const mstump = add(new THREE.CylinderGeometry(0.16, 0.2, 2.5, 8), mudDarkMat, 2, 3.8, 0, mudHull, { cast: false });
  mstump.rotation.z = 0.25; // a broken mast stump
  for (const sx2 of [-4, 4]) add(tbox(0.3, 2.8, 3.5, 1), mudDarkMat, sx2, 1.3, 0, mudHull, { cast: false }); // lifting straps over the hull
  for (let i = 0; i < 5; i++) { // drips falling off the hull (animated y in worldState)
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.9),
      new THREE.MeshBasicMaterial({ color: '#c8dce8', transparent: true, opacity: 0.8, fog: false, depthWrite: false }));
    d.position.set(-4 + i * 2, 0.2, 1.8); d.userData.ndSkip = true; d.renderOrder = -1;
    mudHull.add(d); clouds.push(d); mudDrips.push(d);
  }
  // the cables: unit cylinders stretched between the jib ends and the hull (worldState)
  for (let i = 0; i < 2; i++) {
    const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 6), ironMat);
    cb.userData.ndSkip = true; raiseGroup.add(cb); cables.push(cb);
  }
  // dockside ground + a few crates + the "333 years" signpost
  add(tbox(30, 0.3, 18, 2), stoneMat, 60, 1.9, 7, raiseGroup, { cast: false });
  add(tbox(30, 0.1, 20, 4), dirtMat, 60, 1.93, 26, raiseGroup, { cast: false });
  for (const [cx, cz] of [[50, 8], [70, 9], [52, 12]]) add(tbox(0.8, 0.7, 0.8, 1), benchWoodMat, cx, 2.4, cz, raiseGroup);
  sign2Group = new THREE.Group(); sign2Group.position.set(58.5, 2, 0); raiseGroup.add(sign2Group);
  add(new THREE.CylinderGeometry(0.09, 0.11, 2.0, 8), darkWoodMat, 0, 1.0, 0, sign2Group, { cast: false });
  raiseBoard = wallSign('333 years', 2.2, 0.6, 0, 2.0, 0.15, sign2Group);
  for (const [bx, bz] of [[56, 4], [63, 5]]) add(new THREE.CylinderGeometry(0.35, 0.38, 0.9, 10), woodMat, bx, 2.5, bz, raiseGroup, { cast: false }); // dock barrels
  const dcoil = add(new THREE.TorusGeometry(0.45, 0.12, 8, 16), ropeMat, 55, 2.15, 3, raiseGroup, { cast: false }); dcoil.rotation.x = Math.PI / 2;
}

// ---------- The Vasa Museum (shots 11-12) ----------
// Hall x 102..138, z -10..10, floor y=2, ceiling y=11, open to the south
// (camera side). The preserved hull stands on cradles at (120, 2, -2); visitors
// file past along a rope barrier at z 5.
const museumGroup = new THREE.Group(); scene.add(museumGroup);
let museumShip, museumGlow, sternFill;
{
  add(tbox(36, 0.1, 26, 2), woodFloorMat, 120, 1.96, 3, museumGroup, { cast: false }); // floor runs south to z 16, under the camera
  add(tbox(36, 9, 0.4, 2), plaster2Mat, 120, 6.5, -10, museumGroup); // north wall
  add(tbox(0.4, 9, 20, 2), plaster2Mat, 102, 6.5, 0, museumGroup); // west wall
  add(tbox(0.4, 9, 20, 2), plaster2Mat, 138, 6.5, 0, museumGroup); // east wall
  add(tbox(36, 0.15, 20, 2), M.plank, 120, 11, 0, museumGroup, { cast: false }); // ceiling
  for (const bz of [-6, 0, 6]) add(tbox(36, 0.3, 0.4, 1), M.beamDark, 120, 10.8, bz, museumGroup, { cast: false }); // ceiling beams (no shadow)
  // skylight strips on the ceiling (warm light planes)
  for (const sx of [112, 120, 128]) {
    const sk = new THREE.Mesh(new THREE.PlaneGeometry(4, 6), windowLightMat);
    sk.rotation.x = Math.PI / 2; sk.position.set(sx, 10.9, 0); sk.userData.ndSkip = true; museumGroup.add(sk);
  }
  // the preserved hull on wooden cradles: dark oak, masts bare, gold stern
  museumShip = new THREE.Group(); museumShip.position.set(120, 2, -2); museumGroup.add(museumShip);
  add(tbox(18, 3.4, 4.6, 2), museumHullMat, 0, 2.2, 0, museumShip);
  add(tbox(18.1, 0.7, 4.7, 2), hullRedMat, 0, 3.4, 0, museumShip, { cast: false });
  add(tbox(18.1, 0.12, 4.72, 1), goldMat, 0, 3.78, 0, museumShip, { cast: false });
  add(tbox(17.6, 0.1, 4.4, 2), benchWoodMat, 0, 3.3, 0, museumShip, { cast: false }); // deck
  const mbow = add(new THREE.ConeGeometry(2.3, 3.2, 4), museumHullMat, 10.2, 2.2, 0, museumShip);
  mbow.rotation.z = -Math.PI / 2; mbow.rotation.y = Math.PI / 4;
  add(tbox(3.2, 2.0, 4.6, 1), museumHullMat, -7.4, 4.9, 0, museumShip);
  add(tbox(2.6, 1.8, 4.2, 1), hullRedMat, -7.6, 6.8, 0, museumShip);
  for (const wz of [-1.2, 0, 1.2]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), nightWinMat);
    win.position.set(-9.06, 5.2, wz); win.rotation.y = -Math.PI / 2; win.userData.ndSkip = true; museumShip.add(win);
  }
  // the gilded stern sculptures (the shot-12 close-up subject): five gold
  // figures with visible limbs — legs, torso, outstretched arms, head, crown.
  // Figures face west (toward the camera): width runs along z, depth along x.
  // Round L: the old bottle silhouettes (body + ball head + cone hat) read as
  // gold bottles; these are ~2x taller with distinct arms and legs. Lowered
  // (group y 6.7 -> 6.0) so the crowns fit the pulled-back camera's frame.
  const mgilt = new THREE.Group(); mgilt.position.set(-9.15, 6.0, 0); museumShip.add(mgilt);
  for (let gi = 0; gi < 5; gi++) {
    const gz = -1.4 + gi * 0.7;
    const fig = new THREE.Group(); fig.position.set(0, 0, gz); mgilt.add(fig);
    add(tbox(0.09, 0.42, 0.09, 1), goldMat, 0, 0.21, -0.09, fig, { cast: false }); // left leg
    add(tbox(0.09, 0.42, 0.09, 1), goldMat, 0, 0.21, 0.09, fig, { cast: false }); // right leg
    add(tbox(0.2, 0.5, 0.34, 1), goldMat, 0, 0.67, 0, fig, { cast: false }); // torso
    const armL = add(tbox(0.08, 0.42, 0.08, 1), goldMat, 0, 0.82, -0.22, fig, { cast: false });
    armL.rotation.x = gi === 2 ? -0.85 : -0.5; // outstretched; middle figure raises both arms
    const armR = add(tbox(0.08, 0.42, 0.08, 1), goldMat, 0, 0.82, 0.22, fig, { cast: false });
    armR.rotation.x = gi === 2 ? 0.85 : 0.5;
    add(new THREE.SphereGeometry(0.14, 10, 8), goldMat, 0, 1.06, 0, fig, { cast: false }); // head
    add(new THREE.ConeGeometry(0.12, 0.22, 8), goldDarkMat, 0, 1.26, 0, fig, { cast: false }); // crown
  }
  add(new THREE.SphereGeometry(0.22, 10, 8), sunGlowMat, -9.1, 8.1, 0.9, museumShip, { cast: false }); // stern lantern
  // bare masts (no sails set in the museum) + a little rigging
  for (const [mx, top] of [[0, 12], [6, 10.5], [-6, 9]]) {
    add(new THREE.CylinderGeometry(0.14, 0.22, top - 3.7, 8), woodMat, mx, (top + 3.7) / 2, 0, museumShip);
    add(tbox(0.7, 0.12, 0.7, 1), woodMat, mx, top - 0.6, 0, museumShip, { cast: false });
  }
  strut([0, 11.8, 0], [9, 5, 0], 0.03, ropeMat, museumShip);
  strut([0, 11.8, 0], [-9, 8, 0], 0.03, ropeMat, museumShip);
  // gunport rows on the museum hull (dark openings, no cannon run out)
  for (const s of [-1, 1]) for (const gy of [2.0, 3.0]) for (let i = 0; i < 14; i++) {
    add(tbox(0.67, 0.67, 0.04, 1), goldMat, -7.8 + i * 1.2, gy, s * 2.36, museumShip, { cast: false });
    add(tbox(0.55, 0.55, 0.06, 1), gunportMat, -7.8 + i * 1.2, gy, s * 2.38, museumShip, { cast: false });
  }
  // cradles under the hull + side shores
  for (const cx of [-6, -2, 2, 6]) {
    add(tbox(1.2, 1.5, 5.2, 1), timberDarkMat, cx, 0.75, 0, museumShip, { cast: false });
    add(tbox(1.4, 0.2, 5.4, 1), timberMat, cx, 1.6, 0, museumShip, { cast: false });
  }
  strut([-4, 1.5, 2.6], [-4, 3.5, 1.8], 0.1, timberMat, museumShip);
  strut([4, 1.5, 2.6], [4, 3.5, 1.8], 0.1, timberMat, museumShip);
  strut([-4, 1.5, -2.6], [-4, 3.5, -1.8], 0.1, timberMat, museumShip);
  strut([4, 1.5, -2.6], [4, 3.5, -1.8], 0.1, timberMat, museumShip);
  // the rope barrier along z 5: posts + sagging ropes
  for (let x = 106; x <= 134; x += 4) add(new THREE.CylinderGeometry(0.06, 0.08, 1.0, 8), brassMat, x, 2.5, 5, museumGroup, { cast: false });
  for (let x = 106; x < 134; x += 4) {
    const rope = strut([x, 2.95, 5], [x + 2, 2.8, 5], 0.02, ropeMat, museumGroup);
    strut([x + 2, 2.8, 5], [x + 4, 2.95, 5], 0.02, ropeMat, museumGroup);
  }
  // benches + wall plaques + spotlights
  for (const bx of [110, 130]) {
    add(tbox(2.4, 0.12, 0.7, 1), benchWoodMat, bx, 2.5, 8, museumGroup);
    for (const [lx, lz] of [[-1, -0.25], [1, -0.25], [-1, 0.25], [1, 0.25]])
      add(tbox(0.09, 0.5, 0.09, 1), darkWoodMat, bx + lx, 2.25, 8 + lz, museumGroup, { cast: false });
  }
  wallSign('VASA · 1628', 3.0, 0.7, 114, 8.5, -9.78, museumGroup);
  wallSign('333 YEARS', 2.6, 0.6, 126, 8.5, -9.78, museumGroup);
  for (const sx of [112, 120, 128]) {
    const spot = add(new THREE.ConeGeometry(0.35, 0.8, 8), ironMat, sx, 10.4, -2, museumGroup, { cast: false });
    spot.rotation.x = 0.5;
  }
  // warm fill light on the gilded stern (round L): the transom faces west, away
  // from the low eastern sun, so it sat in deep shadow (mean luma 38.5). This
  // point light sits west of the stern, above the visitors, and is gated to
  // shot 12 in worldState so shot 11 keeps its approved look.
  sternFill = new THREE.PointLight('#ffcf90', 150, 30, 2);
  sternFill.position.set(105, 7, 4); museumGroup.add(sternFill);
  museumGlow = billboard(P.radial('255,220,150', 0.8), 6, 4, 120, 8, -2);
  museumGlow.material.opacity = 0.35;
}

// ---------- rowboats (shot 9) ----------
let boatGroups = [];
for (let b = 0; b < 2; b++) {
  const bg = new THREE.Group(); bg.position.set(10, 1.95, 2); scene.add(bg);
  add(tbox(2.4, 0.4, 1.1, 1), oakDarkMat, 0, 0.3, 0, bg);
  add(tbox(2.4, 0.25, 0.1, 1), woodMat, 0, 0.55, 0.55, bg, { cast: false });
  add(tbox(2.4, 0.25, 0.1, 1), woodMat, 0, 0.55, -0.55, bg, { cast: false });
  add(tbox(0.9, 0.12, 0.9, 1), benchWoodMat, 0, 0.5, 0, bg, { cast: false }); // thwart seat
  boatGroups.push(bg);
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
  const harbourShots = ['quay', 'sail', 'map', 'test', 'skid', 'lean', 'gunport', 'gust', 'flood'];
  harbourGroup.visible = harbourShots.includes(S.id) || S.id === 'raise'; // the raise shot needs the harbour water + bluffs too (the barge floats on it)
  raiseGroup.visible = S.id === 'raise';
  museumGroup.visible = S.id === 'museum' || S.id === 'stern';
  // the Vasa herself only sails in the harbour shots
  vasaGroup.visible = harbourShots.includes(S.id);
  for (const bg of boatGroups) bg.visible = S.id === 'flood';
  // diegetic text: "10 August 1628" in shot 1, "333 years" in shot 10 — one per frame, never more
  dateBoard.visible = S.id === 'quay';
  raiseBoard.visible = S.id === 'raise';
  signGroup.visible = S.id === 'quay'; // the post would loom at the lean camera's edge
  sign2Group.visible = S.id === 'raise';
  // the ship: warped along the waterfront, heeled by the gusts, sunk in shot 9
  vasaGroup.position.set(S.shipX, 2 + S.sink, -8);
  vasaGroup.rotation.x = S.heel;
  // the sails billow (a slow scale pulse, stronger in the gust shots)
  sailsGroup.scale.set(1, 1, S.billow);
  // the salute smoke (shot 7): a puff at the hero gunport on "gunports" (f560),
  // drifting up and fading. The billboard is scene-level at the muzzle's world spot.
  smokeBill.visible = S.id === 'gunport' && S.smokeK > 0;
  if (smokeBill.visible) {
    const k = S.smokeK;
    smokeBill.position.set(S.shipX + 2, 2.6 + k * 2.2, -4.6); // at the hero muzzle (ship-local z 3.4 -> world -4.6), drifting up
    smokeBill.material.opacity = 0.85 * (1 - k);
    smokeBill.scale.setScalar(1 + k * 1.6);
  }
  // the gust streaks (shot 8): pale streaks racing east across the sky, fastest
  // as the heel peaks; they wrap so the wind never stops
  for (let i = 0; i < gustBills.length; i++) {
    const st = gustBills[i];
    st.visible = S.id === 'gust';
    if (st.visible) {
      const x = ((f * 0.9 + i * 11) % 44) - 18;
      st.position.set(x, 9 + (i % 3) * 2.5 + Math.sin(f * 0.2 + i) * 0.4, -8 + (i % 2) * 4);
      st.material.opacity = 0.15 + 0.15 * S.gustK;
    }
  }
  // the flood jets (shot 9): white water pouring through the lower gunports as
  // the heel grows — children of the ship group, so they ride the roll
  for (const jet of floodJets) {
    jet.visible = S.id === 'flood' && S.floodK > 0;
    jet.material.opacity = 0.95 * S.floodK;
    jet.scale.set(1, 0.4 + 0.6 * S.floodK, 1);
  }
  // foam at the waterline: shimmering, never a still image
  for (let i = 0; i < foamBills.length; i++) {
    foamBills[i].material.opacity = 0.25 + 0.12 * Math.sin(f * 0.3 + i * 1.7);
  }
  // the bucket slides across the tilted deck in shot 5 (f395-430)
  bucketMesh.position.set(lerp(5, 7, S.bucketK), 2.1, lerp(-1.5, 1.2, S.bucketK));
  bucketMesh.rotation.z = S.bucketK * 0.8;
  // the deck rope swings in shot 5 (a decaying pendulum)
  ropeMesh.rotation.z = S.ropeK * 0.35;
  // the muddy hull rises on the crane cables in shot 10
  mudHull.position.y = 1.5 + S.raiseK * 3.5;
  mudHull.rotation.z = 0.08 * (1 - S.raiseK * 0.5);
  for (let i = 0; i < mudDrips.length; i++) {
    const d = mudDrips[i];
    d.visible = S.id === 'raise';
    if (d.visible) {
      const k = ((f * 0.7 + i * 13) % 30) / 30;
      d.position.y = 0.2 - k * 1.4;
      d.material.opacity = 0.8 * (1 - k);
    }
  }
  // the cables: unit cylinders stretched from the jib ends down to the hull
  if (S.id === 'raise') {
    const tops = [[57.2, 11.5, -6], [62.8, 11.5, -6]]; // jib ends (world)
    const hullY = mudHull.position.y + 2.6;
    for (let i = 0; i < cables.length; i++) {
      const cb = cables[i];
      cb.visible = true;
      const tx = tops[i][0], ty = tops[i][1], tz = tops[i][2];
      const bx = 60 + (i ? 3 : -3), by = hullY, bz = -6;
      const dx = tx - bx, dy = ty - by, dz = tz - bz, len = Math.hypot(dx, dy, dz);
      cb.position.set((tx + bx) / 2, (ty + by) / 2, (tz + bz) / 2);
      cb.scale.set(1, len, 1);
      cb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
    }
  } else for (const cb of cables) cb.visible = false;
  // the rowboats pull toward the sinking ship in shot 9 (story.js boatPos)
  if (S.id === 'flood') {
    for (let b = 0; b < 2; b++) {
      const bp = boatPos(f, b);
      boatGroups[b].position.set(bp[0], bp[1], bp[2]);
      boatGroups[b].rotation.z = 0.04 * Math.sin(f * 0.3 + b * 2);
      boatGroups[b].rotation.y = b === 0 ? -0.5 : 0.5;
    }
  }
  // the museum skylight glow breathes very slightly
  museumGlow.material.opacity = (S.id === 'museum' || S.id === 'stern') ? 0.3 + 0.05 * Math.sin(f * 0.2) : 0;
  // the warm stern fill light only burns in shot 12 (the gilded-stern close-up)
  sternFill.visible = S.id === 'stern';
  // the pine canopies sway (a slow breeze)
  for (let i = 0; i < pineCanopies.length; i++) pineCanopies[i].rotation.z = S.shimmerK * 0.03;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a
  // still image. In the gust shots they dim to darker silhouettes.
  const outdoor = harbourShots.includes(S.id) || S.id === 'raise';
  const stormy = S.id === 'gust' || S.id === 'flood';
  for (const [ci, c] of clouds.entries()) {
    // only the true drifting clouds are driven here; plumes, glows, wisps, fire
    // flames and ash billboards are scene-level too but are handled above
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    c.material.opacity = stormy ? 0.3 : 0.6;
    c.material.color.set(stormy ? '#6a6a78' : '#ffffff');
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
