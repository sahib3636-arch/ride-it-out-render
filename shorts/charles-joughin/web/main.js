import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { TOTAL, SCRAPE_F, FLASH_F, smooth, shotAt, camAt, dofAt, lightFor, actorsAt, worldAt, fxAt } from './story.js';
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
const hullMat = texM(P.shipSide(61), 8, 1);
const superMat = texM(P.shipDeck(62), 10, 1);
const woodFloorMat = texM(P.planks(1), 4, 2);
const plasterMat = texM(P.plaster(8), 1, 1);
const plasterWarmMat = texM(P.plaster(52, 40), 1, 1);
const woodPanelMat = texM(P.planks(11), 2, 2);
const steelDarkMat = toon({ color: '#3d4148' });
const ironMat = toon({ color: '#5c5a57' });
const brassMat = toon({ color: '#b08a4a' });
const brassDarkMat = toon({ color: '#7a5a2a' });
const darkWoodMat = toon({ color: '#4a3524' });
const funnelMat = toon({ color: '#d8a848' });
const funnelTopMat = toon({ color: '#1a1a1a' });
const hullRedMat = toon({ color: '#7a2a20' });
const whiteMat = toon({ color: '#e8e2d2' });
const iceMat = toon({ color: '#dfe8f2', emissive: '#3a4a5a', emissiveIntensity: 0.6 }); // faint emissive lift so the berg reads pale at night, not black
const iceBlueMat = toon({ color: '#a8c4dc', emissive: '#2a3a4a', emissiveIntensity: 0.5 });
const chairWoodMat = toon({ color: '#8a6a44' });
const chairCanvasMat = toon({ color: '#d8cbb2' });
const blanketMat = toon({ color: '#7a4a5a' });
const skinRedMat = toon({ color: '#c96a5a' });
const lampGlowMat = toon({ color: '#ffe8b0' });

// ---------- TERRAIN: open sea, no land ----------
// The ground plane has a big rectangular HOLE around the sea (x -400..400, z -400..200)
// so the water plane (y=0) shows where the ship sails. Every station builds its own
// explicit floor on top. No hills, mountains or trees: this is the open Atlantic.
{
  const gShape = new THREE.Shape();
  gShape.moveTo(-800, -800); gShape.lineTo(800, -800); gShape.lineTo(800, 800); gShape.lineTo(-800, 800); gShape.closePath();
  // hole: world x -400..400, z -400..200 -> shape (x, -z): y -200..400
  const hole = new THREE.Path();
  hole.moveTo(-400, -200); hole.lineTo(400, -200); hole.lineTo(400, 400); hole.lineTo(-400, 400); hole.closePath();
  gShape.holes.push(hole);
  const gGeo = new THREE.ShapeGeometry(gShape, 24);
  const uv = gGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.05, uv.getY(i) * 0.05);
  const gTex = P.tex(P.grass(6), 1, 1);
  const ground = new THREE.Mesh(gGeo, toon({ map: gTex }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 1.98; ground.receiveShadow = true; scene.add(ground);
}

// clouds + stars + moon: painted billboards far away (no fog, no ink) — they join the
// `clouds` list so renderFrame turns them to face the camera. Stars never drift.
const clouds = [];
const stars = [];
{ const r = P.rng(90);
  // stars: tiny white dots on a dome, radius 500-700, y 80-420
  for (let i = 0; i < 60; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,255,255', 0.95)), transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
    const a = r() * Math.PI * 2, d = 500 + r() * 200;
    m.position.set(Math.cos(a) * d, 80 + r() * 340, Math.sin(a) * d);
    m.scale.setScalar(1.5 + r() * 3);
    m.userData.ndSkip = true; m.userData.isStar = true; m.renderOrder = -1; scene.add(m); clouds.push(m); stars.push(m);
  }
  // the moon: a pale disc high in the east
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: P.tex(P.radial('235,240,250', 0.95)), transparent: true, opacity: 0.95, fog: false, depthWrite: false }));
  moon.position.set(-320, 260, -420); moon.scale.setScalar(34);
  moon.userData.ndSkip = true; moon.userData.isStar = true; moon.renderOrder = -1; scene.add(moon); clouds.push(moon); stars.push(moon);
  // a few dark night clouds, high up, drifting slowly
  for (let i = 0; i < 8; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.5, fog: false, depthWrite: false }));
    m.material.color.set('#2a3a5a');
    const a = r() * Math.PI * 2, d = 600 + r() * 200; m.position.set(Math.cos(a) * d, 160 + r() * 120, Math.sin(a) * d); m.scale.setScalar(180 + r() * 120);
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
// diegetic text plaques (3 total, max 1 per frame): shot 1, shot 4, shot 10.
// The date plaque is a billboard floating in front of the liner (sea camera is 72 m off,
// so it is 10 m wide to stay legible). The bakers plaque is a FLAT PLANE flush on the
// corridor's north wall (never crossed by geometry edges — the betty-lou record-plaque
// lesson). The temperature plaque is a billboard behind Joughin in the water shot.
const datePlaque = billboard(textPlaque('11:40 P.M. · 14 APRIL 1912', 1400, 256), 10, 1.83, 30, 8, -36.5); // round F: z -40 -> -36.5 (3.5 m screen-left) so the plaque clears the iceberg's left spike — the berg crossed its right end and ghosted the '1' of 1912
const tempPlaque = billboard(textPlaque('28°F / −2°C', 900, 256), 4, 1.14, -6, 4.5, -10); // frame left, clear of the ship's stern
const bakersPlaque = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5),
  new THREE.MeshBasicMaterial({ map: P.tex(textPlaque('13 BAKERS · 4 LOAVES EACH', 1200, 256)), transparent: true, fog: true }));
bakersPlaque.position.set(60, 5.5, 17.35); bakersPlaque.userData.ndSkip = true; scene.add(bakersPlaque);
for (const pl of [datePlaque, tempPlaque, bakersPlaque]) { pl.material.opacity = 0; pl.material.depthWrite = true; }

// ---------- The Titanic (shots 1, 2, 8, 9, 10) ----------
// The liner runs along z (bow z=-60, stern z=-20), group origin at midship (0,0,-40)
// so rotation.x = -rise*0.28 pivots the bow down and the stern up. Hull local y 0..6
// (waterline ~y=2), superstructure 6..9, boat deck 9.2, funnels to 15, masts to 19.
const ship = new THREE.Group(); ship.position.set(0, 0, -40); world.add(ship);
add(tbox(8, 6, 40, 8), hullMat, 0, 3, 0, ship);                 // black hull, porthole rows
add(tbox(8.15, 0.9, 40.15, 1), hullRedMat, 0, 0.9, 0, ship);    // red waterline band
{ const bow = add(new THREE.ConeGeometry(4, 8, 4), toon({ color: '#14161a' }), 0, 3, -22, ship); bow.rotation.x = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.y = 0.75; }
add(tbox(7, 3, 30, 10), superMat, 0, 7.5, 2, ship);             // white superstructure, window rows
add(tbox(7.5, 0.3, 32, 2), whiteMat, 0, 9.15, 2, ship);         // boat deck
for (const s of [-1, 1]) add(tbox(0.08, 1.1, 32, 1), ironMat, s * 3.7, 9.9, 2, ship, { cast: false }); // boat-deck rails
for (const fz of [-12, -4, 4, 12]) {                            // four funnels, buff with black tops
  add(new THREE.CylinderGeometry(1.1, 1.1, 6, 14), funnelMat, 0, 12, fz, ship);
  add(new THREE.CylinderGeometry(1.13, 1.13, 1.3, 14), funnelTopMat, 0, 14.6, fz, ship);
}
for (const mz of [-18, 18]) {                                   // two masts + crossbars
  add(new THREE.CylinderGeometry(0.14, 0.18, 10, 8), darkWoodMat, 0, 14, mz, ship, { cast: false });
  add(tbox(2.5, 0.12, 0.12, 1), darkWoodMat, 0, 17, mz, ship, { cast: false });
}
for (const [bx, bz] of [[-2.2, -8], [2.2, -8], [-2.2, 12], [2.2, 12]]) { // lifeboats on the boat deck
  add(tbox(2.2, 0.5, 0.8, 1), whiteMat, bx, 9.55, bz, ship, { cast: false });
  add(tbox(2.3, 0.12, 0.9, 1), darkWoodMat, bx, 9.85, bz, ship, { cast: false });
}
add(tbox(7.9, 5.9, 0.15, 1), toon({ color: '#14161a' }), 0, 3, 20.05, ship); // stern plate: plain black, no portholes on the stern face
// stern rail (shots 8-9): Joughin grips this on the outside of the hull. Bar at local
// y=9 (world 9 at rise 0); his hands reach it from the stern deck (world y=6).
for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.07, 0.07, 3, 8), ironMat, s * 1.2, 7.5, 20.6, ship, { cast: false });
add(tbox(3.5, 0.15, 0.15, 1), brassMat, 0, 9, 20.6, ship, { cast: false }); // wide brass bar — reads past his card on both sides
// bow foam where the hull meets the water
const bowFoam = billboard(P.radial('225,235,245', 0.55), 7, 3, 0, 0.6, -61);
bowFoam.material.opacity = 0;
// funnel smoke: grey puffs above the funnels, drifting up (exterior shots only)
const funnelSmoke = [];
for (let i = 0; i < 4; i++) {
  const sm = billboard(P.radial('120,125,135', 0.4), 5, 4, 0, 17, -52 + i * 8);
  sm.material.opacity = 0; funnelSmoke.push(sm);
}

// ---------- Iceberg (shots 1, 2) ----------
// Drifts from (14,,-48) to (5.5,,-56), meeting the bow's starboard side at f109.
const icebergGroup = new THREE.Group(); icebergGroup.position.set(14, 0, -48); icebergGroup.scale.setScalar(1.3); scene.add(icebergGroup);
{
  add(new THREE.ConeGeometry(3.5, 7, 7), iceMat, 0, 3.5, 0, icebergGroup, { cast: false });
  add(new THREE.ConeGeometry(2.5, 9, 6), iceBlueMat, 2, 4.5, -1, icebergGroup, { cast: false });
  add(new THREE.ConeGeometry(2, 5, 6), iceMat, -2.5, 2.5, 1, icebergGroup, { cast: false });
  add(tbox(7, 1.5, 5, 1), iceBlueMat, 0, 0.75, 0, icebergGroup, { cast: false });
}
// ice chunks that tumble off the berg after the scrape
const iceChunks = [];
for (let i = 0; i < 5; i++) {
  const d = add(new THREE.DodecahedronGeometry(0.25 + (i % 3) * 0.12, 0), iceMat, 4 + (i - 2) * 0.6, 4, -55, world, { cast: false });
  d.userData.v = [(i - 2) * 0.5, -0.5 - i * 0.3, -0.4 - i * 0.2];
  d.visible = false; iceChunks.push(d);
}

// ---------- Bunk cabin (shot 3) ----------
// Room x 56..64, z -33..-27 (open to the south where the camera sits), ceiling at y=8.
const bunkGroup = new THREE.Group(); scene.add(bunkGroup);
{
  add(tbox(8, 0.1, 13, 2), woodFloorMat, 60, 1.96, -26.5, bunkGroup, { cast: false }); // floor runs south to z=-20, under the camera
  add(tbox(8, 6, 0.4, 2), woodPanelMat, 60, 5, -33, bunkGroup);          // north wall
  add(tbox(0.4, 6, 6, 2), woodPanelMat, 56, 5, -30, bunkGroup);          // west wall
  add(tbox(0.4, 6, 6, 2), woodPanelMat, 64, 5, -30, bunkGroup);          // east wall
  add(tbox(8, 0.15, 6, 2), M.plank, 60, 8, -30, bunkGroup, { cast: false }); // ceiling
  for (const bz of [-28, -32]) add(tbox(8, 0.3, 0.4, 1), M.beamDark, 60, 7.7, bz, bunkGroup); // ceiling beams
  // the bunk along the north wall: frame + mattress + pillow; the blanket box on the
  // south edge hides Joughin's legs while he sits up (never lying flat)
  add(tbox(2.4, 0.5, 1.4, 1), darkWoodMat, 59.5, 2.35, -32, bunkGroup);
  add(tbox(2.3, 0.2, 1.3, 1), whiteMat, 59.5, 2.7, -32, bunkGroup);
  add(tbox(0.6, 0.25, 0.9, 1), whiteMat, 58.3, 2.85, -32, bunkGroup);
  add(tbox(1.6, 0.7, 0.5, 1), blanketMat, 59.5, 2.75, -31.3, bunkGroup);
  // shelf + the cup that slides when the ship is struck; porthole; nightstand + book
  add(tbox(2.0, 0.08, 0.4, 1), darkWoodMat, 61.5, 5.5, -32.7, bunkGroup);
  add(tbox(0.8, 0.5, 0.5, 1), darkWoodMat, 62.8, 2.25, -32.3, bunkGroup);
  add(tbox(0.5, 0.08, 0.35, 1), toon({ color: '#7a2a20' }), 62.8, 2.55, -32.3, bunkGroup, { cast: false }); // book
  // framed picture on the east wall
  add(tbox(0.7, 0.9, 0.06, 1), darkWoodMat, 63.75, 5, -28.5, bunkGroup);
  add(tbox(0.55, 0.75, 0.04, 1), toon({ color: '#c8d8e8' }), 63.7, 5, -28.5, bunkGroup, { cast: false });
}
const bunkCup = add(new THREE.CylinderGeometry(0.09, 0.07, 0.18, 10), whiteMat, 61.5, 5.65, -32.7, bunkGroup, { cast: false });
{ // porthole on the north wall: dark night glass + brass rim
  const port = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: '#0a1420', fog: true }));
  port.position.set(58.5, 5.8, -32.78); port.userData.ndSkip = true; bunkGroup.add(port);
  const rim = add(new THREE.TorusGeometry(0.5, 0.06, 8, 24), brassMat, 58.5, 5.8, -32.75, bunkGroup, { cast: false });
  rim.rotation.x = 0;
}
// the swinging lamp: group pivots at the ceiling, cord + shade + warm bulb
const bunkLamp = new THREE.Group(); bunkLamp.position.set(61, 7.9, -30); bunkGroup.add(bunkLamp);
{
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), ironMat, 0, -0.45, 0, bunkLamp, { cast: false });
  const shade = add(new THREE.ConeGeometry(0.35, 0.3, 12), brassDarkMat, 0, -1.0, 0, bunkLamp, { cast: false });
  shade.rotation.x = Math.PI;
  add(new THREE.SphereGeometry(0.14, 10, 8), lampGlowMat, 0, -1.15, 0, bunkLamp, { cast: false });
}
const bunkLampGlow = billboard(P.radial('255,200,120', 0.5), 2.5, 2, 61, 6.7, -30);
bunkLampGlow.material.opacity = 0;
// the white baker's hat on a hook on the west wall
{
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), ironMat, 56.25, 5.1, -30, bunkGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.16, 0.18, 0.3, 10), whiteMat, 56.25, 5.3, -30, bunkGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10), whiteMat, 56.25, 5.14, -30, bunkGroup, { cast: false });
}

// ---------- Bakery corridor (shot 4) ----------
// Corridor x 54..68, z 17..23 (open to the south where the camera sits), ceiling at y=7.
const corridorGroup = new THREE.Group(); scene.add(corridorGroup);
{
  add(tbox(14, 0.1, 15, 2), woodFloorMat, 61, 1.96, 24.5, corridorGroup, { cast: false }); // floor runs south to z=32, under the camera
  add(tbox(14, 5, 0.4, 2), plasterWarmMat, 61, 4.5, 17, corridorGroup);   // north wall
  add(tbox(0.4, 5, 6, 2), plasterWarmMat, 54, 4.5, 20, corridorGroup);   // west wall
  add(tbox(0.4, 5, 6, 2), plasterWarmMat, 68, 4.5, 20, corridorGroup);   // east wall
  add(tbox(14, 0.15, 6, 2), M.plank, 61, 7, 20, corridorGroup, { cast: false }); // ceiling
  for (const bx of [57, 61, 65]) add(tbox(14, 0.25, 0.35, 1), M.beamDark, bx, 6.8, 20, corridorGroup); // ceiling beams (short, along z)
  // ovens at the west end: dark steel boxes with an orange glow
  add(tbox(1.2, 2.2, 2, 1), steelDarkMat, 54.8, 3.1, 20, corridorGroup);
  add(tbox(0.9, 0.5, 0.06, 1), toon({ color: '#ff7a26' }), 55.45, 2.8, 20, corridorGroup, { cast: false }); // oven mouth, glowing
  add(new THREE.CylinderGeometry(0.25, 0.25, 3, 8), steelDarkMat, 54.8, 5.5, 20, corridorGroup, { cast: false }); // chimney
  // bread racks on the north wall: shelves with rows of loaves
  for (const rx of [57.5, 63.5]) {
    for (let s = 0; s < 3; s++) {
      add(tbox(2.4, 0.08, 0.5, 1), darkWoodMat, rx, 3 + s * 1.1, 17.4, corridorGroup);
      for (let k = 0; k < 4; k++) add(tbox(0.34, 0.14, 0.2, 1), toon({ color: k % 2 ? '#c98a4a' : '#b87a3e' }), rx - 0.9 + k * 0.6, 3.12 + s * 1.1, 17.4, corridorGroup, { cast: false });
    }
  }
  // wall lamps along the north wall
  for (const lx of [56, 66]) { // kept clear of the plaque (round D: the middle lamp covered 'V' in LOAVES)
    add(new THREE.SphereGeometry(0.2, 10, 8), lampGlowMat, lx, 5.5, 17.3, corridorGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 6), ironMat, lx, 5.8, 17.3, corridorGroup, { cast: false });
  }
  // stairs at the east end, where Joughin points the bakers up
  for (let i = 0; i < 3; i++) add(tbox(0.5, 0.3, 1.2, 1), darkWoodMat, 67.2 + i * 0.35, 2.15 + i * 0.3, 20, corridorGroup);
  add(tbox(0.1, 1.0, 1.2, 1), brassMat, 67.9, 3.4, 20, corridorGroup, { cast: false }); // stair rail
}
const ovenGlow = billboard(P.radial('255,140,40', 0.6), 3, 2.5, 55.6, 3, 20);
ovenGlow.material.opacity = 0;

// ---------- Boat deck (shot 5) ----------
// Deck x -67..-53, z -34..-26, open to the south (camera at z=-15). Lifeboat 10 hangs
// at the south edge (z=-25.2) and lowers f382-412. The floor has a GAP at x -62..-58
// south of the deck edge so the lowering boat never intersects the floor slab.
const boatDeckGroup = new THREE.Group(); scene.add(boatDeckGroup);
{
  add(tbox(14, 0.1, 8, 2), woodFloorMat, -60, 1.96, -30, boatDeckGroup, { cast: false }); // main deck floor
  add(tbox(5, 0.1, 12, 2), woodFloorMat, -64.5, 1.96, -20, boatDeckGroup, { cast: false }); // south strip, west of the boat gap
  add(tbox(5, 0.1, 12, 2), woodFloorMat, -55.5, 1.96, -20, boatDeckGroup, { cast: false }); // south strip, east of the boat gap
  add(tbox(4, 0.1, 6, 2), woodFloorMat, -60, 1.96, -17, boatDeckGroup, { cast: false }); // floor over the gap's south end (z -20..-14) — the boat lowers through the north end only
  add(tbox(14, 5, 0.4, 2), superMat, -60, 4.5, -34, boatDeckGroup);       // superstructure wall (north)
  add(tbox(0.4, 5, 8, 2), superMat, -67, 4.5, -30, boatDeckGroup);       // west wall
  add(tbox(0.4, 5, 8, 2), superMat, -53, 4.5, -30, boatDeckGroup);       // east wall
  // a funnel base looming behind the north wall
  add(new THREE.CylinderGeometry(1.1, 1.1, 4, 14), funnelMat, -56, 9, -36, boatDeckGroup);
  add(new THREE.CylinderGeometry(1.13, 1.13, 1, 14), funnelTopMat, -56, 11.4, -36, boatDeckGroup);
  // south rail (the boat hangs just outside it) + side rails
  for (let x = -67; x <= -53; x += 2) add(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), ironMat, x, 2.55, -26, boatDeckGroup, { cast: false });
  add(tbox(14, 0.08, 0.08, 1), ironMat, -60, 3.1, -26, boatDeckGroup, { cast: false });
  for (const s of [-1, 1]) add(tbox(0.08, 0.08, 8, 1), ironMat, s * 7 + -60, 3.1, -30, boatDeckGroup, { cast: false });
  // a coil of rope + a bucket + a lantern on a post, set dressing
  const coil = add(new THREE.TorusGeometry(0.4, 0.12, 8, 20), toon({ color: '#c9b48a' }), -63, 2.15, -28, boatDeckGroup, { cast: false });
  coil.rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.18, 0.14, 0.3, 10), ironMat, -56.5, 2.2, -28.5, boatDeckGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), ironMat, -54.5, 3.1, -27, boatDeckGroup, { cast: false });
  add(new THREE.SphereGeometry(0.18, 10, 8), lampGlowMat, -54.5, 4.3, -27, boatDeckGroup, { cast: false });
}
// davits + Lifeboat 10. The boat group origin is its floor (passengers stand at boatY).
const lifeboat = new THREE.Group(); lifeboat.position.set(-61, 3.4, -25.2); boatDeckGroup.add(lifeboat); // west, so Joughin stands beside it, not behind it
{
  add(tbox(3.2, 0.9, 1.3, 1), whiteMat, 0, 0.2, 0, lifeboat);     // hull (3.2 m, fits the frame)
  add(tbox(3.3, 0.12, 1.4, 1), darkWoodMat, 0, 0.68, 0, lifeboat); // rim
  for (const s of [-1, 1]) { const wedge = add(tbox(0.6, 0.7, 1.2, 1), whiteMat, s * 1.7, 0.2, 0, lifeboat); wedge.rotation.z = s * 0.5; }
  for (const bx of [-1, 0, 1]) add(tbox(1.0, 0.08, 1.1, 1), darkWoodMat, bx, 0.15, 0, lifeboat, { cast: false }); // thwarts
}
const davitRopes = [];
for (const dx of [-62.4, -59.6]) {
  add(new THREE.CylinderGeometry(0.09, 0.09, 4, 8), ironMat, dx, 4, -26.5, boatDeckGroup); // davit post
  add(tbox(0.12, 0.12, 1.4, 1), ironMat, dx, 6, -26, boatDeckGroup); // davit arm reaching south
  const rope = add(new THREE.CylinderGeometry(0.025, 0.025, 1, 6), toon({ color: '#c9b48a' }), dx, 5, -25.4, boatDeckGroup, { cast: false });
  rope.userData.dx = dx; davitRopes.push(rope);
}

// ---------- Promenade deck (shots 6, 7) ----------
// Deck x -67..-53, z 17..23, open to the south (camera at z=26.5-29). The north rail
// (z=17) is the sea side: chairs fly over it into the water (z 13-14). The cabin nook
// is a corner structure at the east end (north + east walls, ceiling, open south + west).
const promenadeGroup = new THREE.Group(); scene.add(promenadeGroup);
{
  add(tbox(14, 0.1, 15, 2), woodFloorMat, -60, 1.96, 24.5, promenadeGroup, { cast: false }); // floor runs south to z=32, under the camera
  // north rail (sea side)
  for (let x = -67; x <= -53; x += 2) add(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), ironMat, x, 2.55, 17, promenadeGroup, { cast: false });
  add(tbox(14, 0.08, 0.08, 1), ironMat, -60, 3.1, 17, promenadeGroup, { cast: false });
  // west end wall with a door
  add(tbox(0.4, 5, 6, 2), superMat, -67, 4.5, 20, promenadeGroup);
  add(tbox(1.2, 2.6, 0.12, 1), darkWoodMat, -66.75, 3.3, 20, promenadeGroup);
  // cabin nook at the east end: north wall segment + east wall + ceiling (open south + west)
  add(tbox(2.4, 5, 0.4, 2), woodPanelMat, -54.2, 4.5, 17, promenadeGroup);
  add(tbox(0.4, 5, 6, 2), woodPanelMat, -53, 4.5, 20, promenadeGroup);
  add(tbox(2.4, 0.15, 6, 2), M.plank, -54.2, 7, 20, promenadeGroup, { cast: false });
  // a small table + glass in the nook (the drink is in his hand; the table holds the bottle)
  add(tbox(0.9, 0.08, 0.6, 1), darkWoodMat, -54.5, 2.7, 18.2, promenadeGroup);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.07, 0.7, 0.07, 1), darkWoodMat, -54.5 + sx * 0.4, 2.35, 18.2 + sz * 0.25, promenadeGroup);
  add(new THREE.CylinderGeometry(0.09, 0.11, 0.35, 10), toon({ color: '#2a4a2a' }), -54.3, 2.95, 18.2, promenadeGroup, { cast: false }); // bottle
  // wall lamps along the deck
  for (const lx of [-58, -62, -66]) {
    add(new THREE.SphereGeometry(0.18, 10, 8), lampGlowMat, lx, 5.2, 22.7, promenadeGroup, { cast: false });
  }
  // a bench + a rope coil so the deck is not bare in the drink shot
  add(tbox(2.0, 0.15, 0.6, 1), M.plank, -58, 2.6, 22.2, promenadeGroup);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.1, 0.6, 0.1, 1), M.beam, -58 + sx * 0.8, 2.3, 22.2 + sz * 0.2, promenadeGroup);
  const coilP = add(new THREE.TorusGeometry(0.4, 0.12, 8, 20), toon({ color: '#c9b48a' }), -64, 2.15, 21.5, promenadeGroup, { cast: false });
  coilP.rotation.x = Math.PI / 2;
  // empty davits at the west end (a boat already gone)
  for (const dx of [-65.5, -64]) {
    add(new THREE.CylinderGeometry(0.09, 0.09, 4, 8), ironMat, dx, 4, 18, promenadeGroup);
    add(tbox(0.12, 0.12, 1.2, 1), ironMat, dx, 6, 17.6, promenadeGroup);
  }
}
// deck chairs: a stack + the flying chairs. makeChair origin = base (floor contact).
const makeChair = () => {
  const g = new THREE.Group();
  add(tbox(0.55, 0.06, 0.5, 1), chairCanvasMat, 0, 0.45, 0, g);
  const back = add(tbox(0.55, 0.7, 0.06, 1), chairCanvasMat, 0, 0.8, -0.26, g); back.rotation.x = -0.3;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.06, 0.45, 0.06, 1), chairWoodMat, sx * 0.24, 0.22, sz * 0.2, g, { cast: false });
  for (const s of [-1, 1]) add(tbox(0.06, 0.06, 0.5, 1), chairWoodMat, s * 0.24, 0.62, 0, g, { cast: false });
  return g;
};
const chairStack = [];
for (let i = 0; i < 3; i++) { const ch = makeChair(); ch.position.set(-63.5, DECK + i * 0.12, 19.5); ch.rotation.y = 0.3 * i; promenadeGroup.add(ch); chairStack.push(ch); }
const flyChairs = []; // chairs that fly over the rail: [group, startX, landX, landZ]
for (let i = 0; i < 4; i++) { const ch = makeChair(); ch.position.set(-62 - i * 0.3, DECK, 18.5); promenadeGroup.add(ch); flyChairs.push([ch, i === 0 ? -60.5 : -61.5 - (i - 1) * 1, -61 - i * 1.2, 13.5 - (i % 2) * 0.8]); } // chair 0 leaves from his hands
// chairs bobbing on the water near Joughin in the tread shot (exterior station)
const treadChairs = [];
for (let i = 0; i < 3; i++) { const ch = makeChair(); ch.position.set([2.5, -2.5, 4][i], 0.35, [-1.5, 1, 2][i]); ch.rotation.y = i * 1.1; world.add(ch); treadChairs.push(ch); }

// ---------- Overturned Collapsible B (shot 10) ----------
// An upturned boat hull at (18,, -12), two men standing on it (actors in story.js).
const collapsibleB = new THREE.Group(); collapsibleB.position.set(-8, 0, -8); scene.add(collapsibleB);
{
  add(tbox(3.5, 0.6, 1.3, 1), darkWoodMat, 0, 0.3, 0, collapsibleB);
  const dome = add(new THREE.CylinderGeometry(0.65, 0.65, 3.5, 10), darkWoodMat, 0, 0.55, 0, collapsibleB, { cast: false });
  dome.rotation.z = Math.PI / 2; dome.scale.y = 0.5;
}

// ---------- Rescue deck (shot 11) ----------
// Deck corner x 54..66, z 57..63, open to the south (camera at z=67). Dawn sea behind.
const rescueGroup = new THREE.Group(); scene.add(rescueGroup);
{
  add(tbox(12, 0.1, 13, 2), woodFloorMat, 60, 1.96, 63.5, rescueGroup, { cast: false }); // floor runs south to z=70, under the camera
  add(tbox(12, 5, 0.4, 2), superMat, 60, 4.5, 57, rescueGroup);         // superstructure wall (north)
  add(tbox(0.4, 5, 6, 2), superMat, 54, 4.5, 60, rescueGroup);         // west wall
  // bench + blanket box (hides his legs while he sits wrapped) + swollen feet in front
  add(tbox(1.8, 0.25, 0.7, 1), darkWoodMat, 60, 2.55, 60, rescueGroup);
  add(tbox(1.8, 0.9, 0.15, 1), darkWoodMat, 60, 3.1, 59.6, rescueGroup);
  for (const s of [-1, 1]) add(tbox(0.12, 0.55, 0.6, 1), darkWoodMat, 60 + s * 0.8, 2.25, 60, rescueGroup);
  add(tbox(1.8, 0.7, 0.6, 1), blanketMat, 60, 2.65, 61, rescueGroup);
  // a life-ring on the north wall + a coiled rope + a lantern
  const ring = add(new THREE.TorusGeometry(0.45, 0.12, 8, 20), whiteMat, 62.5, 5, 57.3, rescueGroup, { cast: false });
  ring.rotation.x = 0;
  const coil2 = add(new THREE.TorusGeometry(0.4, 0.12, 8, 20), toon({ color: '#c9b48a' }), 63.5, 2.15, 62, rescueGroup, { cast: false });
  coil2.rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), ironMat, 56, 3.1, 62.5, rescueGroup, { cast: false });
  add(new THREE.SphereGeometry(0.18, 10, 8), lampGlowMat, 56, 4.3, 62.5, rescueGroup, { cast: false });
  // south rail (deck edge, behind the feet from the camera)
  for (let x = 54; x <= 66; x += 2) add(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), ironMat, x, 2.55, 63.5, rescueGroup, { cast: false });
  add(tbox(12, 0.08, 0.08, 1), ironMat, 60, 3.1, 63.5, rescueGroup, { cast: false });
}
// the swollen feet: two bare, round, red feet sticking out toward the camera
const swollenFeet = [];
for (const [fx, tilt] of [[59.6, -0.15], [60.4, 0.15]]) {
  const foot = add(new THREE.SphereGeometry(0.24, 12, 10), skinRedMat, fx, 2.25, 61.8, rescueGroup, { cast: false });
  foot.scale.set(1, 0.55, 1.6); foot.rotation.y = tilt; foot.rotation.x = 0.2;
  swollenFeet.push(foot);
  for (let t = 0; t < 3; t++) { // toes
    const toe = add(new THREE.SphereGeometry(0.06, 8, 6), skinRedMat, fx - 0.12 + t * 0.12, 2.2, 62.2, rescueGroup, { cast: false });
    toe.scale.set(1, 0.8, 1.2);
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
  // sets are gated to their own shots (round A: the boat-deck set showed across the water
  // in the promenade shot, and the bunk cabin showed in the sea shot)
  bunkGroup.visible = S.id === 'bunk';
  corridorGroup.visible = S.id === 'bakers';
  boatDeckGroup.visible = S.id === 'boat';
  promenadeGroup.visible = S.id === 'drink' || S.id === 'chairs';
  rescueGroup.visible = S.id === 'rescue';
  // diegetic text: date plaque in shot 1, bakers plaque in shot 4, temperature plaque in shot 10
  datePlaque.material.opacity = S.id === 'sea' ? 1 : 0;
  bakersPlaque.material.opacity = S.id === 'bakers' ? 1 : 0;
  tempPlaque.material.opacity = S.id === 'tread' ? 1 : 0;
  // stars + moon: full in the night shots, fading as dawn breaks (tread blends f700-744)
  const starK = S.id === 'rescue' ? 0.15 : S.id === 'tread' ? 1 - 0.85 * smooth(clamp((f - 700) / 44)) : 1;
  for (const st of stars) st.material.opacity = 0.9 * starK;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a still image
  for (const [ci, c] of clouds.entries()) {
    if (c.userData.isCloud) {
      c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
      c.material.opacity = 0.5 * (S.id === 'rescue' ? 0.4 : 1);
    }
  }
  // the ship: level in shots 1-2, then the stern rises and the bow goes down (shots 8-9).
  // Pivot at midship (0,0,-40): rotation.x = -rise*0.28 lifts the stern ~6.4 m.
  const inExterior = ['sea', 'scrape', 'run', 'ride', 'tread'].includes(S.id);
  ship.visible = inExterior;
  ship.rotation.x = -S.rise * 0.28;
  ship.position.y = -S.rise * 0.8;
  // bow foam + funnel smoke only while the ship is level and steaming (shots 1-2)
  bowFoam.material.opacity = (S.id === 'sea' || S.id === 'scrape') ? 0.55 : 0;
  funnelSmoke.forEach((sm, i) => {
    const on = S.id === 'sea' || S.id === 'scrape';
    sm.material.opacity = on ? 0.3 : 0;
    if (on) sm.position.y = 17 + ((f / 30 * 0.8 + i * 0.9) % 3);
  });
  // the iceberg drifts in and meets the bow at f109; ice chunks tumble after the scrape
  icebergGroup.visible = S.id === 'sea' || S.id === 'scrape';
  icebergGroup.position.x = 14 - S.iceberg * 8.5;
  icebergGroup.position.z = -48 - S.iceberg * 8;
  const bt = (f - SCRAPE_F) / 30; // seconds since the scrape
  iceChunks.forEach((d) => {
    const on = S.id === 'scrape' && f >= SCRAPE_F && bt < 3;
    d.visible = on;
    if (on) {
      const v = d.userData.v;
      d.position.set((d.userData.x0 ?? (d.userData.x0 = d.position.x)), 4 + v[1] * bt - 4.9 * bt * bt, -55 + v[2] * bt);
      d.rotation.x += 0.1; d.rotation.z += 0.07;
    }
  });
  // the bunk: the cup slides along the shelf after the jolt; the lamp swings, decaying
  bunkCup.visible = S.id === 'bunk';
  bunkCup.position.x = 61.5 + S.cupSlide * 0.8;
  bunkLamp.visible = S.id === 'bunk';
  bunkLamp.rotation.z = S.lampSwing * 0.15;
  bunkLampGlow.material.opacity = S.id === 'bunk' ? 0.5 + 0.1 * Math.sin(f * 2.1) : 0;
  // the bakery ovens glow and flicker (shot 4 only)
  ovenGlow.material.opacity = S.id === 'bakers' ? 0.5 + 0.15 * Math.sin(f * 0.7) : 0;
  // Lifeboat 10 lowers away f382-412; the davit ropes lengthen with it
  const inBoat = S.id === 'boat';
  lifeboat.visible = inBoat;
  if (inBoat) {
    const boatY = 3.4 - S.lower * 3.2;
    lifeboat.position.y = boatY;
    for (const rope of davitRopes) {
      rope.visible = true;
      const len = Math.max(0.2, 5.3 - boatY); // davit arm (y=6) to the boat's rim (boatY+0.7)
      rope.scale.y = len;
      rope.position.y = 6 - len / 2;
    }
  } else {
    for (const rope of davitRopes) rope.visible = false;
  }
  // the first chair heaves over the rail in shot 6 (throwK), more chairs fly in shot 7
  // (chairsFly, staggered). Each chair arcs over the rail and down to the water, then bobs.
  const flyOn = S.id === 'drink' || S.id === 'chairs' || S.id === 'tread';
  flyChairs.forEach(([ch, sx, lx, lz], i) => {
    const p = i === 0 ? S.throwK : clamp((S.chairsFly - i * 0.22) / 0.5);
    const on = flyOn && p > 0;
    ch.visible = on;
    if (!on) return;
    if (p < 1) {
      ch.position.set(sx + (lx - sx) * p, 2.5 + Math.sin(p * Math.PI) * 1.5 - p * 2.1, 18.5 + (lz - 18.5) * p);
      ch.rotation.x = p * 2; ch.rotation.z = p * 0.8;
    } else {
      ch.position.set(lx, 0.4 + 0.07 * Math.sin(f * 0.2 + i), lz);
      ch.rotation.set(0.2, i * 1.1, 0.1 * Math.sin(f * 0.15 + i));
    }
  });
  // the chair stack is full in shot 6, one chair short after the first heave
  chairStack.forEach((ch, i) => { ch.visible = S.id === 'drink' || S.id === 'chairs' ? (i > 0 || S.throwK < 0.9) : S.id !== 'tread'; });
  // chairs bobbing on the water near Joughin (tread shot) + the overturned Collapsible B
  const inTread = S.id === 'tread';
  treadChairs.forEach((ch, i) => {
    ch.visible = inTread;
    if (inTread) { ch.position.y = 0.35 + 0.07 * Math.sin(f * 0.2 + i * 2); ch.rotation.z = 0.1 * Math.sin(f * 0.15 + i); }
  });
  collapsibleB.visible = inTread;
  if (inTread) { collapsibleB.position.y = 0.05 * Math.sin(f * 0.15); collapsibleB.rotation.z = 0.03 * Math.sin(f * 0.12); }
  // the rescue deck: the swollen feet are always there (the shot starts after the flash)
  const inRescue = S.id === 'rescue' && f >= FLASH_F + 6;
  swollenFeet.forEach((ft) => { ft.visible = inRescue; });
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
