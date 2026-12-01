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
const grassMat = texM(P.grass(6), 40, 40);
const grassMatNear = texM(P.grass(6), 4, 4);
const redDirtMat = texM(P.redDirt(62), 6, 6);
const whitewashMat = texM(P.plaster(72, 30), 1, 1);
const thatchMat = texM(P.thatch(64), 2, 2);
const bananaLeafMat = toon({ color: '#4a8a3a' });
const bananaLeaf2Mat = toon({ color: '#5a9a42' });
const bananaTrunkMat = toon({ color: '#7a8a5a' });
const roofRedMat = toon({ color: '#8a3a28' });
const woodDarkMat = toon({ color: '#4a3524' });
const deskWoodMat = texM(P.planks(11), 1, 1);
const chalkMat = toon({ color: '#2e4a3a' });
const paperMat = toon({ color: '#f2ead8' });
const brassMat2 = toon({ color: '#b08a4a' });
const ironMat2 = toon({ color: '#5c5a57' });
const lampGlowMat2 = toon({ color: '#ffe8b0' });
const windowLightMat = toon({ color: '#bfe0f0' });
const hutWallMat = texM(P.plaster(73, 35), 1, 1);
const mudMat = texM(P.mud(63), 3, 3);
const flatBrownMat = toon({ color: '#8a6a3e' });
const hillMat = toon({ color: '#7aa64c' });
const hillFarMat = toon({ color: '#86ad60' });
const doorWoodMat = toon({ color: '#5a3a24' });

// ---------- TERRAIN: green lakeshore ----------
// One continuous green grass ground plane at y=1.98 under everything. Stations build
// their own floors on top (floors at y=1.96, tops at 2.01, same as the kit's interiors).
{
  const gGeo = new THREE.PlaneGeometry(1600, 1600);
  const ground = new THREE.Mesh(gGeo, grassMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = 1.98; ground.receiveShadow = true; scene.add(ground);
}
// Lake Victoria behind the school: a water patch north of the school (x -30..15, z -90..-40)
{
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(45, 50), waterMat);
  lake.rotation.x = -Math.PI / 2; lake.position.set(-7.5, 2.05, -65); lake.userData.nd = waterNd; scene.add(lake);
  // a sandy shore strip where the grass meets the lake
  const shore = new THREE.Mesh(new THREE.PlaneGeometry(45, 4), texM(P.dirt(7), 6, 1));
  shore.rotation.x = -Math.PI / 2; shore.position.set(-7.5, 2.02, -38.5); shore.receiveShadow = true; scene.add(shore);
}
// grass tufts: green cones in clusters near the action (sway in worldState)
const grassTufts = [];
{
  const r = P.rng(71);
  const spots = [[-12, -8, 10, 8], [8, -8, 10, 8], [-12, 8, 10, 14], [8, 8, 10, 14]]; // [x0, z0, w, d] yard clusters
  for (const [x0, z0, w, d] of spots) for (let i = 0; i < 18; i++) {
    const x = x0 + r() * w, z = z0 + r() * d;
    if (Math.abs(x) < 4.5 && Math.abs(z) < 3.5) continue; // keep the school footprint clear
    if (Math.abs(x) < 1.5 && z > 3 && z < 12) continue; // keep the yard path clear
    const h = 0.5 + r() * 0.35;
    const st = add(new THREE.ConeGeometry(0.24, h, 7), i % 2 ? toon({ color: '#5a8a3c' }) : toon({ color: '#6a9a42' }), x, 2 + h / 2, z, world, { cast: false });
    st.userData.baseRot = (r() - 0.5) * 0.15; st.userData.ph = r() * 6.28;
    grassTufts.push(st);
  }
}
// dirt path from the school door across the yard to the south
add(tbox(2.0, 0.06, 9, 6), redDirtMat, 0, 2.0, 7.5, world, { cast: false });
// distant low hills + far-shore hills across the lake, so the horizon is never empty
for (const [hx, hz, hr] of [[-120, -140, 55], [80, -160, 70], [150, 60, 60], [-140, 80, 65], [-30, -130, 45], [10, -135, 50]]) {
  const h = add(new THREE.SphereGeometry(hr, 16, 12), hr > 60 ? hillFarMat : hillMat, hx, 8 - hr * 0.32, hz, world, { cast: false });
  h.scale.y = 0.32;
}
// banana tree factory: trunk + a crown of big drooping leaves
const bananaTree = (x, z, s = 1) => {
  const g = new THREE.Group(); g.position.set(x, 2, z); g.scale.setScalar(s); world.add(g);
  add(new THREE.CylinderGeometry(0.14, 0.2, 2.6, 8), bananaTrunkMat, 0, 1.3, 0, g);
  const r = P.rng(31 + Math.round(x * 10 + z));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + r() * 0.5;
    const leaf = add(tbox(1.9, 0.04, 0.55, 1), i % 2 ? bananaLeafMat : bananaLeaf2Mat, Math.cos(a) * 0.85, 2.7, Math.sin(a) * 0.85, g, { cast: false });
    leaf.rotation.y = -a; leaf.rotation.z = 0.45;
  }
  // a bunch of green bananas under the crown
  add(new THREE.SphereGeometry(0.22, 8, 6), toon({ color: '#7aa83c' }), 0.3, 2.3, 0.2, g, { cast: false }).scale.set(1, 1.4, 1);
  return g;
};
bananaTree(-10, -6, 1.2); bananaTree(11, -8, 1.0); bananaTree(-13, 9, 0.9); bananaTree(13, 6, 1.1); bananaTree(-18, -14, 1.3); bananaTree(18, -14, 0.8);
// two fishing canoes on the lake
const canoe = (x, z, ry) => {
  const g = new THREE.Group(); g.position.set(x, 2.12, z); g.rotation.y = ry; scene.add(g);
  add(tbox(2.4, 0.22, 0.6, 1), woodDarkMat, 0, 0, 0, g, { cast: false });
  for (const s of [-1, 1]) { const tip = add(new THREE.ConeGeometry(0.3, 0.7, 4), woodDarkMat, s * 1.45, 0, 0, g, { cast: false }); tip.rotation.z = s * Math.PI / 2; tip.scale.set(1, 1, 0.8); }
  add(tbox(0.5, 0.06, 0.5, 1), deskWoodMat, -0.4, 0.14, 0, g, { cast: false }); // a seat board
  return g;
};
canoe(-15, -50, 0.4); canoe(-22, -55, -0.3);

// ---------- Mission school building (shot 1) ----------
// Whitewashed plaster, red pitched roof, a cross on the front gable, shuttered windows,
// a wooden door with steps. 7 m wide, 4 m tall, 5 m deep, centred (0,2,0), front to +z.
const schoolGroup = new THREE.Group(); scene.add(schoolGroup);
{
  add(tbox(7, 4, 5, 2), whitewashMat, 0, 4, 0, schoolGroup); // walls: base y=2 (ground), top y=6
  // pitched roof: two sloped panels + gable triangles at the EAST and WEST ends
  // (the ridge runs along x; the triangles close the gable ends, not the slopes)
  for (const s of [-1, 1]) {
    const panel = add(tbox(7.6, 0.12, 3.1, 1), roofRedMat, 0, 6.9, s * 1.35, schoolGroup);
    panel.rotation.x = s * 0.62;
  }
  for (const s of [-1, 1]) {
    const tri = new THREE.Mesh(new THREE.BufferGeometry(), whitewashMat);
    const v = new Float32Array([-2.5, 0, 0, 2.5, 0, 0, 0, 1.9, 0]);
    tri.geometry.setAttribute('position', new THREE.BufferAttribute(v, 3)); tri.geometry.computeVertexNormals();
    tri.position.set(s * 3.5, 6, 0); tri.rotation.y = s * Math.PI / 2; tri.castShadow = true; schoolGroup.add(tri);
  }
  // the cross on the east gable (mission school), proud of the triangle face
  add(tbox(0.1, 0.9, 0.12, 1), woodDarkMat, 3.56, 7.0, 0, schoolGroup, { cast: false });
  add(tbox(0.1, 0.12, 0.55, 1), woodDarkMat, 3.56, 7.15, 0, schoolGroup, { cast: false });
  // the door, centred on the front face, with stone steps
  add(tbox(1.2, 2.6, 0.12, 1), doorWoodMat, 0, 3.3, 2.55, schoolGroup);
  add(tbox(0.06, 0.06, 0.3, 1), brassMat2, 0.4, 3.3, 2.62, schoolGroup, { cast: false }); // door handle
  add(tbox(1.8, 0.25, 0.8, 1), M.stone, 0, 2.12, 2.9, schoolGroup, { cast: false }); // step
  add(tbox(1.4, 0.25, 0.6, 1), M.stone, 0, 2.12, 3.6, schoolGroup, { cast: false }); // lower step
  // shuttered windows on the front face + plain windows on the sides
  for (const wx of [-2.3, 2.3]) {
    add(tbox(1.1, 1.3, 0.1, 1), windowLightMat, wx, 4.2, 2.55, schoolGroup, { cast: false });
    for (const s of [-1, 1]) add(tbox(0.5, 1.3, 0.06, 1), toon({ color: '#3a5a3a' }), wx + s * 0.85, 4.2, 2.55, schoolGroup, { cast: false }); // shutters
    add(tbox(1.3, 0.08, 0.12, 1), woodDarkMat, wx, 4.9, 2.55, schoolGroup, { cast: false }); // lintel
  }
  for (const s of [-1, 1]) {
    add(tbox(0.1, 1.2, 1.0, 1), windowLightMat, s * 3.55, 4.2, 0, schoolGroup, { cast: false });
    add(tbox(0.08, 0.08, 1.1, 1), woodDarkMat, s * 3.55, 4.2, 0, schoolGroup, { cast: false }); // cross bar
  }
  // a small bell cote on the roof ridge: two posts + a brass bell
  for (const s of [-1, 1]) add(tbox(0.1, 0.7, 0.1, 1), woodDarkMat, s * 0.25, 8.1, 0, schoolGroup, { cast: false });
  add(tbox(0.7, 0.1, 0.1, 1), woodDarkMat, 0, 8.45, 0, schoolGroup, { cast: false });
  add(new THREE.SphereGeometry(0.16, 10, 8), brassMat2, 0, 8.25, 0, schoolGroup, { cast: false });
}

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
// diegetic text plaques (3 total, max 1 per frame): shot 1, shot 5, shot 10.
// The date plaque floats over the school yard (school camera is ~16 m off, so it is 4.5 m
// wide). The spread plaque is a WALL CHART above the chalkboard (see classroom section).
// The map plaque floats above the near edge of the painted map.
const datePlaque = billboard(textPlaque('30 January 1962', 1200, 256), 4.5, 1.05, 0, 9.5, 0); // floats above the roofline, clear of the ridge (peak y=7.9)
const mapPlaque = billboard(textPlaque('14 schools · ~1,000 people', 1400, 256), 3.6, 0.66, 0, 7, 63.5);
for (const pl of [datePlaque, mapPlaque]) { pl.material.opacity = 0; pl.material.depthWrite = true; }

// ---------- Classroom (shots 2, 3, 4, 5, 11) ----------
// Room x 55..65, z -33..-27 (open to the south where the camera sits), ceiling at y=8.
// Desks: 3 rows (z -31.4 / -29.8 / -28.2) x 6 (x 56.25 + i*1.5). Girls stand NORTH of their
// desks (story.js), so the desk occludes their legs and they read as seated at the desk.
const classGroup = new THREE.Group(); scene.add(classGroup);
const classDesks = [];
const classChairs = [];
let classCeiling;
{
  add(tbox(10, 0.1, 13, 2), texM(P.planks(1), 4, 2), 60, 1.96, -26.5, classGroup, { cast: false }); // floor runs south to z=-20, under the camera
  add(tbox(10, 6, 0.4, 2), texM(P.plaster(8), 1, 1), 60, 5, -33, classGroup);          // north wall
  add(tbox(0.4, 6, 6, 2), texM(P.plaster(8), 1, 1), 55, 5, -30, classGroup);          // west wall
  add(tbox(0.4, 6, 6, 2), texM(P.plaster(8), 1, 1), 65, 5, -30, classGroup);          // east wall
  classCeiling = new THREE.Group(); classGroup.add(classCeiling);
  add(tbox(10, 0.15, 6, 2), M.plank, 60, 8, -30, classCeiling, { cast: false }); // ceiling (gated off in the steep top shot only)
  for (const bz of [-28, -32]) add(tbox(10, 0.3, 0.4, 1), M.beamDark, 60, 7.7, bz, classCeiling); // ceiling beams
  // the chalkboard on the north wall, with chalk writing
  const chalkC = document.createElement('canvas'); chalkC.width = 1024; chalkC.height = 384; const cg = chalkC.getContext('2d');
  cg.fillStyle = '#2e4a3a'; cg.fillRect(0, 0, 1024, 384);
  cg.strokeStyle = '#5a3a24'; cg.lineWidth = 14; cg.strokeRect(4, 4, 1016, 376);
  cg.fillStyle = '#f2f2e8'; cg.textAlign = 'left'; cg.textBaseline = 'middle';
  cg.font = 'bold 92px DejaVu Serif, serif'; cg.fillText('KASHASHA', 60, 100);
  cg.font = '64px DejaVu Serif, serif'; cg.fillText('2 + 2 = 4', 60, 230);
  cg.fillText('a  b  c  d', 560, 230);
  cg.strokeStyle = '#f2f2e8'; cg.lineWidth = 5;
  cg.beginPath(); cg.arc(880, 110, 55, 0, 7); cg.stroke(); // a chalk sun in the corner
  for (let a = 0; a < 8; a++) { const r0 = 70, r1 = 90, an = a / 8 * Math.PI * 2; cg.beginPath(); cg.moveTo(880 + Math.cos(an) * r0, 110 + Math.sin(an) * r0); cg.lineTo(880 + Math.cos(an) * r1, 110 + Math.sin(an) * r1); cg.stroke(); }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6),
    new THREE.MeshBasicMaterial({ map: P.tex(chalkC), transparent: false, fog: true }));
  board.position.set(60, 4.7, -32.78); board.userData.ndSkip = true; classGroup.add(board);
  // the wall chart above the chalkboard: "95 of 159 pupils" — visible ONLY in shot 5
  const chart = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.7),
    new THREE.MeshBasicMaterial({ map: P.tex(textPlaque('95 of 159 pupils', 1200, 256)), transparent: false, fog: true }));
  chart.position.set(60, 6.1, -32.78); chart.userData.ndSkip = true; classGroup.add(chart);
  chart.visible = false;
  classGroup.userData.chart = chart;
  // a wall clock on the north wall, east side
  const clock = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.MeshBasicMaterial({ map: P.tex(P.clockFace(24)), transparent: false, fog: true }));
  clock.position.set(63.8, 6.3, -32.78); clock.userData.ndSkip = true; classGroup.add(clock);
  // windows with daylight on the east + west walls: bright planes + cross bars
  for (const [wx, ry] of [[55.25, Math.PI / 2], [64.75, -Math.PI / 2]]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0), windowLightMat);
    win.position.set(wx, 4.8, -30); win.rotation.y = ry; win.userData.ndSkip = true; classGroup.add(win);
    const barV = add(tbox(0.06, 2.0, 0.06, 1), woodDarkMat, wx + (wx < 60 ? 0.04 : -0.04), 4.8, -30, classGroup, { cast: false });
    const barH = add(tbox(0.06, 0.06, 1.6, 1), woodDarkMat, wx + (wx < 60 ? 0.04 : -0.04), 4.8, -30, classGroup, { cast: false });
    void barV; void barH;
  }
  // the teacher's desk at the front + books + inkwell
  add(tbox(1.7, 0.08, 0.8, 1), deskWoodMat, 60, 2.78, -32.2, classGroup);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.08, 0.78, 0.08, 1), woodDarkMat, 60 + sx * 0.75, 2.4, -32.2 + sz * 0.32, classGroup);
  add(tbox(0.4, 0.12, 0.3, 1), toon({ color: '#7a3a28' }), 59.6, 2.88, -32.2, classGroup, { cast: false }); // a book
  add(tbox(0.35, 0.1, 0.28, 1), toon({ color: '#3a5a7a' }), 59.6, 2.99, -32.2, classGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.06, 0.08, 0.12, 10), ironMat2, 60.5, 2.88, -32.2, classGroup, { cast: false }); // inkwell
  // the 18 pupil desks: top + front panel + legs + a book + an inkwell each
  const makeDesk = (x, z) => {
    const d = new THREE.Group(); d.position.set(x, 2, z); classGroup.add(d); classDesks.push(d);
    add(tbox(1.1, 0.07, 0.55, 1), deskWoodMat, 0, 0.78, 0, d);
    add(tbox(1.1, 0.55, 0.05, 1), deskWoodMat, 0, 0.48, 0.25, d); // front panel (south face, toward the camera)
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.06, 0.75, 0.06, 1), woodDarkMat, sx * 0.48, 0.38, sz * 0.22, d);
    add(tbox(0.3, 0.05, 0.22, 1), toon({ color: '#8a6a3a' }), -0.2, 0.84, 0, d, { cast: false }); // a book on the desk
    add(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 8), ironMat2, 0.3, 0.85, 0.1, d, { cast: false }); // inkwell
    return d;
  };
  for (const dz of [-31.4, -29.8, -28.2]) for (const dx of [56.25, 57.75, 59.25, 60.75, 62.25, 63.75]) makeDesk(dx, dz);
  // three chairs along the south side edges (two tip over in the empty-classroom shot) —
  // round B: the centre chair loomed in the foreground of every classroom shot
  const makeChair = (x, z, ry) => {
    const ch = new THREE.Group(); ch.position.set(x, 2, z); ch.rotation.y = ry; classGroup.add(ch); classChairs.push(ch);
    add(tbox(0.5, 0.06, 0.5, 1), woodDarkMat, 0, 0.45, 0, ch);
    add(tbox(0.5, 0.7, 0.06, 1), woodDarkMat, 0, 0.8, -0.22, ch);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.05, 0.45, 0.05, 1), woodDarkMat, sx * 0.2, 0.22, sz * 0.2, ch);
    return ch;
  };
  makeChair(56.5, -27.6, 0.4); makeChair(63.5, -28.6, -0.3); makeChair(63.2, -27.4, 2.8);
  // a fourth chair, knocked over on its side between the front desks — visible ONLY in
  // the empty-classroom shot (round C: the side chairs tip out of frame, so the
  // "abandoned room" signal vanished when the chairs moved to the edges)
  const tippedChair = new THREE.Group(); tippedChair.position.set(60, 2.25, -27.8); tippedChair.rotation.z = 1.5; classGroup.add(tippedChair);
  add(tbox(0.5, 0.06, 0.5, 1), woodDarkMat, 0, 0, 0, tippedChair);
  add(tbox(0.5, 0.7, 0.06, 1), woodDarkMat, 0, 0.35, -0.22, tippedChair);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.05, 0.45, 0.05, 1), woodDarkMat, sx * 0.2, 0, sz * 0.2, tippedChair);
  classGroup.userData.tippedChair = tippedChair;
  // bookshelf on the west wall + coloured books
  add(tbox(0.35, 2.2, 1.6, 1), woodDarkMat, 55.4, 3.1, -32, classGroup);
  const bookCols = ['#7a3a28', '#3a5a7a', '#5a7a3a', '#8a6a3a', '#6a3a6a'];
  for (let s = 0; s < 3; s++) for (let b = 0; b < 6; b++) {
    add(tbox(0.22, 0.32, 0.16, 1), toon({ color: bookCols[(s * 6 + b) % 5] }), 55.4, 2.5 + s * 0.6, -32.6 + b * 0.24, classGroup, { cast: false });
  }
  // a globe on top of the bookshelf + a bucket + broom in the south-west corner —
  // round C: on the teacher's desk it peeked from behind a girl's shoulder like a backpack
  const globe = add(new THREE.SphereGeometry(0.32, 14, 10), texM(P.globe(23), 1, 1), 55.4, 4.55, -32, classGroup, { cast: false });
  void globe;
  add(new THREE.CylinderGeometry(0.22, 0.18, 0.4, 10), ironMat2, 55.8, 2.2, -27.8, classGroup, { cast: false }); // bucket
  const broom = add(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), woodDarkMat, 56.1, 2.7, -27.7, classGroup, { cast: false });
  broom.rotation.z = 0.3;
  // coat pegs on the east wall + satchels on the floor below
  for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 6), ironMat2, 64.75, 4.6, -28.5 - i * 0.5, classGroup, { cast: false });
  for (const [sx, sz] of [[64.3, -28.4], [64.3, -29.2]]) add(tbox(0.35, 0.3, 0.25, 1), toon({ color: '#6a4a2a' }), sx, 2.15, sz, classGroup, { cast: false });
  // the hanging lamp: cord + shade + warm bulb over the middle of the room
  const lamp = new THREE.Group(); lamp.position.set(60, 7.9, -30); classGroup.add(lamp);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), ironMat2, 0, -0.45, 0, lamp, { cast: false });
  const shade = add(new THREE.ConeGeometry(0.35, 0.3, 12), brassMat2, 0, -1.0, 0, lamp, { cast: false });
  shade.rotation.x = Math.PI;
  add(new THREE.SphereGeometry(0.14, 10, 8), lampGlowMat2, 0, -1.15, 0, lamp, { cast: false });
  // the three front desks glow slightly in the top shot (their girls started it)
  classGroup.userData.glows = [];
  for (const gx of [57.75, 59.25, 60.75]) {
    const glow = billboard(P.radial('255,220,120', 0.5), 2.4, 1.8, gx, 4.4, -31.4);
    glow.material.opacity = 0;
    classGroup.userData.glows.push(glow);
  }
  // light shafts from the east window, visible only in the empty-classroom shot —
  // round E: narrower (1.2 m) and fainter (0.14) — round D's 2.2 m / 0.25 shafts washed
  // out the chalkboard's right half
  classGroup.userData.shafts = [];
  for (const [sx, sz, ry] of [[62.3, -29.5, 0.5], [62.3, -31, 0.5]]) {
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 5.5),
      new THREE.MeshBasicMaterial({ color: '#ffe8b0', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    shaft.position.set(sx, 4.6, sz); shaft.rotation.set(0.5, 0, 0.35); shaft.userData.ndSkip = true; shaft.renderOrder = -1; // round C: the y=-PI/2 turn made the faces point east/west (edge-on to the camera, invisible)
    classGroup.add(shaft); classGroup.userData.shafts.push(shaft);
  }
}

// ---------- School gate (shot 6) ----------
// A fence + gate at (-60,2,20), on the dirt road out of the school yard. The gate swings
// shut behind the girls (worldState, S.gateSwing). The school wall runs behind it.
const gateGroup = new THREE.Group(); scene.add(gateGroup);
let gateDoor;
{
  add(tbox(20, 0.06, 4, 6), redDirtMat, -60, 2.0, 20, gateGroup, { cast: false }); // the road through the gate
  // fence line along z=17.5, with a gap at the gate (x -63..-58)
  for (let x = -70; x <= -50; x += 2) {
    if (x > -64 && x < -57) continue;
    add(tbox(0.12, 1.1, 0.12, 1), woodDarkMat, x, 2.55, 17.5, gateGroup, { cast: false });
  }
  add(tbox(20, 0.08, 0.08, 1), woodDarkMat, -60, 2.9, 17.5, gateGroup, { cast: false });
  // gate posts + the gate itself (hinged at the west post, swings open to the yard)
  for (const gx of [-63, -58]) add(tbox(0.18, 1.6, 0.18, 1), woodDarkMat, gx, 2.8, 17.5, gateGroup);
  gateDoor = new THREE.Group(); gateDoor.position.set(-63, 2, 17.5); gateDoor.rotation.y = 0.9; gateGroup.add(gateDoor);
  for (const gy of [2.4, 2.8, 3.2]) add(tbox(4.6, 0.09, 0.09, 1), woodDarkMat, 2.3, gy, 0, gateDoor, { cast: false });
  for (const gx of [0.3, 2.3, 4.3]) add(tbox(0.09, 1.1, 0.09, 1), woodDarkMat, gx, 2.8, 0, gateDoor, { cast: false });
  // the school's whitewashed yard wall behind the gate + banana trees
  add(tbox(12, 2.2, 0.3, 2), whitewashMat, -60, 3.1, 24, gateGroup);
  add(tbox(12, 0.25, 0.4, 1), roofRedMat, -60, 4.3, 24, gateGroup, { cast: false }); // wall cap
  bananaTree(-68, 26, 1.1); bananaTree(-52, 25, 1.0); bananaTree(-70, 14, 0.9);
  // grass tufts in the foreground (round C: the gate shot's foreground lawn was empty)
  const gr = P.rng(77);
  for (let i = 0; i < 8; i++) {
    const x = -66 + gr() * 8, z = 12 + gr() * 4, h = 0.5 + gr() * 0.35;
    const st = add(new THREE.ConeGeometry(0.24, h, 7), i % 2 ? toon({ color: '#5a8a3c' }) : toon({ color: '#6a9a42' }), x, 2 + h / 2, z, gateGroup, { cast: false });
    st.userData.baseRot = (gr() - 0.5) * 0.15; st.userData.ph = gr() * 6.28; grassTufts.push(st);
  }
}

// ---------- Dirt road home (shot 7) ----------
// A rutted red-dirt road along z at (60,2,-60): ruts, fence posts, banana trees, grass;
// three small huts far ahead where the village lies.
const roadGroup = new THREE.Group(); scene.add(roadGroup);
{
  add(tbox(4, 0.06, 30, 6), redDirtMat, 60, 2.0, -60, roadGroup, { cast: false }); // the road, z -75..-45
  for (const rx of [59.2, 60.8]) add(tbox(0.45, 0.02, 30, 1), toon({ color: '#7a4028' }), rx, 2.04, -60, roadGroup, { cast: false }); // wheel ruts
  for (let z = -74; z <= -46; z += 2.5) add(tbox(0.12, 1.1, 0.12, 1), woodDarkMat, 57.5, 2.55, z, roadGroup, { cast: false }); // fence posts, west side
  add(tbox(0.08, 0.08, 28, 1), woodDarkMat, 57.5, 2.9, -60, roadGroup, { cast: false }); // fence rail
  // grass tufts along the WEST verge only — round B: east-side tufts loomed by the camera
  const r = P.rng(41);
  for (let i = 0; i < 24; i++) {
    const x = 60 - (2.6 + r() * 2.5), z = -74 + r() * 28, h = 0.5 + r() * 0.35;
    const st = add(new THREE.ConeGeometry(0.24, h, 7), i % 2 ? toon({ color: '#5a8a3c' }) : toon({ color: '#6a9a42' }), x, 2 + h / 2, z, roadGroup, { cast: false });
    st.userData.baseRot = (r() - 0.5) * 0.15; st.userData.ph = r() * 6.28; grassTufts.push(st);
  }
  bananaTree(55, -52, 1.1); bananaTree(54.5, -58, 1.0); bananaTree(54.5, -66, 1.2); bananaTree(55.5, -72, 0.9);
  // three small huts far ahead (the village the girls are walking to)
  const hut = (x, z, s = 1) => {
    const h = new THREE.Group(); h.position.set(x, 2, z); h.scale.setScalar(s); roadGroup.add(h);
    add(new THREE.CylinderGeometry(1.6, 1.7, 1.8, 12), hutWallMat, 0, 0.9, 0, h);
    const roof = add(new THREE.ConeGeometry(2.1, 1.6, 12), thatchMat, 0, 2.6, 0, h, { cast: false });
    void roof;
    add(tbox(0.7, 1.1, 0.1, 1), doorWoodMat, 0, 0.55, 1.65, h, { cast: false });
    return h;
  };
  hut(56, -76, 1); hut(63, -78, 1.1); hut(59, -80, 0.9);
}

// ---------- Nshamba village (shot 8) ----------
// Six round thatched huts, dirt paths, cooking pots, baskets, a big tree.
const villageGroup = new THREE.Group(); scene.add(villageGroup);
{
  // dirt paths between the huts
  for (const [px, pz, pr] of [[-60, -30, 4], [-61, -32, 3], [-58.5, -30.5, 2.5]]) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(pr, 20), flatBrownMat);
    p.rotation.x = -Math.PI / 2; p.position.set(px, 2.01, pz); p.receiveShadow = true; villageGroup.add(p);
  }
  const hut = (x, z, s = 1) => {
    const h = new THREE.Group(); h.position.set(x, 2, z); h.scale.setScalar(s); villageGroup.add(h);
    add(new THREE.CylinderGeometry(1.6, 1.7, 1.8, 12), hutWallMat, 0, 0.9, 0, h);
    add(new THREE.ConeGeometry(2.1, 1.6, 12), thatchMat, 0, 2.6, 0, h, { cast: false });
    add(tbox(0.7, 1.1, 0.1, 1), doorWoodMat, 0, 0.55, 1.65, h, { cast: false });
    return h;
  };
  // round B: the south-row huts sat on the camera's sightline into the square — the
  // south huts move to the west edge, one hut frames the east edge, the square stays open
  hut(-67.5, -25.5, 1); hut(-63.5, -24, 1.1); hut(-66.5, -31, 0.95); hut(-54, -29, 1); hut(-63, -36.5, 1.05); hut(-57.5, -36, 0.9);
  // cooking pots + a fire ring + baskets between the huts
  add(new THREE.CylinderGeometry(0.35, 0.28, 0.5, 10), ironMat2, -61, 2.25, -30, villageGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.3, 0.24, 0.45, 10), toon({ color: '#7a4a2a' }), -59, 2.22, -31.5, villageGroup, { cast: false });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    add(new THREE.DodecahedronGeometry(0.16, 0), M.stone, -60 + Math.cos(a) * 0.7, 2.1, -33 + Math.sin(a) * 0.7, villageGroup, { cast: false });
  }
  for (const [bx, bz] of [[-64, -29], [-58, -33.5], [-62.5, -35]]) {
    add(new THREE.CylinderGeometry(0.3, 0.36, 0.45, 10), toon({ color: '#a8823a' }), bx, 2.22, bz, villageGroup, { cast: false });
  }
  // a big shade tree at the north-west corner of the village (round B: it stood in the
  // middle of the square and its canopy filled the frame) — smaller canopy than v1
  const tree = new THREE.Group(); tree.position.set(-64, 2, -37); villageGroup.add(tree);
  add(new THREE.CylinderGeometry(0.22, 0.34, 3.0, 8), M.trunk, 0, 1.5, 0, tree);
  add(new THREE.SphereGeometry(1.6, 10, 8), toon({ color: '#4a7a34' }), 0, 3.9, 0, tree, { cast: false });
  add(new THREE.SphereGeometry(1.1, 10, 8), toon({ color: '#5a8a42' }), 1.2, 3.4, 0.5, tree, { cast: false });
  add(new THREE.SphereGeometry(1.0, 10, 8), toon({ color: '#4a7a34' }), -1.1, 3.5, -0.4, tree, { cast: false });
  bananaTree(-68, -24, 1.1); bananaTree(-52, -34, 1.0); bananaTree(-67, -38, 1.2);
}

// ---------- School door close-up (shot 9) ----------
// A plaster wall section with a real doorway: the wooden door swings open (reopen 21 May)
// and shut again (June); a chain + padlock swing off the door and loop back on.
const doorGroup = new THREE.Group(); scene.add(doorGroup);
let schoolDoor, chainLock;
{
  // wall segments around the doorway (x 57..63, door opening x 59.4..60.6, y 2..6.5)
  add(tbox(2.4, 4.5, 0.4, 2), whitewashMat, 58.2, 4.25, 60, doorGroup); // west segment
  add(tbox(2.4, 4.5, 0.4, 2), whitewashMat, 61.8, 4.25, 60, doorGroup); // east segment
  add(tbox(1.2, 1.9, 0.4, 2), whitewashMat, 60, 5.55, 60, doorGroup); // lintel above the door
  // the dark interior behind the doorway (a small dark room so the open door reads)
  add(tbox(1.2, 2.6, 0.1, 1), toon({ color: '#241a12' }), 60, 3.3, 58.6, doorGroup, { cast: false });
  add(tbox(1.4, 0.1, 1.6, 1), toon({ color: '#3a2a1c' }), 60, 2.02, 59.3, doorGroup, { cast: false }); // interior floor
  // the door itself, hinged at the west jamb (x=59.4), swings inward (north)
  schoolDoor = new THREE.Group(); schoolDoor.position.set(59.4, 2, 60.1); doorGroup.add(schoolDoor);
  add(tbox(1.2, 2.6, 0.1, 1), doorWoodMat, 0.6, 1.3, 0, schoolDoor);
  add(tbox(1.0, 0.08, 0.12, 1), woodDarkMat, 0.6, 2.2, 0.06, schoolDoor, { cast: false }); // top rail
  add(tbox(1.0, 0.08, 0.12, 1), woodDarkMat, 0.6, 0.5, 0.06, schoolDoor, { cast: false }); // bottom rail
  add(new THREE.SphereGeometry(0.07, 8, 6), brassMat2, 1.05, 1.3, 0.1, schoolDoor, { cast: false }); // knob
  // the chain + padlock: loops from the door hasp to the wall hasp; swings off to the
  // side hook when the door opens, loops back on when it closes
  chainLock = new THREE.Group(); chainLock.position.set(60.55, 3.7, 60.35); doorGroup.add(chainLock);
  for (let i = 0; i < 5; i++) {
    const link = add(new THREE.TorusGeometry(0.09, 0.025, 6, 10), ironMat2, -0.15 + i * 0.09, -0.12 - (i % 2) * 0.05, 0, chainLock, { cast: false });
    link.rotation.y = (i % 2) * Math.PI / 2;
  }
  const lockBody = add(tbox(0.2, 0.24, 0.08, 1), brassMat2, 0.35, -0.28, 0, chainLock, { cast: false }); // padlock body
  void lockBody;
  const shackle = add(new THREE.TorusGeometry(0.09, 0.025, 6, 10, Math.PI), ironMat2, 0.35, -0.14, 0, chainLock, { cast: false });
  void shackle;
  // the hasps the chain loops through + the side hook it hangs on when off
  add(tbox(0.1, 0.18, 0.04, 1), ironMat2, 60.35, 3.7, 60.22, doorGroup, { cast: false });
  add(tbox(0.1, 0.18, 0.04, 1), ironMat2, 60.75, 3.7, 60.22, doorGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 6), ironMat2, 61.5, 3.7, 60.22, doorGroup, { cast: false });
  // a shuttered window beside the door + a stone step + a potted plant
  add(tbox(1.1, 1.3, 0.1, 1), windowLightMat, 62.4, 4.2, 60.22, doorGroup, { cast: false });
  for (const s of [-1, 1]) add(tbox(0.5, 1.3, 0.06, 1), toon({ color: '#3a5a3a' }), 62.4 + s * 0.85, 4.2, 60.22, doorGroup, { cast: false });
  add(tbox(1.8, 0.25, 0.9, 1), M.stone, 60, 2.12, 60.6, doorGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.25, 0.2, 0.4, 10), toon({ color: '#8a4a2a' }), 58.6, 2.2, 60.7, doorGroup, { cast: false });
  add(new THREE.SphereGeometry(0.3, 8, 6), toon({ color: '#4a8a3a' }), 58.6, 2.55, 60.7, doorGroup, { cast: false });
  // a small roof overhang above the door
  add(tbox(2.2, 0.1, 0.9, 1), roofRedMat, 60, 6.6, 60.4, doorGroup, { cast: false });
}

// ---------- Painted ground map (shot 10) ----------
// A painted board (18 x 11 m) on the ground at (0,2,60) + 14 tiny schools, each with a
// closed-door mark (a red X on the door). The map is a visual abstraction (gate note).
const mapGroup = new THREE.Group(); scene.add(mapGroup);
{
  const board = add(new THREE.BoxGeometry(18, 0.15, 11),
    new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(P.mapGround(65)) }), 0, 2.05, 60, mapGroup, { cast: false });
  void board;
  // a low wooden frame around the board
  for (const [fx, fz, fw, fd] of [[0, 54.4, 18.4, 0.25], [0, 65.6, 18.4, 0.25], [-9.1, 60, 0.25, 11.4], [9.1, 60, 0.25, 11.4]]) {
    add(tbox(fw, 0.22, fd, 1), woodDarkMat, fx, 2.1, fz, mapGroup, { cast: false });
  }
  // 14 tiny schools with closed-door marks (round B: scaled x1.4 so the red X reads)
  const tinySchool = (x, z) => {
    const s = new THREE.Group(); s.position.set(x, 2.12, z); mapGroup.add(s);
    add(tbox(0.77, 0.56, 0.63, 1), whitewashMat, 0, 0.28, 0, s);
    const roof = add(new THREE.ConeGeometry(0.63, 0.49, 4), roofRedMat, 0, 0.8, 0, s, { cast: false });
    roof.rotation.y = Math.PI / 4;
    add(tbox(0.22, 0.36, 0.03, 1), doorWoodMat, 0, 0.18, 0.33, s, { cast: false }); // the door
    for (const r of [-0.7, 0.7]) { // the closed-door mark: a red X on the door
      const bar = add(tbox(0.34, 0.05, 0.02, 1), toon({ color: '#b8282b' }), 0, 0.18, 0.36, s, { cast: false });
      bar.rotation.z = r;
    }
    return s;
  };
  for (const [sx, sz] of [[-6.5, 57.5], [-3.5, 56.5], [0.5, 57.5], [4, 56.5], [7, 57.5], [-5, 59.5], [-1, 60], [3.5, 59.5], [6.5, 60.5], [-6, 62.5], [-2, 62.5], [2, 63], [6, 63.5], [-3.5, 64.5]]) tinySchool(sx, sz);
  // a few tiny trees for scale
  for (const [tx, tz] of [[-7.5, 56], [-2, 58.5], [5.5, 58], [7.5, 61.5], [-7, 63.5], [1, 64.5]]) {
    add(new THREE.ConeGeometry(0.22, 0.55, 8), toon({ color: '#4a7a34' }), tx, 2.4, tz, mapGroup, { cast: false });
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
  schoolGroup.visible = S.id === 'school';
  classGroup.visible = ['close', 'top', 'symptoms', 'spread', 'empty'].includes(S.id);
  gateGroup.visible = S.id === 'gate';
  roadGroup.visible = S.id === 'road';
  villageGroup.visible = S.id === 'village';
  doorGroup.visible = S.id === 'padlock';
  mapGroup.visible = S.id === 'map';
  // the classroom ceiling is gated off in the steep top shot only, so the room reads as
  // a dollhouse from above; it is present in every other classroom shot
  classCeiling.visible = S.id !== 'top';
  // diegetic text: date plaque in shot 1, wall chart in shot 5, map plaque in shot 10
  datePlaque.material.opacity = S.id === 'school' ? 1 : 0;
  mapPlaque.material.opacity = S.id === 'map' ? 1 : 0;
  classGroup.userData.chart.visible = S.id === 'spread';
  // the three front desks glow slightly in the top shot (their girls started it)
  for (const g of classGroup.userData.glows) g.material.opacity = S.id === 'top' ? 0.28 + 0.08 * Math.sin(f * 0.1) : 0;
  // light shafts in the empty classroom only
  for (const s of classGroup.userData.shafts) s.material.opacity = S.id === 'empty' ? 0.14 + 0.02 * Math.sin(f * 0.03) : 0;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a still image
  for (const [ci, c] of clouds.entries()) {
    if (c.userData.isCloud) {
      c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
      c.material.opacity = 0.85 * (S.id === 'empty' ? 0.6 : 1);
    }
  }
  // the grass sways — every outdoor shot has motion in the field itself
  for (const t of grassTufts) t.rotation.z = t.userData.baseRot + Math.sin(f * 0.05 + t.userData.ph) * 0.05;
  // the gate is pulled shut behind the last girl (shot 6): open 0.9 -> closed 0
  gateDoor.rotation.y = lerp(0.9, 0, S.gateSwing);
  // the school door opens (reopen 21 May) then closes again (June); the chain + padlock
  // swing off to the side hook and loop back on
  schoolDoor.rotation.y = -S.doorOpen * 1.15;
  chainLock.position.x = 60.55 + S.chainOff * 0.95;
  chainLock.rotation.z = -S.chainOff * 0.7;
  // the empty classroom: desks askew, two chairs tipped over on their sides
  const ASKEW = [[0, 0.22], [3, -0.3], [7, 0.35], [11, -0.18], [15, 0.28], [17, -0.25]];
  for (const [di, ang] of ASKEW) classDesks[di].rotation.y = S.id === 'empty' ? ang : 0;
  classChairs[0].rotation.z = S.id === 'empty' ? 1.45 : 0;
  classChairs[2].rotation.z = S.id === 'empty' ? -1.45 : 0;
  // the knocked-over chair between the front desks shows only in the empty classroom
  classGroup.userData.tippedChair.visible = S.id === 'empty';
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
