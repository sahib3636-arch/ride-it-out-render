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






// ---- Annie Taylor world ----
const atWater=toon({color:'#2a7a9e'}),atWaterD=toon({color:'#1f5a7e'}),atFoam=toon({color:'#eef6f4'}),
 atFall=new THREE.MeshBasicMaterial({color:'#cfeaf4',fog:true}),atFallW=new THREE.MeshBasicMaterial({color:'#f4fbfe',fog:true}),
 atRock=texM(P.slabRock(21),3,2,'#8a7a68'),atRockD=texM(P.slabRock(22),3,2,'#6e6050'),
 atGrass=texM(P.grass(6),18,10,'#7aa85c'),atDirt=texM(P.dirt(7),14,8,'#b89870'),
 atWood=texM(P.planks(1),3,2,'#9a6a42'),atWoodD=texM(P.planks(1),2,2,'#6e4a2e'),
 atOak=texM(P.planks(3),4,2,'#a87c4e'),atIron=toon({color:'#3a3a40'}),atWhite=toon({color:'#f4f1e6'}),
 atCream=toon({color:'#e8dcc0'}),atRed=toon({color:'#b03030'}),atPink=toon({color:'#e88aa8'}),
 atDark=toon({color:'#2a2420'}),atBrass=toon({color:'#c9a24a'}),atCloud=toon({color:'#ffffff'}),
 atCloud2=toon({color:'#e2ecf4'}),atGlass=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
 atGlassDay=new THREE.MeshBasicMaterial({color:'#bcd8e8',fog:true}),atCat=toon({color:'#d88a3a'}),
 atCatD=toon({color:'#a86428'}),atLeaf=toon({color:'#4a7a34'});
const atBirds=[],atClouds=[],atWaves=[],atMist=[],atStreaks=[],atFlags=[],atDyn={};
const cloudPuff=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 for(const[cx,cy,cz,cr]of[[0,0,0,1.1],[1.0,-.12,.2,.8],[-1.0,-.1,-.1,.85],[.4,.38,-.3,.75],[-.45,.32,.25,.7]]){
  const m=add(new THREE.SphereGeometry(cr,12,9),cx>0?atCloud2:atCloud,cx,cy,cz,g,{cast:false});m.scale.y=.62;}
 g.userData.x0=x;g.userData.phase=x*.7+z;atClouds.push(g);return g;};
const skySet=p=>{cloudPuff(p,-7.5,DECK+9.2,-17,1.15);cloudPuff(p,6.8,DECK+10,-18,1.3);cloudPuff(p,.5,DECK+11,-20,1.45);
 for(let i=0;i<3;i++){const bd=bird(p,-4+i*3.8,DECK+6.3+(i%2)*.7,-9-i,.85);
  bd.userData.x0=-4+i*3.8;bd.userData.y0=DECK+6.3+(i%2)*.7;bd.userData.phase=i*2.1;atBirds.push(bd);}};
const foamRow=(p,y,z,n=14,spread=13)=>{for(let i=0;i<n;i++){const wx=Math.sin(i*12.9+z)*spread,wz=z+(i%3)*.9;
 const m=add(new THREE.SphereGeometry(.36+(i%3)*.14,10,7),atFoam,wx,y,wz,p,{cast:false});
 m.scale.set(1.45,.15,.5);m.userData.x0=wx;m.userData.phase=i*1.37+z;atWaves.push(m);}};
// waterfall backdrop: cliff + cascade + mist + basin. topY = crest height
const fallsSet=(p,{w=19,topY=DECK+5.6,z=-9.5}={})=>{
 hill(p,-15,-30,15,5,toon({color:'#5a8a4c'}));hill(p,15,-32,17,5.6,toon({color:'#6a9a54'}));hill(p,0,-38,20,6.4,toon({color:'#7aa862'}));
 for(const[tx,tz,ts]of[[-11,-20,1.2],[-7.5,-22,1],[8,-21,1.25],[11.5,-19,1],[4.5,-24,1.1],[-4,-25,1.15]])pine(p,tx,tz,ts,DECK+2.2);
 // cliff face (visible either side of the cascade)
 add(tbox(w+11,topY,2.2,2),atRock,0,topY/2+.4,z-1.6,p,{cast:false});
 for(const sd of[-1,1]){const pil=add(tbox(2.6,topY+.6,2.6,2),atRockD,sd*(w/2+.6),topY/2+.5,z-.6,p,{cast:false});pil.rotation.z=sd*.06;
  rock(p,sd*(w/2+1.8),topY+.7,z-1.8,1.15,atRock);pine(p,sd*(w/2+2.6),z-3.4,1.05,topY+.55);}
 // grassy crest ledge + blue upper river
 add(tbox(w+11,.55,3.6,2),toon({color:'#6a9a54'}),0,topY+.55,z-1.5,p,{cast:false});
 ground(p,w*.9,4.6,atWater,0,z-2.9,topY+.86);
 for(const tx of[-5.4,-4.4,4.6,5.6])pine(p,tx,z-3.2,.85,topY+.8);
 // cascade: layered sheets narrower than cliff, vertical water columns
 const cw=w*.78;
 for(const[off,mat,ww]of[[0,new THREE.MeshBasicMaterial({color:'#8fcbe4',fog:true}),cw],[.32,new THREE.MeshBasicMaterial({color:'#bfe6f2',fog:true}),cw*.86],[.62,atFallW,cw*.62]]){
  const m=add(tbox(ww,topY-1.0,.26,1),mat,0,(topY+1.15)/2,z+off,p,{cast:false});m.rotation.x=.09;m.userData.ndSkip=true;}
 for(let i=0;i<15;i++){const cx=-cw/2+.5+i*(cw-1)/14;
  const m=add(tbox(.42,topY-1.3,.1,1),new THREE.MeshBasicMaterial({color:i%2?'#e8f8fc':'#a8d8ec',fog:true}),cx,(topY+1.1)/2,z+.88,p,{cast:false});
  m.rotation.x=.09;m.userData.ndSkip=true;}
 for(let i=0;i<22;i++){const sx=-cw/2+.6+(i/21)*(cw-1.2);
  const m=add(tbox(.3,1.5,.12,1),i%2?atFallW:atFall,sx,DECK+3,z+1.15,p,{cast:false});
  m.userData.ndSkip=true;m.userData.phase=(i*.37)%1;m.userData.top=topY-.3;m.userData.bot=1.35;atStreaks.push(m);}
 ground(p,90,34,atWaterD,0,z-6,1.12);
 foamRow(p,1.24,z+2.4,16,w/2.2);foamRow(p,1.22,z+4.8,12,w/2+2);
 for(const[rx,rz,rs]of[[-w/2-1.5,z+2.5,1.1],[w/2+1.2,z+2.8,1.3],[-6,z+3.4,.8],[6.5,z+3.2,.9],[0,z+4.2,.7]])rock(p,rx,1.25,rz,rs,atRock);
 for(let i=0;i<5;i++){const sm=makeSmoke(p,[[-cw/2+1.5+i*(cw-3)/4,2.35+(i%2)*.8,z+2.7,3.4]])[0];
  sm.userData.phase=i*.23;atMist.push(sm);}
 skySet(p);};
// foreground bank with path, fence, trees, props
const bankSet=(p,{path=true}={})=>{
 ground(p,30,11,atGrass,0,3.4,DECK);
 if(path)ground(p,16,3.4,atDirt,0,2.6,DECK+.02);
 fence(p,0,-1.55,15);
 for(const[tx,tz,ts]of[[-6.2,-.6,1.05],[6.4,-.8,1.15],[-8.5,2.5,1.2],[8.6,2.2,1]])leafy(p,tx,tz,ts);
 pine(p,-9.5,-1,1.1);pine(p,9.8,-1.2,1.2);
 tufts(p,9,5,3);flowers(p,8,4.5);
 rock(p,-4.6,DECK+.18,2.9,.55,atRock);rock(p,4.8,DECK+.15,3.1,.45,atRock);
 crate(p,-4.15,DECK,1.7,.95,.25);crate(p,4.25,DECK,1.85,.85,-.2);
 barrel(p,-4.9,3.3,.9);barrel(p,5.1,3.5,.8);
 const coil=add(new THREE.TorusGeometry(.4,.09,8,20),atCream,3.6,DECK+.08,2.9,p,{cast:false});coil.rotation.x=Math.PI/2;};
// the big oak-and-iron barrel; lid pivots at back rim
const bigBarrel=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const body=add(new THREE.CylinderGeometry(.72,.66,1.65,18),atOak,0,.83,0,g);body.scale.z=.92;
 const bulge=add(new THREE.SphereGeometry(.74,18,12),atOak,0,.83,0,g,{cast:false});bulge.scale.set(1,1.08,.92);
 for(const hy of[.22,.83,1.44]){const t=add(new THREE.TorusGeometry(hy===.83?.76:.7,.055,8,26),atIron,0,hy,0,g,{cast:false});t.rotation.x=Math.PI/2;t.scale.y=.92;}
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2;add(tbox(.07,1.6,.05,1),atWoodD,Math.sin(a)*.71,.83,Math.cos(a)*.65,g,{cast:false}).rotation.y=a;}
 const lid=new THREE.Group();lid.position.set(0,1.66,-.6);g.add(lid);
 const disc=add(new THREE.CylinderGeometry(.7,.7,.1,18),atWood,0,.05,.6,lid);disc.scale.z=.92;
 add(new THREE.SphereGeometry(.09,8,6),atIron,0,.14,1.05,lid,{cast:false});
 g.userData.lid=lid;return g;};
const cat=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const body=add(new THREE.SphereGeometry(.34,14,11),atCat,0,.3,0,g);body.scale.set(1,.92,.85);
 add(new THREE.SphereGeometry(.26,14,11),atCat,0,.72,.08,g);
 for(const sd of[-1,1]){const ear=add(new THREE.ConeGeometry(.1,.24,7),atCatD,sd*.15,1.0,.05,g,{cast:false});ear.rotation.z=-sd*.25;
  add(new THREE.SphereGeometry(.045,7,6),atDark,sd*.1,.76,.32,g,{cast:false});
  const paw=add(new THREE.SphereGeometry(.1,9,7),atCatD,sd*.2,.06,.3,g,{cast:false});paw.scale.set(1,.6,1.3);}
 add(new THREE.SphereGeometry(.05,7,6),atPink,0,.66,.34,g,{cast:false});
 const tail=new THREE.Group();tail.position.set(.3,.25,-.15);g.add(tail);
 strut([0,0,0],[.35,.35,-.1],.055,atCatD,tail);strut([.35,.35,-.1],[.3,.75,-.05],.05,atCat,tail);
 g.userData.tail=tail;return g;};
const rowboat=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const hullM=toon({color:'#7a4a2e'});
 add(tbox(4.4,.75,.16,1),hullM,0,0,.48,g);add(tbox(4.4,.75,.16,1),hullM,0,0,-.48,g);
 add(tbox(4.2,.14,.95,1),atWoodD,0,-.38,0,g,{cast:false});
 for(const sd of[-1,1]){const cap=add(tbox(1.1,.7,.95,1),hullM,sd*2.35,.02,0,g,{cast:false});cap.rotation.z=-sd*.45;}
 for(const rz of[-.52,.52])add(tbox(4.5,.1,.14,1),atWood,0,.42,rz,g,{cast:false});
 for(const bx of[-1.35,-.1,1.15])add(tbox(.36,.1,.95,1),atWood,bx,.22,0,g,{cast:false});
 for(const sd of[-1,1]){const oar=strut([.3,.45,sd*.5],[1.65,.05,sd*1.25],.04,atWood,g);oar.userData.oar=sd;}
 return g;};
const bunting=(p)=>{for(const px of[-4.4,4.4])add(new THREE.CylinderGeometry(.06,.08,3.6,8),atWoodD,px,DECK+1.8,-.9,p,{cast:false});
 strut([-4.4,DECK+3.55,-.9],[4.4,DECK+3.55,-.9],.025,atDark,p);
 const cols=['#b03030','#e8dcc0','#3a6a9e','#d8a860'];
 for(let i=0;i<11;i++){const fx=-3.9+i*.78;
  const m=add(new THREE.ConeGeometry(.3,.62,4),toon({color:cols[i%4]}),fx,DECK+3.22-Math.sin(i/10*Math.PI)*.25,-.9,p,{cast:false});m.rotation.z=Math.PI;m.scale.z=.18;
  m.userData.phase=i*.7;atFlags.push(m);}};
const souvenirStand=(p,{sign=false}={})=>{const g=new THREE.Group();g.position.set(.4,DECK,-2.6);p.add(g);
 add(tbox(6.4,2.9,.3,2),texM(P.plaster(8,36),4,2,'#e6d8bc'),0,1.45,-1.5,g,{cast:false});
 for(const px of[-3,3])add(tbox(.18,3.4,.18,1),atWoodD,px,1.7,.9,g);
 // striped awning
 for(let i=0;i<8;i++){const m=add(tbox(.85,.09,2.6,1),i%2?atRed:atWhite,-2.95+i*.85,3.45,-.25,g,{cast:false});m.rotation.x=.32;}
 add(tbox(6.6,.16,.2,1),atWoodD,0,3.15,1.0,g,{cast:false});
 // counter + shelves
 add(tbox(5.8,1.05,1.1,1),atWood,0,.53,.45,g);add(tbox(6.0,.12,1.3,1),atWoodD,0,1.1,.45,g,{cast:false});
 for(const sy of[1.75,2.35])add(tbox(5.6,.1,.55,1),atWood,0,sy,-1.15,g,{cast:false});
 // postcards + mini barrels + jars on shelves/counter
 for(let i=0;i<9;i++){const card=add(tbox(.42,.56,.04,1),i%3?atWhite:atCream,-2.4+i*.6,2.08,-1.12,g,{cast:false});card.rotation.z=(i%3-1)*.08;
  add(tbox(.3,.34,.02,1),toon({color:['#5a9ab8','#7aa85c','#d8a860'][i%3]}),-2.4+i*.6,2.12,-1.09,g,{cast:false});}
 for(let i=0;i<5;i++)barrel(g,-2.2+i*1.05,.55,.55,1.16);
 for(let i=0;i<4;i++){add(new THREE.CylinderGeometry(.14,.16,.42,10),toon({color:['#b03030','#3a6a9e','#d8a860','#5a8a4c'][i]}),1.2+i*.55,1.37,.55,g,{cast:false});}
 if(sign)wallSign('SOUVENIRS',3.6,.8,.4,DECK+4.35,-3.35,p);
 return g;};
const cameraTripod=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 for(const[lx,lz]of[[-.55,.4],[.55,.4],[0,-.6]])strut([0,1.55,0],[lx,0,lz],.045,atWoodD,g);
 add(tbox(.85,.7,.95,1),atDark,0,1.9,0,g);
 add(tbox(.95,.14,1.05,1),atWoodD,0,2.32,0,g,{cast:false});
 const lens=add(new THREE.CylinderGeometry(.2,.26,.5,14),atBrass,0,1.9,-.68,g,{cast:false});lens.rotation.x=Math.PI/2;
 add(new THREE.CylinderGeometry(.13,.13,.06,12),atGlassDay,0,1.9,-.95,g,{cast:false}).rotation.x=Math.PI/2;
 const flash=add(new THREE.SphereGeometry(.34,10,8),new THREE.MeshBasicMaterial({color:'#fff6d8',transparent:true,opacity:0,fog:false}),0,2.75,-.3,g,{cast:false});
 flash.userData.ndSkip=true;atDyn.flash=flash;return g;};
const purse=(p,x,y,z,open=false)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 const b=add(new THREE.SphereGeometry(.3,12,9),toon({color:'#5a2e3e'}),0,.26,0,g);b.scale.set(1,1.05,.62);
 add(tbox(.44,.09,.2,1),atBrass,0,.55,0,g,{cast:false});
 strut([-.18,.58,0],[0,.95,0],.03,atDark,g);strut([.18,.58,0],[0,.95,0],.03,atDark,g);
 if(open){const flap=add(tbox(.5,.34,.05,1),toon({color:'#6e3a4c'}),0,.62,.22,g,{cast:false});flap.rotation.x=.9;}
 return g;};

// S1 hook — Annie + barrel at falls edge
const gHook=grp(0,0);fallsSet(gHook,{});bankSet(gHook);bunting(gHook);
atDyn.barrelHook=bigBarrel(gHook,.75,DECK,1.35,1.12);atDyn.barrelHook.userData.lid.rotation.x=-.5;
{const pillow=add(new THREE.SphereGeometry(.3,12,9),atPink,.75,DECK+1.95,1.15,gHook,{cast:false});pillow.scale.set(1.15,.85,.55);}
// S2 claimed 42 — parlour interior, cake, easel sign
const gClaimed=grp(60,0);
{ground(gClaimed,26,14,texM(P.planks(1),10,6,'#a87c50'),0,2.5,DECK);
 const wallM=texM(P.plaster(8,36),6,3,'#e8dcc4');
 add(tbox(20,8.5,.4,2),wallM,0,DECK+4.25,-4.2,gClaimed,{cast:false});
 add(tbox(20,.4,9,1),atWoodD,0,DECK+8.4,-.2,gClaimed,{cast:false}); // ceiling
 for(let i=0;i<5;i++)add(tbox(.3,.35,8.6,1),atWoodD,-6+i*3,DECK+8.1,-.2,gClaimed,{cast:false});
 for(const wx of[-3.5,3.5]){add(tbox(1.7,2.6,.12,1),atWoodD,wx,DECK+4.3,-3.95,gClaimed,{cast:false});
  const win=add(tbox(1.45,2.35,.06,1),atGlassDay,wx,DECK+4.3,-3.88,gClaimed,{cast:false});win.userData.ndSkip=true;
  add(tbox(.08,2.35,.05,1),atWoodD,wx,DECK+4.3,-3.84,gClaimed,{cast:false});
  add(tbox(1.45,.08,.05,1),atWoodD,wx,DECK+4.3,-3.84,gClaimed,{cast:false});
  for(const sd of[-1,1])add(tbox(.4,2.7,.08,1),atRed,wx+sd*1.0,DECK+4.25,-3.9,gClaimed,{cast:false});}
 // portrait + bookshelf + rug
 add(tbox(1.5,1.9,.1,1),atBrass,0,DECK+5.6,-3.95,gClaimed,{cast:false});
 add(tbox(1.25,1.65,.06,1),toon({color:'#7a8aa8'}),0,DECK+5.6,-3.89,gClaimed,{cast:false});
 add(new THREE.SphereGeometry(.34,12,9),toon({color:'#f0d0b0'}),0,DECK+5.95,-3.85,gClaimed,{cast:false});
 add(tbox(1.7,3.4,.55,1),atWoodD,-2.95,DECK+1.7,-3.7,gClaimed);
 for(let r=0;r<3;r++)for(let i=0;i<6;i++)add(tbox(.16,.62,.34,1),toon({color:['#b03030','#3a6a9e','#5a8a4c','#d8a860','#6a4a7a','#8a5a3a'][(i+r)%6]}),-3.5+i*.22,DECK+.75+r*1.0,-3.42,gClaimed,{cast:false});
 const rug=ground(gClaimed,7,3.6,texM(P.rugPattern(40),2,1),0,2.2,DECK+.03);
 // table with birthday cake + candles
 add(tbox(2.6,.14,1.5,1),atWoodD,.9,DECK+1.02,.7,gClaimed);
 for(const[lx,lz]of[[-.25,.1],[2.05,.1],[-.25,1.3],[2.05,1.3]])add(tbox(.12,1.0,.12,1),atWoodD,lx,DECK+.5,lz,gClaimed,{cast:false});
 add(tbox(2.8,.08,1.7,1),atWhite,.9,DECK+1.12,.7,gClaimed,{cast:false});
 add(new THREE.CylinderGeometry(.62,.66,.42,20),atWhite,.9,DECK+1.37,.7,gClaimed);
 add(new THREE.CylinderGeometry(.48,.52,.36,20),atPink,.9,DECK+1.75,.7,gClaimed);
 atDyn.flames=[];
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2,cx=.9+Math.cos(a)*.32,cz=.7+Math.sin(a)*.32;
  add(new THREE.CylinderGeometry(.035,.035,.34,7),atCream,cx,DECK+2.1,cz,gClaimed,{cast:false});
  const fl=add(new THREE.SphereGeometry(.07,8,6),new THREE.MeshBasicMaterial({color:'#ffc838',fog:false}),cx,DECK+2.34,cz,gClaimed,{cast:false});
  fl.scale.y=1.7;fl.userData.ndSkip=true;fl.userData.phase=i*1.3;atDyn.flames.push(fl);}
 purse(gClaimed,2.15,DECK+1.16,.45);
 // easel with painted 42 sign
 strut([1.7,DECK,1.65],[2.05,DECK+2.7,1.6],.05,atWoodD,gClaimed);
 strut([2.7,DECK,1.65],[2.35,DECK+2.7,1.6],.05,atWoodD,gClaimed);
 wallSign('42',1.35,.88,2.05,DECK+2.2,1.78,gClaimed);
 // barrel in corner + chair + plant
 bigBarrel(gClaimed,-2.35,DECK,.9,.9).userData.lid.rotation.x=-.35;
 add(tbox(.75,.1,.75,1),atWood,2.9,DECK+.62,-.6,gClaimed);add(tbox(.75,1.1,.1,1),atWood,2.9,DECK+1.15,-.95,gClaimed);
 add(new THREE.CylinderGeometry(.3,.24,.55,12),toon({color:'#a85a3a'}),-5.2,DECK+.28,.6,gClaimed);
 for(let i=0;i<5;i++){const leaf=add(new THREE.ConeGeometry(.14,1.0,7),atLeaf,-5.2+Math.sin(i*2.2)*.25,DECK+1.0,.6+Math.cos(i*2.2)*.2,gClaimed,{cast:false});leaf.rotation.z=Math.sin(i*2.2)*.5;}
 skySet(gClaimed);}
// S3 cat tested barrel and lived — at basin bank, cat peeking out
const gCat=grp(120,0);fallsSet(gCat,{w:16,topY:DECK+4.9});bankSet(gCat);
atDyn.barrelCat=bigBarrel(gCat,.35,DECK,1.3,1.15);atDyn.barrelCat.userData.lid.rotation.x=-1.15;
atDyn.cat=cat(gCat,.35,DECK+1.72,1.42,.95);
// S4 pump + cork on dock
const gPump=grp(180,0);fallsSet(gPump,{w:16,topY:DECK+4.9,z:-11});bankSet(gPump);
{ground(gPump,13,4.6,texM(P.planks(1),8,3,'#a87c50'),.4,1.5,DECK+.06);
 atDyn.barrelPump=bigBarrel(gPump,.55,DECK+.08,1.25,1.12);atDyn.barrelPump.userData.lid.rotation.x=-.25;
 // bicycle tyre pump beside friend, hose to barrel, moving handle
 const pump=new THREE.Group();pump.position.set(2.32,DECK+.08,1.95);gPump.add(pump);
 add(new THREE.CylinderGeometry(.09,.11,1.25,12),atBrass,0,.68,0,pump);
 add(tbox(.62,.1,.3,1),atIron,0,.06,0,pump,{cast:false});
 const handle=new THREE.Group();handle.position.y=1.55;pump.add(handle);
 add(new THREE.CylinderGeometry(.035,.035,.62,8),atIron,0,-.2,0,handle,{cast:false});
 const grip=add(new THREE.CylinderGeometry(.055,.055,.78,9),atWoodD,0,.12,0,handle,{cast:false});grip.rotation.z=Math.PI/2;
 atDyn.pumpHandle=handle;
 strut([2.28,DECK+.35,1.9],[1.25,DECK+1.55,1.35],.035,atDark,gPump);
 // cork held near barrel top by second friend
 const cork=add(new THREE.CylinderGeometry(.14,.17,.42,10),toon({color:'#c8a068'}),0,DECK+2.38,1.1,gPump,{cast:false});
 cork.rotation.z=.5;atDyn.cork=cork;
 // bicycle leaning nearby (why a tyre pump is at hand)
 const bike=new THREE.Group();bike.position.set(3.55,DECK,-.35);bike.scale.setScalar(.9);bike.rotation.y=.25;gPump.add(bike);
 for(const wx of[-.75,.75]){const t=add(new THREE.TorusGeometry(.52,.045,8,26),atDark,wx,.55,0,bike,{cast:false});
  for(let i=0;i<4;i++){const sp=add(tbox(1.0,.035,.035,1),atIron,wx,.55,0,bike,{cast:false});sp.rotation.z=i*Math.PI/4;}}
 strut([-.75,.55,0],[0,1.15,0],.04,atRed,bike);strut([.75,.55,0],[.55,1.35,0],.04,atRed,bike);
 strut([0,1.15,0],[.55,1.35,0],.04,atRed,bike);strut([0,1.15,0],[.05,.55,0],.04,atRed,bike);
 add(tbox(.42,.09,.2,1),atDark,-.08,1.28,0,bike,{cast:false});
 const hb=add(new THREE.CylinderGeometry(.04,.04,.62,8),atIron,.6,1.48,0,bike,{cast:false});hb.rotation.x=Math.PI/2;}
// S5 set adrift from rowboat
const gAdrift=grp(0,60);fallsSet(gAdrift,{w:17,topY:DECK+5.2,z:-11});
{ground(gAdrift,34,9,atWater,0,4.5,1.18);foamRow(gAdrift,1.3,3.2,14,12);foamRow(gAdrift,1.28,6.2,12,13);
 ground(gAdrift,30,4,atGrass,0,9.5,DECK-.35);
 for(const[tx,tz]of[[-7,8.6],[7.5,8.8],[-10,9.5],[10.5,9.2]])leafy(gAdrift,tx,tz,1.05);
 atDyn.boat=rowboat(gAdrift,-1.7,1.32,2.0,1.05);
 atDyn.barrelAdrift=bigBarrel(gAdrift,1.15,1.02,1.55,1.05);}
// S6 over Horseshoe Falls
const gFalls=grp(60,60);fallsSet(gFalls,{w:21,topY:DECK+6.4,z:-8.5});bankSet(gFalls);
atDyn.barrelFalls=bigBarrel(gFalls,-2.5,DECK+6.9,-7.2,.95);
atDyn.splash=new THREE.Group();atDyn.splash.position.set(1.6,1.35,-5.2);gFalls.add(atDyn.splash);
for(let i=0;i<12;i++){const a=i/12*Math.PI*2;
 const m=add(new THREE.SphereGeometry(.36+(i%3)*.14,9,7),atFoam,Math.cos(a)*1.1,Math.abs(Math.sin(a))*.9,Math.sin(a)*.5,atDyn.splash,{cast:false});
 m.scale.y=1.4;}
// S7 found alive, lid opens, bandage
const gFound=grp(120,60);fallsSet(gFound,{w:16,topY:DECK+4.9});bankSet(gFound);
atDyn.barrelFound=bigBarrel(gFound,.55,DECK,1.25,1.12);
{const pillow=add(new THREE.SphereGeometry(.26,12,9),atPink,1.75,DECK+.2,2.45,gFound,{cast:false});pillow.scale.set(1.15,.75,.55);pillow.rotation.z=.4;}
// S8 fortune never came — empty purse at quiet stand
const gFortune=grp(180,60);fallsSet(gFortune,{w:15,topY:DECK+4.6,z:-12});bankSet(gFortune);
souvenirStand(gFortune,{sign:false});
bigBarrel(gFortune,2.75,DECK,1.15,.9).userData.lid.rotation.x=-.4;
purse(gFortune,-.75,DECK,2.5,true).scale.setScalar(.85);
add(tbox(.8,.1,.8,1),atWood,-3.2,DECK+.6,.9,gFortune);add(tbox(.8,1.05,.1,1),atWood,-3.2,DECK+1.1,.55,gFortune);
// S9 poses for photos at souvenir stand
const gPhotos=grp(0,120);fallsSet(gPhotos,{w:15,topY:DECK+4.6,z:-12});bankSet(gPhotos);
souvenirStand(gPhotos,{sign:true});
bigBarrel(gPhotos,-.35,DECK,1.2,1.02).userData.lid.rotation.x=-.45;
cameraTripod(gPhotos,2.2,2.95);
const pgGroups={hook:gHook,claimed:gClaimed,cat:gCat,pump:gPump,adrift:gAdrift,falls:gFalls,found:gFound,fortune:gFortune,photos:gPhotos};

clouds.forEach(c=>{if(c!==moonMesh)c.visible=false;});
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
  for (const [id, g] of Object.entries(pgGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  for (const bd of atBirds) {
    bd.position.x = bd.userData.x0 + Math.sin(f * .022 + bd.userData.phase) * 1.7;
    bd.position.y = bd.userData.y0 + Math.sin(f * .09 + bd.userData.phase) * .32;
    bd.children.forEach(w => { if (w.userData.side) w.rotation.z = w.userData.side * (.45 + Math.sin(f * .42 + bd.userData.phase) * .4); });
  }
  for (const c of atClouds) c.position.x = c.userData.x0 + Math.sin(f * .018 + (c.userData.phase || 0)) * .8;
  for (const w of atWaves) {
    w.position.x = w.userData.x0 + Math.sin(f * .05 + w.userData.phase) * .55;
    const sc = 1 + Math.sin(f * .09 + w.userData.phase * 2) * .14;
    w.scale.x = 1.45 * sc;
  }
  for (const sm of atMist) {
    const cyc = ((f * 0.014 + (sm.userData.phase || 0)) % 1 + 1) % 1;
    sm.children.forEach(c => c.material.opacity = .58 * (1 - cyc * .5));
    sm.scale.setScalar(sm.userData.baseScale * (0.85 + cyc * 0.8));
    sm.position.y = 2.35 + cyc * .9;
  }
  for (const st of atStreaks) {
    const cyc = ((f * 0.028 + st.userData.phase) % 1 + 1) % 1;
    st.position.y = st.userData.top - cyc * (st.userData.top - st.userData.bot);
    st.scale.y = .7 + cyc * .8;
  }
  for (const fl of atFlags) fl.rotation.y = Math.sin(f * .18 + (fl.userData.phase || 0)) * .45;
  if (S.id === 'hook') {
    atDyn.barrelHook.rotation.z = Math.sin(f * .06) * .015;
  }
  if (S.id === 'claimed' && atDyn.flames) {
    for (const fl of atDyn.flames) {
      const s = 1 + Math.sin(f * .55 + fl.userData.phase) * .28;
      fl.scale.set(s, 1.7 * (1 + Math.cos(f * .48 + fl.userData.phase) * .22), s);
    }
  }
  if (S.id === 'cat') {
    const pop = smooth01(clamp01(u / .3));
    atDyn.cat.position.y = DECK + 1.45 + pop * .42 + Math.sin(f * .12) * .045;
    atDyn.cat.rotation.z = Math.sin(f * .09) * .06;
    if (atDyn.cat.userData.tail) atDyn.cat.userData.tail.rotation.z = Math.sin(f * .3) * .35;
  }
  if (S.id === 'pump') {
    atDyn.pumpHandle.position.y = 1.55 + Math.sin(f * .55) * .34;
    atDyn.barrelPump.rotation.z = Math.sin(f * .55) * .012;
    const corkT = smooth01(clamp01((u - .62) / .3));
    atDyn.cork.position.set(0 + corkT * .55, DECK + 2.38 - corkT * .42, 1.1 + corkT * .15);
    atDyn.cork.rotation.z = .5 - corkT * .5;
  }
  if (S.id === 'adrift') {
    const drift = smooth01(u);
    atDyn.barrelAdrift.position.x = 1.15 + drift * 1.35;
    atDyn.barrelAdrift.position.y = 1.02 + Math.sin(f * .11) * .13;
    atDyn.barrelAdrift.rotation.z = Math.sin(f * .09) * .14;
    atDyn.barrelAdrift.rotation.x = Math.cos(f * .07) * .08;
    atDyn.boat.position.y = 1.32 + Math.sin(f * .1 + 2) * .07;
    atDyn.boat.rotation.z = Math.sin(f * .08) * .03;
    atDyn.boat.position.x = -1.7 - drift * .55;
  }
  if (S.id === 'falls') {
    // barrel rides crest, tips over, tumbles down the cascade, splashes in basin
    const t = clamp01(u);
    let x, y, rz;
    if (t < .3) { const k = smooth01(t / .3); x = -2.5 + k * 3.4; y = DECK + 6.9 + Math.sin(f * .15) * .08; rz = Math.sin(f * .12) * .1; }
    else if (t < .78) { const k = (t - .3) / .48; x = .9 + k * .9; y = (DECK + 6.9) - k * k * 7.3; rz = -k * 4.6; }
    else { const k = smooth01((t - .78) / .22); x = 1.8 + k * .5; y = 1.15 + Math.sin(f * .14) * .12 - k * .1; rz = -4.6 + k * .5 + Math.sin(f * .1) * .08; }
    atDyn.barrelFalls.position.set(x, y, -6.4 + (t >= .3 ? (Math.min(1, (t - .3) / .48)) * 1.5 : 0));
    atDyn.barrelFalls.rotation.z = rz;
    const sp = clamp01((t - .72) / .16);
    atDyn.splash.visible = t > .72;
    atDyn.splash.scale.setScalar(.35 + sp * .95);
    atDyn.splash.position.y = 1.3 + Math.sin(f * .16) * .07;
    atDyn.splash.rotation.y = f * .015;
  }
  if (S.id === 'found') {
    const open = smooth01(clamp01((u - .08) / .45));
    atDyn.barrelFound.userData.lid.rotation.x = -open * 1.25;
    atDyn.barrelFound.rotation.z = Math.sin(f * .08) * .012;
  }
  if (S.id === 'photos' && atDyn.flash) {
    const ph = (f % 45) / 45;
    atDyn.flash.material.opacity = ph < .09 ? .95 * (1 - ph / .09) : 0;
    const fs = 1 + ph * 1.6;
    atDyn.flash.scale.setScalar(fs);
  }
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


