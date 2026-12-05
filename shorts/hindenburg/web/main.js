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
const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = -5; water.visible = false; // hidden — the creek/river use their own flat toon planes
water.userData.nd = waterNd; water.receiveShadow = false; scene.add(water);

// ---------- materials for this short ----------
const fabricMat = texM(P.airshipFabric(91), 6, 2);
const scorchedMat = texM(P.scorchedFabric(92), 2, 2);
const grassMat = texM(P.grass(6), 40, 40);
const dirtMat = texM(P.dirt(7), 6, 30);
const cobbleMat = texM(P.cobbles(42), 8, 8);
const brickMat = texM(P.brickWall(41), 2, 2);
const plasterMat = texM(P.plaster(8), 1, 1);
const plankMat = texM(P.planks(1), 1, 6);
const timberMat = texM(P.beam(2), 1, 2);
const roofMat = texM(P.roof(9), 2, 2);
const stoneMat = texM(P.stone(4), 1, 1);
const silverMat = toon({ color: '#c9ccd2' });
const silverDarkMat = toon({ color: '#9a9ea6' });
const finMat = toon({ color: '#b8bcc4' });
const gondolaMat = toon({ color: '#8a8e96' });
const ironMat = toon({ color: '#5c5a57' });
const brassMat = toon({ color: '#b08a4a' });
const woodMat = toon({ color: '#7a5434' });
const darkWoodMat = toon({ color: '#4a3524' });
const redMat = toon({ color: '#6a2a2a' });
const creamMat = toon({ color: '#e8dcc0' });
const windowDarkMat = toon({ color: '#2b2430' });
// ROUND G (s08): the drop window is the lounge window (s07's warm interior)
// — at the tight drop framing it read as a black monolith, so it gets its
// own warm lamplit material instead of the near-black windowDarkMat
const dropWinMat = toon({ color: '#a8763e' });
const windowStripMat = toon({ color: '#4a4448' }); // the hull window strip: dark grey, not black (round B: the black bar read as a painted stripe)
const nightSkyMat = toon({ color: '#1a2238' });
const stormCloudMat = toon({ color: '#3a3a4a' });
const carpetMat = toon({ color: '#8a2a2a' });
const chairMat = toon({ color: '#5a3a5a' });
const tableMat = toon({ color: '#6a4a2a' });
const lampMat = toon({ color: '#c9a24a' });
const discMat = toon({ color: '#1a1a1e' });
const labelMat = toon({ color: '#c9a24a' });
const trunkMat = toon({ color: '#6a4a32' });
const leafMat = toon({ color: '#4a7a32' });
const leafMat2 = toon({ color: '#5a8a3a' });
const bushMat = toon({ color: '#5c8a3c' }); // FIX ROUND: was #4a7a32 — bushes rendered as black discs in the mast shot's shadowed foreground
const fernMat = toon({ color: '#3a6a2a' });
const rockMat = toon({ color: '#7a7a72' });
const hangarMat = toon({ color: '#8a8f96' });
const hangarDarkMat = toon({ color: '#3a3a40' });
const mastMat = toon({ color: '#6a6a72' });
const truckMat = toon({ color: '#7a8a45' }); // ROUND 4: was #5a6a35 — still read as a black box in the ship's shadow (the hemi alone could not lift that dark olive). Now a lighter olive that reads as a truck even in shadow // ROUND 2: was #4a5a3a — the truck rendered as a black box in the mast shot's shadowed foreground
const truckCabMat = toon({ color: '#6a6a5a' });
const tyreMat = toon({ color: '#1e1e22' });
const charredMat = toon({ color: '#241c14' });
const charredMat2 = toon({ color: '#6a5844' }); // ROUND 2: was #3a2e22 — the skeleton rings/struts read as black bars against the black scorched ground; a mid-brown-grey reads as charred metal
const interiorWallMat = toon({ color: '#d8cbb2' }); // plain cream interior walls (round B: P.plaster's speckle read as polka-dot wallpaper at close range)
const farGroundMat = toon({ color: '#5a6a42' });
const hillMat = toon({ color: '#6a7a52' });
// flame / smoke billboard materials are MeshBasic (unlit) so the fire reads
// against the dusk sky at any angle; opacity is driven per frame.
// FIX ROUND: flameTongue replaces fireGlow — the old teardrop + white ember
// dots read as glowing orange egg-blobs at close range (s06/s09/s11).
const flameMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.flameTongue(33)), transparent: true, opacity: 0, fog: false, depthWrite: false });
const smokeMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.ashCloud(36)), transparent: true, opacity: 0, fog: false, depthWrite: false });
const paleSmokeMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.paleSmoke(39)), transparent: true, opacity: 0, fog: false, depthWrite: false });
const propBladeMat = new THREE.MeshBasicMaterial({ color: '#5a5a60', fog: true }); // ROUND 2 (s08): was near-white #d8dce4 — the solid white blade read as a "hanging blade" against the hull; dark blades let the blur disc do the work
const glowMat = (col) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, fog: false });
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
  // FIX ROUND (s10): three LOW clouds over the field so the presto sky is not
  // an empty peach void (they drift with the other clouds; visible in all
  // outdoor shots as low dusk cloud)
  for (const [cx, cy, cz, cs] of [[-15, 16, -40, 26], [5, 18, -45, 30], [20, 15, -35, 24]]) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, 5);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
    m.position.set(cx, cy, cz); m.scale.setScalar(cs);
    m.userData.baseX = m.position.x; m.userData.lowCloud = true; // ROUND 2 (s10): these hold station (see worldState) instead of drifting out of frame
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
// a clock face with the hands at 7:25 — drawn as a canvas so it reads as a
// clock, not stray text. (P.clockFace hardcodes 10:02; this one is 7:25.)
const makeClock = () => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
  const cx = 512, cy = 512;
  g.fillStyle = '#f6ead0'; g.beginPath(); g.arc(cx, cy, 500, 0, 7); g.fill();
  g.lineWidth = 26; g.strokeStyle = '#2b2620'; g.beginPath(); g.arc(cx, cy, 486, 0, 7); g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, big = i % 5 === 0, r1 = big ? 430 : 455, r2 = 470;
    g.strokeStyle = '#2b2620'; g.lineWidth = big ? 14 : 6;
    g.beginPath(); g.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1); g.lineTo(cx + Math.sin(a) * r2, cy - Math.cos(a) * r2); g.stroke();
  }
  g.fillStyle = '#2b2620'; g.font = 'bold 120px DejaVu Serif, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('12', cx, cy - 350); g.fillText('3', cx + 350, cy); g.fillText('6', cx, cy + 350); g.fillText('9', cx - 350, cy);
  const hand = (deg, len, w, col) => { const a = deg * Math.PI / 180; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len); g.stroke(); };
  hand(222.5, 260, 34, '#2b2620'); // hour hand, just past 7
  hand(150, 380, 24, '#2b2620'); // minute hand, 25 minutes
  g.fillStyle = '#b8282b'; g.beginPath(); g.arc(cx, cy, 34, 0, 7); g.fill();
  g.fillStyle = '#f6ead0'; g.beginPath(); g.arc(cx, cy, 14, 0, 7); g.fill();
  return c;
};
// a Manhattan building: brick box + a grid of lit windows on its street face.
// Windows are small planes set slightly proud of the wall so they read at dusk.
const manhattanBuilding = (x, z, w, h, d, parent) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); parent.add(g);
  add(tbox(w, h, d, 2), brickMat, 0, h / 2, 0, g);
  add(tbox(w + 0.4, 0.3, d + 0.4, 1), stoneMat, 0, h + 0.1, 0, g, { cast: false }); // roof lip
  const cols = Math.max(2, Math.floor(w / 1.6)), rows = Math.max(2, Math.floor(h / 2.2));
  for (let ci = 0; ci < cols; ci++) for (let ri = 0; ri < rows; ri++) {
    const lit = ((ci * 7 + ri * 3 + Math.floor(x)) % 3) !== 0;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.1),
      new THREE.MeshBasicMaterial({ color: lit ? '#ffd880' : '#2b2430', fog: true }));
    win.position.set(-w / 2 + 0.8 + ci * ((w - 1.6) / Math.max(1, cols - 1)), 2.2 + ri * 2.2, d / 2 + 0.03);
    win.userData.ndSkip = true; g.add(win);
  }
  return g;
};
// ---------- The Lakehurst field (shots 1, 2, 5, 6, 8, 9, 10, 11, 12) ----------
// Ground x -80..80, z -60..60 (grass/dirt), a far dark ground plane beyond it,
// hills closing the horizon, a hangar at the north edge, the mooring mast,
// field trees, trucks, floodlights, crates and barrels.
const fieldGroup = new THREE.Group(); scene.add(fieldGroup);
let mastGroup, windsock, dateBoard, clockBoard, timeBoard, survivedBoard, burnDebris, dustPuff;
{
  // the field: grass, 160 x 120 m, with worn dirt patches where the crew stand
  add(tbox(160, 0.2, 120, 4), grassMat, 0, 1.95, 0, fieldGroup, { cast: false });
  const far = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), farGroundMat);
  far.rotation.x = -Math.PI / 2; far.position.set(0, 1.9, 0); far.receiveShadow = false; fieldGroup.add(far);
  // hills closing the northern + eastern horizon — far + flat
  for (const [hx, hz, hr] of [[-60, -110, 26], [10, -120, 30], [70, -100, 24], [-80, -70, 22], [90, -40, 20]]) {
    const h = add(new THREE.SphereGeometry(hr, 16, 12), hillMat, hx, 2 - hr * 0.12, hz, fieldGroup, { cast: false });
    h.scale.y = 0.22;
  }
  // dirt patches: small irregular clusters, never one big ellipse (round A:
  // the r-9 landing circle read as a brown pond from every low camera).
  for (const [dx, dz, dr] of [[0, -10, 3], [2.5, -12.5, 2.2], [-2.5, -8, 2], [16, -10, 2.5], [-20, 0, 3]]) {
    const p = add(new THREE.SphereGeometry(dr, 12, 8), dirtMat, dx, 2.02, dz, fieldGroup, { cast: false });
    p.scale.y = 0.08;
  }
  // foreground dressing for the arrive camera (z 35-50 was a bare dark void):
  // bushes, a fence line and a dirt path up the middle.
  for (const [bx, bz, br] of [[-18, 40, 0.9], [-10, 44, 0.7], [6, 42, 0.8], [16, 38, 0.9], [24, 46, 0.7], [-28, 36, 0.8], [-14, 50, 0.9], [10, 52, 0.8], [28, 50, 0.9], [-14, 6, 0.8], [-4, 5, 0.9], [6, 7, 0.8], [-18, 8, 0.7]]) {
    add(new THREE.SphereGeometry(br, 8, 6), bushMat, bx, 2 + br * 0.5, bz, fieldGroup, { cast: false }).scale.y = 0.7;
  }
  for (const fx of [-24, -16, -8, 0, 8, 16, 24]) { // fence posts + two rails
    add(tbox(0.12, 1.0, 0.12, 1), darkWoodMat, fx, 2.5, 32, fieldGroup, { cast: false });
  }
  add(tbox(50, 0.08, 0.1, 1), darkWoodMat, 0, 2.9, 32, fieldGroup, { cast: false });
  add(tbox(50, 0.08, 0.1, 1), darkWoodMat, 0, 2.6, 32, fieldGroup, { cast: false });
  add(tbox(3, 0.05, 26, 1), dirtMat, 0, 2.04, 40, fieldGroup, { cast: false }); // dirt path
  // field trees ringing the field edges (never inside the landing circle)
  const r = P.rng(71);
  const treeSpots = [[-45, -40], [-60, -20], [-70, 10], [-55, 35], [-30, 48], [0, 52], [30, 48], [55, 35], [70, 10], [60, -20], [45, -42], [-38, -52], [38, -52], [-72, -30], [72, -35], [-20, 55], [20, 55], [-48, 48]];
  for (const [tx, tz] of treeSpots) fieldTree(tx, tz, 8 + r() * 5, 0.9 + r() * 0.5, fieldGroup);
  // undergrowth: bushes + rocks at the field edges
  for (let i = 0; i < 24; i++) {
    const x = -75 + r() * 150, z = -55 + r() * 105;
    if (Math.hypot(x, z + 10) < 28) continue; // keep the landing circle clear
    const br = 0.5 + r() * 0.5;
    add(new THREE.SphereGeometry(br, 8, 6), bushMat, x, 2 + br * 0.5, z, fieldGroup, { cast: false }).scale.y = 0.7;
  }
  for (const [rx, rz, rr] of [[-24, 12, 0.4], [28, 14, 0.5], [-30, -22, 0.35], [34, -24, 0.45]]) {
    add(new THREE.SphereGeometry(rr, 8, 6), rockMat, rx, 2.1, rz, fieldGroup, { cast: false }).scale.y = 0.6;
  }
  // foreground ferns by the field edge (the Morrison shot's lower third was a
  // bare yellow-green void in round A)
  for (const [fx, fz, fs] of [[2, 3, 0.8], [10, 1, 0.9], [4, -5, 0.7], [-4, 4, 0.8]]) {
    add(new THREE.ConeGeometry(0.35 * fs, 1.1 * fs, 6), fernMat, fx, 2.5, fz, fieldGroup, { cast: false });
  }
  // ---------- the hangar (north edge, west of the ship's axis) ----------
  // A big arched shed: brick walls, a tall dark door on the south face, a
  // window strip, a roof ridge. It closes the northern horizon behind the ship.
  // Off-axis (x -48) so it never sits directly under the ship in the wide shot
  // and never shows as a black slab at the top edge of the skeleton shot.
  const hangar = new THREE.Group(); hangar.position.set(-48, 2, -52); fieldGroup.add(hangar);
  add(tbox(30, 10, 18, 2), hangarMat, 0, 5, 0, hangar);
  gableRoof(30.5, 4, 18.5, roofMat, 0, 10, 0, hangar, hangarMat);
  for (const s of [-1, 1]) { // the big doors on the south face
    add(tbox(9, 8, 0.2, 1), hangarDarkMat, s * 5.5, 4, 9.1, hangar, { cast: false });
  }
  add(tbox(2, 8, 0.2, 1), hangarDarkMat, 0, 4, 9.1, hangar, { cast: false }); // centre pier
  for (let i = 0; i < 8; i++) { // window strip above the doors
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.0),
      new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }));
    win.position.set(-12 + i * 3.4, 8.8, 9.12); win.userData.ndSkip = true; hangar.add(win);
  }
  // ---------- the mooring mast (16, 2, -10) ----------
  // A lattice mast, 9 m tall, so its top meets the ship's nose when the ship
  // hangs low. Four legs, cross-braces, a top platform, a small cabin, and a
  // windsock that flutters.
  mastGroup = new THREE.Group(); mastGroup.position.set(16, 2, -10); fieldGroup.add(mastGroup);
  for (const [lx, lz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) {
    strut([lx, 0, lz], [lx * 0.25, 9, lz * 0.25], 0.09, mastMat, mastGroup);
  }
  for (const hy of [3, 6]) { // cross-braces
    for (const s of [-1, 1]) {
      strut([-1.2 + hy * 0.1, hy, -1.2 + hy * 0.1], [1.2 - hy * 0.1, hy, 1.2 - hy * 0.1], 0.05, mastMat, mastGroup);
      strut([-1.2 + hy * 0.1, hy, 1.2 - hy * 0.1], [1.2 - hy * 0.1, hy, -1.2 + hy * 0.1], 0.05, mastMat, mastGroup);
    }
  }
  add(tbox(2.2, 0.3, 2.2, 1), ironMat, 0, 9.1, 0, mastGroup); // top platform
  add(tbox(1.6, 1.2, 1.6, 1), woodMat, 0, 9.8, 0, mastGroup); // mast-head cabin
  // FIX ROUND (s05): the windsock sat high enough to overlap the ship's nose
  // and read as an orange triangle/flag on it — lowered onto the mast cabin
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), ironMat, 0, 10.0, 0, mastGroup, { cast: false }); // windsock pole
  windsock = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.4, 8),
    new THREE.MeshBasicMaterial({ color: '#e86428', fog: true }));
  windsock.rotation.z = -Math.PI / 2 - 0.4; windsock.position.set(0.8, 10.6, 0); windsock.userData.ndSkip = true;
  mastGroup.add(windsock);
  // ---------- trucks, floodlights, crates, barrels ----------
  const buildTruck = (x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 2, z); g.rotation.y = ry; fieldGroup.add(g);
    add(tbox(3.2, 1.1, 1.8, 1), truckMat, 0, 1.0, 0, g);
    add(tbox(1.2, 1.2, 1.7, 1), truckCabMat, 1.9, 1.1, 0, g);
    add(tbox(0.9, 0.5, 1.5, 1), windowDarkMat, 1.9, 1.5, 0, g, { cast: false });
    for (const [wx, wz] of [[-1.2, -0.95], [-1.2, 0.95], [1.9, -0.95], [1.9, 0.95]]) {
      const wh = add(new THREE.CylinderGeometry(0.35, 0.35, 0.2, 10), tyreMat, wx, 0.35, wz, g, { cast: false });
      wh.rotation.x = Math.PI / 2;
    }
    return g;
  };
  buildTruck(-14, 6, 0.4); buildTruck(24, 2, -0.5);
  for (const [fx, fz] of [[-20, -18], [22, -18], [-24, 14], [26, 12]]) { // floodlight poles
    add(new THREE.CylinderGeometry(0.08, 0.1, 6, 6), ironMat, fx, 5, fz, fieldGroup, { cast: false });
    add(tbox(0.7, 0.4, 0.4, 1), ironMat, fx, 8, fz, fieldGroup, { cast: false });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), glowMat('#ffe9a0'));
    lamp.position.set(fx, 7.9, fz); lamp.userData.ndSkip = true; fieldGroup.add(lamp);
  }
  for (const [cx, cz] of [[12, -6], [13.5, -5], [20, -6]]) add(tbox(0.9, 0.9, 0.9, 1), plankMat, cx, 2.45, cz, fieldGroup); // crates by the mast
  for (const [bx, bz] of [[-12, -4], [22, -4], [10, 10]]) {
    add(new THREE.CylinderGeometry(0.4, 0.4, 1.0, 10), ironMat, bx, 2.5, bz, fieldGroup, { cast: false }); // barrels
  }
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.09, 6, 16), new THREE.MeshToonMaterial({ gradientMap: grad, color: '#c9b078' }));
  rope.rotation.x = -Math.PI / 2; rope.position.set(18, 2.1, -4); fieldGroup.add(rope);
  // FIX ROUND (s02 hull / s05 mast / s08 drop): mid-field and foreground
  // dressing where the cameras look down — the tracking pass and the mast
  // foreground were flat empty grass.
  for (const [dx, dz, dr] of [[-10, 4, 2.2], [0, 6, 1.8], [-20, 2, 2.0], [6, 10, 1.6], [0, 20, 2.4], [-6, 24, 2.0], [-8, -14, 2.0], [-4, -18, 1.8], [-12, -16, 1.6]]) {
    const p = add(new THREE.SphereGeometry(dr, 12, 8), dirtMat, dx, 2.02, dz, fieldGroup, { cast: false });
    p.scale.y = 0.08;
  }
  for (const [cx, cz] of [[-12, 4], [-6, 6], [2, 8], [0, 22], [4, 24], [-20, 2], [-13, 1]]) add(tbox(0.9, 0.9, 0.9, 1), plankMat, cx, 2.45, cz, fieldGroup); // crates — the (-20,2)/(-13,1) pair dresses the tailfire foreground
  for (const [bx, bz, br] of [[-16, 8, 0.8], [2, 8, 0.7], [-24, 6, 0.8], [26, 44, 0.9], [22, 48, 0.7], [-22, 1, 1.0], [-16, 0, 1.2], [-24, 3, 0.9], [-10, -16, 0.9], [-6, -14, 0.8]]) { // bushes — the (26,44)/(22,48) pair makes the mast shot's bottom-right black disc read as a bush cluster; the (-22,1)/(-16,0) pair dresses the tailfire foreground; the (-10,-16)/(-6,-14) pair dresses the tailfire's distant bottom field
    add(new THREE.SphereGeometry(br, 8, 6), bushMat, bx, 2 + br * 0.5, bz, fieldGroup, { cast: false }).scale.y = 0.7;
  }
  // a second windsock on a pole in the mid-field (the hull camera's foreground)
  add(new THREE.CylinderGeometry(0.08, 0.1, 4, 6), ironMat, -20, 4, 6, fieldGroup, { cast: false });
  const sock2 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.4, 8), new THREE.MeshBasicMaterial({ color: '#e86428', fog: true }));
  sock2.rotation.z = -Math.PI / 2 - 0.4; sock2.position.set(-19.2, 5.8, 6); sock2.userData.ndSkip = true; fieldGroup.add(sock2);
  // grass tufts in the mast / drop foregrounds (cones, not flat texture)
  // ROUND 6 (s08): the drop camera's near foreground (z 2..8, x -8..4) was bare
  // — the old tufts sat at z 16..26 and z -5..-17, so the bottom half of the
  // drop frame was flat empty grass. Four more tufts + a dirt patch in the
  // near foreground so the lit ground has something on it
  for (const [fx, fz, fs] of [[-8, 20, 0.9], [-2, 22, 0.8], [4, 20, 0.9], [0, 26, 0.8], [-12, 24, 0.9], [8, 24, 0.8], [-4, 16, 0.7], [6, 16, 0.8], [-14, 2, 0.8], [-10, 3, 0.7], [-4, -5, 0.7], [0, -5, 0.8], [-2, -9, 0.7], [2, -8, 0.8], [-11, -13, 0.8], [-7, -17, 0.9], [-3, -15, 0.7], [-10, -16, 0.8], [-6, -14, 0.7], [-6, 4, 0.9], [-1, 5, 0.8], [3, 3, 0.9], [5, 6, 0.8], [0, 7, 0.7], [-5.5, -2.5, 0.8], [1.5, -2, 0.8]]) {
    add(new THREE.ConeGeometry(0.35 * fs, 1.1 * fs, 6), fernMat, fx, 2.5, fz, fieldGroup, { cast: false });
  }
  // ROUND 6 (s08): the first patch (r 1.5 at z 4) filled the whole bottom
  // third from 4 m off the camera — shrunk to r 0.9 and set off-centre so it
  // reads as a dirt patch, not a brown wall
  // ROUND G (s08): the reframed drop camera cuts the ground at z ~-2, so the
  // patch at z 3 fell out of frame — moved to z -2.5, inside the remaining
  // foreground strip (z -2..-6.5), left of Späh's landing point
  const dropDirt = add(new THREE.SphereGeometry(0.9, 12, 8), M.dirt, -3.5, 2.02, -2.5, fieldGroup, { cast: false });
  dropDirt.scale.set(1.0, 0.05, 0.8);
  // a truck in the mast foreground + the mooring-mast base with guy ropes
  buildTruck(-8, 20, 0.9);
  add(new THREE.CylinderGeometry(2.2, 2.4, 0.4, 16), stoneMat, 16, 2.2, -10, fieldGroup, { cast: false }); // mast base
  for (const [sx, sz] of [[-4, 4], [4, 4], [-4, -4], [4, -4]]) { // guy ropes, mast top to ground stakes
    strut([0, 9, 0], [sx, 0.2, sz], 0.04, ironMat, mastGroup);
    add(tbox(0.25, 0.4, 0.25, 1), ironMat, 16 + sx, 2.2, -10 + sz, fieldGroup, { cast: false });
  }
  for (const [cx, cz] of [[18, -6], [14, -13]]) add(tbox(0.9, 0.9, 0.9, 1), plankMat, cx, 2.45, cz, fieldGroup); // crates by the mast base
  // the drop landing zone: scorched grass under Späh's landing point
  const scorchPatch = add(new THREE.SphereGeometry(1.3, 12, 8), charredMat2, -2, 2.0, -6.5, fieldGroup, { cast: false });
  scorchPatch.scale.set(1, 0.06, 1);
  // the landing dust puff (a pale smoke billboard; worldState drives it from dustK)
  dustPuff = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), paleSmokeMat());
  dustPuff.position.set(-2, 2.6, -6.5); dustPuff.userData.ndSkip = true; dustPuff.renderOrder = -1; dustPuff.visible = false;
  fieldGroup.add(dustPuff); clouds.push(dustPuff);
  // wreck debris on the ground in front of the hull (gated to burn/morrison)
  burnDebris = new THREE.Group(); fieldGroup.add(burnDebris); burnDebris.visible = false;
  for (const [dx, dz, ry, w] of [[-8, 4, 0.5, 1.6], [-4, 6, -0.4, 1.2], [2, 3, 0.9, 1.8], [6, 7, 0.2, 1.4], [-10, 0, -0.7, 1.1], [10, 2, 0.6, 1.5], [0, 9, -0.2, 1.3], [4, -1, 1.1, 1.0]]) {
    const d = add(tbox(w, 0.3, 0.3, 1), charredMat2, dx, 2.2, dz, burnDebris, { cast: false });
    d.rotation.y = ry;
  }
  for (const [dx, dz] of [[-6, 5], [8, 5], [0, 2]]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), scorchedMat);
    f.position.set(dx, 2.15, dz); f.rotation.set(-Math.PI / 2 + 0.15, 0, 0.4); burnDebris.add(f);
  }
  // "6 May 1937" — diegetic text element 1 of 3: a sky title card, gated to shot 1
  dateBoard = billboard(skyTitle('6 May 1937'), 16, 4, 0, 27, -45);
  dateBoard.material.opacity = 0;
  // the clock face (hands at 7:25) + "7:25 pm" — diegetic text element 2 of 3,
  // gated to shot 5. The clock is a drawn clock-face billboard; the text sits
  // BELOW it, never on it. Round B: at (2,24,-40) the clock sat exactly on the
  // hull's top edge and was half-hidden; raised to y 31 so its bottom edge
  // clears the hull top by ~2 deg, with the text at y 25.9 in the gap.
  clockBoard = billboard(makeClock(), 7, 7, 8, 31, -38);
  clockBoard.material.opacity = 0;
  timeBoard = billboard(skyTitle('7:25 pm'), 7, 1.75, 8, 25.9, -38);
  timeBoard.material.opacity = 0;
  // "62 of 97 survived" — diegetic text element 3 of 3: a sky title card,
  // gated to shot 9 (the same device as the shot-1 date card).
  survivedBoard = billboard(skyTitle('62 of 97 survived'), 16, 4, 0, 20, -30);
  survivedBoard.material.opacity = 0;
}

// ---------- The Hindenburg (shots 1, 2, 5, 6, 8, 9, 11) ----------
// A rigid airship, 36 m long (hull), silver fabric with panel seams, nose cone,
// tail cone, a cruciform tail fin (swastika-free), four engine gondolas with
// spinning props, a control car under the nose, and a window strip along both
// sides. One group, repositioned per shot by worldState (story.js shipState).
// Flames and smoke are children of the group so they ride with the ship.
let airshipGroup, propGroups = [], tailFlames = [], hullFlames = [], shipSmoke = [], fireGlowBill, scorch,
  windowStrips = [], burnRings = [], burnPatches = [], burnWindows = [], finScorch, starFin;
{
  airshipGroup = new THREE.Group(); airshipGroup.position.set(0, 16, -10); scene.add(airshipGroup);
  const hull = add(new THREE.CylinderGeometry(3.2, 3.2, 36, 16), fabricMat, 0, 0, 0, airshipGroup);
  hull.rotation.z = Math.PI / 2;
  const nose = add(new THREE.ConeGeometry(3.2, 5, 16), fabricMat, 20.5, 0, 0, airshipGroup);
  nose.rotation.z = -Math.PI / 2;
  const tail = add(new THREE.ConeGeometry(3.2, 5, 16), fabricMat, -20.5, 0, 0, airshipGroup);
  tail.rotation.z = Math.PI / 2;
  // the cruciform tail fin: vertical top + bottom, horizontal left + right.
  // Plain silver-grey, NO markings — the script says swastika-free.
  add(tbox(3.5, 4.2, 0.25, 1), finMat, -16.5, 4.6, 0, airshipGroup); // top fin
  add(tbox(3.5, 3.4, 0.25, 1), finMat, -16.5, -4.4, 0, airshipGroup); // bottom fin
  // FIX ROUND (s06): the bar bisecting the flame cluster is the STARBOARD fin,
  // not the window strip — the strip only spans local x -6..6 while the flames
  // sit at x -17..-13, but the fin (x -18.25..-14.75, z -8.7..-4.5) sits exactly
  // on the flames from the south camera. It is gated off in the tailfire close-up
  starFin = add(tbox(3.5, 0.25, 4.2, 1), finMat, -16.5, 0, 3.4, airshipGroup); // starboard fin
  add(tbox(3.5, 0.25, 4.2, 1), finMat, -16.5, 0, -3.4, airshipGroup); // port fin
  // FIX ROUND (s06): the fin read as flat brown slabs — ribs + a spar give it
  // structure, and a scorch patch at its base where the flames lick it
  for (const rx of [-17.6, -16.5, -15.4]) add(tbox(0.12, 4.2, 0.32, 1), silverDarkMat, rx, 4.6, 0, airshipGroup, { cast: false });
  add(tbox(3.5, 0.12, 0.32, 1), silverDarkMat, -16.5, 5.8, 0, airshipGroup, { cast: false }); // horizontal spar
  for (const rx of [-17.6, -16.5, -15.4]) add(tbox(0.12, 3.4, 0.32, 1), silverDarkMat, rx, -4.4, 0, airshipGroup, { cast: false }); // bottom-fin ribs
  finScorch = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.8),
    new THREE.MeshBasicMaterial({ color: '#241812', transparent: true, opacity: 0, fog: true, depthWrite: false }));
  finScorch.position.set(-15.5, 2.9, 0.16); finScorch.userData.ndSkip = true; finScorch.renderOrder = -1;
  airshipGroup.add(finScorch);
  // FIX ROUND (s02/s05/s11): thin ring ribs around the hull so it is never a
  // flat tan wall — subtle panel rings, visible in every hull shot
  for (const rx of [-12, -6, 0, 6, 12]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(3.24, 0.07, 6, 24), silverDarkMat);
    rib.rotation.y = Math.PI / 2; rib.position.set(rx, 0, 0); airshipGroup.add(rib);
  }
  // a window strip along both sides + a door outline near the nose.
  // Round B: the 20 m near-black bar read as a painted stripe; shorter (12 m)
  // and dark grey.
  for (const s of [-1, 1]) {
    const ws = add(tbox(12, 0.5, 0.1, 1), windowStripMat, 0, 0.4, s * 3.22, airshipGroup, { cast: false });
    windowStrips.push(ws);
    add(tbox(1.2, 2.0, 0.1, 1), silverDarkMat, 12, -0.6, s * 3.22, airshipGroup, { cast: false });
  }
  // Späh's window + ledge on the south side (the drop shot): he hangs from this
  // ledge. The window sits above the strip; the ledge is the bar his hands grip.
  // FIX ROUND (s02): the bare dark plane read as a floating black box on the
  // hull — a thicker dark frame, side shutters and a sloped awning seat it in
  // ROUND G (s08): at the tight reframe the window still read as a black
  // monolith with the awning floating above it on a sky gap. Fixes: the pane
  // is now the warm-lit dropWinMat (it is the lounge window), a mullion cross
  // breaks it into four panes, and the awning is lowered to y 2.72 so it
  // meets the top frame instead of floating 0.24 m above it.
  const dropWin = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.4), dropWinMat);
  dropWin.position.set(-2, 1.9, 3.22); airshipGroup.add(dropWin);
  for (const [wx, wy, ww, wh] of [[-2, 2.65, 1.5, 0.12], [-2, 1.15, 1.5, 0.12], [-2.66, 1.9, 0.12, 1.5], [-1.34, 1.9, 0.12, 1.5]]) {
    add(tbox(ww, wh, 0.06, 1), darkWoodMat, wx, wy, 3.24, airshipGroup, { cast: false });
  }
  // mullion cross: the lit pane reads as a four-pane window, not a slab
  add(tbox(0.08, 1.4, 0.06, 1), darkWoodMat, -2, 1.9, 3.24, airshipGroup, { cast: false });
  add(tbox(1.2, 0.08, 0.06, 1), darkWoodMat, -2, 1.9, 3.24, airshipGroup, { cast: false });
  for (const sx of [-2.85, -1.15]) add(tbox(0.45, 1.4, 0.06, 1), darkWoodMat, sx, 1.9, 3.24, airshipGroup, { cast: false }); // shutters
  const awn = add(tbox(1.9, 0.08, 0.6, 1), redMat, -2, 2.72, 3.5, airshipGroup, { cast: false }); // sloped awning
  awn.rotation.x = -0.45;
  add(tbox(1.4, 0.15, 0.6, 1), darkWoodMat, -2, 1.1, 3.4, airshipGroup, { cast: false }); // the ledge
  // the control car under the nose: a small gondola with windows
  add(tbox(3.2, 1.4, 1.7, 1), gondolaMat, 13, -3.2, 0, airshipGroup);
  add(tbox(3.0, 0.5, 0.1, 1), windowDarkMat, 13, -3.0, 0.88, airshipGroup, { cast: false });
  add(tbox(3.0, 0.5, 0.1, 1), windowDarkMat, 13, -3.0, -0.88, airshipGroup, { cast: false });
  // four engine gondolas: two on each side, under the hull, with spinning props
  for (const [gx, gz] of [[-6, 3.4], [6, 3.4], [-6, -3.4], [6, -3.4]]) {
    const nac = add(new THREE.CylinderGeometry(0.7, 0.7, 2.6, 10), gondolaMat, gx, -2.4, gz, airshipGroup, { cast: false });
    nac.rotation.z = Math.PI / 2;
    const prop = new THREE.Group(); prop.position.set(gx + 1.5, -2.4, gz); airshipGroup.add(prop);
    add(new THREE.SphereGeometry(0.2, 8, 6), ironMat, 0, 0, 0, prop, { cast: false });
    for (let b = 0; b < 3; b++) {
      const bg = tbox(0.06, 1.9, 0.3, 1); bg.translate(0, 0.95, 0);
      const blade = new THREE.Mesh(bg, propBladeMat);
      blade.rotation.x = b * Math.PI * 2 / 3; blade.castShadow = false; prop.add(blade);
    }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24),
      new THREE.MeshBasicMaterial({ color: '#c8d4e8', transparent: true, opacity: 0.10, side: THREE.DoubleSide, fog: false, depthWrite: false }));
    // ROUND 2 (s08): the disc was r 1.9 / opacity 0.14 — a big pinkish oval that
    // read as a balloon; smaller and fainter so it reads as a prop blur
    // FIX ROUND (s08): the disc sat exactly edge-on to the drop camera and read
    // as a hanging blade — tilted ~28 deg toward the south cameras so the blur
    // disc reads as a spinning prop from the side
    disc.rotation.y = Math.PI / 2 - 0.5; disc.position.set(gx + 1.5, -2.4, gz); airshipGroup.add(disc);
    propGroups.push(prop);
  }
  // tail flames: flat orange flame shapes bursting from the tail JUST FORWARD
  // of the fin (local x -15.5..-13), on the south side the cameras see.
  // Round B: the 4.5 m fireGlow teardrops read as giant lightbulbs; smaller,
  // clustered, five tongues instead of three.
  for (const [fx, fy, fz, fs] of [[-15.5, 0.5, 3.6, 2.6], [-14, -0.8, 3.6, 2.0], [-16.5, 1.6, 3.4, 1.8], [-13, 1.2, 3.5, 1.6], [-17, 0, 3.5, 1.5]]) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(fs, fs), flameMat());
    fl.position.set(fx, fy, fz); fl.userData.ndSkip = true; fl.renderOrder = -1;
    airshipGroup.add(fl); clouds.push(fl); tailFlames.push(fl);
  }
  // hull flames (the burn spreads forward along the hull in shots 9 and 11).
  // Round B: smaller and higher on the hull side, so they read as fire ON the
  // ship instead of a bulb floating beside Späh in the drop shot.
  // FIX ROUND (s11): moved left — the x 8 tongue sat directly above Morrison's
  // microphone in screen space, like a balloon on a stick
  for (const [fx, fy, fz, fs] of [[-12, 1.0, 3.6, 3], [-5, 1.3, 3.6, 2.6], [2, 1.0, 3.6, 2.4]]) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(fs, fs), flameMat());
    fl.position.set(fx, fy, fz); fl.userData.ndSkip = true; fl.renderOrder = -1;
    airshipGroup.add(fl); clouds.push(fl); hullFlames.push(fl);
  }
  // a scorch decal on the hull under the tail flames: a dark patch so the
  // flames read as bursting FROM the fabric, not floating beside it (round C).
  // It is NOT in `clouds`: it must keep its orientation flat against the hull
  // (a camera-facing plane rendered as a floating dark board in round C).
  scorch = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4),
    new THREE.MeshBasicMaterial({ color: '#2a1e16', transparent: true, opacity: 0, fog: true, depthWrite: false }));
  scorch.position.set(-14.8, 0.2, 3.26); scorch.userData.ndSkip = true; scorch.renderOrder = -1;
  airshipGroup.add(scorch);
  // smoke columns rising off the hull (grey, slow, never white puffs)
  for (const [sx, sy, sz, ss] of [[-14, 4.5, 0, 7], [-6, 5.5, 0, 8], [2, 5.5, 0, 8], [10, 4.5, 0, 7], [-18, 4.5, 0, 7], [14, 4.5, 0, 7]]) {
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(ss, ss), smokeMat());
    sm.position.set(sx, sy, sz); sm.userData.ndSkip = true; sm.renderOrder = -1;
    airshipGroup.add(sm); clouds.push(sm); shipSmoke.push(sm);
  }
  // FIX ROUND (s09): the wreck must read as a slumped airship, not a tube —
  // exposed charred frame rings, torn scorched fabric, and broken window
  // openings once the burn is under way (worldState gates them on fireK > 0.6)
  for (const rx of [-12, -7, -2, 3, 8, 13]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.14, 6, 24), charredMat2);
    ring.rotation.y = Math.PI / 2; ring.position.set(rx, 0, 0); ring.visible = false;
    airshipGroup.add(ring); burnRings.push(ring);
  }
  // ROUND 2 (s11): the 4x2.5 m patches read as giant dark slabs floating in
  // front of the hull in the morrison frame — smaller scorch marks, lower on
  // the hull, so they read as burnt fabric, not floating boards
  for (const [px, py, pz, pr] of [[-10, 1.2, 3.3, 0.3], [2, 1.4, 3.3, -0.2], [10, 1.0, 3.3, 0.5]]) {
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), scorchedMat);
    patch.position.set(px, py, pz); patch.rotation.set(0.15, 0.1, pr); patch.visible = false;
    airshipGroup.add(patch); burnPatches.push(patch);
  }
  for (const wx of [-8, -2, 4, 8]) { // broken window openings in the burnt hull
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.0), windowDarkMat);
    w.position.set(wx, 0.6, 3.26); w.visible = false; airshipGroup.add(w); burnWindows.push(w);
  }
  // a big soft fire glow behind the burning ship (scene-level; worldState
  // positions it on the ship each frame and drives its opacity from fireK).
  // Round B: the flames alone did not sell the blaze in the burn/morrison shots.
  fireGlowBill = new THREE.Mesh(new THREE.PlaneGeometry(30, 14),
    new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,140,60', 0.8)), transparent: true, opacity: 0, fog: false, depthWrite: false }));
  fireGlowBill.userData.ndSkip = true; fireGlowBill.renderOrder = -1;
  scene.add(fireGlowBill); clouds.push(fireGlowBill);
}

// ---------- The burnt skeleton (shot 12) ----------
// The airship's blackened frame rings lie on the empty dark field: 11 rings,
// four longitudinal struts, scorched fabric patches, two fallen fin pieces.
// Round B: 26 m long (was 26 m at 13 m half — the skeleton camera could not fit
// it whole); 22 m now, thicker rings (0.2) so they read from above.
let skeletonGroup, skelSmoke = [];
{
  skeletonGroup = new THREE.Group(); skeletonGroup.position.set(0, 2, -10); scene.add(skeletonGroup);
  // FIX ROUND (s12): the neat identical row read as a fence lattice — rings now
  // vary in height, tilt and size, and two have fallen flat on the ground
  const ringSpec = [[-11, 2.6, 0.1, 0], [-8.8, 2.4, -0.15, 0.2], [-6.6, 2.9, 0.05, -0.1], [-4.4, 2.2, 0.2, 0], [-2.2, 2.8, -0.1, 0.15], [0, 2.5, 0, 0], [2.2, 2.9, 0.12, -0.2], [4.4, 2.3, -0.2, 0.1], [6.6, 2.7, 0.08, 0], [8.8, 2.4, -0.12, -0.15], [11, 2.6, 0.1, 0]];
  ringSpec.forEach(([x, y, rz, rx], i) => {
    const r = 2.6 + (i % 3) * 0.12 - 0.12;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.2, 8, 20), i % 4 === 1 ? charredMat2 : charredMat);
    if (i === 3 || i === 8) { // two rings fallen flat on the ground
      ring.rotation.x = Math.PI / 2; ring.position.set(x, 2.25, 0.6);
    } else {
      ring.rotation.y = Math.PI / 2; ring.rotation.x = rx; ring.rotation.z = rz; ring.position.set(x, y, 0);
    }
    ring.castShadow = true; skeletonGroup.add(ring);
  });
  for (const [sy, sz] of [[2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]]) {
    const st = add(new THREE.CylinderGeometry(0.1, 0.1, 22.2, 6), charredMat2, 0, 2.7 + sy, sz, skeletonGroup, { cast: false });
    st.rotation.z = Math.PI / 2;
  }
  // collapsed girders leaning across the rings at angles
  strut([-10, 2.5, 0.8], [-4, 4.5, -0.5], 0.12, charredMat2, skeletonGroup);
  strut([-2, 4.8, 0.5], [4, 2.6, -0.8], 0.12, charredMat2, skeletonGroup);
  strut([5, 2.4, 0.9], [11, 4.2, -0.4], 0.12, charredMat2, skeletonGroup);
  strut([-9, 4.6, -0.6], [-3, 2.4, 0.7], 0.12, charredMat2, skeletonGroup);
  // scorched fabric patches draped over the rings (seven now, bigger; two lie
  // flat on the scorched ground beside the wreck)
  for (const [px, py, pz, pr, flat] of [[-8, 4.6, 0.5, 0.3, 0], [0, 5.0, -0.4, -0.2, 0], [7, 4.4, 0.3, 0.5, 0], [-3, 4.8, -0.6, 0.1, 0], [4, 4.7, 0.6, -0.4, 0], [-10, 2.2, 2.4, 0.8, 1], [9, 2.2, -2.2, -0.6, 1]]) {
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), scorchedMat);
    patch.position.set(px, py, pz);
    if (flat) patch.rotation.set(-Math.PI / 2 + 0.15, 0.3, pr); else patch.rotation.set(0.4, 0.2, pr);
    patch.castShadow = false;
    skeletonGroup.add(patch);
  }
  // scorched ground under the wreck: a wide dark ellipse
  // ROUND 2 (s12): it sat at local y 2.0 inside a group already at y 2 — it
  // floated 2 m above the field and read as the solid black blob swallowing
  // the rings. It lies on the field now (local y 0.15 -> world 2.15)
  const scorchGround = add(new THREE.SphereGeometry(13, 16, 10), charredMat, 0, 0.15, 0, skeletonGroup, { cast: false });
  scorchGround.scale.set(1, 0.02, 0.45);
  // debris field scattered around the wreck
  // ROUND 2 (s12): same floating bug — the struts and flat fabric lay 2 m up
  for (const [dx, dz, ry, w] of [[-14, 3, 0.4, 1.4], [-9, -4, -0.6, 1.1], [-5, 4, 0.9, 1.6], [3, -5, 0.2, 1.2], [8, 4, -0.8, 1.5], [13, -3, 0.5, 1.0], [-16, -2, 0.1, 1.3], [15, 2, -0.3, 1.2]]) {
    const d = add(tbox(w, 0.3, 0.3, 1), charredMat2, dx, 0.25, dz, skeletonGroup, { cast: false });
    d.rotation.y = ry;
  }
  for (const [dx, dz] of [[-12, 5], [6, -4], [12, 4]]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), scorchedMat);
    f.position.set(dx, 0.25, dz); f.rotation.set(-Math.PI / 2 + 0.15, 0, 0.5); skeletonGroup.add(f);
  }
  // two fallen fin pieces beside the wreck
  // ROUND 2 (s12): they floated 3 m up (local y 3.2-3.4) — they rest on the ground now
  const fin1 = add(tbox(3.5, 3.0, 0.25, 1), charredMat2, -16, 1.0, 4, skeletonGroup, { cast: false });
  fin1.rotation.z = 0.5; fin1.rotation.y = 0.4;
  const fin2 = add(tbox(3.0, 2.4, 0.25, 1), charredMat2, 15, 0.8, -4, skeletonGroup, { cast: false });
  fin2.rotation.z = -0.4; fin2.rotation.y = -0.3;
  // thin smoke rising off the wreck — PALE now, so it catches the light at
  // night instead of vanishing against the dark field (FIX ROUND s12)
  // ROUND 2: the 8-9 m columns dominated the frame as giant white puffs — smaller
  for (const [sx, sy, sz, ss] of [[-6, 6, 0, 6], [4, 6.5, 0, 7], [0, 7, 0, 5]]) {
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(ss, ss), paleSmokeMat());
    sm.position.set(sx, sy, sz); sm.userData.ndSkip = true; sm.renderOrder = -1;
    skeletonGroup.add(sm); clouds.push(sm); skelSmoke.push(sm);
  }
  // horizon trees at the top edge of the skeleton frame (the steep camera never
  // sees the true horizon, so the tree line has to sit on the ground at z -32)
  for (const [tx, th] of [[-20, 10], [-10, 11], [0, 9], [10, 11], [20, 10]]) fieldTree(tx, -32, th, 1, fieldGroup);
}

// ---------- The control-car interior (shot 3) ----------
// A 3-walled set at x 60-72, z -8..4, floor y 2, ceiling y 5.2; the big north
// window shows dark storm clouds painted behind the glass; wheel, levers,
// chart table, compass, gauges, hanging lamp. The camera sits inside the set.
let controlGroup;
{
  controlGroup = new THREE.Group(); scene.add(controlGroup);
  add(tbox(12, 0.15, 12, 2), plankMat, 66, 1.95, -2, controlGroup, { cast: false }); // floor
  add(tbox(12, 0.15, 12, 2), interiorWallMat, 66, 5.2, -2, controlGroup, { cast: false }); // ceiling
  add(tbox(0.15, 3.2, 12, 1), interiorWallMat, 60, 3.6, -2, controlGroup); // west wall
  add(tbox(0.15, 3.2, 12, 1), interiorWallMat, 72, 3.6, -2, controlGroup); // east wall
  add(tbox(12, 3.2, 0.15, 1), interiorWallMat, 66, 3.6, -8, controlGroup); // north wall (window wall)
  add(tbox(12, 3.2, 0.15, 1), interiorWallMat, 66, 3.6, 4, controlGroup); // south wall (behind the camera)
  // the big front window: a dark backing on the wall face, storm-cloud blobs
  // over it, and a glass tint — built from border boxes (not a solid frame
  // box, which would cover the glass). All planes sit just proud of the wall.
  for (const [wx, wy, ww, wh] of [[66, 4.5, 5.0, 0.15], [66, 2.7, 5.0, 0.15], [63.65, 3.6, 0.15, 1.85], [68.35, 3.6, 0.15, 1.85]]) {
    add(tbox(ww, wh, 0.08, 1), darkWoodMat, wx, wy, -7.88, controlGroup, { cast: false });
  }
  const stormBack = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.7), nightSkyMat);
  stormBack.position.set(66, 3.6, -7.91); stormBack.userData.ndSkip = true; controlGroup.add(stormBack);
  // FIX ROUND (s03): the old dark-on-dark ashCloud smudges barely read — a real
  // storm sky with cloud bellies and lightning bolts behind the glass
  const storm = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.7),
    new THREE.MeshBasicMaterial({ map: P.tex(P.stormSky(37)), transparent: true, fog: true }));
  storm.position.set(66, 3.6, -7.90); storm.userData.ndSkip = true; controlGroup.add(storm);
  const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.7),
    new THREE.MeshBasicMaterial({ color: '#1a2238', transparent: true, opacity: 0.25, fog: true, depthWrite: false }));
  winGlass.position.set(66, 3.6, -7.89); winGlass.userData.ndSkip = true; controlGroup.add(winGlass);
  // the wheel (to Pruss's left) + levers (to his right)
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 20), darkWoodMat);
  wheel.position.set(64, 3.1, -5.5); controlGroup.add(wheel);
  for (let i = 0; i < 3; i++) { // spokes
    const sp = add(tbox(1.0, 0.05, 0.05, 1), darkWoodMat, 64, 3.1, -5.5, controlGroup, { cast: false });
    sp.rotation.z = i * Math.PI / 3;
  }
  for (const lx of [67.6, 68.0, 68.4]) { // engine levers
    const lv = add(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), brassMat, lx, 2.9, -6, controlGroup, { cast: false });
    lv.rotation.x = 0.5;
    add(new THREE.SphereGeometry(0.09, 8, 6), brassMat, lx, 3.3, -5.8, controlGroup, { cast: false });
  }
  // chart table + a paper chart + compass binnacle + hanging lamp + gauges
  add(tbox(1.6, 0.1, 1.0, 1), tableMat, 70, 2.6, -2, controlGroup);
  for (const [lx, lz] of [[69.3, -2.4], [70.7, -2.4], [69.3, -1.6], [70.7, -1.6]])
    add(tbox(0.08, 0.6, 0.08, 1), darkWoodMat, lx, 2.3, lz, controlGroup, { cast: false });
  const chart = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), creamMat);
  chart.rotation.x = -Math.PI / 2; chart.position.set(70, 2.66, -2); controlGroup.add(chart);
  add(new THREE.CylinderGeometry(0.25, 0.3, 0.7, 10), brassMat, 63, 2.4, -3, controlGroup, { cast: false }); // compass binnacle
  // FIX ROUND (s03): the top ~40% was flat empty wall in two bands — a ceiling
  // beam, a hanging lamp over Pruss, a wall chart above the window and a gauge
  // panel below it dress the room
  add(tbox(12, 0.25, 0.3, 1), darkWoodMat, 66, 5.05, -4, controlGroup, { cast: false }); // ceiling beam
  add(new THREE.SphereGeometry(0.14, 8, 6), glowMat('#ffe9a0'), 66, 4.65, -5, controlGroup, { cast: false }); // hanging lamp over Pruss
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), ironMat, 66, 4.92, -5, controlGroup, { cast: false }); // lamp cord to the ceiling
  add(tbox(2.6, 0.6, 0.06, 1), darkWoodMat, 66, 4.8, -7.9, controlGroup, { cast: false }); // wall chart frame above the window
  const wallChart = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.45), creamMat);
  wallChart.position.set(66, 4.8, -7.86); wallChart.userData.ndSkip = true; controlGroup.add(wallChart);
  for (const [rx, rz] of [[-0.5, 0.2], [0.3, -0.15]]) { // route lines on the chart
    const rl = add(tbox(1.6, 0.03, 0.02, 1), brassMat, 66 + rx, 4.8 + rz, -7.84, controlGroup, { cast: false });
    rl.rotation.z = rz > 0 ? 0.35 : -0.3;
  }
  add(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#b8282b', fog: true }), 66.6, 4.95, -7.84, controlGroup, { cast: false }); // red pin on the chart
  add(tbox(1.5, 0.9, 0.08, 1), ironMat, 64.2, 2.4, -7.88, controlGroup, { cast: false }); // gauge panel below the window, left of Pruss
  for (let i = 0; i < 3; i++) { // panel gauges
    const gg = add(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 12), creamMat, 63.7 + i * 0.5, 2.55, -7.82, controlGroup, { cast: false });
    gg.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 3; i++) { // gauges on the east wall
    const gg = add(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), creamMat, 71.9, 3.6, -4 + i * 1.6, controlGroup, { cast: false });
    gg.rotation.z = Math.PI / 2;
  }
}

// ---------- Manhattan (shot 4) ----------
// A street-grid set at x -70..-30, z -30..10: cobbled ground, brick buildings
// with lit windows on both sides of the street, street lamps, a parked car, a
// hydrant, and the airship's long shadow sliding across the pavement.
let manhattanGroup, shadowPlane;
{
  manhattanGroup = new THREE.Group(); scene.add(manhattanGroup);
  add(tbox(40, 0.15, 40, 4), cobbleMat, -50, 2.0, -10, manhattanGroup, { cast: false }); // the street
  add(tbox(40, 0.12, 3, 2), stoneMat, -50, 2.05, -15.5, manhattanGroup, { cast: false }); // north sidewalk
  add(tbox(40, 0.12, 3, 2), stoneMat, -50, 2.05, -4.5, manhattanGroup, { cast: false }); // south sidewalk
  // north-row buildings (street face south, +z)
  manhattanBuilding(-66, -22, 7, 12, 8, manhattanGroup);
  manhattanBuilding(-58, -22, 6, 16, 8, manhattanGroup);
  manhattanBuilding(-51, -22, 7, 9, 8, manhattanGroup);
  manhattanBuilding(-43, -22, 6, 14, 8, manhattanGroup);
  manhattanBuilding(-36, -22, 7, 11, 8, manhattanGroup);
  // south-row buildings (street face north — rotated 180 deg). Round C: they
  // stood at z 2, between any southern camera and the street, so their roofs
  // filled the frame; moved south to z 14, behind the camera.
  // FIX ROUND (s04): z 14 is still IN FRONT of the lowered camera (z 8), so
  // their roofs filled the bottom 40% — moved to z 26, truly behind it
  for (const [bx, bh, bw] of [[-64, 10, 7], [-56, 13, 6], [-48, 8, 7], [-40, 12, 6], [-33, 9, 6]]) {
    const b = manhattanBuilding(bx, 26, bw, bh, 8, manhattanGroup);
    b.rotation.y = Math.PI; // turn the lit windows to face the street
  }
  // street lamps along both kerbs
  for (const [lx, lz] of [[-62, -14.5], [-52, -14.5], [-42, -14.5], [-58, -5.5], [-48, -5.5], [-38, -5.5]]) {
    add(new THREE.CylinderGeometry(0.07, 0.09, 4, 6), ironMat, lx, 4, lz, manhattanGroup, { cast: false });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), glowMat('#ffe9a0'));
    lamp.position.set(lx, 6.1, lz); lamp.userData.ndSkip = true; manhattanGroup.add(lamp);
  }
  // a parked car + a fire hydrant + a newspaper stand
  const car = new THREE.Group(); car.position.set(-58, 2, -8); car.rotation.y = 0.15; manhattanGroup.add(car);
  add(tbox(3.0, 0.7, 1.4, 1), ironMat, 0, 0.7, 0, car);
  add(tbox(1.6, 0.6, 1.3, 1), truckCabMat, -0.2, 1.3, 0, car);
  for (const [wx, wz] of [[-1.0, -0.75], [-1.0, 0.75], [1.0, -0.75], [1.0, 0.75]]) {
    const wh = add(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 10), tyreMat, wx, 0.32, wz, car, { cast: false });
    wh.rotation.x = Math.PI / 2;
  }
  add(new THREE.CylinderGeometry(0.15, 0.18, 0.8, 8), redMat, -40, 2.4, -7, manhattanGroup, { cast: false }); // hydrant
  add(tbox(1.0, 1.2, 0.6, 1), woodMat, -46, 2.6, -5.5, manhattanGroup); // newspaper stand
  // the airship's long shadow across the pavement: an airship-shaped shadow
  // (elongated oval with fins, drawn diagonally in the texture) sliding across
  // the street. FIX ROUND (s04): the old 46x7 rectangle read as a dark slab
  // ROUND 2 (s04): the 46 m shadow was wider than the new close camera's frame
  // (its ends were cut, so it read as a plain band) and it sat behind the crowd.
  // Now 26x9, mostly north-south (rotation.z 1.15) so its length runs into the
  // portrait frame's depth and the fins land at the far (upper) end, centred
  // just in front of the crowd
  // ROUND 3: the fins still hid behind the north-row buildings (z -12) — the
  // plane is 22x8 centred at z 0 now, so the fins sit in the open street in
  // front of the buildings, and the opacity is up so it reads in daylight
  shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(22, 8),
    new THREE.MeshBasicMaterial({ map: P.tex(P.airshipShadow(38)), transparent: true, opacity: 0.55, fog: true, depthWrite: false }));
  shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.rotation.z = -1.15; shadowPlane.position.set(-50, 2.08, 0);
  shadowPlane.userData.ndSkip = true; shadowPlane.renderOrder = -1;
  manhattanGroup.add(shadowPlane); // NOTE: NOT pushed to `clouds` — it is a
  // ground plane, and the render loop copies the camera quaternion onto every
  // entry in `clouds`, which would stand it up vertically.
}

// ---------- The passenger lounge (shot 7) ----------
// An interior set at x -70..-58, z -8..4, floor y 2, ceiling y 5.2; the north
// window (glass + shards that burst at the smash), armchairs, tables, lamps,
// a carpet runner, curtains, a sideboard with glasses.
let loungeGroup, shardMeshes = [], crackMeshes = [], movieCam;
{
  loungeGroup = new THREE.Group(); scene.add(loungeGroup);
  add(tbox(12, 0.15, 12, 2), carpetMat, -64, 1.95, -2, loungeGroup, { cast: false }); // floor (carpet)
  add(tbox(12, 0.15, 12, 2), interiorWallMat, -64, 5.2, -2, loungeGroup, { cast: false }); // ceiling
  add(tbox(0.15, 3.2, 12, 1), interiorWallMat, -70, 3.6, -2, loungeGroup); // west wall
  add(tbox(0.15, 3.2, 12, 1), interiorWallMat, -58, 3.6, -2, loungeGroup); // east wall
  add(tbox(12, 3.2, 0.15, 1), interiorWallMat, -64, 3.6, -8, loungeGroup); // north wall (window wall)
  add(tbox(12, 3.2, 0.15, 1), interiorWallMat, -64, 3.6, 4, loungeGroup); // south wall (behind the camera)
  // the window: border boxes around the opening (not a solid frame box),
  // dusk-sky glass on the wall face; shards burst out at the smash (f505)
  for (const [wx, wy, ww, wh] of [[-60, 4.4, 2.45, 0.15], [-60, 2.8, 2.45, 0.15], [-61.15, 3.6, 0.15, 1.65], [-58.85, 3.6, 0.15, 1.65]]) {
    add(tbox(ww, wh, 0.08, 1), darkWoodMat, wx, wy, -7.88, loungeGroup, { cast: false });
  }
  const skyGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.5),
    new THREE.MeshBasicMaterial({ color: '#e8a06a', transparent: false, fog: true }));
  skyGlass.position.set(-60, 3.6, -7.90); skyGlass.userData.ndSkip = true; loungeGroup.add(skyGlass);
  const shardShape = new THREE.Shape();
  shardShape.moveTo(0, 0.35); shardShape.lineTo(0.3, -0.25); shardShape.lineTo(-0.3, -0.25); shardShape.closePath();
  const shardGeo = new THREE.ShapeGeometry(shardShape);
  for (let i = 0; i < 6; i++) {
    const sh = new THREE.Mesh(shardGeo, new THREE.MeshBasicMaterial({ color: '#c8d8e8', transparent: true, opacity: 0.75, side: THREE.DoubleSide, fog: true }));
    // ROUND 5: the 0.6 m shards read as giant white paper triangles covering
    // the window — scaled to 0.33 m so they read as glass pieces at the impact
    sh.scale.setScalar(0.55);
    sh.position.set(-60.8 + (i % 3) * 0.8, 3.6 + (Math.floor(i / 3) - 0.5) * 0.6, -7.8);
    sh.userData.base = sh.position.clone(); sh.userData.ndSkip = true;
    loungeGroup.add(sh); shardMeshes.push(sh);
  }
  // FIX ROUND (s07): crack lines radiating from the impact point on the glass —
  // the smash must read at the point where the camera hits, not just as shards
  // ROUND 2: the 0.03-thick, 0.55 m cracks hid behind Späh's torso — thicker,
  // longer, reaching past his silhouette so the smash reads around him
  // ROUND 3: still hidden — they only reached 0.7 m from the impact point,
  // inside his 0.6 m-wide body. Now 1.2 m long, reaching 1.05 m out, so the
  // starburst shows clear of his silhouette on the glass
  for (let i = 0; i < 6; i++) {
    const ang = i * Math.PI / 3 + 0.3;
    const cl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.01),
      new THREE.MeshBasicMaterial({ color: '#dfeaf2', transparent: true, opacity: 0.95, fog: true }));
    cl.position.set(-60 + Math.cos(ang) * 0.45, 3.6 + Math.sin(ang) * 0.45, -7.86);
    cl.rotation.z = ang + Math.PI / 2; cl.userData.ndSkip = true; cl.visible = false;
    loungeGroup.add(cl); crackMeshes.push(cl);
  }
  // FIX ROUND (s07): the top half was flat empty wall/ceiling and the bottom
  // third flat red carpet — curtain rod, wall picture, ceiling lamp, luggage
  // rack, patterned rug, dropped hat and a side table dress the room
  const rod = add(new THREE.CylinderGeometry(0.04, 0.04, 3.8, 6), brassMat, -60, 4.75, -7.85, loungeGroup, { cast: false });
  rod.rotation.z = Math.PI / 2; // curtain rod above the window
  add(tbox(0.8, 1.1, 0.06, 1), darkWoodMat, -62.15, 3.9, -7.9, loungeGroup, { cast: false }); // wall picture frame — on the north wall, left of the window (the only visible wall strip)
  const picC = document.createElement('canvas'); picC.width = 256; picC.height = 320;
  { const pg = picC.getContext('2d');
    const skyG = pg.createLinearGradient(0, 0, 0, 200); skyG.addColorStop(0, '#e8a06a'); skyG.addColorStop(1, '#c87850');
    pg.fillStyle = skyG; pg.fillRect(0, 0, 256, 200);
    pg.fillStyle = '#ffe9a0'; pg.beginPath(); pg.arc(190, 60, 28, 0, 7); pg.fill();
    pg.fillStyle = '#5a4a3a'; pg.beginPath(); pg.moveTo(0, 200); pg.lineTo(90, 120); pg.lineTo(170, 200); pg.closePath(); pg.fill();
    pg.fillStyle = '#6a5a44'; pg.beginPath(); pg.moveTo(120, 200); pg.lineTo(200, 130); pg.lineTo(256, 200); pg.closePath(); pg.fill();
    pg.fillStyle = '#4a6a3a'; pg.fillRect(0, 200, 256, 120); }
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.95), new THREE.MeshBasicMaterial({ map: P.tex(picC), fog: true }));
  pic.position.set(-62.15, 3.9, -7.86); pic.userData.ndSkip = true; loungeGroup.add(pic);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), ironMat, -63, 4.95, -3.5, loungeGroup, { cast: false }); // ceiling lamp cord
  const lampShade = add(new THREE.ConeGeometry(0.3, 0.25, 10), lampMat, -63, 4.65, -3.5, loungeGroup, { cast: false });
  lampShade.rotation.x = 0;
  const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glowMat('#ffe9a0'));
  lampGlow.position.set(-63, 4.55, -3.5); lampGlow.userData.ndSkip = true; loungeGroup.add(lampGlow);
  add(tbox(12, 0.25, 0.3, 1), darkWoodMat, -64, 5.05, -4, loungeGroup, { cast: false }); // ceiling beam across the room
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4),
    new THREE.MeshBasicMaterial({ map: P.tex(P.rugPattern(40)), fog: true }));
  // ROUND 2 (s07): the rug, hat and side table sat at z -1.5..-0.8, below the
  // frame's bottom edge (the camera looks at the window) — moved to z -4.5,
  // between the armchair and the window, so the carpet foreground is dressed
  rug.rotation.x = -Math.PI / 2; rug.position.set(-63, 2.08, -4.5); rug.userData.ndSkip = true; loungeGroup.add(rug);
  add(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), darkWoodMat, -61.5, 2.12, -4.5, loungeGroup, { cast: false }); // dropped hat: brim
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10), darkWoodMat, -61.5, 2.2, -4.5, loungeGroup, { cast: false }); // hat crown
  add(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 12), tableMat, -62.8, 2.7, -4.5, loungeGroup, { cast: false }); // side table in the near foreground
  add(new THREE.CylinderGeometry(0.05, 0.08, 0.7, 6), darkWoodMat, -62.8, 2.35, -4.5, loungeGroup, { cast: false });
  add(tbox(0.3, 0.05, 0.22, 1), redMat, -62.8, 2.75, -4.5, loungeGroup, { cast: false }); // a book on the side table
  // curtains flanking the window
  for (const s of [-1, 1]) {
    add(tbox(0.5, 2.2, 0.1, 1), redMat, -60 + s * 1.5, 3.6, -7.85, loungeGroup, { cast: false });
  }
  // armchairs: seat + back + arms
  for (const [ax, az, ary] of [[-65.5, -5.5, 0.4], [-60.5, -5.5, -0.5]]) {
    const ch = new THREE.Group(); ch.position.set(ax, 2, az); ch.rotation.y = ary; loungeGroup.add(ch);
    add(tbox(1.0, 0.35, 0.9, 1), chairMat, 0, 0.35, 0, ch);
    add(tbox(1.0, 0.8, 0.18, 1), chairMat, 0, 0.8, -0.4, ch);
    for (const s of [-1, 1]) add(tbox(0.15, 0.4, 0.8, 1), chairMat, s * 0.5, 0.6, 0, ch, { cast: false });
  }
  // round tables with lamps
  for (const [tx, tz] of [[-66, -2.5], [-60, -2]]) {
    add(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 12), tableMat, tx, 2.7, tz, loungeGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.05, 0.08, 0.7, 6), darkWoodMat, tx, 2.35, tz, loungeGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6), brassMat, tx, 3.0, tz, loungeGroup, { cast: false });
    const shade = add(new THREE.ConeGeometry(0.28, 0.3, 10), lampMat, tx, 3.3, tz, loungeGroup, { cast: false });
    shade.rotation.x = 0;
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glowMat('#ffe9a0'));
    glow.position.set(tx, 3.15, tz); glow.userData.ndSkip = true; loungeGroup.add(glow);
  }
  // a carpet runner down the middle + a sideboard with glasses
  add(tbox(2.0, 0.03, 10, 1), redMat, -64, 2.05, -2, loungeGroup, { cast: false });
  add(tbox(1.8, 0.9, 0.6, 1), woodMat, -58.8, 2.45, -2, loungeGroup);
  for (let i = 0; i < 3; i++) {
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 8), creamMat, -59.3 + i * 0.5, 3.0, -2, loungeGroup, { cast: false });
  }
  // Späh's small movie camera: a 3D mesh that rides in his raised hand
  // (worldState positions it from the swing; it is NOT a card prop).
  movieCam = new THREE.Group(); scene.add(movieCam);
  add(tbox(0.32, 0.22, 0.18, 1), ironMat, 0, 0, 0, movieCam, { cast: false });
  const lens = add(new THREE.CylinderGeometry(0.07, 0.09, 0.16, 8), brassMat, 0.2, 0, 0, movieCam, { cast: false });
  lens.rotation.z = Math.PI / 2;
  add(tbox(0.05, 0.18, 0.05, 1), darkWoodMat, -0.1, -0.18, 0, movieCam, { cast: false }); // handle
  movieCam.visible = false;
}

// ---------- The Presto disc recorder (shot 10) ----------
// A wooden table south of the field: the recorder (base + spinning turntable +
// disc + stylus arm), a microphone on a small stand, cables, a crate of discs,
// a stool. The disc spins (discSpin in worldState).
let prestoGroup, discGroup;
{
  prestoGroup = new THREE.Group(); prestoGroup.position.set(0, 2, 22); scene.add(prestoGroup); // round D: z 28 put the fence (z 32) between the camera and the table — the fence filled the frame; moved north of the fence
  add(tbox(2.2, 0.12, 1.2, 1), tableMat, 0, 0.9, 0, prestoGroup); // table top
  for (const [lx, lz] of [[-1.0, -0.5], [1.0, -0.5], [-1.0, 0.5], [1.0, 0.5]])
    add(tbox(0.1, 0.9, 0.1, 1), darkWoodMat, lx, 0.45, lz, prestoGroup, { cast: false });
  add(tbox(1.6, 0.25, 1.0, 1), woodMat, 0, 1.05, 0, prestoGroup); // recorder base
  discGroup = new THREE.Group(); discGroup.position.set(0, 1.2, 0); prestoGroup.add(discGroup);
  add(new THREE.CylinderGeometry(0.55, 0.55, 0.07, 20), gondolaMat, 0, 0, 0, discGroup, { cast: false }); // turntable
  add(new THREE.CylinderGeometry(0.45, 0.45, 0.03, 20), discMat, 0, 0.05, 0, discGroup, { cast: false }); // the disc
  add(new THREE.CylinderGeometry(0.18, 0.18, 0.035, 12), labelMat, 0, 0.06, 0, discGroup, { cast: false }); // label
  const stylus = add(tbox(0.7, 0.05, 0.08, 1), brassMat, 0.55, 1.2, 0.35, prestoGroup, { cast: false }); // stylus arm
  stylus.rotation.y = -0.5;
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 6), ironMat, 0.85, 1.1, 0.15, prestoGroup, { cast: false }); // stylus needle post
  // a microphone on a small stand beside the recorder + cables to the floor
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), ironMat, -0.75, 1.45, 0.3, prestoGroup, { cast: false });
  add(new THREE.SphereGeometry(0.09, 8, 6), ironMat, -0.75, 1.8, 0.3, prestoGroup, { cast: false });
  // FIX ROUND (s10): the old cable read as a stray black stick leaning on the
  // table — replaced by the recorder's crank on the base's right side
  const crank = add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), brassMat, 1.05, 1.15, 0.2, prestoGroup, { cast: false });
  crank.rotation.z = Math.PI / 2;
  const crankKnob = add(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 6), darkWoodMat, 1.28, 1.15, 0.2, prestoGroup, { cast: false });
  crankKnob.rotation.x = Math.PI / 2;
  // FIX ROUND (s10): a second crate, grass tufts and a ground cable dress the
  // foreground so the table does not sit on an empty green void
  add(tbox(0.7, 0.5, 0.7, 1), plankMat, -1.9, 0.25, 0.9, prestoGroup);
  for (const [tx, tz] of [[1.5, 1.8], [-2.5, 2.2], [3.0, 2.5], [-0.5, 2.6]]) {
    add(new THREE.ConeGeometry(0.28, 0.9, 6), fernMat, tx, 0.45, tz, prestoGroup, { cast: false });
  }
  const groundCable = add(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), tyreMat, 0.9, 0.06, 1.2, prestoGroup, { cast: false });
  groundCable.rotation.x = Math.PI / 2;
  // a crate of spare discs + a stool
  add(tbox(0.7, 0.5, 0.7, 1), plankMat, 1.8, 0.25, 1.0, prestoGroup);
  for (let i = 0; i < 3; i++) {
    const d = add(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 14), discMat, 1.8, 0.55, 0.85 + i * 0.12, prestoGroup, { cast: false });
    d.rotation.x = 0.5;
  }
  add(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 12), woodMat, -2.2, 0.55, -1.5, prestoGroup, { cast: false }); // stool (north-west of the table, out of the camera's line to the disc)
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 6), darkWoodMat, -1.8, 0.28, 1.0, prestoGroup, { cast: false });
}

// ---------- Morrison's microphone (shot 11) ----------
// A mic on a stand at the field's edge, in front of Morrison, with a cable to
// a small amplifier box on the grass.
// FIX ROUND (s11): the stand stood 1.2 m in front of Morrison, so his hand
// could never read as gripping it — moved to his side, beside his reach hand
let micGroup;
{
  micGroup = new THREE.Group(); micGroup.position.set(5.5, 2, -1.6); scene.add(micGroup);
  // ROUND 2 (s11): the stand was 1.8 m tall, putting the mic head at 3.85-4.1 m
  // — above Morrison's shoulder, so his reach hand (at ~3.34 m) fell short.
  // The stand is 1.3 m now, so the head sits at his hand height and his grip
  // lands on it. The head is bigger/rounder so it reads as a microphone.
  add(new THREE.CylinderGeometry(0.04, 0.06, 1.3, 6), ironMat, 0, 0.65, 0, micGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.16, 0.18, 0.35, 10), ironMat, 0, 1.35, 0, micGroup, { cast: false }); // mic head
  add(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: '#3a3a40', fog: true }), 0, 1.5, 0, micGroup, { cast: false });
  add(tbox(0.5, 0.35, 0.35, 1), woodMat, -0.6, 0.18, 1.0, micGroup); // amplifier box
  const cable = add(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 6), tyreMat, -0.3, 0.05, 0.5, micGroup, { cast: false });
  cable.rotation.x = Math.PI / 2; cable.rotation.z = 0.3;
  // FIX ROUND (s11): a second ground cable from the mic base across the grass,
  // part of the foreground dressing
  const cable2 = add(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 6), tyreMat, 0.4, 0.05, 1.4, micGroup, { cast: false });
  cable2.rotation.x = Math.PI / 2; cable2.rotation.z = -0.5;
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
  const fieldShots = ['arrive', 'hull', 'mast', 'tailfire', 'drop', 'burn', 'morrison', 'skeleton', 'presto'];
  fieldGroup.visible = fieldShots.includes(S.id);
  controlGroup.visible = S.id === 'pruss';
  manhattanGroup.visible = S.id === 'manhattan';
  loungeGroup.visible = S.id === 'lounge';
  prestoGroup.visible = S.id === 'presto';
  micGroup.visible = S.id === 'morrison';
  // diegetic text: "6 May 1937" in shot 1, the clock + "7:25 pm" in shot 5,
  // "62 of 97 survived" in shot 9 — one text per frame, never more
  dateBoard.visible = S.id === 'arrive';
  if (dateBoard.visible) dateBoard.material.opacity = 0.95;
  clockBoard.visible = S.id === 'mast';
  if (clockBoard.visible) clockBoard.material.opacity = 0.95;
  timeBoard.visible = S.id === 'mast';
  if (timeBoard.visible) timeBoard.material.opacity = 0.95;
  survivedBoard.visible = S.id === 'burn';
  if (survivedBoard.visible) survivedBoard.material.opacity = 0.95;
  // the airship: one group, repositioned per shot; the hull sags as it burns
  airshipGroup.visible = S.shipVisible;
  if (airshipGroup.visible) {
    airshipGroup.position.set(S.shipX, S.shipY - S.sagK * 3.0, S.shipZ);
    airshipGroup.rotation.y = S.shipYaw;
    airshipGroup.rotation.z = -S.sagK * 0.08; // the burning frame sags nose-down as it slumps
  }
  // the big soft fire glow rides on the ship (behind the hull from the south
  // cameras) and fades in with the fire
  fireGlowBill.visible = S.fireK > 0.05;
  if (fireGlowBill.visible) {
    fireGlowBill.position.set(S.shipX, S.shipY + 1, S.shipZ - 2);
    fireGlowBill.material.opacity = 0.32 * S.fireK * S.flickerK;
    fireGlowBill.scale.setScalar(0.9 + 0.15 * S.flickerK);
  }
  // the propellers spin whenever the ship is on screen
  for (const pg of propGroups) pg.rotation.x = S.propSpin;
  // tail flames burst from just forward of the fin (fireK ramps in over f398-420);
  // hull flames spread only once the burn is well under way (fireK > 0.6).
  // Both flicker every frame so the fire is never a still picture.
  // FIX ROUND: the window strip is gated off in the tailfire close-up (it
  // bisected the flame cluster as a black bar) and once the hull burns (the
  // long black bar read as a building feature) — broken window openings and
  // exposed frame rings take its place
  const stripOn = S.id !== 'tailfire' && S.fireK < 0.6;
  for (const ws of windowStrips) ws.visible = stripOn;
  if (starFin) starFin.visible = S.id !== 'tailfire'; // the starboard fin bisects the tailfire flame cluster from the south camera
  // ROUND G (s08): the burn dressing is gated off in the drop shot — the
  // broken window at x -2 sat directly under the hero lit window and read
  // as a black box on the hull, and the charred ring at x -2 read as a brown
  // pole hanging from it. The drop hull reads as burning via the tail flames
  // + smoke + duskFire light; the wreck dressing belongs to burn/morrison.
  for (const r of burnRings) r.visible = S.fireK > 0.6 && S.id !== 'drop';
  for (const p of burnPatches) p.visible = S.fireK > 0.6 && S.id !== 'drop';
  for (const w of burnWindows) w.visible = S.fireK > 0.6 && S.id !== 'drop';
  if (finScorch) { finScorch.visible = S.fireK > 0.05; finScorch.material.opacity = 0.75 * S.fireK; }
  if (burnDebris) burnDebris.visible = S.id === 'burn' || S.id === 'morrison';
  for (let i = 0; i < tailFlames.length; i++) {
    const fl = tailFlames[i];
    fl.visible = S.fireK > 0.05;
    if (fl.visible) {
      fl.material.opacity = 0.85 * S.fireK * S.flickerK;
      const s = 0.85 + 0.3 * S.flickerK + 0.1 * Math.sin(f * 1.3 + i * 2.1);
      fl.scale.set(s * 0.9, s * 1.45 * (0.9 + 0.2 * Math.sin(f * 1.7 + i)), 1); // tall tongues, not eggs
    }
  }
  for (let i = 0; i < hullFlames.length; i++) {
    const fl = hullFlames[i];
    fl.visible = S.fireK > 0.6;
    if (fl.visible) {
      fl.material.opacity = 0.8 * S.fireK * S.flickerK;
      const s = 0.85 + 0.3 * S.flickerK + 0.1 * Math.sin(f * 1.1 + i * 1.7);
      fl.scale.set(s * 0.9, s * 1.45 * (0.9 + 0.2 * Math.sin(f * 1.5 + i * 2.4)), 1);
    }
  }
  // the scorch decal appears with the fire, at a fixed size (not flame-scaled)
  if (scorch) scorch.material.opacity = 0.6 * S.fireK;
  // smoke columns rise off the hull (grey, slow); they drift up as the shot runs
  for (let i = 0; i < shipSmoke.length; i++) {
    const sm = shipSmoke[i];
    sm.visible = S.smokeK > 0.02;
    if (sm.visible) {
      sm.material.opacity = 0.55 * S.smokeK;
      sm.position.y = [4.5, 5.5, 5.5, 4.5, 4.5, 4.5][i] + ((f % 90) / 90) * 1.5;
      sm.scale.setScalar(0.9 + 0.2 * Math.sin(f * 0.2 + i));
    }
  }
  // the burnt skeleton stands only in the last shot; its thin smoke is faint
  // FIX ROUND: pale smoke, brighter, three columns — the dark ash vanished at night
  skeletonGroup.visible = S.id === 'skeleton';
  for (let i = 0; i < skelSmoke.length; i++) {
    const sm = skelSmoke[i];
    sm.visible = S.id === 'skeleton';
    if (sm.visible) {
      sm.material.opacity = 0.5;
      sm.position.y = [6, 6.5, 7][i] + ((f % 120) / 120) * 1.2;
    }
  }
  // the landing dust puff at Späh's landing point (drop shot, from f610)
  if (dustPuff) {
    // ROUND 6 (s08): the drop fill light is on only in the drop shot
    dropGlow.intensity = S.id === 'drop' ? 2.5 : 0;
    dustPuff.visible = S.id === 'drop' && S.dustK > 0;
    if (dustPuff.visible) {
      dustPuff.material.opacity = 0.45 * S.dustK; // ROUND G (s08): was 0.55 — the puff washed the mid-frame to fog; slightly tighter and fainter, still clearly visible at the still
      dustPuff.scale.setScalar(0.5 + 0.9 * S.dustK);
      dustPuff.position.y = 2.4 + 0.4 * S.dustK;
    }
  }
  // the Manhattan airship shadow slides slowly across the pavement
  if (shadowPlane) {
    shadowPlane.visible = S.id === 'manhattan';
    if (shadowPlane.visible) shadowPlane.position.x = S.shadowX;
  }
  // the lounge window shards: they burst out at the smash (f505) and fall
  for (let i = 0; i < shardMeshes.length; i++) {
    const sh = shardMeshes[i];
    sh.visible = S.id === 'lounge' && S.shardK > 0;
    if (sh.visible) {
      const b = sh.userData.base;
      const spread = (i % 3 - 1) * 0.5;
      sh.position.set(b.x + spread * S.shardK, b.y - 1.6 * S.shardK * S.shardK, b.z + 0.7 * S.shardK);
      sh.rotation.z = S.shardK * (i % 2 ? 1.2 : -1.2);
      sh.material.opacity = 0.9;
    }
  }
  // the crack lines at the impact point appear with the smash
  for (const cl of crackMeshes) cl.visible = S.id === 'lounge' && S.shardK > 0;
  // Späh's movie camera rides in his raised hands: it pushes forward into the
  // glass as swingK runs 0->1 (f480-505), then stays at the glass through the
  // smash. FIX ROUND: the old path ended 0.7 m above his raised hands, so the
  // camera floated detached in mid-air
  movieCam.visible = S.id === 'lounge';
  if (movieCam.visible) {
    const k = S.swingK;
    // ROUND 2 (s07): the old path ended at z -7.05 (0.45 m in front of Späh's
    // chest) with rotation.z -0.5 — the camera read as a tilted box floating
    // left of his head. Now it ends 0.2 m from his chest, at hand height, and
    // nearly level, so both raised hands read as gripping it at the glass
    // ROUND 3: it still read as floating left of his head — the camera sits
    // 0.2 m in front of his card, so in screen space it offsets from his
    // hands. It ends at his chest plane (z -6.6) now, overlapping his hands.
    // ROUND 4: that put the box over his forehead (a hat, not a camera) — his
    // head and the box share the same z, and the box is at face height. Now
    // it ends below his chin (y 3.45) and 0.15 m in front of his chest
    // (z -6.45), so it reads as held at chest level under his raised hands
    movieCam.position.set(lerp(-60.8, -60.3, k), lerp(3.5, 3.45, k), lerp(-6.3, -6.45, k));
    movieCam.rotation.z = -k * 0.12;
  }
  // the Presto disc spins
  if (discGroup) discGroup.rotation.y = S.discSpin;
  // the mooring mast's windsock flutters
  if (windsock) windsock.rotation.z = -Math.PI / 2 - 0.4 + S.sockK * 0.15;
  // the field trees sway (a slow breeze)
  for (let i = 0; i < canopyGroups.length; i++) canopyGroups[i].rotation.z = S.swayK * 0.03;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a
  // still image. Dusk clouds are warm, day clouds white, night clouds dark.
  const outdoor = S.id !== 'pruss' && S.id !== 'lounge';
  const night = S.id === 'skeleton';
  for (const [ci, c] of clouds.entries()) {
    // only the true drifting clouds are driven here; billboards, glows, flames
    // and smoke are scene-level too but are handled above
    if (!c.userData.isCloud) continue;
    // ROUND 2 (s10): the LOW clouds drifted ±100 m and were out of the presto
    // frame at the still — they hold their station over the field, with a
    // slightly darker warm tint so they read against the peach dusk sky
    if (c.userData.lowCloud) {
      c.position.x = c.userData.baseX;
      c.visible = outdoor;
      c.material.opacity = night ? 0.5 : 0.75;
      c.material.color.set(night ? '#3a3a4a' : '#e0c0a8');
      continue;
    }
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    c.material.opacity = night ? 0.5 : 0.6;
    c.material.color.set(night ? '#3a3a4a' : S.light === 'day' ? '#ffffff' : '#ffd0a0');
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
