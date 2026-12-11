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






// ---- Iroquois Theatre world ----
// Iroquois Theatre fire, 30 Dec 1903, Chicago — Eddie Foy. 8 shots, 78-word VO.
// Stations DECK=2 (60-grid): facade(0,0) interior(60,0) backstage(120,0) stage(180,0)
// fireball(0,60) corridor(60,60) lobby(120,60) aftermath(180,60)
// Diegetic texts (only these): "ABSOLUTELY FIREPROOF" (S1 banner), "602" (S1 tally board),
// "1,700" (S2 house board). Max 1/frame.
const iqBrick=texM(P.brickWall(41),2,2),iqBrickD=texM(P.brickWall(41),2,2,'#8a6a5a'),
iqStone=texM(P.stone(4),3,2,'#c8b898'),iqPlaster=texM(P.plaster(8,36),3,2,'#d8c4a0'),
iqPlasterD=texM(P.plaster(18,30),3,2,'#b8a888'),iqWood=texM(P.planks(1),3,2,'#8a6a44'),
iqWoodD=texM(P.planks(1),3,2,'#5a4228'),iqStage=texM(P.planks(1),2,2,'#7a5a34'),
iqMarble=texM(P.marble(10),6,6,'#d8d0c0'),iqCobble=texM(P.cobbles(42),60,20),
iqSnow=toon({color:'#e8ecf0'}),iqGold=toon({color:'#c9a227'}),iqBrass=toon({color:'#b08a4a'}),
iqIron=toon({color:'#3f3f44'}),iqIronL=toon({color:'#6a6a70'}),
iqRed=toon({color:'#8a1e28'}),iqRedD=toon({color:'#5a141c'}),iqCurtain=toon({color:'#7a1e28'}),
iqCream=toon({color:'#f0e4c4'}),iqMuslin=toon({color:'#e8ddc0'}),
iqAsbestos=toon({color:'#9a9484'}),iqAsbestosD=toon({color:'#6a6458'}),
iqChar=toon({color:'#241c18'}),iqChar2=toon({color:'#3a2e26'}),
iqDark=toon({color:'#2b2430'}),iqWall=toon({color:'#c9b898'}),
iqWallD=toon({color:'#a89878'}),iqGreen=toon({color:'#3a5a3a'}),
iqSky=toon({color:'#5a6a8a'}),iqPalace=toon({color:'#a89a78'}),
iqLampWarm=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
iqGlowWarm=new THREE.MeshBasicMaterial({color:'#ff9a30',transparent:true,opacity:0.5,fog:false,depthWrite:false}),
iqDayGlow=new THREE.MeshBasicMaterial({color:'#fff2d8',transparent:true,opacity:0.9,fog:false,depthWrite:false}),
iqFireGlow=new THREE.MeshBasicMaterial({color:'#ff7a20',transparent:true,opacity:0,fog:false,depthWrite:false,side:THREE.DoubleSide}),
iqDyn={flames:{},smoke:{},doors:[],fireball:null,fireGlow:null,curtain:null,spark:null};
const iqChair=(p,x,z,ry=0,mat=iqWoodD)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 add(tbox(0.9,0.08,0.9,1),mat,0,0.5,0,g,{cast:false});
 add(tbox(0.9,1.0,0.08,1),mat,0,1.0,-0.42,g,{cast:false});
 for(const[lx,lz]of[[-0.4,-0.4],[0.4,-0.4],[-0.4,0.4],[0.4,0.4]])add(tbox(0.08,0.5,0.08,1),mat,lx,0.25,lz,g,{cast:false});
 return g;};
const iqLamp=(p,x,z,lit=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(0.07,0.1,3.4,8),iqIron,0,1.7,0,g);
 add(tbox(0.5,0.6,0.5,1),iqIron,0,3.6,0,g,{cast:false});
 const bulb=add(tbox(0.34,0.4,0.34,1),lit?iqLampWarm:iqDark,0,3.6,0,g,{cast:false});bulb.userData.ndSkip=true;
 if(lit){const halo=add(new THREE.SphereGeometry(0.5,10,8),new THREE.MeshBasicMaterial({color:'#ffd880',transparent:true,opacity:0.12,fog:false,depthWrite:false}),0,3.6,0,g,{cast:false});halo.userData.ndSkip=true;}
 return g;};
const iqSconce=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(tbox(0.14,0.3,0.14,1),iqBrass,0,0,0,g,{cast:false});
 const fl=add(tbox(0.3,0.4,0.2,1),iqLampWarm,0,0.3,0,g,{cast:false});fl.userData.ndSkip=true;
 return g;};
const iqChandelier=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 strut([0,1.6,0],[0,0.4,0],0.04,iqIron,g);
 add(new THREE.TorusGeometry(0.9,0.07,8,24),iqGold,0,0,0,g).rotation.x=Math.PI/2;
 for(let i=0;i<6;i++){const a=i*Math.PI/3;
  const c=add(new THREE.SphereGeometry(0.16,8,6),iqLampWarm,Math.cos(a)*0.9,0.15,Math.sin(a)*0.9,g,{cast:false});c.userData.ndSkip=true;}
 add(new THREE.SphereGeometry(0.3,10,8),iqGold,0,-0.25,0,g,{cast:false});
 return g;};
// theatre facade (shared by S1 day + S8 charred dusk). Front wall at z=-8.
const iqFacade=(p,charred=false)=>{
 const wall=charred?iqChar:iqBrick, trim=charred?iqChar2:iqStone;
 ground(p,44,22,iqCobble,0,2,DECK);
 // snow patches on the street (day) / slush + ash (charred)
 for(const[sx,sz,sw]of[[-9,4,5],[8,5,6],[-4,7,4],[11,-1,4],[-12,-2,5]]){
  const sn=add(new THREE.PlaneGeometry(sw,sw*0.6),charred?iqChar2:iqSnow,sx,DECK+0.03,sz,p,{cast:false});sn.rotation.x=-Math.PI/2;}
 add(tbox(18,10,1.2,2),wall,0,DECK+5,-8,p);
 add(tbox(6.5,7,1,2),charred?iqChar2:trim,-11.5,DECK+3.5,-8,p);
 add(tbox(6.5,7,1,2),charred?iqChar2:trim,11.5,DECK+3.5,-8,p);
 add(tbox(19.5,0.8,1.8,2),trim,0,DECK+10.2,-8,p,{cast:false});
 // entrance: dark recess + double doors (ajar + broken in the charred version)
 add(tbox(3.2,4.4,0.3,1),iqDark,0,DECK+2.2,-7.35,p,{cast:false});
 const dL=add(tbox(1.5,4.2,0.14,1),charred?iqChar2:iqWoodD,-0.78,DECK+2.1,-7.2,p);dL.rotation.y=charred?0.5:0.05;
 const dR=add(tbox(1.5,4.2,0.14,1),charred?iqChar2:iqWoodD,0.78,DECK+2.1,-7.2,p);dR.rotation.y=charred?-0.7:-0.05;
 for(const sx of[-0.78,0.78])add(new THREE.SphereGeometry(0.09,8,6),iqBrass,sx*0.55,DECK+2.1,-7.1,p,{cast:false});
 // marquee canopy over the entrance (collapsed/tilted when charred)
 const mq=add(tbox(8,0.3,2.6,1),charred?iqChar2:iqIron,0,DECK+4.6,-6.6,p,{cast:false});
 mq.rotation.z=charred?0.22:0; mq.position.y=charred?DECK+4.1:DECK+4.6;
 strut([-3.6,DECK+4.6,-6.2],[-3.6,DECK,-5.4],0.05,iqIron,p);
 strut([3.6,DECK+4.6,-6.2],[3.6,DECK,-5.4],0.05,iqIron,p);
 // banner + tally board
 const banner=wallSign('ABSOLUTELY FIREPROOF',13,1.5,0,DECK+7.9,-7.3,p);
 if(charred){banner.material.color.set('#5a4a3a');banner.rotation.z=0.08;banner.position.y=DECK+7.6;}
 const tally=wallSign('602',2.0,0.85,6.4,DECK+2.4,-7.3,p);
 if(charred)tally.material.color.set('#4a3a30');
 // poster boards flanking the entrance
 for(const sx of[-4.6,4.6]){
  add(tbox(1.8,2.4,0.12,1),charred?iqChar2:iqWood,sx,DECK+1.6,-7.3,p,{cast:false});
  add(tbox(1.5,2.1,0.06,1),charred?iqChar:iqCream,sx,DECK+1.6,-7.22,p,{cast:false});}
 // upper windows (dark + broken when charred)
 for(const wx of[-7.5,-4.5,4.5,7.5]){
  add(tbox(1.6,2.2,0.14,1),charred?iqChar2:iqStone,wx,DECK+6.2,-7.35,p,{cast:false});
  const wn=add(tbox(1.3,1.9,0.08,1),charred?iqDark:iqLampWarm,wx,DECK+6.2,-7.28,p,{cast:false});
  if(!charred)wn.userData.ndSkip=true;}
 // side windows on the wings
 for(const wx of[-11.5,11.5])for(const wy of[DECK+3,DECK+5.4]){
  add(tbox(1.4,1.6,0.12,1),charred?iqChar2:iqStone,wx,wy,-7.35,p,{cast:false});
  add(tbox(1.1,1.3,0.08,1),charred?iqDark:iqDark,wx,wy,-7.28,p,{cast:false});}
 // neighbouring buildings
 for(const bx of[-19,19]){
  add(tbox(8,8,6,2),charred?iqChar2:iqBrickD,bx,DECK+4,-10,p);
  for(const wy of[DECK+3,DECK+5.5,DECK+7])for(const wxx of[-2.2,0,2.2])
   add(tbox(1.2,1.4,0.1,1),iqDark,bx+wxx,wy,-6.9,p,{cast:false});}
 // bare winter trees + lamps along the street
 for(const[tx,tz]of[[-10,-2],[10,-3],[-13,3],[13,2]])bareTree(tx,tz,7,1,p);
 iqLamp(p,-6,2,0); iqLamp(p,6,2,0);
 if(charred){ // rubble + smoke wisps + the empty witness chair out front
  for(const[rx,rz,rs]of[[-3,-4,1.4],[2,-5,1.8],[-6,-6,1.1],[5,-4.5,0.9],[-1,-6.5,1.3],[7,-6,1.0]])rock(p,rx,DECK+0.3,rz,rs,iqChar2);
  const sm=makeSmoke(p,[[-2,DECK+6,-7,4],[3,DECK+5,-7,3.5],[0,DECK+8,-8,4.5]]);iqDyn.smoke.after=sm;
  iqChair(p,0.5,5.5,0.3);
  iqLamp(p,-6,2,1); iqLamp(p,6,2,1);}
 return p;};
// S1 — grand theatre facade, winter daylight, banner + tally
const gFacade=grp(0,0);
{iqFacade(gFacade,false);
 // a few pedestrians / a horse-drawn cab for street life (props only, no actors)
 for(const[hx,hz]of[[-8,6],[9,7]])barrel(gFacade,hx,hz,0.8);
 crate(gFacade,-7.5,DECK,6.5,0.9,0.4);}
// S2 — packed auditorium, matinee: rows of seats + crowd, stage + red curtain ahead
const gInterior=grp(60,0);
{ground(gInterior,30,24,iqWood,0,0,DECK);
 // side walls + ceiling + back wall (complete room)
 add(tbox(0.6,10,24,2),iqWall,-14,DECK+5,0,gInterior,{cast:false});
 add(tbox(0.6,10,24,2),iqWallD,14,DECK+5,0,gInterior,{cast:false});
 add(tbox(30,0.5,24,2),iqPlasterD,0,DECK+9.8,0,gInterior,{cast:false});
 add(tbox(30,10,0.6,2),iqWall,0,DECK+5,12,gInterior,{cast:false});
 // wall panels + sconces on both side walls
 for(const sz of[-8,-4,0,4,8])for(const sx of[-13.6,13.6]){
  add(tbox(0.12,3.2,2.2,1),iqGold,sx,DECK+4,sz,gInterior,{cast:false});
  iqSconce(gInterior,sx+(sx<0?0.25:-0.25),DECK+4.6,sz);}
 iqChandelier(gInterior,0,DECK+8.6,-2,1.2);
 // stage: raised platform, proscenium, closed red curtain, footlights
 add(tbox(24,1.0,5,2),iqStage,0,DECK+0.5,-9.5,gInterior);
 add(tbox(24,0.4,0.6,1),iqGold,0,DECK+1.2,-7.1,gInterior,{cast:false});
 for(const px of[-9.5,9.5])add(tbox(1.4,8.5,1.4,2),iqGold,px,DECK+4.2,-7.2,gInterior);
 add(tbox(21,1.6,0.8,1),iqGold,0,DECK+8.6,-7.2,gInterior,{cast:false});
 add(tbox(19,7.6,0.3,1),iqCurtain,0,DECK+4.8,-7.6,gInterior,{cast:false});
 for(let i=-4;i<=4;i++)add(tbox(0.5,7.6,0.1,1),iqRedD,i*2.1,DECK+4.8,-7.45,gInterior,{cast:false});
 // footlights along the stage front edge
 for(let i=-8;i<=8;i++){const fl=add(tbox(0.3,0.25,0.3,1),iqLampWarm,i*1.4,DECK+1.15,-7.0,gInterior,{cast:false});fl.userData.ndSkip=true;}
 // "1,700" house board on the side wall near the stage
 wallSign('1,700',2.6,0.9,0,DECK+8.6,-6.6,gInterior);
 // seat rows: 3 rows x 7 seats, seat backs toward camera (+z)
 const seatRow=(z)=>{for(let i=-3;i<=3;i++){const x=i*2.6;
  add(tbox(1.1,0.45,1.0,1),iqRedD,x,DECK+0.22,z,gInterior,{cast:false});
  add(tbox(1.1,0.8,0.18,1),iqRed,x,DECK+0.4,z+0.5,gInterior,{cast:false});
  add(tbox(0.08,0.45,0.08,1),iqIron,x-0.5,DECK+0.22,z+0.45,gInterior,{cast:false});}};
 seatRow(-1); seatRow(2); seatRow(5);
 // aisle carpet runner
 add(tbox(1.6,0.06,12,1),iqRedD,0,DECK+0.05,2.5,gInterior,{cast:false});
 // orchestra pit: lowered floor in front of the stage + music stands
 add(tbox(16,0.1,2.2,1),iqWoodD,0,DECK+0.05,-5.6,gInterior,{cast:false});
 for(const sx of[-5,-2.5,0,2.5,5]){strut([sx,DECK,-5.6],[sx,DECK+1.1,-5.6],0.03,iqIron,gInterior);
  add(tbox(0.6,0.45,0.05,1),iqWood,sx,DECK+1.2,-5.6,gInterior,{cast:false});}}

// S3 — fly loft backstage: hanging painted backdrops, muslin curtain, arc light, spark
const gBack=grp(120,0);
{ground(gBack,24,20,iqWood,0,0,DECK);
 add(tbox(0.6,11,20,2),iqBrick,-11,DECK+5.5,0,gBack,{cast:false});
 add(tbox(0.6,11,20,2),iqBrickD,11,DECK+5.5,0,gBack,{cast:false});
 add(tbox(23,11,0.6,2),iqBrick,0,DECK+5.5,-10,gBack,{cast:false});
 add(tbox(23,0.5,20,2),iqWoodD,0,DECK+10.8,0,gBack,{cast:false});
 // ceiling beams
 for(const bz of[-6,-2,2,6])add(tbox(22,0.4,0.5,1),iqWoodD,0,DECK+10.4,bz,gBack,{cast:false});
 // hanging painted backdrops (forest / street / sky / palace), on battens
 const bdCols=[['#5a7a4a','#3a5a34'],['#8a6a4a','#6a4a34'],['#5a6a8a','#3a4a6a'],['#a89a78','#8a7a58']];
 bdCols.forEach(([c1,c2],i)=>{const bx=-7.5+i*5;
  add(tbox(4.2,7.5,0.15,1),toon({color:c1}),bx,DECK+5.5,-6.5,gBack,{cast:false});
  add(tbox(4.2,0.25,0.2,1),iqWoodD,bx,DECK+9.4,-6.5,gBack,{cast:false});
  add(tbox(4.2,0.9,0.1,1),toon({color:c2}),bx,DECK+2.2,-6.4,gBack,{cast:false});
  strut([bx-1.8,DECK+9.5,-6.5],[bx-1.8,DECK+10.6,-6.5],0.03,iqIron,gBack);
  strut([bx+1.8,DECK+9.5,-6.5],[bx+1.8,DECK+10.6,-6.5],0.03,iqIron,gBack);
  // painted scenery on the canvas: tree cones / rooftops, so the backdrop reads painted, not blank
  add(new THREE.ConeGeometry(0.9,2.2,7),toon({color:c2}),bx-1.1,DECK+3.4,-6.35,gBack,{cast:false});
  add(new THREE.ConeGeometry(0.7,1.7,7),toon({color:c2}),bx+1.2,DECK+3.1,-6.35,gBack,{cast:false});
  add(tbox(1.6,1.4,0.1,1),toon({color:c2}),bx,DECK+2.6,-6.35,gBack,{cast:false});});
 // muslin curtain (centre-left) + arc light fixture + spark
 add(tbox(3.6,8.6,0.12,1),iqMuslin,-3,DECK+5.2,-6.5,gBack,{cast:false});
 add(tbox(3.6,0.3,0.2,1),iqWoodD,-3,DECK+9.6,-6.5,gBack,{cast:false});
 const arc=new THREE.Group();arc.position.set(1.5,DECK+7.5,-4.5);gBack.add(arc);
 add(new THREE.CylinderGeometry(0.35,0.5,0.9,10),iqBrass,0,0,0,arc).rotation.x=0.9;
 const arcLens=add(new THREE.SphereGeometry(0.3,10,8),iqLampWarm,0,-0.35,0.35,arc,{cast:false});arcLens.userData.ndSkip=true;
 strut([1.5,DECK+7.9,-4.5],[1.5,DECK+10.6,-4.5],0.04,iqIron,gBack);
 const spark=add(new THREE.SphereGeometry(0.22,10,8),new THREE.MeshBasicMaterial({color:'#fff2b0',fog:false}),-1.4,DECK+4.2,-6.3,gBack,{cast:false});spark.userData.ndSkip=true;iqDyn.spark=spark;
 // floor props: sandbags, crates, coiled rope, ladder
 for(const[sx,sz]of[[-8,3],[-7,3.6],[-8.2,4.2]])add(tbox(1.0,0.5,0.6,1),iqWoodD,sx,DECK+0.25,sz,gBack,{cast:false});
 crate(gBack,7,DECK,4,1.0,0.3); crate(gBack,8.2,DECK,3,0.8,-0.4);
 const rope=add(new THREE.TorusGeometry(0.5,0.14,8,18),toon({color:'#c9b078'}),6,DECK+0.15,5,gBack,{cast:false});rope.rotation.x=Math.PI/2;
 const lad=new THREE.Group();lad.position.set(9,DECK,-8);lad.rotation.z=0.28;lad.rotation.y=0.4;gBack.add(lad);
 for(const s of[-0.35,0.35])add(tbox(0.08,7,0.08,1),iqWoodD,s,3.5,0,lad,{cast:false});
 for(let i=0;i<6;i++)add(tbox(0.78,0.08,0.08,1),iqWoodD,0,0.6+i*1.1,0,lad,{cast:false});
 // flames climb the muslin curtain + backdrops, driven by flameK
 iqDyn.flames.back=makeFlames(gBack,[[-3,DECK+0.6,-6.3,1.6],[-2.2,DECK+1.2,-6.3,1.2],[-3.8,DECK+1.0,-6.3,1.0],[2,DECK+1.0,-6.3,1.4],[7,DECK+1.0,-6.3,1.2],[-7.5,DECK+1.0,-6.3,1.2]]);
 iqDyn.smoke.back=makeSmoke(gBack,[[-3,DECK+7,-6,4],[2,DECK+8,-6,4.5],[7,DECK+7.5,-6,3.5]]);}
// S4 — the stage: asbestos curtain jammed halfway, Foy urging calm, orchestra pit
const gStage=grp(180,0);
{ground(gStage,30,22,iqWood,0,0,DECK);
 add(tbox(0.6,11,22,2),iqWall,-14,DECK+5.5,0,gStage,{cast:false});
 add(tbox(0.6,11,22,2),iqWallD,14,DECK+5.5,0,gStage,{cast:false});
 add(tbox(30,0.5,22,2),iqPlasterD,0,DECK+10.8,0,gStage,{cast:false});
 // stage floor (raised) + painted forest backdrop + red legs
 add(tbox(24,1.0,10,2),iqStage,0,DECK+0.5,-3,gStage);
 add(tbox(20,8,0.3,1),toon({color:'#5a7a4a'}),0,DECK+5,-8.2,gStage,{cast:false});
 for(const[tx,ty]of[[-6,4.5],[6,5.5],[-2,6],[3,4]])add(new THREE.ConeGeometry(1.2,2.6,8),iqGreen,tx,DECK+ty,-8,gStage,{cast:false});
 for(const lx of[-8,8])add(tbox(1.6,8.5,0.4,1),iqCurtain,lx,DECK+4.5,-4,gStage,{cast:false});
 // proscenium arch + valance
 for(const px of[-10,10])add(tbox(1.6,9.5,1.6,2),iqGold,px,DECK+4.7,-1,gStage);
 add(tbox(22,1.8,1.2,1),iqGold,0,DECK+9.6,-1,gStage,{cast:false});
 add(tbox(20,1.4,0.3,1),iqRed,0,DECK+8.6,-1.4,gStage,{cast:false});
 // the asbestos curtain: jammed halfway down, gap beneath (driven by jamK tilt)
 const cur=new THREE.Group();cur.position.set(0,DECK+8.6,-1.2);gStage.add(cur);
 const curPanel=add(tbox(19,5.2,0.25,1),iqAsbestos,0,-2.6,0,cur,{cast:false});
 add(tbox(19,0.4,0.3,1),iqIron,0,-5.2,0,cur,{cast:false});
 for(let i=-4;i<=4;i++)add(tbox(0.3,5.2,0.06,1),iqAsbestosD,i*2.1,-2.6,0.16,cur,{cast:false});
 iqDyn.curtain=cur;
 // footlights + orchestra pit + music stands
 for(let i=-9;i<=9;i++){const fl=add(tbox(0.3,0.25,0.3,1),iqLampWarm,i*1.3,DECK+1.15,1.8,gStage,{cast:false});fl.userData.ndSkip=true;}
 add(tbox(18,0.1,2.4,1),iqWoodD,0,DECK+0.05,4.4,gStage,{cast:false});
 for(const sx of[-6,-3,0,3,6]){strut([sx,DECK,4.4],[sx,DECK+1.1,4.4],0.03,iqIron,gStage);
  add(tbox(0.6,0.45,0.05,1),iqWood,sx,DECK+1.2,4.4,gStage,{cast:false});}
 // side wall sconces
 for(const sx of[-13.6,13.6])for(const sz of[-6,0,4])iqSconce(gStage,sx+(sx<0?0.25:-0.25),DECK+5,sz);}
// S5 — stage doors swing open, fireball bursts over the front rows
const gFire=grp(0,60);
{ground(gFire,30,24,iqWood,0,0,DECK);
 add(tbox(0.6,11,24,2),iqWall,-14,DECK+5.5,0,gFire,{cast:false});
 add(tbox(0.6,11,24,2),iqWallD,14,DECK+5.5,0,gFire,{cast:false});
 add(tbox(30,0.5,24,2),iqPlasterD,0,DECK+10.8,0,gFire,{cast:false});
 // back wall of the stage with the stage doors (centre), proscenium columns
 add(tbox(30,11,0.6,2),iqBrick,0,DECK+5.5,-10,gFire,{cast:false});
 for(const px of[-10,10])add(tbox(1.6,9.5,1.6,2),iqGold,px,DECK+4.7,-7,gFire);
 add(tbox(22,1.8,1.2,1),iqGold,0,DECK+9.6,-7,gFire,{cast:false});
 // doorway glow behind the doors (bright orange, unlit)
 const glow=add(new THREE.PlaneGeometry(4.4,5.2),new THREE.MeshBasicMaterial({color:'#ff8a20',fog:false,transparent:true,opacity:1}),0,DECK+2.6,-9.7,gFire,{cast:false});glow.userData.ndSkip=true;iqDyn.doorGlow=glow;
 // two door panels, hinged at the sides, driven by doorK in worldState
 const mkDoor=(sx)=>{const g=new THREE.Group();g.position.set(sx*2.0,DECK,-9.6);gFire.add(g);
  add(tbox(2.0,5.0,0.16,1),iqWoodD,sx*1.0,2.5,0,g,{cast:false});return g;};
 iqDyn.doors=[mkDoor(-1),mkDoor(1)];
 // stage floor + front rows of seats with dark silhouetted heads
 add(tbox(24,1.0,4,2),iqStage,0,DECK+0.5,-8,gFire);
 const seatRowF=(z)=>{for(let i=-4;i<=4;i++){const x=i*2.4;
  add(tbox(1.1,0.45,1.0,1),iqRedD,x,DECK+0.22,z,gFire,{cast:false});
  add(tbox(1.1,0.95,0.18,1),iqRed,x,DECK+0.48,z+0.5,gFire,{cast:false});}};
 seatRowF(2); seatRowF(5); seatRowF(8);
 // the fireball: big crossed flame planes + radial glow, driven by fireK
 const fb=new THREE.Group();fb.position.set(0,DECK+3.2,-7.5);gFire.add(fb);
 const fbGlow=add(new THREE.PlaneGeometry(11,7),iqFireGlow,0,0,0.4,fb,{cast:false});fbGlow.userData.ndSkip=true;
 for(let j=0;j<3;j++){const m=new THREE.Mesh(new THREE.PlaneGeometry(7,4.5),flameMat());
  m.rotation.y=j*Math.PI/3;m.userData.ndSkip=true;m.userData.fbFlame=true;fb.add(m);}
 iqDyn.fireball=fb;
 iqDyn.smoke.fire=makeSmoke(gFire,[[0,DECK+7,-8,5],[-4,DECK+6,-8,4],[4,DECK+6.5,-8,4]]);}
// S6 — exit corridor: locked door, drapery-hidden door, iron accordion gate
const gCorr=grp(60,60);
{ground(gCorr,28,9,iqWood,0,0,DECK);
 add(tbox(28,3.6,0.6,2),iqWall,0,DECK+1.8,-4.2,gCorr,{cast:false});
 add(tbox(28,3.6,0.6,2),iqWallD,0,DECK+1.8,4.2,gCorr,{cast:false});
 add(tbox(28,0.4,9,2),iqPlasterD,0,DECK+3.7,0,gCorr,{cast:false});
 add(tbox(28,0.5,0.8,1),iqWoodD,0,DECK+0.25,-3.8,gCorr,{cast:false});
 add(tbox(28,0.5,0.8,1),iqWoodD,0,DECK+0.25,3.8,gCorr,{cast:false});
 // (a) locked door at x=-8: chain + padlock across it
 add(tbox(2.2,3.2,0.2,1),iqWoodD,-8,DECK+1.6,-3.9,gCorr,{cast:false});
 add(tbox(0.1,3.2,0.06,1),iqIron,-8,DECK+1.6,-3.75,gCorr,{cast:false});
 strut([-9,DECK+1.4,-3.7],[-7,DECK+2.2,-3.7],0.05,iqIron,gCorr);
 strut([-9,DECK+2.2,-3.7],[-7,DECK+1.4,-3.7],0.05,iqIron,gCorr);
 add(tbox(0.35,0.45,0.12,1),iqBrass,-8,DECK+1.8,-3.7,gCorr,{cast:false});
 // (b) door half-hidden behind heavy draperies at x=0
 add(tbox(2.2,3.2,0.2,1),iqWoodD,0,DECK+1.6,-3.9,gCorr,{cast:false});
 add(tbox(1.7,3.4,0.15,1),iqCurtain,-0.7,DECK+1.7,-3.7,gCorr,{cast:false});
 add(tbox(1.2,3.4,0.15,1),iqRedD,0.9,DECK+1.7,-3.7,gCorr,{cast:false});
 add(tbox(2.6,0.3,0.3,1),iqGold,0,DECK+3.5,-3.7,gCorr,{cast:false});
 // (c) iron accordion gate blocking a doorway at x=+8
 add(tbox(2.4,3.2,0.2,1),iqDark,8,DECK+1.6,-3.9,gCorr,{cast:false});
 for(let i=0;i<6;i++)add(tbox(0.09,3.1,0.09,1),iqIron,6.9+i*0.44,DECK+1.6,-3.7,gCorr,{cast:false});
 strut([6.9,DECK+0.6,-3.65],[9.1,DECK+2.6,-3.65],0.04,iqIronL,gCorr);
 strut([6.9,DECK+2.6,-3.65],[9.1,DECK+0.6,-3.65],0.04,iqIronL,gCorr);
 add(tbox(2.6,0.25,0.2,1),iqIron,8,DECK+3.2,-3.7,gCorr,{cast:false});
 // corridor props: sconces, bench, toppled chair, dropped papers + hat
 for(const sx of[-11,-4,4,11])iqSconce(gCorr,sx,DECK+2.2,-3.85);
 iqChair(gCorr,-4,2.6,0.5);
 const top=new THREE.Group();top.position.set(5,DECK+0.15,2.4);top.rotation.z=Math.PI/2;top.rotation.y=0.8;gCorr.add(top);
 add(tbox(0.9,0.08,0.9,1),iqWoodD,0,0.5,0,top,{cast:false});
 add(tbox(0.9,1.0,0.08,1),iqWoodD,0,1.0,-0.42,top,{cast:false});
 for(let i=0;i<5;i++){const pp=add(new THREE.PlaneGeometry(0.4,0.55),iqCream,[-6,-3,1,3.5,6][i],DECK+0.03,[-1,0.5,1.5,-0.5,0][i],gCorr,{cast:false});pp.rotation.x=-Math.PI/2;pp.rotation.z=i;}
 add(new THREE.CylinderGeometry(0.28,0.3,0.18,12),iqDark,-2,DECK+0.09,1.8,gCorr,{cast:false});}
// S7 — lobby: new exit door with push bar swinging outward to daylight
const gLobby=grp(120,60);
{ground(gLobby,26,18,iqMarble,0,0,DECK);
 add(tbox(0.6,8,18,2),iqWall,-12,DECK+4,0,gLobby,{cast:false});
 add(tbox(0.6,8,18,2),iqWallD,12,DECK+4,0,gLobby,{cast:false});
 add(tbox(10.7,8,0.6,2),iqWall,-7.35,DECK+4,-8,gLobby,{cast:false});
 add(tbox(10.7,8,0.6,2),iqWallD,7.35,DECK+4,-8,gLobby,{cast:false});
 add(tbox(2.6,3.6,0.6,2),iqWall,0,DECK+6.2,-8,gLobby,{cast:false}); // lintel over the exit doorway
 add(tbox(26,0.5,18,2),iqPlasterD,0,DECK+7.8,0,gLobby,{cast:false});
 // columns + rug + ceiling beams
 for(const[cx,cz]of[[-6,-3],[6,-3],[-6,3],[6,3]]){
  add(new THREE.CylinderGeometry(0.55,0.65,6,12),iqStone,cx,DECK+3,cz,gLobby);
  add(tbox(1.5,0.4,1.5,1),iqStone,cx,DECK+6.2,cz,gLobby,{cast:false});}
 add(tbox(8,0.08,5,1),iqRed,0,DECK+0.06,1,gLobby,{cast:false});
 for(const bz of[-5,0,5])add(tbox(24,0.4,0.5,1),iqWoodD,0,DECK+7.5,bz,gLobby,{cast:false});
 iqChandelier(gLobby,0,DECK+6.8,1,1.0);
 // the new exit door (centre of the back wall), hinged at the left, swings outward
 const doorGlow=add(new THREE.PlaneGeometry(3.4,4.4),iqDayGlow,0,DECK+2.2,-8.3,gLobby,{cast:false});doorGlow.userData.ndSkip=true;
 const dg=new THREE.Group();dg.position.set(-1.3,DECK,-7.7);gLobby.add(dg);
 add(tbox(2.6,4.4,0.18,1),iqWoodD,1.3,2.2,0,dg);
 const bar=add(new THREE.CylinderGeometry(0.06,0.06,2.2,8),iqBrass,1.3,2.1,0.18,dg);bar.rotation.z=Math.PI/2;
 add(tbox(0.5,0.5,0.1,1),iqGold,1.3,3.6,0.12,dg,{cast:false});
 iqDyn.lobbyDoor=dg;
 // daylight spill on the floor in front of the door
 const spill=add(new THREE.PlaneGeometry(4.5,3),iqDayGlow,0,DECK+0.05,-5.2,gLobby,{cast:false});spill.rotation.x=-Math.PI/2;spill.userData.ndSkip=true;iqDyn.doorSpill=spill;
 // lobby props: coat rack, potted plant, bench, sconces
 strut([-10,DECK,-6],[ -10,DECK+2.2,-6],0.05,iqWoodD,gLobby);
 for(const hy of[1.2,1.7,2.0])add(tbox(0.5,0.06,0.06,1),iqWoodD,-10,DECK+hy,-6,gLobby,{cast:false});
 add(new THREE.CylinderGeometry(0.5,0.4,0.7,10),iqRedD,10,DECK+0.35,-6,gLobby);
 add(new THREE.ConeGeometry(0.9,1.6,8),iqGreen,10,DECK+1.5,-6,gLobby,{cast:false});
 add(tbox(3,0.5,1,1),iqWoodD,-9,DECK+0.25,6,gLobby,{cast:false});
 for(const sx of[-11.6,11.6])for(const sz of[-5,0,5])iqSconce(gLobby,sx+(sx<0?0.25:-0.25),DECK+4.5,sz);}
// S8 — charred empty facade at dusk, single empty witness chair out front
const gAfter=grp(180,60);
{iqFacade(gAfter,true);
 for(const[rx,rz,rs]of[[-8,3,1.2],[9,5,1.5],[-4,-2,0.8]])rock(gAfter,rx,DECK+0.2,rz,rs,iqChar2);}
const iqGroups={facade:gFacade,interior:gInterior,backstage:gBack,stage:gStage,fireball:gFire,corridor:gCorr,lobby:gLobby,aftermath:gAfter};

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
  for (const [id, g] of Object.entries(iqGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  moonMesh.visible = false;
  // flames: opacity + flicker scale (Slocum setFlames pattern)
  const setFlames = (list, op, lean) => {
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
  // smoke: pale puffs rising, opacity by k (Lituya driveSmoke pattern)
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
  // S3 backstage: spark flickers, flames climb the muslin curtain + backdrops
  const flameK = S.flameK || 0;
  if (iqDyn.spark) {
    iqDyn.spark.visible = S.id === 'backstage';
    if (iqDyn.spark.visible) iqDyn.spark.scale.setScalar(0.7 + 0.6 * S.flickerK);
  }
  setFlames(iqDyn.flames.back || [], S.id === 'backstage' ? 0.25 + flameK * 0.7 : 0, 0);
  driveSmoke(iqDyn.smoke.back, S.id === 'backstage' ? 0.4 + flameK * 0.6 : 0);
  // S4 stage: the asbestos curtain hangs jammed, tilted, with a slight tremor
  if (iqDyn.curtain) {
    iqDyn.curtain.rotation.z = S.id === 'stage' ? 0.03 + 0.008 * Math.sin(f * 0.8) : 0;
  }
  // S5 fireball: stage doors swing open, fireball bursts over the audience
  const fireK = S.fireK || 0, doorK = S.doorK || 0;
  if (iqDyn.doors[0]) {
    iqDyn.doors[0].rotation.y = S.id === 'fireball' ? -doorK * 1.6 : 0;
    iqDyn.doors[1].rotation.y = S.id === 'fireball' ? doorK * 1.6 : 0;
  }
  if (iqDyn.doorGlow) iqDyn.doorGlow.material.opacity = S.id === 'fireball' ? 0.35 + 0.65 * fireK : 1;
  if (iqDyn.fireball) {
    const fb = iqDyn.fireball;
    fb.visible = S.id === 'fireball' && fireK > 0.02;
    if (fb.visible) {
      const s = 0.15 + 0.85 * fireK;
      fb.scale.set(s, s * (1 + 0.08 * S.flickerK), s);
      fb.children.forEach((m) => { if (m.userData.fbFlame) m.material.opacity = fireK * (0.8 + 0.2 * S.flickerK); });
      const glow = fb.children[0];
      if (glow && glow.material) glow.material.opacity = 0.5 * fireK;
    }
  }
  driveSmoke(iqDyn.smoke.fire, S.id === 'fireball' ? fireK : 0);
  // S7 lobby: the new exit door swings outward to daylight
  if (iqDyn.lobbyDoor) iqDyn.lobbyDoor.rotation.y = S.id === 'lobby' ? (S.doorK || 0) * 1.9 : 0;
  if (iqDyn.doorSpill) iqDyn.doorSpill.material.opacity = S.id === 'lobby' ? 0.35 + 0.55 * (S.doorK || 0) : 0.9;
  // S8 aftermath: charred smoke wisps drift
  driveSmoke(iqDyn.smoke.after, S.id === 'aftermath' ? 0.5 : 0);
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


