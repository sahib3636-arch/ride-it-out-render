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






// ---- Demon core world ----
// Demon core / Louis Slotin, Los Alamos 1945-46. 8 shots, 78-word VO.
// Stations DECK=2 (60-grid): hook(0,0) bricks(60,0) hosp25(120,0) demo(180,0)
// slip(0,60) knock(60,60) hosp9(120,60) remote(180,60)
// Diegetic texts (only these): "14 lb" (S1 bench), "25" (S3 calendar), "9" (S7 calendar).
// Rooms: floor y=DECK, back wall z=-9, side walls x=+-11, ceiling y=DECK+7, near wall z=+9.
const dcWall=texM(P.plaster(8,36),1,1,'#d8cbb0'),dcWallD=texM(P.plaster(18,30),1,1,'#b8ab90'),
dcFloor=texM(P.planks(1),8,6,'#8a6f4e'),dcFloorD=texM(P.planks(1),8,6,'#6e5a40'),
dcWood=texM(P.planks(1),2,1,'#9a7a52'),dcWoodD=texM(P.planks(1),2,1,'#5f4630'),
dcBrick=texM(P.brickWall(41),2,2),dcStone=texM(P.stone(4),3,2,'#b8a888'),
dcIron=toon({color:'#3f3f44'}),dcIronL=toon({color:'#7a7a80'}),dcSteel=toon({color:'#a8b2bc'}),
dcCore=toon({color:'#8a94a4'}),dcCoreD=toon({color:'#5f6878'}),dcBeryl=toon({color:'#c8c2b2'}),
dcBerylD=toon({color:'#a39a86'}),dcTung=toon({color:'#6a6f78'}),dcTungD=toon({color:'#4c5058'}),
dcCream=toon({color:'#f0e6cc'}),dcWhite=toon({color:'#f4f1e8'}),dcSheet=toon({color:'#e8ecf0'}),
dcBlanket=toon({color:'#7a8a9a'}),dcBlanket2=toon({color:'#8a6a6a'}),dcDark=toon({color:'#2b2b30'}),
dcBoard=toon({color:'#2e4238'}),dcChalk=toon({color:'#e8e8dc'}),dcRed=toon({color:'#9a3430'}),
dcGreen=toon({color:'#4a6a4a'}),dcBrass=toon({color:'#b08a4a'}),dcGold=toon({color:'#c9a227'}),
dcLampWarm=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
dcWinDay=new THREE.MeshBasicMaterial({color:'#cfe0ea',fog:true}),
dcWinDusk=new THREE.MeshBasicMaterial({color:'#e8b088',fog:true}),
dcBlueGlow=new THREE.MeshBasicMaterial({map:P.tex((()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');const gr=g.createRadialGradient(128,128,4,128,128,126);gr.addColorStop(0,'rgba(190,225,255,0.98)');gr.addColorStop(0.45,'rgba(110,180,255,0.65)');gr.addColorStop(1,'rgba(80,150,255,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);return c;})()),transparent:true,opacity:0,fog:false,depthWrite:false,side:THREE.DoubleSide}),
dcMolten=new THREE.MeshBasicMaterial({color:'#ff9a30',fog:false}),
dcDyn={needles:[],lamps:[],clockHands:[],brick:null,brickGlow:null,halves:{},screw:{},glows:{},
 arm:null,armFore:null,gripCore:null,crucibleGlow:null,flames:null,smoke:null,shims:null};
// complete room shell: floor, back/side/near walls, ceiling, beams, windows, skirting
const dcRoom=(p,{wall=dcWall,floor=dcFloor,win=dcWinDay,windows=[4.4]}={})=>{
 ground(p,24,20,floor,0,0,DECK);
 add(tbox(24,7.5,0.6,2),wall,0,DECK+3.75,-9,p,{cast:false});
 add(tbox(0.6,7.5,20,2),wall,-11,DECK+3.75,0,p,{cast:false});
 add(tbox(0.6,7.5,20,2),wall,11,DECK+3.75,0,p,{cast:false});
 add(tbox(24,7.5,0.6,2),wall,0,DECK+3.75,9,p,{cast:false});
 add(tbox(24,0.5,20,2),dcWallD,0,DECK+7.3,0,p,{cast:false});
 for(const bz of[-6,-2,2,6])add(tbox(22,0.35,0.45,1),dcWoodD,0,DECK+6.9,bz,p,{cast:false});
 add(tbox(24,0.5,0.15,1),dcWoodD,0,DECK+0.25,-8.65,p,{cast:false});
 // windows on the back wall: frame, mullions, sill, pale pane
 for(const wx of windows){
  add(tbox(2.6,3.4,0.18,1),dcWoodD,wx,DECK+4.3,-8.62,p,{cast:false});
  const pane=add(tbox(2.25,3.05,0.08,1),win,wx,DECK+4.3,-8.55,p,{cast:false});pane.userData.ndSkip=true;
  add(tbox(0.1,3.05,0.06,1),dcWoodD,wx,DECK+4.3,-8.48,p,{cast:false});
  add(tbox(2.25,0.1,0.06,1),dcWoodD,wx,DECK+4.3,-8.48,p,{cast:false});
  add(tbox(2.9,0.18,0.4,1),dcWood,wx,DECK+2.5,-8.5,p,{cast:false});}
 // hanging lamps (sway in worldState)
 for(const lx of[-2.7,2.7]){
  const g=new THREE.Group();g.position.set(lx,DECK+7.05,-2);p.add(g);
  strut([0,0,0],[0,-1.1,0],0.035,dcIron,g);
  add(new THREE.CylinderGeometry(0.16,0.55,0.45,12),dcGreen,0,-1.3,0,g,{cast:false});
  const bulb=add(new THREE.SphereGeometry(0.2,10,8),dcLampWarm,0,-1.55,0,g,{cast:false});bulb.userData.ndSkip=true;
  const halo=add(new THREE.SphereGeometry(0.55,10,8),new THREE.MeshBasicMaterial({color:'#ffd880',transparent:true,opacity:0.12,fog:false,depthWrite:false}),0,-1.55,0,g,{cast:false});
  halo.userData.ndSkip=true;dcDyn.lamps.push(g);}
 return p;};
// blackboard with chalk scribble rows (no readable text)
const dcBlackboard=(p,x,y,z,w=5)=>{
 add(tbox(w+0.3,2.7,0.16,1),dcWoodD,x,y,z,p,{cast:false});
 add(tbox(w,2.4,0.1,1),dcBoard,x,y,z+0.06,p,{cast:false});
 for(let r=0;r<4;r++)for(let i=0;i<5;i++){
  const len=0.35+((r*7+i*3)%4)*0.16;
  add(tbox(len,0.05,0.03,1),dcChalk,x-w/2+0.5+i*(w-0.8)/5+len/2,y+0.85-r*0.52,z+0.13,p,{cast:false});}
 add(tbox(w,0.1,0.3,1),dcWood,x,y-1.35,z+0.12,p,{cast:false});
 add(tbox(0.3,0.06,0.08,1),dcChalk,x-w/2+0.5,y-1.26,z+0.16,p,{cast:false});
 return p;};
// shelf unit with bottles, books, boxes
const dcShelf=(p,x,z,ry=0)=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 for(const sx of[-1.45,1.45])add(tbox(0.12,3.6,0.7,1),dcWoodD,sx,1.8,0,g);
 const bottleCols=[dcGreen,dcBrass,dcSteel,dcRed,dcCream];
 for(let s=0;s<4;s++){const sy=0.35+s*0.95;
  add(tbox(3.1,0.1,0.75,1),dcWood,0,sy,0,g,{cast:false});
  for(let i=0;i<6;i++){const bx=-1.25+i*0.5, kind=(s*6+i)%3;
   if(kind===0)add(new THREE.CylinderGeometry(0.11,0.13,0.5,8),bottleCols[(s+i)%5],bx,sy+0.3,0,g,{cast:false});
   else if(kind===1)add(tbox(0.22,0.55,0.4,1),bottleCols[(s*2+i)%5],bx,sy+0.33,0,g,{cast:false});
   else add(tbox(0.4,0.34,0.45,1),dcCream,bx,sy+0.22,0,g,{cast:false});}}
 return g;};
// work bench with legs, lower shelf, drawers
const dcBench=(p,x,z,w=6)=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(w,0.18,2.0,2),dcWood,0,0.89,0,g);
 add(tbox(w-0.4,0.12,1.7,1),dcWoodD,0,0.3,0,g,{cast:false});
 for(const[lx,lz]of[[-w/2+0.3,-0.8],[w/2-0.3,-0.8],[-w/2+0.3,0.8],[w/2-0.3,0.8]])
  add(tbox(0.18,0.89,0.18,1),dcIron,lx,0.45,lz,g);
 for(const dx of[-w/4,w/4]){
  add(tbox(w/2-0.5,0.42,0.08,1),dcWoodD,dx,0.55,1.0,g,{cast:false});
  add(new THREE.SphereGeometry(0.07,8,6),dcBrass,dx,0.55,1.08,g,{cast:false});}
 return g;};
// Geiger counter: box, dial, needle (dynamic), probe + cable
const dcGeiger=(p,x,y,z,ry=0)=>{
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;p.add(g);
 add(tbox(0.95,0.62,0.55,1),dcIron,0,0.31,0,g);
 add(tbox(0.8,0.45,0.06,1),dcCream,0,0.36,0.29,g,{cast:false});
 for(let i=0;i<5;i++)add(tbox(0.03,0.12,0.02,1),dcDark,-0.28+i*0.14,0.5,0.33,g,{cast:false});
 const needle=new THREE.Group();needle.position.set(0,0.3,0.34);g.add(needle);
 add(tbox(0.035,0.34,0.02,1),dcRed,0,0.15,0,needle,{cast:false});
 dcDyn.needles.push(needle);
 add(new THREE.CylinderGeometry(0.05,0.05,0.45,8),dcSteel,0.62,0.18,0.35,g,{cast:false}).rotation.z=1.2;
 strut([0.45,0.3,0.2],[0.72,0.16,0.34],0.025,dcDark,g);
 for(const kx of[-0.28,0.28])add(new THREE.CylinderGeometry(0.08,0.08,0.08,10),dcDark,kx,0.12,0.3,g,{cast:false}).rotation.x=Math.PI/2;
 return g;};
// the plutonium sphere on a ring stand
const dcCoreOnStand=(p,x,y,z,r=0.55)=>{
 const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(new THREE.CylinderGeometry(r*0.75,r*0.9,0.16,16),dcIron,0,0.08,0,g);
 const ring=add(new THREE.TorusGeometry(r*0.82,0.07,8,24),dcBrass,0,r*0.72,0,g,{cast:false});ring.rotation.x=Math.PI/2;
 const sph=add(new THREE.SphereGeometry(r,24,18),dcCore,0,r*0.72+r*0.55,0,g);
 const band=add(new THREE.TorusGeometry(r*1.005,0.035,6,32),dcCoreD,0,r*0.72+r*0.55,0,g,{cast:false});band.rotation.x=Math.PI/2.4;
 return {g,sph,cy:y+r*0.72+r*0.55};};
// beryllium half-spheres around a core + screwdriver between the rims.
// Returns groups worldState drives: top (lowers), screw (slips out), glow.
const dcHalves=(p,x,benchTopY,z,scale=1)=>{
 const g=new THREE.Group();g.position.set(x,benchTopY,z);g.scale.setScalar(scale);p.add(g);
 add(new THREE.CylinderGeometry(0.95,1.1,0.18,18),dcIron,0,0.09,0,g);
 // lower half: bowl
 const bot=add(new THREE.SphereGeometry(0.92,24,12,0,Math.PI*2,Math.PI/2,Math.PI/2),dcBeryl,0,1.05,0,g);
 bot.material=dcBeryl;
 add(new THREE.TorusGeometry(0.92,0.06,8,28),dcBerylD,0,1.05,0,g,{cast:false}).rotation.x=Math.PI/2;
 // core sphere nested in the bowl
 add(new THREE.SphereGeometry(0.56,24,18),dcCore,0,1.12,0,g);
 // upper half: dome (dynamic, gap closes)
 const top=new THREE.Group();top.position.set(0,1.62,0);g.add(top);
 add(new THREE.SphereGeometry(0.92,24,12,0,Math.PI*2,0,Math.PI/2),dcBeryl,0,0,0,top);
 add(new THREE.TorusGeometry(0.92,0.06,8,28),dcBerylD,0,0,0,top,{cast:false}).rotation.x=Math.PI/2;
 add(new THREE.CylinderGeometry(0.14,0.18,0.3,10),dcIron,0,1.0,0,top,{cast:false});
 // screwdriver: flat blade between the rims, handle toward camera-right
 const screw=new THREE.Group();screw.position.set(0.55,1.34,0.55);screw.rotation.y=-0.7;g.add(screw);
 const shaft=add(new THREE.CylinderGeometry(0.045,0.045,1.15,8),dcSteel,0,0,0,screw,{cast:false});shaft.rotation.z=Math.PI/2;
 add(tbox(0.34,0.05,0.16,1),dcSteel,-0.72,0,0,screw,{cast:false});
 const handle=add(new THREE.CylinderGeometry(0.11,0.13,0.62,10),dcRed,0.85,0,0,screw,{cast:false});handle.rotation.z=Math.PI/2;
 // blue glow shell around the assembly
 const glow=add(new THREE.PlaneGeometry(4.2,4.2),dcBlueGlow.clone(),0,1.15,1.3,g,{cast:false});glow.renderOrder=5;
 glow.userData.ndSkip=true;glow.visible=false;
 return {g,top,screw,glow,topY0:1.62};};
// wall clock with a moving minute hand
const dcClock=(p,x,y,z)=>{
 const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(new THREE.CylinderGeometry(0.62,0.62,0.1,24),dcWoodD,0,0,0,g,{cast:false}).rotation.x=Math.PI/2;
 add(new THREE.CylinderGeometry(0.54,0.54,0.06,24),dcCream,0,0,0.04,g,{cast:false}).rotation.x=Math.PI/2;
 for(let i=0;i<12;i++){const a=i*Math.PI/6;
  add(tbox(0.045,0.13,0.02,1),dcDark,Math.sin(a)*0.44,Math.cos(a)*0.44,0.09,g,{cast:false}).rotation.z=-a;}
 const hand=new THREE.Group();hand.position.set(0,0,0.1);g.add(hand);
 add(tbox(0.05,0.46,0.02,1),dcDark,0,0.2,0,hand,{cast:false});
 dcDyn.clockHands.push(hand);
 return g;};
// calendar board: grid of day squares + big number sign
const dcCalendar=(p,text,x,y,z)=>{
 add(tbox(1.7,2.2,0.12,1),dcWoodD,x,y,z,p,{cast:false});
 add(tbox(1.5,2.0,0.08,1),dcCream,x,y,z+0.05,p,{cast:false});
 wallSign(text,1.25,0.95,x,y+0.42,z+0.12,p);
 for(let r=0;r<3;r++)for(let i=0;i<5;i++)
  add(tbox(0.2,0.2,0.03,1),(r*5+i)%4===0?dcRed:dcSteel,x-0.52+i*0.26,y-0.28-r*0.3,z+0.11,p,{cast:false});
 return p;};
// hospital room dressing: bed, side table + lamp, chair, curtains, calendar
const dcHospital=(p,text,dusk=false)=>{
 dcRoom(p,{wall:dcWall,floor:dcFloorD,win:dusk?dcWinDusk:dcWinDay,windows:[-4.4]});
 // bed centre-left: frame, headboard, mattress, pillow, blanket
 const bed=new THREE.Group();bed.position.set(-0.5,DECK,-0.9);p.add(bed);
 add(tbox(3.7,0.2,1.9,1),dcIronL,0,0.52,0,bed);
 add(tbox(0.16,1.5,1.9,1),dcIronL,-1.9,0.85,0,bed);
 add(tbox(0.16,1.0,1.9,1),dcIronL,1.9,0.62,0,bed);
 for(const[lx,lz]of[[-1.75,-0.8],[1.75,-0.8],[-1.75,0.8],[1.75,0.8]])
  add(tbox(0.12,0.52,0.12,1),dcIron,lx,0.26,lz,bed);
 add(tbox(3.6,0.3,1.8,1),dcSheet,0,0.74,0,bed,{cast:false});
 add(tbox(0.95,0.22,1.35,1),dcWhite,-1.3,0.96,0,bed,{cast:false});
 add(tbox(1.5,0.18,1.86,1),dusk?dcBlanket2:dcBlanket,1.05,0.9,0,bed,{cast:false});
 add(tbox(1.5,0.5,0.08,1),dusk?dcBlanket2:dcBlanket,1.05,0.68,0.95,bed,{cast:false});
 // side table + lamp + jug + book
 add(tbox(1.0,0.12,0.9,1),dcWood,-3.6,DECK+1.05,-2.6,p);
 for(const[lx,lz]of[[-4.0,-2.95],[-3.2,-2.95],[-4.0,-2.25],[-3.2,-2.25]])
  add(tbox(0.09,1.05,0.09,1),dcWoodD,lx,DECK+0.52,lz,p);
 add(new THREE.CylinderGeometry(0.09,0.14,0.4,10),dcBrass,-3.85,DECK+1.32,-2.75,p,{cast:false});
 const shade=add(new THREE.CylinderGeometry(0.2,0.34,0.4,12),dcLampWarm,-3.85,DECK+1.68,-2.75,p,{cast:false});shade.userData.ndSkip=true;
 add(new THREE.CylinderGeometry(0.14,0.17,0.42,10),dcSteel,-3.35,DECK+1.32,-2.45,p,{cast:false});
 add(tbox(0.45,0.09,0.6,1),dcRed,-3.55,DECK+1.16,-2.25,p,{cast:false}).rotation.y=0.4;
 // visitor chair + coat stand
 const ch=new THREE.Group();ch.position.set(3.4,DECK,0.6);ch.rotation.y=-0.5;p.add(ch);
 add(tbox(1.0,0.1,1.0,1),dcWood,0,0.85,0,ch,{cast:false});
 add(tbox(1.0,1.15,0.1,1),dcWood,0,1.45,-0.46,ch,{cast:false});
 for(const[lx,lz]of[[-0.44,-0.44],[0.44,-0.44],[-0.44,0.44],[0.44,0.44]])
  add(tbox(0.09,0.85,0.09,1),dcWoodD,lx,0.42,lz,ch);
 strut([-6.8,DECK,-5.5],[-6.8,DECK+3.4,-5.5],0.06,dcWoodD,p);
 for(const hy of[2.6,3.0,3.3])add(tbox(0.7,0.07,0.07,1),dcWoodD,-6.8,DECK+hy,-5.5,p,{cast:false});
 add(new THREE.CylinderGeometry(0.3,0.34,0.16,12),dcDark,-6.8,DECK+3.05,-5.35,p,{cast:false});
 // calendar + clock on the back wall, curtains at the window
 dcCalendar(p,text,3.0,DECK+4.2,-8.55);
 dcClock(p,0.2,DECK+5.6,-8.55);
 for(const cx of[-5.75,-3.05])add(tbox(0.85,3.8,0.14,1),dcBlanket,cx,DECK+4.2,-8.42,p,{cast:false});
 // rug + washstand
 
 add(tbox(1.6,0.14,1.0,1),dcWood,6.8,DECK+1.5,-7.6,p);
 add(new THREE.CylinderGeometry(0.42,0.3,0.28,14),dcWhite,6.8,DECK+1.72,-7.6,p,{cast:false});
 return p;};
// lab dressing shared by the lab shots
const dcLabDress=(p,{board=true,shelves=true}={})=>{
 if(board)dcBlackboard(p,-2.6,DECK+4.4,-8.55,3.6);
 dcClock(p,2.9,DECK+5.25,-8.55);
 if(shelves){dcShelf(p,-5.6,-6.2,Math.PI/2);dcShelf(p,5.6,-6.2,-Math.PI/2);}
 // side benches with instruments, crates, stool, cable runs, pipes
 dcBench(p,-4.4,-7.0,4.2);dcBench(p,4.4,-7.0,4.2);
 dcGeiger(p,-4.7,DECK+0.98,-7.0,0.25);dcGeiger(p,4.2,DECK+0.98,-7.1,-0.2);
 for(const[cx,cz]of[[-7.6,1.8],[7.8,2.2],[-8.4,-1.5]])crate(p,cx,DECK,cz,1.05,cx*0.3);
 for(const[sx,sz]of[[-3.8,1.6],[4.1,1.9]]){
  add(new THREE.CylinderGeometry(0.42,0.42,0.12,14),dcWood,sx,DECK+1.05,sz,p,{cast:false});
  add(new THREE.CylinderGeometry(0.07,0.07,1.0,8),dcIron,sx,DECK+0.52,sz,p);
  add(new THREE.CylinderGeometry(0.34,0.38,0.08,14),dcIron,sx,DECK+0.05,sz,p,{cast:false});}
 for(const py of[DECK+6.55,DECK+6.3]){
  const pipe=add(new THREE.CylinderGeometry(0.08,0.08,21,10),dcIronL,0,py,-8.45,p,{cast:false});pipe.rotation.z=Math.PI/2;}
 strut([-9.5,DECK+6.3,-8.45],[-9.5,DECK+1.2,-8.45],0.07,dcIronL,p);
 add(new THREE.TorusGeometry(0.34,0.06,8,18),dcRed,-9.5,DECK+2.6,-8.3,p,{cast:false});
 // papers + mug + tools scattered on the floor benches' side
 for(let i=0;i<4;i++){const pp=add(new THREE.PlaneGeometry(0.45,0.6),dcCream,[-5.4,-2.2,3.1,5.6][i],DECK+0.03,[2.6,3.1,2.9,3.4][i],p,{cast:false});
  pp.rotation.x=-Math.PI/2;pp.rotation.z=i*0.9;}
 return p;};

// S1 — hook: the sphere on the bench between the two men, "14 lb" sign
const gHook=grp(0,0);
{dcRoom(gHook,{});dcLabDress(gHook,{});
 dcBench(gHook,0,-1,4.8);
 dcCoreOnStand(gHook,0,DECK+0.98,-1,0.52);
 wallSign('14 lb',1.5,0.62,0,DECK+0.52,0.06,gHook);
 dcGeiger(gHook,-2.2,DECK+0.98,-0.9,0.3);
 // spare bricks + tools on the bench
 for(let i=0;i<3;i++)add(tbox(0.85,0.34,0.55,1),i%2?dcTung:dcTungD,2.3,DECK+1.16+i*0.35,-1.25,gHook,{cast:false});
 add(tbox(1.1,0.07,0.8,1),dcCream,-2.5,DECK+1.02,-1.35,gHook,{cast:false}).rotation.y=0.3;
 add(new THREE.CylinderGeometry(0.11,0.09,0.28,10),dcRed,1.7,DECK+1.12,-0.55,gHook,{cast:false});}
// S2 — Daghlian alone at night, stacking tungsten bricks around the core
const gBricks=grp(60,0);
{dcRoom(gBricks,{wall:dcWallD,floor:dcFloorD,win:dcWinDusk,windows:[6.5]});
 dcLabDress(gBricks,{});
 dcBench(gBricks,0,-1,5.2);
 const core=dcCoreOnStand(gBricks,0,DECK+0.98,-1,0.56);
 // brick reflector stack: two rough walls of bricks around the sphere
 const brickAt=(x,y,z,ry=0)=>{const b=add(tbox(0.92,0.36,0.6,1),dcTung,x,y,z,gBricks,{cast:false});b.rotation.y=ry;return b;};
 for(let layer=0;layer<3;layer++){const by=DECK+1.16+layer*0.37;
  brickAt(-1.15,by,-1);brickAt(1.15,by,-1);
  brickAt(0,by,-2.05);brickAt(-0.95,by,-1.95,0.5);brickAt(0.95,by,-1.95,-0.5);}
 brickAt(-1.15,DECK+2.27,-1);brickAt(0,DECK+2.27,-2.05);
 // the brick in his hand (dynamic: drops onto the assembly)
 dcDyn.brick=brickAt(-0.55,DECK+3.05,-0.85,0.25);
 // spare brick pile + Geiger on the bench
 for(let i=0;i<4;i++)brickAt(2.1+(i%2)*0.2,DECK+1.16+Math.floor(i/2)*0.37,-1.2,i*0.22);
 dcGeiger(gBricks,-2.35,DECK+0.98,-0.85,0.35);
 const glow=add(new THREE.PlaneGeometry(4.4,4.4),dcBlueGlow.clone(),0,core.cy,0.15,gBricks,{cast:false});glow.renderOrder=5;
 glow.userData.ndSkip=true;glow.visible=false;dcDyn.brickGlow=glow;}
// S3 — hospital, 25 days
const gHosp25=grp(120,0);
{dcHospital(gHosp25,'25',false);}
// S4 — Slotin demonstrates: halves + screwdriver, shims left aside, seven watching
const gDemo=grp(180,0);
{dcRoom(gDemo,{});dcLabDress(gDemo,{});
 dcBench(gDemo,0,-1,5.4);
 dcDyn.halves.demo=dcHalves(gDemo,0,DECK+0.98,-1,0.74);
 dcDyn.screw.demo=dcDyn.halves.demo.screw;dcDyn.glows.demo=dcDyn.halves.demo.glow;
 // the required safety shims, untouched on the bench corner
 const shims=new THREE.Group();shims.position.set(-2.55,DECK+0.98,-0.55);gDemo.add(shims);
 for(let i=0;i<3;i++){const w=add(tbox(0.72,0.09,0.3,1),dcBrass,i*0.07,0.05+i*0.1,0,shims,{cast:false});w.rotation.z=0.1;w.rotation.y=i*0.35;}
 dcDyn.shims=shims;
 dcGeiger(gDemo,2.45,DECK+0.98,-0.9,-0.3);
 add(tbox(1.1,0.07,0.8,1),dcCream,2.6,DECK+1.02,-1.5,gDemo,{cast:false}).rotation.y=-0.25;
 for(let i=0;i<2;i++)add(tbox(0.85,0.34,0.55,1),dcTung,-2.7,DECK+1.16+i*0.35,-1.55,gDemo,{cast:false});}
// S5 — close-up: the screwdriver slips, halves close, blue flash
const gSlip=grp(0,60);
{dcRoom(gSlip,{wall:dcWallD,floor:dcFloorD,win:dcWinDay,windows:[4.4]});
 dcLabDress(gSlip,{});
 dcBench(gSlip,0,-1,5.8);
 dcDyn.halves.slip=dcHalves(gSlip,-0.3,DECK+0.98,-1,0.98);
 dcDyn.screw.slip=dcDyn.halves.slip.screw;dcDyn.glows.slip=dcDyn.halves.slip.glow;
 dcGeiger(gSlip,-2.7,DECK+0.98,-0.8,0.35);
 const shims2=new THREE.Group();shims2.position.set(2.75,DECK+0.98,-0.6);gSlip.add(shims2);
 for(let i=0;i<3;i++){const w=add(tbox(0.72,0.09,0.3,1),dcBrass,i*0.07,0.05+i*0.1,0,shims2,{cast:false});w.rotation.y=i*0.35;}}
// S6 — he knocks the halves apart and shields the seven
const gKnock=grp(60,60);
{dcRoom(gKnock,{});dcLabDress(gKnock,{});
 dcBench(gKnock,0,-1,5.4);
 dcDyn.halves.knock=dcHalves(gKnock,0,DECK+0.98,-1,0.74);
 dcDyn.screw.knock=dcDyn.halves.knock.screw;dcDyn.glows.knock=dcDyn.halves.knock.glow;
 dcGeiger(gKnock,2.45,DECK+0.98,-0.9,-0.3);
 add(tbox(1.1,0.07,0.8,1),dcCream,-2.6,DECK+1.02,-1.4,gKnock,{cast:false}).rotation.y=0.4;}
// S7 — hospital, nine days
const gHosp9=grp(120,60);
{dcHospital(gHosp9,'9',true);}
// S8 — remote-controlled arm lowers the core into the crucible
const gRemote=grp(180,60);
{dcRoom(gRemote,{wall:dcWallD,floor:dcFloorD,win:dcWinDay,windows:[6.5]});
 dcLabDress(gRemote,{board:false});
 // foundry corner: brick furnace + crucible with molten surface
 const furn=new THREE.Group();furn.position.set(-1.3,DECK,-2.2);gRemote.add(furn);
 add(tbox(3.4,2.6,3.0,2),dcBrick,0,1.3,0,furn);
 add(tbox(1.7,1.5,0.3,1),dcDark,0,1.05,1.55,furn,{cast:false});
 const mouth=add(new THREE.PlaneGeometry(1.45,1.25),new THREE.MeshBasicMaterial({color:'#ff8a20',fog:false}),0,1.05,1.72,furn,{cast:false});
 mouth.userData.ndSkip=true;
 const chim=add(new THREE.CylinderGeometry(0.42,0.52,3.4,12),dcBrick,0.9,4.2,-0.6,furn);
 add(new THREE.CylinderGeometry(0.56,0.56,0.3,12),dcIron,0.9,5.95,-0.6,furn,{cast:false});
 // crucible on a stand in front of the furnace
 const cruc=new THREE.Group();cruc.position.set(-1.0,DECK,0.9);gRemote.add(cruc);
 add(new THREE.CylinderGeometry(0.95,0.7,1.5,16),dcDark,0,1.15,0,cruc);
 add(new THREE.TorusGeometry(0.95,0.09,8,24),dcIron,0,1.9,0,cruc,{cast:false}).rotation.x=Math.PI/2;
 const molten=add(new THREE.CylinderGeometry(0.84,0.84,0.1,20),dcMolten.clone(),0,1.88,0,cruc,{cast:false});
 molten.userData.ndSkip=true;dcDyn.crucibleGlow=molten;
 for(const[lx,lz]of[[-0.7,-0.7],[0.7,-0.7],[-0.7,0.7],[0.7,0.7]])
  add(tbox(0.14,0.45,0.14,1),dcIron,lx,0.22,lz,cruc);
 dcDyn.flames=makeFlames(gRemote,[[-1.0,DECK+1.95,0.9,1.5],[-1.55,DECK+1.9,0.7,1.0],[-0.45,DECK+1.9,1.1,1.0]]);
 dcDyn.smoke=makeSmoke(gRemote,[[-1.0,DECK+4.6,0.9,3.2],[-0.4,DECK+6.4,-2.8,3.6]]);
 // remote arm: pedestal, shoulder, upper arm, forearm (dynamic), gripper + core
 const arm=new THREE.Group();arm.position.set(2.0,DECK,0.9);gRemote.add(arm);
 add(new THREE.CylinderGeometry(0.75,0.95,0.5,16),dcIron,0,0.25,0,arm);
 add(tbox(0.85,2.5,0.85,1),dcSteel,0,1.7,0,arm);
 add(new THREE.SphereGeometry(0.4,16,12),dcSteel,0,3.05,0,arm);
 const upper=new THREE.Group();upper.position.set(0,3.05,0);arm.add(upper);
 const ua=add(tbox(3.6,0.3,0.3,1),dcSteel,-1.6,0.35,0,upper);ua.rotation.z=0.18;
 add(new THREE.SphereGeometry(0.3,14,10),dcSteel,-3.0,0.68,0,upper);
 const fore=new THREE.Group();fore.position.set(-3.0,0.68,0);upper.add(fore);
 add(tbox(0.34,1.5,0.34,1),dcSteel,0,-0.65,0,fore);
 for(const gx of[-0.42,0.42]){
  const claw=add(tbox(0.12,0.95,0.12,1),dcIron,gx,-1.25,0,fore,{cast:false});claw.rotation.z=gx>0?-0.35:0.35;}
 const gripCore=add(new THREE.SphereGeometry(0.52,22,16),dcSteel,0,-1.15,0,fore);
 dcDyn.arm=upper;dcDyn.armFore=fore;dcDyn.gripCore=gripCore;
 // control booth: glass screen + console with levers and gauges (operator behind)
 const booth=new THREE.Group();booth.position.set(2.15,DECK,-3.4);gRemote.add(booth);
 add(tbox(3.2,0.18,1.1,1),dcWood,0,1.5,0.9,booth);
 add(tbox(3.2,1.5,0.9,1),dcWoodD,0,0.75,0.95,booth,{cast:false});
 const glass=add(new THREE.PlaneGeometry(3.4,2.6),new THREE.MeshBasicMaterial({color:'#bcd8e8',transparent:true,opacity:0.18,fog:false,depthWrite:false,side:THREE.DoubleSide}),0,2.9,0.35,booth,{cast:false});
 glass.userData.ndSkip=true;
 for(const gx of[-1.7,0,1.7])add(tbox(0.12,2.7,0.12,1),dcIron,gx,2.9,0.35,booth,{cast:false});
 add(tbox(3.55,0.14,0.14,1),dcIron,0,4.28,0.35,booth,{cast:false});
 for(const lx of[-0.9,0,0.9]){
  strut([lx,1.58,0.9],[lx,2.15,0.72],0.045,dcSteel,booth);
  add(new THREE.SphereGeometry(0.11,10,8),dcRed,lx,2.18,0.7,booth,{cast:false});}
 for(const gx of[-1.25,1.25]){
  add(new THREE.CylinderGeometry(0.3,0.3,0.08,18),dcCream,gx,1.85,0.48,booth,{cast:false}).rotation.x=Math.PI/2.6;}
 // floor warning stripes + ingot moulds + barrels
 for(let i=0;i<6;i++)add(tbox(0.7,0.04,0.34,1),i%2?dcGold:dcDark,-3.6+i*1.05,DECK+0.03,2.9,gRemote,{cast:false}).rotation.y=0.5;
 for(let i=0;i<3;i++)add(tbox(1.15,0.4,0.6,1),dcIronL,4.6,DECK+0.2+i*0.42,1.8,gRemote,{cast:false});
 barrel(gRemote,-6.2,2.6,1.1);barrel(gRemote,-7.3,1.9,0.95);barrel(gRemote,6.4,3.0,1.05);
 dcGeiger(gRemote,2.15,DECK+1.6,-2.35,0);}
const dcGroups={hook:gHook,bricks:gBricks,hosp25:gHosp25,demo:gDemo,slip:gSlip,knock:gKnock,hosp9:gHosp9,remote:gRemote};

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
  for (const [id, g] of Object.entries(dcGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  moonMesh.visible = false;
  // hanging lamps sway gently; clock minute hands creep; Geiger needles jitter
  dcDyn.lamps.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.06 + i * 1.7) * 0.045; g.rotation.x = Math.cos(f * 0.05 + i) * 0.03; });
  dcDyn.clockHands.forEach((h, i) => { h.rotation.z = -0.6 - f * 0.012 - i * 0.8; });
  const needleK = S.needleK ?? 0.25;
  dcDyn.needles.forEach((n, i) => {
    n.rotation.z = 0.85 - 1.7 * needleK + Math.sin(f * 1.7 + i * 2.3) * 0.055 * (0.3 + needleK);
  });
  const setGlow = (glow, k) => {
    if (!glow) return;
    glow.visible = k > 0.02;
    if (glow.visible) {
      glow.material.opacity = 0.85 * k * (0.85 + 0.15 * S.flickerK);
      const s = 0.7 + 0.5 * k;
      glow.scale.set(s, s, s);
    }
  };
  // S2: the brick drops onto the assembly, blue glow pulses
  if (dcDyn.brick) {
    const k = S.brickK || 0;
    dcDyn.brick.position.set(-0.8 + 0.65 * k, DECK + 3.05 - 0.62 * k * k, -0.85 - 0.1 * k);
    dcDyn.brick.rotation.y = 0.25 - 0.2 * k;
    dcDyn.brick.rotation.z = 0.12 * k;
  }
  setGlow(dcDyn.brickGlow, S.id === 'bricks' ? (S.glowK || 0) : 0);
  // half-spheres: gap closes (demo/slip), screwdriver slips out, halves knocked apart
  for (const id of ['demo', 'slip', 'knock']) {
    const H = dcDyn.halves[id];
    if (!H) continue;
    const active = S.id === id;
    const closeK = active ? (S.closeK || 0) : 0;
    const knockK = id === 'knock' && active ? (S.knockK || 0) : 0;
    H.top.position.set(knockK * 2.05, H.topY0 - closeK * 0.57 - knockK * 0.97, knockK * 0.35);
    H.top.rotation.z = knockK * 0.45;
    const screw = H.screw;
    if (id === 'slip' && active) {
      const slipK = S.slipK || 0;
      const tremble = slipK < 0.05 ? Math.sin(f * 2.2) * 0.012 : 0;
      screw.position.set(0.55 + slipK * 0.95, 1.34 + tremble - slipK * slipK * 1.18, 0.55 + slipK * 0.45);
      screw.rotation.z = -slipK * 0.85;
      screw.rotation.y = -0.7 - slipK * 0.5;
    } else if (id === 'knock' && active) {
      screw.position.set(0.55 + knockK * 0.8, 1.34 - knockK * knockK * 1.2, 0.55 + knockK * 0.5);
      screw.rotation.z = -knockK * 0.7;
    } else {
      screw.position.set(0.55, 1.34, 0.55);
      screw.rotation.z = 0; screw.rotation.y = -0.7;
    }
    setGlow(H.glow, active ? (S.glowK || 0) : 0);
  }
  // S8: remote arm lowers the core into the crucible; it melts down
  const armK = S.id === 'remote' ? (S.armK || 0) : 0;
  const meltK = S.id === 'remote' ? (S.meltK || 0) : 0;
  if (dcDyn.arm) dcDyn.arm.rotation.z = armK * 0.16;
  if (dcDyn.armFore) dcDyn.armFore.rotation.z = -armK * 0.05;
  if (dcDyn.gripCore) {
    dcDyn.gripCore.position.y = -1.15 - meltK * 0.34;
    dcDyn.gripCore.scale.set(1 - meltK * 0.25, 1 - meltK * 0.78, 1 - meltK * 0.25);
  }
  if (dcDyn.crucibleGlow) {
    const c = 0.75 + 0.25 * S.flickerK + meltK * 0.4;
    dcDyn.crucibleGlow.material.color.setRGB(1, 0.42 + 0.18 * c, 0.1);
    dcDyn.crucibleGlow.scale.set(1 + meltK * 0.12, 1 + meltK * 1.6, 1 + meltK * 0.12);
  }
  const setFlames = (list, op, lean) => {
    if (!list) return;
    for (const g of list) {
      g.visible = op > 0.01;
      if (!g.visible) continue;
      g.userData.outer.opacity = op * (0.85 + 0.15 * S.flickerK);
      g.userData.inner.opacity = op * (0.9 + 0.1 * S.flickerK);
      const s = g.userData.baseScale * (0.92 + 0.16 * S.flickerK);
      g.scale.set(s, s * (1 + 0.1 * S.flickerK), s);
      g.rotation.z = lean;
    }
  };
  const driveSmoke = (list, k) => {
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const g = list[i]; g.visible = k > 0.02;
      if (g.visible) {
        for (const m of g.children) m.material.opacity = 0.2 * k;
        if (g.userData.baseY === undefined) g.userData.baseY = g.position.y;
        g.position.y = g.userData.baseY + ((f % 90) / 90) * 1.5;
        g.scale.setScalar(g.userData.baseScale * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
      }
    }
  };
  setFlames(dcDyn.flames, S.id === 'remote' ? 0.55 + meltK * 0.45 : 0, 0.03 * Math.sin(f * 0.09));
  driveSmoke(dcDyn.smoke, S.id === 'remote' ? 0.45 + meltK * 0.55 : 0);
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


