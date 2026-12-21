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

// ---- Henry "Box" Brown world ----
// Richmond 1848-49 -> Philadelphia. Diegetic: 3 FEET, RICHMOND 1848, TOBACCO,
// $86, THIS SIDE UP WITH CARE, DRY GOODS, PHILADELPHIA, HENRY "BOX" BROWN.
const hbDyn={flames:[],smokes:[],sways:[],flags:[],wheels:[],wagons:[],carts:[],lids:[],hammers:[],boats:[],trains:[],horses:[],dust:[],paddles:[],lightbars:[],pendulums:[]};
const hbWood=texM(P.planks(1),2,2,'#a87c52'),hbWoodD=texM(P.planks(1),2,2,'#6e5236'),
hbWoodL=texM(P.planks(1),2,2,'#c49a68'),hbBrick=texM(P.brickWall(41),3,2,'#eec0a0'),
hbBrick2=texM(P.brickWall(43),3,2,'#c89878'),hbPlaster=texM(P.plaster(8,36),3,2,'#e8d8b4'),
hbPlaster2=texM(P.plaster(18,30),3,2,'#d8c4a0'),hbCobble=texM(P.cobbles(42),20,14,'#cfc4b2'),
hbDirt=texM(P.dirt(7),16,16,'#c8a878'),hbFloor=texM(P.planks(1),8,8,'#8a6a44'),
hbRoof=texM(P.roof(9),3,2,'#7a4a3a'),hbIron=toon({color:'#2e3438'}),hbIronL=toon({color:'#5a646c'}),
hbGold=toon({color:'#e0aa3a'}),hbCream=toon({color:'#f0e4c4'}),hbWhite=toon({color:'#f6f2e6'}),
hbRed=toon({color:'#9a3430'}),hbGreen=toon({color:'#3f6a4a'}),hbSackMat=toon({color:'#b8a078'}),
hbLeaf=toon({color:'#4a7a34'}),hbLeaf2=toon({color:'#5d8a3c'}),hbTrunk=toon({color:'#5a4030'}),
hbGlass=new THREE.MeshBasicMaterial({color:'#cfe4ea',transparent:true,opacity:0.35,fog:true,depthWrite:false,side:THREE.DoubleSide}),
hbWin=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
hbWinDay=new THREE.MeshBasicMaterial({color:'#bcd8e8',fog:true}),
hbDark=toon({color:'#2a211c'}),hbRope=toon({color:'#a87c48'}),hbPaper=toon({color:'#f2e8d0'});
const hbLantern=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(tbox(0.4,0.52,0.4,1),hbDark,0,0,0,g,{cast:false});
 const b=add(new THREE.SphereGeometry(0.18,11,9),hbWin.clone(),0,0,0.08,g,{cast:false});
 b.userData.ndSkip=true;b.userData.ph=x*2.3+z*1.7;jsDyn.bulbs.push(b);
 add(new THREE.ConeGeometry(0.36,0.3,4),hbDark,0,0.4,0,g,{cast:false}).rotation.y=Math.PI/4;
 add(new THREE.TorusGeometry(0.15,0.028,6,14),hbIron,0,0.62,0,g,{cast:false});
 g.userData.ph=x+z;hbDyn.sways.push(g);return g;};
const hbSmoke=(p,x,y,z,shot,scale=1,grey=false)=>{for(let i=0;i<4;i++){
 const m=add(new THREE.SphereGeometry(0.5,10,8),
  new THREE.MeshBasicMaterial({color:grey?'#9aa2a8':'#e8ecee',transparent:true,opacity:0.55,fog:true,depthWrite:false}),
  x,y,z,p,{cast:false});
 m.userData.ndSkip=true;m.userData.baseX=x;m.userData.baseY=y;m.userData.ph=i/4;m.userData.shot=shot;m.userData.sc=scale;
 hbDyn.smokes.push(m);}};
const hbDust=(p,shot,n=22)=>{for(let i=0;i<n;i++){
 const m=add(new THREE.SphereGeometry(0.024+(i%3)*0.012,6,5),
  new THREE.MeshBasicMaterial({color:'#ffe8c0',transparent:true,opacity:0.45,fog:true,depthWrite:false}),
  -5+((i*37)%11),DECK+0.8+((i*53)%55)/10,-3+((i*29)%9),p,{cast:false});
 m.userData.ndSkip=true;m.userData.baseX=m.position.x;m.userData.baseY=m.position.y;m.userData.ph=i*1.37;m.userData.shot=shot;
 hbDyn.dust.push(m);}};
const hbFlames=(p,x,y,z,n=4,s=1)=>{for(let i=0;i<n;i++){
 const fl=add(new THREE.ConeGeometry(0.16*s,0.7*s,8),
  new THREE.MeshBasicMaterial({color:i%2?'#ffb040':'#ff7a28',fog:true}),
  x+(i-(n-1)/2)*0.2*s,y,z,p,{cast:false});
 fl.userData.ndSkip=true;fl.userData.ph=i*1.5+x;fl.userData.baseY=y;hbDyn.flames.push(fl);}};
// Hero shipping crate. opts: open (lid hinged back / leaning), stencil, dry, scale, ry, cut (front panel low), lidShot (animated lid)
const hbCrate=(p,x,y,z,opts={})=>{const s=opts.s||1,W=2.3*s,H=1.45*s,D=1.35*s;
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=opts.ry||0;p.add(g);
 add(tbox(W,0.14*s,D,1),hbWoodD,0,0.07*s,0,g); // bottom
 add(tbox(W,H,0.13*s,1),hbWood,0,H/2,-D/2+0.06*s,g); // back
 const frontH=opts.cut?H*0.34:H;
 add(tbox(W,frontH,0.13*s,1),hbWoodL,0,frontH/2,D/2-0.06*s,g); // front (low if cutaway)
 for(const sd of[-1,1])add(tbox(0.13*s,H,D,1),hbWood,sd*(W/2-0.06*s),H/2,0,g);
 // plank seams + corner battens + hickory hoops (bands)
 if(!opts.cut)for(let i=1;i<4;i++)add(tbox(W,0.05*s,0.04,1),hbWoodD,0,i*H/4,D/2+0.02,g,{cast:false});
 for(const bx of[-W/2+0.14*s,W/2-0.14*s])add(tbox(0.2*s,H,0.07,1),hbWoodD,bx,H/2,D/2+0.02,g,{cast:false});
 for(const bx of[-W*0.32,0,W*0.32]){
  if(!opts.cut)add(tbox(0.13*s,H+0.06*s,0.06,1),hbDark,bx,H/2,D/2+0.045,g,{cast:false});
  else{add(tbox(0.13*s,frontH,0.06,1),hbDark,bx,frontH/2,D/2+0.045,g,{cast:false});
   add(tbox(0.13*s,0.2*s,0.06,1),hbDark,bx,H-0.1*s,D/2+0.045,g,{cast:false});}
  add(tbox(0.13*s,H+0.06*s,0.06,1),hbDark,bx,H/2,-D/2-0.045,g,{cast:false});
  add(tbox(0.13*s,0.06,D+0.1*s,1),hbDark,bx,H+0.02,0,g,{cast:false});}
 // air holes (dark dots row on front, or on cut frame top rail)
 for(let i=0;i<3;i++){const hole=add(new THREE.CircleGeometry(0.055*s,12),hbDark,-0.35*s+i*0.35*s,(opts.cut?frontH-0.16*s:H-0.22*s),D/2+0.015,g,{cast:false});hole.userData.ndSkip=true;}
 if(opts.cut){ // cutaway top frame so the interior reads as a cut-open crate
  add(tbox(W,0.16*s,0.13*s,1),hbWoodD,0,H-0.08*s,D/2-0.06*s,g,{cast:false});
  for(const bx of[-W/2+0.12*s,W/2-0.12*s])add(tbox(0.18*s,H,0.13*s,1),hbWoodD,bx,H/2,D/2-0.06*s,g,{cast:false});
  // baize lining + water bladder + biscuits inside (pale lining so Brown reads against it)
  add(tbox(W-0.3*s,0.1*s,D-0.3*s,1),hbGreen,0,0.2*s,0,g,{cast:false});
  add(tbox(W-0.25*s,H-0.25*s,0.07,1),toon({color:'#c9b896'}),0,H/2,-D/2+0.16*s,g,{cast:false});
  const bl=add(new THREE.SphereGeometry(0.24*s,11,9),toon({color:'#7a5a3a'}),-W*0.32,0.42*s,0.15*s,g,{cast:false});bl.scale.set(1,0.8,0.8);
  for(let i=0;i<3;i++)add(new THREE.CylinderGeometry(0.13*s,0.13*s,0.06*s,12),toon({color:'#d8b878'}),W*0.3,0.3*s+i*0.07*s,0.18*s,g,{cast:false});}
 if(opts.stencil){
  if(opts.cut){ // signs on the low front panel + top rail so the cutaway opening stays clear
   const sg=jsSign('THIS SIDE UP WITH CARE',W*0.8,0.3*s,0,frontH*0.52,D/2+0.09,g,'#e8d8ae','#2b2118');
   if(opts.upsideSign)sg.rotation.z=Math.PI;
   const dg=jsSign('DRY GOODS',W*0.42,0.24*s,0,H-0.08*s,D/2+0.09,g,'#e8d8ae','#7a2a1e');
   if(opts.upsideSign)dg.rotation.z=Math.PI;
  }else{
   jsSign('THIS SIDE UP WITH CARE',W*0.92,0.42*s,0,H*0.66,D/2+0.09,g,'#e8d8ae','#2b2118');
   jsSign('DRY GOODS',W*0.55,0.34*s,0,H*0.34,D/2+0.09,g,'#e8d8ae','#7a2a1e');}}
 // lid: hinged at back top edge
 const lid=new THREE.Group();lid.position.set(0,H,-D/2);g.add(lid);
 add(tbox(W,0.13*s,D,1),hbWoodL,0,0.06*s,D/2,lid);
 for(let i=0;i<4;i++)add(tbox(0.16*s,0.06,D,1),hbWoodD,-W/2+0.3*s+i*(W-0.6*s)/3,0.15*s,D/2,lid,{cast:false});
 if(opts.open)lid.rotation.x=opts.openAngle??-1.95;
 if(opts.lidShot){lid.userData.shot=opts.lidShot;lid.userData.baseRot=lid.rotation.x;hbDyn.lids.push(lid);}
 g.userData.lid=lid;return g;};
const hbSack=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const b=add(new THREE.SphereGeometry(0.5,12,10),hbSackMat,0,0.48,0,g);b.scale.set(0.9,1.05,0.9);
 add(new THREE.TorusGeometry(0.24,0.05,7,14),hbRope,0,0.98,0,g,{cast:false}).rotation.x=Math.PI/2;
 add(new THREE.ConeGeometry(0.24,0.3,10),hbSackMat,0,1.12,0,g,{cast:false});return g;};
const hbHogshead=(p,x,z,s=1,y=DECK)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(0.62,0.62,1.35,14),hbWood,0,0.68,0,g);
 for(const yy of[0.18,0.68,1.18]){const t=add(new THREE.TorusGeometry(0.64,0.035,7,20),hbIron,0,yy,0,g,{cast:false});t.rotation.x=Math.PI/2;}
 add(new THREE.CylinderGeometry(0.56,0.56,0.08,14),hbWoodL,0,1.38,0,g,{cast:false});return g;};
const hbShelf=(p,x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 for(const px of[-1.5,1.5])add(tbox(0.16,4.6,0.7,1),hbWoodD,px,2.3,0,g);
 for(let i=0;i<4;i++){add(tbox(3.3,0.14,0.8,1),hbWood,0,0.55+i*1.25,0,g,{cast:false});
  crate(g,-1.05,0.62+i*1.25,0,0.82,0.12*(i%2?1:-1));
  hbSack(g,0.05,0.62+i*1.25,0,0.72);
  barrel(g,1.05,0,0.78,0.62+i*1.25);}
 return g;};
const hbTable=(p,x,z,w=3.0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(w,0.16,1.5,1),hbWood,0,1.32,0,g);
 for(const[lx,lz]of[[-w/2+0.2,-0.6],[w/2-0.2,-0.6],[-w/2+0.2,0.6],[w/2-0.2,0.6]])
  add(tbox(0.15,1.32,0.15,1),hbWoodD,lx,0.66,lz,g,{cast:false});
 add(tbox(w-0.3,0.1,1.25,1),hbWoodD,0,0.35,0,g,{cast:false});return g;};
const hbChair=(p,x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 add(tbox(0.85,0.12,0.8,1),hbWood,0,0.85,0,g);
 for(const[lx,lz]of[[-0.35,-0.32],[0.35,-0.32],[-0.35,0.32],[0.35,0.32]])
  add(tbox(0.1,0.85,0.1,1),hbWoodD,lx,0.42,lz,g,{cast:false});
 add(tbox(0.85,1.15,0.1,1),hbWood,0,1.55,-0.36,g,{cast:false});
 add(tbox(0.7,0.5,0.06,1),hbRed,0,1.6,-0.3,g,{cast:false});return g;};
const hbStove=(p,x,z,shot)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(1.35,1.75,1.35,1),hbIron,0,0.88,0,g);
 add(tbox(0.85,0.85,0.12,1),toon({color:'#3a1c0c'}),0,0.78,0.7,g,{cast:false});
 hbFlames(g,0,0.68,0.78,4,0.95);
 add(new THREE.CylinderGeometry(0.16,0.19,4.4,11),hbIron,0,3.9,-0.25,g);
 const kettle=add(new THREE.SphereGeometry(0.32,12,9),hbIronL,0,1.98,0.15,g);kettle.scale.y=0.85;
 hbSmoke(g,0,2.45,0.15,shot,0.7);
 for(let i=0;i<5;i++){const log=add(new THREE.CylinderGeometry(0.1,0.1,1.05,8),hbWoodD,1.05,0.14+Math.floor(i/3)*0.21,(i%3)*0.23-0.2,g,{cast:false});log.rotation.z=Math.PI/2;}
 return g;};
// complete interior: floor past camera, back+side walls, ceiling+beams, windows, shelves, lanterns, stove, dust
const hbInterior=(p,shot,signText,opts={})=>{
 ground(p,24,36,hbFloor,0,5);
 ground(p,7.2,5.2,toon({color:'#7a3a34'}),0,1.4,DECK+0.03);
 ground(p,6.0,4.1,toon({color:'#8a5a3a'}),0,1.4,DECK+0.045);
 add(tbox(19,9.5,0.45,2),opts.wall||hbBrick,0,DECK+4.75,-5.2,p);
 add(tbox(0.45,9.5,16,2),hbPlaster2,-7.6,DECK+4.75,-0.6,p);
 add(tbox(0.45,9.5,16,2),hbPlaster2,7.6,DECK+4.75,-0.6,p);
 add(tbox(19,0.4,16.5,2),hbWoodD,0,DECK+9.3,-0.6,p,{cast:false}); // ceiling
 for(let i=0;i<5;i++)add(tbox(16,0.34,0.4,1),hbWoodD,0,DECK+8.85,-4.6+i*2.6,p,{cast:false});
 for(const px of[-5.4,-1.8,1.8,5.4])add(tbox(0.34,9.2,0.34,1),hbWoodD,px,DECK+4.6,-4.85,p,{cast:false});
 // tall windows on back wall with daylight + frames + curtains
 for(const wx of[-4.6,4.6]){
  add(tbox(2.0,3.6,0.14,1),hbWoodD,wx,DECK+5.6,-4.92,p,{cast:false});
  const win=add(tbox(1.75,3.35,0.08,1),opts.winMat||hbWinDay,wx,DECK+5.6,-4.86,p,{cast:false});win.userData.ndSkip=true;
  add(tbox(0.09,3.35,0.06,1),hbWoodD,wx,DECK+5.6,-4.8,p,{cast:false});
  add(tbox(1.75,0.09,0.06,1),hbWoodD,wx,DECK+5.6,-4.8,p,{cast:false});
  for(const sd of[-1,1]){const cur=add(tbox(0.42,3.5,0.09,1),hbRed,wx+sd*0.92,DECK+5.55,-4.78,p,{cast:false});
   cur.userData.ph=wx+sd;hbDyn.sways.push(cur);}}
 if(signText)jsSign(signText,opts.signW||3.9,0.95,0,DECK+7.35,-4.58,p,'#2b2118','#f2e6c8');
 hbShelf(p,-5.9,-3.4,0.28);hbShelf(p,5.9,-3.4,-0.28);
 hbHogshead(p,-4.9,1.9,1.05);hbHogshead(p,5.15,1.65,0.95);
 crate(p,-4.15,DECK,2.75,1.0,0.3);crate(p,4.35,DECK,2.8,0.92,-0.25);
 hbSack(p,-3.35,DECK,3.15,0.95);hbSack(p,3.55,DECK,3.3,0.9);
 barrel(p,-6.15,0.6,1.0);barrel(p,6.3,0.35,0.95);
 hbStove(p,4.15,-2.9,shot);
 hbLantern(p,-2.9,DECK+5.9,1.4,1.15);hbLantern(p,2.9,DECK+5.9,1.4,1.15);
 strut([-2.9,DECK+6.6,1.4],[-2.9,DECK+8.8,0.4],0.03,hbRope,p);
 strut([2.9,DECK+6.6,1.4],[2.9,DECK+8.8,0.4],0.03,hbRope,p);
 // tools on wall: saws, hammers, coiled rope; leaning planks
 for(let i=0;i<3;i++){const coil=add(new THREE.TorusGeometry(0.42,0.09,8,20),hbRope,-2.2+i*0.15,DECK+3.4+i*0.05,-4.82,p,{cast:false});}
 for(let i=0;i<4;i++){const pl=add(tbox(0.42,4.4,0.1,1),hbWoodL,-6.9+i*0.5,DECK+2.1,-1.6,p,{cast:false});pl.rotation.z=0.16;}
 for(const bx of[-2.7,2.7]){strut([bx,DECK+8.7,-3.2],[bx,DECK+7.15,-3.2],0.03,hbRope,p);
  for(let i=0;i<5;i++){const leaf=add(new THREE.ConeGeometry(0.24,1.05,7),i%2?hbLeaf:hbLeaf2,bx+(i%3-1)*0.26,DECK+6.55-Math.floor(i/3)*0.42,-3.2,p,{cast:false});leaf.rotation.x=Math.PI;leaf.userData.ph=bx+i;hbDyn.sways.push(leaf);}}
 add(tbox(1.55,1.95,0.1,1),hbWoodD,-3.55,DECK+4.9,-4.88,p,{cast:false});
 add(tbox(1.34,1.74,0.07,1),hbPaper,-3.55,DECK+4.9,-4.82,p,{cast:false});
 add(tbox(1.55,1.95,0.1,1),hbWoodD,3.55,DECK+4.9,-4.88,p,{cast:false});
 add(tbox(1.34,1.74,0.07,1),toon({color:'#d8c8a4'}),3.55,DECK+4.9,-4.82,p,{cast:false});
 crate(p,-3.55,DECK,4.35,1.05,0.35);hbSack(p,3.65,DECK,4.5,1.0);barrel(p,4.55,3.9,0.95);hbHogshead(p,-4.65,3.75,0.9);
 hbDust(p,shot,24);};
const hbBuilding=(p,x,z,w,h,mat,sign)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(w,h,3.6,2),mat,0,h/2,0,g);
 gableRoof(w,1.5,3.9,hbRoof,0,h,0,g,mat);
 add(tbox(0.55,1.4,0.55,1),hbBrick2,w*0.28,h+1.55,0,g,{cast:false});
 add(tbox(1.05,2.3,0.14,1),hbWoodD,-w*0.28,1.15,1.84,g,{cast:false});
 add(new THREE.SphereGeometry(0.07,8,7),hbGold,-w*0.28+0.38,1.15,1.96,g,{cast:false});
 for(const[wx,wy]of[[w*0.08,h*0.62],[w*0.34,h*0.62],[-w*0.3,h*0.78],[w*0.08,h*0.3]]){
  add(tbox(0.95,1.25,0.1,1),hbWoodD,wx,wy,1.84,g,{cast:false});
  const win=add(tbox(0.78,1.08,0.07,1),hbWin,wx,wy,1.9,g,{cast:false});win.userData.ndSkip=true;
  add(tbox(0.07,1.08,0.05,1),hbWoodD,wx,wy,1.95,g,{cast:false});}
 if(sign)jsSign(sign,Math.min(w*0.8,4.3),0.85,0,h-0.75,1.92,g,'#2b2118','#f2e6c8');
 // awning
 const aw=add(tbox(w*0.72,0.1,1.5,1),hbGreen,0,2.75,2.35,g,{cast:false});aw.rotation.x=0.32;
 for(const px of[-w*0.32,w*0.32])add(new THREE.CylinderGeometry(0.06,0.08,2.6,8),hbWoodD,px,1.3,2.95,g,{cast:false});
 return g;};
const hbTree=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(0.17,0.3,3.2,8),hbTrunk,0,1.6,0,g);
 const sway=new THREE.Group();sway.position.set(0,3.1,0);g.add(sway);
 for(const[bx,by,bz,br,bm]of[[0,1.15,0,1.75,hbLeaf],[1.05,0.6,0.35,1.2,hbLeaf2],[-1.0,0.7,-0.3,1.3,hbLeaf],[0.15,2.15,-0.4,1.1,hbLeaf2],[-0.4,0.45,0.85,1.0,hbLeaf]]){
  const b=add(new THREE.SphereGeometry(br,11,9),bm,bx,by,bz,sway,{cast:false});b.scale.y=0.86;}
 sway.userData.ph=x*1.3;hbDyn.sways.push(sway);return g;};
const hbLampPost=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(0.09,0.15,3.6,8),hbIron,0,1.8,0,g);
 hbLantern(g,0,3.95,0,1.05);return g;};
const hbWagon=(p,x,z,shot,opts={})=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 // bed + side rails + seat
 add(tbox(4.4,0.22,2.0,1),hbWood,0,1.5,0,g);
 for(const sd of[-1,1]){add(tbox(4.4,0.75,0.12,1),hbWoodL,0,1.95,sd*0.95,g,{cast:false});
  for(let i=0;i<5;i++)add(tbox(0.12,0.85,0.12,1),hbWoodD,-2.0+i*1.0,1.95,sd*0.95,g,{cast:false});}
 add(tbox(0.14,0.9,2.0,1),hbWoodL,-2.18,1.95,0,g,{cast:false});
 add(tbox(0.9,0.16,1.7,1),hbWoodD,2.15,2.05,0,g,{cast:false}); // driver seat
 add(tbox(0.14,0.75,1.7,1),hbWoodD,2.55,1.7,0,g,{cast:false});
 // load: sacks, crate, trunk, rolled blanket
 hbSack(g,-1.55,1.62,-0.45,0.85);hbSack(g,-1.5,1.62,0.5,0.8);
 crate(g,-0.55,1.62,-0.45,0.85,0.2);
 add(tbox(1.15,0.62,0.72,1),toon({color:'#5a3a2a'}),0.55,1.93,0.45,g,{cast:false});
 add(tbox(1.17,0.12,0.74,1),hbDark,0.55,2.28,0.45,g,{cast:false});
 const roll=add(new THREE.CylinderGeometry(0.24,0.24,1.5,10),hbRed,-0.35,2.35,0.55,g,{cast:false});roll.rotation.x=Math.PI/2;
 // wheels (animated)
 for(const[wx,wr]of[[-1.55,0.78],[1.65,0.62]])for(const sd of[-1,1]){
  const wh=wheel(g,wx,wr,sd*1.02,wr);wh.userData.shot=shot;hbDyn.wheels.push(wh);}
 add(new THREE.CylinderGeometry(0.09,0.09,2.1,8),hbIron,-1.55,0.78,0,g).rotation.x=Math.PI/2;
 add(new THREE.CylinderGeometry(0.09,0.09,2.1,8),hbIron,1.65,0.62,0,g).rotation.x=Math.PI/2;
 // shafts + horse
 strut([2.2,1.15,0.55],[3.85,1.35,0.45],0.055,hbWoodD,g);
 strut([2.2,1.15,-0.55],[3.85,1.35,-0.45],0.055,hbWoodD,g);
 const h=horse(g,4.3,0,1.02,opts.horseCol||'#6a4a2e'); // horse feet at local y=0 = DECK in wagon grouph.userData.shot=shot;hbDyn.horses.push(h);
 const lantern=hbLantern(g,2.45,2.85,0.95,0.85);
 add(new THREE.CylinderGeometry(0.05,0.07,1.1,8),hbWoodD,2.45,2.25,0.95,g,{cast:false});
 g.userData.baseX=x;g.userData.shot=shot;hbDyn.wagons.push(g);return g;};
const hbHammer=(p,x,y,z,shot,ph)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(new THREE.CylinderGeometry(0.045,0.055,0.85,8),hbWoodD,0,0.3,0,g,{cast:false});
 add(tbox(0.42,0.18,0.18,1),hbIron,0.08,0.78,0,g,{cast:false});
 g.userData.baseY=y;g.userData.shot=shot;g.userData.ph=ph;hbDyn.hammers.push(g);return g;};
const hbPryBar=(p,x,y,z,shot,ph)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 const bar=add(new THREE.CylinderGeometry(0.04,0.05,1.5,8),hbIronL,0,0.55,0,g,{cast:false});bar.rotation.z=0.5;
 add(tbox(0.3,0.07,0.12,1),hbIronL,-0.38,1.22,0,g,{cast:false}).rotation.z=0.5;
 g.userData.baseY=y;g.userData.shot=shot;g.userData.ph=ph;hbDyn.hammers.push(g);return g;};

// S1 hook: storeroom, Henry beside OPEN crate, 3 FEET measure sign, helpers, hogsheads/shelves
const gHook=grp(0,0);{hbInterior(gHook,'hook','RICHMOND');
 const crateG=hbCrate(gHook,0.35,DECK,0.55,{open:true,openAngle:-2.05,s:1.12});
 // measuring rule along crate front + sign
 add(tbox(2.7,0.16,0.08,1),hbGold,0.35,DECK+0.28,1.42,gHook,{cast:false});
 for(let i=0;i<7;i++)add(tbox(0.05,0.24,0.05,1),hbDark,-0.85+i*0.4,DECK+0.28,1.47,gHook,{cast:false});
 jsSign('3 FEET LONG',2.5,0.68,0.35,DECK+4.3,-1.15,gHook,'#7a2a1e','#f2e6c8');
 add(new THREE.CylinderGeometry(0.06,0.08,4.35,8),hbWoodD,-0.75,DECK+2.17,-1.25,gHook,{cast:false});
 add(new THREE.CylinderGeometry(0.06,0.08,4.35,8),hbWoodD,1.45,DECK+2.17,-1.25,gHook,{cast:false});
 // baize, bladder, biscuits beside crate; hammer + nails tin; leaning lid planks
 add(tbox(1.7,0.12,1.15,1),hbGreen,-1.15,DECK+0.32,2.55,gHook,{cast:false});
 const bl=add(new THREE.SphereGeometry(0.3,11,9),toon({color:'#7a5a3a'}),2.15,DECK+0.28,2.35,gHook,{cast:false});bl.scale.set(1,0.8,0.8);
 for(let i=0;i<3;i++)add(new THREE.CylinderGeometry(0.17,0.17,0.07,12),toon({color:'#d8b878'}),2.7,DECK+0.12+i*0.09,2.0,gHook,{cast:false});
 hbTable(gHook,-3.6,2.9,2.2);hbChair(gHook,3.9,2.9,-0.4);
 hbHammer(gHook,-3.35,DECK+1.62,2.95,'hook',0.5);}
// S2 sold: Richmond street, tobacco factory, wagon with Nancy + 3 children leaving, Henry watches
const gSold=grp(60,0);{ground(gSold,80,44,hbCobble,0,-5);
 ground(gSold,80,16,hbDirt,0,7.5,DECK+0.02);
 hbBuilding(gSold,-4.35,-6.2,6.4,6.8,hbBrick,'TOBACCO');
 hbBuilding(gSold,2.2,-6.6,5.6,5.9,hbBrick2,null);
 hbBuilding(gSold,8.6,-6.2,5.8,6.5,hbPlaster,null);
 hbBuilding(gSold,-11.2,-6.4,5.6,5.6,hbPlaster2,null);
 // church spire + hills + puffs + birds
 add(tbox(2.2,6.5,2.2,2),hbPlaster,-8.6,DECK+3.25,-13,gSold,{cast:false});
 add(new THREE.ConeGeometry(1.7,4.2,4),toon({color:'#4a4e5a'}),-8.6,DECK+8.6,-13,gSold,{cast:false}).rotation.y=Math.PI/4;
 hill(gSold,-17,-19,11,5,hbLeaf);hill(gSold,16,-20,13,5.6,hbLeaf2);hill(gSold,0,-24,16,4.2,toon({color:'#7aa64c'}));
 jsPuffs(gSold,[[-7.5,DECK+10,-18,1.8],[7,DECK+11,-19,2.0],[0,DECK+12,-20,2.1]]);
 jsBirds(gSold,5,11);
 hbTree(gSold,-6.7,-2.4,1.05);hbTree(gSold,7.3,-2.2,0.95);hbTree(gSold,-3.9,3.9,0.8);
 hbLampPost(gSold,-5.6,2.9);hbLampPost(gSold,6.1,2.7);
 hbHogshead(gSold,-6.3,0.9,1.0);hbHogshead(gSold,6.9,0.7,0.95);
 crate(gSold,-5.35,DECK,2.2,0.95,0.3);crate(gSold,5.9,DECK,2.3,0.9,-0.25);hbSack(gSold,5.15,DECK,2.9,0.9);
 fence(gSold,-1.5,-3.35,9,0);
 jsSign('RICHMOND 1848',3.3,0.85,-2.75,DECK+3.55,-2.75,gSold,'#2b2118','#f2e6c8');
 add(new THREE.CylinderGeometry(0.08,0.11,3.6,8),hbWoodD,-4.15,DECK+1.8,-2.9,gSold);
 add(new THREE.CylinderGeometry(0.08,0.11,3.6,8),hbWoodD,-1.35,DECK+1.8,-2.9,gSold);
 const wag=hbWagon(gSold,-2.4,-0.4,'sold');wag.scale.setScalar(0.92);
 // dust at wheels
 hbSmoke(gSold,-2.1,DECK+0.35,1.25,'sold',0.75,true);hbSmoke(gSold,1.2,DECK+0.3,1.25,'sold',0.65,true);}
// S3 paid: interior, table with coin stacks + savings jar + $86 sign, Henry pays Samuel
const gPaid=grp(120,0);{hbInterior(gPaid,'paid','RICHMOND');
 hbTable(gPaid,0,1.25,3.4);
 // coin stacks + scattered coins + money bag + jar (half-empty savings)
 for(let st=0;st<4;st++)for(let i=0;i<5-st;i++)
  add(new THREE.CylinderGeometry(0.17,0.17,0.055,14),hbGold,-0.95+st*0.48,DECK+1.46+i*0.06,1.55,gPaid,{cast:false});
 for(let i=0;i<8;i++){const c=add(new THREE.CylinderGeometry(0.14,0.14,0.04,12),hbGold,-1.25+((i*37)%26)/10,DECK+1.43,0.85+((i*23)%7)/10,gPaid,{cast:false});}
 const jar=new THREE.Group();jar.position.set(0.95,DECK+1.4,1.05);gPaid.add(jar);
 add(new THREE.CylinderGeometry(0.42,0.38,0.95,16,1,true),hbGlass,0,0.48,0,jar,{cast:false});
 for(let i=0;i<4;i++)add(new THREE.CylinderGeometry(0.34,0.34,0.07,14),hbGold,0,0.1+i*0.08,0,jar,{cast:false});
 add(new THREE.TorusGeometry(0.42,0.045,8,20),hbWoodD,0,0.97,0,jar,{cast:false}).rotation.x=Math.PI/2;
 jsSign('$86',1.55,0.62,0,DECK+3.55,0.15,gPaid,'#2e4a3a','#f2e6c8');
 add(new THREE.CylinderGeometry(0.05,0.07,3.55,8),hbWoodD,-0.85,DECK+1.77,0.05,gPaid,{cast:false});
 add(new THREE.CylinderGeometry(0.05,0.07,3.55,8),hbWoodD,0.85,DECK+1.77,0.05,gPaid,{cast:false});
 // ledger, ink, candle, chair, open crate behind
 add(tbox(0.95,0.09,0.7,1),hbPaper,-1.35,DECK+1.45,0.95,gPaid,{cast:false}).rotation.y=0.3;
 add(new THREE.CylinderGeometry(0.11,0.13,0.22,10),hbDark,-0.55,DECK+1.52,0.85,gPaid,{cast:false});
 hbLantern(gPaid,1.75,DECK+1.95,1.75,0.85);
 hbChair(gPaid,-2.9,2.6,0.5);hbChair(gPaid,3.1,2.7,-0.5);
 hbCrate(gPaid,0,DECK,-2.15,{open:true,openAngle:-2.0,s:1.0});
 jsSign('SAVINGS',1.5,0.52,2.05,DECK+3.55,0.15,gPaid,'#2b2118','#f2e6c8');}
// S4 nailed: close crate, stencil, helpers hammering, nails, hoops, lantern light
const gNailed=grp(180,0);{hbInterior(gNailed,'nailed',null);
 hbCrate(gNailed,0,DECK,0.35,{stencil:true,s:1.28});
 hbHammer(gNailed,-1.15,DECK+2.15,1.25,'nailed',0);
 hbHammer(gNailed,1.15,DECK+2.15,1.25,'nailed',2.2);
 // nail tin, spare hoops, planks, rope coil in foreground
 add(new THREE.CylinderGeometry(0.34,0.28,0.42,13),hbIronL,-2.15,DECK+0.22,2.55,gNailed,{cast:false});
 for(let i=0;i<6;i++)add(new THREE.CylinderGeometry(0.025,0.025,0.42,6),hbIronL,-2.3+i*0.07,DECK+0.55,2.5+(i%2)*0.1,gNailed,{cast:false}).rotation.z=0.25;
 for(let i=0;i<3;i++){const hoop=add(new THREE.TorusGeometry(0.62,0.045,7,22),hbDark,2.35,DECK+0.68,2.35-i*0.22,gNailed,{cast:false});}
 const coil=add(new THREE.TorusGeometry(0.5,0.13,8,20),hbRope,-3.15,DECK+0.16,1.7,gNailed,{cast:false});coil.rotation.x=Math.PI/2;
 hbLantern(gNailed,-2.7,DECK+3.3,2.2,1.1);hbLantern(gNailed,2.7,DECK+3.3,2.2,1.1);}
// S5 transport: depot yard, crate cart among boxes, train + steamboat behind, PHILADELPHIA sign
const gTransport=grp(0,60);{ground(gTransport,84,46,hbDirt,0,-5);
 ground(gTransport,84,18,hbCobble,0,6.5,DECK+0.02);
 // river + steamboat right background
 ground(gTransport,44,18,toon({color:'#3a7a9a'}),13,-14.5,DECK+0.05);
 for(let i=0;i<6;i++){const w=add(tbox(2.3-(i%3)*0.5,0.09,0.34,1),
  new THREE.MeshBasicMaterial({color:'#eaf4fa',transparent:true,opacity:0.85,fog:true,depthWrite:false}),
  4.5+i*3.1,DECK+0.16,-9.5-(i%3)*1.6,gTransport,{cast:false});
  w.userData.ndSkip=true;w.userData.baseX=w.position.x;w.userData.baseY=w.position.y;w.userData.ph=i*1.7;hbDyn.lightbars.push(w);}
 const boat=new THREE.Group();boat.position.set(7.6,DECK,-11.8);boat.scale.setScalar(0.92);gTransport.add(boat);
 add(tbox(11.5,1.7,3.9,2),toon({color:'#3a3230'}),0,1.05,0,boat);
 add(tbox(11.5,0.36,4.0,1),hbRed,0,0.3,0,boat,{cast:false});
 add(tbox(10.8,0.26,4.1,2),hbWood,0,2.0,0,boat);
 add(tbox(7.6,1.65,3.1,2),hbCream,-0.7,3.0,-0.15,boat);
 add(tbox(8.0,0.22,3.4,1),hbWoodD,-0.7,3.95,-0.15,boat,{cast:false});
 for(let i=0;i<6;i++){const wn=add(new THREE.PlaneGeometry(0.68,0.85),hbWin,-3.9+i*1.28,3.1,1.44,boat,{cast:false});wn.userData.ndSkip=true;}
 for(const sx of[-2.6,0.9]){add(new THREE.CylinderGeometry(0.34,0.44,3.4,12),hbDark,sx,5.4,-0.5,boat);
  add(new THREE.CylinderGeometry(0.52,0.4,0.55,12),hbDark,sx,7.25,-0.5,boat,{cast:false});
  hbSmoke(boat,sx,7.75,-0.5,'transport',1.0);}
 // paddlewheel (animated) + flag
 const paddle=new THREE.Group();paddle.position.set(4.35,1.55,2.05);boat.add(paddle);
 for(let i=0;i<8;i++){const bl=add(tbox(1.55,0.34,0.1,1),hbWood,0,0,0,paddle,{cast:false});
  bl.rotation.z=i*Math.PI/4;bl.position.set(Math.cos(i*Math.PI/4)*0.0,0,0);
  const holder=new THREE.Group();holder.rotation.z=i*Math.PI/4;paddle.add(holder);
  add(tbox(0.34,1.5,0.12,1),hbWoodL,0,0.85,0,holder,{cast:false});}
 const pring=add(new THREE.TorusGeometry(1.45,0.09,8,26),hbWoodD,0,0,0,paddle,{cast:false});
 paddle.userData.shot='transport';hbDyn.paddles.push(paddle);
 add(new THREE.CylinderGeometry(0.06,0.09,4.6,8),hbWoodD,-5.0,4.2,0.6,boat,{cast:false});
 const bflag=add(tbox(1.35,0.78,0.06,1),hbRed,-4.28,6.15,0.6,boat,{cast:false});
 bflag.userData.baseX=-4.28;hbDyn.flags.push(bflag);
 boat.userData.baseX=7.6;boat.userData.baseY=DECK;boat.userData.ph=1.2;hbDyn.boats.push(boat);
 // train left/centre background on rails
 rails(gTransport,-3.4,-5.4,17,0);
 const train=new THREE.Group();train.position.set(-4.4,DECK+0.35,-5.4);gTransport.add(train);
 const boiler=add(new THREE.CylinderGeometry(0.95,0.95,4.6,16),hbIron,0.6,1.75,0,train);boiler.rotation.z=Math.PI/2;
 add(new THREE.SphereGeometry(0.95,14,11),hbIronL,2.95,1.75,0,train,{cast:false});
 add(new THREE.CylinderGeometry(0.3,0.42,1.7,12),hbDark,2.35,3.25,0,train);
 hbSmoke(train,2.35,4.35,0,'transport',1.05,true);
 add(new THREE.SphereGeometry(0.52,12,10),hbGold,0.75,2.85,0,train,{cast:false});
 add(tbox(2.1,2.7,2.5,1),hbGreen,-2.55,2.15,0,train);
 add(tbox(2.4,0.24,2.8,1),hbDark,-2.55,3.62,0,train,{cast:false});
 for(const sd of[-1,1]){const wn=add(new THREE.PlaneGeometry(0.8,0.95),hbWin,-2.55,2.75,sd*1.27,train,{cast:false});wn.userData.ndSkip=true;if(sd<0)wn.rotation.y=Math.PI;}
 add(tbox(6.8,0.35,2.3,1),hbWoodD,-0.1,0.72,0,train,{cast:false});
 for(const[wx,wr]of[[2.35,0.62],[0.75,0.78],[-0.95,0.78],[-2.75,0.62]])for(const sd of[-1,1]){
  const wh=wheel(train,wx,wr,sd*1.02,wr);wh.userData.shot='transport';hbDyn.wheels.push(wh);}
 // baggage car behind loco (left) with crates visible in door
 const car=new THREE.Group();car.position.set(-8.9,0,0);train.add(car);
 add(tbox(5.6,2.9,2.6,1),toon({color:'#7a4a2e'}),0,2.25,0,car);
 add(tbox(5.9,0.28,2.9,1),hbDark,0,3.85,0,car,{cast:false});
 add(tbox(1.7,2.15,0.12,1),hbDark,0.35,2.05,1.33,car,{cast:false});
 crate(car,0.05,1.05,1.15,0.8,0.15);crate(car,0.85,1.05,1.1,0.7,-0.1);
 jsSign('DRY GOODS',2.6,0.66,-1.55,3.05,1.36,car,'#2b2118','#f2e6c8');
 for(const wx of[-1.9,1.9])for(const sd of[-1,1]){const wh=wheel(car,wx,0.6,sd*1.05,0.6);wh.userData.shot='transport';hbDyn.wheels.push(wh);}
 train.userData.baseX=-4.4;train.userData.shot='transport';hbDyn.trains.push(train);
 // depot building + sign + platform + crates/barrels/sacks foreground
 hbBuilding(gTransport,-8.3,-8.6,5.6,5.4,hbBrick,'DEPOT');
 jsSign('PHILADELPHIA',3.8,0.88,2.45,DECK+4.15,-3.1,gTransport,'#2e4a3a','#f2e6c8');
 for(const px of[0.75,4.15])add(new THREE.CylinderGeometry(0.08,0.11,4.2,8),hbWoodD,px,DECK+2.1,-3.25,gTransport);
 add(tbox(15,0.32,3.2,1),hbWood,0,DECK+0.16,-2.55,gTransport,{cast:false}); // platform
 crate(gTransport,-4.9,DECK,2.5,1.05,0.25);crate(gTransport,-3.95,DECK,3.05,0.9,-0.2);crate(gTransport,-4.45,DECK+0.95,2.8,0.8,0.4);
 crate(gTransport,4.85,DECK,2.6,1.0,-0.3);crate(gTransport,5.75,DECK,3.2,0.85,0.2);
 barrel(gTransport,4.05,3.35,0.95);barrel(gTransport,-6.05,1.9,0.95);
 hbSack(gTransport,3.35,DECK,2.15,0.95);hbSack(gTransport,-3.15,DECK,3.55,0.9);
 hbHogshead(gTransport,6.65,1.55,0.95);
 hbLampPost(gTransport,-6.4,3.4);hbLampPost(gTransport,6.9,3.6);
 hbTree(gTransport,-9.2,-3.2,1.0);hbTree(gTransport,10.4,-4.6,1.05);
 hill(gTransport,-16,-20,12,5,hbLeaf);hill(gTransport,17,-21,13,5.4,hbLeaf2);
 jsPuffs(gTransport,[[-7.5,DECK+10,-18,1.8],[7,DECK+11,-19,2.0]]);
 jsBirds(gTransport,5,11);
 // hero crate on hand cart centre (animated roll)
 const cart=new THREE.Group();cart.position.set(-0.35,DECK,1.05);gTransport.add(cart);
 add(tbox(3.0,0.18,1.9,1),hbWood,0,0.72,0,cart);
 for(const sd of[-1,1]){const wh=wheel(cart,-0.9,0.52,sd*0.98,0.52);wh.userData.shot='transport';hbDyn.wheels.push(wh);
  strut([-1.45,0.75,sd*0.7],[-2.75,1.25,sd*0.62],0.05,hbWoodD,cart);
  add(tbox(0.12,0.72,0.12,1),hbWoodD,1.3,0.36,sd*0.78,cart,{cast:false});}
 hbCrate(cart,0.15,0.82,0,{stencil:true,s:1.08});
 cart.userData.baseX=-0.35;cart.userData.shot='transport';hbDyn.carts.push(cart);}
// S6 upside: baggage-car interior, cutaway crate inverted (stencil upside down), Brown head-down inside
const gUpside=grp(60,60);{
 ground(gUpside,24,36,hbFloor,0,5);
 ground(gUpside,11,8,toon({color:'#5a4632'}),0,1.4,DECK+0.03);
 add(tbox(19,9.5,0.45,2),hbWood,0,DECK+4.75,-5.2,gUpside);
 add(tbox(0.45,9.5,16,2),hbWood,-7.6,DECK+4.75,-0.6,gUpside);
 add(tbox(0.45,9.5,16,2),hbWood,7.6,DECK+4.75,-0.6,gUpside);
 // arched ceiling: sloped slabs + ribs
 for(const sd of[-1,1]){const ceil=add(tbox(9.6,0.32,16.5,1),hbWoodD,sd*3.95,DECK+8.55,-0.6,gUpside,{cast:false});ceil.rotation.z=-sd*0.3;}
 for(let i=0;i<5;i++){for(const sd of[-1,1]){const rib=add(tbox(8.8,0.3,0.36,1),hbDark,sd*3.8,DECK+8.25,-4.6+i*2.6,gUpside,{cast:false});rib.rotation.z=-sd*0.3;}}
 for(let i=-3;i<=3;i++)add(tbox(0.3,9.0,0.3,1),hbDark,i*2.35,DECK+4.5,-4.9,gUpside,{cast:false});
 // sliding door opening right with passing daylight bars (animated)
 add(tbox(3.1,5.6,0.16,1),hbDark,4.9,DECK+3.4,-4.9,gUpside,{cast:false});
 const doorGlow=add(new THREE.PlaneGeometry(2.75,5.25),new THREE.MeshBasicMaterial({color:'#ffe2ae',fog:true}),4.9,DECK+3.4,-4.8,gUpside,{cast:false});
 doorGlow.userData.ndSkip=true;
 for(let i=0;i<4;i++){const bar=add(tbox(0.42,5.25,0.06,1),hbDark,3.9+i*0.68,DECK+3.4,-4.72,gUpside,{cast:false});
  bar.userData.baseX=3.9+i*0.68;bar.userData.shot='upside';hbDyn.lightbars.push(bar);}
 add(tbox(3.5,0.28,0.24,1),hbIron,4.9,DECK+6.35,-4.82,gUpside,{cast:false});
 jsSign('DRY GOODS',2.9,0.78,-3.35,DECK+6.9,-4.58,gUpside,'#2b2118','#f2e6c8');
 // stacks of crates/sacks/trunks/barrels both sides, hanging lanterns
 crate(gUpside,-5.3,DECK,1.7,1.15,0.25);crate(gUpside,-5.45,DECK+1.04,1.55,0.95,-0.15);crate(gUpside,-4.25,DECK,2.65,0.9,0.4);
 crate(gUpside,5.55,DECK,1.9,1.1,-0.25);crate(gUpside,5.4,DECK+1.0,1.75,0.92,0.2);
 hbSack(gUpside,-3.7,DECK,3.15,1.0);hbSack(gUpside,4.45,DECK,3.05,0.95);
 barrel(gUpside,-6.35,0.35,1.05);barrel(gUpside,6.55,0.55,1.0);
 add(tbox(1.7,0.85,1.0,1),toon({color:'#5a3a2a'}),-5.15,DECK+0.44,-1.7,gUpside,{cast:false});
 add(tbox(1.72,0.16,1.02,1),hbDark,-5.15,DECK+0.92,-1.7,gUpside,{cast:false});
 add(tbox(1.55,0.8,0.95,1),toon({color:'#3e5a6a'}),5.35,DECK+0.42,-1.85,gUpside,{cast:false});
 hbLantern(gUpside,-2.9,DECK+6.1,1.5,1.2);hbLantern(gUpside,2.9,DECK+6.1,1.5,1.2);
 strut([-2.9,DECK+6.8,1.5],[-2.9,DECK+8.7,0.4],0.03,hbRope,gUpside);
 strut([2.9,DECK+6.8,1.5],[2.9,DECK+8.7,0.4],0.03,hbRope,gUpside);
 // hero cutaway crate, inverted stencil, on a low pallet; slight rumble in worldState
 const pallet=new THREE.Group();pallet.position.set(0,DECK,-0.45);gUpside.add(pallet);
 for(let i=0;i<5;i++)add(tbox(3.4,0.14,0.42,1),hbWoodD,0,0.16,-1.05+i*0.53,pallet,{cast:false});
 const hero=hbCrate(pallet,0,0.24,0,{cut:true,stencil:true,upsideSign:true,s:1.52});
 hero.userData.baseX=0;hero.userData.baseY=0.24;hero.userData.shot='upside';hbDyn.carts.push(hero);
 // rope + spare hoops foreground
 const coil=add(new THREE.TorusGeometry(0.52,0.13,8,20),hbRope,3.35,DECK+0.16,2.7,gUpside,{cast:false});coil.rotation.x=Math.PI/2;
 hbDust(gUpside,'upside',26);}
// S7 pry: Philadelphia office, men pry lid (lid animates open), Henry emerges
const hbOffice=(p,shot,signText)=>{
 ground(p,24,36,hbFloor,0,5);
 ground(p,7.6,5.6,toon({color:'#6a2e34'}),0,1.4,DECK+0.03);
 ground(p,6.4,4.5,toon({color:'#8a5a3a'}),0,1.4,DECK+0.045);
 add(tbox(19,9.5,0.45,2),hbPlaster,0,DECK+4.75,-5.2,p);
 add(tbox(0.45,9.5,16,2),hbPlaster2,-7.6,DECK+4.75,-0.6,p);
 add(tbox(0.45,9.5,16,2),hbPlaster2,7.6,DECK+4.75,-0.6,p);
 add(tbox(19,0.4,16.5,2),hbWoodD,0,DECK+9.3,-0.6,p,{cast:false});
 for(let i=0;i<5;i++)add(tbox(16,0.34,0.4,1),hbWoodD,0,DECK+8.85,-4.6+i*2.6,p,{cast:false});
 for(const px of[-5.4,-1.8,1.8,5.4])add(tbox(0.34,9.2,0.34,1),hbWoodD,px,DECK+4.6,-4.85,p,{cast:false});
 // wainscot
 add(tbox(19,2.2,0.14,1),hbWoodD,0,DECK+1.1,-4.92,p,{cast:false});
 for(const wx of[-4.7,4.7]){
  add(tbox(2.1,3.9,0.14,1),hbWoodD,wx,DECK+5.75,-4.92,p,{cast:false});
  const win=add(tbox(1.85,3.65,0.08,1),hbWinDay,wx,DECK+5.75,-4.86,p,{cast:false});win.userData.ndSkip=true;
  add(tbox(0.09,3.65,0.06,1),hbWoodD,wx,DECK+5.75,-4.8,p,{cast:false});
  add(tbox(1.85,0.09,0.06,1),hbWoodD,wx,DECK+5.75,-4.8,p,{cast:false});
  for(const sd of[-1,1]){const cur=add(tbox(0.44,3.8,0.09,1),hbGreen,wx+sd*0.98,DECK+5.7,-4.78,p,{cast:false});
   cur.userData.ph=wx+sd;hbDyn.sways.push(cur);}}
 if(signText)jsSign(signText,4.6,1.0,0,DECK+7.55,-4.58,p,'#2b2118','#f2e6c8');
 // desk with papers/books/ink/candle left, bookshelf right, clock, chairs, crates
 hbTable(p,-4.55,1.35,3.1);
 for(let i=0;i<4;i++)add(tbox(0.85,0.07,0.62,1),hbPaper,-5.15+i*0.14,DECK+1.44+i*0.055,1.15,p,{cast:false}).rotation.y=0.18*i;
 for(let i=0;i<3;i++)add(tbox(0.62,0.17,0.48,1),toon({color:['#7a2a2a','#2e4a6a','#3f6a4a'][i]}),-3.75,DECK+1.5+i*0.18,1.7,p,{cast:false});
 add(new THREE.CylinderGeometry(0.12,0.14,0.24,10),hbDark,-4.35,DECK+1.53,1.95,p,{cast:false});
 hbLantern(p,-5.75,DECK+2.0,1.95,0.85);
 hbChair(p,-4.55,2.95,Math.PI);hbChair(p,4.9,2.85,-0.45);
 // bookshelf
 const shelf=new THREE.Group();shelf.position.set(6.05,DECK,-2.9);shelf.rotation.y=-0.3;p.add(shelf);
 for(const px of[-1.35,1.35])add(tbox(0.16,5.0,0.75,1),hbWoodD,px,2.5,0,shelf);
 const bookCols=['#7a2a2a','#2e4a6a','#3f6a4a','#a86a2a','#5a3a6a','#8a5a2a'];
 for(let r=0;r<4;r++){add(tbox(2.95,0.13,0.85,1),hbWood,0,0.6+r*1.28,0,shelf,{cast:false});
  for(let i=0;i<7;i++)add(tbox(0.3,0.95,0.55,1),toon({color:bookCols[(r*3+i)%6]}),-1.08+i*0.36,1.14+r*1.28,0,shelf,{cast:false});}
 // wall clock with pendulum
 const clock=new THREE.Group();clock.position.set(-6.15,DECK+6.35,-4.82);p.add(clock);
 add(new THREE.CylinderGeometry(0.78,0.78,0.16,22),hbWoodD,0,0,0,clock,{cast:false}).rotation.x=Math.PI/2;
 add(new THREE.CylinderGeometry(0.66,0.66,0.18,22),hbCream,0,0,0.02,clock,{cast:false}).rotation.x=Math.PI/2;
 add(tbox(0.07,0.52,0.05,1),hbDark,0.12,0.18,0.13,clock,{cast:false}).rotation.z=-0.6;
 add(tbox(0.07,0.4,0.05,1),hbDark,-0.14,0.1,0.13,clock,{cast:false}).rotation.z=0.9;
 const pend=new THREE.Group();pend.position.set(0,-0.72,0.05);clock.add(pend);
 add(new THREE.CylinderGeometry(0.035,0.035,1.15,7),hbGold,0,-0.57,0,pend,{cast:false});
 add(new THREE.CylinderGeometry(0.2,0.2,0.08,14),hbGold,0,-1.2,0,pend,{cast:false}).rotation.x=Math.PI/2;
 hbDyn.pendulums.push(pend);
 crate(p,-6.15,DECK,2.6,0.95,0.3);barrel(p,6.45,1.95,0.95);hbSack(p,5.65,DECK,2.95,0.9);
 hbLantern(p,-2.9,DECK+6.05,1.5,1.12);hbLantern(p,2.9,DECK+6.05,1.5,1.12);
 strut([-2.9,DECK+6.75,1.5],[-2.9,DECK+8.8,0.4],0.03,hbRope,p);
 strut([2.9,DECK+6.75,1.5],[2.9,DECK+8.8,0.4],0.03,hbRope,p);
 // framed map/poster
 add(tbox(1.9,1.45,0.1,1),hbWoodD,-2.55,DECK+5.15,-4.9,p,{cast:false});
 add(tbox(1.68,1.24,0.07,1),hbPaper,-2.55,DECK+5.15,-4.84,p,{cast:false});
 for(const bx of[-2.65,2.65]){add(tbox(1.35,1.7,0.1,1),hbGold,bx,DECK+5.0,-4.88,p,{cast:false});
  add(tbox(1.14,1.49,0.07,1),toon({color:bx<0?'#6a7a8a':'#8a6a5a'}),bx,DECK+5.0,-4.82,p,{cast:false});
  const hd=add(new THREE.SphereGeometry(0.34,12,10),hbCream,bx,DECK+5.35,-4.76,p,{cast:false});hd.scale.set(1,1.15,0.45);}
 crate(p,-3.7,DECK,4.45,1.0,0.3);hbSack(p,3.8,DECK,4.6,0.95);barrel(p,-4.7,3.9,0.9);
 hbDust(p,shot,20);};
const gPry=grp(120,60);{hbOffice(gPry,'pry','PHILADELPHIA');
 hbCrate(gPry,0,DECK,0.15,{stencil:true,s:1.22,lidShot:'pry'});
 hbPryBar(gPry,-1.25,DECK+1.85,1.05,'pry',0);
 hbPryBar(gPry,1.25,DECK+1.85,1.05,'pry',2.1);
 // broken hoops + nails on floor
 for(let i=0;i<2;i++){const hoop=add(new THREE.TorusGeometry(0.44,0.04,7,22),hbDark,-2.6+i*5.2,DECK+0.46,1.65,gPry,{cast:false});hoop.rotation.x=0.35;}
 const coil=add(new THREE.TorusGeometry(0.5,0.13,8,20),hbRope,3.25,DECK+0.16,1.85,gPry,{cast:false});coil.rotation.x=Math.PI/2;}
// S8 rise: same office, crate open, Brown risen, handshake
const gRise=grp(180,60);{hbOffice(gRise,'rise','PHILADELPHIA');
 hbCrate(gRise,-0.25,DECK,0.15,{stencil:true,open:true,openAngle:-2.1,s:1.22});
 hbPryBar(gRise,-2.35,DECK+0.25,2.35,'rise',1.0);
 const coil=add(new THREE.TorusGeometry(0.5,0.13,8,20),hbRope,3.35,DECK+0.16,1.9,gRise,{cast:false});coil.rotation.x=Math.PI/2;
 // handshake sparkle: small gold stars (dust-like, animated via flames scale? use dust)
 hbDust(gRise,'rise',14);}
// S9 known: office, HENRY "BOX" BROWN sign, open crate beside him, applause
const gKnown=grp(0,120);{hbOffice(gKnown,'known','HENRY "BOX" BROWN');
 hbCrate(gKnown,0.62,DECK,1.05,{stencil:true,open:true,openAngle:-2.05,s:1.12,ry:-0.18});
 // lecture poster + stack of narratives on desk side table
 hbTable(gKnown,-3.35,2.75,2.1);
 for(let i=0;i<4;i++)add(tbox(0.78,0.13,0.58,1),toon({color:['#7a2a2a','#2e4a6a','#3f6a4a','#a86a2a'][i]}),-3.55,DECK+1.47+i*0.14,2.65,gKnown,{cast:false}).rotation.y=0.12*i;
 hbLantern(gKnown,-3.35,DECK+2.15,2.75,0.9);}
const hbGroups={hook:gHook,sold:gSold,paid:gPaid,nailed:gNailed,transport:gTransport,
upside:gUpside,pry:gPry,rise:gRise,known:gKnown};


// ---- Ignaz Semmelweis world ----
// Vienna 1846-65. Diegetic: VIENNA HOSPITAL, DOCTORS, MIDWIVES, AUTOPSY, NO BASIN,
// CHLORINATED LIME, 12% -> 2% chart, VIENNA, ASYLUM, SEMMELWEIS, GERM THEORY.
const isDyn={doors:[],pages:[],germs:[],droplets:[],hands:[],ripples:[],chartDot:null,suitcase:null,scalpel:null,nickDot:null};
const isWall=texM(P.plaster(8,34),3,2,'#e6ddc2'),isWall2=texM(P.plaster(18,28),3,2,'#d9e2d2'),
isFloor=texM(P.planks(1),8,8,'#9a7a54'),isIron=toon({color:'#3a4046'}),isIronL=toon({color:'#7a848c'}),
isWhite=toon({color:'#f6f2e6'}),isSheet=toon({color:'#eef0ea'}),isCream=toon({color:'#f0e4c4'}),
isWood=texM(P.planks(1),2,2,'#a87c52'),isWoodD=texM(P.planks(1),2,2,'#6e5236'),
isTeal=toon({color:'#3f6a5a'}),isRed=toon({color:'#9a3430'}),isGold=toon({color:'#d9a845'}),
isSkin=toon({color:'#f0c8a0'}),isSmudge=toon({color:'#7a7264'}),isWater=new THREE.MeshBasicMaterial({color:'#a8d4e2',transparent:true,opacity:.85,fog:true}),
isGlass=new THREE.MeshBasicMaterial({color:'#cfe4ea',transparent:true,opacity:.4,fog:true,depthWrite:false,side:THREE.DoubleSide}),
isWinDay=new THREE.MeshBasicMaterial({color:'#cfe2ee',fog:true}),isWinWarm=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
isDark=toon({color:'#2a2622'}),isPaper=toon({color:'#f2e8d0'}),isGreen=toon({color:'#4a7a34'});
const isBottle=(p,x,y,z,c,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(0.11,0.13,0.42,10),toon({color:c}),0,0.21,0,g,{cast:false});
 add(new THREE.CylinderGeometry(0.045,0.07,0.18,8),toon({color:c}),0,0.5,0,g,{cast:false});
 add(new THREE.CylinderGeometry(0.05,0.05,0.07,8),isWoodD,0,0.62,0,g,{cast:false});
 add(tbox(0.15,0.18,0.03,1),isPaper,0,0.22,0.12,g,{cast:false});return g;};
const isCabinet=(p,x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 for(const px of[-1.05,1.05])add(tbox(0.14,4.3,0.62,1),isWoodD,px,2.15,0,g);
 add(tbox(2.25,0.16,0.68,1),isWoodD,0,4.35,0,g,{cast:false});
 const cols=['#3f6a5a','#7a3a2a','#2e4a6a','#8a6a2a','#5a3a6a','#3a6a7a'];
 for(let r=0;r<4;r++){add(tbox(2.25,0.11,0.66,1),isWood,0,0.5+r*1.05,0,g,{cast:false});
  for(let i=0;i<5;i++)isBottle(g,-0.82+i*0.41,0.56+r*1.05,0,cols[(r*2+i)%6],0.92);
  add(tbox(0.5,0.34,0.4,1),isCream,0.78,0.73+r*1.05,0,g,{cast:false});}
 return g;};
const isClock=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(new THREE.CylinderGeometry(0.72,0.72,0.15,22),isWoodD,0,0,0,g,{cast:false}).rotation.x=Math.PI/2;
 add(new THREE.CylinderGeometry(0.6,0.6,0.17,22),isCream,0,0,0.02,g,{cast:false}).rotation.x=Math.PI/2;
 for(let i=0;i<12;i++){const a=i*Math.PI/6;add(tbox(0.045,0.11,0.04,1),isDark,Math.sin(a)*0.47,Math.cos(a)*0.47,0.12,g,{cast:false}).rotation.z=-a;}
 add(tbox(0.06,0.46,0.04,1),isDark,0.1,0.16,0.13,g,{cast:false}).rotation.z=-0.6;
 add(tbox(0.06,0.36,0.04,1),isDark,-0.13,0.09,0.13,g,{cast:false}).rotation.z=0.9;
 const pend=new THREE.Group();pend.position.set(0,-0.66,0.05);g.add(pend);
 add(new THREE.CylinderGeometry(0.03,0.03,1.05,7),isGold,0,-0.52,0,pend,{cast:false});
 add(new THREE.CylinderGeometry(0.18,0.18,0.07,14),isGold,0,-1.1,0,pend,{cast:false}).rotation.x=Math.PI/2;
 hbDyn.pendulums.push(pend);return g;};
// complete hospital room: floor, back+side walls, ceiling+beams, windows+curtains,
// wainscot, cabinets, clock, lanterns, dust, rug, chairs, side tables, posters
const isRoom=(p,shot,signText,opts={})=>{
 ground(p,26,38,isFloor,0,5);
 ground(p,7.6,4.4,texM(P.rugPattern(40),1,1),0,0.5,DECK+0.03);
 ground(p,6.4,3.6,texM(P.rugPattern(41),1,1),0,0.5,DECK+0.045);
 add(tbox(20,8.6,0.45,2),opts.wall||isWall,0,DECK+4.3,-5.2,p);
 add(tbox(0.45,8.6,17,2),isWall2,-7.8,DECK+4.3,-0.6,p);
 add(tbox(0.45,8.6,17,2),isWall2,7.8,DECK+4.3,-0.6,p);
 add(tbox(20,0.4,17.5,2),isWoodD,0,DECK+8.45,-0.6,p,{cast:false});
 for(let i=0;i<5;i++)add(tbox(16.5,0.32,0.38,1),isWoodD,0,DECK+8.0,-4.6+i*2.6,p,{cast:false});
 for(const px of[-5.6,-1.9,1.9,5.6])add(tbox(0.3,8.3,0.3,1),isWoodD,px,DECK+4.15,-4.85,p,{cast:false});
 add(tbox(20,1.9,0.13,1),isTeal,0,DECK+0.95,-4.92,p,{cast:false}); // painted wainscot
 add(tbox(20,0.14,0.16,1),isWoodD,0,DECK+1.95,-4.9,p,{cast:false});
 for(const wx of[-3.95,3.95]){
  add(tbox(2.1,3.7,0.14,1),isWoodD,wx,DECK+4.95,-4.92,p,{cast:false});
  const win=add(tbox(1.85,3.45,0.08,1),opts.winMat||isWinDay,wx,DECK+4.95,-4.86,p,{cast:false});win.userData.ndSkip=true;
  add(tbox(0.09,3.45,0.06,1),isWoodD,wx,DECK+4.95,-4.8,p,{cast:false});
  add(tbox(1.85,0.09,0.06,1),isWoodD,wx,DECK+4.95,-4.8,p,{cast:false});
  add(tbox(1.85,0.09,0.06,1),isWoodD,wx,DECK+5.85,-4.8,p,{cast:false});
  for(const sd of[-1,1]){const cur=add(tbox(0.44,3.6,0.09,1),opts.curtain||isTeal,wx+sd*0.97,DECK+4.9,-4.78,p,{cast:false});
   cur.userData.ph=wx+sd;hbDyn.sways.push(cur);}}
 if(signText)jsSign(signText,opts.signW||4.6,0.98,opts.signX||0,DECK+6.85,-4.58,p,'#2e4a3e','#f2e6c8');
 isCabinet(p,-4.55,-3.15,0.3);isCabinet(p,4.55,-3.15,-0.3);
 isClock(p,opts.clockX??-2.35,DECK+5.35,-4.78);
 // framed anatomical posters (paper + simple shapes, no text)
 for(const bx of[-2.35,2.35]){if(bx===(opts.clockX??-2.35))continue;
  add(tbox(1.35,1.75,0.09,1),isWoodD,bx,DECK+4.45,-4.88,p,{cast:false});
  add(tbox(1.14,1.54,0.06,1),isPaper,bx,DECK+4.45,-4.82,p,{cast:false});
  const hd=add(new THREE.SphereGeometry(0.3,12,10),toon({color:'#d8b898'}),bx,DECK+4.85,-4.76,p,{cast:false});hd.scale.set(1,1.15,0.4);
  add(tbox(0.55,0.75,0.05,1),toon({color:'#8a6a5a'}),bx,DECK+4.15,-4.76,p,{cast:false});}
 hbLantern(p,-2.6,DECK+4.7,1.5,1.05);hbLantern(p,2.6,DECK+4.7,1.5,1.05);
 strut([-2.6,DECK+5.4,1.5],[-2.6,DECK+7.9,0.4],0.03,hbRope,p);
 strut([2.6,DECK+5.4,1.5],[2.6,DECK+7.9,0.4],0.03,hbRope,p);
 hbChair(p,-4.9,2.95,0.5);hbChair(p,5.0,2.9,-0.5);
 crate(p,-5.6,DECK,3.6,0.9,0.3);hbSack(p,5.7,DECK,3.7,0.85);
 // potted plant by window + jug and cup on side table
 const pot=add(new THREE.CylinderGeometry(0.3,0.22,0.45,11),toon({color:'#a85a3a'}),-5.9,DECK+0.23,1.9,p,{cast:false});
 for(let i=0;i<6;i++){const leaf=add(new THREE.ConeGeometry(0.14,0.85,6),i%2?hbLeaf:hbLeaf2,-5.9+(i%3-1)*0.2,DECK+0.85+Math.floor(i/3)*0.3,1.9,p,{cast:false});
  leaf.rotation.z=(i%3-1)*0.35;leaf.userData.ph=i*1.4;hbDyn.sways.push(leaf);}
 hbDust(p,shot,22);};
// iron hospital bed facing camera: head at back (-z), foot front (+z).
// opts: blanket colour, empty (white sheet mound, no occupant), s scale
const isBed=(p,x,z,opts={})=>{const s=opts.s||1,g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 const bl=toon({color:opts.blanket||'#7a8a9a'});
 for(const[lx,lz]of[[-0.72,-1.15],[0.72,-1.15],[-0.72,1.15],[0.72,1.15]])
  add(new THREE.CylinderGeometry(0.055,0.055,1.5,8),isIron,lx,0.75,lz,g,{cast:false});
 for(const hz of[-1.15,1.15]){ // head/foot boards: top rail + bars + finials
  add(new THREE.CylinderGeometry(0.05,0.05,1.5,8),isIron,0,hz<0?1.85:1.35,hz,g,{cast:false}).rotation.z=Math.PI/2;
  for(let i=-2;i<=2;i++)add(new THREE.CylinderGeometry(0.032,0.032,hz<0?0.95:0.55,7),isIron,i*0.3,hz<0?1.38:1.08,hz,g,{cast:false});
  for(const sd of[-1,1])add(new THREE.SphereGeometry(0.09,9,7),isGold,sd*0.72,hz<0?1.92:1.42,hz,g,{cast:false});}
 add(tbox(1.55,0.14,2.45,1),isIron,0,0.82,0,g,{cast:false}); // frame
 add(tbox(1.48,0.3,2.38,1),isWhite,0,1.02,0,g); // mattress
 const pil=add(new THREE.SphereGeometry(0.52,12,9),isWhite,0,1.28,-0.88,g,{cast:false});pil.scale.set(1.25,0.42,0.85);
 if(opts.empty){const mound=add(new THREE.SphereGeometry(0.72,13,10),isSheet,0,1.12,0.25,g,{cast:false});mound.scale.set(1.02,0.38,1.55);
  add(tbox(1.5,0.1,0.5,1),isSheet,0,1.22,-0.55,g,{cast:false});}
 else{const blank=add(new THREE.SphereGeometry(0.74,13,10),bl,0,1.14,0.42,g,{cast:false});blank.scale.set(1.04,0.34,1.35);
  add(tbox(1.52,0.12,0.55,1),isSheet,0,1.3,-0.42,g,{cast:false}); // folded sheet
  add(tbox(1.52,0.38,0.1,1),bl,0,0.98,1.18,g,{cast:false});} // blanket over foot
 // bedside stool + jug + cup
 add(new THREE.CylinderGeometry(0.3,0.34,0.08,12),isWood,1.05,0.78,-0.7,g,{cast:false});
 add(new THREE.CylinderGeometry(0.06,0.08,0.78,8),isWoodD,1.05,0.39,-0.7,g,{cast:false});
 add(new THREE.CylinderGeometry(0.11,0.14,0.3,10),isCream,0.95,0.97,-0.78,g,{cast:false});
 add(new THREE.CylinderGeometry(0.08,0.06,0.12,9),isWhite,1.22,0.88,-0.55,g,{cast:false});
 return g;};
const isBasin=(p,x,z,shot,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(0.16,0.3,1.05,11),isIron,0,0.52,0,g);
 add(new THREE.CylinderGeometry(0.42,0.3,0.14,13),isIron,0,0.07,0,g,{cast:false});
 const bowl=add(new THREE.CylinderGeometry(0.78,0.45,0.42,16),isWhite,0,1.28,0,g);
 const rim=add(new THREE.TorusGeometry(0.78,0.055,8,22),isTeal,0,1.49,0,g,{cast:false});rim.rotation.x=Math.PI/2;
 const water=add(new THREE.CircleGeometry(0.7,20),isWater,0,1.47,0,g,{cast:false});water.rotation.x=-Math.PI/2;water.userData.ndSkip=true;
 const rip=add(new THREE.TorusGeometry(0.3,0.025,6,22),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.8,fog:true,depthWrite:false}),0,1.5,0,g,{cast:false});
 rip.rotation.x=Math.PI/2;rip.userData.ndSkip=true;rip.userData.shot=shot;rip.userData.ph=x;isDyn.ripples.push(rip);
 // brush + towel on rim, jug beside
 add(tbox(0.34,0.09,0.16,1),isWoodD,-0.62,1.56,0.3,g,{cast:false}).rotation.y=0.5;
 add(tbox(0.3,0.05,0.13,1),toon({color:'#d8c8a0'}),-0.62,1.5,0.3,g,{cast:false}).rotation.y=0.5;
 const towel=add(tbox(0.4,0.85,0.07,1),isWhite,0.72,1.05,0.25,g,{cast:false});towel.rotation.z=0.08;towel.userData.ph=x*2;hbDyn.sways.push(towel);
 add(new THREE.CylinderGeometry(0.2,0.26,0.55,11),isCream,0.95,0.28,0.55,g,{cast:false});
 // splash droplets (animated)
 for(let i=0;i<5;i++){const d=add(new THREE.SphereGeometry(0.045,7,6),isWater,(i-2)*0.22,1.75,0.15,g,{cast:false});
  d.userData.ndSkip=true;d.userData.shot=shot;d.userData.ph=i/5;d.userData.baseX=(i-2)*0.22;isDyn.droplets.push(d);}
 // soap bubbles
 for(let i=0;i<4;i++){const b=add(new THREE.SphereGeometry(0.09+(i%2)*0.04,9,7),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.55,fog:true,depthWrite:false}),(i-1.5)*0.3,1.62+(i%3)*0.12,-0.1,g,{cast:false});
  b.userData.ndSkip=true;b.userData.shot=shot;b.userData.ph=i/4+0.3;b.userData.baseX=(i-1.5)*0.3;isDyn.droplets.push(b);}
 return g;};
const isDoor=(p,x,z,shot,opts={})=>{ // framed doorway with hinged heavy door; opts.open0/open1 rotation, sign above
 const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(2.3,4.6,0.3,1),isDark,0,2.3,-0.22,g,{cast:false}); // dark interior behind
 add(tbox(0.28,4.7,0.4,1),isWoodD,-1.22,2.35,0,g);add(tbox(0.28,4.7,0.4,1),isWoodD,1.22,2.35,0,g);
 add(tbox(2.75,0.34,0.42,1),isWoodD,0,4.82,0,g);
 const hinge=new THREE.Group();hinge.position.set(-1.08,0,0.12);g.add(hinge);
 const door=add(tbox(2.16,4.55,0.16,1),opts.mat||isWoodD,1.08,2.28,0,hinge);
 for(let i=0;i<4;i++)add(tbox(2.16,0.13,0.05,1),isIron,1.08,0.65+i*1.15,0.11,hinge,{cast:false});
 for(let i=0;i<3;i++)add(tbox(0.13,4.55,0.05,1),toon({color:'#5a4030'}),0.35+i*0.73,2.28,0.1,hinge,{cast:false});
 if(opts.bars){add(tbox(0.85,1.05,0.06,1),isDark,1.08,3.45,0.1,hinge,{cast:false});
  for(let i=-1;i<=1;i++)add(new THREE.CylinderGeometry(0.035,0.035,1.05,7),isIronL,1.08+i*0.26,3.45,0.16,hinge,{cast:false});
  add(new THREE.CylinderGeometry(0.035,0.035,0.85,7),isIronL,1.08,3.45,0.16,hinge,{cast:false}).rotation.z=Math.PI/2;}
 add(new THREE.SphereGeometry(0.11,10,8),isGold,1.92,2.25,0.2,hinge,{cast:false});
 add(new THREE.TorusGeometry(0.17,0.035,7,16),isIron,1.92,2.02,0.2,hinge,{cast:false});
 hinge.rotation.y=opts.open0||0;
 hinge.userData.shot=shot;hinge.userData.open0=opts.open0||0;hinge.userData.open1=opts.open1??(opts.open0||0);
 isDyn.doors.push(hinge);
 if(opts.sign)jsSign(opts.sign,2.5,0.72,0,5.55,0.1,g,'#2b2118','#f2e6c8');
 return g;};
const isCoveredTable=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 add(tbox(3.3,0.18,1.5,1),isWoodD,0,1.35,0,g);
 for(const[lx,lz]of[[-1.45,-0.6],[1.45,-0.6],[-1.45,0.6],[1.45,0.6]])
  add(tbox(0.16,1.35,0.16,1),isWoodD,lx,0.67,lz,g,{cast:false});
 add(tbox(3.0,0.1,1.25,1),isWoodD,0,0.35,0,g,{cast:false});
 // fully covered shape under a sheet — respectful, nothing graphic
 const mound=add(new THREE.SphereGeometry(0.85,14,10),isSheet,0,1.52,0,g);mound.scale.set(1.85,0.42,0.82);
 add(tbox(3.25,0.55,1.45,1),isSheet,0,1.28,0,g,{cast:false});
 const head=add(new THREE.SphereGeometry(0.42,12,9),isSheet,-1.35,1.58,0,g,{cast:false});head.scale.set(1,0.62,0.9);
 return g;};
const isHand=(p,x,y,z,flip=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.x=flip;p.add(g);
 const palm=add(new THREE.SphereGeometry(0.52,14,11),isSkin,0,0,0,g);palm.scale.set(0.92,1.12,0.42);
 for(let i=0;i<4;i++){const fx=-0.36+i*0.24,fl=[0.62,0.78,0.72,0.52][i];
  const fin=add(new THREE.CylinderGeometry(0.095,0.11,fl,9),isSkin,fx,0.55+fl/2,0,g,{cast:false});fin.rotation.z=(i-1.5)*0.07;
  add(new THREE.SphereGeometry(0.098,9,7),isSkin,fx-(i-1.5)*0.045,0.58+fl,0,g,{cast:false});
  add(new THREE.SphereGeometry(0.07,8,6),toon({color:'#f6e2d2'}),fx-(i-1.5)*0.045,0.56+fl,0.07,g,{cast:false}).scale.z=0.45;}
 const thumb=add(new THREE.CylinderGeometry(0.1,0.12,0.62,9),isSkin,0.55,0.12,0.02,g,{cast:false});thumb.rotation.z=-0.85;
 add(new THREE.SphereGeometry(0.105,9,7),isSkin,0.8,0.36,0.02,g,{cast:false});
 const wrist=add(new THREE.CylinderGeometry(0.3,0.34,0.55,11),isSkin,0,-0.72,0,g,{cast:false});
 add(new THREE.CylinderGeometry(0.37,0.4,0.34,11),isWhite,0,-1.05,0,g,{cast:false}); // shirt cuff
 // grey smudges of unwashed hands
 for(const[sx,sy,ss]of[[-0.2,0.25,0.11],[0.18,-0.05,0.14],[-0.05,-0.38,0.1],[0.3,0.42,0.08],[-0.34,-0.18,0.09],[0.05,0.12,0.07]]){
  const sm=add(new THREE.SphereGeometry(ss,9,7),isSmudge,sx,sy,0.2,g,{cast:false});sm.scale.z=0.32;}
 g.userData.baseX=x;g.userData.baseY=y;g.userData.flip=flip;isDyn.hands.push(g);return g;};
const isChart=(p,x,y,z)=>{const c=document.createElement('canvas');c.width=1024;c.height=820;
 const g=c.getContext('2d');g.fillStyle='#f6ecd2';g.fillRect(0,0,1024,820);
 g.strokeStyle='#3a2c1c';g.lineWidth=18;g.strokeRect(12,12,1000,796);
 g.fillStyle='#2b2118';g.textAlign='center';g.font='bold 92px DejaVu Sans, sans-serif';
 g.fillText('DEATHS',512,118);
 g.strokeStyle='#2b2118';g.lineWidth=9;g.beginPath();g.moveTo(150,180);g.lineTo(150,690);g.lineTo(910,690);g.stroke();
 g.strokeStyle='#c9b896';g.lineWidth=4;for(let i=1;i<4;i++){g.beginPath();g.moveTo(150,180+i*127);g.lineTo(910,180+i*127);g.stroke();}
 g.strokeStyle='#b8282b';g.lineWidth=22;g.lineJoin='round';g.beginPath();
 g.moveTo(190,235);g.lineTo(400,250);g.lineTo(560,420);g.lineTo(730,600);g.lineTo(880,632);g.stroke();
 g.fillStyle='#b8282b';g.font='bold 128px DejaVu Sans, sans-serif';g.textAlign='left';g.fillText('12%',180,205);
 g.fillStyle='#2e6a3e';g.fillText('2%',735,745);
 g.fillStyle='#2b2118';g.font='bold 64px DejaVu Sans, sans-serif';g.textAlign='center';g.fillText('ONE MONTH',512,775);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(4.3,3.45),new THREE.MeshBasicMaterial({map:P.tex(c),fog:true}));
 m.position.set(x,y,z);p.add(m);
 add(tbox(4.55,3.7,0.12,1),isWoodD,x,y,z-0.08,p,{cast:false});
 const dot=add(new THREE.SphereGeometry(0.14,11,9),isRed,x-1.55,y+1.02,z+0.12,p,{cast:false});
 dot.userData.baseX=x;dot.userData.baseY=y;isDyn.chartDot=dot;return m;};
const isGerm=(p,x,y,z,s,c)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const body=add(new THREE.SphereGeometry(0.42,13,10),toon({color:c}),0,0,0,g,{cast:false});body.scale.set(1.15,0.9,0.55);
 for(let i=0;i<9;i++){const a=i/9*Math.PI*2;
  const sp=add(new THREE.CylinderGeometry(0.03,0.045,0.34,6),toon({color:c}),Math.cos(a)*0.52,Math.sin(a)*0.42,0,g,{cast:false});
  sp.rotation.z=a-Math.PI/2;add(new THREE.SphereGeometry(0.075,8,6),toon({color:'#f2d24a'}),Math.cos(a)*0.7,Math.sin(a)*0.57,0,g,{cast:false});}
 for(const ex of[-0.16,0.16])add(new THREE.SphereGeometry(0.07,8,6),isDark,ex,0.08,0.24,g,{cast:false});
 add(new THREE.TorusGeometry(0.13,0.03,6,14,Math.PI),isDark,0,-0.12,0.24,g,{cast:false}).rotation.z=Math.PI;
 g.userData.baseX=x;g.userData.baseY=y;g.userData.ph=x*1.7+y;isDyn.germs.push(g);return g;};
const isMicroscope=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(tbox(1.15,0.16,0.85,1),isIron,0,0.08,0,g);
 add(tbox(0.18,1.25,0.18,1),isIron,-0.38,0.75,-0.15,g);
 add(tbox(1.0,0.1,0.85,1),isIronL,0.05,0.78,0,g,{cast:false}); // stage
 add(tbox(0.62,0.05,0.34,1),isGlass,0.08,0.86,0,g,{cast:false});
 const germDot=add(new THREE.SphereGeometry(0.09,9,7),toon({color:'#7ac74a'}),0.08,0.92,0,g,{cast:false});germDot.scale.y=0.6;
 const tube=new THREE.Group();tube.position.set(-0.1,1.65,0);tube.rotation.z=0.5;g.add(tube);
 add(new THREE.CylinderGeometry(0.14,0.17,1.35,12),isGold,0,0,0,tube);
 add(new THREE.CylinderGeometry(0.19,0.19,0.22,12),isIron,0,0.78,0,tube,{cast:false});
 add(new THREE.CylinderGeometry(0.09,0.13,0.3,10),isIron,0,-0.8,0,tube,{cast:false});
 const mirror=add(new THREE.CylinderGeometry(0.24,0.24,0.05,14),isIronL,0.05,0.42,0,g,{cast:false});mirror.rotation.x=0.7;
 for(const sd of[-1,1])add(new THREE.CylinderGeometry(0.11,0.11,0.09,11),isGold,-0.38,1.05,sd*0.22,g,{cast:false}).rotation.x=Math.PI/2;
 return g;};
const isSuitcase=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(tbox(1.05,0.78,0.34,1),toon({color:'#6a4a2e'}),0,0.39,0,g);
 add(tbox(1.07,0.14,0.36,1),toon({color:'#4a3524'}),0,0.72,0,g,{cast:false});
 for(const sx of[-0.32,0.32])add(tbox(0.13,0.8,0.37,1),isDark,sx,0.39,0,g,{cast:false});
 const hd=add(new THREE.TorusGeometry(0.24,0.04,7,16,Math.PI),isWoodD,0,0.82,0,g,{cast:false});
 add(tbox(0.3,0.2,0.03,1),isPaper,0.18,0.42,0.19,g,{cast:false});
 g.userData.baseX=x;g.userData.baseY=y;isDyn.suitcase=g;return g;};
const isCalendar=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(tbox(1.5,1.9,0.09,1),isWoodD,0,0,-0.05,g,{cast:false});
 add(tbox(1.32,1.72,0.05,1),isPaper,0,0,0.01,g,{cast:false});
 jsSign('1865',1.15,0.42,0,0.58,0.06,g,'#f2e8d0','#7a2a1e');
 for(let r=0;r<4;r++)for(let cI=0;cI<6;cI++)
  add(tbox(0.13,0.13,0.03,1),toon({color:(r*6+cI)<14?'#b8a888':'#e0d4b8'}),-0.48+cI*0.19,0.12-r*0.24,0.05,g,{cast:false});
 // flipping pages (animated, hinged at top)
 for(let i=0;i<3;i++){const hinge=new THREE.Group();hinge.position.set(0,0.86,0.09+i*0.02);g.add(hinge);
  add(tbox(1.28,1.68,0.03,1),toon({color:['#f6ecd2','#efe2c4','#e8d8b4'][i]}),0,-0.84,0,hinge,{cast:false});
  hinge.userData.ph=i/3;isDyn.pages.push(hinge);}
 return g;};

// S1 ward: rows of beds, mothers under blankets, Semmelweis centre aisle
const gWard=grp(0,0);{isRoom(gWard,'ward','VIENNA HOSPITAL',{signW:5.2});
 isBed(gWard,-2.05,-1.55,{blanket:'#8a5a6a'});isBed(gWard,2.05,-2.35,{blanket:'#5a6a8a'});
 isBed(gWard,-2.35,-3.35,{blanket:'#7a6a4a',s:0.92});isBed(gWard,2.25,-0.55,{blanket:'#6a7a5a',s:0.95});
 isBed(gWard,-3.7,-2.6,{empty:true,s:0.9});isBed(gWard,3.75,-3.4,{empty:true,s:0.9});
 hbTable(gWard,-4.35,1.9,2.0);isBottle(gWard,-4.7,DECK+1.4,1.85,'#3f6a5a');isBottle(gWard,-4.25,DECK+1.4,2.0,'#7a3a2a');
 add(tbox(0.8,0.1,0.6,1),isPaper,-3.85,DECK+1.45,1.9,gWard,{cast:false}).rotation.y=0.3;}
// S2 split: partition, DOCTORS left 3 empty sheet beds, MIDWIVES right 1 empty + mothers up
const gSplit=grp(60,0);{isRoom(gSplit,'split',null);
 add(tbox(0.35,6.8,6.5,2),isWall2,0,DECK+3.4,-2.2,gSplit); // central partition
 add(tbox(0.45,6.8,0.3,1),isWoodD,0,DECK+3.4,1.05,gSplit,{cast:false});
 jsSign('DOCTORS',2.95,0.95,-2.2,DECK+6.7,-4.58,gSplit,'#5a2a2a','#f2e6c8');
 jsSign('MIDWIVES',2.95,0.95,2.2,DECK+6.7,-4.58,gSplit,'#2e6a3e','#f2e6c8');
 isBed(gSplit,-2.05,-1.35,{empty:true});isBed(gSplit,-3.55,-2.85,{empty:true,s:0.92});isBed(gSplit,-1.55,-3.35,{empty:true,s:0.9});
 isBed(gSplit,3.65,-3.35,{empty:true,s:0.9});
 isBed(gSplit,1.95,-1.7,{blanket:'#8a5a6a'});isBed(gSplit,3.25,-2.9,{blanket:'#5a6a8a',s:0.95});
 // big 3x tally boards
 jsSign('3 x',1.55,1.1,-2.2,DECK+5.15,-4.58,gSplit,'#f2e6c8','#b8282b');
 jsSign('1 x',1.55,1.1,2.2,DECK+5.15,-4.58,gSplit,'#f2e6c8','#2e6a3e');}
// S3 autopsy: door left open, covered table inside, doctors walk to ward beds right
const gAutopsy=grp(120,0);{isRoom(gAutopsy,'autopsy',null,{winMat:isWinWarm,curtain:isRed,rug:'#7a5a4a'});
 isDoor(gAutopsy,-2.55,-4.55,'autopsy',{open0:-1.85,open1:-1.55,sign:'AUTOPSY'});
 isCoveredTable(gAutopsy,-2.85,-2.35,0.88);
 hbLantern(gAutopsy,-4.1,DECK+3.4,-4.2,0.95);
 isBed(gAutopsy,2.15,-1.9,{blanket:'#8a5a6a'});isBed(gAutopsy,3.6,-3.3,{blanket:'#5a6a8a',s:0.92});
 isBed(gAutopsy,1.15,-3.55,{empty:true,s:0.9});
 hbTable(gAutopsy,4.55,1.7,2.1);isBottle(gAutopsy,4.2,DECK+1.4,1.65,'#2e4a6a');isBottle(gAutopsy,4.65,DECK+1.4,1.85,'#3f6a5a');
 add(tbox(0.85,0.12,0.62,1),toon({color:'#7a2a2a'}),5.05,DECK+1.46,1.7,gAutopsy,{cast:false}).rotation.y=-0.25;}
// S4 hands: big unwashed hands centre, empty bracket + NO BASIN sign, bed right
const gHands=grp(180,0);{isRoom(gHands,'hands',null);
 jsSign('NO BASIN',3.2,0.95,0,DECK+6.7,-4.58,gHands,'#5a2a2a','#f2e6c8');
 // empty wall bracket where a basin should hang
 strut([-0.85,DECK+5.5,-4.75],[0,DECK+5.05,-4.05],0.045,isIron,gHands);
 strut([0.85,DECK+5.5,-4.75],[0,DECK+5.05,-4.05],0.045,isIron,gHands);
 const ring=add(new THREE.TorusGeometry(0.55,0.045,7,20),isIron,0,DECK+5.02,-4.0,gHands,{cast:false});ring.rotation.x=Math.PI/2;
 isHand(gHands,-0.72,DECK+2.75,0.55,1);isHand(gHands,0.72,DECK+2.75,0.55,-1);
 hbTable(gHands,0,1.35,3.4);
 add(tbox(0.9,0.12,0.65,1),isPaper,-1.15,DECK+1.46,1.3,gHands,{cast:false}).rotation.y=0.35;
 isBottle(gHands,1.25,DECK+1.4,1.45,'#7a3a2a');
 isBed(gHands,2.45,-2.2,{blanket:'#5a6a8a',s:0.95});isBed(gHands,-2.9,-3.2,{empty:true,s:0.9});}
// S5 nick: autopsy table covered shape centre, Kolletschka + student, scalpel animated
const gNick=grp(0,60);{isRoom(gNick,'nick','AUTOPSY',{signW:3.6,winMat:isWinWarm,curtain:isRed,rug:'#7a5a4a'});
 isCoveredTable(gNick,0,-0.65,1.08);
 // instrument tray with tools
 hbTable(gNick,3.35,1.15,2.0);
 add(tbox(1.35,0.09,0.8,1),isIronL,3.35,DECK+1.45,1.15,gNick,{cast:false});
 for(let i=0;i<3;i++){const tool=add(new THREE.CylinderGeometry(0.03,0.04,0.72,7),isIronL,3.0+i*0.35,DECK+1.54,1.15,gNick,{cast:false});tool.rotation.z=Math.PI/2;tool.rotation.y=0.3*i;}
 isBottle(gNick,-3.5,DECK+1.4,1,'#2e4a6a');hbTable(gNick,-3.55,1.1,1.9);
 // animated scalpel near student's hand, nick dot on Kolletschka's hand side
 const sc=new THREE.Group();sc.position.set(1.15,DECK+2.15,0.75);gNick.add(sc);
 add(new THREE.CylinderGeometry(0.04,0.05,0.62,8),isWoodD,0,0,0,sc,{cast:false}).rotation.z=1.15;
 const blade=add(new THREE.ConeGeometry(0.09,0.42,4),isIronL,-0.42,-0.18,0,sc,{cast:false});blade.rotation.z=1.9;blade.scale.z=0.35;
 isDyn.scalpel=sc;
 const nd=add(new THREE.SphereGeometry(0.075,9,7),isRed,-1.18,DECK+2.32,1,gNick,{cast:false});
 nd.visible=false;isDyn.nickDot=nd;
 hbLantern(gNick,-2.9,DECK+4.6,1.3,0.95);hbLantern(gNick,2.9,DECK+4.6,1.3,0.95);}
// S6 pale: Kolletschka in bed left, Semmelweis stunned, candle-lit
const gPale=grp(60,60);{isRoom(gPale,'pale',null,{winMat:isWinWarm,curtain:isRed,rug:'#6a5a6a'});
 isBed(gPale,-1.45,-0.85,{blanket:'#8a8a92',s:1.12});
 isBed(gPale,3.35,-1.35,{empty:true,s:0.92});
 hbTable(gPale,2.25,1.35,1.9);
 hbLantern(gPale,1.95,DECK+2.05,1.3,0.95);
 isBottle(gPale,2.6,DECK+1.4,1.45,'#3f6a5a');
 add(tbox(0.75,0.1,0.55,1),isPaper,2.35,DECK+1.45,1.15,gPale,{cast:false}).rotation.y=-0.3;
 hbChair(gPale,-3.55,1.15,0.6);
 // flowers in a vase for the sick friend
 add(new THREE.CylinderGeometry(0.14,0.19,0.45,10),toon({color:'#5a7a8a'}),-3.35,DECK+1.62,1.2,gPale,{cast:false});
 for(let i=0;i<5;i++){strut([-3.35,DECK+1.8,1.2],[-3.55+i*0.11,DECK+2.45,1.2],0.022,isGreen,gPale);
  add(new THREE.SphereGeometry(0.11,9,7),toon({color:['#e86a8a','#f2d24a','#ffffff','#c96ad8','#e86a8a'][i]}),-3.55+i*0.11,DECK+2.52,1.2,gPale,{cast:false});}}
// S7 scrub: doorway centre, basins + doctors scrubbing line, CHLORINATED LIME sign
const gScrub=grp(120,60);{isRoom(gScrub,'scrub','CHLORINATED LIME',{signW:5.6});
 isDoor(gScrub,0,-4.45,'scrub',{open0:-2.15,open1:-2.15});
 isBasin(gScrub,-1.75,0.75,'scrub',0.85);isBasin(gScrub,1.75,0.75,'scrub',0.85);
 isBasin(gScrub,-3.35,-0.55,'scrub',0.78);isBasin(gScrub,3.35,-0.55,'scrub',0.78);
 // lime sacks + buckets
 hbSack(gScrub,-3.3,DECK,1.7,0.9);hbSack(gScrub,3.3,DECK,1.7,0.85);
 jsSign('LIME',1.35,0.62,-3.3,DECK+1.5,2.15,gScrub,'#f2e6c8','#2e4a3e');
 for(const bx of[-2.75,2.75]){add(new THREE.CylinderGeometry(0.42,0.33,0.62,13),isIronL,bx,DECK+0.31,1.75,gScrub,{cast:false});
  const w=add(new THREE.CircleGeometry(0.37,16),isWater,bx,DECK+0.6,1.75,gScrub,{cast:false});w.rotation.x=-Math.PI/2;w.userData.ndSkip=true;}
 isBed(gScrub,-3.9,-2.1,{blanket:'#8a5a6a',s:0.85});isBed(gScrub,3.9,-2.1,{blanket:'#5a6a8a',s:0.85});}
// S8 chart: big falling chart centre-left, mothers sitting up right
const gChart=grp(180,60);{isRoom(gChart,'chart',null);
 isChart(gChart,-1.35,DECK+4.55,-4.45);
 isBed(gChart,0.75,-0.65,{blanket:'#8a5a6a',s:1.02});isBed(gChart,2.35,0.15,{blanket:'#5a6a8a',s:0.98});
 isBed(gChart,-3.6,-1.4,{blanket:'#6a7a5a',s:0.9});
 hbTable(gChart,-3.9,1.35,2.0);isBottle(gChart,-4.25,DECK+1.4,1.3,'#3f6a5a');
 add(tbox(0.85,0.11,0.62,1),isPaper,-3.6,DECK+1.46,1.4,gChart,{cast:false}).rotation.y=0.25;
 // flowers + fruit bowl celebrating recovery
 add(new THREE.CylinderGeometry(0.42,0.28,0.24,13),isCream,3.9,DECK+1.52,1.5,gChart,{cast:false});
 hbTable(gChart,3.9,1.5,1.6);
 for(let i=0;i<5;i++)add(new THREE.SphereGeometry(0.14,9,7),toon({color:['#c93a2e','#e8a83a','#7ac74a','#c93a2e','#e8a83a'][i]}),3.68+(i%3)*0.24,DECK+1.72+Math.floor(i/3)*0.18,1.5,gChart,{cast:false});}
// S9 leave: Vienna street, hospital gate, colleagues turn away, suitcase walk
const gLeave=grp(0,120);{ground(gLeave,90,48,hbCobble,0,-6);
 ground(gLeave,90,18,hbDirt,0,8.5,DECK+0.02);
 hbBuilding(gLeave,-4.4,-6.6,7.2,7.6,hbBrick,null);
 hbBuilding(gLeave,4.9,-6.8,6.4,6.6,hbPlaster,null);
 hbBuilding(gLeave,-11.5,-7.4,6.0,6.0,hbBrick2,null);hbBuilding(gLeave,11.8,-7.2,6.2,6.4,hbBrick,null);
 // gate arch centre-right with VIENNA sign
 for(const gx of[0.15,3.05]){add(tbox(0.62,5.4,0.62,1),hbBrick2,gx,DECK+2.7,-2.4,gLeave);
  add(new THREE.SphereGeometry(0.42,11,9),hbCream,gx,DECK+5.65,-2.4,gLeave,{cast:false});}
 add(tbox(4.0,0.75,0.7,1),hbBrick2,1.6,DECK+5.15,-2.4,gLeave);
 jsSign('VIENNA',3.3,1.05,1.6,DECK+5.15,-1.98,gLeave,'#2b2118','#f2e6c8');
 for(let i=0;i<7;i++)add(new THREE.CylinderGeometry(0.04,0.04,3.1,7),isIron,0.5+i*0.37,DECK+1.55,-2.4,gLeave,{cast:false});
 // distant cathedral spire + hills + clouds + birds
 add(tbox(2.2,7.5,2.2,1),toon({color:'#8a7a68'}),-9.5,DECK+3.75,-16,gLeave,{cast:false});
 add(new THREE.ConeGeometry(1.7,5.2,4),toon({color:'#4a5a5a'}),-9.5,DECK+10.1,-16,gLeave,{cast:false}).rotation.y=Math.PI/4;
 const hillM=toon({color:'#5a6a52'});
 for(const[hx,hz,hr]of[[-16,-20,9],[15,-21,10],[0,-24,12]]){const h=add(new THREE.SphereGeometry(hr,14,10),hillM,hx,DECK-hr*0.45,hz,gLeave,{cast:false});h.scale.y=0.5;}
 jsPuffs(gLeave,[[-7,DECK+9.6,-14,1.25],[4,DECK+10.4,-15,1.45],[10,DECK+9.2,-13,1.1]]);
 jsBirds(gLeave,4,DECK+8.6);
 hbTree(gLeave,-6.9,-0.8,1.05);hbTree(gLeave,6.9,-1,0.95);hbTree(gLeave,-8.6,-3.5,0.85);
 hbLampPost(gLeave,-5.9,1.6);hbLampPost(gLeave,5.9,1.6);
 barrel(gLeave,-6.3,0.9,0.95);crate(gLeave,6.4,DECK,0.8,0.95,-0.3);hbSack(gLeave,5.65,DECK,1.5,0.85);
 isSuitcase(gLeave,-0.35+0.95,DECK+0.12,1.95);}
// S10 asylum: heavy barred door closes, calendar flips, keeper outside
const gAsylum=grp(60,120);{isRoom(gAsylum,'asylum','ASYLUM',{signW:3.6,winMat:isWinWarm,curtain:toon({color:'#4a4a52'}),rug:'#5a5a62',wall:texM(P.plaster(18,26),3,2,'#c9c2b2')});
 isDoor(gAsylum,0,-4.45,'asylum',{open0:-1.65,open1:0,bars:true,mat:toon({color:'#4a3a2c'})});
 isCalendar(gAsylum,2.4,DECK+4.9,-4.58);
 isBed(gAsylum,-3.1,-1.9,{empty:true,s:0.95});
 hbTable(gAsylum,4.35,1.15,1.9);hbLantern(gAsylum,4.1,DECK+2.05,1.1,0.9);
 isBottle(gAsylum,4.7,DECK+1.4,1.3,'#5a3a6a');
 hbChair(gAsylum,-4.6,1.1,0.55);crate(gAsylum,5.7,DECK,0.2,0.9,0.3);}
// S11 lab: microscope, magnified germ disc, Semmelweis portrait, GERM THEORY sign
const gLab=grp(120,120);{isRoom(gLab,'lab','GERM THEORY',{signW:4.8,clockX:2.85});
 // magnified slide disc on wall centre-left with cartoon germs
 const disc=add(new THREE.CylinderGeometry(1.78,1.78,0.14,30),toon({color:'#dcecd2'}),-1.35,DECK+4.75,-4.58,gLab,{cast:false});
 disc.rotation.x=Math.PI/2;
 const rim=add(new THREE.TorusGeometry(1.78,0.11,9,36),isGold,-1.35,DECK+4.75,-4.48,gLab,{cast:false});
 isGerm(gLab,-1.95,DECK+5.3,-4.38,0.95,'#7ac74a');isGerm(gLab,-0.65,DECK+4.4,-4.38,0.78,'#c96ad8');
 isGerm(gLab,-1.75,DECK+4.0,-4.38,0.58,'#e86a8a');isGerm(gLab,-0.6,DECK+5.6,-4.38,0.5,'#4aa8c7');
 // portrait frame right (actor card sits inside) + name sign
 add(tbox(1.85,2.6,0.12,1),isGold,2.3,DECK+4.75,-4.55,gLab,{cast:false});
 add(tbox(1.6,2.35,0.08,1),toon({color:'#8aa8b8'}),2.3,DECK+4.75,-4.5,gLab,{cast:false});
 jsSign('SEMMELWEIS',2.6,0.72,2.3,DECK+3.05,-4.42,gLab,'#2b2118','#f2e6c8');
 // lab bench with microscope, flasks, books
 hbTable(gLab,-0.95,0.75,4.4);
 isMicroscope(gLab,-0.55,DECK+1.4,0.65,0.8);
 isBottle(gLab,-2.55,DECK+1.4,0.55,'#3f6a5a',1.25);isBottle(gLab,-2.1,DECK+1.4,0.9,'#7a3a2a',1.1);
 isBottle(gLab,0.35,DECK+1.4,0.9,'#2e4a6a',1.2);
 for(let i=0;i<3;i++)add(tbox(0.68,0.16,0.52,1),toon({color:['#7a2a2a','#2e4a6a','#3f6a4a'][i]}),0.95,DECK+1.5+i*0.17,0.55,gLab,{cast:false}).rotation.y=0.15*i;
 // flask with bubbling liquid (droplets)
 const flask=add(new THREE.SphereGeometry(0.42,13,10),isGlass,2.55,DECK+1.82,0.75,gLab,{cast:false});flask.scale.y=0.9;flask.userData.ndSkip=true;
 add(new THREE.CylinderGeometry(0.13,0.18,0.55,10),isGlass,2.55,DECK+2.35,0.75,gLab,{cast:false}).userData.ndSkip=true;
 const liq=add(new THREE.SphereGeometry(0.36,12,9),toon({color:'#7ac74a'}),2.55,DECK+1.68,0.75,gLab,{cast:false});liq.scale.y=0.65;
 hbTable(gLab,2.55,0.75,1.9);
 for(let i=0;i<4;i++){const d=add(new THREE.SphereGeometry(0.06,7,6),new THREE.MeshBasicMaterial({color:'#c8f0a8',transparent:true,opacity:.85,fog:true,depthWrite:false}),2.55+(i-1.5)*0.13,DECK+2.7,0.75,gLab,{cast:false});
  d.userData.ndSkip=true;d.userData.shot='lab';d.userData.ph=i/4;d.userData.baseX=2.55+(i-1.5)*0.13;isDyn.droplets.push(d);}
 hbChair(gLab,-4.9,1.3,0.5);}
const isGroups={ward:gWard,split:gSplit,autopsy:gAutopsy,hands:gHands,nick:gNick,pale:gPale,
scrub:gScrub,chart:gChart,leave:gLeave,asylum:gAsylum,lab:gLab};

const gmDyn={lanterns:[],flags:[],waves:[],smoke:[],hands:[],rain:[],globes:[],palms:[],bags:[],rafts:[],sails:[],parrots:[],clouds:[],spray:[],feathers:[],fins:[],suns:[],rings:[],ropes:[],sheep:[],movers:[],confetti:[],twinkles:[],bobbers:[],fireflies:[],gas:[],signal:[],cars:[],stamps:[]};
const gmWood=texM(P.planks(1),2,2,'#9a7a52'),gmWoodD=texM(P.planks(1),2,2,'#6e5236'),
gmWoodL=texM(P.planks(3),2,2,'#b8986a'),gmStone=texM(P.stone(4),3,2,'#b0a28c'),
gmStoneD=texM(P.stone(4),3,2,'#7e7462'),gmBrick=texM(P.stone(9),3,2,'#9a6a58'),
gmPlaster=texM(P.plaster(8),2,2,'#e0d2b0'),gmPlaster2=texM(P.plaster(18,28),2,2,'#cbb894'),
gmGrass=texM(P.grass(6),10,8,'#5a7a44'),gmDirt=texM(P.dirt(7),6,6,'#8a7358'),
gmWhite=toon({color:'#f6f2e6'}),gmCream=toon({color:'#f0e4c4'}),gmRed=toon({color:'#b8282b'}),
gmRedD=toon({color:'#7a1e1e'}),gmGold=toon({color:'#d9a845'}),gmDark=toon({color:'#2a2622'}),
gmIron=toon({color:'#3a4046'}),gmIronL=toon({color:'#8a949c'}),gmTeal=toon({color:'#2e6a6a'}),
gmGreen=toon({color:'#3f6b36'}),gmGreen2=toon({color:'#5c8a3c'}),gmRope=toon({color:'#c8a878'}),
gmNavy=toon({color:'#24384e'}),gmPurple=toon({color:'#4a2e5a'}),gmHay=toon({color:'#d9b85c'}),
gmSea=toon({color:'#1e4a66'}),gmSeaL=toon({color:'#2e6a8a'}),gmSeaD=toon({color:'#16384e'}),
gmBrown=toon({color:'#6a4a2e'}),gmMonkeyM=toon({color:'#7a5a3a'}),gmMonkeyL=toon({color:'#d9b88a'}),
gmLampM=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
gmGlow=new THREE.MeshBasicMaterial({color:'#ffca70',fog:true}),
gmWinDay=new THREE.MeshBasicMaterial({color:'#cfe0ea',fog:true}),
gmFlame=new THREE.MeshBasicMaterial({color:'#ff8a30',fog:true});
const gmBoard=(lines,w,h,x,y,z,p,bg='#f2e6c8',fg='#2b2118')=>{const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);
 const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
 g.strokeStyle='#3a2c1c';g.lineWidth=20;g.strokeRect(14,14,c.width-28,c.height-28);
 g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
 let fs=Math.floor(c.height/(lines.length+0.7));g.font=`bold ${fs}px DejaVu Sans, sans-serif`;
 const widest=Math.max(...lines.map(t=>g.measureText(t).width));
 if(widest>940){fs=Math.floor(fs*940/widest);g.font=`bold ${fs}px DejaVu Sans, sans-serif`;}
 lines.forEach((t,i)=>g.fillText(t,512,c.height*(i+0.85)/(lines.length+0.7)));
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:P.tex(c),fog:true}));
 m.position.set(x,y,z);p.add(m);return m;};
const gmLowBoard=(p,lines,x,bg,fg)=>{gmBoard(lines,1.58,lines.length>1?0.86:0.66,x,DECK+1.02,2.75,p,bg,fg);
 add(new THREE.CylinderGeometry(0.07,0.09,1.5,8),gmWoodD,x,DECK+0.4,2.67,p);};
const gmBulb=(p,x,y,z,r=0.13)=>{const b=add(new THREE.SphereGeometry(r,10,8),gmLampM,x,y,z,p,{cast:false});
 b.userData.ndSkip=true;b.userData.ph=x*2.1+z;jsDyn.bulbs.push(b);return b;};
const gmLantern=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(tbox(0.34,0.08,0.34,1),gmIron,0,0.28,0,g,{cast:false});
 add(tbox(0.3,0.5,0.3,1),gmIron,0,0,0,g,{cast:false});
 gmBulb(g,0,0,0.1,0.15);
 add(new THREE.ConeGeometry(0.3,0.24,4),gmIron,0,0.44,0,g,{cast:false}).rotation.y=Math.PI/4;
 g.userData={baseX:x,baseY:y,ph:x*1.9+z};gmDyn.lanterns.push(g);return g;};
const gmTree=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(new THREE.CylinderGeometry(0.13*s,0.24*s,2.6*s,7),gmWoodD,0,1.3*s,0,g);
 const sway=new THREE.Group();sway.position.set(0,2.6*s,0);g.add(sway);
 for(const[bx,by,bz,br,bm]of[[0,1.0,0,1.6,gmGreen],[0.95,0.55,0.3,1.05,gmGreen2],[-0.9,0.65,-0.25,1.15,gmGreen],[0.1,1.85,-0.35,0.95,gmGreen2]]){
  const b=add(new THREE.SphereGeometry(br*s,10,8),bm,bx*s,by*s,bz*s,sway,{cast:false});b.scale.y=0.85;}
 bareTrees.push(sway);return g;};
const gmPalm=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 let px=0,py=0;for(let i=0;i<5;i++){const seg=add(new THREE.CylinderGeometry(0.13*s,0.17*s,1.05*s,7),gmBrown,px,py+0.5*s,0,g);
  seg.rotation.z=-0.16*i*0.4;px+=0.16*s*i*0.35;py+=0.95*s;}
 const top=new THREE.Group();top.position.set(px+0.25*s,py+0.25*s,0);g.add(top);
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2;
  const fr=add(new THREE.ConeGeometry(0.32*s,2.3*s,5),i%2?gmGreen2:gmGreen,Math.cos(a)*1.05*s,0.25*s,Math.sin(a)*1.05*s,top,{cast:false});
  fr.rotation.z=Math.PI/2.25*Math.cos(a);fr.rotation.x=-Math.PI/2.25*Math.sin(a);fr.scale.z=0.35;}
 for(let i=0;i<4;i++)add(new THREE.SphereGeometry(0.17*s,8,6),gmBrown,Math.cos(i*1.7)*0.3*s,-0.12*s,Math.sin(i*1.7)*0.3*s,top,{cast:false});
 top.userData={ph:x*1.3+z};gmDyn.palms.push(top);return g;};
const gmFlag=(p,x,y,z,col='#b8282b',s=1)=>{const fl=add(tbox(0.62*s,0.42*s,0.05,1),toon({color:col}),x,y,z,p,{cast:false});
 fl.userData.ph=x*1.7+z;gmDyn.flags.push(fl);return fl;};
const gmBunting=(p,by,bz,w=5.6)=>{strut([-w,DECK+by,bz],[0,DECK+by-0.55,bz],0.025,gmDark,p);
 strut([0,DECK+by-0.55,bz],[w,DECK+by,bz],0.025,gmDark,p);
 const cols=['#b8282b','#24384e','#d9a845','#1e5a3a','#7a2e6a'];
 for(let i=0;i<11;i++){const fx=-w+0.6+i*(2*w-1.2)/10,fy=DECK+by-0.55*(1-Math.pow(fx/w,2))-0.28;
  const tri=add(new THREE.ConeGeometry(0.3,0.55,3),toon({color:cols[i%5]}),fx,fy,bz,p,{cast:false});
  tri.rotation.x=Math.PI;tri.scale.z=0.18;tri.userData.ph=fx*1.4+bz;gmDyn.flags.push(tri);}};
const gmWindow=(p,x,y,z,w=1.15,h=1.8,lit=false)=>{
 add(tbox(w+0.22,h+0.22,0.14,1),gmWoodD,x,y,z,p,{cast:false});
 const pane=add(new THREE.PlaneGeometry(w,h),lit?gmGlow:gmWinDay,x,y,z+0.09,p,{cast:false});pane.userData.ndSkip=true;
 add(tbox(0.07,h,0.06,1),gmWoodD,x,y,z+0.13,p,{cast:false});
 add(tbox(w,0.07,0.06,1),gmWoodD,x,y,z+0.13,p,{cast:false});
 add(tbox(w+0.4,0.13,0.3,1),gmStoneD,x,y-h/2-0.16,z+0.05,p,{cast:false});};
const gmRoom=(p,opts={})=>{
 ground(p,22,17,opts.floor||gmWoodD,0,-0.5,DECK);
 ground(p,22,17,opts.floor||gmWood,0,-0.5,DECK-0.13);
 add(tbox(22,9.6,0.5,2),opts.wall||gmStone,0,DECK+4.8,-5.6,p);
 for(const sd of[-1,1])add(tbox(0.5,9.6,15,2),opts.wall||gmStone,sd*7.4,DECK+4.8,-0.6,p);
 add(tbox(22,0.45,16,2),opts.ceil||gmWoodD,0,DECK+8.15,-0.6,p,{cast:false});
 for(let i=0;i<5;i++)add(tbox(15.5,0.34,0.42,1),gmWoodD,0,DECK+7.8,-4.6+i*2.5,p,{cast:false});
 add(tbox(22,0.55,0.2,1),gmWoodD,0,DECK+0.28,-5.28,p,{cast:false});
 add(tbox(22,0.3,0.18,1),gmWoodD,0,DECK+6.7,-5.3,p,{cast:false});
 if(opts.windows!==false){gmWindow(p,-4.4,DECK+4.6,-5.3,1.25,2.3,opts.lit);
  gmWindow(p,4.4,DECK+4.6,-5.3,1.25,2.3,opts.lit);}
 if(opts.rug!==false){add(tbox(5.6,0.06,3.6,1),toon({color:opts.rugCol||'#7a2e3a'}),0,DECK+0.04,1.4,p,{cast:false});
  add(tbox(5.0,0.07,3.0,1),toon({color:opts.rugCol2||'#9a4a52'}),0,DECK+0.05,1.4,p,{cast:false});}
 for(const lx of[-3.1,3.1]){strut([lx,DECK+7.9,-1.2],[lx,DECK+6.35,-1.2],0.03,gmIron,p);
  gmLantern(p,lx,DECK+6.05,-1.2,1.25);}
};
const gmBooks=(p,x,y,z,n=7,w=1.7)=>{add(tbox(w,0.09,0.42,1),gmWoodD,x,y,z,p,{cast:false});
 const cols=['#7a1e1e','#24384e','#2e5a3a','#8a5a2a','#4a2e5a','#6a3a2a','#2e6a6a'];
 for(let i=0;i<n;i++)add(tbox(0.17,0.52+((i*7)%3)*0.09,0.34,1),toon({color:cols[i%7]}),
  x-w/2+0.18+i*(w-0.3)/Math.max(1,n-1),y+0.32,z,p,{cast:false});};
const gmDesk=(p,x,z,w=2.6)=>{add(tbox(w,0.16,1.15,1),gmWood,x,DECK+1.08,z,p);
 add(tbox(w-0.2,0.85,0.95,1),gmWoodD,x,DECK+0.55,z,p);
 for(const sd of[-1,1]){add(tbox(0.5,0.07,0.06,1),gmGold,x+sd*w/4,DECK+0.72,z+0.52,p,{cast:false});
  add(tbox(0.5,0.07,0.06,1),gmGold,x+sd*w/4,DECK+0.34,z+0.52,p,{cast:false});}
 add(tbox(0.85,0.05,0.6,1),gmWhite,x-0.55,DECK+1.19,z+0.1,p,{cast:false}).rotation.y=0.18;
 add(tbox(0.7,0.05,0.5,1),gmCream,x+0.5,DECK+1.19,z-0.12,p,{cast:false}).rotation.y=-0.25;
 add(new THREE.CylinderGeometry(0.11,0.13,0.2,9),gmDark,x+1.0,DECK+1.26,z+0.3,p,{cast:false});
 gmBooks(p,x-w/2+0.55,DECK+1.16,z-0.32,4,0.85);};
const gmClock=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(tbox(1.15,1.15,0.18,1),gmWoodD,0,0,0,g,{cast:false});
 const face=add(new THREE.CylinderGeometry(0.46,0.46,0.1,22),gmWhite,0,0,0.08,g,{cast:false});face.rotation.x=Math.PI/2;
 for(let i=0;i<12;i++){const a=i/12*Math.PI*2;
  add(new THREE.SphereGeometry(0.035,6,5),gmDark,Math.sin(a)*0.38,Math.cos(a)*0.38,0.15,g,{cast:false});}
 const hour=new THREE.Group();hour.position.set(0,0,0.16);g.add(hour);
 add(tbox(0.06,0.3,0.04,1),gmDark,0,0.13,0,hour,{cast:false});
 const min=new THREE.Group();min.position.set(0,0,0.18);g.add(min);
 add(tbox(0.045,0.42,0.04,1),gmRedD,0,0.18,0,min,{cast:false});
 add(new THREE.SphereGeometry(0.06,8,6),gmGold,0,0,0.2,g,{cast:false});
 hour.userData={mode:'hour',ph:x};min.userData={mode:'min',ph:x};
 gmDyn.hands.push(hour,min);return g;};
const gmGlobe=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(0.42,0.55,0.18,12),gmWoodD,0,0.09,0,g);
 strut([0,0.15,0],[0,0.95,0],0.07,gmWoodD,g);
 const ball=new THREE.Group();ball.position.set(0,1.55,0);g.add(ball);
 add(new THREE.SphereGeometry(0.62,18,13),toon({color:'#2e6a8a'}),0,0,0,ball);
 for(const[bx,by,bz,br]of[[-0.3,0.25,0.5,0.28],[0.35,-0.15,0.48,0.24],[0.05,0.45,-0.42,0.3],[-0.45,-0.3,-0.35,0.22],[0.5,0.3,-0.3,0.2]]){
  const c=add(new THREE.SphereGeometry(br,10,8),gmGreen,bx,by,bz,ball,{cast:false});c.scale.set(1,0.75,0.55);}
 const ring=add(new THREE.TorusGeometry(0.7,0.035,7,28),gmGold,0,0,0,ball,{cast:false});ring.rotation.y=0.5;
 ball.rotation.z=0.4;gmDyn.globes.push(ball);return g;};
const gmBag=(p,x,y,z,mode)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(tbox(0.78,0.58,0.34,1),toon({color:'#5a3a24'}),0,0.3,0,g);
 add(tbox(0.82,0.14,0.38,1),gmWoodD,0,0.6,0,g,{cast:false});
 for(const sd of[-1,1])add(tbox(0.09,0.6,0.38,1),gmGold,sd*0.24,0.3,0,g,{cast:false});
 const hd=add(new THREE.TorusGeometry(0.24,0.04,7,16),gmWoodD,0,0.72,0,g,{cast:false});hd.scale.y=0.75;
 if(mode){g.userData={mode,baseX:x,baseY:y,baseZ:z};gmDyn.bags.push(g);}
 return g;};
const gmSteam=(p,x,y,z,n=5,drift=1)=>{for(let i=0;i<n;i++){
 const sm=add(new THREE.SphereGeometry(0.42,10,8),
  new THREE.MeshBasicMaterial({color:'#eef2f4',transparent:true,opacity:0.55,fog:true,depthWrite:false}),
  x,y+i*0.5,z,p,{cast:false});
 sm.userData={baseX:x,baseY:y,ph:i/n,drift};sm.userData.ndSkip=true;gmDyn.smoke.push(sm);}};

// ---- Garrett Morgan specific builders ----
const gmCanvas=toon({color:'#d8c9a6'}),gmCanvasD=toon({color:'#b3a078'}),
gmTubeM=toon({color:'#8a7a5c'}),gmAsphalt=toon({color:'#3c4046'}),
gmLine=toon({color:'#f6f2e6'}),gmEarth=texM(P.dirt(11),6,4,'#7a5f42'),
gmEarthD=texM(P.dirt(13),6,4,'#5c4630'),gmSand=texM(P.dirt(17),8,6,'#c8b088'),
gmCloudM=new THREE.MeshBasicMaterial({color:'#f6f8fa',fog:true}),
gmSunM=new THREE.MeshBasicMaterial({color:'#ffd84a',fog:true}),
gmMoonM=new THREE.MeshBasicMaterial({color:'#eef0e4',fog:true}),
gmStarM=new THREE.MeshBasicMaterial({color:'#ffffff',fog:true});
const gmCloud=(p,x,y,z,s=1,dark)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const m=dark?new THREE.MeshBasicMaterial({color:'#8a94a8',fog:true}):gmCloudM;
 for(const[bx,by,br]of[[0,0,1.05],[1.05,-0.12,0.78],[-1.05,-0.15,0.82],[0.35,0.38,0.72]]){
  const b=add(new THREE.SphereGeometry(br,11,8),m,bx,by,0,g,{cast:false});b.scale.y=0.55;}
 g.userData={baseX:x,ph:x*1.3+z};gmDyn.clouds.push(g);return g;};
const gmSunBall=(p,x,y,z,moon)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(new THREE.SphereGeometry(moon?0.62:0.78,16,12),moon?gmMoonM:gmSunM,0,0,0,g,{cast:false});
 if(moon){for(const[cx,cy2,cr]of[[-0.2,0.18,0.13],[0.24,-0.12,0.1],[0.05,0.34,0.08]])
   add(new THREE.SphereGeometry(cr,8,6),toon({color:'#c8ccbc'}),cx,cy2,0.55,g,{cast:false});}
 else for(let i=0;i<8;i++){const a=i/8*Math.PI*2;
   const ray=add(tbox(0.13,0.55,0.08,1),gmSunM,Math.cos(a)*1.08,Math.sin(a)*1.08,0,g,{cast:false});
   ray.rotation.z=a-Math.PI/2;}
 g.userData={baseX:x,baseY:y,moon:!!moon};gmDyn.suns.push(g);return g;};
const gmStars=(p,n=42)=>{for(let i=0;i<n;i++){
 const sx=-9+((i*37)%180)/10,sy=DECK+5.6+((i*53)%40)/10,sz=-13-(i%4)*1.6;
 const st=add(new THREE.SphereGeometry(0.055+(i%3)*0.02,6,5),gmStarM,sx,sy,sz,p,{cast:false});
 st.userData={ph:i*1.37};st.userData.ndSkip=true;gmDyn.twinkles.push(st);}};
const gmFireflies=(p,n=14)=>{for(let i=0;i<n;i++){
 const fx=-4.4+((i*47)%88)/10,fy=DECK+0.9+((i*31)%30)/10,fz=2.3+(i%3)*0.55;
 const fl=add(new THREE.SphereGeometry(0.045,8,6),
  new THREE.MeshBasicMaterial({color:'#ffe98a',fog:true}),fx,fy,fz,p,{cast:false});
 fl.userData={baseX:fx,baseY:fy,ph:i*1.73};fl.userData.ndSkip=true;gmDyn.fireflies.push(fl);}};
// canvas safety hood prop: dome, dark face window, skirt, dangling tube
const gmHood=(p,x,y,z,s=1,bob=false)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const dome=add(new THREE.SphereGeometry(0.52,14,11),gmCanvas,0,0.52,0,g);dome.scale.set(1,1.12,0.92);
 const win=add(new THREE.SphereGeometry(0.34,12,9),toon({color:'#4a3a2a'}),0,0.52,0.3,g,{cast:false});
 win.scale.set(0.92,1.05,0.55);
 const glass=add(new THREE.SphereGeometry(0.27,11,8),
  new THREE.MeshBasicMaterial({color:'#b8d4e0',fog:true}),0,0.55,0.42,g,{cast:false});
 glass.scale.set(0.9,1.0,0.4);glass.userData.ndSkip=true;
 const skirt=add(new THREE.CylinderGeometry(0.5,0.72,0.42,13),gmCanvasD,0,0.02,0,g);skirt.scale.z=0.9;
 const seam=add(new THREE.TorusGeometry(0.52,0.035,7,20),gmCanvasD,0,0.78,0,g,{cast:false});
 seam.rotation.x=Math.PI/2;seam.scale.set(1,0.92,1);
 strut([0.42,0.35,0.18],[0.68,-0.45,0.3],0.085,gmTubeM,g);
 strut([0.68,-0.45,0.3],[0.6,-1.25,0.36],0.085,gmTubeM,g);
 const mouth=add(new THREE.CylinderGeometry(0.13,0.16,0.22,10),gmDark,0.6,-1.36,0.36,g,{cast:false});
 mouth.rotation.z=0.15;
 for(let i=0;i<3;i++)add(new THREE.TorusGeometry(0.1,0.028,6,12),gmCanvasD,
  0.55+i*0.07,0.05-i*0.55,0.26+i*0.04,g,{cast:false}).rotation.x=0.5;
 if(bob){g.userData={baseY:y,ph:x*1.7+z};gmDyn.bobbers.push(g);}
 return g;};
// translucent gas / fume puffs, rising and drifting
const gmGas=(p,x,y,z,n=6,s=1,col='#a8b86a')=>{for(let i=0;i<n;i++){
 const gx=x+((i*37)%50)/10-2.5,gy=y+((i*23)%16)/10,gz=z+(i%3)*0.5;
 const m=add(new THREE.SphereGeometry(0.62,11,8),
  new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.4,fog:true,depthWrite:false}),
  gx,gy,gz,p,{cast:false});
 m.userData={baseX:gx,baseY:gy,ph:i/n,s:s*(0.8+(i%3)*0.25)};m.userData.ndSkip=true;
 gmDyn.gas.push(m);}};
const gmWaveRow=(p,y,z,n=9,w=13,col='#7ab8d4')=>{for(let i=0;i<n;i++){
 const wx=-w/2+i*(w/(n-1));
 const crest=add(new THREE.SphereGeometry(0.55,10,7),toon({color:col}),wx,y,z,p,{cast:false});
 crest.scale.set(1.5,0.32,0.7);
 crest.userData={baseX:wx,baseY:y,ph:i*1.31};gmDyn.waves.push(crest);}};
const gmBoat=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const hull=add(tbox(2.6,0.62,1.0,1),gmWoodD,0,0.25,0,g);hull.rotation.z=0.02;
 add(tbox(2.9,0.2,1.12,1),gmWood,0,0.62,0,g,{cast:false});
 add(tbox(0.9,0.75,0.85,1),gmWhite,-0.45,1.05,0,g);
 add(tbox(1.05,0.14,0.95,1),gmRedD,-0.45,1.5,0,g,{cast:false});
 gmWindow(g,-0.45,1.08,0.46,0.5,0.5,true);
 add(new THREE.CylinderGeometry(0.07,0.09,2.2,8),gmWoodD,0.75,1.6,0,g);
 const sail=add(new THREE.ConeGeometry(0.75,1.7,3),gmCream,1.05,1.75,0,g,{cast:false});
 sail.scale.z=0.14;sail.rotation.z=0.25;
 gmFlag(g,0.75,2.75,0.1,'#b8282b',0.9);
 gmSteam(g,-0.95,1.75,0,4,0.7);
 g.userData={baseY:y,ph:x*1.4};gmDyn.bobbers.push(g);return g;};
const gmCribHouse=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(tbox(3.2,0.7,2.4,1),gmStoneD,0,0.1,0,g);
 add(tbox(2.7,2.1,2.1,1),gmBrick,0,1.45,0,g);
 gableRoof(3.1,1.15,2.5,gmWoodD,0,2.5,0,g,gmBrick);
 gmWindow(g,-0.7,1.55,1.08,0.62,0.95,true);gmWindow(g,0.7,1.55,1.08,0.62,0.95,true);
 add(new THREE.CylinderGeometry(0.16,0.2,1.5,9),gmStoneD,0.95,3.5,-0.4,g);
 gmSteam(g,0.95,4.4,-0.4,4,0.8);
 gmLantern(g,-1.55,1.7,1.15,0.95);gmLantern(g,1.55,1.7,1.15,0.95);
 gmFlag(g,0,4.15,0.3,'#24384e',1.05);
 add(new THREE.CylinderGeometry(0.05,0.06,1.6,7),gmIron,0,3.6,0.25,g,{cast:false});
 return g;};
const gmRails=(p,z0=3.4,z1=-6)=>{for(const sd of[-1,1])
  strut([sd*0.62,DECK+0.16,z0],[sd*0.62,DECK+0.16,z1],0.055,gmIronL,p);
 for(let i=0;i<9;i++)add(tbox(1.85,0.11,0.42,1),gmWoodD,0,DECK+0.07,z0-i*(z0-z1)/8,p,{cast:false});};
const gmTool=(p,x,z,ry=0,kind='pick')=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 strut([-0.55,0.12,0],[0.55,0.62,0],0.05,gmWood,g);
 if(kind==='pick'){strut([0.3,0.78,0],[0.85,0.42,0],0.055,gmIron,g);
  strut([0.3,0.78,0],[-0.05,0.95,0],0.055,gmIron,g);}
 else{const blade=add(tbox(0.42,0.55,0.07,1),gmIronL,0.68,0.5,0,g);blade.rotation.z=-0.6;}
 return g;};
const gmStretcher=(p,x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK+0.32,z);g.rotation.y=ry;p.add(g);
 add(tbox(2.3,0.13,0.85,1),toon({color:'#c8bfa4'}),0,0,0,g);
 add(tbox(1.7,0.16,0.7,1),toon({color:'#7a4a52'}),-0.1,0.13,0,g,{cast:false});
 add(tbox(0.5,0.2,0.55,1),gmWhite,-0.85,0.16,0,g,{cast:false});
 for(const sd of[-1,1]){strut([-1.45,-0.04,sd*0.48],[1.45,-0.04,sd*0.48],0.05,gmWoodD,g);
  add(tbox(0.12,0.34,0.12,1),gmWoodD,-0.95,-0.22,sd*0.34,g,{cast:false});
  add(tbox(0.12,0.34,0.12,1),gmWoodD,0.95,-0.22,sd*0.34,g,{cast:false});}
 return g;};
// tunnel interior: floor, rails, arch ribs receding, side walls, ceiling, lanterns
const gmTunnelIn=(p,opts={})=>{
 ground(p,26,24,gmEarthD,0,-2,DECK-0.03);
 add(tbox(11,0.14,20,1),gmDirt,0,DECK+0.02,-1,p,{cast:false});
 gmRails(p,3.6,-8);
 for(const sd of[-1,1]){
  add(tbox(0.6,8.5,20,2),gmStoneD,sd*5.1,DECK+4.2,-1.5,p);
  for(let i=0;i<5;i++)add(tbox(0.35,5.6,0.5,1),gmWoodD,sd*4.65,DECK+2.8,2.6-i*2.7,p,{cast:false});}
 add(tbox(11.5,0.55,20,2),gmEarthD,0,DECK+8.15,-1.5,p,{cast:false});
 for(let i=0;i<6;i++){const rz=3.0-i*2.15,rr=4.55-i*0.12;
  const rib=add(new THREE.TorusGeometry(rr,0.19,8,26,Math.PI),i%2?gmWoodD:gmStoneD,
   0,DECK+0.55,rz,p,{cast:false});
  add(tbox(9.6-i*0.2,0.34,0.4,1),gmWoodD,0,DECK+6.55-i*0.1,rz,p,{cast:false});}
 // dark far end with faint glow doorway
 add(tbox(10.4,8.6,0.5,1),toon({color:'#241e18'}),0,DECK+4.2,-9.2,p,{cast:false});
 const glow=add(new THREE.PlaneGeometry(2.5,3.6),
  new THREE.MeshBasicMaterial({color:opts.glow||'#8a6a3a',fog:true}),0,DECK+2.1,-8.9,p,{cast:false});
 glow.userData.ndSkip=true;
 for(const[lx,lz]of[[-3.9,2.4],[3.9,2.4],[-4.1,-0.6],[4.1,-0.6],[-3.8,-3.4],[3.8,-3.4]]){
  strut([lx,DECK+5.6,lz],[lx,DECK+4.35,lz],0.03,gmIron,p);
  gmLantern(p,lx,DECK+4.05,lz,1.15);}
 // pipes + cables along walls, puddles, rubble
 for(const sd of[-1,1]){strut([sd*4.55,DECK+3.4,3.4],[sd*4.55,DECK+3.4,-8.6],0.11,gmIron,p);
  strut([sd*4.55,DECK+2.95,3.4],[sd*4.55,DECK+2.95,-8.6],0.07,gmTeal,p);}
 for(let i=0;i<8;i++){const rx=-3.6+((i*41)%72)/10,rz=2.9-(i%4)*1.7;
  const rock=add(new THREE.SphereGeometry(0.24+(i%3)*0.09,8,6),gmStoneD,rx,DECK+0.14,rz,p,{cast:false});
  rock.scale.y=0.62;}
 for(const[px,pz]of[[-2.2,2.9],[2.5,1.8],[-1.6,-1.9]]){
  const pud=add(new THREE.CylinderGeometry(0.75,0.85,0.05,14),
   new THREE.MeshBasicMaterial({color:'#3a5a6e',fog:true}),px,DECK+0.1,pz,p,{cast:false});
  pud.userData.ndSkip=true;}
};
const gmSkyline=(p,seed=0)=>{const cols=['#b8a894','#9a8a76','#c8b8a0','#a89888','#d0c0a8'];
 for(let i=0;i<9;i++){const bx=-11+i*2.75,bh=3.6+((i*7+seed)%5)*0.9;
  add(tbox(2.3,bh,2.2,1),toon({color:cols[i%5]}),bx,DECK+bh/2,-8.8-(i%2)*1.4,p);
  for(let wy=0;wy<Math.floor(bh/1.1);wy++)for(let wx=0;wx<3;wx++){
   const win=add(new THREE.PlaneGeometry(0.34,0.44),(i+wy+wx)%3?gmWinDay:gmGlow,
    bx-0.65+wx*0.65,DECK+0.8+wy*1.05,-7.65-(i%2)*1.4,p,{cast:false});win.userData.ndSkip=true;}}};
const gmPhone=(p,x,y,z,ring=false)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(tbox(0.62,0.85,0.34,1),gmWoodD,0,0.42,0,g);
 add(tbox(0.5,0.62,0.08,1),gmDark,0,0.46,0.19,g,{cast:false});
 const dial=add(new THREE.CylinderGeometry(0.17,0.17,0.06,14),gmGold,0,0.4,0.25,g,{cast:false});
 dial.rotation.x=Math.PI/2;
 add(new THREE.SphereGeometry(0.07,8,6),gmDark,0,0.4,0.3,g,{cast:false});
 for(const sd of[-1,1])add(new THREE.SphereGeometry(0.11,9,7),gmGold,sd*0.17,0.95,0,g,{cast:false});
 const recv=add(tbox(0.14,0.62,0.14,1),gmDark,0.48,0.55,0.12,g,{cast:false});recv.rotation.z=0.25;
 add(new THREE.CylinderGeometry(0.11,0.13,0.16,9),gmDark,0.4,0.88,0.12,g,{cast:false});
 add(new THREE.CylinderGeometry(0.13,0.11,0.16,9),gmDark,0.57,0.24,0.12,g,{cast:false});
 strut([0.48,0.3,0.12],[0.3,-0.25,0.2],0.028,gmDark,g);
 if(ring){g.userData={baseY:y,ph:1.3};gmDyn.bobbers.push(g);}
 return g;};
const gmCabinet=(p,x,z,n=4)=>{add(tbox(1.25,2.9,0.75,1),gmWoodD,x,DECK+1.45,z,p);
 for(let i=0;i<n;i++){add(tbox(1.02,0.55,0.07,1),gmWood,x,DECK+0.55+i*0.68,z+0.4,p,{cast:false});
  add(tbox(0.42,0.07,0.06,1),gmGold,x,DECK+0.55+i*0.68,z+0.46,p,{cast:false});
  add(tbox(0.34,0.2,0.05,1),gmCream,x,DECK+0.72+i*0.68,z+0.45,p,{cast:false});}};
const gmConfetti=(p,n=36)=>{const cols=['#e83a6a','#18b8c8','#f2c81e','#2e9a4a','#7a3ae8','#f6f2e6'];
 for(let i=0;i<n;i++){const c=add(tbox(0.17,0.24,0.03,1),toon({color:cols[i%6]}),
   -4.2+((i*29)%84)/10,DECK+4.6+((i*17)%30)/10,1.6+(i%4)*0.5,p,{cast:false});
  c.userData={baseX:c.position.x,baseY:c.position.y,ph:i*0.37};gmDyn.confetti.push(c);}};
const gmPapers=(p,x,y,z,n=5)=>{for(let i=0;i<n;i++){
 const pg=add(tbox(0.72,0.045,0.52,1),i%2?gmWhite:gmCream,
  x+((i*29)%40)/100-0.2,y+i*0.05,z+((i*17)%30)/100-0.15,p,{cast:false});
 pg.rotation.y=(i%3-1)*0.3;}};


// Hedy Lamarr, Hollywood / WWII torpedo guidance, 1941-2014. Reuses gm* helpers.
const hlDyn={arcs:[],hop:[],torp:[],bubbles:[],rollHoles:[],spools:[],dials:[],keys:[],
stamps:[],scribble:[],spots:[],reels:[],fish:[],moth:[],pages:[],glow:[],cars:[]};
const hlSeaM=toon({color:'#1e5a7a'}),hlSeaL=toon({color:'#2e7a9a'}),
hlFoam=new THREE.MeshBasicMaterial({color:'#a9cfe0',fog:true}),
hlSteel=toon({color:'#5a6a74'}),hlSteelD=toon({color:'#39434c'}),
hlBrass=toon({color:'#c8983c'}),hlRedM=toon({color:'#b8282b'}),
hlNavyM=toon({color:'#24384e'}),hlTeal=toon({color:'#14665a'}),
hlWallM=texM(P.plaster(8),2,2,'#e6d3a8'),hlWall2=texM(P.plaster(18,28),2,2,'#d8c4a0'),
hlMarble=texM(P.stone(4),4,3,'#cfc8ba'),hlSand=toon({color:'#c8b088'}),
hlDeep=toon({color:'#14405e'}),hlDeep2=toon({color:'#1c5a7e'}),
hlCoral=toon({color:'#d96a5a'}),hlKelp=toon({color:'#2e7a4a'}),
hlGlowM=new THREE.MeshBasicMaterial({color:'#ffe9a8',transparent:true,opacity:0.5,fog:true,depthWrite:false}),
hlWaveM=(col)=>new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.9,fog:true,depthWrite:false});
const hlCrates=(p,x,z,n=3,y=DECK)=>{for(let i=0;i<n;i++){
 add(tbox(0.85,0.7,0.8,1),i%2?gmWood:gmWoodL,x+(i%2)*0.9,y+0.36+Math.floor(i/2)*0.72,z,p)
  .rotation.y=(i%3-1)*0.14;}
 const bar=add(new THREE.CylinderGeometry(0.34,0.38,0.95,11),gmWoodD,x+1.25,y+0.48,z+0.25,p);
 add(new THREE.TorusGeometry(0.37,0.035,6,16),gmIron,x+1.25,y+0.72,z+0.25,p,{cast:false}).rotation.x=Math.PI/2;};
// expanding radio-wave arc (faces camera, opens right unless flipped)
const hlArc=(p,x,y,z,r,col='#ffd84a',ph=0,flip=false)=>{const m=add(
 new THREE.TorusGeometry(r,0.055,6,26,Math.PI*0.95),hlWaveM(col),x,y,z,p,{cast:false});
 m.rotation.z=flip?Math.PI*0.52:-Math.PI*0.475;m.userData={ph,baseR:r,ndSkip:true};
 hlDyn.arcs.push(m);return m;};
const hlArcSet=(p,x,y,z,col='#ffd84a',flip=false)=>{for(let i=0;i<3;i++)
 hlArc(p,x,y,z,0.55+i*0.5,col,i*0.33,flip);};
// hopping signal dot travelling between marker x positions
const hlHopper=(p,xs,y,z,col='#ffd84a')=>{const g=new THREE.Group();
 g.position.set(xs[0],y,z);p.add(g);
 const dot=add(new THREE.SphereGeometry(0.17,11,9),
  new THREE.MeshBasicMaterial({color:col,fog:true}),0,0,0,g,{cast:false});
 dot.userData.ndSkip=true;
 const halo=add(new THREE.TorusGeometry(0.3,0.04,6,20),hlWaveM(col),0,0,0.02,g,{cast:false});
 halo.userData.ndSkip=true;
 g.userData={xs,baseY:y};hlDyn.hop.push(g);return g;};
const hlTower=(p,x,z,h=6.4)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 for(const[bx,bz]of[[-0.85,-0.5],[0.85,-0.5],[-0.85,0.5],[0.85,0.5]])
  strut([bx,0,bz],[bx*0.22,h,0],0.07,hlSteelD,g);
 for(let i=1;i<=4;i++){const y=h*i/4.6,w=0.85*(1-i*0.16);
  strut([-w,y,0.42],[w,y,0.42],0.04,hlSteel,g);
  strut([-w,y-0.9,0.45],[w,y,0.42],0.03,hlSteel,g);
  strut([w,y-0.9,0.45],[-w,y,0.42],0.03,hlSteel,g);}
 add(tbox(1.5,0.16,1.0,1),gmWoodD,0,h*0.52,0,g);
 add(tbox(1.1,0.9,0.85,1),hlNavyM,0,h*0.52+0.55,0,g);
 gmWindow(g,0,h*0.52+0.6,0.46,0.5,0.5,true);
 strut([0,h,0],[0,h+1.5,0],0.05,hlSteelD,g);
 strut([-0.65,h+1.05,0],[0.65,h+1.05,0],0.035,hlSteelD,g);
 strut([-0.45,h+1.38,0],[0.45,h+1.38,0],0.03,hlSteelD,g);
 const beacon=add(new THREE.SphereGeometry(0.14,10,8),
  new THREE.MeshBasicMaterial({color:'#ff4a3a',fog:true}),0,h+1.62,0,g,{cast:false});
 beacon.userData={ph:x};beacon.userData.ndSkip=true;hlDyn.glow.push(beacon);
 return g;};
const hlShip=(p,x,y,z,s=1,dark=false)=>{const outer=new THREE.Group();
 outer.position.set(x,y,z);outer.scale.setScalar(s);p.add(outer);
 const g=new THREE.Group();outer.add(g);
 g.userData={baseY:0,baseRot:0,ph:x*1.3+z};gmDyn.bobbers.push(g);
 const hullM=dark?toon({color:'#2c3138'}):hlNavyM;
 add(tbox(5.6,1.0,1.9,1),hullM,0,0.5,0,g);
 add(tbox(5.85,0.24,2.1,1),gmWoodD,0,1.05,0,g,{cast:false});
 const bow=add(tbox(1.5,0.8,1.5,1),hullM,3.15,0.85,0,g);bow.rotation.z=0.48;
 const stern=add(tbox(1.3,0.95,1.8,1),hullM,-3.0,0.9,0,g);stern.rotation.z=-0.3;
 add(tbox(1.9,1.15,1.6,1),gmWhite,-0.9,1.72,0,g);
 add(tbox(2.1,0.18,1.8,1),hlSteelD,-0.9,2.36,0,g,{cast:false});
 for(let i=0;i<3;i++)gmWindow(g,-1.5+i*0.62,1.85,0.83,0.4,0.5,true);
 const funnel=add(new THREE.CylinderGeometry(0.34,0.42,1.5,12),hlSteelD,-2.1,2.2,0,g);
 add(new THREE.CylinderGeometry(0.36,0.36,0.3,12),hlRedM,-2.1,2.85,0,g,{cast:false});
 strut([1.5,1.1,0],[1.5,4.6,0],0.07,gmWoodD,g);
 strut([1.5,4.6,0],[3.3,1.3,0.5],0.025,gmDark,g);
 strut([1.5,4.6,0],[-0.4,1.3,-0.5],0.025,gmDark,g);
 gmFlag(g,1.85,4.45,0.1,dark?'#2a2622':'#2456a8',1.25);
 hlCrates(g,2.3,0.5,2,1.17);
 const coil=add(new THREE.TorusGeometry(0.38,0.12,8,18),gmRope,0.55,1.28,0.65,g,{cast:false});
 coil.rotation.x=Math.PI/2;
 gmLantern(g,-3.35,2.15,0.65,0.9);gmLantern(g,3.55,1.95,0.6,0.85);
 if(!dark){const can=add(new THREE.CylinderGeometry(0.15,0.2,1.15,11),gmIron,1.05,1.5,0.85,g);
  can.rotation.x=Math.PI/2.25;add(tbox(0.5,0.4,0.65,1),gmWoodD,1.05,1.3,0.6,g,{cast:false});}
 return outer;};
const hlFoamRow=(p,y,z,n=10,w=13)=>{for(let i=0;i<n;i++){
 const fl=add(tbox(0.38+(i%3)*0.22,0.06,0.22,1),hlFoam,
  -w/2+i*(w/(n-1)),y,z+((i%3)-1)*0.55,p,{cast:false});
 fl.rotation.y=(i%3-1)*0.22;fl.userData.ndSkip=true;
 fl.userData={baseX:fl.position.x,baseY:y,ph:i*1.23+z};gmDyn.waves.push(fl);}};
const hlSea=(p)=>{ground(p,72,34,hlSeaM,0,-4,DECK-0.08);
 ground(p,72,12,hlSeaL,0,1.5,DECK-0.04);
 hlFoamRow(p,DECK+0.05,2.6,12);hlFoamRow(p,DECK+0.04,-1.8,11);hlFoamRow(p,DECK+0.03,-5.6,10);
 gmWaveRow(p,DECK+0.02,-3.6,10,15,'#35799c');gmWaveRow(p,DECK+0.0,0.6,9,14,'#2e6f92');
 for(const[hx,hz,hr,hh]of[[-11,-16,8,2.8],[10,-17,9,3.4],[0,-20,12,4.0]]){
  const h=add(new THREE.SphereGeometry(hr,16,11),toon({color:'#4a7a52'}),hx,DECK-hh*0.35,hz,p,{cast:false});
  h.scale.y=hh/hr;}
 gmCloud(p,-5.4,DECK+8.9,-14,1.6);gmCloud(p,5.6,DECK+9.4,-15,1.85);
 gmCloud(p,0.2,DECK+8.2,-12,1.3);gmSunBall(p,-5.1,DECK+8.5,-14,false);};
const hlTorpedo=(p,x,y,z,s=1)=>{const g=new THREE.Group();
 g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const body=add(new THREE.CylinderGeometry(0.52,0.52,4.6,18),hlSteel,0,0,0,g);
 body.rotation.z=Math.PI/2;
 const nose=add(new THREE.SphereGeometry(0.52,16,12),hlBrass,2.3,0,0,g);
 nose.scale.x=1.5;
 const tail=add(new THREE.CylinderGeometry(0.52,0.3,0.8,14),hlSteelD,-2.65,0,0,g);
 tail.rotation.z=Math.PI/2;
 for(const bx of[-1.5,0.2,1.6]){const band=add(new THREE.TorusGeometry(0.54,0.06,8,22),
   bx===0.2?hlRedM:hlBrass,bx,0,0,g,{cast:false});band.rotation.y=Math.PI/2;}
 for(let i=0;i<4;i++){const fin=add(tbox(0.85,0.85,0.09,1),hlSteelD,-2.55,0,0,g,{cast:false});
  fin.rotation.x=i*Math.PI/2;fin.position.y=Math.sin(i*Math.PI/2)*0.55;
  fin.position.z=Math.cos(i*Math.PI/2)*0.55;}
 const prop=new THREE.Group();prop.position.set(-3.2,0,0);g.add(prop);
 for(let i=0;i<3;i++){const blade=add(tbox(0.07,0.95,0.3,1),hlBrass,0,0.42,0,prop,{cast:false});
  const holder=new THREE.Group();holder.rotation.x=i*Math.PI*2/3;prop.add(holder);
  holder.add(blade);blade.position.set(0,0.42,0);}
 add(new THREE.SphereGeometry(0.16,10,8),hlSteelD,0,0,0,prop,{cast:false});
 // receiver box + antenna mast on top
 add(tbox(1.1,0.42,0.7,1),hlNavyM,0.2,0.68,0,g);
 strut([0.2,0.85,0],[0.2,1.65,0],0.04,hlSteelD,g);
 const tip=add(new THREE.SphereGeometry(0.11,9,7),
  new THREE.MeshBasicMaterial({color:'#ffd84a',fog:true}),0.2,1.72,0,g,{cast:false});
 tip.userData={ph:0.7};tip.userData.ndSkip=true;hlDyn.glow.push(tip);
 for(const px of[-0.9,0.9]){const port=add(new THREE.CylinderGeometry(0.15,0.15,0.08,13),
   gmGold,px,0.12,0.5,g,{cast:false});port.rotation.x=Math.PI/2;}
 g.userData={baseX:x,baseY:y,prop};hlDyn.torp.push(g);return g;};
const hlPiano=(p,x,y,z,s=1,roll=false)=>{const g=new THREE.Group();
 g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(tbox(3.5,0.95,1.35,1),toon({color:'#2b2118'}),0,1.35,0,g);
 add(tbox(3.6,0.16,1.45,1),toon({color:'#3d2f22'}),0,1.9,0,g,{cast:false});
 const lid=add(tbox(3.3,0.1,1.5,1),toon({color:'#2b2118'}),-0.15,2.55,-0.55,g);
 lid.rotation.x=-0.62;
 strut([1.35,1.9,-0.3],[1.35,2.95,-1.05],0.045,gmWoodD,g);
 for(const[lx,lz]of[[-1.55,0.5],[1.55,0.5],[-1.55,-0.5],[1.55,-0.5]])
  add(tbox(0.22,0.95,0.22,1),toon({color:'#2b2118'}),lx,0.48,lz,g);
 add(tbox(3.3,0.3,0.55,1),gmWhite,0,1.28,0.92,g,{cast:false});
 for(let i=0;i<14;i++){const wk=add(tbox(0.2,0.09,0.5,1),gmWhite,
   -1.52+i*0.234,1.46,0.95,g,{cast:false});
  wk.userData={baseY:1.46,ph:i*0.55};hlDyn.keys.push(wk);
  if(i%7!==2&&i%7!==6)add(tbox(0.12,0.12,0.32,1),gmDark,
   -1.4+i*0.234,1.52,0.82,g,{cast:false});}
 // sheet music
 const sheet=add(tbox(0.95,1.15,0.05,1),gmWhite,0.45,2.35,0.28,g,{cast:false});
 sheet.rotation.x=-0.28;
 for(let i=0;i<5;i++)add(tbox(0.75,0.035,0.03,1),gmDark,0.45,2.68-i*0.17,0.36-i*0.045,g,{cast:false})
  .rotation.x=-0.28;
 if(roll){ // perforated piano-roll mechanism on top: two spools + holed strip
  add(tbox(2.6,0.18,0.9,1),gmWoodD,-0.2,2.05,0.1,g,{cast:false});
  for(const sd of[-1,1]){const spool=new THREE.Group();
   spool.position.set(-0.2+sd*1.05,2.5,0.1);g.add(spool);
   const drum=add(new THREE.CylinderGeometry(0.34,0.34,0.72,16),gmCream,0,0,0,spool);
   drum.rotation.x=Math.PI/2;
   for(const fz of[-0.4,0.4]){const flange=add(new THREE.CylinderGeometry(0.46,0.46,0.08,16),
     gmWoodD,0,0,fz,spool,{cast:false});flange.rotation.x=Math.PI/2;}
   hlDyn.spools.push(spool);}
  add(tbox(2.1,0.62,0.06,1),gmCream,-0.2,2.5,0.52,g,{cast:false});
  for(let i=0;i<16;i++)for(let j=0;j<3;j++){
   if((i+j)%3===0)continue;
   const hole=add(new THREE.CylinderGeometry(0.055,0.055,0.04,9),gmDark,
    -1.2+i*0.135,2.32+j*0.18,0.56,g,{cast:false});
   hole.rotation.x=Math.PI/2;
   hole.userData={baseX:hole.position.x,span:2.05};hlDyn.rollHoles.push(hole);}}
 return g;};
const hlDial=(p,x,y,z,label)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(tbox(1.35,1.35,0.22,1),hlNavyM,0,0,0,g);
 const face=add(new THREE.CylinderGeometry(0.55,0.55,0.12,24),gmWhite,0,0.08,0.14,g,{cast:false});
 face.rotation.x=Math.PI/2;
 for(let i=0;i<12;i++){const a=i/12*Math.PI*2;
  add(new THREE.SphereGeometry(0.045,7,6),i%3?gmDark:hlRedM,
   Math.sin(a)*0.44,0.08+Math.cos(a)*0.44,0.22,g,{cast:false});}
 const ptr=new THREE.Group();ptr.position.set(0,0.08,0.24);g.add(ptr);
 add(tbox(0.09,0.5,0.05,1),hlRedM,0,0.2,0,ptr,{cast:false});
 add(new THREE.SphereGeometry(0.09,9,7),gmGold,0,0,0.02,ptr,{cast:false});
 hlDyn.dials.push(ptr);
 gmBoard([label],1.15,0.42,0,-0.92,0.14,g,'#24384e','#f6f2e6');
 return g;};
const hlBlueprint=(p,x,y,z)=>{const c=document.createElement('canvas');
 c.width=1024;c.height=768;const g=c.getContext('2d');
 g.fillStyle='#2456a8';g.fillRect(0,0,1024,768);
 g.strokeStyle='#f6f2e6';g.lineWidth=10;g.strokeRect(24,24,976,720);
 g.lineWidth=9;g.beginPath();g.ellipse(512,400,340,95,0,0,Math.PI*2);g.stroke();
 g.beginPath();g.moveTo(852,400);g.lineTo(950,400);g.stroke();
 g.beginPath();g.moveTo(200,400);g.lineTo(110,300);g.moveTo(200,400);g.lineTo(110,500);g.stroke();
 for(const cx of[380,560,720]){g.beginPath();g.arc(cx,400,52,0,Math.PI*2);g.stroke();}
 g.beginPath();g.moveTo(512,305);g.lineTo(512,180);g.stroke();
 for(let i=0;i<3;i++){g.beginPath();g.arc(512,165,42+i*38,-0.4,Math.PI+0.4,true);g.stroke();}
 g.fillStyle='#f6f2e6';g.textAlign='center';
 g.font='bold 92px DejaVu Sans, sans-serif';g.fillText('TORPEDO',512,120);
 g.font='bold 64px DejaVu Sans, sans-serif';g.fillText('GUIDANCE',512,660);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.72),
  new THREE.MeshBasicMaterial({map:P.tex(c),fog:true}));
 m.position.set(x,y,z);p.add(m);
 add(tbox(2.45,1.87,0.1,1),gmWoodD,x,y,z-0.08,p,{cast:false});
 strut([x-0.9,y-0.9,z-0.1],[x-1.15,DECK,z-0.35],0.05,gmWoodD,p);
 strut([x+0.9,y-0.9,z-0.1],[x+1.15,DECK,z-0.35],0.05,gmWoodD,p);
 strut([x,y-0.9,z-0.1],[x,DECK,z-0.75],0.05,gmWoodD,p);
 return m;};
const hlPortrait=(p,x,y,z,w=2.2,h=2.9)=>{const c=document.createElement('canvas');
 c.width=768;c.height=1024;const g=c.getContext('2d');
 g.fillStyle='#24384e';g.fillRect(0,0,768,1024);
 g.fillStyle='#d9a845';g.beginPath();g.arc(384,430,265,0,Math.PI*2);g.fill();
 g.fillStyle='#14665a';g.beginPath();g.ellipse(384,880,300,240,0,Math.PI,0);g.fill();
 g.fillStyle='#f5d0b0';g.beginPath();g.ellipse(384,430,165,205,0,0,Math.PI*2);g.fill();
 g.fillStyle='#16100e';g.beginPath();g.ellipse(384,330,185,150,0,Math.PI,0);g.fill();
 g.fillRect(199,300,60,330);g.fillRect(509,300,60,330);
 g.beginPath();g.ellipse(384,255,150,80,0,Math.PI,0);g.fill();
 g.fillStyle='#2b2118';
 g.beginPath();g.arc(320,440,17,0,Math.PI*2);g.fill();
 g.beginPath();g.arc(448,440,17,0,Math.PI*2);g.fill();
 g.strokeStyle='#b8282b';g.lineWidth=13;g.beginPath();
 g.arc(384,530,62,0.25*Math.PI,0.75*Math.PI);g.stroke();
 g.fillStyle='#f6f2e6';g.textAlign='center';
 g.font='bold 96px DejaVu Sans, sans-serif';g.fillText('HEDY',384,120);
 g.fillText('LAMARR',384,985);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
  new THREE.MeshBasicMaterial({map:P.tex(c),fog:true}));
 m.position.set(x,y,z);p.add(m);
 add(tbox(w+0.35,h+0.35,0.16,1),gmGold,x,y,z-0.1,p,{cast:false});
 add(tbox(w+0.14,h+0.14,0.1,1),gmWoodD,x,y,z-0.05,p,{cast:false});
 return m;};
const hlSpot=(p,x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);
 g.rotation.y=ry;p.add(g);
 for(let i=0;i<3;i++){const a=i/3*Math.PI*2;
  strut([0,1.7,0],[Math.sin(a)*0.75,0,Math.cos(a)*0.75],0.05,hlSteelD,g);}
 const head=new THREE.Group();head.position.set(0,1.95,0);g.add(head);
 const shade=add(new THREE.ConeGeometry(0.55,0.85,16,1,true),hlSteelD,0,0,0,head);
 shade.rotation.x=Math.PI/2.4;
 const bulb=add(new THREE.SphereGeometry(0.3,12,10),gmLampM,0,0.08,0.3,head,{cast:false});
 bulb.userData.ndSkip=true;bulb.userData={ph:x*1.7};hlDyn.glow.push(bulb);
 const cone=add(new THREE.ConeGeometry(1.25,3.4,16,1,true),hlGlowM,0,0.35,1.9,head,{cast:false});
 cone.rotation.x=-Math.PI/2.15;cone.userData.ndSkip=true;
 head.userData={ph:x*1.3};hlDyn.spots.push(head);return g;};
const hlFilmCamera=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 for(let i=0;i<3;i++){const a=i/3*Math.PI*2+0.5;
  strut([0,1.55,0],[Math.sin(a)*0.8,0,Math.cos(a)*0.8],0.055,gmWoodD,g);}
 add(tbox(1.05,1.15,1.5,1),hlSteelD,0,2.15,0,g);
 add(tbox(1.15,0.22,1.6,1),gmWoodD,0,2.82,0,g,{cast:false});
 const lens=add(new THREE.ConeGeometry(0.34,0.8,14),gmIron,0,2.2,1.1,g);
 lens.rotation.x=Math.PI/2;
 const glass=add(new THREE.CylinderGeometry(0.2,0.2,0.08,14),
  new THREE.MeshBasicMaterial({color:'#9fd4e8',fog:true}),0,2.2,1.48,g,{cast:false});
 glass.rotation.x=Math.PI/2;glass.userData.ndSkip=true;
 for(const sd of[-1,1]){const reel=new THREE.Group();
  reel.position.set(sd*0.42,3.35,-0.25);g.add(reel);
  const disc=add(new THREE.CylinderGeometry(0.52,0.52,0.09,20),hlSteel,0,0,0,reel);
  disc.rotation.z=Math.PI/2;
  for(let i=0;i<4;i++){const a=i*Math.PI/2;
   add(new THREE.SphereGeometry(0.11,8,6),gmDark,sd*0.07,Math.sin(a)*0.32,Math.cos(a)*0.32,reel,{cast:false});}
  reel.userData={sd};hlDyn.reels.push(reel);}
 return g;};
const hlStar=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);
 g.scale.setScalar(s);p.add(g);
 for(let i=0;i<5;i++){const a=i/5*Math.PI*2;
  const spike=add(new THREE.ConeGeometry(0.16,0.62,6),gmGold,
   Math.sin(a)*0.3,Math.cos(a)*0.3,0,g,{cast:false});
  spike.rotation.z=-a;}
 add(new THREE.SphereGeometry(0.2,10,8),gmGold,0,0,0,g,{cast:false});
 g.userData={baseX:x,baseY:y,ph:x*2.1};gmDyn.twinkles.push(g);return g;};

// ---- S1 hook: Hollywood film set, Navy turns the torpedo system down ----
const gHlHook=grp(0,0);{
 gmRoom(gHlHook,{wall:hlWallM,floor:gmWoodD,lit:true,rugCol:'#7a2e3a',rugCol2:'#9a4a52'});
 // painted backdrop flats: sky, skyline, sun
 add(tbox(11,5.6,0.18,1),toon({color:'#8fc4e0'}),0,DECK+3.6,-5.05,gHlHook,{cast:false});
 const sunD=add(new THREE.CylinderGeometry(0.85,0.85,0.1,22),
  new THREE.MeshBasicMaterial({color:'#ffd84a',fog:true}),-3.6,DECK+5.5,-4.9,gHlHook,{cast:false});
 sunD.rotation.x=Math.PI/2;sunD.userData.ndSkip=true;
 for(let i=0;i<8;i++){const bh=1.6+((i*37)%3)*0.75;
  add(tbox(1.25,bh,0.14,1),toon({color:i%2?'#5a7a9a':'#486a8a'}),
   -4.6+i*1.32,DECK+0.85+bh/2,-4.88,gHlHook,{cast:false});}
 for(const sd of[-1,1]){strut([sd*5.3,DECK,-4.6],[sd*5.3,DECK+6.4,-4.6],0.07,gmWoodD,gHlHook);
  strut([sd*5.3,DECK+6.4,-4.6],[sd*4.2,DECK,-4.6],0.05,gmWoodD,gHlHook);}
 gmBoard(['HEDY LAMARR','HOLLYWOOD STAR'],4.7,1.35,0,DECK+7.05,-0.9,gHlHook,'#7a1e3a','#f6f2e6');
 hlStar(gHlHook,-3.1,DECK+7.05,-0.85,1.15);hlStar(gHlHook,3.1,DECK+7.05,-0.85,1.15);
 // platform + red carpet for Hedy
 add(tbox(2.6,0.42,1.9,1),gmWoodD,0,DECK+0.21,0.35,gHlHook);
 add(tbox(2.7,0.08,2.0,1),hlRedM,0,DECK+0.45,0.35,gHlHook,{cast:false});
 hlBlueprint(gHlHook,-2.28,DECK+2.6,-1.15);
 // navy desk + big NO stamp dipping on the proposal
 gmDesk(gHlHook,2.75,-0.85,2.3);
 const stamp=new THREE.Group();stamp.position.set(2.75,DECK+2.5,-0.7);gHlHook.add(stamp);
 add(tbox(0.95,0.34,0.7,1),hlRedM,0,0,0,stamp);
 gmBoard(['NO'],0.8,0.5,0,0.02,0.37,stamp,'#b8282b','#f6f2e6');
 add(new THREE.CylinderGeometry(0.11,0.15,0.55,10),gmWoodD,0,0.45,0,stamp);
 add(new THREE.SphereGeometry(0.17,10,8),gmWoodD,0,0.78,0,stamp,{cast:false});
 stamp.userData={baseY:DECK+2.5};hlDyn.stamps.push(stamp);
 hlFilmCamera(gHlHook,-3.25,2.05);
 hlSpot(gHlHook,3.35,1.5,-0.5);hlSpot(gHlHook,-4.3,-0.4,0.7);
 // director chair, clapper, film cans, crates
 const chair=new THREE.Group();chair.position.set(3.65,DECK,-2.6);gHlHook.add(chair);
 add(tbox(0.95,0.1,0.85,1),hlTeal,0,0.85,0,chair);
 add(tbox(0.95,0.75,0.1,1),hlTeal,0,1.65,-0.4,chair);
 for(const[lx,lz]of[[-0.42,0.36],[0.42,0.36],[-0.42,-0.36],[0.42,-0.36]])
  strut([lx,0,lz],[lx*0.8,0.85,lz*0.8],0.045,gmWoodD,chair);
 gmBoard(['DIRECTOR'],1.05,0.4,3.65,DECK+2.25,-2.58,gHlHook,'#24384e','#f6f2e6');
 const clap=new THREE.Group();clap.position.set(-1.7,DECK+1.05,1.55);
 clap.rotation.y=0.3;gHlHook.add(clap);
 add(tbox(0.95,0.7,0.09,1),gmDark,0,0,0,clap);
 for(let i=0;i<4;i++){const stripe=add(tbox(0.2,0.16,0.04,1),gmWhite,
   -0.36+i*0.24,0.42,0.06,clap,{cast:false});stripe.rotation.z=0.5;}
 gmBoard(['HOLLYWOOD'],0.9,0.34,0,-0.08,0.07,clap,'#2a2622','#f6f2e6');
 for(let i=0;i<3;i++){const can=add(new THREE.CylinderGeometry(0.42,0.42,0.16,18),
   hlSteel,1.8,DECK+0.12+i*0.19,1.7,gHlHook);can.rotation.y=i*0.5;}
 hlCrates(gHlHook,-5.0,-2.6,3);hlCrates(gHlHook,4.6,-3.4,2);
 gmBunting(gHlHook,6.1,-4.55,5.2);
 gmLowBoard(gHlHook,['TORPEDO','GUIDANCE'],-1.45,'#2456a8','#f6f2e6');
 gmLowBoard(gHlHook,['NAVY TURNED','IT DOWN'],1.45,'#b8282b','#f6f2e6');
}
// ---- S2 enemy jamming blocks a signal on one frequency ----
const gHlJam=grp(60,0);{
 hlSea(gHlJam);
 // rocky islet + radio tower left
 const rock=add(new THREE.SphereGeometry(2.1,14,10),gmStoneD,-2.95,DECK-0.55,-1.6,gHlJam);
 rock.scale.y=0.62;
 const rock2=add(new THREE.SphereGeometry(1.25,12,9),gmStone,-1.7,DECK-0.5,-0.7,gHlJam);
 rock2.scale.y=0.6;
 hlTower(gHlJam,-2.95,-1.6,5.6);
 hlArcSet(gHlJam,-2.45,DECK+6.15,-1.4,'#ffd84a');
 // navy ship right, jammer boat centre foreground
 hlShip(gHlJam,2.6,DECK-0.25,-2.1,0.82);
 gmSteam(gHlJam,0.95,DECK+2.7,-2.3,5,-0.8);
 hlShip(gHlJam,-0.55,DECK-0.32,1.95,0.56,true);
 // jammer box with scribble static + red X over the single wave
 const jam=new THREE.Group();jam.position.set(-0.25,DECK+1.02,2.05);gHlJam.add(jam);
 add(tbox(1.15,0.85,0.8,1),hlSteelD,0,0,0,jam);
 add(tbox(0.95,0.6,0.08,1),gmDark,0,0.05,0.42,jam,{cast:false});
 for(let i=0;i<3;i++){const dial=add(new THREE.CylinderGeometry(0.13,0.13,0.07,13),
   i===1?hlRedM:gmGold,-0.3+i*0.3,0.12,0.48,jam,{cast:false});dial.rotation.x=Math.PI/2;}
 strut([0.35,0.42,0],[0.75,1.75,0],0.04,hlSteelD,jam);
 const jtip=add(new THREE.SphereGeometry(0.11,9,7),
  new THREE.MeshBasicMaterial({color:'#ff4a3a',fog:true}),0.75,1.82,0,jam,{cast:false});
 jtip.userData={ph:2.2};jtip.userData.ndSkip=true;hlDyn.glow.push(jtip);
 const scrib=new THREE.Group();scrib.position.set(-0.25,DECK+3.6,0.7);gHlJam.add(scrib);
 const zig=[[-1.5,0.55],[-0.95,-0.5],[-0.45,0.6],[0.05,-0.55],[0.55,0.55],[1.05,-0.45],[1.5,0.5]];
 for(let i=0;i<zig.length-1;i++)
  strut([zig[i][0],zig[i][1],0],[zig[i+1][0],zig[i+1][1],0],0.075,hlRedM,scrib);
 const zig2=zig.map(p=>[p[0]*0.8,-p[1]*0.8+0.15]);
 for(let i=0;i<zig2.length-1;i++)
  strut([zig2[i][0],zig2[i][1],0.25],[zig2[i+1][0],zig2[i+1][1],0.25],0.055,
   toon({color:'#ff8a30'}),scrib);
 scrib.userData={baseX:-0.25,baseY:DECK+3.6};hlDyn.scribble.push(scrib);
 for(const sd of[-1,1]){const bar=add(tbox(1.7,0.22,0.12,1),hlRedM,
   -0.25,DECK+3.6,1.05,gHlJam,{cast:false});bar.rotation.z=sd*0.72;}
 hlArcSet(gHlJam,0.35,DECK+3.05,1.55,'#ff6a4a');
 gmBoard(['ONE FREQUENCY','ONE SIGNAL'],4.8,1.55,0,DECK+7.55,-4.7,gHlJam,'#24384e','#f6f2e6');
 gmLowBoard(gHlJam,['ENEMY','JAMMING'],-1.45,'#b8282b','#f6f2e6');
 gmLowBoard(gHlJam,['SIGNAL','BLOCKED'],1.45,'#24384e','#f6f2e6');
}
// ---- S3 transmitter/receiver hop through 88 frequencies, torpedo gliding ----
const gHlHop=grp(120,0);{
 // underwater: deep backdrop, seabed, surface strip, light rays
 add(tbox(26,13,0.4,1),hlDeep,0,DECK+3.6,-6.2,gHlHop,{cast:false});
 add(tbox(26,4.2,0.3,1),hlDeep2,0,DECK+6.6,-6.0,gHlHop,{cast:false});
 ground(gHlHop,30,16,hlSand,0,-0.5,DECK-0.05);
 for(let i=0;i<9;i++){const crest=add(new THREE.SphereGeometry(0.85,11,8),hlFoam,
   -7.2+i*1.8,DECK+8.35,-5.2,gHlHop,{cast:false});
  crest.scale.set(1.6,0.32,0.7);crest.userData.ndSkip=true;
  crest.userData={baseX:crest.position.x,baseY:DECK+8.35,ph:i*1.31};gmDyn.waves.push(crest);}
 for(const rx of[-4.2,-1.4,1.6,4.4]){const ray=add(new THREE.ConeGeometry(0.8,8.6,12,1,true),
   new THREE.MeshBasicMaterial({color:'#ffe9a8',transparent:true,opacity:0.2,fog:true,depthWrite:false}),rx,DECK+4.4,-4.4,gHlHop,{cast:false});
  ray.rotation.z=0.22;ray.userData.ndSkip=true;}
 // rocks, coral, kelp
 for(const[rx,rz,rs]of[[-4.6,-2.2,1.15],[4.7,-2.4,1.3],[-3.2,-3.6,0.85],[3.3,-3.8,0.95],[0.2,-4.3,0.75]]){
  const rock=add(new THREE.SphereGeometry(rs,12,9),gmStoneD,rx,DECK+rs*0.28,rz,gHlHop);
  rock.scale.y=0.62;}
 for(const[cx,cz]of[[-4.1,-1.3],[4.25,-1.5],[-2.4,-3.1],[2.6,-3.3]]){
  for(let i=0;i<4;i++){const branch=add(new THREE.CylinderGeometry(0.07,0.13,0.85,7),
    i%2?hlCoral:toon({color:'#e88ab0'}),cx+(i%2)*0.3-0.15,DECK+0.42,cz,gHlHop,{cast:false});
   branch.rotation.z=(i-1.5)*0.32;}}
 for(const kx of[-5.2,-4.85,5.0,5.35,-1.9,2.05]){
  const kelp=new THREE.Group();kelp.position.set(kx,DECK,-2.9-Math.abs(kx)*0.14);gHlHop.add(kelp);
  for(let i=0;i<4;i++){const seg=add(tbox(0.17,0.95,0.07,1),hlKelp,
    Math.sin(i*1.1)*0.16,0.48+i*0.88,0,kelp,{cast:false});seg.rotation.z=Math.sin(i*1.1)*0.3;}
  kelp.userData={baseX:kx,baseY:DECK,ph:kx*1.9};gmDyn.lanterns.push(kelp);}
 // frequency markers row + hopping signal dot
 const markerXs=[];
 for(let i=0;i<8;i++){const mx=-3.85+i*1.1;markerXs.push(mx);
  add(tbox(0.16,1.5,0.16,1),hlSteel,mx,DECK+5.55,-2.6,gHlHop,{cast:false});
  const bulb=add(new THREE.SphereGeometry(0.19,11,9),
   new THREE.MeshBasicMaterial({color:i%2?'#7ad4ff':'#ffd84a',fog:true}),
   mx,DECK+6.42,-2.6,gHlHop,{cast:false});
  bulb.userData={ph:i*0.9};bulb.userData.ndSkip=true;hlDyn.glow.push(bulb);}
 strut([-4.15,DECK+6.42,-2.65],[4.15,DECK+6.42,-2.65],0.035,hlSteelD,gHlHop);
 hlHopper(gHlHop,markerXs,DECK+6.42,-2.25,'#ffd84a');
 hlArcSet(gHlHop,-3.4,DECK+4.35,-1.9,'#7ad4ff');
 hlArcSet(gHlHop,3.4,DECK+4.35,-1.9,'#ffd84a',true);
 // hero torpedo gliding centre (no impact)
 hlTorpedo(gHlHop,0,DECK+2.8,-0.7,0.84);
 // bubbles rising from torpedo + seabed vents
 for(let i=0;i<16;i++){const bub=add(new THREE.SphereGeometry(0.09+(i%3)*0.05,9,7),
   new THREE.MeshBasicMaterial({color:'#cfeaf8',transparent:true,opacity:0.75,fog:true}),
   -3.4+(i*0.47)%6.8,DECK+1.2+(i%5)*0.7,-1.3+(i%3)*0.55,gHlHop,{cast:false});
  bub.userData={baseX:bub.position.x,baseY:bub.position.y,ph:i*0.37};
  bub.userData.ndSkip=true;hlDyn.bubbles.push(bub);}
 // fish school
 for(let i=0;i<6;i++){const fish=new THREE.Group();
  fish.position.set(-4.6+i*1.75,DECK+1.55+(i%3)*0.55,-3.4-(i%2)*0.7);gHlHop.add(fish);
  const fbody=add(new THREE.SphereGeometry(0.3,11,8),
   toon({color:['#e88a3a','#3aa8c8','#d96a8a'][i%3]}),0,0,0,fish,{cast:false});
  fbody.scale.set(1.7,0.75,0.55);
  const ftail=add(new THREE.ConeGeometry(0.3,0.55,8),
   toon({color:['#e88a3a','#3aa8c8','#d96a8a'][i%3]}),-0.68,0,0,fish,{cast:false});
  ftail.rotation.z=Math.PI/2;ftail.scale.z=0.35;
  add(new THREE.SphereGeometry(0.06,7,6),gmDark,0.36,0.09,0.15,fish,{cast:false});
  fish.userData={baseX:fish.position.x,baseY:fish.position.y,ph:i*1.37};
  hlDyn.fish.push(fish);}
 // piano keys row foreground
 add(tbox(8.4,0.34,1.25,1),toon({color:'#2b2118'}),0,DECK+0.17,2.35,gHlHop);
 for(let i=0;i<18;i++){const wk=add(tbox(0.4,0.14,1.05,1),gmWhite,
   -3.83+i*0.45,DECK+0.4,2.4,gHlHop,{cast:false});
  wk.userData={baseY:DECK+0.4,ph:i*0.55};hlDyn.keys.push(wk);
  if(i%7!==2&&i%7!==6)add(tbox(0.24,0.18,0.62,1),gmDark,
   -3.6+i*0.45,DECK+0.5,2.18,gHlHop,{cast:false});}
 gmBoard(['88 FREQUENCIES','LIKE PIANO KEYS'],4.8,1.55,0,DECK+7.85,-4.4,gHlHop,'#14665a','#f6f2e6');
 gmLowBoard(gHlHop,['TRANSMITTER','+ RECEIVER'],-1.45,'#24384e','#f6f2e6');
 gmLowBoard(gHlHop,['HOP','HOP','HOP'],1.45,'#b8282b','#f6f2e6');
}
// ---- S4 George Antheil's perforated piano roll keeps them in step ----
const gHlRoll=grp(180,0);{
 gmRoom(gHlRoll,{wall:hlWall2,floor:gmWood,lit:true,rugCol:'#2e4a5a',rugCol2:'#3e6a7a'});
 gmBoard(['GEORGE ANTHEIL','PIANO ROLL KEPT STEP'],4.9,1.35,0,DECK+7.05,-0.9,gHlRoll,'#4a2e5a','#f6f2e6');
 hlPiano(gHlRoll,-0.55,DECK,-0.85,1.12,true);
 // twin dials turning together on stands
 for(const[dx,label]of[[-3.05,'TX'],[3.05,'RX']]){
  strut([dx,DECK,-1.7],[dx,DECK+2.15,-1.7],0.09,gmWoodD,gHlRoll);
  add(tbox(1.0,0.18,0.8,1),gmWoodD,dx,DECK+0.09,-1.7,gHlRoll);
  hlDial(gHlRoll,dx,DECK+3.55,-1.7,label);}
 hlBlueprint(gHlRoll,0,DECK+4.95,-4.85);
 // workbench with radio boxes, glowing tubes, tools
 gmDesk(gHlRoll,3.35,-3.55,2.6);gmDesk(gHlRoll,-3.5,-3.6,2.4);
 for(const[rx,rz]of[[2.85,-3.75],[3.9,-3.45],[-3.85,-3.8]]){
  add(tbox(0.85,0.65,0.6,1),hlSteelD,rx,DECK+1.5,rz,gHlRoll);
  for(let i=0;i<3;i++){const tube=add(new THREE.CylinderGeometry(0.09,0.11,0.42,9),
    new THREE.MeshBasicMaterial({color:'#ffb060',fog:true}),
    rx-0.24+i*0.24,DECK+2.02,rz,gHlRoll,{cast:false});
   tube.userData={ph:rx+i};tube.userData.ndSkip=true;hlDyn.glow.push(tube);}}
 gmClock(gHlRoll,-4.6,DECK+5.3,-5.15,1.15);
 gmBooks(gHlRoll,4.55,DECK+3.6,-5.15,7,1.7);gmBooks(gHlRoll,4.55,DECK+4.55,-5.15,6,1.5);
 gmBooks(gHlRoll,-4.55,DECK+3.6,-5.15,7,1.7);
 hlCrates(gHlRoll,-5.0,-0.9,3);hlCrates(gHlRoll,4.55,-0.7,2);
 const stool=new THREE.Group();stool.position.set(-0.55,DECK,0.95);gHlRoll.add(stool);
 add(new THREE.CylinderGeometry(0.55,0.55,0.16,15),gmWoodD,0,0.85,0,stool);
 for(let i=0;i<3;i++){const a=i/3*Math.PI*2;
  strut([Math.sin(a)*0.4,0.8,Math.cos(a)*0.4],[Math.sin(a)*0.52,0,Math.cos(a)*0.52],0.05,gmWoodD,stool);}
 gmBoard(['PERFORATED','ROLL'],1.7,1.0,-2.95,DECK+5.15,-4.7,gHlRoll,'#24384e','#f6f2e6');
 gmBoard(['IN STEP'],1.7,0.85,2.95,DECK+5.15,-4.7,gHlRoll,'#14665a','#f6f2e6');
 gmLowBoard(gHlRoll,['COMPOSER','+ STAR'],-1.45,'#4a2e5a','#f6f2e6');
 gmLowBoard(gHlRoll,['DIALS IN','STEP'],1.45,'#14665a','#f6f2e6');
}
// ---- S5 patent expires 1959, neither inventor earns royalties ----
const gHlPatent=grp(0,60);{
 gmRoom(gHlPatent,{wall:hlWallM,floor:gmWoodD,lit:true,rugCol:'#5a4a3a',rugCol2:'#7a6a52'});
 gmBoard(['PATENT EXPIRED','1959'],4.6,1.35,0,DECK+7.05,-0.9,gHlPatent,'#b8282b','#f6f2e6');
 // big patent document centre on easel
 const doc=new THREE.Group();doc.position.set(0,DECK+3.35,-1.55);gHlPatent.add(doc);
 add(tbox(2.35,3.1,0.1,1),gmCream,0,0,0,doc);
 add(tbox(2.5,0.3,0.14,1),hlNavyM,0,1.62,0,doc,{cast:false});
 gmBoard(['PATENT'],1.7,0.55,0,1.12,0.08,doc,'#f2e6c8','#2b2118');
 gmBoard(['2,292,387'],1.85,0.5,0,0.55,0.08,doc,'#f2e6c8','#b8282b');
 for(let i=0;i<5;i++)add(tbox(1.75-(i%2)*0.4,0.09,0.04,1),gmDark,
  -0.08,-0.05-i*0.3,0.08,doc,{cast:false});
 const seal=add(new THREE.CylinderGeometry(0.34,0.34,0.08,18),hlRedM,0.72,-1.18,0.09,doc,{cast:false});
 seal.rotation.x=Math.PI/2;
 add(tbox(0.36,0.1,0.04,1),gmWhite,0.72,-1.18,0.15,doc,{cast:false});
 const exp=gmBoard(['EXPIRED'],1.9,0.62,0,-0.72,0.12,doc,'#b8282b','#f6f2e6');
 exp.rotation.z=-0.16;
 strut([-0.95,-1.55,-0.12],[-1.25,-3.35,-0.5],0.06,gmWoodD,doc);
 strut([0.95,-1.55,-0.12],[1.25,-3.35,-0.5],0.06,gmWoodD,doc);
 // wall calendar 1959 with fluttering pages
 const cal=new THREE.Group();cal.position.set(3.75,DECK+4.7,-5.15);gHlPatent.add(cal);
 add(tbox(1.85,2.3,0.12,1),gmWhite,0,0,0,cal,{cast:false});
 gmBoard(['1959'],1.6,0.72,0,0.68,0.09,cal,'#b8282b','#f6f2e6');
 for(let r=0;r<4;r++)for(let cI=0;cI<5;cI++)
  add(tbox(0.24,0.24,0.04,1),toon({color:(r*5+cI)%7?'#d8d2c2':'#e8a8a8'}),
   -0.62+cI*0.31,-0.05-r*0.33,0.09,cal,{cast:false});
 for(let i=0;i<3;i++){const page=add(tbox(1.7,0.5,0.04,1),gmCream,
   0,-1.32-i*0.07,0.1+i*0.05,cal,{cast:false});
  page.userData={ph:i*1.4};hlDyn.pages.push(page);}
 gmBoard(['SECRET','COMMUNICATION','SYSTEM'],1.95,1.5,-3.35,DECK+4.85,-4.85,gHlPatent,'#24384e','#f6f2e6');
 // desk foreground: empty coin purse + moth, empty jar, papers
 gmDesk(gHlPatent,0,1.5,3.4);
 const purse=new THREE.Group();purse.position.set(-0.8,DECK+1.45,1.6);gHlPatent.add(purse);
 const pbody=add(new THREE.SphereGeometry(0.42,13,10),toon({color:'#7a2e4a'}),0,0,0,purse);
 pbody.scale.set(1.15,0.78,0.8);
 const flap=add(tbox(0.72,0.3,0.09,1),toon({color:'#5e2238'}),0,0.34,-0.18,purse);
 flap.rotation.x=-0.85;
 add(new THREE.TorusGeometry(0.3,0.05,7,18),gmGold,0,0.3,0.05,purse,{cast:false})
  .rotation.x=Math.PI/2.3;
 const moth=new THREE.Group();moth.position.set(-1.2,DECK+2.85,1.65);gHlPatent.add(moth);
 add(new THREE.SphereGeometry(0.09,8,6),gmCream,0,0,0,moth,{cast:false});
 const wings=[];
 for(const sd of[-1,1]){const wing=add(tbox(0.42,0.05,0.3,1),gmCream,sd*0.24,0.05,0,moth,{cast:false});
  wing.userData.side=sd;wings.push(wing);}
 moth.userData={baseX:-1.2,baseY:DECK+2.85,wings};hlDyn.moth.push(moth);
 const jar=add(new THREE.CylinderGeometry(0.34,0.38,0.85,14),
  new THREE.MeshBasicMaterial({color:'#bfe0ea',transparent:true,opacity:0.45,fog:true}),
  1.55,DECK+1.62,1.55,gHlPatent,{cast:false});
 jar.userData.ndSkip=true;
 add(new THREE.CylinderGeometry(0.36,0.36,0.09,14),hlSteelD,1.55,DECK+2.08,1.55,gHlPatent,{cast:false});
 gmBoard(['EMPTY'],1.05,0.45,1.55,DECK+2.62,1.55,gHlPatent,'#24384e','#f6f2e6');
 // filing cabinets, books, clock, crates
 for(const cx of[-4.7,4.7]){add(tbox(1.5,3.3,0.9,1),hlSteel,cx,DECK+1.65,-3.6,gHlPatent);
  for(let i=0;i<4;i++){add(tbox(1.28,0.62,0.07,1),hlSteelD,cx,DECK+0.55+i*0.78,-3.12,gHlPatent,{cast:false});
   add(tbox(0.55,0.08,0.06,1),gmGold,cx,DECK+0.55+i*0.78,-3.06,gHlPatent,{cast:false});}}
 gmClock(gHlPatent,0,DECK+5.9,-5.15,1.05);
 gmBooks(gHlPatent,-3.7,DECK+3.1,-5.15,7,1.7);gmBooks(gHlPatent,3.7,DECK+2.9,-5.15,6,1.5);
 hlCrates(gHlPatent,-5.0,-0.9,3);hlCrates(gHlPatent,4.55,-0.7,2);
 gmLowBoard(gHlPatent,['NEITHER','EARNED'],-1.45,'#24384e','#f6f2e6');
 gmLowBoard(gHlPatent,['NO','ROYALTIES'],1.45,'#b8282b','#f6f2e6');
}
// ---- S6 frequency hopping foundational to spread-spectrum communications ----
const gHlModern=grp(60,60);{
 ground(gHlModern,34,20,toon({color:'#8a949c'}),0,-1,DECK-0.02);
 ground(gHlModern,34,4.6,toon({color:'#4a5058'}),0,2.9,DECK+0.01);
 for(let i=0;i<9;i++)add(tbox(1.15,0.05,0.22,1),gmWhite,
  -7.2+i*1.8,DECK+0.05,2.9,gHlModern,{cast:false});
 gmSkyline(gHlModern,3);
 gmCloud(gHlModern,-5.2,DECK+9.0,-13,1.6);gmCloud(gHlModern,5.6,DECK+9.5,-14,1.85);
 gmSunBall(gHlModern,5.3,DECK+8.6,-14,false);
 hlTower(gHlModern,0,-5.4,6.2);
 hlArcSet(gHlModern,0.4,DECK+8.05,-5.05,'#ffd84a');
 hlArcSet(gHlModern,-0.4,DECK+8.05,-5.05,'#7ad4ff',true);
 // giant phone left, tablet right, glowing screens with hopping arcs
 const phone=new THREE.Group();phone.position.set(-2.8,DECK,0.55);phone.scale.setScalar(0.86);
 phone.rotation.y=0.22;gHlModern.add(phone);
 add(tbox(1.55,3.1,0.22,1),gmDark,0,1.85,0,phone);
 const pscreen=add(tbox(1.32,2.65,0.07,1),
  new THREE.MeshBasicMaterial({color:'#bfe8f8',fog:true}),0,1.9,0.14,phone,{cast:false});
 pscreen.userData={ph:0.4};pscreen.userData.ndSkip=true;hlDyn.glow.push(pscreen);
 hlArcSet(phone,-0.32,2.55,0.24,'#2456a8');
 gmBoard(['PHONE'],1.15,0.42,0,1.02,0.16,phone,'#24384e','#f6f2e6');
 add(tbox(0.9,0.34,0.7,1),gmWoodD,0,0.17,0,phone);
 const tablet=new THREE.Group();tablet.position.set(2.85,DECK,0.45);tablet.scale.setScalar(0.86);
 tablet.rotation.y=-0.22;gHlModern.add(tablet);
 add(tbox(2.15,2.8,0.2,1),hlSteelD,0,1.7,0,tablet);
 const tscreen=add(tbox(1.9,2.35,0.07,1),
  new THREE.MeshBasicMaterial({color:'#ffe9c8',fog:true}),0,1.78,0.13,tablet,{cast:false});
 tscreen.userData={ph:1.6};tscreen.userData.ndSkip=true;hlDyn.glow.push(tscreen);
 hlArcSet(tablet,-0.4,2.3,0.23,'#b8282b');
 gmBoard(['TABLET'],1.3,0.42,0,0.92,0.15,tablet,'#7a1e3a','#f6f2e6');
 add(tbox(1.1,0.34,0.75,1),gmWoodD,0,0.17,0,tablet);
 // hopping dot between tower, phone and tablet
 hlHopper(gHlModern,[-3.15,-1.6,0,1.6,3.2],DECK+5.15,-1.6,'#ffd84a');
 for(const mx of[-3.15,-1.6,0,1.6,3.2]){
  const bulb=add(new THREE.SphereGeometry(0.16,10,8),
   new THREE.MeshBasicMaterial({color:'#7ad4ff',fog:true}),mx,DECK+5.15,-1.75,gHlModern,{cast:false});
  bulb.userData={ph:mx};bulb.userData.ndSkip=true;hlDyn.glow.push(bulb);
  strut([mx,DECK+3.4,-1.85],[mx,DECK+5.0,-1.8],0.04,hlSteelD,gHlModern);}
 // street lamps, trees, moving car, bench
 for(const lx of[-4.9,4.9]){strut([lx,DECK,-0.6],[lx,DECK+3.3,-0.6],0.07,hlSteelD,gHlModern);
  gmLantern(gHlModern,lx,DECK+3.55,-0.6,1.15);}
 gmTree(gHlModern,-5.3,-2.6,0.95);gmTree(gHlModern,5.4,-2.8,1.05);
 gmTree(gHlModern,-2.1,-3.4,0.8);gmTree(gHlModern,2.2,-3.5,0.85);
 const car=new THREE.Group();car.position.set(-6,DECK-0.18,5.35);car.scale.setScalar(0.9);gHlModern.add(car);
 add(tbox(2.3,0.62,1.15,1),hlRedM,0,0.35,0,car);
 add(tbox(1.35,0.58,1.05,1),toon({color:'#8a1e24'}),-0.1,0.92,0,car);
 add(tbox(1.15,0.44,1.08,1),gmWinDay,-0.1,0.95,0,car,{cast:false});
 const wheels=[];
 for(const[wx,wz]of[[-0.8,0.58],[0.8,0.58],[-0.8,-0.58],[0.8,-0.58]]){
  const wheel=add(new THREE.CylinderGeometry(0.3,0.3,0.16,14),gmDark,wx,0.02,wz,car);
  wheel.rotation.x=Math.PI/2;wheels.push(wheel);}
 car.visible=false; // removed: crossed the subtitle zone in master QC
 car.userData={baseY:DECK-0.18,speed:0.055,ph:0,wheels};hlDyn.cars.push(car);
 add(tbox(2.2,0.14,0.65,1),gmWood,-1.5,DECK+0.62,-1.15,gHlModern);
 for(const sd of[-1,1])add(tbox(0.16,0.6,0.6,1),hlSteelD,-1.5+sd*0.9,DECK+0.3,-1.15,gHlModern);
 gmBoard(['FREQUENCY HOPPING','SPREAD-SPECTRUM'],5.1,1.55,0,DECK+7.55,-4.7,gHlModern,'#14665a','#f6f2e6');
 gmLowBoard(gHlModern,['LATER','WIRELESS'],-1.45,'#24384e','#f6f2e6');
 gmLowBoard(gHlModern,['BUILT ON','HOPPING'],1.45,'#7a1e3a','#f6f2e6');
}
// ---- S7 National Inventors Hall of Fame 2014, after her death ----
const gHlMuseum=grp(120,60);{
 gmRoom(gHlMuseum,{wall:hlMarble,floor:hlMarble,lit:true,rugCol:'#7a1e3a',rugCol2:'#9a2e4a',
  ceil:gmCream,windows:false});
 gmBoard(['HALL OF FAME','AFTER HER DEATH'],4.8,1.35,0,DECK+7.05,-0.9,gHlMuseum,'#7a1e3a','#f6f2e6');
 hlStar(gHlMuseum,-3.2,DECK+7.05,-0.85,1.1);hlStar(gHlMuseum,3.2,DECK+7.05,-0.85,1.1);
 // columns + entablature
 for(const cx of[-5.1,-3.4,3.4,5.1]){
  add(new THREE.CylinderGeometry(0.42,0.48,6.9,15),hlMarble,cx,DECK+3.75,-3.9,gHlMuseum);
  add(tbox(1.15,0.4,1.15,1),gmGold,cx,DECK+7.35,-3.9,gHlMuseum,{cast:false});
  add(tbox(1.15,0.45,1.15,1),gmGold,cx,DECK+0.22,-3.9,gHlMuseum,{cast:false});}
 add(tbox(12.5,0.55,1.1,1),hlMarble,0,DECK+7.75,-3.9,gHlMuseum,{cast:false});
 // framed portrait centre back
 hlPortrait(gHlMuseum,0,DECK+4.35,-5.05,2.25,3.0);
 // plaque pedestal centre foreground
 const ped=new THREE.Group();ped.position.set(0,DECK,0.95);gHlMuseum.add(ped);
 add(tbox(1.15,1.5,0.85,1),hlMarble,0,0.75,0,ped);
 add(tbox(1.45,0.24,1.05,1),gmGold,0,1.6,0,ped,{cast:false});
 const plaque=gmBoard(['HEDY LAMARR','2014'],2.15,1.05,0,2.35,0.18,ped,'#d9a845','#2b2118');
 plaque.rotation.x=-0.14;
 hlStar(ped,-1.35,2.35,0.25,0.8);hlStar(ped,1.35,2.35,0.25,0.8);
 // rope barrier with gold posts
 for(const px of[-2.5,-0.85,0.85,2.5]){
  strut([px,DECK,2.15],[px,DECK+1.05,2.15],0.055,gmGold,gHlMuseum);
  add(new THREE.SphereGeometry(0.13,10,8),gmGold,px,DECK+1.12,2.15,gHlMuseum,{cast:false});
  add(new THREE.CylinderGeometry(0.3,0.36,0.12,13),gmGold,px,DECK+0.06,2.15,gHlMuseum,{cast:false});}
 for(const[ax,bx]of[[-2.5,-0.85],[-0.85,0.85],[0.85,2.5]]){
  strut([ax,DECK+1.02,2.15],[(ax+bx)/2,DECK+0.72,2.15],0.05,hlRedM,gHlMuseum);
  strut([(ax+bx)/2,DECK+0.72,2.15],[bx,DECK+1.02,2.15],0.05,hlRedM,gHlMuseum);}
 // side exhibits: torpedo model left, piano right, blueprint + dials
 add(tbox(2.9,0.85,1.25,1),hlMarble,-3.3,DECK+0.43,-0.9,gHlMuseum);
 hlTorpedo(gHlMuseum,-3.3,DECK+1.55,-0.9,0.42);
 gmBoard(['TORPEDO','GUIDANCE'],1.55,0.95,-2.85,DECK+3.05,-1.6,gHlMuseum,'#24384e','#f6f2e6');
 hlPiano(gHlMuseum,3.45,DECK,-1.15,0.7,true);
 gmBoard(['PIANO ROLL'],1.65,0.7,2.85,DECK+3.15,-1.9,gHlMuseum,'#4a2e5a','#f6f2e6');
 hlDial(gHlMuseum,-4.05,DECK+4.6,-4.7,'88 KEYS');
 hlDial(gHlMuseum,4.05,DECK+4.6,-4.7,'88 FREQ');
 hlSpot(gHlMuseum,-2.9,1.9,0.45);hlSpot(gHlMuseum,2.9,1.9,-0.45);
 gmConfetti(gHlMuseum,34);
 gmBunting(gHlMuseum,6.6,-5.35,5.4);
 gmLowBoard(gHlMuseum,['NATIONAL','INVENTORS'],-1.45,'#24384e','#f6f2e6');
 gmLowBoard(gHlMuseum,['HONOURED','AT LAST'],1.45,'#14665a','#f6f2e6');
}
const hlGroups={hlhook:gHlHook,hljam:gHlJam,hlhop:gHlHop,hlroll:gHlRoll,
hlpatent:gHlPatent,hlmodern:gHlModern,hlmuseum:gHlMuseum};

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
  for (const [id, g] of Object.entries(hbGroups)) g.visible = S.id === id;
  for (const [id, g] of Object.entries(isGroups)) g.visible = S.id === id;
  gmDyn.lanterns.forEach((l)=>{l.rotation.z=Math.sin(f*0.09+l.userData.ph)*0.07;
    l.rotation.x=Math.cos(f*0.075+l.userData.ph)*0.05;});
  gmDyn.flags.forEach((fl,i)=>{fl.rotation.y=Math.sin(f*0.21+(fl.userData.ph||i))*0.3;
    fl.rotation.z=Math.sin(f*0.27+(fl.userData.ph||i)*1.3)*0.08;});
  gmDyn.hands.forEach((h)=>{h.rotation.z=h.userData.mode==='min'
    ?-f*0.055-h.userData.ph:-f*0.008-h.userData.ph*0.4;});
  gmDyn.clouds.forEach((c)=>{c.position.x=c.userData.baseX+Math.sin(f*0.012+c.userData.ph)*1.6;});
  gmDyn.movers.forEach((d)=>{const span=d.userData.range;
    let x=d.userData.baseX-((f*d.userData.speed+d.userData.ph)%span);
    if(x<-11)x+=span; d.position.x=x;});
  gmDyn.sheep.forEach((sh)=>{const ph=sh.userData.ph;
    sh.position.y=sh.userData.baseY+Math.abs(Math.sin(f*0.14+ph))*0.045;
    sh.rotation.z=Math.sin(f*0.1+ph)*0.02;
    if(sh.userData.head){sh.userData.head.rotation.z=0.35+Math.sin(f*0.09+ph*2)*0.38;
      sh.userData.head.position.y=0.18-Math.max(0,Math.sin(f*0.09+ph*2))*0.3;}
    if(sh.userData.body)sh.userData.body.rotation.y=Math.sin(f*0.07+ph)*0.08;});
  gmDyn.confetti.forEach((c)=>{const gmc=((f/110)+c.userData.ph)%1;
    c.position.y=c.userData.baseY-gmc*4.6;
    c.position.x=c.userData.baseX+Math.sin(f*0.16+c.userData.ph*9)*0.35;
    c.rotation.z=f*0.09+c.userData.ph*7;c.rotation.x=f*0.07+c.userData.ph*5;});
  gmDyn.twinkles.forEach((st)=>{const k=0.65+0.55*Math.abs(Math.sin(f*0.09+st.userData.ph));
    st.scale.set(k,k,k);});
  gmDyn.bobbers.forEach((b)=>{b.position.y=b.userData.baseY+Math.sin(f*0.16+b.userData.ph)*0.07;
    b.rotation.z=(b.userData.baseRot||0)+Math.sin(f*0.13+b.userData.ph)*0.03;
    const k=1+Math.sin(f*0.3+b.userData.ph)*0.06;b.scale.set(k,1/Math.sqrt(k),k);});
  gmDyn.suns.forEach((s)=>{s.position.x=s.userData.baseX;s.position.y=s.userData.baseY+Math.sin(f*0.05)*0.12;s.rotation.z=f*0.008;});
  gmDyn.fireflies.forEach((fl)=>{const ph=fl.userData.ph;
    fl.position.x=fl.userData.baseX+Math.sin(f*0.11+ph)*0.85;
    fl.position.y=fl.userData.baseY+Math.sin(f*0.17+ph*2.3)*0.42;
    const k=0.6+0.7*Math.abs(Math.sin(f*0.21+ph));fl.scale.set(k,k,k);});

  gmDyn.gas.forEach((g)=>{const cyc=((f/150)+g.userData.ph)%1;
    g.position.y=g.userData.baseY+cyc*1.15;
    g.position.x=g.userData.baseX+Math.sin(f*0.045+g.userData.ph*9)*0.55;
    const k=g.userData.s*(0.75+cyc*0.65);g.scale.set(k,k*0.72,k);
    g.material.opacity=0.27*(1-cyc*0.55);});
  gmDyn.smoke.forEach((sm)=>{const cyc=((f/120)+sm.userData.ph)%1;
    sm.position.y=sm.userData.baseY+cyc*2.2;
    sm.position.x=sm.userData.baseX+Math.sin(f*0.06+sm.userData.ph*7)*0.4+cyc*sm.userData.drift;
    const k=0.7+cyc*1.1;sm.scale.set(k,k,k);sm.material.opacity=0.55*(1-cyc*0.7);});
  gmDyn.waves.forEach((w)=>{w.position.x=w.userData.baseX+Math.sin(f*0.09+w.userData.ph)*0.45;
    w.position.y=w.userData.baseY+Math.sin(f*0.14+w.userData.ph*2)*0.07;});
  gmDyn.signal.forEach((lamp)=>{const phase=Math.floor(f/30)%3;
    const on=lamp.userData.idx===phase;
    lamp.material.color.set(on?lamp.userData.onCol:lamp.userData.offCol);
    const k=on?1.22:0.82;lamp.scale.set(k,k,k);});
  gmDyn.cars.forEach((car)=>{const span=15;
    car.position.x=-7.5+((f*car.userData.speed+car.userData.ph)%span);
    car.position.y=car.userData.baseY+Math.abs(Math.sin(f*0.35))*0.03;
    car.userData.wheels.forEach((wh)=>{wh.rotation.z=-f*0.22;});});
  gmDyn.stamps.forEach((st)=>{const cyc=(f%52)/52;
    const dip=cyc<0.32?Math.sin(cyc/0.32*Math.PI):0;
    st.position.y=st.userData.baseY-dip*0.62;
    st.rotation.z=Math.sin(f*0.12)*0.05;});

  for (const [id, g] of Object.entries(hlGroups)) g.visible = S.id === id;
  hlDyn.arcs.forEach((a)=>{const cyc=((f/48)+a.userData.ph)%1;
    const k=0.62+cyc*0.85;a.scale.set(k,k,k);
    a.material.opacity=0.95*(1-cyc*0.75);});
  hlDyn.hop.forEach((h)=>{const xs=h.userData.xs;
    const step=20,idx=Math.floor(f/step)%xs.length,nxt=(idx+1)%xs.length;
    const t=(f%step)/step,e=t<0.55?0:(t-0.55)/0.45;
    const ee=e*e*(3-2*e);
    h.position.x=xs[idx]+(xs[nxt]-xs[idx])*ee;
    h.position.y=h.userData.baseY+Math.sin(ee*Math.PI)*0.42
      +Math.abs(Math.sin(f*0.16))*0.05;});
  hlDyn.torp.forEach((t)=>{t.position.x=t.userData.baseX+Math.sin(f*0.028)*0.55;
    t.position.y=t.userData.baseY+Math.sin(f*0.075)*0.14;
    t.rotation.z=Math.sin(f*0.06)*0.035;
    if(t.userData.prop)t.userData.prop.rotation.x=f*0.85;});
  hlDyn.bubbles.forEach((b)=>{const cyc=((f/130)+b.userData.ph)%1;
    b.position.y=b.userData.baseY+cyc*3.4;
    b.position.x=b.userData.baseX+Math.sin(f*0.13+b.userData.ph*9)*0.16;
    const k=0.75+cyc*0.6;b.scale.set(k,k,k);
    b.material.opacity=0.8*(1-cyc*0.55);});
  hlDyn.rollHoles.forEach((h)=>{let x=h.userData.baseX-((f*0.021)%h.userData.span);
    if(x<-1.25)x+=h.userData.span;h.position.x=x;});
  hlDyn.spools.forEach((s)=>{s.rotation.z=-f*0.045;});
  hlDyn.dials.forEach((d)=>{d.rotation.z=-f*0.052;});
  hlDyn.keys.forEach((k)=>{k.position.y=k.userData.baseY
    -Math.max(0,Math.sin(f*0.22+k.userData.ph))*0.045;});
  hlDyn.stamps.forEach((st)=>{const cyc=(f%58)/58;
    const dip=cyc<0.34?Math.sin(cyc/0.34*Math.PI):0;
    st.position.y=st.userData.baseY-dip*0.78;
    st.rotation.z=Math.sin(f*0.11)*0.045;});
  hlDyn.scribble.forEach((s)=>{s.position.x=s.userData.baseX+Math.sin(f*0.55)*0.09;
    s.position.y=s.userData.baseY+Math.cos(f*0.47)*0.07;
    s.rotation.z=Math.sin(f*0.62)*0.05;
    const k=1+Math.sin(f*0.4)*0.05;s.scale.set(k,k,k);});
  hlDyn.spots.forEach((s)=>{s.rotation.y=Math.sin(f*0.05+s.userData.ph)*0.22;
    s.rotation.x=Math.sin(f*0.07+s.userData.ph)*0.05;});
  hlDyn.reels.forEach((r)=>{r.rotation.x=f*0.16*r.userData.sd;});
  hlDyn.fish.forEach((fi)=>{fi.position.x=fi.userData.baseX+Math.sin(f*0.03+fi.userData.ph)*0.85;
    fi.position.y=fi.userData.baseY+Math.sin(f*0.11+fi.userData.ph*2)*0.16;
    fi.rotation.y=Math.cos(f*0.03+fi.userData.ph)*0.35;
    fi.rotation.z=Math.sin(f*0.17+fi.userData.ph)*0.07;});
  hlDyn.moth.forEach((m)=>{m.position.x=m.userData.baseX+Math.sin(f*0.09)*0.55;
    m.position.y=m.userData.baseY+Math.sin(f*0.21)*0.22;
    m.rotation.y=Math.cos(f*0.09)*0.7;
    m.userData.wings.forEach((w)=>{w.rotation.z=w.userData.side*(0.25+Math.sin(f*0.85)*0.55);});});
  hlDyn.pages.forEach((p)=>{p.rotation.x=Math.sin(f*0.14+p.userData.ph)*0.3-0.12;});
  hlDyn.glow.forEach((g)=>{const k=0.82+0.38*Math.abs(Math.sin(f*0.14+g.userData.ph*2.3));
    g.scale.set(k,k,k);});
  hlDyn.cars.forEach((car)=>{const span=17;
    car.position.x=-8.5+((f*car.userData.speed+car.userData.ph)%span);
    car.position.y=car.userData.baseY+Math.abs(Math.sin(f*0.35))*0.03;
    car.userData.wheels.forEach((wh)=>{wh.rotation.z=-f*0.22;});});
  isDyn.doors.forEach((d)=>{if(S.id===d.userData.shot){const t=smooth01(clamp01((u-0.12)/0.76));
    d.rotation.y=d.userData.open0+(d.userData.open1-d.userData.open0)*t+Math.sin(f*0.5)*0.012;}});
  isDyn.pages.forEach((pg)=>{const cyc=S.id==='asylum'?((f/34)+pg.userData.ph)%1:0;
    pg.rotation.x=S.id==='asylum'?-Math.sin(cyc*Math.PI)*1.9:0;});
  isDyn.germs.forEach((g)=>{g.position.x=g.userData.baseX+Math.sin(f*0.09+g.userData.ph)*0.09;
    g.position.y=g.userData.baseY+Math.cos(f*0.11+g.userData.ph)*0.08;
    g.rotation.z=Math.sin(f*0.07+g.userData.ph)*0.16;
    const s0=g.userData.s0||(g.userData.s0=Math.abs(g.scale.x));const k=s0*(1+Math.sin(f*0.16+g.userData.ph)*0.06);
    g.scale.set(k,k,k);});
  isDyn.droplets.forEach((d)=>{const on=S.id===d.userData.shot;d.visible=on;
    if(on){const cyc=((f/26)+d.userData.ph)%1;
     d.position.x=d.userData.baseX+Math.sin(f*0.3+d.userData.ph*9)*0.05;
     d.position.y=(d.userData.shot==='lab'?DECK+2.62:DECK+1.58)+Math.sin(cyc*Math.PI)*0.42;}});
  isDyn.ripples.forEach((r)=>{const on=S.id===r.userData.shot;r.visible=on;
    if(on){const cyc=((f/30)+r.userData.ph)%1;const k=0.55+cyc*1.15;r.scale.set(k,k,1);r.material.opacity=0.85*(1-cyc);}});
  isDyn.hands.forEach((h,i)=>{h.position.x=h.userData.baseX+Math.sin(f*0.22+i*2.4)*0.13*h.userData.flip;
    h.position.y=h.userData.baseY+Math.cos(f*0.26+i*2.4)*0.09;h.rotation.z=Math.sin(f*0.18+i*2.4)*0.09*h.userData.flip;});
  if(isDyn.chartDot&&S.id==='chart'){const t=smooth01(u);
    isDyn.chartDot.position.x=isDyn.chartDot.userData.baseX-1.55+t*3.1;
    isDyn.chartDot.position.y=isDyn.chartDot.userData.baseY+1.02-Math.pow(t,1.35)*1.95;}
  if(isDyn.suitcase&&S.id==='leave'){const t=smooth01(u);
    isDyn.suitcase.position.x=0.4+t*2.35;
    isDyn.suitcase.position.y=DECK+0.12+Math.abs(Math.sin(f*0.38))*0.09;
    isDyn.suitcase.rotation.z=Math.sin(f*0.38)*0.07;}
  if(isDyn.scalpel&&S.id==='nick'){const t=smooth01(clamp01((u-0.35)/0.3));
    isDyn.scalpel.position.x=1.15-t*1.85+Math.sin(f*0.6)*0.04;
    isDyn.scalpel.position.y=DECK+2.15-t*0.12+Math.cos(f*0.6)*0.04;
    isDyn.scalpel.rotation.z=-t*0.5;}
  if(isDyn.nickDot)isDyn.nickDot.visible=S.id==='nick'&&u>0.58;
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
  hbDyn.flames.forEach((fl)=>{const k=0.82+0.3*Math.sin(f*0.85+fl.userData.ph)*Math.sin(f*0.41+fl.userData.ph*2);
    fl.scale.set(k,1.15-k*0.25,k);fl.position.y=fl.userData.baseY+Math.sin(f*0.7+fl.userData.ph)*0.05;});
  hbDyn.smokes.forEach((m)=>{const on=S.id===m.userData.shot;
    const cyc=((f/95)+m.userData.ph)%1;m.visible=on;
    if(on){m.position.x=m.userData.baseX+cyc*1.5*m.userData.sc;
     m.position.y=m.userData.baseY+cyc*2.2*m.userData.sc;
     const sc=(0.4+cyc*0.95)*m.userData.sc;m.scale.set(sc,sc*0.72,sc);
     m.material.opacity=0.5*(1-cyc*0.75);}});
  hbDyn.sways.forEach((m,i)=>{m.rotation.z=Math.sin(f*0.13+(m.userData.ph||i))*0.07;});
  hbDyn.flags.forEach((fl)=>{fl.rotation.y=Math.sin(f*0.16+(fl.userData.baseX||0))*0.28;
    fl.rotation.z=Math.sin(f*0.21+(fl.userData.baseX||0))*0.07;});
  hbDyn.wagons.forEach((w)=>{if(S.id===w.userData.shot){
    w.position.x=w.userData.baseX+smooth01(u)*2.6;
    w.position.y=DECK+Math.abs(Math.sin(f*0.42))*0.045;w.rotation.z=Math.sin(f*0.42)*0.012;}});
  hbDyn.carts.forEach((c)=>{if(S.id===c.userData.shot){
    if(c.userData.shot==='transport'){c.position.x=c.userData.baseX+smooth01(u)*1.8;
      c.position.y=DECK+Math.abs(Math.sin(f*0.45))*0.035;c.rotation.z=Math.sin(f*0.45)*0.01;}
    else{ // upside hero crate rumble
      c.position.x=c.userData.baseX+Math.sin(f*0.9)*0.022;
      c.position.y=c.userData.baseY+Math.abs(Math.sin(f*0.85))*0.035;
      c.rotation.z=Math.sin(f*0.7)*0.012;}}});
  hbDyn.wheels.forEach((wh)=>{if(S.id===wh.userData.shot)wh.rotation.z=-(f*0.11);});
  hbDyn.horses.forEach((h)=>{if(S.id===h.userData.shot){
    h.userData.legs.forEach((lg,i)=>{lg.rotation.z=Math.sin(f*0.42+(i%2)*Math.PI+(i>1?0.5:0))*0.5;});
    h.userData.tail.rotation.z=0.5+Math.sin(f*0.3)*0.25;
    h.position.y=Math.abs(Math.sin(f*0.42))*0.05;}});
  hbDyn.lids.forEach((lid)=>{if(S.id===lid.userData.shot){
    const open=smooth01(clamp01((u-0.18)/0.62));
    lid.rotation.x=-open*2.05+Math.sin(f*0.6)*0.02*(1-open);}});
  hbDyn.hammers.forEach((h)=>{if(S.id===h.userData.shot){
    h.rotation.z=Math.sin(f*0.55+h.userData.ph)*0.55;
    h.position.y=h.userData.baseY+Math.abs(Math.sin(f*0.55+h.userData.ph))*0.16;}});
  hbDyn.boats.forEach((bt)=>{bt.position.y=bt.userData.baseY+Math.sin(f*0.08+bt.userData.ph)*0.09;
    bt.rotation.z=Math.sin(f*0.065+bt.userData.ph)*0.016;
    bt.position.x=bt.userData.baseX+Math.sin(f*0.018+bt.userData.ph)*0.35;});
  hbDyn.trains.forEach((tr)=>{if(S.id===tr.userData.shot){
    tr.position.x=tr.userData.baseX+smooth01(u)*1.35;
    tr.position.y=DECK+0.35+Math.abs(Math.sin(f*0.8))*0.025;}});
  hbDyn.paddles.forEach((pd)=>{if(S.id===pd.userData.shot)pd.rotation.z=f*0.09;});
  hbDyn.dust.forEach((m)=>{const on=S.id===m.userData.shot;m.visible=on;
    if(on){const cyc=((f*0.008)+m.userData.ph)%1;
     m.position.x=m.userData.baseX+Math.sin(f*0.05+m.userData.ph)*0.8+cyc*1.6;
     m.position.y=m.userData.baseY+Math.sin(f*0.07+m.userData.ph)*0.35-cyc*0.8;}});
  hbDyn.lightbars.forEach((w)=>{if(w.userData.shot==='upside'){
      w.position.x=3.55+(((w.userData.baseX-3.55)+(f*0.045))%2.72);}
    else{w.position.x=w.userData.baseX+Math.sin(f*0.07+w.userData.ph)*0.9;
      w.position.y=w.userData.baseY+Math.sin(f*0.11+w.userData.ph)*0.05;}});
  hbDyn.pendulums.forEach((pd)=>{pd.rotation.z=Math.sin(f*0.14)*0.32;});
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


