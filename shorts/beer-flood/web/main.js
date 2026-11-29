import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, BURST_F, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';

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
const brickMat = texM(P.brickWall(41), 2, 2);
const brickDarkMat = texM(P.brickWall(42), 2, 2);
const cobbleMat = texM(P.cobbles(42), 8, 3);
const beerMat = texM(P.beerWave(43), 4, 2);
const beerMat2 = texM(P.beerWave(44), 4, 2);
const mudMat = texM(P.dirt(7), 6, 3);
const stoneFloorMat = texM(P.stone(), 3, 3), plasterFloorMat = texM(P.plaster(), 3, 3);
const grassMat = texM(P.grass(), 6, 6), dirtMat = texM(P.dirt(), 4, 4);

// ground discs (cylinder: [side, top, bottom]); tops at y=2
const disc = (x, z, r, topMat, sideMat = M.dirt) => add(new THREE.CylinderGeometry(r, r * 1.06, 2, 40), [sideMat, topMat, M.dirt], x, 1, z, world, { cast: false });
disc(60, -30, 11, stoneFloorMat);   // brewery floor
disc(60, 20, 7, plasterFloorMat);   // desk room floor
disc(-60, -30, 8, plasterFloorMat); // wake room floor
disc(-60, 20, 8, stoneFloorMat);    // inquest room floor
disc(0, 45, 6, plasterFloorMat);    // office floor

// ---------- DEMO-STANDARD TERRAIN (YWS rebuild pattern) ----------
// One big land plane at y=1.98 so every station sits on real land, plus a ring of hills on the
// horizon so the ground plane's far edge never shows as a black ink line against the sky.
// (No sea hole here — London is land; the water plane below stays hidden under the ground.)
{
  const gShape = new THREE.Shape();
  gShape.moveTo(-800, -800); gShape.lineTo(800, -800); gShape.lineTo(800, 800); gShape.lineTo(-800, 800); gShape.closePath(); // round 5b: was ±400 — the ground plane's far edge showed at the horizon as a dark navy band (the water plane beyond it) down the street's axis, between the hills; ±800 pushes the edge into the fog (far 900) so the horizon reads as land fading out, not a black line
  const gGeo = new THREE.ShapeGeometry(gShape, 24);
  const uv = gGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.05, uv.getY(i) * 0.05);
  const gTex = P.tex(P.grass(6), 1, 1);
  const ground = new THREE.Mesh(gGeo, toon({ map: gTex }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 1.98; ground.receiveShadow = true; scene.add(ground);
  const rt = P.rng(44);
  for (let i = 0; i < 16; i++) { const a = rt() * Math.PI * 2, d = 240 + rt() * 180; const h = add(new THREE.SphereGeometry(30 + rt() * 40, 20, 10), i % 2 ? M.hill : M.hillFar, Math.cos(a) * d, -12, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.4 + rt() * 0.25; }
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2 + 0.07; const d = 195 + (i % 3) * 22; const r = 48 + (i % 4) * 9; const h = add(new THREE.SphereGeometry(r, 16, 10), i % 2 ? M.hill : M.hillFar, Math.cos(a) * d, -14, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.6 + (i % 3) * 0.12; }
  for (let i = 0; i < 12; i++) { const a = rt() * Math.PI * 2, d = 480 + rt() * 180, hh = 120 + rt() * 120, rr = 110 + rt() * 70; const g = new THREE.Group(); g.position.set(Math.cos(a) * d, -5, Math.sin(a) * d); world.add(g); add(new THREE.ConeGeometry(rr, hh, 7), M.mount, 0, hh / 2, 0, g, { cast: false }); add(new THREE.ConeGeometry(rr * 0.3, hh * 0.3, 7), M.snow, 0, hh * 0.86, 0, g, { cast: false }); }
  // a few distant trees on the horizon only — nothing near the street stations (1814 St Giles is built up)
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
// diegetic text plaques (3 total, max 1 per frame): shot 1, shot 8, shot 10.
// Sizing rule (narrow vertical frame): plaque width must fit the frame at its distance from the
// camera — street plaque 5 m wide at ~16 m (frame ~8 m wide); wake plaque on the north wall at
// ~12 m (frame ~5.4 m wide); office plaque on the north wall at ~11 m (frame ~4.5 m wide).
const datePlaque = billboard(textPlaque('17 Oct 1814 · St Giles, London'), 5, 1.25, -2, 2.7, 0);
const deadPlaque = billboard(textPlaque('Eight dead: all women and children', 1400, 256), 2.5, 0.45, -58.8, 5.0, -33.6); // round 3: 2.8 m still clipped its right end (frame at 12 m is only 5.5 m wide)
const refundPlaque = billboard(textPlaque('Refund from HM Excise: about £7,250', 1500, 256), 3.87, 0.66, 0, 4.2, 41.6); // round 3: moved 0.7 m forward of the shelves — the book spines (z 42.17..42.52) occluded its top and bottom edges at z=42.3
for (const pl of [datePlaque, deadPlaque, refundPlaque]) { pl.material.opacity = 0; pl.material.depthWrite = true; }

// ---------- New Street, St Giles (shots 1, 7, 11) ----------
// Street runs along x (-20..+20); terraced houses at z=±8 with fronts at z=±6; brewery rear wall
// at x=-16; chimney behind it. Cobble street plane over the grass ground plane.
let mud; const puddles = []; // module scope: worldState swaps the mud street in for the closing shot
{
  const street = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), cobbleMat);
  street.rotation.x = -Math.PI / 2; street.position.set(0, 2.02, 0); street.receiveShadow = true; scene.add(street);
  // muddy street for the closing shot (flood gone, mud + puddles) — swapped in by worldState
  mud = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), mudMat);
  mud.rotation.x = -Math.PI / 2; mud.position.set(0, 2.03, 0); mud.receiveShadow = true; mud.userData.ndSkip = true; scene.add(mud);
  mud.visible = false;
  // beer puddles left in the mud (closing shot)
  for (const [px, pz, pr] of [[-6, 2, 1.6], [3, -2.5, 2.0], [8, 1, 1.3]]) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(pr, 20), beerMat2);
    p.rotation.x = -Math.PI / 2; p.position.set(px, 2.045, pz); p.userData.ndSkip = true; p.visible = false; scene.add(p); puddles.push(p);
  }
}
// terraced house helper: brick body + pitched roof + door + windows + chimney pot.
// face=+1: front faces +z (north row); face=-1: front faces -z (south row).
const house = (x, z, face, opts = {}) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); g.rotation.y = face > 0 ? 0 : Math.PI; world.add(g);
  const wrecked = opts.wrecked, cracked = opts.cracked;
  const body = add(tbox(5, 7, 4, 2), wrecked ? brickDarkMat : brickMat, 0, 3.5, 0, g);
  if (wrecked) { body.rotation.z = 0.1; body.position.y = 3.2; } // slumped
  if (cracked) { body.rotation.z = 0.04; }
  const roof = add(new THREE.ConeGeometry(3.6, 2.4, 4), M.roof, 0, 8.2, 0, g, { cast: false });
  roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.78);
  if (wrecked) { roof.rotation.z = 0.5; roof.position.set(1.2, 6.2, 0.8); } // roof fallen askew
  if (cracked) { roof.rotation.z = 0.14; }
  add(tbox(0.5, 1.6, 0.5, 1), brickDarkMat, 1.6, 8.6, -1, g); // chimney pot
  add(tbox(1.1, 2.2, 0.25, 1), M.door, -1.2, 1.1, 2.05, g); // door (front, faces the street)
  // doorstep: neighbours stand ON it, above the flood (flood top y=2.35)
  add(tbox(1.5, 0.5, 0.9, 1), M.stone, -1.2, 0.25, 2.4, g);
  for (const [wx, wy, lit] of [[-1.5, 4.5, false], [1.2, 4.5, true], [-1.5, 6, true], [1.2, 6, false]]) {
    add(tbox(1.0, 1.2, 0.15, 1), lit ? toon({ color: '#e89858' }) : M.window, wx, wy, 2.05, g);
    add(tbox(0.08, 1.2, 0.1, 1), brickMat, wx, wy, 2.12, g); // mullion
  }
  if (cracked) add(tbox(1.0, 1.2, 0.2, 1), toon({ color: '#120e0c' }), 1.2, 4.5, 2.05, g); // broken window: black hole
  if (wrecked) { // rubble pile at the foot of the wrecked house
    for (let i = 0; i < 7; i++) { const r = 0.3 + (i % 3) * 0.2; const rb = add(new THREE.DodecahedronGeometry(r, 0), toon({ color: '#7a6a58' }), (i - 3) * 0.6, 2.15, 2.6 + (i % 2) * 0.5, g, { cast: false }); rb.rotation.set(i, i * 0.7, 0); }
    add(tbox(2.2, 0.3, 0.8, 1), M.beam, 0.5, 2.3, 2.8, g); // fallen beam
  }
  // washing line between houses (set dressing): line + two cloths
  if (opts.line) {
    add(tbox(0.04, 0.04, 4.4, 1), toon({ color: '#3a2c1c' }), 2.6, 5.2, 0, g, { cast: false });
    for (const [cx, col] of [[2.6, '#e8e0d0'], [2.6, '#a8b8c8']]) {
      const cl = add(tbox(0.7, 0.9, 0.04, 1), toon({ color: col }), cx, 4.7, (col === '#e8e0d0' ? -1 : 1), g, { cast: false });
      cl.rotation.x = 0.1;
    }
  }
  return g;
};
// north row (fronts at z=-6): x=-12 wrecked (destroyed), x=-7 damaged, x=-2 cracked, rest intact
house(-12, -8, 1, { wrecked: true });
house(-7, -8, 1, { cracked: true });
house(-2, -8, 1, { cracked: true });
house(3, -8, 1, { line: true });
house(8, -8, 1, {});
house(13, -8, 1, { line: true });
house(18, -8, 1, {});
// south row (fronts at z=+6)
house(-12, 8, -1, { cracked: true });
house(-7, 8, -1, {});
house(-2, 8, -1, { line: true });
house(3, 8, -1, {});
house(8, 8, -1, {});
house(13, 8, -1, { line: true });
house(18, 8, -1, {});
// brewery rear wall at x=-16: 7.6 m tall, 2.5 bricks thick — built as 3 segments that fall in shot 7
const wallSegs = [];
for (let i = 0; i < 3; i++) {
  const z0 = -8 + i * 5.33;
  const pivot = new THREE.Group(); pivot.position.set(-16, DECK, z0 + 2.67); world.add(pivot);
  const seg = add(tbox(1, 7.6, 5.33, 2), brickMat, 0, 3.8, 0, pivot);
  seg.castShadow = false; // round 5b: the fallen segments cast a flat near-black band across the
  // wave's face (the sun now comes from the east, behind the camera, so the segments stand
  // between the sun and the wave). The wall's shadow falls west, behind it, so losing the
  // segments' shadows costs nothing visible.
  seg.userData.seg = i;
  wallSegs.push(pivot);
}
// rubble at the wall's base, appears as the wall falls
const wallRubble = new THREE.Group(); wallRubble.position.set(-14.5, DECK, 0); wallRubble.visible = false; world.add(wallRubble);
for (let i = 0; i < 10; i++) { const r = 0.3 + (i % 4) * 0.18; const rb = add(new THREE.DodecahedronGeometry(r, 0), toon({ color: '#8a5a44' }), (i - 5) * 0.7, 0.2, ((i * 1.3) % 5) - 2.5, wallRubble, { cast: false }); rb.rotation.set(i * 0.9, i, 0); }
// brewery chimney behind the wall (visible above it in the street shots, and in the closing)
add(tbox(1.6, 12, 1.6, 2), brickMat, -22, 8, -8, world);
add(tbox(2.0, 0.8, 2.0, 1), brickDarkMat, -22, 14.2, -8, world);
// pub yard (Tavistock Arms) at the wall's north end: washtub + pots where Eleanor works
add(new THREE.CylinderGeometry(0.6, 0.5, 0.7, 14), M.wood, -13.8, 2.35, -6, world);
add(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 14), toon({ color: '#4a2a12' }), -13.8, 2.72, -6, world, { cast: false }); // beer in the tub
for (const [px, pz] of [[-14.6, -5.2], [-13.2, -6.8], [-12.6, -5.4]]) add(new THREE.CylinderGeometry(0.22, 0.18, 0.45, 10), toon({ color: '#8a7a68' }), px, 2.22, pz, world, { cast: false });
add(tbox(1.6, 0.1, 0.5, 1), M.plank, -14.5, 2.5, -6.5, world); // bench beside the tub
// pub sign hanging from the north-row house at x=-12 (the Tavistock Arms)
{
  const sign = add(tbox(0.1, 0.9, 1.2, 1), toon({ color: '#2a4a2a' }), -9.5, 5.5, -5.9, world);
  sign.rotation.z = 0.05;
  add(tbox(0.08, 0.08, 0.08, 1), M.iron, -9.5, 6.1, -5.9, world, { cast: false });
}
// ---------- the beer ----------
// street flood (shot 1): brown porter covering the cobbles, y=2.35, flows (texture scrolls)
const floodTex = P.tex(P.beerWave(43), 6, 2); floodTex.wrapS = floodTex.wrapT = THREE.RepeatWrapping;
const streetFlood = new THREE.Mesh(new THREE.PlaneGeometry(36, 11.6), new THREE.MeshBasicMaterial({ map: floodTex, transparent: true, opacity: 0.96, fog: true }));
streetFlood.rotation.x = -Math.PI / 2; streetFlood.position.set(2, 2.35, 0); streetFlood.userData.ndSkip = true; scene.add(streetFlood);
// foam streaks riding the flood (thin white-brown bands that drift with the flow)
const floodFoamTex = P.tex(P.beerFoam(44), 4, 1); floodFoamTex.wrapS = floodFoamTex.wrapT = THREE.RepeatWrapping;
const floodFoam = new THREE.Mesh(new THREE.PlaneGeometry(36, 11.6), new THREE.MeshBasicMaterial({ map: floodFoamTex, transparent: true, opacity: 0.22, depthWrite: false, fog: true })); // round 2: 0.5 washed the beer grey-white; the flood must read BROWN
floodFoam.rotation.x = -Math.PI / 2; floodFoam.position.set(2, 2.37, 0); floodFoam.userData.ndSkip = true; scene.add(floodFoam);
// the wave: a brown wedge with a foam crest. Two instances — brewery surge (shot 6) and street roll (shot 7).
// Each is a group: body box (beer texture) + foam crest billboard on the leading face.
const makeWave = () => {
  const g = new THREE.Group(); scene.add(g);
  const body = new THREE.Mesh(new THREE.BoxGeometry(12, 1, 3), beerMat); // beerMat IS a material — never pass a material as a map (it has no .matrix and kills the shader)
  body.position.y = 0.5; body.userData.ndSkip = true; g.add(body);
  const crestTex = P.tex(P.beerFoam(44), 2, 1);
  const crest = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.2), new THREE.MeshBasicMaterial({ map: crestTex, transparent: true, opacity: 0.95, depthWrite: false, fog: true }));
  crest.position.set(0, 1.1, 1.52); crest.userData.ndSkip = true; g.add(crest);
  // foam cap on the wave's top face (round 3): the flat brown top edge read as a solid slab
  const top = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ map: crestTex, transparent: true, opacity: 0.9, depthWrite: false, fog: true }));
  top.rotation.x = -Math.PI / 2; top.position.y = 1.05; top.userData.ndSkip = true; g.add(top);
  g.visible = false;
  return { g, body, crest, top };
};
const waveBrew = makeWave();   // surges south out of the brewery vat (x 54..66, z -31 -> -19)
const waveStreet = makeWave(); // rolls east down New Street (x -16 -> +6)
waveStreet.g.rotation.y = Math.PI / 2; // round 3: the street wave travels EAST, so its 12 m face
// spans the street (z) and its foam crest faces east (the direction of travel) — unrotated it
// showed the camera its 3 m edge and read as a brown box
// brewery floor beer pool: spreads from the vat as the wave surges (shot 6)
const brewPool = new THREE.Mesh(new THREE.CircleGeometry(1, 28), beerMat2); // beerMat2 IS a material — never pass a material as a map
brewPool.rotation.x = -Math.PI / 2; brewPool.position.set(60, 2.06, -30); brewPool.userData.ndSkip = true; brewPool.visible = false; scene.add(brewPool);

// ---------- Brewery interior, Meux's Horse Shoe Brewery (shots 2, 3, 5, 6) ----------
// Room x 51..69, z -37..-23 (open to the south where the cameras sit), walls to y=12, ceiling
// plane at y=10.5 with beams, stone floor extending south under the cameras (z -37..-13).
{
  add(tbox(18, 0.1, 30, 2), stoneFloorMat, 60, 1.96, -22, world, { cast: false }); // floor rect (under the cameras too; round 2: extended south to z=-7 so the pulled-back burst camera at z=-14 stands on floor, not grass)
  add(tbox(18, 10, 0.5, 2), brickMat, 60, 7, -37, world);          // north wall
  add(tbox(0.5, 10, 14, 2), brickMat, 51, 7, -30, world);          // west wall
  add(tbox(0.5, 10, 14, 2), brickMat, 69, 7, -30, world);          // east wall
  add(tbox(18, 0.15, 14, 2), M.plank, 60, 10.6, -30, world, { cast: false }); // ceiling (planks)
  for (const bz of [-26, -30, -34]) add(tbox(18, 0.3, 0.4, 1), M.beamDark, 60, 10.2, bz, world); // ceiling beams
  // high windows on the east + west walls (daylight in, warm glass)
  for (const wx of [51.3, 68.7]) for (const wz of [-27, -33]) {
    add(tbox(0.2, 1.8, 1.4, 1), toon({ color: '#c8d8e8' }), wx, 7.5, wz, world, { cast: false });
    add(tbox(0.1, 1.8, 0.12, 1), M.beamDark, wx, 7.5, wz, world, { cast: false });
  }
  // big sliding door on the west wall (where Crick walks in from)
  add(tbox(0.3, 4.5, 2.2, 1), M.door, 51.3, 4.25, -26, world);
  add(tbox(0.1, 0.3, 2.4, 1), M.iron, 51.4, 6.6, -26, world, { cast: false }); // door rail
}
// hero vat: 22 ft tall wooden vat (r=3.5, h=7) at (60,,-31), staves + 3 iron hoops
const vatMat = texM(P.planks(1), 6, 1);
const vat = add(new THREE.CylinderGeometry(3.5, 3.7, 7, 24), vatMat, 60, 5.5, -31, world);
const vatHoops = [];
for (const hy of [3.6, 5.5, 7.4]) {
  const hoop = add(new THREE.TorusGeometry(3.58, 0.13, 10, 40), M.iron, 60, hy, -31, world, { cast: false });
  hoop.rotation.x = Math.PI / 2; vatHoops.push(hoop);
}
// the slipping hoop: the middle hoop slides down the vat's side (f300-330) and drops to the floor
const slipHoop = add(new THREE.TorusGeometry(3.58, 0.13, 10, 40), M.iron, 60, 5.5, -31, world, { cast: false });
slipHoop.rotation.x = Math.PI / 2;
slipHoop.visible = false; // only the slipping hoop shows during shots 2-3; the static middle hoop hides after f263
// two smaller vats behind + barrels + ladders + platform (set dressing, all in frame in the wide)
add(new THREE.CylinderGeometry(2.2, 2.3, 5, 20), texM(P.planks(3), 4, 1), 66.5, 4.5, -34, world);
add(new THREE.CylinderGeometry(2.2, 2.3, 5, 20), texM(P.planks(5), 4, 1), 53.5, 4.5, -34, world);
for (const hy of [3, 4.6]) for (const [vx, vz, vr] of [[66.5, -34, 2.25], [53.5, -34, 2.25]]) {
  const h = add(new THREE.TorusGeometry(vr, 0.1, 8, 32), M.iron, vx, hy, vz, world, { cast: false }); h.rotation.x = Math.PI / 2;
}
const barrelGeo = new THREE.CylinderGeometry(0.5, 0.45, 1.1, 12);
for (const [bx, bz, by, ry] of [[52.5, -33, 2.55, 0], [53.7, -33, 2.55, 0.4], [53.1, -33, 3.65, 0.2], [67.5, -25, 2.55, 0], [66.3, -25.8, 2.55, 0.3], [65, -36, 2.55, 0], [55, -36, 2.55, 0.5]]) { // round 3: the first stack stood between the camera and Crick on the platform and hid his lower body
  const b = add(barrelGeo, M.wood, bx, by, bz, world); b.rotation.y = ry;
  add(new THREE.TorusGeometry(0.5, 0.05, 6, 16), M.iron, bx, by + 0.3, bz, world, { cast: false }).rotation.x = Math.PI / 2;
}
// ladders leaning on the hero vat (south face) and the east vat — saved so worldState can
// TIP THEM OVER when the vat bursts (round 1: with the vat hidden they floated in mid-air)
const ladders = [];
for (const [lx, lz, ry] of [[57, -28.2, 0.5], [64.5, -32.5, -0.9]]) {
  const lad = new THREE.Group(); lad.position.set(lx, 2, lz); lad.rotation.y = ry; lad.rotation.x = -0.28; world.add(lad);
  ladders.push(lad);
  for (const s of [-1, 1]) add(tbox(0.08, 6.5, 0.08, 1), M.beam, s * 0.3, 3.25, 0, lad);
  for (let k = 0; k < 8; k++) add(tbox(0.6, 0.07, 0.07, 1), M.beam, 0, 0.6 + k * 0.75, 0, lad);
}
// platform where Crick stands (30 ft from the vat in the record; here 5 m, in frame): top y=3.2
add(tbox(2.2, 1.2, 2.2, 1), M.plank, 55.5, 2.6, -27, world);
add(tbox(2.4, 0.15, 2.4, 1), M.beamDark, 55.5, 3.25, -27, world);
for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.12, 1.2, 0.12, 1), M.beam, 55.5 + sx, 2.6, -27 + sz, world);
// steps up to the platform
for (let k = 0; k < 3; k++) add(tbox(0.8, 0.4, 0.35, 1), M.plank, 55.5, 2.2 + k * 0.4, -25.6 + k * 0.35, world);
// workbench with tools + a coil of rope (foreground dressing, south-east of the vat)
add(tbox(2.4, 0.15, 1, 1), M.plank, 65.5, 2.9, -25, world);
for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.1, 0.9, 0.1, 1), M.beam, 65.5 + sx * 1.05, 2.45, -25 + sz * 0.4, world);
add(new THREE.TorusGeometry(0.4, 0.12, 8, 20), toon({ color: '#a88a5a' }), 65.5, 3.05, -25, world, { cast: false }).rotation.x = Math.PI / 2;
// burst staves: 10 planks arranged around the vat that FLY outward on real gravity at f540
const staves = [];
for (let i = 0; i < 10; i++) {
  const a = (i / 10) * Math.PI * 2;
  const s = add(tbox(0.6, 6.5, 0.18, 1), M.plank, 60 + Math.cos(a) * 3.5, 5.5, -31 + Math.sin(a) * 3.5, world, { cast: false });
  s.userData.v = [Math.cos(a) * (3 + (i % 3)), 6 + (i % 4), Math.sin(a) * (3 + (i % 3))]; // round 2: slower — the old v=9+ flew out of the frame in under a second
  // round 3: each stave tumbles differently — identical spins made them read as a fence of planks
  s.rotation.set((i % 3 - 1) * 0.35, 0, (i % 2 ? 0.3 : -0.25));
  s.userData.spin = [0.04 + 0.03 * (i % 3), 0.06 + 0.04 * (i % 4)];
  s.visible = false; staves.push(s);
}
// burst hoops: the 3 iron hoops fly off and spin (gravity, like the staves)
const hoopFly = [];
for (let i = 0; i < 3; i++) {
  const h = add(new THREE.TorusGeometry(3.58, 0.13, 10, 40), M.iron, 60, 3.6 + i * 1.9, -31, world, { cast: false });
  h.rotation.x = Math.PI / 2;
  h.userData.v = [(i - 1) * 2.5, 5 + i * 1.5, (i % 2 ? -3.5 : 3)]; // round 2: slower — the old hoops flew up to the ceiling and filled the frame as giant arcs
  h.visible = false; hoopFly.push(h);
}

// ---------- Storehouse desk (shot 4) ----------
// Room x 56..64, z 16..24 (open to the south where the camera sits), desk at (60,2,20).
{
  add(tbox(9, 0.1, 14, 2), plasterFloorMat, 60, 1.96, 22.5, world, { cast: false });
  add(tbox(9, 7, 0.4, 2), M.plaster, 60, 5.5, 16, world);          // north wall
  add(tbox(0.4, 7, 8, 2), M.plaster, 56, 5.5, 20, world);          // west wall
  add(tbox(0.4, 7, 8, 2), M.plaster, 64, 5.5, 20, world);          // east wall
  for (const bz of [18, 22]) add(tbox(9, 0.2, 0.3, 1), M.beam, 60, 6.8, bz, world); // ceiling beams
  // bookshelf on the north wall: shelves + rows of ledger books
  add(tbox(3, 0.12, 0.5, 1), M.plank, 57.5, 3.2, 16.4, world);
  add(tbox(3, 0.12, 0.5, 1), M.plank, 57.5, 4.6, 16.4, world);
  for (let k = 0; k < 8; k++) add(tbox(0.3, 0.9, 0.35, 1), toon({ color: ['#7a3a2a', '#3a5a7a', '#5a6a3a', '#8a6a3a'][k % 4] }), 56.4 + k * 0.36, 3.7, 16.4, world, { cast: false });
  for (let k = 0; k < 6; k++) add(tbox(0.3, 0.9, 0.35, 1), toon({ color: ['#3a5a7a', '#7a3a2a', '#8a6a3a'][k % 3] }), 56.5 + k * 0.36, 5.1, 16.4, world, { cast: false });
  // desk: top + legs + modesty panel; Crick leans over it from the north (z=18.6)
  add(tbox(2.4, 0.12, 1.2, 1), M.plank, 60, 2.9, 20, world);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.12, 0.9, 0.12, 1), M.beam, 60 + sx * 1.05, 2.45, 20 + sz * 0.5, world);
  add(tbox(2.4, 0.9, 0.08, 1), M.plank, 60, 2.45, 20.55, world);
  // desk set: the note (paper, centre), spare papers, quill, ink pot, candle
  add(tbox(0.5, 0.02, 0.65, 1), toon({ color: '#f2ead8' }), 60, 2.98, 20.1, world, { cast: false });
  add(tbox(0.45, 0.02, 0.6, 1), toon({ color: '#e8dfc8' }), 59.3, 2.98, 19.7, world, { cast: false });
  const deskQuill = add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), toon({ color: '#f4f6fa' }), 60.4, 2.99, 20.3, world, { cast: false });
  deskQuill.rotation.z = Math.PI / 2; deskQuill.rotation.y = 0.7;
  add(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 8), toon({ color: '#1a1a22' }), 59.4, 3.04, 20.4, world, { cast: false });
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 10), toon({ color: '#f2ead8' }), 60.8, 3.08, 19.6, world, { cast: false });
  // rug under the desk + a stool beside it
  add(tbox(3.2, 0.06, 2.6, 1), toon({ color: '#8a3a30' }), 60, 2.03, 20, world);
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 12), M.wood, 58.3, 2.25, 21.5, world);
}

// ---------- Basement wake room (shot 8) ----------
// Room x -64.5..-55.5, z -34..-24 (open to the south where the camera sits). Door on the NORTH
// wall (x -62..-60) — water creeps in from behind the table, in full view of the camera.
{
  add(tbox(10, 0.1, 13, 2), plasterFloorMat, -60, 1.96, -28, world, { cast: false });
  add(tbox(3.5, 7, 0.4, 2), M.plaster, -62.75, 5.5, -34, world);   // north wall, west of the door
  add(tbox(3.5, 7, 0.4, 2), M.plaster, -57.25, 5.5, -34, world);   // north wall, east of the door
  add(tbox(2, 2.5, 0.4, 2), M.plaster, -60, 6.75, -34, world);     // lintel above the door
  add(tbox(0.4, 7, 10, 2), M.plaster, -64.5, 5.5, -29, world);     // west wall
  add(tbox(0.4, 7, 10, 2), M.plaster, -55.5, 5.5, -29, world);     // east wall
  // ceiling beams: the z=-26 beam sits at y=7.6, clear of the dead plaque's sightline — at 6.8
  // it crossed the frame's top and cut the plaque in half (f760) / hid it entirely (f800)
  add(tbox(10, 0.2, 0.3, 1), M.beam, -60, 7.6, -26, world);
  for (const bz of [-30, -33]) add(tbox(10, 0.2, 0.3, 1), M.beam, -60, 6.8, bz, world); // ceiling beams
  // the door, ajar (rotated open 35°) — water comes under it
  const door = add(tbox(1.8, 4.4, 0.15, 1), M.door, -60.9, 4.2, -33.6, world);
  door.rotation.y = 0.6;
  // stairs down into the basement behind the door (a dark stairwell glimpse, not a void)
  add(tbox(2, 0.3, 1.2, 1), M.plank, -60, 2.2, -35.5, world, { cast: false });
  add(tbox(2, 0.3, 1.2, 1), M.plank, -60, 2.6, -36.2, world, { cast: false });
  // dark backing behind the stairs (round 2): the open doorway showed the green grass ground
  // plane through it — the stairwell must read as a dark interior, not a garden
  add(tbox(3, 5, 0.3, 1), toon({ color: '#241a12' }), -60, 4, -37.5, world, { cast: false });
  // table + small closed coffin + candles + chairs
  add(tbox(2.6, 0.12, 1.2, 1), M.plank, -60, 2.9, -30, world);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.12, 0.9, 0.12, 1), M.beam, -60 + sx * 1.15, 2.45, -30 + sz * 0.5, world);
  add(tbox(1.15, 0.3, 0.5, 1), toon({ color: '#3a2a1e' }), -60, 3.12, -30, world); // small closed coffin
  add(tbox(1.18, 0.08, 0.53, 1), toon({ color: '#4a3524' }), -60, 3.3, -30, world); // coffin lid
  add(tbox(0.9, 0.06, 0.4, 1), toon({ color: '#f2ead8' }), -60, 3.3, -30, world, { cast: false }); // white cloth under the coffin
  for (const [cx, cz] of [[-61, -30.4], [-59, -29.6]]) {
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 10), toon({ color: '#f2ead8' }), cx, 3.08, cz, world, { cast: false });
  }
  // chairs around the table (seat + back)
  for (const [cx, cz, ry] of [[-61.3, -28.6, 0.3], [-58.7, -28.6, -0.3], [-61.3, -31.4, 2.8], [-58.7, -31.4, -2.8], [-60, -33, 3.14]]) { // round 2: chairs pulled in with the mourners (frame at z=-28.6 is only x -61.5..-58.5)
    const ch = new THREE.Group(); ch.position.set(cx, 2, cz); ch.rotation.y = ry; world.add(ch);
    add(tbox(0.5, 0.08, 0.5, 1), M.wood, 0, 0.45, 0, ch);
    add(tbox(0.5, 0.9, 0.08, 1), M.wood, 0, 0.9, -0.22, ch);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.06, 0.45, 0.06, 1), M.beam, sx * 0.2, 0.22, sz * 0.2, ch);
  }
  // side chest with candles + a framed picture on the west wall + a rug
  add(tbox(1.4, 0.7, 0.8, 1), M.wood, -63.5, 2.35, -26, world);
  for (const cx of [-63.8, -63.2]) {
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 10), toon({ color: '#f2ead8' }), cx, 2.82, -26, world, { cast: false });
  }
  add(tbox(1.2, 0.9, 0.1, 1), M.beamDark, -64.2, 4.5, -29, world, { cast: false });
  add(tbox(1.0, 0.7, 0.06, 1), toon({ color: '#7a6a4a' }), -64.2, 4.5, -28.95, world, { cast: false });
  add(tbox(3.4, 0.06, 2.6, 1), toon({ color: '#6a3a30' }), -60, 2.03, -30, world);
}
// creeping water: a brown sheet that grows south from under the door across the wake-room floor
const creepTex = P.tex(P.beerWave(43), 2, 4); creepTex.wrapS = creepTex.wrapT = THREE.RepeatWrapping;
const creepWater = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1), new THREE.MeshBasicMaterial({ map: creepTex, transparent: true, opacity: 0.95, fog: true }));
creepWater.rotation.x = -Math.PI / 2; creepWater.position.set(-60, 2.06, -33.5); creepWater.userData.ndSkip = true; creepWater.visible = false; scene.add(creepWater);
// warm candle glow over the wake table (flickers in worldState)
const wakeGlow = billboard(P.radial('255,180,90', 0.55), 4, 3, -60, 3.8, -30);
wakeGlow.material.opacity = 0;

// ---------- Inquest room, St Giles workhouse (shot 9) ----------
// Room x -64.5..-55.5, z 16..26 (open to the south where the camera sits). Long table along z;
// coroner at the north end, jurors along the sides.
{
  add(tbox(10, 0.1, 13, 2), stoneFloorMat, -60, 1.96, 21.5, world, { cast: false });
  add(tbox(10, 7, 0.4, 2), M.plaster, -60, 5.5, 16, world);        // north wall
  add(tbox(0.4, 7, 10, 2), M.plaster, -64.5, 5.5, 21, world);      // west wall
  add(tbox(0.4, 7, 10, 2), M.plaster, -55.5, 5.5, 21, world);      // east wall
  for (const bz of [18, 22, 25]) add(tbox(10, 0.2, 0.3, 1), M.beam, -60, 6.8, bz, world); // ceiling beams
  // window in the north wall (daylight) + a notice board beside it
  add(tbox(2.2, 1.8, 0.2, 1), toon({ color: '#c8d8e8' }), -57.5, 4.5, 16.15, world, { cast: false });
  add(tbox(0.1, 1.8, 0.12, 1), M.plaster, -57.5, 4.5, 16.3, world); // mullion
  add(tbox(2.2, 0.1, 0.12, 1), M.plaster, -57.5, 4.5, 16.3, world);
  add(tbox(1.4, 1.0, 0.1, 1), M.beamDark, -62.5, 4.5, 16.2, world, { cast: false }); // notice board
  add(tbox(1.2, 0.8, 0.06, 1), toon({ color: '#f2ead8' }), -62.5, 4.5, 16.25, world, { cast: false }); // pinned notice
  // long table along z + benches + table set (papers, ink pots, candle, water jug)
  add(tbox(1.5, 0.12, 6.5, 1), M.plank, -60, 2.9, 21.5, world);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.12, 0.9, 0.12, 1), M.beam, -60 + sx * 0.6, 2.45, 21.5 + sz * 3, world);
  add(tbox(0.5, 0.45, 2.2, 1), M.wood, -62.2, 2.22, 21.5, world); // west bench
  add(tbox(0.5, 0.45, 2.2, 1), M.wood, -57.8, 2.22, 21.5, world); // east bench
  add(tbox(0.5, 0.45, 1.2, 1), M.wood, -60, 2.22, 25.5, world);   // south bench
  for (const [px, pz, ry] of [[-60.4, 19.5, 0.2], [-59.6, 21, -0.3], [-60.3, 23, 0.5], [-59.7, 24, -0.1]]) {
    const pp = add(tbox(0.45, 0.02, 0.6, 1), toon({ color: '#f2ead8' }), px, 2.98, pz, world, { cast: false }); pp.rotation.y = ry;
  }
  for (const [ix, iz] of [[-60.5, 20.5], [-59.5, 22.5]]) add(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 8), toon({ color: '#1a1a22' }), ix, 3.04, iz, world, { cast: false });
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 10), toon({ color: '#f2ead8' }), -60.5, 3.08, 19.2, world, { cast: false });
  add(new THREE.CylinderGeometry(0.11, 0.14, 0.4, 8), toon({ color: '#2a4a2a' }), -59.5, 3.17, 24.5, world, { cast: false }); // water jug
  // coroner's raised desk at the north end (a small lectern so he stands above the jurors)
  add(tbox(1.6, 1.0, 0.9, 1), M.plank, -60, 2.5, 17.8, world);
  add(tbox(1.7, 0.1, 1.0, 1), M.beamDark, -60, 3.05, 17.8, world);
  add(tbox(0.5, 0.02, 0.65, 1), toon({ color: '#f2ead8' }), -60, 3.12, 17.8, world, { cast: false }); // the sheet he holds up (on the lectern)
}

// ---------- Brewery office (shot 10) ----------
// Room x -3.5..3.5, z 42..48 (open to the south where the camera sits). Counter across the room;
// clerk behind it to the north; shelves of ledgers on the north wall.
{
  add(tbox(8, 0.1, 13, 2), plasterFloorMat, 0, 1.96, 47.5, world, { cast: false });
  add(tbox(8, 7, 0.4, 2), M.plaster, 0, 5.5, 42, world);           // north wall
  add(tbox(0.4, 7, 6, 2), M.plaster, -3.5, 5.5, 45, world);        // west wall
  add(tbox(0.4, 7, 6, 2), M.plaster, 3.5, 5.5, 45, world);         // east wall
  for (const bz of [44, 47]) add(tbox(8, 0.2, 0.3, 1), M.beam, 0, 6.8, bz, world); // ceiling beams
  // shelves of ledgers on the north wall
  for (const sy of [3.4, 4.8]) {
    add(tbox(5, 0.12, 0.4, 1), M.plank, 0, sy, 42.35, world);
    for (let k = 0; k < 12; k++) add(tbox(0.35, 0.9, 0.3, 1), toon({ color: ['#7a3a2a', '#3a5a7a', '#5a6a3a', '#8a6a3a'][k % 4] }), -2.2 + k * 0.4, sy + 0.5, 42.35, world, { cast: false });
  }
  // counter across the room + ledger + coins + candle
  add(tbox(3.2, 1.0, 0.9, 1), M.plank, 0, 2.5, 45, world);
  add(tbox(3.4, 0.12, 1.05, 1), M.beamDark, 0, 3.06, 45, world); // counter top
  const ledgerTex = P.tex(P.ledgerPage(45));
  const ledger = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.95), new THREE.MeshBasicMaterial({ map: ledgerTex, fog: true }));
  ledger.rotation.x = -Math.PI / 2; ledger.rotation.z = 0.15; ledger.position.set(-0.6, 3.13, 45); ledger.userData.ndSkip = true; scene.add(ledger);
  // loose coins on the counter (gold discs)
  for (let i = 0; i < 6; i++) {
    const c = add(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 12), toon({ color: '#c9a227' }), -1.2 + (i % 3) * 0.25, 3.14, 45.2 + Math.floor(i / 3) * 0.25, world, { cast: false });
    c.rotation.y = i;
  }
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 10), toon({ color: '#f2ead8' }), 1.1, 3.24, 45.2, world, { cast: false }); // round 3: was at x=1.4, half cut by the frame's right edge
  // stool for the clerk + a strongbox under the counter
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 12), M.wood, 0, 2.25, 43.6, world);
  add(tbox(0.9, 0.5, 0.6, 1), M.iron, -1.2, 2.25, 44.2, world);
}
// the coin bag: slides across the counter toward the clerk as coinSlide goes 0 -> 1
const coinBag = new THREE.Group(); coinBag.position.set(0.8, 3.2, 45.2); scene.add(coinBag);
{
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), toon({ color: '#a88a5a' }));
  bag.scale.set(1, 0.85, 1); bag.castShadow = true; coinBag.add(bag);
  const knot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.18, 8), toon({ color: '#8a6a3a' }));
  knot.position.y = 0.22; coinBag.add(knot);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 6, 12), toon({ color: '#5a3a24' }));
  tie.rotation.x = Math.PI / 2; tie.position.y = 0.16; coinBag.add(tie);
}
// candle flames that flicker (desk, wake, inquest, office) — collected for worldState
const flickerFlames = [];
for (const [fx, fy, fz] of [[60.8, 3.3, 19.6], [-61, 3.3, -30.4], [-59, 3.3, -29.6], [-63.8, 3.04, -26], [-63.2, 3.04, -26], [-60.5, 3.3, 19.2], [1.4, 3.46, 45.2]]) {
  const fl = add(new THREE.ConeGeometry(0.05, 0.18, 6), toon({ color: '#ffc21a' }), fx, fy, fz, world, { cast: false });
  fl.userData.baseY = fy; flickerFlames.push(fl);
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
  // diegetic text: date plaque in shot 1, dead plaque in shot 8, refund plaque in shot 10
  datePlaque.material.opacity = S.id === 'street' ? 1 : 0;
  deadPlaque.material.opacity = S.id === 'wake' ? 1 : 0;
  refundPlaque.material.opacity = S.id === 'office' ? 1 : 0;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a still image
  for (const [ci, c] of clouds.entries()) {
    if (c.userData.isCloud) {
      c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    }
  }
  // street flood (shot 1 only): the beer flows — texture scrolls slowly west-to-east
  const inStreet = S.id === 'street';
  streetFlood.visible = inStreet;
  floodFoam.visible = inStreet;
  if (inStreet) {
    floodTex.offset.x = (f / 30 * 0.04) % 1;
    floodFoamTex.offset.x = (f / 30 * 0.07) % 1;
    floodFoamTex.offset.y = (f / 30 * 0.02) % 1;
  }
  // muddy street: under the wave in shot 7, and the closing shot's ground (flood gone)
  mud.visible = S.id === 'closing' || S.id === 'wall';
  for (const p of puddles) p.visible = S.id === 'closing';
  // hero vat: bulges slowly on the platform (shot 5); hidden once it bursts (shot 6)
  const burstK = S.burst;
  vat.visible = burstK < 0.05;
  vat.scale.set(1 + S.bulge * 0.06, 1 - S.bulge * 0.02, 1 + S.bulge * 0.06);
  // hoops: the static middle hoop hides during the band shot (the slipping hoop replaces it)
  vatHoops[1].visible = S.id !== 'band' && burstK < 0.05;
  vatHoops[0].visible = burstK < 0.05;
  vatHoops[2].visible = burstK < 0.05;
  // the slipping hoop: slides down the vat in shot 3 (f300-330), drops on "slip";
  // afterwards it lies on the floor by the vat (shots 5-6)
  if (S.id === 'band') {
    slipHoop.visible = true;
    slipHoop.position.set(60, 5.5 - S.slip * 3.2, -31);
    slipHoop.rotation.set(Math.PI / 2, 0, S.slip > 0.85 ? (S.slip - 0.85) * 6 : 0);
  } else if (S.id === 'platform' || S.id === 'burst') {
    slipHoop.visible = true;
    slipHoop.position.set(62.5, 2.15, -28.5);
    slipHoop.rotation.set(Math.PI / 2, 0, 0.4);
  } else {
    slipHoop.visible = false;
  }
  // burst: staves + hoops fly on real gravity (0.5*9.8*t^2) from f540; the wave surges south
  const bt = (f - BURST_F) / 30; // seconds since the burst
  const flying = S.id === 'burst' && f >= BURST_F && bt < 4;
  staves.forEach((s) => {
    if (!flying) { s.visible = false; return; }
    s.visible = true;
    const v = s.userData.v;
    s.position.set(60 + v[0] * bt, 5.5 + v[1] * bt - 4.9 * bt * bt, -31 + v[2] * bt);
    s.rotation.x += s.userData.spin[0]; s.rotation.z += s.userData.spin[1]; // per-stave tumble (round 3)
  });
  hoopFly.forEach((h) => {
    if (!flying) { h.visible = false; return; }
    h.visible = true;
    const v = h.userData.v;
    h.position.set(60 + v[0] * bt, 5.5 + v[1] * bt - 4.9 * bt * bt, -31 + v[2] * bt);
    h.rotation.x += 0.15; h.rotation.y += 0.1;
  });
  // ladders tip over away from the vat as it bursts (round 1: they floated in mid-air once the vat hid)
  ladders.forEach((l) => { l.rotation.x = -0.28 + burstK * 1.2; });
  // brewery wave: surges south out of the vat toward the camera, growing as it goes — round 2:
  // starts 2 m tall (was 1 — it read as flat floor from the low camera) and advances further
  waveBrew.g.visible = S.id === 'burst' && S.waveBrew > 0;
  if (waveBrew.g.visible) {
    const h = 2 + S.waveBrew * 3.5;
    waveBrew.g.position.set(60, 2, -29 + S.waveBrew * 8);
    waveBrew.body.scale.y = h; waveBrew.body.position.y = h / 2;
    waveBrew.crest.position.y = h + 0.1; waveBrew.top.position.y = h + 0.05;
  }
  // brewery floor pool spreads from the vat as the wave surges
  brewPool.visible = S.id === 'burst' && S.waveBrew > 0;
  if (brewPool.visible) brewPool.scale.setScalar(1 + S.waveBrew * 8);
  // street wave: rolls east from the wall down New Street, growing as it goes — round 2:
  // starts 2 m tall so it reads as a wall of beer, not a flat sheet
  waveStreet.g.visible = S.id === 'wall' && S.waveStreet > 0;
  if (waveStreet.g.visible) {
    const h = 2 + S.waveStreet * 3.5;
    waveStreet.g.position.set(-19 + S.waveStreet * 7, 2, 0); // round 5: was *15 — at f700 the wave was 19 m from the camera and filled the whole frame, hiding the houses and the fallen wall; it ends at x=-12 now, leaving the street, the houses and the fallen wall segments visible
    waveStreet.body.scale.y = h; waveStreet.body.position.y = h / 2;
    waveStreet.crest.position.y = h + 0.1; waveStreet.top.position.y = h + 0.05;
  }
  // rear wall: three segments fall toward the street (+x), staggered, as the wave hits (f611+)
  wallSegs.forEach((pivot, i) => {
    const k = Math.max(0, Math.min(1, (S.wallFall - i * 0.12) / 0.7));
    pivot.rotation.z = -k * 1.35;
  });
  wallRubble.visible = S.wallFall > 0.6;
  // wake-room water: creeps south from under the north door across the floor toward the table
  creepWater.visible = S.id === 'wake' && S.creep > 0;
  if (creepWater.visible) {
    const len = 1 + S.creep * 7; // 1 m -> 8 m long
    creepWater.scale.set(1, len, 1);
    creepWater.position.z = -33.8 + len / 2;
    creepTex.offset.y = (f / 30 * 0.05) % 1;
  }
  // wake candle glow breathes gently
  wakeGlow.material.opacity = S.id === 'wake' ? 0.5 + 0.05 * Math.sin(f * 1.7) : 0;
  // candle flames flicker (each only in its own shot)
  const flameShot = ['desk', 'wake', 'wake', 'wake', 'wake', 'inquest', 'office'];
  flickerFlames.forEach((fl, i) => {
    fl.visible = S.id === flameShot[i];
    if (fl.visible) fl.scale.y = 1 + 0.2 * Math.sin(f * 1.9 + i * 2.1);
  });
  // coin bag: slides across the office counter toward the clerk, then lifts into his hand
  coinBag.visible = S.id === 'office';
  if (coinBag.visible) {
    const k = S.coinSlide;
    coinBag.position.set(0.8 - k * 0.8, 3.2 + Math.max(0, k - 0.85) * 2, 45.2 - k * 0.9);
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
