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
// open sea / Lake Geneva: engine water shader plane at y=0 (no bank edge — open water)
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

// ground discs (cylinder: [side, top, bottom]); tops at y=2
const sandMat = texM(P.sand(), 6, 6), dirtMat = texM(P.dirt(), 4, 4), grassMat = texM(P.grass(), 6, 6);
const cornMat = texM(P.cornGround(), 3, 3), stoneFloorMat = texM(P.stone(), 3, 3), plasterFloorMat = texM(P.plaster(), 3, 3);
const disc = (x, z, r, topMat, sideMat = M.dirt) => add(new THREE.CylinderGeometry(r, r * 1.06, 2, 40), [sideMat, topMat, M.dirt], x, 1, z, world, { cast: false });
disc(0, -30, 20, sandMat, sandMat);    // Tambora island (all sand)
disc(-55, 5, 11, cornMat);              // New England corn field
disc(60, -20, 14, grassMat);            // Villa Diodati grounds
disc(60, 20, 8, stoneFloorMat);         // interior floor (fireplace + table)
disc(-55, -30, 8, plasterFloorMat);     // bedroom floor
disc(10, 20, 7, plasterFloorMat);       // dream station floor (x=10, off the volcano sightline)
disc(-10, 45, 6, stoneFloorMat);        // desk station floor (x=-10, off the volcano sightline)

// Tambora: cone r=14 h=18 at (0,2,-30), apex y=20
const volcanoMat = toon({ map: P.tex(P.volcano()) });
const volcano = add(new THREE.ConeGeometry(14, 18, 28), volcanoMat, 0, 11, -30, world);
const crackTex = P.tex(P.volcanoCracks()); crackTex.wrapS = crackTex.wrapT = THREE.ClampToEdgeWrapping;
const crackCone = add(new THREE.ConeGeometry(14, 18, 28), new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false, fog: true }), 0, 11, -30, world, { cast: false });
crackCone.scale.setScalar(1.02); crackCone.userData.ndSkip = true;
volcano.rotation.y = Math.PI; crackCone.rotation.y = Math.PI;

// clouds: painted billboards far away (no fog, no ink) — also the list billboards join so they face the camera
const clouds = [];
{ const r = P.rng(90);
  for (let i = 0; i < 14; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, fog: false, depthWrite: false }));
    const a = r() * Math.PI * 2, d = 650 + r() * 250; m.position.set(Math.cos(a) * d, 120 + r() * 160, Math.sin(a) * d); m.scale.setScalar(160 + r() * 140);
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
// NOTE: the cone surface at plaque height is z≈-17.9 — plaques sit in front of the cone, not buried in it.
const aprilPlaque = billboard(textPlaque('APRIL 1815'), 9, 2.25, 0, 3.6, -14);
// JUNE 1816 sits high in the field close-up (top of frame, above the stalks) — at 5.5 m the frame is only ~2.6 m wide, so the plaque is small
const junePlaque = billboard(textPlaque('JUNE 1816'), 2.5, 0.625, -55, 4.6, 7.5);
// 1818 hangs on the desk backdrop wall (see the desk station section below)

// ash sky: one big dark ash-cloud billboard high above Tambora, grows across shot 2
const ashTex = P.tex(P.ashCloud());
const ashSky = billboard(P.ashCloud(), 60, 30, 0, 45, -40); // dark ash mass against the pale ash-light sky — big, so it fills the frame
ashSky.material.opacity = 0;
// creature-shaped ash for the closing shot: dark silhouette billboard above the volcano
const creatureAsh = billboard(P.creatureAsh(), 18, 18, 0, 36, -40);
creatureAsh.material.opacity = 0;

// ---------- corn field (shot 3-4): rows of stalks with snow caps that appear with the snow ----------
const stalkMat = toon({ color: '#4a7a2e' }), stalkSnowMat = toon({ color: '#e8eef7' });
const snowCaps = [];
{
  // stalks must be thick/tall/dense to read as a field: the first pass (r=0.14, step 2) showed one stalk in the whole frame
  const stalkGeo = new THREE.ConeGeometry(0.22, 1.8, 6);
  const capGeo = new THREE.ConeGeometry(0.24, 0.4, 6);
  for (let rz = 1.5; rz <= 4.3; rz += 1.4) {
    for (let rx = -62; rx <= -48; rx += 1.0) {
      add(stalkGeo, stalkMat, rx, 2.9, 5 + rz * 0.9, world, { cast: false });
      const cap = add(capGeo, stalkSnowMat, rx, 3.6, 5 + rz * 0.9, world, { cast: false });
      cap.visible = false; snowCaps.push(cap);
    }
  }
}
// snow ground: a pale disc laid over the corn field, fades in with the snow
const snowGroundMat = new THREE.MeshBasicMaterial({ map: P.tex(P.snowGround()), transparent: true, opacity: 0, fog: true });
const snowGround = new THREE.Mesh(new THREE.CircleGeometry(10.6, 40), snowGroundMat);
snowGround.rotation.x = -Math.PI / 2; snowGround.position.set(-55, 2.06, 5); snowGround.userData.ndSkip = true; snowGround.receiveShadow = false; scene.add(snowGround);
// falling snow: two flake billboards drifting down over the field (y animated in worldState)
const snowflakeTex = P.tex(P.snowflakes());
const snowfalls = [];
for (const [sx, sy, sz] of [[-55, 7, 6], [-58, 9, 3]]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: snowflakeTex, transparent: true, opacity: 0, depthWrite: false, fog: true }));
  m.position.set(sx, sy, sz); m.userData.ndSkip = true; scene.add(m); snowfalls.push(m);
}

// ---------- Villa Diodati (shot 5-6): plaster villa on the lake shore, rain ----------
// main body (behind the front wall pieces) + pyramid roof + side windows
// NOTE: the body is only 3 m deep (z -26.5..-23.5) and sits NORTH of the window figures (z=-21):
// a 6 m deep body filled the window opening with its own south face and hid the four writers inside it
add(tbox(10, 7, 3, 2), M.plaster, 60, 5.5, -25, world);
add(new THREE.ConeGeometry(7.6, 3.2, 4), M.roof, 60, 10.6, -25, world).rotation.y = Math.PI / 4;
// door on the LEFT wall piece (x 55..58) — the centre of the front wall is the window opening, and a door there blocks the four writers
add(tbox(1.6, 3, 0.3, 1), M.door, 56.5, 3.5, -18.9, world);
for (const wx of [56.5, 63.5]) add(tbox(1.4, 1.8, 0.2, 1), M.window, wx, 5.5, -18.9, world);
// front wall with a real window opening (gap x 58..62, y 3..6): figures stand behind it, visible through the gap
add(tbox(3, 7, 0.4, 1), M.plaster, 56.5, 5.5, -19, world);
add(tbox(3, 7, 0.4, 1), M.plaster, 63.5, 5.5, -19, world);
add(tbox(4, 1, 0.4, 1), M.plaster, 60, 2.5, -19, world);   // sill
add(tbox(4, 4, 0.4, 1), M.plaster, 60, 7, -19, world);   // lintel (gap y 3..5: the old 3..6 gap left a black void above the four heads)
// dark interior back wall so the window reads as a room, not sky (in front of the body box's south face at z=-23.5)
add(tbox(6, 5, 0.3, 1), toon({ color: '#241d18' }), 60, 4.5, -23.2, world, { cast: false });
// rain planes: streak texture, scrolls down via texture offset in worldState
const rainTex = P.tex(P.rainStreaks()); rainTex.wrapS = rainTex.wrapT = THREE.RepeatWrapping; rainTex.repeat.set(2, 2);
const rainMat = new THREE.MeshBasicMaterial({ map: rainTex, transparent: true, opacity: 0.85, depthWrite: false, fog: true });
const rainVilla = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), rainMat.clone());
rainVilla.position.set(60, 6, -12); rainVilla.userData.ndSkip = true; rainVilla.visible = false; scene.add(rainVilla);
const rainBedTex = P.tex(P.rainStreaks()); rainBedTex.wrapS = rainBedTex.wrapT = THREE.RepeatWrapping;
const rainBed = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: rainBedTex, transparent: true, opacity: 0.85, depthWrite: false, fog: true }));
rainBed.position.set(-52.5, 4.5, -27); rainBed.userData.ndSkip = true; rainBed.visible = false; scene.add(rainBed);

// ---------- interior: fireplace + table (shot 7) ----------
// fireplace at the north edge of the interior disc: stone body, dark firebox, flame billboard
add(tbox(3.4, 2.6, 1, 1), M.stone, 60, 3.3, 13.5, world);
add(tbox(1.6, 1.4, 0.4, 1), toon({ color: '#1a1410' }), 60, 2.9, 14.05, world, { cast: false });
const fireBill = billboard(P.fireGlow(), 1.2, 1.2, 60, 2.7, 14.15); // inside the firebox opening (y 2.2..3.6), not floating above the fireplace
fireBill.material.opacity = 0;
// round table + 4 stools
add(new THREE.CylinderGeometry(1.7, 1.7, 0.14, 24), M.plank, 60, 2.9, 20, world);
add(new THREE.CylinderGeometry(0.25, 0.4, 0.9, 12), M.beam, 60, 2.4, 20, world);
for (const [sx, sz] of [[-2.4, 0], [2.4, 0], [0, -2.4], [0, 2.4]]) add(new THREE.CylinderGeometry(0.45, 0.45, 0.5, 12), M.wood, 60 + sx, 2.25, 20 + sz, world);

// ---------- bedroom (shot 8): bed + window with rain ----------
add(tbox(2.4, 0.5, 1.3, 1), M.plank, -55, 2.25, -30, world);            // bed frame
add(tbox(2.3, 0.25, 1.2, 1), toon({ color: '#e8e2d2' }), -55, 2.6, -30, world); // mattress
add(tbox(0.5, 0.2, 0.9, 1), toon({ color: '#f4f6fa' }), -56, 2.75, -30, world); // pillow
add(tbox(1.3, 0.18, 1.15, 1), toon({ color: '#7a4a8a' }), -54.4, 2.75, -30, world); // blanket over the lower half
// window on the wall beside the bed (north wall of the bedroom disc)
add(tbox(2.2, 2.6, 0.3, 1), M.plaster, -52.5, 4, -33.5, world);
add(tbox(1.4, 1.8, 0.2, 1), M.window, -52.5, 4.2, -33.3, world);
add(tbox(0.08, 1.8, 0.1, 1), M.plaster, -52.5, 4.2, -33.2, world); // mullion bar

// ---------- dream station (shot 9): bubble + scientist + creature on a table ----------
// x=16 keeps the volcano out of the dream camera's frame (at x=10 the cone's east edge peeked in on the left)
// bubble (16,5,20) sits directly above the lab table (16,2.9,20) at the same depth, so the ring encloses the scientist + creature:
// at z=14 the bubble was 6 m in front of the table and floated above it like a disconnected halo
const dreamBubble = billboard(P.dreamBubble(), 6, 6, 16, 5, 20);
dreamBubble.material.opacity = 0;
add(tbox(2.2, 0.12, 1.1, 1), M.plank, 16, 2.9, 20, world);               // lab table
for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.1, 0.9, 0.1, 1), M.beam, 16 + sx * 0.95, 2.45, 20 + sz * 0.45, world);

// ---------- desk station (shot 10): desk + book that slides on ----------
// x=-10 keeps the volcano out of the desk camera's centre (it sat dead behind Mary)
// backdrop wall behind the desk so the background is a room, not the sea and the volcano
add(tbox(4, 4, 0.3, 1), M.plaster, -10, 4, 42.5, world);
const yearPlaqueOnWall = billboard(textPlaque('1818'), 2.5, 0.625, -10, 4.5, 42.7); // on the wall above the desk (y 4.5: at 4.9 the digits were clipped by the frame top — Zeno stills check)
add(tbox(2.4, 0.12, 1.2, 1), M.plank, -10, 2.9, 45, world);
for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.12, 0.9, 0.12, 1), M.beam, -10 + sx * 1.05, 2.45, 45 + sz * 0.5, world);
const bookTex = P.tex(P.bookCover());
const book = add(tbox(0.9, 0.28, 0.65, 1), toon({ map: bookTex }), -10, 3.1, 45, world);
book.position.x = -8.2; // starts off the desk's right edge, slides on with the bookSlide progress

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
  // Tambora eruption: squash the cone + glowing cracks (stays blown apart after the boom)
  const b = S.boom;
  volcano.scale.set(1 + b * 0.3, 1 - b * 0.45, 1 + b * 0.3);
  volcano.position.y = 11 - 4.05 * b; // keep the cone's base grounded at y=2 while it squashes (centre = 2 + 9*scaleY)
  crackCone.scale.set(1.02 * (1 + b * 0.3), 1.02 * (1 - b * 0.45), 1.02 * (1 + b * 0.3));
  crackCone.position.y = 11 - 4.05 * b;
  crackCone.material.opacity = b * 0.55;
  // diegetic text: APRIL 1815 lives in shot 1, JUNE 1816 in shot 3, 1818 in shot 10 (frame ranges set in story.js SHOTS)
  aprilPlaque.material.opacity = f >= SHOTS[0].a && f <= SHOTS[0].b ? 1 : 0;
  junePlaque.material.opacity = f >= SHOTS[2].a && f <= SHOTS[2].b ? 1 : 0;
  yearPlaqueOnWall.material.opacity = f >= SHOTS[9].a && f <= SHOTS[9].b ? 1 : 0;
  // ash sky billboard: grows and darkens across shot 2, stays faintly visible after
  ashSky.material.opacity = Math.min(1, S.ashSpread * 2.2) * 0.95; // reaches full darkness by mid-shot, not only at the end of the ramp
  ashSky.scale.setScalar(1 + S.ashSpread * 1.2);
  // white cloud billboards stay bright in dark lights (MeshBasicMaterial, no fog) — dim them for ash/night/dusk shots
  const dimClouds = shotAt(f).light === 'dusk' || shotAt(f).light === 'night';
  // white clouds stay bright in the ash light — the sky there is pale, so they read as ordinary clouds
  for (const c of clouds) if (c.userData.isCloud) c.material.opacity = dimClouds ? 0.45 : 1;
  // creature-shaped ash above Tambora, only in the closing shot
  creatureAsh.material.opacity = S.ashShape * 0.95;
  // snow: ground disc fades in, caps appear, flakes fall and drift down
  snowGroundMat.opacity = S.snow * 0.92;
  for (const cap of snowCaps) cap.visible = S.snow > 0.5;
  snowfalls.forEach((m, i) => {
    m.material.opacity = S.snow * 0.9;
    m.visible = S.snow > 0.01;
    m.position.y = 9 - ((f / 30 * 0.9 + i * 2.1) % 4.5); // slow fall, wraps
    m.position.x = (i === 0 ? -55 : -58) + Math.sin(f / 30 * 0.7 + i * 2) * 0.5; // slight drift
  });
  // rain: villa plane in shots 5-6, bedroom-window plane in shot 8; streaks scroll down
  rainVilla.visible = S.rainVilla;
  if (S.rainVilla) rainVilla.material.map.offset.y = (f / 30 * 0.9) % 1;
  rainBed.visible = S.rainBed;
  if (S.rainBed) rainBed.material.map.offset.y = (f / 30 * 0.9) % 1;
  // fireplace flame flickers in shot 7
  fireBill.material.opacity = S.fire * (0.85 + 0.15 * Math.sin(f * 0.9));
  // dream bubble only in shot 9
  dreamBubble.material.opacity = S.dream * 0.95;
  // book slides onto the desk in shot 10 (x -8.2 -> -10)
  book.position.x = -10 + 1.8 * (1 - S.bookSlide);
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
