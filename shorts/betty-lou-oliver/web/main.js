import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, CRASH_F, FALL_F, SNAP_F, FLASH_F, smooth, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';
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
      float streak = smoothstep(.72, .78, noise(vW.xz*vec2(.8,.09) + vec2(0., -t*.6)));
      c = mix(c, glint, streak*.75);
      gl_FragColor = vec4(c,1.);
      #include <fog_fragment>
    }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = 0;
water.userData.nd = waterNd; water.receiveShadow = false; scene.add(water);

// ---------- materials for this short ----------
const towerMat = texM(P.towerFace(51), 1, 1);
const shaftMat = texM(P.shaftWall(53), 2, 2);
const limestoneMat = texM(P.stone(51, 40, 10, 78), 2, 2);
const brickMat = texM(P.brickWall(41), 2, 2);
const woodFloorMat = texM(P.planks(1), 4, 2);
const plasterMat = texM(P.plaster(8), 1, 1);
const plasterGreenMat = texM(P.plaster(52, 140), 1, 1);
const stoneFloorMat = texM(P.stone(), 3, 3), plasterFloorMat = texM(P.plaster(), 3, 3);
const concreteMat = texM(P.stone(4, 36, 8, 55), 2, 2);
const tileFloorMat = texM(P.stone(51, 40, 10, 80), 4, 2);
const grassMat = texM(P.grass(), 6, 6), dirtMat = texM(P.dirt(), 4, 4);
const brassMat = toon({ color: '#b08a4a' });
const brassDarkMat = toon({ color: '#7a5a2a' });
const steelDarkMat = toon({ color: '#3d4148' });
const ironMat = toon({ color: '#5c5a57' });
const cableMat = toon({ color: '#9a9ea6' }); // silver cables: must read against the dark shaft wall
const darkWoodMat = toon({ color: '#4a3524' });

// ---------- DEMO-STANDARD TERRAIN (YWS rebuild pattern) ----------
// One big land plane at y=1.98 so every station sits on real land, plus a ring of hills on the
// horizon so the ground plane's far edge never shows as a black ink line against the sky.
// NOTE (round A): the disc() ground pads from the beer-flood pattern are GONE — each station
// builds its own explicit floor, and the discs' tops sat ABOVE those floors (y=2.0 vs 2.01),
// painting giant stone slabs across the hospital corridor and basement floors.
{
  const gShape = new THREE.Shape();
  gShape.moveTo(-800, -800); gShape.lineTo(800, -800); gShape.lineTo(800, 800); gShape.lineTo(-800, 800); gShape.closePath();
  const gGeo = new THREE.ShapeGeometry(gShape, 24);
  const uv = gGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.05, uv.getY(i) * 0.05);
  const gTex = P.tex(P.grass(6), 1, 1);
  const ground = new THREE.Mesh(gGeo, toon({ map: gTex }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 1.98; ground.receiveShadow = true; scene.add(ground);
  const rt = P.rng(44);
  for (let i = 0; i < 16; i++) { const a = rt() * Math.PI * 2, d = 240 + rt() * 180; const h = add(new THREE.SphereGeometry(30 + rt() * 40, 20, 10), i % 2 ? M.hill : M.hillFar, Math.cos(a) * d, -12, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.4 + rt() * 0.25; }
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2 + 0.07; const d = 195 + (i % 3) * 22; const r = 48 + (i % 4) * 9; const h = add(new THREE.SphereGeometry(r, 16, 10), i % 2 ? M.hill : M.hillFar, Math.cos(a) * d, -14, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.6 + (i % 3) * 0.12; }
  for (let i = 0; i < 12; i++) { const a = rt() * Math.PI * 2, d = 480 + rt() * 180, hh = 120 + rt() * 120, rr = 110 + rt() * 70; const g = new THREE.Group(); g.position.set(Math.cos(a) * d, -5, Math.sin(a) * d); world.add(g); add(new THREE.ConeGeometry(rr, hh, 7), M.mount, 0, hh / 2, 0, g, { cast: false }); add(new THREE.ConeGeometry(rr * 0.3, hh * 0.3, 7), M.snow, 0, hh * 0.86, 0, g, { cast: false }); }
  const cypress = (x, z, h = 7) => { const g = new THREE.Group(); g.position.set(x, DECK, z); world.add(g); add(new THREE.CylinderGeometry(0.15, 0.2, 1, 6), M.trunk, 0, 0.5, 0, g); const c = add(new THREE.SphereGeometry(1, 10, 10), M.cypress, 0, 0.9 + h / 2, 0, g); c.scale.set(0.95, h / 2, 0.95); return g; };
  for (let i = 0; i < 10; i++) { const a = rt() * Math.PI * 2, d = 120 + rt() * 60; cypress(Math.cos(a) * d, Math.sin(a) * d, 6 + rt() * 4); }
}

// clouds: painted billboards far away (no fog, no ink) — also the list billboards join so they face the camera
const clouds = [];
{ const r = P.rng(90);
  for (let i = 0; i < 14; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, fog: false, depthWrite: false }));
    const a = r() * Math.PI * 2, d = 650 + r() * 250; m.position.set(Math.cos(a) * d, 120 + r() * 160, Math.sin(a) * d); m.scale.setScalar(160 + r() * 140);
    m.userData.baseX = m.position.x;
    m.userData.ndSkip = true; m.userData.isCloud = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  } }

// billboards that always face the camera — pushed into `clouds` so renderFrame turns them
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
// diegetic text plaques (3 total, max 1 per frame): shot 1, shot 7, shot 11.
const datePlaque = billboard(textPlaque('SAT 28 JULY 1945'), 6, 1.5, 0, 4.5, 5);
const storiesPlaque = billboard(textPlaque('75 STORIES'), 2.4, 0.45, -60.5, 12.5, 21.5);
// round D: the record plaque was a billboard at (0,8,-5) — the tower's west corner ink edge
// (drawn in the ND pass, where billboards are invisible) crossed straight through "EL",
// hiding a slice of the text. Now it is a FLAT PLANE flush on the tower base's south face
// (z=-25), 10 m wide so it stays legible from the dawn camera ~71 m away, fully inside the
// 16 m face so no corner edge can cross any letter. NOT a billboard — it must not turn.
const recordPlaque = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.75),
  new THREE.MeshBasicMaterial({ map: P.tex(textPlaque('LONGEST ELEVATOR FALL SURVIVED', 1500, 256)), transparent: true, fog: true }));
recordPlaque.position.set(0, 8, -24.9); recordPlaque.userData.ndSkip = true; scene.add(recordPlaque);
for (const pl of [datePlaque, storiesPlaque, recordPlaque]) { pl.material.opacity = 0; pl.material.depthWrite = true; }

// ---------- Manhattan exterior: the Empire State Building (shots 1, 2, 11b) ----------
// Tower at (0,,-32): stepped limestone tower, 64 m tall in our scale. The north face (z=-25
// at the base, z=-27 at the mid section) is where the bomber hits at y=40.
const tower = new THREE.Group(); tower.position.set(0, 0, -32); world.add(tower);
add(box(16, 18, 14), towerMat, 0, 11, 0, tower);          // base, y 2..20
add(box(12, 22, 10), towerMat, 0, 31, 0, tower);          // mid, y 20..42
add(box(9, 12, 8), towerMat, 0, 48, 0, tower);            // upper, y 42..54
add(box(6, 6, 5), towerMat, 0, 57, 0, tower);             // crown, y 54..60
{ const sp = add(new THREE.ConeGeometry(2.2, 6, 6), toon({ color: '#8a8a90' }), 0, 63, 0, tower); sp.rotation.y = Math.PI / 4; }
// entrance canopy + a few lit ground-floor windows on the south face
add(tbox(4, 0.4, 2, 1), brassDarkMat, 0, 4.2, 7.4, tower);
for (const wx of [-5, -2.5, 2.5, 5]) add(tbox(1.4, 2, 0.15, 1), toon({ color: '#e8c878' }), wx, 3.2, 7.05, tower, { cast: false });
// the jagged crash hole: a torn black opening on the mid section's north face (z=-27 face),
// scaled in by S.crash after the impact
const holeTex = P.tex(P.crashHole(54)); holeTex.wrapS = holeTex.wrapT = THREE.ClampToEdgeWrapping;
const crashHoleMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, fog: true }));
crashHoleMesh.position.set(0, 40, -26.9); crashHoleMesh.userData.ndSkip = true; crashHoleMesh.visible = false; scene.add(crashHoleMesh);
// fire glow inside the hole (flickers in worldState)
const fireGlow = billboard(P.radial('255,140,40', 0.75), 4, 4, 0, 40, -26.5);
fireGlow.material.opacity = 0;
// debris that falls from the hole after the impact
const crashDebris = [];
for (let i = 0; i < 5; i++) {
  const d = add(new THREE.DodecahedronGeometry(0.25 + (i % 3) * 0.12, 0), toon({ color: '#3a3230' }), (i - 2) * 0.8, 40, -26.5, world, { cast: false });
  d.userData.v = [(i - 2) * 0.7, -1 - i * 0.4, -0.5 - i * 0.3];
  d.visible = false; crashDebris.push(d);
}
// the B-25 Mitchell: olive-drab twin-engine bomber, scale 0.6 (wingspan ~6.6 m)
const bomber = new THREE.Group(); scene.add(bomber);
const bomberProps = [];
{
  // round D: was olive #5a5a3a / #4a4a30 — in the crash close-up the bomber read as a pale
  // wireframe ghost against the fog-washed facade. Now darker grey-green, solid against fog.
  const olive = toon({ color: '#46523a' }), oliveDark = toon({ color: '#39402c' });
  const fus = add(new THREE.CylinderGeometry(0.55, 0.45, 5, 12), olive, 0, 0, 0, bomber); fus.rotation.x = Math.PI / 2;
  const nose = add(new THREE.ConeGeometry(0.55, 1.2, 12), oliveDark, 0, 0, 3.1, bomber); nose.rotation.x = Math.PI / 2;
  add(box(11, 0.15, 1.6), olive, 0, 0.1, 0.3, bomber); // wings
  add(box(3.5, 0.12, 1.0), olive, 0, 0.2, -2.4, bomber); // tailplane
  const fin = add(box(0.12, 1.6, 1.2), olive, 0, 0.8, -2.4, bomber); fin.rotation.x = 0.1;
  for (const s of [-1, 1]) {
    const eng = add(new THREE.CylinderGeometry(0.45, 0.45, 1.6, 10), oliveDark, s * 2.2, 0, 0.6, bomber); eng.rotation.x = Math.PI / 2;
    const prop = add(box(0.08, 2.2, 0.08), toon({ color: '#2a2a22' }), s * 2.2, 0, 1.5, bomber, { cast: false });
    prop.userData.spin = true; bomberProps.push(prop);
  }
  bomber.scale.setScalar(0.6);
}
// fog banks around the tower's top: big soft grey billboards so the crown reads as LOST IN FOG
const fogBanks = [];
{
  const r = P.rng(61);
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 21);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
    m.material.color.set('#b8bcc2');
    const a = (i / 6) * Math.PI * 2 + 0.4;
    m.position.set(Math.cos(a) * 14, 44 + (i % 3) * 7, -32 + Math.sin(a) * 12);
    m.scale.setScalar(26 + r() * 12);
    m.userData.baseX = m.position.x; m.userData.baseY = m.position.y;
    m.userData.ndSkip = true; m.userData.isFog = true; m.renderOrder = -1; scene.add(m); clouds.push(m); fogBanks.push(m);
  }
}
// neighbouring Manhattan towers (shorter, fog-faded) + the street below
for (const [tx, tz, tw, th] of [[-38, -55, 14, 30], [34, -58, 12, 26], [-30, -70, 16, 38], [42, -48, 10, 20], [18, -72, 14, 32]]) {
  add(tbox(tw, th, tw * 0.8, 2), limestoneMat, tx, 2 + th / 2, tz, world);
}
{
  // street plane runs north to the tower's feet (z -21..51) so the ground in front of the
  // tower reads as asphalt, not grass — round A showed a green strip under the tower base
  const street = new THREE.Mesh(new THREE.PlaneGeometry(90, 72), texM(P.dirt(7), 10, 3));
  street.rotation.x = -Math.PI / 2; street.position.set(0, 2.02, 15); street.receiveShadow = true; scene.add(street);
  // sidewalks + lamp posts along the street — kept OFF the camera's look axis
  // (the axis passes x~15 at z=40 and x~11 at z=20, so no lamp sits on it)
  for (const lx of [-16, -6, 4, 24]) {
    add(new THREE.CylinderGeometry(0.09, 0.12, 5, 8), ironMat, lx, 4.5, 40, world, { cast: false });
    add(new THREE.SphereGeometry(0.3, 10, 8), toon({ color: '#ffe8b0' }), lx, 7.1, 40, world, { cast: false });
  }
  for (const lx of [-12, -2, 16, 24]) {
    add(new THREE.CylinderGeometry(0.09, 0.12, 5, 8), ironMat, lx, 4.5, 20, world, { cast: false });
    add(new THREE.SphereGeometry(0.3, 10, 8), toon({ color: '#ffe8b0' }), lx, 7.1, 20, world, { cast: false });
  }
}
// 1940s cars: body + cabin + 4 wheels; one drives slowly along the street in shot 1
const cars = [];
const makeCar = (x, z, col, ry = 0) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); g.rotation.y = ry; world.add(g);
  add(tbox(4.2, 0.7, 1.8, 1), toon({ color: col }), 0, 0.55, 0, g);
  add(tbox(2.2, 0.6, 1.6, 1), toon({ color: col }), -0.2, 1.15, 0, g);
  add(tbox(2.0, 0.5, 1.5, 1), toon({ color: '#c8d8e8' }), -0.2, 1.12, 0, g, { cast: false }); // windows
  for (const [wx, wz] of [[-1.4, -0.9], [1.4, -0.9], [-1.4, 0.9], [1.4, 0.9]]) {
    const w = add(new THREE.CylinderGeometry(0.35, 0.35, 0.2, 12), toon({ color: '#1a1a1a' }), wx, 0.35, wz, g, { cast: false });
    w.rotation.x = Math.PI / 2;
  }
  return g;
};
makeCar(8, 36, '#3a4a5a'); makeCar(11, 28, '#5a3a2a', Math.PI);
const drivingCar = makeCar(-2, 32, '#2e4a3a', 0);
cars.push(drivingCar);

// ---------- 80th-floor hallway (shots 3, 4) ----------
// Room x 54..66, z -34..-26 (open to the south where the camera sits), ceiling at y=9.
{
  // round B: the floor only spanned z -34..-26, so the foreground under the camera (z -16)
  // was grass. Now it runs south to z=-14, under the camera.
  add(tbox(12, 0.1, 20, 2), woodFloorMat, 60, 1.96, -24, world, { cast: false });
  add(tbox(12, 7, 0.4, 2), plasterMat, 60, 5.5, -34, world);          // north wall
  add(tbox(0.4, 7, 8, 2), plasterMat, 54, 5.5, -30, world);          // west wall
  add(tbox(0.4, 7, 8, 2), plasterMat, 66, 5.5, -30, world);          // east wall
  add(tbox(12, 0.15, 8, 2), M.plank, 60, 9, -30, world, { cast: false }); // ceiling
  for (const bz of [-28, -32]) add(tbox(12, 0.3, 0.4, 1), M.beamDark, 60, 8.7, bz, world); // ceiling beams
  // two elevator doors on the north wall: car 1 (Betty's, OPEN) at x=57.5, car 2 (closed) at x=62.5
  for (const [dx, open] of [[57.5, true], [62.5, false]]) {
    add(tbox(2.0, 3.0, 0.2, 1), brassMat, dx, 3.5, -33.75, world); // door frame
    if (open) {
      add(tbox(1.6, 2.7, 0.1, 1), toon({ color: '#241a12' }), dx, 3.35, -33.85, world, { cast: false }); // dark car interior
      for (const s of [-1, 1]) add(tbox(0.35, 2.6, 0.12, 1), brassMat, dx + s * 0.75, 3.3, -33.7, world); // slid-open door panels
      add(tbox(1.6, 0.08, 0.5, 1), brassMat, dx, 2.05, -33.6, world); // car threshold
    } else {
      add(tbox(1.6, 2.7, 0.12, 1), brassDarkMat, dx, 3.35, -33.8, world); // closed brass doors
      add(tbox(0.06, 2.7, 0.06, 1), ironMat, dx, 3.35, -33.72, world, { cast: false }); // centre seam
    }
  }
  // wall clock (reuses the kit's clockFace painter) + brass directory board
  const clockTex = P.tex(P.clockFace(24));
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), new THREE.MeshBasicMaterial({ map: clockTex, fog: true }));
  clock.position.set(60, 6.6, -33.75); clock.userData.ndSkip = true; scene.add(clock);
  add(tbox(1.3, 1.7, 0.08, 1), darkWoodMat, 64.2, 4.6, -33.75, world);
  add(tbox(1.1, 1.5, 0.06, 1), toon({ color: '#f2ead8' }), 64.2, 4.6, -33.7, world, { cast: false }); // directory sheet
  // bench + potted plant + ceiling lights
  add(tbox(2.2, 0.15, 0.7, 1), M.plank, 63.5, 2.6, -28.3, world);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.1, 0.6, 0.1, 1), M.beam, 63.5 + sx, 2.3, -28.3 + sz * 0.25, world);
  add(new THREE.CylinderGeometry(0.4, 0.3, 0.6, 12), toon({ color: '#8a4a2a' }), 55, 2.3, -27.2, world);
  for (let i = 0; i < 3; i++) { const s = add(new THREE.SphereGeometry(0.45, 8, 8), toon({ color: '#4a7a2e' }), 55 + (i - 1) * 0.3, 3.0 + (i % 2) * 0.25, -27.2, world, { cast: false }); s.scale.y = 1.4; }
  for (const lx of [57, 63]) {
    add(new THREE.SphereGeometry(0.22, 10, 8), toon({ color: '#ffe8b0' }), lx, 8.5, -30, world, { cast: false });
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), ironMat, lx, 8.8, -30, world, { cast: false });
  }
}
// plaster debris that appears when Betty is thrown + a ceiling tile that drops
const throwDebris = new THREE.Group(); throwDebris.position.set(59, DECK, -31); throwDebris.visible = false; world.add(throwDebris);
for (let i = 0; i < 8; i++) { const r = 0.12 + (i % 3) * 0.08; const rb = add(new THREE.DodecahedronGeometry(r, 0), toon({ color: '#c8bfa8' }), (i - 4) * 0.5, 0.15, ((i * 1.7) % 3) - 1.5, throwDebris, { cast: false }); rb.rotation.set(i, i * 0.7, 0); }
const fallingTile = add(tbox(1.2, 0.08, 1.2, 1), plasterMat, 59, 8.5, -31, world, { cast: false });
fallingTile.visible = false;
// thought bubble ring for shot 4 (Oscar's card is an FX card in story.js)
const bubbleRing = billboard(P.dreamBubble(38), 1.5, 1.5, 60.35, 4.55, -30.9);
bubbleRing.material.opacity = 0;

// ---------- Elevator lobby + car interior (shots 5, 8) ----------
// Lobby x 55..65, z 14..26 (open to the south where the camera sits). Car at (60,2,20),
// 3.2 wide x 3 deep x 3.4 high, brass + wood, open front to the south.
{
  // round B: floor extended south to z=32, under the camera (was z 14..26, camera at z=31)
  // round D: camera pulled back to z=33.5 (rescuers fix) — floor extended to z=34 as insurance
  add(tbox(10, 0.1, 20, 2), woodFloorMat, 60, 1.96, 24, world, { cast: false });
  add(tbox(10, 7, 0.4, 2), plasterMat, 60, 5.5, 14, world);           // north wall
  add(tbox(0.4, 7, 12, 2), plasterMat, 55, 5.5, 20, world);          // west wall
  add(tbox(0.4, 7, 12, 2), plasterMat, 65, 5.5, 20, world);          // east wall
  add(tbox(10, 0.15, 12, 2), M.plank, 60, 9, 20, world, { cast: false }); // ceiling
  for (const bz of [17, 23]) add(tbox(10, 0.3, 0.4, 1), M.beamDark, 60, 8.7, bz, world);
  // a second, closed car door on the north wall + a bench + a wall sconce
  add(tbox(2.0, 3.0, 0.2, 1), brassMat, 56, 3.5, 14.25, world);
  add(tbox(1.6, 2.7, 0.12, 1), brassDarkMat, 56, 3.35, 14.3, world);
  add(tbox(2.2, 0.15, 0.7, 1), M.plank, 64, 2.6, 24.5, world);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.1, 0.6, 0.1, 1), M.beam, 64 + sx, 2.3, 24.5 + sz * 0.25, world);
  add(new THREE.SphereGeometry(0.2, 10, 8), toon({ color: '#ffe8b0' }), 60, 6, 14.3, world, { cast: false });
}
// the car: brass walls, wood floor, ceiling; front (south, z=21.5) open
const carGroup = new THREE.Group(); carGroup.position.set(60, DECK, 20); world.add(carGroup);
{
  add(tbox(3.2, 0.1, 3, 1), M.plank, 0, 0.05, 0, carGroup, { cast: false }); // floor
  add(tbox(3.2, 3.4, 0.15, 1), brassMat, 0, 1.7, -1.5, carGroup);            // back wall
  add(tbox(0.15, 3.4, 3, 1), brassMat, -1.6, 1.7, 0, carGroup);              // west wall
  add(tbox(0.15, 3.4, 3, 1), brassMat, 1.6, 1.7, 0, carGroup);               // east wall
  add(tbox(3.2, 0.15, 3, 1), brassDarkMat, 0, 3.45, 0, carGroup, { cast: false }); // ceiling
  // door frame around the open front + two open door panels slid to the sides
  add(tbox(3.4, 0.25, 0.2, 1), brassMat, 0, 3.35, 1.55, carGroup);
  for (const s of [-1, 1]) add(tbox(0.25, 3.2, 0.2, 1), brassMat, s * 1.65, 1.7, 1.55, carGroup);
  for (const s of [-1, 1]) add(tbox(0.5, 2.9, 0.1, 1), brassDarkMat, s * 1.95, 1.55, 1.4, carGroup);
  // brass floor rail Betty grips in shot 8 — round B: it sat at (60,2.6,19.1), BEHIND Betty
  // from the camera, so her grip never read. Now at her feet in front of her (60,2.35,20.5),
  // between her and the camera, and her arms reach for it (see story.js carin).
  const rail = add(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8), brassMat, 0, 0.35, 0.5, carGroup, { cast: false });
  rail.rotation.z = Math.PI / 2;
  add(new THREE.SphereGeometry(0.18, 10, 8), toon({ color: '#ffe8b0' }), 0, 3.2, 0, carGroup, { cast: false });
}
// floor-indicator dial above the car door (cream disc + needle pointing at 80)
const dialNeedle = new THREE.Group(); dialNeedle.position.set(60, 5.9, 21.6); scene.add(dialNeedle);
{
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), new THREE.MeshBasicMaterial({ color: '#f2ead8', fog: true }));
  dial.userData.ndSkip = true; dialNeedle.add(dial);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.38, 0.02), new THREE.MeshBasicMaterial({ color: '#b8282b', fog: true }));
  needle.position.y = 0.15; needle.userData.ndSkip = true; dialNeedle.add(needle);
}

// ---------- Shaft, cables close-up (shot 6) ----------
// Shaft x -62..-58, z -32..-28 (open to the south where the camera sits), y 2..14.
{
  add(tbox(4, 0.1, 4, 2), concreteMat, -60, 1.96, -30, world, { cast: false });
  add(tbox(4, 12, 0.4, 2), shaftMat, -60, 8, -32, world);             // north wall
  add(tbox(0.4, 12, 4, 2), shaftMat, -62, 8, -30, world);            // west wall
  add(tbox(0.4, 12, 4, 2), shaftMat, -58, 8, -30, world);            // east wall
  add(tbox(4, 0.15, 4, 2), steelDarkMat, -60, 14, -30, world, { cast: false }); // ceiling
  // guide rails on the north wall
  for (const rx of [-61, -59]) add(tbox(0.18, 12, 0.18, 1), ironMat, rx, 8, -31.7, world, { cast: false });
}
// six cables: top segment (fixed) + bottom segment (falls after the snap). Cut point y=8.
const cableTops = [], cableBots = [], cableStrands = [];
for (let i = 0; i < 6; i++) {
  const cx = -61.5 + i * 0.6, cz = -30 + (i % 2) * 0.4 - 0.2;
  // round A: r=0.07 dark-iron cables were invisible against the shaft wall at 9 m.
  // Now r=0.15 silver, so they read as six separate cables.
  const top = add(new THREE.CylinderGeometry(0.15, 0.15, 5, 8), cableMat, cx, 10.5, cz, world, { cast: false });
  cableTops.push(top);
  const bot = add(new THREE.CylinderGeometry(0.15, 0.15, 5, 8), cableMat, cx, 5.5, cz, world, { cast: false });
  bot.userData.v = [(i % 3 - 1) * 0.4, -1 - i * 0.15, (i % 2 ? 0.3 : -0.3)];
  cableBots.push(bot);
  // fray strands at the cut point: splay outward as fray goes 0 -> 1
  const strands = new THREE.Group(); strands.position.set(cx, 8, cz); world.add(strands);
  for (let k = 0; k < 3; k++) {
    const s = add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), toon({ color: '#8a8a80' }), 0, -0.3, 0, strands, { cast: false });
    s.rotation.z = 0.5 + k * 0.5; s.rotation.x = (k - 1) * 0.4;
    s.visible = false;
  }
  cableStrands.push(strands);
}
// work lamp in the shaft (flickers in worldState) — round A: the 5x4 glow billboard
// dominated the cables shot as a giant white blob; now 3x2.5 and dimmer
const shaftLamp = add(new THREE.SphereGeometry(0.25, 10, 8), toon({ color: '#ffe8b0' }), -61.6, 9, -29, world, { cast: false });
const shaftGlow = billboard(P.radial('255,220,150', 0.5), 3, 2.5, -61, 8, -29);
shaftGlow.material.opacity = 0;

// ---------- Fall shaft (shot 7) ----------
// Shaft x -62.5..-57.5, z 17..23 (open to the south where the camera sits), y 2..18.
// The car is a 3D box that drops 10 m; the numbered floor strip scrolls past it.
{
  // round B: floor extended south to z=28, under the camera's low end (was z 17..23)
  add(tbox(5, 0.1, 11, 2), concreteMat, -60, 1.96, 22.5, world, { cast: false });
  add(tbox(5, 16, 0.4, 2), shaftMat, -60, 10, 17, world);             // north wall
  add(tbox(0.4, 16, 6, 2), shaftMat, -62.5, 10, 20, world);          // west wall
  add(tbox(0.4, 16, 6, 2), shaftMat, -57.5, 10, 20, world);          // east wall
  add(tbox(5, 0.15, 6, 2), steelDarkMat, -60, 18, 20, world, { cast: false }); // ceiling
  for (const rx of [-61.5, -58.5]) add(tbox(0.18, 16, 0.18, 1), ironMat, rx, 10, 17.3, world, { cast: false }); // guide rails
}
// numbered floor strip on the north wall (scrolls with the fall via texture offset).
// Round A: 2.4 m wide, it filled a third of the frame. Now 1.6 m, tucked to the west side.
const floorTex = P.tex(P.floorStrip(52), 1, 1); floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
const floorStripMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 14), new THREE.MeshBasicMaterial({ map: floorTex, fog: true }));
floorStripMesh.position.set(-61.8, 9, 17.25); floorStripMesh.userData.ndSkip = true; scene.add(floorStripMesh);
// the falling car: brass box with a door outline, drops from y=14 to y=4
const fallCar = new THREE.Group(); fallCar.position.set(-60, 14, 20); scene.add(fallCar);
{
  add(tbox(2.4, 2.6, 2.4, 1), brassMat, 0, 0, 0, fallCar);
  add(tbox(2.5, 0.2, 2.5, 1), brassDarkMat, 0, 1.35, 0, fallCar); // roof
  add(tbox(1.4, 2.2, 0.08, 1), brassDarkMat, 0, -0.1, 1.22, fallCar); // door outline (south face)
  // round D: the car read as a featureless brown box. Door furniture on the south face,
  // all proud of the door panel so they read in the dark shaft: a vertical centre seam,
  // a horizontal transom seam, and a narrow dark window slit near the top of the door
  // (above the "75 STORIES" plaque's height, so the plaque is never covered), plus
  // vertical panel seams on the car body either side of the door.
  const seamMat = toon({ color: '#2a2622' }), glassMat = toon({ color: '#1c2028' });
  add(tbox(0.05, 2.0, 0.05, 1), seamMat, 0, -0.1, 1.27, fallCar, { cast: false }); // centre seam
  add(tbox(1.4, 0.05, 0.05, 1), seamMat, 0, 0.55, 1.27, fallCar, { cast: false }); // transom seam
  add(tbox(0.9, 0.28, 0.05, 1), glassMat, 0, 0.85, 1.27, fallCar, { cast: false }); // window slit
  add(tbox(0.9, 0.04, 0.04, 1), brassMat, 0, 1.02, 1.27, fallCar, { cast: false }); // slit frame, top
  add(tbox(0.9, 0.04, 0.04, 1), brassMat, 0, 0.68, 1.27, fallCar, { cast: false }); // slit frame, bottom
  for (const s of [-1, 1]) add(tbox(0.04, 2.6, 0.04, 1), seamMat, s * 0.95, 0, 1.21, fallCar, { cast: false }); // body panel seams
  add(tbox(2.5, 0.15, 2.5, 1), darkWoodMat, 0, -1.35, 0, fallCar); // floor
}
// coiled cables piled on the shaft floor below (the car lands just above them)
const fallCoil = new THREE.Group(); fallCoil.position.set(-60, 2.6, 20); scene.add(fallCoil);
for (let i = 0; i < 3; i++) {
  const ring = add(new THREE.TorusGeometry(0.9 - i * 0.18, 0.11, 8, 24), ironMat, 0, i * 0.22, 0, fallCoil, { cast: false });
  ring.rotation.x = Math.PI / 2; ring.rotation.z = i * 0.5;
}

// ---------- Shaft cross-section (shot 9) ----------
// Dollhouse shaft at (0,2,60), open to the south (camera at z=74): back wall + two side walls,
// the car near the bottom, air swirls under it, the cable coil on the floor.
{
  // round B: floor extended south to z=70, under the camera (was z 58..62, camera at z=76)
  add(tbox(7, 0.2, 12, 2), concreteMat, 0, 2.1, 64, world, { cast: false }); // floor
  add(tbox(7, 14, 0.4, 2), shaftMat, 0, 9, 58, world);          // back wall
  add(tbox(0.4, 14, 4, 2), shaftMat, -3.5, 9, 60, world);      // west wall
  add(tbox(0.4, 14, 4, 2), shaftMat, 3.5, 9, 60, world);       // east wall
  // floor-number strip on the back wall's west side — round A: 1.6 m wide, it dominated
  // the left third of the frame. Now 1.0 m, tight against the west wall.
  const xsTex = P.tex(P.floorStrip(52), 1, 1); xsTex.wrapS = xsTex.wrapT = THREE.RepeatWrapping;
  const xsStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 14), new THREE.MeshBasicMaterial({ map: xsTex, fog: true }));
  xsStrip.position.set(-3.0, 9, 58.25); xsStrip.userData.ndSkip = true; scene.add(xsStrip);
  // a work lamp glow at the bottom of the shaft
  const xg = billboard(P.radial('255,220,150', 0.45), 5, 4, 0, 3.5, 60);
  xg.material.opacity = 0.7;
}
// the car in the cross-section, near the bottom, slightly tilted, roof dented
const xsCar = new THREE.Group(); xsCar.position.set(0.3, 4.6, 60); scene.add(xsCar);
{
  add(tbox(2.4, 2.4, 2.2, 1), brassMat, 0, 0, 0, xsCar);
  const roof = add(tbox(2.2, 0.15, 2.0, 1), brassDarkMat, 0, 1.25, 0, xsCar); roof.rotation.z = 0.18; // dented roof
  add(tbox(1.3, 2.0, 0.08, 1), brassDarkMat, 0, -0.1, 1.12, xsCar); // door (south face)
}
// air cushion swirls under the car: pale spiral billboards, pulsing with S.swirl.
// Round A: they sat at z=60.2, INSIDE the car box (z 58.9..61.1) — invisible. Now in front
// of the car (z=61.3) and below it (y=2.8), so they read as the cushion under the car.
const swirls = [];
for (let i = 0; i < 3; i++) {
  // round B: bigger + brighter (they were too faint to read as a cushion)
  const s = billboard(P.radial('225,235,245', 0.6), 2.2 + i * 0.4, 1.5 + i * 0.3, -1 + i, 2.8 + (i % 2) * 0.4, 61.3);
  s.material.opacity = 0; swirls.push(s);
}
// cable coil on the cross-section shaft floor
const xsCoil = new THREE.Group(); xsCoil.position.set(0.3, 2.5, 60); scene.add(xsCoil);
for (let i = 0; i < 4; i++) {
  const ring = add(new THREE.TorusGeometry(0.85 - i * 0.15, 0.1, 8, 24), ironMat, 0, i * 0.2, 0, xsCoil, { cast: false });
  ring.rotation.x = Math.PI / 2; ring.rotation.z = i * 0.7;
}

// ---------- Basement (shot 10) ----------
// Room x -6..6, z -65..-55 (open to the south where the camera sits), ceiling at y=8.
{
  // round B: floor extended south to z=-48, under the camera (was z -65..-55, camera at z=-50)
  add(tbox(12, 0.1, 17, 2), concreteMat, 0, 1.96, -56.5, world, { cast: false });
  add(tbox(12, 6, 0.4, 2), concreteMat, 0, 5, -65, world);          // north wall
  add(tbox(0.4, 6, 10, 2), concreteMat, -6, 5, -60, world);         // west wall
  add(tbox(0.4, 6, 10, 2), concreteMat, 6, 5, -60, world);          // east wall
  add(tbox(12, 0.15, 10, 2), steelDarkMat, 0, 8, -60, world, { cast: false }); // ceiling
  for (const pz of [-58, -62]) for (const px of [-4, 4]) add(tbox(0.7, 6, 0.7, 1), concreteMat, px, 5, pz, world); // pillars
  // pipes along the ceiling
  for (let i = 0; i < 3; i++) {
    const p = add(new THREE.CylinderGeometry(0.12, 0.12, 12, 8), ironMat, 0, 7.6 - i * 0.3, -58.5 - i * 0.5, world, { cast: false });
    p.rotation.z = Math.PI / 2;
  }
  // rubble + debris around the car
  for (let i = 0; i < 10; i++) { const r = 0.2 + (i % 4) * 0.12; const rb = add(new THREE.DodecahedronGeometry(r, 0), toon({ color: '#7a6a58' }), (i - 5) * 0.8, 2.15, -60 + ((i * 1.3) % 5) - 2.5, world, { cast: false }); rb.rotation.set(i, i * 0.7, 0); }
  add(tbox(2.0, 0.25, 0.6, 1), M.beam, -2.5, 2.2, -58, world); // fallen beam
}
// the mangled car: squashed brass box, tilted, dented roof panel that peels back as S.cut goes 0 -> 1
const mangledCar = new THREE.Group(); mangledCar.position.set(0, 2, -60); mangledCar.rotation.z = 0.1; world.add(mangledCar);
{
  const body = add(tbox(2.4, 1.6, 2.4, 1), brassDarkMat, 0, 0.8, 0, mangledCar);
  body.scale.y = 0.75;
  add(tbox(1.4, 2.0, 0.08, 1), toon({ color: '#5a4020' }), 0, 0.8, 1.22, mangledCar); // bent door
}
const mangledRoof = add(tbox(2.2, 0.15, 2.0, 1), brassMat, 0, 3.55, -60, world);
mangledRoof.rotation.z = 0.25;
// work lamps on tripods flanking the car
for (const lx of [-3.5, 3.5]) {
  add(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), ironMat, lx, 3.1, -57, world, { cast: false });
  add(new THREE.SphereGeometry(0.28, 10, 8), toon({ color: '#ffe8b0' }), lx, 4.3, -57, world, { cast: false });
  const lg = billboard(P.radial('255,220,150', 0.4), 4, 3, lx, 4.2, -57.5);
  lg.material.opacity = 0.6;
}

// ---------- Hospital corridor (shot 11a) ----------
// Corridor along x, x 54..68, z 57..63 (open to the south where the camera sits), ceiling y=7.
// North wall has big windows (daylight) and doors; Betty walks east toward the window.
{
  // round B: floor extended south to z=70, under the camera (was z 57..63, camera at z=68)
  add(tbox(14, 0.1, 13, 2), tileFloorMat, 61, 1.96, 63.5, world, { cast: false });
  add(tbox(14, 5, 0.4, 2), plasterGreenMat, 61, 4.5, 57, world);   // north wall
  add(tbox(0.4, 5, 6, 2), plasterGreenMat, 54, 4.5, 60, world);   // west wall
  add(tbox(0.4, 5, 6, 2), plasterGreenMat, 68, 4.5, 60, world);   // east wall
  add(tbox(14, 0.15, 6, 2), plasterMat, 61, 7, 60, world, { cast: false }); // ceiling
  // three big windows in the north wall (bright daylight) + two doors
  for (const wx of [56.5, 61, 65.5]) {
    add(tbox(2.2, 2.4, 0.12, 1), toon({ color: '#d8e8f2' }), wx, 4.2, 57.25, world, { cast: false });
    add(tbox(0.1, 2.4, 0.06, 1), plasterGreenMat, wx, 4.2, 57.32, world);
    add(tbox(2.2, 0.1, 0.06, 1), plasterGreenMat, wx, 4.2, 57.32, world);
  }
  for (const dx of [58.8, 63.5]) {
    add(tbox(1.3, 2.8, 0.12, 1), darkWoodMat, dx, 3.4, 57.25, world);
    add(new THREE.SphereGeometry(0.07, 8, 6), brassMat, dx + 0.45, 3.4, 57.35, world, { cast: false });
  }
  // ceiling lights + bench + trolley + plant
  for (const lx of [57, 61, 65]) {
    add(new THREE.CylinderGeometry(0.3, 0.35, 0.15, 10), toon({ color: '#f2f2ee' }), lx, 6.9, 60, world, { cast: false });
    add(new THREE.SphereGeometry(0.2, 10, 8), toon({ color: '#fff4d0' }), lx, 6.75, 60, world, { cast: false });
  }
  add(tbox(2.0, 0.15, 0.6, 1), M.plank, 56.5, 2.6, 57.8, world);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.1, 0.6, 0.1, 1), M.beam, 56.5 + sx * 0.8, 2.3, 57.8 + sz * 0.2, world);
  add(tbox(1.2, 0.7, 0.7, 1), toon({ color: '#e8e8e8' }), 66.5, 2.4, 58.2, world); // trolley
  for (const [wx, wz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) {
    const w = add(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8), toon({ color: '#1a1a1a' }), 66.5 + wx, 2.1, 58.2 + wz, world, { cast: false });
    w.rotation.x = Math.PI / 2;
  }
  add(new THREE.CylinderGeometry(0.35, 0.28, 0.5, 10), toon({ color: '#8a4a2a' }), 67.2, 2.25, 62, world);
  for (let i = 0; i < 3; i++) { const s = add(new THREE.SphereGeometry(0.4, 8, 8), toon({ color: '#4a7a2e' }), 67.2 + (i - 1) * 0.25, 2.8 + (i % 2) * 0.2, 62, world, { cast: false }); s.scale.y = 1.4; }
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
    return e * (1. - smoothstep(60., 140., d)); // round 5b: was smoothstep(140.,520.,d)*.8 — the ground's depth gradient near the horizon (150m+) exceeded the depth-jump threshold across a broad band, painting a dark navy ink stripe down the street; the fade now reaches 1.0 by 140m. Nothing load-bearing sits beyond 60m (all shots' subjects are within ~45m); hills/trees/mountains are background and read fine without ink outlines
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
  // diegetic text: date plaque in shot 1, "75 STORIES" in shot 7, record plaque in shot 11b
  datePlaque.material.opacity = S.id === 'tower' ? 1 : 0;
  storiesPlaque.material.opacity = S.id === 'fall' ? 1 : 0;
  recordPlaque.material.opacity = (S.id === 'hospital' && f >= FLASH_F + 6) ? 1 : 0;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a still image
  for (const [ci, c] of clouds.entries()) {
    if (c.userData.isCloud) {
      c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    } else if (c.userData.isFog) {
      // fog banks around the tower top drift slowly and breathe — the fog is alive, not a still image
      // round D: in the crash close-up one bank sat on the sightline to the impact point, its
      // flat bottom edge cutting horizontally across the facade at the hole's height, and it
      // washed the bomber to a pale ghost. In the crash shot only, the banks rise 12 m and
      // fade to 30% — their edges clear the frame top, the facade and the bomber read clean.
      // (A hard cut separates the shots, so the jump is invisible.)
      const inCrash = S.id === 'crash';
      c.position.x = c.userData.baseX + Math.sin(f * 0.008 + ci * 1.7) * 3;
      c.position.y = c.userData.baseY + Math.sin(f * 0.012 + ci * 2.3) * 1.2 + (inCrash ? 12 : 0);
      c.material.opacity = (0.75 + 0.1 * Math.sin(f * 0.01 + ci)) * (inCrash ? 0.3 : 1);
    }
  }
  // the bomber: glides toward the tower in shot 1, meets the wall at f161, gone after f162.
  // In the crash close-up it travels the last stretch (10,40,-14) -> (0.5,40,-26.5) over f148-161.
  const inTower = S.id === 'tower', inCrash = S.id === 'crash';
  bomber.visible = (inTower || inCrash) && f < 162;
  if (bomber.visible) {
    let px, py, pz;
    if (inCrash) {
      const k = smooth(clamp((f - 148) / (CRASH_F - 148)));
      px = 10 - 9.5 * k; py = 40; pz = -14 - 12.5 * k;
    } else {
      const k = S.plane;
      px = 28 - 27.5 * k; py = 38 + 2 * k; pz = 10 - 36.5 * k;
    }
    bomber.position.set(px, py, pz);
    bomber.rotation.y = Math.atan2(-(px - 0), -(pz + 27)); // nose toward the tower face
    for (const pr of bomberProps) pr.rotation.z = f * 0.9; // propellers spin
  }
  // the crash hole opens on "hits" (f161); fire glows and flickers inside it; debris falls
  crashHoleMesh.visible = (inCrash || inTower) && S.crash > 0;
  if (crashHoleMesh.visible) {
    const s = 0.6 + 0.4 * S.crash;
    crashHoleMesh.scale.set(s, s, 1);
  }
  fireGlow.material.opacity = S.crash > 0 && (inCrash || inTower) ? 0.55 + 0.2 * Math.sin(f * 1.8) : 0;
  const bt = (f - CRASH_F) / 30; // seconds since the crash
  crashDebris.forEach((d) => {
    const on = (inCrash || inTower) && f >= CRASH_F && bt < 3;
    d.visible = on;
    if (on) {
      const v = d.userData.v;
      d.position.set((d.userData.x0 ?? (d.userData.x0 = (d.position.x))), 40 + v[1] * bt - 4.9 * bt * bt, -26.5 + v[2] * bt);
      d.rotation.x += 0.1; d.rotation.z += 0.07;
    }
  });
  // hallway: plaster debris appears when Betty is thrown; the ceiling tile drops
  throwDebris.visible = S.id === 'hallway' && S.throwK > 0.3;
  fallingTile.visible = S.id === 'hallway' && S.throwK > 0;
  if (fallingTile.visible) {
    fallingTile.position.y = 8.5 - S.throwK * 6.4;
    fallingTile.rotation.z = S.throwK * 0.4;
  }
  // thought bubble ring fades in with S.bubble (Oscar's card is an FX card in story.js)
  bubbleRing.material.opacity = S.id === 'face' ? S.bubble * 0.95 : 0;
  // the driving car creeps along the street in the tower shot only (x -2 -> 10 over the shot)
  drivingCar.visible = inTower;
  if (inTower) drivingCar.position.x = -2 + (f / 147) * 12;
  // floor-indicator dial needle: still in the lobby, spins wildly while the car falls
  dialNeedle.visible = S.id === 'rescuers' || S.id === 'carin';
  if (dialNeedle.visible) {
    const spinning = S.id === 'carin';
    dialNeedle.children[1].rotation.z = spinning ? -f * 0.6 : -2.2;
  }
  // the six cables: fray strands splay as S.fray goes 0 -> 1, then the bottoms SNAP f637
  // and fall with real gravity, slumping onto the shaft floor
  const inCables = S.id === 'cables';
  cableTops.forEach((t) => { t.visible = inCables; });
  cableBots.forEach((b, i) => {
    b.visible = inCables;
    if (!inCables) return;
    if (S.snap === 0) { b.position.y = 5.5; b.rotation.z = 0; return; }
    const t = (f - SNAP_F) / 30;
    const v = b.userData.v;
    b.position.y = Math.max(4.5, 5.5 + v[1] * t - 4.9 * t * t);
    b.position.x = -61.5 + i * 0.6 + v[0] * t;
    b.rotation.z = Math.min(0.5, t * 0.4) * (i % 2 ? 1 : -1);
  });
  cableStrands.forEach((st) => {
    st.visible = inCables && S.fray > 0.05 && S.snap === 0;
    if (st.visible) st.scale.setScalar(0.4 + S.fray * 0.8);
  });
  // shaft work lamp flickers (shot 6 only)
  shaftLamp.visible = inCables;
  shaftGlow.material.opacity = inCables ? 0.3 + 0.06 * Math.sin(f * 2.1) : 0;
  // the fall: the car drops 10 m with gravity ease; the floor strip scrolls past it;
  // the "75 STORIES" plaque is opacity-gated above
  const inFall = S.id === 'fall';
  fallCar.visible = inFall;
  if (inFall) {
    fallCar.position.y = 14 - S.fall * 10;
    fallCar.rotation.z = 0.02 * Math.sin(f * 0.8); // the car sways as it drops
    floorTex.offset.y = -S.fall * 0.71;
  }
  fallCoil.visible = inFall;
  floorStripMesh.visible = inFall;
  // cross-section: air swirls pulse under the car, the coil sits on the shaft floor
  const inX = S.id === 'xsect';
  swirls.forEach((s, i) => {
    s.material.opacity = inX ? S.swirl * (0.6 + 0.3 * Math.sin(f * 0.09 + i * 2.1)) : 0;
    if (inX) s.material.rotation = f * 0.01 * (i % 2 ? 1 : -1) + i;
  });
  xsCar.visible = inX; xsCoil.visible = inX;
  // basement: the mangled roof peels back as the rescuers cut (S.cut 0 -> 1)
  const inBase = S.id === 'basement';
  mangledCar.visible = inBase; mangledRoof.visible = inBase;
  if (inBase) mangledRoof.rotation.z = 0.25 + S.cut * 0.65;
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
