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

// S1 — brewery yard: sign, big doors, barrels, copper vat, mugs on barrel table
const gBrewery=grp(0,0);{jsStreet(gBrewery,{});
 jsSign('BREWERY',3.2,1.0,0,DECK+5.75,-4.72,gBrewery,'#3a2c1c','#f2e6c8');
 // arched brewery doors centre-back + copper vat visible in yard
 add(tbox(2.5,3.3,0.16,1),jsPlankD,0,DECK+1.65,-4.9,gBrewery,{cast:false});
 for(let i=0;i<4;i++)add(tbox(0.09,3.3,0.06,1),jsDark,-0.9+i*0.6,DECK+1.65,-4.8,gBrewery,{cast:false});
 add(tbox(2.5,0.16,0.08,1),jsIron,0,DECK+2.6,-4.8,gBrewery,{cast:false});
 const vat=new THREE.Group();vat.position.set(-3.3,DECK,-2.2);gBrewery.add(vat);
 add(new THREE.CylinderGeometry(1.0,0.85,1.7,16),jsCopper,0,0.95,0,vat);
 add(new THREE.CylinderGeometry(1.06,1.06,0.18,16),jsIron,0,1.85,0,vat,{cast:false});
 const foamTop=add(new THREE.CircleGeometry(0.92,16),jsFoam,0,1.96,0,vat,{cast:false});
 foamTop.rotation.x=-Math.PI/2;foamTop.userData.ndSkip=true;
 strut([0.9,0.6,0.3],[1.45,0.35,0.55],0.09,jsCopper,vat);
 jsPuffs(gBrewery,[[-3.3,DECK+2.7,-2.2,0.85]]);
 // barrel stacks + sacks + barrel table with foaming mugs
 barrel(gBrewery,3.3,-2.3,1.15);barrel(gBrewery,4.35,-2.15,1.05);barrel(gBrewery,3.8,-2.25,1.0,DECK+1.0);
 barrel(gBrewery,-4.5,-1.4,1.0);
 for(const[sx,sz]of[[2.6,0.9],[-2.9,1.15]]){const sk=add(new THREE.SphereGeometry(0.55,11,9),jsSack,sx,DECK+0.42,sz,gBrewery,{cast:false});sk.scale.y=0.82;}
 barrel(gBrewery,0.15,1.55,1.25);
 jsMug(gBrewery,-0.28,DECK+1.08,1.5,1.15);jsMug(gBrewery,0.35,DECK+1.08,1.72,1.15);jsMug(gBrewery,0.62,DECK+1.08,1.32,1.0);
 // hand cart with barrels right
 const cart=new THREE.Group();cart.position.set(4.15,DECK,0.55);cart.rotation.y=-0.35;gBrewery.add(cart);
 add(tbox(1.9,0.14,1.15,1),jsPlank,0,0.72,0,cart);
 for(const sd of[-1,1]){const wh=add(new THREE.TorusGeometry(0.52,0.07,7,18),jsTrunk,0,0.52,sd*0.62,cart,{cast:false});
  strut([-0.95,0.72,sd*0.4],[-1.75,0.25,sd*0.45],0.05,jsTrunk,cart);}
 barrel(cart,-0.4,0,0.85,0.8);barrel(cart,0.45,0,0.8,0.8);}
// S2 — the pump itself, Broad Street sign, resident pumping, bucket filling
const gPumpIntro=grp(60,0);{jsStreet(gPumpIntro,{sign:'BROAD STREET'});
 jsSign('1854',1.6,0.52,-2.45,DECK+4.15,-4.72,gPumpIntro);
 jsPump(gPumpIntro,0.35,-0.55,'pumpintro','pump');
 jsBucket(gPumpIntro,-0.57,-0.55,1.15);
 jsBucket(gPumpIntro,2.9,0.9,0.95);crate(gPumpIntro,-3.2,DECK,0.7,0.85,0.25);}
// S3 — sombre street, tally board, mourners, closed doors
const gStreet127=grp(120,0);{jsStreet(gStreet127,{sombre:true});
 jsSign('127 IN 3 DAYS',3.2,0.98,0,DECK+5.35,-4.72,gStreet127,'#2b2118','#f2e6c8');
 add(tbox(0.14,3.4,0.14,1),jsTrunk,-1.55,DECK+2.2,-4.95,gStreet127,{cast:false});
 add(tbox(0.14,3.4,0.14,1),jsTrunk,1.55,DECK+2.2,-4.95,gStreet127,{cast:false});
 // wreaths on doors + candles on steps
 for(const wx of[-8.4,-4.7,-1.0,2.7,6.4]){const wr=add(new THREE.TorusGeometry(0.34,0.11,7,16),
   toon({color:'#3f5a34'}),wx,DECK+1.75,-4.82,gStreet127,{cast:false});
  add(new THREE.SphereGeometry(0.09,8,6),jsWhite,wx,DECK+2.08,-4.78,gStreet127,{cast:false});
  const cd=add(new THREE.CylinderGeometry(0.06,0.08,0.34,8),jsCream,wx+0.55,DECK+0.32,-4.55,gStreet127,{cast:false});
  const fl=add(new THREE.SphereGeometry(0.09,8,7),jsWin.clone(),wx+0.55,DECK+0.58,-4.55,gStreet127,{cast:false});
  fl.scale.y=1.7;fl.userData.ndSkip=true;fl.userData.ph=wx*2.7;jsDyn.bulbs.push(fl);}
 jsPump(gStreet127,-3.15,-0.9,'street127','still');
 jsBucket(gStreet127,3.3,0.6,0.95);}
// S4 — doctors blame bad air: placard, chimney smoke + low fog puffs, pointing up
const gBadAir=grp(180,0);{jsStreet(gBadAir,{sombre:true});
 jsSign('BAD AIR',2.6,0.86,0.1,DECK+5.2,-4.72,gBadAir);
 // factory chimney behind roofs pouring smoke
 add(tbox(1.1,10.5,1.1,2),jsBrick2,4.6,DECK+5.25,-10.5,gBadAir,{cast:false});
 add(tbox(1.45,0.5,1.45,1),jsStoneD,4.6,DECK+10.7,-10.5,gBadAir,{cast:false});
 jsPuffs(gBadAir,[[4.6,DECK+11.6,-10.5,1.7],[5.9,DECK+12.3,-10.8,2.0],[3.4,DECK+12.1,-11,1.8]],true);
 // low fog banks drifting through street
 jsPuffs(gBadAir,[[-3.9,DECK+2.6,-3.6,0.95],[4.0,DECK+2.9,-3.8,1.05],[0.2,DECK+3.9,-4.4,1.15]],true);
 jsPump(gBadAir,3.35,-0.85,'badair','still');
 // doctor's bag + bottles on crate
 crate(gBadAir,-3.15,DECK,0.75,0.95,0.2);
 add(tbox(0.85,0.5,0.55,1),toon({color:'#4a3220'}),-3.15,DECK+1.12,0.75,gBadAir,{cast:false});
 for(let i=0;i<3;i++)add(new THREE.CylinderGeometry(0.09,0.11,0.42,9),
  toon({color:['#3a6a4a','#6a3a2a','#2e4a6a'][i]}),-2.55+i*0.3,DECK+1.05,1.15,gBadAir,{cast:false});}
// S5 — Snow suspects the water: pump, glass of water on crate, notebook, drip
const gSuspect=grp(0,60);{jsStreet(gSuspect,{sign:'BROAD STREET'});
 jsPump(gSuspect,0.45,-0.55,'suspect','drip');
 jsBucket(gSuspect,-0.47,-0.55,1.1);
 crate(gSuspect,-2.35,DECK,0.85,0.95,0.15);
 // glass of pump water catching light
 const glass=add(new THREE.CylinderGeometry(0.17,0.14,0.44,12),
  new THREE.MeshBasicMaterial({color:'#cfe4ea',transparent:true,opacity:.55,fog:true,depthWrite:false}),
  -2.35,DECK+1.12,0.85,gSuspect,{cast:false});glass.userData.ndSkip=true;
 add(new THREE.CylinderGeometry(0.15,0.13,0.3,12),toon({color:'#7a94a8'}),-2.35,DECK+1.05,0.85,gSuspect,{cast:false});
 const nb=add(tbox(0.72,0.09,0.98,1),jsCream,-2.15,DECK+0.95,1.25,gSuspect,{cast:false});nb.rotation.y=0.4;
 add(tbox(0.72,0.05,0.98,1),jsRed,-2.15,DECK+0.9,1.25,gSuspect,{cast:false}).rotation.y=0.4;
 barrel(gSuspect,3.5,0.9,0.95);}
// S6 — questioning residents at a doorstep
const gQuestion=grp(60,60);{jsStreet(gQuestion,{});
 jsSign('BROAD STREET',3.2,0.98,-1.2,DECK+5.55,-4.72,gQuestion);
 // open door with warm hall behind resident
 add(tbox(1.15,2.45,0.14,1),jsWin,0.85,DECK+1.24,-4.92,gQuestion,{cast:false}).userData.ndSkip=true;
 const door=add(tbox(1.0,2.35,0.1,1),toon({color:'#2e4a3a'}),1.72,DECK+1.2,-4.55,gQuestion,{cast:false});
 door.rotation.y=-0.85;
 add(tbox(1.5,0.16,0.7,1),jsStoneD,0.85,DECK+0.08,-4.55,gQuestion,{cast:false});
 // Snow's notebook stand: barrel + open notebook + pencil
 barrel(gQuestion,-1.15,1.15,1.05);
 const nb=add(tbox(0.85,0.08,1.05,1),jsCream,-1.15,DECK+0.95,1.15,gQuestion,{cast:false});nb.rotation.y=-0.25;
 strut([-0.95,DECK+1.02,1.35],[-0.62,DECK+1.06,1.55],0.03,jsGold,gQuestion);
 jsPump(gQuestion,3.6,-1.5,'question','still');
 jsBucket(gQuestion,2.68,-1.5,0.9);
 // market basket + broom by door
 const bk=add(new THREE.CylinderGeometry(0.42,0.32,0.5,11,1,true),jsSack,2.35,DECK+0.26,-4.2,gQuestion,{cast:false});
 strut([-2.9,DECK,-4.5],[-2.45,DECK+2.1,-4.8],0.045,jsTrunk,gQuestion);
 add(new THREE.ConeGeometry(0.3,0.8,9),jsSack,-2.98,DECK+0.4,-4.45,gQuestion,{cast:false}).rotation.z=0.25;}
// S7 — dot map in Snow's study
const gDotMap=grp(120,60);{jsRoom(gDotMap,{winX:-4.3});
 jsDotMap(gDotMap,0.35,DECK+3.55,-4.35,1.12,'dotmap');
 jsTable(gDotMap,-0.4,0.55,4.2,0.95);
 jsChair(gDotMap,-2.6,-0.9,0.4);jsChair(gDotMap,2.2,-0.9,-0.35);
 // magnifier + ink pot on table
 const mg=add(new THREE.TorusGeometry(0.3,0.055,7,18),jsGold,-1.5,DECK+1.42,0.9,gDotMap,{cast:false});
 mg.rotation.x=Math.PI/2.4;strut([-1.25,DECK+1.36,1.1],[-0.8,DECK+1.3,1.45],0.045,jsTrunk,gDotMap);
 add(new THREE.CylinderGeometry(0.14,0.17,0.24,10),jsDark,0.9,DECK+1.42,0.35,gDotMap,{cast:false});
 jsSign('1854',1.55,0.5,-4.35,DECK+6.35,-4.48,gDotMap);}
// S8 — presenting to the parish board
const gPresent=grp(180,60);{jsRoom(gPresent,{winX:4.3});
 jsSign('PARISH BOARD',3.3,1.0,0.3,DECK+6.25,-4.48,gPresent,'#3a2c1c','#f2e6c8');
 jsDotMap(gPresent,-1.75,DECK+3.35,-3.7,0.92,'present');
 // easel legs
 strut([-3.6,DECK,-3.35],[-2.9,DECK+2.2,-3.75],0.06,jsTrunk,gPresent);
 strut([-1.1,DECK,-3.35],[-1.8,DECK+2.2,-3.75],0.06,jsTrunk,gPresent);
 jsTable(gPresent,1.35,-0.55,4.2,1.0);
 jsChair(gPresent,0.6,-1.95,0.15);jsChair(gPresent,2.7,-1.95,-0.12);jsChair(gPresent,1.65,0.95,Math.PI);
 // gavel + papers + water jug on board table (untouched)
 strut([2.5,DECK+1.42,-0.2],[3.05,DECK+1.5,0.15],0.045,jsTrunk,gPresent);
 add(new THREE.CylinderGeometry(0.13,0.13,0.34,10),jsPlankD,2.42,DECK+1.45,-0.28,gPresent,{cast:false}).rotation.z=Math.PI/2.3;
 add(new THREE.CylinderGeometry(0.24,0.3,0.55,12),jsCream,0.35,DECK+1.62,-0.85,gPresent,{cast:false});}
// S9 — workman unbolts and carries the handle away
const gRemove=grp(0,120);{jsStreet(gRemove,{sign:'BROAD STREET'});
 jsPump(gRemove,0.15,-0.55,'remove','remove');
 jsBucket(gRemove,-0.77,-0.55,1.05);
 jsWrench(gRemove,1.05,DECK+2.35,-0.1,'remove');
 // toolbox + spare bolts on ground
 add(tbox(1.05,0.5,0.6,1),toon({color:'#6a3a2a'}),2.6,DECK+0.26,0.85,gRemove,{cast:false});
 strut([2.25,DECK+0.52,0.85],[2.95,DECK+0.52,0.85],0.04,jsDark,gRemove);
 for(let i=0;i<3;i++)add(new THREE.CylinderGeometry(0.09,0.09,0.16,6),jsIronL,1.9+i*0.32,DECK+0.09,1.35,gRemove,{cast:false});}
// S10 — outbreak fading: handle-less pump, people returning, brighter street
const gFading=grp(60,120);{jsStreet(gFading,{sign:'BROAD STREET'});
 jsPump(gFading,1.15,-1.3,'fading','off');
 jsBucket(gFading,0.23,-1.3,1.0);
 // market stall with produce, shop awnings, baskets
 const stall=new THREE.Group();stall.position.set(-2.8,DECK,-2.2);gFading.add(stall);
 add(tbox(2.3,0.14,1.25,1),jsPlank,0,1.05,0,stall);
 for(const[lx,lz]of[[-1.05,-0.5],[1.05,-0.5],[-1.05,0.5],[1.05,0.5]])
  add(tbox(0.12,1.1,0.12,1),jsTrunk,lx,0.55,lz,stall,{cast:false});
 const canopy=add(tbox(2.6,0.09,1.6,1),toon({color:'#b85a4a'}),0,2.35,0,stall,{cast:false});canopy.rotation.x=0.16;
 for(const lx of[-1.15,1.15])add(tbox(0.1,2.35,0.1,1),jsTrunk,lx,1.18,0.55,stall,{cast:false});
 for(let i=0;i<7;i++)add(new THREE.SphereGeometry(0.19,9,7),
  toon({color:['#c84a3a','#e8a83a','#7a9a3a'][i%3]}),-0.9+i*0.3,1.3,(i%2?0.28:-0.25),stall,{cast:false});
 crate(gFading,3.6,DECK,-1.6,0.9,0.2);barrel(gFading,4.45,-1.2,0.95);
 const bk=add(new THREE.CylinderGeometry(0.45,0.34,0.52,11,1,true),jsSack,2.75,DECK+0.27,0.9,gFading,{cast:false});
 for(let i=0;i<4;i++)add(new THREE.SphereGeometry(0.16,8,7),toon({color:'#d9a441'}),2.55+i*0.15,DECK+0.58,0.85+(i%2)*0.14,gFading,{cast:false});}
// S11 — officials bolt the handle back on
const gBoltBack=grp(120,120);{jsStreet(gBoltBack,{sign:'BROAD STREET'});
 jsPump(gBoltBack,0.15,-0.55,'boltback','bolt');
 jsBucket(gBoltBack,-0.77,-0.55,1.05);
 jsWrench(gBoltBack,1.05,DECK+2.35,-0.1,'boltback');
 add(tbox(1.05,0.5,0.6,1),toon({color:'#6a3a2a'}),2.85,DECK+0.26,0.95,gBoltBack,{cast:false});
 for(let i=0;i<3;i++)add(new THREE.CylinderGeometry(0.09,0.09,0.16,6),jsIronL,2.1+i*0.32,DECK+0.09,1.45,gBoltBack,{cast:false});
 jsSign('1854',1.6,0.52,2.7,DECK+4.15,-4.72,gBoltBack);}
// S12 — rejected: handle back on and pumping again, Snow walks away
const gRejected=grp(180,120);{jsStreet(gRejected,{sombre:true,sign:'BROAD STREET'});
 jsPump(gRejected,0.55,-0.55,'rejected','pump');
 jsBucket(gRejected,-0.37,-0.55,1.1);
 jsSign('1854',1.6,0.52,-2.7,DECK+4.15,-4.72,gRejected);
 crate(gRejected,-3.4,DECK,0.8,0.85,-0.2);barrel(gRejected,4.3,0.9,0.9);}
const jsGroups={brewery:gBrewery,pumpintro:gPumpIntro,street127:gStreet127,badair:gBadAir,
suspect:gSuspect,question:gQuestion,dotmap:gDotMap,present:gPresent,
remove:gRemove,fading:gFading,boltback:gBoltBack,rejected:gRejected};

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
  for (const [id, g] of Object.entries(jsGroups)) g.visible = S.id === id;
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


