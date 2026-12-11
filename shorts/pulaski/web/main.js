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






// ---- Ed Pulaski world ----
// Stations DECK=2 (60-grid): hook(0,0) firestorm(60,0) lead(120,0) blankets(180,0)
// run(0,60) five(60,60) wake(120,60) tool(180,60) carry(0,120) patent(60,120) prize(120,120)
const pkRock=texM(P.slabRock(21),3,2,'#8a7a68'),pkRockD=texM(P.slabRock(22),3,2,'#6e6050'),
pkMouthRock=texM(P.stone(4),2,2,'#8a7a62'),pkRockL=texM(P.slabRock(21),3,2,'#a89070'),
pkTunnelFloor=texM(P.dirt(7),14,8,'#a88058'),
pkDirt=texM(P.dirt(7),14,8,'#8a6a48'),pkScorch=texM(P.dirt(7),14,8,'#4a3828'),
pkGrass=texM(P.grass(6),18,10,'#6a8a4c'),pkWood=texM(P.planks(1),3,2,'#9a6a42'),
pkWoodD=texM(P.planks(1),2,2,'#6e4a2e'),pkWall=texM(P.plaster(8,36),4,2,'#e6d8bc'),
pkWall2=texM(P.plaster(18,30),3,2,'#d8c4a0'),pkIron=toon({color:'#3a3a40'}),
pkDark=toon({color:'#2a2420'}),pkBrass=toon({color:'#c9a24a'}),
pkChar=toon({color:'#241c14'}),pkBlanket=toon({color:'#6a6a8a'}),pkBlanket2=toon({color:'#5a5a74'}),
pkCream=toon({color:'#e8dcc0'}),pkWhite=toon({color:'#f4f1e6'}),pkRed=toon({color:'#b03030'}),
pkGlass=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
pkGlassDay=new THREE.MeshBasicMaterial({color:'#bcd8e8',fog:true}),
pkEmber=new THREE.MeshBasicMaterial({color:'#ff8c28',fog:false}),
pkEmber2=new THREE.MeshBasicMaterial({color:'#ffc838',fog:false}),
pkMorning=new THREE.MeshBasicMaterial({color:'#ffe8b8',fog:false,transparent:true,opacity:0.28}),
pkCloud=toon({color:'#ffffff'}),pkCloud2=toon({color:'#e2ecf4'});
const pkDyn={flames:{},smoke:{},embers:[],lanterns:[],blankets:[],drips:[],birds:[],clouds:[]};
const pkCloudPuff=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 for(const[cx,cy,cz,cr]of[[0,0,0,1.1],[1.0,-.12,.2,.8],[-1.0,-.1,-.1,.85],[.4,.38,-.3,.75],[-.45,.32,.25,.7]]){
  const m=add(new THREE.SphereGeometry(cr,12,9),cx>0?pkCloud2:pkCloud,cx,cy,cz,g,{cast:false});m.scale.y=.62;}
 g.userData.x0=x;g.userData.phase=x*.7+z;pkDyn.clouds.push(g);return g;};
const pkSky=(p,fire=false)=>{pkCloudPuff(p,-7.5,DECK+9.2,-17,1.15);pkCloudPuff(p,6.8,DECK+10,-18,1.3);pkCloudPuff(p,.5,DECK+11,-20,1.45);
 if(!fire)for(let i=0;i<3;i++){const bd=bird(p,-4+i*3.8,DECK+6.3+(i%2)*.7,-9-i,.85);
  bd.userData.x0=-4+i*3.8;bd.userData.y0=DECK+6.3+(i%2)*.7;bd.userData.phase=i*2.1;pkDyn.birds.push(bd);}};
// a wall of flame along x at depth z (makeFlames spots, deterministic sizes)
const pkFireWall=(p,z,w=16,n=10,y=DECK+0.1)=>{const spots=[];
 for(let i=0;i<n;i++){const x=-w/2+(i+0.5)*(w/n);spots.push([x,y,z,1.2+((i*37)%10)/10*0.6]);}
 return makeFlames(p,spots);};
const pkSmokeCol=(p,spots)=>makeSmoke(p,spots);
// rising embers: tiny orange dots cycling upward (deterministic phases)
const pkEmbers=(p,n,x0,x1,z,baseY=DECK+0.5)=>{const out=[];
 for(let i=0;i<n;i++){const m=add(new THREE.SphereGeometry(.08+(i%3)*.03,6,5),i%2?pkEmber:pkEmber2,x0+(i/(n-1))*(x1-x0),baseY,z,p,{cast:false});
  m.userData.ndSkip=true;m.userData.phase=(i*0.37)%1;m.userData.x0=x0+(i/(n-1))*(x1-x0);m.userData.y0=baseY;m.userData.z0=z;out.push(m);}
 pkDyn.embers.push(...out);return out;};
// a burning pine: green pine + flame tongues at base and crown
const pkBurnPine=(p,x,z,s=1)=>{pine(p,x,z,s);
 const fl=makeFlames(p,[[x,DECK+0.3,z,1.1*s],[x,DECK+1.8*s,z,0.9*s]]);
 pkDyn.flames['burn'+x+'_'+z]=fl;return fl;};
// tunnel mouth in a rock face (for outdoor shots): dark opening + rock frame
const pkMouth=(p,x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 add(tbox(1.6,4.6,1.2,2),pkMouthRock,-2.9,2.3,0,g,{cast:false});
 add(tbox(1.6,4.6,1.2,2),pkMouthRock,2.9,2.3,0,g,{cast:false});
 add(tbox(7.4,1.4,1.2,2),pkMouthRock,0,4.6,0,g,{cast:false});
 const dark=add(tbox(4.2,3.4,0.2,1),pkDark,0,1.7,-0.4,g,{cast:false});dark.userData.ndSkip=true;
 for(const[rx,rz,rs]of[[-4.4,0.8,1.0],[4.6,0.6,0.85],[-3.8,-0.9,0.7]])rock(g,rx,0.2,rz,rs);
 return g;};
// ---- the mine tunnel interior (S4/S5/S6/S7): complete — floor, rock walls, ceiling, timbers, lanterns
const pkTunnel=(p,{blankets=true,key='tun'}={})=>{
 ground(p,9,18,pkTunnelFloor,0,-1.5,DECK);
 add(tbox(1.2,4.6,16,2),pkMouthRock,-3.9,DECK+2.3,-2,p,{cast:false});
 add(tbox(1.2,4.6,16,2),pkMouthRock,3.9,DECK+2.3,-2,p,{cast:false});
 add(tbox(9,0.7,16,2),pkWoodD,0,DECK+4.75,-2,p,{cast:false});
 add(tbox(9,4.6,1.2,2),pkMouthRock,0,DECK+2.3,-10,p,{cast:false});
 for(const tz of[-8,-5,-2,1,4]){
  for(const sx of[-1,1])add(tbox(0.35,3.6,0.35,1),pkWoodD,sx*2.9,DECK+1.8,tz,p,{cast:false});
  add(tbox(6.2,0.35,0.35,1),pkWoodD,0,DECK+3.7,tz,p,{cast:false});}
 // entrance rock face around the opening (x -3.5..3.5, y DECK..DECK+4.0)
 add(tbox(2.2,5.2,1.4,2),pkMouthRock,-4.6,DECK+2.6,6.8,p,{cast:false});
 add(tbox(2.2,5.2,1.4,2),pkMouthRock,4.6,DECK+2.6,6.8,p,{cast:false});
 add(tbox(11.4,1.8,1.4,2),pkMouthRock,0,DECK+4.9,6.8,p,{cast:false});
 ground(p,26,8,pkDirt,0,10,DECK);
 rock(p,-6,DECK+0.2,9,1.1);rock(p,6.5,DECK+0.2,9.5,0.9);
 rock(p,-0.9,DECK+0.15,8.8,0.65);rock(p,1.3,DECK+0.15,9.3,0.5);
 // lanterns hanging from the beams (warm glow, flicker in worldState)
 const lants=[];
 for(const[lx,lz]of[[-1.5,-2],[1.5,-5],[-1.5,1],[1.5,1]]){
  const g=new THREE.Group();g.position.set(lx,DECK+3.5,lz);p.add(g);
  strut([0,0,0],[0,0.5,0],0.03,pkIron,g);
  add(tbox(0.34,0.42,0.34,1),pkIron,0,-0.15,0,g,{cast:false});
  const gl=add(tbox(0.24,0.3,0.24,1),pkGlass,0,-0.15,0,g,{cast:false});gl.userData.ndSkip=true;
  const halo=add(new THREE.SphereGeometry(0.28,10,8),new THREE.MeshBasicMaterial({color:'#ffd880',transparent:true,opacity:0.10,fog:false}),0,-0.15,0,g,{cast:false});
  halo.userData.ndSkip=true;lants.push({mat:gl.material,halo:halo.material,ph:lx});}
 pkDyn.lanterns.push(...lants);
 // wet blankets across the upper entrance (lower third stays open so the men read)
 if(blankets){
  strut([-3.3,DECK+4.15,6.2],[3.3,DECK+4.15,6.2],0.04,pkWoodD,p);
  const bl=[];
  for(let i=0;i<2;i++){const bx=[-1.8,0.6][i];
   const b=add(tbox(1.7,1.3,0.08,1),i%2?pkBlanket:pkBlanket2,bx,DECK+3.45,6.2,p,{cast:false});
   add(tbox(1.7,0.07,0.02,1),i%2?pkBlanket2:pkBlanket,bx,DECK+3.45,6.26,p,{cast:false});
   add(tbox(1.7,0.09,0.02,1),pkCream,bx,DECK+2.85,6.26,p,{cast:false});
   b.userData.baseY=DECK+3.45;b.userData.phase=i*0.8;bl.push(b);
   const d=add(new THREE.SphereGeometry(0.03,6,5),new THREE.MeshBasicMaterial({color:'#7ab8e8',fog:false,transparent:true,opacity:0.5}),bx,DECK+2.7,6.35,p,{cast:false});
   d.userData.ndSkip=true;d.userData.phase=i*0.33;d.userData.y0=DECK+2.75;pkDyn.drips.push(d);}
  pkDyn.blankets.push(...bl);}
 // fire licking at the entrance edges (seen from inside, low and to the sides)
 const ef=makeFlames(p,[[-4.4,DECK+0.1,7.2,1.0],[4.4,DECK+0.1,7.2,1.1],[-3.6,DECK+0.1,7.4,0.8]]);
 pkDyn.flames['entrance_'+key]=ef;
 return p;};
// ---- interior room shell (workshop / office): floor, 3 walls, ceiling + beams, window. Open front (camera side).
const pkRoom=(p,{winMat=null}={})=>{
 ground(p,14,13,texM(P.planks(1),8,6,'#a87c50'),0,0.5,DECK);
 add(tbox(14,6,0.4,2),pkWall,0,DECK+3,-6,p,{cast:false});
 add(tbox(0.4,6,13,2),pkWall2,-7,DECK+3,0,p,{cast:false});
 add(tbox(0.4,6,13,2),pkWall2,7,DECK+3,0,p,{cast:false});
 add(tbox(14,0.4,13,1),pkWoodD,0,DECK+6,0,p,{cast:false});
 for(let i=0;i<4;i++)add(tbox(0.3,0.35,13,1),pkWoodD,-5.25+i*3.5,DECK+5.8,0,p,{cast:false});
 // window on the back wall (left of centre) with warm/day glow + cross frame
 add(tbox(1.9,2.6,0.14,1),pkWoodD,-3.2,DECK+3.8,-5.78,p,{cast:false});
 const win=add(tbox(1.65,2.35,0.06,1),winMat||pkGlassDay,-3.2,DECK+3.8,-5.7,p,{cast:false});win.userData.ndSkip=true;
 add(tbox(0.08,2.35,0.05,1),pkWoodD,-3.2,DECK+3.8,-5.66,p,{cast:false});
 add(tbox(1.65,0.08,0.05,1),pkWoodD,-3.2,DECK+3.8,-5.66,p,{cast:false});
 // framed picture on the back wall (right)
 add(tbox(1.5,1.9,0.1,1),pkBrass,2.8,DECK+3.9,-5.78,p,{cast:false});
 add(tbox(1.25,1.65,0.06,1),toon({color:'#7a8aa8'}),2.8,DECK+3.9,-5.72,p,{cast:false});
 add(new THREE.SphereGeometry(0.3,12,9),toon({color:'#5a7a4c'}),2.8,DECK+3.7,-5.68,p,{cast:false});
 // rug
 ground(p,4.4,2.8,texM(P.rugPattern(40),2,1),0,3.6,DECK+0.03);
 return p;};
const pkDesk=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(3.0,0.14,1.2,1),pkWoodD,0,1.02,0,g);
 for(const[lx,lz]of[[-1.35,0.45],[1.35,0.45],[-1.35,-0.45],[1.35,-0.45]])add(tbox(0.14,1.0,0.14,1),pkWoodD,lx,0.5,lz,g,{cast:false});
 add(tbox(1.1,0.9,0.1,1),pkWoodD,0.7,0.5,-0.5,g,{cast:false}); // drawer front
 return g;};
const pkLamp=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(new THREE.CylinderGeometry(0.16,0.2,0.08,12),pkBrass,0,0.04,0,g,{cast:false});
 add(new THREE.CylinderGeometry(0.03,0.03,0.55,8),pkBrass,0,0.32,0,g,{cast:false});
 const sh=add(new THREE.ConeGeometry(0.34,0.34,12,1,true),toon({color:'#2e5a3a'}),0,0.66,0,g,{cast:false});sh.material.side=THREE.DoubleSide;
 const gl=add(new THREE.SphereGeometry(0.16,10,8),pkGlass,0,0.52,0,g,{cast:false});gl.userData.ndSkip=true;
 return g;};
const pkShelf=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(2.4,3.4,0.55,1),pkWoodD,0,1.7,0,g);
 const cols=['#b03030','#3a6a9e','#5a8a4c','#d8a860','#6a4a7a','#8a5a3a'];
 for(let r=0;r<3;r++)for(let i=0;i<6;i++)
  add(tbox(0.16,0.62,0.34,1),toon({color:cols[(i+r)%6]}),-0.95+i*0.38,0.75+r*1.0,0.3,g,{cast:false});
 return g;};
// a pulaski tool leaning on a stump (3D prop for S9 foreground)
const pkToolProp=(p,x,z,ry=0,lean=0.3)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;g.rotation.z=lean;p.add(g);
 const h=add(new THREE.CylinderGeometry(0.045,0.05,1.5,8),pkWood,0,0.75,0,g);h.rotation.z=0;
 add(tbox(0.5,0.16,0.06,1),pkIron,0,1.5,0,g,{cast:false});
 const bl=add(tbox(0.34,0.2,0.05,1),toon({color:'#c9cfd6'}),0.36,1.5,0,g,{cast:false});bl.rotation.z=-0.4;
 return g;};

// S1 hook — tunnel mouth + fire ridge behind, Pulaski with revolver in front
const gHook=grp(0,0);
{ground(gHook,30,12,pkGrass,0,3.4,DECK);ground(gHook,12,3.4,pkDirt,0,2.6,DECK+0.02);
 pkMouth(gHook,0,-4.5);
 pkDyn.flames.hookRidge=pkFireWall(gHook,-9,18,8,DECK+0.1);
 pkDyn.smoke.hook=pkSmokeCol(gHook,[[-6,DECK+6,-9,3],[-1,DECK+7,-10,3.4],[5,DECK+6,-9,3]]);
 for(const[tx,tz,ts]of[[-6.2,-2,1.05],[6.4,-3,1.15],[-8.5,2.5,1.2],[8.6,2.2,1]])pine(gHook,tx,tz,ts);
 pkBurnPine(gHook,-7.5,-7,1.1);pkBurnPine(gHook,7.8,-8,1.0);
 hill(gHook,-13,-26,12,4.5);hill(gHook,13,-28,14,5);
 rock(gHook,-4.6,DECK+0.18,2.9,0.55);rock(gHook,4.8,DECK+0.15,3.1,0.45);
 tufts(gHook,9,5,3);
 // shovels leaning on the mouth + bucket + bedrolls
 strut([-3.4,DECK,0.6],[-3.0,DECK+1.7,0.5],0.04,pkWoodD,gHook);
 add(tbox(0.3,0.4,0.06,1),pkIron,-3.0,DECK+1.85,0.5,gHook,{cast:false});
 strut([3.5,DECK,0.7],[3.1,DECK+1.6,0.6],0.04,pkWoodD,gHook);
 add(tbox(0.3,0.4,0.06,1),pkIron,3.1,DECK+1.75,0.6,gHook,{cast:false});
 barrel(gHook,-4.2,3.3,0.9);barrel(gHook,4.4,3.5,0.8);
 const roll=add(new THREE.CylinderGeometry(0.32,0.32,1.3,10),pkBlanket,2.8,DECK+0.32,3.6,gHook,{cast:false});roll.rotation.z=Math.PI/2;
 pkSky(gHook,true);}
// S2 firestorm — wide hillside, wall of flame, burning pines, smoke, embers
const gFire=grp(60,0);
{ground(gFire,34,14,pkScorch,0,3,DECK);
 pkDyn.flames.storm=pkFireWall(gFire,-6,22,12,DECK+0.1);
 pkDyn.flames.stormFg=pkFireWall(gFire,-2.5,20,8,DECK+0.1);
 pkDyn.smoke.storm=pkSmokeCol(gFire,[[-6,DECK+7,-8,5],[2,DECK+8,-9,6],[8,DECK+7,-8,5]]);
 pkEmbers(gFire,20,-10,10,-4);
 pkBurnPine(gFire,-6,-4,1.2);pkBurnPine(gFire,-2,-7,1.0);pkBurnPine(gFire,3,-5,1.15);pkBurnPine(gFire,7,-6,1.05);pkBurnPine(gFire,9,-3,0.9);
 for(const[tx,tz]of[[-11,-2],[11,-3],[-9,4],[10,3]])bareTree(tx,tz,7,1,gFire);
 for(const[tx,tz]of[[-4,3],[5,4],[-7,5]])bareTree(tx,tz,5,1,gFire);
 rock(gFire,-3,DECK+0.2,5,0.9);rock(gFire,4,DECK+0.2,6,0.7);
 {const log=add(new THREE.CylinderGeometry(0.16,0.2,2.2,8),toon({color:'#3a2c1e'}),-1.5,DECK+0.16,4.5,gFire,{cast:false});log.rotation.z=Math.PI/2;log.rotation.y=0.4;}
 hill(gFire,-14,-24,13,3.5,toon({color:'#5a6a42'}));hill(gFire,14,-26,15,4,toon({color:'#647a4a'}));
 rock(gFire,-5,DECK+0.2,4,0.8);rock(gFire,6,DECK+0.2,5,0.7);
 pkSky(gFire,true);}
// S3 lead to tunnel — dirt path to the mouth, fire glow on the ridge behind
const gLead=grp(120,0);
{ground(gLead,30,12,pkGrass,0,3.4,DECK);
 ground(gLead,3.4,13,pkDirt,-0.5,0,DECK+0.02);
 pkMouth(gLead,-1.5,-5.5);
 pkDyn.flames.leadRidge=pkFireWall(gLead,-10,16,7,DECK+0.1);
 pkDyn.smoke.lead=pkSmokeCol(gLead,[[-5,DECK+6,-10,3],[2,DECK+7,-11,3.5],[7,DECK+6,-10,3]]);
 for(const[tx,tz,ts]of[[-6,-3,1.1],[5.5,-4,1.2],[-8,1,1.0],[7.5,0.5,1.15],[-5.5,-7,1.0],[6,-7.5,1.05]])pine(gLead,tx,tz,ts);
 pkBurnPine(gLead,-7,-8,1.0);
 hill(gLead,-12,-24,12,4.5);hill(gLead,12,-26,13,5);
 rock(gLead,-4.2,DECK+0.18,3.4,0.5);rock(gLead,4.4,DECK+0.15,2.8,0.45);
 tufts(gLead,9,5,3);
 pkSky(gLead,true);}
// S4/S5/S6/S7 — the tunnel interior (one builder, four stations)
const gBlankets=grp(180,0);pkTunnel(gBlankets,{blankets:true,key:'blankets'});
const gRun=grp(0,60);pkTunnel(gRun,{blankets:true,key:'run'});
const gFive=grp(60,60);pkTunnel(gFive,{blankets:true,key:'five'});
{wallSign('5',1.1,0.75,1.6,DECK+0.55,1.0,gFive);
 strut([1.6,DECK,1.0],[1.6,DECK+0.55,1.0],0.05,pkWoodD,gFive);}
const gWake=grp(120,60);pkTunnel(gWake,{blankets:true,key:'wake'});
{const mg=add(tbox(3.2,1.0,0.1,1),pkMorning,0,DECK+0.5,6.35,gWake,{cast:false});mg.userData.ndSkip=true;mg.userData.morning=true;pkDyn.morning=mg;
 // blanket rolls occluding the sitting men's legs
 for(const[rx,rz]of[[-1.6,1.4],[0.6,1.6],[1.6,2.0]]){
  const r=add(new THREE.CylinderGeometry(0.45,0.45,1.6,10),pkBlanket,rx,DECK+0.45,rz,gWake,{cast:false});r.rotation.z=Math.PI/2;}}
// S8 invent the tool — workshop interior, complete room
const gTool=grp(180,60);
{pkRoom(gTool,{winMat:pkGlassDay});
 pkDesk(gTool,-0.2,1.2); // workbench (desk builder reused)
 // tools on the bench + a finished pulaski lying flat
 add(tbox(0.5,0.08,0.12,1),pkIron,-0.9,DECK+1.14,1.0,gTool,{cast:false});
 add(new THREE.CylinderGeometry(0.05,0.05,0.5,8),pkWood,0.4,DECK+1.13,1.3,gTool,{cast:false}).rotation.z=Math.PI/2;
 {const h=add(tbox(1.1,0.05,0.06,1),pkWood,0.6,DECK+1.14,1.15,gTool,{cast:false});h.rotation.y=0.25;
  add(tbox(0.34,0.16,0.05,1),pkIron,1.05,DECK+1.14,1.28,gTool,{cast:false});} // finished pulaski lying flat on the bench
 // anvil + forge with glow + tool wall + shelves + barrel/crate
 add(tbox(0.9,0.5,0.4,1),pkIron,-3.5,DECK+1.15,-2,gTool);
 add(tbox(0.7,0.9,0.7,1),pkWoodD,-3.5,DECK+0.45,-2,gTool,{cast:false});
 add(tbox(2.2,1.7,1.2,1),pkRockD,3.8,DECK+0.85,-4.6,gTool,{cast:false});
 const fgl=add(tbox(1.2,0.9,0.1,1),pkGlass,3.8,DECK+0.9,-3.95,gTool,{cast:false});fgl.userData.ndSkip=true;
 pkDyn.flames.forge=makeFlames(gTool,[[3.8,DECK+0.9,-3.9,0.9],[3.4,DECK+0.9,-3.9,0.7]]);
 add(tbox(3.2,2.0,0.08,1),pkWood,0,DECK+3.2,-5.76,gTool,{cast:false}); // tool board
 for(let i=0;i<5;i++){add(tbox(0.1,0.9,0.06,1),pkIron,-1.2+i*0.6,DECK+3.1,-5.7,gTool,{cast:false});
  add(tbox(0.22,0.3,0.05,1),pkWoodD,-1.2+i*0.6,DECK+3.65,-5.7,gTool,{cast:false});}
 pkShelf(gTool,-5.8,-3.5);pkShelf(gTool,5.8,-2.5);
 barrel(gTool,5.6,2.8,0.9);crate(gTool,-5.6,2.6,0.9,0.3);
 // hanging lantern over the bench
 strut([-0.2,DECK+5.8,1.2],[-0.2,DECK+4.8,1.2],0.03,pkIron,gTool);
 const lg=add(tbox(0.3,0.36,0.3,1),pkGlass,-0.2,DECK+4.6,1.2,gTool,{cast:false});lg.userData.ndSkip=true;
 pkDyn.lanterns.push({mat:lg.material,halo:null,ph:0.5});}
// S9 tool carried — forest trail, crew walking with pulaskis
const gCarry=grp(0,120);
{ground(gCarry,30,12,pkGrass,0,3.4,DECK);
 ground(gCarry,13,4,pkDirt,0,1.5,DECK+0.02);
 for(const[tx,tz,ts]of[[-6,-3,1.15],[5.5,-4,1.25],[-8,1,1.0],[7.5,0.5,1.1],[-5.5,-7,1.05],[6,-7.5,1.2],[-9,-6,1.1],[9,-6,1.0]])pine(gCarry,tx,tz,ts);
 leafy(gCarry,-7,3,1.1);leafy(gCarry,7.5,2.5,1.0);
 hill(gCarry,-13,-24,12,4.5);hill(gCarry,13,-26,14,5);hill(gCarry,0,-30,18,6);
 rock(gCarry,-4.4,DECK+0.18,3.2,0.5);rock(gCarry,4.6,DECK+0.15,2.6,0.45);
 tufts(gCarry,10,5,3);
 // stump with a pulaski leaning on it, foreground right
 add(new THREE.CylinderGeometry(0.42,0.48,0.9,12),pkWoodD,2.2,DECK+0.45,3.0,gCarry);
 add(new THREE.CylinderGeometry(0.42,0.42,0.06,12),pkWood,2.2,DECK+0.93,3.0,gCarry,{cast:false});
 pkToolProp(gCarry,2.6,2.8,0.5,0.35);
 pkSky(gCarry,false);}
// S10 patent — office interior, desk + papers + bookshelf + lamp
const gPatent=grp(60,120);
{pkRoom(gPatent,{winMat:pkGlass});
 pkDesk(gPatent,-0.3,1.2);
 add(tbox(0.7,0.04,0.5,1),pkWhite,-0.8,DECK+1.12,1.1,gPatent,{cast:false});
 add(tbox(0.7,0.04,0.5,1),pkWhite,-0.6,DECK+1.16,1.3,gPatent,{cast:false}).rotation.y=0.3;
 add(new THREE.CylinderGeometry(0.07,0.09,0.12,10),pkDark,0.5,DECK+1.16,1.0,gPatent,{cast:false});
 pkLamp(gPatent,1.1,DECK+1.1,1.0);
 pkShelf(gPatent,-5.8,-3.5);
 add(tbox(0.75,0.1,0.75,1),pkWood,5.6,DECK+0.62,2.6,gPatent);add(tbox(0.75,1.1,0.1,1),pkWood,5.6,DECK+1.15,2.25,gPatent);
 crate(gPatent,5.6,-3.5,0.9,0.2);}
// S11 essay prize — office interior, the $500 cheque on the desk
const gPrize=grp(120,120);
{pkRoom(gPrize,{winMat:pkGlass});
 pkDesk(gPrize,-0.3,1.2);
 const chq=new THREE.Mesh(new THREE.PlaneGeometry(1.5,0.6),
  new THREE.MeshBasicMaterial({map:P.tex(textPlaque('$500',1024,256)),transparent:false,fog:true}));
 chq.rotation.x=-Math.PI/2;chq.position.set(-0.5,DECK+1.11,1.1);gPrize.add(chq);
 add(tbox(0.9,0.05,0.55,1),pkCream,0.5,DECK+1.12,1.35,gPrize,{cast:false}); // envelope
 add(tbox(0.7,0.04,0.5,1),pkWhite,0.4,DECK+1.12,0.9,gPrize,{cast:false});
 pkLamp(gPrize,1.1,DECK+1.1,1.0);
 pkShelf(gPrize,-5.8,-3.5);
 add(tbox(0.75,0.1,0.75,1),pkWood,5.6,DECK+0.62,2.6,gPrize);add(tbox(0.75,1.1,0.1,1),pkWood,5.6,DECK+1.15,2.25,gPrize);
 crate(gPrize,5.6,-3.5,0.9,0.2);}
const pgGroups={hook:gHook,firestorm:gFire,lead:gLead,blankets:gBlankets,run:gRun,five:gFive,wake:gWake,tool:gTool,carry:gCarry,patent:gPatent,prize:gPrize};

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
  for (const bd of pkDyn.birds) {
    bd.position.x = bd.userData.x0 + Math.sin(f * .022 + bd.userData.phase) * 1.7;
    bd.position.y = bd.userData.y0 + Math.sin(f * .09 + bd.userData.phase) * .32;
    bd.children.forEach(w => { if (w.userData.side) w.rotation.z = w.userData.side * (.45 + Math.sin(f * .42 + bd.userData.phase) * .4); });
  }
  for (const c of pkDyn.clouds) c.position.x = c.userData.x0 + Math.sin(f * .018 + (c.userData.phase || 0)) * .8;
  // --- flames: a helper to drive one makeFlames group ---
  const driveFlames = (list, k, baseBoost = 1) => {
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      g.visible = k > 0.02;
      if (g.visible) {
        const s = g.userData.baseScale * (0.6 + 0.4 * k) * (0.9 + 0.2 * S.flickerK) * baseBoost;
        g.scale.set(s, s * 1.25, s);
        g.userData.outer.opacity = 0.55 + 0.45 * k;
        g.userData.inner.opacity = 0.6 + 0.4 * k;
        if (g.userData.lean) g.rotation.z = 0.35 * S.windK;
      }
    }
  };
  // --- smoke: a helper to drive one makeSmoke group ---
  const driveSmoke = (list, k) => {
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      g.visible = k > 0.02;
      if (g.visible) {
        for (const m of g.children) m.material.opacity = 0.12 * k;
        if (g.userData.baseY === undefined) g.userData.baseY = g.position.y;
        g.position.y = g.userData.baseY + ((f % 90) / 90) * 1.5;
        g.scale.setScalar(g.userData.baseScale * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
      }
    }
  };
  const F = pkDyn.flames;
  driveFlames(F.hookRidge, S.id === 'hook' ? S.fireK : 0);
  driveFlames(F.storm, S.id === 'firestorm' ? S.fireK : 0);
  driveFlames(F.leadRidge, S.id === 'lead' ? S.fireK : 0);
  driveFlames(F.forge, S.id === 'tool' ? 0.9 : 0);
  const burnShot = {'burn-7.5_-7':'hook','burn7.8_-8':'hook','burn-6_-4':'firestorm','burn-2_-7':'firestorm','burn3_-5':'firestorm','burn7_-6':'firestorm','burn9_-3':'firestorm','burn-7_-8':'lead'};
  for (const k of Object.keys(F)) if (k.startsWith('burn')) driveFlames(F[k], burnShot[k] === S.id ? S.fireK : 0);
  for (const k of Object.keys(F)) if (k.startsWith('entrance_')) driveFlames(F[k], k === 'entrance_' + S.id ? S.fireK : 0);
  driveSmoke(pkDyn.smoke.hook, S.id === 'hook' ? S.smokeK : 0);
  driveSmoke(pkDyn.smoke.storm, S.id === 'firestorm' ? S.smokeK : 0);
  driveSmoke(pkDyn.smoke.lead, S.id === 'lead' ? S.smokeK : 0);
  // embers rise over the firestorm (deterministic phases, one page load per render)
  if (S.id === 'firestorm') {
    for (const m of pkDyn.embers) {
      const cyc = ((f * 0.02 + m.userData.phase) % 1 + 1) % 1;
      m.position.y = m.userData.y0 + cyc * 4.5;
      m.position.x = m.userData.x0 + Math.sin(f * 0.11 + m.userData.phase * 9) * 0.5;
      m.scale.setScalar(1 - cyc * 0.45);
    }
  }
  // lantern halos flicker (glass is the shared pkGlass — only the per-lantern halo is animated)
  for (const L of pkDyn.lanterns) {
    if (!L.halo) continue;
    const fl = 0.12 + 0.08 * Math.sin(f * 0.7 + L.ph * 5) * Math.sin(f * 0.23 + L.ph);
    L.halo.opacity = fl;
  }
  // wet blankets sway + drip (tunnel shots only)
  const inTunnel = S.id === 'blankets' || S.id === 'run' || S.id === 'five' || S.id === 'wake';
  for (const b of pkDyn.blankets) {
    b.visible = inTunnel;
    if (inTunnel) b.scale.y = 1 + 0.015 * Math.sin(f * 0.09 + b.userData.phase);
  }
  for (const d of pkDyn.drips) {
    d.visible = inTunnel;
    if (inTunnel) {
      const cyc = ((f * 0.03 + d.userData.phase) % 1 + 1) % 1;
      d.position.y = d.userData.y0 - cyc * 0.75;
      d.material.opacity = 0.9 * (1 - cyc);
    }
  }
  // morning wash at the wake entrance
  if (pkDyn.morning) {
    pkDyn.morning.visible = S.id === 'wake';
    if (S.id === 'wake') pkDyn.morning.material.opacity = 0.24 + 0.06 * Math.sin(f * 0.05);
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


