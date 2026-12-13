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






// ---- Wojtek world ----
// Soldier bear, 1942-47. 12 shots, 79-word VO. Stations 60-grid:
// hook(0,0) trade(60,0) goods(120,0) named(180,0) ship(0,60) enlist(60,60)
// cassino(120,60) carry(180,60) corporal(0,120) insignia(60,120)
// zoogate(120,120) enclosure(180,120).
// Diegetic text: WOJTEK chalkboard, 1944 calendar, EDINBURGH ZOO sign.
const wjGrass=texM(P.grass(6),24,24,'#9ab86a'),wjDry=texM(P.dirt(7),22,22,'#e2c48e'),
wjDirt=texM(P.dirt(7),18,18,'#b89868'),wjStone=texM(P.stone(4),4,3,'#c0b098'),
wjStoneD=texM(P.stone(4),4,3,'#9a8c74'),wjPlank=texM(P.planks(1),2,2,'#9a7a52'),
wjPlankD=texM(P.planks(1),2,2,'#6e5236'),wjWall=toon({color:'#e6d7b4'}),
wjWall2=toon({color:'#d8c6a0'}),wjCanvas=toon({color:'#8a8a62'}),
wjCanvasD=toon({color:'#6e6e4c'}),wjOlive=toon({color:'#6a6e4e'}),wjOliveD=toon({color:'#4e5238'}),
wjIron=toon({color:'#4a4a4e'}),wjDark=toon({color:'#2a2622'}),wjCream=toon({color:'#f0e6cc'}),
wjWhite=toon({color:'#f6f2e6'}),wjRed=toon({color:'#b8282b'}),wjTrunk=toon({color:'#5a4030'}),
wjRock=texM(P.slabRock(21),3,2,'#c0a888'),wjRockD=texM(P.slabRock(22),3,2,'#a89070'),
wjHill=toon({color:'#7a9a58'}),wjHillDry=toon({color:'#cbb27c'}),wjHillFar=toon({color:'#b89a68'}),
wjSea=toon({color:'#2e6a96'}),wjSeaD=toon({color:'#24587e'}),
wjFoam=new THREE.MeshBasicMaterial({color:'#eef6f2',transparent:true,opacity:.8,fog:true,depthWrite:false}),
wjSmokeM=()=>new THREE.MeshBasicMaterial({color:'#d8d4cc',transparent:true,opacity:.55,fog:true,depthWrite:false}),
wjWin=new THREE.MeshBasicMaterial({color:'#ffd880',fog:true}),
wjWinDay=new THREE.MeshBasicMaterial({color:'#bcd8e8',fog:true}),
wjGold=toon({color:'#d9a845'}),wjShell=toon({color:'#8a8a72'}),
wjDyn={flags:[],smokes:[],foams:[],birds:[],ship:null,stamp:null,rings:[],bunting:[]};
const wjFlag=(p,x,z,h=5.2,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(0.06*s,0.09*s,h,8),wjTrunk,0,h/2,0,g);
 add(new THREE.SphereGeometry(0.13*s,9,7),wjGold,0,h+0.1,0,g,{cast:false});
 const fl=new THREE.Group();fl.position.set(0.05,h-0.55*s,0);g.add(fl);
 add(tbox(1.7*s,0.52*s,0.05,1),wjWhite,0.88*s,0.27*s,0,fl,{cast:false});
 add(tbox(1.7*s,0.52*s,0.05,1),wjRed,0.88*s,-0.27*s,0,fl,{cast:false});
 fl.userData.ph=x*1.7+z;wjDyn.flags.push(fl);return g;};
const wjTent=(p,x,z,s=1,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;g.scale.setScalar(s);p.add(g);
 for(const sd of[-1,1]){const slab=add(tbox(2.5,0.1,3.6,1),sd<0?wjCanvas:wjCanvasD,sd*1.02,1.45,0,g);slab.rotation.z=-sd*0.82;}
 const tri=new THREE.Shape();tri.moveTo(-1.95,0);tri.lineTo(1.95,0);tri.lineTo(0,2.55);tri.closePath();
 const back=new THREE.Mesh(new THREE.ShapeGeometry(tri),wjCanvasD);back.position.z=-1.78;back.rotation.y=Math.PI;g.add(back);
 const front=new THREE.Mesh(new THREE.ShapeGeometry(tri),wjCanvas);front.position.z=1.78;g.add(front);
 const door=new THREE.Shape();door.moveTo(-0.62,0);door.lineTo(0.62,0);door.lineTo(0,1.75);door.closePath();
 const dm=new THREE.Mesh(new THREE.ShapeGeometry(door),wjDark);dm.position.z=1.82;g.add(dm);
 strut([0,2.6,-1.95],[0,2.6,1.95],0.05,wjTrunk,g);
 for(const[px,pz]of[[-2.5,1.6],[2.5,1.6],[-2.5,-1.6],[2.5,-1.6]]){
  strut([Math.sign(px)*1.8,0.25,pz],[px,0.02,pz+Math.sign(pz)*0.5],0.025,wjDark,g);
  add(tbox(0.09,0.4,0.09,1),wjTrunk,px,0.16,pz+Math.sign(pz)*0.5,g,{cast:false});}
 return g;};
const wjCrates=(p,list)=>{for(const[x,z,s,ry,y]of list)crate(p,x,DECK+(y||0),z,s,ry);};
const wjShells=(p,x,z,n=4)=>{for(let i=0;i<n;i++){const sx=x+(i%2)*0.42,sz=z+Math.floor(i/2)*0.42;
 const sh=add(new THREE.CylinderGeometry(0.13,0.16,0.72,10),wjShell,sx,DECK+0.36,sz,p);
 add(new THREE.ConeGeometry(0.13,0.3,10),wjShell,sx,DECK+0.87,sz,p,{cast:false});
 add(new THREE.TorusGeometry(0.145,0.03,6,14),wjGold,sx,DECK+0.18,sz,p,{cast:false}).rotation.x=Math.PI/2;}};
const wjPuffs=(p,spots)=>{for(const[x,y,z,s]of spots){const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 for(let i=0;i<3;i++){const m=add(new THREE.SphereGeometry(0.42,10,8),wjSmokeM(),(i-1)*0.4,i*0.34,0,g,{cast:false});
  m.scale.y=0.72;m.userData.ndSkip=true;}
 g.userData.baseY=y;g.userData.baseX=x;g.userData.baseS=s;g.userData.ph=x*2.1+z*1.3;g.scale.setScalar(s);wjDyn.smokes.push(g);}};
const wjBirds=(p,n=4,y=8.5)=>{for(let i=0;i<n;i++){const b=bird(p,-7+i*3.4,y+1.2+((i*7)%3)*0.7,-18-(i%2)*3,0.55);
 b.userData.baseX=-7+i*3.4;b.userData.baseY=b.position.y;b.userData.ph=i*1.9;wjDyn.birds.push(b);}};
const wjCamp=(p,opts={})=>{
 ground(p,34,26,opts.dry?wjDry:wjGrass,0,-4);
 ground(p,19,15,wjDirt,0,-0.5,DECK+0.02);
 hill(p,-11,-15,10,5.5,opts.dry?wjHillDry:wjHill);hill(p,10,-16,11,6.5,opts.dry?wjHillFar:wjHill);
 hill(p,0,-20,13,7,opts.dry?wjHillFar:toon({color:'#8aaa68'}));
 wjTent(p,-3.95,-3.3,1.12,0.25);wjTent(p,4.05,-3.6,1.0,-0.3);wjTent(p,-7.2,-6.5,0.9,0.5);wjTent(p,7.4,-6.8,0.85,-0.45);
 wjFlag(p,2.35,-2.8,5.4);
 wjCrates(p,[[-2.85,0.85,0.95,0.3],[2.95,0.95,0.9,-0.25],[3.0,0.9,0.78,0.15,0.82],[-3.6,-0.7,0.8,-0.2]]);
 barrel(p,-3.45,1.7,0.95);barrel(p,3.8,1.85,0.9);
 if(!opts.dry){leafy(p,-5.4,-1.6,1.15);leafy(p,5.6,-1.3,1.0);pine(p,-8.6,-5,1.25);pine(p,8.8,-5.5,1.15);tufts(p,8,7.5,3);flowers(p,8,5.5);}
 else{rock(p,-5.8,DECK+0.35,-1,0.75,wjRock);rock(p,6.1,DECK+0.3,-0.6,0.62,wjRockD);
  rock(p,-7.5,DECK+0.5,-4.5,1.05,wjRockD);rock(p,8,DECK+0.45,-4,0.9,wjRock);
  bareTree(-6.8,-3.6,5.5,0.9,p);tufts(p,10,5.5,7);}
 wjBirds(p,4,9);
 return p;};
const wjTableGoods=(p,x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.scale.setScalar(s);p.add(g);
 add(tbox(2.5,0.14,1.25,1),wjPlankD,0,1.02,0,g);
 for(const[lx,lz]of[[-1.1,-0.5],[1.1,-0.5],[-1.1,0.5],[1.1,0.5]])add(tbox(0.13,1.02,0.13,1),wjTrunk,lx,0.51,lz,g);
 // Swiss Army knife, opened, red handle
 const knife=new THREE.Group();knife.position.set(-0.78,1.18,0.18);knife.rotation.y=0.5;g.add(knife);
 add(tbox(0.72,0.13,0.2,1),wjRed,0,0,0,knife,{cast:false});
 const blade=add(tbox(0.66,0.05,0.13,1),toon({color:'#c9cfd6'}),0.66,0.05,0,knife,{cast:false});blade.rotation.z=0.14;
 add(tbox(0.3,0.04,0.09,1),toon({color:'#c9cfd6'}),-0.28,0.14,0.05,knife,{cast:false}).rotation.z=0.7;
 add(new THREE.SphereGeometry(0.055,8,6),wjWhite,-0.18,0.08,0.11,knife,{cast:false});
 // canned beef tins
 for(let i=0;i<3;i++){const tx=0.12+(i%2)*0.42,tz=-0.24+Math.floor(i/2)*0.44;
  add(new THREE.CylinderGeometry(0.19,0.19,0.34,14),toon({color:'#b8bcc0'}),tx,1.26,tz,g,{cast:false});
  add(new THREE.CylinderGeometry(0.195,0.195,0.16,14),wjRed,tx,1.24,tz,g,{cast:false});}
 // chocolate bars
 for(let i=0;i<3;i++){const choc=add(tbox(0.62,0.09,0.34,1),toon({color:'#5a3420'}),0.82,1.14+i*0.1,0.28,g,{cast:false});
  choc.rotation.y=(i-1)*0.22;
  for(let k=0;k<3;k++)add(tbox(0.05,0.03,0.3,1),toon({color:'#7a4a2c'}),0.66+k*0.17,1.2+i*0.1,0.28,g,{cast:false});}
 return g;};
const wjTruck=(p,x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 add(tbox(3.6,0.28,1.7,1),wjOliveD,-0.7,1.05,0,g);
 add(tbox(3.6,1.05,0.12,1),wjOlive,-0.7,1.72,0.82,g,{cast:false});
 add(tbox(3.6,1.05,0.12,1),wjOlive,-0.7,1.72,-0.82,g,{cast:false});
 add(tbox(0.12,1.05,1.7,1),wjOlive,-2.5,1.72,0,g,{cast:false});
 const cab=add(tbox(1.45,1.5,1.65,1),wjOlive,1.85,1.55,0,g);
 const shield=add(tbox(0.08,0.72,1.35,1),wjWinDay,2.6,1.95,0,g,{cast:false});shield.userData.ndSkip=true;
 add(tbox(0.75,0.55,1.5,1),wjOliveD,2.85,0.95,0,g);
 for(const[wx,wz]of[[-1.85,0.88],[-1.85,-0.88],[2.15,0.88],[2.15,-0.88]]){
  const wh=add(new THREE.CylinderGeometry(0.52,0.52,0.24,16),wjDark,wx,0.52,wz,g);
  wh.rotation.x=Math.PI/2;
  const hub=add(new THREE.CylinderGeometry(0.2,0.2,0.27,12),wjOliveD,wx,0.52,wz,g,{cast:false});hub.rotation.x=Math.PI/2;}
 crate(g,-1.5,1.2,0.3,0.85,0.2);crate(g,-0.45,1.2,-0.35,0.8,-0.15);barrel(g,-2.05,0.35,0.8,1.2);
 return g;};
const wjChalk=(text,w,h,x,y,z,p)=>{const c=document.createElement('canvas');c.width=1024;c.height=512;
 const g=c.getContext('2d');g.fillStyle='#2e4038';g.fillRect(0,0,1024,512);
 g.strokeStyle='#8a6a44';g.lineWidth=36;g.strokeRect(18,18,988,476);
 g.fillStyle='#f6f2e6';g.textAlign='center';g.textBaseline='middle';
 g.font='bold 190px DejaVu Sans, sans-serif';g.fillText(text,512,266);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:P.tex(c),fog:true}));
 m.position.set(x,y,z);p.add(m);return m;};
const wjBadge=(w,x,y,z,p)=>{const c=document.createElement('canvas');c.width=c.height=1024;
 const g=c.getContext('2d');g.fillStyle='#f0e6cc';g.beginPath();g.arc(512,512,492,0,7);g.fill();
 g.lineWidth=44;g.strokeStyle='#b8282b';g.beginPath();g.arc(512,512,452,0,7);g.stroke();
 g.lineWidth=10;g.strokeStyle='#3a2c1c';g.beginPath();g.arc(512,512,492,0,7);g.stroke();
 g.fillStyle='#7a5636';g.strokeStyle='#241726';g.lineWidth=16;
 // upright bear silhouette carrying a shell
 g.beginPath();g.ellipse(470,600,190,235,0,0,7);g.fill();g.stroke();
 g.beginPath();g.arc(470,330,140,0,7);g.fill();g.stroke();
 for(const ex of[368,572]){g.beginPath();g.arc(ex,228,58,0,7);g.fill();g.stroke();}
 g.fillStyle='#d8bc92';g.beginPath();g.ellipse(470,392,76,54,0,0,7);g.fill();g.stroke();
 g.fillStyle='#2a1e14';g.beginPath();g.ellipse(470,362,34,24,0,0,7);g.fill();
 for(const ex of[412,528]){g.beginPath();g.arc(ex,308,15,0,7);g.fill();}
 g.fillStyle='#7a5636';
 for(const lx of[360,580]){g.beginPath();g.ellipse(lx,862,72,42,0,0,7);g.fill();g.stroke();}
 // shell held diagonally across the belly
 g.save();g.translate(520,610);g.rotate(-0.62);
 g.fillStyle='#8a8a72';g.fillRect(-52,-215,104,330);g.strokeRect(-52,-215,104,330);
 g.beginPath();g.moveTo(-52,-215);g.lineTo(0,-330);g.lineTo(52,-215);g.closePath();g.fill();g.stroke();
 g.fillStyle='#d9a845';g.fillRect(-56,58,112,44);g.strokeRect(-56,58,112,44);g.restore();
 g.fillStyle='#7a5636';
 for(const px of[382,640]){g.beginPath();g.arc(px,640,58,0,7);g.fill();g.stroke();}
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w),
  new THREE.MeshBasicMaterial({map:P.tex(c),transparent:true,fog:true}));
 m.position.set(x,y,z);p.add(m);return m;};
// S1 — hook: bear at attention in camp
const gHook=grp(0,0);{wjCamp(gHook);}
// S2 — Iran hills trade
const gTrade=grp(60,0);{wjCamp(gTrade,{dry:true});
 wjTruck(gTrade,-5.2,-4.8,0.35);wjTableGoods(gTrade,-0.35,0.15,1.18);
 wjPuffs(gTrade,[[-6.2,DECK+2.6,-4.8,0.8]]);}
// S3 — goods + cub in sack, closer
const gGoods=grp(120,0);{wjCamp(gGoods,{dry:true});
 wjTableGoods(gGoods,-0.7,0.45,1.24);wjTruck(gGoods,5.8,-5.4,-0.4);}
// S4 — named Wojtek, chalkboard
const gNamed=grp(180,0);{wjCamp(gNamed);
 const easel=new THREE.Group();easel.position.set(0,DECK,-2.5);gNamed.add(easel);
 for(const[lx,rz]of[[-1.15,0.16],[1.15,-0.16],[0,0]]){
  const leg=add(tbox(0.13,3.4,0.13,1),wjTrunk,lx,1.55,-0.12,easel);leg.rotation.z=rz;}
 wjChalk('WOJTEK',3.5,1.75,0,DECK+2.95,-2.42,gNamed);}
// S5 — troop ship sailing for Italy
const gShip=grp(0,60);{
 ground(gShip,60,34,wjSea,0,-2,DECK-0.55);
 ground(gShip,60,10,wjSeaD,0,7.5,DECK-0.5);
 hill(gShip,-15,-19,11,5,toon({color:'#6a8a72'}));hill(gShip,15,-20,12,6,toon({color:'#7a9a7c'}));
 const ship=new THREE.Group();ship.position.set(0,DECK,58-60);gShip.add(ship);wjDyn.ship=ship;
 const hull=add(tbox(13.5,2.5,3.4,2),toon({color:'#4a5560'}),0,0.55,0,ship);
 const bow=add(tbox(3.4,2.5,3.4,1),toon({color:'#4a5560'}),7.6,0.55,0,ship);bow.rotation.y=Math.PI/4;bow.scale.x=0.72;
 add(tbox(13.7,0.35,3.65,1),wjRed,0,-0.62,0,ship,{cast:false});
 add(tbox(12.6,0.3,3.55,1),wjPlankD,0,1.92,0,ship);
 for(let i=0;i<11;i++){const ph=add(new THREE.CircleGeometry(0.17,14),wjWin,-5.6+i*1.12,0.95,1.72,ship,{cast:false});ph.userData.ndSkip=true;}
 add(tbox(6.4,1.7,2.0,1),wjWhite,-0.6,2.9,-0.35,ship);
 add(tbox(4.6,1.45,1.9,1),wjWhite,-0.8,4.45,-0.35,ship);
 for(let i=0;i<6;i++){const wn=add(tbox(0.55,0.62,0.06,1),wjWinDay,-3.1+i*1.02,3.05,0.68,ship,{cast:false});wn.userData.ndSkip=true;}
 for(const fx of[-2.5,0.9]){add(new THREE.CylinderGeometry(0.52,0.6,2.6,14),toon({color:'#3a3a42'}),fx,6.1,0,ship);
  add(new THREE.CylinderGeometry(0.55,0.55,0.5,14),wjRed,fx,7.15,0,ship,{cast:false});}
 for(const mx of[-5.6,4.9]){strut([mx,2.0,0],[mx,8.6,0],0.07,wjTrunk,ship);
  strut([mx,8.4,0],[mx+(mx<0?-2.4:2.8),2.2,0],0.028,wjDark,ship);
  strut([mx,7.2,0],[mx+(mx<0?2.2:-2.0),2.2,0],0.028,wjDark,ship);}
 for(const bx of[-4.7,4.7]){const boat=add(new THREE.SphereGeometry(0.85,14,9),wjWhite,bx,2.72,1.82,ship,{cast:false});
  boat.scale.set(1.55,0.42,0.5);
  add(tbox(2.3,0.16,0.72,1),wjRed,bx,2.95,1.82,ship,{cast:false});}
 // deck rail in front of the actors (actors stand at z 60.4 world = local 0.4... rail local z 1.55)
 for(let i=0;i<15;i++)add(tbox(0.07,0.85,0.07,1),wjIron,-6.3+i*0.9,2.5,1.62,ship,{cast:false});
 strut([-6.4,2.94,1.62],[6.4,2.94,1.62],0.045,wjIron,ship);
 strut([-6.4,2.55,1.62],[6.4,2.55,1.62],0.03,wjIron,ship);
 crate(ship,4.2,2.05,-0.9,0.9,0.2);crate(ship,-5.3,2.05,-0.8,0.85,-0.2);barrel(ship,5.4,0.6,0.85,2.05);
 const fl=new THREE.Group();fl.position.set(4.9,8.35,0);ship.add(fl);
 add(tbox(1.25,0.38,0.05,1),wjWhite,0.66,0.2,0,fl,{cast:false});
 add(tbox(1.25,0.38,0.05,1),wjRed,0.66,-0.2,0,fl,{cast:false});
 fl.userData.ph=3.3;wjDyn.flags.push(fl);
 wjPuffs(gShip,[[-2.5,DECK+7.8,-2,1.15],[0.9,DECK+7.8,-2,1.0],[-3.6,DECK+8.7,-2.6,1.35]]);
 for(let i=0;i<14;i++){const fm=add(new THREE.SphereGeometry(0.55,10,7),wjFoam,
   -8.5+i*1.32,DECK-0.42,2.6+((i*7)%3)*1.15,gShip,{cast:false});
  fm.scale.set(1.05,0.16,0.4);fm.userData.ndSkip=true;fm.userData.baseX=fm.position.x;fm.userData.ph=i*1.31;wjDyn.foams.push(fm);}
 wjBirds(gShip,5,10.5);}
// S6 — enlistment office, stamp on the paybook
const gEnlist=grp(60,60);{
 ground(gEnlist,13,11,wjPlankD,0,-0.3,DECK);
 const rug=ground(gEnlist,7,4.8,texM(P.rugPattern(40),1,1),0,0.2,DECK+0.025);rug.receiveShadow=true;
 add(tbox(13,6.8,0.35,2),wjWall,0,DECK+3.4,-4.4,gEnlist);
 add(tbox(0.35,6.8,10.8,2),wjWall2,-6.1,DECK+3.4,-0.2,gEnlist);
 add(tbox(0.35,6.8,10.8,2),wjWall2,6.1,DECK+3.4,-0.2,gEnlist);
 add(tbox(13,0.35,10.8,2),wjPlankD,0,DECK+6.75,-0.2,gEnlist);
 for(let i=0;i<4;i++)add(tbox(13,0.28,0.32,1),wjTrunk,0,DECK+6.45,-3.6+i*2.3,gEnlist,{cast:false});
 add(tbox(13,1.1,0.12,1),wjPlankD,0,DECK+0.55,-4.18,gEnlist,{cast:false});
 const winG=new THREE.Group();winG.position.set(-2.95,DECK+4.05,-4.12);winG.scale.setScalar(0.88);gEnlist.add(winG);
 add(tbox(2.5,3.0,0.14,1),wjTrunk,0,0,0,winG,{cast:false});
 const pane=add(new THREE.PlaneGeometry(2.2,2.7),wjWinDay,0,0,0.09,winG,{cast:false});pane.userData.ndSkip=true;
 for(const[fx,fs]of[[-0.62,0.62],[0.05,0.85],[0.68,0.55]]){const fir=add(new THREE.ConeGeometry(0.34*fs+0.16,1.5*fs+0.5,8),toon({color:'#4a6a44'}),fx,-0.72,0.12,winG,{cast:false});fir.userData.ndSkip=true;}
 add(tbox(0.09,2.7,0.06,1),wjTrunk,0,0,0.16,winG,{cast:false});
 add(tbox(2.2,0.09,0.06,1),wjTrunk,0,0.15,0.16,winG,{cast:false});
 const map=add(new THREE.PlaneGeometry(2.7,2.0),new THREE.MeshBasicMaterial({map:P.tex(P.mapGround(65)),color:'#c8d0ae',fog:true}),2.75,DECK+4.2,-4.16,gEnlist,{cast:false});
 map.userData.ndSkip=true;add(tbox(2.9,2.2,0.08,1),wjTrunk,2.75,DECK+4.2,-4.22,gEnlist,{cast:false});
 wallSign('1944',1.7,0.55,0.1,DECK+2.65,-4.16,gEnlist);
 for(const[cx,ry]of[[-5.35,0.1],[5.4,-0.08]]){
  const cab=new THREE.Group();cab.position.set(cx,DECK,-2.7);cab.rotation.y=ry;gEnlist.add(cab);
  add(tbox(1.35,3.1,0.95,1),wjOliveD,0,1.55,0,cab);
  for(let i=0;i<4;i++){add(tbox(1.12,0.6,0.05,1),wjOlive,0,0.5+i*0.72,0.5,cab,{cast:false});
   add(tbox(0.42,0.07,0.06,1),wjIron,0,0.5+i*0.72,0.55,cab,{cast:false});}}
 // desk with the big paybook + stamp
 const desk=new THREE.Group();desk.position.set(0,DECK,-0.55);gEnlist.add(desk);
 add(tbox(3.0,0.16,1.6,1),wjPlankD,0,1.22,0,desk);
 for(const[lx,lz]of[[-2.15,-0.75],[2.15,-0.75],[-2.15,0.75],[2.15,0.75]])add(tbox(0.16,1.3,0.16,1),wjTrunk,lx,0.65,lz,desk);
 add(tbox(1.25,1.05,1.55,1),wjPlank,-1.6,0.74,0,desk,{cast:false});
 add(tbox(1.25,1.05,1.55,1),wjPlank,1.6,0.74,0,desk,{cast:false});
 const book=new THREE.Group();book.position.set(0.1,1.42,0.28);book.scale.setScalar(1.4);book.rotation.y=-0.14;desk.add(book);
 add(tbox(1.55,0.12,1.12,1),toon({color:'#5a2a2a'}),0,0,0,book,{cast:false});
 add(tbox(1.42,0.07,1.0,1),wjCream,0,0.09,0,book,{cast:false});
 for(let i=0;i<4;i++)add(tbox(1.15-i*0.1,0.025,0.05,1),wjDark,-0.05,0.135,-0.32+i*0.2,book,{cast:false});
 const seal=add(new THREE.CylinderGeometry(0.21,0.21,0.03,18),wjRed,0.42,0.14,0.3,book,{cast:false});
 const stamp=new THREE.Group();stamp.position.set(0.68,2.12,0.55);stamp.scale.setScalar(1.35);desk.add(stamp);wjDyn.stamp=stamp;
 add(new THREE.CylinderGeometry(0.3,0.34,0.2,14),wjDark,0,-0.28,0,stamp,{cast:false});
 add(new THREE.CylinderGeometry(0.1,0.14,0.42,10),wjTrunk,0,0.02,0,stamp,{cast:false});
 add(new THREE.SphereGeometry(0.17,11,9),wjPlankD,0,0.32,0,stamp,{cast:false});
 for(let i=0;i<4;i++){const pp=add(new THREE.PlaneGeometry(0.72,0.98),i%2?wjCream:wjWhite,
   -1.7+i*0.42,1.395,-0.35+(i%2)*0.5,desk,{cast:false});pp.rotation.x=-Math.PI/2;pp.rotation.z=(i-2)*0.18;}
 const lampB=add(new THREE.CylinderGeometry(0.24,0.3,0.12,12),wjIron,1.05,1.45,-0.55,desk,{cast:false});
 strut([1.05,1.5,-0.55],[0.82,2.3,-0.42],0.05,wjIron,desk);
 const shade=add(new THREE.ConeGeometry(0.47,0.52,16,1,true),toon({color:'#3a6a4a'}),0.76,2.44,-0.38,desk,{cast:false});
 shade.rotation.z=0.32;
 const bulb=add(new THREE.SphereGeometry(0.17,11,9),wjWin,0.68,2.3,-0.34,desk,{cast:false});bulb.userData.ndSkip=true;
 for(let i=0;i<3;i++)add(tbox(0.64-i*0.07,0.16,0.47,1),toon({color:['#7a2a2a','#2e4a6a','#4a5e3a'][i]}),
   -1.95,1.47+i*0.17,0.5,desk,{cast:false}).rotation.y=i*0.14;
 const ink=add(new THREE.CylinderGeometry(0.16,0.19,0.22,12),wjDark,1.15,1.5,0.55,desk,{cast:false});
 wjCrates(gEnlist,[[-4.9,1.5,0.95,0.3],[4.95,1.6,0.9,-0.3]]);barrel(gEnlist,5.5,0.4,0.88);}
// S7 — Monte Cassino: ruined abbey, cannon, shell crates
const wjCassinoBase=(p)=>{
 ground(p,36,28,texM(P.dirt(7),20,20,'#b8a480'),0,-5);
 ground(p,11,8,wjStoneD,0,0.4,DECK+0.02);
 hill(p,0,-16.5,12.5,6.8,toon({color:'#8a9a62'}));
 hill(p,-13,-14,10,6,toon({color:'#7a8a58'}));hill(p,13,-14.5,10.5,6.5,toon({color:'#94a46c'}));
 // ruined abbey on the hill
 const ab=new THREE.Group();ab.position.set(0,DECK+4.35,-15.6);ab.scale.setScalar(0.82);p.add(ab);
 add(tbox(8.6,4.6,0.7,2),toon({color:'#cfc0a4'}),0,2.3,0,ab);
 add(tbox(0.7,3.8,4.6,2),toon({color:'#bfae90'}),-4.3,1.9,-2.2,ab);
 add(tbox(0.7,3.1,4.6,2),toon({color:'#bfae90'}),4.3,1.55,-2.2,ab);
 add(tbox(3.2,1.5,0.65,1),wjStone,-2.6,5.25,0,ab,{cast:false}); // broken gable remnant
 add(tbox(1.7,0.9,0.65,1),wjStoneD,2.9,5.0,0,ab,{cast:false}).rotation.z=-0.1;
 for(const wx of[-3.1,-1.05,1.05,3.1]){
  add(tbox(0.92,2.2,0.14,1),toon({color:'#4a4238'}),wx,2.65,0.4,ab,{cast:false});
  const arch=add(new THREE.CylinderGeometry(0.46,0.46,0.14,16,1,false,0,Math.PI),toon({color:'#4a4238'}),wx,3.75,0.4,ab,{cast:false});
  arch.rotation.x=Math.PI/2;arch.rotation.z=0;}
 add(tbox(1.35,2.5,0.14,1),toon({color:'#4a4238'}),0,1.25,0.4,ab,{cast:false}); // doorway
 const tower=new THREE.Group();tower.position.set(5.6,0,-1.2);ab.add(tower);
 add(tbox(2.1,6.8,2.1,2),toon({color:'#c8b898'}),0,3.4,0,tower);
 add(tbox(1.15,1.9,0.14,1),wjDark,0,5.3,1.08,tower,{cast:false});
 add(tbox(2.3,0.8,2.3,1),wjStoneD,0.25,7.05,0,tower,{cast:false}).rotation.z=0.14; // shattered cap
 add(tbox(1.0,1.5,0.5,1),wjStoneD,-1.35,6.2,0.4,tower,{cast:false}).rotation.z=0.5;
 for(let i=0;i<9;i++)rock(p,-5.5+i*1.35,DECK+0.28+((i*7)%3)*0.22,-6.8-((i*5)%3)*0.9,0.5+((i*3)%3)*0.18,i%2?wjRock:wjRockD);
 bareTree(-7.2,-3.4,5.2,0.9,p);bareTree(7.6,-4.2,4.6,0.8,p);
 pine(p,-9.5,-6.5,1.2);pine(p,9.8,-7,1.1);
 wjPuffs(p,[[-3.4,DECK+6.8,-13.2,1.25],[3.8,DECK+7.6,-13.6,1.05],[0.4,DECK+8.6,-14.4,1.45]]);
 wjBirds(p,3,11);
 return p;};
const wjCannon=(p,x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,DECK,z);g.rotation.y=ry;p.add(g);
 add(tbox(1.85,1.55,0.16,1),wjOliveD,0,1.25,0.32,g);
 const barrelM=add(new THREE.CylinderGeometry(0.19,0.26,3.1,14),wjIron,0,1.85,-0.75,g);
 barrelM.rotation.x=Math.PI/2-0.42;
 add(new THREE.CylinderGeometry(0.3,0.3,0.55,12),wjDark,0,1.28,0.55,g,{cast:false}).rotation.x=Math.PI/2-0.42;
 for(const sd of[-1,1]){
  const wh=add(new THREE.TorusGeometry(0.72,0.11,9,22),wjOliveD,sd*1.08,0.74,0.25,g);
  for(let i=0;i<3;i++){const sp=add(tbox(1.34,0.11,0.1,1),wjTrunk,sd*1.08,0.74,0.25,g,{cast:false});sp.rotation.z=i*Math.PI/3;}
  add(new THREE.CylinderGeometry(0.17,0.17,0.2,10),wjIron,sd*1.08,0.74,0.25,g,{cast:false}).rotation.x=Math.PI/2;
  strut([sd*0.45,0.85,0.45],[sd*0.95,0.05,1.95],0.09,wjOliveD,g);}
 add(tbox(1.5,0.14,0.5,1),wjIron,0,0.12,1.95,g,{cast:false});
 return g;};
const gCassino=grp(120,60);{wjCassinoBase(gCassino);
 wjCannon(gCassino,-3.35,-0.35,0.58);
 wjCrates(gCassino,[[3.3,0.7,1.0,0.25],[3.35,0.65,0.85,-0.1,0.92],[2.35,-0.75,0.9,-0.3],[-2.5,1.55,0.85,0.35]]);
 wjShells(gCassino,2.35,1.55,4);wjShells(gCassino,-3.9,0.9,2);
 barrel(gCassino,4.45,1.85,0.9);}
// S8 — bear marching with the crate
const gCarry=grp(180,60);{wjCassinoBase(gCarry);
 wjCannon(gCarry,4.55,-1.9,-0.3);
 wjCrates(gCarry,[[-3.6,0.8,1.0,-0.2],[-3.55,0.75,0.82,0.18,0.92],[3.15,1.5,0.85,0.3]]);
 wjShells(gCarry,-2.55,1.85,4);
 // broken stone wall along the path
 for(let i=0;i<7;i++){const seg=add(tbox(1.35,0.85+((i*7)%3)*0.3,0.5,1),i%2?wjStone:wjStoneD,
   -4.4+i*1.45,DECK+0.5+((i*7)%3)*0.14,-2.9,gCarry);seg.rotation.y=(i%3-1)*0.06;}
 wjPuffs(gCarry,[[-2.6,DECK+0.45,-1.6,0.42],[2.8,DECK+0.45,-1.8,0.4]]);}
// S9 — corporal salute in camp
const gCorporal=grp(0,120);{wjCamp(gCorporal);
 wjCrates(gCorporal,[[-3.1,-1.9,0.85,0.2,0.82]]);wjShells(gCorporal,3.05,-1.8,4);}
// S10 — company insignia badge on a board
const gInsignia=grp(60,120);{wjCamp(gInsignia);
 const board=new THREE.Group();board.position.set(0.55,DECK,-2.35);gInsignia.add(board);
 for(const[lx,rz]of[[-1.5,0.13],[1.5,-0.13]]){const leg=add(tbox(0.15,4.3,0.15,1),wjTrunk,lx,1.95,-0.15,board);leg.rotation.z=rz;}
 add(tbox(4.15,4.15,0.18,1),wjPlankD,0,3.35,0,board);
 add(tbox(3.85,3.85,0.08,1),wjPlank,0,3.35,0.12,board,{cast:false});
 wjBadge(3.55,0.55,DECK+3.35,-2.16,gInsignia);
 // bunting between two poles
 for(const px of[-4.3,4.9])add(new THREE.CylinderGeometry(0.05,0.07,5.9,8),wjTrunk,px,DECK+2.95,-2.95,gInsignia);
 for(let i=0;i<11;i++){const t=i/10,bx=-4.3+t*9.2,by=DECK+5.75-Math.sin(t*Math.PI)*0.6;
  const tri=new THREE.Shape();tri.moveTo(-0.3,0);tri.lineTo(0.3,0);tri.lineTo(0,-0.62);tri.closePath();
  const tm=new THREE.Mesh(new THREE.ShapeGeometry(tri),i%2?wjRed:wjWhite);
  tm.position.set(bx,by+1.0,-3.4);tm.userData.ph=i*0.8;gInsignia.add(tm);wjDyn.bunting.push(tm);}
 strut([-4.3,DECK+5.85,-2.97],[0.3,DECK+5.2,-2.97],0.022,wjDark,gInsignia);
 strut([0.3,DECK+5.2,-2.97],[4.9,DECK+5.85,-2.97],0.022,wjDark,gInsignia);}
// S11 — Edinburgh Zoo gate
const gZooGate=grp(120,120);{
 ground(gZooGate,34,26,wjGrass,0,-4);
 ground(gZooGate,5.2,13,wjDirt,0,0.5,DECK+0.02);
 hill(gZooGate,-12,-15,10,5.5,wjHill);hill(gZooGate,12,-16,11,6,wjHill);
 for(const px of[-3.05,3.05]){
  add(tbox(1.25,5.6,1.25,2),wjStone,px,DECK+2.8,-2.7,gZooGate);
  add(tbox(1.55,0.5,1.55,1),wjStoneD,px,DECK+5.85,-2.7,gZooGate);
  const ball=add(new THREE.SphereGeometry(0.44,13,10),wjStoneD,px,DECK+6.5,-2.7,gZooGate,{cast:false});
  add(tbox(1.45,0.42,1.45,1),wjStoneD,px,DECK+0.21,-2.7,gZooGate,{cast:false});
  // iron railing running out from each pillar
  const dir=Math.sign(px);
  for(let i=1;i<=6;i++)add(tbox(0.07,2.5,0.07,1),wjIron,px+dir*i*0.72,DECK+1.25,-2.7,gZooGate,{cast:false});
  strut([px,DECK+2.42,-2.7],[px+dir*4.6,DECK+2.42,-2.7],0.04,wjIron,gZooGate);
  strut([px,DECK+0.75,-2.7],[px+dir*4.6,DECK+0.75,-2.7],0.03,wjIron,gZooGate);
  // open gate leaf swung inward
  const leaf=new THREE.Group();leaf.position.set(px-dir*0.55,DECK,-2.7);leaf.rotation.y=dir*1.05;gZooGate.add(leaf);
  for(let i=0;i<5;i++)add(tbox(0.06,2.45,0.06,1),wjIron,dir*(0.3+i*0.5),1.28,0,leaf,{cast:false});
  strut([0,2.42,0],[dir*2.35,2.42,0],0.04,wjIron,leaf);
  strut([0,0.55,0],[dir*2.35,0.55,0],0.03,wjIron,leaf);}
 add(tbox(7.6,0.55,0.6,1),wjStoneD,0,DECK+5.95,-2.7,gZooGate);
 wallSign('EDINBURGH ZOO',5.3,1.05,0,DECK+5.02,-2.62,gZooGate);
 leafy(gZooGate,-6.6,-1.6,1.25);leafy(gZooGate,6.8,-1.4,1.1);
 pine(gZooGate,-9,-6,1.3);pine(gZooGate,9.2,-6.5,1.2);
 makeHouse(gZooGate,-7.8,-8.5,4.4,3.6,2.7,wjWall,0.25);
 makeHouse(gZooGate,8.1,-9,4.0,3.4,2.5,wjWall2,-0.3);
 fence(gZooGate,-5.6,2.6,5.5,0.12);fence(gZooGate,5.8,2.7,5.5,-0.1);
 tufts(gZooGate,16,6,5);flowers(gZooGate,14,5);
 wjCrates(gZooGate,[[-4.35,1.35,0.85,0.3]]);barrel(gZooGate,4.5,1.5,0.88);
 wjBirds(gZooGate,4,9.5);}
// S12 — zoo enclosure, retired
const gEnclosure=grp(180,120);{
 ground(gEnclosure,34,26,wjGrass,0,-4);
 ground(gEnclosure,10,7.5,texM(P.dirt(7),14,14,'#c8b088'),0,0.2,DECK+0.02);
 hill(gEnclosure,-12,-15,10,5.5,wjHill);hill(gEnclosure,12,-16,11,6,wjHill);
 // shelter hut
 const hut=new THREE.Group();hut.position.set(-4.0,DECK,-4.3);hut.rotation.y=0.3;gEnclosure.add(hut);
 add(tbox(3.6,2.7,3.0,2),wjStone,0,1.35,0,hut);
 gableRoof(3.9,1.35,3.5,toon({color:'#7a5a44'}),0,2.7,0,hut,wjStone);
 add(tbox(1.25,2.05,0.12,1),wjDark,0,1.03,1.54,hut,{cast:false});
 const harch=add(new THREE.CylinderGeometry(0.63,0.63,0.12,16,1,false,0,Math.PI),wjDark,0,2.05,1.54,hut,{cast:false});
 harch.rotation.x=Math.PI/2;
 for(const wx of[-1.25,1.25]){const wn=add(tbox(0.72,0.85,0.08,1),wjWin,wx,1.75,1.53,hut,{cast:false});wn.userData.ndSkip=true;}
 // pool with animated rings
 const pool=add(new THREE.CircleGeometry(1.7,26),toon({color:'#3a7aa8'}),2.25,DECK+0.045,0.5,gEnclosure,{cast:false});
 pool.rotation.x=-Math.PI/2;pool.scale.y=0.72;
 for(let i=0;i<3;i++){const ring=add(new THREE.TorusGeometry(0.55+i*0.42,0.035,6,30),wjFoam,2.25,DECK+0.07,0.5,gEnclosure,{cast:false});
  ring.rotation.x=Math.PI/2;ring.userData.ph=i*1.4;ring.userData.ndSkip=true;wjDyn.rings.push(ring);}
 for(let i=0;i<8;i++)rock(gEnclosure,2.25+Math.cos(i*0.79)*1.75,DECK+0.15,0.5+Math.sin(i*0.79)*1.22,0.26+((i*3)%3)*0.08,i%2?wjRock:wjRockD);
 rock(gEnclosure,-3.3,DECK+0.5,-1.3,0.85,wjRock);rock(gEnclosure,4.7,DECK+0.42,-2.4,0.7,wjRockD);
 rock(gEnclosure,-5.9,DECK+0.35,1.2,0.6,wjRockD);
 // fallen log + stump
 const log=add(new THREE.CylinderGeometry(0.34,0.4,3.4,12),wjTrunk,-3.7,DECK+0.36,1.85,gEnclosure);
 log.rotation.z=Math.PI/2;log.rotation.y=0.35;
 add(new THREE.CylinderGeometry(0.52,0.6,0.75,13),wjTrunk,5.3,DECK+0.38,-0.7,gEnclosure);
 add(new THREE.CylinderGeometry(0.47,0.47,0.07,13),wjCream,5.3,DECK+0.78,-0.7,gEnclosure,{cast:false});
 // bucket + hay pile by the keeper
 add(new THREE.CylinderGeometry(0.34,0.27,0.55,13),wjIron,-2.55,DECK+0.28,1.55,gEnclosure);
 const hay=add(new THREE.SphereGeometry(0.85,13,9),toon({color:'#d8b860'}),2.5,DECK+0.3,-1.9,gEnclosure,{cast:false});
 hay.scale.y=0.55;
 leafy(gEnclosure,-7,-2.2,1.3);leafy(gEnclosure,7.2,-2.6,1.15);pine(gEnclosure,9.4,-6.5,1.25);pine(gEnclosure,-9.6,-6,1.15);
 // enclosure bars: back + side returns, foreground posts clear of the centre
 for(let i=0;i<17;i++)add(tbox(0.07,2.9,0.07,1),wjIron,-7.2+i*0.9,DECK+1.45,-3.35,gEnclosure,{cast:false});
 strut([-7.3,DECK+2.82,-3.35],[7.3,DECK+2.82,-3.35],0.045,wjIron,gEnclosure);
 strut([-7.3,DECK+0.6,-3.35],[7.3,DECK+0.6,-3.35],0.03,wjIron,gEnclosure);
 for(const sd of[-1,1])for(let i=0;i<6;i++)
  add(tbox(0.07,2.9,0.07,1),wjIron,sd*7.2,DECK+1.45,-2.6+i*1.05,gEnclosure,{cast:false});
 tufts(gEnclosure,18,6.5,9);flowers(gEnclosure,12,5.5);
 wjBirds(gEnclosure,4,9.5);}
const wjGroups={hook:gHook,trade:gTrade,goods:gGoods,named:gNamed,ship:gShip,enlist:gEnlist,
cassino:gCassino,carry:gCarry,corporal:gCorporal,insignia:gInsignia,zoogate:gZooGate,enclosure:gEnclosure};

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
  for (const [id, g] of Object.entries(wjGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  moonMesh.visible = false;
  // Polish flags ripple
  wjDyn.flags.forEach((fl) => {
    fl.rotation.y = Math.sin(f * 0.11 + fl.userData.ph) * 0.22;
    fl.rotation.z = Math.sin(f * 0.16 + fl.userData.ph * 2) * 0.07;
  });
  // smoke / dust puffs rise, swell and fade in a loop
  wjDyn.smokes.forEach((g) => {
    const k = ((f * 0.008) + g.userData.ph * 0.13) % 1;
    g.position.y = g.userData.baseY + k * 1.5;
    g.position.x = g.userData.baseX + Math.sin(f * 0.02 + g.userData.ph) * 0.35;
    const sc = g.userData.baseS * (0.8 + k * 0.75);
    g.scale.setScalar(sc);
    g.children.forEach((m) => { if (m.material) m.material.opacity = 0.55 * (1 - k * 0.75); });
  });
  // sea foam drifts and pulses
  wjDyn.foams.forEach((fm) => {
    fm.position.x = fm.userData.baseX + Math.sin(f * 0.03 + fm.userData.ph) * 0.45;
    const s = 1 + 0.18 * Math.sin(f * 0.09 + fm.userData.ph * 2);
    fm.scale.set(1.5 * s, 0.22, 0.55 * s);
  });
  // birds cross the sky, wings flapping
  wjDyn.birds.forEach((b) => {
    b.position.x = b.userData.baseX + Math.sin(f * 0.012 + b.userData.ph) * 2.6;
    b.position.y = b.userData.baseY + Math.sin(f * 0.07 + b.userData.ph) * 0.22;
    b.children.forEach((w) => { if (w.userData.side) w.rotation.z = w.userData.side * (0.45 + Math.sin(f * 0.42 + b.userData.ph) * 0.5); });
  });
  // troop ship rolls and pitches gently
  if (wjDyn.ship) {
    wjDyn.ship.rotation.z = Math.sin(f * 0.035) * 0.016;
    wjDyn.ship.rotation.x = Math.sin(f * 0.027 + 1) * 0.01;
    wjDyn.ship.position.y = DECK + Math.sin(f * 0.045) * 0.07;
  }
  // enlistment stamp: raised, then thumps down on the paybook mid-shot
  if (wjDyn.stamp) {
    const dip = S.id === 'enlist'
      ? smooth01(clamp01((u - 0.42) / 0.16)) - smooth01(clamp01((u - 0.74) / 0.16)) : 0;
    wjDyn.stamp.position.y = 2.05 - dip * 0.52 + Math.sin(f * 0.09) * 0.012;
    wjDyn.stamp.rotation.z = Math.sin(f * 0.05) * 0.03;
  }
  // zoo pool rings expand and fade
  wjDyn.rings.forEach((ring) => {
    const k = ((f * 0.011) + ring.userData.ph * 0.22) % 1;
    const s = 0.65 + k * 0.9;
    ring.scale.set(s, s * 0.72, 1);
    ring.material.opacity = 0.8 * (1 - k);
  });
  // insignia bunting flutters
  wjDyn.bunting.forEach((tm) => {
    tm.rotation.y = Math.sin(f * 0.14 + tm.userData.ph * 2.2) * 0.45;
    tm.rotation.z = Math.sin(f * 0.11 + tm.userData.ph) * 0.08;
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


