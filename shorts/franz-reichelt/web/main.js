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






// ---- Franz Reichelt world ----
// Paris 1912, 10 shots. Stations: permit(0,0) instead(60,0) tailor(120,0) dummy(180,0)
// leg(0,60) arrive(60,60) stop(120,60) leap(180,60) limp(0,120) permitclose(60,120).
// Diegetic text: DUMMY permit, 1911, 4 FEB 1912, 57 m.
const frGrass=texM(P.grass(6),24,24,'#8fae62'),frCobble=texM(P.cobbles(42),16,12,'#b8b0a2'),
frPlank=texM(P.planks(1),2,2,'#9a7a52'),frPlankD=texM(P.planks(1),2,2,'#6e5236'),
frWall=toon({color:'#e6d7b4'}),frWall2=toon({color:'#d8c6a0'}),frStone=texM(P.stone(4),4,3,'#c4b49c'),
frStoneD=texM(P.stone(4),4,3,'#a08e72'),frIron=toon({color:'#6a4a36'}),frIronD=toon({color:'#4a3428'}),
frDark=toon({color:'#2a2622'}),frCream=toon({color:'#f0e6cc'}),frWhite=toon({color:'#f6f2e6'}),
frRed=toon({color:'#b8282b'}),frTrunk=toon({color:'#5a4030'}),frGold=toon({color:'#d9a845'}),
frFabric=toon({color:'#c8b088'}),frFabricD=toon({color:'#9a7c54'}),frBlue=toon({color:'#3a5a8a'}),
frRoof=toon({color:'#5a6a7e'}),frHill=toon({color:'#7a9a58'}),
frWinDay=new THREE.MeshBasicMaterial({color:'#bcd8e8',fog:true}),
frWin=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
frFlashM=()=>new THREE.MeshBasicMaterial({color:'#fff6d8',transparent:true,opacity:0,fog:false,depthWrite:false}),
frDyn={flags:[],birds:[],stamp:null,needle:null,crutch:null,flashes:[],bunting:[],puffs:[]};
const frSign=(text,w,h,x,y,z,p,bg='#f2e6c8',fg='#2b2118')=>{const c=document.createElement('canvas');c.width=1024;c.height=320;
 const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,1024,320);g.strokeStyle='#3a2c1c';g.lineWidth=22;g.strokeRect(14,14,996,292);
 g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';let fs=170;g.font=`bold ${fs}px DejaVu Sans, sans-serif`;
 while(g.measureText(text).width>920&&fs>30){fs-=8;g.font=`bold ${fs}px DejaVu Sans, sans-serif`;}
 g.fillText(text,512,168);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:P.tex(c),fog:true}));
 m.position.set(x,y,z);p.add(m);return m;};
const frPermit=(p,x,y,z,s=1,circled=false)=>{const c=document.createElement('canvas');c.width=768;c.height=1024;
 const g=c.getContext('2d');g.fillStyle='#f6ecd2';g.fillRect(0,0,768,1024);g.strokeStyle='#3a2c1c';g.lineWidth=16;g.strokeRect(22,22,724,980);
 g.fillStyle='#2b2118';g.textAlign='center';g.font='bold 74px DejaVu Serif, serif';g.fillText('PERMIT',384,120);
 g.strokeStyle='#8a7a5c';g.lineWidth=6;g.beginPath();g.moveTo(90,175);g.lineTo(678,175);g.stroke();
 g.fillStyle='#5a4c38';for(let i=0;i<6;i++)g.fillRect(110,235+i*62,548-(i%3)*90,20);
 g.fillStyle='#2b2118';g.font='bold 118px DejaVu Sans, sans-serif';g.fillText('DUMMY',384,735);
 if(circled){g.strokeStyle='#b8282b';g.lineWidth=26;g.beginPath();g.ellipse(384,725,300,112,-0.04,0,7);g.stroke();}
 g.strokeStyle='#3a5a8a';g.lineWidth=10;g.beginPath();g.arc(590,895,72,0,7);g.stroke();
 g.fillStyle='#3a5a8a';g.font='bold 44px DejaVu Sans, sans-serif';g.fillText('OK',590,910);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(1.55*s,2.07*s),new THREE.MeshBasicMaterial({map:P.tex(c),fog:true}));
 m.position.set(x,y,z);p.add(m);
 add(tbox(1.7*s,2.2*s,0.09,1),frPlankD,x,y,z-0.07,p,{cast:false});return m;};
const frBirds=(p,n=4,y=9)=>{for(let i=0;i<n;i++){const b=bird(p,-7+i*3.6,y+1.1+((i*7)%3)*0.7,-16-(i%2)*3,0.55);
 b.userData.baseX=-7+i*3.6;b.userData.baseY=b.position.y;b.userData.ph=i*1.9;frDyn.birds.push(b);}};
const frPuffs=(p,spots)=>{for(const[x,y,z,s]of spots){const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 for(let i=0;i<3;i++){const m=add(new THREE.SphereGeometry(0.55,10,8),
  new THREE.MeshBasicMaterial({color:'#f2f4f6',transparent:true,opacity:.85,fog:true,depthWrite:false}),(i-1)*0.55,i*0.22,0,g,{cast:false});
  m.scale.y=0.6;m.userData.ndSkip=true;}
 g.userData.baseX=x;g.userData.baseY=y;g.userData.ph=x*1.7+z;g.scale.setScalar(s);frDyn.puffs.push(g);}};
const frFlag=(p,x,z,h=5.4)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(0.06,0.09,h,8),frTrunk,0,h/2,0,g);
 add(new THREE.SphereGeometry(0.13,9,7),frGold,0,h+0.1,0,g,{cast:false});
 const fl=new THREE.Group();fl.position.set(0.05,h-0.5,0);g.add(fl);
 add(tbox(0.55,1.05,0.05,1),frBlue,0.3,0,0,fl,{cast:false});
 add(tbox(0.55,1.05,0.05,1),frWhite,0.86,0,0,fl,{cast:false});
 add(tbox(0.55,1.05,0.05,1),frRed,1.42,0,0,fl,{cast:false});
 fl.userData.ph=x*1.7+z;frDyn.flags.push(fl);return g;};
const frLamp=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(0.09,0.14,3.4,8),frDark,0,1.7,0,g);
 add(tbox(0.55,0.7,0.55,1),frDark,0,3.75,0,g,{cast:false});
 const bulb=add(new THREE.SphereGeometry(0.24,11,9),frWin,0,3.75,0,g,{cast:false});bulb.userData.ndSkip=true;
 add(new THREE.ConeGeometry(0.48,0.45,4),frDark,0,4.3,0,g,{cast:false}).rotation.y=Math.PI/4;return g;};
const frCamera=(p,x,z,ry=0,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;g.scale.setScalar(s);p.add(g);
 for(const[lx,lz]of[[-0.45,0.3],[0.45,0.3],[0,-0.5]])strut([0,1.55,0],[lx,0,lz],0.05,frTrunk,g);
 add(tbox(0.95,0.85,0.95,1),frPlankD,0,1.95,0,g);
 add(tbox(1.05,0.14,1.05,1),frDark,0,2.45,0,g,{cast:false});
 const lens=add(new THREE.CylinderGeometry(0.26,0.32,0.55,14),frDark,0,1.95,0.68,g,{cast:false});lens.rotation.x=Math.PI/2;
 const glass=add(new THREE.CircleGeometry(0.2,14),frWinDay,0,1.95,0.97,g,{cast:false});glass.userData.ndSkip=true;
 strut([0.55,2.5,0],[0.95,3.15,0],0.04,frDark,g);
 const fl=add(new THREE.SphereGeometry(0.34,10,8),frFlashM(),0.98,3.22,0,g,{cast:false});
 fl.userData.ndSkip=true;fl.userData.ph=x*2.3+z;frDyn.flashes.push(fl);
 add(new THREE.SphereGeometry(0.13,9,7),frWhite,0.98,3.22,0,g,{cast:false});return g;};
// Eiffel lattice: tapered legs, X braces, rungs, platform + railing, upper taper + spire.
// baseY = platform deck level for platform shots; ground shots pass DECK.
const frTower=(p,x,z,s=1,baseY=DECK,full=true)=>{const g=new THREE.Group();g.position.set(x,baseY,z);g.scale.setScalar(s);p.add(g);
 const legX=y=>3.3-(y/7.2)*2.15; // half-width at height y (0..7.2)
 for(const sd of[-1,1]){
  strut([sd*3.3,-0.2,0],[sd*1.15,7.2,0],0.21,frIron,g);
  strut([sd*3.3,-0.2,-1.6],[sd*1.15,7.2,-1.6],0.17,frIronD,g);
  strut([sd*3.3,-0.2,0],[sd*3.3,-0.2,-1.6],0.14,frIronD,g);
  add(tbox(1.15,0.55,2.1,1),frStoneD,sd*3.3,-0.05,-0.8,g);}
 for(let i=0;i<6;i++){const y0=i*1.2,y1=y0+1.2;
  strut([-legX(y0),y0,0],[legX(y0),y0,0],0.09,frIron,g);
  strut([-legX(y0),y0,0],[legX(y1),y1,0],0.065,frIronD,g);
  strut([legX(y0),y0,0],[-legX(y1),y1,0],0.065,frIronD,g);
  strut([-legX(y0),y0,-1.6],[legX(y1),y1,-1.6],0.055,frIronD,g);
  strut([legX(y0),y0,-1.6],[-legX(y1),y1,-1.6],0.055,frIronD,g);}
 // arch between legs
 for(let i=0;i<9;i++){const a0=Math.PI*i/9,a1=Math.PI*(i+1)/9;
  strut([Math.cos(a0)*2.75,0.4+Math.sin(a0)*2.5,0],[Math.cos(a1)*2.75,0.4+Math.sin(a1)*2.5,0],0.11,frIron,g);}
 // first platform deck + railing
 add(tbox(4.3,0.32,3.1,1),frIronD,0,7.35,-0.8,g);
 for(let i=0;i<=12;i++)add(tbox(0.07,0.95,0.07,1),frIron,-2.05+i*0.34,8.0,0.68,g,{cast:false});
 strut([-2.1,8.48,0.68],[2.1,8.48,0.68],0.05,frIron,g);
 strut([-2.1,8.05,0.68],[2.1,8.05,0.68],0.035,frIron,g);
 if(full){ // taper above platform to spire
  for(const sd of[-1,1]){strut([sd*1.35,7.5,-0.8],[sd*0.32,12.6,-0.8],0.15,frIron,g);}
  for(let i=0;i<4;i++){const y0=7.9+i*1.2,w0=1.28-i*0.24,w1=w0-0.24;
   strut([-w0,y0,-0.8],[w0,y0,-0.8],0.07,frIron,g);
   strut([-w0,y0,-0.8],[w1,y0+1.2,-0.8],0.055,frIronD,g);
   strut([w0,y0,-0.8],[-w1,y0+1.2,-0.8],0.055,frIronD,g);}
  add(tbox(1.5,0.28,1.5,1),frIronD,0,12.75,-0.8,g);
  strut([0,12.9,-0.8],[0,15.2,-0.8],0.09,frIron,g);
  add(new THREE.SphereGeometry(0.22,10,8),frGold,0,15.35,-0.8,g,{cast:false});}
 return g;};
// platform station: deck floor at DECK, lattice behind, railing behind actors, Paris below
const frPlatform=(p)=>{ground(p,17,9.5,frPlankD,0,0.35);
 ground(p,42,22,frGrass,0,-16,DECK-4.6);
 hill(p,-14,-24,12,5,frHill);hill(p,14,-25,13,6,frHill);
 for(let i=0;i<7;i++){const hx=-11+i*3.7;
  add(tbox(2.9,2.4,2.4,1),i%2?frWall:frWall2,hx,DECK-3.35,-14.5-(i%2)*2.2,p,{cast:false});
  const rf=add(tbox(3.3,0.55,2.8,1),frRoof,hx,DECK-1.95,-14.5-(i%2)*2.2,p,{cast:false});rf.rotation.z=(i%3-1)*0.07;
  const wn=add(tbox(0.5,0.65,0.08,1),frWin,hx-0.6,DECK-3.45,-13.25-(i%2)*2.2,p,{cast:false});wn.userData.ndSkip=true;}
 frTower(p,0,-4.9,0.98,DECK-2.35,true);
 // railing behind actors + side returns
 for(let i=0;i<=18;i++)add(tbox(0.08,1.15,0.08,1),frIron,-4.6+i*0.51,DECK+0.58,-1.85,p,{cast:false});
 strut([-4.7,DECK+1.18,-1.85],[4.7,DECK+1.18,-1.85],0.055,frIron,p);
 strut([-4.7,DECK+0.62,-1.85],[4.7,DECK+0.62,-1.85],0.04,frIron,p);
 for(const sd of[-1,1]){for(let i=0;i<5;i++)add(tbox(0.08,1.15,0.08,1),frIron,sd*4.6,DECK+0.58,-1.4+i*0.85,p,{cast:false});
  strut([sd*4.6,DECK+1.18,-1.85],[sd*4.6,DECK+1.18,2.0],0.055,frIron,p);}
 frFlag(p,-3.55,-1.5,5.6);frLamp(p,3.85,-1.35,0.92);
 crate(p,-3.9,DECK,1.25,0.9,0.3);crate(p,4.0,DECK,1.35,0.85,-0.25);barrel(p,4.55,0.35,0.9);
 frPuffs(p,[[-6.5,DECK+6.8,-13,1.5],[6.8,DECK+7.6,-14,1.7],[0.5,DECK+8.6,-16,1.9]]);
 frBirds(p,4,9.5);return p;};
const frRoom=(p,winTower=false)=>{ground(p,14,12,frPlankD,0,-0.3);
 const rug=ground(p,7.5,5,texM(P.rugPattern(40),1,1),0,0.3,DECK+0.025);rug.receiveShadow=true;
 add(tbox(14,7.4,0.35,2),frWall,0,DECK+3.7,-4.6,p);
 add(tbox(0.35,7.4,11.5,2),frWall2,-6.4,DECK+3.7,-0.2,p);
 add(tbox(0.35,7.4,11.5,2),frWall2,6.4,DECK+3.7,-0.2,p);
 add(tbox(14,0.35,11.5,2),frPlankD,0,DECK+7.35,-0.2,p);
 for(let i=0;i<4;i++)add(tbox(14,0.28,0.32,1),frTrunk,0,DECK+7.0,-3.8+i*2.4,p,{cast:false});
 add(tbox(14,1.1,0.12,1),frPlankD,0,DECK+0.55,-4.38,p,{cast:false});
 // tall window with Paris / tower view
 const winG=new THREE.Group();winG.position.set(-3.4,DECK+4.15,-4.32);p.add(winG);
 add(tbox(2.7,3.4,0.14,1),frTrunk,0,0,0,winG,{cast:false});
 const pane=add(new THREE.PlaneGeometry(2.4,3.1),frWinDay,0,0,0.09,winG,{cast:false});pane.userData.ndSkip=true;
 if(winTower){for(const sd of[-1,1])strut([sd*0.85,-1.5,0.13],[sd*0.16,1.35,0.13],0.055,frIronD,winG);
  for(let i=0;i<4;i++){const y=-1.05+i*0.68,w=0.74-i*0.17;
   strut([-w,y,0.13],[w,y,0.13],0.035,frIronD,winG);
   strut([-w,y,0.13],[w-0.17,y+0.68,0.13],0.028,frIronD,winG);
   strut([w,y,0.13],[-w+0.17,y+0.68,0.13],0.028,frIronD,winG);}
  strut([0,1.35,0.13],[0,1.62,0.13],0.04,frIronD,winG);}
 else for(const[hx,hs]of[[-0.75,0.9],[0.1,1.15],[0.8,0.8]]){
  add(tbox(0.72,1.0*hs,0.06,1),frWall2,hx,-1.05+0.5*hs,0.12,winG,{cast:false});
  add(tbox(0.85,0.3,0.06,1),frRoof,hx,-0.02+0.5*hs,0.12,winG,{cast:false});}
 add(tbox(0.09,3.1,0.06,1),frTrunk,0,0,0.17,winG,{cast:false});
 add(tbox(2.4,0.09,0.06,1),frTrunk,0,0.2,0.17,winG,{cast:false});
 return p;};
const frDesk=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 add(tbox(4.6,0.16,1.8,1),frPlankD,0,1.24,0,g);
 for(const[lx,lz]of[[-2.1,-0.75],[2.1,-0.75],[-2.1,0.75],[2.1,0.75]])add(tbox(0.16,1.3,0.16,1),frTrunk,lx,0.65,lz,g);
 add(tbox(1.3,1.05,1.6,1),frPlank,-1.65,0.74,0,g,{cast:false});
 add(tbox(1.3,1.05,1.6,1),frPlank,1.65,0.74,0,g,{cast:false});
 for(let i=0;i<4;i++){const pp=add(new THREE.PlaneGeometry(0.72,0.98),i%2?frCream:frWhite,
   -1.85+i*0.45,1.345,-0.4+(i%2)*0.55,g,{cast:false});pp.rotation.x=-Math.PI/2;pp.rotation.z=(i-2)*0.18;}
 const lampB=add(new THREE.CylinderGeometry(0.24,0.3,0.12,12),frDark,1.85,1.45,-0.55,g,{cast:false});
 strut([1.85,1.5,-0.55],[1.6,2.35,-0.42],0.05,frDark,g);
 const shade=add(new THREE.ConeGeometry(0.5,0.55,16,1,true),toon({color:'#3a6a4a'}),1.52,2.5,-0.38,g,{cast:false});shade.rotation.z=0.32;
 const bulb=add(new THREE.SphereGeometry(0.17,11,9),frWin,1.44,2.36,-0.34,g,{cast:false});bulb.userData.ndSkip=true;
 for(let i=0;i<3;i++)add(tbox(0.66-i*0.07,0.16,0.48,1),toon({color:['#7a2a2a','#2e4a6a','#4a5e3a'][i]}),
   -2.0,1.48+i*0.17,0.55,g,{cast:false}).rotation.y=i*0.14;
 add(new THREE.CylinderGeometry(0.16,0.19,0.22,12),frDark,1.15,1.52,0.6,g,{cast:false});
 return g;};
const frParis=(p)=>{ground(p,38,28,frCobble,0,-4);
 ground(p,20,13,frGrass,0,-9.5,DECK+0.015);
 hill(p,-14,-19,12,5.5,frHill);hill(p,14,-20,13,6.5,frHill);
 for(let i=0;i<6;i++){const hx=-13.5+i*5.4;if(Math.abs(hx)<4.6)continue;
  add(tbox(4.2,3.6+(i%3)*0.7,3.2,1),i%2?frWall:frWall2,hx,DECK+1.8+(i%3)*0.35,-12.5-(i%2)*2.5,p);
  gableRoof(4.5,1.25,3.5,frRoof,hx,DECK+3.6+(i%3)*0.7,-12.5-(i%2)*2.5,p,frWall);
  for(const wx of[-1.15,0,1.15]){const wn=add(tbox(0.62,0.95,0.08,1),i%2?frWin:frWinDay,hx+wx,DECK+2.15+(i%3)*0.35,-10.85-(i%2)*2.5,p,{cast:false});wn.userData.ndSkip=true;}}
 leafy(p,-6.2,-2.2,1.15);leafy(p,6.4,-2.0,1.05);leafy(p,-8.6,-6,1.3);leafy(p,8.8,-6.5,1.2);
 frLamp(p,-4.9,0.9);frLamp(p,5.0,0.9);
 tufts(p,14,7,4);flowers(p,10,6);
 frPuffs(p,[[-7,DECK+7.4,-15,1.6],[7.2,DECK+8.2,-16,1.8],[0,DECK+9.2,-18,2.0]]);
 frBirds(p,4,9.5);return p;};
// S1 — permit office: stamp comes down, DUMMY permit propped on desk
const gPermit=grp(0,0);{frRoom(gPermit,true);
 frDesk(gPermit,0,-0.75,1.08);
 frPermit(gPermit,0,DECK+2.62,-1.55,1.02,false);
 const stamp=new THREE.Group();stamp.position.set(0.95,DECK+2.35,-0.35);stamp.scale.setScalar(1.45);gPermit.add(stamp);frDyn.stamp=stamp;
 add(new THREE.CylinderGeometry(0.3,0.34,0.2,14),frDark,0,-0.28,0,stamp,{cast:false});
 add(new THREE.CylinderGeometry(0.1,0.14,0.42,10),frTrunk,0,0.02,0,stamp,{cast:false});
 add(new THREE.SphereGeometry(0.17,11,9),frPlankD,0,0.32,0,stamp,{cast:false});
 const seal=add(new THREE.CylinderGeometry(0.3,0.3,0.035,18),frRed,0.95,DECK+1.42,-0.35,gPermit,{cast:false});
 for(const[cx,ry]of[[-5.5,0.1],[5.55,-0.08]]){
  const cab=new THREE.Group();cab.position.set(cx,DECK,-3.1);cab.rotation.y=ry;gPermit.add(cab);
  add(tbox(1.4,3.3,1.0,1),toon({color:'#4a5a6a'}),0,1.65,0,cab);
  for(let i=0;i<4;i++){add(tbox(1.16,0.64,0.05,1),toon({color:'#5a6c7e'}),0,0.52+i*0.76,0.52,cab,{cast:false});
   add(tbox(0.44,0.07,0.06,1),frDark,0,0.52+i*0.76,0.57,cab,{cast:false});}}
 frSign('1912',1.7,0.54,2.35,DECK+5.15,-4.36,gPermit);
 const map=add(new THREE.PlaneGeometry(2.6,1.95),new THREE.MeshBasicMaterial({map:P.tex(P.mapGround(65)),color:'#c8d0ae',fog:true}),3.15,DECK+3.55,-4.36,gPermit,{cast:false});
 map.userData.ndSkip=true;add(tbox(2.8,2.15,0.08,1),frTrunk,3.15,DECK+3.55,-4.43,gPermit,{cast:false});
 crate(gPermit,-4.9,DECK,1.6,0.95,0.3);barrel(gPermit,5.1,1.7,0.9);
 // folded parachute fabric pile by the dummy
 const pile=add(new THREE.SphereGeometry(0.85,13,9),frFabric,2.75,DECK+0.32,-0.55,gPermit,{cast:false});pile.scale.y=0.5;
 const pile2=add(new THREE.SphereGeometry(0.6,12,8),frFabricD,2.45,DECK+0.55,-0.5,gPermit,{cast:false});pile2.scale.y=0.5;}
// S2 — platform silhouette, arms spread in the open suit
const gInstead=grp(60,0);{frPlatform(gInstead);}
// S3 — tailor shop: sewing table, biplane sketch, fabric, mannequin
const gTailor=grp(120,0);{frRoom(gTailor,false);
 const table=frDesk(gTailor,-0.55,-0.85,1.05);
 // big fabric sheet on table + animated needle
 const sheet=add(tbox(2.5,0.09,1.35,1),frFabric,-0.75,DECK+1.48,-0.75,gTailor,{cast:false});sheet.rotation.y=0.08;
 for(let i=0;i<4;i++)add(tbox(2.3,0.035,0.07,1),frFabricD,-0.75,DECK+1.54,-1.2+i*0.32,gTailor,{cast:false});
 const needle=new THREE.Group();needle.position.set(-1.15,DECK+1.95,-0.72);gTailor.add(needle);frDyn.needle=needle;
 strut([0,0.42,0],[0.1,-0.3,0],0.035,toon({color:'#c9cfd6'}),needle);
 add(new THREE.SphereGeometry(0.09,9,7),frRed,0,0.48,0,needle,{cast:false});
 strut([0.02,0.4,0],[-0.55,0.95,0.1],0.02,frRed,needle);
 // sewing machine silhouette left of table
 const sm=new THREE.Group();sm.position.set(-2.85,DECK+1.42,-0.9);gTailor.add(sm);
 add(tbox(1.05,0.16,0.6,1),frDark,0,0.08,0,sm,{cast:false});
 add(tbox(0.24,0.72,0.5,1),frDark,-0.38,0.5,0,sm,{cast:false});
 add(tbox(1.0,0.3,0.46,1),frDark,0.02,0.92,0,sm,{cast:false});
 add(new THREE.TorusGeometry(0.3,0.06,8,20),frGold,0.58,0.72,0,sm,{cast:false});
 // biplane sketch board on back wall
 const c=document.createElement('canvas');c.width=1024;c.height=640;const g=c.getContext('2d');
 g.fillStyle='#f2e6c8';g.fillRect(0,0,1024,640);g.strokeStyle='#3a2c1c';g.lineWidth=20;g.strokeRect(14,14,996,612);
 g.strokeStyle='#2e3a4a';g.lineWidth=15;g.lineCap='round';
 g.beginPath();g.moveTo(150,360);g.lineTo(850,320);g.stroke();
 g.beginPath();g.moveTo(300,215);g.lineTo(760,185);g.stroke();
 g.beginPath();g.moveTo(330,455);g.lineTo(720,430);g.stroke();
 for(const sx of[380,520,660]){g.beginPath();g.moveTo(sx,205);g.lineTo(sx-18,445);g.stroke();}
 g.beginPath();g.arc(865,318,62,0,7);g.stroke();
 g.beginPath();g.moveTo(160,360);g.lineTo(95,255);g.lineTo(210,300);g.stroke();
 g.strokeStyle='#b8282b';g.lineWidth=11;g.beginPath();g.arc(512,150,105,Math.PI,0);g.stroke();
 for(const sx of[420,512,604]){g.beginPath();g.moveTo(sx,88);g.lineTo(512,300);g.stroke();}
 const board=new THREE.Mesh(new THREE.PlaneGeometry(3.3,2.06),new THREE.MeshBasicMaterial({map:P.tex(c),fog:true}));
 board.position.set(2.3,DECK+4.1,-4.34);gTailor.add(board);
 add(tbox(3.5,2.26,0.09,1),frTrunk,2.3,DECK+4.1,-4.42,gTailor,{cast:false});
 // shelves of fabric bolts + spools, right wall
 for(let sh=0;sh<3;sh++){add(tbox(2.6,0.1,0.62,1),frPlankD,4.15,DECK+2.0+sh*1.0,-4.05,gTailor,{cast:false});
  for(let i=0;i<4;i++){const bolt=add(new THREE.CylinderGeometry(0.21,0.21,1.35,11),
   toon({color:['#b85a4a','#4a6a9a','#c8b088','#5a8a5e'][i]}),3.35+i*0.55,DECK+2.27+sh*1.0,-4.05,gTailor,{cast:false});
   bolt.rotation.z=Math.PI/2;}}
 for(let i=0;i<5;i++){add(new THREE.CylinderGeometry(0.13,0.13,0.34,10),
   toon({color:['#b8282b','#2e4a8a','#e8c84a','#3a7a4a','#e8e0cc'][i]}),-3.6+i*0.42,DECK+1.62,0.55,gTailor,{cast:false});}
 // hanging canopy on left wall
 const hang=add(new THREE.SphereGeometry(1.25,14,9),frFabric,-5.15,DECK+4.6,-3.2,gTailor,{cast:false});
 hang.scale.set(1.15,0.62,0.5);
 for(let i=-2;i<=2;i++)strut([-5.15+i*0.5,DECK+4.15,-3.0],[-5.15,DECK+3.15,-3.0],0.025,frFabricD,gTailor);
 crate(gTailor,-4.8,DECK,1.7,0.9,0.25);barrel(gTailor,5.2,1.6,0.9);}
// S4 — fifth-floor dummy drops: tall facade, street below
const gDummy=grp(180,0);{ground(gDummy,38,28,frCobble,0,-4);
 ground(gDummy,19,12,frGrass,0,-10,DECK+0.015);
 hill(gDummy,-15,-20,12,5.5,frHill);hill(gDummy,15,-21,13,6,frHill);
 // tall apartment facade left-of-centre with five window rows
 const fac=new THREE.Group();fac.position.set(-3.1,DECK,-6.4);gDummy.add(fac);
 add(tbox(6.4,11.5,1.1,2),frWall,0,5.75,0,fac);
 add(tbox(6.9,0.55,1.5,1),frRoof,0,11.75,0,fac);
 for(let rI=0;rI<5;rI++)for(let cI=0;cI<3;cI++){
  const wx=-1.95+cI*1.95,wy=1.65+rI*2.05;
  add(tbox(1.05,1.45,0.1,1),frTrunk,wx,wy,0.58,fac,{cast:false});
  const wn=add(new THREE.PlaneGeometry(0.86,1.26),rI===4&&cI===1?frDark:frWinDay,wx,wy,0.64,fac,{cast:false});wn.userData.ndSkip=true;
  add(tbox(1.25,0.12,0.42,1),frStoneD,wx,wy-0.82,0.68,fac,{cast:false});
  for(let bI=0;bI<4;bI++)add(tbox(0.05,0.62,0.05,1),frDark,wx-0.45+bI*0.3,wy-0.48,0.86,fac,{cast:false});}
 // open fifth-floor window shutters where dummies drop from
 for(const sd of[-1,1]){const sh=add(tbox(0.62,1.5,0.07,1),toon({color:'#4a6a5a'}),sd*0.85,9.85,0.78,fac,{cast:false});sh.rotation.y=sd*0.75;}
 for(let i=0;i<4;i++){const hx=6.5+i*4.6;
  add(tbox(3.9,3.4+(i%2)*0.8,3.0,1),i%2?frWall2:frWall,hx,DECK+1.7+(i%2)*0.4,-11.5-(i%2)*2,gDummy);
  gableRoof(4.2,1.15,3.3,frRoof,hx,DECK+3.4+(i%2)*0.8,-11.5-(i%2)*2,gDummy,frWall);}
 leafy(gDummy,5.9,-2.4,1.1);leafy(gDummy,-7.6,-2.6,1.2);
 frLamp(gDummy,4.6,1.0);frLamp(gDummy,-6.4,1.1);
 // mattress / crates under the drop
 add(tbox(2.2,0.38,1.45,1),toon({color:'#8a9ab8'}),-1.05,DECK+0.19,-0.65,gDummy);
 add(tbox(2.2,0.13,1.45,1),toon({color:'#c8d2de'}),-1.05,DECK+0.45,-0.65,gDummy,{cast:false});
 crate(gDummy,3.6,DECK,1.5,0.9,0.3);barrel(gDummy,-5.6,1.6,0.9);
 tufts(gDummy,10,7,7);frPuffs(gDummy,[[-7,DECK+8.4,-15,1.6],[7.5,DECK+9,-16,1.8]]);
 frBirds(gDummy,4,10);}
// S5 — broken leg 1911: bench, crutch, bandage, limp fabric
const gLeg=grp(0,60);{frParis(gLeg);
 frSign('1911',1.9,0.6,2.35,DECK+3.55,-3.4,gLeg);
 add(tbox(0.14,3.0,0.14,1),frTrunk,2.35,DECK+1.5,-3.45,gLeg,{cast:false});
 // bench behind franz
 const bench=new THREE.Group();bench.position.set(-0.4,DECK,-0.85);gLeg.add(bench);
 for(let i=0;i<3;i++)add(tbox(3.4,0.12,0.34,1),frPlank,0,0.78,-0.3+i*0.34,bench,{cast:false});
 for(let i=0;i<2;i++)add(tbox(3.4,0.3,0.1,1),frPlank,0,1.35+i*0.48,-0.52,bench,{cast:false});
 for(const lx of[-1.5,1.5]){add(tbox(0.14,0.78,0.8,1),frDark,lx,0.39,0,bench);
  add(tbox(0.14,1.95,0.12,1),frDark,lx,0.98,-0.55,bench,{cast:false});}
 // crutch leaning, taps in worldState
 const crutch=new THREE.Group();crutch.position.set(0.38,DECK,0.95);gLeg.add(crutch);frDyn.crutch=crutch;
 strut([0,0,0],[0.34,2.35,0],0.055,frTrunk,crutch);
 add(tbox(0.85,0.13,0.16,1),frPlankD,0.36,2.42,0,crutch,{cast:false});
 add(tbox(0.6,0.1,0.13,1),frPlankD,0.2,1.45,0,crutch,{cast:false});
 // white bandage wraps on franz's right leg (in front of card leg)
 for(let i=0;i<4;i++){const bd=add(tbox(0.3,0.22,0.12,1),frWhite,-0.04,DECK+0.4+i*0.25,1.02,gLeg,{cast:false});bd.rotation.z=(i%2?1:-1)*0.16;}
 const pile=add(new THREE.SphereGeometry(0.95,13,9),frFabric,-2.9,DECK+0.34,0.5,gLeg,{cast:false});pile.scale.y=0.48;
 const pile2=add(new THREE.SphereGeometry(0.65,12,8),frFabricD,-2.55,DECK+0.58,0.45,gLeg,{cast:false});pile2.scale.y=0.5;
 crate(gLeg,3.9,DECK,1.4,0.9,-0.3);barrel(gLeg,-4.6,1.3,0.9);}
// S6 — arrives at tower wearing suit, date sign, press
const gArrive=grp(60,60);{frParis(gArrive);
 frTower(gArrive,0,-6.4,1.12,DECK,true);
 frSign('4 FEB 1912',2.6,0.84,1.95,DECK+3.05,-1.3,gArrive);
 for(const lx of[0.95,2.95])add(tbox(0.15,2.7,0.15,1),frTrunk,lx,DECK+1.35,-1.38,gArrive,{cast:false});
 frCamera(gArrive,-3.35,1.15,0.35,1.05);frCamera(gArrive,3.7,1.3,-0.3,0.95);
 frFlag(gArrive,-4.2,-1.4,5.8);frFlag(gArrive,3.6,-1.6,5.4);
 crate(gArrive,-4.4,DECK,1.5,0.85,0.3);barrel(gArrive,4.8,1.2,0.9);}
// S7 — people try to stop him on platform
const gStop=grp(120,60);{frPlatform(gStop);
 frCamera(gStop,-3.6,2.0,0.3,0.95);}
// S8 — leap from first platform, 57 m marker, press below
const gLeap=grp(180,60);{frPlatform(gLeap);
 frSign('57 m',2.0,0.8,-2.15,DECK+4.35,-2.1,gLeap);
 add(tbox(0.14,3.6,0.14,1),frIronD,-2.15,DECK+1.8,-2.18,gLeap,{cast:false});
 frCamera(gLeap,-3.55,2.15,0.3,1.08);frCamera(gLeap,3.65,2.25,-0.3,1.0);
 // bunting across platform back
 for(let i=0;i<11;i++){const t=i/10,bx=-4.4+t*8.8,by=DECK+5.55-Math.sin(t*Math.PI)*0.55;
  const tri=new THREE.Shape();tri.moveTo(-0.3,0);tri.lineTo(0.3,0);tri.lineTo(0,-0.62);tri.closePath();
  const tm=new THREE.Mesh(new THREE.ShapeGeometry(tri),i%3===0?frBlue:i%3===1?frWhite:frRed);
  tm.position.set(bx,by,-2.4);tm.userData.ph=i*0.8;gLeap.add(tm);frDyn.bunting.push(tm);}
 strut([-4.4,DECK+5.6,-2.4],[0,DECK+5.05,-2.4],0.022,frDark,gLeap);
 strut([0,DECK+5.05,-2.4],[4.4,DECK+5.6,-2.4],0.022,frDark,gLeap);}
// S9 — limp fabric cutaway, flashes, no impact shown
const gLimp=grp(0,120);{frPlatform(gLimp);
 frCamera(gLimp,-3.55,2.15,0.3,1.08);frCamera(gLimp,3.65,2.25,-0.3,1.0);}
// S10 — permit close-up, DUMMY circled
const gClose=grp(60,120);{frRoom(gClose,true);
 frDesk(gClose,0,-0.9,1.12);
 frPermit(gClose,0,DECK+3.05,-1.85,1.38,true);
 const stamp=new THREE.Group();stamp.position.set(1.85,DECK+1.95,-0.25);stamp.rotation.z=0.5;stamp.scale.setScalar(1.4);gClose.add(stamp);
 add(new THREE.CylinderGeometry(0.3,0.34,0.2,14),frDark,0,-0.28,0,stamp,{cast:false});
 add(new THREE.CylinderGeometry(0.1,0.14,0.42,10),frTrunk,0,0.02,0,stamp,{cast:false});
 add(new THREE.SphereGeometry(0.17,11,9),frPlankD,0,0.32,0,stamp,{cast:false});
 const pile=add(new THREE.SphereGeometry(0.9,13,9),frFabric,-2.9,DECK+0.34,0.1,gClose,{cast:false});pile.scale.y=0.48;
 crate(gClose,-4.9,DECK,1.6,0.95,0.3);barrel(gClose,5.1,1.7,0.9);
 frSign('1912',1.7,0.54,2.45,DECK+5.3,-4.36,gClose);}
const frGroups={permit:gPermit,instead:gInstead,tailor:gTailor,dummy:gDummy,leg:gLeg,
arrive:gArrive,stop:gStop,leap:gLeap,limp:gLimp,permitclose:gClose};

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
  for (const [id, g] of Object.entries(frGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  moonMesh.visible = false;
  frDyn.flags.forEach((fl) => {
    fl.rotation.y = Math.sin(f * 0.11 + fl.userData.ph) * 0.22;
    fl.rotation.z = Math.sin(f * 0.16 + fl.userData.ph * 2) * 0.07;
  });
  frDyn.birds.forEach((b) => {
    b.position.x = b.userData.baseX + Math.sin(f * 0.012 + b.userData.ph) * 2.6;
    b.position.y = b.userData.baseY + Math.sin(f * 0.07 + b.userData.ph) * 0.22;
    b.children.forEach((w) => { if (w.userData.side) w.rotation.z = w.userData.side * (0.45 + Math.sin(f * 0.42 + b.userData.ph) * 0.5); });
  });
  frDyn.puffs.forEach((g) => {
    g.position.x = g.userData.baseX + Math.sin(f * 0.014 + g.userData.ph) * 0.9;
    g.position.y = g.userData.baseY + Math.sin(f * 0.03 + g.userData.ph) * 0.18;
  });
  frDyn.bunting.forEach((tm) => {
    tm.rotation.y = Math.sin(f * 0.14 + tm.userData.ph * 2.2) * 0.45;
    tm.rotation.z = Math.sin(f * 0.11 + tm.userData.ph) * 0.08;
  });
  // permit stamp thumps down mid shot 1
  if (frDyn.stamp) {
    const dip = S.id === 'permit'
      ? smooth01(clamp01((u - 0.42) / 0.16)) - smooth01(clamp01((u - 0.74) / 0.16)) : 0;
    frDyn.stamp.position.y = DECK + 2.35 - dip * 0.62 + Math.sin(f * 0.09) * 0.012;
    frDyn.stamp.rotation.z = Math.sin(f * 0.05) * 0.03;
  }
  // sewing needle bobs through fabric in tailor shop
  if (frDyn.needle) {
    frDyn.needle.position.y = DECK + 1.95 + Math.sin(f * 0.55) * 0.16;
    frDyn.needle.rotation.z = Math.sin(f * 0.55 + 0.6) * 0.18;
  }
  // crutch taps beside broken leg
  if (frDyn.crutch) {
    frDyn.crutch.rotation.z = Math.sin(f * 0.16) * 0.045;
    frDyn.crutch.position.y = DECK + Math.max(0, Math.sin(f * 0.16)) * 0.05;
  }
  // press camera flashes pop in leap / limp shots
  frDyn.flashes.forEach((fl) => {
    const active = (S.id === 'leap' || S.id === 'limp' || S.id === 'arrive');
    const k = active ? Math.max(0, Math.sin(f * 0.62 + fl.userData.ph * 3.1)) : 0;
    fl.material.opacity = k > 0.86 ? 0.95 : 0;
    const sc = k > 0.86 ? 1.7 : 1; fl.scale.setScalar(sc);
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


