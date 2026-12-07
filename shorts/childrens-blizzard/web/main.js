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


// ---------- Blizzard world ----------
// Snowy Nebraska prairie + sod schoolhouse (origin), classroom interior
// (60, DECK, -30), thermometer wall (60, DECK, 30), schoolhouse interior
// with peeling roof (-60, DECK, -30), parlor piano (-60, DECK, 30).
// DECK = 2 is ground level everywhere.

// ---------- materials for this short (appended to the shared block above) ----------
const sodMat = texM(P.dirt(7), 2, 2, '#8a6a4a'); // sod schoolhouse walls: brown turf blocks
const sodDarkMat = toon({ color: '#6a4a34' }); // sod roof edge / dark sod
const tarMat = toon({ color: '#7a6a52' }); // tarpaper roof slabs — light tan-brown so the peeled undersides read as roof, not a black void (round B/C: #3a3230 then #5a4a3a still went near-black in the interiorStorm toon shading)
const snowGroundMat = texM(P.snowGround(31), 80, 80); // the prairie, snow-covered
const driftMat = toon({ color: '#e8eef7' }); // snow drifts (pale blue-white)
const fenceMat = toon({ color: '#7a5a3a' }); // fence posts + rails, weathered wood
const windmillMat = toon({ color: '#8a7a5a' }); // prairie windmill, grey-brown
const farmRoofMat = toon({ color: '#5a4a3a' }); // farmhouse roof, dark brown
const schoolWinMat = new THREE.MeshBasicMaterial({ color: '#ffcf8a', fog: true }); // schoolhouse windows: warm by morning, dark in the storm (worldState)
const farmWinMat = new THREE.MeshBasicMaterial({ color: '#ffd880', fog: false }); // the farmhouse window, glowing at the S9 frame edge (pulsed in worldState) — fog:false so the whiteout fog cannot wash the glow out
const winFrameMat = toon({ color: '#4a3524' }); // window frames, dark wood
const deskMat = toon({ color: '#6a4a2a' }); // school desks, honey wood
const deskDarkMat = toon({ color: '#4a3524' }); // desk legs / benches
const stoveMat = toon({ color: '#1e1e22' }); // pot-belly stove, near-black iron
const stovePipeMat = toon({ color: '#3a3a3e' }); // stovepipe
const boardMat = toon({ color: '#2a2e2a' }); // blackboard, dark slate green
const boardFrameMat = toon({ color: '#6a4a2a' }); // blackboard frame
const coatMat = toon({ color: '#3a2a3a' }); // the coat hanging unused on a peg (S2)
const thermoWoodMat = toon({ color: '#6a4a2a' }); // thermometer case, honey wood
const thermoGlassMat = new THREE.MeshBasicMaterial({ color: '#cfe0e8', transparent: true, opacity: 0.55, fog: true }); // thermometer glass tube
const thermoRedMat = new THREE.MeshBasicMaterial({ color: '#c82828', fog: true }); // the red line (plunges) + bulb
const thermoTickMat = toon({ color: '#2a2018' }); // tick marks (no numerals — the short has exactly 3 text elements)
const frostMat = new THREE.MeshBasicMaterial({ color: '#dfe8f2', transparent: true, opacity: 0, fog: true, depthWrite: false }); // frost creeping over the glass
const dotMat = toon({ color: '#2a2a30' }); // S9: the line as dark dots on white
const footMat = new THREE.MeshBasicMaterial({ color: '#3a3a42', transparent: true, opacity: 0.9, fog: true, depthWrite: false }); // S10 footprints (fill with snow)
const shadowBandMat = new THREE.MeshBasicMaterial({ color: '#2a3038', transparent: true, opacity: 0, fog: true, depthWrite: false }); // S3: the cloud wall's shadow advancing over the farms
const pianoMat = toon({ color: '#3a2418' }); // upright piano, dark mahogany
const pianoKeyMat = toon({ color: '#f2f2ee' }); // piano keys, ivory
const pianoKeyDarkMat = toon({ color: '#1a1a1a' }); // black keys
const rugParlorMat = texM(P.rugPattern(40), 1, 1); // parlor rug, patterned
const lampShadeMat = toon({ color: '#c9a24a' }); // parlor lamp shade, warm brass
const curtainMat2 = toon({ color: '#7a3a3a' }); // parlor curtains, deep red
const ceilMat = texM(P.planks(1), 1, 6, '#8a7a5a'); // interior ceilings, warm planks
const beamMat2 = texM(P.beam(2), 1, 2); // ceiling beams

// the sheet-music cover: cream paper, the title in bold serif with curly
// quotes, and an ink sketch of a woman leading a line of children. The ONLY
// text on it is the title — the short has exactly 3 text elements.
const sheetMusicCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 640; const g = c.getContext('2d');
  g.fillStyle = '#f2e8d0'; g.fillRect(0, 0, 512, 640);
  g.strokeStyle = '#2b2118'; g.lineWidth = 6; g.strokeRect(14, 14, 484, 612);
  g.fillStyle = '#2b2118'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 52px DejaVu Serif, serif';
  g.fillText('\u201cTHIRTEEN', 256, 78);
  g.fillText('WERE SAVED\u201d', 256, 138);
  g.lineWidth = 3; g.beginPath(); g.moveTo(90, 180); g.lineTo(422, 180); g.stroke();
  // the sketch: a tall woman (Minnie) leading a line of small figures
  g.strokeStyle = '#2b2118'; g.lineWidth = 5; g.lineCap = 'round';
  const fig = (x, y, s) => {
    g.beginPath(); g.arc(x, y - 34 * s, 13 * s, 0, 7); g.stroke(); // head
    g.beginPath(); g.moveTo(x, y - 21 * s); g.lineTo(x, y + 22 * s); g.stroke(); // body
    g.beginPath(); g.moveTo(x, y - 12 * s); g.lineTo(x + 16 * s, y + 2 * s); g.stroke(); // leading arm
    g.beginPath(); g.moveTo(x, y - 12 * s); g.lineTo(x - 14 * s, y + 4 * s); g.stroke(); // trailing arm
    g.beginPath(); g.moveTo(x, y + 22 * s); g.lineTo(x - 9 * s, y + 52 * s); g.stroke(); // leg
    g.beginPath(); g.moveTo(x, y + 22 * s); g.lineTo(x + 9 * s, y + 52 * s); g.stroke(); // leg
  };
  fig(120, 300, 1.5); // Minnie, taller, ahead
  for (let i = 0; i < 6; i++) fig(185 + i * 42, 330, 1); // the line of children
  for (let i = 0; i < 4; i++) fig(200 + i * 42, 430, 1); // a second row, trailing
  // snow ground line under the sketch
  g.lineWidth = 3; g.beginPath(); g.moveTo(60, 520); g.lineTo(452, 520); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.moveTo(90, 545); g.lineTo(422, 545); g.stroke();
  return c;
})();
const sheetMusicMat = new THREE.MeshBasicMaterial({ map: P.tex(sheetMusicCanvas), fog: true });

// ---------- helpers (local to this short) ----------
// a dark storm cloud billboard (fxCloud canvas, dark tint) — a child of a set
// group, so it hides with the set. Faces +z (south), toward the S3 camera.
const makeDarkCloud = (parent, x, y, z, s, seed = 3, tint = '#3a4048', op = 0.92) => {
  const c = document.createElement('canvas'); c.width = 600; c.height = 400;
  const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
  pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, seed);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: op, fog: false, depthWrite: false, color: tint }));
  m.position.set(x, y, z); m.scale.setScalar(s); m.userData.ndSkip = true; m.renderOrder = -1; parent.add(m); return m;
};
// a snow drift: a half-buried white mound
const makeDrift = (parent, x, z, s, seed = 5) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); parent.add(g);
  const d = add(new THREE.SphereGeometry(1, 12, 8), driftMat, 0, -0.15, 0, g, { cast: false });
  d.scale.set(2.2 * s, 0.55 * s, 1.4 * s);
  const d2 = add(new THREE.SphereGeometry(1, 10, 8), driftMat, 1.4 * s, -0.2, 0.5 * s, g, { cast: false });
  d2.scale.set(1.2 * s, 0.4 * s, 0.9 * s);
  return g;
};
// a fence run: posts + two rails, from (x1,z1) to (x2,z2)
const makeFence = (parent, x1, z1, x2, z2) => {
  const g = new THREE.Group(); parent.add(g);
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / 2.2));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    add(tbox(0.14, 1.1, 0.14, 1), fenceMat, x1 + dx * t, DECK + 0.55, z1 + dz * t, g, { cast: false });
  }
  for (const h of [0.45, 0.85]) {
    const rail = add(tbox(len, 0.09, 0.06, 1), fenceMat, (x1 + x2) / 2, DECK + h, (z1 + z2) / 2, g, { cast: false });
    rail.rotation.y = -Math.atan2(dz, dx);
  }
  return g;
};
// a prairie windmill: four legs, a tank, a fan of blades (slowly turning in worldState)
const makeWindmill = (parent, x, z, h = 9) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); parent.add(g);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = add(new THREE.CylinderGeometry(0.07, 0.09, h, 5), windmillMat, sx * 0.9, h / 2, sz * 0.9, g, { cast: false });
    leg.rotation.z = -sx * 0.1; leg.rotation.x = sz * 0.1;
  }
  add(tbox(1.6, 0.12, 1.6, 1), windmillMat, 0, h * 0.62, 0, g, { cast: false });
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 10), windmillMat, 0, h * 0.78, 0, g, { cast: false });
  const fan = new THREE.Group(); fan.position.set(0, h, 0.9); g.add(fan);
  for (let i = 0; i < 6; i++) {
    const b = add(tbox(0.5, 1.6, 0.04, 1), windmillMat, 0, 1.1, 0, fan, { cast: false });
    const holder = new THREE.Group(); holder.rotation.z = i * Math.PI / 3; holder.add(b); fan.add(holder);
    b.position.set(0, 1.1, 0);
  }
  add(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 6), windmillMat, 0, 0, 0, fan, { cast: false }).rotation.x = Math.PI / 2;
  g.userData.fan = fan;
  return g;
};
// a school desk: top + front modesty panel (hides the pupil's legs) + bench
const makeDesk = (parent, x, z, ry = 0) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); g.rotation.y = ry; parent.add(g);
  add(tbox(1.15, 0.07, 0.65, 1), deskMat, 0, 0.78, 0, g);
  add(tbox(1.1, 0.7, 0.05, 1), deskDarkMat, 0, 0.4, 0.28, g); // the front panel (faces the camera)
  add(tbox(0.08, 0.75, 0.6, 1), deskDarkMat, -0.5, 0.38, 0, g);
  add(tbox(0.08, 0.75, 0.6, 1), deskDarkMat, 0.5, 0.38, 0, g);
  add(tbox(1.0, 0.05, 0.3, 1), deskMat, 0, 0.45, -0.55, g); // the bench
  add(tbox(0.06, 0.45, 0.28, 1), deskDarkMat, -0.42, 0.22, -0.55, g);
  add(tbox(0.06, 0.45, 0.28, 1), deskDarkMat, 0.42, 0.22, -0.55, g);
  // a book + slate on the desk top
  add(tbox(0.28, 0.05, 0.2, 1), toon({ color: '#7a2a2a' }), -0.25, 0.84, 0, g, { cast: false });
  add(tbox(0.24, 0.02, 0.18, 1), boardMat, 0.25, 0.83, 0, g, { cast: false });
  return g;
};
// a pot-belly stove: black body + door + pipe to the ceiling
const makeStove = (parent, x, z) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.42, 0.5, 1.0, 12), stoveMat, 0, 0.55, 0, g);
  add(new THREE.SphereGeometry(0.42, 12, 8), stoveMat, 0, 1.05, 0, g);
  add(tbox(0.3, 0.35, 0.06, 1), stovePipeMat, 0, 0.55, 0.46, g, { cast: false });
  add(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 8), stovePipeMat, 0, 2.3, 0, g, { cast: false });
  for (const [sx, sz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]])
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 5), stovePipeMat, sx, 0.12, sz, g, { cast: false });
  return g;
};
// a coat hanging on a peg: a dark coat shape (body + sleeves), slightly angled
const makeCoat = (parent, x, y, z, ry = 0) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const body = add(tbox(0.5, 0.95, 0.1, 1), coatMat, 0, -0.4, 0, g, { cast: false });
  body.rotation.z = 0.06;
  const sl = add(tbox(0.14, 0.7, 0.08, 1), coatMat, -0.3, -0.35, 0, g, { cast: false });
  sl.rotation.z = 0.25;
  const sr = add(tbox(0.14, 0.7, 0.08, 1), coatMat, 0.3, -0.35, 0, g, { cast: false });
  sr.rotation.z = -0.2;
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 5), fenceMat, 0, 0.12, 0, g, { cast: false }).rotation.x = Math.PI / 2; // the peg
  return g;
};
// a gable roof on pivot groups at the eaves, so worldState can lift / peel it.
// Ridge runs along X; slabs slope north/south. Returns {n, s} pivot groups.
const makeRoofPivots = (parent, cx, cy, cz, w, rise, run, mat, thick = 0.12) => {
  const slope = Math.hypot(run, rise), ang = Math.atan2(rise, run);
  const gN = new THREE.Group(); gN.position.set(cx, cy, cz - run); parent.add(gN);
  // the slab's centre sits at (rise/2, run/2) so its near edge is exactly at
  // the eave pivot and its far edge lands on the ridge (cy+rise, cz).
  const mN = add(tbox(w + 0.4, thick, slope + 0.3, 1), mat, 0, rise / 2, run / 2, gN, { cast: false });
  mN.rotation.x = -ang;
  const gS = new THREE.Group(); gS.position.set(cx, cy, cz + run); parent.add(gS);
  const mS = add(tbox(w + 0.4, thick, slope + 0.3, 1), mat, 0, rise / 2, -run / 2, gS, { cast: false });
  mS.rotation.x = ang;
  // gable triangles at the east/west ends (in the y-z plane)
  const tri = new THREE.Shape();
  tri.moveTo(-run - 0.05, 0); tri.lineTo(run + 0.05, 0); tri.lineTo(0, rise); tri.closePath();
  const triGeo = new THREE.ShapeGeometry(tri);
  for (const s of [-1, 1]) {
    const g = new THREE.Mesh(triGeo, sodMat);
    g.position.set(cx + s * (w / 2 + 0.02), cy, cz); g.rotation.y = s * Math.PI / 2; g.castShadow = true; parent.add(g);
  }
  return { n: gN, s: gS, ang };
};

// ---------- the snowy prairie (S1, S3, S5, S8, S9, S10) ----------
const snowGround = add(new THREE.PlaneGeometry(2000, 2000), snowGroundMat, 0, 1.98, 0, scene, { cast: false });
snowGround.rotation.x = -Math.PI / 2;
const prairieGroup = new THREE.Group(); scene.add(prairieGroup);

// the sod schoolhouse at the origin, facing south (+z). Walls 7 x 5 m, 3 m
// high; gable roof, ridge along X, tarpaper slabs on eave pivots (S5 lifts
// them, S6 peels the interior copy). Door on the south wall, on its own
// group so worldState can rip it off its hinges (S5).
const schoolGroup = new THREE.Group(); prairieGroup.add(schoolGroup);
{
  // south wall in segments around the door opening (x -0.55..0.55, y 2..4.1)
  add(tbox(2.95, 3, 0.3, 2), sodMat, -2.02, 3.5, 2.5, schoolGroup);
  add(tbox(2.95, 3, 0.3, 2), sodMat, 2.02, 3.5, 2.5, schoolGroup);
  add(tbox(1.1, 0.9, 0.3, 1), sodMat, 0, 4.55, 2.5, schoolGroup); // lintel above the door
  // north wall, solid, with one window
  add(tbox(7, 3, 0.3, 2), sodMat, 0, 3.5, -2.5, schoolGroup);
  // east + west walls
  add(tbox(0.3, 3, 4.7, 2), sodMat, -3.5, 3.5, 0, schoolGroup);
  add(tbox(0.3, 3, 4.7, 2), sodMat, 3.5, 3.5, 0, schoolGroup);
  // windows: warm glass + dark frames + cross bars
  const win = (x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 3.3, z); g.rotation.y = ry; schoolGroup.add(g);
    add(tbox(0.95, 1.05, 0.06, 1), schoolWinMat, 0, 0, 0.02, g, { cast: false }).userData.ndSkip = true;
    add(tbox(1.05, 0.08, 0.08, 1), winFrameMat, 0, 0.55, 0.04, g, { cast: false });
    add(tbox(1.05, 0.08, 0.08, 1), winFrameMat, 0, -0.55, 0.04, g, { cast: false });
    add(tbox(0.08, 1.1, 0.08, 1), winFrameMat, -0.5, 0, 0.04, g, { cast: false });
    add(tbox(0.08, 1.1, 0.08, 1), winFrameMat, 0.5, 0, 0.04, g, { cast: false });
    add(tbox(0.06, 1.0, 0.05, 1), winFrameMat, 0, 0, 0.05, g, { cast: false });
    add(tbox(0.9, 0.06, 0.05, 1), winFrameMat, 0, 0, 0.05, g, { cast: false });
  };
  win(-2.2, 2.66, 0); win(2.2, 2.66, 0); win(0, -2.66, Math.PI);
  // stovepipe chimney on the roof, west end
  add(new THREE.CylinderGeometry(0.14, 0.14, 1.6, 8), stovePipeMat, -2.4, 6.6, 0, schoolGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.2, 0.16, 0.25, 8), stoveMat, -2.4, 7.4, 0, schoolGroup, { cast: false });
}
// the roof: tarpaper slabs on eave pivots (worldState lifts them in S5)
const schoolRoof = makeRoofPivots(schoolGroup, 0, 5, 0, 7, 1.6, 2.65, tarMat);
// the door: its own group, hinged at the west jamb (x -0.55), so it can swing
// out and tumble away in S5.
const doorGroup = new THREE.Group(); doorGroup.position.set(-0.55, DECK, 2.56); doorGroup.rotation.order = 'YXZ'; schoolGroup.add(doorGroup);
{
  add(tbox(1.1, 2.1, 0.1, 1), toon({ color: '#5a3a24' }), 0.55, 1.05, 0, doorGroup);
  add(tbox(1.1, 0.12, 0.12, 1), winFrameMat, 0.55, 1.9, 0.06, doorGroup, { cast: false });
  add(tbox(1.1, 0.12, 0.12, 1), winFrameMat, 0.55, 0.3, 0.06, doorGroup, { cast: false });
  const knob = add(new THREE.SphereGeometry(0.06, 8, 6), brassMat, 0.95, 1.05, 0.09, doorGroup, { cast: false });
  knob.userData.ndSkip = true;
}
// the farmhouse the line walks to (12, -20): walls, gable roof, chimney, and
// the GLOWING window on its south wall (S9 frame edge).
const farmGroup = new THREE.Group(); farmGroup.position.set(12, DECK, -20); prairieGroup.add(farmGroup);
{
  add(tbox(4.2, 2.6, 3.6, 2), plasterMat, 0, 1.3, 0, farmGroup);
  gableRoof(4.2, 1.4, 3.9, farmRoofMat, 0, 2.6, 0, farmGroup, plasterMat);
  add(tbox(0.5, 1.2, 0.5, 1), stoneMat, 1.1, 3.6, 0, farmGroup, { cast: false });
  const fw = add(tbox(0.9, 1.0, 0.06, 1), farmWinMat, -0.9, 1.4, 1.83, farmGroup, { cast: false });
  fw.userData.ndSkip = true;
  add(tbox(1.0, 0.08, 0.08, 1), winFrameMat, -0.9, 1.95, 1.85, farmGroup, { cast: false });
  add(tbox(1.0, 0.08, 0.08, 1), winFrameMat, -0.9, 0.85, 1.85, farmGroup, { cast: false });
  add(tbox(0.08, 1.1, 0.08, 1), winFrameMat, -1.4, 1.4, 1.85, farmGroup, { cast: false });
  add(tbox(0.08, 1.1, 0.08, 1), winFrameMat, -0.4, 1.4, 1.85, farmGroup, { cast: false });
  const fw2 = add(tbox(0.8, 0.9, 0.06, 1), farmWinMat, 0.9, 1.4, 1.83, farmGroup, { cast: false });
  fw2.userData.ndSkip = true;
}
// distant farmhouses for the S3 top-down (small, far north)
makeHouse(prairieGroup, -30, -32, 4, 3.5, 2.6);
makeHouse(prairieGroup, 28, -34, 4.5, 3.5, 2.6);
// fences: along the path to the farmhouse + a field fence north of the school
makeFence(prairieGroup, -6, 12, 10, 12);
makeFence(prairieGroup, -20, -12, 20, -12);
makeFence(prairieGroup, 6, -6, 10, -16);
// bare winter trees + a windmill
bareTree(-12, -8, 7, 1, prairieGroup);
bareTree(16, -10, 8, 1.1, prairieGroup);
bareTree(-22, 8, 6.5, 0.9, prairieGroup);
bareTree(20, 14, 7, 1, prairieGroup);
bareTree(-8, -18, 7.5, 1, prairieGroup);
bareTree(26, 2, 6, 0.85, prairieGroup);
const windmill = makeWindmill(prairieGroup, -18, -14, 9);
// snow drifts scattered over the prairie
makeDrift(prairieGroup, 8, 8, 1.2);
makeDrift(prairieGroup, -10, 16, 1.5);
makeDrift(prairieGroup, 14, -6, 1.0);
makeDrift(prairieGroup, -16, -2, 1.3);
makeDrift(prairieGroup, 4, -14, 0.9);
makeDrift(prairieGroup, -26, -6, 1.4);
makeDrift(prairieGroup, 22, 6, 1.1);

// S9: the line as dark dots on white — 14 small dark flattened discs on the
// snow, leading from the schoolhouse toward the farmhouse. Minnie's dot is
// the largest, at the head (nearest the farmhouse). A faint footprint trail
// follows behind the dots.
const dotsGroup = new THREE.Group(); scene.add(dotsGroup);
{
  const from = [0.5, -1.5], to = [10.5, -17.5];
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const x = from[0] + (to[0] - from[0]) * t, z = from[1] + (to[1] - from[1]) * t;
    const r = i === 0 ? 0.24 : 0.15 + (i % 3) * 0.02;
    const d = add(new THREE.SphereGeometry(r, 10, 6), dotMat, x, 2.04, z, dotsGroup, { cast: false });
    d.scale.y = 0.45;
    // a faint footprint pair behind each dot
    if (i > 0) {
      const px = x - (to[0] - from[0]) / 13 * 0.5, pz = z - (to[1] - from[1]) / 13 * 0.5;
      const fp = add(new THREE.SphereGeometry(0.09, 8, 6), footMat, px, 2.03, pz, dotsGroup, { cast: false });
      fp.scale.y = 0.3;
    }
  }
}
// S10: three sets of footprints leading away north from the Plainview teacher
// at (-25, 2). Each trail curves slightly; the prints fill with snow (worldState).
const footGroup = new THREE.Group(); scene.add(footGroup);
{
  const trails = [[-25.9, 0.3], [-25, -0.5], [-24.1, 0.2]];
  for (const [sx, curve] of trails) {
    for (let i = 0; i < 9; i++) {
      const z = 0.5 - i * 1.3;
      const x = sx + Math.sin(i * 0.7) * 0.35 + curve * i * 0.12;
      const p = add(new THREE.SphereGeometry(0.26, 8, 6), footMat, x, 2.03, z, footGroup, { cast: false });
      p.scale.set(1, 0.3, 2.0);
      p.rotation.y = (i % 2 ? 0.12 : -0.12);
    }
  }
}

// ---------- classroom interior (60, DECK, -30) — S2 ----------
// Room x 56..64, z -34..-26, floor y 2, ceiling y 5.6. Complete: floor, 4
// walls, ceiling + beams. Window on the west wall (morning sun + a dark
// cloud sliding across it as the front arrives); blackboard on the north
// wall; desks in two rows; stove; coat peg with the unused coat (east wall).
const classroomGroup = new THREE.Group(); scene.add(classroomGroup);
{
  const C = classroomGroup, cx = 60, cz = -30;
  add(tbox(8, 0.15, 8, 4), texM(P.planks(1), 4, 4), cx, 1.95, cz, C, { cast: false }); // floor
  add(tbox(8, 0.15, 8, 4), ceilMat, cx, 5.65, cz, C, { cast: false }); // ceiling
  for (const bx of [57.5, 60, 62.5]) add(tbox(0.25, 0.25, 8, 1), beamMat2, bx, 5.45, cz, C, { cast: false }); // ceiling beams
  // north wall (blackboard wall), solid
  add(tbox(8, 3.6, 0.25, 4), plasterMat, cx, 3.8, -34, C);
  // south wall, solid
  add(tbox(8, 3.6, 0.25, 4), plasterMat, cx, 3.8, -26, C);
  // east wall, solid
  add(tbox(0.25, 3.6, 8, 4), plasterMat, 64, 3.8, cz, C);
  // west wall in segments around the window opening (x 56, y 2.9..4.3, z -31..-29)
  add(tbox(0.25, 3.6, 3, 2), plasterMat, 56, 3.8, -32.5, C);
  add(tbox(0.25, 3.6, 3, 2), plasterMat, 56, 3.8, -27.5, C);
  add(tbox(0.25, 0.9, 2, 1), plasterMat, 56, 2.45, -30, C); // below the window
  add(tbox(0.25, 1.3, 2, 1), plasterMat, 56, 4.95, -30, C); // above the window
  // the window: warm sky plane outside + frame + cross bars + sun shaft
  const winGlow = add(tbox(0.06, 1.4, 2, 1), new THREE.MeshBasicMaterial({ color: '#ffe8b8', fog: true }), 55.8, 3.6, -30, C, { cast: false });
  winGlow.userData.ndSkip = true;
  add(tbox(0.1, 0.08, 2.1, 1), winFrameMat, 56, 4.32, -30, C, { cast: false });
  add(tbox(0.1, 0.08, 2.1, 1), winFrameMat, 56, 2.88, -30, C, { cast: false });
  add(tbox(0.1, 1.5, 0.08, 1), winFrameMat, 56, 3.6, -31.02, C, { cast: false });
  add(tbox(0.1, 1.5, 0.08, 1), winFrameMat, 56, 3.6, -28.98, C, { cast: false });
  add(tbox(0.06, 1.4, 0.06, 1), winFrameMat, 56, 3.6, -30, C, { cast: false });
  const shaft = add(new THREE.PlaneGeometry(2.2, 3.4), new THREE.MeshBasicMaterial({ color: '#ffe8b8', transparent: true, opacity: 0.16, fog: false, depthWrite: false, side: THREE.DoubleSide }), 58.2, 3.4, -30, C, { cast: false });
  shaft.rotation.z = 0.5; shaft.rotation.y = Math.PI / 2; shaft.userData.ndSkip = true;
  // the dark front cloud outside the window (slides across during S2)
  const winCloud = add(new THREE.PlaneGeometry(2.6, 1.8), new THREE.MeshBasicMaterial({ color: '#3a4048', transparent: true, opacity: 0.9, fog: false, depthWrite: false }), 55.6, 3.6, -30, C, { cast: false });
  winCloud.userData.ndSkip = true;
  C.userData.winCloud = winCloud;
  // blackboard on the north wall (blank — no writing; the short has exactly 3 text elements)
  add(tbox(3.2, 1.3, 0.08, 2), boardMat, 60, 3.7, -33.85, C);
  add(tbox(3.4, 0.1, 0.1, 1), boardFrameMat, 60, 4.4, -33.82, C, { cast: false });
  add(tbox(3.4, 0.1, 0.1, 1), boardFrameMat, 60, 3.0, -33.82, C, { cast: false });
  add(tbox(0.1, 1.4, 0.1, 1), boardFrameMat, 58.35, 3.7, -33.82, C, { cast: false });
  add(tbox(0.1, 1.4, 0.1, 1), boardFrameMat, 61.65, 3.7, -33.82, C, { cast: false });
  add(tbox(3.2, 0.06, 0.3, 1), boardFrameMat, 60, 2.95, -33.7, C, { cast: false }); // chalk ledge
  // teacher's desk at the front
  add(tbox(1.4, 0.08, 0.7, 1), deskMat, 62, 2.85, -32.9, C);
  add(tbox(1.3, 0.8, 0.6, 1), deskDarkMat, 62, 2.4, -32.9, C);
  // pupil desks: two rows of three
  makeDesk(C, 58, -30.2); makeDesk(C, 60, -30.2); makeDesk(C, 62, -30.2);
  makeDesk(C, 58.5, -32.0); makeDesk(C, 60.5, -32.0); makeDesk(C, 62.5, -32.0);
  // stove in the north-east corner, pipe to the ceiling
  makeStove(C, 63, -33.2);
  // coat peg on the east wall with the coat hanging UNUSED (S2)
  add(tbox(0.08, 0.5, 1.6, 1), deskDarkMat, 63.85, 4.2, -28, C, { cast: false });
  makeCoat(C, 63.7, 4.1, -28, -Math.PI / 2);
  // a wall map frame (blank parchment — no text) + a shelf with books, north wall
  add(tbox(1.2, 1.5, 0.06, 1), toon({ color: '#d8c9a6' }), 57.5, 3.8, -33.85, C, { cast: false });
  add(tbox(1.3, 0.08, 0.06, 1), winFrameMat, 57.5, 4.6, -33.82, C, { cast: false });
  add(tbox(1.3, 0.08, 0.06, 1), winFrameMat, 57.5, 3.0, -33.82, C, { cast: false });
  add(tbox(1.6, 0.06, 0.4, 1), deskMat, 57.5, 2.9, -33.7, C, { cast: false });
  for (let i = 0; i < 4; i++) add(tbox(0.16, 0.4, 0.28, 1), toon({ color: ['#7a2a2a', '#2a4a6a', '#4a6a2a', '#8a6a2a'][i] }), 56.9 + i * 0.22, 3.12, -33.7, C, { cast: false });
}

// ---------- thermometer wall (60, DECK, 30) — S4 ----------
// A plaster wall segment with a big thermometer: wooden case, glass tube,
// red line that plunges (worldState), tick marks with NO numerals, frost
// creeping over the glass (worldState). A wainscot strip + floor strip ground it.
const thermoGroup = new THREE.Group(); scene.add(thermoGroup);
{
  const T = thermoGroup;
  add(tbox(3.2, 3.8, 0.25, 2), plaster2Mat, 60, 3.9, 30, T);
  add(tbox(3.2, 0.5, 0.3, 1), deskDarkMat, 60, 2.25, 30.05, T, { cast: false }); // wainscot
  add(tbox(3.2, 0.15, 1.2, 2), texM(P.planks(1), 2, 1), 60, 1.95, 30.7, T, { cast: false }); // floor strip
  // the thermometer case
  add(tbox(0.72, 2.0, 0.1, 1), thermoWoodMat, 60, 3.9, 30.18, T);
  add(tbox(0.72, 0.08, 0.12, 1), thermoWoodMat, 60, 4.94, 30.18, T, { cast: false });
  add(tbox(0.72, 0.08, 0.12, 1), thermoWoodMat, 60, 2.86, 30.18, T, { cast: false });
  // the glass tube (pale) + the red line inside (animated: scale.y shrinks)
  const tube = add(tbox(0.14, 1.6, 0.05, 1), thermoGlassMat, 60, 3.95, 30.24, T, { cast: false });
  tube.userData.ndSkip = true;
  // red line: a thin box whose TOP drops as thermoK rises. Anchor: the mesh
  // is positioned by worldState (its centre y = bulbTop + height/2).
  const redLine = add(tbox(0.05, 1.5, 0.03, 1), thermoRedMat, 60, 3.95, 30.26, T, { cast: false });
  redLine.userData.ndSkip = true;
  T.userData.redLine = redLine;
  // the bulb at the bottom
  const bulb = add(new THREE.SphereGeometry(0.14, 12, 10), thermoRedMat, 60, 3.12, 30.26, T, { cast: false });
  bulb.userData.ndSkip = true;
  // tick marks down the right side of the case (no numerals)
  for (let i = 0; i < 9; i++) {
    const big = i % 2 === 0;
    add(tbox(big ? 0.14 : 0.08, 0.03, 0.02, 1), thermoTickMat, 60.3, 3.25 + i * 0.16, 30.24, T, { cast: false });
  }
  // frost: a pale plane over the glass, opacity driven by frostK
  const frost = add(new THREE.PlaneGeometry(0.6, 1.9), frostMat, 60, 3.9, 30.28, T, { cast: false });
  frost.userData.ndSkip = true;
  T.userData.frost = frost;
}

// ---------- schoolhouse interior (-60, DECK, -30) — S6, S7 ----------
// Room x -64..-56, z -34..-26, floor y 2, walls 3.6 high. The ceiling IS the
// tarpaper-and-sod roof on eave pivots: worldState peels it off overhead in
// S6 (snow pours in). Desks shoved aside, stove, blackboard, coat pegs.
const schoolIntGroup = new THREE.Group(); scene.add(schoolIntGroup);
{
  const G = schoolIntGroup, cx = -60, cz = -30;
  add(tbox(8, 0.15, 8, 4), texM(P.planks(1), 4, 4), cx, 1.95, cz, G, { cast: false }); // floor
  // walls: sod (dirt texture), with a doorway gap in the south wall (the door
  // was ripped off — snow light comes through it)
  add(tbox(8, 3.6, 0.25, 4), sodMat, cx, 3.8, -34, G); // north wall
  add(tbox(3.4, 3.6, 0.25, 2), sodMat, -62.3, 3.8, -26, G); // south wall, west of the door
  add(tbox(3.4, 3.6, 0.25, 2), sodMat, -57.7, 3.8, -26, G); // south wall, east of the door
  add(tbox(1.2, 1.5, 0.25, 1), sodMat, -60, 5.05, -26, G); // lintel above the doorway
  add(tbox(0.25, 3.6, 8, 4), sodMat, -64, 3.8, cz, G); // west wall
  add(tbox(0.25, 3.6, 8, 4), sodMat, -56, 3.8, cz, G); // east wall
  // the roof on eave pivots (the ceiling): peels off in S6
  const roof = makeRoofPivots(G, cx, 5.6, cz, 8, 1.6, 4, tarMat);
  G.userData.roof = roof;
  // a snow pile on the floor, growing as the roof peels (worldState scales it)
  const pile = add(new THREE.SphereGeometry(1, 12, 8), driftMat, -60, 1.9, -30.5, G, { cast: false });
  pile.scale.set(2.6, 0.12, 1.8);
  G.userData.snowPile = pile;
  // blackboard on the north wall (blank)
  add(tbox(3.2, 1.3, 0.08, 2), boardMat, -60, 3.7, -33.85, G);
  add(tbox(3.4, 0.1, 0.1, 1), boardFrameMat, -60, 4.4, -33.82, G, { cast: false });
  add(tbox(3.4, 0.1, 0.1, 1), boardFrameMat, -60, 3.0, -33.82, G, { cast: false });
  // desks shoved aside: two tipped against the west wall, one askew centre
  const d1 = makeDesk(G, -63, -28.5, 0.5); d1.rotation.z = 0.35;
  const d2 = makeDesk(G, -63.2, -31.5, -0.3); d2.rotation.z = -0.3;
  makeDesk(G, -57.5, -32.5, 0.9);
  // stove in the north-east corner
  makeStove(G, -57, -33.2);
  // coat pegs on the east wall, coats still hanging
  add(tbox(0.08, 0.5, 1.6, 1), deskDarkMat, -56.15, 4.2, -28, G, { cast: false });
  makeCoat(G, -56.3, 4.1, -28.4, Math.PI / 2);
  makeCoat(G, -56.3, 4.1, -27.4, Math.PI / 2);
  // a fallen bench + scattered slates near the huddle
  add(tbox(1.0, 0.06, 0.3, 1), deskMat, -61.5, 2.1, -29.5, G, { cast: false }).rotation.z = 0.2;
  add(tbox(0.24, 0.02, 0.18, 1), boardMat, -59.5, 2.05, -31.8, G, { cast: false });
  add(tbox(0.24, 0.02, 0.18, 1), boardMat, -62, 2.05, -32.2, G, { cast: false });
}

// ---------- parlor piano (-60, DECK, 30) — S11 ----------
// Room x -64..-56, z 26..34, floor y 2, ceiling y 5.6. Upright piano against
// the north wall, sheet music on the stand, lamp, rug, curtains, picture.
const parlorGroup = new THREE.Group(); scene.add(parlorGroup);
{
  const P2 = parlorGroup, cx = -60, cz = 30;
  add(tbox(8, 0.15, 8, 4), texM(P.planks(1), 4, 4), cx, 1.95, cz, P2, { cast: false }); // floor
  add(tbox(8, 0.15, 8, 4), ceilMat, cx, 5.65, cz, P2, { cast: false }); // ceiling
  for (const bx of [57.5, 60, 62.5]) add(tbox(0.25, 0.25, 8, 1), beamMat2, -bx, 5.45, cz, P2, { cast: false });
  add(tbox(8, 3.6, 0.25, 4), plasterMat, cx, 3.8, 26, P2); // north wall
  add(tbox(8, 3.6, 0.25, 4), plasterMat, cx, 3.8, 34, P2); // south wall
  add(tbox(0.25, 3.6, 8, 4), plasterMat, -64, 3.8, cz, P2); // west wall
  add(tbox(0.25, 3.6, 8, 4), plasterMat, -56, 3.8, cz, P2); // east wall
  // rug under the piano
  add(tbox(3.4, 0.04, 2.4, 2), rugParlorMat, cx, 2.05, 28.6, P2, { cast: false });
  // the upright piano against the north wall
  const piano = new THREE.Group(); piano.position.set(cx, DECK, 27.1); P2.add(piano);
  add(tbox(1.6, 1.35, 0.62, 2), pianoMat, 0, 0.68, 0, piano);
  add(tbox(1.6, 0.08, 0.7, 1), pianoMat, 0, 1.4, 0, piano); // top lid
  add(tbox(1.5, 0.1, 0.35, 1), pianoKeyMat, 0, 0.82, 0.32, piano); // key bed
  for (let i = 0; i < 10; i++) add(tbox(0.09, 0.02, 0.16, 1), pianoKeyDarkMat, -0.63 + i * 0.14, 0.88, 0.36, piano, { cast: false }); // black keys
  add(tbox(0.08, 0.65, 0.5, 1), pianoMat, -0.72, 0.32, 0.1, piano); // legs
  add(tbox(0.08, 0.65, 0.5, 1), pianoMat, 0.72, 0.32, 0.1, piano);
  add(tbox(0.5, 0.06, 0.08, 1), brassMat, 0, 0.35, 0.35, piano, { cast: false }); // pedals
  // the music stand + the sheet-music cover on it (tilted toward the camera)
  const stand = new THREE.Group(); stand.position.set(0, 1.55, 0.32); stand.rotation.x = -0.42; piano.add(stand);
  add(tbox(0.7, 0.05, 0.06, 1), pianoMat, 0, 0, 0, stand, { cast: false });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), sheetMusicMat);
  sheet.position.set(0, 0.42, 0.04); sheet.rotation.x = 0; stand.add(sheet);
  sheet.userData.ndSkip = true;
  // the lamp on a side table, warm glow (worldState pulses it)
  const table = new THREE.Group(); table.position.set(-57.3, DECK, 28.5); P2.add(table);
  add(new THREE.CylinderGeometry(0.32, 0.4, 0.08, 10), deskMat, 0, 0.75, 0, table);
  add(new THREE.CylinderGeometry(0.05, 0.07, 0.75, 6), deskDarkMat, 0, 0.38, 0, table);
  add(new THREE.CylinderGeometry(0.28, 0.36, 0.3, 10), lampShadeMat, 0, 1.0, 0, table, { cast: false });
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.25, 6), brassMat, 0, 0.85, 0, table, { cast: false });
  const lampGlow = add(new THREE.PlaneGeometry(1.6, 1.0), lampGlowMat, -57.3, 3.2, 28.5, P2, { cast: false });
  lampGlow.userData.ndSkip = true;
  P2.userData.lampGlow = lampGlow;
  // curtains on the east window (a warm window plane + drapes)
  const ewin = add(tbox(0.06, 1.5, 1.6, 1), new THREE.MeshBasicMaterial({ color: '#2b2430', fog: true }), -56.1, 3.6, 30, P2, { cast: false });
  ewin.userData.ndSkip = true;
  for (const cz2 of [29.1, 30.9]) {
    const cur = add(tbox(0.1, 1.9, 0.5, 1), curtainMat2, -56.15, 3.5, cz2, P2, { cast: false });
    cur.rotation.x = 0.08;
  }
  add(tbox(0.12, 0.1, 2.6, 1), winFrameMat, -56.15, 4.5, 30, P2, { cast: false });
  // a framed picture on the west wall (a plain winter landscape — no text)
  add(tbox(1.1, 1.4, 0.06, 1), frameGoldMat, -63.85, 3.8, 30, P2, { cast: false });
  const pic = add(tbox(0.95, 1.25, 0.04, 1), texM(P.snowGround(31), 1, 1), -63.82, 3.8, 30, P2, { cast: false });
  pic.rotation.y = Math.PI / 2;
  // a chair beside the piano
  add(tbox(0.5, 0.06, 0.5, 1), deskMat, -58.2, 2.5, 28.2, P2, { cast: false });
  add(tbox(0.5, 0.9, 0.06, 1), deskMat, -58.2, 3.0, 27.95, P2, { cast: false });
  for (const [sx, sz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]])
    add(tbox(0.06, 0.5, 0.06, 1), deskDarkMat, -58.2 + sx, 2.25, 28.2 + sz, P2, { cast: false });
}

// ---------- falling snow ----------
// Prairie snow: camera-facing snowflake billboards over the prairie, driven
// in worldState (fall + wind drift, density per shot). billboard() pushes
// them to `clouds` so renderFrame keeps them facing the camera.
const snowGroup = new THREE.Group(); scene.add(snowGroup);
const snowFlakes = [];
{
  const r = P.rng(77);
  const flakeCanvas = P.snowflakes(39);
  for (let i = 0; i < 46; i++) {
    const m = billboard(flakeCanvas, 2 + r() * 2.5, 2 + r() * 2.5, -40 + r() * 80, 2 + r() * 12, -30 + r() * 60);
    m.material.opacity = 0.85;
    m.userData.baseX = m.position.x; m.userData.baseY = m.position.y; m.userData.baseZ = m.position.z;
    m.userData.phase = r() * 6.28; m.userData.fall = 1.2 + r() * 1.6;
    snowFlakes.push(m);
  }
}
// Interior pour: snow falling through the torn-off roof inside the schoolhouse
const snowInGroup = new THREE.Group(); scene.add(snowInGroup);
const snowInFlakes = [];
{
  const r = P.rng(78);
  const flakeCanvas = P.snowflakes(40);
  for (let i = 0; i < 18; i++) {
    const m = billboard(flakeCanvas, 0.5 + r() * 0.5, 0.5 + r() * 0.5, -63 + r() * 6, 2.5 + r() * 4, -33 + r() * 6);
    m.material.opacity = 0.9;
    m.userData.baseX = m.position.x; m.userData.baseY = m.position.y; m.userData.baseZ = m.position.z;
    m.userData.phase = r() * 6.28; m.userData.fall = 1.0 + r() * 1.2;
    snowInFlakes.push(m);
  }
}

// ---------- the cloud wall (S3) ----------
// A row of big dark cloud masses + a dark ground shadow band, sweeping south
// across the plains with cloudK (worldState). The wall starts north of the
// schoolhouse and ends past it, swallowing the farms and fences.
const cloudWallGroup = new THREE.Group(); scene.add(cloudWallGroup);
{
  const spots = [[-55, 24, 30], [-30, 27, 34], [-5, 23, 30], [20, 26, 33], [45, 24, 30], [65, 26, 32], [-70, 22, 28], [-18, 25, 32], [8, 25, 32], [33, 25, 31]];
  for (const [x, y, s] of spots) makeDarkCloud(cloudWallGroup, x, y, 0, s, 3 + Math.abs(x) % 5, '#454e56', 0.8);
  const spots2 = [[-42, 18, 22], [-12, 19, 24], [18, 18, 22], [48, 19, 23]];
  for (const [x, y, s] of spots2) makeDarkCloud(cloudWallGroup, x, y, 0, s, 7 + Math.abs(x) % 5, '#3a4148', 0.8);
  cloudWallGroup.position.z = -30; // driven south by worldState (cloudK)
}
const shadowBand = add(new THREE.PlaneGeometry(150, 55), shadowBandMat, 0, 2.06, -25, scene, { cast: false });
shadowBand.rotation.x = -Math.PI / 2;
shadowBand.userData.ndSkip = true;

// ---------- Diegetic text (3 total, one per frame, never more) ----------
// All three TRACK the camera in worldState, 20 m out along the look ray,
// 5.4 m above it (as in the Galveston lane shot). S11's text is diegetic on
// the sheet-music cover (drawn on its canvas), not a sky title.
const dateBoard = billboard(skyTitle('THURSDAY, 12 JAN 1888'), 9.5, 2.4, 0, 9.5, -4.5);
dateBoard.visible = false;
const valleyBoard = billboard(skyTitle('MIRA VALLEY, NEBRASKA'), 9.5, 2.4, 0, 9.5, -4.5);
valleyBoard.visible = false;
// unused in this short; kept so renderFrame's helmetState() has a target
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
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth = (t) => { t = clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const ramp = (ff, a, b) => clamp01((ff - a) / (b - a));
  // sets are gated to their own shots (Dancing Plague round A lesson: a set visible
  // from another set's camera reads as a strange building / floating slab)
  const outdoor = !['classroom', 'thermometer', 'roofpeel', 'minnie', 'sheetmusic'].includes(S.id);
  const prairieShots = ['prairie', 'cloudwall', 'door', 'line', 'topdown', 'plainview'];
  prairieGroup.visible = prairieShots.includes(S.id);
  classroomGroup.visible = S.id === 'classroom';
  thermoGroup.visible = S.id === 'thermometer';
  schoolIntGroup.visible = ['roofpeel', 'minnie'].includes(S.id);
  parlorGroup.visible = S.id === 'sheetmusic';
  dotsGroup.visible = S.id === 'topdown';
  footGroup.visible = S.id === 'plainview';
  cloudWallGroup.visible = S.id === 'cloudwall';
  shadowBand.visible = S.id === 'cloudwall';
  // --- falling snow over the prairie: heavy in the storm shots, none on the
  // warm morning (S1: snow on the ground, nothing falling yet) and none indoors
  const snowShots = ['cloudwall', 'door', 'line', 'topdown', 'plainview'];
  for (const m of snowFlakes) {
    m.visible = snowShots.includes(S.id);
    if (!m.visible) continue;
    const cyc = (((m.userData.baseY - f * 0.033 * m.userData.fall) % 12) + 12) % 12;
    m.position.y = 2 + cyc;
    m.position.x = m.userData.baseX + Math.sin(f * 0.05 + m.userData.phase) * 1.5;
    m.position.z = m.userData.baseZ + ((f * 0.02 + m.userData.phase) % 8) - 4;
    m.material.opacity = S.id === 'line' || S.id === 'plainview' ? 0.95 : 0.85;
  }
  // snow pouring in through the torn-off roof (S6 heavy, S7 light drift)
  for (const m of snowInFlakes) {
    m.visible = ['roofpeel', 'minnie'].includes(S.id);
    if (!m.visible) continue;
    const cyc = (((m.userData.baseY - f * 0.033 * m.userData.fall) % 4) + 4) % 4;
    m.position.y = 2 + cyc;
    m.position.x = m.userData.baseX + Math.sin(f * 0.06 + m.userData.phase) * 0.4;
    m.material.opacity = S.id === 'roofpeel' ? 0.9 : 0.5;
  }
  // --- the cloud wall (S3): sweeps south across the plains with cloudK,
  // its shadow band advancing over the farms and fences below
  if (S.id === 'cloudwall') {
    cloudWallGroup.position.z = -30 + S.cloudK * 45;
    shadowBand.position.z = -25 + S.cloudK * 40;
    shadowBandMat.opacity = 0.08 + S.cloudK * 0.12;
  }
  // --- the door (S5): swings out on its hinges, then tears free and tumbles
  // south-east onto the snow in front of the schoolhouse. The group uses
  // rotation order YXZ so the phase-2 tip (rotation.x) lays the panel FLAT
  // on the snow (a plain rotation.z tumble flipped it under the snow plane
  // and buried it — round A bug, f0430 showed no door at all).
  {
    const k = S.doorK;
    if (k < 0.35) {
      doorGroup.rotation.y = -(k / 0.35) * 1.3;
      doorGroup.rotation.x = 0;
      doorGroup.rotation.z = 0;
      doorGroup.position.set(-0.55, DECK, 2.56);
    } else {
      const p = (k - 0.35) / 0.65;
      doorGroup.rotation.y = -1.3 - p * 0.3;
      doorGroup.rotation.x = -p * 1.57;
      doorGroup.rotation.z = 0;
      doorGroup.position.set(-0.55 + p * 1.02, DECK + 0.05 + Math.sin(p * Math.PI) * 0.8, 2.56 + p * 4.36);
    }
    doorGroup.visible = prairieShots.includes(S.id);
  }
  // --- the exterior roof lifts at the end of S5 (the wind tearing at it) and
  // STAYS torn in every later outdoor shot (continuity: S8/S9/S10 show the
  // roofless schoolhouse). Round A lifted it only 0.3 rad / 0.3 m — invisible.
  {
    const k = S.roofLiftK;
    schoolRoof.n.rotation.x = -k * 0.55;
    schoolRoof.s.rotation.x = k * 0.55;
    schoolRoof.n.position.y = 5 + k * 0.7;
    schoolRoof.s.position.y = 5 + k * 0.7;
    schoolRoof.n.position.z = -2.65 - k * 0.7;
    schoolRoof.s.position.z = 2.65 + k * 0.7;
  }
  // --- the interior roof peels off overhead (S6/S7): the slabs flop up on
  // their eave pivots and slide away; snow pours in and the floor pile grows
  {
    const k = S.roofK;
    const roof = schoolIntGroup.userData.roof;
    roof.n.rotation.x = -k * 1.0;
    roof.s.rotation.x = k * 1.0;
    roof.n.position.y = 5.6 + k * 1.2 - k * k * 1.0;
    roof.s.position.y = 5.6 + k * 1.2 - k * k * 1.0;
    roof.n.position.z = -34 - k * 3.5;
    roof.s.position.z = -26 + k * 3.5;
    const pile = schoolIntGroup.userData.snowPile;
    pile.scale.set(2.4 + k * 0.6, 0.12 + k * 0.35, 1.7 + k * 0.5);
  }
  // --- the thermometer (S4): the red line plunges, frost creeps over the glass
  {
    const k = S.thermoK;
    const red = thermoGroup.userData.redLine;
    const h = 1.5 * (1 - k * 0.83);
    red.scale.y = 1 - k * 0.83;
    red.position.y = 3.2 + h / 2;
    thermoGroup.userData.frost.material.opacity = S.frostK * 0.9;
  }
  // --- the Plainview footprints (S10) fill with snow
  footMat.opacity = 0.9 - S.fillK * 0.45;
  // --- schoolhouse windows: warm on the mild morning, dark once the storm hits
  schoolWinMat.color.setHex(S.id === 'prairie' ? 0xffcf8a : 0x3a3a44);
  // --- the farmhouse window glows at the S9 frame edge (a slow pulse)
  farmWinMat.color.setHex(S.id === 'topdown' ? (Math.sin(f * 0.2) > 0 ? 0xffd880 : 0xffc860) : 0xffd880);
  // --- the classroom window cloud slides across as the front arrives (S2)
  if (S.id === 'classroom') {
    const u = clamp01((f - 146) / 79);
    classroomGroup.userData.winCloud.position.z = -30 + u * 4.5;
    classroomGroup.userData.winCloud.material.opacity = 0.25 + u * 0.65;
  }
  // --- the windmill fan turns (slow by morning, fast in the storm)
  if (windmill.userData.fan) {
    const fast = ['cloudwall', 'door', 'line', 'topdown', 'plainview'].includes(S.id);
    windmill.userData.fan.rotation.z = f * (fast ? 0.15 : 0.02);
  }
  // --- the trees sway (harder in the storm)
  const swayAmp = ['cloudwall', 'door', 'line', 'topdown', 'plainview'].includes(S.id) ? 0.06 : 0.02;
  for (let i = 0; i < bareTrees.length; i++) bareTrees[i].rotation.z = S.swayK * swayAmp;
  // --- the engine clouds drift; dark grey in the storm, white by morning,
  // hidden indoors (they are scene-level, not per-set)
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    if (!c.visible) continue;
    const storm = ['stormDay', 'whiteout'].includes(S.light);
    c.material.opacity = storm ? 0.6 : 0.55;
    c.material.color.set(storm ? '#5a6268' : '#ffffff');
  }
  // diegetic text: "THURSDAY, 12 JAN 1888" (S1), "MIRA VALLEY, NEBRASKA" (S5)
  // — one text per frame, never more. Both TRACK the camera (20 m out along
  // the look ray, 5.4 m above it) so they sit in the sky, inside the frame.
  const trackBoard = (board, on) => {
    board.visible = on;
    if (!on) return;
    board.material.opacity = 0.95;
    const C = camAt(f);
    const dx = C.look[0] - C.pos[0], dy = C.look[1] - C.pos[1], dz = C.look[2] - C.pos[2];
    const dl = Math.hypot(dx, dy, dz);
    board.position.set(C.pos[0] + dx / dl * 20, C.pos[1] + dy / dl * 20 + 5.4, C.pos[2] + dz / dl * 20);
  };
  trackBoard(dateBoard, S.id === 'prairie');
  trackBoard(valleyBoard, S.id === 'door');
  // warm fill light: the parlor lamp, the farmhouse window, the classroom sun
  if (S.id === 'sheetmusic') { dropGlow.intensity = 2.0; dropGlow.position.set(-60, 4, 30); }
  else if (S.id === 'topdown') { dropGlow.intensity = 1.5; dropGlow.position.set(12, 3, -18); }
  else if (S.id === 'roofpeel' || S.id === 'minnie') { dropGlow.intensity = 2.0; dropGlow.position.set(-60, 4.5, -30); }
  else if (S.id === 'thermometer') { dropGlow.intensity = 1.0; dropGlow.position.set(60, 4, 31); }
  else if (S.id === 'plainview') { dropGlow.intensity = 1.0; dropGlow.position.set(-25, 4, 2); }
  else if (S.id === 'classroom') { dropGlow.intensity = 1.2; dropGlow.position.set(60, 4, -30); }
  else if (S.id === 'prairie') { dropGlow.intensity = 1.2; dropGlow.position.set(0, 6, 6); }
  else if (S.id === 'door' || S.id === 'line' || S.id === 'cloudwall') { dropGlow.intensity = 1.0; dropGlow.position.set(0, 5, 2); }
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


