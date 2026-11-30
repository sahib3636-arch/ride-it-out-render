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
const wheatMat = texM(P.wheat(61), 40, 40);
const wheatMatNear = texM(P.wheat(61), 4, 4);
const redDirtMat = texM(P.redDirt(62), 6, 6);
const mudMat = texM(P.mud(63), 3, 3);
const flatBrownMat = toon({ color: '#8a6a3e' });
const canvasMat = texM(P.plaster(71, 45), 2, 2);
const canvasDarkMat = toon({ color: '#b8a888' });
const khakiMat = toon({ color: '#8a7a4a' });
const gunMetalMat = toon({ color: '#3d4148' });
const brassMat2 = toon({ color: '#b08a4a' });
const woodDarkMat = toon({ color: '#4a3524' });
const ironMat2 = toon({ color: '#5c5a57' });
const gumTrunkMat = toon({ color: '#8a7a68' });
const gumLeafMat = toon({ color: '#5a7a42' });
const gumLeaf2Mat = toon({ color: '#6a8a4a' });
const hillMat = toon({ color: '#a8a05a' });
const hillFarMat = toon({ color: '#b8b078' });
const farmhouseMat = texM(P.plaster(72, 30), 1, 1);
const roofRedMat = toon({ color: '#8a3a28' });
const mudWaterMat = toon({ color: '#6a6a4a' });
const paperMat = toon({ color: '#f2ead8' });
const lampGlowMat2 = toon({ color: '#ffe8b0' });

// ---------- TERRAIN: wheat country ----------
// One continuous golden wheat ground plane at y=1.98 under everything. Stations build
// their own floors on top (floors at y=1.96, tops at 2.01, same as the kit's interiors).
{
  const gGeo = new THREE.PlaneGeometry(1600, 1600);
  const ground = new THREE.Mesh(gGeo, wheatMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = 1.98; ground.receiveShadow = true; scene.add(ground);
}
// flattened brown patches where the emus trampled the wheat (shot 2)
const flatPatches = [];
for (const [px, pz, pr] of [[-4, -4, 2.5], [3, -6, 3], [6, 2, 2], [-7, 4, 2.2], [0, -9, 2.8]]) {
  const p = new THREE.Mesh(new THREE.CircleGeometry(pr, 20), flatBrownMat);
  p.rotation.x = -Math.PI / 2; p.position.set(px, 2.0, pz); p.scale.y = 0.7; p.receiveShadow = true; scene.add(p); flatPatches.push(p);
}
// wheat stalks: thin gold boxes in clusters near the action (sway in worldState)
const wheatTufts = [];
{
  const r = P.rng(71);
  for (let i = 0; i < 60; i++) {
    const x = -13 + r() * 26, z = -13 + r() * 22;
    if (x > 1.0 && x < 3.0 && z > -20 && z < 0) continue; // keep the north-south dirt road clear
    if (Math.hypot(x, z) < 2.5) continue; // keep the gun/emu clearing open
    const h = 0.7 + r() * 0.4;
    const st = add(new THREE.ConeGeometry(0.28, h, 7), i % 2 ? toon({ color: '#d4af55' }) : toon({ color: '#c9a24a' }), x, 2 + h / 2, z, world, { cast: false });
    st.userData.baseRot = (r() - 0.5) * 0.15; st.userData.ph = r() * 6.28;
    wheatTufts.push(st);
  }
}
// red-dirt road through the wheat field, running north-south at x=2
// (dusk shot: the truck drives away along it, shrinking into the distance)
add(tbox(2.0, 0.06, 20, 6), redDirtMat, 2, 2.0, -10, world, { cast: false }); // round D: ends at z=0, no longer under the camera
// distant low hills + gum trees + a farmhouse, so the horizon is never empty
for (const [hx, hz, hr] of [[-120, -140, 55], [80, -160, 70], [150, 60, 60], [-140, 80, 65]]) {
  const h = add(new THREE.SphereGeometry(hr, 16, 12), hr > 60 ? hillFarMat : hillMat, hx, 8 - hr * 0.32, hz, world, { cast: false }); // tops at y=8 (round A: they were buried)
  h.scale.y = 0.32;
}
const gumTree = (x, z, s = 1) => {
  const g = new THREE.Group(); g.position.set(x, 2, z); g.scale.setScalar(s); world.add(g);
  add(new THREE.CylinderGeometry(0.18, 0.3, 3.2, 8), gumTrunkMat, 0, 1.6, 0, g);
  add(new THREE.SphereGeometry(1.6, 10, 8), gumLeafMat, 0, 3.8, 0, g, { cast: false });
  add(new THREE.SphereGeometry(1.1, 10, 8), gumLeaf2Mat, 1.2, 3.2, 0.5, g, { cast: false });
  add(new THREE.SphereGeometry(1.0, 10, 8), gumLeafMat, -1.1, 3.3, -0.4, g, { cast: false });
  return g;
};
gumTree(-18, -12, 1.2); gumTree(14, -18, 1.0); gumTree(-8, 14, 0.9); gumTree(22, 8, 1.1); gumTree(-30, 5, 1.3); gumTree(30, -6, 0.8);
// the farmhouse on the horizon (wheat shots)
const farmhouse = new THREE.Group(); farmhouse.position.set(-25, 2, -28); world.add(farmhouse);
{
  add(tbox(6, 3.5, 5, 2), farmhouseMat, 0, 1.75, 0, farmhouse);
  const roof = add(new THREE.ConeGeometry(4.6, 2.2, 4), roofRedMat, 0, 4.6, 0, farmhouse); roof.rotation.y = Math.PI / 4; roof.scale.set(1.25, 1, 1);
  add(tbox(0.8, 1.8, 0.8, 1), toon({ color: '#7a5a4a' }), 1.8, 5, -1, farmhouse);
  add(tbox(1, 2, 0.1, 1), woodDarkMat, 0, 1, 2.55, farmhouse);
  for (const wx of [-1.8, 1.8]) add(tbox(1, 1, 0.1, 1), M.window, wx, 2, 2.55, farmhouse, { cast: false });
}
// fences across the wheat field
const fenceRun = (x0, z0, x1, z1) => {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), n = Math.floor(len / 2);
  for (let i = 0; i <= n; i++) {
    const x = x0 + dx * i / n, z = z0 + dz * i / n;
    add(tbox(0.12, 1.1, 0.12, 1), woodDarkMat, x, 2.55, z, world, { cast: false });
  }
  const midX = (x0 + x1) / 2, midZ = (z0 + z1) / 2;
  for (const ry of [2.5, 2.9]) {
    const rail = add(tbox(len, 0.08, 0.08, 1), woodDarkMat, midX, ry, midZ, world, { cast: false });
    rail.rotation.y = -Math.atan2(dz, dx);
  }
};
fenceRun(-15, -8, 15, -8); fenceRun(12, -15, 12, 5);

// clouds + sun: white day clouds drifting, a pale sun disc high up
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
  // the sun: a pale disc high in the east
  const sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,240,200', 0.95)), transparent: true, opacity: 0.95, fog: false, depthWrite: false }));
  sunDisc.position.set(320, 280, -380); sunDisc.scale.setScalar(46);
  sunDisc.userData.ndSkip = true; sunDisc.renderOrder = -1; scene.add(sunDisc); clouds.push(sunDisc);
}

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
// diegetic text plaques (3 total, max 1 per frame): shot 1, shot 4, shot 10.
// The date plaque floats over the wheat (wheat camera is 10 m off, so it is 7 m wide).
// The Meredith plaque floats above him in the camp. The report plaque floats above the
// camp table in the report shot.
const datePlaque = billboard(textPlaque('NOVEMBER 1932', 1100, 256), 4.5, 1.05, -0.5, 7, -2); // round A: 7 m wide was cut at both edges
const meredithPlaque = billboard(textPlaque('MAJOR MEREDITH', 1200, 256), 5.5, 1.27, -60.5, 6.2, -30);
const reportPlaque = billboard(textPlaque('986 EMUS · 9,860 ROUNDS', 1400, 256), 2.0, 0.37, 60, 3.9, 60); // round C: 3.5 m was cut at both edges (frame is ~1.9 m wide there)
for (const pl of [datePlaque, meredithPlaque, reportPlaque]) { pl.material.opacity = 0; pl.material.depthWrite = true; }

// ---------- Lewis gun factory ----------
// A Lewis gun on a tripod: receiver + barrel + top drum magazine + stock.
// Origin at ground level under the tripod; barrel points +x (rotate the group to aim).
const makeLewisGun = (withCartridge = false) => {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { // tripod legs, splayed
    const a = i / 3 * Math.PI * 2;
    const leg = add(new THREE.CylinderGeometry(0.035, 0.03, 1.1, 6), gunMetalMat, Math.cos(a) * 0.28, 0.5, Math.sin(a) * 0.28, g, { cast: false });
    leg.rotation.z = Math.cos(a) * 0.5; leg.rotation.x = -Math.sin(a) * 0.5;
  }
  add(tbox(0.55, 0.18, 0.16, 1), gunMetalMat, 0, 1.02, 0, g); // receiver
  const barrel = add(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 8), gunMetalMat, 0.65, 1.04, 0, g, { cast: false }); barrel.rotation.z = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 8), gunMetalMat, 1.05, 1.04, 0, g, { cast: false }).rotation.z = Math.PI / 2; // muzzle shroud
  const drum = add(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 14), toon({ color: '#7a5a2a' }), 0, 1.16, 0, g, { cast: false }); // top drum magazine (dark brass: round A it read as a yellow slab)
  add(tbox(0.32, 0.12, 0.1, 1), woodDarkMat, -0.38, 1.0, 0, g); // wooden stock
  add(tbox(0.1, 0.16, 0.06, 1), gunMetalMat, -0.05, 0.9, 0, g, { cast: false }); // trigger grip
  let cartridge = null;
  if (withCartridge) { // the bent cartridge stuck in the breech (jam shot)
    cartridge = add(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 8), brassMat2, 0.14, 1.14, 0.08, g, { cast: false });
    cartridge.rotation.set(0.7, 0, 1.2); // round A: was invisible at f501
  }
  g.userData.cartridge = cartridge;
  return g;
};
const gunTripod = makeLewisGun(); gunTripod.position.set(0, 2, 0.5); gunTripod.rotation.y = 2.6; scene.add(gunTripod); // wheat shot: aims at the emu
const gunJam = makeLewisGun(true); gunJam.position.set(0, 2, -60); gunJam.rotation.y = 0.9; gunJam.scale.setScalar(1.15); scene.add(gunJam); // jam close-up: 3/4 view, bent cartridge (round A: 1.6x filled the frame)
const gunPair = new THREE.Group(); scene.add(gunPair); // camp shot: two guns on the ground
{
  const g1 = makeLewisGun(); g1.position.set(-62, 2, -30.5); g1.rotation.y = 0.7; gunPair.add(g1);
  const g2 = makeLewisGun(); g2.position.set(-59, 2, -30.5); g2.rotation.y = -0.5; gunPair.add(g2);
}

// ---------- Army truck factory ----------
// 1930s army truck: bonnet + cab + open tray, faces +x (drives east). One shared group,
// repositioned per shot in worldState (camp parked / track bouncing / gate turning / dusk shrinking).
const truck = new THREE.Group(); scene.add(truck);
{
  add(tbox(1.6, 0.9, 1.7, 2), khakiMat, -0.6, 3.1, 0, truck); // cab
  add(tbox(1.2, 0.7, 1.5, 2), khakiMat, 1.3, 2.9, 0, truck); // bonnet
  add(tbox(0.15, 0.6, 1.4, 1), toon({ color: '#2b2430' }), 0.25, 3.2, 0, truck, { cast: false }); // windshield
  add(tbox(2.6, 0.5, 1.8, 2), khakiMat, -2.2, 2.85, 0, truck); // tray floor
  for (const s of [-1, 1]) add(tbox(2.6, 0.5, 0.08, 1), khakiMat, -2.2, 3.3, s * 0.9, truck, { cast: false }); // tray sides
  add(tbox(0.08, 0.5, 1.8, 1), khakiMat, -3.5, 3.3, 0, truck, { cast: false }); // tailgate
  for (const [wx, wz] of [[1.3, -0.85], [1.3, 0.85], [-1.6, -0.85], [-1.6, 0.85], [-2.8, -0.85], [-2.8, 0.85]]) {
    const wh = add(new THREE.CylinderGeometry(0.42, 0.42, 0.25, 12), toon({ color: '#1e1a16' }), wx, 2.42, wz, truck, { cast: false });
    wh.rotation.x = Math.PI / 2;
    const hub = add(new THREE.CylinderGeometry(0.16, 0.16, 0.27, 8), brassMat2, wx, 2.42, wz, truck, { cast: false });
    hub.rotation.x = Math.PI / 2;
  }
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.12, 8, 6), lampGlowMat2, 1.95, 2.9, s * 0.6, truck, { cast: false }); // headlights
  const gunT = makeLewisGun(); gunT.position.set(-2.2, 3.1, 0); gunT.rotation.y = 1.57; gunT.scale.setScalar(0.9); truck.add(gunT); // the truck-mounted gun
}

// ---------- Army office (shot 3) ----------
// Room x 56..64, z -33..-27 (open to the south where the camera sits), ceiling at y=8.
const officeGroup = new THREE.Group(); scene.add(officeGroup);
{
  add(tbox(8, 0.1, 13, 2), texM(P.planks(1), 4, 2), 60, 1.96, -26.5, officeGroup, { cast: false }); // floor runs south to z=-20, under the camera
  add(tbox(8, 6, 0.4, 2), texM(P.plaster(8), 1, 1), 60, 5, -33, officeGroup);          // north wall
  add(tbox(0.4, 6, 6, 2), texM(P.plaster(8), 1, 1), 56, 5, -30, officeGroup);          // west wall
  add(tbox(0.4, 6, 6, 2), texM(P.plaster(8), 1, 1), 64, 5, -30, officeGroup);          // east wall
  add(tbox(8, 0.15, 6, 2), M.plank, 60, 8, -30, officeGroup, { cast: false }); // ceiling
  for (const bz of [-28, -32]) add(tbox(8, 0.3, 0.4, 1), M.beamDark, 60, 7.7, bz, officeGroup); // ceiling beams
  // the counter between the farmers and the officer
  add(tbox(6, 1, 0.7, 2), texM(P.planks(11), 2, 1), 60, 2.5, -31.2, officeGroup);
  add(tbox(6.2, 0.08, 0.9, 1), woodDarkMat, 60, 3.05, -31.2, officeGroup);
  // papers + a kerosene lamp on the counter
  add(tbox(0.5, 0.02, 0.35, 1), paperMat, 58.5, 3.1, -31.2, officeGroup, { cast: false });
  add(tbox(0.5, 0.02, 0.35, 1), paperMat, 61.5, 3.1, -31.2, officeGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.09, 0.12, 0.3, 10), brassMat2, 60, 3.25, -31.2, officeGroup, { cast: false });
  // wall map on the north wall: a painted map of Australia with a red pin at Campion
  const mapC = document.createElement('canvas'); mapC.width = 512; mapC.height = 320; const mg = mapC.getContext('2d');
  mg.fillStyle = '#e8dcc0'; mg.fillRect(0, 0, 512, 320);
  mg.strokeStyle = '#3a2c1c'; mg.lineWidth = 5; mg.strokeRect(6, 6, 500, 308);
  mg.fillStyle = '#c9a24a'; mg.beginPath(); // Australia outline: wide north coast, Cape York point, south coast curve
  mg.moveTo(70, 130); mg.lineTo(110, 80); mg.lineTo(180, 60); mg.lineTo(260, 52); mg.lineTo(340, 58);
  mg.lineTo(400, 70); mg.lineTo(430, 55); mg.lineTo(445, 95); mg.lineTo(465, 130); mg.lineTo(445, 175);
  mg.lineTo(420, 225); mg.lineTo(360, 250); mg.lineTo(280, 248); mg.lineTo(200, 238); mg.lineTo(140, 225);
  mg.lineTo(95, 195); mg.lineTo(70, 160); mg.closePath();
  mg.fill(); mg.strokeStyle = '#3a2c1c'; mg.lineWidth = 3; mg.stroke();
  mg.fillStyle = '#b8282b'; mg.beginPath(); mg.arc(150, 200, 10, 0, 7); mg.fill(); // red pin, south-west (Campion)
  mg.fillStyle = '#2b2118'; mg.font = 'bold 26px DejaVu Sans, sans-serif'; mg.textAlign = 'left'; mg.fillText('CAMPION', 170, 210);
  mg.font = '22px DejaVu Sans, sans-serif'; mg.fillText('WESTERN AUSTRALIA', 150, 280);
  const mapPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2),
    new THREE.MeshBasicMaterial({ map: P.tex(mapC), transparent: false, fog: true }));
  mapPlane.position.set(60, 5.2, -32.75); mapPlane.userData.ndSkip = true; officeGroup.add(mapPlane);
  // two chairs + a coat hook with a spare slouch hat on the west wall
  for (const [chx, chz] of [[57.5, -28.5], [62.5, -28.5]]) {
    add(tbox(0.6, 0.08, 0.6, 1), woodDarkMat, chx, 2.5, chz, officeGroup);
    add(tbox(0.6, 0.9, 0.08, 1), woodDarkMat, chx, 2.9, chz - 0.3, officeGroup);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.06, 0.5, 0.06, 1), woodDarkMat, chx + sx * 0.25, 2.25, chz + sz * 0.25, officeGroup);
  }
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), ironMat2, 56.25, 5.1, -30, officeGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.28, 0.3, 0.12, 12), khakiMat, 56.25, 5.3, -30, officeGroup, { cast: false }); // spare slouch hat on the hook
}
// the office ceiling lamp: cord + shade + warm bulb, hanging over the counter
const officeLamp = new THREE.Group(); officeLamp.position.set(60, 7.9, -30); officeGroup.add(officeLamp);
{
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), ironMat2, 0, -0.45, 0, officeLamp, { cast: false });
  const shade = add(new THREE.ConeGeometry(0.35, 0.3, 12), brassMat2, 0, -1.0, 0, officeLamp, { cast: false });
  shade.rotation.x = Math.PI;
  add(new THREE.SphereGeometry(0.14, 10, 8), lampGlowMat2, 0, -1.15, 0, officeLamp, { cast: false });
}
const officeLampGlow = billboard(P.radial('255,200,120', 0.5), 2.5, 2, 60, 6.7, -30);
officeLampGlow.material.opacity = 0;

// ---------- Camp (shot 4) ----------
// Open ground beside the truck at (-60,2,-30): a dirt patch, an A-frame tent, ammo crates,
// a campfire ring, a gum tree, a bedroll and a water canteen.
const campGroup = new THREE.Group(); scene.add(campGroup);
{
  const patch = new THREE.Mesh(new THREE.CircleGeometry(8, 24), redDirtMat);
  patch.rotation.x = -Math.PI / 2; patch.position.set(-60, 2.0, -30); patch.receiveShadow = true; campGroup.add(patch);
  // A-frame tent (canvas, open to the south-east): ridge runs along local x, 4 m long
  const tent = new THREE.Group(); tent.position.set(-56.5, 2, -33); tent.rotation.y = 0.4; campGroup.add(tent); // round A: -54 was out of frame
  for (const s of [-1, 1]) {
    const slope = add(tbox(4, 3.4, 0.1, 1), canvasMat, 0, 1.35, s * 1.05, tent);
    slope.rotation.x = s * 0.62;
  }
  for (const s of [-1, 1]) { // triangle ends, in the ZY plane at x = +/-2
    const tri = new THREE.Mesh(new THREE.BufferGeometry(), canvasDarkMat);
    const v = new Float32Array([-2, 0, 0, 2, 0, 0, 0, 2.9, 0]);
    tri.geometry.setAttribute('position', new THREE.BufferAttribute(v, 3)); tri.geometry.computeVertexNormals();
    tri.position.set(s * 2, 0, 0); tri.rotation.y = s * Math.PI / 2; tri.castShadow = true; tent.add(tri);
  }
  add(new THREE.CylinderGeometry(0.04, 0.04, 4.4, 6), woodDarkMat, 0, 2.75, 0, tent, { cast: false }).rotation.z = Math.PI / 2; // ridge pole (runs along local x)
  // stacked ammunition crates
  for (const [cx, cz, cy] of [[-63, -31.5, 2.3], [-62.2, -31.5, 2.3], [-62.6, -31.5, 2.95]]) {
    add(tbox(0.8, 0.6, 0.8, 1), texM(P.planks(11), 1, 1), cx, cy, cz, campGroup);
  }
  add(tbox(0.8, 0.6, 0.8, 1), texM(P.planks(11), 1, 1), -57, 2.3, -31, campGroup);
  // campfire ring: stones + unlit logs
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    add(new THREE.DodecahedronGeometry(0.16, 0), M.stone, -58 + Math.cos(a) * 0.7, 2.1, -33 + Math.sin(a) * 0.7, campGroup, { cast: false });
  }
  for (const s of [-1, 1]) { const log = add(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 8), woodDarkMat, -58, 2.12, -33, campGroup, { cast: false }); log.rotation.z = Math.PI / 2; log.rotation.y = s * 0.6; }
  // bedroll + water canteen
  const bed = add(new THREE.CylinderGeometry(0.3, 0.3, 1.6, 10), canvasDarkMat, -64, 2.3, -28, campGroup, { cast: false }); bed.rotation.z = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 10), gunMetalMat, -56.5, 2.2, -28.5, campGroup, { cast: false });
  gumTree(-66, -26, 1.1);
}

// ---------- Dam (shots 5, 6) ----------
// A muddy water pool at (0,2,-60): red-dirt bank, mud ring, the pool itself, scrub bushes,
// rocks, and a big bush on the near side where the soldier crouches.
const damGroup = new THREE.Group(); scene.add(damGroup);
{
  const bank = new THREE.Mesh(new THREE.CircleGeometry(13, 28), redDirtMat);
  bank.rotation.x = -Math.PI / 2; bank.position.set(0, 2.0, -60); bank.receiveShadow = true; damGroup.add(bank);
  const mudRing = new THREE.Mesh(new THREE.CircleGeometry(10, 28), mudMat);
  mudRing.rotation.x = -Math.PI / 2; mudRing.position.set(0, 2.03, -60); mudRing.receiveShadow = true; damGroup.add(mudRing);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(7.5, 28), waterMat);
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, 2.07, -60); pool.userData.nd = waterNd; damGroup.add(pool);
  // scrub bushes around the bank + the big bush the soldier hides behind (near side)
  for (const [bx, bz, bs] of [[-9, -55, 1.2], [9, -56, 1.0], [-11, -63, 1.3], [10, -65, 1.1], [4, -66, 0.9], [-5, -52, 0.8]]) {
    add(new THREE.SphereGeometry(bs, 10, 8), gumLeafMat, bx, 2 + bs * 0.5, bz, damGroup, { cast: false }).scale.y = 0.7;
  }
  const hideBush = add(new THREE.SphereGeometry(1.5, 10, 8), gumLeaf2Mat, 3.5, 2.7, -52, damGroup, { cast: false }); hideBush.scale.y = 0.8;
  for (const [rx, rz, rs] of [[-6, -57, 0.4], [7, -63, 0.5], [-3, -66, 0.35]]) {
    add(new THREE.DodecahedronGeometry(rs, 0), M.stone, rx, 2.1, rz, damGroup, { cast: false });
  }
  // the Lewis gun's tripod spot on the bank (the jam gun group sits here in shot 6)
  const patch = new THREE.Mesh(new THREE.CircleGeometry(1.6, 16), mudMat);
  patch.rotation.x = -Math.PI / 2; patch.position.set(0, 2.05, -60); patch.receiveShadow = true; damGroup.add(patch);
}

// ---------- Dirt track (shot 7) ----------
// A rutted red-dirt road along x at (60,2,20): ruts, fence posts, scrub, a dead tree.
const trackGroup = new THREE.Group(); scene.add(trackGroup);
{
  add(tbox(26, 0.06, 4, 6), redDirtMat, 60, 2.0, 20, trackGroup, { cast: false });
  for (const rz of [19.2, 20.8]) add(tbox(26, 0.02, 0.45, 1), toon({ color: '#7a4028' }), 60, 2.04, rz, trackGroup, { cast: false }); // wheel ruts
  for (let x = 50; x <= 70; x += 2.5) add(tbox(0.12, 1.1, 0.12, 1), woodDarkMat, x, 2.55, 16.5, trackGroup, { cast: false }); // fence posts
  add(tbox(20, 0.08, 0.08, 1), woodDarkMat, 60, 2.9, 16.5, trackGroup, { cast: false }); // fence rail
  // a dead tree, bare branches (north side, in the background)
  add(new THREE.CylinderGeometry(0.14, 0.24, 3.5, 8), woodDarkMat, 72, 3.7, 15, trackGroup);
  for (const [bx, by, rz] of [[-0.6, 5.2, 0.7], [0.7, 5.4, -0.6], [0, 5.8, 0.2]]) {
    const br = add(new THREE.CylinderGeometry(0.05, 0.08, 1.4, 6), woodDarkMat, 72 + bx, by, 15, trackGroup, { cast: false });
    br.rotation.z = rz;
  }
}

// ---------- Farm gate (shot 8) ----------
// A gate + fence + farmhouse + water tank at (-60,2,20), on the red-dirt road.
const gateGroup = new THREE.Group(); scene.add(gateGroup);
{
  add(tbox(20, 0.06, 4, 6), redDirtMat, -60, 2.0, 20, gateGroup, { cast: false });
  // fence line along z=17.5, with a gap at the gate (x -63..-58)
  for (let x = -70; x <= -50; x += 2) {
    if (x > -64 && x < -57) continue;
    add(tbox(0.12, 1.1, 0.12, 1), woodDarkMat, x, 2.55, 17.5, gateGroup, { cast: false });
  }
  add(tbox(20, 0.08, 0.08, 1), woodDarkMat, -60, 2.9, 17.5, gateGroup, { cast: false });
  // gate posts + the gate itself, swung open
  for (const gx of [-63, -58]) add(tbox(0.18, 1.6, 0.18, 1), woodDarkMat, gx, 2.8, 17.5, gateGroup);
  const gate = new THREE.Group(); gate.position.set(-63, 2, 17.5); gate.rotation.y = 0.9; gateGroup.add(gate);
  for (const gy of [2.4, 2.8, 3.2]) add(tbox(4.6, 0.09, 0.09, 1), woodDarkMat, 2.3, gy, 0, gate, { cast: false });
  for (const gx of [0.3, 2.3, 4.3]) add(tbox(0.09, 1.1, 0.09, 1), woodDarkMat, gx, 2.8, 0, gate, { cast: false });
  // farmhouse behind the gate + a corrugated water tank
  const fh = new THREE.Group(); fh.position.set(-70, 2, 10); gateGroup.add(fh);
  add(tbox(5, 3, 4, 2), farmhouseMat, 0, 1.5, 0, fh);
  const fhr = add(new THREE.ConeGeometry(3.8, 1.8, 4), roofRedMat, 0, 3.9, 0, fh); fhr.rotation.y = Math.PI / 4; fhr.scale.set(1.2, 1, 1);
  add(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 14), ironMat2, -66, 3.1, 13, gateGroup);
  add(new THREE.CylinderGeometry(1.15, 1.15, 0.15, 14), toon({ color: '#8a3a28' }), -66, 4.25, 13, gateGroup, { cast: false });
  gumTree(-52, 26, 1.0);
}
// the newspaper the farmer holds up (gate shot): headline + emu cartoon, drawn on canvas
const newspaperCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 640; const g = c.getContext('2d');
  g.fillStyle = '#f2ead8'; g.fillRect(0, 0, 512, 640);
  g.strokeStyle = '#2b2118'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 624);
  g.fillStyle = '#2b2118'; g.textAlign = 'center';
  g.font = 'bold 58px DejaVu Serif, serif'; g.fillText('EMUS WIN', 256, 88);
  g.font = '28px DejaVu Serif, serif'; g.fillText('ARMY IN RETREAT', 256, 130);
  g.strokeStyle = '#2b2118'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 150); g.lineTo(472, 150); g.stroke();
  // the emu cartoon: body blob + S-neck + head + beak + legs
  g.fillStyle = '#6a5238'; g.beginPath(); g.ellipse(256, 400, 110, 85, 0, 0, 7); g.fill();
  g.strokeStyle = '#6a5238'; g.lineWidth = 26; g.lineCap = 'round';
  g.beginPath(); g.moveTo(250, 340); g.bezierCurveTo(230, 280, 280, 250, 300, 210); g.stroke();
  g.fillStyle = '#8a6a4a'; g.beginPath(); g.arc(305, 195, 26, 0, 7); g.fill();
  g.fillStyle = '#3a2a1e'; g.beginPath(); g.moveTo(325, 190); g.lineTo(360, 200); g.lineTo(325, 208); g.closePath(); g.fill();
  g.fillStyle = '#241726'; g.beginPath(); g.arc(312, 188, 5, 0, 7); g.fill();
  g.strokeStyle = '#9a8a72'; g.lineWidth = 10; g.lineCap = 'round';
  g.beginPath(); g.moveTo(220, 480); g.lineTo(210, 580); g.moveTo(290, 480); g.lineTo(300, 580); g.stroke();
  g.font = '24px DejaVu Sans, sans-serif'; g.fillStyle = '#2b2118'; g.fillText('The birds kept the wheat country.', 256, 620);
  return c;
})();
const newspaper = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.12),
  new THREE.MeshBasicMaterial({ map: P.tex(newspaperCanvas), transparent: false, side: THREE.DoubleSide, fog: true }));
newspaper.position.set(-60.2, 3.9, 20.6); newspaper.rotation.set(-0.15, 0.5, 0); newspaper.userData.ndSkip = true; scene.add(newspaper);

// ---------- Tent interior (shots 9, 10) ----------
// A canvas tent at (60,2,60), open to the south where the camera sits: sloped canvas
// walls, floor, camp table, lantern, camp bed, crate. Shots 9 (medium) and 10 (steep
// high angle on the table) share this set.
const tentGroup = new THREE.Group(); scene.add(tentGroup);
{
  add(tbox(8, 0.1, 9, 2), texM(P.planks(1), 4, 2), 60, 1.96, 61.5, tentGroup, { cast: false }); // floor runs south to z=66, under the camera
  // ONE canvas slope (the north side only): the tent is OPEN to the south where the
  // camera sits, or the south slope would block the interior (sightline check).
  // Ridge runs along x at z~60.5, top y~5.4, base y~1.8 (buried) at z~57.9.
  const northSlope = add(tbox(8, 4.4, 0.1, 1), canvasMat, 60, 3.6, 59.15, tentGroup);
  northSlope.rotation.x = -0.62;
  // triangle ends (west + east), canvas
  for (const s of [-1, 1]) {
    const tri = new THREE.Mesh(new THREE.BufferGeometry(), canvasDarkMat);
    const v = new Float32Array([-4, 0, 0, 4, 0, 0, 0, 3.6, 0]);
    tri.geometry.setAttribute('position', new THREE.BufferAttribute(v, 3)); tri.geometry.computeVertexNormals();
    tri.position.set(60 + s * 4, 2, 60.5); tri.rotation.y = s * Math.PI / 2; tri.castShadow = true; tentGroup.add(tri);
  }
  add(new THREE.CylinderGeometry(0.05, 0.05, 8.4, 6), woodDarkMat, 60, 5.4, 60.5, tentGroup, { cast: false }).rotation.z = Math.PI / 2; // ridge pole (runs along x)
  // the camp table + stool + lantern + papers + report + cartridges
  add(tbox(1.6, 0.08, 0.9, 1), woodDarkMat, 60, 2.75, 61, tentGroup);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.07, 0.75, 0.07, 1), woodDarkMat, 60 + sx * 0.7, 2.35, 61 + sz * 0.35, tentGroup);
  add(tbox(0.5, 0.08, 0.4, 1), woodDarkMat, 60, 2.35, 59.5, tentGroup); // stool
  // the lantern on the table (glow billboard flickers in worldState)
  add(new THREE.CylinderGeometry(0.09, 0.12, 0.3, 10), brassMat2, 60.6, 2.95, 61, tentGroup, { cast: false });
  add(new THREE.SphereGeometry(0.1, 10, 8), lampGlowMat2, 60.6, 3.15, 61, tentGroup, { cast: false });
  // the report: a ledger page + loose papers on the table
  const reportPaper = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.7),
    new THREE.MeshBasicMaterial({ map: P.tex(P.ledgerPage(45)), transparent: false, fog: true }));
  reportPaper.rotation.x = -Math.PI / 2; reportPaper.rotation.z = 0.1; reportPaper.position.set(59.8, 2.8, 61); reportPaper.userData.ndSkip = true; tentGroup.add(reportPaper);
  add(tbox(0.4, 0.02, 0.3, 1), paperMat, 60.3, 2.8, 60.7, tentGroup, { cast: false });
  // a heap of brass cartridges on the table
  const cartHeap = new THREE.Group(); cartHeap.position.set(60.45, 2.8, 61.25); tentGroup.add(cartHeap);
  const cr = P.rng(99);
  for (let i = 0; i < 16; i++) {
    const cc = add(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 6), brassMat2, (cr() - 0.5) * 0.3, 0.02 + (i % 3) * 0.05, (cr() - 0.5) * 0.2, cartHeap, { cast: false });
    cc.rotation.set(cr() * 1.2 - 0.6, 0, cr() * 1.2 - 0.6);
  }
  // camp bed with a blanket + a crate + a spare slouch hat
  add(tbox(1.9, 0.35, 0.8, 1), woodDarkMat, 57.2, 2.2, 59, tentGroup);
  add(tbox(1.8, 0.12, 0.75, 1), toon({ color: '#7a4a5a' }), 57.2, 2.42, 59, tentGroup);
  add(tbox(0.8, 0.6, 0.8, 1), texM(P.planks(11), 1, 1), 63, 2.3, 59.5, tentGroup);
  add(new THREE.CylinderGeometry(0.28, 0.3, 0.12, 12), khakiMat, 63, 2.65, 59.5, tentGroup, { cast: false });
}
const tentLampGlow = billboard(P.radial('255,200,120', 0.5), 2.2, 1.8, 60.6, 3.3, 61);
tentLampGlow.material.opacity = 0;
// spent cartridges scattered in the wheat (dusk shot: the emu stands among them)
const duskCartridges = new THREE.Group(); scene.add(duskCartridges);
{
  const r = P.rng(55);
  for (let i = 0; i < 26; i++) {
    const cc = add(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 6), brassMat2, -5 + r() * 8, 2.05, -4 + r() * 6, duskCartridges, { cast: false });
    cc.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.4, 0, r() * 6.28);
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
  officeGroup.visible = S.id === 'office';
  campGroup.visible = S.id === 'camp';
  damGroup.visible = S.id === 'dam' || S.id === 'jam'; // the jam close-up is at the dam bank
  trackGroup.visible = S.id === 'truck';
  gateGroup.visible = S.id === 'gate';
  tentGroup.visible = S.id === 'tent' || S.id === 'report';
  // diegetic text: date plaque in shot 1, Meredith plaque in shot 4, report plaque in shot 10
  datePlaque.material.opacity = S.id === 'wheat' ? 1 : 0;
  meredithPlaque.material.opacity = S.id === 'camp' ? 1 : 0;
  reportPlaque.material.opacity = S.id === 'report' ? 1 : 0;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a still image
  for (const [ci, c] of clouds.entries()) {
    if (c.userData.isCloud) {
      c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
      c.material.opacity = 0.85 * (S.id === 'dusk' ? 0.6 : 1);
    }
  }
  // the wheat sways — every outdoor shot has motion in the field itself
  for (const t of wheatTufts) t.rotation.z = t.userData.baseRot + Math.sin(f * 0.05 + t.userData.ph) * 0.05;
  // Lewis guns: tripod gun in the wheat, the pair in the camp, the jam close-up at the dam
  gunTripod.visible = S.id === 'wheat';
  gunPair.visible = S.id === 'camp';
  gunJam.visible = S.id === 'jam';
  if (S.id === 'jam') {
    const cart = gunJam.userData.cartridge;
    if (cart) cart.rotation.z = 0.9 + S.jamK * 0.5; // the bent cartridge twists further as he yanks
    gunJam.rotation.z = S.jamK * 0.04 * Math.sin(f * 2); // the gun shudders on the jam
  }
  // the truck: one shared group, repositioned per shot.
  // ROUND C: the truck group was built in absolute heights (wheels at local y=2.42,
  // bottoms at 2.0 = ground), so it must sit at y=0, not y=2 — at y=2 it floated 2 m
  // above the ground in every shot (f355/f578/f609 all showed daylight under the wheels).
  truck.visible = ['camp', 'truck', 'gate', 'dusk'].includes(S.id);
  if (S.id === 'camp') { truck.position.set(-63.5, 0, -32.5); truck.rotation.set(0, 0.3, 0); truck.scale.setScalar(1); }
  else if (S.id === 'truck') { truck.position.set(60 + S.truckX, 0 + S.truckBob, 20); truck.rotation.set(0, 0, S.truckBob * 0.6); truck.scale.setScalar(1); }
  else if (S.id === 'gate') {
    // the truck U-turns in place (f640-670) then drives off west down the road (f670-700)
    truck.position.set(-62.5 - S.turnAway * 8, 0, 18.5);
    truck.rotation.set(0, S.turn * Math.PI, 0);
    truck.scale.setScalar(1);
  }
  else if (S.id === 'dusk') {
    const k = S.truckAway; // the truck drives north up the dirt road, shrinking into the distance
    truck.position.set(2, 0, lerp(-6, -18, k)); // round D: was (4,-14) — at z=4 it filled the frame, cab cut
    truck.rotation.set(0, Math.PI / 2, 0);
    truck.scale.setScalar(0.7 - k * 0.3);
  }
  // the newspaper rises into the farmer's hands at the gate (f609+)
  newspaper.visible = S.id === 'gate';
  if (S.id === 'gate') {
    newspaper.position.y = 3.3 + S.paperUp * 0.8;
    newspaper.rotation.z = S.paperUp * 0.1;
  }
  // lamps: the office lamp glows in shot 3, the tent lantern flickers in shots 9-10
  officeLampGlow.material.opacity = S.id === 'office' ? 0.5 + 0.1 * Math.sin(f * 2.1) : 0;
  tentLampGlow.material.opacity = (S.id === 'tent' || S.id === 'report') ? S.lampFlick : 0;
  // spent cartridges scattered in the wheat (dusk shot only)
  duskCartridges.visible = S.id === 'dusk';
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
