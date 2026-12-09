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
  for (const [cx, cy, cz, cs] of [[-20, 60, -90, 40], [40, 65, -100, 35], [90, 70, -80, 38]]) {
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

// ---- Bobby Leach world ----
const steelMat=toon({color:'#8a929c'}),steelDMat=toon({color:'#5c646e'}),waterMat2=toon({color:'#3a7a9a'}),
 foamMat2=new THREE.MeshBasicMaterial({color:'#eef6f8',transparent:true,opacity:.85,fog:true,depthWrite:false}),
 orangeMat=toon({color:'#e87818'}),orangePaleMat=toon({color:'#f8d898'}),paveMat=texM(P.cobbles(42),18,18,'#b8b0a0'),
 blanketBlueMat=toon({color:'#4a6a8a'}),castMat=toon({color:'#f4efe2'});
const streaks=[],foams=[],motesAll=[];
const steelBarrel=(p,x,y,z,s=1)=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);
 add(new THREE.CylinderGeometry(.72,.72,1.65,18),steelMat,0,.83,0,g);
 for(const yy of[.18,.83,1.48]){const t=add(new THREE.TorusGeometry(.74,.09,8,24),pgWood,0,yy,0,g,{cast:false});t.rotation.x=Math.PI/2;}
 for(let i=0;i<10;i++){const a=i/10*Math.PI*2;add(new THREE.SphereGeometry(.045,7,6),steelDMat,Math.cos(a)*.73,.83,Math.sin(a)*.73,g,{cast:false});}
 const lid=new THREE.Group();lid.position.set(-.72,1.66,0);g.add(lid);
 const disc=add(new THREE.CylinderGeometry(.72,.72,.09,18),steelDMat,.72,.05,0,lid);
 add(new THREE.SphereGeometry(.11,9,7),brassMat,.72,.16,0,lid,{cast:false});
 g.userData.lid=lid;return g;};
const peel=(p,x,y,z,s=1,ry=0)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;g.scale.setScalar(s);p.add(g);
 for(let i=0;i<5;i++){const a=i/5*Math.PI*2;const pet=add(new THREE.SphereGeometry(.42,10,7),orangeMat,Math.cos(a)*.34,.1,Math.sin(a)*.34,g,{cast:false});
  pet.scale.set(1,.28,.62);pet.rotation.y=-a;pet.rotation.z=Math.cos(a)*.35;
  const inn=add(new THREE.SphereGeometry(.3,9,6),orangePaleMat,Math.cos(a)*.3,.17,Math.sin(a)*.3,g,{cast:false});inn.scale.set(1,.18,.55);inn.rotation.y=-a;}
 add(new THREE.CylinderGeometry(.05,.07,.28,7),pgPine,0,.22,0,g,{cast:false}).rotation.z=.4;return g;};
const fallsWall=(p,x,z,w=15,h=8)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(w,h,.5,3),waterMat2,0,h/2,0,g,{cast:false});
 for(let i=0;i<52;i++){const sx=-w/2+.4+i*(w-.8)/51;const len=1.6+(i%5)*.55;
  const m=add(tbox(.13,len*1.9,.08,1),new THREE.MeshBasicMaterial({color:'#d8eef6',transparent:true,opacity:.42,fog:true,depthWrite:false}),sx,h/2,.32,g,{cast:false});m.userData.ndSkip=true;
  streaks.push({m,top:h-.4,bot:.5,phase:(i*37%100)/100,speed:.16+(i%4)*.035});}
 for(const sd of[-1,1])for(let i=0;i<5;i++)rock(g,sd*(w/2+.6+i*.35),.7+i*1.15,.4,1.55-i*.12,i%2?pgRockD:pgRock);
 add(tbox(w+3,.7,2.2,2),pgRockD,0,h+.25,-.4,g,{cast:false});
 for(let i=0;i<9;i++)pine(g,-w/2+1+i*(w-2)/8,0,.8+(i%3)*.15,h+.55);
 return g;};
const river=(p,x,z,w,d)=>{const m=ground(p,w,d,waterMat2,x,z,DECK+.03);
 for(let i=0;i<22;i++){const fm=add(new THREE.CylinderGeometry(.32+(i%3)*.14,.32+(i%3)*.14,.05,12),foamMat2,
   x-w/2+((i*53)%100)/100*w,DECK+.09,z-d/2+((i*29)%100)/100*d,p,{cast:false});
  fm.userData.ndSkip=true;foams.push({m:fm,x0:fm.position.x,range:w,phase:i*.37});}return m;};
const bedProp=(p,x,z,blanketM=blanketBlueMat)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(tbox(3.9,.28,1.7,1),pgWoodD,0,.62,0,g);add(tbox(3.7,.32,1.55,1),pgWhite,0,.9,0,g,{cast:false});
 add(tbox(.18,1.7,1.7,1),pgWoodD,-2.0,1.05,0,g);add(tbox(.18,1.05,1.7,1),pgWoodD,2.0,.75,0,g);
 for(const lx of[-1.8,1.8])for(const lz of[-.7,.7])add(tbox(.14,.62,.14,1),pgWoodD,lx,.31,lz,g);
 const pillow=add(new THREE.SphereGeometry(.55,12,8),pgWhite,-1.45,1.12,0,g,{cast:false});pillow.scale.set(1,.38,1.25);
 const blanket=add(tbox(2.55,.34,1.62,1),blanketM,.45,1.08,0,g,{cast:false});g.userData.blanket=blanket;
 add(tbox(2.55,.1,1.66,1),pgCream,.45,1.27,0,g,{cast:false});return g;};
const interior=(p,wallM=pgWall2)=>{ground(p,13,15,pgWood,0,0,DECK);
 add(tbox(13,5.6,.35,2),wallM,0,DECK+2.8,-4.6,p);
 for(const sd of[-1,1])add(tbox(.35,5.6,13,2),pgWall,sd*5.6,DECK+2.8,.5,p);
 add(tbox(13,.3,14,2),pgCream,0,DECK+5.55,.2,p,{cast:false});
 for(const bx of[-3.6,3.6])add(tbox(.28,.34,13,1),pgWoodD,bx,DECK+5.3,.2,p,{cast:false});
 const rug=add(new THREE.PlaneGeometry(6,4.2),texM(P.rugPattern(40),1,1),0,DECK+.03,1.2,p,{cast:false});rug.rotation.x=-Math.PI/2;
 add(tbox(2.1,2.8,.12,1),pgWoodD,-3.5,DECK+3.15,-4.38,p,{cast:false});
 const win=add(tbox(1.85,2.55,.06,1),pgWinDay,-3.5,DECK+3.15,-4.3,p,{cast:false});win.userData.ndSkip=true;
 add(tbox(.08,2.55,.05,1),pgWoodD,-3.5,DECK+3.15,-4.24,p,{cast:false});
 add(tbox(1.85,.08,.05,1),pgWoodD,-3.5,DECK+3.15,-4.24,p,{cast:false});
 const curtain=new THREE.Group();curtain.position.set(-4.5,DECK+4.55,-4.18);p.add(curtain);
 add(tbox(.55,2.8,.08,1),curtainMat,0,-1.4,0,curtain,{cast:false});
 add(tbox(.55,2.8,.08,1),curtainMat,2.0,-1.4,0,curtain,{cast:false});
 for(let i=0;i<10;i++){const m=add(new THREE.SphereGeometry(.035,6,5),
  new THREE.MeshBasicMaterial({color:'#ffe8c0',transparent:true,opacity:.6,fog:false}),
  -2.5+i*.55,DECK+2.2+(i%3)*.7,-1.5+(i%4)*.8,p,{cast:false});m.userData.ndSkip=true;m.userData.phase=i*1.7;motesAll.push(m);}
 return curtain;};
const calendarProp=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(tbox(1.05,1.35,.08,1),pgRed,0,0,0,g,{cast:false});
 const pages=[];
 for(let i=0;i<4;i++){const pg=new THREE.Group();pg.position.set(0,.55,.07+i*.012);g.add(pg);
  add(tbox(.9,1.1,.03,1),pgWhite,0,-.55,0,pg,{cast:false});
  for(let r=0;r<4;r++)add(tbox(.68,.05,.02,1),pgDark,0,-.3-r*.2,.03,pg,{cast:false});
  pages.push(pg);}
 g.userData.pages=pages;return g;};
const clockProp=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 add(tbox(.95,2.5,.22,1),pgWoodD,0,0,0,g);
 const face=add(new THREE.CylinderGeometry(.38,.38,.08,24),pgCream,0,.82,.14,g,{cast:false});face.rotation.x=Math.PI/2;
 const minute=new THREE.Group();minute.position.set(0,.82,.2);g.add(minute);
 add(tbox(.05,.34,.03,1),pgDark,0,.15,0,minute,{cast:false});
 const pend=new THREE.Group();pend.position.set(0,.35,.14);g.add(pend);
 add(new THREE.CylinderGeometry(.025,.025,1.15,6),brassMat,0,-.57,0,pend,{cast:false});
 add(new THREE.CylinderGeometry(.17,.17,.06,18),brassMat,0,-1.2,0,pend,{cast:false}).rotation.x=Math.PI/2;
 g.userData={minute,pend};return g;};
const lampPost=(p,x,z)=>{const g=new THREE.Group();g.position.set(x,DECK,z);p.add(g);
 add(new THREE.CylinderGeometry(.06,.09,3.1,8),pgIron,0,1.55,0,g);
 const bulb=add(new THREE.SphereGeometry(.24,12,9),pgWin,0,3.3,0,g,{cast:false});bulb.userData.ndSkip=true;
 add(new THREE.ConeGeometry(.38,.35,10),pgIron,0,3.62,0,g,{cast:false});return g;};
const sideTable=(p,x,z)=>{add(tbox(1.0,.12,.8,1),pgWood,x,DECK+.85,z,p);
 for(const lx of[-.4,.4])add(tbox(.1,.85,.7,1),pgWoodD,x+lx,DECK+.42,z,p);
 add(new THREE.CylinderGeometry(.14,.18,.42,10),pgCream,x-.22,DECK+1.12,z,p,{cast:false});
 add(tbox(.42,.09,.32,1),pgRed,x+.25,DECK+.96,z,p,{cast:false});};

// S1 hook
const gHook=grp(0,0);let spray1;
{ground(gHook,70,38,pgGrass,0,-17);river(gHook,0,-6.5,34,7);
 fallsWall(gHook,0,-11,17,8.5);
 ground(gHook,30,13,pgDirt,0,2,DECK+.04);
 hill(gHook,-16,-26,14,8,pgHillF);hill(gHook,16,-27,15,8.5,pgHill);
 for(const[x,z,s]of[[-8,-4,1.3],[8.5,-4,1.4],[-10,1,1],[10.5,1,1.1]])pine(gHook,x,z,s);
 leafy(gHook,-6.2,-1.5,1.1);leafy(gHook,6.4,-1.8,1.05);
 rock(gHook,-3.4,DECK+.3,3.6,.55);rock(gHook,3.6,DECK+.25,4.1,.45,pgRockD);
 crate(gHook,-3.9,DECK,1.2,.95,.3);barrel(gHook,4.0,1.4,.95);
 fence(gHook,-6.5,3.8,7,.25);fence(gHook,6.8,3.8,7,-.2);
 peel(gHook,1.35,DECK+.12,4.15,1.4,.6);
 spray1=dustPuffs(gHook,[[-3,DECK+1.2,-7.5,2.6],[0,DECK+1.7,-8,3.2],[3.2,DECK+1.2,-7.5,2.6],[-1.5,DECK+2.6,-8.5,2.2],[1.8,DECK+2.6,-8.5,2.2]]);
 tufts(gHook,24,10,21);flowers(gHook,14,9);}
// S2 launch
const gLaunch=grp(60,0);let barrel2,spray2;
{ground(gLaunch,70,38,pgGrass,0,-17);river(gLaunch,0,-7,36,8);
 fallsWall(gLaunch,0,-13.5,18,7);
 ground(gLaunch,32,14,pgDirt,0,1.5,DECK+.04);
 hill(gLaunch,-16,-27,14,8,pgHillF);hill(gLaunch,16,-27,15,8,pgHill);
 for(const[x,z,s]of[[-8.5,-3,1.3],[9,-3,1.4],[-10.5,2,1],[11,2,1.1]])pine(gLaunch,x,z,s);
 leafy(gLaunch,-6.4,-1,1.05);leafy(gLaunch,6.6,-1.2,1);
 // wooden launch platform + ramp to river
 add(tbox(5.2,.25,3.6,2),pgWood,0,DECK+.55,-.4,gLaunch);
 for(const px of[-2.3,2.3])for(const pz of[-1.9,1.1])add(tbox(.18,.6,.18,1),pgWoodD,px,DECK+.28,pz,gLaunch);
 const ramp=add(tbox(3.2,.16,4.6,2),pgWood,0,DECK+.28,-4.2,gLaunch);ramp.rotation.x=.14;
 barrel2=steelBarrel(gLaunch,.55,DECK+.68,-.4,1.22);
 // ropes, crates, spare barrel, sign
 strut([-2.4,DECK+.7,1.2],[2.6,DECK+.7,1.2],.035,pgDark,gLaunch);
 for(const px of[-2.4,2.6])add(tbox(.13,1.15,.13,1),pgWoodD,px,DECK+.57,1.2,gLaunch);
 crate(gLaunch,-3.6,DECK,2.8,1,.25);crate(gLaunch,3.8,DECK,3.0,.9,-.2);barrel(gLaunch,-4.4,.6,.95);
 rock(gLaunch,-2.2,DECK+.2,4.6,.4);rock(gLaunch,2.4,DECK+.16,4.8,.32,pgRockD);
 for(const px of[-1.2,.1])add(tbox(.12,1.15,.12,1),pgWoodD,px,DECK+.57,4.55,gLaunch);
 wallSign('JULY 25 1911',1.5,.46,-.55,DECK+1.28,4.65,gLaunch);
 spray2=dustPuffs(gLaunch,[[-2.5,DECK+1,-8,2.2],[2.5,DECK+1,-8,2.2],[0,DECK+1.6,-9,2.6]]);
 tufts(gLaunch,20,11,23);}
// S3 falls
const gFalls=grp(120,0);let barrel3,spray3;
{ground(gFalls,75,40,pgGrass,0,-18);river(gFalls,0,2.5,38,11);
 river(gFalls,0,-13,38,7);
 fallsWall(gFalls,0,-7.5,19,9.5);
 hill(gFalls,-18,-28,15,9,pgHillF);hill(gFalls,18,-28,16,9,pgHill);
 for(const[x,z,s]of[[-9,-2,1.4],[9.5,-2,1.4],[-11,3,1.1],[11.5,3,1.15]])pine(gFalls,x,z,s);
 leafy(gFalls,-7,1.5,1.1);leafy(gFalls,7.2,1.2,1.05);
 for(let i=0;i<7;i++)rock(gFalls,-6+i*2,DECK+.35,5.6+(i%2)*.8,.55+(i%3)*.16,i%2?pgRockD:pgRock);
 barrel3=steelBarrel(gFalls,0,DECK+8.2,-6.2,1.12);
 spray3=dustPuffs(gFalls,[[-3.4,DECK+1.3,-4.8,3],[0,DECK+2,-5.2,3.8],[3.4,DECK+1.3,-4.8,3],[-1.7,DECK+3.2,-5.6,2.6],[1.9,DECK+3.2,-5.6,2.6],[0,DECK+4.6,-6,2.2]]);
 }
// S4 rescue
const gRescue=grp(180,0);let barrel4,rope4,spray4;
{ground(gRescue,70,38,pgGrass,0,-17);river(gRescue,0,-6,36,9);
 fallsWall(gRescue,3,-17,17,7.5);
 ground(gRescue,34,15,pgDirt,0,2,DECK+.04);
 hill(gRescue,16,-26,15,8,pgHill);hill(gRescue,-17,-27,14,8,pgHillF);
 for(const[x,z,s]of[[-8.5,-2,1.3],[9,-2,1.4],[11,2.5,1.1],[-11,2.5,1]])pine(gRescue,x,z,s);
 leafy(gRescue,6.6,-.8,1.05);leafy(gRescue,-6.5,-1,1.1);
 barrel4=steelBarrel(gRescue,.3,DECK+.05,.2,1.25);
 rope4=add(new THREE.CylinderGeometry(.04,.04,3.4,7),pgDark,-1.2,DECK+1.05,1.5,gRescue,{cast:false});
 rope4.rotation.z=Math.PI/2-.18;rope4.rotation.y=.5;
 crate(gRescue,-3.9,DECK,3.4,.95,.2);barrel(gRescue,4.1,3.2,.95);crate(gRescue,3.5,DECK,-1.2,.85,-.25);
 rock(gRescue,-2.6,DECK+.2,4.9,.4);rock(gRescue,2.7,DECK+.16,5.1,.32,pgRockD);
 fence(gRescue,-7,4.2,7,.2);fence(gRescue,7.2,4.2,7,-.18);
 spray4=dustPuffs(gRescue,[[-2.8,DECK+.9,-4.5,2],[2.8,DECK+.9,-4.5,2],[0,DECK+1.3,-5.5,2.4]]);
 tufts(gRescue,20,11,27);flowers(gRescue,12,9);}
// S5 hospital
const gHosp=grp(0,60);let curtain5,cal5,clock5,casts5=[];
{curtain5=interior(gHosp,pgWall2);
 const bed=bedProp(gHosp,-.2,-.6);
 // knee casts: two white cylinders resting on blanket (no graphic detail)
 for(const cz of[-1.05,-.2]){const c=add(new THREE.CylinderGeometry(.21,.21,1.05,12),castMat,.75,DECK+1.42,cz,gHosp,{cast:false});
  c.rotation.z=Math.PI/2;casts5.push(c);}
 sideTable(gHosp,2.9,-2.2);sideTable(gHosp,-3.6,-2.4);
 cal5=calendarProp(gHosp,1.5,DECK+3.7,-4.35);
 clock5=clockProp(gHosp,3.6,DECK+3.45,-4.32);
 // shelves, bottles, chair, screen
 for(let sh=0;sh<2;sh++){add(tbox(2.2,.09,.42,1),pgWoodD,-3.7,DECK+2.1+sh*.95,-4.25,gHosp,{cast:false});
  for(let i=0;i<6;i++)add(new THREE.CylinderGeometry(.09,.11,.42+(i%3)*.1,9),
   toon({color:['#3a7a5a','#7a4a2a','#4a6a8a'][i%3]}),-4.55+i*.34,DECK+2.38+sh*.95,-4.25,gHosp,{cast:false});}
 add(tbox(.85,.12,.85,1),pgWood,3.7,DECK+.72,-.8,gHosp);add(tbox(.85,1.1,.12,1),pgWoodD,3.7,DECK+1.3,-1.2,gHosp);
 for(let i=0;i<3;i++)add(tbox(1.05,2.5,.07,1),pgCream,-4.7+i*1.02,DECK+1.25,1.4-(i%2)*.35,gHosp,{cast:false}).rotation.y=(i-1)*.28;
 add(tbox(1.6,1.15,.09,1),frameGoldMat,-.6,DECK+3.85,-4.4,gHosp,{cast:false});
 const pic=add(tbox(1.4,.95,.05,1),toon({color:'#7a9a6a'}),-.6,DECK+3.85,-4.33,gHosp,{cast:false});pic.userData.ndSkip=true;}
// S6 tour stage
const gTour=grp(60,60);let curtain6,pins6=[],barrel6;
{ground(gTour,14,16,pgWood,0,0,DECK);
 add(tbox(14,6.2,.35,2),pgWall2,0,DECK+3.1,-5.0,gTour);
 for(const sd of[-1,1])add(tbox(.35,6.2,14,2),pgWall,sd*6.2,DECK+3.1,.4,gTour);
 add(tbox(14,.3,15,2),pgCream,0,DECK+6.05,.2,gTour,{cast:false});
 for(const bx of[-3.8,3.8])add(tbox(.3,.36,14,1),pgWoodD,bx,DECK+5.78,.2,gTour,{cast:false});
 // stage platform + steps + footlights
 add(tbox(9.5,.85,4.6,2),pgWood,0,DECK+.43,-2.4,gTour);
 add(tbox(3,.42,1.0,1),pgWood,0,DECK+.21,.35,gTour);
 for(let i=0;i<7;i++){const fl=add(new THREE.SphereGeometry(.13,10,8),pgWin,-3.6+i*1.2,DECK+1.0,-.05,gTour,{cast:false});fl.userData.ndSkip=true;}
 // world map backdrop: framed board, continent blobs, pins
 add(tbox(7.6,3.6,.12,1),frameGoldMat,0,DECK+3.9,-4.78,gTour,{cast:false});
 const map=add(tbox(7.25,3.25,.06,1),toon({color:'#e8dcc0'}),0,DECK+3.9,-4.7,gTour,{cast:false});map.userData.ndSkip=true;
 for(const[bx,by,br,bc]of[[-2.5,4.6,1.05,'#6a9a5a'],[-1.7,3.4,.75,'#8aaa5a'],[-.2,4.9,.8,'#6a9a5a'],[.7,3.9,.95,'#c9a86a'],[2.2,4.7,1.1,'#7aaa6a'],[2.9,3.3,.6,'#c9a86a']]){const blob=add(new THREE.SphereGeometry(br,12,9),toon({color:bc}),bx,DECK+by,-4.62,gTour,{cast:false});blob.scale.set(.85,.5,.16);}
 for(const[px,py]of[[-2.6,4.7],[-1.2,3.6],[.4,4.9],[1.8,4.1],[2.9,3.3]]){
  const pin=add(new THREE.SphereGeometry(.14,10,8),pgRed,px,DECK+py,-4.58,gTour,{cast:false});pins6.push(pin);}
 // side curtains
 curtain6=new THREE.Group();gTour.add(curtain6);
 for(const sd of[-1,1]){add(tbox(1.15,5.4,.18,1),curtainMat,sd*4.9,DECK+3.4,-4.55,curtain6,{cast:false});
  add(tbox(1.35,.5,.2,1),goldMat,sd*4.9,DECK+6.0,-4.55,curtain6,{cast:false});}
 barrel6=steelBarrel(gTour,1.35,DECK+.85,-2.3,1.12);
 crate(gTour,-3.7,DECK+.85,-2.8,.85,.2);barrel(gTour,3.9,-3.1,.9);
 // audience chairs foreground sides
 for(const cx of[-3.4,-1.8,1.9,3.5]){add(tbox(.8,.12,.8,1),pgWoodD,cx,DECK+.62,4.6,gTour);
  add(tbox(.8,.95,.1,1),pgWoodD,cx,DECK+1.15,4.95,gTour,{cast:false});}
 const rug=add(new THREE.PlaneGeometry(8,4.6),texM(P.rugPattern(40),2,1),0,DECK+.03,2.6,gTour,{cast:false});rug.rotation.x=-Math.PI/2;}
// S7 Auckland street
const gAuck=grp(120,60);let tram7,cane7;
{ground(gAuck,72,38,pgGrass,0,-18);
 ground(gAuck,36,13,paveMat,0,2.6,DECK+.04);
 ground(gAuck,34,5.5,pgDirt,0,-3.4,DECK+.03);
 houseBack(gAuck,-5.6,-7.2,7.5,5.2,pgWall);houseBack(gAuck,3.2,-7.6,8.5,5.8,pgWall2);houseBack(gAuck,10.6,-8,5.4,4.2,pgWall);
 houseBack(gAuck,-12.4,-8.2,5.6,4.4,pgWall2);
 hill(gAuck,-17,-28,15,8,pgHillF);hill(gAuck,17,-28,16,8.5,pgHill);
 for(const[x,z,s]of[[-10,-12,1.4],[12,-12,1.4]])pine(gAuck,x,z,s);
 leafy(gAuck,-7.6,-1.8,1.05);leafy(gAuck,8.2,-2,1);
 lampPost(gAuck,-4.6,3.6);lampPost(gAuck,4.8,3.6);lampPost(gAuck,0,-.9);
 crate(gAuck,-3.8,DECK,4.4,.8,.2);barrel(gAuck,4.0,4.5,.85);
 rock(gAuck,-1.9,DECK+.14,5.2,.3);rock(gAuck,2.2,DECK+.12,5.4,.26,pgRockD);
 for(const px of[-.15,1.15])add(tbox(.12,1.15,.12,1),pgWoodD,px,DECK+.57,4.75,gAuck);
 wallSign('AUCKLAND 1926',1.55,.47,.5,DECK+1.28,4.85,gAuck);
 // tram on street behind pavement (animated)
 tram7=new THREE.Group();tram7.position.set(-8,DECK,-4.3);tram7.scale.setScalar(.82);gAuck.add(tram7);
 add(tbox(4.6,1.9,1.8,2),toon({color:'#7a2a2a'}),0,1.45,0,tram7);
 add(tbox(4.85,.22,2.0,1),pgWoodD,0,2.52,0,tram7);
 for(let i=0;i<4;i++){const win=add(tbox(.78,.85,.06,1),pgWinDay,-1.65+i*1.1,1.75,.93,tram7,{cast:false});win.userData.ndSkip=true;}
 wheel(tram7,-1.6,.5,.95,.5);wheel(tram7,1.6,.5,.95,.5);
 strut([0,2.62,0],[1.1,3.55,0],.04,pgIron,tram7);
 for(const rz of[-4.15,-2.65])add(tbox(34,.09,.12,1),pgIronL,0,DECK+.08,rz,gAuck,{cast:false});
 cane7=new THREE.Group();gAuck.add(cane7);
 strut([0,0,0],[.22,-1.25,0],.035,pgWoodD,cane7);
 const hook=add(new THREE.TorusGeometry(.14,.035,6,14,Math.PI),pgWoodD,-.02,.02,0,cane7,{cast:false});hook.rotation.z=.5;
 tufts(gAuck,16,12,29);}
// S8 slip street close
const gSlip=grp(180,60);let peel8,cane8,tram8;
{ground(gSlip,72,38,pgGrass,0,-18);
 ground(gSlip,36,14,paveMat,0,2.8,DECK+.04);
 ground(gSlip,34,5.5,pgDirt,0,-3.6,DECK+.03);
 houseBack(gSlip,-5.4,-7.4,7.5,5.2,pgWall2);houseBack(gSlip,3.4,-7.8,8.5,5.8,pgWall);houseBack(gSlip,10.8,-8.2,5.4,4.2,pgWall2);
 hill(gSlip,-17,-28,15,8,pgHillF);hill(gSlip,17,-28,16,8.5,pgHill);
 leafy(gSlip,-7.4,-1.6,1.05);leafy(gSlip,8,-1.8,1);
 lampPost(gSlip,-4.4,3.8);lampPost(gSlip,4.7,3.8);
 crate(gSlip,-3.7,DECK,4.6,.8,-.15);barrel(gSlip,3.9,4.7,.85);
 rock(gSlip,-2,DECK+.13,5.4,.28);rock(gSlip,2.3,DECK+.11,5.6,.24,pgRockD);
 peel8=peel(gSlip,.95,DECK+.1,2.15,1.15,.4);
 tram8=new THREE.Group();tram8.position.set(9,DECK,-4.4);tram8.scale.setScalar(.82);gSlip.add(tram8);
 add(tbox(4.6,1.9,1.8,2),toon({color:'#2e5a6a'}),0,1.45,0,tram8);
 add(tbox(4.85,.22,2.0,1),pgWoodD,0,2.52,0,tram8);
 for(let i=0;i<4;i++){const win=add(tbox(.78,.85,.06,1),pgWinDay,-1.65+i*1.1,1.75,.93,tram8,{cast:false});win.userData.ndSkip=true;}
 wheel(tram8,-1.6,.5,.95,.5);wheel(tram8,1.6,.5,.95,.5);
 cane8=new THREE.Group();gSlip.add(cane8);
 strut([0,0,0],[.22,-1.25,0],.035,pgWoodD,cane8);
 tufts(gSlip,14,12,31);}
// S9 hospital sombre
const gHosp2=grp(0,120);let curtain9b,cal9,clock9,bed9;
{curtain9b=interior(gHosp2,pgWall);
 bed9=bedProp(gHosp2,-.2,-.6,toon({color:'#6a7a8a'}));
 // bandaged leg shape under blanket: pale rounded ridge, flattens in worldState
 const ridge=add(new THREE.SphereGeometry(.55,12,8),castMat,.8,DECK+1.32,-.6,gHosp2,{cast:false});
 ridge.scale.set(1.7,.42,.8);bed9.userData.ridge=ridge;
 sideTable(gHosp2,2.9,-2.2);sideTable(gHosp2,-3.6,-2.4);
 cal9=calendarProp(gHosp2,1.5,DECK+3.7,-4.35);
 clock9=clockProp(gHosp2,3.6,DECK+3.45,-4.32);
 for(let sh=0;sh<2;sh++){add(tbox(2.2,.09,.42,1),pgWoodD,-3.7,DECK+2.1+sh*.95,-4.25,gHosp2,{cast:false});
  for(let i=0;i<6;i++)add(new THREE.CylinderGeometry(.09,.11,.42+(i%3)*.1,9),
   toon({color:['#3a7a5a','#7a4a2a','#4a6a8a'][i%3]}),-4.55+i*.34,DECK+2.38+sh*.95,-4.25,gHosp2,{cast:false});}
 add(tbox(.85,.12,.85,1),pgWood,3.7,DECK+.72,-.8,gHosp2);add(tbox(.85,1.1,.12,1),pgWoodD,3.7,DECK+1.3,-1.2,gHosp2);
 const vase=add(new THREE.CylinderGeometry(.16,.24,.55,10),toon({color:'#7a4a6a'}),2.9,DECK+1.2,-2.2,gHosp2,{cast:false});
 for(let i=0;i<5;i++)add(new THREE.SphereGeometry(.09,8,6),toon({color:'#e8e4f0'}),2.75+i*.08,DECK+1.62+(i%2)*.12,-2.2,gHosp2,{cast:false});}
// S10 empty room
const gEmpty=grp(60,120);let curtain10,cal10,clock10,barrel10;
{curtain10=interior(gEmpty,pgWall2);
 bedProp(gEmpty,-.55,-.7,toon({color:'#8a949e'}));
 barrel10=steelBarrel(gEmpty,2.45,DECK,-1.5,1.08);
 peel(gEmpty,1.45,DECK+.1,3.15,.95,.7);
 sideTable(gEmpty,-3.7,-2.3);
 cal10=calendarProp(gEmpty,1.2,DECK+3.7,-4.35);
 clock10=clockProp(gEmpty,3.7,DECK+3.45,-4.32);
 for(const px of[-.85,.85])add(tbox(.13,1.25,.13,1),pgWoodD,px,DECK+.62,3.6,gEmpty);
 wallSign('APRIL 1926',1.9,.55,0,DECK+1.38,3.7,gEmpty);
 add(tbox(.85,.12,.85,1),pgWood,-3.9,DECK+.72,.6,gEmpty);add(tbox(.85,1.1,.12,1),pgWoodD,-3.9,DECK+1.3,.2,gEmpty);
 crate(gEmpty,4.1,DECK,1.6,.8,.2);
 const vase=add(new THREE.CylinderGeometry(.16,.24,.55,10),toon({color:'#7a4a6a'}),-3.7,DECK+1.2,-2.3,gEmpty,{cast:false});}
const pgGroups={hook:gHook,launch:gLaunch,falls:gFalls,rescue:gRescue,hospital:gHosp,tour:gTour,auckland:gAuck,slip:gSlip,hospital2:gHosp2,empty:gEmpty};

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
  // animated waterfall streaks + river foam (continuous from frame 1)
  for (const s of streaks) {
    const cyc = ((f * 0.011 * s.speed * 6 + s.phase) % 1 + 1) % 1;
    s.m.position.y = s.top - cyc * (s.top - s.bot);
  }
  for (const fo of foams) {
    fo.m.position.x = fo.x0 + Math.sin(f * 0.03 + fo.phase * 6) * 0.55;
    fo.m.position.y = DECK + 0.09 + Math.sin(f * 0.14 + fo.phase * 9) * 0.025;
    const sc = 1 + Math.sin(f * 0.1 + fo.phase * 7) * 0.18; fo.m.scale.set(sc, 1, sc);
  }
  const puff = (list, op, sc = 1) => list.forEach((m, i) => {
    m.children.forEach(c => c.material.opacity = op);
    const cyc = ((f * 0.012 + i * 0.37) % 1 + 1) % 1;
    m.scale.setScalar(m.userData.baseScale * sc * (0.8 + cyc * 0.55));
  });
  const flipCal = (cal, rate=1) => { if(!cal) return; cal.userData.pages.forEach((pg,i)=>{
    const cyc=((u*rate*3 - i*0.28)%1+1)%1; pg.rotation.x = -Math.sin(cyc*Math.PI)*1.9; }); };
  const tickClock = (ck) => { if(!ck) return; ck.userData.pend.rotation.z=Math.sin(f*0.21)*0.36;
    ck.userData.minute.rotation.z=-u*2.2-0.4; };
  if (S.id === 'hook') puff(spray1, 0.5, 0.75);
  if (S.id === 'launch') { puff(spray2, 0.42, 0.7);
    barrel2.userData.lid.rotation.z = 0.2 + clamp01(u*1.5)*0.8; // lid swings open as he climbs
    barrel2.rotation.z = Math.sin(f*0.3)*0.012; }
  if (S.id === 'falls') { puff(spray3, 0.35 + u*0.4, 0.6 + u*0.75);
    const drop = clamp01((u-0.12)/0.76), dd = drop*drop;
    barrel3.position.set(0.65+Math.sin(u*9)*0.22, DECK + 8.2 - dd*7.55, -6.2 + drop*1.7);
    barrel3.rotation.z = drop*2.6; barrel3.rotation.x = Math.sin(f*0.25)*0.08;
    barrel3.userData.lid.rotation.z = 0.08; }
  if (S.id === 'rescue') { puff(spray4, 0.38, 0.65);
    const haul = clamp01(u/0.45);
    barrel4.position.x = 0.85 - haul*0.55; barrel4.position.z = -0.9 + haul*1.1;
    barrel4.rotation.z = Math.sin(f*0.32)*0.05*(1-haul*0.5);
    barrel4.userData.lid.rotation.z = clamp01((u-0.42)/0.25)*2.95;
    rope4.position.x = -0.85 - haul*0.35; rope4.rotation.z = Math.PI/2-0.18+Math.sin(f*0.35)*0.05; }
  if (S.id === 'hospital') { flipCal(cal5,1); tickClock(clock5);
    curtain5.rotation.z = Math.sin(f*0.06)*0.04;
    casts5.forEach((c,i)=>{ c.position.y = DECK+1.42+Math.sin(f*0.09+i*2)*0.012; }); }
  if (S.id === 'tour') { curtain6.rotation.z = Math.sin(f*0.05)*0.012;
    pins6.forEach((pin,i)=>{ const sc=1+Math.sin(f*0.16+i*1.4)*0.28; pin.scale.setScalar(sc); });
    barrel6.rotation.y = Math.sin(f*0.07)*0.06; }
  if (S.id === 'auckland') { tram7.position.x = -8.5 + u*15;
    tram7.position.y = DECK + Math.abs(Math.sin(f*0.55))*0.035;
    const wdist = Math.max(0,(f-651)/30)*0.85;
    cane7.position.set(118.2+wdist*0.8+0.62-120, DECK+1.28+Math.abs(Math.sin(f*0.28))*0.09, 61.95-60);
    cane7.rotation.z = Math.sin(f*0.28)*0.16; }
  if (S.id === 'slip') { tram8.position.x = 9 - u*13;
    tram8.position.y = DECK + Math.abs(Math.sin(f*0.55))*0.035;
    const sl=clamp01((u-0.28)/0.32);
    peel8.position.x = 0.95 + sl*0.7; peel8.rotation.y = 0.4 + sl*2.4;
    peel8.position.y = DECK+0.1+Math.sin(sl*Math.PI)*0.16;
    cane8.position.set(-0.15+sl*1.7, DECK+1.28-sl*0.95+Math.sin(sl*Math.PI)*0.35, 1.35);
    cane8.rotation.z = sl*1.15; }
  if (S.id === 'hospital2') { flipCal(cal9,0.7); tickClock(clock9);
    curtain9b.rotation.z = Math.sin(f*0.05)*0.03;
    const flat=clamp01((u-0.55)/0.3);
    bed9.userData.ridge.scale.y = 0.42*(1-flat*0.88);
    bed9.userData.ridge.position.y = DECK+1.32-flat*0.14;
    bed9.userData.blanket.scale.y = 1-flat*0.35; }
  if (S.id === 'empty') { flipCal(cal10,0.45); tickClock(clock10);
    curtain10.rotation.z = Math.sin(f*0.055)*0.045;
    barrel10.rotation.y = Math.sin(f*0.06)*0.04; }
  motesAll.forEach(m => { m.position.y += Math.sin(f * 0.05 + m.userData.phase) * 0.0035;
    m.position.x += Math.cos(f * 0.04 + m.userData.phase) * 0.0025; });
  const outdoor = !['hospital','tour','hospital2','empty'].includes(S.id);
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    if (c.visible) { c.material.opacity = 0.55; c.material.color.set('#ffffff'); }
  }
  moonMesh.visible = false;
  const glowAt = { hook:[0,7,5,0.9], launch:[60,6,5,0.9], falls:[120,8,5,0.9], rescue:[180,6,5,0.9],
    hospital:[-2,6,62,1.2], tour:[60,6.5,64,1.15], auckland:[120,6,66,0.95], slip:[180,5,66,0.95],
    hospital2:[-2,6,122,1.1], empty:[60,6.5,124,1.05] }[S.id];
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


