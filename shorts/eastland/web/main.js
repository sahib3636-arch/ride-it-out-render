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


// ---------- Eastland world ----------
// Chicago River + wharf + the steamer Eastland (moored, rolls to port in S7),
// the cutaway diagram ship, the stairwell interior, the courtroom.
// DECK = 2 is ground level everywhere. Ship groups sit at (0, 1.5, 0) — the
// waterline — so the roll pivots about the waterline (rotation.x).

// ---------- materials for this short (appended to the shared block above) ----------
const hullMat = toon({ color: '#1c2026' }); // Eastland hull: near-black steel
const hullEdgeMat = toon({ color: '#14161a' }); // hull profile edges (extrude group 1)
const navyHullMat = toon({ color: '#5a6a72' }); // USS Wilmette hull: navy gray
const navySuperMat = texM(P.shipDeck(62), 1, 1, '#9aa4ac'); // Wilmette superstructure, grey-tinted
const superMat = texM(P.shipDeck(62), 1, 1); // Eastland superstructure: cream-white
const superEndMat = toon({ color: '#efe8d8' }); // deckhouse ends (plain cream)
const superRoofMat = toon({ color: '#8a8578' }); // deckhouse roofs
const funnelMat = toon({ color: '#14161a' }); // black funnels
const funnelBandMat = toon({ color: '#e8e4d8' }); // white funnel band
const mastMat = toon({ color: '#6a4a2a' }); // wooden masts
const lifeboatMat = toon({ color: '#f2f2ee' }); // white lifeboats
const raftMat = toon({ color: '#b89a6a' }); // tan round life rafts
const riverMat = toon({ color: '#3a6a7a' }); // Chicago River, morning blue-grey
const portholeWarmMat = new THREE.MeshBasicMaterial({ color: '#ffd890', fog: true }); // lit porthole glass
const portholeDarkMat = new THREE.MeshBasicMaterial({ color: '#1e2830', fog: true }); // dark porthole glass
const portholeRimMat = toon({ color: '#0c0e10' }); // porthole rims
const sheerMat = toon({ color: '#e8e4d8' }); // white sheer stripe along the hull top
const waterlineMat = toon({ color: '#7a3a2a' }); // red-brown waterline stripe
const ropeMat = toon({ color: '#a88a5a' }); // mooring rope, tan
const concreteSlabMat = toon({ color: '#b0a898' }); // gray concrete slabs (cutaway) — light so they read inside the dark hull
const yardMat = texM(P.planks(1), 2, 96); // the cutaway yard: planks at the same 0.67 m pitch as the ground strip
const chairWoodMat = toon({ color: '#8a6238' }); // the courtroom chair: light wood so it reads against the dark panelling
const cushionMat = toon({ color: '#6a2a30' }); // the chair's seat cushion: dark burgundy upholstery — never skin-beige (targeted fix, 7 Dec 2026)
const stairNoseMat = toon({ color: '#3a2410' }); // dark nosing on each stair tread's front edge
const stairMat = texM(P.planks(1), 1, 6); // stair treads
const wainscotMat = toon({ color: '#4a3524' }); // dark wood wainscot
const benchWoodMat = toon({ color: '#5a3a24' }); // judge's bench
const gavelMat = toon({ color: '#3a2a1a' }); // gavel
const dustMat = new THREE.MeshBasicMaterial({ color: '#ffe8c0', transparent: true, opacity: 0.5, fog: false, depthWrite: false }); // dust motes in light shafts
const doorLightMat = new THREE.MeshBasicMaterial({ color: '#fff2c8', fog: false }); // the small patch of light at the top of the stairs — UNLIT so it reads as bright daylight
// a clock face with the hands at 7:30 (the painter's clockFace shows 10:02)
const clock730Canvas = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  const cx = 256, cy = 256;
  g.fillStyle = '#f6ead0'; g.beginPath(); g.arc(cx, cy, 250, 0, 7); g.fill();
  g.lineWidth = 22; g.strokeStyle = '#2b2620'; g.beginPath(); g.arc(cx, cy, 243, 0, 7); g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, big = i % 5 === 0, r1 = big ? 215 : 228, r2 = 235;
    g.strokeStyle = '#2b2620'; g.lineWidth = big ? 8 : 4;
    g.beginPath(); g.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1); g.lineTo(cx + Math.sin(a) * r2, cy - Math.cos(a) * r2); g.stroke();
  }
  g.fillStyle = '#2b2620'; g.font = 'bold 88px DejaVu Serif, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('12', cx, cy - 175); g.fillText('3', cx + 175, cy); g.fillText('6', cx, cy + 175); g.fillText('9', cx - 175, cy);
  const hand = (deg, len, w) => { const a = deg * Math.PI / 180; g.strokeStyle = '#2b2620'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len); g.stroke(); };
  hand(225, 130, 28); // hour hand at 7:30 (7.5/12 * 360 = 225 deg) — thick, so it reads at 40 m
  hand(180, 190, 20); // minute hand at 6 (30 minutes)
  g.fillStyle = '#b8282b'; g.beginPath(); g.arc(cx, cy, 24, 0, 7); g.fill();
  return c;
})();
const clock730Mat = new THREE.MeshBasicMaterial({ map: P.tex(clock730Canvas), fog: true });
// a US ensign for the Wilmette's aft mast (stripes + blue canton with stars)
const ensignCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d');
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f2f2ee' : '#b8282b'; g.fillRect(0, i * 160 / 13, 256, 160 / 13 + 1); }
  g.fillStyle = '#1e2e4a'; g.fillRect(0, 0, 102, 86);
  g.fillStyle = '#f2f2ee';
  for (let r = 0; r < 5; r++) for (let col = 0; col < 6; col++) { g.beginPath(); g.arc(10 + col * 16, 10 + r * 16, 3.5, 0, 7); g.fill(); }
  return c;
})();
const ensignMat = new THREE.MeshBasicMaterial({ map: P.tex(ensignCanvas), side: THREE.DoubleSide, fog: true });
// a plain cream pennant for the Eastland's aft mast
const pennantCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = '#f2f2ee'; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 48); g.lineTo(0, 96); g.closePath(); g.fill();
  g.fillStyle = '#b8282b'; g.fillRect(0, 40, 90, 16);
  return c;
})();
const pennantMat = new THREE.MeshBasicMaterial({ map: P.tex(pennantCanvas), transparent: true, side: THREE.DoubleSide, fog: true });

// ---------- helpers (local to this short) ----------
// a low cloud billboard (fxCloud canvas) as a child of a set group, so it
// hides with the set — for dressing the sky over the river / cutaway.
const makeCloud = (parent, x, y, z, s, seed = 3, tint = '#ffffff') => {
  const c = document.createElement('canvas'); c.width = 600; c.height = 400;
  const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
  pen.g.translate(300, 200); pen.g.scale(1.1, 1.0); pen.g.translate(-300, -200); T.fxCloud(pen, seed);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.9, fog: false, depthWrite: false, color: tint }));
  m.position.set(x, y, z); m.scale.setScalar(s); m.userData.ndSkip = true; m.renderOrder = -1; parent.add(m); return m;
};

// a lifeboat that reads as a BOAT: a pointed-bow plan outline extruded up,
// a dark open interior inset inside a white gunwale rim, thwarts, a short
// mast, and (optionally) a davit at each end. FIX ROUND (round E): the old
// white box + dark lid read as a storage box with a lid.
const makeLifeboat = (parent, x, y, z, s, hullM, innerM, davits = false) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  const bs = new THREE.Shape();
  bs.moveTo(-1.3, -0.42); bs.lineTo(0.9, -0.45);
  bs.quadraticCurveTo(1.5, -0.22, 1.55, 0); // the pointed bow
  bs.quadraticCurveTo(1.5, 0.22, 0.9, 0.45);
  bs.lineTo(-1.3, 0.42);
  bs.quadraticCurveTo(-1.52, 0, -1.3, -0.42); // the rounded stern
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(bs, { depth: 0.45, bevelEnabled: false }), hullM);
  hull.rotation.x = -Math.PI / 2; hull.castShadow = true; g.add(hull);
  const inner = new THREE.Mesh(new THREE.ExtrudeGeometry(bs, { depth: 0.1, bevelEnabled: false }), innerM);
  inner.rotation.x = -Math.PI / 2; inner.scale.set(0.8, 0.8, 1); inner.position.y = 0.36; g.add(inner); // the dark hollow, inset so the gunwale rim shows
  for (const tx of [-0.7, 0, 0.7]) add(tbox(0.08, 0.05, 0.68, 1), hullM, tx, 0.47, 0, g, { cast: false }); // thwarts
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), mastMat, 0, 0.85, 0, g, { cast: false }); // a short mast
  if (davits) for (const ex of [-1.15, 1.15]) { // a davit at each end: post + arm over the boat + drop line
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.75, 6), ironMat, ex, 0.375, 0.55, g, { cast: false });
    strut([ex, 0.75, 0.55], [ex, 0.75, 0.1], 0.04, ironMat, g);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), ironMat, ex, 0.6, 0.1, g, { cast: false });
  }
  return g;
};

// a round life raft that reads as a RAFT: a tan disc with a rope rim, plank
// decking across the top and a centre rope ring. FIX ROUND (round E): the
// old flat stacked discs read as plates.
const makeRaft = (parent, x, y, z, s) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  add(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 14), raftMat, 0, 0.08, 0, g, { cast: false });
  const rim = add(new THREE.TorusGeometry(0.95, 0.09, 8, 20), ropeMat, 0, 0.16, 0, g, { cast: false });
  rim.rotation.x = Math.PI / 2;
  for (const [px, pl] of [[-0.6, 1.4], [-0.2, 1.8], [0.2, 1.8], [0.6, 1.4]]) add(tbox(0.3, 0.05, pl, 1), woodMat, px, 0.19, 0, g, { cast: false }); // plank decking
  const ring = add(new THREE.TorusGeometry(0.4, 0.04, 6, 16), ropeMat, 0, 0.22, 0, g, { cast: false });
  ring.rotation.x = Math.PI / 2;
  return g;
};

// ---------- The far ground (under every outdoor set, so no horizon void) ----------
const farGround = add(new THREE.PlaneGeometry(2000, 2000), farGroundMat, 0, 1.5, 0, scene, { cast: false });
farGround.rotation.x = -Math.PI / 2;

// ---------- The river station (shots 1-5, 7, 8, 10, 12) ----------
// Chicago River, wooden wharf along the south side, the Eastland moored at z 0.
const riverGroup = new THREE.Group(); scene.add(riverGroup);
let sprayPlanes = [];
const riverWaves = [];
{
  const Rg = riverGroup;
  // the river: a blue-grey toon plane, y 1.6, x -90..90, z -60..80. The river
  // sits 0.1 m ABOVE the far ground (y 1.5) — round B: coplanar planes
  // z-fought at grazing angles and the foreground rendered as beige ground.
  // The ship groups sit at y 1.6 (the waterline) to match.
  add(new THREE.PlaneGeometry(180, 140), riverMat, 0, 1.6, 10, Rg, { cast: false }).rotation.x = -Math.PI / 2;
  // wave crests out on the river + further north (the S4 high-angle shot looks
  // far north over the river, so the water needs texture out to z -38).
  // FIX ROUND (round E): foamBlob, not the wave painter — the wave planes'
  // blue body read as flat blue-white bars from the high S8 camera. Irregular
  // soft foam, spun in-plane so no two read as a straight bar, dimmer so
  // they sit in the water.
  const crestSpots = [[-30, -12, 8], [-8, -20, 10], [14, -8, 7], [28, -18, 9], [-45, -5, 6], [40, -2, 6], [-25, -28, 8], [-10, -32, 9], [8, -26, 7], [24, -34, 8], [-38, -22, 7], [36, -28, 7]];
  crestSpots.forEach(([wx, wz, ws], i) => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(ws, ws * 0.45), foamBlobMat());
    w.material.opacity = 0.55;
    w.rotation.x = -Math.PI / 2; w.rotation.z = i * 0.7 + 0.4;
    w.position.set(wx, 1.68, wz); w.userData.ndSkip = true; w.userData.baseY = 1.68; w.userData.baseX = wx;
    w.renderOrder = 1; Rg.add(w); riverWaves.push(w);
  });
  // foam strip along the wharf edge + along the hull waterline
  const wharfFoam = add(new THREE.PlaneGeometry(80, 1.0), foamMat, 0, 1.66, 7.6, Rg, { cast: false });
  wharfFoam.rotation.x = -Math.PI / 2; wharfFoam.userData.ndSkip = true;
  riverGroup.userData.wharfFoam = wharfFoam;
  for (const [fx, fz] of [[-14, 3.2], [0, 3.2], [14, 3.2], [-14, -3.2], [0, -3.2], [14, -3.2]]) {
    const fp = add(new THREE.PlaneGeometry(6, 1.2), foamBlobMat(), fx, 1.66, fz, Rg, { cast: false });
    fp.rotation.x = -Math.PI / 2; fp.userData.ndSkip = true; fp.userData.baseY = 1.66; fp.userData.baseX = fx;
    fp.material.opacity = 0.5; fp.renderOrder = 1;
    riverWaves.push(fp);
  }
  // spray: white foam blobs around the hull that scale up with the roll (S7)
  for (const [sx, sz] of [[-14, 4.5], [-6, 5], [2, 4.5], [10, 5], [-10, -4.5], [6, -4.5], [-16, 0], [16, 0]]) {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), foamBlobMat());
    sp.rotation.x = -Math.PI / 2; sp.position.set(sx, 1.78, sz); sp.userData.ndSkip = true; sp.renderOrder = 1;
    sp.visible = false; sp.scale.setScalar(0.01); Rg.add(sp); sprayPlanes.push(sp);
  }
  // vertical spray at the waterline (round E): the flat spray planes are
  // edge-on from the low S7 camera and invisible. These stand up facing
  // south, so the roll throws visible spray at the waterline (driven in
  // worldState, roll shot only).
  const sprayVert = [];
  for (const [sx, sz] of [[-14, 4.8], [-6, 5.2], [2, 4.8], [10, 5.2], [-10, 5], [6, 4.8]]) {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.8), foamBlobMat());
    sp.position.set(sx, 2.2, sz); sp.userData.ndSkip = true; sp.renderOrder = 1;
    sp.visible = false; sp.scale.setScalar(0.01); Rg.add(sp); sprayVert.push(sp);
  }
  riverGroup.userData.sprayVert = sprayVert;
  // foreground interest in the open river (round E): the wide S1/S7/S12
  // shots left ~40% empty water in the foreground. A moored rowboat, three
  // buoys and foam streaks break it up.
  // FIX ROUND (round E2): the buoys + streaks were at x ±20-30, z 26-40 —
  // OUTSIDE the S1/S12 frame (the 9:16 frame is only ~34 deg wide, so at
  // z 30-40 it covers x ±5-8). They now sit near the centreline, inside
  // the wedge, so they actually appear in S1/S12. The rowboat moves to
  // (8, 22) so it stays in frame through the S12 push-in.
  const rowboat = makeLifeboat(Rg, 8, 1.62, 22, 1.0, woodMat, darkWoodMat, false);
  rowboat.rotation.y = 0.4;
  strut([8, 1.9, 21.5], [8, 2.4, 17.5], 0.03, ropeMat, Rg); // the rowboat's painter to the wharf
  for (const [bx, bz] of [[0, 30], [-4, 36], [4, 38]]) { // buoys, marking the channel
    add(new THREE.CylinderGeometry(0.3, 0.34, 0.35, 10), darkWoodMat, bx, 1.75, bz, Rg, { cast: false });
    add(new THREE.ConeGeometry(0.32, 0.55, 10), toon({ color: '#b8282b' }), bx, 2.2, bz, Rg, { cast: false });
    add(new THREE.CylinderGeometry(0.33, 0.33, 0.1, 10), whiteMat, bx, 2.0, bz, Rg, { cast: false });
  }
  for (const [fx, fz, fr] of [[0, 28, 0.3], [-5, 34, 1.1], [5, 32, 2.0]]) { // foam streaks in the open water
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.2), foamBlobMat());
    fp.material.opacity = 0.5;
    fp.rotation.x = -Math.PI / 2; fp.rotation.z = fr;
    fp.position.set(fx, 1.66, fz); fp.userData.ndSkip = true; fp.userData.baseY = 1.66; fp.userData.baseX = fx;
    fp.renderOrder = 1; Rg.add(fp); riverWaves.push(fp);
  }
  // gulls over the river (drift in worldState)
  const gulls = [];
  for (const [gx, gy, gz, gs] of [[-14, 13, -14, 1.3], [6, 15, -22, 1.5], [20, 12, -8, 1.2], [-28, 14, -26, 1.4]]) {
    const gull = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), gullMat());
    gull.position.set(gx, gy, gz); gull.scale.setScalar(gs); gull.userData.ndSkip = true; gull.userData.baseX = gx; Rg.add(gull); gulls.push(gull);
  }
  riverGroup.userData.gulls = gulls;
  // low clouds over the river so the sky is not empty
  makeCloud(Rg, -24, 22, -50, 26, 4);
  makeCloud(Rg, 8, 24, -55, 30, 5);
  makeCloud(Rg, 30, 21, -45, 22, 6);
}

// ---------- The steamer (built twice: Eastland + USS Wilmette) ----------
// Local coords: origin at the waterline, ship along x (-16..16), beam z +-2.5,
// hull local y -1.75..1.75, main deck local y 2.0 (world 3.5), boat-deck roofs
// local y 4.2 (world 5.7), funnels to local y 8.4 (world 9.9).
const makeSteamer = (mats, flagKind) => {
  const g = new THREE.Group();
  // hull: extruded side profile (raked bow), caps = hull sides, walls = edges
  const hs = new THREE.Shape();
  hs.moveTo(-16, -1.75); hs.lineTo(13, -1.75); hs.lineTo(16.5, -0.5); hs.lineTo(16, 1.75); hs.lineTo(-16, 1.75); hs.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hs, { depth: 5, bevelEnabled: false });
  hullGeo.translate(0, 0, -2.5);
  const hull = new THREE.Mesh(hullGeo, [mats.hull, mats.edge]);
  hull.castShadow = true; hull.receiveShadow = true; g.add(hull);
  // waterline + sheer stripes (stick out 0.03 each side of the hull). The
  // waterline stripe sits at local y 0 (world 1.6 = the water surface) so its
  // top half reads above the water (round C: at local -0.1 it was submerged).
  add(tbox(32, 0.25, 5.06, 1), waterlineMat, 0, 0.0, 0, g, { cast: false });
  add(tbox(32, 0.18, 5.06, 1), sheerMat, 0, 1.55, 0, g, { cast: false });
  // portholes: 8 per side, warm lit glass (a few dark), dark rims
  const r = P.rng(61);
  for (let i = 0; i < 8; i++) {
    const px = -14 + i * 4;
    for (const s of [1, -1]) {
      const rim = add(new THREE.CircleGeometry(0.2, 12), portholeRimMat, px, 0.7, s * 2.53, g, { cast: false });
      rim.rotation.y = s > 0 ? 0 : Math.PI;
      const glass = add(new THREE.CircleGeometry(0.14, 12), r() < 0.75 ? portholeWarmMat : portholeDarkMat, px, 0.7, s * 2.55, g, { cast: false });
      glass.rotation.y = s > 0 ? 0 : Math.PI; glass.userData.ndSkip = true;
    }
  }
  // main deck
  add(tbox(32, 0.15, 5, 1), plankMat, 0, 1.92, 0, g, { cast: false });
  // two deckhouses (white superstructure, window rows on the long faces)
  // BoxGeometry material order: +x, -x, +y, -y, +z, -z.
  const dhMats = [mats.superEnd, mats.superEnd, mats.roof, mats.roof, mats.super, mats.super];
  for (const dx of [-8, 8]) {
    const dh = new THREE.Mesh(new THREE.BoxGeometry(8, 2.2, 4.2), dhMats);
    dh.position.set(dx, 3.1, 0); dh.castShadow = true; dh.receiveShadow = true; g.add(dh);
  }
  // funnels on the deckhouse roofs + white bands
  for (const fx of [-8, 8]) {
    add(new THREE.CylinderGeometry(0.85, 0.9, 4.2, 14), mats.funnel, fx, 6.3, 0, g);
    add(new THREE.CylinderGeometry(0.87, 0.87, 0.5, 14), mats.band, fx, 8.0, 0, g, { cast: false });
  }
  // masts fore + aft
  for (const mx of [14, -14]) {
    add(new THREE.CylinderGeometry(0.09, 0.12, 6, 8), mastMat, mx, 5, 0, g, { cast: false });
    add(new THREE.SphereGeometry(0.14, 8, 6), brassMat, mx, 8.05, 0, g, { cast: false });
  }
  // railings along the main deck edges (gap at the gangplank, south side x -11..-9)
  for (const s of [1, -1]) {
    for (let x = -16; x <= 16; x += 2) {
      if (s === 1 && x >= -11 && x <= -9) continue;
      add(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), ironMat, x, 2.5, s * 2.4, g, { cast: false });
    }
    if (s === 1) {
      add(tbox(5, 0.06, 0.06, 1), woodMat, -13.5, 3.0, 2.4, g, { cast: false });
      add(tbox(25, 0.06, 0.06, 1), woodMat, 3.5, 3.0, 2.4, g, { cast: false });
    } else {
      add(tbox(32, 0.06, 0.06, 1), woodMat, 0, 3.0, -2.4, g, { cast: false });
    }
  }
  // lifeboats (6) on the boat-deck roofs, south side, on davits. Each boat is
  // a real boat now (makeLifeboat: pointed bow, open interior, thwarts, mast,
  // davits), so it reads as a boat, not a box (round E fix).
  for (const [bx, bz] of [[-11, 1.3], [-8, 1.3], [-5, 1.3], [5, 1.3], [8, 1.3], [11, 1.3]]) {
    add(tbox(2.7, 0.08, 1.0, 1), darkWoodMat, bx, 4.25, bz, g, { cast: false }); // boat cradle
    makeLifeboat(g, bx, 4.3, bz, 1.0, lifeboatMat, darkWoodMat, true);
  }
  // round rafts (4 piles of 2) on the boat-deck roofs, north side — rope rim
  // + plank decking + centre ring, so they read as rafts (round E fix).
  for (const [rx, rz] of [[-9.5, -1.3], [-6.5, -1.3], [6.5, -1.3], [9.5, -1.3]]) {
    makeRaft(g, rx, 4.3, rz, 1);
    makeRaft(g, rx + 0.15, 4.48, rz - 0.1, 1);
  }
  // deck props: ventilators on the fore/aft decks, hatches, coiled rope
  for (const [vx, vz] of [[14, -1.8], [-14, 1.8]]) {
    add(new THREE.CylinderGeometry(0.25, 0.25, 0.9, 10), funnelMat, vx, 2.45, vz, g, { cast: false });
    add(new THREE.SphereGeometry(0.32, 10, 8), funnelMat, vx, 2.95, vz, g, { cast: false });
  }
  for (const [hx, hz] of [[13, 1.5], [-13, -1.5]]) add(tbox(1.5, 0.6, 1.5, 1), darkWoodMat, hx, 2.3, hz, g, { cast: false });
  const coil = add(new THREE.TorusGeometry(0.45, 0.12, 8, 16), ropeMat, 12.5, 2.05, -1.2, g, { cast: false });
  coil.rotation.x = Math.PI / 2;
  // flag on the aft mast (pennant for Eastland, ensign for Wilmette)
  const flagPivot = new THREE.Group(); flagPivot.position.set(-14, 7.8, 0); g.add(flagPivot);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0),
    flagKind === 'ensign' ? ensignMat : pennantMat);
  flag.position.set(-0.8, 0.3, 0); flag.userData.ndSkip = true; flagPivot.add(flag);
  g.userData.flagPivot = flagPivot;
  return g;
};
const eastMats = { hull: hullMat, edge: hullEdgeMat, super: superMat, superEnd: superEndMat, roof: superRoofMat, funnel: funnelMat, band: funnelBandMat };
const navyMats = { hull: navyHullMat, edge: toon({ color: '#4a565e' }), super: navySuperMat, superEnd: toon({ color: '#8a949c' }), roof: toon({ color: '#6a747c' }), funnel: toon({ color: '#3a444c' }), band: funnelBandMat };
const eastlandGroup = makeSteamer(eastMats, 'pennant');
eastlandGroup.position.set(0, 1.6, 0); scene.add(eastlandGroup);
const wilmetteGroup = makeSteamer(navyMats, 'ensign');
wilmetteGroup.position.set(0, 1.6, 0); wilmetteGroup.visible = false; scene.add(wilmetteGroup);

// ---------- The wharf (shots 1, 2, 3, 7, 8, 12) ----------
const wharfGroup = new THREE.Group(); scene.add(wharfGroup);
let gangplankGroup;
const ropePivots = []; // mooring ropes: pivot at the dock post, cylinder child to the hull cleat
{
  const Wg = wharfGroup;
  // the wharf deck: wooden planks, x -40..40, z 8..16, top y 2.3
  add(tbox(80, 0.3, 8, 1), plankMat, 0, 2.15, 12, Wg, { cast: false });
  // support posts down into the water
  for (let x = -38; x <= 38; x += 8) for (const pz of [9, 15]) {
    add(new THREE.CylinderGeometry(0.2, 0.24, 2.3, 8), darkWoodMat, x, 1.15, pz, Wg, { cast: false });
  }
  // mooring posts (dock posts) along the wharf edge
  for (let x = -30; x <= 30; x += 10) {
    add(new THREE.CylinderGeometry(0.28, 0.32, 1.3, 10), darkWoodMat, x, 2.95, 8.5, Wg);
    add(new THREE.SphereGeometry(0.3, 8, 6), darkWoodMat, x, 3.6, 8.5, Wg, { cast: false }); // rounded post cap
  }
  // an extra mooring post at x 4 for the S2 close-up: the rope wraps around
  // THIS post (round B: the wrap tori circled thin air — no post existed at
  // x 4). Lighter wood so it reads against the black hull behind it.
  add(new THREE.CylinderGeometry(0.28, 0.32, 1.3, 10), woodMat, 4, 2.95, 8.5, Wg);
  add(new THREE.SphereGeometry(0.3, 8, 6), woodMat, 4, 3.6, 8.5, Wg, { cast: false });
  // the gangplank at x -10: sloped plank from the wharf (y 2.3, z 8) to the
  // deck edge (y 3.5, z 2.5) + side rails. Hidden once the ship rolls (S7).
  gangplankGroup = new THREE.Group(); Wg.add(gangplankGroup);
  const gp = add(tbox(1.2, 0.08, 5.63, 1), plankMat, -10, 2.9, 5.25, gangplankGroup, { cast: false });
  gp.rotation.x = Math.atan2(1.2, 5.5);
  for (const s of [-1, 1]) strut([-10 + s * 0.55, 3.3, 7.8], [-10 + s * 0.55, 4.4, 2.8], 0.04, ironMat, gangplankGroup);
  // mooring ropes: pivot groups at three dock-post tops; the cylinder child is
  // re-aimed every frame in worldState (post -> hull cleat, which rises and
  // moves away as the ship rolls). Hidden once the roll completes (snapped).
  for (const rx of [-20, -2, 14]) {
    const pivot = new THREE.Group(); pivot.position.set(rx, 3.5, 8.5); Wg.add(pivot);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 6), ropeMat);
    cyl.castShadow = false; pivot.add(cyl);
    pivot.userData.cyl = cyl; pivot.userData.post = new THREE.Vector3(rx, 3.5, 8.5);
    pivot.userData.cleatLocal = new THREE.Vector3(rx, 1.4, 2.5); // cleat on the hull side (ship-local)
    ropePivots.push(pivot);
  }
  // the S2 close-up rope: a thick rope wrapped around the post at x 4 + a taut
  // line from the post to the hull
  const wrap = add(new THREE.TorusGeometry(0.42, 0.09, 8, 18), ropeMat, 4, 2.9, 8.5, Wg, { cast: false });
  wrap.rotation.x = Math.PI / 2;
  const wrap2 = add(new THREE.TorusGeometry(0.42, 0.09, 8, 18), ropeMat, 4, 3.15, 8.5, Wg, { cast: false });
  wrap2.rotation.x = Math.PI / 2;
  strut([4, 2.9, 8.5], [4, 3.1, 2.6], 0.07, ropeMat, Wg);
  // wharf props: crates, barrels, picnic baskets, a handcart, coiled rope
  for (const [cx, cz] of [[-24, 14], [-16, 10], [8, 14], [20, 10], [28, 14], [-30, 11]]) {
    add(tbox(0.8, 0.8, 0.8, 1), woodMat, cx, 2.7, cz, Wg);
    add(tbox(0.7, 0.7, 0.7, 1), woodMat, cx + 0.1, 2.65, cz + 0.9, Wg);
  }
  for (const [bx, bz] of [[-20, 14], [4, 14.5], [16, 9.5], [32, 11]]) {
    add(new THREE.CylinderGeometry(0.35, 0.38, 0.8, 12), woodMat, bx, 2.7, bz, Wg);
    add(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 12), ironMat, bx, 2.92, bz, Wg, { cast: false });
  }
  for (const [px, pz] of [[-18, 13], [-12, 11], [2, 13.5], [10, 11], [24, 13]]) { // picnic baskets left on the wharf
    add(tbox(0.5, 0.3, 0.35, 1), darkWoodMat, px, 2.45, pz, Wg, { cast: false });
    add(tbox(0.52, 0.08, 0.37, 1), woodMat, px, 2.62, pz, Wg, { cast: false });
  }
  const cart = new THREE.Group(); cart.position.set(-6, 2.3, 14.5); cart.rotation.y = 0.4; Wg.add(cart);
  add(tbox(1.6, 0.12, 0.9, 1), woodMat, 0, 0.55, 0, cart, { cast: false });
  for (const s of [-1, 1]) {
    const wh = add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 12), darkWoodMat, s * 0.5, 0.4, 0, cart, { cast: false });
    wh.rotation.x = Math.PI / 2;
  }
  const coil2 = add(new THREE.TorusGeometry(0.5, 0.13, 8, 16), ropeMat, -28, 2.35, 13, Wg, { cast: false });
  coil2.rotation.x = Math.PI / 2;
  // lamp posts along the wharf (warm glow at night — here just dressed posts)
  for (const lx of [-24, 0, 24]) {
    add(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 8), ironMat, lx, 3.8, 15, Wg, { cast: false });
    add(tbox(0.3, 0.25, 0.3, 1), lampMat, lx, 5.35, 15, Wg, { cast: false });
    const lg = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), lampGlowMat);
    lg.position.set(lx, 5.35, 15.2); lg.userData.ndSkip = true; lg.renderOrder = 1; Wg.add(lg);
  }
  // the wharf clock: a post + a clock face reading 7:30 (diegetic, shot 7).
  // FIX ROUND (round E): much bigger (1.2 m face, was 0.7 m) with thick hands,
  // moved to x -3, z 13 — clear of the S7 figures and closer to the S7 camera
  // — so the face reads at 7:30 instead of a blank white disc.
  add(new THREE.CylinderGeometry(0.11, 0.13, 4.6, 8), ironMat, -3, 4.6, 13, Wg, { cast: false });
  const clock = add(new THREE.CircleGeometry(1.2, 28), clock730Mat, -3, 6.4, 13.15, Wg, { cast: false });
  clock.userData.ndSkip = true;
  add(new THREE.ConeGeometry(1.4, 0.5, 4), ironMat, -3, 7.85, 13, Wg, { cast: false }).rotation.y = Math.PI / 4;
}

// ---------- Brick warehouses + bridges + far bank (shots 1, 7, 12) ----------
const bankGroup = new THREE.Group(); scene.add(bankGroup);
let chimneySmoke = [];
{
  const Bg = bankGroup;
  // four brick warehouses along the north bank (z -28..-45)
  const whs = [[-40, -30, 18, 10, 12], [-15, -32, 14, 12, 12], [10, -30, 16, 9, 12], [35, -33, 20, 11, 12]];
  whs.forEach(([hx, hz, w, h, d], i) => {
    add(tbox(w, h, d, 2), brickMat, hx, DECK + h / 2, hz, Bg);
    gableRoof(w, 2.2, d + 0.4, roofMat, hx, DECK + h, hz, Bg, brickMat);
    for (let wy = 0; wy < 2; wy++) for (let wx = -1; wx <= 1; wx++) {
      const win = add(tbox(0.9, 1.1, 0.06, 1), (wx + wy + i) % 3 ? windowDarkMat : warmWinMat, hx + wx * w * 0.28, DECK + 2.2 + wy * 3.2, hz + d / 2 + 0.02, Bg, { cast: false });
      win.userData.ndSkip = true;
    }
    add(tbox(1.6, 2.4, 0.15, 1), darkWoodMat, hx, DECK + 1.2, hz + d / 2 + 0.02, Bg, { cast: false }); // river door
  });
  // a chimney with smoke on the second warehouse
  add(new THREE.CylinderGeometry(0.7, 0.9, 6, 10), brickMat, -8, DECK + 14, -32, Bg);
  chimneySmoke = makeSmoke(Bg, [[-8, DECK + 18, -32, 3], [-8, DECK + 20, -32, 4]]);
  // two truss bridges spanning the river (x +-22), deck at y 9
  for (const bx of [-22, 22]) {
    add(tbox(2.5, 0.5, 65, 1), ironMat, bx, 9, -12, Bg, { cast: false }); // bridge deck, z -45..20
    for (const s of [-1, 1]) {
      add(tbox(0.25, 0.25, 65, 1), ironMat, bx + s * 1.2, 11.5, -12, Bg, { cast: false }); // top chord
      for (let z = -40; z < 18; z += 6) {
        strut([bx + s * 1.2, 9.2, z], [bx + s * 1.2, 11.4, z + 3], 0.09, ironMat, Bg); // diagonals
      }
    }
    for (const tz of [-30, 5]) add(tbox(1.2, 5, 1.2, 1), ironMat, bx, 11.5, tz, Bg); // towers
  }
  // far bank skyline (dark blue-grey blocks) + a tree line along the north bank
  const r = P.rng(31);
  for (let i = 0; i < 8; i++) {
    const sx = -60 + i * 17 + r() * 4, sh = 6 + r() * 8, sw = 8 + r() * 6;
    add(tbox(sw, sh, 8, 2), toon({ color: '#5a6a7a' }), sx, DECK + sh / 2, -58, Bg, { cast: false });
  }
  for (const [tx, tz] of [[-48, -48], [-30, -49], [-12, -47], [6, -49], [24, -48], [44, -47]]) leafyTree(tx, tz, 7 + (tx % 3), 1, Bg);
}

// ---------- The cutaway diagram ship (shot 6) ----------
// A 24 m cross-section of the ship on wooden trestles at (-100, DECK, 0):
// open dollhouse (no south wall), dining room with gray concrete slabs below,
// lifeboats + round rafts on top, leaning slightly (heavy-topped).
const cutawayGroup = new THREE.Group(); cutawayGroup.position.set(-100, DECK, 0); scene.add(cutawayGroup);
{
  const Cg = cutawayGroup;
  // a plank yard under the whole diagram station, so the foreground is a
  // working yard, not empty beige ground (round E: ~45% empty beige).
  // The yard sits 0.1 m above the far ground (no z-fight) and is a child of
  // the cutaway group, so it hides with the set.
  add(tbox(52, 0.2, 64, 1), yardMat, 0, -0.4, 8, Cg, { cast: false });
  // a ground strip under the trestles so the diagram is grounded
  add(tbox(26, 0.2, 4, 1), plankMat, 0, 0.05, 0, Cg, { cast: false });
  // two wooden trestles (A-frames) holding the hull + their shadows on the strip
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#1a140e', transparent: true, opacity: 0.28, depthWrite: false });
  for (const tx of [-8, 8]) {
    strut([tx - 1.2, 0.2, 0], [tx, 1.4, 0], 0.09, darkWoodMat, Cg);
    strut([tx + 1.2, 0.2, 0], [tx, 1.4, 0], 0.09, darkWoodMat, Cg);
    add(tbox(2.6, 0.15, 0.3, 1), darkWoodMat, tx, 0.35, 0, Cg, { cast: false });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), shadowMat);
    sh.rotation.x = -Math.PI / 2; sh.position.set(tx, 0.25, 0); sh.userData.ndSkip = true; Cg.add(sh);
  }
  // yard props: barrels, crates, a sawhorse, stacked planks, a workbench
  // with tools — the foreground is a working yard, not empty ground.
  for (const [bx, bz] of [[-14, 6], [12, 7], [16, -6]]) {
    add(new THREE.CylinderGeometry(0.35, 0.38, 0.8, 12), woodMat, bx, 0.1, bz, Cg);
    add(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 12), ironMat, bx, 0.32, bz, Cg, { cast: false });
  }
  for (const [cx, cz] of [[-10, 8], [8, 6]]) {
    add(tbox(0.8, 0.8, 0.8, 1), woodMat, cx, 0.1, cz, Cg);
    add(tbox(0.6, 0.6, 0.6, 1), woodMat, cx + 0.1, 0.8, cz + 0.1, Cg);
  }
  add(tbox(1.4, 0.1, 0.25, 1), woodMat, 4, 0.5, 5, Cg, { cast: false }); // sawhorse top
  for (const s of [-1, 1]) {
    strut([4 + s * 0.55, 0.5, 5], [4 + s * 0.7, -0.3, 5.15], 0.05, darkWoodMat, Cg);
    strut([4 + s * 0.55, 0.5, 5], [4 + s * 0.7, -0.3, 4.85], 0.05, darkWoodMat, Cg);
  }
  for (let k = 0; k < 3; k++) { // stacked planks
    const pl = add(tbox(2.2, 0.08, 0.5, 1), woodMat, -6, -0.24 + k * 0.09, 7, Cg, { cast: false });
    pl.rotation.y = (k - 1) * 0.08;
  }
  add(tbox(2.0, 0.12, 0.9, 1), tableMat, 14, 0.6, 4, Cg, { cast: false }); // workbench
  for (const [lx, lz] of [[13.2, 3.7], [14.8, 3.7], [13.2, 4.3], [14.8, 4.3]]) add(tbox(0.08, 0.9, 0.08, 1), darkWoodMat, lx, 0.15, lz, Cg, { cast: false });
  add(tbox(0.3, 0.08, 0.12, 1), ironMat, 13.6, 0.7, 4, Cg, { cast: false }); // a hammer head on the bench
  const hammerHandle = add(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), woodMat, 13.9, 0.7, 4.1, Cg, { cast: false });
  hammerHandle.rotation.z = Math.PI / 2;
  // near-foreground yard props (round E2): the first yard props sat near the
  // ship (z 4-8), so the foreground between the camera (z 22) and the ship
  // was still empty beige. These sit 4-10 m in front of the camera, large
  // in the bottom of the frame.
  for (let k = 0; k < 3; k++) { // a plank stack in the near foreground
    const pl = add(tbox(2.0, 0.08, 0.45, 1), woodMat, -16, -0.24 + k * 0.09, 15, Cg, { cast: false });
    pl.rotation.y = (k - 1) * 0.1;
  }
  for (const [bx, bz] of [[12, 14], [-8, 17]]) { // near barrels
    add(new THREE.CylinderGeometry(0.35, 0.38, 0.8, 12), woodMat, bx, 0.1, bz, Cg);
    add(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 12), ironMat, bx, 0.32, bz, Cg, { cast: false });
  }
  add(tbox(0.8, 0.8, 0.8, 1), woodMat, 18, 0.1, 12, Cg); // a near crate stack
  add(tbox(0.6, 0.6, 0.6, 1), woodMat, 18.1, 0.8, 12.1, Cg);
  add(tbox(1.4, 0.1, 0.25, 1), woodMat, 0, 0.5, 16, Cg, { cast: false }); // a near sawhorse
  for (const s of [-1, 1]) {
    strut([0 + s * 0.55, 0.5, 16], [0 + s * 0.7, -0.3, 16.15], 0.05, darkWoodMat, Cg);
    strut([0 + s * 0.55, 0.5, 16], [0 + s * 0.7, -0.3, 15.85], 0.05, darkWoodMat, Cg);
  }
  const ropeCoil = add(new THREE.TorusGeometry(0.4, 0.09, 8, 16), ropeMat, 6, -0.22, 13, Cg, { cast: false }); // a coiled rope
  ropeCoil.rotation.x = Math.PI / 2;
  // a second row of near-foreground props (round E3): the E2 camera sat at
  // z 22, so the props at z 12-17 were mid-frame; the new camera sits at
  // z 34, so the yard's near band (z 22-30) needs its own props, large in
  // the bottom of the frame, plus a ladder up the hull's south face.
  for (let k = 0; k < 3; k++) { // a plank stack in the near foreground
    const pl = add(tbox(2.0, 0.08, 0.45, 1), woodMat, -10, -0.24 + k * 0.09, 26, Cg, { cast: false });
    pl.rotation.y = (k - 1) * 0.1;
  }
  for (const [bx, bz] of [[8, 24], [-16, 28]]) { // near barrels
    add(new THREE.CylinderGeometry(0.35, 0.38, 0.8, 12), woodMat, bx, 0.1, bz, Cg);
    add(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 12), ironMat, bx, 0.32, bz, Cg, { cast: false });
  }
  add(tbox(0.8, 0.8, 0.8, 1), woodMat, 16, 0.1, 26, Cg); // a near crate
  add(tbox(1.4, 0.1, 0.25, 1), woodMat, 0, 0.5, 28, Cg, { cast: false }); // a near sawhorse
  for (const s of [-1, 1]) {
    strut([0 + s * 0.55, 0.5, 28], [0 + s * 0.7, -0.3, 28.15], 0.05, darkWoodMat, Cg);
    strut([0 + s * 0.55, 0.5, 28], [0 + s * 0.7, -0.3, 27.85], 0.05, darkWoodMat, Cg);
  }
  // a ladder leaning on the hull's south face (workers climb in to lay slabs)
  strut([9.7, -0.3, 1.6], [9.7, 1.7, 0.9], 0.04, woodMat, Cg);
  strut([10.3, -0.3, 1.6], [10.3, 1.7, 0.9], 0.04, woodMat, Cg);
  for (const [ry, rz] of [[0.2, 1.43], [0.7, 1.25], [1.2, 1.08]]) strut([9.7, ry, rz], [10.3, ry, rz], 0.03, woodMat, Cg);
  // the cutaway ship (a subgroup so worldState can sway its lean)
  const ship = new THREE.Group(); ship.position.set(0, 1.4, 0); ship.rotation.z = -0.08; Cg.add(ship);
  cutawayGroup.userData.ship = ship;
  // hull: floor + north wall + bow/stern caps (south side OPEN so the interior reads).
  // FIX ROUND (round E): the hull is deeper now (1.8 m) so the dining room has
  // real depth and the slabs read as slabs on a floor, not strips on an edge.
  add(tbox(24, 0.3, 1.8, 1), hullMat, 0, 0.15, 0, ship, { cast: false }); // bottom plate
  add(tbox(24, 3, 0.15, 1), hullMat, 0, 1.5, -0.85, ship); // north wall
  add(tbox(0.3, 3, 1.8, 1), hullMat, -12, 1.5, 0, ship, { cast: false }); // stern cap
  add(tbox(0.3, 3, 1.8, 1), hullMat, 12, 1.5, 0, ship, { cast: false }); // bow cap
  add(tbox(24, 0.18, 1.9, 1), sheerMat, 0, 3.05, 0, ship, { cast: false }); // sheer line (deck edge)
  // the dining room: floor, 4 big gray concrete slabs, a table + chairs.
  // FIX ROUND (round E): the slabs are the hero now — tall (0.7 m) and deep
  // (1.5 m), standing proud of the bottom plate so they read from the camera,
  // with a table + chairs between them for scale.
  // FIX ROUND (round E2): the interior read as a black void (the slabs looked
  // like floating grey boxes) — a pale floor + a cream back-wall panel now
  // catch the light so the room reads as a room.
  add(tbox(22, 0.12, 1.6, 1), plankMat, 0, 0.36, 0, ship, { cast: false }); // dining-room floor
  add(tbox(22, 0.05, 1.6, 1), toon({ color: '#d8c8a0' }), 0, 0.43, 0, ship, { cast: false }); // a pale floor overlay
  add(tbox(22, 2.5, 0.05, 1), toon({ color: '#d8c8a8' }), 0, 1.6, -0.74, ship, { cast: false }); // a cream back wall, just inside the north wall
  for (const sx of [-9, -4.5, 3, 7.5]) add(tbox(3.2, 0.7, 1.5, 1), concreteSlabMat, sx, 0.77, 0, ship, { cast: false }); // concrete slabs
  add(tbox(1.6, 0.1, 0.9, 1), tableMat, 0.2, 1.15, 0, ship, { cast: false }); // a dining table (for scale)
  for (const [lx, lz] of [[-0.5, -0.35], [0.9, -0.35], [-0.5, 0.35], [0.9, 0.35]]) add(tbox(0.08, 0.7, 0.08, 1), darkWoodMat, lx, 0.77, lz, ship, { cast: false }); // table legs
  for (const [chx, chbx] of [[-0.9, -1.12], [1.1, 1.32]]) { // two chairs at the table
    add(tbox(0.45, 0.08, 0.45, 1), woodMat, chx, 0.85, 0, ship, { cast: false }); // seat
    add(tbox(0.06, 0.7, 0.45, 1), woodMat, chbx, 1.2, 0, ship, { cast: false }); // back
  }
  // the superstructure on top: white deckhouse with a window strip
  const dh = new THREE.Mesh(new THREE.BoxGeometry(22, 2, 1.8), [superEndMat, superEndMat, superRoofMat, superRoofMat, superMat, superMat]);
  dh.position.set(0, 4.1, 0); dh.castShadow = true; ship.add(dh);
  // lifeboats (3) + round rafts (2) on top, high above the waterline — real
  // boats now (makeLifeboat / makeRaft), not white boxes and flat discs.
  for (const bx of [-6.5, 0, 6.5]) makeLifeboat(ship, bx, 5.1, 0, 1.0, lifeboatMat, darkWoodMat, false);
  for (const rx of [-9.5, 9.5]) makeRaft(ship, rx, 5.1, 0, 1);
  // two funnels on the deckhouse roof
  for (const fx of [-4, 4]) {
    add(new THREE.CylinderGeometry(0.7, 0.75, 2.2, 12), funnelMat, fx, 6.2, 0, ship, { cast: false });
    add(new THREE.CylinderGeometry(0.72, 0.72, 0.4, 12), funnelBandMat, fx, 7.1, 0, ship, { cast: false });
  }
  // low clouds behind the diagram so the sky is not empty
  makeCloud(Cg, -12, 14, -18, 18, 7);
  makeCloud(Cg, 10, 15, -20, 20, 8);
}

// ---------- The stairwell interior (shot 9) ----------
// A COMPLETE enclosed room at (60, DECK, -30): floor, 4 walls, ceiling, 10 steps
// rising north to a bright doorway (the small patch of light). NOT a black void.
const stairwellGroup = new THREE.Group(); scene.add(stairwellGroup);
let stairDust = [];
{
  const Sg = stairwellGroup;
  // floor / ceiling / walls (x 56..64, z -34..-26, floor y 2, ceiling y 5.8)
  add(tbox(8, 0.2, 8, 1), plankMat, 60, 1.95, -30, Sg, { cast: false }); // floor
  add(tbox(8, 0.2, 8, 1), interiorWallMat, 60, 5.85, -30, Sg, { cast: false }); // ceiling
  add(tbox(8, 3.8, 0.2, 1), interiorWallMat, 60, 3.9, -26, Sg); // south wall
  add(tbox(0.2, 3.8, 8, 1), interiorWallMat, 56, 3.9, -30, Sg); // west wall
  add(tbox(0.2, 3.8, 8, 1), interiorWallMat, 64, 3.9, -30, Sg); // east wall
  // north wall in segments around the doorway (x 59.3..60.7, y 4.6..5.8)
  add(tbox(3.3, 3.8, 0.2, 1), interiorWallMat, 57.65, 3.9, -34, Sg); // west segment (x 56..59.3)
  add(tbox(3.3, 3.8, 0.2, 1), interiorWallMat, 62.35, 3.9, -34, Sg); // east segment (x 60.7..64)
  add(tbox(1.4, 2.6, 0.2, 1), interiorWallMat, 60, 3.3, -34, Sg); // sill below the doorway (y 2..4.6)
  // wainscot along the lower walls
  for (const [wx, wz, w, d] of [[60, -25.95, 8, 0.06], [56.08, -30, 0.06, 8], [63.92, -30, 0.06, 8]]) {
    add(tbox(w, 1.2, d, 1), wainscotMat, wx, 2.6, wz, Sg, { cast: false });
  }
  // the doorway light: an UNLIT pale plane behind the opening + a glow plane
  const doorLight = add(new THREE.PlaneGeometry(1.4, 1.2), doorLightMat, 60, 5.2, -34.3, Sg, { cast: false });
  doorLight.userData.ndSkip = true;
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.8), lampGlowMat);
  doorGlow.position.set(60, 5.0, -33.8); doorGlow.userData.ndSkip = true; doorGlow.renderOrder = 1; Sg.add(doorGlow);
  stairwellGroup.userData.doorGlow = doorGlow;
  // ceiling beams (dark wood, contrast against the flat ceiling so it reads).
  // Offset from the stairs' centreline (round C: the x 60 beam crossed the
  // doorway light and split it in two).
  for (const bx of [57.5, 59, 61, 62.5]) add(tbox(0.2, 0.2, 8, 1), darkWoodMat, bx, 5.72, -30, Sg, { cast: false });
  // 9 steps rising north: step i at y 2.15 + i*0.28, z -28 - i*0.5. The top
  // step (y 4.39) sits just below the doorway sill (y 4.6), so the light
  // shows above it (round A: 10 steps hid the doorway behind the top step).
  // Each step gets a dark nosing strip on its front edge so the steps read
  // individually instead of as one wooden pyramid.
  for (let i = 0; i < 9; i++) {
    add(tbox(1.4, 0.28, 0.55, 1), stairMat, 60, 2.15 + i * 0.28, -28 - i * 0.5, Sg, { cast: false });
    add(tbox(1.4, 0.05, 0.03, 1), stairNoseMat, 60, 2.27 + i * 0.28, -27.72 - i * 0.5, Sg, { cast: false });
  }
  // handrail along the west side of the stairs + posts (0.9 m above the steps)
  strut([59.2, 3.3, -27.8], [59.2, 5.3, -32.6], 0.05, brassMat, Sg);
  for (let i = 0; i < 4; i++) {
    const pz = -28.5 - i * 1.3, py = 2.78 + i * 0.56;
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), brassMat, 59.2, py, pz, Sg, { cast: false });
  }
  // pipes along the east wall + a dim wall lamp + a bucket + a coiled rope
  for (const px of [63.85, 63.7]) add(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 8), ironMat, px, 3.8, -30, Sg, { cast: false });
  add(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8), lampMat, 63.8, 4.2, -30, Sg, { cast: false });
  const lampGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), lampGlowMat);
  lampGlow.position.set(63.7, 4.2, -30); lampGlow.rotation.y = -Math.PI / 2; lampGlow.userData.ndSkip = true; lampGlow.renderOrder = 1; Sg.add(lampGlow);
  stairwellGroup.userData.lampGlow = lampGlow;
  // a hanging lamp over the stairs + pipes along the ceiling (round E: the
  // top of the frame was ~35% empty brown ceiling — now it has something in it).
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), ironMat, 60, 5.35, -30, Sg, { cast: false }); // the cord
  const shade = add(new THREE.ConeGeometry(0.35, 0.28, 12), lampMat, 60, 4.85, -30, Sg, { cast: false });
  shade.rotation.x = Math.PI; // the shade opens downward
  const hangGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.7), lampGlowMat);
  hangGlow.position.set(60, 4.7, -30); hangGlow.userData.ndSkip = true; hangGlow.renderOrder = 1; Sg.add(hangGlow);
  for (const px of [58.2, 61.8]) { // ceiling pipes, offset from the centreline like the beams
    const pipe = add(new THREE.CylinderGeometry(0.06, 0.06, 8, 8), ironMat, px, 5.55, -30, Sg, { cast: false });
    pipe.rotation.x = Math.PI / 2;
  }
  add(new THREE.CylinderGeometry(0.28, 0.22, 0.5, 10), ironMat, 57.5, 2.28, -27.5, Sg, { cast: false }); // a bucket
  const coil3 = add(new THREE.TorusGeometry(0.45, 0.12, 8, 16), ropeMat, 62.5, 2.1, -27.5, Sg, { cast: false });
  coil3.rotation.x = Math.PI / 2;
  // a framed picture + a coat hook with a coat on the west wall (dressing)
  add(tbox(0.06, 0.9, 0.7, 1), frameGoldMat, 56.12, 4.2, -29, Sg, { cast: false });
  add(tbox(0.5, 1.2, 0.15, 1), darkWoodMat, 56.15, 3.6, -31.5, Sg, { cast: false }); // a hanging coat
  // dust motes drifting in the light shaft (driven in worldState). Small and
  // dim (round A: 0.12 m motes read as white paper squares on the wall;
  // round E: the 0.07 m motes still read as stray squares on the ceiling,
  // so they are smaller, dimmer, and lower, in the shaft over the stairs).
  const r = P.rng(41);
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), dustMat.clone());
    m.position.set(59.6 + r() * 0.8, 3.0 + r() * 1.0, -29.5 - r() * 1.5);
    m.userData.ndSkip = true; m.userData.phase = r() * 6.28; m.userData.baseY = m.position.y; m.userData.baseX = m.position.x;
    m.renderOrder = 1; Sg.add(m); stairDust.push(m);
  }
}

// ---------- The courtroom (shot 11) ----------
// A COMPLETE enclosed room at (-60, DECK, -30): floor, 4 walls, ceiling, the
// judge's bench against the north wall, an EMPTY high-back chair behind it.
const courtGroup = new THREE.Group(); scene.add(courtGroup);
let courtDust = [];
{
  const Cg = courtGroup;
  // floor / ceiling / walls (x -66..-54, z -34..-26, floor y 2, ceiling y 5.6)
  add(tbox(12, 0.2, 8, 1), plankMat, -60, 1.95, -30, Cg, { cast: false }); // floor
  add(tbox(12, 0.2, 8, 1), interiorWallMat, -60, 5.65, -30, Cg, { cast: false }); // ceiling
  add(tbox(12, 3.8, 0.2, 1), interiorWallMat, -60, 3.9, -26, Cg); // south wall
  add(tbox(12, 3.8, 0.2, 1), interiorWallMat, -60, 3.9, -34, Cg); // north wall
  add(tbox(0.2, 3.8, 8, 1), interiorWallMat, -66, 3.9, -30, Cg); // west wall
  add(tbox(0.2, 3.8, 8, 1), interiorWallMat, -54, 3.9, -30, Cg); // east wall
  // wood panelling on the north wall: vertical strips + a horizontal rail.
  // The strips are offset half a metre so none stands directly in front of
  // the empty chair (round C: the x -60 strip hid the chair behind it).
  for (let x = -64.5; x <= -55.5; x += 1) add(tbox(0.25, 2.2, 0.08, 1), benchWoodMat, x, 3.1, -33.88, Cg, { cast: false });
  add(tbox(11, 0.15, 0.1, 1), benchWoodMat, -60, 4.25, -33.88, Cg, { cast: false });
  // the judge's bench (2.6 m wide) + top. NO back panel: the EMPTY high-back
  // chair behind the bench must show (round A: the back panel hid the chair).
  add(tbox(2.6, 1.1, 0.7, 1), benchWoodMat, -60, 2.85, -33.2, Cg);
  add(tbox(2.8, 0.12, 0.9, 1), benchWoodMat, -60, 3.45, -33.2, Cg, { cast: false });
  // grooves + a brass nameplate on the bench front so it is not a flat slab
  for (const gx of [-60.9, -59.1]) add(tbox(0.06, 0.9, 0.02, 1), darkWoodMat, gx, 2.85, -32.83, Cg, { cast: false });
  add(tbox(0.5, 0.15, 0.02, 1), brassMat, -60, 3.1, -32.83, Cg, { cast: false });
  // the gavel on a pile of papers, centre-left of the bench top
  const gavelHead = add(new THREE.CylinderGeometry(0.09, 0.09, 0.25, 10), gavelMat, -60.4, 3.58, -33.1, Cg, { cast: false });
  gavelHead.rotation.z = Math.PI / 2; gavelHead.rotation.y = 0.4;
  const gavelHandle = add(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 8), gavelMat, -60.25, 3.56, -33.0, Cg, { cast: false });
  gavelHandle.rotation.z = Math.PI / 2; gavelHandle.rotation.y = 0.4;
  for (const [px, pz, pr] of [[-60.1, -33.15, 0.2], [-60.0, -33.3, -0.3], [-59.9, -33.0, 0.1]]) {
    const paper = add(new THREE.PlaneGeometry(0.45, 0.32), whiteMat, px, 3.54, pz, Cg, { cast: false });
    paper.rotation.x = -Math.PI / 2; paper.rotation.z = pr;
  }
  // a brass lamp on the bench's right end + its glow (at x -59.3, inside the S11 frame)
  add(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8), brassMat, -59.3, 3.65, -33.2, Cg, { cast: false });
  const lampGlow2 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), lampGlowMat);
  lampGlow2.position.set(-59.3, 3.8, -33.1); lampGlow2.userData.ndSkip = true; lampGlow2.renderOrder = 1; Cg.add(lampGlow2);
  // the EMPTY high-back chair behind the bench. The back stands at z -33.7:
  // in front of the north wall's front face (z -33.9) — round D: at z -34.0
  // it sat INSIDE the 0.2 m thick wall and was invisible.
  // TARGETED FIX (7 Dec 2026): the round-E chair REGRESSED into an occupied
  // seat — the portrait's beige sphere head + dark robe above it, the tan
  // vertical cushion panel reading as a torso, and the two brass finial knobs
  // at bench level reading as shoulders/hands, together looked like a faceless
  // judge sitting in the chair. Rebuilt as an unmistakable EMPTY chair: a
  // slatted back (side posts + horizontal slats with open gaps showing the
  // wall through), a plain top rail, NO spheres, NO finials, NO vertical
  // cushion panel, and the seat cushion is a flat horizontal pad in dark
  // burgundy — never skin-beige. Only the back above y ~3.5 shows over the
  // bench top from the S11 camera; the seat, cushion and armrests sit below
  // the bench line but are built for correctness under camera drift.
  add(tbox(0.7, 0.1, 0.7, 1), chairWoodMat, -60, 2.55, -33.85, Cg, { cast: false }); // seat (hidden behind the bench)
  add(tbox(0.66, 0.09, 0.62, 1), cushionMat, -60, 2.62, -33.85, Cg, { cast: false }); // flat seat cushion — horizontal, below the bench line
  for (const px of [-60.32, -59.68]) add(tbox(0.09, 1.7, 0.09, 1), chairWoodMat, px, 3.25, -33.7, Cg, { cast: false }); // back side posts
  add(tbox(0.72, 0.16, 0.07, 1), chairWoodMat, -60, 3.42, -33.7, Cg, { cast: false }); // bottom rail of the back
  for (const sy of [3.62, 3.86, 4.06]) add(tbox(0.56, 0.14, 0.06, 1), chairWoodMat, -60, sy, -33.7, Cg, { cast: false }); // slats — open gaps show the wall through
  add(tbox(0.8, 0.12, 0.12, 1), chairWoodMat, -60, 4.18, -33.7, Cg, { cast: false }); // top rail — plain wood, no finials
  for (const ax of [-60.32, -59.68]) { // armrests: bars from the back posts forward + front supports
    add(tbox(0.08, 0.06, 0.5, 1), chairWoodMat, ax, 2.98, -33.5, Cg, { cast: false });
    add(tbox(0.06, 0.38, 0.06, 1), chairWoodMat, ax, 2.78, -33.28, Cg, { cast: false });
  }
  for (const [lx, lz] of [[-60.3, -33.6], [-59.7, -33.6], [-60.3, -34.1], [-59.7, -34.1]]) add(tbox(0.07, 0.5, 0.07, 1), darkWoodMat, lx, 2.25, lz, Cg, { cast: false });
  // a framed certificate above the chair fills the empty wall band at the top
  // of the frame. TARGETED FIX (7 Dec 2026): the round-E portrait is REMOVED —
  // its beige sphere head + dark robe read as a judge sitting in the chair
  // (the regression this round fixes). A certificate is flat and rectangular
  // with text lines and a square seal: no head-sized or head-coloured shape
  // anywhere above the bench line. It sits clear of the panelling rail
  // (top y 4.325) and of the chair's top rail (top y 4.24).
  add(tbox(0.72, 0.06, 0.05, 1), frameGoldMat, -60, 4.9, -33.86, Cg, { cast: false }); // frame: top strip
  add(tbox(0.72, 0.06, 0.05, 1), frameGoldMat, -60, 4.4, -33.86, Cg, { cast: false }); // frame: bottom strip
  add(tbox(0.06, 0.5, 0.05, 1), frameGoldMat, -60.33, 4.65, -33.86, Cg, { cast: false }); // frame: left strip
  add(tbox(0.06, 0.5, 0.05, 1), frameGoldMat, -59.67, 4.65, -33.86, Cg, { cast: false }); // frame: right strip
  add(tbox(0.6, 0.42, 0.03, 1), toon({ color: '#e8dcc0' }), -60, 4.65, -33.87, Cg, { cast: false }); // certificate paper
  for (const ly of [4.76, 4.68, 4.6]) add(tbox(0.4, 0.03, 0.02, 1), toon({ color: '#3a3a3a' }), -60, ly, -33.85, Cg, { cast: false }); // text lines
  add(tbox(0.12, 0.12, 0.02, 1), toon({ color: '#7a2a2a' }), -60, 4.48, -33.85, Cg, { cast: false }); // a square red seal
  // a bookshelf on the east wall + a US flag in the west corner
  add(tbox(0.4, 2.2, 2.4, 1), darkWoodMat, -54.3, 3.1, -31, Cg);
  for (let s = 0; s < 3; s++) for (let b = 0; b < 5; b++) {
    add(tbox(0.25, 0.35, 0.18, 1), toon({ color: ['#7a2a2a', '#2a4a6a', '#4a6a2a', '#8a6a2a'][b % 4] }), -54.35, 2.5 + s * 0.55, -31.8 + b * 0.4, Cg, { cast: false });
  }
  add(new THREE.CylinderGeometry(0.05, 0.06, 2.6, 8), brassMat, -65.2, 3.3, -33.4, Cg, { cast: false }); // flag pole
  const courtFlag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), ensignMat);
  courtFlag.position.set(-64.6, 4.3, -33.4); courtFlag.userData.ndSkip = true; Cg.add(courtFlag);
  // dust motes drifting in the light shaft (driven in worldState). Small and
  // dim, in the open air in front of the bench (round A: they read as paper
  // squares stuck to the bench front).
  const r = P.rng(43);
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), dustMat.clone());
    m.position.set(-61 + r() * 2, 3.6 + r() * 1.2, -29 - r() * 1.5);
    m.userData.ndSkip = true; m.userData.phase = r() * 6.28; m.userData.baseY = m.position.y; m.userData.baseX = m.position.x;
    m.renderOrder = 1; Cg.add(m); courtDust.push(m);
  }
}

// ---------- Diegetic text (3 total, one per frame, never more) ----------
// All three TRACK the camera in worldState, 20 m out along the look ray,
// 5.4 m above it (as in the Galveston lane shot).
const dateBoard = billboard(skyTitle('Chicago River · Sat 24 July 1915'), 9.5, 2.4, 0, 9.5, -4.5);
dateBoard.visible = false;
const concreteBoard = billboard(skyTitle('15–20 tons of added concrete'), 9.5, 2.4, -100, 9.5, 0);
concreteBoard.visible = false;
const deathBoard = billboard(skyTitle('844 people died'), 7, 1.75, 0, 9.5, 0);
deathBoard.visible = false;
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
  const outdoor = !['stairwell', 'bench'].includes(S.id);
  const riverShots = ['river', 'rope', 'walkers', 'deck', 'lifeboats', 'roll', 'topdown', 'captain', 'wilmette'];
  riverGroup.visible = riverShots.includes(S.id);
  wharfGroup.visible = riverShots.includes(S.id);
  bankGroup.visible = ['river', 'roll', 'wilmette'].includes(S.id);
  eastlandGroup.visible = ['river', 'rope', 'walkers', 'deck', 'lifeboats', 'roll', 'topdown', 'captain'].includes(S.id);
  wilmetteGroup.visible = S.id === 'wilmette';
  cutawayGroup.visible = S.id === 'cutaway';
  stairwellGroup.visible = S.id === 'stairwell';
  courtGroup.visible = S.id === 'bench';
  // the far ground: pale dusty ground by day, dark in the interiors
  farGroundMat.color.setHex(S.light === 'morning' || S.light === 'cutaway' ? 0xb8b090 : S.light === 'stairwell' ? 0x2a2018 : 0x3a3028);
  // --- waves + foam: gentle swell on the river ---
  const driveWaves = (list, k) => {
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      w.visible = k > 0.02;
      if (w.visible) {
        w.position.y = w.userData.baseY + 0.08 * Math.sin(f * 0.2 + i * 1.7);
        w.position.x = w.userData.baseX + 0.3 * Math.sin(f * 0.13 + i);
      }
    }
  };
  driveWaves(riverWaves, riverShots.includes(S.id) ? 1 : 0);
  if (riverGroup.userData.wharfFoam) {
    riverGroup.userData.wharfFoam.visible = riverShots.includes(S.id);
    if (riverGroup.userData.wharfFoam.visible) riverGroup.userData.wharfFoam.material.opacity = 0.6 + 0.15 * Math.sin(f * 0.15);
  }
  // gulls drift over the river
  for (const g of riverGroup.userData.gulls || []) {
    g.visible = riverShots.includes(S.id);
    if (g.visible) g.position.x = g.userData.baseX + 3 * Math.sin(f * 0.02 + g.userData.baseX);
  }
  // chimney smoke over the warehouse (shots 1, 7, 12)
  for (const sm of chimneySmoke) {
    sm.visible = ['river', 'roll', 'wilmette'].includes(S.id);
    if (sm.visible) sm.scale.setScalar(sm.userData.baseScale * (1 + 0.15 * Math.sin(f * 0.1)));
  }
  // --- the roll (shot 7): the Eastland rolls to port, top away from the wharf ---
  // rotation.x = rollA * rollK; she settles 0.8 m onto the river bottom
  // (from the waterline y 1.6).
  // rollA is -1.4 rad (80 deg, fully on her side) except in the captain shot,
  // where -1.22 rad (70 deg) leaves the exposed side face readable as a
  // surface from the low tracking camera (round A fix).
  // In shots 8 + 10 she stays on her side (rollK = 1 from story.js worldAt).
  eastlandGroup.rotation.x = (S.rollA ?? -1.4) * S.rollK;
  eastlandGroup.position.y = 1.6 - 0.8 * S.rollK;
  eastlandGroup.rotation.z = 0.01 * Math.sin(f * 0.2) * S.rollK; // a shudder as she goes over
  // the gangplank is torn away once the ship starts rolling
  gangplankGroup.visible = S.rollK < 0.05;
  // spray around the hull scales up with the roll, then settles (shots 8, 10).
  // FIX ROUND (round E): the flat planes are long thin STREAKS along the hull
  // now, not round blobs — the round blobs read as clouds sitting on the water
  // from the low S10 camera. Smaller + dimmer in the captain shot, where the
  // spray has settled to foam at the waterline.
  for (let i = 0; i < sprayPlanes.length; i++) {
    const sp = sprayPlanes[i];
    sp.visible = S.sprayK > 0.02;
    if (sp.visible) {
      const s = 0.4 + S.sprayK * (0.8 + 0.3 * Math.sin(f * 0.3 + i * 1.7));
      const cap = S.id === 'captain' ? 0.7 : 1;
      sp.scale.set(2.2 * s * cap, 0.5 * s * cap, 1);
      sp.material.opacity = (S.id === 'captain' ? 0.18 : 0.3) + 0.35 * S.sprayK * (0.7 + 0.3 * Math.sin(f * 0.25 + i));
      sp.position.y = 1.78 + 0.3 * S.sprayK * Math.abs(Math.sin(f * 0.2 + i));
    }
  }
  // vertical spray at the waterline: roll shot only. The flat planes are
  // edge-on from the low roll camera, so these carry the spray while she goes over.
  for (let i = 0; i < (riverGroup.userData.sprayVert || []).length; i++) {
    const sp = riverGroup.userData.sprayVert[i];
    sp.visible = S.id === 'roll' && S.sprayK > 0.02;
    if (sp.visible) {
      const s = 0.3 + S.sprayK * (1.1 + 0.3 * Math.sin(f * 0.3 + i * 1.7));
      sp.scale.setScalar(s);
      sp.material.opacity = 0.35 + 0.45 * S.sprayK * (0.7 + 0.3 * Math.sin(f * 0.25 + i));
      sp.position.y = 2.2 + 0.5 * S.sprayK * Math.abs(Math.sin(f * 0.2 + i));
    }
  }
  // mooring ropes: re-aimed every frame from the dock post to the hull cleat
  // (the cleat rises and moves away as the ship rolls); snapped once over.
  for (const pivot of ropePivots) {
    const k = S.rollK;
    pivot.visible = k < 0.9;
    if (!pivot.visible) continue;
    const th = (S.rollA ?? -1.4) * k, c = Math.cos(th), s = Math.sin(th);
    const cl = pivot.userData.cleatLocal;
    // cleat in ship-local coords -> world: rotate about the x-axis, then the
    // ship group's position (0, 1.5 - 0.8k, 0)
    const cy = cl.y * c - cl.z * s + (1.6 - 0.8 * k);
    const cz = cl.y * s + cl.z * c;
    const p1 = pivot.userData.post, p2 = new THREE.Vector3(cl.x, cy, cz);
    const d = p2.clone().sub(p1), len = d.length();
    const cyl = pivot.userData.cyl;
    cyl.scale.set(1, len, 1);
    cyl.position.copy(p1).addScaledVector(d, 0.5).sub(pivot.position);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  }
  // the cutaway ship sways almost imperceptibly (top-heavy lean)
  if (S.id === 'cutaway') {
    cutawayGroup.userData.ship.rotation.z = -0.08 + 0.01 * Math.sin(f * 0.1);
  }
  // the Wilmette's flag waves; the Eastland's pennant flutters
  if (wilmetteGroup.visible) {
    wilmetteGroup.userData.flagPivot.rotation.y = 0.25 * Math.sin(f * 0.3);
    wilmetteGroup.userData.flagPivot.rotation.z = 0.08 * Math.sin(f * 0.23 + 1);
  }
  if (eastlandGroup.visible) {
    eastlandGroup.userData.flagPivot.rotation.y = 0.2 * Math.sin(f * 0.28 + 2);
    eastlandGroup.userData.flagPivot.rotation.z = 0.06 * Math.sin(f * 0.21);
  }
  // stairwell: the doorway glow + wall lamp pulse gently; dust drifts down
  if (S.id === 'stairwell') {
    stairwellGroup.userData.doorGlow.material.opacity = 0.4 + 0.15 * S.flickerK;
    stairwellGroup.userData.lampGlow.material.opacity = 0.4 + 0.2 * S.flickerK;
    for (const m of stairDust) {
      m.position.y = m.userData.baseY + 0.3 * Math.sin(f * 0.05 + m.userData.phase);
      m.position.x = m.userData.baseX + 0.15 * Math.sin(f * 0.03 + m.userData.phase * 2);
      m.material.opacity = 0.08 + 0.12 * Math.sin(f * 0.1 + m.userData.phase);
    }
  }
  // courtroom: dust drifts in the light shaft
  if (S.id === 'bench') {
    for (const m of courtDust) {
      m.position.y = m.userData.baseY + 0.25 * Math.sin(f * 0.05 + m.userData.phase);
      m.position.x = m.userData.baseX + 0.12 * Math.sin(f * 0.03 + m.userData.phase * 2);
      m.material.opacity = 0.08 + 0.12 * Math.sin(f * 0.1 + m.userData.phase);
    }
  }
  // diegetic text: "Chicago River · Sat 24 July 1915" (S1), "15–20 tons of
  // added concrete" (S6), "844 people died" (S8) — one text per frame, never
  // more. All three TRACK the camera (20 m out along the look ray, 5.4 m
  // above it) so they sit in the sky, inside the frame.
  const trackBoard = (board, on) => {
    board.visible = on;
    if (!on) return;
    board.material.opacity = 0.95;
    const C = camAt(f);
    const dx = C.look[0] - C.pos[0], dy = C.look[1] - C.pos[1], dz = C.look[2] - C.pos[2];
    const dl = Math.hypot(dx, dy, dz);
    board.position.set(C.pos[0] + dx / dl * 20, C.pos[1] + dy / dl * 20 + 5.4, C.pos[2] + dz / dl * 20);
  };
  trackBoard(dateBoard, S.id === 'river');
  trackBoard(concreteBoard, S.id === 'cutaway');
  trackBoard(deathBoard, S.id === 'topdown');
  // warm fill light: the wharf lamps, the stairwell lamp, the courtroom lamp
  if (S.id === 'stairwell') { dropGlow.intensity = 2.0; dropGlow.position.set(60, 4.5, -30); }
  else if (S.id === 'bench') { dropGlow.intensity = 2.0; dropGlow.position.set(-60, 4.5, -30); }
  else if (S.id === 'river' || S.id === 'wilmette') { dropGlow.intensity = 1.2; dropGlow.position.set(0, 6, 6); }
  else if (S.id === 'roll' || S.id === 'topdown' || S.id === 'captain') { dropGlow.intensity = 1.2; dropGlow.position.set(0, 5, 2); }
  else if (S.id === 'rope' || S.id === 'walkers' || S.id === 'deck' || S.id === 'lifeboats') { dropGlow.intensity = 1.0; dropGlow.position.set(0, 6, 8); }
  else if (S.id === 'cutaway') { dropGlow.intensity = 1.5; dropGlow.position.set(-100, 8, 10); }
  else dropGlow.intensity = 0;
  // the trees sway (a slow breeze)
  for (let i = 0; i < bareTrees.length; i++) bareTrees[i].rotation.z = S.swayK * 0.02;
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a
  // still image. Dark blue-grey in the storm, pale at dusk, bright by day.
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    if (c.userData.lowCloud) {
      c.position.x = c.userData.baseX;
      c.visible = outdoor;
      c.material.opacity = S.light === 'stormDay' || S.light === 'stormTop' ? 0.7 : 0.5;
      c.material.color.set(S.light === 'stormDay' || S.light === 'stormTop' ? '#3a4048' : '#3a4660');
      continue;
    }
    if (c.userData.noDrift) {
      c.position.x = c.userData.baseX;
      c.visible = outdoor && S.light === 'dayClear';
      c.material.opacity = 0.75;
      c.material.color.set('#ffffff');
      continue;
    }
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    c.material.opacity = S.light === 'stormDay' || S.light === 'stormTop' || S.light === 'stormDark' ? 0.65 : S.light === 'dusk' ? 0.6 : S.light === 'nightSea' || S.light === 'nightStorm' ? 0.45 : 0.55;
    c.material.color.set(S.light === 'stormDay' || S.light === 'stormTop' || S.light === 'stormDark' ? '#4a5258' : S.light === 'dusk' ? '#8a6a7a' : S.light === 'nightSea' || S.light === 'nightStorm' ? '#2a3242' : S.light === 'dayClear' ? '#ffffff' : '#4a5878');
  }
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


