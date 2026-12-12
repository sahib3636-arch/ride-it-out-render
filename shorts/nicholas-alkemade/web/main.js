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






// ---- Nicholas Alkemade world ----
// RAF Lancaster rear gunner, March 1944. 10 shots, 80-word VO. Stations 60-grid:
// fall(0,0) lancaster(60,0) turret(120,0) jump(180,0) wake(0,60) firs(60,60)
// crew(120,60) knee(180,60) interrogate(0,120) certificate(60,120).
// Diegetic text: "18,000 ft" (S1) "1944" (S2) only.
const naSnow=texM(P.snowGround(71),22,22,'#eef2f8'),naSnowD=texM(P.snowGround(72),22,22,'#d8e2ee'),
naPlank=texM(P.planks(1),2,2,'#9a7a52'),naPlankD=texM(P.planks(1),2,2,'#6e5236'),
naWall=texM(P.plaster(8,34),3,2,'#d8c8a8'),naWall2=texM(P.plaster(18,30),3,2,'#c4b294'),
naMetal=toon({color:'#6a7a6e'}),naMetalD=toon({color:'#4c5a50'}),naCamo=toon({color:'#4a5240'}),
naCamo2=toon({color:'#5a5a44'}),naDark=toon({color:'#23262c'}),naIron=toon({color:'#4a4a4e'}),
naGlass=new THREE.MeshBasicMaterial({color:'#a8c8dc',transparent:true,opacity:.45,fog:true,depthWrite:false,side:THREE.DoubleSide}),
naWinWarm=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
naCream=toon({color:'#f0e6cc'}),naWhite=toon({color:'#f6f2e6'}),naRed=toon({color:'#b8282b'}),
naOlive=toon({color:'#6a6e4e'}),naChar=toon({color:'#1e1a16'}),naTrunk=toon({color:'#4a3828'}),
naFir=toon({color:'#2e4e34'}),naFir2=toon({color:'#3a5f3e'}),naFirD=toon({color:'#243e2a'}),
naHillS=toon({color:'#c8d4e2'}),naHillF=toon({color:'#5a6e62'}),
naCloud=new THREE.MeshBasicMaterial({color:'#8fa2c0',transparent:true,opacity:.92,fog:true}),
naCloudD=new THREE.MeshBasicMaterial({color:'#5c6e8e',transparent:true,opacity:.95,fog:true}),
naStar=new THREE.MeshBasicMaterial({color:'#f4f6ff',fog:false}),
naMoon=new THREE.MeshBasicMaterial({color:'#f2ecd8',fog:false}),
naTracer=new THREE.MeshBasicMaterial({color:'#ffb040',transparent:true,opacity:.9,fog:false,depthWrite:false}),
naBeam=new THREE.MeshBasicMaterial({color:'#cfe0f4',transparent:true,opacity:.055,fog:false,depthWrite:false,side:THREE.DoubleSide}),
naWind=new THREE.MeshBasicMaterial({color:'#dce8f8',transparent:true,opacity:.34,fog:false,depthWrite:false}),
naSnowFlake=new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.95,fog:true,depthWrite:false}),
naDyn={flames:{},smoke:{},props:[],clouds:[],snow:{},wind:{},tracers:[],planes:{},signs:{},beams:[],lampGlow:null};
const naStars=(p,seed=1,n=70)=>{
 for(let i=0;i<n;i++){const x=Math.sin(i*12.9898+seed*7)*13,y=DECK+4.5+((i*37+seed*11)%70)/7,z=-16-((i*13)%10);
  const s=add(new THREE.SphereGeometry(0.045+(i%3)*0.025,6,5),naStar,x,y,z,p,{cast:false});
  s.userData.ndSkip=true;s.receiveShadow=false;}};
const naMoonDisc=(p,x,y,z,r=1.15)=>{
 const glow=add(new THREE.CircleGeometry(r*1.7,24),new THREE.MeshBasicMaterial({color:'#d8e0f0',transparent:true,opacity:.28,fog:false,depthWrite:false}),x,y,z-0.2,p,{cast:false});
 glow.userData.ndSkip=true;
 const m=add(new THREE.CircleGeometry(r,28),naMoon,x,y,z,p,{cast:false});m.userData.ndSkip=true;
 for(const[cx,cy,cr]of[[-.35,.25,.22],[.3,-.15,.16],[.05,.45,.12]]){
  const c=add(new THREE.CircleGeometry(cr*r,14),new THREE.MeshBasicMaterial({color:'#d8d0ba',fog:false}),x+cx*r,y+cy*r,z+0.02,p,{cast:false});c.userData.ndSkip=true;}
 return m;};
const naCloudSea=(p,seed=1,y=DECK-0.9)=>{
 ground(p,90,60,naCloudD,0,-16,y-0.25);
 for(let i=0;i<22;i++){const x=-13+(i%8)*3.7+Math.sin(i*7+seed)*1.1,z=-4-Math.floor(i/8)*4.5-Math.abs(Math.cos(i*5+seed))*2;
  const c=add(new THREE.SphereGeometry(1.7+(i%3)*0.55,12,9),i%2?naCloud:naCloudD,x,y+((i*29)%10)/22,z,p,{cast:false});
  c.scale.y=0.3;c.userData.ndSkip=true;c.userData.baseX=x;c.userData.ph=i*1.31;naDyn.clouds.push(c);}
}
const naCloudHorizon=(p,y)=>{
 for(let i=0;i<10;i++){const x=-14+i*3.0+Math.sin(i*5.1)*0.9;
  const c=add(new THREE.SphereGeometry(2.4+(i%3)*0.7,12,9),i%2?naCloudD:naCloud,x,y+0.28,-13-(i%2)*2.5,p,{cast:false});
  c.scale.y=0.34;c.userData.ndSkip=true;c.userData.baseX=x;c.userData.ph=i*2.39;naDyn.clouds.push(c);}};
const naCloudFg=(p,y)=>{
 for(let i=0;i<9;i++){const x=-9+i*2.3+Math.sin(i*6.3)*0.8,z=2.2-(i%3)*1.1;
  const c=add(new THREE.SphereGeometry(1.9+(i%3)*0.6,12,9),i%2?naCloud:naCloudD,x,y-0.55,z,p,{cast:false});
  c.scale.y=0.3;c.userData.ndSkip=true;c.userData.baseX=x;c.userData.ph=i*1.73;naDyn.clouds.push(c);}};
const naWindStreaks=(p,id,n=14)=>{
 const list=[];
 for(let i=0;i<n;i++){const x=-4.6+(i%7)*1.5+Math.sin(i*9)*0.4,z=-1.5+(i%3)*1.3;
  const w=add(tbox(0.03,0.8+(i%3)*0.3,0.03,1),naWind,x,DECK+4.6,z,p,{cast:false});
  w.userData={x0:x,z0:z,ph:(i*0.173)%1,sp:0.55+(i%4)*0.13};w.userData.ndSkip=true;list.push(w);}
 naDyn.wind[id]=list;};
// Lancaster, side view, nose left (-x), tail right (+x). Length ~11*s.
const naLancaster=(p,x,y,z,s=0.68,fighter=false)=>{
 const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const bodyMat=fighter?toon({color:'#4c5058'}):naCamo;
 const fus=add(new THREE.CylinderGeometry(fighter?0.72:1.02,fighter?0.5:0.78,fighter?7.2:10.6,16),bodyMat,0,0,0,g);
 fus.rotation.z=Math.PI/2;
 const nose=add(new THREE.SphereGeometry(fighter?0.72:1.0,16,12),bodyMat,fighter?-3.6:-5.3,0,0,g);nose.scale.x=1.25;
 if(!fighter){const gl=add(new THREE.SphereGeometry(0.82,14,10),naGlass,-5.55,-0.18,0.35,g,{cast:false});gl.scale.set(1.1,0.85,0.8);gl.userData.ndSkip=true;}
 const cock=add(tbox(fighter?1.7:2.0,0.62,0.95,1),naGlass,fighter?-1.1:-3.5,fighter?0.72:0.95,0,g,{cast:false});cock.userData.ndSkip=true;
 add(tbox(fighter?1.9:2.2,0.16,1.05,1),naMetalD,fighter?-1.1:-3.5,(fighter?0.72:0.95)+0.38,0,g,{cast:false});
 // wing sweeping toward +z (camera) and back, slight dihedral
 const wing=add(tbox(fighter?1.7:2.2,0.18,fighter?6.4:8.2,1),fighter?bodyMat:naCamo2,fighter?-0.4:-0.9,-0.25,0,g);
 wing.rotation.x=0.1;
 // engines + spinning props on the near wing
 const engZ=fighter?[0]:[1.55,2.95];
 for(const ez of engZ){
  const nac=add(new THREE.CylinderGeometry(0.46,0.4,2.3,12),naMetalD,(fighter?-0.4:-0.9)-0.7,-0.32,ez,g);
  nac.rotation.z=Math.PI/2;
  const prop=new THREE.Group();prop.position.set((fighter?-0.4:-0.9)-1.95,-0.32,ez);g.add(prop);
  for(let i=0;i<3;i++){const bl=add(tbox(0.07,2.05,0.24,1),naDark,0,0,0,prop,{cast:false});bl.rotation.x=i*Math.PI/3;}
  const disc=add(new THREE.CircleGeometry(1.08,24),new THREE.MeshBasicMaterial({color:'#c8d4e4',transparent:true,opacity:.16,fog:true,depthWrite:false,side:THREE.DoubleSide}),0,0,0,prop,{cast:false});
  disc.rotation.y=Math.PI/2;disc.userData.ndSkip=true;
  add(new THREE.SphereGeometry(0.2,10,8),naIron,0,0,0,prop,{cast:false});
  naDyn.props.push(prop);}
 if(!fighter)for(const ez of[-1.55,-2.95]){
  const nac=add(new THREE.CylinderGeometry(0.46,0.4,2.3,12),naMetalD,-1.6,-0.32,ez,g);nac.rotation.z=Math.PI/2;}
 // tail fin + tailplane + rear turret with twin guns
 const fin=add(tbox(1.7,2.3,0.18,1),bodyMat,fighter?3.3:4.9,1.25,0,g);fin.rotation.z=-0.32;
 add(tbox(1.5,0.16,fighter?3.2:4.4,1),bodyMat,fighter?3.4:5.0,0.35,0,g,{cast:false});
 if(!fighter){
  const tur=add(new THREE.SphereGeometry(0.78,16,12),naGlass,5.75,0.12,0.15,g,{cast:false});tur.userData.ndSkip=true;
  const ring=add(new THREE.TorusGeometry(0.78,0.07,8,22),naMetalD,5.55,0.12,0.15,g,{cast:false});ring.rotation.y=Math.PI/2;
  for(const gy of[-0.18,0.42])strut([5.9,gy,0.3],[7.5,gy+0.12,0.42],0.055,naDark,g);
  // roundel + windows + bomb-bay doors on the near side
  for(const[rr,cc]of[[0.55,'#2a4a8a'],[0.37,'#e8e4d8'],[0.19,'#b8282b']]){
   const c=add(new THREE.CircleGeometry(rr,22),new THREE.MeshBasicMaterial({color:cc,fog:true}),2.05,0.05,0.9,g,{cast:false});c.userData.ndSkip=true;}
  for(let i=0;i<6;i++){const w=add(new THREE.CircleGeometry(0.14,12),naWinWarm,-2.9+i*0.78,0.48,0.95,g,{cast:false});w.userData.ndSkip=true;}
  add(tbox(3.4,0.5,0.08,1),naMetalD,-0.6,-0.78,0.72,g,{cast:false}).rotation.x=0.5;
  // exhaust stubs + aerial mast + wire
  for(const ez of engZ)strut([-1.9,-0.62,ez+0.3],[-0.9,-0.78,ez+0.42],0.09,naIron,g);
  strut([-2.9,1.25,0],[-2.9,2.15,0],0.045,naDark,g);
  strut([-2.9,2.12,0],[4.6,2.2,0],0.02,naDark,g);
 }
 return g;};
const naFirTree=(p,x,z,s=1,broken=false)=>{
 const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(0.13*s,0.24*s,(broken?3.4:5.6)*s,8),naTrunk,0,(broken?1.7:2.8)*s,0,g);
 const crown=new THREE.Group();crown.position.set(0,(broken?2.2:2.4)*s,0);g.add(crown);
 const tiers=broken?3:4;
 for(let i=0;i<tiers;i++){const r=(1.55-i*0.34)*s,yy=i*1.05*s;
  add(new THREE.ConeGeometry(r,1.7*s,10),i%2?naFir2:naFir,0,yy+0.8*s,0,crown,{cast:false});
  const cap=add(new THREE.ConeGeometry(r*0.72,0.55*s,10),naWhite,0,yy+1.28*s,0,crown,{cast:false});cap.scale.y=0.55;}
 if(broken){
  // snapped top leaning, broken branches hanging at angles
  const top=add(new THREE.CylinderGeometry(0.07*s,0.13*s,2.0*s,7),naTrunk,0.75*s,4.15*s,0,g);
  top.rotation.z=0.85;
  const tc=add(new THREE.ConeGeometry(0.85*s,1.9*s,9),naFirD,1.65*s,4.5*s,0,g,{cast:false});tc.rotation.z=0.85;
  for(const[bx,by,rz]of[[-1.15,3.3,1.15],[1.2,2.7,-1.3],[-1.3,2.15,0.95],[1.05,3.85,-0.8]]){
   const br=add(new THREE.CylinderGeometry(0.05*s,0.09*s,1.7*s,6),naTrunk,bx*s,by*s,0.25,g,{cast:false});
   br.rotation.z=rz;
   const nd=add(new THREE.ConeGeometry(0.5*s,1.15*s,8),naFir2,(bx+Math.sign(bx)*0.75)*s,(by-0.55)*s,0.25,g,{cast:false});
   nd.rotation.z=rz*0.8;}
 }
 bareTrees.push(crown);return g;};
const naSnowScene=(p,seed=1)=>{
 ground(p,95,70,naSnowD,0,-15,DECK-0.05);
 ground(p,34,24,naSnow,0,-3,DECK);
 hill(p,-19,-34,24,11,naHillS);hill(p,19,-38,28,13,naHillS);hill(p,0,-48,36,15,naHillF);
 for(const[x,z,s]of[[-11,-13,1.5],[-6.5,-14.5,1.7],[0,-15.5,1.6],[6.5,-14.5,1.75],[11,-13,1.5],[-14.5,-7,1.3],[14.5,-7,1.35]])
  naFirTree(p,x,z,s);
 for(const[x,z,s]of[[-8.2,-6,1.12],[8.4,-6.5,1.18],[-11.5,-2.5,0.98],[12,-2,1.02]])
  naFirTree(p,x,z,s);
 // snow drifts + rocks + fallen branches
 for(let i=0;i<12;i++){const x=Math.sin(i*11.3+seed*3)*10.5,z=1.6-Math.abs(Math.cos(i*6.1+seed))*8;
  if(Math.abs(x)<3.2&&z>-3.5)continue;
  const d=add(new THREE.SphereGeometry(0.9+(i%3)*0.4,11,8),naWhite,x,DECK+0.08,z,p,{cast:false});d.scale.y=0.34;}
 for(let i=0;i<6;i++)rock(p,Math.sin(i*8.4+seed)*9,DECK+0.16,-2-i*1.3,0.3+(i%3)*0.13,naSnowD);
 for(let i=0;i<7;i++){const bx=Math.sin(i*9.7+seed)*8.5,bz=-1-Math.abs(Math.cos(i*4.9+seed))*5.5;
  if(Math.abs(bx)<2.8&&bz>-3)continue;
  strut([bx,DECK+0.14,bz],[bx+1.1,DECK+0.3,bz+0.4],0.055,naTrunk,p);
  const nd=add(new THREE.ConeGeometry(0.34,0.95,7),naFir2,bx+1.25,DECK+0.3,bz+0.45,p,{cast:false});nd.rotation.z=1.25;}
 return p;};
const naSnowfall=(p,id,n=42)=>{
 const list=[];
 for(let i=0;i<n;i++){const x=-7+((i*37)%140)/10,z=-5+((i*23)%80)/10;
  const fl=add(new THREE.SphereGeometry(0.028+(i%3)*0.012,6,5),naSnowFlake,x,DECK+3,z,p,{cast:false});
  fl.userData={x0:x,z0:z,ph:(i*0.618)%1,sp:0.1+(i%4)*0.028};fl.userData.ndSkip=true;fl.receiveShadow=false;list.push(fl);}
 naDyn.snow[id]=list;};
const naParachutePack=(p,x,y,z,s=1,charred=false)=>{
 const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const pack=add(new THREE.SphereGeometry(0.52,13,10),charred?naChar:naOlive,0,0.3,0,g);
 pack.scale.set(1.15,0.72,0.85);
 add(tbox(1.05,0.14,0.72,1),charred?naChar:toon({color:'#7a7e5c'}),0,0.62,0,g,{cast:false});
 for(const sx of[-0.3,0.3])add(tbox(0.13,0.78,0.9,1),charred?toon({color:'#2e2822'}):naTrunk,sx,0.34,0,g,{cast:false});
 add(tbox(0.3,0.2,0.08,1),naIron,0,0.42,0.46,g,{cast:false}); // buckle / ripcord housing
 if(!charred)strut([-0.5,0.55,0.3],[-0.78,0.82,0.4],0.03,naCream,g);
 if(!charred)strut([0.5,0.55,-0.2],[0.76,0.8,-0.3],0.03,naCream,g);
 if(charred)for(let i=0;i<5;i++){const e=add(new THREE.SphereGeometry(0.09,7,6),toon({color:'#3a332c'}),Math.sin(i*7)*0.42,0.62+(i%2)*0.1,Math.cos(i*5)*0.3,g,{cast:false});e.scale.y=0.5;}
 return g;};

// S1 — fall hook: tumbling airman, starry sky, moon, cloud sea, burning bomber far above
const gFall=grp(0,0);
{naStars(gFall,11,80);naMoonDisc(gFall,4.6,DECK+8.6,-20,1.25);
 naCloudSea(gFall,11,DECK-0.15);naCloudFg(gFall,DECK-0.15);naCloudHorizon(gFall,DECK-0.15);
 const far=naLancaster(gFall,-2.4,DECK+8.15,-13,0.4);far.rotation.z=0.14;
 naDyn.planes.far=far;
 naDyn.flames.fall=makeFlames(gFall,[[-3.3,DECK+8.0,-12.6,0.85],[-1.8,DECK+7.9,-12.8,0.65]]);
 naDyn.smoke.fall=makeSmoke(gFall,[[-2.2,DECK+9.3,-13,1.9],[-1.2,DECK+10.4,-13.5,2.4]]);
 naWindStreaks(gFall,'fall',16);
 naDyn.signs.fall=billboard(skyTitle('18,000 ft'),5.6,1.4,-3.1,DECK+6.15,-15);}
// S2 — night fighter sets the Lancaster ablaze: tracers, searchlights, town lights below
const gLanc=grp(60,0);
{naStars(gLanc,22,75);naMoonDisc(gLanc,-5.2,DECK+9.0,-21,1.1);
 naCloudSea(gLanc,22,DECK-0.85);naCloudFg(gLanc,DECK-0.85);naCloudHorizon(gLanc,DECK-0.85);
 // town lights far below through the cloud gaps
 for(let i=0;i<26;i++){const x=-11+((i*41)%220)/10,z=-9-((i*17)%60)/10;
  const tl=add(new THREE.SphereGeometry(0.07,6,5),naWinWarm,x,DECK-0.95,z,gLanc,{cast:false});tl.userData.ndSkip=true;}
 const lanc=naLancaster(gLanc,-0.18,DECK+3.15,-2.2,0.54);lanc.rotation.z=-0.05;
 naDyn.planes.lanc=lanc;
 const fight=naLancaster(gLanc,2.95,DECK+5.6,-5.0,0.42,true);fight.rotation.z=0.1;fight.rotation.y=0.35;
 naDyn.planes.fight=fight;
 // tracer streams from fighter toward the Lancaster wing
 for(let i=0;i<7;i++){
  const t=strut([2.05-i*0.1,DECK+5.3-i*0.27,-4.2+i*0.14],[-0.6-i*0.3,DECK+3.6-i*0.2,-2.4+i*0.1],0.035,naTracer.clone(),gLanc);
  t.userData.ndSkip=true;t.userData.ph=i*0.9;naDyn.tracers.push(t);}
 naDyn.flames.lancaster=makeFlames(gLanc,[[-1.95,DECK+2.8,-0.7,0.95],[-0.8,DECK+2.7,-0.35,0.8],[0.75,DECK+3.05,-1.9,0.7],[2.2,DECK+3.35,-2.1,0.55]]);
 naDyn.smoke.lancaster=makeSmoke(gLanc,[[0.2,DECK+4.9,-2.4,2.1],[1.7,DECK+6.1,-2.8,2.6],[3.2,DECK+7.2,-3.2,3.0]]);
 // searchlight beams sweeping up from below
 for(const[bx,tilt]of[[-4.5,0.42],[3.8,-0.36]]){
  const beam=add(new THREE.ConeGeometry(1.0,15,18,1,true),naBeam,bx,DECK+4.6,-11,gLanc,{cast:false});
  beam.rotation.z=tilt;beam.userData={baseTilt:tilt,ph:bx};beam.userData.ndSkip=true;beam.receiveShadow=false;
  naDyn.beams.push(beam);}
 naWindStreaks(gLanc,'lancaster',10);
 naDyn.signs.lancaster=billboard(skyTitle('1944'),4.2,1.05,63.5,DECK+8.7,-15);}
// S3 — fuselage interior: turret, burning parachute behind it, ribs, ammo, bottles
const gTurret=grp(120,0);
{ // complete interior: floor, back wall, side walls, ceiling, fuselage ribs
 ground(gTurret,11.5,10,texM(P.stone(4),9,7,'#626e62'),0,-0.5,DECK);
 for(let i=0;i<7;i++)add(tbox(11.5,0.05,0.14,1),naIron,0,DECK+0.03,-4+i*1.25,gTurret,{cast:false});
 add(tbox(11.5,6.4,0.35,2),naMetal,0,DECK+3.2,-4.1,gTurret); // back wall
 add(tbox(0.35,6.4,9.5,2),naMetalD,-5.2,DECK+3.2,-0.2,gTurret);
 add(tbox(0.35,6.4,9.5,2),naMetalD,5.2,DECK+3.2,-0.2,gTurret);
 add(tbox(11.5,0.35,9.5,2),naMetalD,0,DECK+6.35,-0.2,gTurret); // ceiling
 for(let i=0;i<5;i++){ // fuselage ring ribs
  const rib=add(new THREE.TorusGeometry(4.95,0.1,8,30,Math.PI),naIron,0,DECK+0.55,-3.4+i*1.8,gTurret,{cast:false});}
 for(const sx of[-4.6,-2.3,0,2.3,4.6])strut([sx,DECK+5.9,-4],[sx,DECK+5.9,3.6],0.055,naIron,gTurret); // stringers
 // portholes with firelit / night glass
 for(const[px,py,warm]of[[-3.7,4.6,1],[-1.6,5.0,0],[0.6,5.0,1],[4.1,4.7,0]]){
  const ring=add(new THREE.TorusGeometry(0.42,0.07,8,20),naIron,px,DECK+py,-3.9,gTurret,{cast:false});
  const gl=add(new THREE.CircleGeometry(0.4,20),warm?naWinWarm:new THREE.MeshBasicMaterial({color:'#2c3e5e',fog:true}),px,DECK+py,-3.91,gTurret,{cast:false});
  gl.userData.ndSkip=true;}
 // rear turret (right): dome, frame, seat, twin guns, ammo feed
 const tur=new THREE.Group();tur.position.set(2.5,DECK,-1.7);gTurret.add(tur);
 add(new THREE.CylinderGeometry(1.05,1.2,1.5,16),naMetalD,0,0.75,0,tur);
 const dome=add(new THREE.SphereGeometry(1.12,18,13),naGlass,0,1.95,0,tur,{cast:false});dome.userData.ndSkip=true;
 for(let i=0;i<4;i++){const fr=add(new THREE.TorusGeometry(1.12,0.05,6,24,Math.PI),naIron,0,1.95,0,tur,{cast:false});fr.rotation.y=i*Math.PI/4;}
 const hring=add(new THREE.TorusGeometry(1.12,0.06,8,26),naIron,0,1.95,0,tur,{cast:false});hring.rotation.x=Math.PI/2;
 add(tbox(0.85,0.16,0.8,1),naOlive,0,1.35,-0.15,tur,{cast:false}); // seat
 add(tbox(0.85,1.0,0.14,1),naOlive,0,1.9,-0.55,tur,{cast:false});
 for(const gx of[-0.32,0.32]){strut([gx,2.25,0.4],[gx,2.5,2.6],0.06,naDark,tur);
  add(tbox(0.34,0.42,0.9,1),naMetalD,gx,2.1,0.15,tur,{cast:false});}
 // the parachute, stowed behind the turret, alight on its shelf
 add(tbox(2.3,0.16,1.5,1),naPlankD,0.72,DECK+1.02,-2.75,gTurret);
 for(const[lx,lz]of[[-0.25,-3.35],[1.7,-3.35],[-0.25,-2.15],[1.7,-2.15]])
  add(tbox(0.13,1.02,0.13,1),naIron,lx,DECK+0.51,lz,gTurret,{cast:false});
 naParachutePack(gTurret,0.72,DECK+1.1,-2.75,1.18,false);
 naDyn.flames.turret=makeFlames(gTurret,[[0.72,DECK+1.72,-2.7,0.95],[0.2,DECK+1.58,-2.45,0.65],[1.3,DECK+1.62,-2.95,0.7],[-3.9,DECK+0.25,-3.3,0.75]]);
 naDyn.smoke.turret=makeSmoke(gTurret,[[0.8,DECK+3.8,-2.8,1.9],[-0.2,DECK+5.0,-3.0,2.4],[-3.8,DECK+2.3,-3.4,1.7]]);
 // wall equipment: chart, first-aid box, fire axe, harness, pipes
 const chart=add(new THREE.PlaneGeometry(1.5,1.1),new THREE.MeshBasicMaterial({map:P.tex(P.mapGround(65)),color:'#c2cdb2',fog:true}),-1.85,DECK+4.35,-3.9,gTurret,{cast:false});
 chart.userData.ndSkip=true;
 add(tbox(1.66,1.26,0.07,1),naIron,-1.85,DECK+4.35,-3.96,gTurret,{cast:false});
 add(tbox(0.85,0.85,0.22,1),naWhite,-3.15,DECK+3.35,-3.85,gTurret,{cast:false});
 add(tbox(0.48,0.15,0.06,1),naRed,-3.15,DECK+3.35,-3.71,gTurret,{cast:false});
 add(tbox(0.15,0.48,0.06,1),naRed,-3.15,DECK+3.35,-3.71,gTurret,{cast:false});
 strut([-1.15,DECK+2.55,-3.85],[-0.95,DECK+3.85,-3.85],0.05,naPlankD,gTurret);
 add(tbox(0.5,0.34,0.1,1),naRed,-0.9,DECK+3.95,-3.85,gTurret,{cast:false}).rotation.z=0.5;
 for(const hx of[-4.7,4.7]){strut([hx,DECK+5.5,-3.85],[hx,DECK+3.4,-3.85],0.07,naIron,gTurret);
  add(new THREE.TorusGeometry(0.22,0.05,7,16),naIron,hx,DECK+3.25,-3.8,gTurret,{cast:false});}
 strut([-5.0,DECK+5.85,-3.85],[5.0,DECK+5.85,-3.85],0.09,naIron,gTurret);
 // spare packs, ammo boxes + belt, oxygen bottles, extinguisher, cables, crates
 naParachutePack(gTurret,-3.3,DECK+0.05,-2.9,1.05,false);
 naParachutePack(gTurret,-2.15,DECK+0.05,-3.25,0.95,false);
 for(let i=0;i<4;i++)add(tbox(0.95,0.5,0.62,1),naOlive,4.35,DECK+0.25+(i>1?0.52:0),-3.1+(i%2)*0.85,gTurret,{cast:false});
 for(let i=0;i<9;i++){const bx=2.35+Math.sin(i*0.7)*0.35,by=DECK+0.35+i*0.19;
  add(tbox(0.3,0.13,0.2,1),i%2?naIron:toon({color:'#b08a4a'}),bx,by,-1.15,gTurret,{cast:false}).rotation.z=Math.cos(i*0.7)*0.5;}
 for(let i=0;i<3;i++){const bot=add(new THREE.CylinderGeometry(0.24,0.24,1.5,12),toon({color:'#3a6a4a'}),-4.55+i*0.58,DECK+0.78,-3.55,gTurret);
  add(new THREE.SphereGeometry(0.16,10,8),naIron,-4.55+i*0.58,DECK+1.6,-3.55,gTurret,{cast:false});}
 const ext=add(new THREE.CylinderGeometry(0.2,0.2,0.85,12),naRed,-3.85,DECK+0.45,0.9,gTurret);
 add(new THREE.CylinderGeometry(0.07,0.1,0.3,8),naIron,-3.85,DECK+1.0,0.9,gTurret,{cast:false});
 strut([-4.9,DECK+5.6,-3.8],[4.9,DECK+5.2,-3.8],0.04,naDark,gTurret);
 strut([-4.9,DECK+5.2,1.5],[-1,DECK+5.75,-3.8],0.035,naDark,gTurret);
 crate(gTurret,-4.3,DECK,-0.9,1.05,0.3);crate(gTurret,4.55,DECK,0.7,0.95,-0.25);
 barrel(gTurret,-4.5,1.9,0.9);
 // fire glow wash on the back wall
 const glow=add(new THREE.PlaneGeometry(5.6,3.8),wallGlowMat,0.7,DECK+2.9,-3.86,gTurret,{cast:false});
 glow.userData.ndSkip=true;naDyn.lampGlow=glow;}
// S4 — jump: tail section, open turret, airman falling away into the night
const gJump=grp(180,0);
{naStars(gJump,44,80);naMoonDisc(gJump,-5.4,DECK+8.8,-21,1.15);
 naCloudSea(gJump,44,DECK-0.95);naCloudFg(gJump,DECK-0.95);naCloudHorizon(gJump,DECK-0.95);
 const tail=naLancaster(gJump,-1.35,DECK+4.35,-2.6,0.64);tail.rotation.z=-0.09;
 naDyn.planes.tail=tail;
 naDyn.flames.jump=makeFlames(gJump,[[-3.6,DECK+4.05,-1.3,1.0],[-1.9,DECK+3.9,-1.0,0.85],[-0.2,DECK+4.3,-2.2,0.72],[1.25,DECK+4.6,-2.4,0.58]]);
 naDyn.smoke.jump=makeSmoke(gJump,[[-2.2,DECK+6.1,-2.6,2.4],[-0.4,DECK+7.4,-3.0,2.9],[1.3,DECK+8.3,-3.4,3.2]]);
 naWindStreaks(gJump,'jump',14);}
// S5 — wake in deep snow among firs at dawn
const gWake=grp(0,60);
{naSnowScene(gWake,55);naSnowfall(gWake,'wake',40);
 naFirTree(gWake,-4.3,-3.6,1.28);naFirTree(gWake,4.6,-4.1,1.34);naFirTree(gWake,-6.2,-1.2,1.0);
 // body hollow: crater ring of thrown-up snow + broken branches around him
 const ring=add(new THREE.TorusGeometry(1.42,0.25,10,24),naWhite,-0.35,DECK+0.13,0.45,gWake,{cast:false});
 ring.rotation.x=Math.PI/2;ring.scale.y=1;ring.scale.z=0.55;
 const hollow=add(new THREE.CylinderGeometry(1.35,1.5,0.22,20),naSnowD,-0.35,DECK+0.1,0.45,gWake,{cast:false});
 for(let i=0;i<8;i++){const a=i*Math.PI/4+0.4;
  strut([-0.35+Math.cos(a)*1.15,DECK+0.22,0.45+Math.sin(a)*0.95],
        [-0.35+Math.cos(a)*2.0,DECK+0.42,0.45+Math.sin(a)*1.6],0.05,naTrunk,gWake);
  const nd=add(new THREE.ConeGeometry(0.17,0.58,7),naFir2,-0.35+Math.cos(a)*2.15,DECK+0.4,0.45+Math.sin(a)*1.72,gWake,{cast:false});
  nd.rotation.z=Math.cos(a)*1.2;}
 // snapped branch stubs on the near firs + a fallen trunk
 const log=add(new THREE.CylinderGeometry(0.3,0.38,4.6,9),naTrunk,3.9,DECK+0.32,1.3,gWake);
 log.rotation.z=Math.PI/2;log.rotation.y=-0.4;
 const logSnow=add(tbox(4.3,0.16,0.5,1),naWhite,3.9,DECK+0.6,1.3,gWake,{cast:false});
 logSnow.rotation.y=-0.4;}
// S6 — fir trees broke his fall: shattered fir, branch pile, looking up
const gFirs=grp(60,60);
{naSnowScene(gFirs,66);naSnowfall(gFirs,'firs',44);
 naFirTree(gFirs,2.65,-3.5,1.18,true); // the shattered fir
 naFirTree(gFirs,-4.6,-3.9,1.3);naFirTree(gFirs,5.1,-4.6,1.25);naFirTree(gFirs,-6.4,-1.0,1.0);
 // pile of broken branches he came through
 for(let i=0;i<9;i++){const bx=0.7+Math.sin(i*8.3)*1.5,bz=0.9-Math.abs(Math.cos(i*5.7))*1.6;
  strut([bx,DECK+0.18+(i%3)*0.13,bz],[bx+1.25,DECK+0.34+(i%3)*0.13,bz+0.45],0.06,naTrunk,gFirs);
  const nd=add(new THREE.ConeGeometry(0.2,0.66,8),i%2?naFirD:naFir,bx+1.45,DECK+0.36+(i%3)*0.13,bz+0.5,gFirs,{cast:false});
  nd.rotation.z=1.3;}
 const ring=add(new THREE.TorusGeometry(1.18,0.23,10,22),naWhite,1.1,DECK+0.12,0.35,gFirs,{cast:false});
 ring.rotation.x=Math.PI/2;ring.scale.z=0.55;}
// S7 — seven crew, four fade: snow clearing, wrecked tail behind
const gCrew=grp(120,60);
{naSnowScene(gCrew,77);naSnowfall(gCrew,'crew',36);
 naFirTree(gCrew,-5.0,-4.2,1.32);naFirTree(gCrew,5.2,-4.4,1.3);
 // burnt tail section half-buried in snow behind the crew
 const wreck=new THREE.Group();wreck.position.set(0.4,DECK+0.25,-9.6);wreck.scale.setScalar(0.88);wreck.rotation.z=0.16;wreck.rotation.y=-0.22;gCrew.add(wreck);
 const wf=add(new THREE.CylinderGeometry(1.05,0.82,7.6,15),naChar,0,1.15,0,wreck);wf.rotation.z=Math.PI/2;
 const fin=add(tbox(1.7,2.5,0.18,1),naChar,3.35,2.6,0,wreck);fin.rotation.z=-0.3;
 add(tbox(1.5,0.16,4.2,1),naChar,3.45,1.5,0,wreck,{cast:false});
 const wtur=add(new THREE.SphereGeometry(0.8,15,11),naMetalD,4.05,1.25,0.15,wreck);
 for(const gy of[0.95,1.55])strut([4.2,gy,0.3],[5.7,gy+0.1,0.42],0.055,naDark,wreck);
 const wsnow=add(new THREE.SphereGeometry(1.1,13,9),naWhite,-1.2,1.95,0,wreck,{cast:false});wsnow.scale.set(2.6,0.42,1.0);
 const wsnow2=add(new THREE.SphereGeometry(0.9,12,8),naWhite,2.6,2.0,0.2,wreck,{cast:false});wsnow2.scale.set(1.8,0.4,0.95);
 naDyn.smoke.crew=makeSmoke(gCrew,[[-0.6,DECK+4.2,-9.8,2.0],[0.9,DECK+5.5,-10.2,2.5]]);
 for(let i=0;i<7;i++){const fp=add(new THREE.CylinderGeometry(0.13,0.13,0.035,10),naSnowD,-2.4+i*0.8,DECK+0.03,1.85,gCrew,{cast:false});fp.scale.z=1.5;}}
// S8 — burns and a sprained knee: log seat, medical crate, crutch, guard, hut
const gKnee=grp(180,60);
{naSnowScene(gKnee,88);naSnowfall(gKnee,'knee',40);
 naFirTree(gKnee,-5.2,-4.4,1.3);naFirTree(gKnee,5.4,-4.0,1.26);
 // guard post hut with warm window, fence, lantern
 const hut=new THREE.Group();hut.position.set(-4.15,DECK,-5.6);hut.rotation.y=0.34;gKnee.add(hut);
 add(tbox(3.9,2.5,3.1,2),naPlank,0,1.25,0,hut);
 gableRoof(4.7,1.4,3.8,naPlankD,0,2.5,0,hut,naPlank);
 const hw=add(tbox(0.85,0.95,0.08,1),naWinWarm,0.85,1.5,1.58,hut,{cast:false});hw.userData.ndSkip=true;
 add(tbox(0.07,0.95,0.05,1),naTrunk,0.85,1.5,1.64,hut,{cast:false});
 add(tbox(0.95,2.05,0.1,1),naPlankD,-0.9,1.03,1.58,hut,{cast:false});
 add(tbox(0.42,1.15,0.42,1),naSnowD,1.25,3.6,-0.4,hut,{cast:false});
 fence(gKnee,4.6,2.9,6,-0.12);fence(gKnee,-4.8,3.1,5,0.15);
 // log seat + snow cap
 const log=add(new THREE.CylinderGeometry(0.34,0.4,3.1,10),naTrunk,-0.85,DECK+0.34,-0.05,gKnee);
 log.rotation.z=Math.PI/2;
 add(tbox(2.9,0.15,0.48,1),naWhite,-0.85,DECK+0.64,-0.05,gKnee,{cast:false});
 // medical crate with red cross, bandage rolls, bottle
 const med=new THREE.Group();med.position.set(0.75,DECK,0.95);med.rotation.y=-0.25;gKnee.add(med);
 add(tbox(1.05,0.72,0.72,1),naWhite,0,0.36,0,med);
 add(tbox(0.52,0.17,0.06,1),naRed,0,0.38,0.38,med,{cast:false});
 add(tbox(0.17,0.52,0.06,1),naRed,0,0.38,0.38,med,{cast:false});
 for(let i=0;i<3;i++){const roll=add(new THREE.CylinderGeometry(0.14,0.14,0.3,11),naCream,-0.3+i*0.32,0.88,0.1,med,{cast:false});roll.rotation.x=Math.PI/2;}
 add(new THREE.CylinderGeometry(0.11,0.13,0.42,10),toon({color:'#7a4a2a'}),0.42,0.93,-0.18,med,{cast:false});
 // crutch leaning on the log
 strut([-2.15,DECK+0.05,0.6],[-1.85,DECK+1.95,0.12],0.05,naPlankD,gKnee);
 add(tbox(0.62,0.11,0.14,1),naPlankD,-1.83,DECK+2.0,0.1,gKnee,{cast:false}).rotation.z=0.18;
 strut([-1.95,DECK+1.45,0.24],[-1.7,DECK+1.5,0.04],0.04,naPlankD,gKnee);
 // lantern on a post
 add(tbox(0.14,2.7,0.14,1),naTrunk,3.15,DECK+1.35,-1.9,gKnee);
 const lant=add(tbox(0.42,0.55,0.42,1),naWinWarm,3.15,DECK+2.85,-1.9,gKnee,{cast:false});lant.userData.ndSkip=true;
 add(tbox(0.58,0.12,0.58,1),naMetalD,3.15,DECK+3.18,-1.9,gKnee,{cast:false});
 crate(gKnee,3.7,DECK,-0.5,0.95,0.4);barrel(gKnee,-3.5,-1.6,0.92);}
// office builder for S9/S10 (complete room: walls, ceiling, floor, window, map, desk)
const naOffice=(p,seed,dawn)=>{
 ground(p,12.5,11,naPlankD,0,-0.3,DECK);
 const rug=ground(p,6.4,4.6,texM(P.rugPattern(40),1,1),0,-0.4,DECK+0.025);rug.receiveShadow=true;
 add(tbox(12.5,6.6,0.35,2),naWall,0,DECK+3.3,-4.3,p); // back wall
 add(tbox(0.35,6.6,10.5,2),naWall2,-5.9,DECK+3.3,-0.2,p);
 add(tbox(0.35,6.6,10.5,2),naWall2,5.9,DECK+3.3,-0.2,p);
 add(tbox(12.5,0.35,10.5,2),naPlankD,0,DECK+6.55,-0.2,p); // ceiling
 for(let i=0;i<4;i++)add(tbox(12.5,0.3,0.34,1),naTrunk,0,DECK+6.3,-3.6+i*2.3,p,{cast:false}); // beams
 add(tbox(12.5,1.15,0.12,1),naPlankD,0,DECK+0.58,-4.08,p,{cast:false}); // wainscot
 // window (right of back wall): night/dawn pane, firs + snow outside, curtains
 const winG=new THREE.Group();winG.position.set(3.1,DECK+3.85,-4.08);p.add(winG);
 add(tbox(2.5,3.1,0.14,1),naTrunk,0,0,0,winG,{cast:false});
 const pane=add(new THREE.PlaneGeometry(2.2,2.8),
  new THREE.MeshBasicMaterial({color:dawn?'#c8d8e8':'#26354f',fog:true}),0,0,0.09,winG,{cast:false});
 pane.userData.ndSkip=true;
 for(const[fx,fy,fs]of[[-0.65,-0.75,0.62],[0.15,-0.95,0.8],[0.8,-0.7,0.55]]){
  const fir=add(new THREE.ConeGeometry(0.42*fs+0.25,1.7*fs+0.7,8),new THREE.MeshBasicMaterial({color:dawn?'#3a5a44':'#16222e',fog:true}),fx,fy,0.12,winG,{cast:false});
  fir.userData.ndSkip=true;}
 const sillSnow=add(tbox(2.3,0.22,0.3,1),naWhite,0,-1.32,0.14,winG,{cast:false});
 add(tbox(0.09,2.8,0.06,1),naTrunk,0,0,0.14,winG,{cast:false});
 add(tbox(2.2,0.09,0.06,1),naTrunk,0,0.25,0.14,winG,{cast:false});
 for(const sx of[-1,1]){const cur=add(tbox(0.52,3.25,0.12,1),toon({color:'#6a3a3a'}),sx*1.42,0.05,0.16,winG,{cast:false});}
 strut([-1.75,1.72,0.16],[1.75,1.72,0.16],0.045,naIron,winG);
 if(!dawn)for(let i=0;i<9;i++){const st=add(new THREE.SphereGeometry(0.03,5,4),naStar,-0.95+(i%3)*0.85,0.75+Math.floor(i/3)*0.5,0.13,winG,{cast:false});st.userData.ndSkip=true;}
 // wall map with pins (left), framed picture, clock
 const map=add(new THREE.PlaneGeometry(2.7,2.0),new THREE.MeshBasicMaterial({map:P.tex(P.mapGround(65)),color:'#c2cdb2',fog:true}),-2.95,DECK+4.15,-4.1,p,{cast:false});
 map.userData.ndSkip=true;
 add(tbox(2.9,2.2,0.08,1),naTrunk,-2.95,DECK+4.15,-4.16,p,{cast:false});
 for(const[px,py]of[[-3.55,4.5],[-2.65,4.85],[-2.3,3.85]]){
  const pin=add(new THREE.SphereGeometry(0.07,8,6),naRed,px,DECK+py,-4.02,p,{cast:false});pin.userData.ndSkip=true;}
 const pic=add(tbox(1.35,1.05,0.09,1),toon({color:'#c9a227'}),0.15,DECK+4.9,-4.1,p,{cast:false});
 const picIn=add(new THREE.PlaneGeometry(1.12,0.84),new THREE.MeshBasicMaterial({color:'#7a8a6a',fog:true}),0.15,DECK+4.9,-4.04,p,{cast:false});
 picIn.userData.ndSkip=true;
 for(const[hx,hy,hr,hc]of[[-0.25,-0.18,0.34,'#4a6a44'],[0.3,-0.22,0.28,'#5a7a4e']]){
  const hh=add(new THREE.CircleGeometry(hr,16),new THREE.MeshBasicMaterial({color:hc,fog:true}),0.15+hx,DECK+4.9+hy,-4.02,p,{cast:false});hh.userData.ndSkip=true;}
 const psun=add(new THREE.CircleGeometry(0.11,14),naWinWarm,0.48,DECK+5.18,-4.02,p,{cast:false});psun.userData.ndSkip=true;
 const clock=add(new THREE.CylinderGeometry(0.52,0.52,0.12,22),naCream,5.05,DECK+5.35,-4.05,p,{cast:false});
 clock.rotation.x=Math.PI/2;
 strut([5.05,DECK+5.35,-3.96],[5.05,DECK+5.68,-3.96],0.035,naDark,p);
 strut([5.05,DECK+5.35,-3.96],[5.3,DECK+5.2,-3.96],0.035,naDark,p);
 // desk with lamp, papers, ink, books, telephone, charred parachute
 const desk=new THREE.Group();desk.position.set(-0.35,DECK,-0.85);p.add(desk);
 add(tbox(3.6,0.16,1.6,1),naPlankD,0,1.28,0,desk);
 for(const[lx,lz]of[[-1.65,-0.65],[1.65,-0.65],[-1.65,0.65],[1.65,0.65]])
  add(tbox(0.16,1.28,0.16,1),naTrunk,lx,0.64,lz,desk);
 add(tbox(1.15,1.0,1.4,1),naPlank,-1.15,0.72,0,desk,{cast:false}); // drawer block
 for(let i=0;i<3;i++){add(tbox(0.95,0.24,0.05,1),naPlankD,-1.15,0.42+i*0.32,0.72,desk,{cast:false});
  add(new THREE.SphereGeometry(0.05,8,6),naIron,-1.15,0.42+i*0.32,0.78,desk,{cast:false});}
 const lampBase=add(new THREE.CylinderGeometry(0.24,0.3,0.12,12),naIron,-1.35,1.42,-0.35,desk,{cast:false});
 strut([-1.35,1.48,-0.35],[-1.05,2.25,-0.2],0.05,naIron,desk);
 const shade=add(new THREE.ConeGeometry(0.46,0.52,16,1,true),toon({color:'#3a6a4a'}),-0.98,2.38,-0.16,desk,{cast:false});
 shade.rotation.z=0.32;
 const bulb=add(new THREE.SphereGeometry(0.17,11,9),naWinWarm,-0.9,2.24,-0.13,desk,{cast:false});bulb.userData.ndSkip=true;
 for(let i=0;i<4;i++){const pp=add(new THREE.PlaneGeometry(0.72,0.98),i%2?naCream:naWhite,-0.25+i*0.42,1.375,-0.15+(i%2)*0.3,desk,{cast:false});
  pp.rotation.x=-Math.PI/2;pp.rotation.z=(i-1.5)*0.22;}
 add(new THREE.CylinderGeometry(0.11,0.13,0.2,10),naDark,0.55,1.46,-0.5,desk,{cast:false}); // ink
 for(let i=0;i<3;i++)add(tbox(0.62-i*0.07,0.15,0.45,1),toon({color:['#7a2a2a','#2e4a6a','#4a5e3a'][i]}),1.42,1.44+i*0.16,0.42,desk,{cast:false}).rotation.y=i*0.14;
 add(tbox(0.5,0.3,0.4,1),naDark,-0.62,1.51,-0.5,desk,{cast:false}); // telephone
 add(new THREE.CylinderGeometry(0.06,0.06,0.4,8),naDark,-0.62,1.72,-0.5,desk,{cast:false}).rotation.z=Math.PI/2;
 naParachutePack(desk,0.35,1.36,0.3,0.82,true); // the burnt parachute, as evidence
 // chairs, filing cabinet, stove with pipe, coat stand, crates
 for(const[cx,cz,ry]of[[-2.85,-0.35,0.85],[1.7,-2.15,Math.PI+0.15]]){
  const ch=new THREE.Group();ch.position.set(cx,DECK,cz);ch.rotation.y=ry;p.add(ch);
  add(tbox(0.95,0.12,0.9,1),naPlankD,0,0.92,0,ch);
  for(const[lx,lz]of[[-0.4,-0.38],[0.4,-0.38],[-0.4,0.38],[0.4,0.38]])
   add(tbox(0.11,0.92,0.11,1),naTrunk,lx,0.46,lz,ch,{cast:false});
  add(tbox(0.95,1.15,0.11,1),naPlankD,0,1.65,-0.42,ch,{cast:false});
  add(tbox(0.8,0.3,0.06,1),naPlank,0,1.85,-0.36,ch,{cast:false});}
 const cab=new THREE.Group();cab.position.set(-5.05,DECK,-2.6);cab.rotation.y=0.12;p.add(cab);
 add(tbox(1.35,3.1,0.95,1),naMetal,0,1.55,0,cab);
 for(let i=0;i<4;i++){add(tbox(1.12,0.6,0.05,1),naMetalD,0,0.5+i*0.72,0.5,cab,{cast:false});
  add(tbox(0.42,0.07,0.06,1),naIron,0,0.5+i*0.72,0.55,cab,{cast:false});}
 const stove=new THREE.Group();stove.position.set(5.0,DECK,-2.9);p.add(stove);
 add(new THREE.CylinderGeometry(0.62,0.68,1.5,14),naDark,0,0.85,0,stove);
 const sdoor=add(tbox(0.55,0.62,0.08,1),naWinWarm,0,0.8,0.64,stove,{cast:false});sdoor.userData.ndSkip=true;
 add(new THREE.CylinderGeometry(0.17,0.17,4.6,10),naIron,0,3.85,0,stove,{cast:false});
 for(const[lx,lz]of[[-0.42,-0.42],[0.42,-0.42],[-0.42,0.42],[0.42,0.42]])
  add(tbox(0.11,0.35,0.11,1),naIron,lx,0.17,lz,stove,{cast:false});
 for(let i=0;i<4;i++){const fw=add(new THREE.CylinderGeometry(0.11,0.11,1.05,7),naTrunk,4.05,DECK+0.16+(i>1?0.24:0),-1.75+(i%2)*0.27,p,{cast:false});
  fw.rotation.x=Math.PI/2;}
 const stand=new THREE.Group();stand.position.set(-5.15,DECK,1.35);p.add(stand);
 add(new THREE.CylinderGeometry(0.07,0.1,3.3,8),naTrunk,0,1.65,0,stand);
 for(let i=0;i<4;i++){const a=i*Math.PI/2+0.4;strut([0,3.05,0],[Math.cos(a)*0.55,3.4,Math.sin(a)*0.55],0.04,naTrunk,stand);}
 const coat=add(new THREE.ConeGeometry(0.55,1.7,10),toon({color:'#5a5e52'}),0.42,2.15,0.2,stand,{cast:false});
 crate(p,4.75,DECK,1.15,0.95,-0.3);barrel(p,-4.6,2.7,0.88);
 return desk;};
// S9 — interrogation: desk, charred parachute, doubted
const gInter=grp(0,120);
{naOffice(gInter,99,false);
 naDyn.smoke.interrogate=makeSmoke(gInter,[[5.0,DECK+5.9,-2.9,1.9]]);}
// S10 — certificate: dawn window, paper handed over
const gCert=grp(60,120);
{const desk=naOffice(gCert,111,true);
 // certificate waiting on the desk until handed over (actor draws the held copy)
 const cert=add(new THREE.PlaneGeometry(0.95,1.25),naCream,-0.55,1.385,0.32,desk,{cast:false});
 cert.rotation.x=-Math.PI/2;cert.rotation.z=-0.18;
 const seal=add(new THREE.CylinderGeometry(0.14,0.14,0.03,14),naRed,-0.28,1.4,0.62,desk,{cast:false});
 naDyn.smoke.certificate=makeSmoke(gCert,[[5.0,DECK+5.9,-2.9,1.9]]);}
const naGroups={fall:gFall,lancaster:gLanc,turret:gTurret,jump:gJump,wake:gWake,firs:gFirs,
crew:gCrew,knee:gKnee,interrogate:gInter,certificate:gCert};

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
  for (const [id, g] of Object.entries(naGroups)) g.visible = S.id === id;
  for (const [id, m] of Object.entries(naDyn.signs)) m.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  moonMesh.visible = false;
  // clouds drift slowly past (the fall / flight sense of speed)
  naDyn.clouds.forEach((c) => { c.position.x = c.userData.baseX + Math.sin(f * 0.016 + c.userData.ph) * 1.15; });
  // propellers spin
  naDyn.props.forEach((pr, i) => { pr.rotation.x = f * (1.9 + (i % 3) * 0.23); });
  // planes bob / bank gently; the fighter closes in
  if (naDyn.planes.far) { naDyn.planes.far.position.y = DECK + 8.15 + Math.sin(f * 0.05) * 0.22; naDyn.planes.far.rotation.z = 0.14 + Math.sin(f * 0.04) * 0.03; }
  if (naDyn.planes.lanc) { naDyn.planes.lanc.position.y = DECK + 3.15 + Math.sin(f * 0.055) * 0.16; naDyn.planes.lanc.rotation.z = -0.05 + Math.sin(f * 0.045) * 0.025; }
  if (naDyn.planes.fight) {
    const k = S.id === 'lancaster' ? u : 0;
    naDyn.planes.fight.position.set(2.95 - k * 0.6, DECK + 5.6 - k * 0.5 + Math.sin(f * 0.07) * 0.12, -5.5 + k * 0.7);
    naDyn.planes.fight.rotation.z = 0.1 + Math.sin(f * 0.06) * 0.04;
  }
  if (naDyn.planes.tail) { naDyn.planes.tail.position.y = DECK + 4.35 + Math.sin(f * 0.05 + 1) * 0.18; naDyn.planes.tail.rotation.z = -0.09 - u * 0.1; }
  // tracer fire flickers in bursts
  naDyn.tracers.forEach((t) => {
    const burst = (Math.sin(f * 0.32 + t.userData.ph * 2.1) > 0.05) ? 1 : 0.12;
    t.material.opacity = (S.id === 'lancaster' ? 0.92 : 0) * burst * (0.7 + 0.3 * Math.sin(f * 1.7 + t.userData.ph));
    t.visible = S.id === 'lancaster';
  });
  // searchlights sweep
  naDyn.beams.forEach((b) => { b.rotation.z = b.userData.baseTilt + Math.sin(f * 0.021 + b.userData.ph) * 0.17; b.visible = S.id === 'lancaster'; });
  // wind streaks rush upward past the falling man (downward on screen = he falls)
  for (const [id, list] of Object.entries(naDyn.wind)) {
    const on = S.id === id;
    for (const w of list) {
      w.visible = on; if (!on) continue;
      const d = w.userData, k = (d.ph + f * 0.011 * d.sp * 3.2) % 1;
      w.position.set(d.x0 + Math.sin(f * 0.09 + d.ph * 9) * 0.22, DECK + 8.6 - k * 9.2, d.z0);
      w.material = naWind;
    }
  }
  // snowfall
  for (const [id, list] of Object.entries(naDyn.snow)) {
    const on = S.id === id;
    for (const fl of list) {
      fl.visible = on; if (!on) continue;
      const d = fl.userData, k = (d.ph + f * d.sp / 30 * 3.4) % 1;
      fl.position.set(d.x0 + Math.sin(f * 0.06 + d.ph * 12) * 0.55, DECK + 7.6 - k * 7.4, d.z0);
    }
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
        for (const m of g.children) m.material.opacity = 0.09 * k;
        if (g.userData.baseY === undefined) g.userData.baseY = g.position.y;
        g.position.y = g.userData.baseY + ((f % 90) / 90) * 1.5;
        g.scale.setScalar(g.userData.baseScale * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
      }
    }
  };
  const fireOn = { fall: .9, lancaster: 1, turret: 1, jump: 1 };
  for (const [id, list] of Object.entries(naDyn.flames))
    setFlames(list, S.id === id ? (fireOn[id] || 0.85) : 0, 0.05 * Math.sin(f * 0.09) + (id === 'lancaster' || id === 'jump' ? 0.3 : 0));
  for (const [id, list] of Object.entries(naDyn.smoke))
    driveSmoke(list, S.id === id ? 0.8 : 0);
  // fire glow wash inside the fuselage pulses with the flames
  if (naDyn.lampGlow) naDyn.lampGlow.material.opacity = S.id === 'turret' ? 0.11 + 0.05 * S.flickerK : 0;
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


