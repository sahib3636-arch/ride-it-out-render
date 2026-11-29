import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, BOOM_F, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';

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
disc(16, 20, 9, plasterFloorMat);       // dream station floor — CENTRED under the table (was x=10, so the table at x=16 sat on the disc's edge over dark water and floated)
disc(-10, 45, 6, stoneFloorMat);        // desk station floor (x=-10, off the volcano sightline)

// ---------- DEMO-STANDARD TERRAIN (29 Nov rebuild) ----------
// The old world was isolated discs floating on water — "the island doesn't look like an island".
// The demo (soldier-test) builds one continuous grounded world: banks, roads, houses, trees,
// hills, mountains. Here: one big land plane at y=1.98 with a sea hole around Tambora, so every
// station sits on real land and only the island is surrounded by water.
// NOTE: ShapeGeometry maps shape-Y to world -Z after rotation.x=-PI/2, so the sea hole is drawn
// at shape (0,+30) to land at world (0,-30).
{
  const gShape = new THREE.Shape();
  gShape.moveTo(-400, -400); gShape.lineTo(400, -400); gShape.lineTo(400, 400); gShape.lineTo(-400, 400); gShape.closePath();
  const seaHole = new THREE.Path(); seaHole.absarc(0, 30, 34, 0, Math.PI * 2, true); gShape.holes.push(seaHole);
  const gGeo = new THREE.ShapeGeometry(gShape, 24);
  const uv = gGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.05, uv.getY(i) * 0.05); // 1 grass tile per 20 m
  const gTex = P.tex(P.grass(6), 1, 1);
  const ground = new THREE.Mesh(gGeo, toon({ map: gTex }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 1.98; ground.receiveShadow = true; scene.add(ground);
}
// island shore: beach ring at the waterline + grass skirt + rocky shore, so Tambora reads as an island
{
  const beach = new THREE.Mesh(new THREE.RingGeometry(19, 23.5, 48), texM(P.sand(), 8, 8));
  beach.rotation.x = -Math.PI / 2; beach.position.set(0, 2.02, -30); beach.receiveShadow = true; scene.add(beach);
  const skirt = new THREE.Mesh(new THREE.CircleGeometry(27, 48), texM(P.grass(), 6, 6));
  skirt.rotation.x = -Math.PI / 2; skirt.position.set(0, 1.9, -30); skirt.receiveShadow = true; scene.add(skirt);
  const rockR = P.rng(55);
  for (let i = 0; i < 14; i++) {
    const a = rockR() * Math.PI * 2, rr = 21 + rockR() * 3;
    const rock = add(new THREE.SphereGeometry(0.5 + rockR() * 0.9, 8, 6), toon({ color: '#7a7468' }), Math.cos(a) * rr, 1.6, -30 + Math.sin(a) * rr, world, { cast: false });
    rock.scale.y = 0.55;
  }
}
// demo-style trees (sphere canopy on a trunk — NOT green cones) + bushes, scattered with a fixed rng
const cypress = (x, z, h = 7, y = DECK) => { const g = new THREE.Group(); g.position.set(x, y, z); world.add(g); add(new THREE.CylinderGeometry(0.15, 0.2, 1, 6), M.trunk, 0, 0.5, 0, g); const c = add(new THREE.SphereGeometry(1, 10, 10), M.cypress, 0, 0.9 + h / 2, 0, g); c.scale.set(0.95, h / 2, 0.95); return g; };
const pine = (x, z, h = 6, y = DECK) => { const g = new THREE.Group(); g.position.set(x, y, z); world.add(g); const t = add(new THREE.CylinderGeometry(0.2, 0.3, h, 6), M.trunk, 0, h / 2, 0, g); t.rotation.z = 0.08; const c = add(new THREE.SphereGeometry(1, 12, 8), M.pine, 0.3, h + 0.3, 0, g); c.scale.set(3.2, 1.1, 3.2); return g; };
const bushAt = (x, z, s = 1) => { const b = add(new THREE.SphereGeometry(0.9 * s, 10, 8), M.bush, x, DECK + 0.3, z, world, { cast: false }); b.scale.y = 0.7; return b; };
{
  const rt = P.rng(44);
  // field edges: trees north + west of the corn field (camera at z=13 looks north — keep z<10 clear of the lens)
  for (let i = 0; i < 12; i++) (i % 3 ? cypress : pine)(-72 + rt() * 34, -14 + rt() * 16, 5 + rt() * 4);
  for (let i = 0; i < 8; i++) (i % 2 ? cypress : pine)(-70 + rt() * 30, -2 + rt() * 8, 5 + rt() * 3);
  for (let i = 0; i < 6; i++) bushAt(-68 + rt() * 26, -6 + rt() * 12, 0.8 + rt() * 0.7);
  // villa grounds: trees framing the villa (x<52 or x>68 so they never block it), bushes along the lawn
  for (let i = 0; i < 10; i++) (i % 2 ? cypress : pine)(i < 5 ? 42 + rt() * 9 : 69 + rt() * 9, -36 + rt() * 26, 6 + rt() * 4);
  for (let i = 0; i < 8; i++) bushAt(46 + rt() * 28, -32 + rt() * 24, 0.8 + rt() * 0.8);
  // island: a few cypress on the grass skirt
  for (let i = 0; i < 5; i++) { const a = rt() * Math.PI * 2; cypress(Math.cos(a) * 24, -30 + Math.sin(a) * 24, 5 + rt() * 3); }
  // rolling hills + snow-capped mountains on the horizon (all directions — background depth for every exterior shot)
  // hills pushed far (240-420 m) and low so they read as a horizon, not a green wall (first pass at 160-320 m filled the frame)
  for (let i = 0; i < 16; i++) { const a = rt() * Math.PI * 2, d = 240 + rt() * 180; const h = add(new THREE.SphereGeometry(30 + rt() * 40, 20, 10), i % 2 ? M.hill : M.hillFar, Math.cos(a) * d, -12, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.4 + rt() * 0.25; }
  // horizon ridge: a continuous ring of closer hills (~200 m) so the ground plane's far edge
  // (400 m) never shows as a black ink line against the sky — the demo's horizon is always
  // hills, never bare plane-vs-sky. Deterministic angles (rt() gaps let the line through).
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2 + 0.07; const d = 195 + (i % 3) * 22; const r = 48 + (i % 4) * 9; const h = add(new THREE.SphereGeometry(r, 16, 10), i % 2 ? M.hill : M.hillFar, Math.cos(a) * d, -14, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.6 + (i % 3) * 0.12; }
  for (let i = 0; i < 12; i++) { const a = rt() * Math.PI * 2, d = 480 + rt() * 180, hh = 120 + rt() * 120, rr = 110 + rt() * 70; const g = new THREE.Group(); g.position.set(Math.cos(a) * d, -5, Math.sin(a) * d); world.add(g); add(new THREE.ConeGeometry(rr, hh, 7), M.mount, 0, hh / 2, 0, g, { cast: false }); add(new THREE.ConeGeometry(rr * 0.3, hh * 0.3, 7), M.snow, 0, hh * 0.86, 0, g, { cast: false }); }
  // mid-ground tree line behind the field (z -20..-40) and behind the villa (z -42..-58) — layers the depth
  for (let i = 0; i < 12; i++) (i % 3 ? cypress : pine)(-92 + rt() * 74, -40 + rt() * 20, 6 + rt() * 4);
  for (let i = 0; i < 8; i++) (i % 2 ? cypress : pine)(38 + rt() * 46, -58 + rt() * 16, 6 + rt() * 4);
  // SOUTH tree line past the field (z 18..35) + fence + cart + hay bales: the farmer/field cameras
  // look south across flat ground at a grazing angle, and the ink pass paints bare grazing ground
  // black (depth gradient >2% between adjacent pixels). Objects in the mid-ground break the plane
  // up so the band never forms — the demo does the same with its banks, houses and trees.
  for (let i = 0; i < 12; i++) (i % 3 ? cypress : pine)(-88 + rt() * 66, 18 + rt() * 17, 6 + rt() * 4);
  for (let i = 0; i < 6; i++) bushAt(-80 + rt() * 55, 20 + rt() * 12, 0.8 + rt() * 0.7);
  // second tree line + a distant farmhouse at z 45..80: the grass strip between the fence and the
  // ridge was 180 m of bare green — the demo never leaves a flat strip, it layers trees/houses
  for (let i = 0; i < 9; i++) (i % 3 ? cypress : pine)(-90 + rt() * 70, 45 + rt() * 25, 7 + rt() * 4);
  for (let i = 0; i < 5; i++) bushAt(-85 + rt() * 65, 40 + rt() * 45, 0.9 + rt() * 0.8);
  { const fh = new THREE.Group(); fh.position.set(-28, 2, 52); fh.rotation.y = -0.35; world.add(fh);
    add(tbox(5, 3.2, 4, 1), M.plaster, 0, 1.6, 0, fh);
    add(tbox(5.6, 1.4, 4.6, 1), M.roof, 0, 3.9, 0, fh);
    add(tbox(0.8, 2.2, 0.3, 1), M.wood, -1.2, 1.1, 2.05, fh);
    add(tbox(1.1, 1.1, 0.2, 1), M.window, 1.2, 1.8, 2.05, fh);
    add(tbox(0.5, 1.6, 0.5, 1), M.stone, 1.6, 4.2, -1, fh); }
  // foreground stalks close to the farmer camera (z -2..2) — the demo always frames with a
  // soft foreground layer; these read as blurred corn at the frame edges
  for (const [sx, sz] of [[-51.5, -1.5], [-62.5, 0.5], [-50, 3.5]]) {
    const g = new THREE.Group(); g.position.set(sx, 2, sz); world.add(g);
    add(new THREE.ConeGeometry(0.45, 3.2, 6), M.corn, 0, 1.6, 0, g);
    add(new THREE.ConeGeometry(0.3, 0.9, 6), M.snow, 0, 3.4, 0, g);
  }
  // fence along the field's south edge (also hides the corn disc's rim)
  for (let x = -66; x <= -44; x += 2.2) add(tbox(0.14, 1.1, 0.14, 1), M.beam, x, 2.55, 16, world);
  for (const ry of [2.6, 3.0]) add(tbox(22, 0.1, 0.08, 1), M.beamDark, -55, ry, 16, world);
  // hay bales + a cart at the field's east edge
  for (const [hx, hz] of [[-46, 12], [-48.5, 14.5], [-44, 15]]) { const hb = add(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 12), toon({ color: '#c9a227' }), hx, 2.55, hz, world); hb.rotation.z = Math.PI / 2; hb.rotation.y = 0.5; }
  { const cart = new THREE.Group(); cart.position.set(-44, 2, 9); cart.rotation.y = 0.4; world.add(cart);
    add(tbox(1.6, 0.25, 1.0, 1), M.plank, 0, 0.7, 0, cart);
    for (const s of [-1, 1]) { const w = add(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14), M.wood, s * 0.55, 0.42, 0, cart); w.rotation.x = Math.PI / 2; }
    add(tbox(1.2, 0.08, 0.08, 1), M.beam, 0, 0.75, 0.8, cart); }
  // snow drifts in the foreground of the farmer shot (soft white mounds — the snow was blank)
  for (const [dx, dz, s] of [[-59, 2.5, 1.4], [-54, 1.5, 1.1], [-60.5, 7.5, 0.9], [-52.5, 8, 1.2]]) {
    const d = add(new THREE.SphereGeometry(s, 12, 8), M.snow, dx, 2.0, dz, world, { cast: false }); d.scale.y = 0.3;
  }
}

// Tambora: cone r=14 h=18 at (0,2,-30), apex y=20
const volcanoMat = toon({ map: P.tex(P.volcano()) });
const volcano = add(new THREE.ConeGeometry(14, 18, 28), volcanoMat, 0, 11, -30, world);
const crackTex = P.tex(P.volcanoCracks()); crackTex.wrapS = crackTex.wrapT = THREE.ClampToEdgeWrapping;
const crackCone = add(new THREE.ConeGeometry(14, 18, 28), new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false, fog: true }), 0, 11, -30, world, { cast: false });
crackCone.scale.setScalar(1.02); crackCone.userData.ndSkip = true;
volcano.rotation.y = Math.PI; crackCone.rotation.y = Math.PI;
// eruption debris: dark rocks launched off the crater at the boom, flying on real gravity
// (0.5*9.8*t^2) — the demo's falling brace uses the same physics; the old eruption had no debris
const debris = [];
for (const [vx, vy, vz, r] of [[-6, 22, -4, 0.7], [7, 18, -6, 0.55], [3, 25, 5, 0.8], [-8, 16, 3, 0.5], [5, 20, 7, 0.65], [-2, 24, -8, 0.55]]) {
  const d = add(new THREE.DodecahedronGeometry(r, 0), toon({ color: '#2e2826' }), 0, 20, -30, world, { cast: false });
  d.userData.v = [vx, vy, vz]; d.visible = false; debris.push(d);
}

// clouds: painted billboards far away (no fog, no ink) — also the list billboards join so they face the camera
const clouds = [];
{ const r = P.rng(90);
  for (let i = 0; i < 14; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, fog: false, depthWrite: false }));
    const a = r() * Math.PI * 2, d = 650 + r() * 250; m.position.set(Math.cos(a) * d, 120 + r() * 160, Math.sin(a) * d); m.scale.setScalar(160 + r() * 140);
    m.userData.baseX = m.position.x; // clouds drift with the wind (worldState) — the opening was a still image partly because nothing in the sky ever moved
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
// z=5 puts it at the DOF focus distance (8 m — was z 7.5, 5.6 m, 2.4 m off focus) and depthWrite=true so the
// DOF pass reads the plaque's real depth (billboards don't write depth, so it blurred as if it were the far hill behind it)
const junePlaque = billboard(textPlaque('JUNE 1816'), 2.5, 0.625, -55, 4.6, 5);
junePlaque.material.depthWrite = true;
// 1818 hangs on the desk backdrop wall (see the desk station section below)

// ash sky: THREE layered drifting ash-cloud billboards at different depths (was ONE 60x30 billboard scaled to 132 m
// that filled the frame as a single blurry grey smear — no structure, nothing fell or drifted, and it hid the sky gradient)
// each layer drifts sideways at its own speed (parallax = depth) and darkens as the ash spreads
const ashLayers = [
  { m: billboard(P.ashCloud(), 90, 40, 0, 55, -70), baseX: 0, speed: 0.15, op: 0.7 },  // far, slow, faintest
  { m: billboard(P.ashCloud(), 55, 26, -8, 42, -48), baseX: -8, speed: 0.4, op: 0.85 }, // mid
  { m: billboard(P.ashCloud(), 32, 16, 6, 30, -32), baseX: 6, speed: 0.8, op: 0.95 },   // near, fast, darkest
];
for (const L of ashLayers) { L.m.material.opacity = 0; L.m.userData.baseX = L.baseX; }
// falling ash flakes: small dark spheres at different depths that fall and drift with the wind, wrapping around
// (the old shot had nothing falling — the ash just darkened as a flat billboard)
const ashFlakes = [];
for (let i = 0; i < 14; i++) {
  const r = 0.08 + (i % 4) * 0.05;
  const fl = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 5), toon({ color: '#3a3632' }));
  fl.position.set(-20 + (i * 3.1) % 40, 8 + (i * 2.3) % 35, -20 - (i % 5) * 6);
  fl.userData = { baseX: fl.position.x, seed: i * 1.7, fall: 0.25 + (i % 3) * 0.12 };
  fl.userData.ndSkip = true; scene.add(fl); ashFlakes.push(fl);
}
// the sun, dimmed and reddened by the ash (a glowing orange sphere high in the sky that fades as the ash spreads)
// RED-ORANGE: the sun through volcanic ash is famously blood-red, and it stands out against the grey sky
// (tried as a billboard twice — pale-yellow radial, then red-orange disc — and it never appeared in the render
// at all, byte-identical frames; the ash flakes are spheres and DO render, so the sun is a sphere too)
const ashSun = new THREE.Mesh(new THREE.SphereGeometry(2.5, 16, 12), new THREE.MeshBasicMaterial({ color: '#ff7830', transparent: true, opacity: 0, fog: false }));
ashSun.position.set(6, 48, -40); ashSun.userData.ndSkip = true; scene.add(ashSun);
// z=-40 puts the sun IN FRONT of the mid/far ash layers and ABOVE the near layer (y 30, top 38) —
// at z=-60 it sat behind the mid layer's texture, whose 42 overlapping blobs compounded to hide it entirely
// creature-shaped ash for the closing shot: dark silhouette billboard above the volcano
// (22 m now — was 18; and the painter was redrawn: flat-top head, neck bolts, square shoulders, near-black)
const creatureAsh = billboard(P.creatureAsh(), 22, 22, 0, 36, -40);
creatureAsh.material.opacity = 0;
// glowing crater mouth: a soft orange halo at the crater that follows the squashing apex
const craterGlow = billboard(P.radial('255,80,10', 0.9), 7, 7, 0, 18, -30);
craterGlow.material.opacity = 0;
// eruption column: ONE ash-cloud billboard (P.ashCloud, 42 soft blobs) that grows and rises —
// the 3 fxDust cards read as a flower of overlapping circles at 10 m (fxDust is a ring of 7 ellipses, made for small puffs)
const eruptColumn = billboard(P.ashCloud(), 24, 18, 0, 21, -30);
eruptColumn.material.opacity = 0;

// ---------- corn field (shot 3-4): real corn plants (stem + foliage cone + yellow cob + snow cap) that SWAY ----------
// (was 35 bare green cones that never moved and read as traffic cones; the snow caps popped on at S.snow>0.5)
const stalkMat = toon({ color: '#4a7a2e' }), stalkSnowMat = toon({ color: '#e8eef7' });
const cornPlants = [], snowCaps = [];
{
  const stalkGeo = new THREE.ConeGeometry(0.22, 1.8, 6);
  const capGeo = new THREE.ConeGeometry(0.24, 0.4, 6);
  const stemGeo = new THREE.CylinderGeometry(0.04, 0.06, 1.8, 6);
  const cobGeo = new THREE.SphereGeometry(0.08, 10, 8); // rounded cob (was a 0.4 m cylinder — it rendered as a big yellow plank/flag, 3x wider than a cob)
  const stemMat = toon({ color: '#6a8a3a' }), cobMat = toon({ color: '#e8c84a' });
  for (let rz = 1.5; rz <= 4.3; rz += 1.4) {
    for (let rx = -62; rx <= -48; rx += 1.0) {
      const g = new THREE.Group(); g.position.set(rx, 2, 5 + rz * 0.9); g.userData.phase = rx * 0.7 + rz * 1.3; world.add(g);
      add(stemGeo, stemMat, 0, 0.9, 0, g, { cast: false });
      add(stalkGeo, stalkMat, 0, 0.9, 0, g, { cast: false }); // foliage cone
      const cob = add(cobGeo, cobMat, 0.12, 1.2, 0, g, { cast: false }); cob.scale.set(1, 2, 1); cob.rotation.z = 0.3; // small yellow ear tucked to the stem
      const cap = add(capGeo, stalkSnowMat, 0, 1.6, 0, g, { cast: false }); // snow cap (grows with the snow, worldState)
      cap.visible = false; snowCaps.push(cap);
      cornPlants.push(g);
    }
  }
}
// ---------- north background for the field shot (was a flat green hill + a dark band + one unreadable white rectangle) ----------
// a red barn (readable farm building, centred on the camera's view axis), a fence along the field's
// north edge, and a dirt path from the camera to the barn — the field now has a background, not a void
{
  const barn = new THREE.Group(); barn.position.set(-55, 2, -14); world.add(barn);
  add(tbox(4.5, 3, 3.5, 1), M.red, 0, 1.5, 0, barn);
  const broof = add(new THREE.ConeGeometry(3.6, 1.6, 4), M.roof, 0, 3.8, 0, barn, { cast: false }); broof.rotation.y = Math.PI / 4; broof.scale.set(1, 1, 0.78);
  add(tbox(1.1, 1.8, 0.15, 1), toon({ color: '#f2ead8' }), 0, 0.9, 1.8, barn); // white barn door (front, faces the camera)
  add(tbox(0.7, 0.7, 0.15, 1), M.window, -1.4, 2.2, 1.8, barn); // small window
  add(tbox(0.7, 0.7, 0.15, 1), M.window, 1.4, 2.2, 1.8, barn);
  // fence along the field's north edge (z=-2): posts + 2 rails, x -66..-44
  for (let x = -66; x <= -44; x += 2.2) add(tbox(0.12, 1.1, 0.12, 1), M.beam, x, 2.55, -2, world);
  add(tbox(22, 0.08, 0.08, 1), M.beam, -55, 2.9, -2, world);
  add(tbox(22, 0.08, 0.08, 1), M.beam, -55, 2.5, -2, world);
  // dirt path from the foreground to the barn (y 2.07 — above the snow disc, so it reads as a trampled path through the snow)
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 24), new THREE.MeshBasicMaterial({ map: P.tex(P.dirt()), transparent: true, opacity: 0.9, fog: true }));
  path.rotation.x = -Math.PI / 2; path.position.set(-55, 2.07, -2); path.userData.ndSkip = true; scene.add(path);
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
// farmer footprints: dark ovals on the snow along his path (x -58 -> -56.35 at z=5), appearing as he passes
// (rebuilt 29 Nov — the walk left no trace before, part of the "glide" read)
const footprints = [];
{
  const fpMat = new THREE.MeshBasicMaterial({ color: '#8a9ab8', transparent: true, opacity: 0.75, depthWrite: false });
  for (let k = 0; k < 6; k++) {
    const dist = k * 0.33, fx = -58 + dist;
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), fpMat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = (k % 2 ? 0.25 : -0.25);
    m.scale.set(1.8, 1, 1);
    m.position.set(fx, 2.065, 5 + (k % 2 ? 0.12 : -0.12));
    m.userData.appearF = 349 + (dist / 1.1) * 30 + 6; // appears a few frames after the foot plants
    m.userData.ndSkip = true; m.visible = false; scene.add(m); footprints.push(m);
  }
}

// ---------- Villa Diodati (shot 5-6): plaster villa on the lake shore, rain ----------
// main body (behind the front wall pieces) + pyramid roof + side windows
// NOTE: the body is only 3 m deep (z -26.5..-23.5) and sits NORTH of the window figures (z=-21):
// a 6 m deep body filled the window opening with its own south face and hid the four writers inside it
add(tbox(10, 7, 3, 2), M.plaster, 60, 5.5, -25, world);
add(new THREE.ConeGeometry(7.6, 3.2, 4), M.roof, 60, 10.6, -25, world).rotation.y = Math.PI / 4;
// door on the LEFT wall piece (x 55..58) — the centre of the front wall is the window opening, and a door there blocks the four writers
add(tbox(1.6, 3, 0.3, 1), M.door, 56.5, 3.5, -18.9, world);
// side windows WARM-LIT with a silhouette inside (were black M.window rectangles — "no light despite four people sheltering inside")
// y 6.1: above the door (top y 5) — at y 5.5 the left window overlapped the door
for (const wx of [56.5, 63.5]) {
  add(tbox(1.4, 1.8, 0.2, 1), toon({ color: '#e89858' }), wx, 6.1, -18.9, world);
  add(tbox(0.1, 1.8, 0.12, 1), M.plaster, wx, 6.1, -18.8, world); // mullion
  add(tbox(1.4, 0.1, 0.12, 1), M.plaster, wx, 6.1, -18.8, world);
  // silhouette of a person sheltering inside, against the warm light (head + shoulders)
  add(new THREE.SphereGeometry(0.22, 10, 8), toon({ color: '#2b2430' }), wx + (wx < 60 ? 0.25 : -0.25), 6.35, -18.8, world, { cast: false });
  add(tbox(0.7, 0.6, 0.1, 1), toon({ color: '#2b2430' }), wx + (wx < 60 ? 0.25 : -0.25), 5.7, -18.8, world, { cast: false });
}
// chimney on the roof (smoke comes from it in fxAt) — the villa had no chimney at all
add(tbox(0.8, 2, 0.8, 1), toon({ color: '#8a5a44' }), 63, 11.5, -25, world);
// front wall with a real window opening (gap x 58..62, y 3..6): figures stand behind it, visible through the gap
add(tbox(3, 7, 0.4, 1), M.plaster, 56.5, 5.5, -19, world);
add(tbox(3, 7, 0.4, 1), M.plaster, 63.5, 5.5, -19, world);
add(tbox(4, 1, 0.4, 1), M.plaster, 60, 2.5, -19, world);   // sill
add(tbox(4, 4, 0.4, 1), M.plaster, 60, 7, -19, world);   // lintel (gap y 3..5: the old 3..6 gap left a black void above the four heads)
// upper window, warm-lit (someone is upstairs) — the top half of the frame was empty orange wall
// (1.2x1.4 at y 7.0: the 1.6x1.8 one filled 44% of the frame width as a flat orange sign)
add(tbox(1.2, 1.4, 0.2, 1), toon({ color: '#e89858' }), 60, 7.0, -18.9, world);
add(tbox(0.1, 1.4, 0.12, 1), M.plaster, 60, 7.0, -18.8, world);
add(tbox(1.2, 0.1, 0.12, 1), M.plaster, 60, 7.0, -18.8, world);
add(tbox(1.4, 0.15, 0.3, 1), M.plaster, 60, 6.25, -18.8, world); // sill under the upper window so it reads as a window, not a flat orange block
// flower box on the sill (foreground detail at the bottom of the opening)
add(tbox(3.5, 0.3, 0.4, 1), M.wood, 60, 3.1, -18.7, world);
for (const [fx, fz] of [[58.8, -18.7], [60, -18.7], [61.2, -18.7]]) { const b = add(new THREE.SphereGeometry(0.22, 8, 6), M.bush, fx, 3.28, fz, world, { cast: false }); b.scale.y = 0.7; add(new THREE.SphereGeometry(0.05, 6, 5), toon({ color: '#c94a4a' }), fx + 0.1, 3.42, fz + 0.1, world, { cast: false }); }
// dark interior back wall so the window reads as a room, not sky (in front of the body box's south face at z=-23.5)
// — now a WARM plaster wall with firelight, a candle and a picture (was flat near-black #241d18: the "black void")
add(tbox(6, 5, 0.3, 1), toon({ color: '#8a6a48' }), 60, 4.5, -23.2, world, { cast: false });
const roomGlow = billboard(P.radial('255,150,60', 0.7), 5, 3, 60, 4, -23.1); // firelight washing the back wall
roomGlow.material.opacity = 0;
add(tbox(1.4, 0.9, 0.1, 1), M.beamDark, 60, 4.75, -23.05, world, { cast: false }); // picture frame above the writers' heads
add(tbox(1.2, 0.7, 0.06, 1), toon({ color: '#7a6a4a' }), 60, 4.75, -23.0, world, { cast: false }); // landscape canvas
add(new THREE.CylinderGeometry(0.06, 0.1, 1.1, 8), M.beamDark, 58.2, 2.55, -22.0, world); // candle stand at the opening's left edge (was 61.8, hidden behind Polidori)
add(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 8), toon({ color: '#f4ead2' }), 58.2, 3.2, -22.0, world);
const roomCandle = add(new THREE.ConeGeometry(0.05, 0.18, 6), toon({ color: '#ffc21a' }), 58.2, 3.42, -22.0, world, { cast: false });
// rain ON the window glass (was only a flat plane 7 m in front of the villa — read as scratches, not rain on glass)
const winRainVilla = billboard(P.rainStreaks(), 4, 2, 60, 4, -19.2);
winRainVilla.material.opacity = 0;
winRainVilla.material.map.wrapS = winRainVilla.material.map.wrapT = THREE.RepeatWrapping;
// garden bed at the foot of the villa (the bottom of the frame was a bare strip of lawn)
for (const [bx, bz] of [[58.3, -14], [61.7, -14.5]]) bushAt(bx, bz, 1.1);
for (const [fx, fz] of [[59.5, -13.5], [60.5, -14.8], [61, -13.8]]) add(new THREE.SphereGeometry(0.09, 6, 5), toon({ color: '#c94a4a' }), fx, 2.35, fz, world, { cast: false });
// rain planes: streak texture, scrolls down via texture offset in worldState
const rainTex = P.tex(P.rainStreaks()); rainTex.wrapS = rainTex.wrapT = THREE.RepeatWrapping; rainTex.repeat.set(4, 3); // finer streaks (2,2 made them thick white bars across the writers' faces)
const rainMat = new THREE.MeshBasicMaterial({ map: rainTex, transparent: true, opacity: 0.85, depthWrite: false, fog: true });
const rainVilla = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), rainMat.clone());
rainVilla.position.set(60, 6, -17); rainVilla.userData.ndSkip = true; rainVilla.visible = false; scene.add(rainVilla);
rainVilla.material.opacity = 0.45; // at z=-12 it sat 2 m from the window camera and DOF (cinf 10) blurred its streaks into a thick white column; at -17 it is near the focus and reads as rain in front of the villa
const rainBedTex = P.tex(P.rainStreaks()); rainBedTex.wrapS = rainBedTex.wrapT = THREE.RepeatWrapping;
const rainBed = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3), new THREE.MeshBasicMaterial({ map: rainBedTex, transparent: true, opacity: 0.7, depthWrite: false, fog: true }));
// rain OUTSIDE the bedroom window (was a 5x5 plane at z=-27, INSIDE the room — its streaks crossed Mary's body
// and the mattress, reading as raining indoors). Now just outside the north wall (z=-35), sized to the window.
rainBed.position.set(-55, 4.5, -35); rainBed.userData.ndSkip = true; rainBed.visible = false; scene.add(rainBed);
// ---------- Lake Geneva in front of the villa (the villa had no lake at all — it sat on a lawn) ----------
// a blue lake strip at the foot of the garden (z -8..-14), sandy shore, a small wooden dock, reeds at the edge
{
  const shore = new THREE.Mesh(new THREE.PlaneGeometry(15, 7), texM(P.sand(), 4, 2));
  shore.rotation.x = -Math.PI / 2; shore.position.set(60, 2.0, -11); shore.userData.ndSkip = true; scene.add(shore);
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshBasicMaterial({ color: '#4a8ab0', transparent: true, opacity: 0.92, fog: true }));
  lake.rotation.x = -Math.PI / 2; lake.position.set(60, 2.04, -11); lake.userData.ndSkip = true; scene.add(lake);
  // dock: planks out into the lake + posts
  add(tbox(1.2, 0.12, 3, 1), M.plank, 62, 2.2, -9.5, world);
  for (const [px, pz] of [[61.5, -8.2], [62.5, -8.2], [61.5, -10.8], [62.5, -10.8]]) add(tbox(0.12, 0.5, 0.12, 1), M.beam, px, 2.1, pz, world);
  // reeds at the lake's edge (thin green cones)
  for (const [rx, rz] of [[55, -8.5], [55.6, -9.2], [66, -8.8], [66.5, -9.5], [57, -13.5]]) add(new THREE.ConeGeometry(0.12, 1.2, 5), toon({ color: '#4a7a2e' }), rx, 2.6, rz, world, { cast: false });
  // path from the villa door to the lake shore — ends at the lake's north edge (z=-14), NOT into the water
  // (was 10 m long centred at z=-13.5, so it ran 5.5 m into the lake as a dirt strip on the water)
  const vpath = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 4.5), new THREE.MeshBasicMaterial({ map: P.tex(P.dirt()), transparent: true, opacity: 0.9, fog: true }));
  vpath.rotation.x = -Math.PI / 2; vpath.position.set(56.5, 2.06, -16.25); vpath.userData.ndSkip = true; scene.add(vpath);
}
// second rain plane closer to the (pulled-back) villa camera — near streaks + far streaks = depth, not one flat sheet
const rainVillaNear = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), rainMat.clone());
rainVillaNear.position.set(60, 6, -8); rainVillaNear.userData.ndSkip = true; rainVillaNear.visible = false; scene.add(rainVillaNear);
rainVillaNear.material.opacity = 0.35;
// rain splashes on the lake: small white rings that blink on/off (worldState) — the rain needs somewhere to land
const splashes = [];
for (const [sx, sz] of [[58, -10], [61, -12], [63.5, -9.5], [59.5, -13], [62.5, -11]]) {
  const s = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), new THREE.MeshBasicMaterial({ color: '#e8f4fa', transparent: true, opacity: 0, depthWrite: false }));
  s.rotation.x = -Math.PI / 2; s.position.set(sx, 2.06, sz); s.userData.ndSkip = true; scene.add(s); splashes.push(s);
}

// ---------- interior: fireplace + table (shot 7) ----------
// rectangular stone floor under the room (the round floor disc r=8 curves away from the
// north wall, so green ground plane showed at the wall's base left/right of the fireplace)
add(tbox(16, 0.1, 16, 1), stoneFloorMat, 60, 1.96, 20, world, { cast: false });
// A REAL ROOM now (was an open diorama: sky/water visible behind the fireplace).
// North wall at z=12 behind the fireplace, ceiling beams across the top, a rug under the
// table, a rainy window in the north wall, a candle stand by the fire.
// The table camera looks north from (60,7.5,30): at the north wall (18 m) the frame covers
// x 55.9-64.1, so the wall reads across the top of the frame; side walls at x=52/68 are
// out of frame and omitted.
add(tbox(6.4, 10, 0.4, 1), M.plaster, 64.8, 6, 12, world);         // north wall, right of fireplace (y 1-11: covers the frame top, no grass gap under it)
add(tbox(3.2, 6.4, 0.4, 1), M.plaster, 60, 7.8, 12, world);         // north wall above the fireplace (y 4.6-11)
// rainy window in the north wall's left segment, moved to x=56.5 (was 54.3 — at 18 m the frame
// covers x 55.9-64.1, so the old window was almost entirely out of frame): opening x 55.2-57.8, y 3.5-5.5
add(tbox(6.4, 2.5, 0.4, 1), M.plaster, 55.2, 2.25, 12, world);      // wall below the window (full segment width, down to y=1 — no grass gap under the wall)
add(tbox(6.4, 5.5, 0.4, 1), M.plaster, 55.2, 8.25, 12, world);      // wall above the window (full segment width, y 5.5-11)
add(tbox(3.2, 2, 0.4, 1), M.plaster, 53.6, 4.5, 12, world);         // wall left of the window
add(tbox(0.6, 2, 0.4, 1), M.plaster, 58.1, 4.5, 12, world);         // wall right of the window (meets the fireplace wall)
add(tbox(2.6, 2, 0.2, 1), M.window, 56.5, 4.5, 12.15, world);       // dark rainy glass
add(tbox(0.1, 2, 0.12, 1), M.plaster, 56.5, 4.5, 12.3, world);      // mullion, vertical
add(tbox(2.6, 0.1, 0.12, 1), M.plaster, 56.5, 4.5, 12.3, world);    // mullion, horizontal
const winRain = billboard(P.rainStreaks(), 2.4, 1.9, 56.5, 4.5, 12.45); // rain streaks on the glass
winRain.material.opacity = 0.55;
// ceiling beams across the room (read at the frame top) — two thin ones (the third, nearest
// the camera, read as a heavy black bar across the frame)
for (const bz of [14, 20]) add(tbox(16, 0.18, 0.3, 1), M.beam, 60, 6.9, bz, world);
// foreground props: the bottom third of the frame was bare stone floor — a chest and a side
// table with a candle, placed INSIDE the narrow frame (at 6 m the half-width is only 1.4 m,
// so x must be 58.6-61.4; the first attempt at x=56.5/64 was out of frame)
{ const ch = new THREE.Group(); ch.position.set(58.8, 2, 26); ch.rotation.y = 0.5; world.add(ch);
  add(tbox(1.4, 0.7, 0.8, 1), M.wood, 0, 0.35, 0, ch);
  add(tbox(1.44, 0.18, 0.84, 1), M.beamDark, 0, 0.78, 0, ch); }
add(new THREE.CylinderGeometry(0.4, 0.4, 0.7, 12), M.wood, 61.2, 2.35, 26, world);
add(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8), toon({ color: '#f4ead2' }), 61.2, 2.85, 26, world);
add(new THREE.ConeGeometry(0.05, 0.18, 6), toon({ color: '#ffc21a' }), 61.2, 3.08, 26, world, { cast: false });
// rug under the table
add(tbox(4.6, 0.06, 4.6, 1), toon({ color: '#8a3a30' }), 60, 2.03, 20, world);
// fireplace at the north edge of the interior disc: stone body, dark firebox
add(tbox(3.4, 2.6, 1, 1), M.stone, 60, 3.3, 13.5, world);
add(tbox(3.6, 0.25, 1.2, 1), M.stone, 60, 4.7, 12.7, world); // mantel shelf: caps the fireplace and closes the slit to the wall (green ground showed through it)
add(tbox(1.6, 1.4, 0.4, 1), toon({ color: '#1a1410' }), 60, 2.9, 14.05, world, { cast: false });
// fire: 3 solid flame cones IN FRONT of the firebox opening (z 14.3 — the old flame billboard
// sat inside the firebox box at z 14.15 and read as a flat balloon on the fireplace)
const flames = [];
for (const [fx, fr, fh, col] of [[59.7, 0.34, 0.95, '#e8501a'], [60, 0.26, 1.15, '#ff8c1a'], [60.3, 0.3, 0.8, '#ffc21a']]) {
  const fl = add(new THREE.ConeGeometry(fr, fh, 8), toon({ color: col }), fx, 2.2 + fh / 2, 14.3, world, { cast: false });
  fl.userData.baseH = fh; flames.push(fl);
}
// embers glowing on the firebox floor
const embers = [];
for (const [ex, er] of [[59.55, 0.07], [59.8, 0.09], [60.05, 0.06], [60.3, 0.1], [60.5, 0.07], [59.7, 0.08]]) { const e = add(new THREE.SphereGeometry(er, 6, 5), toon({ color: embers.length % 2 ? '#ff6a1a' : '#ffb01a' }), ex, 2.28, 14.25, world, { cast: false }); embers.push(e); }
const fireGlow = billboard(P.radial('255,140,40', 0.55), 1.4, 1.4, 60, 2.9, 14.2); // warm glow INSIDE the firebox opening (y 2.2-3.6, x 59.3-60.7) behind the flames — the bigger one stuck out above the firebox and read as an orange cloud on the fireplace
fireGlow.material.opacity = 0;
// candle stand by the fireplace (left side)
add(new THREE.CylinderGeometry(0.06, 0.12, 1.3, 8), M.beamDark, 57.2, 2.65, 14.2, world);
add(new THREE.CylinderGeometry(0.09, 0.09, 0.35, 8), toon({ color: '#f4ead2' }), 57.2, 3.4, 14.2, world);
const candleFlame = add(new THREE.ConeGeometry(0.06, 0.22, 6), toon({ color: '#ffc21a' }), 57.2, 3.65, 14.2, world, { cast: false });
// round table + 4 stools
add(new THREE.CylinderGeometry(1.7, 1.7, 0.14, 24), M.plank, 60, 2.9, 20, world);
add(new THREE.CylinderGeometry(0.25, 0.4, 0.9, 12), M.beam, 60, 2.4, 20, world);
for (const [sx, sz] of [[-2.4, 0], [2.4, 0], [0, -2.4], [0, 2.4]]) add(new THREE.CylinderGeometry(0.45, 0.45, 0.5, 12), M.wood, 60 + sx, 2.25, 20 + sz, world);
// table set: papers, quills, ink pots, candles, cups, an open book, a decanter — the table was empty
for (const [px, pz, ry] of [[59.2, 19.4, 0.3], [60.6, 19.6, -0.4], [60.2, 20.6, 0.9], [59.5, 20.8, -0.2], [60.9, 20.2, 0.5]]) {
  const pp = add(tbox(0.45, 0.02, 0.6, 1), toon({ color: '#f2ead8' }), px, 2.98, pz, world, { cast: false }); pp.rotation.y = ry;
}
for (const [qx, qz, ry] of [[59.6, 20.1, 0.7], [60.8, 19.5, -0.9]]) {
  const q = add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), toon({ color: '#f4f6fa' }), qx, 2.99, qz, world, { cast: false }); q.rotation.z = Math.PI / 2; q.rotation.y = ry;
}
for (const [ix, iz] of [[59.3, 20.3], [60.7, 20.7]]) add(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 8), toon({ color: '#1a1a22' }), ix, 3.04, iz, world, { cast: false });
for (const [cx, cz] of [[59.4, 19.6], [60.9, 20.9]]) {
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 8), toon({ color: '#f4ead2' }), cx, 3.12, cz, world, { cast: false });
  add(new THREE.ConeGeometry(0.05, 0.18, 6), toon({ color: '#ffc21a' }), cx, 3.35, cz, world, { cast: false });
}
for (const [ux, uz] of [[59.8, 19.3], [60.4, 20.9]]) add(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 8), toon({ color: '#7a4a2a' }), ux, 3.07, uz, world, { cast: false });
{ const bk = add(tbox(0.55, 0.06, 0.4, 1), toon({ map: P.tex(P.bookCover()) }), 60.1, 2.99, 19.9, world, { cast: false }); bk.rotation.y = -0.3; }
add(new THREE.CylinderGeometry(0.11, 0.14, 0.4, 8), toon({ color: '#2a4a2a' }), 60.6, 3.17, 20.4, world, { cast: false }); // decanter

// ---------- bedroom (shot 8): a real room (was a bed floating in a dark void) ----------
// north wall behind the bed (z=-34) with a REAL window opening (x -56..-54, y 3.5..5.5) —
// centred above the bed (was x -53.5..-51.5, 2.5 m right of the look point — out of the narrow frame)
// the old "window" was a solid plaster panel with a dark glass on it, and the rain plane sat inside the room
add(tbox(7, 6, 0.4, 1), M.plaster, -59.5, 5, -34, world); // left of the window (x -63..-56)
add(tbox(7, 6, 0.4, 1), M.plaster, -50.5, 5, -34, world); // right of the window (x -54..-47)
add(tbox(2, 1.5, 0.4, 1), M.plaster, -55, 2.75, -34, world); // sill (below the window)
add(tbox(2, 2.5, 0.4, 1), M.plaster, -55, 6.75, -34, world); // lintel (above the window)
add(tbox(0.08, 2, 0.12, 1), M.plaster, -55, 4.5, -33.9, world); // mullion bar
add(tbox(2, 0.08, 0.12, 1), M.plaster, -55, 4.5, -33.9, world); // mullion crossbar
// night sky behind the window so it is not a black void (the rain falls in front of it, outside)
add(tbox(4, 4, 0.1, 1), toon({ color: '#2a3648' }), -55, 4.5, -36, world, { cast: false });
// side walls (frame the room; the camera sits inside it)
add(tbox(0.4, 6, 10, 1), M.plaster, -63, 5, -29, world);
add(tbox(0.4, 6, 10, 1), M.plaster, -47, 5, -29, world);
add(tbox(2.4, 0.5, 1.3, 1), M.plank, -55, 2.25, -30, world);            // bed frame
add(tbox(2.3, 0.25, 1.2, 1), toon({ color: '#e8e2d2' }), -55, 2.6, -30, world); // mattress
add(tbox(0.5, 0.2, 0.9, 1), toon({ color: '#f4f6fa' }), -56, 2.75, -30, world); // pillow
add(tbox(1.6, 0.03, 1.15, 1), toon({ color: '#7a4a8a' }), -55.1, 2.74, -30, world); // blanket FLAT on the mattress under her (was a 1.3x0.18x1.15 box at y 2.75, top 2.84 — a solid purple wall the same colour as her dress: it merged with her torso and hid her lower half, so she read as sinking into the bed. Now a thin layer she lies ON, top 2.755, her torso's lowest point ~2.80 clears it)
// bedside table with a lit candle (warm light in the dark room) + a rug + a chest at the foot of the bed
add(tbox(0.7, 0.7, 0.7, 1), M.plank, -53, 2.35, -28, world);
add(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 10), toon({ color: '#f2ead8' }), -53, 2.8, -28, world, { cast: false });
add(new THREE.ConeGeometry(0.05, 0.18, 6), toon({ color: '#ffc21a' }), -53, 3.02, -28, world, { cast: false }); // candle flame
const bedGlow = billboard(P.radial('255,180,90', 0.6), 2.5, 2.5, -53, 3.1, -28);
bedGlow.material.opacity = 0;
// warm wash on the LOWER north wall so the room reads (was a near-black void — the night light is too dim to show the plaster)
// (first version: 9x5 at y 4.5, opacity 0.4 — it covered the window and flooded the whole room orange, night sky included;
// now smaller, lower, fainter — it washes the wall behind the bed, not the window)
const bedWallGlow = billboard(P.radial('255,180,90', 0.35), 7, 3.5, -55, 3.2, -33.8);
bedWallGlow.material.opacity = 0;
const rug = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshBasicMaterial({ color: '#8a4a3a', transparent: true, opacity: 0.9, fog: true }));
rug.rotation.x = -Math.PI / 2; rug.position.set(-55, 2.01, -28); rug.userData.ndSkip = true; scene.add(rug);
add(tbox(1.1, 0.6, 0.7, 1), M.wood, -53, 2.3, -29.5, world); // chest at the foot of the bed (was at -57,-28, out of the narrow frame)

// ---------- dream station (shot 9): bubble + scientist + creature on a table ----------
// x=16 keeps the volcano out of the dream camera's frame (at x=10 the cone's east edge peeked in on the left)
// GROUNDED LAB (was a floating slab over dark water): stone back wall, floor disc centred under
// the table, beakers and a candle on the table — the dream is a room now, not a diorama
add(tbox(10, 7, 0.4, 1), M.stone, 16, 5.5, 15, world); // lab back wall (behind the table, fills the camera's background)
const dreamBubble = billboard(P.dreamBubble(), 6, 6, 16, 5, 20);
dreamBubble.material.opacity = 0;
add(tbox(2.6, 0.12, 1.1, 1), M.plank, 16, 2.9, 20, world);               // lab table (2.6 m — the creature at s 0.9 is 2 m long and must fit)
for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.1, 0.9, 0.1, 1), M.beam, 16 + sx * 1.15, 2.45, 20 + sz * 0.45, world);
// beakers on the table (glass cylinders, one with green liquid) + a lit candle
add(new THREE.CylinderGeometry(0.12, 0.12, 0.35, 12), toon({ color: '#a8d8e8' }), 15.2, 3.15, 20.2, world, { cast: false });
add(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 12), toon({ color: '#7ab86a' }), 16.9, 3.12, 20.25, world, { cast: false });
add(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 10), toon({ color: '#f2ead8' }), 17.3, 3.1, 20.3, world, { cast: false });
add(new THREE.ConeGeometry(0.05, 0.18, 8), toon({ color: '#ff8a20' }), 17.3, 3.32, 20.3, world, { cast: false }); // candle flame

// ---------- desk station (shot 10): desk + book that slides on ----------
// x=-10 keeps the volcano out of the desk camera's centre (it sat dead behind Mary)
// backdrop wall behind the desk so the background is a room, not the sea and the volcano
add(tbox(4, 4, 0.3, 1), M.plaster, -10, 4, 42.5, world);
const yearPlaqueOnWall = billboard(textPlaque('1818'), 2.5, 0.625, -10, 4.5, 42.7); // on the wall above the desk (y 4.5: at 4.9 the digits were clipped by the frame top — Zeno stills check)
add(tbox(2.4, 0.12, 1.2, 1), M.plank, -10, 2.9, 45, world);
for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.12, 0.9, 0.12, 1), M.beam, -10 + sx * 1.05, 2.45, 45 + sz * 0.5, world);
// front (modesty) panel under the desk top — the desk was just a top + 4 legs, so Mary's lower body
// (dress, legs, feet) showed through the open space under it, dangling oddly below the desk
add(tbox(2.4, 0.9, 0.08, 1), M.plank, -10, 2.45, 45.55, world);
// desk set: quill, papers, a lit candle (the desk was empty except for the book)
// (first pass put them at x -11..-11.2 and -8.9 — outside the frame at the desk, which only spans x -10.9..-9.1;
//  now clustered around the book, inside the frame)
add(new THREE.ConeGeometry(0.03, 0.5, 6), toon({ color: '#f4f6fa' }), -10.6, 3.05, 45.3, world, { cast: false }); // quill, lying on the desk
add(tbox(0.5, 0.03, 0.4, 1), toon({ color: '#f4f6fa' }), -9.3, 2.98, 44.7, world, { cast: false }); // papers
add(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 10), toon({ color: '#f2ead8' }), -10.8, 3.07, 44.6, world, { cast: false }); // candle
add(new THREE.ConeGeometry(0.04, 0.15, 6), toon({ color: '#ffc21a' }), -10.8, 3.25, 44.6, world, { cast: false }); // candle flame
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
  crackCone.material.opacity = S.glow * 0.55; // lava glow builds over 30 f (was tied to the 10 f boom ramp)
  // glowing crater mouth follows the squashing apex (y 20 -> 11.9) and brightens with the glow
  craterGlow.position.y = 18 - 6 * b;
  craterGlow.material.opacity = S.glow * 0.9; // deep orange at near-full opacity — 0.6 over bright blue sky blended pink
  // eruption column grows UPWARD from the crater (bottom anchored at y 12, top rises 30 -> 35.4)
  const ek = Math.max(0, Math.min(1, (f - BOOM_F) / 45));
  eruptColumn.material.opacity = ek * 0.95;
  eruptColumn.scale.setScalar(1 + ek * 0.3);
  eruptColumn.position.y = 12 + 9 * (1 + ek * 0.3);
  // eruption debris: launched at the boom, real gravity, gone after ~4 s (they fall back into the sea)
  debris.forEach((d) => {
    const t = (f - BOOM_F) / 30; // seconds since the boom
    if (f < BOOM_F || t > 4) { d.visible = false; return; }
    d.visible = true;
    const v = d.userData.v;
    d.position.set(v[0] * t, 20 + v[1] * t - 4.9 * t * t, -30 + v[2] * t);
    d.rotation.x += 0.1; d.rotation.y += 0.13;
  });
  // diegetic text: APRIL 1815 lives in shot 1, JUNE 1816 in shot 3, 1818 in shot 10 (frame ranges set in story.js SHOTS)
  aprilPlaque.material.opacity = f >= SHOTS[0].a && f <= SHOTS[0].b ? 1 : 0;
  junePlaque.material.opacity = f >= SHOTS[2].a && f <= SHOTS[2].b ? 1 : 0;
  yearPlaqueOnWall.material.opacity = f >= SHOTS[9].a && f <= SHOTS[9].b ? 1 : 0;
  // ash sky: three layered billboards drift at different speeds (parallax = depth), darkening as the ash spreads;
  // the falling flakes drop and drift with the wind; the sun dims and reddens
  for (const L of ashLayers) {
    L.m.material.opacity = Math.min(1, S.ashSpread * 2.2) * L.op;
    L.m.position.x = L.baseX + (f - 175) * L.speed * 0.12;
  }
  for (const fl of ashFlakes) {
    const u = fl.userData;
    const cyc = ((f - 175) * u.fall + u.seed * 10) % 35; // falls 35 m then wraps to the top
    fl.position.y = 42 - cyc;
    fl.position.x = u.baseX + (f - 175) * 0.06 + Math.sin(f * 0.3 + u.seed) * 0.5;
    fl.visible = S.id === 'ashsky' || S.id === 'erupt';
  }
  ashSun.material.opacity = S.id === 'ashsky' ? Math.max(0, 0.8 - S.ashSpread * 1.1) : 0;
  // white cloud billboards stay bright in dark lights (MeshBasicMaterial, no fog) — dim them for ash/night/dusk shots
  const dimClouds = shotAt(f).light === 'dusk' || shotAt(f).light === 'night' || shotAt(f).light === 'ash';
  // white clouds stay bright in the ash light — the sky there is pale, so they read as ordinary clouds
  for (const [ci, c] of clouds.entries()) {
    if (c.userData.isCloud) {
      c.material.opacity = dimClouds ? 0.45 : 1;
      // clouds drift with the wind (5 m/s, wrapping over 200 m) — the opening was a still image
      c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    }
  }
  // creature-shaped ash above Tambora, only in the closing shot
  creatureAsh.material.opacity = S.ashShape * 0.95;
  // snow: ground disc fades in, caps appear, flakes fall and drift down
  snowGroundMat.opacity = S.snow * 0.92;
  // corn sways in the wind (less as snow weighs it down) — the stalks never moved before
  const swayAmp = 0.04 * (1 - S.snow * 0.4);
  for (const p of cornPlants) {
    p.rotation.z = Math.sin(f * 0.05 + p.userData.phase) * swayAmp;
    p.rotation.x = Math.cos(f * 0.04 + p.userData.phase) * swayAmp * 0.7;
  }
  // snow caps GROW with the snow (f247->f297) instead of popping on at S.snow>0.5 — the 5-frame pop
  for (const cap of snowCaps) {
    const k = Math.max(0, Math.min(1, (S.snow - 0.05) / 0.5));
    cap.visible = k > 0; cap.scale.setScalar(Math.max(0.05, k));
  }
  // farmer footprints appear as he passes (and stay for the rest of the shot)
  for (const fp of footprints) fp.visible = f >= fp.userData.appearF && f <= 414;
  snowfalls.forEach((m, i) => {
    m.material.opacity = S.snow * 0.9;
    m.visible = S.snow > 0.01;
    m.position.y = 9 - ((f / 30 * 0.9 + i * 2.1) % 4.5); // slow fall, wraps
    m.position.x = (i === 0 ? -55 : -58) + Math.sin(f / 30 * 0.7 + i * 2) * 0.5; // slight drift
  });
  // rain: villa plane in shots 5-6, bedroom-window plane in shot 8; streaks scroll down
  rainVilla.visible = S.rainVilla;
  if (S.rainVilla) rainVilla.material.map.offset.y = (f / 30 * 0.9) % 1;
  // near rain plane (foreground streaks, only in the wide villa shot — the window shot's camera is at z=-10, inside it)
  rainVillaNear.visible = S.rainVilla && S.id === 'villa';
  if (rainVillaNear.visible) rainVillaNear.material.map.offset.y = (f / 30 * 1.3) % 1;
  // rain splashes on the lake: each ring blinks on for ~6 f in turn (a splash appears, spreads, vanishes)
  splashes.forEach((s, i) => {
    const ph = (f / 6 + i * 1.7) % 1;
    s.material.opacity = S.rainVilla && S.id === 'villa' ? (ph < 0.5 ? 0.7 * (1 - ph * 2) : 0) : 0;
    s.scale.setScalar(0.6 + ph * 1.2);
  });
  // the room behind the window (shots 5-6): firelight glow + candle flicker + rain scrolling on the glass
  roomGlow.material.opacity = S.rainVilla ? 0.7 + 0.06 * Math.sin(f * 0.8) : 0;
  roomCandle.scale.y = S.rainVilla ? 1 + 0.2 * Math.sin(f * 1.9) : 1;
  winRainVilla.visible = S.rainVilla;
  if (S.rainVilla) { winRainVilla.material.opacity = 0.6; winRainVilla.material.map.offset.y = (f / 30 * 1.4) % 1; }
  rainBed.visible = S.rainBed;
  if (S.rainBed) rainBed.material.map.offset.y = (f / 30 * 0.9) % 1;
  // bedroom candle glow (warm light in the dark room, flickers gently) + wall wash
  bedGlow.material.opacity = S.id === 'bed' ? 0.5 + 0.05 * Math.sin(f * 1.7) : 0;
  bedWallGlow.material.opacity = S.id === 'bed' ? 0.2 : 0;
  // fireplace fire in shot 7: 3 flame cones change SHAPE (scale.y flickers at different
  // frequencies), embers glow/pulse, the glow billboard breathes, and the warm sun light
  // itself flickers — a static opacity pulse on a flat billboard was the old "balloon" fire
  if (S.fire) {
    flames.forEach((fl, i) => { const s = 1 + 0.16 * Math.sin(f * 0.9 + i * 2.1) + 0.09 * Math.sin(f * 2.7 + i * 1.3); fl.scale.set(1 + 0.06 * Math.sin(f * 1.7 + i), s, 1); });
    embers.forEach((e, i) => { const p = 0.75 + 0.25 * Math.sin(f * 1.1 + i * 2.4); e.scale.setScalar(p); e.position.y = 2.28 + 0.05 * Math.sin(f * 0.8 + i * 1.7); });
    fireGlow.material.opacity = 0.3 + 0.1 * Math.sin(f * 1.3) + 0.05 * Math.sin(f * 3.1);
    candleFlame.scale.y = 1 + 0.2 * Math.sin(f * 1.9);
    sun.intensity = 2.2 * (1 + 0.05 * Math.sin(f * 0.9) + 0.03 * Math.sin(f * 2.3)); // firelight breathing on the room
    winRain.material.opacity = 0.45 + 0.15 * Math.sin(f * 0.7);
  } else { fireGlow.material.opacity = 0; }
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
