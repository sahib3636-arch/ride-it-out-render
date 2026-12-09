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






// ---- Poon Lim world ----
const seaMat2=toon({color:'#2f6f96'}),seaDeepMat=toon({color:'#265a7c'}),waveMat=toon({color:'#4a90b4'}),
 foamMat2=new THREE.MeshBasicMaterial({color:'#eef6f8',transparent:true,opacity:.85,fog:true,depthWrite:false}),
 hullMat=toon({color:'#33383e'}),hullRedMat=toon({color:'#8a3430'}),superMat=toon({color:'#e8e2d2'}),
 funnelMat=toon({color:'#22242a'}),subMat=toon({color:'#4a545c'}),subDarkMat=toon({color:'#343c42'}),
 canvasMat=toon({color:'#d87830'}),lifeMat=toon({color:'#e86428'}),tinMat=toon({color:'#b8b0a0'}),
 chocMat=toon({color:'#5a3420'}),biscuitMat=toon({color:'#d8a860'}),limeMat=toon({color:'#7ab648'}),
 bottleMat=toon({color:'#3a7a4a'}),goldMat2=toon({color:'#e8b838'}),ribbonMat=toon({color:'#2a4a8a'}),
 fishMat=toon({color:'#8ab8c8'}),fish2Mat=toon({color:'#5a8aa8'}),gullWhiteMat=toon({color:'#f4f6f8'}),
 gullGreyMat=toon({color:'#c8d0d8'}),beakMat=toon({color:'#e8a028'}),palmMat=toon({color:'#3f7a3a'}),
 sandMat2=texM(P.sand(26),20,8,'#e8d8a8'),coastMat=toon({color:'#4a8a4c'}),coast2Mat=toon({color:'#5a9a54'});
const wavesAll=[],foamsAll=[],gullsAll=[],flagsAll=[],raftsAll=[],smokesAll=[],motesAll2=[],rainsAll=[],dripsAll=[];
const sea=(p,col=seaMat2)=>{const m=ground(p,180,95,col,0,-30,DECK);
 for(let i=0;i<34;i++){const x=-16+((i*37)%100)/100*32,z=4.5-((i*53)%100)/100*26;
  if(Math.abs(x)<3.4&&z>-4&&z<4)continue;
  const w=add(new THREE.SphereGeometry(.9+(i%3)*.35,12,8),i%2?waveMat:seaDeepMat,x,DECK-.32,z,p,{cast:false});
  w.scale.set(1.7,.42,.8);w.userData={y0:DECK-.32,phase:i*1.37};wavesAll.push(w);}
 for(let i=0;i<26;i++){const x=-14+((i*41)%100)/100*28,z=5-((i*29)%100)/100*24;
  if(Math.abs(x)<3&&z>-3.5&&z<4)continue;
  const fm=add(new THREE.CylinderGeometry(.3+(i%3)*.16,.3+(i%3)*.16,.05,12),foamMat2,x,DECK+.06,z,p,{cast:false});
  fm.userData.ndSkip=true;fm.userData.x0=x;fm.userData.phase=i*.53;foamsAll.push(fm);}
 return m;};
const gull=(p,x,y,z,s=1,fly=true)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const body=add(new THREE.SphereGeometry(.34,12,9),gullWhiteMat,0,0,0,g,{cast:false});body.scale.set(1.35,.75,.8);
 add(new THREE.SphereGeometry(.2,10,8),gullWhiteMat,.42,.18,0,g,{cast:false});
 const beak=add(new THREE.ConeGeometry(.07,.34,8),beakMat,.68,.14,0,g,{cast:false});beak.rotation.z=-Math.PI/2;
 add(new THREE.SphereGeometry(.045,7,6),pgDark,.5,.26,.15,g,{cast:false});
 const tail=add(tbox(.42,.05,.3,1),gullGreyMat,-.5,.05,0,g,{cast:false});tail.rotation.z=.25;
 const wings=[];
 for(const sd of[-1,1]){const wg=new THREE.Group();wg.position.set(-.05,.16,sd*.12);g.add(wg);
  const w=add(new THREE.SphereGeometry(.52,12,8),sd<0?gullGreyMat:gullWhiteMat,-.08,0,sd*.48,wg,{cast:false});w.scale.set(1.15,.09,.5);w.rotation.y=sd*.3;
  wg.userData.side=sd;wings.push(wg);}
 g.userData={wings,fly,x0:x,y0:y,phase:Math.abs(x)*1.3+z};gullsAll.push(g);return g;};
const flag=(p,x,y,z,col='#b8282b',s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 const f=add(tbox(.95*s,.55*s,.04,1),toon({color:col}),.48*s,0,0,g,{cast:false});f.userData.ndSkip=false;
 flagsAll.push(g);return g;};
const supplies=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 // biscuit tin open with biscuits
 add(new THREE.CylinderGeometry(.42,.42,.5,16),tinMat,-.75,.25,.15,g);
 add(new THREE.CylinderGeometry(.44,.44,.07,16),pgRed,-.75,.53,.15,g,{cast:false});
 for(let i=0;i<4;i++){const b=add(new THREE.CylinderGeometry(.16,.16,.06,12),biscuitMat,-.92+i*.13,.58,.15+(i%2)*.08,g,{cast:false});b.rotation.z=.3;}
 // chocolate bars
 for(let i=0;i<3;i++){const c=add(tbox(.62,.09,.34,1),chocMat,.05,.08+i*.1,.42,g,{cast:false});c.rotation.y=.18-i*.12;
  for(let k=0;k<3;k++)add(tbox(.05,.03,.3,1),pgDark,-.18+k*.18,.14+i*.1,.42,g,{cast:false});}
 // water can
 add(new THREE.CylinderGeometry(.3,.34,.72,14),toon({color:'#6a7a72'}),.72,.36,.1,g);
 add(new THREE.CylinderGeometry(.12,.12,.16,10),pgIron,.72,.8,.1,g,{cast:false});
 const hd=add(new THREE.TorusGeometry(.24,.035,7,16,Math.PI),pgIron,.72,.72,.1,g,{cast:false});
 // lime juice bottle + limes
 add(new THREE.CylinderGeometry(.17,.19,.62,12),bottleMat,1.25,.31,.35,g);
 add(new THREE.CylinderGeometry(.07,.1,.26,10),bottleMat,1.25,.74,.35,g,{cast:false});
 add(new THREE.CylinderGeometry(.08,.08,.08,10),biscuitMat,1.25,.9,.35,g,{cast:false});
 for(const[lx,lz]of[[1.05,.72],[1.32,.78],[1.18,.6]])add(new THREE.SphereGeometry(.13,10,8),limeMat,lx,.12,lz,g,{cast:false});
 // milk cans + pemmican block
 for(let i=0;i<3;i++)add(new THREE.CylinderGeometry(.15,.15,.34,12),tinMat,-.25+i*.34,.17,-.35,g,{cast:false});
 add(tbox(.55,.28,.4,1),toon({color:'#9a6a44'}),.75,.14,-.42,g,{cast:false});
 return g;};
const raft=(p,x,z,s=1,withSupplies=true)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 for(let i=0;i<6;i++){const log=add(new THREE.CylinderGeometry(.21,.21,3.5,10),i%2?pgWood:pgWoodD,0,.18,-1.15+i*.46,g);
  log.rotation.z=Math.PI/2;}
 for(const zz of[-1.32,1.32])add(tbox(3.6,.42,.14,1),pgWoodD,0,.42,zz,g);
 for(const xx of[-1.72,1.72])add(tbox(.14,.42,2.7,1),pgWoodD,xx,.42,0,g);
 for(const xx of[-1.6,1.6])for(const zz of[-1.2,1.2])add(tbox(.13,.85,.13,1),pgWoodD,xx,.65,zz,g,{cast:false});
 // rope coil, oar, bucket
 const coil=add(new THREE.TorusGeometry(.34,.09,8,20),toon({color:'#c8a878'}),-1.25,.48,.85,g,{cast:false});coil.rotation.x=Math.PI/2;
 const oar=new THREE.Group();oar.position.set(1.35,.5,.75);oar.rotation.z=.5;oar.rotation.y=.4;g.add(oar);
 add(new THREE.CylinderGeometry(.045,.045,1.9,8),pgWood,0,0,0,oar,{cast:false}).rotation.z=Math.PI/2;
 add(tbox(.55,.05,.3,1),pgWood,.95,0,0,oar,{cast:false});
 add(new THREE.CylinderGeometry(.24,.19,.42,12),tinMat,1.3,.6,-.85,g,{cast:false});
 if(withSupplies)supplies(g,.55,.42,-.55,.68);
 g.userData={x0:x,z0:z,s};raftsAll.push(g);return g;};
const ship=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 const sh=new THREE.Shape();sh.moveTo(-5.4,.15);sh.lineTo(4.2,.15);sh.lineTo(5.6,1.15);sh.lineTo(5.35,1.95);sh.lineTo(-5.15,1.95);sh.lineTo(-5.55,1.0);sh.closePath();
 const hull=add(new THREE.ExtrudeGeometry(sh,{depth:2.6,bevelEnabled:false}),hullMat,0,0,-1.3,g);
 add(tbox(10.6,.32,2.75,2),hullRedMat,-.1,.32,0,g,{cast:false});
 add(tbox(10.7,.16,2.8,2),pgWood,-.05,2.02,0,g);
 for(let i=0;i<9;i++){const ph=add(new THREE.CylinderGeometry(.13,.13,.06,12),pgWin,-4.3+i*1.05,1.35,1.34,g,{cast:false});ph.rotation.x=Math.PI/2;ph.userData.ndSkip=true;}
 // superstructure + bridge + funnel
 add(tbox(3.4,1.5,2.3,2),superMat,-.6,2.85,0,g);
 add(tbox(2.2,1.1,2.0,2),superMat,-.5,4.1,0,g);
 for(let i=0;i<5;i++){const win=add(tbox(.34,.42,.06,1),pgWinDay,-1.85+i*.62,4.25,1.03,g,{cast:false});win.userData.ndSkip=true;}
 for(let i=0;i<4;i++){const win=add(tbox(.4,.5,.06,1),pgWinDay,-1.95+i*.85,2.95,1.18,g,{cast:false});win.userData.ndSkip=true;}
 const fun=add(new THREE.CylinderGeometry(.55,.62,2.3,16),funnelMat,-2.35,4.6,0,g);
 add(new THREE.CylinderGeometry(.57,.57,.45,16),hullRedMat,-2.35,5.45,0,g,{cast:false});
 // masts + rigging + cargo booms
 for(const mx of[-4.2,3.4]){add(new THREE.CylinderGeometry(.07,.1,5.2,8),pgWoodD,mx,4.6,0,g);
  add(tbox(1.5,.07,.07,1),pgWoodD,mx,6.2,0,g,{cast:false});
  strut([mx,7.1,0],[mx+(mx<0?-1.2:1.4),2.1,0],.022,pgDark,g);
  strut([mx,7.1,0],[-.5,4.6,0],.022,pgDark,g);}
 flag(g,3.4,7.15,0,'#b8282b',.9);
 // lifeboat on davits, crates, barrels, vents
 const lb=new THREE.Group();lb.position.set(1.55,3.35,1.05);g.add(lb);
 const lbh=add(new THREE.SphereGeometry(1,14,9),superMat,0,0,0,lb);lbh.scale.set(1.55,.42,.5);
 add(tbox(2.7,.14,.8,1),pgWood,0,.3,0,lb,{cast:false});
 for(const dx of[-1.2,1.2])strut([dx,.3,0],[dx,1.15,-.35],.035,pgIron,lb);
 crate(g,-4.35,2.1,.75,.8,.2);crate(g,4.35,2.1,.7,.75,-.15);barrel(g,2.85,.85,.8,2.1);
 for(const vx of[-3.5,2.2]){add(new THREE.CylinderGeometry(.14,.14,1.15,10),superMat,vx,2.65,-.8,g,{cast:false});
  add(new THREE.SphereGeometry(.24,10,8),hullRedMat,vx,3.28,-.8,g,{cast:false});}
 const smoke=makeSmoke(g,[[-2.35,6.1,0,1.5],[-2.7,6.9,0,1.9],[-3.15,7.7,0,2.3]]);
 smokesAll.push(smoke);
 g.userData={x0:x,z0:z,s};return g;};
const submarine=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 const hull=add(new THREE.CylinderGeometry(.78,.78,5.6,16),subMat,0,.45,0,g);hull.rotation.z=Math.PI/2;
 for(const sd of[-1,1]){const cap=add(new THREE.SphereGeometry(.78,14,10),subMat,sd*2.8,.45,0,g);cap.scale.set(.75,1,1);}
 add(tbox(5.2,.16,1.15,2),subDarkMat,0,1.18,0,g,{cast:false});
 // conning tower + periscope + rails
 add(tbox(1.35,1.05,.95,1),subDarkMat,-.55,1.72,0,g);
 add(tbox(1.5,.14,1.05,1),subMat,-.55,2.3,0,g,{cast:false});
 add(new THREE.CylinderGeometry(.055,.055,.95,8),pgIron,-.85,2.75,0,g,{cast:false});
 add(tbox(.42,.12,.12,1),pgIron,-.68,3.2,0,g,{cast:false});
 for(let i=0;i<7;i++)add(tbox(.05,.5,.05,1),pgIron,-2.4+i*.8,1.5,.52,g,{cast:false});
 add(tbox(5.0,.05,.05,1),pgIron,0,1.74,.52,g,{cast:false});
 // deck gun + bow planes
 add(new THREE.CylinderGeometry(.3,.36,.4,12),subDarkMat,1.45,1.42,0,g,{cast:false});
 const barrelGun=add(new THREE.CylinderGeometry(.07,.09,1.35,9),pgIron,1.95,1.72,0,g,{cast:false});barrelGun.rotation.z=Math.PI/2-.18;
 for(const sd of[-1,1]){const pl=add(tbox(.95,.08,.62,1),subDarkMat,2.55,.35,sd*.85,g,{cast:false});pl.rotation.x=sd*.2;}
 for(let i=0;i<6;i++){const ph=add(new THREE.CylinderGeometry(.09,.09,.05,10),pgDark,-2.1+i*.82,.72,.79,g,{cast:false});ph.rotation.x=Math.PI/2;}
 return g;};
const torpedo=(p)=>{const g=new THREE.Group();p.add(g);
 const body=add(new THREE.CylinderGeometry(.16,.16,1.25,12),toon({color:'#c8ccd2'}),0,0,0,g,{cast:false});body.rotation.z=Math.PI/2;
 const nose=add(new THREE.ConeGeometry(.16,.42,12),hullRedMat,.82,0,0,g,{cast:false});nose.rotation.z=-Math.PI/2;
 for(const sd of[-1,1])add(tbox(.3,.34,.04,1),pgIron,-.62,0,sd*.12,g,{cast:false});
 const wake=add(tbox(2.0,.05,.26,1),foamMat2,-1.6,0,0,g,{cast:false});wake.userData.ndSkip=true;
 const wake2=add(tbox(1.3,.04,.42,1),foamMat2,-1.25,-.02,0,g,{cast:false});wake2.userData.ndSkip=true;
 return g;};
const fish=(p,s=1,col=fishMat)=>{const g=new THREE.Group();g.scale.setScalar(s);p.add(g);
 const body=add(new THREE.SphereGeometry(.42,14,10),col,0,0,0,g,{cast:false});body.scale.set(1.55,.72,.42);
 const tail=add(new THREE.ConeGeometry(.34,.55,4),col,-.78,0,0,g,{cast:false});tail.rotation.z=Math.PI/2;tail.scale.set(1,1,.28);
 const fin=add(new THREE.ConeGeometry(.2,.4,4),col,-.05,.34,0,g,{cast:false});fin.scale.z=.3;
 add(new THREE.SphereGeometry(.06,8,6),pgDark,.42,.12,.16,g,{cast:false});
 add(new THREE.SphereGeometry(.06,8,6),pgDark,.42,.12,-.16,g,{cast:false});
 return g;};
const palm=(p,x,z,s=1,y=DECK)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 const trunk=add(new THREE.CylinderGeometry(.11,.19,3.4,8),pgTrunk,0,1.7,0,g);trunk.rotation.z=.12;
 const top=new THREE.Group();top.position.set(.42,3.45,0);g.add(top);
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2;const fr=add(tbox(1.45,.06,.3,1),palmMat,Math.cos(a)*.65,.12-Math.abs(Math.sin(a))*.08,Math.sin(a)*.65,top,{cast:false});
  fr.rotation.y=-a;fr.rotation.z=-.62;}
 for(let i=0;i<3;i++)add(new THREE.SphereGeometry(.14,9,7),toon({color:'#6a4a2a'}),.15*(i-1),-.18,.12*(i%2),top,{cast:false});
 bareTrees.push(top);return g;};
const interior2=(p)=>{ground(p,14,16,pgWood,0,0,DECK);
 add(tbox(14,6.4,.35,2),pgWall2,0,DECK+3.2,-5.0,p);
 for(const sd of[-1,1])add(tbox(.35,6.4,14,2),pgWall,sd*6.2,DECK+3.2,.4,p);
 add(tbox(14,.3,15,2),pgCream,0,DECK+6.25,.2,p,{cast:false});
 for(const bx of[-3.8,3.8])add(tbox(.3,.36,14,1),pgWoodD,bx,DECK+5.98,.2,p,{cast:false});
 const rug=add(new THREE.PlaneGeometry(8,5),texM(P.rugPattern(40),2,1),0,DECK+.03,1.6,p,{cast:false});rug.rotation.x=-Math.PI/2;
 // tall window + curtains
 add(tbox(2.5,3.6,.12,1),pgWoodD,-3.6,DECK+3.5,-4.8,p,{cast:false});
 const win=add(tbox(2.2,3.3,.06,1),pgWinDay,-3.6,DECK+3.5,-4.72,p,{cast:false});win.userData.ndSkip=true;
 add(tbox(.09,3.3,.05,1),pgWoodD,-3.6,DECK+3.5,-4.66,p,{cast:false});
 add(tbox(2.2,.09,.05,1),pgWoodD,-3.6,DECK+3.5,-4.66,p,{cast:false});
 for(const sd of[-1,1])add(tbox(.62,3.7,.1,1),curtainMat,-3.6+sd*1.42,DECK+3.45,-4.62,p,{cast:false});
 // portraits, banners, columns
 for(const[px,py]of[[3.7,3.9],[.2,4.35]]){add(tbox(1.7,2.15,.1,1),frameGoldMat,px,DECK+py,-4.8,p,{cast:false});
  const pic=add(tbox(1.45,1.9,.05,1),toon({color:'#6a7a8a'}),px,DECK+py,-4.73,p,{cast:false});pic.userData.ndSkip=true;
  const ph2=add(new THREE.SphereGeometry(.34,12,9),toon({color:'#e8c8a0'}),px,DECK+py+.38,-4.68,p,{cast:false});ph2.scale.z=.3;
  add(tbox(.85,.95,.05,1),toon({color:'#3a3a4a'}),px,DECK+py-.48,-4.68,p,{cast:false});}
 for(const sd of[-1,1]){add(tbox(1.05,3.4,.09,1),curtainMat,sd*5.15,DECK+3.6,-4.78,p,{cast:false});
  add(tbox(1.05,.4,.1,1),goldMat2,sd*5.15,DECK+5.45,-4.76,p,{cast:false});
  add(new THREE.CylinderGeometry(.34,.4,5.6,14),pgMarble,sd*4.55,DECK+2.8,-2.6,p);
  add(tbox(.95,.35,.95,1),pgMarble,sd*4.55,DECK+5.75,-2.6,p,{cast:false});
  add(tbox(.95,.35,.95,1),pgMarble,sd*4.55,DECK+.18,-2.6,p,{cast:false});}
 // chandelier
 const ch=new THREE.Group();ch.position.set(0,DECK+5.15,-1.2);p.add(ch);
 add(new THREE.CylinderGeometry(.035,.035,1.0,7),brassMat,0,.55,0,ch,{cast:false});
 const ring=add(new THREE.TorusGeometry(.85,.06,8,28),brassMat,0,0,0,ch,{cast:false});ring.rotation.x=Math.PI/2;
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2;add(new THREE.CylinderGeometry(.045,.045,.34,8),pgCream,Math.cos(a)*.85,.2,Math.sin(a)*.85,ch,{cast:false});
  const fl=add(new THREE.SphereGeometry(.075,8,6),pgWin,Math.cos(a)*.85,.45,Math.sin(a)*.85,ch,{cast:false});fl.userData.ndSkip=true;}
 for(let i=0;i<10;i++){const m=add(new THREE.SphereGeometry(.035,6,5),
  new THREE.MeshBasicMaterial({color:'#ffe8c0',transparent:true,opacity:.6,fog:false}),
  -2.5+i*.55,DECK+2.2+(i%3)*.7,-1.5+(i%4)*.8,p,{cast:false});m.userData.ndSkip=true;m.userData.phase=i*1.7;motesAll2.push(m);}
 return ch;};

// S1 hook — tiny raft, huge ocean
const gHook=grp(0,0);let raft1;
{sea(gHook);raft1=raft(gHook,.35,.1,1.05);
 for(const px of[-.95,.95])add(tbox(.11,.95,.11,1),pgWoodD,.95+px*.82,DECK+.62,1.62,gHook,{cast:false});
 wallSign('133 DAYS',2.05,.58,.95,DECK+1.12,1.68,gHook);
 gull(gHook,-3.4,DECK+4.6,-6,.9);gull(gHook,3.8,DECK+5.3,-8,.75);gull(gHook,1.8,DECK+6.2,-12,.6);
 barrel(gHook,-3.6,2.8,.85,DECK-.25);}
// S2 steward on Benlomond deck
const gSteward=grp(60,0);let tray2,flag2;
{sea(gSteward);
 ground(gSteward,17,11,pgWood,0,.6,DECK+.02);
 // rail across back + sides
 for(let i=0;i<13;i++)add(tbox(.09,1.05,.09,1),pgIron,-6+i,DECK+.55,-3.1,gSteward,{cast:false});
 for(const ry of[.62,1.05])add(tbox(12.4,.07,.07,1),pgWoodD,0,DECK+ry,-3.1,gSteward,{cast:false});
 // superstructure, funnel, mast, lifeboat behind rail
 add(tbox(4.6,2.6,2.2,2),superMat,2.7,DECK+1.3,-5.2,gSteward);
 add(tbox(3.2,1.5,2.0,2),superMat,2.6,DECK+3.3,-5.2,gSteward);
 for(let i=0;i<5;i++){const win=add(tbox(.42,.55,.06,1),pgWinDay,1.35+i*.68,DECK+3.45,-4.18,gSteward,{cast:false});win.userData.ndSkip=true;}
 for(let i=0;i<4;i++){const win=add(tbox(.5,.65,.06,1),pgWinDay,1.25+i*.95,DECK+1.55,-4.08,gSteward,{cast:false});win.userData.ndSkip=true;}
 add(tbox(.95,2.1,.1,1),pgWoodD,.85,DECK+1.05,-4.08,gSteward,{cast:false});
 add(new THREE.CylinderGeometry(.62,.7,3.4,16),funnelMat,-2.9,DECK+2.9,-5.4,gSteward);
 add(new THREE.CylinderGeometry(.64,.64,.55,16),hullRedMat,-2.9,DECK+4.35,-5.4,gSteward,{cast:false});
 add(new THREE.CylinderGeometry(.08,.12,6.4,8),pgWoodD,-4.7,DECK+3.2,-4.6,gSteward);
 add(tbox(1.9,.08,.08,1),pgWoodD,-4.7,DECK+5.4,-4.6,gSteward,{cast:false});
 strut([-4.7,DECK+6.35,-4.6],[-1.2,DECK+2.2,-3.4],.025,pgDark,gSteward);
 strut([-4.7,DECK+6.35,-4.6],[2.6,DECK+4.1,-5.0],.025,pgDark,gSteward);
 flag2=flag(gSteward,-4.7,DECK+6.15,-4.6,'#b8282b',1.05);
 const lb=new THREE.Group();lb.position.set(4.55,DECK+2.15,-3.85);gSteward.add(lb);
 const lbh=add(new THREE.SphereGeometry(1,14,9),superMat,0,0,0,lb);lbh.scale.set(1.5,.42,.5);
 add(tbox(2.6,.14,.8,1),pgWood,0,.3,0,lb,{cast:false});
 for(const dx of[-1.15,1.15])strut([dx,.3,0],[dx,1.25,-.4],.04,pgIron,lb);
 crate(gSteward,-3.35,DECK,3.7,1.05,.25);crate(gSteward,3.45,DECK,3.8,1.0,-.2);barrel(gSteward,-4.0,1.6,.95);barrel(gSteward,4.1,1.3,.9);
 const coil=add(new THREE.TorusGeometry(.48,.13,8,22),toon({color:'#c8a878'}),2.9,DECK+.14,2.6,gSteward,{cast:false});coil.rotation.x=Math.PI/2;
 for(const vx of[-1.9,1.7]){add(new THREE.CylinderGeometry(.15,.15,1.25,10),superMat,vx,DECK+.65,-2.35,gSteward,{cast:false});
  add(new THREE.SphereGeometry(.26,10,8),hullRedMat,vx,DECK+1.36,-2.35,gSteward,{cast:false});}
 const smoke=makeSmoke(gSteward,[[-2.9,DECK+5.0,-5.4,1.4],[-3.3,DECK+5.8,-5.4,1.8]]);smokesAll.push(smoke);
 gull(gSteward,-3.6,DECK+5.6,-9,.8);gull(gSteward,4.2,DECK+6.3,-11,.65);
 // tray (animated to follow Poon)
 tray2=new THREE.Group();tray2.scale.setScalar(.72);gSteward.add(tray2);
 add(new THREE.CylinderGeometry(.62,.55,.07,20),tinMat,0,0,0,tray2,{cast:false});
 add(new THREE.CylinderGeometry(.17,.13,.3,12),pgWhite,-.28,.18,0,tray2,{cast:false});
 add(new THREE.CylinderGeometry(.15,.11,.24,12),pgWhite,.22,.15,.14,tray2,{cast:false});
 add(new THREE.SphereGeometry(.2,12,8),toon({color:'#c8ccd2'}),.05,.16,-.22,tray2,{cast:false}).scale.y=.72;
 add(tbox(.34,.07,.24,1),biscuitMat,-.05,.08,.3,tray2,{cast:false});}
// S3 submarine + torpedoes
const gSub=grp(120,0);let sub3,ship3,torp3a,torp3b;
{sea(gSub);sub3=submarine(gSub,-1.95,1.2,.78);ship3=ship(gSub,2.3,-6.8,.58);
 torp3a=torpedo(gSub);torp3a.scale.setScalar(1.5);torp3b=torpedo(gSub);torp3b.scale.setScalar(1.5);
 for(const px of[-.75,.75])add(tbox(.12,1.45,.12,1),pgWoodD,px,DECK+.42,4.7,gSub,{cast:false});
 wallSign('23 NOV 1942',1.95,.52,0,DECK+1.28,4.8,gSub);
 gull(gSub,-3.8,DECK+5.4,-9,.8);gull(gSub,4.0,DECK+6.0,-12,.65);}
// S4 sinking (tasteful, no bodies)
const gSink=grp(180,0);let ship4,ring4;
{sea(gSink);ship4=ship(gSink,.4,-6.8,.85);
 raft(gSink,2.9,1.4,.8,false);
 barrel(gSink,-3.3,2.4,.9,DECK-.3);
 for(const[dx,dz,ry]of[[-2.6,.6,.5],[2.2,3.4,-.4],[-1.8,4.2,.9]]){const pl=add(tbox(1.7,.12,.42,1),pgWood,dx,DECK+.1,dz,gSink,{cast:false});pl.rotation.y=ry;}
 ring4=new THREE.Group();ring4.position.set(-.4,DECK+.18,2.6);gSink.add(ring4);
 const ring=add(new THREE.TorusGeometry(.78,.21,10,26),lifeMat,0,0,0,ring4,{cast:false});ring.rotation.x=Math.PI/2;
 for(let i=0;i<4;i++){const a=i*Math.PI/2+.4;add(tbox(.34,.24,.3,1),pgWhite,Math.cos(a)*.78,.05,Math.sin(a)*.78,ring4,{cast:false});}
 gull(gSink,-3.9,DECK+5.2,-10,.75);gull(gSink,3.9,DECK+5.9,-12,.6);}
// S5 swim to raft / haul aboard
const gRaft=grp(0,60);let raft5,wake5;
{sea(gRaft);raft5=raft(gRaft,.8,.1,1.08);
 barrel(gRaft,-3.5,3.0,.85,DECK-.25);
 for(const[dx,dz,ry]of[[-2.9,.2,.6],[3.4,3.6,-.5]]){const pl=add(tbox(1.6,.12,.4,1),pgWood,dx,DECK+.1,dz,gRaft,{cast:false});pl.rotation.y=ry;}
 wake5=new THREE.Group();gRaft.add(wake5);
 for(let i=0;i<3;i++){const r=add(new THREE.TorusGeometry(.65+i*.34,.045,7,30),foamMat2,0,0,0,wake5,{cast:false});
  r.rotation.x=Math.PI/2;r.userData.ndSkip=true;r.userData.phase=i*.33;}
 gull(gRaft,-3.6,DECK+4.9,-7,.85);gull(gRaft,3.7,DECK+5.6,-9,.7);}
// S6 supplies close-up
const gSup=grp(60,60);let raft6;
{sea(gSup);raft6=raft(gSup,.45,.1,1.18);
 supplies(gSup,1.2,DECK+.55,1.35,.95);
 gull(gSup,-3.7,DECK+5.0,-8,.8);gull(gSup,3.8,DECK+5.7,-10,.65);}
// S7 fishing
const gFish=grp(120,60);let raft7,fishSmall,fishBig,line7,splash7;
{sea(gFish);raft7=raft(gFish,-.35,.0,1.1);
 line7=add(new THREE.CylinderGeometry(.018,.018,1,6),pgDark,0,0,0,gFish,{cast:false});
 fishSmall=fish(gFish,.7,fishMat);fishBig=fish(gFish,1.0,fish2Mat);
 splash7=new THREE.Group();splash7.position.set(1.85,DECK+.12,1.7);gFish.add(splash7);
 for(let i=0;i<3;i++){const r=add(new THREE.TorusGeometry(.45+i*.3,.04,7,28),foamMat2,0,0,0,splash7,{cast:false});
  r.rotation.x=Math.PI/2;r.userData.ndSkip=true;r.userData.phase=i*.33;}
 const caught=fish(gFish,.5,fishMat);caught.position.set(-1.55,DECK+.68,1.05);caught.rotation.z=.25;
 gull(gFish,-3.8,DECK+5.1,-8,.8);gull(gFish,3.9,DECK+5.8,-11,.62);}
// S8 seagull + rain canopy
const gRain=grp(180,60);let raft8,gull8,canopy8,cup8;
{sea(gRain,seaDeepMat);raft8=raft(gRain,-.25,.0,1.12);
 canopy8=new THREE.Group();canopy8.position.set(.75,DECK,.15);gRain.add(canopy8);
 for(const[px,pz,ph]of[[-1.05,-.95,2.15],[1.05,-.95,1.75],[-1.05,.95,2.15],[1.05,.95,1.75]])
  add(new THREE.CylinderGeometry(.045,.045,ph,8),pgWoodD,px,ph/2+.4,pz,canopy8,{cast:false});
 const canvasTop=add(tbox(2.35,.06,2.15,1),canvasMat,0,2.42,0,canopy8);canvasTop.rotation.z=-.17;
 add(tbox(2.35,.16,.06,1),lifeMat,0,2.28,1.08,canopy8,{cast:false}).rotation.z=-.17;
 // lifejacket hanging on pole
 const lj=new THREE.Group();lj.position.set(1.08,1.5,1.02);lj.scale.setScalar(.82);canopy8.add(lj);
 add(tbox(.52,.72,.16,1),lifeMat,0,0,0,lj,{cast:false});
 add(tbox(.56,.14,.18,1),pgWhite,0,.08,0,lj,{cast:false});
 cup8=new THREE.Group();cup8.position.set(1.72,DECK+.5,1.5);gRain.add(cup8);
 add(new THREE.CylinderGeometry(.3,.23,.48,14),tinMat,0,.24,0,cup8,{cast:false});
 add(new THREE.CylinderGeometry(.27,.27,.05,14),toon({color:'#7ab8d8'}),0,.47,0,cup8,{cast:false});
 for(let i=0;i<4;i++){const d=add(new THREE.SphereGeometry(.055,8,6),
  new THREE.MeshBasicMaterial({color:'#bfe0f2',transparent:true,opacity:.9,fog:false}),1.72,DECK+2.1,1.5,gRain,{cast:false});
  d.userData.ndSkip=true;d.userData.phase=i*.25;dripsAll.push(d);}
 for(let i=0;i<7;i++){const rp=new THREE.Mesh(new THREE.PlaneGeometry(7.5,7.5),rainMat());
  rp.position.set(-3.6+i*1.2,DECK+3.6,-1.2+(i%3)*1.5);rp.userData.ndSkip=true;rp.userData.phase=i*.17;
  gRain.add(rp);rainsAll.push(rp);}
 gull8=gull(gRain,3.2,DECK+4.8,-1,.9);
 const gullSit=gull(gRain,-1.55,DECK+.78,1.15,.75,false);gullSit.rotation.y=.5;}
// S9 Brazilian fishing boat rescue
const gRescue=grp(0,120);let raft9,boat9;
{sea(gRescue);
 // green coast: sand strip, hills, palms
 ground(gRescue,90,7,sandMat2,0,-16.5,DECK+.12);
 hill(gRescue,-13,-24,13,7,coastMat);hill(gRescue,2,-26,15,8.5,coast2Mat);hill(gRescue,15,-24,12,6.5,coastMat);
 for(const[px,pz,ps]of[[-7.5,-14.5,1.55],[-4.8,-15.2,1.3],[5.2,-14.8,1.5],[8.1,-15.4,1.25],[.8,-15.6,1.35]])palm(gRescue,px,pz,ps,DECK+.15);
 raft9=raft(gRescue,-2.05,.9,.95);
 boat9=new THREE.Group();boat9.position.set(1.35,DECK,-.9);gRescue.add(boat9);
 const bsh=new THREE.Shape();bsh.moveTo(-2.9,.1);bsh.lineTo(2.2,.1);bsh.lineTo(3.15,1.0);bsh.lineTo(2.95,1.45);bsh.lineTo(-2.65,1.45);bsh.lineTo(-3.05,.85);bsh.closePath();
 add(new THREE.ExtrudeGeometry(bsh,{depth:1.9,bevelEnabled:false}),toon({color:'#7a4a2e'}),0,0,-.95,boat9);
 add(tbox(5.9,.18,2.05,2),pgWood,0,1.5,0,boat9);
 add(tbox(5.7,.3,1.95,2),toon({color:'#3a7a6a'}),-.05,.42,0,boat9,{cast:false});
 add(tbox(1.7,1.25,1.55,1),superMat,-1.75,2.2,0,boat9);
 const broof=add(tbox(1.95,.14,1.8,1),hullRedMat,-1.75,2.9,0,boat9,{cast:false});broof.rotation.z=.06;
 for(let i=0;i<2;i++){const win=add(tbox(.42,.5,.06,1),pgWinDay,-2.15+i*.8,2.35,.8,boat9,{cast:false});win.userData.ndSkip=true;}
 add(new THREE.CylinderGeometry(.06,.09,4.6,8),pgWoodD,.75,3.7,0,boat9);
 strut([.75,5.95,0],[2.85,1.65,0],.022,pgDark,boat9);
 strut([.75,5.95,0],[-2.5,2.95,0],.022,pgDark,boat9);
 flag(boat9,.75,5.8,0,'#3a9a4a',.95);
 // net draped, crates, barrels, coiled rope, fish baskets
 const net=add(tbox(1.5,1.05,.06,1),toon({color:'#c8b898'}),2.15,1.05,1.02,boat9,{cast:false});net.rotation.z=.12;
 for(let i=0;i<4;i++)add(tbox(1.5,.045,.03,1),pgDark,2.15,.68+i*.26,1.07,boat9,{cast:false});
 crate(boat9,2.55,1.59,-.55,.72,.2);barrel(boat9,-2.65,.62,.75,1.59);
 const coil=add(new THREE.TorusGeometry(.4,.11,8,20),toon({color:'#c8a878'}),1.65,1.68,-.55,boat9,{cast:false});coil.rotation.x=Math.PI/2;
 raftsAll.push(boat9);boat9.userData={x0:1.35,z0:-.9,s:1};
 for(const px of[-.8,.8])add(tbox(.12,1.5,.12,1),pgWoodD,px,DECK+.45,4.8,gRescue,{cast:false});
 wallSign('5 APR 1943',1.9,.54,0,DECK+1.3,4.9,gRescue);
 gull(gRescue,-4.0,DECK+5.3,-9,.8);gull(gRescue,4.2,DECK+6.0,-11,.65);}
// S10 medal palace
const gMedal=grp(60,120);let medal10,spark10;
{interior2(gMedal);
 // throne chair right, side table with cushion centre
 add(tbox(1.15,.16,1.05,1),curtainMat,3.15,DECK+.78,-2.7,gMedal);
 add(tbox(1.15,2.3,.16,1),curtainMat,3.15,DECK+1.9,-3.18,gMedal);
 add(tbox(1.35,.32,.2,1),goldMat2,3.15,DECK+3.15,-3.18,gMedal,{cast:false});
 add(new THREE.SphereGeometry(.2,12,9),goldMat2,3.15,DECK+3.48,-3.18,gMedal,{cast:false});
 for(const lx of[-.45,.45])for(const lz of[-.4,.4])add(tbox(.11,.78,.11,1),pgWoodD,3.15+lx,DECK+.39,-2.7+lz,gMedal,{cast:false});
 add(tbox(1.25,.12,.95,1),pgWoodD,.15,DECK+.92,1.15,gMedal);
 for(const lx of[-.5,.5])for(const lz of[-.35,.35])add(tbox(.1,.92,.1,1),pgWoodD,.15+lx,DECK+.46,1.15+lz,gMedal,{cast:false});
 const cushion=add(new THREE.SphereGeometry(.48,14,10),curtainMat,.15,DECK+1.06,1.15,gMedal,{cast:false});cushion.scale.set(1.15,.38,.85);
 // medal: gold disc + ribbon (animated cushion -> chest)
 medal10=new THREE.Group();gMedal.add(medal10);
 const disc=add(new THREE.CylinderGeometry(.155,.155,.06,24),goldMat2,0,0,0,medal10,{cast:false});disc.rotation.x=Math.PI/2;
 const discIn=add(new THREE.CylinderGeometry(.105,.105,.075,24),toon({color:'#c8922a'}),0,0,0,medal10,{cast:false});discIn.rotation.x=Math.PI/2;
 add(new THREE.SphereGeometry(.045,10,8),pgRed,0,0,.05,medal10,{cast:false});
 const rib=add(tbox(.18,.26,.04,1),ribbonMat,0,.24,-.02,medal10,{cast:false});
 add(tbox(.18,.08,.045,1),goldMat2,0,.41,-.02,medal10,{cast:false});
 spark10=[];
 for(let i=0;i<8;i++){const sp=add(new THREE.SphereGeometry(.045,7,6),
  new THREE.MeshBasicMaterial({color:'#ffe89a',transparent:true,opacity:0,fog:false}),0,0,0,gMedal,{cast:false});
  sp.userData.ndSkip=true;sp.userData.phase=i*.79;spark10.push(sp);}
 crate(gMedal,-3.9,DECK,2.6,.8,.2);
 const vase=add(new THREE.CylinderGeometry(.17,.25,.58,10),toon({color:'#7a4a6a'}),-3.7,DECK+1.2,-2.3,gMedal,{cast:false});
 add(tbox(1.0,.12,.85,1),pgWood,-3.7,DECK+.88,-2.3,gMedal);
 for(let i=0;i<5;i++)add(new THREE.SphereGeometry(.1,8,6),toon({color:'#e8a8b8'}),-3.88+i*.09,DECK+1.66+(i%2)*.13,-2.3,gMedal,{cast:false});}
const pgGroups={hook:gHook,steward:gSteward,sub:gSub,sinking:gSink,raft:gRaft,supplies:gSup,fishing:gFish,rain:gRain,rescue:gRescue,medal:gMedal};

// unused in this short; kept so renderFrame helmetState() has a target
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
  const rb = .07 * Math.sin(f * .12);
  for (const w of wavesAll) w.position.y = w.userData.y0 + Math.sin(f * (S.id==='hook'?.24:.13) + w.userData.phase) * (S.id==='hook'?.17:.09);
  for (const fo of foamsAll) { fo.position.x = fo.userData.x0 + Math.sin(f * .03 + fo.userData.phase * 6) * .55;
    fo.position.y = DECK + .06 + Math.sin(f * .14 + fo.userData.phase * 9) * .03;
    const sc = 1 + Math.sin(f * .1 + fo.userData.phase * 7) * .18; fo.scale.set(sc, 1, sc); }
  for (const g of gullsAll) { const flap = g.userData.fly ? Math.sin(f * .42 + g.userData.phase) * .55 : Math.sin(f * .08 + g.userData.phase) * .06;
    g.userData.wings.forEach(wg => wg.rotation.x = wg.userData.side * flap);
    if (g.userData.fly && g !== gull8) { g.position.x = g.userData.x0 + Math.sin(f * .021 + g.userData.phase) * 1.6;
      g.position.y = g.userData.y0 + Math.sin(f * .09 + g.userData.phase) * .35; g.rotation.y = Math.cos(f * .021 + g.userData.phase) * .5; } }
  for (const fl of flagsAll) { fl.rotation.y = Math.sin(f * .16) * .28; fl.rotation.z = Math.sin(f * .23) * .07; }
  for (const r of raftsAll) { r.position.y = DECK + rb; r.rotation.z = Math.sin(f * .09) * .02; r.rotation.x = Math.sin(f * .1 + 1) * .015; }
  const puff = (list, op, sc = 1) => list.forEach((m, i) => {
    m.children.forEach(c => c.material.opacity = op);
    const cyc = ((f * 0.012 + i * 0.37) % 1 + 1) % 1;
    m.scale.setScalar(m.userData.baseScale * sc * (0.8 + cyc * 0.55)); });
  for (const sm of smokesAll) puff(sm, .42, .8);
  if (S.id === 'steward') { tray2.position.set(-1.3 + u * 2.4, DECK + 1.18 + Math.abs(Math.sin(f * .28)) * .05, 2.55); tray2.rotation.z = Math.sin(f * .28) * .04; }
  if (S.id === 'sub') {
    sub3.position.y = DECK + Math.sin(f * .1) * .06; sub3.rotation.z = Math.sin(f * .08) * .012;
    ship3.position.y = DECK + Math.sin(f * .1 + 2) * .05; ship3.rotation.z = Math.sin(f * .07) * .008;
    const torp = (g, delay, z0, z1) => { const t = clamp01(u * 1.35 - delay);
      g.position.set(-.2 + t * 2.2, DECK + .2 + Math.sin(f * .3 + delay * 9) * .03, z0 + t * (z1 - z0));
      g.rotation.y = Math.atan2(-(z1 - z0), 2.2); g.visible = t > 0; };
    torp(torp3a, 0, 2.0, -4.4); torp(torp3b, .3, 3.4, -2.4);
  }
  if (S.id === 'sinking') { const sink = clamp01(u * 1.15);
    ship4.position.y = DECK - sink * 1.55; ship4.rotation.z = -sink * .21 + Math.sin(f * .09) * .01;
    ship4.rotation.x = sink * .05;
    ring4.position.y = DECK + .18 + Math.sin(f * .15) * .08; ring4.rotation.z = Math.sin(f * .11) * .05; }
  if (S.id === 'raft') { const c = clamp01(u * 1.25);
    wake5.position.set(-1.7 + c * 1.5, DECK + .1, 1.5 - c * .7);
    wake5.children.forEach(r => { const cyc = ((f * .02 + r.userData.phase) % 1 + 1) % 1;
      const sc = .7 + cyc * .9; r.scale.set(sc, sc, 1); r.material.opacity = .85 * (1 - cyc * .7); }); }
  if (S.id === 'fishing') {
    const arc = (g, t0, t1, h) => { const t = clamp01((u - t0) / (t1 - t0));
      const vis = u >= t0 && u <= t1; g.visible = vis; if (!vis) return;
      g.position.set(1.75 - t * .5, DECK + .25 + Math.sin(t * Math.PI) * h, 1.85 - t * .3);
      g.rotation.z = Math.cos(t * Math.PI) * .85; };
    arc(fishSmall, .05, .45, 1.1); arc(fishBig, .5, .98, 1.45);
    // line from Poon's hands to the splash point
    const a = new THREE.Vector3(.15, DECK + 1.72 + rb, .55), b = new THREE.Vector3(1.85, DECK + .3, 1.7);
    const d = b.clone().sub(a), len = d.length();
    line7.position.copy(a).addScaledVector(d, .5); line7.scale.set(1, len, 1);
    line7.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    splash7.children.forEach(r => { const cyc = ((f * .025 + r.userData.phase) % 1 + 1) % 1;
      const sc = .7 + cyc * 1.1; r.scale.set(sc, sc, 1); r.material.opacity = .85 * (1 - cyc * .7); });
  }
  if (S.id === 'rain') {
    const land = clamp01(u * 1.5), e = land * land * (3 - 2 * land);
    gull8.position.set(3.2 - e * 1.95, DECK + 4.8 - e * 3.75 + Math.sin(f * .3) * .06 * (1 - e), -1 + e * 2.9);
    gull8.rotation.y = -.5 + e * .9;
    gull8.userData.fly = land < 1;
    for (const rp of rainsAll) { const cyc = ((f * .045 + rp.userData.phase) % 1 + 1) % 1;
      rp.position.y = DECK + 5.2 - cyc * 3.4; rp.material.opacity = .55 + Math.sin(f * .2 + rp.userData.phase * 9) * .15; }
    for (const d of dripsAll) { const cyc = ((f * .03 + d.userData.phase) % 1 + 1) % 1;
      d.position.y = DECK + 2.05 - cyc * 1.05; d.material.opacity = .9 * (1 - cyc * .4); }
    canopy8.rotation.z = Math.sin(f * .09) * .012;
  }
  if (S.id === 'medal') { const pin = clamp01((u - .25) / .35), e = pin * pin * (3 - 2 * pin);
    medal10.position.set(.15 - e * .53, DECK + 1.28 + e * .04 + Math.sin(pin * Math.PI) * .18, 1.3 - e * .12);
    medal10.rotation.y = Math.sin(f * .07) * .08 * (1 - e * .6);
    const ms = 1 + e * .25; medal10.scale.setScalar(ms);
    spark10.forEach(sp => { const a = f * .06 + sp.userData.phase;
      sp.position.set(medal10.position.x + Math.cos(a) * .32, medal10.position.y + Math.sin(a * 1.3) * .3, medal10.position.z + .2);
      sp.material.opacity = e * (.35 + .4 * Math.abs(Math.sin(f * .14 + sp.userData.phase))); });
  }
  motesAll2.forEach(m => { m.position.y += Math.sin(f * 0.05 + m.userData.phase) * 0.0035;
    m.position.x += Math.cos(f * 0.04 + m.userData.phase) * 0.0025; });
  const outdoor = S.id !== 'medal';
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    if (c.visible) { c.material.opacity = S.id === 'rain' ? 0.8 : 0.55; c.material.color.set(S.id === 'rain' ? '#9aa8b4' : '#ffffff'); }
  }
  moonMesh.visible = false;
  const glowAt = { hook:[0,7,5,0.9], steward:[60,6,5,0.9], sub:[120,8,5,0.9], sinking:[180,6,5,0.9],
    raft:[0,6,66,0.9], supplies:[60,6,66,0.9], fishing:[120,6,66,0.9], rain:[180,6,66,0.85],
    rescue:[0,7,126,0.9], medal:[60,6.5,126,1.1] }[S.id];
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


