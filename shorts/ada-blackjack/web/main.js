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
      // FIX (round H2): the moonlight glints were far too strong — big pale blobs
      // all over the river. Now a sparse, faint streak (threshold .88-.95, 8%
      // mix) so the water reads as dark brown flood water, not foam.
      float streak = smoothstep(.88, .95, noise(vW.xz*vec2(2.5,.8) + vec2(0., -t*.6)));
      c = mix(c, glint, streak*.08);
      gl_FragColor = vec4(c,1.);
      #include <fog_fragment>
    }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = -5; water.visible = false; // hidden — the lake uses its own flat toon plane
water.userData.nd = waterNd; water.receiveShadow = false; scene.add(water);


// ---------- materials for this short ----------
const cobbleMat = texM(P.cobbles(42), 60, 20);
const streetDirtMat = texM(P.dirt(7), 6, 30);
const ashMat = texM(P.ashDebris(102), 20, 20);
const lawnMat = texM(P.grass(6), 20, 20);
const brickMat = texM(P.brickWall(41), 2, 2);
const stoneMat = texM(P.stone(4), 1, 1);
const plasterMat = texM(P.plaster(8), 1, 1);
const plaster2Mat = texM(P.plaster(18, 28), 1, 1);
const houseWallMat = plasterMat;
const houseWall2Mat = plaster2Mat;
const timberMat = texM(P.beam(2), 1, 2);
const roofMat = texM(P.roof(9), 2, 2);
const thatchMat = texM(P.thatch(64), 2, 2);
const plankMat = texM(P.planks(1), 1, 6);
const farGroundMat = toon({ color: '#c9b078' });
const hillMat = toon({ color: '#2e3226' });
const hillFarMat = toon({ color: '#3a3e32' });
const trunkMat = toon({ color: '#4a3a2c' });
const branchMat = toon({ color: '#3a2c22' });
const leafMat = toon({ color: '#4a7a34' });
const leafMat2 = toon({ color: '#5a8a3c' });
const woodMat = toon({ color: '#7a5434' });
const darkWoodMat = toon({ color: '#4a3524' });
const ironMat = toon({ color: '#5c5a57' });
const brassMat = toon({ color: '#b08a4a' });
const goldMat = toon({ color: '#d9a845' });
const skinMat = toon({ color: '#f5c9a0' });
const whiteMat = toon({ color: '#f2f2ee' });
const creamMat = toon({ color: '#e8dcc0' });
const redMat = toon({ color: '#b8282b' });
const curtainMat = toon({ color: '#7a1e28' });
const rugMat = toon({ color: '#8a2a2a' });
const windowDarkMat = toon({ color: '#2b2430' });
const spireMat = toon({ color: '#4a4a52' });
const churchMat = texM(P.stone(4), 1, 1);
const churchRoofMat = toon({ color: '#5a4a3a' });
const blanketMat = toon({ color: '#8a8578' });
const blanket2Mat = toon({ color: '#7a7568' });
const soilMat = toon({ color: '#4a3524' });
const doughMat = toon({ color: '#e8dcc0' });
const loafMat = toon({ color: '#b87a3e' });
const interiorWallMat = toon({ color: '#c9b898' });
const tableMat = toon({ color: '#6a4a2a' });
const lampMat = toon({ color: '#c9a24a' });
const chairMat = toon({ color: '#5a1e28' });
const frameGoldMat = toon({ color: '#c9a227' });
const portraitMat = toon({ color: '#6a5a4a' });
const rubbleMat = toon({ color: '#3a3430' });
const burntMat = toon({ color: '#241c18' });
// Galveston: sand, sea, flood water, seawall, rain, storm swirl
const sandMat = texM(P.sand(26), 30, 30);
const sandWetMat = texM(P.sand(27), 30, 30, '#a89a78');
const seaMat = toon({ color: '#2f5a52' }); // storm-grey-green Gulf (day shots)
const officeSeaMat = toon({ color: '#557a6a' }); // lighter still: the window still read as a green wall
const seaDarkMat = new THREE.MeshBasicMaterial({ color: '#2a3f4e', fog: true }); // night sea, UNLIT slate-blue: the toon sea stayed black under the night light
const seaDayMat = toon({ color: '#3a7a9a' }); // daylight sea beyond the seawall
const foamMat = new THREE.MeshBasicMaterial({ color: '#e8f2ec', transparent: true, opacity: 0.75, fog: true, depthWrite: false });
const waveCrestMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.wave(27)), transparent: true, opacity: 0.9, fog: true, depthWrite: false, side: THREE.DoubleSide });
const floodMat = new THREE.MeshBasicMaterial({ color: '#4a7a9a', transparent: true, opacity: 0.8, fog: true, depthWrite: false }); // lighter: reads as water, not a blue floor
const darkWaterMat = new THREE.MeshBasicMaterial({ color: '#1e2e3a', transparent: true, opacity: 0.9, fog: true, depthWrite: false }); // night water under the stilt house
const streetWaterMat = new THREE.MeshBasicMaterial({ color: '#4a6a72', transparent: true, opacity: 0.55, fog: true, depthWrite: false });
const rainMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.rainStreaks(35)), transparent: true, opacity: 0.8, fog: false, depthWrite: false, side: THREE.DoubleSide }); // more visible: the streaks were barely readable at 10 m
const swirlMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.ashCloud(36)), transparent: true, opacity: 0.85, fog: false, depthWrite: false, side: THREE.DoubleSide });
const seawallMat = texM(P.stone(4), 6, 1, '#d8d0c0'); // stone courses: the flat grey wall was a blank slab
const seawallTopMat = toon({ color: '#c8c0b0' });
const concreteMat = toon({ color: '#b8b0a0' });
const pierMat = toon({ color: '#4a3a28' });
const waterLineMat = toon({ color: '#2a6a8a' }); // brighter: the old lines read as wall seams
const waterLineOldMat = toon({ color: '#6a7a72' }); // the earlier, lower water line
const horseMat = toon({ color: '#6a4a2a' }); // bay horse
const horseDarkMat = toon({ color: '#3a2a1a' }); // mane, tail, hooves
const barometerMat = new THREE.MeshBasicMaterial({ map: P.tex(P.barometer(25)), fog: true });
const mapMat = new THREE.MeshBasicMaterial({ map: P.tex(P.mapGround(65)), fog: true });
// glowing windows: separate materials so worldState can pulse them
const bakeryWinMat = new THREE.MeshBasicMaterial({ color: '#ff9a30', fog: true });
const whitehallWinMat = new THREE.MeshBasicMaterial({ color: '#ff8a30', fog: true });
const fireGlowMat = new THREE.MeshBasicMaterial({ color: '#ff8a30', transparent: true, opacity: 0, fog: false, depthWrite: false });
const flashMat = new THREE.MeshBasicMaterial({ color: '#fff2d8', transparent: true, opacity: 0, fog: false, depthWrite: false });
const flameMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.flameTongue(33)), transparent: true, opacity: 0, fog: false, depthWrite: false });
const smokeMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.ashCloud(36)), transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide });
const paleSmokeMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.paleSmoke(39)), transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide });
// a radial orange glow canvas (firelight / lamplight)
const glowCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 64, 4, 128, 64, 120);
  gr.addColorStop(0, 'rgba(255,150,50,0.95)'); gr.addColorStop(0.5, 'rgba(255,110,30,0.55)'); gr.addColorStop(1, 'rgba(255,110,30,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128); return c;
})();
const wallGlowMat = new THREE.MeshBasicMaterial({ map: P.tex(glowCanvas), transparent: true, opacity: 0, fog: false, depthWrite: false });
// a second radial glow, for the desk lamp (the wallGlowMat is driven by
// worldState for the office shots, so the lamp needs its own)
const lampGlowMat = new THREE.MeshBasicMaterial({ map: P.tex(glowCanvas), transparent: true, opacity: 0.5, fog: false, depthWrite: false });
// FIX ROUND (Galveston): new materials for the stills-gate fixes
const seaViewMat = new THREE.MeshBasicMaterial({ map: P.tex(P.seaView(201)), fog: false }); // bright storm sea through the office window — UNLIT so it reads as a bright exterior, not a green wall
const spiralMat = new THREE.MeshBasicMaterial({ map: P.tex(P.spiral(202)), transparent: true, opacity: 0.95, fog: false, depthWrite: false, side: THREE.DoubleSide }); // the hurricane spiral, flat on the island
const foamBlobMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.foamBlob(203)), transparent: true, opacity: 0.9, fog: true, depthWrite: false, side: THREE.DoubleSide }); // irregular soft foam — no blue body, no hard rectangle edge
const waterStainMat = new THREE.MeshBasicMaterial({ map: P.tex(P.waterStain(204)), transparent: true, opacity: 0.95, fog: true, depthWrite: false, side: THREE.DoubleSide }); // the rising flood line on the wall
const waterStainOldMat = new THREE.MeshBasicMaterial({ map: P.tex(P.waterStain(207)), transparent: true, opacity: 0.45, fog: true, depthWrite: false, side: THREE.DoubleSide }); // the earlier, fainter water line
const seawallBlocksMat = texM(P.seawallBlocks(205), 2, 1, '#d8d0c0'); // ROUND 3: repeat 2 (was 3) — with the 2x2 painter each block is 15 m wide, the scale of the real seawall's concrete blocks // large pale concrete blocks with strong seams — the old fine stone repeat read as a flat brown slab
const rugTexMat = texM(P.rugPattern(40), 1, 1); // the office rug, now patterned instead of flat red
const warmWinMat = new THREE.MeshBasicMaterial({ color: '#ffb060', fog: true }); // warm lamplight in the stilt-house windows (not black voids)
const gullMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.gull(206)), transparent: true, opacity: 0.9, fog: true, depthWrite: false, side: THREE.DoubleSide }); // a gull silhouette for the sky
const rippleMat = () => new THREE.MeshBasicMaterial({ color: '#dce8e8', transparent: true, opacity: 0.5, fog: true, depthWrite: false, side: THREE.DoubleSide }); // ripple rings at the walkers' / figures' feet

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
  // three LOW clouds over the river so the night sky is not a blank gradient.
  // They sit NORTH of the river (z -60..-80, past the boat) — never between
  // a camera and its subject (MSH lesson: low clouds in front of the hook
  // camera filled the frame as a peach wash).
  for (const [cx, cy, cz, cs] of [[-20, 95, -90, 40], [40, 100, -100, 35], [90, 105, -80, 38]]) {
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
// a big pale moon low over the river (a radial-gradient plane, billboarded
// with the clouds in renderFrame). Visible in the night shots only.
const moonCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 126);
  gr.addColorStop(0, 'rgba(250,244,220,1)'); gr.addColorStop(0.55, 'rgba(242,234,216,0.95)'); gr.addColorStop(0.75, 'rgba(220,210,190,0.45)'); gr.addColorStop(1, 'rgba(220,210,190,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return c;
})();
const moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 16),
  new THREE.MeshBasicMaterial({ map: P.tex(moonCanvas), transparent: true, opacity: 0.95, fog: false, depthWrite: false }));
// FIX (round H2): was 24m at (-35,12,-38) — a giant disc sitting ON the
// horizon, overlapping the bank and trees. Now 16m, higher and further back,
// so it reads as a big moon in the sky, clear of the horizon.
moonMesh.position.set(-35, 20, -50); moonMesh.userData.ndSkip = true; moonMesh.renderOrder = -1;
moonMesh.visible = false; scene.add(moonMesh); clouds.push(moonMesh);
// a sky title: white bold text on transparent (no plaque) — the shot-1 date card
const skyTitle = (text) => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 256);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(200,220,255,.9)'; g.shadowBlur = 18;
  g.strokeStyle = '#2b2118'; g.lineWidth = 10; g.lineJoin = 'round';
  let fs = 120;
  g.font = `bold ${fs}px DejaVu Sans, sans-serif`;
  while (g.measureText(text).width > 980 && fs > 20) { fs -= 4; g.font = `bold ${fs}px DejaVu Sans, sans-serif`; }
  g.strokeText(text, 512, 132);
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
  const tri = new THREE.Shape();
  tri.moveTo(-w / 2 - 0.05, 0); tri.lineTo(w / 2 + 0.05, 0); tri.lineTo(0, h); tri.closePath();
  const triGeo = new THREE.ShapeGeometry(tri);
  const gN = new THREE.Mesh(triGeo, wallMat); gN.position.set(x, y, z + d / 2 + 0.02); gN.castShadow = true; parent.add(gN);
  const gS = new THREE.Mesh(triGeo, wallMat); gS.position.set(x, y, z - d / 2 - 0.02); gS.rotation.y = Math.PI; gS.castShadow = true; parent.add(gS);
};
// a thin cylinder between two points (ropes, poles, vines, wires) — parent-local coordinates
const strut = (p1, p2, r, mat, parent) => {
  const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
  const d = b.clone().sub(a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  m.castShadow = false; parent.add(m); return m;
};
// a bare tree: straight trunk + a few bare branches. The sway group is
// returned so worldState can sway it in the wind.
const bareTrees = [];
const bareTree = (x, z, h = 7, s = 1, parent = scene, baseY = DECK) => {
  const g = new THREE.Group(); g.position.set(x, baseY, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.12 * s, 0.22 * s, h * 0.6, 7), trunkMat, 0, h * 0.3, 0, g);
  const sway = new THREE.Group(); sway.position.set(0, h * 0.55, 0); g.add(sway);
  for (const [bx, bz, len, ang] of [[0.45, 0.1, 2.4, 0.7], [-0.2, 0.25, 1.7, -0.25], [0.1, -0.35, 2.0, 0.15], [-0.5, -0.1, 1.4, -0.6], [0.3, 0.3, 1.2, 0.45]]) {
    const b = add(new THREE.CylinderGeometry(0.05 * s, 0.08 * s, len, 5), branchMat, bx * h * 0.12, len * 0.4, bz * h * 0.12, sway, { cast: false });
    b.rotation.z = ang; b.rotation.x = -ang * 0.5;
  }
  bareTrees.push(sway); return g;
};
// a leafy spring tree (cottonwood): trunk + green canopy blobs. Sways like bareTree.
const leafyTree = (x, z, h = 8, s = 1, parent = scene, baseY = DECK) => {
  const g = new THREE.Group(); g.position.set(x, baseY, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.16 * s, 0.28 * s, h * 0.55, 7), trunkMat, 0, h * 0.28, 0, g);
  const sway = new THREE.Group(); sway.position.set(0, h * 0.55, 0); g.add(sway);
  const blobs = [[0, 1.2, 0, 1.9, leafMat], [1.1, 0.7, 0.4, 1.3, leafMat2], [-1.0, 0.8, -0.3, 1.4, leafMat], [0.2, 2.3, -0.5, 1.2, leafMat2], [-0.4, 0.5, 0.9, 1.1, leafMat]];
  for (const [bx, by, bz, br, bm] of blobs) {
    const b = add(new THREE.SphereGeometry(br * s, 10, 8), bm, bx * s, by * s, bz * s, sway, { cast: false });
    b.scale.y = 0.85;
  }
  bareTrees.push(sway); return g;
};
// a small house: walls, gable roof, chimney, two warm windows
const makeHouse = (parent, x, z, w = 4, d = 3.5, h = 2.6, wall = houseWallMat, ry = 0) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); g.rotation.y = ry; parent.add(g);
  add(tbox(w, h, d, 2), wall, 0, h / 2, 0, g);
  gableRoof(w, 1.4, d + 0.3, roofMat, 0, h, 0, g, wall);
  add(tbox(0.5, 1.2, 0.5, 1), stoneMat, w * 0.25, h + 1.4, 0, g, { cast: false });
  for (const wx of [-w * 0.25, w * 0.25]) {
    const win = add(tbox(0.8, 0.9, 0.06, 1), new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true }), wx, h * 0.55, d / 2 + 0.02, g, { cast: false });
    win.userData.ndSkip = true;
  }
  return g;
};

const flameTongueGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 1.0);
  s.bezierCurveTo(0.12, 0.7, 0.28, 0.5, 0.27, 0.25);
  s.bezierCurveTo(0.26, 0.1, 0.15, 0.0, 0, 0.0);
  s.bezierCurveTo(-0.15, 0.0, -0.26, 0.1, -0.27, 0.25);
  s.bezierCurveTo(-0.28, 0.5, -0.12, 0.7, 0, 1.0);
  return new THREE.ShapeGeometry(s);
})();
const makeFlames = (parent, spots) => {
  const out = [];
  for (const [fx, fy, fz, fs] of spots) {
    const g = new THREE.Group();
    g.position.set(fx, fy, fz);
    const outer = new THREE.MeshBasicMaterial({ color: '#e86a16', fog: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const inner = new THREE.MeshBasicMaterial({ color: '#ffc838', fog: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    for (let j = 0; j < 2; j++) {
      const o = new THREE.Mesh(flameTongueGeo, outer); o.rotation.y = j * Math.PI / 2; o.userData.ndSkip = true; g.add(o);
      const n = new THREE.Mesh(flameTongueGeo, inner); n.scale.setScalar(0.55); n.position.y = 0.05; n.rotation.y = j * Math.PI / 2 + 0.4; n.userData.ndSkip = true; g.add(n);
    }
    g.userData.outer = outer; g.userData.inner = inner; g.userData.ndSkip = true; g.userData.baseScale = fs; g.visible = false;
    parent.add(g); out.push(g);
  }
  return out;
};
const makeSmoke = (parent, spots) => {
  const out = [];
  for (const [sx, sy, sz, ss] of spots) {
    // crossed pair, so the puff reads from every camera angle (a single
    // +z-facing plane vanishes edge-on from the east cameras in shots 2/7)
    const g = new THREE.Group(); g.position.set(sx, sy, sz); g.userData.ndSkip = true; parent.add(g);
    for (let j = 0; j < 2; j++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), paleSmokeMat());
      m.rotation.y = j * Math.PI / 2;
      m.userData.ndSkip = true; m.renderOrder = 1; g.add(m);
    }
    g.userData.baseScale = ss; g.scale.setScalar(ss);
    out.push(g);
  }
  return out;
};


// ---------- Phineas Gage world ----------
// Stations DECK=2: rodsky(0,0) cart(60,0) hills(120,0) packing(180,0)
// rodarc(0,60) field(60,60) doctor(120,60) porch(180,60) office(0,120) chile(60,120) museum(120,120)
const pgGrass=texM(P.grass(6),24,24,'#a8bc78'), pgDirt=texM(P.dirt(7),18,18,'#c8a878'),
 pgRock=texM(P.slabRock(21),3,2,'#c0a888'), pgRockD=texM(P.slabRock(22),3,2,'#a89070'),
 pgWood=texM(P.planks(1),3,2,'#9a7a52'), pgWoodD=texM(P.planks(1),3,2,'#6e5236'),
 pgWall=texM(P.plaster(8,36),3,2,'#e8d8b4'), pgWall2=texM(P.plaster(18,30),3,2,'#d8c4a0'),
 pgRoof=texM(P.roof(9),3,2,'#8a5a44'), pgIron=toon({color:'#3f3f44'}), pgIronL=toon({color:'#6a6a70'}),
 pgHill=toon({color:'#6a9a4c'}), pgHillF=toon({color:'#82ac62'}), pgPine=toon({color:'#3f7038'}),
 pgPine2=toon({color:'#548544'}), pgTrunk=toon({color:'#5a4030'}), pgHay=toon({color:'#d8b860'}),
 pgRed=toon({color:'#9a3430'}), pgCream=toon({color:'#f0e4c4'}), pgWhite=toon({color:'#f4efe2'}),
 pgGlass=new THREE.MeshBasicMaterial({color:'#cfe4ea',transparent:true,opacity:0.16,fog:true,depthWrite:false,side:THREE.DoubleSide}),
 pgWin=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
 pgWinDay=new THREE.MeshBasicMaterial({color:'#bcd8e8',fog:true}),
 pgBone=toon({color:'#ece0c4'}), pgDark=toon({color:'#2a2420'}),
 pgStone=texM(P.stone(4),3,2,'#b8a888'), pgSand=texM(P.sand(26),20,20,'#e0c898'), pgMarble=texM(P.marble(10),6,6,'#e8e0cc');
const grp=(x,z)=>{const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);return g;};
const ground=(p,w,d,mat,x=0,z=0,y=DECK)=>{const m=add(new THREE.PlaneGeometry(w,d),mat,x,y,z,p,{cast:false});m.rotation.x=-Math.PI/2;return m;};
const hill=(p,x,z,r,h,mat=pgHill)=>{const m=add(new THREE.SphereGeometry(r,14,10),mat,x,DECK-h*0.25,z,p,{cast:false});m.scale.y=h/r;return m;};
const pine=(p,x,z,s=1,y=DECK)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(new THREE.CylinderGeometry(0.09*s,0.16*s,1.2*s,7),pgTrunk,0,0.6*s,0,g);
 for(let i=0;i<3;i++)add(new THREE.ConeGeometry((1.05-i*0.26)*s,1.5*s,9),i%2?pgPine2:pgPine,0,(1.5+i*0.85)*s,0,g,{cast:false});
 bareTrees.push(g);return g;};
const leafy=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(0.14*s,0.24*s,2.6*s,7),pgTrunk,0,1.3*s,0,g);
 const sway=new THREE.Group();sway.position.set(0,2.6*s,0);g.add(sway);
 for(const[bx,by,bz,br,bm]of[[0,1.1,0,1.7,leafMat],[1.0,0.6,0.3,1.15,leafMat2],[-0.95,0.7,-0.25,1.25,leafMat],[0.15,2.0,-0.4,1.05,leafMat2]]){
  const b=add(new THREE.SphereGeometry(br*s,10,8),bm,bx*s,by*s,bz*s,sway,{cast:false});b.scale.y=0.85;}
 bareTrees.push(sway);return g;};
const rock=(p,x,y,z,s,mat=pgRock)=>{const m=add(new THREE.DodecahedronGeometry(s,0),mat,x,y,z,p,{cast:false});m.scale.y=0.72;m.rotation.set(x*0.7,z*1.3,x*0.3);return m;};
const barrel=(p,x,z,s=1,y=DECK)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(new THREE.CylinderGeometry(0.34*s,0.34*s,0.85*s,12),pgWood,0,0.43*s,0,g);
 for(const yy of[0.15,0.7]){const t=add(new THREE.TorusGeometry(0.35*s,0.03*s,6,18),pgIron,0,yy*s,0,g,{cast:false});t.rotation.x=Math.PI/2;}return g;};
const crate=(p,x,y,z,s=1,ry=0)=>{const m=add(tbox(0.9*s,0.9*s,0.9*s,1),pgWood,x,y+0.45*s,z,p);m.rotation.y=ry;return m;};
const fence=(p,x,z,len,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 for(let i=0;i<=len;i+=1.6)add(tbox(0.12,1.05,0.12,1),pgWoodD,-len/2+i,0.52,0,g);
 for(const yy of[0.45,0.85])add(tbox(len,0.1,0.06,1),pgWood,0,yy,0.05,g,{cast:false});return g;};
const rails=(p,x,z,len,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 add(tbox(len,0.18,2.2,2),pgRockD,0,0.09,0,g,{cast:false});
 for(let i=-len/2;i<len/2;i+=0.85)add(tbox(0.28,0.1,1.9,1),pgWoodD,i,0.22,0,g,{cast:false});
 for(const zz of[-0.72,0.72])add(tbox(len,0.14,0.12,1),pgIronL,0,0.34,zz,g,{cast:false});return g;};
const makeRod=(len=3.1)=>{const g=new THREE.Group();
 const shaft=add(new THREE.CylinderGeometry(0.068,0.068,len,10),pgIron,0,0,0,g);shaft.rotation.z=Math.PI/2;
 const tip=add(new THREE.ConeGeometry(0.075,0.34,10),pgIronL,len/2+0.15,0,0,g);tip.rotation.z=-Math.PI/2;
 const butt=add(new THREE.SphereGeometry(0.09,10,8),pgIronL,-len/2,0,0,g);g.userData.ndSkip=false;return g;};
const bird=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 for(const sd of[-1,1]){const w=add(tbox(0.62*s,0.05,0.2*s,1),pgDark,sd*0.3*s,0,0,g,{cast:false});w.rotation.z=sd*0.45;w.userData.side=sd;}
 add(new THREE.SphereGeometry(0.13*s,8,6),pgDark,0,0,0,g,{cast:false});return g;};
const tufts=(p,n,spread,seed=1)=>{const out=[];for(let i=0;i<n;i++){const x=Math.sin(i*12.9+seed)*spread,z=Math.cos(i*7.7+seed*2)*spread*0.55;
 const m=add(new THREE.ConeGeometry(0.11,0.38,6),i%2?pgPine2:pgHill,x,DECK+0.26,z,p,{cast:false});m.userData.phase=i*1.3;out.push(m);}return out;};
const flowers=(p,n,spread)=>{const cols=['#e86a8a','#f2d24a','#ffffff','#c96ad8'];for(let i=0;i<n;i++){
 const x=Math.sin(i*9.3)*spread,z=2+Math.cos(i*5.1)*3.2;
 add(new THREE.SphereGeometry(0.06,7,6),toon({color:cols[i%4]}),x,DECK+0.22,z,p,{cast:false});
 add(new THREE.CylinderGeometry(0.015,0.015,0.22,5),pgPine,x,DECK+0.11,z,p,{cast:false});}};
const wheel=(p,x,y,z,r)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 const t=add(new THREE.TorusGeometry(r,r*0.09,8,24),pgWoodD,0,0,0,g);
 for(let i=0;i<6;i++){const s=add(tbox(r*1.85,r*0.09,r*0.09,1),pgWood,0,0,0,g,{cast:false});s.rotation.z=i*Math.PI/6*2/2;}
 add(new THREE.CylinderGeometry(r*0.18,r*0.18,r*0.3,10),pgIron,0,0,0,g).rotation.x=Math.PI/2;return g;};
const horse=(p,x,z,s=1,col='#6a4a2e')=>{const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);p.add(g);
 const hm=toon({color:col}),dm=toon({color:'#33241a'});
 const body=add(new THREE.SphereGeometry(0.85,14,10),hm,0,1.55,0,g);body.scale.set(1.45,0.82,0.72);
 const neck=add(tbox(0.85,0.42,0.4,1),hm,1.25,1.95,0,g);neck.rotation.z=0.65;
 const head=add(tbox(0.78,0.34,0.34,1),hm,1.78,2.28,0,g);head.rotation.z=-0.35;
 add(tbox(0.7,0.5,0.12,1),dm,1.05,2.15,0,g,{cast:false}).rotation.z=0.65; // mane
 const tail=add(new THREE.CylinderGeometry(0.07,0.13,1.0,7),dm,-1.3,1.55,0,g);tail.rotation.z=0.5;
 const legs=[];
 for(const[lx,lz]of[[0.85,0.32],[0.85,-0.32],[-0.85,0.32],[-0.85,-0.32]]){
   const lg=new THREE.Group();lg.position.set(lx,1.25,lz);g.add(lg);
   add(new THREE.CylinderGeometry(0.1,0.07,1.25,7),hm,0,-0.62,0,lg);
   add(tbox(0.24,0.12,0.16,1),dm,0.05,-1.26,0,lg,{cast:false});legs.push(lg);}
 g.userData.legs=legs;g.userData.tail=tail;return g;};
const houseBack=(p,x,z,w,h,wall=pgWall,roofM=pgRoof)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(w,h,0.4,2),wall,0,h/2,0,g);
 add(tbox(w,0.25,3.4,2),pgWoodD,0,0.12,-1.6,g,{cast:false}); // floor slab depth
 gableRoof(w,1.5,3.6,roofM,0,h,-1.5,g,wall);
 add(tbox(0.55,1.3,0.55,1),pgRockD,w*0.3,h+1.5,-1.5,g,{cast:false});
 // door + windows on front (+z face)
 add(tbox(1.0,2.2,0.12,1),pgWoodD,-w*0.28,1.1,0.26,g);
 add(new THREE.SphereGeometry(0.06,8,6),brassMat,-w*0.28+0.36,1.1,0.36,g,{cast:false});
 for(const wx of[w*0.05,w*0.36]){add(tbox(1.05,1.25,0.1,1),pgWoodD,wx,h*0.58,0.24,g,{cast:false});
   const win=add(tbox(0.88,1.08,0.06,1),pgWin,wx,h*0.58,0.3,g,{cast:false});win.userData.ndSkip=true;
   add(tbox(0.07,1.08,0.05,1),pgWoodD,wx,h*0.58,0.34,g,{cast:false});
   add(tbox(0.88,0.07,0.05,1),pgWoodD,wx,h*0.58,0.34,g,{cast:false});}
 const gw=add(new THREE.CylinderGeometry(0.34,0.34,0.08,18),pgWin,0,h+0.72,0.28,g,{cast:false});gw.rotation.x=Math.PI/2;gw.userData.ndSkip=true;
 for(let i=-2;i<=2;i++)add(tbox(0.09,h,0.05,1),pgWoodD,i*w/5,h/2,0.23,g,{cast:false});
 return g;};
const dustPuffs=(p,spots)=>makeSmoke(p,spots);






// ---- John Snow / Broad Street world ----
// Soho 1854, 12 shots. Stations: brewery(0,0) pumpintro(60,0) street127(120,0) badair(180,0)
// suspect(0,60) question(60,60) dotmap(120,60) present(180,60)
// remove(0,120) fading(60,120) boltback(120,120) rejected(180,120).
// Diegetic text: BREWERY, BROAD STREET 1854, 127 IN 3 DAYS, BAD AIR, BROAD ST map, PARISH BOARD.
const jsCobble=texM(P.cobbles(42),18,13,'#cfc4b2'),jsPlank=texM(P.planks(1),2,2,'#9a7a52'),
jsPlankD=texM(P.planks(1),2,2,'#6e5236'),jsBrick=texM(P.brickWall(41),2,3,'#f0c8b0'),
jsBrick2=texM(P.brickWall(43),2,3,'#e2b498'),jsBrick3=texM(P.brickWall(47),2,3,'#f6d4b8'),
jsStone=texM(P.stone(4),3,2,'#c4b49c'),jsStoneD=texM(P.stone(4),3,2,'#9a8a72'),
jsIron=toon({color:'#2e3438'}),jsIronL=toon({color:'#4a545c'}),jsDark=toon({color:'#2a2622'}),
jsCream=toon({color:'#f0e6cc'}),jsWhite=toon({color:'#f6f2e6'}),jsRed=toon({color:'#b8282b'}),
jsTrunk=toon({color:'#5a4030'}),jsGold=toon({color:'#d9a845'}),jsRoof=toon({color:'#4a4e5a'}),
jsWall=toon({color:'#e0d0ac'}),jsWall2=toon({color:'#cdb894'}),jsCopper=toon({color:'#a86838'}),
jsBeer=toon({color:'#c8842a'}),jsFoam=toon({color:'#f6ecd2'}),jsSack=toon({color:'#b8a078'}),
jsPuddle=new THREE.MeshBasicMaterial({color:'#7a94a8',transparent:true,opacity:.5,fog:true,depthWrite:false}),
jsWinDay=new THREE.MeshBasicMaterial({color:'#bcd8e8',fog:true}),
jsWin=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
jsStreamM=()=>new THREE.MeshBasicMaterial({color:'#a8d4ea',transparent:true,opacity:.85,fog:false,depthWrite:false}),
jsDyn={puffs:[],birds:[],handles:[],streams:[],bulbs:[],pointers:[],wrenches:[],drips:[]};
const jsSign=(text,w,h,x,y,z,p,bg='#f2e6c8',fg='#2b2118')=>{const c=document.createElement('canvas');c.width=1024;c.height=320;
 const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,1024,320);g.strokeStyle='#3a2c1c';g.lineWidth=22;g.strokeRect(14,14,996,292);
 g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';let fs=170;g.font=`bold ${fs}px DejaVu Sans, sans-serif`;
 while(g.measureText(text).width>920&&fs>30){fs-=8;g.font=`bold ${fs}px DejaVu Sans, sans-serif`;}
 g.fillText(text,512,168);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:P.tex(c),fog:true}));
 m.position.set(x,y,z);p.add(m);return m;};
const jsBirds=(p,n=4,y=10)=>{for(let i=0;i<n;i++){const b=bird(p,-7+i*3.6,y+1.1+((i*7)%3)*0.7,-17-(i%2)*3,0.55);
 b.userData.baseX=-7+i*3.6;b.userData.baseY=b.position.y;b.userData.ph=i*1.9;jsDyn.birds.push(b);}};
const jsPuffs=(p,spots,grey=false)=>{for(const[x,y,z,s]of spots){const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 for(let i=0;i<3;i++){const m=add(new THREE.SphereGeometry(0.55,10,8),
  new THREE.MeshBasicMaterial({color:grey?'#8a9298':'#f2f4f6',transparent:true,opacity:grey?.8:.85,fog:true,depthWrite:false}),(i-1)*0.55,i*0.22,0,g,{cast:false});
  m.scale.y=0.6;m.userData.ndSkip=true;}
 g.userData.baseX=x;g.userData.baseY=y;g.userData.ph=x*1.7+z;g.scale.setScalar(s);jsDyn.puffs.push(g);}};
const jsLamp=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(0.09,0.15,3.5,8),jsDark,0,1.75,0,g);
 add(tbox(0.58,0.74,0.58,1),jsDark,0,3.85,0,g,{cast:false});
 const bulb=add(new THREE.SphereGeometry(0.25,11,9),jsWin.clone(),0,3.85,0,g,{cast:false});
 bulb.userData.ndSkip=true;bulb.userData.ph=x*2.1+z;jsDyn.bulbs.push(bulb);
 add(new THREE.ConeGeometry(0.5,0.46,4),jsDark,0,4.42,0,g,{cast:false}).rotation.y=Math.PI/4;return g;};
const jsBucket=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(0.34,0.27,0.55,12,1,true),jsPlankD,0,0.28,0,g);
 add(new THREE.CylinderGeometry(0.27,0.27,0.06,12),jsPlankD,0,0.04,0,g,{cast:false});
 const w=add(new THREE.CircleGeometry(0.31,14),jsPuddle,0,0.5,0,g,{cast:false});w.rotation.x=-Math.PI/2;w.userData.ndSkip=true;
 for(const yy of[0.14,0.46]){const t=add(new THREE.TorusGeometry(0.32,0.028,6,18),jsIron,0,yy,0,g,{cast:false});t.rotation.x=Math.PI/2;}
 const hd=add(new THREE.TorusGeometry(0.33,0.03,6,18,Math.PI),jsIronL,0,0.55,0,g,{cast:false});return g;};
const jsMug=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(0.17,0.15,0.34,12),jsBeer,0,0.17,0,g,{cast:false});
 add(new THREE.CylinderGeometry(0.18,0.18,0.09,12),jsFoam,0,0.38,0,g,{cast:false});
 const hd=add(new THREE.TorusGeometry(0.13,0.035,6,14,Math.PI),jsCopper,0.19,0.18,0,g,{cast:false});hd.rotation.z=-Math.PI/2;return g;};
// hero pump: cast-iron body, spout to -x, long handle to +x (animated pivot)
const jsPump=(p,x,z,shot,mode)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(0.72,0.85,0.34,14),jsStoneD,0,0.17,0,g);
 add(new THREE.CylinderGeometry(0.58,0.68,0.22,14),jsStone,0,0.44,0,g);
 add(new THREE.CylinderGeometry(0.30,0.40,1.85,14),jsIron,0,1.45,0,g);
 for(const yy of[0.75,1.55,2.25]){const t=add(new THREE.TorusGeometry(0.38-(yy>2?0.06:0),0.055,7,18),jsIronL,0,yy,0,g,{cast:false});t.rotation.x=Math.PI/2;}
 add(new THREE.SphereGeometry(0.36,13,10),jsIron,0,2.48,0,g);
 add(new THREE.ConeGeometry(0.30,0.42,12),jsIronL,0,2.86,0,g,{cast:false});
 add(new THREE.SphereGeometry(0.11,9,7),jsGold,0,3.14,0,g,{cast:false});
 // spout curving out to -x then down
 strut([-0.2,2.05,0],[-0.78,2.12,0],0.13,jsIron,g);
 strut([-0.78,2.12,0],[-0.92,1.78,0],0.115,jsIron,g);
 add(new THREE.CylinderGeometry(0.15,0.12,0.22,11),jsIronL,-0.92,1.68,0,g,{cast:false});
 // water stream from spout mouth to bucket height
 const stream=add(new THREE.CylinderGeometry(0.055,0.075,1.05,8),jsStreamM(),-0.92,1.12,0,g,{cast:false});
 stream.userData.ndSkip=true;stream.userData.shot=shot;stream.visible=false;jsDyn.streams.push(stream);
 const drip=add(new THREE.SphereGeometry(0.07,8,7),jsStreamM(),-0.92,1.5,0,g,{cast:false});
 drip.scale.y=1.6;drip.userData.ndSkip=true;drip.userData.shot=shot;drip.visible=false;jsDyn.drips.push(drip);
 // handle pivot at top, long lever to +x with grip
 const pivot=new THREE.Group();pivot.position.set(0.18,2.52,0);g.add(pivot);
 add(new THREE.SphereGeometry(0.17,11,9),jsIronL,0,0,0,pivot,{cast:false});
 strut([0,0,0],[1.5,0.3,0],0.075,jsIron,pivot);
 strut([1.5,0.3,0],[1.64,0.0,0],0.07,jsIron,pivot);
 add(new THREE.CylinderGeometry(0.09,0.09,0.42,9),jsTrunk,1.64,-0.18,0,pivot,{cast:false});
 strut([0,0,0],[-0.42,-0.28,0],0.06,jsIronL,pivot); // counter stub to plunger
 pivot.userData.baseX=0.18;pivot.userData.baseY=2.52;pivot.userData.shot=shot;pivot.userData.mode=mode;
 jsDyn.handles.push(pivot);
 // puddle + splash ring at base
 const pd=add(new THREE.CircleGeometry(1.15,18),jsPuddle,-0.55,0.03,0.35,g,{cast:false});
 pd.rotation.x=-Math.PI/2;pd.scale.y=0.62;pd.userData.ndSkip=true;
 return g;};
const jsWrench=(p,x,y,z,shot)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 strut([0,0,0],[0.85,0.28,0],0.06,jsIronL,g);
 const ring=add(new THREE.TorusGeometry(0.17,0.06,7,14),jsIronL,-0.08,-0.03,0,g,{cast:false});
 add(new THREE.SphereGeometry(0.1,9,7),jsGold,0.9,0.3,0,g,{cast:false});
 g.userData.shot=shot;g.userData.baseY=y;jsDyn.wrenches.push(g);return g;};
// Victorian brick terrace row + street dressing. opts: sign text, sombre
const jsStreet=(p,opts={})=>{ground(p,36,26,jsCobble,0,-4);
 ground(p,36,3.2,jsStone,0,-3.1,DECK+0.02); // pavement
 add(tbox(36,0.16,0.3,1),jsStoneD,0,DECK+0.06,-1.45,p,{cast:false}); // kerb
 const bricks=[jsBrick,jsBrick2,jsBrick3,jsBrick2,jsBrick];
 for(let i=0;i<5;i++){const hx=-7.4+i*3.7,hh=6.4+(i%3)*0.85;
  add(tbox(3.55,hh,2.6,2),bricks[i],hx,DECK+hh/2,-6.3,p);
  gableRoof(3.8,1.25,2.9,jsRoof,hx,DECK+hh,-6.3,p,bricks[i]);
  add(tbox(0.55,1.5,0.55,1),jsBrick2,hx+1.1,DECK+hh+1.15,-6.3,p,{cast:false});
  add(tbox(0.75,0.22,0.75,1),jsStoneD,hx+1.1,DECK+hh+1.95,-6.3,p,{cast:false});
  // door + step + fanlight
  add(tbox(0.95,2.15,0.12,1),toon({color:['#3a2e4a','#2e4a3a','#4a2e2e','#2e3a4a','#3a3a2e'][i]}),hx-1.0,DECK+1.08,-4.94,p,{cast:false});
  add(tbox(0.95,0.34,0.1,1),jsWin,hx-1.0,DECK+2.35,-4.94,p,{cast:false}).userData.ndSkip=true;
  add(tbox(1.25,0.16,0.55,1),jsStoneD,hx-1.0,DECK+0.08,-4.7,p,{cast:false});
  add(new THREE.SphereGeometry(0.07,8,6),jsGold,hx-0.62,DECK+1.1,-4.86,p,{cast:false});
  // sash windows, 3 floors x 2
  for(let rI=0;rI<3;rI++)for(let cI=0;cI<2;cI++){
   const wx=hx+0.15+cI*1.25,wy=DECK+1.75+rI*1.95;
   if(wy>DECK+hh-0.8)continue;
   add(tbox(0.88,1.32,0.1,1),jsWhite,wx,wy,-4.96,p,{cast:false});
   const lit=(i+rI+cI)%4===0;
   const wn=add(new THREE.PlaneGeometry(0.72,1.16),opts.sombre&&!lit?jsDark:(lit?jsWin:jsWinDay),wx,wy,-4.9,p,{cast:false});
   wn.userData.ndSkip=true;
   add(tbox(0.72,0.07,0.05,1),jsWhite,wx,wy,-4.88,p,{cast:false});
   add(tbox(1.0,0.1,0.3,1),jsStoneD,wx,wy-0.72,-4.85,p,{cast:false});}
  if(i%2===0){ // shopfront awning on alternate houses
   const aw=add(tbox(2.2,0.09,1.0,1),toon({color:i?'#5a6e4a':'#7a4a3a'}),hx+0.55,DECK+2.85,-4.55,p,{cast:false});
   aw.rotation.x=0.32;}}
 // side return walls so frame edges are enclosed
 for(const sd of[-1,1]){const sw=add(tbox(2.8,7.6,9,2),sd<0?jsBrick2:jsBrick3,sd*9.6,DECK+3.8,-2.5,p);
  for(let rI=0;rI<3;rI++){const wn=add(new THREE.PlaneGeometry(0.8,1.2),rI%2?jsWin:jsWinDay,sd*8.18,DECK+2.2+rI*2.0,-3.6,p,{cast:false});
   wn.rotation.y=sd>0?-Math.PI/2:Math.PI/2;wn.userData.ndSkip=true;}}
 if(opts.sign)jsSign(opts.sign,3.4,1.0,opts.signX??0,DECK+5.6,-4.72,p);
 jsLamp(p,-4.7,-0.6);jsLamp(p,4.8,-0.6);
 barrel(p,-4.15,1.25,0.95);barrel(p,4.35,1.35,0.9);crate(p,-3.55,DECK,1.6,0.85,0.3);crate(p,3.7,DECK,1.7,0.8,-0.25);
 jsBucket(p,-3.1,0.9,0.9);jsBucket(p,3.15,0.75,0.85);
 for(const[px,pz,pr]of[[-2.2,1.9,0.9],[2.5,2.1,1.1],[0.4,-0.9,0.8]]){
  const pd=add(new THREE.CircleGeometry(pr,16),jsPuddle,px,DECK+0.025,pz,p,{cast:false});
  pd.rotation.x=-Math.PI/2;pd.scale.y=0.55;pd.userData.ndSkip=true;}
 jsPuffs(p,[[-6.3,DECK+8.6,-7,1.15],[1.1,DECK+9.3,-7,1.3],[6.6,DECK+8.8,-7,1.1]],true);
 jsPuffs(p,[[-7,DECK+7.6,-15,1.6],[7.2,DECK+8.4,-16,1.8],[0,DECK+9.4,-18,2.0]]);
 jsBirds(p,4,10.5);return p;};
const jsRoom=(p,opts={})=>{ground(p,15,12,jsPlankD,0,-0.3);
 const rug=ground(p,8,5.2,texM(P.rugPattern(40),1,1),0,0.3,DECK+0.025);rug.receiveShadow=true;
 add(tbox(15,7.6,0.35,2),jsWall,0,DECK+3.8,-4.7,p);
 add(tbox(0.35,7.6,12,2),jsWall2,-6.7,DECK+3.8,-0.2,p);
 add(tbox(0.35,7.6,12,2),jsWall2,6.7,DECK+3.8,-0.2,p);
 add(tbox(15,0.35,12,2),jsPlankD,0,DECK+7.55,-0.2,p);
 for(let i=0;i<4;i++)add(tbox(15,0.28,0.32,1),jsTrunk,0,DECK+7.2,-3.9+i*2.5,p,{cast:false});
 add(tbox(15,1.15,0.12,1),jsPlankD,0,DECK+0.58,-4.48,p,{cast:false});
 // window with rooftops + chimneys outside
 const winG=new THREE.Group();winG.position.set(opts.winX??-3.6,DECK+4.3,-4.42);p.add(winG);
 add(tbox(2.8,3.5,0.14,1),jsTrunk,0,0,0,winG,{cast:false});
 const pane=add(new THREE.PlaneGeometry(2.5,3.2),jsWinDay,0,0,0.09,winG,{cast:false});pane.userData.ndSkip=true;
 for(const[hx,hs]of[[-0.8,0.95],[0.05,1.25],[0.85,0.85]]){
  add(tbox(0.78,1.05*hs,0.06,1),jsBrick2,hx,-1.15+0.52*hs,0.12,winG,{cast:false});
  add(tbox(0.92,0.32,0.06,1),jsRoof,hx,-0.08+0.52*hs,0.12,winG,{cast:false});
  add(tbox(0.16,0.5,0.06,1),jsBrick,hx+0.22,0.22+0.52*hs,0.12,winG,{cast:false});}
 add(tbox(0.09,3.2,0.06,1),jsTrunk,0,0,0.17,winG,{cast:false});
 add(tbox(2.5,0.09,0.06,1),jsTrunk,0,0.25,0.17,winG,{cast:false});
 // bookcase with coloured spines
 const bc=new THREE.Group();bc.position.set(5.35,DECK,-4.15);p.add(bc);
 add(tbox(1.9,3.9,0.55,1),jsPlankD,0,1.95,0,bc);
 for(let sh=0;sh<4;sh++){add(tbox(1.66,0.09,0.1,1),jsTrunk,0,0.75+sh*0.92,0.3,bc,{cast:false});
  for(let i=0;i<6;i++)add(tbox(0.2,0.62,0.08,1),
   toon({color:['#7a2a2a','#2e4a6a','#4a5e3a','#8a6a2a','#5a3a5e','#3a5a5e'][(i+sh)%6]}),
   -0.68+i*0.27,1.12+sh*0.92,0.3,bc,{cast:false});}
 // portrait + wall clock
 add(tbox(1.25,1.55,0.09,1),jsGold,-5.6,DECK+4.6,-4.48,p,{cast:false});
 add(new THREE.PlaneGeometry(1.05,1.35),toon({color:'#6a5a4a'}),-5.6,DECK+4.6,-4.42,p,{cast:false});
 const clock=add(new THREE.CylinderGeometry(0.52,0.52,0.12,20),jsCream,5.5,DECK+5.7,-4.45,p,{cast:false});
 clock.rotation.x=Math.PI/2;
 strut([5.5,DECK+5.7,-4.36],[5.5,DECK+6.05,-4.36],0.035,jsDark,p);
 strut([5.5,DECK+5.7,-4.36],[5.78,DECK+5.58,-4.36],0.035,jsDark,p);
 crate(p,-5.2,DECK,1.7,0.9,0.3);barrel(p,5.5,1.8,0.9);
 return p;};
// dot map board: streets, dense dots round the pump, labels
const jsDotMap=(p,x,y,z,s=1,shot='dotmap')=>{const c=document.createElement('canvas');c.width=1024;c.height=800;
 const g=c.getContext('2d');g.fillStyle='#f2e6c8';g.fillRect(0,0,1024,800);
 g.strokeStyle='#3a2c1c';g.lineWidth=18;g.strokeRect(12,12,1000,776);
 g.strokeStyle='#9a8a6c';g.lineWidth=26;g.lineCap='round';
 for(const[ax,ay,bx,by]of[[60,400,964,400],[512,60,512,740],[120,120,900,680],[900,120,140,700],[60,640,964,640],[240,60,240,740],[790,60,790,740]]){
  g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();}
 g.strokeStyle='#6a5a42';g.lineWidth=5;
 for(const[ax,ay,bx,by]of[[60,400,964,400],[512,60,512,740]]){g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();}
 // death dots: dense near centre (pump), thinning out — deterministic pseudo-random
 let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 g.fillStyle='#2b2118';
 for(let i=0;i<260;i++){const a=rnd()*Math.PI*2,r=Math.pow(rnd(),1.7)*330;
  const dx=512+Math.cos(a)*r*1.25,dy=400+Math.sin(a)*r*0.82;
  if(dx<45||dx>980||dy<45||dy>755)continue;
  g.beginPath();g.arc(dx,dy,7+rnd()*5,0,7);g.fill();}
 // pump marker circled in red
 g.strokeStyle='#b8282b';g.lineWidth=13;g.beginPath();g.arc(512,400,64,0,7);g.stroke();
 g.fillStyle='#b8282b';g.beginPath();g.arc(512,400,17,0,7);g.fill();
 g.fillStyle='#2b2118';g.textAlign='center';g.font='bold 62px DejaVu Sans, sans-serif';
 g.fillText('BROAD ST',512,112);
 g.font='bold 48px DejaVu Sans, sans-serif';g.fillStyle='#b8282b';g.fillText('PUMP',512,545);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(3.5*s,2.73*s),new THREE.MeshBasicMaterial({map:P.tex(c),fog:true}));
 m.position.set(x,y,z);p.add(m);
 add(tbox(3.7*s,2.93*s,0.1,1),jsTrunk,x,y,z-0.08,p,{cast:false});
 // pointer stick sweeping the cluster
 const ptr=new THREE.Group();ptr.position.set(x+1.15*s,y-1.15*s,z+0.22);p.add(ptr);
 strut([0,0,0],[-1.5*s,1.35*s,0],0.04,jsTrunk,ptr);
 add(new THREE.SphereGeometry(0.09,9,7),jsRed,-1.5*s,1.35*s,0,ptr,{cast:false});
 ptr.userData.shot=shot;jsDyn.pointers.push(ptr);
 return m;};
const jsTable=(p,x,z,w=4.6,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 add(tbox(w,0.16,1.8,1),jsPlankD,0,1.24,0,g);
 for(const[lx,lz]of[[-w/2+0.25,-0.75],[w/2-0.25,-0.75],[-w/2+0.25,0.75],[w/2-0.25,0.75]])
  add(tbox(0.16,1.3,0.16,1),jsTrunk,lx,0.65,lz,g);
 for(let i=0;i<4;i++){const pp=add(new THREE.PlaneGeometry(0.72,0.98),i%2?jsCream:jsWhite,
   -1.5+i*0.85,1.345,-0.35+(i%2)*0.6,g,{cast:false});pp.rotation.x=-Math.PI/2;pp.rotation.z=(i-2)*0.16;}
 for(let i=0;i<3;i++)add(tbox(0.66-i*0.07,0.16,0.48,1),toon({color:['#7a2a2a','#2e4a6a','#4a5e3a'][i]}),
   w/2-0.55,1.48+i*0.17,0.5,g,{cast:false}).rotation.y=i*0.14;
 // candlesticks with flickering bulbs
 for(const cx of[-w/2+0.6,w/2-0.6]){add(new THREE.CylinderGeometry(0.07,0.11,0.5,9),jsGold,cx,1.58,-0.55,g,{cast:false});
  const fl=add(new THREE.SphereGeometry(0.11,9,7),jsWin.clone(),cx,1.95,-0.55,g,{cast:false});
  fl.scale.y=1.7;fl.userData.ndSkip=true;fl.userData.ph=cx*3.1+z;jsDyn.bulbs.push(fl);}
 return g;};
const jsChair=(p,x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 add(tbox(0.85,0.1,0.8,1),jsPlankD,0,0.82,0,g,{cast:false});
 add(tbox(0.85,1.25,0.1,1),jsPlankD,0,1.5,-0.36,g,{cast:false});
 for(const[lx,lz]of[[-0.36,-0.32],[0.36,-0.32],[-0.36,0.32],[0.36,0.32]])
  add(tbox(0.1,0.85,0.1,1),jsTrunk,lx,0.42,lz,g,{cast:false});return g;};

// ---- Jeanne Calment world ----
// Arles: ochre plaster, teal shutters, drapery shop, apartment above.
const jcDyn={curtains:[],stacks:[],pages:[],drops:[],pendulums:[],plants:[]};
const jcOchre=toon({color:'#e3b96e'}),jcRose=toon({color:'#d99a76'}),jcCreamW=toon({color:'#eed9ae'}),
jcTeal=toon({color:'#2e6a6a'}),jcTerra=toon({color:'#a85a3c'}),jcFabric=['#b83a4a','#2e6a8a','#d9a441','#4a7a4a','#7a4a8a','#e8dcc0'].map(c=>toon({color:c}));
const jcEnvelope=(p,x,y,z,s=1,ry=0)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;g.scale.setScalar(s);p.add(g);
 add(tbox(0.95,0.06,0.62,1),jsCream,0,0,0,g,{cast:false});
 const flap=add(tbox(0.95,0.03,0.34,1),jsWhite,0,0.045,-0.13,g,{cast:false});flap.rotation.x=0.12;
 add(new THREE.CylinderGeometry(0.09,0.09,0.04,12),jsRed,0,0.07,0.02,g,{cast:false});return g;};
const jcStack=(p,x,y,z,shot,n=9)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 for(let i=0;i<n;i++)jcEnvelope(g,(i%3-1)*0.05,i*0.085,(i%2)*0.05,1,(i%3-1)*0.14);
 g.userData.shot=shot;jcDyn.stacks.push(g);return g;};
const jcKey=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);g.rotation.x=-Math.PI/2;p.add(g);
 const ring=add(new THREE.TorusGeometry(0.22,0.055,7,16),jsGold,0,0.32,0,g,{cast:false});
 strut([0,0.12,0],[0,-0.55,0],0.055,jsGold,g);
 add(tbox(0.2,0.09,0.06,1),jsGold,0.1,-0.38,0,g,{cast:false});
 add(tbox(0.16,0.09,0.06,1),jsGold,0.08,-0.55,0,g,{cast:false});
 const gl=add(new THREE.SphereGeometry(0.09,8,7),jsWin.clone(),0.22,0.48,0.06,g,{cast:false});
 gl.userData.ndSkip=true;gl.userData.ph=x*3+z;jsDyn.bulbs.push(gl);return g;};
const jcPlant=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(0.3,0.22,0.45,11),jcTerra,0,0.22,0,g);
 const sway=new THREE.Group();sway.position.set(0,0.42,0);g.add(sway);
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2;
  const leaf=add(new THREE.SphereGeometry(0.24,8,7),i%2?leafMat:leafMat2,Math.cos(a)*0.3,0.32+((i*37)%3)*0.14,Math.sin(a)*0.3,sway,{cast:false});
  leaf.scale.set(1,0.55,1);}
 add(new THREE.SphereGeometry(0.3,9,7),leafMat2,0,0.62,0,sway,{cast:false}).scale.y=0.8;
 for(let i=0;i<4;i++)add(new THREE.SphereGeometry(0.09,8,6),toon({color:'#d95a6a'}),Math.cos(i*1.7)*0.38,0.55+(i%2)*0.2,Math.sin(i*1.7)*0.38,sway,{cast:false});
 jcDyn.plants.push(sway);return g;};
const jcCake=(p,x,z,label)=>{const g=new THREE.Group();g.position.set(x,DECK+1.32,z);g.scale.setScalar(0.74);p.add(g);
 add(new THREE.CylinderGeometry(0.95,1.0,0.18,18),jsWhite,0,0.02,0,g,{cast:false});
 add(new THREE.CylinderGeometry(0.82,0.88,0.55,18),toon({color:'#f2d8c8'}),0,0.36,0,g);
 add(new THREE.CylinderGeometry(0.6,0.66,0.45,18),toon({color:'#e8a8b8'}),0,0.85,0,g);
 for(let i=0;i<9;i++){const a=i/9*Math.PI*2;
  add(new THREE.CylinderGeometry(0.045,0.045,0.42,7),toon({color:['#b83a4a','#2e6a8a','#d9a441'][i%3]}),Math.cos(a)*0.45,1.28,Math.sin(a)*0.45,g,{cast:false});
  const fl=add(new THREE.SphereGeometry(0.085,8,7),jsWin.clone(),Math.cos(a)*0.45,1.58,Math.sin(a)*0.45,g,{cast:false});
  fl.scale.y=1.7;fl.userData.ndSkip=true;fl.userData.ph=i*1.37+x;jsDyn.bulbs.push(fl);}
 jsSign(label,1.35,0.46,0,1.95,0.55,g);return g;};
const jcPortrait=(p,x,y,z,c)=>{add(tbox(1.05,1.35,0.09,1),jsGold,x,y,z,p,{cast:false});
 add(new THREE.PlaneGeometry(0.86,1.16),toon({color:c}),x,y,z+0.06,p,{cast:false});
 add(new THREE.SphereGeometry(0.26,10,8),toon({color:'#e8c8a0'}),x,y+0.22,z+0.09,p,{cast:false}).scale.z=0.35;
 add(tbox(0.55,0.5,0.05,1),toon({color:'#3a3440'}),x,y-0.38,z+0.09,p,{cast:false});};
const jcCalendar=(p,x,y,z,label,shot)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 jsSign(label,1.7,0.55,0,0.55,0.18,g);
 add(tbox(1.7,1.15,0.07,1),jsWhite,0,-0.35,0,g,{cast:false});
 for(let rI=0;rI<4;rI++)for(let cI=0;cI<5;cI++)
  add(tbox(0.2,0.16,0.03,1),toon({color:(rI*5+cI)%7===0?'#b83a4a':'#9aa4ae'}),-0.6+cI*0.3,-0.02-rI*0.24,0.06,g,{cast:false});
 const page=new THREE.Group();page.position.set(0,0.22,0.1);g.add(page);
 add(tbox(1.6,0.6,0.03,1),jsCream,0,-0.3,0,page,{cast:false});
 page.userData.shot=shot;jcDyn.pages.push(page);return g;};
const jcCurtain=(p,x,y,z,w=0.85,h=2.6,c='#8a4a5a')=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 const m=add(tbox(w,h,0.08,1),toon({color:c}),0,-h/2,0,g,{cast:false});
 for(let i=0;i<4;i++)add(tbox(0.09,h,0.05,1),toon({color:'#6e3a48'}),-w/2+0.14+i*(w-0.28)/3,-h/2,0.06,g,{cast:false});
 jcDyn.curtains.push(g);return g;};
const jcClock=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(tbox(0.95,2.5,0.35,1),jsPlankD,0,0,0,g);
 const face=add(new THREE.CylinderGeometry(0.38,0.38,0.1,18),jsCream,0,0.82,0.2,g,{cast:false});face.rotation.x=Math.PI/2;
 strut([0,0.82,0.27],[0,1.1,0.27],0.03,jsDark,g);strut([0,0.82,0.27],[0.22,0.7,0.27],0.03,jsDark,g);
 add(tbox(0.55,1.15,0.06,1),jsWinDay,0,-0.45,0.19,g,{cast:false}).userData.ndSkip=true;
 const pend=new THREE.Group();pend.position.set(0,0.05,0.24);g.add(pend);
 strut([0,0,0],[0,-0.85,0],0.03,jsGold,pend);
 add(new THREE.CylinderGeometry(0.17,0.17,0.06,14),jsGold,0,-0.95,0,pend,{cast:false}).rotation.x=Math.PI/2;
 jcDyn.pendulums.push(pend);return g;};
const jcStreet=(p,opts={})=>{ground(p,38,28,jsCobble,0,-4);
 ground(p,38,3.4,jsStone,0,-3.0,DECK+0.02);
 add(tbox(38,0.16,0.3,1),jsStoneD,0,DECK+0.06,-1.3,p,{cast:false});
 const walls=[jcRose,jcOchre,jcCreamW,jcOchre,jcRose];
 for(let i=0;i<5;i++){const hx=-7.6+i*3.8,hh=7.0+(i%3)*0.7;
  add(tbox(3.65,hh,2.6,2),walls[i],hx,DECK+hh/2,-6.3,p);
  gableRoof(3.9,1.15,2.9,jcTerra,hx,DECK+hh,-6.3,p,walls[i]);
  add(tbox(0.5,1.2,0.5,1),jsStone,hx+1.05,DECK+hh+1.05,-6.3,p,{cast:false});
  // upper windows with teal shutters + flower boxes
  for(let rI=0;rI<2;rI++)for(let cI=0;cI<2;cI++){
   const wx=hx-0.85+cI*1.7,wy=DECK+4.15+rI*2.05;if(wy>DECK+hh-0.7)continue;
   add(tbox(0.92,1.45,0.1,1),jsWhite,wx,wy,-4.96,p,{cast:false});
   const wn=add(new THREE.PlaneGeometry(0.74,1.28),jsWinDay,wx,wy,-4.9,p,{cast:false});wn.userData.ndSkip=true;
   add(tbox(0.07,1.28,0.05,1),jsWhite,wx,wy,-4.88,p,{cast:false});
   for(const sd of[-1,1])add(tbox(0.4,1.4,0.07,1),jcTeal,wx+sd*0.68,wy,-4.92,p,{cast:false});
   add(tbox(1.05,0.22,0.3,1),jcTerra,wx,wy-0.85,-4.8,p,{cast:false});
   for(let flI=0;flI<4;flI++)add(new THREE.SphereGeometry(0.11,7,6),toon({color:['#d95a6a','#e8a83a','#c84a7a'][flI%3]}),wx-0.36+flI*0.24,wy-0.66,-4.72,p,{cast:false});}
  if(i!==2){ // side shopfronts / doors
   add(tbox(1.0,2.2,0.12,1),toon({color:['#2e5a4a','#6a3a2a','#2e4a6a','#5a2e3a'][i%4]}),hx-0.9,DECK+1.1,-4.94,p,{cast:false});
   add(tbox(1.35,1.7,0.1,1),jsWhite,hx+0.75,DECK+1.45,-4.96,p,{cast:false});
   const sw=add(new THREE.PlaneGeometry(1.16,1.5),jsWin,hx+0.75,DECK+1.45,-4.9,p,{cast:false});sw.userData.ndSkip=true;
   const aw=add(tbox(2.4,0.09,1.05,1),toon({color:i%2?'#2e6a6a':'#b85a4a'}),hx+0.35,DECK+2.72,-4.5,p,{cast:false});aw.rotation.x=0.3;}}
 // centre drapery shop: big windows, fabric bolts, striped awning, sign forward of facade
 for(const sx of[-1.55,1.55]){
  add(tbox(2.5,2.35,0.12,1),jsTrunk,sx,DECK+1.32,-4.95,p,{cast:false});
  const pane=add(new THREE.PlaneGeometry(2.28,2.12),jsWin,sx,DECK+1.32,-4.88,p,{cast:false});pane.userData.ndSkip=true;
  for(let bI=0;bI<5;bI++){const bolt=add(new THREE.CylinderGeometry(0.17,0.17,1.75,10),jcFabric[(bI+(sx>0?3:0))%6],sx-0.85+bI*0.43,DECK+1.25,-4.8,p,{cast:false});}}
 add(tbox(1.15,2.5,0.14,1),jcTeal,0,DECK+1.25,-4.93,p,{cast:false});
 add(new THREE.SphereGeometry(0.08,8,6),jsGold,0.42,DECK+1.25,-4.82,p,{cast:false});
 for(let aI=0;aI<8;aI++){const aw=add(tbox(0.82,0.09,1.25,1),toon({color:aI%2?'#f2e6c8':'#b83a4a'}),-2.87+aI*0.82,DECK+2.78,-4.42,p,{cast:false});aw.rotation.x=0.32;}
 jsSign('DRAPERIE',3.1,0.9,-0.85,DECK+3.42,-4.52,p,'#2e4a4a','#f2e6c8');
 if(opts.year)jsSign(opts.year,1.7,0.55,-2.95,DECK+4.95,-4.52,p);
 // balcony rail under Jeanne's window (x 1.55) + plant
 for(let rI=0;rI<7;rI++)add(tbox(0.06,0.75,0.06,1),jsIron,0.75+rI*0.27,DECK+3.55,-4.35,p,{cast:false});
 add(tbox(1.85,0.08,0.08,1),jsIron,1.55,DECK+3.95,-4.35,p,{cast:false});
 add(tbox(1.85,0.14,0.55,1),jsStone,1.55,DECK+3.18,-4.5,p,{cast:false});
 jcPlant(p,2.35,DECK+3.25,-4.45,0.85);
 for(const sd of[-1,1])add(tbox(2.8,8.2,9.5,2),sd<0?jcRose:jcOchre,sd*9.9,DECK+4.1,-2.5,p);
 leafyTree(-5.7,-2.3,6.2,0.85,p);leafyTree(5.8,-2.4,6.6,0.9,p);
 jsLamp(p,-3.6,-0.35,0.95);jsLamp(p,3.9,-0.35,0.95);
 crate(p,-3.15,DECK,0.95,0.9,0.3);crate(p,3.35,DECK,1.05,0.85,-0.25);
 for(let bI=0;bI<4;bI++){const bolt=add(new THREE.CylinderGeometry(0.16,0.16,1.5,9),jcFabric[bI],-3.05+bI*0.34,DECK+0.78,-3.85,p,{cast:false});bolt.rotation.z=0.22;}
 // bicycle leaning right
 const bike=new THREE.Group();bike.position.set(4.35,DECK,0.35);bike.rotation.y=-0.4;p.add(bike);
 for(const bx of[-0.62,0.62]){const wh=add(new THREE.TorusGeometry(0.46,0.045,6,18),jsDark,bx,0.46,0,bike,{cast:false});}
 strut([-0.62,0.46,0],[0,0.95,0],0.04,jsRed,bike);strut([0.62,0.46,0],[0,0.95,0],0.04,jsRed,bike);
 strut([-0.62,0.46,0],[0.45,0.9,0],0.04,jsRed,bike);strut([0.45,0.9,0],[0.62,0.46,0],0.04,jsDark,bike);
 add(tbox(0.42,0.09,0.22,1),jsTrunk,-0.05,1.02,0,bike,{cast:false});
 jcPlant(p,-2.5,DECK,-0.7,1.0);jcPlant(p,2.75,DECK,-0.85,0.9);
 jsPuffs(p,[[-7,DECK+8.6,-16,1.7],[7.2,DECK+9.2,-17,1.9],[0,DECK+10,-19,2.1]]);
 jsBirds(p,4,11);return p;};
const jcRoomDress=(p,opts={})=>{ // extra life on jsRoom: curtains, plant, clock, rug-side props
 jcCurtain(p,(opts.winX??-2.35)-1.35,DECK+6.05,-4.3,0.7,3.3);jcCurtain(p,(opts.winX??-2.35)+1.35,DECK+6.05,-4.3,0.7,3.3);
 jcPlant(p,-3.25,DECK,-3.3,1.15);jcPlant(p,3.35,DECK,1.35,0.9);
 jcClock(p,2.85,DECK+2.6,-4.05);
 return p;};

// ---- Ada Blackjack world ----
// Wrangel Island Arctic 1921-23: snow camp, sea ice, tent interior, schooner.
// Diegetic: WRANGEL ISLAND, SEP 1921, JAN 1923, 23 JUNE 1923, DONALDSON, AUG 1923.
const abDyn={waves:[],snow:[],animals:[],flames:[],smokes:[],flags:[],boats:[],traps:[],sleds:[],sways:[]};
const abSnow=texM(P.snowGround(31),26,26,'#eef2f8'),abSnowD=toon({color:'#dbe6f2'}),
abIce=toon({color:'#bcd8ea'}),abIceD=toon({color:'#8fb8d4'}),abSea=toon({color:'#2a5a72'}),
abCanvas=texM(P.plaster(8,36),3,2,'#d8c8a4'),abCanvasD=texM(P.plaster(18,30),3,2,'#b8a078'),
abWood=texM(P.planks(1),3,2,'#9a7a52'),abWoodD=texM(P.planks(1),3,2,'#6e5236'),
abFur=toon({color:'#8a5a34'}),abFurD=toon({color:'#5e3d22'}),abCream=toon({color:'#f0e4c4'}),
abWhite=toon({color:'#f6f2e6'}),abRock=texM(P.slabRock(21),3,2,'#9a8f80'),
abTundra=toon({color:'#6a6a4a'}),abRed=toon({color:'#9a3430'}),abHull=toon({color:'#3a3230'}),
abSail=toon({color:'#efe6d0'}),abRope=toon({color:'#a87c48'}),abGold=toon({color:'#d9a845'});
const abLantern=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(tbox(0.42,0.55,0.42,1),jsDark,0,0,0,g,{cast:false});
 const b=add(new THREE.SphereGeometry(0.19,11,9),jsWin.clone(),0,0,0.1,g,{cast:false});
 b.userData.ndSkip=true;b.userData.ph=x*2.3+z*1.7;jsDyn.bulbs.push(b);
 add(new THREE.ConeGeometry(0.38,0.32,4),jsDark,0,0.42,0,g,{cast:false}).rotation.y=Math.PI/4;
 add(new THREE.TorusGeometry(0.16,0.03,6,14),jsIron,0,0.66,0,g,{cast:false});return g;};
const abSmoke=(p,x,y,z,shot,scale=1)=>{for(let i=0;i<4;i++){
 const m=add(new THREE.SphereGeometry(0.5,10,8),
  new THREE.MeshBasicMaterial({color:'#e2e8ee',transparent:true,opacity:0.55,fog:true,depthWrite:false}),
  x,y,z,p,{cast:false});
 m.userData.ndSkip=true;m.userData.baseX=x;m.userData.baseY=y;m.userData.ph=i/4;m.userData.shot=shot;m.userData.sc=scale;
 abDyn.smokes.push(m);}};
const abSnowfall=(p,shot,n=34)=>{for(let i=0;i<n;i++){
 const m=add(new THREE.SphereGeometry(0.045+(i%3)*0.02,6,5),
  new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0.9,fog:true,depthWrite:false}),
  -7+((i*37)%15),DECK+1+((i*53)%60)/10,-4+((i*29)%9),p,{cast:false});
 m.userData.ndSkip=true;m.userData.baseX=m.position.x;m.userData.baseY=m.position.y;m.userData.ph=i*1.37;m.userData.shot=shot;
 abDyn.snow.push(m);}};
const abWaves=(p,z0=3.4,n=6)=>{for(let i=0;i<n;i++){const w=add(tbox(2.4-(i%3)*0.5,0.08,0.32,1),
 new THREE.MeshBasicMaterial({color:'#eaf4fa',transparent:true,opacity:0.85,fog:true,depthWrite:false}),
 -6.5+i*2.6,DECK+0.1,z0+(i%3)*1.1,p,{cast:false});
 w.userData.ndSkip=true;w.userData.baseX=w.position.x;w.userData.baseY=w.position.y;w.userData.ph=i*1.7;abDyn.waves.push(w);}};
// generic quadruped, side profile facing +x; legs/tail/head animated in worldState
const abAnimal=(p,x,y,z,o)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(o.s||1);
 if(o.ry)g.rotation.y=o.ry;p.add(g);
 const bodyM=toon({color:o.body}),bellyM=toon({color:o.belly||o.body}),darkM=toon({color:o.dark||'#2a211c'});
 const body=add(new THREE.SphereGeometry(0.62,14,11),bodyM,0,0.78,0,g);body.scale.set(1.35,0.82,0.72);
 const chest=add(new THREE.SphereGeometry(0.42,12,9),bellyM,0.52,0.66,0.12,g,{cast:false});chest.scale.set(1,0.9,0.75);
 const head=new THREE.Group();head.position.set(0.88,1.08,0);g.add(head);
 add(new THREE.SphereGeometry(0.34,13,10),bodyM,0,0,0,head);
 const snout=add(new THREE.ConeGeometry(0.17,0.46,10),bellyM,0.36,-0.06,0,head,{cast:false});
 snout.rotation.z=-Math.PI/2+(o.snoutTilt||0);
 add(new THREE.SphereGeometry(0.07,8,7),darkM,0.58,-0.06,0,head,{cast:false});
 for(const sd of[-1,1]){
  const ear=add(new THREE.ConeGeometry(0.13,0.34,8),o.earCol?toon({color:o.earCol}):bodyM,-0.08,0.38,sd*0.17,head,{cast:false});
  ear.rotation.x=sd*0.25;
  add(new THREE.SphereGeometry(0.055,8,7),darkM,0.24,0.1,sd*0.24,head,{cast:false});}
 if(o.stripes)for(let i=0;i<4;i++){const st=add(tbox(0.07,0.34,0.6,1),darkM,-0.42+i*0.3,1.02,0,g,{cast:false});st.rotation.z=0.25;}
 const legs=[];
 for(const[lx,lz]of[[0.52,0.26],[0.52,-0.26],[-0.55,0.26],[-0.55,-0.26]]){
  const lg=new THREE.Group();lg.position.set(lx,0.62,lz);g.add(lg);
  add(new THREE.CylinderGeometry(0.11,0.085,0.62,8),bodyM,0,-0.3,0,lg);
  add(tbox(0.26,0.1,0.16,1),o.paw?toon({color:o.paw}):darkM,0.06,-0.6,0,lg,{cast:false});legs.push(lg);}
 const tail=new THREE.Group();tail.position.set(-0.82,0.92,0);g.add(tail);
 if(o.tail==='curl'){const t=add(new THREE.TorusGeometry(0.3,0.11,8,16,Math.PI*1.35),bodyM,-0.12,0.18,0,tail);t.rotation.z=0.7;}
 else if(o.tail==='bushy'){const t=add(new THREE.SphereGeometry(0.34,11,9),bodyM,-0.42,-0.08,0,tail);t.scale.set(1.7,0.75,0.7);
  const tip=add(new THREE.SphereGeometry(0.2,10,8),abWhite,-0.88,-0.1,0,tail,{cast:false});tip.scale.set(1.3,0.7,0.65);}
 else if(o.tail==='up'){let px=0,py=0;for(let i=0;i<4;i++){add(new THREE.SphereGeometry(0.125-i*0.012,9,7),i===3?darkM:bodyM,px,py,0,tail,{cast:false});px-=0.07;py+=0.13;}}
 else{const t=add(new THREE.CylinderGeometry(0.09,0.05,0.62,8),bodyM,-0.2,-0.22,0,tail);t.rotation.z=0.65;}
 const rec={g,legs,tail,head,ph:o.ph||0,shot:o.shot,mode:o.mode||'idle',baseX:x,baseY:y,amp:o.amp??1};
 abDyn.animals.push(rec);return rec;};
const abCat=(p,x,y,z,shot,s=0.62)=>abAnimal(p,x,y,z,{s,body:'#8a7a68',belly:'#e8e0d0',dark:'#4a3a2c',tail:'up',stripes:true,shot,mode:'cat',ph:x+z});
const abFox=(p,x,y,z,shot,s=0.78)=>abAnimal(p,x,y,z,{s,body:'#c46a2e',belly:'#f4ead8',dark:'#3a2a20',earCol:'#8a4a22',paw:'#3a2a20',tail:'bushy',shot,mode:'fox',ph:2.1});
const abDog=(p,x,y,z,shot,s=0.85,col='#7a7e86')=>abAnimal(p,x,y,z,{s,body:col,belly:'#eef0f2',dark:'#2e3238',tail:'curl',shot,mode:'dog',ph:x*1.3});
const abBear=(p,x,y,z,shot,s=1.55)=>abAnimal(p,x,y,z,{s,body:'#f2eee2',belly:'#e6dfd0',dark:'#2a2622',tail:'stub',shot,mode:'bear',ph:0.7});
const abTent=(p,x,z,s=1,opts={})=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 const W=5.2,H=3.5,D=4.2,slope=Math.hypot(W/2,H),ang=Math.atan2(H,W/2);
 for(const sd of[-1,1]){const slab=add(tbox(slope+0.2,0.14,D,1),sd<0?abCanvas:abCanvasD,sd*W/4,H/2,0,g);
  slab.rotation.z=-sd*ang;
  const snowCap=add(tbox(slope*0.55,0.1,D*0.96,1),abWhite,sd*W/5.2,H*0.78,0,g,{cast:false});snowCap.rotation.z=-sd*ang;}
 // back + front triangles
 const tri=new THREE.Shape();tri.moveTo(-W/2,0);tri.lineTo(W/2,0);tri.lineTo(0,H);tri.closePath();
 const triGeo=new THREE.ShapeGeometry(tri);
 const back=new THREE.Mesh(triGeo,new THREE.MeshToonMaterial({gradientMap:grad,color:'#c4ae84',side:THREE.DoubleSide}));
 back.position.set(0,0,-D/2);back.castShadow=true;g.add(back);
 const front=new THREE.Mesh(triGeo,new THREE.MeshToonMaterial({gradientMap:grad,color:'#dcc9a2',side:THREE.DoubleSide}));
 front.position.set(0,0,D/2);front.castShadow=true;g.add(front);
 // door flap (dark opening + rolled flap), ridge pole, guy ropes + stakes
 add(tbox(1.15,2.05,0.1,1),toon({color:'#33291e'}),0,1.02,D/2+0.04,g,{cast:false});
 const flap=add(tbox(0.62,2.0,0.08,1),abCanvasD,0.78,1.0,D/2+0.1,g,{cast:false});flap.rotation.y=-0.35;flap.userData.ph=x;abDyn.sways.push(flap);
 add(new THREE.CylinderGeometry(0.07,0.07,D+1.1,8),abWoodD,0,H+0.12,0,g).rotation.x=Math.PI/2;
 for(const[rx,rz]of[[-W/2-1.1,D/2-0.4],[W/2+1.1,D/2-0.4],[-W/2-1.1,-D/2+0.4],[W/2+1.1,-D/2+0.4]]){
  strut([Math.sign(rx)*W/2.6,H*0.72,rz*0.8],[rx,0.05,rz],0.03,abRope,g);
  add(tbox(0.12,0.5,0.12,1),abWoodD,rx,0.2,rz,g,{cast:false}).rotation.z=Math.sign(rx)*0.3;}
 // snow bank, stovepipe + smoke, flag
 for(let i=0;i<7;i++){const m=add(new THREE.SphereGeometry(0.55,10,8),abWhite,-W/2+0.4+i*0.78,0.12,D/2+0.35,g,{cast:false});m.scale.set(1.2,0.45,0.8);}
 add(new THREE.CylinderGeometry(0.11,0.13,1.5,9),jsIron,1.35,H*0.82,-0.7,g);
 if(opts.smoke)abSmoke(g,1.35,H*0.82+0.85,-0.7,opts.smoke,0.8);
 const pole=add(new THREE.CylinderGeometry(0.045,0.06,2.2,8),abWoodD,-1.9,H+0.7,D/2-0.3,g,{cast:false});
 const flag=add(tbox(0.8,0.46,0.05,1),abRed,-1.48,H+1.45,D/2-0.3,g,{cast:false});
 flag.userData.baseX=-1.48;abDyn.flags.push(flag);
 return g;};
const abCampDress=(p,shot)=>{ // crates, barrels, sled, firewood, drying rack, lantern post
 crate(p,-4.35,DECK,1.6,1.0,0.25);crate(p,-3.5,DECK,2.1,0.85,-0.2);crate(p,-4.0,DECK+0.92,1.85,0.78,0.4);
 barrel(p,4.5,1.7,1.0);barrel(p,3.7,2.25,0.9);
 for(let i=0;i<6;i++){const log=add(new THREE.CylinderGeometry(0.11,0.11,1.25,8),abWoodD,3.15,DECK+0.14+Math.floor(i/3)*0.23,0.55+(i%3)*0.24,p,{cast:false});log.rotation.z=Math.PI/2;}
 abLantern(p,-3.15,DECK+2.5,2.5,1.05);
 add(new THREE.CylinderGeometry(0.07,0.1,2.5,8),abWoodD,-3.15,DECK+1.25,2.5,p);
 // drying rack with furs / parkas
 for(const px of[2.35,4.15])add(new THREE.CylinderGeometry(0.06,0.08,2.1,8),abWoodD,px,DECK+1.05,-1.9,p,{cast:false});
 add(new THREE.CylinderGeometry(0.05,0.05,2.1,8),abWoodD,3.25,DECK+2.05,-1.9,p,{cast:false}).rotation.z=Math.PI/2;
 for(let i=0;i<3;i++){const fur=add(tbox(0.52,1.05,0.09,1),toon({color:['#a87c52','#c9b088','#8a6a44'][i]}),2.7+i*0.58,DECK+1.48,-1.88,p,{cast:false});
  fur.userData.ph=i*1.6;abDyn.sways.push(fur);}};
const abBase=(p,shot,opts={})=>{ground(p,76,46,abSnow,0,-6);
 ground(p,76,18,abSnowD,0,-19,DECK+0.015);
 // distant snow hills + horizon ridge
 hill(p,-15,-19,11,5.2,abSnowD);hill(p,14,-20,13,6.0,abSnowD);hill(p,0,-24,16,4.2,toon({color:'#c8d8ea'}));
 hill(p,-24,-14,8,3.6,abSnowD);hill(p,25,-13,9,3.8,abSnowD);
 // drift mounds, rocks, tundra tufts, ice blocks
 for(let i=0;i<12;i++){const x=-9+((i*41)%19),z=-5.5+((i*31)%10);
  const m=add(new THREE.SphereGeometry(0.5+(i%3)*0.22,10,8),abSnowD,x,DECK+0.03,z-1.5,p,{cast:false});m.scale.set(1.4,0.26,0.85);}
 for(let i=0;i<7;i++)rock(p,-8+((i*53)%17),DECK+0.16,-5.5+((i*37)%7),0.24+(i%3)*0.11,abRock);
 for(let i=0;i<16;i++){const x=-8.5+((i*47)%18),z=-3.5+((i*29)%9);
  add(new THREE.ConeGeometry(0.16,0.5,6),i%2?abTundra:toon({color:'#8a7a4e'}),x,DECK+0.24,z,p,{cast:false});}
 for(let i=0;i<6;i++){const b=add(tbox(0.9+(i%3)*0.4,0.55,0.7,1),i%2?abIce:abWhite,-8+i*3.3,DECK+0.26,-6.8-(i%2)*1.4,p,{cast:false});
  b.rotation.set(0.1*(i%3),i*0.7,0.14*(i%2));}
 jsPuffs(p,[[-7.5,DECK+10,-18,1.8],[7,DECK+11,-19,2.0],[0,DECK+12,-20,2.1]]);
 if(opts.birds)jsBirds(p,5,11.5);
 if(opts.snow)abSnowfall(p,shot,opts.snow);};
const abSeaIce=(p,shot)=>{ground(p,76,30,abIce,0,-9,DECK+0.03);
 ground(p,76,16,abIceD,0,-20,DECK+0.05);
 // pressure ridges + cracks
 for(let i=0;i<10;i++){const b=add(tbox(1.6+(i%3)*0.7,0.8,0.9,1),i%2?abWhite:abIce,-11+i*2.45,DECK+0.38,-7.5-(i%3)*2.2,p,{cast:false});
  b.rotation.set(0.16*(i%3),i*0.63,0.2*((i+1)%3));}
 for(let i=0;i<7;i++){const c=add(tbox(2.6,0.05,0.16,1),toon({color:'#5a8ab0'}),-8+i*2.7,DECK+0.09,-3.2-(i%3)*1.7,p,{cast:false});c.rotation.y=(i%3-1)*0.5;}
 hill(p,-16,-20,12,4.6,abSnowD);hill(p,16,-21,13,5.2,abSnowD);hill(p,0,-25,17,3.8,toon({color:'#c8d8ea'}));
 jsPuffs(p,[[-7.5,DECK+10,-18,1.8],[7,DECK+11,-19,2.0]]);
 abSnowfall(p,shot,42);};
const abSled=(p,x,z,shot,load=true)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 for(const sd of[-1,1]){add(tbox(3.1,0.12,0.14,1),abWoodD,0,0.14,sd*0.52,g,{cast:false});
  const tip=add(tbox(0.75,0.12,0.14,1),abWoodD,1.78,0.36,sd*0.52,g,{cast:false});tip.rotation.z=0.62;}
 for(let i=0;i<6;i++)add(tbox(0.34,0.09,1.2,1),abWood,-1.25+i*0.52,0.42,0,g,{cast:false});
 for(const px of[-1.25,-0.25,0.75,1.35])for(const sd of[-1,1])
  add(tbox(0.1,0.34,0.1,1),abWoodD,px,0.28,sd*0.52,g,{cast:false});
 if(load){crate(g,-0.75,0.46,0,0.92,0.12);crate(g,0.25,0.46,-0.1,0.8,-0.15);
  const sack=add(new THREE.SphereGeometry(0.48,11,9),toon({color:'#b8a078'}),1.05,0.82,0.1,g);sack.scale.y=0.9;
  add(new THREE.TorusGeometry(0.27,0.045,7,14),abRope,1.05,1.08,0.1,g,{cast:false}).rotation.x=Math.PI/2;
  const roll=add(new THREE.CylinderGeometry(0.24,0.24,1.5,10),abFur,-0.2,1.42,0,g,{cast:false});roll.rotation.x=Math.PI/2;}
 strut([1.55,0.5,0.35],[3.1,0.72,0.3],0.035,abRope,g);
 strut([1.55,0.5,-0.35],[3.1,0.72,-0.3],0.035,abRope,g);
 return g;};
const abFire=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 for(let i=0;i<7;i++)rock(g,Math.cos(i/7*Math.PI*2)*0.62,0.16,Math.sin(i/7*Math.PI*2)*0.62,0.24,abRock);
 for(let i=0;i<5;i++){const log=add(new THREE.CylinderGeometry(0.09,0.09,1.05,8),abWoodD,0,0.2,0,g,{cast:false});
  log.rotation.z=Math.PI/2;log.rotation.y=i*0.63;}
 for(let i=0;i<6;i++){const fl=add(new THREE.ConeGeometry(0.2-(i%3)*0.04,0.85+(i%3)*0.28,8),
   new THREE.MeshBasicMaterial({color:i%2?'#ffb040':'#ff7a28',fog:true}),
   -0.3+i*0.13,0.62,(i%2)*0.18-0.09,g,{cast:false});
  fl.userData.ndSkip=true;fl.userData.ph=i*1.35;fl.userData.baseY=fl.position.y;abDyn.flames.push(fl);}
 const kettle=add(new THREE.SphereGeometry(0.3,12,9),jsIron,0.72,0.42,0.25,g);kettle.scale.y=0.85;
 strut([-0.7,1.25,-0.4],[0,0.75,0],0.04,abWoodD,g);strut([0.7,1.25,-0.4],[0,0.75,0],0.04,abWoodD,g);
 strut([0,1.25,0.75],[0,0.75,0],0.04,abWoodD,g);
 return g;};
const abShip=(p,x,z,shot,s=1,sign=true)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 add(tbox(13.5,1.9,4.4,2),abHull,0,1.15,0,g);
 add(tbox(13.5,0.4,4.5,1),abRed,0,0.32,0,g,{cast:false});
 add(tbox(13.2,0.28,4.6,2),abWood,0,2.2,0,g);
 const bow=add(new THREE.ConeGeometry(1.55,3.6,4),abHull,8.15,1.25,0,g);bow.rotation.z=-Math.PI/2;bow.rotation.y=Math.PI/4;bow.scale.z=1.42;
 const stern=add(new THREE.ConeGeometry(1.4,2.6,4),abHull,-7.7,1.2,0,g);stern.rotation.z=Math.PI/2;stern.rotation.y=Math.PI/4;stern.scale.z=1.5;
 if(sign)jsSign('DONALDSON',3.4,0.78,-0.6,1.35,2.26,g,'#2b2118','#f2e6c8');
 for(let i=0;i<6;i++){const wn=add(new THREE.CircleGeometry(0.21,14),jsWin,-4.6+i*1.55,1.55,2.24,g,{cast:false});wn.userData.ndSkip=true;}
 // cabin, wheelhouse, funnel smoke
 add(tbox(3.6,1.7,3.2,2),abCream,-2.6,3.2,-0.2,g);
 add(tbox(3.9,0.24,3.5,1),abWoodD,-2.6,4.15,-0.2,g,{cast:false});
 for(let i=0;i<3;i++){const wn=add(new THREE.PlaneGeometry(0.62,0.72),jsWin,-3.7+i*1.1,3.35,1.44,g,{cast:false});wn.userData.ndSkip=true;}
 add(new THREE.CylinderGeometry(0.34,0.42,2.6,12),jsDark,0.6,4.1,-0.6,g);
 abSmoke(g,0.6,5.6,-0.6,shot,0.85);
 // two masts, sails, rigging, flag
 for(const[mx,mh]of[[3.4,8.6],[-4.9,7.6]]){
  add(new THREE.CylinderGeometry(0.09,0.14,mh,9),abWoodD,mx,2.3+mh/2,-0.3,g);
  add(tbox(3.3,0.1,0.1,1),abWoodD,mx,2.3+mh*0.82,-0.3,g,{cast:false});
  add(tbox(2.7,0.1,0.1,1),abWoodD,mx,2.3+mh*0.58,-0.3,g,{cast:false});
  const sailShape=new THREE.Shape();sailShape.moveTo(-1.45,0);sailShape.lineTo(1.45,0);sailShape.lineTo(1.1,-mh*0.34);sailShape.lineTo(-1.1,-mh*0.34);sailShape.closePath();
  const sail=new THREE.Mesh(new THREE.ShapeGeometry(sailShape),
   new THREE.MeshToonMaterial({gradientMap:grad,color:'#efe6d0',side:THREE.DoubleSide}));
  sail.position.set(mx,2.3+mh*0.8,-0.18);sail.castShadow=true;g.add(sail);
  const sail2=sail.clone();sail2.scale.set(0.82,0.8,1);sail2.position.y=2.3+mh*0.56;g.add(sail2);
  strut([mx,2.3+mh,-0.3],[mx+3.4,2.5,1.2],0.03,abRope,g);
  strut([mx,2.3+mh,-0.3],[mx-3.4,2.5,1.2],0.03,abRope,g);}
 const flag=add(tbox(1.5,0.85,0.06,1),abRed,4.25,10.55,-0.3,g,{cast:false});
 flag.userData.baseX=4.25;abDyn.flags.push(flag);
 abLantern(g,5.6,3.4,1.35,0.95);abLantern(g,-6.1,3.3,1.3,0.95);
 crate(g,4.9,2.34,0.9,0.9,0.2);barrel(g,-0.9,1.25,0.9,2.34);
 const coil=add(new THREE.TorusGeometry(0.42,0.11,8,20),abRope,1.9,2.46,1.35,g,{cast:false});coil.rotation.x=Math.PI/2;
 g.userData.baseX=x;g.userData.baseY=DECK;g.userData.ph=x*1.3+z;abDyn.boats.push(g);return g;};
const abInterior=(p,shot,signText)=>{ // tent interior: canvas walls, sloped ceiling, plank+fur floor
 ground(p,20,32,abWoodD,0,4);
 ground(p,9.5,7,toon({color:'#8a4a3a'}),-0.4,1.8,DECK+0.03); // rug
 add(tbox(17,8.4,0.4,2),abCanvas,0,DECK+4.2,-4.9,p);
 add(tbox(0.4,8.4,13,2),abCanvasD,-7.2,DECK+4.2,-0.4,p);
 add(tbox(0.4,8.4,13,2),abCanvasD,7.2,DECK+4.2,-0.4,p);
 for(const sd of[-1,1]){const ceil=add(tbox(9.4,0.3,13,1),abCanvasD,sd*3.9,DECK+8.0,-0.4,p,{cast:false});ceil.rotation.z=-sd*0.34;}
 for(let i=0;i<4;i++)add(tbox(15,0.3,0.34,1),abWoodD,0,DECK+7.55,-4.2+i*2.7,p,{cast:false});
 // seams + hanging furs on back wall
 for(let i=-3;i<=3;i++)add(tbox(0.09,8.0,0.06,1),abWoodD,i*2.2,DECK+4.0,-4.66,p,{cast:false});
 for(let i=0;i<3;i++){const fur=add(tbox(0.85,1.7,0.1,1),toon({color:['#a87c52','#c9b088','#8a6a44'][i]}),-5.6+i*1.15,DECK+4.6,-4.6,p,{cast:false});
  fur.userData.ph=i*1.8;abDyn.sways.push(fur);}
 if(signText)jsSign(signText,3.6,0.9,2.35,DECK+6.35,-4.62,p,'#2b2118','#f2e6c8');
 // stove with pipe, fire glow, kettle steam
 add(tbox(1.5,1.9,1.5,1),jsIron,3.9,DECK+0.95,-2.6,p);
 add(tbox(0.95,0.95,0.14,1),toon({color:'#3a1c0c'}),3.9,DECK+0.85,-1.82,p,{cast:false});
 for(let i=0;i<4;i++){const fl=add(new THREE.ConeGeometry(0.23,1.05,8),
   new THREE.MeshBasicMaterial({color:i%2?'#ffb040':'#ff7a28',fog:true}),3.62+i*0.19,DECK+0.72,-1.7,p,{cast:false});
  fl.userData.ndSkip=true;fl.userData.ph=i*1.5;fl.userData.baseY=fl.position.y;abDyn.flames.push(fl);}
 add(new THREE.CylinderGeometry(0.17,0.2,4.6,11),jsIron,3.9,DECK+4.1,-2.9,p);
 const kettle=add(new THREE.SphereGeometry(0.34,12,9),jsIronL,3.9,DECK+2.15,-2.5,p);kettle.scale.y=0.85;
 abSmoke(p,3.9,DECK+2.65,-2.5,shot,0.85);
 // cot for Knight (top ~DECK+0.85), blanket, pillow
 add(tbox(4.6,0.28,1.9,1),abWood,0.95,DECK+0.72,-1.3,p);
 for(const[lx,lz]of[[-1.15,-2.0],[3.05,-2.0],[-1.15,-0.6],[3.05,-0.6]])
  add(tbox(0.16,0.72,0.16,1),abWoodD,lx,DECK+0.36,lz,p,{cast:false});
 add(tbox(4.7,0.18,2.0,1),toon({color:'#7a3a34'}),0.95,DECK+0.84,-1.3,p,{cast:false});
 const pillow=add(new THREE.SphereGeometry(0.55,12,9),abCream,0.05,DECK+1.0,-1.3,p,{cast:false});pillow.scale.set(1.1,0.42,1.25);
 // table with bowl, mug, sewing basket, lantern; crates, barrel, rifle rack, snowshoes
 const tbl=new THREE.Group();tbl.position.set(-3.25,DECK,0.9);p.add(tbl);
 add(tbox(2.6,0.16,1.5,1),abWood,0,1.32,0,tbl);
 for(const[lx,lz]of[[-1.15,-0.6],[1.15,-0.6],[-1.15,0.6],[1.15,0.6]])add(tbox(0.14,1.32,0.14,1),abWoodD,lx,0.66,lz,tbl,{cast:false});
 const bowl=add(new THREE.CylinderGeometry(0.34,0.22,0.22,14),abCream,-0.7,1.52,0.15,tbl,{cast:false});
 add(new THREE.CylinderGeometry(0.3,0.3,0.06,14),toon({color:'#c8842a'}),-0.7,1.62,0.15,tbl,{cast:false});
 abSmoke(tbl,-0.7,1.85,0.15,shot,0.65);
 add(new THREE.CylinderGeometry(0.16,0.14,0.34,12),abRed,0.15,1.58,-0.3,tbl,{cast:false});
 const basket=add(new THREE.CylinderGeometry(0.42,0.34,0.4,13,1,true),toon({color:'#b8a078'}),0.85,1.6,0.25,tbl,{cast:false});
 for(let i=0;i<3;i++)add(new THREE.SphereGeometry(0.16,10,8),toon({color:['#c46a8a','#5a7a9a','#d9b23a'][i]}),0.68+i*0.2,1.82,0.18+(i%2)*0.16,tbl,{cast:false});
 abLantern(p,-3.25,DECK+2.75,0.9,1.1);
 strut([-3.25,DECK+3.6,0.9],[-3.25,DECK+7.4,-0.4],0.03,abRope,p);
 abLantern(p,5.3,DECK+3.4,-1.4,1.0);
 crate(p,-5.6,DECK,1.9,0.95,0.25);crate(p,-5.7,DECK+0.92,1.8,0.8,-0.15);barrel(p,5.7,1.8,0.95);
 for(let i=0;i<2;i++){const shoe=new THREE.Group();shoe.position.set(6.15,DECK+1.55,-3.4+i*1.15);shoe.rotation.y=-0.5;p.add(shoe);
  const ring=add(new THREE.TorusGeometry(0.55,0.06,7,20),abWoodD,0,0,0,shoe,{cast:false});ring.scale.y=1.7;
  for(let j=0;j<4;j++)add(tbox(0.95,0.05,0.05,1),abRope,0,-0.66+j*0.44,0,shoe,{cast:false});}
 // parka on a stand (sewing work) + hide frame
 add(new THREE.CylinderGeometry(0.06,0.08,2.3,8),abWoodD,-5.9,DECK+1.15,-2.2,p,{cast:false});
 add(tbox(1.15,0.1,0.1,1),abWoodD,-5.9,DECK+2.15,-2.2,p,{cast:false});
 const parka=add(tbox(1.05,1.65,0.22,1),abFur,-5.9,DECK+1.28,-2.15,p,{cast:false});
 add(tbox(1.1,0.3,0.26,1),abCream,-5.9,DECK+2.02,-2.15,p,{cast:false});
 parka.userData.ph=0.9;abDyn.sways.push(parka);};

// S1 hook: Ada sewing, Vic at her feet, four men behind, camp + tent
const gHook=grp(0,0);{abBase(gHook,'hook',{birds:true,snow:16});
 abTent(gHook,0.4,-4.6,1.12,{smoke:'hook'});abCampDress(gHook,'hook');
 abFire(gHook,-3.3,2.9,0.95);
 const frame=new THREE.Group();frame.position.set(1.75,DECK,2.3);frame.rotation.y=-0.25;frame.scale.setScalar(0.85);gHook.add(frame);
 for(const px of[-0.85,0.85])add(new THREE.CylinderGeometry(0.05,0.07,1.9,8),abWoodD,px,0.95,0,frame,{cast:false});
 add(new THREE.CylinderGeometry(0.045,0.045,1.9,8),abWoodD,0,1.82,0,frame,{cast:false}).rotation.z=Math.PI/2;
 const hide=add(tbox(1.5,1.35,0.08,1),toon({color:'#d8b088'}),0,1.05,0.03,frame,{cast:false});
 hide.userData.ph=1.2;abDyn.sways.push(hide);
 abCat(gHook,0.95,DECK,2.75,'hook',0.4);
 abDog(gHook,-4.9,DECK,-0.4,'hook',0.62,'#6a5a4a');}
// S2 landing: shore, boat + ship behind, sign, crates, cat follows
const gLanding=grp(60,0);{abBase(gLanding,'landing',{birds:true,snow:12});
 ground(gLanding,76,20,abSea,0,-13,DECK+0.04);abWaves(gLanding,-5.2,7);
 abShip(gLanding,-5.2,-13.5,'landing',0.8,false);
 for(let i=0;i<6;i++){const f=add(tbox(1.5+(i%3)*0.6,0.32,1.0,1),abWhite,-9+i*3.6,DECK+0.16,-6.4-(i%2)*1.8,gLanding,{cast:false});
  f.rotation.y=i*0.6;f.userData.baseX=f.position.x;f.userData.baseY=f.position.y;f.userData.ph=i*1.4;abDyn.waves.push(f);}
 jsSign('WRANGEL ISLAND',4.2,0.95,-1.35,DECK+3.15,-2.9,gLanding,'#2b2118','#f2e6c8');
 jsSign('SEP 1921',2.5,0.72,2.45,DECK+2.35,-2.7,gLanding,'#2e4a3a','#f2e6c8');
 for(const px of[-3.2,0.5])add(new THREE.CylinderGeometry(0.08,0.11,3.2,8),abWoodD,px,DECK+1.6,-3.0,gLanding);
 add(new THREE.CylinderGeometry(0.07,0.1,2.4,8),abWoodD,2.45,DECK+1.2,-2.8,gLanding);
 crate(gLanding,-4.6,DECK,1.7,1.05,0.25);crate(gLanding,-3.65,DECK,2.2,0.88,-0.2);crate(gLanding,4.55,DECK,1.9,0.95,0.35);
 barrel(gLanding,3.7,2.5,0.95);barrel(gLanding,-5.4,0.9,0.9);
 abSled(gLanding,3.9,-0.9,'landing');
 abTent(gLanding,-6.3,-4.4,0.85,{smoke:'landing'});
 abCat(gLanding,58.55-60+1.0,DECK,2.95,'landing',0.4);
 abLantern(gLanding,-2.2,DECK+2.4,2.6,1.0);
 add(new THREE.CylinderGeometry(0.07,0.1,2.4,8),abWoodD,-2.2,DECK+1.2,2.6,gLanding);}
// S3 crossing: sea ice, three men + sled + dogs head away, JAN 1923
const gCrossing=grp(120,0);{abSeaIce(gCrossing,'crossing');
 ground(gCrossing,30,14,abSnow,-7,2.5,DECK+0.06);
 abTent(gCrossing,-4.9,-3.9,0.92,{smoke:'crossing'});
 jsSign('JAN 1923',2.6,0.75,-1.95,DECK+3.3,-2.3,gCrossing,'#2b2118','#f2e6c8');
 add(new THREE.CylinderGeometry(0.08,0.11,3.3,8),abWoodD,-1.95,DECK+1.65,-2.4,gCrossing);
 abLantern(gCrossing,-2.05,DECK+2.35,2.7,1.05);
 add(new THREE.CylinderGeometry(0.07,0.1,2.35,8),abWoodD,-2.05,DECK+1.17,2.7,gCrossing);
 const sledG=new THREE.Group();sledG.position.set(0,0,0.9);gCrossing.add(sledG);
 abSled(sledG,-0.6,-0.9,'crossing');
 abDog(sledG,2.55,DECK,-0.5,'crossing',0.62,'#7a7e86');
 abDog(sledG,2.7,DECK,-1.35,'crossing',0.62,'#5a4a3a');
 abDog(sledG,4.15,DECK,-0.9,'crossing',0.62,'#9aa0a8');
 sledG.userData.baseX=0;sledG.userData.shot='crossing';abDyn.sleds.push(sledG);
 crate(gCrossing,-5.7,DECK,1.8,0.95,0.25);barrel(gCrossing,-4.8,2.4,0.9);
 abCat(gCrossing,-2.75,DECK,2.95,'crossing',0.4);}
// S4 none returned: empty horizon, tent, lantern, scanning Ada + Knight, cat
const gNone=grp(180,0);{abSeaIce(gNone,'none');
 ground(gNone,34,16,abSnow,-4,2.0,DECK+0.06);
 abTent(gNone,3.05,-3.6,1.05,{smoke:'none'});abCampDress(gNone,'none');
 abFire(gNone,-3.9,2.8,0.9);
 // distant empty ice ridge + a lone flag marker, nobody coming
 for(let i=0;i<5;i++){const b=add(tbox(2.0,0.9,1.0,1),abWhite,-8+i*4.1,DECK+0.42,-9.5-(i%2)*1.6,gNone,{cast:false});b.rotation.y=i*0.55;}
 add(new THREE.CylinderGeometry(0.05,0.07,2.6,8),abWoodD,5.9,DECK+1.3,-6.8,gNone,{cast:false});
 const marker=add(tbox(0.95,0.55,0.05,1),abRed,6.42,DECK+2.3,-6.8,gNone,{cast:false});
 marker.userData.baseX=6.42;abDyn.flags.push(marker);
 abCat(gNone,0.35,DECK,2.9,'none',0.4);
 abDog(gNone,-5.2,DECK,-0.6,'none',0.62,'#7a7e86');}
// S5 Knight sick interior, 23 JUNE 1923
const gKnight=grp(0,60);{abInterior(gKnight,'knight','23 JUNE 1923');
 abCat(gKnight,-2.1,DECK,2.3,'knight',0.44);}
// S6 nursing closer interior (same set dressing, no sign)
const gNursing=grp(60,60);{abInterior(gNursing,'nursing',null);
 abCat(gNursing,-2.1,DECK,2.3,'nursing',0.44);
 // extra bowl steam + folded blankets
 for(let i=0;i<3;i++)add(tbox(1.25,0.24,0.95,1),toon({color:['#7a3a34','#3e5a6a','#8a6a3a'][i]}),4.85,DECK+0.16+i*0.26,0.7,gNursing,{cast:false});}
// S7 trap + sew: fox at trap left, Ada sewing parka right, Vic centre, tent behind
const gTrap=grp(120,60);{abBase(gTrap,'trapsew',{birds:true,snow:10});
 abTent(gTrap,-1.2,-4.7,1.05,{smoke:'trapsew'});abCampDress(gTrap,'trapsew');
 // steel trap with snapping jaws + chain + bait, fox approaching
 const trap=new THREE.Group();trap.position.set(-1.4,DECK+0.32,1.85);trap.scale.setScalar(1.3);trap.rotation.x=-0.5;gTrap.add(trap);
 add(new THREE.CylinderGeometry(0.52,0.58,0.14,16),jsIron,0,0.02,0,trap,{cast:false});
 const jawL=new THREE.Group();jawL.position.set(0,0.1,0);trap.add(jawL);
 const jl=add(new THREE.TorusGeometry(0.5,0.055,7,20,Math.PI),jsIronL,0,0,0,jawL,{cast:false});jl.rotation.z=0;
 const jawR=new THREE.Group();jawR.position.set(0,0.1,0);trap.add(jawR);
 const jr=add(new THREE.TorusGeometry(0.5,0.055,7,20,Math.PI),jsIronL,0,0,0,jawR,{cast:false});jr.rotation.z=Math.PI;
 trap.userData.jawL=jawL;trap.userData.jawR=jawR;trap.userData.shot='trapsew';abDyn.traps.push(trap);
 for(let i=0;i<5;i++)add(new THREE.TorusGeometry(0.09,0.025,6,12),jsIronL,-0.65-i*0.17,0.06,0.25+i*0.05,trap,{cast:false}).rotation.x=Math.PI/2;
 add(new THREE.SphereGeometry(0.17,10,8),toon({color:'#c46a5a'}),0,0.14,0,trap,{cast:false});
 abFox(gTrap,-2.55,DECK,2.0,'trapsew',0.62);
 // sewing frame with parka hide in front of Ada
 const frame=new THREE.Group();frame.position.set(2.3,DECK,1.85);frame.rotation.y=0.22;gTrap.add(frame);
 for(const px of[-0.9,0.9])add(new THREE.CylinderGeometry(0.05,0.07,2.0,8),abWoodD,px,1.0,0,frame,{cast:false});
 add(new THREE.CylinderGeometry(0.045,0.045,2.0,8),abWoodD,0,1.92,0,frame,{cast:false}).rotation.z=Math.PI/2;
 const hide=add(tbox(1.55,1.45,0.09,1),abFur,0,1.1,0.04,frame,{cast:false});
 add(tbox(1.6,0.32,0.12,1),abCream,0,1.78,0.05,frame,{cast:false});
 hide.userData.ph=2.0;abDyn.sways.push(hide);
 abCat(gTrap,0.15,DECK,2.85,'trapsew',0.4);
 abFire(gTrap,-4.7,3.1,0.85);}
// S8 platform: tent + raised platform + ladder, Ada scanning, bear distant, Vic below
const gPlatform=grp(180,60);{abBase(gPlatform,'platform',{birds:true,snow:12});
 abTent(gPlatform,-1.65,-2.9,1.18,{smoke:'platform'});crate(gPlatform,-4.6,DECK,1.7,0.95,0.25);barrel(gPlatform,-3.9,2.3,0.9);abLantern(gPlatform,-3.3,DECK+2.5,2.5,1.0);add(new THREE.CylinderGeometry(0.07,0.1,2.5,8),abWoodD,-3.3,DECK+1.25,2.5,gPlatform);
 // platform deck over tent front, posts, railing, ladder
 const plat=new THREE.Group();plat.position.set(-1.65,0,0);gPlatform.add(plat);
 add(tbox(3.6,0.22,2.4,1),abWood,0,DECK+3.9,-0.85,plat);
 for(const[px,pz]of[[-1.65,0.15],[1.65,0.15],[-1.65,-1.85],[1.65,-1.85]])
  add(new THREE.CylinderGeometry(0.09,0.12,3.9,9),abWoodD,px,DECK+1.95,pz,plat);
 for(let i=0;i<6;i++)add(tbox(0.09,0.85,0.09,1),abWoodD,-1.7+i*0.68,DECK+4.42,0.28,plat,{cast:false});
 add(tbox(3.6,0.1,0.1,1),abWoodD,0,DECK+4.86,0.28,plat,{cast:false});
 add(tbox(3.6,0.09,0.09,1),abWoodD,0,DECK+4.45,0.28,plat,{cast:false});
 for(const sd of[-1,1]){add(tbox(0.1,0.1,2.4,1),abWoodD,sd*1.75,DECK+4.86,-0.85,plat,{cast:false});
  for(let i=0;i<4;i++)add(tbox(0.09,0.85,0.09,1),abWoodD,sd*1.75,DECK+4.42,-1.9+i*0.72,plat,{cast:false});}
 // ladder up the front-right post
 for(const sd of[-1,1])strut([1.95+sd*0.3,DECK,0.85],[1.8+sd*0.3,DECK+3.95,0.3],0.05,abWoodD,plat);
 for(let i=0;i<8;i++)add(tbox(0.66,0.07,0.09,1),abWood,1.93-i*0.02,DECK+0.45+i*0.46,0.8-i*0.065,plat,{cast:false});
 abLantern(plat,-1.55,DECK+4.55,0.15,0.9);
 // distant polar bear walking the ice ridge right, fox far left
 abBear(gPlatform,3.65,DECK,-2.2,'platform',1.02);
 abFox(gPlatform,-6.4,DECK,-5.4,'platform',0.5);
 abCat(gPlatform,0.9,DECK,2.8,'platform',0.4);
 abDog(gPlatform,-4.9,DECK,0.62,'platform',0.62,'#6a5a4a');}
// S9 Donaldson arrives: schooner in ice water, Ada waves, Vic, AUG 1923
const gDonaldson=grp(0,120);{abBase(gDonaldson,'donaldson',{birds:true,snow:8});
 ground(gDonaldson,76,26,abSea,0,-11,DECK+0.04);abWaves(gDonaldson,-4.6,7);abWaves(gDonaldson,-8.8,6);
 abShip(gDonaldson,1.1,-8.6,'donaldson',1.02,true);
 jsSign('AUG 1923',2.6,0.75,-2.5,DECK+2.7,-2.6,gDonaldson,'#2e4a3a','#f2e6c8');
 add(new THREE.CylinderGeometry(0.08,0.11,2.75,8),abWoodD,-2.5,DECK+1.37,-2.7,gDonaldson);
 for(let i=0;i<7;i++){const f=add(tbox(1.6+(i%3)*0.7,0.36,1.1,1),abWhite,-10+i*3.4,DECK+0.18,-5.6-(i%2)*2.1,gDonaldson,{cast:false});
  f.rotation.y=i*0.58;f.userData.baseX=f.position.x;f.userData.baseY=f.position.y;f.userData.ph=i*1.5;abDyn.waves.push(f);}
 abTent(gDonaldson,-6.6,-3.9,0.88,{smoke:'donaldson'});
 crate(gDonaldson,-4.7,DECK,2.0,0.95,0.25);barrel(gDonaldson,4.6,2.2,0.95);
 abSled(gDonaldson,4.15,0.7,'donaldson');
 abCat(gDonaldson,-0.75,DECK,2.95,'donaldson',0.4);
 abLantern(gDonaldson,-3.0,DECK+2.45,2.7,1.0);
 add(new THREE.CylinderGeometry(0.07,0.1,2.45,8),abWoodD,-3.0,DECK+1.22,2.7,gDonaldson);}
// S10 only Ada + Vic: ship behind, tent, four empty parkas on rack
const gLived=grp(60,120);{abBase(gLived,'lived',{birds:true,snow:8});
 ground(gLived,76,24,abSea,0,-12,DECK+0.04);abWaves(gLived,-5.4,7);
 abShip(gLived,3.1,-10.5,'lived',0.95,true);
 abTent(gLived,-5.4,-4.1,0.95,{smoke:'lived'});
 // rack with FOUR empty parkas
 for(const px of[-3.45,-0.85])add(new THREE.CylinderGeometry(0.07,0.09,2.35,8),abWoodD,px,DECK+1.17,-0.9,gLived,{cast:false});
 add(new THREE.CylinderGeometry(0.055,0.055,3.0,8),abWoodD,-2.15,DECK+2.28,-0.9,gLived,{cast:false}).rotation.z=Math.PI/2;
 const parkaCols=['#5a5e4a','#6e5236','#3f4a5a','#7a3a34'];
 for(let i=0;i<4;i++){const pk=add(tbox(0.68,1.5,0.2,1),toon({color:parkaCols[i]}),-3.05+i*0.62,DECK+1.45,-0.86,gLived,{cast:false});
  add(tbox(0.72,0.3,0.24,1),abCream,-3.05+i*0.62,DECK+2.12,-0.86,gLived,{cast:false});
  pk.userData.ph=i*1.45;abDyn.sways.push(pk);}
 crate(gLived,-4.5,DECK,2.1,0.95,0.25);barrel(gLived,5.0,2.3,0.92);
 abFire(gLived,-3.6,3.0,0.85);
 abCat(gLived,0.55,DECK,2.85,'lived',0.4);
 abDog(gLived,-5.1,DECK,0.62,'lived',0.62,'#7a7e86');}
const abGroups={hook:gHook,landing:gLanding,crossing:gCrossing,none:gNone,knight:gKnight,
nursing:gNursing,trapsew:gTrap,platform:gPlatform,donaldson:gDonaldson,lived:gLived};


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
// ---------- render targets & post ----------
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
      // FIX (Halifax fix round): a smooth depth gradient on one flat surface
      // (ground/water at a grazing angle near the horizon) is NOT an edge —
      // it painted a 30-100 px black band at every horizon. Suppress the
      // depth jump only when the samples share a normal AND the jump is
      // small; real occlusions (bigger jump, a normal change, sky behind)
      // still ink.
      if (card || dot(n, ns) < 0.98 || (ds - d)/d > 0.15)
        e = max(e, smoothstep(.006, .02, (ds - d)/d));                         // depth jump, near side only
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
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth01 = (t) => { t = clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const u = S.u;
  for (const [id, g] of Object.entries(abGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  moonMesh.visible = false;
  jsDyn.birds.forEach((b) => {
    b.position.x = b.userData.baseX + Math.sin(f * 0.012 + b.userData.ph) * 2.6;
    b.position.y = b.userData.baseY + Math.sin(f * 0.07 + b.userData.ph) * 0.22;
    b.children.forEach((w) => { if (w.userData.side) w.rotation.z = w.userData.side * (0.45 + Math.sin(f * 0.42 + b.userData.ph) * 0.5); });
  });
  jsDyn.puffs.forEach((g) => {
    g.position.x = g.userData.baseX + Math.sin(f * 0.014 + g.userData.ph) * 0.9;
    g.position.y = g.userData.baseY + Math.sin(f * 0.03 + g.userData.ph) * 0.18;
  });
  jsDyn.bulbs.forEach((b) => {
    const k = 0.9 + 0.16 * Math.sin(f * 0.9 + b.userData.ph) * Math.sin(f * 0.37 + b.userData.ph * 2);
    b.scale.set(k, k * (b.scale.y > 1.2 ? 1.7 : 1), k);
  });
  jcDyn.curtains.forEach((g,i)=>{g.rotation.z=Math.sin(f*0.06+i*1.7)*0.045;g.rotation.x=Math.sin(f*0.045+i)*0.03;});
  jcDyn.plants.forEach((g,i)=>{g.rotation.z=Math.sin(f*0.055+i*2.1)*0.05;});
  jcDyn.pendulums.forEach((g)=>{g.rotation.z=Math.sin(f*0.14)*0.32;});
  jcDyn.stacks.forEach((g)=>{const n=g.children.length;const show=S.id===g.userData.shot?Math.max(2,Math.ceil(u*n)):n;
    g.children.forEach((c,i)=>{c.visible=i<show;});});
  jcDyn.pages.forEach((g)=>{const on=S.id===g.userData.shot;const cyc=on?((f%75)/75):0;
    g.rotation.x=on?-Math.sin(cyc*Math.PI)*1.15:0;});
  jcDyn.drops.forEach((d)=>{const cyc=((f/28)+d.userData.ph)%1;d.visible=S.id==='window';
    d.position.y=DECK+3.45-cyc*1.15;d.position.x=2.72+cyc*0.18;});
  abDyn.waves.forEach((w)=>{w.position.x=w.userData.baseX+Math.sin(f*0.07+w.userData.ph)*0.9;
    w.position.y=w.userData.baseY+Math.sin(f*0.11+w.userData.ph)*0.05;w.rotation.z=Math.sin(f*0.09+w.userData.ph)*0.03;});
  abDyn.snow.forEach((m)=>{const on=S.id===m.userData.shot;m.visible=on;
    if(on){const cyc=((f*0.011)+m.userData.ph)%1;
     m.position.x=m.userData.baseX+Math.sin(f*0.05+m.userData.ph)*0.7+cyc*2.2;
     m.position.y=m.userData.baseY-cyc*5.5;}});
  abDyn.animals.forEach((a)=>{
    const trot=(a.mode==='dog'&&S.id==='crossing')||a.mode==='fox'||a.mode==='bear';
    a.legs.forEach((lg,i)=>{lg.rotation.z=trot?Math.sin(f*0.42+a.ph+(i%2)*Math.PI+(i>1?0.5:0))*0.5:Math.sin(f*0.06+a.ph+i)*0.04;});
    a.tail.rotation.z=Math.sin(f*(a.mode==='cat'?0.32:0.18)+a.ph)*(a.mode==='cat'?0.4:0.22);
    a.tail.rotation.y=Math.sin(f*0.23+a.ph)*0.18;
    a.head.rotation.z=Math.sin(f*0.14+a.ph)*0.09+(a.mode==='fox'?-0.12+Math.sin(f*0.3)*0.08:0);
    a.head.position.y=1.08+Math.sin(f*0.21+a.ph)*0.03;
    a.g.position.y=a.baseY+(trot?Math.abs(Math.sin(f*0.42+a.ph))*0.05:Math.sin(f*0.09+a.ph)*0.015);
    if(a.mode==='bear'&&S.id==='platform')a.g.position.x=a.baseX-u*1.7;
    if(a.mode==='fox'&&S.id==='trapsew')a.g.position.x=a.baseX+Math.sin(u*Math.PI*2)*0.55;
    if(a.mode==='cat'){a.g.rotation.y=Math.sin(f*0.1+a.ph)*0.14;
     if(S.id==='knight'||S.id==='nursing'){a.g.position.x=a.baseX+Math.sin(f*0.045)*1.25;a.g.rotation.y=Math.cos(f*0.045)>0?0:Math.PI;
      a.legs.forEach((lg,i)=>{lg.rotation.z=Math.sin(f*0.5+(i%2)*Math.PI)*0.45;});}}});
  abDyn.flames.forEach((fl)=>{const k=0.82+0.3*Math.sin(f*0.85+fl.userData.ph)*Math.sin(f*0.41+fl.userData.ph*2);
    fl.scale.set(k,1.15-k*0.25,k);fl.position.y=fl.userData.baseY+Math.sin(f*0.7+fl.userData.ph)*0.05;});
  abDyn.smokes.forEach((m)=>{const on=S.id===m.userData.shot;
    const cyc=((f/95)+m.userData.ph)%1;m.visible=on;
    if(on){m.position.x=m.userData.baseX+cyc*1.4*m.userData.sc;
     m.position.y=m.userData.baseY+cyc*2.1*m.userData.sc;
     const sc=(0.4+cyc*0.95)*m.userData.sc;m.scale.set(sc,sc*0.72,sc);
     m.material.opacity=0.5*(1-cyc*0.75);}});
  abDyn.flags.forEach((fl)=>{fl.rotation.y=Math.sin(f*0.16+(fl.userData.baseX||0))*0.28;
    fl.rotation.z=Math.sin(f*0.21+(fl.userData.baseX||0))*0.07;});
  abDyn.boats.forEach((bt)=>{bt.position.y=bt.userData.baseY+Math.sin(f*0.08+bt.userData.ph)*0.09;
    bt.rotation.z=Math.sin(f*0.065+bt.userData.ph)*0.016;
    bt.position.x=bt.userData.baseX+Math.sin(f*0.018+bt.userData.ph)*0.35;});
  abDyn.traps.forEach((tr)=>{const cyc=(f%105)/105;
    const open=cyc<0.72?1:Math.max(0,1-(cyc-0.72)/0.06);
    const reset=cyc>0.93?(cyc-0.93)/0.07:0;
    const ang=Math.max(open,reset)*0.85;
    tr.userData.jawL.rotation.z=ang;tr.userData.jawR.rotation.z=-ang;});
  abDyn.sleds.forEach((sl)=>{if(S.id==='crossing'){sl.position.x=sl.userData.baseX+smooth01(u)*3.4;
    sl.position.y=Math.sin(f*0.42)*0.03;}});
  abDyn.sways.forEach((m,i)=>{m.rotation.z=Math.sin(f*0.13+(m.userData.ph||i))*0.09;});
  // pump handles by shot/mode
  jsDyn.handles.forEach((h) => {
    const active = S.id === h.userData.shot, mode = h.userData.mode;
    h.visible = mode !== 'off';
    if (!active) { h.rotation.set(0, 0, mode === 'off' ? 0 : -0.1); h.position.set(h.userData.baseX, h.userData.baseY, 0); return; }
    if (mode === 'pump') {
      h.rotation.z = -0.12 + Math.sin(f * 0.3) * 0.26;
      h.position.set(h.userData.baseX, h.userData.baseY, 0);
    } else if (mode === 'remove') {
      const lift = smooth01(clamp01((u - 0.3) / 0.28));
      const carry = smooth01(clamp01((u - 0.45) / 0.55));
      h.rotation.z = -0.1 - lift * 1.05 + (u < 0.3 ? Math.sin(f * 0.8) * 0.05 : 0);
      h.position.set(h.userData.baseX + carry * 1.7, h.userData.baseY + lift * 0.55, carry * 0.5);
    } else if (mode === 'bolt') {
      const settle = smooth01(clamp01(u / 0.55));
      const test = u > 0.72 ? Math.sin((u - 0.72) / 0.28 * Math.PI * 2) * 0.2 : 0;
      h.rotation.z = -1.15 * (1 - settle) - 0.1 * settle + test;
      h.position.set(h.userData.baseX + (1 - settle) * 1.25, h.userData.baseY + (1 - settle) * 0.55, (1 - settle) * 0.45);
    } else { // still / drip
      h.rotation.z = -0.1 + Math.sin(f * 0.05) * 0.015;
      h.position.set(h.userData.baseX, h.userData.baseY, 0);
    }
  });
  jsDyn.streams.forEach((s) => {
    const on = S.id === s.userData.shot && (S.id === 'pumpintro' || S.id === 'rejected');
    s.visible = on;
    if (on) { const k = 0.75 + 0.25 * Math.max(0, Math.sin(f * 0.3 + 1.2)); s.scale.set(k, 1, k); s.material.opacity = 0.55 + 0.35 * k; }
  });
  jsDyn.drips.forEach((d) => {
    const on = S.id === d.userData.shot && S.id === 'suspect';
    d.visible = on;
    if (on) d.position.y = 1.52 - ((f % 42) / 42) * 0.85;
  });
  jsDyn.wrenches.forEach((w) => {
    const on = S.id === w.userData.shot;
    w.visible = on;
    if (on) { w.rotation.z = Math.sin(f * 0.55) * 0.38; w.position.y = w.userData.baseY + Math.sin(f * 0.55 + 0.7) * 0.07; }
  });
  jsDyn.pointers.forEach((ptr) => {
    if (S.id === ptr.userData.shot) ptr.rotation.z = Math.sin(f * 0.09) * 0.16;
  });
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


