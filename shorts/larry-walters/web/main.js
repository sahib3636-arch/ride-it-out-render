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






// ---- Larry Walters world ----
const lwGrass=texM(P.grass(6),26,26,'#8ab060'),lwDirt=texM(P.dirt(7),8,18,'#c0a070'),
 lwRoad=toon({color:'#4a4a52'}),lwWood=toon({color:'#7a5230'}),lwWoodD=toon({color:'#54381e'}),
 lwCream=toon({color:'#f0e4c4'}),lwWhite=toon({color:'#f4f2ea'}),lwAlu=toon({color:'#b8bcc2'}),
 lwWeb=toon({color:'#3a7a8a'}),lwWeb2=toon({color:'#e8e0c8'}),lwRed=toon({color:'#b84a32'}),
 lwJeep=toon({color:'#5a6e3a'}),lwTruck=toon({color:'#c96a3a'}),lwTyre=toon({color:'#26262c'}),
 lwGlass=new THREE.MeshBasicMaterial({color:'#bcd8e8',fog:true}),
 lwCloud=toon({color:'#ffffff'}),lwCloud2=toon({color:'#e2ecf4'}),
 lwSand=texM(P.sand(26),20,20,'#e0c090'),lwCactus=toon({color:'#4a7a44'}),
 lwDark=toon({color:'#2a2420'}),lwPaper=toon({color:'#f4efe2'});
const lwBirds=[],lwSparks=[],lwWinMats=[],lwPolice=[],lwExhaust=[];
const balloonCols=['#d84a4a','#4a7ab8','#e8c84a','#f0ead8','#7ab86a','#d87ab0','#5ab8c8','#e88a4a'];
const chairRig=(p,x,z,{n=42,s=1,clusterY=3.1}={})=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 // lawn chair: aluminium frame + webbing seat/back/front
 for(const sd of[-1,1]){
  strut([sd*.62,0,.42],[sd*.62,.62,.42],.035,lwAlu,g);strut([sd*.62,0,-.42],[sd*.62,1.55,-.62],.035,lwAlu,g);
  strut([sd*.62,.62,.42],[sd*.62,.62,-.5],.03,lwAlu,g);strut([sd*.68,.95,.35],[sd*.68,.95,-.45],.03,lwAlu,g);
  strut([sd*.68,.62,.3],[sd*.68,.95,.3],.025,lwAlu,g);}
 for(let i=0;i<5;i++){const zz=.38-i*.21;add(tbox(1.24,.05,.16,1),i%2?lwWeb2:lwWeb,0,.64,zz,g,{cast:false});}
 for(let i=0;i<6;i++){const yy=.78+i*.16,zz=-.5-i*.028;const sl=add(tbox(1.24,.13,.045,1),i%2?lwWeb:lwWeb2,0,yy,zz,g,{cast:false});sl.rotation.x=-.16;}
 for(let i=0;i<6;i++)add(tbox(.15,.58,.04,1),i%2?lwWeb2:lwWeb,-.52+i*.21,.34,.44,g,{cast:false});
 add(tbox(1.3,.07,.07,1),lwAlu,0,1.58,-.64,g,{cast:false});
 // balloon cluster: dome of n balloons + strings to chair corners
 const cluster=new THREE.Group();cluster.position.set(0,clusterY,0);g.add(cluster);
 const balloons=[];
 for(let i=0;i<n;i++){
  const a=i*2.39996,rr=1.55*Math.sqrt((i+.5)/n),bx=Math.cos(a)*rr,bz=Math.sin(a)*rr*.72;
  const by=1.15*(1-rr*rr/3.4)+((i*37)%10)/10*.34;
  const bg=new THREE.Group();bg.position.set(bx,by,bz);cluster.add(bg);
  const b=add(new THREE.SphereGeometry(.40,14,11),toon({color:balloonCols[i%8]}),0,0,0,bg,{cast:false});
  b.scale.y=1.14;
  const hi=add(new THREE.SphereGeometry(.11,8,6),lwWhite,-.13,.16,.33,bg,{cast:false});hi.scale.set(1,1.4,.35);
  add(new THREE.ConeGeometry(.07,.12,7),lwDark,0,-.5,0,bg,{cast:false}).rotation.x=Math.PI;
  bg.userData.i=i;balloons.push(bg);
  if(i%3===0)strut([bx,by-.52,bz],[(i%2?.55:-.55),1.55-clusterY,(i%4<2?.35:-.45)],.012,lwDark,cluster);
 }
 g.userData.cluster=cluster;g.userData.balloons=balloons;g.userData.baseY=DECK;
 return g;};
const cooler=(p,x,y,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;p.add(g);
 add(tbox(.85,.55,.55,1),lwRed,0,.28,0,g);add(tbox(.9,.12,.6,1),lwWhite,0,.6,0,g,{cast:false});
 add(tbox(.5,.06,.08,1),lwAlu,0,.72,0,g,{cast:false});return g;};
const cans=(p,x,y,z)=>{for(let i=0;i<4;i++){add(new THREE.CylinderGeometry(.07,.07,.2,10),i%2?lwAlu:lwRed,x+(i%2)*.18,y+.1,z+Math.floor(i/2)*.18,p,{cast:false});}};
const gun=(p,x,y,z,rz=0)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.z=rz;p.add(g);
 add(tbox(.95,.09,.07,1),lwDark,.18,0,0,g,{cast:false});
 add(tbox(.42,.16,.08,1),lwWood,-.42,-.05,0,g,{cast:false});
 add(tbox(.08,.24,.07,1),lwWood,-.05,-.14,0,g,{cast:false});
 add(new THREE.CylinderGeometry(.035,.035,.3,8),lwAlu,.72,.02,0,g,{cast:false}).rotation.z=Math.PI/2;
 return g;};
const jeep=(p,x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 add(tbox(2.6,.62,1.35,1),lwJeep,0,.72,0,g);add(tbox(1.15,.55,1.25,1),lwJeep,-.55,1.28,0,g);
 add(tbox(1.0,.42,1.1,1),lwGlass,-.55,1.32,0,g,{cast:false});
 add(tbox(.9,.1,1.3,1),lwDark,-.55,1.62,0,g,{cast:false});
 add(tbox(.5,.35,1.1,1),lwDark,1.05,.95,0,g,{cast:false});
 for(const[wx,wz]of[[-.9,.68],[.9,.68],[-.9,-.68],[.9,-.68]]){
  const w=add(new THREE.CylinderGeometry(.42,.42,.24,16),lwTyre,wx,.42,wz,g);w.rotation.x=Math.PI/2;
  const hub=add(new THREE.CylinderGeometry(.17,.17,.26,12),lwAlu,wx,.42,wz,g,{cast:false});hub.rotation.x=Math.PI/2;}
 for(const hz of[-.45,.45])add(new THREE.SphereGeometry(.11,10,8),lwCream,1.32,.82,hz,g,{cast:false});
 return g;};
const cloudPuff=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 for(const[cx,cy,cz,cr]of[[0,0,0,1.1],[1.0,-.12,.2,.8],[-1.0,-.1,-.1,.85],[.4,.38,-.3,.75],[-.45,.32,.25,.7]]){
  const m=add(new THREE.SphereGeometry(cr,12,9),cx%2?lwCloud2:lwCloud,cx,cy,cz,g,{cast:false});m.scale.y=.62;}
 g.userData.x0=x;return g;};
const lwHouse=(p,x,z,w=5.4,h=3.4,wallCol='#e8dcc0',winWarm=true)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 const wall=texM(P.plaster(8,36),3,2,wallCol);
 add(tbox(w,h,3.6,2),wall,0,h/2,0,g);gableRoof(w,1.5,3.9,toon({color:'#8a5a44'}),0,h,0,g,wall);
 add(tbox(.55,1.25,.55,1),pgRockD,w*.3,h+1.35,-.4,g,{cast:false});
 add(tbox(1.0,2.25,.12,1),lwWoodD,-w*.3,1.13,1.86,g);
 add(new THREE.SphereGeometry(.06,8,6),brassMat,-w*.3+.36,1.13,1.96,g,{cast:false});
 for(const wx of[w*.08,w*.34]){add(tbox(1.05,1.25,.1,1),lwWoodD,wx,h*.58,1.84,g,{cast:false});
  const wm=new THREE.MeshBasicMaterial({color:winWarm?'#ffd880':'#bcd8e8',fog:true});
  const win=add(tbox(.88,1.08,.06,1),wm,wx,h*.58,1.9,g,{cast:false});win.userData.ndSkip=true;lwWinMats.push(wm);
  add(tbox(.07,1.08,.05,1),lwWoodD,wx,h*.58,1.94,g,{cast:false});}
 // porch posts + steps + bush
 for(const px of[-w*.42,-w*.12])add(tbox(.12,2.4,.12,1),lwWoodD,px,1.2,2.5,g,{cast:false});
 add(tbox(1.7,.1,1.0,1),lwWood,-w*.27,2.45,2.15,g,{cast:false});
 add(tbox(1.3,.16,.7,1),pgRockD,-w*.27,.08,2.35,g,{cast:false});
 for(const bx of[-w*.48,w*.48]){const b=add(new THREE.SphereGeometry(.62,10,8),leafMat,bx,.5,1.9,g,{cast:false});b.scale.y=.75;}
 return g;};
const backyard=(p,{houseX=-4.6}={})=>{
 ground(p,90,70,lwGrass,0,-16,DECK);ground(p,4.2,30,lwDirt,3.4,0,DECK+.02);
 hill(p,-17,-30,15,8,pgHill);hill(p,3,-34,18,9.5,pgHillF);hill(p,19,-29,13,7,pgHill);
 lwHouse(p,houseX,-6.5,6.2,3.7,'#e8dcc0',false);
 fence(p,0,-4.2,17);fence(p,-7.6,-.5,9,Math.PI/2);fence(p,7.6,-.5,9,Math.PI/2);
 leafy(p,-6.4,-3.2,1.25);leafy(p,6.8,-3.6,1.1);pine(p,-8.6,-7,1.5);pine(p,9,-7.5,1.35);
 tufts(p,26,6.5,3);flowers(p,18,5.5);
 for(let i=0;i<3;i++){const bd=bird(p,-4+i*3.6,DECK+7.6+(i%2)*.8,-9-i,0.9);bd.userData.x0=-4+i*3.6;bd.userData.y0=DECK+7.6+(i%2)*.8;bd.userData.phase=i*2.1;lwBirds.push(bd);}
};
const tanks=(p,x,z)=>{for(let i=0;i<3;i++){const g=new THREE.Group();g.position.set(x+i*.62,DECK,z+(i%2)*.3);p.add(g);
 add(new THREE.CylinderGeometry(.26,.26,1.5,14),i%2?lwAlu:toon({color:'#7a9ab8'}),0,.75,0,g);
 add(new THREE.SphereGeometry(.26,12,8),lwAlu,0,1.5,0,g,{cast:false});
 add(new THREE.CylinderGeometry(.06,.06,.22,8),lwDark,0,1.78,0,g,{cast:false});
 const wheelT=add(new THREE.TorusGeometry(.13,.03,6,14),lwRed,0,1.92,0,g,{cast:false});wheelT.rotation.x=Math.PI/2;}};
const airliner=(p,x,y,z,s=1,flip=false)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);if(flip)g.rotation.y=Math.PI;p.add(g);
 const body=add(new THREE.CylinderGeometry(.55,.55,5.6,16),lwWhite,0,0,0,g,{cast:false});body.rotation.z=Math.PI/2;
 const nose=add(new THREE.SphereGeometry(.55,14,10),lwWhite,2.8,0,0,g,{cast:false});nose.scale.x=1.5;
 const tailCone=add(new THREE.ConeGeometry(.5,1.3,12),lwWhite,-3.3,.12,0,g,{cast:false});tailCone.rotation.z=Math.PI/2;
 const fin=add(tbox(.9,1.15,.09,1),lwRed,-3.55,.75,0,g,{cast:false});fin.rotation.z=.35;
 for(const sd of[-1,1]){const wing=add(tbox(1.25,.09,2.5,1),lwAlu,-.25,-.18,sd*1.45,g,{cast:false});wing.rotation.y=sd*.28;
  const eng=add(new THREE.CylinderGeometry(.24,.24,.75,12),lwDark,-.05,-.5,sd*1.35,g,{cast:false});eng.rotation.z=Math.PI/2;
  const stab=add(tbox(.6,.07,1.05,1),lwAlu,-3.5,.28,sd*.62,g,{cast:false});}
 add(tbox(4.6,.3,.06,1),lwRed,.15,.08,.56,g,{cast:false});
 for(let i=0;i<9;i++)add(tbox(.22,.22,.05,1),lwDark,-1.9+i*.48,.22,.57,g,{cast:false});
 add(tbox(.7,.3,.06,1),lwDark,2.55,.24,.5,g,{cast:false});
 g.userData.x0=x;return g;};
const powerPole=(p,x,z,h=7.2)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(.16,.22,h,10),lwWoodD,0,h/2,0,g);
 add(tbox(2.6,.16,.16,1),lwWoodD,0,h-.45,0,g,{cast:false});
 add(tbox(2.0,.14,.14,1),lwWoodD,0,h-1.25,0,g,{cast:false});
 for(const ix of[-1.15,-.4,.4,1.15])add(new THREE.CylinderGeometry(.07,.09,.22,8),lwCream,ix,h-.28,0,g,{cast:false});
 return g;};
const wires=(p,x1,x2,z,y)=>{for(const off of[-1.15,-.4,.4,1.15]){
 for(let i=0;i<8;i++){const t0=i/8,t1=(i+1)/8;
  const sag=t=>y-Math.sin(t*Math.PI)*.55;
  strut([x1+(x2-x1)*t0,sag(t0),z+off*.12],[x1+(x2-x1)*t1,sag(t1),z+off*.12],.022,lwDark,p);}}};
const streetSet=(p,{dusk=false}={})=>{
 ground(p,90,70,lwGrass,0,-16,DECK);
 ground(p,34,5.2,lwRoad,0,3.4,DECK+.03);
 for(let i=-6;i<=6;i++)add(tbox(1.15,.03,.16,1),lwCream,i*2.5,DECK+.07,3.4,p,{cast:false});
 ground(p,34,1.1,pgRockD,0,.55,DECK+.04);
 hill(p,-18,-32,16,8,pgHill);hill(p,6,-35,19,10,pgHillF);hill(p,20,-30,13,7,pgHill);
 lwHouse(p,-6.2,-7,5.6,3.5,'#e2d2b2',dusk);lwHouse(p,6.4,-7.4,5.8,3.6,'#d8e0d8',dusk);lwHouse(p,0,-11,6.4,3.9,'#e8dcc0',dusk);
 leafy(p,-4.6,-3.4,1.15);leafy(p,5.0,-3.2,1.05);pine(p,-9,-6,1.4);pine(p,9.4,-6.5,1.3);
 tufts(p,20,7,5);flowers(p,12,6);
 powerPole(p,-4.6,-1.2);powerPole(p,4.6,-1.2);
 wires(p,-4.6,4.6,-1.2,DECK+6.75);
};
// S1 hook backyard
const gHook=grp(0,0);backyard(gHook);
const rig1=chairRig(gHook,.35,.1);jeep(gHook,3.15,-2.2,-.25);tanks(gHook,-3.1,-1.4);
cooler(gHook,-1.15,DECK,1.85,.3);cans(gHook,-1.35,DECK+.66,1.7);crate(gHook,-2.5,DECK,1.5,1,.3);barrel(gHook,2.7,1.9,.9);
strut([-2.6,DECK+1.85,-1.3],[-.6,DECK+2.6,-.2],.025,lwDark,gHook);
// S2 eyesight truck yard
const gEye=grp(60,0);
ground(gEye,90,70,lwDirt,0,-14,DECK);ground(gEye,36,6,lwRoad,0,3.6,DECK+.03);
for(let i=-6;i<=6;i++)add(tbox(1.15,.03,.16,1),lwCream,i*2.5,DECK+.07,3.6,gEye,{cast:false});
hill(gEye,-17,-30,15,8,pgHill);hill(gEye,8,-34,18,9,pgHillF);
leafy(gEye,-7,-4,1.2);pine(gEye,8.2,-5,1.4);tufts(gEye,16,7,7);
{const tr=new THREE.Group();tr.position.set(-1.3,DECK,-3.4);gEye.add(tr);
 add(tbox(5.6,2.7,2.3,1),lwWhite,-1.2,2.15,0,tr);
 add(tbox(5.6,.5,2.34,1),lwRed,-1.2,3.25,0,tr,{cast:false});
 for(let i=0;i<5;i++)add(tbox(.09,2.5,.05,1),lwAlu,-3.4+i*1.1,2.1,1.17,tr,{cast:false});
 add(tbox(1.7,1.75,2.15,1),lwTruck,2.55,1.55,0,tr);
 add(tbox(.95,.85,1.9,1),lwGlass,3.15,2.15,0,tr,{cast:false});
 add(tbox(.8,.6,2.0,1),lwTruck,3.75,1.05,0,tr);
 add(tbox(.18,.5,1.7,1),lwAlu,4.18,.85,0,tr,{cast:false});
 for(const hz of[-.7,.7])add(new THREE.SphereGeometry(.14,10,8),lwCream,4.22,1.05,hz,tr,{cast:false});
 for(const[wx,wz]of[[-2.6,1.12],[.6,1.12],[3.3,1.12],[-2.6,-1.12],[3.3,-1.12]]){
  const w=add(new THREE.CylinderGeometry(.58,.58,.3,18),lwTyre,wx,.58,wz,tr);w.rotation.x=Math.PI/2;
  const hub=add(new THREE.CylinderGeometry(.24,.24,.32,12),lwAlu,wx,.58,wz,tr,{cast:false});hub.rotation.x=Math.PI/2;}
 add(new THREE.CylinderGeometry(.07,.07,1.7,8),lwAlu,1.72,2.9,-.95,tr,{cast:false});
}
crate(gEye,-3.6,DECK,1.2,1.15,.2);crate(gEye,-3.5,DECK+.98,1.25,.9,-.15);barrel(gEye,3.9,1.6,1);
for(const cx of[-2.2,2.6]){add(new THREE.ConeGeometry(.3,.85,12),toon({color:'#e86a2a'}),cx,DECK+.43,2.5,gEye);
 add(tbox(.4,.07,.4,1),lwWhite,cx,DECK+.45,2.5,gEye,{cast:false});}
// eye chart board (bars, no letters)
{const ec=new THREE.Group();ec.position.set(2.3,DECK,.65);ec.rotation.y=-.18;gEye.add(ec);
 add(tbox(1.15,1.65,.08,1),lwPaper,0,1.85,0,ec);add(tbox(1.27,1.77,.05,1),lwWoodD,0,1.85,-.05,ec,{cast:false});
 for(let r=0;r<5;r++)for(let i=0;i<3;i++)add(tbox(.3-r*.035,.09,.03,1),lwDark,-.36+i*.36,2.42-r*.27,.06,ec,{cast:false});
 strut([-.45,1.05,0],[-.65,0,.25],.04,lwWoodD,ec);strut([.45,1.05,0],[.65,0,.25],.04,lwWoodD,ec);}
const planeEye=airliner(gEye,-9,DECK+8.6,-12,.55);
for(let i=0;i<4;i++){const sm=makeSmoke(gEye,[[4.35,DECK+.55,-2.5]])[0];sm.userData.phase=i*.25;lwExhaust.push(sm);}
// S3 packed / Mojave hint
const gPacked=grp(120,0);backyard(gPacked);
hill(gPacked,13,-24,11,6.5,lwSand);hill(gPacked,-14,-26,12,7,lwSand);
for(const[cx,cz,cs]of[[6.9,-4.6,1],[8.1,-3.4,.75],[-7.4,-5,.85]]){
 const cg=new THREE.Group();cg.position.set(cx,DECK,cz);cg.scale.setScalar(cs);gPacked.add(cg);
 add(new THREE.CylinderGeometry(.24,.3,1.9,10),lwCactus,0,.95,0,cg);
 add(new THREE.CylinderGeometry(.15,.17,.85,8),lwCactus,.48,1.25,0,cg);add(new THREE.CylinderGeometry(.13,.15,.65,8),lwCactus,-.44,1.05,0,cg);
 strut([.2,.95,0],[.48,.9,0],.13,lwCactus,cg);strut([-.2,.8,0],[-.44,.75,0],.11,lwCactus,cg);}
const rig3=chairRig(gPacked,.2,.1);jeep(gPacked,3.7,-2.3,-.2);tanks(gPacked,-3.3,-1.2);
strut([.75,DECK+.75,.35],[2.75,DECK+.72,-1.85],.028,lwDark,gPacked);
cooler(gPacked,-1.05,DECK,1.9,.25);cans(gPacked,-1.25,DECK+.66,1.75);
{const plate=add(new THREE.CylinderGeometry(.42,.34,.07,16),lwWhite,1.25,DECK+.68,1.75,gPacked,{cast:false});
 add(tbox(.8,.62,.8,1),lwWood,1.25,DECK+.31,1.75,gPacked);
 for(let i=0;i<3;i++){const sw=add(tbox(.34,.13,.34,1),lwCream,1.08+i*.18,DECK+.78,1.68+(i%2)*.16,gPacked,{cast:false});sw.rotation.y=i*.5;}}
gun(gPacked,-2.55,DECK+.8,1.35,.95);
add(tbox(.72,.5,.4,1),lwDark,1.55,DECK+.25,.85,gPacked); // CB radio
add(tbox(.55,.3,.05,1),lwCream,1.55,DECK+.32,1.06,gPacked,{cast:false});
strut([1.8,DECK+.5,.85],[2.35,DECK+1.75,.7],.016,lwAlu,gPacked);
add(tbox(.85,.95,.42,1),toon({color:'#5a7a3a'}),-1.9,DECK+.48,.55,gPacked); // parachute pack
wallSign('2 JULY 1982',2.45,.62,-2.8,DECK+2.6,-4.05,gPacked);
// S4 tether broke
const gTether=grp(180,0);backyard(gTether);
const rig4=chairRig(gTether,0,.1);jeep(gTether,3.55,-2.2,-.25);tanks(gTether,-3.1,-1.4);
cooler(gTether,-1.6,DECK,1.9,.3);crate(gTether,2.5,DECK,1.7,1,.25);
const ropeFull=strut([.6,DECK+.8,.3],[2.7,DECK+.75,-1.8],.028,lwDark,gTether);
const ropeA=new THREE.Group();ropeA.position.set(2.7,DECK+.75,-1.8);gTether.add(ropeA);
strut([0,0,0],[-1.15,.75,1.15],.028,lwDark,ropeA);
const ropeB=new THREE.Group();ropeB.position.set(.6,.8,.3);rig4.add(ropeB);
strut([0,0,0],[.85,-.55,-.75],.028,lwDark,ropeB);
for(let i=0;i<5;i++){const sm=makeSmoke(gTether,[[-1.4+i*.7,DECK+.35,1.3+(i%2)*.5]])[0];sm.userData.phase=i*.2;lwExhaust.push(sm);}
// sky stations helper: patchwork far below + clouds
const skySet=(p)=>{
 const cols=['#7aa64c','#c8b878','#8ab060','#a8bc78','#6a9a4c','#d8c898'];
 for(let ix=-3;ix<4;ix++)for(let iz=-3;iz<3;iz++)
  ground(p,13,11,toon({color:cols[((ix+7)*(iz+5))%6]}),ix*13,-8+iz*11,DECK-11);
 ground(p,90,1.4,lwRoad,0,-6,DECK-10.92);ground(p,1.4,60,lwRoad,-7,-8,DECK-10.92);
 for(let i=0;i<10;i++){const hx=-22+i*4.7,hz=-14+(i%3)*5;
  add(tbox(1.5,.8,1.3,1),lwCream,hx,DECK-10.55,hz,p,{cast:false});
  const rf=add(new THREE.ConeGeometry(1.25,.7,4),lwRed,hx,DECK-9.8,hz,p,{cast:false});rf.rotation.y=Math.PI/4;}
};
const lwClouds=[];
const cloudRow=(p)=>{for(const[cx,cz,cs]of[[-6.5,-6,1.6],[-2.2,-7.5,1.4],[2.4,-7,1.5],[6.6,-6,1.6],[0,-9,1.9]]){const c=cloudPuff(p,cx,DECK-1.7,cz,cs);c.userData.phase=cx+4;lwClouds.push(c);}};
// S5 altitude
const gAlt=grp(0,60);skySet(gAlt);cloudRow(gAlt);
const rig5=chairRig(gAlt,0,.15);
wallSign('16,000 FT',1.55,.42,-1.72,.72,.5,rig5);
for(const[cx,cy,cz,cs]of[[-6.5,DECK+2.2,-5,1.5],[6.8,DECK+3.4,-6,1.7],[-5.2,DECK+6.8,-7,1.3],[5.6,DECK+.6,-4,1.25],[0,DECK+8.6,-9,1.9],[-8,DECK+5,-3,1.1],[8.2,DECK+6.4,-3.5,1.15]]){
 const c=cloudPuff(gAlt,cx,cy,cz,cs);c.userData.phase=cx;lwClouds.push(c);}
const plane1=airliner(gAlt,-13,DECK+8.35,-6,.62);
const plane2=airliner(gAlt,13,DECK+3.55,-6,.55,true);
for(let i=0;i<6;i++){const m=add(new THREE.SphereGeometry(.05,6,5),
 new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.8,fog:false}),
 -1.2+i*.48,DECK+4.4+(i%3)*.7,1.1,gAlt,{cast:false});m.userData.ndSkip=true;m.userData.phase=i*1.3;lwSparks.push(m);}
// S6 shoot balloons
const gShoot=grp(60,60);skySet(gShoot);cloudRow(gShoot);
const rig6=chairRig(gShoot,0,.15);
const gun6=gun(rig6,.62,1.42,.5,.85);
cooler(rig6,-.95,.02,.55,.2);
for(const[cx,cy,cz,cs]of[[-6.8,DECK+3,-5,1.5],[6.9,DECK+5.2,-6,1.6],[-5.4,DECK+7.4,-7,1.25],[5.8,DECK+1.2,-4,1.2],[.5,DECK+9,-9,1.8]]){
 const c=cloudPuff(gShoot,cx,cy,cz,cs);c.userData.phase=cx+2;lwClouds.push(c);}
const bursts=[];
for(let i=0;i<5;i++){const bg=new THREE.Group();bg.visible=false;rig6.add(bg);
 for(let k=0;k<6;k++){const a=k*Math.PI/3;strut([0,0,0],[Math.cos(a)*.42,Math.sin(a)*.42,0],.035,lwCream,bg);}
 bursts.push(bg);}
// S7 power lines
const gPower=grp(120,60);streetSet(gPower);
const rig7=chairRig(gPower,0,-.55);
const gun7=gun(gPower,.85,DECK+4.1,.25,.4);
{const car=new THREE.Group();car.position.set(-2.85,DECK,3.35);gPower.add(car);
 add(tbox(2.7,.55,1.3,1),toon({color:'#4a6a9a'}),0,.62,0,car);
 add(tbox(1.45,.55,1.18,1),lwGlass,-.1,1.15,0,car,{cast:false});
 add(tbox(1.55,.1,1.24,1),toon({color:'#4a6a9a'}),-.1,1.47,0,car,{cast:false});
 for(const[wx,wz]of[[-.9,.66],[.9,.66],[-.9,-.66],[.9,-.66]]){
  const w=add(new THREE.CylinderGeometry(.4,.4,.22,16),lwTyre,wx,.4,wz,car);w.rotation.x=Math.PI/2;}}
for(let i=0;i<5;i++){const m=add(new THREE.SphereGeometry(.07,7,6),
 new THREE.MeshBasicMaterial({color:'#ffd84a',transparent:true,opacity:0,fog:false}),
 -.7+i*.35,DECK+6.15,-.95,gPower,{cast:false});m.userData.ndSkip=true;m.userData.phase=i*1.7;m.userData.kind='spark7';lwSparks.push(m);}
// S8 blackout
const gBlack=grp(180,60);
const winMark=lwWinMats.length;streetSet(gBlack,{dusk:true});
const blackWins=lwWinMats.slice(winMark);
const rig8=chairRig(gBlack,0,-.55);
for(const lx of[-4.4,4.4]){add(new THREE.CylinderGeometry(.07,.09,3.6,8),lwDark,lx,DECK+1.8,1.15,gBlack);
 const lampM=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true});
 const lamp=add(new THREE.SphereGeometry(.17,10,8),lampM,lx,DECK+3.68,1.15,gBlack,{cast:false});lamp.userData.ndSkip=true;blackWins.push(lampM);}
for(let i=0;i<6;i++){const m=add(new THREE.SphereGeometry(.08,7,6),
 new THREE.MeshBasicMaterial({color:'#ffe86a',transparent:true,opacity:0,fog:false}),
 -.85+i*.34,DECK+6.15,-.95,gBlack,{cast:false});m.userData.ndSkip=true;m.userData.phase=i*1.9;m.userData.kind='spark8';lwSparks.push(m);}
// S9 arrested
const gArrest=grp(0,120);streetSet(gArrest,{dusk:true});
const rig9=chairRig(gArrest,-1.15,-.55);rig9.position.y=DECK+2.25;
{const pc=new THREE.Group();pc.position.set(2.05,DECK,2.55);pc.scale.setScalar(.88);gArrest.add(pc);
 add(tbox(2.9,.58,1.35,1),lwWhite,0,.64,0,pc);
 add(tbox(2.9,.3,1.37,1),toon({color:'#24304e'}),0,.5,0,pc,{cast:false});
 add(tbox(1.5,.58,1.22,1),lwGlass,-.1,1.18,0,pc,{cast:false});
 add(tbox(1.6,.1,1.28,1),lwWhite,-.1,1.52,0,pc,{cast:false});
 for(const[wx,wz]of[[-.95,.68],[.95,.68],[-.95,-.68],[.95,-.68]]){
  const w=add(new THREE.CylinderGeometry(.41,.41,.22,16),lwTyre,wx,.41,wz,pc);w.rotation.x=Math.PI/2;
  const hub=add(new THREE.CylinderGeometry(.17,.17,.24,12),lwAlu,wx,.41,wz,pc,{cast:false});hub.rotation.x=Math.PI/2;}
 const rl=new THREE.MeshBasicMaterial({color:'#ff3a3a',transparent:true,opacity:.95,fog:false});
 const bl=new THREE.MeshBasicMaterial({color:'#3a6aff',transparent:true,opacity:.25,fog:false});
 const r1=add(tbox(.42,.2,.5,1),rl,-.32,1.68,0,pc,{cast:false});r1.userData.ndSkip=true;
 const b1=add(tbox(.42,.2,.5,1),bl,.14,1.68,0,pc,{cast:false});b1.userData.ndSkip=true;
 lwPolice.push(rl,bl);}
crate(gArrest,-3.3,DECK,1.8,1,.2);barrel(gArrest,4.6,1.7,.9);
// S10 museum
const gMuseum=grp(60,120);
{ground(gMuseum,17,17,texM(P.marble(10),5,5,'#d8cbb2'),0,0,DECK);
 const wallM=texM(P.plaster(8,36),4,2,'#cbb894');
 add(tbox(17,7.4,.35,2),wallM,0,DECK+3.7,-5.4,gMuseum);
 for(const sd of[-1,1])add(tbox(.35,7.4,17,2),wallM,sd*7.2,DECK+3.7,.4,gMuseum);
 add(tbox(17,.3,17,2),lwCream,0,DECK+7.35,.4,gMuseum,{cast:false});
 for(const bx of[-4.5,0,4.5])add(tbox(.34,.4,16,1),lwWoodD,bx,DECK+7.0,.4,gMuseum,{cast:false});
 for(const px of[-5.6,-2.9,2.9,5.6]){add(tbox(.62,7.0,.62,1),lwCream,px,DECK+3.5,-5.0,gMuseum);
  add(tbox(.85,.4,.85,1),lwWoodD,px,DECK+6.85,-5.0,gMuseum,{cast:false});
  add(tbox(.85,.4,.85,1),lwWoodD,px,DECK+.2,-5.0,gMuseum,{cast:false});}
 // tall arched windows back wall
 for(const wx of[-4.2,0,4.2]){add(tbox(1.7,3.6,.1,1),lwWoodD,wx,DECK+4.5,-5.18,gMuseum,{cast:false});
  const win=add(tbox(1.45,3.35,.06,1),lwGlass,wx,DECK+4.5,-5.12,gMuseum,{cast:false});win.userData.ndSkip=true;
  add(tbox(.08,3.35,.05,1),lwWoodD,wx,DECK+4.5,-5.07,gMuseum,{cast:false});}
 // banners
 for(const[bx,col]of[[-6.1,'#b84a32'],[6.1,'#3a6a9a']]){
  const bn=add(tbox(1.05,3.1,.06,1),toon({color:col}),bx,DECK+4.9,-5.05,gMuseum,{cast:false});
  bn.userData.phase=bx;lwClouds.push(bn);
  add(new THREE.SphereGeometry(.3,12,9),lwCream,bx,DECK+5.6,-4.98,gMuseum,{cast:false}).scale.z=.3;}
 // plinth + rope barrier
 add(tbox(3.4,.55,2.6,1),pgMarble,0,DECK+.28,-.7,gMuseum);
 add(tbox(3.7,.14,2.9,1),lwWoodD,0,DECK+.62,-.7,gMuseum,{cast:false});
 for(const[px,pz]of[[-2.3,1.15],[2.3,1.15],[-2.3,-2.5],[2.3,-2.5]]){
  add(new THREE.CylinderGeometry(.05,.05,.95,8),brassMat,px,DECK+.48,pz,gMuseum,{cast:false});
  add(new THREE.SphereGeometry(.09,10,8),brassMat,px,DECK+.99,pz,gMuseum,{cast:false});}
 strut([-2.3,DECK+.92,1.15],[0,DECK+.72,1.3],.03,lwRed,gMuseum);
 strut([0,DECK+.72,1.3],[2.3,DECK+.92,1.15],.03,lwRed,gMuseum);
 // display cases sides
 for(const sd of[-1,1]){add(tbox(1.7,1.0,1.1,1),lwWoodD,sd*4.9,DECK+.5,.6,gMuseum);
  const gl=add(tbox(1.55,1.05,.95,1),pgGlass,sd*4.9,DECK+1.55,.6,gMuseum,{cast:false});gl.userData.ndSkip=true;
  if(sd<0){const rk=add(new THREE.CylinderGeometry(.2,.26,1.0,12),lwWhite,sd*4.9,DECK+1.55,.6,gMuseum,{cast:false});
   add(new THREE.ConeGeometry(.2,.42,12),lwRed,sd*4.9,DECK+2.25,.6,gMuseum,{cast:false});}
  else{const glb=add(new THREE.SphereGeometry(.42,14,11),toon({color:'#5a9ab8'}),sd*4.9,DECK+1.62,.6,gMuseum,{cast:false});
   glb.scale.y=.92;add(tbox(.7,.12,.7,1),lwWood,sd*4.9,DECK+1.08,.6,gMuseum,{cast:false});}}
 // framed pictures
 for(const[px,col]of[[-3.4,'#7ab8d8'],[3.4,'#e8c88a']]){
  add(tbox(1.35,1.7,.09,1),frameGoldMat,px,DECK+3.4,-5.16,gMuseum,{cast:false});
  add(tbox(1.15,1.5,.05,1),toon({color:col}),px,DECK+3.4,-5.1,gMuseum,{cast:false});
  const cl=add(new THREE.SphereGeometry(.34,10,8),lwWhite,px,DECK+3.75,-5.04,gMuseum,{cast:false});cl.scale.set(1.5,.55,.25);}
}
const rig10=chairRig(gMuseum,0,-.7,{n:18,s:.92,clusterY:2.65});rig10.position.y=DECK+.69;
wallSign('LARRY WALTERS',2.2,.55,0,DECK+.92,1.62,gMuseum);
add(tbox(.12,1.0,.12,1),lwWoodD,-1.05,DECK+.5,1.55,gMuseum,{cast:false});
add(tbox(.12,1.0,.12,1),lwWoodD,1.05,DECK+.5,1.55,gMuseum,{cast:false});
const museumPlane=airliner(gMuseum,-3.25,DECK+5.9,-2.6,.5);
strut([-3.25,DECK+7.0,-2.6],[-3.25,DECK+6.2,-2.6],.02,lwDark,gMuseum);
for(let i=0;i<8;i++){const m=add(new THREE.SphereGeometry(.035,6,5),
 new THREE.MeshBasicMaterial({color:'#ffe8c0',transparent:true,opacity:.55,fog:false}),
 -3+i*.85,DECK+2.4+(i%3)*.9,-1+(i%4)*.8,gMuseum,{cast:false});
 m.userData.ndSkip=true;m.userData.phase=i*1.7;lwSparks.push(m);}
const pgGroups={hook:gHook,eyesight:gEye,packed:gPacked,tether:gTether,altitude:gAlt,shoot:gShoot,powerlines:gPower,blackout:gBlack,arrested:gArrest,museum:gMuseum};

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
  for (const bd of lwBirds) {
    bd.position.x = bd.userData.x0 + Math.sin(f * .022 + bd.userData.phase) * 1.7;
    bd.position.y = bd.userData.y0 + Math.sin(f * .09 + bd.userData.phase) * .32;
    bd.children.forEach(w => { if (w.userData.side) w.rotation.z = w.userData.side * (.45 + Math.sin(f * .42 + bd.userData.phase) * .4); });
  }
  for (const c of lwClouds) {
    if (c.userData.x0 !== undefined) c.position.x = c.userData.x0 + Math.sin(f * .018 + (c.userData.phase || 0)) * .8;
    else c.rotation.z = Math.sin(f * .06 + (c.userData.phase || 0)) * .03;
  }
  for (const sm of lwExhaust) {
    const cyc = ((f * 0.014 + (sm.userData.phase || 0)) % 1 + 1) % 1;
    sm.children.forEach(c => c.material.opacity = .38 * (1 - cyc * .6));
    sm.scale.setScalar(sm.userData.baseScale * (0.8 + cyc * 0.7));
    sm.position.y += 0; // base pos fixed; scale cycle gives motion
  }
  // rig bob/rise — formulas mirror story.js rigY
  const rigY = (id) => {
    if (id === 'tether') return DECK + .15 + smooth01((u - .18) / .82) * 3.1;
    if (id === 'altitude') return DECK + 2.6 + Math.sin(f * .07) * .14;
    if (id === 'shoot') return DECK + 2.7 - u * .55 + Math.sin(f * .07) * .12;
    if (id === 'powerlines') return DECK + 3.4 - smooth01(u) * 1.15 + Math.sin(f * .09) * .06;
    if (id === 'blackout') return DECK + 2.25 + Math.sin(f * .06) * .05;
    return DECK;
  };
  const rigs = { hook: rig1, packed: rig3, tether: rig4, altitude: rig5, shoot: rig6, powerlines: rig7, blackout: rig8 };
  for (const [id, rig] of Object.entries(rigs)) {
    if (S.id !== id) continue;
    rig.position.y = rigY(id);
    rig.rotation.z = Math.sin(f * .055) * .022;
    rig.rotation.x = Math.cos(f * .047) * .014;
    const cl = rig.userData.cluster;
    cl.rotation.z = Math.sin(f * .07 + 1) * .035;
    cl.rotation.x = Math.cos(f * .06) * .025;
    cl.position.y = (id === 'museum' ? 2.65 : 3.1) + Math.sin(f * .09) * .05;
    rig.userData.balloons.forEach((b, i) => {
      if (id === 'shoot' && [3, 11, 19, 27, 35].includes(i)) return; // pops handled below
      const s = 1 + Math.sin(f * .11 + i * 1.7) * .018;
      b.scale.setScalar(s);
    });
  }
  if (S.id === 'museum') {
    rig10.rotation.z = Math.sin(f * .05) * .012;
    rig10.userData.cluster.rotation.z = Math.sin(f * .06 + 1) * .03;
    museumPlane.position.y = DECK + 5.9 + Math.sin(f * .07) * .09;
    museumPlane.rotation.z = Math.sin(f * .05) * .04;
  }
  if (S.id === 'eyesight') planeEye.position.x = -9 + u * 18;
  if (S.id === 'altitude') {
    plane1.position.x = -13 + smooth01(u) * 24;
    plane1.position.y = DECK + 8.35 + Math.sin(f * .05) * .12;
    plane2.position.x = 13 - smooth01(clamp01((u - .18) / .82)) * 22;
    plane2.position.y = DECK + 3.55 + Math.cos(f * .045) * .1;
  }
  if (S.id === 'tether') {
    const broke = u > .2;
    ropeFull.visible = !broke; ropeA.visible = broke; ropeB.visible = broke;
    if (broke) {
      ropeA.rotation.z = Math.sin(f * .16) * .3 - .4;
      ropeB.rotation.z = Math.cos(f * .14) * .35 + .3;
    }
  }
  if (S.id === 'shoot') {
    const popIdx = [3, 11, 19, 27, 35], popU = [.16, .34, .52, .7, .86];
    popIdx.forEach((bi, k) => {
      const b = rig6.userData.balloons[bi], burst = bursts[k];
      const popped = u >= popU[k];
      b.visible = !popped;
      if (!popped) b.scale.setScalar(1 + Math.sin(f * .11 + bi * 1.7) * .018);
      const bt = (u - popU[k]) / .09;
      burst.visible = bt >= 0 && bt < 1;
      if (burst.visible) {
        burst.position.copy(b.position).y += 3.1;
        burst.scale.setScalar(.6 + bt * 1.5);
        burst.rotation.z = bt * 1.2;
      }
    });
    gun6.rotation.z = .85 + Math.sin(f * .5) * .03 - (popU.some(p => Math.abs(u - p) < .025) ? .14 : 0);
  }
  if (S.id === 'powerlines') {
    const t = clamp01((u - .22) / .5), e = t * t;
    gun7.position.set(.85 + e * .9, DECK + 4.1 - e * 3.85, .25 + e * .8);
    gun7.rotation.z = .4 + e * 5.2;
    if (t >= 1) gun7.rotation.z = .12;
  }
  // sparks / frost motes / museum dust
  for (const m of lwSparks) {
    if (m.userData.kind === 'spark7') m.material.opacity = u > .72 ? (Math.sin(f * .9 + m.userData.phase) > .2 ? .95 : .1) : 0;
    else if (m.userData.kind === 'spark8') m.material.opacity = u < .45 ? (Math.sin(f * 1.1 + m.userData.phase) > 0 ? .95 : .08) : 0;
    else m.material.opacity = .45 + Math.sin(f * .23 + m.userData.phase) * .3;
    m.position.y += Math.sin(f * .3 + m.userData.phase) * .0012;
  }
  if (S.id === 'blackout') {
    // windows + street lamps flicker then die
    const die = clamp01((u - .12) / .4);
    const flick = u < .55 && Math.sin(f * 1.7) > .55 ? .35 : 0;
    const k = Math.max(0, 1 - die - flick * (1 - die));
    for (const wm of blackWins) wm.color.setRGB(.16 + .84 * k, .18 + .67 * k, .24 + .26 * k);
  }
  if (S.id === 'arrested' && lwPolice.length === 2) {
    const ph = Math.sin(f * .55) > 0;
    lwPolice[0].opacity = ph ? .98 : .22;
    lwPolice[1].opacity = ph ? .22 : .98;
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


