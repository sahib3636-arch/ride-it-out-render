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






// ---- Ann Hodges world ----
const ahWall=texM(P.plaster(8,36),3,2,'#e6d2ac'),ahWall2=texM(P.plaster(18,30),3,2,'#d8c09a'),
 ahFloor=texM(P.planks(1),4,3,'#9a7448'),ahWood=toon({color:'#7a5230'}),ahWoodD=toon({color:'#54381e'}),
 ahCouch=toon({color:'#7a4a5a'}),ahCouch2=toon({color:'#8a5a6a'}),ahCream=toon({color:'#f0e4c4'}),
 ahRock=toon({color:'#4a423c'}),ahRockL=toon({color:'#6a6058'}),ahBrick=texM(P.brickWall(41),2,2,'#b8a090'),
 ahGrass=texM(P.grass(6),26,26,'#8aa860'),ahDirt=texM(P.dirt(7),8,18,'#c0a070'),
 ahHouse=texM(P.plaster(8,36),3,2,'#e8dcc0'),ahRoof=texM(P.roof(9),3,2,'#7a4a3a'),
 ahGlass=new THREE.MeshBasicMaterial({color:'#cfe4ea',transparent:true,opacity:0.18,fog:true,depthWrite:false,side:THREE.DoubleSide}),
 ahGlow=new THREE.MeshBasicMaterial({color:'#ffb060',transparent:true,opacity:.85,fog:false,depthWrite:false}),
 ahFire=new THREE.MeshBasicMaterial({color:'#ff8a30',transparent:true,opacity:.9,fog:false,depthWrite:false}),
 ahBruise=toon({color:'#7a4a8a'}),ahMoney=toon({color:'#7ab86a'}),ahPaper=toon({color:'#f4efe2'});
const smokesAll=[],motesAll2=[],curtainsAll=[],birdsAll=[],leavesAll=[],flamesAll=[],glowsAll=[];
const meteorite=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const m=add(new THREE.DodecahedronGeometry(.34,0),ahRock,0,0,0,g);m.scale.set(1.15,.85,.9);m.rotation.set(.5,.8,.3);
 for(const[px,py,pz,pr]of[[.16,.14,.24,.09],[-.18,.05,.26,.07],[.02,-.16,.25,.08],[-.08,.22,.18,.06]])
  add(new THREE.SphereGeometry(pr,9,7),ahRockL,px,py,pz,g,{cast:false});
 return g;};
const radio=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(1.05,1.65,.55,1),ahWood,0,.92,0,g);
 add(tbox(1.18,.12,.66,1),ahWoodD,0,1.8,0,g,{cast:false});
 add(tbox(1.18,.14,.66,1),ahWoodD,0,.07,0,g,{cast:false});
 for(const lx of[-.42,.42])add(tbox(.1,.18,.1,1),ahWoodD,lx,-.02,.18,g,{cast:false});
 // speaker grille: arched panel + vertical slats
 add(tbox(.78,.85,.06,1),toon({color:'#c8a878'}),0,1.28,.3,g,{cast:false});
 for(let i=0;i<6;i++)add(tbox(.055,.8,.04,1),ahWoodD,-.3+i*.12,1.28,.34,g,{cast:false});
 const arch=add(new THREE.CylinderGeometry(.39,.39,.05,20,1,false,0,Math.PI),toon({color:'#c8a878'}),0,1.7,.3,g,{cast:false});arch.rotation.x=Math.PI/2;arch.rotation.z=0;
 // glowing dial + knobs
 const dial=add(tbox(.62,.2,.05,1),ahGlow.clone(),0,.68,.31,g,{cast:false});dial.userData.ndSkip=true;glowsAll.push(dial);
 for(const kx of[-.28,0,.28]){const k=add(new THREE.CylinderGeometry(.075,.075,.07,14),ahWoodD,kx,.38,.32,g,{cast:false});k.rotation.x=Math.PI/2;}
 strut([.35,1.85,0],[1.05,2.9,-.15],.018,pgIron,g);
 add(new THREE.SphereGeometry(.045,8,6),pgIron,1.05,2.9,-.15,g,{cast:false});
 return g;};
const couch=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(3.3,.55,1.25,1),ahCouch,0,.42,0,g);
 add(tbox(3.3,1.05,.32,1),ahCouch2,0,1.05,-.52,g);
 for(const sd of[-1,1]){add(tbox(.42,.85,1.25,1),ahCouch,sd*1.62,.78,0,g);
  const arm=add(new THREE.CylinderGeometry(.21,.21,1.25,12),ahCouch2,sd*1.62,1.22,0,g,{cast:false});arm.rotation.x=Math.PI/2;}
 for(const cx of[-.82,.82])add(tbox(1.5,.22,1.05,1),ahCouch2,cx,.78,.05,g,{cast:false});
 for(const lx of[-1.45,1.45])for(const lz of[-.45,.45])add(tbox(.12,.18,.12,1),ahWoodD,lx,.09,lz,g,{cast:false});
 // cushions
 for(const[cx,col]of[[-1.15,'#c8a24a'],[1.18,'#5a7a6a']]){const c=add(tbox(.55,.55,.16,1),toon({color:col}),cx,1.05,-.3,g,{cast:false});c.rotation.z=cx<0?.18:-.15;}
 return g;};
const quilts=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 const cols=['#b85a6a','#e8dcc0','#5a7a9a','#c8a24a','#7a9a5a','#d88a5a'];
 for(let r=0;r<2;r++)for(let i=0;i<5;i++){
  const q=add(tbox(.52,.13,.62,1),toon({color:cols[(i+r*3)%6]}),-.55+i*.53,.98+r*.1,.12-r*.18,g,{cast:false});
  q.rotation.z=(i%2?.04:-.03);q.rotation.x=r?-.12:.05;}
 const drape=add(tbox(2.75,.4,.1,1),toon({color:'#a84a5a'}),.5,.6,.48,g,{cast:false});drape.rotation.x=.08;
 for(let i=0;i<5;i++)add(tbox(.5,.36,.04,1),toon({color:cols[(i+2)%6]}),-.55+i*.53,.6,.54,g,{cast:false});
 return g;};
const interior=(p,{hole=false,fire=true}={})=>{
 ground(p,15,16,ahFloor,0,0,DECK);
 add(tbox(15,6.6,.35,2),ahWall,0,DECK+3.3,-5.0,p);
 for(const sd of[-1,1])add(tbox(.35,6.6,15,2),ahWall2,sd*6.4,DECK+3.3,.3,p);
 add(tbox(15,.3,16,2),ahCream,0,DECK+6.45,.2,p,{cast:false});
 for(const bx of[-4,4])add(tbox(.32,.38,15,1),ahWoodD,bx,DECK+6.12,.2,p,{cast:false});
 if(hole){const h=add(new THREE.CylinderGeometry(.85,.85,.08,18),pgDark,.7,DECK+6.28,-.6,p,{cast:false});h.userData.ndSkip=true;
  for(let i=0;i<7;i++){const a=i/7*Math.PI*2,pl=add(tbox(.85,.07,.22,1),ahWood,.7+Math.cos(a)*.95,DECK+6.18-Math.abs(Math.sin(a))*.12,-.6+Math.sin(a)*.8,p,{cast:false});
   pl.rotation.set(Math.sin(a)*.5,a,Math.cos(a)*.45);}}
 const rug=add(new THREE.PlaneGeometry(7.5,4.6),texM(P.rugPattern(40),2,1),0,DECK+.03,1.7,p,{cast:false});rug.rotation.x=-Math.PI/2;
 // window left-back with curtains
 add(tbox(2.3,3.2,.12,1),ahWoodD,-3.7,DECK+3.6,-4.8,p,{cast:false});
 const win=add(tbox(2.0,2.9,.06,1),pgWinDay,-3.7,DECK+3.6,-4.72,p,{cast:false});win.userData.ndSkip=true;
 add(tbox(.09,2.9,.05,1),ahWoodD,-3.7,DECK+3.6,-4.66,p,{cast:false});
 add(tbox(2.0,.09,.05,1),ahWoodD,-3.7,DECK+3.6,-4.66,p,{cast:false});
 for(const sd of[-1,1]){const cur=new THREE.Group();cur.position.set(-3.7+sd*1.28,DECK+5.25,-4.6);p.add(cur);
  add(tbox(.58,3.3,.09,1),toon({color:'#8a5a6a'}),0,-1.65,0,cur,{cast:false});
  add(tbox(.58,.35,.1,1),toon({color:'#c8a24a'}),0,-.2,0,cur,{cast:false});
  cur.userData.phase=sd;curtainsAll.push(cur);}
 // fireplace + chimney breast right-back
 add(tbox(2.2,6.3,.7,2),ahBrick,3.9,DECK+3.15,-4.65,p);
 add(tbox(1.25,1.35,.18,1),pgDark,3.9,DECK+.75,-4.25,p,{cast:false});
 add(tbox(2.5,.18,.95,1),ahWoodD,3.9,DECK+1.62,-4.55,p,{cast:false});
 for(let i=0;i<3;i++){const log=add(new THREE.CylinderGeometry(.09,.09,.85,8),ahWoodD,3.9,DECK+.22+i*.13,-4.18,p,{cast:false});log.rotation.z=Math.PI/2;log.rotation.y=i*.3-.3;}
 if(fire)for(let i=0;i<4;i++){const fl=add(new THREE.ConeGeometry(.17-i*.02,.62,9),ahFire.clone(),3.68+i*.15,DECK+.55,-4.15,p,{cast:false});
  fl.userData.ndSkip=true;fl.userData.phase=i*1.4;flamesAll.push(fl);}
 // mantel clock (no numerals), vase, framed pictures
 add(tbox(.62,.5,.14,1),ahWoodD,3.35,DECK+2.0,-4.5,p,{cast:false});
 const face=add(new THREE.CylinderGeometry(.19,.19,.05,20),ahCream,3.35,DECK+2.02,-4.4,p,{cast:false});face.rotation.x=Math.PI/2;
 strut([3.35,DECK+2.02,-4.36],[3.35,DECK+2.16,-4.36],.018,pgDark,p);
 strut([3.35,DECK+2.02,-4.36],[3.46,DECK+1.97,-4.36],.018,pgDark,p);
 add(new THREE.CylinderGeometry(.13,.19,.45,10),toon({color:'#5a7a8a'}),4.55,DECK+1.95,-4.55,p,{cast:false});
 for(let i=0;i<4;i++)add(new THREE.SphereGeometry(.09,8,6),toon({color:'#e8a8b8'}),4.42+i*.09,DECK+2.28+(i%2)*.1,-4.55,p,{cast:false});
 for(const[px,py,col]of[[.1,4.15,'#7a9ab8'],[1.75,3.9,'#a8b87a']]){
  add(tbox(1.25,1.55,.1,1),frameGoldMat,px,DECK+py,-4.8,p,{cast:false});
  add(tbox(1.05,1.35,.05,1),toon({color:col}),px,DECK+py,-4.73,p,{cast:false});
  const sun2=add(new THREE.SphereGeometry(.2,12,9),toon({color:'#f2d24a'}),px+.25,DECK+py+.35,-4.68,p,{cast:false});sun2.scale.z=.25;
  const hill2=add(new THREE.SphereGeometry(.48,12,9),toon({color:'#5a8a4a'}),px-.15,DECK+py-.5,-4.68,p,{cast:false});hill2.scale.set(1.05,.34,.25);}
 // door back-left, bookshelf right wall, plant, side table + lamp
 add(tbox(1.05,2.5,.12,1),ahWoodD,-5.6,DECK+1.25,-4.8,p,{cast:false});
 add(new THREE.SphereGeometry(.06,8,6),brassMat,-5.25,DECK+1.25,-4.7,p,{cast:false});
 const shelf=new THREE.Group();shelf.position.set(5.9,DECK,-1.6);shelf.rotation.y=-.35;p.add(shelf);
 add(tbox(1.5,2.6,.4,1),ahWoodD,0,1.3,0,shelf);
 const bookCols=['#b84a4a','#4a6ab8','#5a9a5a','#c8a24a','#8a5aa8','#d87a4a'];
 for(let sh=0;sh<3;sh++){add(tbox(1.34,.07,.44,1),ahWood,0,.55+sh*.75,.02,shelf,{cast:false});
  for(let i=0;i<7;i++)add(tbox(.13,.52,.3,1),toon({color:bookCols[(i+sh*2)%6]}),-.55+i*.18,.85+sh*.75,.05,shelf,{cast:false});}
 add(new THREE.CylinderGeometry(.3,.24,.5,12),toon({color:'#a85a3a'}),-5.5,DECK+.25,1.8,p,{cast:false});
 for(let i=0;i<6;i++){const lf=add(new THREE.ConeGeometry(.13,.85,7),leafMat,-5.5+Math.sin(i*2.1)*.24,DECK+.85,1.8+Math.cos(i*2.1)*.24,p,{cast:false});
  lf.rotation.set(Math.cos(i)*.45,0,Math.sin(i)*.45);}
 add(tbox(1.0,.1,.8,1),ahWood,3.15,DECK+.78,1.35,p);
 for(const lx of[-.4,.4])for(const lz of[-.3,.3])add(tbox(.09,.78,.09,1),ahWoodD,3.15+lx,DECK+.39,1.35+lz,p,{cast:false});
 add(new THREE.CylinderGeometry(.05,.09,.62,9),brassMat,3.15,DECK+1.14,1.35,p,{cast:false});
 const shade=add(new THREE.CylinderGeometry(.26,.38,.45,14,1,true),toon({color:'#e8c88a'}),3.15,DECK+1.62,1.35,p,{cast:false});
 const bulb=add(new THREE.SphereGeometry(.13,10,8),ahGlow.clone(),3.15,DECK+1.55,1.35,p,{cast:false});bulb.userData.ndSkip=true;glowsAll.push(bulb);
 // pendant lamp (swings gently)
 const pend=new THREE.Group();pend.position.set(0,DECK+6.3,-1.4);p.add(pend);
 add(new THREE.CylinderGeometry(.03,.03,1.0,7),pgIron,0,-.5,0,pend,{cast:false});
 add(new THREE.CylinderGeometry(.18,.42,.4,14,1,true),toon({color:'#5a7a6a'}),0,-1.15,0,pend,{cast:false});
 const pb=add(new THREE.SphereGeometry(.12,10,8),ahGlow.clone(),0,-1.28,0,pend,{cast:false});pb.userData.ndSkip=true;glowsAll.push(pb);
 curtainsAll.push(pend);pend.userData.phase=3;
 for(let i=0;i<10;i++){const m=add(new THREE.SphereGeometry(.035,6,5),
  new THREE.MeshBasicMaterial({color:'#ffe8c0',transparent:true,opacity:.55,fog:false}),
  -3+i*.65,DECK+2.0+(i%3)*.8,-1.5+(i%4)*.9,p,{cast:false});
  m.userData.ndSkip=true;m.userData.phase=i*1.7;motesAll2.push(m);}
 return p;};
const exterior=(p,{hole=false}={})=>{
 ground(p,90,70,ahGrass,0,-18,DECK);
 ground(p,3.2,26,ahDirt,0,2,DECK+.02);
 hill(p,-16,-30,15,8,pgHill);hill(p,4,-33,17,9.5,pgHillF);hill(p,18,-29,13,7,pgHill);
 // house with porch
 const h=new THREE.Group();h.position.set(0,DECK,-3.6);p.add(h);
 add(tbox(7.4,3.5,3.6,2),ahHouse,0,1.75,0,h);
 gableRoof(7.9,1.9,4.1,ahRoof,0,3.5,0,h,ahHouse);
 add(tbox(.62,1.7,.62,1),ahBrick,2.55,4.9,-.4,h,{cast:false});
 add(tbox(.78,.18,.78,1),pgRockD,2.55,5.8,-.4,h,{cast:false});
 if(hole){const hd=add(new THREE.CylinderGeometry(.8,.8,.09,18),pgDark,-.9,4.62,1.05,h,{cast:false});
  hd.rotation.x=.42;hd.userData.ndSkip=true;
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2,pl=add(tbox(.8,.07,.2,1),ahWood,-.9+Math.cos(a)*.9,4.55+Math.sin(a)*.22,1.15+Math.sin(a)*.55,h,{cast:false});
   pl.rotation.set(.4+Math.sin(a)*.4,a,Math.cos(a)*.5);}}
 // porch: deck, posts, roof, steps, rail
 add(tbox(7.6,.22,2.0,2),pgWood,0,.18,2.75,h);
 for(const px of[-3.5,-1.2,1.2,3.5])add(tbox(.16,2.55,.16,1),ahWoodD,px,1.5,3.62,h,{cast:false});
 const proof=add(tbox(7.9,.14,2.3,1),ahRoof,0,2.86,2.8,h);proof.rotation.x=.14;
 for(const sd of[-1,1]){add(tbox(2.1,.08,.08,1),ahWoodD,sd*2.35,.95,3.62,h,{cast:false});
  for(let i=0;i<5;i++)add(tbox(.06,.62,.06,1),ahWoodD,sd*(1.45+i*.45),.62,3.62,h,{cast:false});}
 for(let i=0;i<3;i++)add(tbox(1.7,.14,.42,1),pgWood,0,.3-i*.13,3.95+i*.4,h,{cast:false});
 // door + windows with shutters/curtains
 add(tbox(1.05,2.35,.12,1),toon({color:'#5a6a7a'}),0,1.42,1.86,h);
 add(tbox(.62,.72,.06,1),pgWinDay,0,1.95,1.94,h,{cast:false}).userData.ndSkip=true;
 add(new THREE.SphereGeometry(.06,8,6),brassMat,.38,1.35,1.96,h,{cast:false});
 for(const wx of[-2.45,2.45]){add(tbox(1.25,1.45,.1,1),ahWoodD,wx,1.95,1.84,h,{cast:false});
  const win=add(tbox(1.05,1.25,.06,1),pgWinDay,wx,1.95,1.9,h,{cast:false});win.userData.ndSkip=true;
  add(tbox(.07,1.25,.05,1),ahWoodD,wx,1.95,1.95,h,{cast:false});
  add(tbox(1.05,.07,.05,1),ahWoodD,wx,1.95,1.95,h,{cast:false});
  for(const sd of[-1,1])add(tbox(.34,1.45,.07,1),toon({color:'#5a7a5a'}),wx+sd*.82,1.95,1.86,h,{cast:false});
  add(tbox(1.35,.16,.3,1),ahWood,wx,1.12,1.95,h,{cast:false});
  for(let i=0;i<4;i++)add(new THREE.SphereGeometry(.09,8,6),toon({color:i%2?'#e86a8a':'#f2d24a'}),wx-.45+i*.3,1.28,2.0,h,{cast:false});}
 const gw=add(new THREE.CylinderGeometry(.36,.36,.08,18),pgWinDay,0,4.25,2.08,h,{cast:false});gw.rotation.x=Math.PI/2;gw.userData.ndSkip=true;
 // porch chair, plant pots, hanging plant
 add(tbox(.72,.1,.65,1),ahWood,-2.9,.72,2.9,h,{cast:false});
 add(tbox(.72,.95,.1,1),ahWood,-2.9,1.2,2.6,h,{cast:false});
 for(const lx of[-.3,.3])for(const lz of[-.25,.25])add(tbox(.08,.72,.08,1),ahWoodD,-2.9+lx,.36,2.9+lz,h,{cast:false});
 for(const px of[-3.3,3.3]){add(new THREE.CylinderGeometry(.26,.2,.42,11),toon({color:'#a85a3a'}),px,.5,3.35,h,{cast:false});
  for(let i=0;i<5;i++)add(new THREE.SphereGeometry(.15,9,7),leafMat,px+Math.sin(i*2.4)*.17,.82+(i%2)*.1,3.35+Math.cos(i*2.4)*.17,h,{cast:false});}
 // trees, bushes, fence, mailbox, power pole, car
 leafy(p,-6.3,-4.5,1.25);leafy(p,6.6,-5.2,1.1);pine(p,-8.6,-8,1.35);pine(p,8.9,-8.5,1.2);leafy(p,-5.2,-10,1.0);
 for(const[bx,bz,br]of[[-4.4,-.6,.62],[4.5,-.7,.58],[-3.9,2.2,.48],[4.1,2.4,.52],[-6.8,.8,.7],[7.0,.6,.66]]){
  const b=add(new THREE.SphereGeometry(br,12,9),leafMat,bx,DECK+br*.72,bz,p,{cast:false});b.scale.y=.78;
  for(let i=0;i<4;i++)add(new THREE.SphereGeometry(.07,7,6),toon({color:'#e86a8a'}),bx+Math.sin(i*2.7)*br*.7,DECK+br*.95,bz+br*.55,p,{cast:false});}
 fence(p,-5.6,3.4,5.5,.25);fence(p,5.7,3.4,5.5,-.25);
 add(tbox(.12,1.05,.12,1),ahWoodD,-2.35,DECK+.52,5.6,p,{cast:false});
 add(tbox(.72,.42,.45,1),toon({color:'#4a6a8a'}),-2.35,DECK+1.22,5.6,p,{cast:false});
 const mbTop=add(new THREE.CylinderGeometry(.23,.23,.72,12,1,false,0,Math.PI),toon({color:'#5a7a9a'}),-2.35,DECK+1.43,5.6,p,{cast:false});
 mbTop.rotation.z=Math.PI/2;mbTop.rotation.y=Math.PI/2;
 add(tbox(.05,.34,.05,1),pgRed,-1.95,DECK+1.35,5.82,p,{cast:false});
 add(tbox(.2,.13,.04,1),pgRed,-1.86,DECK+1.5,5.82,p,{cast:false});
 add(new THREE.CylinderGeometry(.11,.15,6.4,9),ahWoodD,6.9,DECK+3.2,1.2,p,{cast:false});
 add(tbox(1.7,.12,.12,1),ahWoodD,6.9,DECK+5.85,1.2,p,{cast:false});
 strut([6.15,DECK+5.85,1.2],[2.6,DECK+5.1,-2.2],.02,pgDark,p);
 strut([7.65,DECK+5.85,1.2],[10.5,DECK+5.6,-3],.02,pgDark,p);
 // 1950s car right
 const car=new THREE.Group();car.position.set(5.15,DECK,4.9);car.rotation.y=-.32;p.add(car);
 const carBody=add(new THREE.SphereGeometry(1,16,12),toon({color:'#4a7a8a'}),0,.62,0,car);carBody.scale.set(1.85,.52,.78);
 add(tbox(1.75,.62,1.28,1),toon({color:'#5a8a9a'}),-.12,1.12,0,car);
 for(const wx of[-.62,.38]){const win=add(tbox(.78,.46,.05,1),pgWinDay,wx,1.16,.66,car,{cast:false});win.userData.ndSkip=true;}
 for(const[wx,wz]of[[-1.2,.72],[1.2,.72],[-1.2,-.72],[1.2,-.72]]){
  const wh=add(new THREE.CylinderGeometry(.36,.36,.2,18),pgDark,wx,.36,wz,car,{cast:false});wh.rotation.x=Math.PI/2;
  const hub=add(new THREE.CylinderGeometry(.16,.16,.22,14),toon({color:'#d8d8d0'}),wx,.36,wz,car,{cast:false});hub.rotation.x=Math.PI/2;}
 for(const sd of[-1,1])add(new THREE.SphereGeometry(.11,10,8),pgWin,1.82,.72,sd*.42,car,{cast:false}).userData.ndSkip=true;
 add(tbox(.14,.16,1.15,1),toon({color:'#c8ccd2'}),1.9,.42,0,car,{cast:false});
 flowers(p,16,5.2);tufts(p,22,6.5,3);
 for(const[bx,by,bz,bs]of[[-4.2,7.6,-9,.85],[3.8,8.3,-11,.7],[.5,9.0,-14,.6]]){
  const bd=bird(p,bx,DECK+by,bz,bs);bd.userData={x0:bx,y0:DECK+by,phase:bx};birdsAll.push(bd);}
 const smoke=makeSmoke(p,[[2.55,DECK+6.15,-4.0,1.0],[2.3,DECK+6.9,-4.0,1.35],[2.0,DECK+7.7,-4.0,1.7]]);
 smokesAll.push(smoke);
 return h;};
const tableSet=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(2.7,.14,1.35,1),ahWood,0,.98,0,g);
 add(tbox(2.85,.08,1.5,1),ahWoodD,0,1.08,0,g,{cast:false});
 for(const lx of[-1.2,1.2])for(const lz of[-.52,.52])add(tbox(.12,.98,.12,1),ahWoodD,lx,.49,lz,g,{cast:false});
 for(const[cx,ry]of[[-1.75,.5],[1.75,-.5],[0,0]]){
  const ch=new THREE.Group();ch.position.set(cx,0,ry?0:-1.05);ch.rotation.y=ry;g.add(ch);
  add(tbox(.68,.1,.62,1),ahWood,0,.62,0,ch,{cast:false});
  add(tbox(.68,.95,.09,1),ahWood,0,1.12,-.28,ch,{cast:false});
  for(const lx of[-.28,.28])for(const lz of[-.24,.24])add(tbox(.08,.62,.08,1),ahWoodD,lx,.31,lz,ch,{cast:false});}
 return g;};

// S1 nap
const gNap=grp(0,0);let quilt1;
{interior(gNap);couch(gNap,-.35,-.05);quilt1=quilts(gNap,-.35,.35);radio(gNap,1.92,.65);
 add(tbox(.85,.5,.6,1),ahWood,2.15,DECK+.25,1.15,gNap,{cast:false});
 add(tbox(.7,.12,.5,1),toon({color:'#8a4a5a'}),2.15,DECK+.56,1.15,gNap,{cast:false});}
// S2 fireball exterior
const gFire=grp(60,0);let fireball2,trail2,debris2=[];
{exterior(gFire,{hole:true});
 for(const px of[-.85,.85])add(tbox(.12,1.5,.12,1),ahWoodD,px,DECK+.45,5.15,gFire,{cast:false});
 wallSign('30 NOV 1954',2.1,.56,0,DECK+1.32,5.25,gFire);
 fireball2=new THREE.Group();gFire.add(fireball2);
 const core=add(new THREE.SphereGeometry(.42,16,12),new THREE.MeshBasicMaterial({color:'#fff2c8',fog:false}),0,0,0,fireball2,{cast:false});core.userData.ndSkip=true;
 const mid=add(new THREE.SphereGeometry(.62,16,12),new THREE.MeshBasicMaterial({color:'#ff9a30',transparent:true,opacity:.75,fog:false,depthWrite:false}),0,0,0,fireball2,{cast:false});mid.userData.ndSkip=true;
 const rockCore=add(new THREE.DodecahedronGeometry(.3,0),ahRock,0,0,.18,fireball2,{cast:false});rockCore.rotation.set(.5,.8,.3);
 trail2=new THREE.Group();gFire.add(trail2);
 for(let i=0;i<9;i++){const t=add(new THREE.SphereGeometry(.5-i*.035,12,9),
  new THREE.MeshBasicMaterial({color:i<3?'#ff8a30':'#c8b8a8',transparent:true,opacity:.62-i*.055,fog:false,depthWrite:false}),
  0,0,0,trail2,{cast:false});t.userData.ndSkip=true;t.userData.i=i;}
 for(let i=0;i<12;i++){const d=add(new THREE.DodecahedronGeometry(.09+(i%3)*.045,0),i%2?ahWood:ahRockL,0,0,0,gFire,{cast:false});
  d.userData={a:i/12*Math.PI*2,sp:.7+(i%4)*.28};debris2.push(d);}
 const dust=makeSmoke(gFire,[[-.9,DECK+5.3,-2.4,1.3],[-.5,DECK+6.0,-2.4,1.7]]);smokesAll.push(dust);}
// S3 chimney thought
const gChim=grp(120,0);let dust3=[];
{interior(gChim,{hole:true});couch(gChim,-.2,-1.5);radio(gChim,-3.15,-.7);
 const dust=makeSmoke(gChim,[[.2,DECK+4.6,-1.2,1.7],[1.1,DECK+3.9,-.7,1.4],[-.7,DECK+4.0,-.8,1.3],[.6,DECK+3.2,-.2,1.1]]);
 smokesAll.push(dust);
 for(let i=0;i<16;i++){const d=add(new THREE.SphereGeometry(.045+(i%3)*.02,7,6),
  new THREE.MeshBasicMaterial({color:'#e8dcc4',transparent:true,opacity:.8,fog:false}),
  -.8+((i*37)%100)/100*2.6,DECK+5.4,-1+((i*53)%100)/100*1.4,gChim,{cast:false});
  d.userData.ndSkip=true;d.userData={x0:d.position.x,z0:d.position.z,phase:(i*.17)%1};dust3.push(d);}
 for(let i=0;i<6;i++){const pl=add(tbox(.75,.08,.24,1),ahWood,-1.2+i*.48,DECK+.08,.9+(i%3)*.55,gChim,{cast:false});pl.rotation.y=i*.65;}}
// S4 bounce
const gBounce=grp(180,0);let rock4,quilt4;
{interior(gBounce,{hole:true});couch(gBounce,-.35,-.05);quilt4=quilts(gBounce,-.35,.35);radio(gBounce,1.92,.65);
 rock4=meteorite(gBounce,1.92,DECK+2.1,.65,1.05);
 const dust=makeSmoke(gBounce,[[.5,DECK+4.8,-1.0,1.4],[1.2,DECK+4.0,-.5,1.1]]);smokesAll.push(dust);}
// S5 bruise stand/walk
const gBruise=grp(0,60);let bruise5;
{interior(gBruise,{hole:true});couch(gBruise,-.6,-2.1);quilts(gBruise,-.6,-1.7);radio(gBruise,-3.6,-.9);
 meteorite(gBruise,2.5,DECK+.32,1.55,.95);
 bruise5=add(new THREE.SphereGeometry(.17,14,10),ahBruise,0,0,0,gBruise,{cast:false});
 bruise5.scale.set(.8,1.15,.25);bruise5.userData.ndSkip=true;
 const bruiseIn=add(new THREE.SphereGeometry(.12,12,9),toon({color:'#9a6aaa'}),0,.04,.05,bruise5,{cast:false});
 bruiseIn.scale.set(.8,1.2,.3);}
// S6 crowds
const gCrowds=grp(60,60);
{exterior(gCrowds,{hole:true});
 // porch bunting (animated via curtainsAll rotation)
 for(let i=0;i<7;i++){const bt=new THREE.Group();bt.position.set(-3+i,DECK+2.72,-.75);gCrowds.add(bt);
  const tri=new THREE.Shape();tri.moveTo(-.3,0);tri.lineTo(.3,0);tri.lineTo(0,-.55);tri.closePath();
  const m=new THREE.Mesh(new THREE.ShapeGeometry(tri),toon({color:['#b84a4a','#f2d24a','#4a7ab8','#5a9a5a'][i%4]}));
  m.castShadow=false;bt.add(m);bt.userData.phase=i*.7;curtainsAll.push(bt);}
 meteorite(gCrowds,-1.9,DECK+.62,-.55,.9);
 add(tbox(.8,.62,.7,1),ahWood,-1.9,DECK+.31,-.55,gCrowds,{cast:false});}
// S7 landlady claims
const gLand=grp(120,60);
{exterior(gLand,{hole:true});
 add(tbox(1.05,.78,.85,1),ahWood,-.55,DECK+.39,.95,gLand);
 meteorite(gLand,-.55,DECK+1.08,.95,1.05);
 add(tbox(.72,.06,.52,1),ahPaper,.25,DECK+.82,1.15,gLand,{cast:false}).rotation.y=.3;
 crate(gLand,3.3,DECK,2.6,.85,.25);barrel(gLand,-3.5,2.4,.9);}
// S8 settle $500
const gSettle=grp(180,60);let money8;
{interior(gSettle);couch(gSettle,-.4,-2.6);radio(gSettle,-3.7,-1.1);
 const tbl=tableSet(gSettle,0,1.05);
 meteorite(gSettle,1.05,DECK+1.38,1.0,.8);
 for(const[px,pz,ry]of[[-.75,1.25,.25],[.15,.82,-.18],[.72,1.38,.4]]){
  const pp=add(tbox(.68,.035,.5,1),ahPaper,px,DECK+1.16,pz,gSettle,{cast:false});pp.rotation.y=ry;
  for(let i=0;i<3;i++)add(tbox(.5,.012,.045,1),toon({color:'#8a8a92'}),px,DECK+1.19,pz-.13+i*.13,gSettle,{cast:false}).rotation.y=ry;}
 money8=new THREE.Group();money8.position.set(-.15,DECK+1.18,1.28);gSettle.add(money8);
 for(let i=0;i<5;i++){const bill=add(tbox(.72,.045,.36,1),i%2?ahMoney:toon({color:'#9ac88a'}),0,i*.05,0,money8,{cast:false});bill.rotation.y=(i-2)*.07;}
 add(tbox(.16,.3,.4,1),toon({color:'#c8a24a'}),0,.1,0,money8,{cast:false});
 wallSign('$500',1.0,.42,.35,DECK+1.52,1.86,gSettle);}
// S9 alone porch
const gAlone=grp(0,120);let leaves9=[];
{exterior(gAlone,{hole:true});
 add(tbox(1.0,.74,.82,1),ahWood,.78,DECK+.37,.55,gAlone);
 meteorite(gAlone,.78,DECK+1.04,.55,1.05);
 const chair=new THREE.Group();chair.position.set(-2.35,DECK,1.5);chair.rotation.y=.45;gAlone.add(chair);
 add(tbox(.72,.1,.65,1),ahWood,0,.62,0,chair,{cast:false});
 add(tbox(.72,.95,.1,1),ahWood,0,1.1,-.28,chair,{cast:false});
 for(const lx of[-.3,.3])for(const lz of[-.25,.25])add(tbox(.08,.62,.08,1),ahWoodD,lx,.31,lz,chair,{cast:false});
 for(let i=0;i<14;i++){const lf=add(new THREE.ConeGeometry(.11,.3,6),toon({color:['#c87a3a','#d8a84a','#a85a3a'][i%3]}),
  -4+((i*41)%100)/100*8,DECK+.25,2.5+((i*29)%100)/100*3,gAlone,{cast:false});
  lf.rotation.set(i,i*1.3,0);lf.userData={x0:lf.position.x,z0:lf.position.z,phase:i*.63};leaves9.push(lf);}}
// S10 museum
const gMuseum=grp(60,120);let spark10=[];
{ground(gMuseum,15,16,pgMarble,0,0,DECK);
 add(tbox(15,6.6,.35,2),texM(P.plaster(18,30),3,2,'#cbb894'),0,DECK+3.3,-5.0,gMuseum);
 for(const sd of[-1,1])add(tbox(.35,6.6,15,2),ahWall2,sd*6.4,DECK+3.3,.3,gMuseum);
 add(tbox(15,.3,16,2),ahCream,0,DECK+6.45,.2,gMuseum,{cast:false});
 for(const bx of[-4,4])add(tbox(.32,.38,15,1),ahWoodD,bx,DECK+6.12,.2,gMuseum,{cast:false});
 const rug=add(new THREE.PlaneGeometry(6.5,4.2),texM(P.rugPattern(40),2,1),0,DECK+.03,1.2,gMuseum,{cast:false});rug.rotation.x=-Math.PI/2;
 for(const sd of[-1,1]){add(new THREE.CylinderGeometry(.36,.42,5.7,16),pgMarble,sd*4.6,DECK+2.85,-2.7,gMuseum);
  add(tbox(1.0,.36,1.0,1),pgMarble,sd*4.6,DECK+5.85,-2.7,gMuseum,{cast:false});
  add(tbox(1.0,.36,1.0,1),pgMarble,sd*4.6,DECK+.18,-2.7,gMuseum,{cast:false});
  add(tbox(1.05,3.5,.09,1),curtainMat,sd*5.3,DECK+3.7,-4.78,gMuseum,{cast:false});
  add(tbox(1.05,.42,.1,1),goldMat,sd*5.3,DECK+5.55,-4.76,gMuseum,{cast:false});}
 for(const[px,col]of[[-2.9,'#7a9ab8'],[2.9,'#a8b87a']]){
  add(tbox(1.7,2.2,.1,1),frameGoldMat,px,DECK+3.95,-4.8,gMuseum,{cast:false});
  add(tbox(1.45,1.95,.05,1),toon({color:col}),px,DECK+3.95,-4.73,gMuseum,{cast:false});
  const orb=add(new THREE.SphereGeometry(.34,14,10),toon({color:'#e8e0cc'}),px,DECK+4.25,-4.66,gMuseum,{cast:false});orb.scale.z=.28;
  const arc=add(new THREE.TorusGeometry(.58,.045,8,28),goldMat,px,DECK+4.25,-4.64,gMuseum,{cast:false});arc.rotation.x=.5;arc.scale.y=.55;}
 // side pedestals with other exhibits (vase, fossil shell)
 for(const sd of[-1,1]){add(tbox(.95,1.25,.95,1),pgMarble,sd*3.55,DECK+.62,.7,gMuseum);
  add(tbox(1.1,.14,1.1,1),ahWoodD,sd*3.55,DECK+1.32,.7,gMuseum,{cast:false});}
 add(new THREE.CylinderGeometry(.22,.34,.72,14),toon({color:'#7a4a6a'}),-3.55,DECK+1.75,.7,gMuseum,{cast:false});
 const shell=add(new THREE.SphereGeometry(.36,16,12),toon({color:'#e8d8b8'}),3.55,DECK+1.68,.7,gMuseum,{cast:false});shell.scale.set(1,.72,.55);
 for(let i=0;i<4;i++){const rib=add(new THREE.TorusGeometry(.3-i*.045,.028,7,22),toon({color:'#c8b090'}),3.55,DECK+1.68,.92,gMuseum,{cast:false});rib.scale.y=.72;}
 // central pedestal + glass case + meteorite + label
 add(tbox(1.55,1.45,1.25,1),pgMarble,0,DECK+.72,.35,gMuseum);
 add(tbox(1.75,.16,1.45,1),ahWoodD,0,DECK+1.52,.35,gMuseum,{cast:false});
 add(tbox(1.35,.18,1.05,1),curtainMat,0,DECK+1.68,.35,gMuseum,{cast:false});
 meteorite(gMuseum,0,DECK+2.08,.35,1.25);
 const glass=add(tbox(1.5,1.25,1.2,1),ahGlass,0,DECK+2.22,.35,gMuseum,{cast:false});glass.userData.ndSkip=true;
 for(const ex of[-.75,.75])for(const ez of[-.25,.95])add(tbox(.06,1.25,.06,1),brassMat,ex,DECK+2.22,ez,gMuseum,{cast:false});
 add(tbox(1.56,.07,1.26,1),brassMat,0,DECK+2.87,.35,gMuseum,{cast:false});
 wallSign('ANN HODGES',1.65,.5,0,DECK+1.02,1.02,gMuseum);
 // bench, rope barrier, spotlights
 add(tbox(2.6,.14,.75,1),ahWood,0,DECK+.62,3.35,gMuseum);
 for(const lx of[-1.1,1.1])add(tbox(.12,.62,.6,1),ahWoodD,lx,DECK+.31,3.35,gMuseum,{cast:false});
 for(const px of[-2.1,2.1]){add(new THREE.CylinderGeometry(.05,.07,1.0,10),brassMat,px,DECK+.5,2.15,gMuseum,{cast:false});
  add(new THREE.SphereGeometry(.1,10,8),goldMat,px,DECK+1.05,2.15,gMuseum,{cast:false});}
 strut([-2.1,DECK+1.0,2.15],[0,DECK+.78,2.3],.035,curtainMat,gMuseum);
 strut([0,DECK+.78,2.3],[2.1,DECK+1.0,2.15],.035,curtainMat,gMuseum);
 for(const sx of[-1.6,0,1.6]){add(new THREE.CylinderGeometry(.09,.14,.34,11),pgIron,sx,DECK+5.85,-.4,gMuseum,{cast:false}).rotation.x=.7;
  const beam=add(new THREE.ConeGeometry(.85,3.4,18,1,true),
   new THREE.MeshBasicMaterial({color:'#ffe8b8',transparent:true,opacity:.13,fog:false,depthWrite:false,side:THREE.DoubleSide}),
   sx*.55,DECK+4.15,0,gMuseum,{cast:false});beam.userData.ndSkip=true;beam.rotation.z=sx*.14;}
 for(let i=0;i<9;i++){const sp=add(new THREE.SphereGeometry(.05,7,6),
  new THREE.MeshBasicMaterial({color:'#ffe89a',transparent:true,opacity:.7,fog:false}),0,0,0,gMuseum,{cast:false});
  sp.userData.ndSkip=true;sp.userData.phase=i*.7;spark10.push(sp);}
 for(let i=0;i<10;i++){const m=add(new THREE.SphereGeometry(.035,6,5),
  new THREE.MeshBasicMaterial({color:'#ffe8c0',transparent:true,opacity:.55,fog:false}),
  -3+i*.65,DECK+2.4+(i%3)*.8,-1+(i%4)*.8,gMuseum,{cast:false});
  m.userData.ndSkip=true;m.userData.phase=i*1.7;motesAll2.push(m);}}
const pgGroups={nap:gNap,fireball:gFire,chimney:gChim,bounce:gBounce,bruise:gBruise,crowds:gCrowds,landlady:gLand,settle:gSettle,alone:gAlone,museum:gMuseum};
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
  const u = S.u;
  for (const [id, g] of Object.entries(pgGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  for (const c of curtainsAll) { c.rotation.z = Math.sin(f * .07 + c.userData.phase) * .035; c.rotation.x = Math.cos(f * .055 + c.userData.phase) * .02; }
  for (const fl of flamesAll) { const s = 1 + Math.sin(f * .55 + fl.userData.phase) * .22; fl.scale.set(1, s, 1); fl.material.opacity = .78 + Math.sin(f * .7 + fl.userData.phase) * .16; }
  for (const gl of glowsAll) gl.material.opacity = .72 + Math.sin(f * .23 + gl.position.x) * .18;
  for (const bd of birdsAll) {
    bd.position.x = bd.userData.x0 + Math.sin(f * .022 + bd.userData.phase) * 1.7;
    bd.position.y = bd.userData.y0 + Math.sin(f * .09 + bd.userData.phase) * .32;
    bd.children.forEach(w => { if (w.userData.side) w.rotation.z = w.userData.side * (.45 + Math.sin(f * .42 + bd.userData.phase) * .4); });
  }
  const puff = (list, op, sc = 1) => list.forEach((m, i) => {
    m.children.forEach(c => c.material.opacity = op);
    const cyc = ((f * 0.012 + i * 0.37) % 1 + 1) % 1;
    m.scale.setScalar(m.userData.baseScale * sc * (0.8 + cyc * 0.55)); });
  for (const sm of smokesAll) puff(sm, .4, .85);
  if (S.id === 'nap' || S.id === 'bounce') {
    const q = S.id === 'nap' ? quilt1 : quilt4;
    q.position.y = DECK + Math.sin(f * .11) * .028; q.rotation.z = Math.sin(f * .07) * .006;
  }
  if (S.id === 'fireball') {
    const t = clamp01(u / .78), e = t * t;
    const x = -4.9 + e * 4.0, y = DECK + 9.6 - e * 4.85, z = -7 + e * 4.55;
    fireball2.position.set(x, y, z); fireball2.visible = u < .8;
    fireball2.rotation.z = f * .3; fireball2.scale.setScalar(1 + Math.sin(f * .6) * .08);
    trail2.visible = u < .82;
    trail2.children.forEach(tr => { const i = tr.userData.i, tt = clamp01((u - i * .022) / .78), ee = tt * tt;
      tr.position.set(-4.9 + ee * 4.0 - i * .16, DECK + 9.6 - ee * 4.85 + i * .13, -7 + ee * 4.55 - i * .05);
      tr.visible = u > i * .022; });
    const burst = clamp01((u - .78) / .22);
    debris2.forEach(d => { const a = d.userData.a, sp = d.userData.sp;
      d.visible = burst > 0;
      d.position.set(-.9 + Math.cos(a) * burst * 2.1 * sp, DECK + 4.75 + Math.sin(burst * Math.PI) * 1.15 * sp - burst * burst * 2.6, -2.45 + Math.sin(a) * burst * 1.5 * sp);
      d.rotation.set(f * .22 + a, f * .17, a); });
  }
  if (S.id === 'chimney') {
    dust3.forEach(d => { const cyc = ((f * .016 + d.userData.phase) % 1 + 1) % 1;
      d.position.y = DECK + 5.5 - cyc * 3.6;
      d.position.x = d.userData.x0 + Math.sin(f * .06 + d.userData.phase * 9) * .22;
      d.material.opacity = .85 * (1 - cyc * .55); });
  }
  if (S.id === 'bounce') {
    // ceiling hole -> radio top (u .42) -> Ann thigh (u .78) -> rest on quilt
    let x, y, z = .75;
    if (u < .42) { const t = clamp01(u / .42), e = t * t;
      x = .7 + e * 1.22; y = DECK + 6.1 - e * 4.05; z = -.6 + e * 1.25; }
    else if (u < .78) { const t = clamp01((u - .42) / .36);
      x = 1.92 - t * 1.32; y = DECK + 2.05 + Math.sin(t * Math.PI) * 1.05 - t * .72; z = .65 + t * .05; }
    else { const t = clamp01((u - .78) / .22);
      x = .6 + t * .28; y = DECK + 1.33 - Math.sin(t * Math.PI) * .1 + t * .02; z = .7; }
    rock4.position.set(x, y, z); rock4.rotation.z = -u * 7; rock4.rotation.x = u * 3;
  }
  if (S.id === 'bruise') {
    const x = -1.55 + u * 2.7;
    bruise5.position.set(x + .2, DECK + .8 + Math.abs(Math.sin(f * .24)) * .03, 1.62);
    bruise5.rotation.z = Math.sin(f * .1) * .06;
  }
  if (S.id === 'settle') {
    const t = clamp01((u - .15) / .55), e = t * t * (3 - 2 * t);
    money8.position.set(-.15 + e * .85, DECK + 1.18 + Math.sin(e * Math.PI) * .22, 1.28 - e * .12);
    money8.rotation.y = e * .35;
  }
  if (S.id === 'alone') {
    leaves9.forEach(lf => { const cyc = ((f * .011 + lf.userData.phase) % 1 + 1) % 1;
      lf.position.x = lf.userData.x0 + cyc * 3.2;
      lf.position.y = DECK + .22 + Math.sin(cyc * Math.PI * 3 + lf.userData.phase) * .3 + cyc * .25;
      lf.position.z = lf.userData.z0 + Math.sin(cyc * 6 + lf.userData.phase) * .35;
      lf.rotation.set(f * .08 + lf.userData.phase, f * .06, lf.userData.phase); });
  }
  if (S.id === 'museum') {
    spark10.forEach(sp => { const a = f * .055 + sp.userData.phase;
      sp.position.set(Math.cos(a) * .95, DECK + 2.15 + Math.sin(a * 1.4) * .55, .95);
      sp.material.opacity = .3 + .5 * Math.abs(Math.sin(f * .13 + sp.userData.phase)); });
  }
  motesAll2.forEach(m => { m.position.y += Math.sin(f * 0.05 + m.userData.phase) * 0.0035;
    m.position.x += Math.cos(f * 0.04 + m.userData.phase) * 0.0025; });
  const outdoor = ['fireball', 'crowds', 'landlady', 'alone'].includes(S.id);
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    if (c.visible) { c.material.opacity = 0.55; c.material.color.set('#ffffff'); }
  }
  moonMesh.visible = false;
  const glowAt = { nap:[0,6,5,0.9], fireball:[60,7,5,0.8], chimney:[120,6,5,0.9], bounce:[180,6,5,0.9],
    bruise:[0,6,66,0.9], crowds:[60,7,66,0.8], landlady:[120,7,66,0.8], settle:[180,6,66,0.9],
    alone:[0,7,126,0.85], museum:[60,6.5,126,1.05] }[S.id];
  if (glowAt) { dropGlow.intensity = glowAt[3]; dropGlow.position.set(glowAt[0], glowAt[1], glowAt[2]); }
  else dropGlow.intensity = 0;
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


