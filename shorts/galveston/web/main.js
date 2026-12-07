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


// ---------- Galveston world ----------
// Flat island city, Weather Bureau office, topo island, beach, stilt house,
// night sea, seawall. DECK = 2 is ground level everywhere.

// ---------- Galveston world ----------
// Flat island city, Weather Bureau office, topo island, beach, stilt house,
// night sea, seawall. DECK = 2 is ground level everywhere.

// ---------- Galveston world ----------
// Flat island city, Weather Bureau office, topo island, beach, stilt house,
// night sea, seawall. DECK = 2 is ground level everywhere.

// ---------- Galveston world ----------
// Flat island city, Weather Bureau office, topo island, beach, stilt house,
// night sea, seawall. DECK = 2 is ground level everywhere.

// ---------- Galveston world ----------
// Flat island city, Weather Bureau office, topo island, beach, stilt house,
// night sea, seawall. DECK = 2 is ground level everywhere.

// ---------- Galveston world ----------
// Flat island city, Weather Bureau office, topo island, beach, stilt house,
// night sea, seawall. DECK = 2 is ground level everywhere.

// ---------- Galveston world ----------
// Flat island city, Weather Bureau office, topo island, beach, stilt house,
// night sea, seawall. DECK = 2 is ground level everywhere.

// ---------- Galveston world ----------
// Flat island city, Weather Bureau office, topo island, beach, stilt house,
// night sea, seawall. DECK = 2 is ground level everywhere.

// ---------- Galveston world ----------
// Flat island city, Weather Bureau office, topo island, beach, stilt house,
// night sea, seawall. DECK = 2 is ground level everywhere.

// ---------- Galveston world ----------
// Flat island city, Weather Bureau office, topo island, beach, stilt house,
// night sea, seawall. DECK = 2 is ground level everywhere.

// ---------- The far ground (under every outdoor set, so no horizon void) ----------
const farGround = add(new THREE.PlaneGeometry(2000, 2000), farGroundMat, 0, 1.5, 0, scene, { cast: false });
farGround.rotation.x = -Math.PI / 2;

// ---------- helpers ----------
// a palm: trunk + drooping fronds. The sway group is returned so worldState
// can sway it in the wind (same contract as bareTree/leafyTree).
const makePalm = (x, z, h = 6, s = 1, parent = scene, baseY = DECK) => {
  const g = new THREE.Group(); g.position.set(x, baseY, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, h * 0.7, 7), trunkMat, 0, h * 0.35, 0, g);
  const sway = new THREE.Group(); sway.position.set(0, h * 0.68, 0); g.add(sway);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const fr = add(tbox(1.8 * s, 0.06, 0.5 * s, 1), leafMat, Math.cos(a) * 0.9 * s, 0.35 * s, Math.sin(a) * 0.9 * s, sway, { cast: false });
    fr.rotation.y = -a; fr.rotation.z = -0.45;
  }
  add(new THREE.SphereGeometry(0.28 * s, 8, 6), leafMat2, 0, 0.4 * s, 0, sway, { cast: false });
  bareTrees.push(sway); return g;
};
// rain: n streak planes in a box; worldState cycles their y so the rain falls.
const makeRain = (parent, cx, cz, w, d, y0, y1, n) => {
  const g = new THREE.Group(); parent.add(g); g.userData.streaks = [];
  const r = P.rng(11);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 2.2), rainMat()); // FIX ROUND (Galveston S6): bigger streaks (0.12x1.6 were hairlines at 10-17 m) + stronger rainMat opacity, so the rain reads in the street shot
    m.position.set(cx + (r() - 0.5) * w, y0 + r() * (y1 - y0), cz + (r() - 0.5) * d);
    m.rotation.z = 0.15; m.userData.ndSkip = true; m.userData.phase = r();
    m.renderOrder = 1; g.add(m); g.userData.streaks.push(m);
  }
  g.userData.y0 = y0; g.userData.y1 = y1; g.visible = false;
  return g;
};
// a storm swirl: a FLAT spiral plane (white/grey rotating bands, clearly
// distinct from the sand) + a few white puffs for volume.
// FIX ROUND (Galveston S4): the old crossed dark ashCloud planes sat nearly
// edge-on to the ~50 deg down camera and read as a dirt smudge on the sand.
// The spiral plane is horizontal, so the top-down camera sees the spiral;
// the group still rotates (swirlRot) and drifts (swirlX) in worldState.
const makeSwirl = (parent, cx, cz, cy) => {
  const g = new THREE.Group(); g.position.set(cx, cy, cz); parent.add(g);
  const spiral = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), spiralMat); // ROUND 2: 12 m (was 14) — the spiral covered the island's whole west half and washed out two houses
  spiral.rotation.x = -Math.PI / 2; spiral.userData.ndSkip = true; spiral.renderOrder = 1; g.add(spiral);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4, rr = 3.5 + (i % 2) * 1.5;
    const puff = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), paleSmokeMat());
    puff.rotation.x = -Math.PI / 2; puff.rotation.z = a; puff.position.set(Math.cos(a) * rr, 0.4 + (i % 2) * 0.5, Math.sin(a) * rr);
    puff.userData.ndSkip = true; puff.renderOrder = 1; g.add(puff);
  }
  return g;
};
// a low cloud billboard (fxCloud canvas) as a child of a set group, so it
// hides with the set — for dressing the sky over the beach / street / seawall.
const makeCloud = (parent, x, y, z, s, seed = 3, tint = '#ffffff') => {
  const c = document.createElement('canvas'); c.width = 600; c.height = 400;
  const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
  pen.g.translate(300, 200); pen.g.scale(1.1, 1.0); pen.g.translate(-300, -200); T.fxCloud(pen, seed); // ROUND 2: scale 1.1 (was 1.4) — the 1.4x expansion cut puffs at the canvas edge, leaving a hard rectangular edge on the sky
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.9, fog: false, depthWrite: false, color: tint })); // tint: storm-grey over the street/beach so the clouds are not a white wash on a dark sky
  m.position.set(x, y, z); m.scale.setScalar(s); m.userData.ndSkip = true; m.renderOrder = -1; parent.add(m); return m;
};

// ---------- The island city (shots 1, 6) ----------
// Flat 1900 Galveston: low clapboard houses along a street, a church + spire,
// palms, the Gulf along the north edge. Sand ground, not cobbles.
const cityGroup = new THREE.Group(); scene.add(cityGroup);
{
  const Cg = cityGroup;
  add(new THREE.PlaneGeometry(90, 50), sandMat, 0, DECK, -10, Cg, { cast: false }).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(90, 8), streetDirtMat, 0, DECK + 0.01, 0, Cg, { cast: false }).rotation.x = -Math.PI / 2;
  // north row (fronts face +z, toward the street)
  const northRow = [[-36, 5, 2.8], [-27, 4.5, 2.6], [-18, 5, 3], [-9, 4.5, 2.8], [0, 5, 3.2], [9, 4.5, 2.6], [18, 5, 3], [27, 4.5, 2.8], [36, 5, 3]];
  northRow.forEach(([hx, hw, hh], i) => {
    makeHouse(Cg, hx, -10, hw, 4, hh, i % 2 ? plaster2Mat : plasterMat, (i % 3 - 1) * 0.1);
  });
  // south row (fronts face -z)
  const southRow = [[-32, 5, 2.8], [-22, 4.5, 2.6], [-12, 5, 3], [-2, 4.5, 2.8], [8, 5, 3], [18, 4.5, 2.6], [28, 5, 3], [38, 4.5, 2.8]];
  southRow.forEach(([hx, hw, hh], i) => {
    makeHouse(Cg, hx, 10, hw, 4, hh, i % 2 ? plasterMat : plaster2Mat, Math.PI + (i % 3 - 1) * 0.1);
  });
  // a church with a spire, behind the north row
  add(tbox(6, 3.5, 9, 2), churchMat, -24, DECK + 1.75, -20, Cg);
  gableRoof(6, 1.6, 9.3, churchRoofMat, -24, DECK + 3.5, -20, Cg, churchMat);
  add(tbox(3, 7, 3, 2), churchMat, -24, DECK + 3.5, -16.5, Cg);
  add(new THREE.ConeGeometry(2, 4.5, 4), spireMat, -24, DECK + 9.2, -16.5, Cg);
  for (const wz of [-15.9, -24.1]) add(tbox(0.06, 1.4, 0.8, 1), windowDarkMat, -22.4, DECK + 2.5, wz + 4, Cg, { cast: false });
  // palms along the street
  makePalm(-30, 5, 6, 1, Cg);
  makePalm(15, -14, 7, 1.1, Cg);
  makePalm(30, 6, 6, 1, Cg);
  makePalm(-5, 12, 6.5, 1, Cg);
  // street props: barrels, crates, a handcart, a horse trough
  for (const [bx, bz] of [[-18, 3], [12, -3.5], [24, 2.5], [-26, -3]]) {
    add(new THREE.CylinderGeometry(0.35, 0.38, 0.8, 12), woodMat, bx, DECK + 0.4, bz, Cg);
    add(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 12), ironMat, bx, DECK + 0.62, bz, Cg, { cast: false });
  }
  for (const [cx, cz] of [[-10, 4], [16, -4], [-2, 5]]) {
    add(tbox(0.8, 0.8, 0.8, 1), woodMat, cx, DECK + 0.4, cz, Cg);
    add(tbox(0.7, 0.7, 0.7, 1), woodMat, cx + 0.1, DECK + 0.35, cz + 0.9, Cg);
  }
  const cart = new THREE.Group(); cart.position.set(8, DECK, 5); cart.rotation.y = 0.4; Cg.add(cart);
  add(tbox(1.6, 0.12, 0.9, 1), woodMat, 0, 0.55, 0, cart, { cast: false });
  for (const s of [-1, 1]) {
    const wh = add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 12), darkWoodMat, s * 0.5, 0.4, 0, cart, { cast: false });
    wh.rotation.x = Math.PI / 2;
  }
  add(tbox(2.2, 0.5, 0.8, 1), darkWoodMat, 20, DECK + 0.25, 5, Cg);
  // the Gulf along the north edge (z -60..-35) + a foam strip at the shore
  add(new THREE.PlaneGeometry(120, 25), seaMat, 0, DECK - 0.05, -47.5, Cg, { cast: false }).rotation.x = -Math.PI / 2;
  const cityFoam = add(new THREE.PlaneGeometry(120, 1.2), foamMat, 0, DECK + 0.02, -35, Cg, { cast: false });
  cityFoam.rotation.x = -Math.PI / 2; cityFoam.userData.ndSkip = true;
  // wave crests out on the Gulf
  const cityWaves = [];
  for (const [wx, wz, ws] of [[-20, -42, 6], [5, -48, 8], [25, -40, 5]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(ws, ws * 0.5), waveCrestMat());
    w.rotation.x = -Math.PI / 2; // FLAT on the water
    w.position.set(wx, DECK + 0.1, wz); w.userData.ndSkip = true; w.userData.baseY = DECK + 0.1; w.userData.baseX = wx;
    w.renderOrder = 1; Cg.add(w); cityWaves.push(w);
  }
  cityGroup.userData.waves = cityWaves;
  cityGroup.userData.foam = cityFoam;
}
// the thin sheet of water on the street (shot 6 only) + wave crests at the
// street's north end, where the sea comes in
const streetWater = add(new THREE.PlaneGeometry(90, 28), streetWaterMat, 0, DECK + 0.12, -2, cityGroup, { cast: false });
streetWater.rotation.x = -Math.PI / 2; streetWater.userData.ndSkip = true; streetWater.visible = false;
// FIX ROUND (Galveston S6): a foam edge where the sea meets the street's north
// end, so the water reads as water coming in, not a flat grey floor.
const streetFoamEdge = add(new THREE.PlaneGeometry(20, 1.0), foamMat, 0, DECK + 0.2, -14, cityGroup, { cast: false });
streetFoamEdge.rotation.x = -Math.PI / 2; streetFoamEdge.userData.ndSkip = true; streetFoamEdge.visible = false;
cityGroup.userData.streetFoam = streetFoamEdge;
// ROUND 2: a pale foam sheen over the whole street-water sheet, so the water
// reads as water (sheen + reflections) instead of a flat grey floor; the
// ripple rings alone were not enough. Plus two mid-ground crests.
const streetSheen = add(new THREE.PlaneGeometry(90, 28), foamBlobMat(), 0, DECK + 0.16, -2, cityGroup, { cast: false });
streetSheen.rotation.x = -Math.PI / 2; streetSheen.userData.ndSkip = true; streetSheen.visible = false; streetSheen.material.opacity = 0.25; streetSheen.renderOrder = 1; // ROUND 3: opacity 0.16 -> 0.25 — the sheen was too subtle, the foreground water still read as flat grey
cityGroup.userData.streetSheen = streetSheen;
// ROUND 4: foreground foam patches — the single stretched foamBlob sheen is too sparse/faint to read as water in the lower frame (the bottom ~45% was flat grey). Five small foamBlob planes scattered across the foreground street water (z -2..6), driven with the sheen.
const streetFoam = [];
for (const [fx, fz, fw] of [[-5, 2, 9], [0, 4, 11], [4, 1, 8], [-2, -4, 10], [6, -2, 7]]) {
  const fp = add(new THREE.PlaneGeometry(fw, fw * 0.45), foamBlobMat(), fx, DECK + 0.18, fz, cityGroup, { cast: false });
  fp.rotation.x = -Math.PI / 2; fp.userData.ndSkip = true; fp.visible = false; fp.material.opacity = 0.35; fp.renderOrder = 1;
  streetFoam.push(fp);
}
cityGroup.userData.streetFoam = streetFoam;
const streetWaveCrests = [];
for (const [wx, wz, ws] of [[-3, -14, 5], [4, -16, 6], [-4, -6, 4], [5, -2, 5]]) { // the last two are mid-ground crests (ROUND 2) — the north-end ones alone left the foreground water flat
  const w = new THREE.Mesh(new THREE.PlaneGeometry(ws, ws * 0.5), waveCrestMat());
  w.rotation.x = -Math.PI / 2; // FLAT on the water
  w.position.set(wx, DECK + 0.25, wz); w.userData.ndSkip = true; w.userData.baseY = DECK + 0.25; w.userData.baseX = wx;
  w.renderOrder = 1; cityGroup.add(w); streetWaveCrests.push(w);
}
cityGroup.userData.streetWater = streetWater;
cityGroup.userData.streetWaves = streetWaveCrests;
// ripple rings at the walkers' feet (driven in worldState from streetWalkZ)
const streetRipples = [];
for (let i = 0; i < 4; i++) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.5, 24), rippleMat());
  ring.rotation.x = -Math.PI / 2; ring.position.set(0, DECK + 0.2, 0); ring.userData.ndSkip = true; ring.renderOrder = 1;
  ring.visible = false; cityGroup.add(ring); streetRipples.push(ring);
}
cityGroup.userData.streetRipples = streetRipples;
// low clouds over the street so the sky is not empty grey (children of the
// group, so they hide with it; +z-facing, visible from the street camera)
makeCloud(cityGroup, -12, 17, -30, 20, 7, '#8a949c');
makeCloud(cityGroup, 8, 18, -34, 24, 8, '#8a949c');
makeCloud(cityGroup, 0, 16, -28, 18, 9, '#8a949c'); // ROUND 2: further north (z -28..-34, was -10..-22) + storm-grey tint — the low white clouds sat over the camera and read as a white wash
const cityRain = makeRain(cityGroup, 0, -5, 50, 30, 2.5, 9, 50);

// ---------- The Weather Bureau office (shots 2, 3) ----------
// Interior set at x 60-76, z -8..4, floor y 2, ceiling y 5.4. The north wall has
// a window opening (x 66-70, y 2.6-4.4) with the sea + rain outside it. Open on
// the south side (the camera sits in the opening, as in the Halifax office).
const officeGroup = new THREE.Group(); scene.add(officeGroup);
{
  const Og = officeGroup;
  add(tbox(16, 0.2, 12, 2), timberMat, 68, 1.95, -2, Og, { cast: false }); // floor x 60-76, z -8..4
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 60, 3.7, -2, Og); // west wall
  add(tbox(0.2, 3.4, 12, 2), interiorWallMat, 76, 3.7, -2, Og); // east wall
  add(tbox(16, 0.2, 12, 2), interiorWallMat, 68, 5.3, -2, Og, { cast: false }); // ceiling
  for (const bz of [-6, -2, 2]) add(tbox(16, 0.25, 0.3, 1), timberMat, 68, 5.15, bz, Og, { cast: false }); // ceiling beams
  // north wall with a window opening (x 66-70, y 2.6-4.4)
  add(tbox(6, 3.4, 0.2, 2), interiorWallMat, 63, 3.7, -8, Og); // west segment (x 60-66)
  add(tbox(6, 3.4, 0.2, 2), interiorWallMat, 73, 3.7, -8, Og); // east segment (x 70-76)
  add(tbox(4, 0.9, 0.2, 2), interiorWallMat, 68, 4.85, -8, Og); // lintel above the window
  add(tbox(4, 0.6, 0.2, 2), interiorWallMat, 68, 2.3, -8, Og); // sill below the window
  add(tbox(4.2, 0.12, 0.3, 1), timberMat, 68, 2.62, -8, Og, { cast: false }); // window sill board
  // window frame cross + curtains either side
  add(tbox(0.08, 1.8, 0.06, 1), timberMat, 68, 3.5, -7.95, Og, { cast: false });
  add(tbox(4, 0.08, 0.06, 1), timberMat, 68, 3.5, -7.95, Og, { cast: false });
  for (const cx of [65.6, 70.4]) {
    add(tbox(0.6, 2.4, 0.15, 1), curtainMat, cx, 3.6, -7.85, Og, { cast: false });
    add(tbox(0.8, 0.18, 0.18, 1), goldMat, cx, 4.9, -7.85, Og, { cast: false });
  }
  // the sea beyond the window: a PAINTED storm sea view (sky + sea + horizon
  // + a stilt-house silhouette + a palm) on a plane behind the window.
  // FIX ROUND (Galveston S2): the old flat green backdrop + foam strip + two
  // crest planes read as a flat green wall with a white bar and blue smears —
  // the foam strip (y 2.45, z -13.8) was the unexplained white bar, and the
  // crest planes were the blue smears. All deleted; the painted view is UNLIT
  // (seaViewMat) so it reads as a bright exterior. The plane is 8x4 at y 2..6;
  // the window shows its middle band (canvas y 205..435, x 256..768), where
  // the horizon + house sit (see paint.js seaView).
  const seaBack = add(new THREE.PlaneGeometry(8, 4), seaViewMat, 68, 4, -14, Og, { cast: false });
  seaBack.userData.ndSkip = true;
  add(new THREE.PlaneGeometry(20, 8), seaMat, 68, 2.0, -12, Og, { cast: false }).rotation.x = -Math.PI / 2;
  // the desk (south of Cline, between him and the camera) with papers, inkwell, lamp
  // FIX ROUND (Galveston S3): moved 0.4 m closer to Cline (z -2.4 -> -2.8) so
  // his writing hand (card z -3.2) rests on the paper at the desk's far edge.
  add(tbox(2.4, 0.12, 1.2, 1), tableMat, 69.5, 2.65, -2.8, Og, { cast: false });
  for (const [lx, lz] of [[68.5, -3.3], [70.5, -3.3], [68.5, -2.3], [70.5, -2.3]]) add(tbox(0.1, 0.65, 0.1, 1), darkWoodMat, lx, 2.3, lz, Og, { cast: false });
  for (const [px, pz, pr] of [[69.0, -2.5, 0.2], [70.0, -2.2, -0.3], [69.9, -2.9, 0.1]]) { // the third paper sits under Cline's pen hand
    const paper = add(new THREE.PlaneGeometry(0.5, 0.35), whiteMat, px, 2.72, pz, Og, { cast: false });
    paper.rotation.x = -Math.PI / 2; paper.rotation.z = pr;
  }
  add(new THREE.CylinderGeometry(0.06, 0.08, 0.12, 8), ironMat, 70.3, 2.78, -2.6, Og, { cast: false }); // inkwell
  add(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8), goldMat, 68.8, 2.85, -2.6, Og, { cast: false }); // desk lamp stem
  const lampGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), lampGlowMat);
  lampGlow.position.set(68.8, 3.1, -2.6); lampGlow.userData.ndSkip = true; lampGlow.renderOrder = 1; Og.add(lampGlow);
  officeGroup.userData.lampGlow = lampGlow;
  // a chair behind the desk (Cline sits on it in shot 3 — the card is sunk 0.5)
  add(tbox(0.9, 0.1, 0.9, 1), chairMat, 69.5, 2.5, -3.6, Og, { cast: false });
  // FIX ROUND (Galveston S3): the solid chair back was a big flat brown slab
  // behind Cline — replaced with a slatted back (top + bottom rail, 3 slats).
  add(tbox(0.6, 0.12, 0.08, 1), darkWoodMat, 69.5, 3.5, -4.0, Og, { cast: false }); // top rail
  add(tbox(0.6, 0.12, 0.08, 1), darkWoodMat, 69.5, 2.6, -4.0, Og, { cast: false }); // bottom rail
  for (const sx of [69.3, 69.5, 69.7]) add(tbox(0.08, 0.85, 0.06, 1), darkWoodMat, sx, 3.05, -4.0, Og, { cast: false }); // slats
  for (const [lx, lz] of [[69.1, -3.3], [69.9, -3.3], [69.1, -3.9], [69.9, -3.9]]) add(tbox(0.08, 0.5, 0.08, 1), darkWoodMat, lx, 2.25, lz, Og, { cast: false });
  // the barometer + the weather map on the NORTH wall, flanking the window
  // FIX ROUND (Galveston S3): they sat on the west/east walls, ~55 deg off the
  // desk camera's look axis — absent from the shot. Now facing +z on the
  // north wall (barometer west of the window, map east), inside the fov 56 frame.
  // ROUND 3: enlarged (barometer 0.9 -> 1.3 m, map 1.2 -> 1.8 m) + barometer
  // moved inward (x 65.6 -> 66.2) — at 13 m they were small and at the frame
  // edges; the board moved right (x 66.8 -> 67.3) so "ISAAC" is not cut.
  const baro = add(new THREE.PlaneGeometry(1.3, 1.3), barometerMat, 66.2, 3.8, -7.9, Og, { cast: false });
  baro.userData.ndSkip = true;
  add(tbox(1.4, 1.4, 0.06, 1), darkWoodMat, 66.2, 3.8, -7.95, Og, { cast: false }); // barometer frame backing
  const wmap = add(new THREE.PlaneGeometry(1.8, 1.35), mapMat, 70.4, 3.8, -7.9, Og, { cast: false });
  wmap.userData.ndSkip = true;
  add(tbox(1.9, 1.45, 0.06, 1), darkWoodMat, 70.4, 3.8, -7.95, Og, { cast: false }); // map frame backing
  // a telegraph key on a side table + a coat rack + a filing cabinet
  add(tbox(1.2, 0.1, 0.8, 1), tableMat, 62, 2.6, -6, Og, { cast: false });
  for (const [lx, lz] of [[61.5, -6.3], [62.5, -6.3], [61.5, -5.7], [62.5, -5.7]]) add(tbox(0.08, 0.6, 0.08, 1), darkWoodMat, lx, 2.3, lz, Og, { cast: false });
  add(tbox(0.3, 0.12, 0.2, 1), ironMat, 62, 2.72, -6, Og, { cast: false }); // telegraph base
  add(tbox(0.06, 0.18, 0.06, 1), brassMat, 62, 2.82, -6, Og, { cast: false }); // telegraph key
  add(new THREE.CylinderGeometry(0.06, 0.08, 1.8, 8), darkWoodMat, 61, 2.9, 2, Og, { cast: false }); // coat rack pole
  for (const a of [0, 1.2, 2.4]) {
    const hook = add(tbox(0.3, 0.05, 0.05, 1), brassMat, 61 + Math.cos(a) * 0.15, 3.7, 2 + Math.sin(a) * 0.15, Og, { cast: false });
    hook.rotation.y = -a;
  }
  add(tbox(1.0, 1.6, 0.6, 1), ironMat, 74.5, 2.8, 2.5, Og); // filing cabinet
  for (let i = 0; i < 3; i++) add(tbox(0.9, 0.04, 0.04, 1), brassMat, 74.5, 2.4 + i * 0.45, 2.82, Og, { cast: false });
  // a rug under the desk + a bookshelf on the west wall
  // FIX ROUND (Galveston S3): the rug is now the patterned rug (rugTexMat),
  // and the floor band in front of the desk is dressed — scattered papers, a
  // wastebasket with crumpled paper, a stack of books — so it is not empty red.
  add(new THREE.PlaneGeometry(3.5, 2.5), rugTexMat, 68, 2.06, -4.5, Og, { cast: false }).rotation.x = -Math.PI / 2; // smaller, under Cline
  for (const [px, pz, pr] of [[68.3, -0.5, 0.4], [69.5, 0.2, -0.7], [70.2, -1.0, 1.1], [68.8, 0.6, 0.2]]) { // ROUND 2: papers moved to z -1..0.6, centred on the camera axis (x 68.3-70.2) — the old spots sat at the frame's corners, out of frame
    const fp = add(new THREE.PlaneGeometry(0.5, 0.35), whiteMat, px, 2.03, pz, Og, { cast: false });
    fp.rotation.x = -Math.PI / 2; fp.rotation.z = pr;
  }
  add(new THREE.CylinderGeometry(0.28, 0.22, 0.5, 10), ironMat, 71.0, 2.28, 0.5, Og, { cast: false }); // wastebasket (ROUND 2: x 71.4 -> 71.0, z -0.8 -> 0.5 — in the floor band, in frame)
  add(new THREE.SphereGeometry(0.09, 6, 5), whiteMat, 71.0, 2.56, 0.5, Og, { cast: false }); // crumpled paper in it
  add(new THREE.SphereGeometry(0.08, 6, 5), whiteMat, 69.0, 2.06, 0.6, Og, { cast: false }); // a dropped ball of paper
  for (let i = 0; i < 3; i++) add(tbox(0.45, 0.07, 0.32, 1), toon({ color: ['#7a2a2a', '#2a4a6a', '#4a6a2a'][i] }), 68.0, 2.06 + i * 0.075, 0.8, Og, { cast: false }); // a stack of books on the floor (ROUND 2: x 67.7 -> 68.0, z 0.6 -> 0.8 — in the floor band)
  add(tbox(0.4, 2.2, 2.4, 1), darkWoodMat, 60.3, 3.1, 0.5, Og);
  for (let s = 0; s < 3; s++) for (let b = 0; b < 6; b++) {
    add(tbox(0.25, 0.35, 0.18, 1), toon({ color: ['#7a2a2a', '#2a4a6a', '#4a6a2a', '#8a6a2a'][b % 4] }), 60.35, 2.5 + s * 0.55, -0.4 + b * 0.36, Og, { cast: false });
  }
  // a dirt ground plane outside the open south side
  add(new THREE.PlaneGeometry(20, 14), streetDirtMat, 68, 2.0, 11, Og, { cast: false }).rotation.x = -Math.PI / 2;
}
const officeRain = makeRain(officeGroup, 68, -11, 10, 4, 2.5, 5.5, 24);

// ---------- The topo island (shot 4) ----------
// Sand island in dark sea, seen from a steep high angle; the storm swirl
// drifts toward it and bounces off. Tiny houses dot the island.
const topoGroup = new THREE.Group(); scene.add(topoGroup);
{
  const Tg = topoGroup;
  add(new THREE.PlaneGeometry(100, 60), seaMat, -70, DECK - 0.05, -50, Tg, { cast: false }).rotation.x = -Math.PI / 2;
  const island = add(new THREE.CylinderGeometry(1, 1, 0.6, 24), sandMat, -70, 1.7, -52, Tg, { cast: false });
  island.scale.set(20, 1, 13); // FLAT top (y 2.0) so the tiny houses sit on it
  // tiny houses on the island — FIXED spots, not random: 4 north + 4 south of
  // the road, all inside the S4 frame (x -76..-63, z -57..-47 at the island's
  // distance; the old random spread put one house cut at the right edge and
  // left the south half bare sand).
  for (const [hx, hz] of [[-75, -55.5], [-71, -55], [-67, -55.5], [-64, -55], [-75, -48.5], [-71, -48], [-67, -48.5], [-64, -48]]) {
    add(tbox(1.4, 0.9, 1.2, 1), (hx + hz) % 2 ? plasterMat : plaster2Mat, hx, DECK + 0.45, hz, Tg, { cast: false });
    gableRoof(1.5, 0.5, 1.3, roofMat, hx, DECK + 0.9, hz, Tg, plasterMat);
  }
  // a dirt road along the island (east-west) + a cross road (north-south)
  // (flat soil, not the dirt texture — its 6x30 repeat squashes into stripes)
  add(new THREE.PlaneGeometry(24, 1.6), soilMat, -70, DECK + 0.03, -52, Tg, { cast: false }).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(1.6, 12), soilMat, -70, DECK + 0.03, -52, Tg, { cast: false }).rotation.x = -Math.PI / 2;
  // three palms on the island's south half
  makePalm(-76, -48, 4, 0.8, Tg);
  makePalm(-65, -49, 4.5, 0.9, Tg);
  makePalm(-70, -47, 4, 0.8, Tg);
  // a foam ring where the sea meets the island
  const ring = add(new THREE.RingGeometry(0.97, 1.0, 48), foamMat, -70, DECK + 0.02, -52, Tg, { cast: false });
  ring.rotation.x = -Math.PI / 2; ring.scale.set(20, 13, 1); ring.userData.ndSkip = true; // flat ring: the scaled torus tube was 1.2 m wide
  topoGroup.userData.ring = ring;
}
const swirlGroup = makeSwirl(topoGroup, -95, -52, 6); // lower, over the island
swirlGroup.visible = false;

// ---------- The beach (shot 5) ----------
// Sand strip along x, sea to the north, the horse cart tracking east.
const beachGroup = new THREE.Group(); scene.add(beachGroup);
let horseGroup, cartGroup;
const horseLegs = [], cartWheels = [];
{
  const Bg = beachGroup;
  add(new THREE.PlaneGeometry(70, 30), sandMat, 90, DECK, 25, Bg, { cast: false }).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(70, 14), seaMat, 90, DECK - 0.05, 5, Bg, { cast: false }).rotation.x = -Math.PI / 2;
  const beachFoam = add(new THREE.PlaneGeometry(70, 1.2), foamMat, 90, DECK + 0.02, 12, Bg, { cast: false });
  beachFoam.rotation.x = -Math.PI / 2; beachFoam.userData.ndSkip = true;
  beachGroup.userData.foam = beachFoam;
  const beachWaves = [];
  for (const [wx, wz, ws] of [[70, 10, 4], [90, 9, 5], [110, 10, 4]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(ws, ws * 0.5), waveCrestMat());
    w.rotation.x = -Math.PI / 2; // FLAT on the water, near the foam strip
    w.position.set(wx, DECK + 0.1, wz); w.userData.ndSkip = true; w.userData.baseY = DECK + 0.1; w.userData.baseX = wx;
    w.renderOrder = 1; Bg.add(w); beachWaves.push(w);
  }
  beachGroup.userData.waves = beachWaves;
  // dune grass tufts + driftwood dressing the sand
  for (const [tx, tz] of [[62, 32], [70, 36], [84, 33], [100, 35], [116, 31], [66, 18], [118, 17], [76, 31], [92, 32], [108, 31], [80, 18], [96, 17]]) {
    const tuft = add(new THREE.ConeGeometry(0.65, 1.5, 6), leafMat, tx, DECK + 0.75, tz, Bg, { cast: false }); // ROUND 4: bigger again (0.5/1.2 -> 0.65/1.5) — the tufts were still invisible at 12 m
    tuft.rotation.z = (tx % 3 - 1) * 0.15;
  }
  for (const [dx, dz, dr] of [[84, 30, 0.5], [96, 31, 1.2], [104, 30, 0.9], [78, 32, 0.2], [90, 30, 1.5], [100, 32, 0.7], [80, 29, 0.3], [110, 29, 1.0]]) { // ROUND 4: two more planks at z 29 (in the lower frame) — the lower sand was still bare
    const d = add(tbox(2.2, 0.26, 0.26, 1), darkWoodMat, dx, DECK + 0.14, dz, Bg, { cast: false }); // ROUND 3: longer (1.6 -> 2.2 m) — the driftwood was invisible at 12 m
    d.rotation.y = dr;
  }
  // FIX ROUND (Galveston S5): low dunes along the inland edge (z 33-35) so the
  // lower frame is sand with shape, not empty flat sand; gulls + low clouds
  // so the upper frame is not empty sky. The dunes are <= 0.6 m tall and sit
  // between the camera (z 38) and the rig (z 24) — a low ridge, never blocking it.
  for (const [dx, dz, dw, dh] of [[78, 30, 7, 0.45], [88, 30.5, 8, 0.5], [98, 30, 7, 0.45], [108, 30.5, 7, 0.5]]) { // ROUND 4: taller (0.3-0.35 -> 0.45-0.5 m) + wider (5-6 -> 7-8 m) — the ridge was too subtle, a thin line; it must read as a dune ridge, not a scratch
    const dune = add(new THREE.SphereGeometry(1, 12, 8), sandMat, dx, DECK - 0.1, dz, Bg, { cast: false }); // ROUND 3: sandMat (was sandWetMat, dark) — the dunes must blend with the sand, not read as dark mounds
    dune.scale.set(dw / 2, dh, 1.6);
  }
  for (const [gx, gy, gz, gs] of [[82, 6.5, 20, 1.2], [92, 7, 18, 1.4], [100, 6.5, 22, 1.1], [88, 7.5, 16, 1.3]]) { // ROUND 2: gulls lowered (y 9-12 -> 6.5-7.5) and brought over the beach (z 16-22) — the old ones sat above the frame top
    const gull = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), gullMat());
    gull.position.set(gx, gy, gz); gull.scale.setScalar(gs); gull.userData.ndSkip = true; Bg.add(gull);
  }
  makeCloud(Bg, 75, 14, -15, 20, 4, '#9aa4ac'); // low clouds over the beach (children of the group, so they hide with it)
  makeCloud(Bg, 95, 15, -20, 24, 5, '#9aa4ac');
  makeCloud(Bg, 110, 14, -10, 18, 6, '#9aa4ac'); // ROUND 3: moved far north (z -15..-20, was 8-12) + higher (y 14-15) — the 26 m clouds at 28 m read as one giant grey blob filling the top; now distant clouds over the sea
  // ---- the horse (built facing +x) ----
  // FIX ROUND (Galveston S5): the horse read as a brown box with legs — longer
  // body, a longer angled neck, a bigger head with a muzzle, a saddle blanket,
  // a collar, and harness traces from the chest to the cart shafts.
  horseGroup = new THREE.Group(); Bg.add(horseGroup);
  add(tbox(1.9, 0.8, 0.65, 1), horseMat, 0, 1.35, 0, horseGroup); // body, longer
  const neck = add(tbox(0.55, 1.1, 0.45, 1), horseMat, 0.95, 1.85, 0, horseGroup);
  neck.rotation.z = -0.55; // longer, more angled neck
  add(tbox(0.7, 0.4, 0.35, 1), horseMat, 1.35, 2.3, 0, horseGroup); // head, bigger
  add(tbox(0.35, 0.28, 0.3, 1), horseDarkMat, 1.65, 2.2, 0, horseGroup, { cast: false }); // muzzle
  for (const s of [-1, 1]) add(tbox(0.08, 0.3, 0.08, 1), horseMat, 1.3 + s * 0.08, 2.55, 0, horseGroup, { cast: false }); // ears
  add(tbox(0.18, 0.9, 0.45, 1), horseDarkMat, 0.75, 1.95, 0, horseGroup, { cast: false }); // mane
  const tail = add(tbox(0.12, 0.9, 0.18, 1), horseDarkMat, -1.0, 1.1, 0, horseGroup, { cast: false });
  tail.rotation.z = 0.35;
  add(tbox(0.9, 0.08, 0.75, 1), redMat, -0.1, 1.8, 0, horseGroup, { cast: false }); // saddle blanket
  add(tbox(0.1, 0.6, 0.7, 1), horseDarkMat, 0.95, 1.5, 0, horseGroup, { cast: false }); // collar at the chest
  // harness traces: diagonal struts from the collar down to the cart shafts
  for (const s of [-1, 1]) {
    const tr = add(tbox(0.7, 0.05, 0.05, 1), horseDarkMat, 0.72, 1.2, s * 0.3, horseGroup, { cast: false });
    tr.rotation.z = 0.8; // from the collar (0.95, 1.45) down to the shafts (0.5, 0.95)
  }
  // four legs: pivot groups at the shoulder/hip so worldState can trot them
  for (const [lx, lz] of [[0.6, 0.22], [0.6, -0.22], [-0.6, 0.22], [-0.6, -0.22]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 1.05, lz); horseGroup.add(leg);
    add(tbox(0.14, 1.0, 0.14, 1), horseMat, 0, -0.5, 0, leg, { cast: false });
    add(tbox(0.16, 0.12, 0.16, 1), horseDarkMat, 0, -1.0, 0, leg, { cast: false }); // hoof
    horseLegs.push(leg);
  }
  // harness straps
  add(tbox(0.06, 0.5, 0.62, 1), horseDarkMat, 0.3, 1.45, 0, horseGroup, { cast: false });
  add(tbox(0.06, 0.5, 0.62, 1), horseDarkMat, -0.3, 1.45, 0, horseGroup, { cast: false });
  // ---- the cart (bed + bench + two big wheels + shafts + lantern) ----
  cartGroup = new THREE.Group(); Bg.add(cartGroup);
  add(tbox(1.8, 0.15, 1.0, 1), woodMat, 0, 0.85, 0, cartGroup, { cast: false }); // bed
  add(tbox(0.9, 0.45, 0.9, 1), darkWoodMat, -0.3, 1.1, 0, cartGroup, { cast: false }); // bench (Cline sits on it)
  add(tbox(1.8, 0.3, 0.06, 1), woodMat, 0, 1.0, 0.5, cartGroup, { cast: false }); // side rail
  add(tbox(1.8, 0.3, 0.06, 1), woodMat, 0, 1.0, -0.5, cartGroup, { cast: false });
  for (const s of [-1, 1]) {
    const wheel = new THREE.Group(); wheel.position.set(-0.3, 0.55, s * 0.55); cartGroup.add(wheel);
    const wm = add(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 14), darkWoodMat, 0, 0, 0, wheel, { cast: false });
    wm.rotation.x = Math.PI / 2;
    const hub = add(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 8), ironMat, 0, 0, 0, wheel, { cast: false });
    hub.rotation.x = Math.PI / 2;
    cartWheels.push(wheel);
  }
  for (const s of [-1, 1]) add(tbox(1.6, 0.08, 0.08, 1), woodMat, 1.6, 0.95, s * 0.3, cartGroup, { cast: false }); // shafts to the horse
  add(tbox(0.18, 0.3, 0.18, 1), ironMat, -0.8, 1.35, 0.45, cartGroup, { cast: false }); // lantern
  const cartGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), lampGlowMat);
  cartGlow.position.set(-0.8, 1.35, 0.45); cartGlow.userData.ndSkip = true; cartGlow.renderOrder = 1; cartGroup.add(cartGlow);
}

// ---------- The stilt house (shots 7, 8, 9) ----------
// Cline's house at 25th & Q: a clapboard house on 3 m stilts, platform at
// local y 3.0 (world y 5.0). The body is split into subgroups so shot 9 can
// tilt and break it apart (collapseK). The south wall is hidden in shot 8 so
// the camera can look into the room. Group origin: (-70, DECK, 20).
const stiltHouseGroup = new THREE.Group(); stiltHouseGroup.position.set(-70, DECK, 20); scene.add(stiltHouseGroup);
let waterLineNew, waterLineOld, floodPlane, lampSwing, baseWater;
const debrisPlanks = [];
{
  const Hg = stiltHouseGroup;
  // floor subgroup: stilts + platform + stairs + porch rail (stays grounded longest)
  const floorSub = new THREE.Group(); Hg.add(floorSub);
  for (const [sx, sz] of [[-2.7, -2.2], [0, -2.2], [2.7, -2.2], [-2.7, 2.2], [0, 2.2], [2.7, 2.2]]) {
    add(tbox(0.25, 3, 0.25, 1), pierMat, sx, 1.5, sz, floorSub);
  }
  // FIX ROUND (Galveston S7): foam rings where the water laps at each stilt
  // base (children of floorSub, so they follow the stilts in the collapse).
  const stiltRings = [];
  for (const [sx, sz] of [[-2.7, -2.2], [0, -2.2], [2.7, -2.2], [-2.7, 2.2], [0, 2.2], [2.7, 2.2]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.48, 24), rippleMat()); // a flat pale ring — the foam-blob texture would sample its centre (the ring's hole)
    ring.rotation.x = -Math.PI / 2; ring.position.set(sx, 0.42, sz); ring.userData.ndSkip = true; ring.renderOrder = 1;
    ring.visible = false; floorSub.add(ring); stiltRings.push(ring);
  }
  stiltHouseGroup.userData.stiltRings = stiltRings;
  add(tbox(6, 0.3, 5, 1), plankMat, 0, 3.15, 0, floorSub); // platform
  // stairs down the south side
  for (let i = 0; i < 5; i++) {
    add(tbox(1.2, 0.25, 0.4, 1), darkWoodMat, 0, 2.9 - i * 0.55, 2.7 + i * 0.45, floorSub, { cast: false });
  }
  // porch rail around the platform (gap at the stairs)
  for (const [rx, rz, rw, rd] of [[-2.9, 0, 0.08, 5], [2.9, 0, 0.08, 5], [0, -2.4, 6, 0.08]]) {
    add(tbox(rw, 0.08, rd, 1), darkWoodMat, rx, 3.9, rz, floorSub, { cast: false });
    for (let p = -2; p <= 2; p++) add(tbox(0.06, 0.6, 0.06, 1), darkWoodMat, rw > 1 ? p * 1.2 : rx, 3.6, rd > 1 ? p * 1.0 : rz, floorSub, { cast: false });
  }
  // wall subgroups (each a Group at the house origin, children at local spots)
  const wallNSub = new THREE.Group(); Hg.add(wallNSub);
  const wallSSub = new THREE.Group(); Hg.add(wallSSub);
  const wallESub = new THREE.Group(); Hg.add(wallESub);
  const wallWSub = new THREE.Group(); Hg.add(wallWSub);
  const roofSub = new THREE.Group(); Hg.add(roofSub);
  stiltHouseGroup.userData.subs = { floorSub, wallNSub, wallSSub, wallESub, wallWSub, roofSub };
  // north wall (z -2.5): two windows, door-less
  add(tbox(6, 3, 0.15, 1), houseWallMat, 0, 4.8, -2.5, wallNSub);
  for (const wx of [-1.5, 1.5]) {
    const win = add(tbox(0.9, 1.0, 0.06, 1), warmWinMat, wx, 5.0, -2.56, wallNSub, { cast: false }); // FIX ROUND (Galveston S7): warm glow, not a black void
    win.userData.ndSkip = true;
    add(tbox(0.06, 1.0, 0.03, 1), timberMat, wx, 5.0, -2.6, wallNSub, { cast: false });
    add(tbox(0.9, 0.06, 0.03, 1), timberMat, wx, 5.0, -2.6, wallNSub, { cast: false });
  }
  // south wall (z +2.5): door + two windows — hidden in the interior shot
  add(tbox(6, 3, 0.15, 1), houseWall2Mat, 0, 4.8, 2.5, wallSSub);
  add(tbox(0.9, 1.9, 0.08, 1), darkWoodMat, 0, 4.25, 2.56, wallSSub, { cast: false });
  add(new THREE.SphereGeometry(0.06, 8, 8), brassMat, 0.3, 4.25, 2.62, wallSSub, { cast: false });
  for (const wx of [-1.8, 1.8]) {
    const win = add(tbox(0.9, 1.0, 0.06, 1), warmWinMat, wx, 5.0, 2.56, wallSSub, { cast: false }); // warm glow, not a black void
    win.userData.ndSkip = true;
    for (const sx of [wx - 0.62, wx + 0.62]) add(tbox(0.35, 1.0, 0.05, 1), darkWoodMat, sx, 5.0, 2.6, wallSSub, { cast: false }); // shutters either side
  }
  // east + west walls
  add(tbox(0.15, 3, 5, 1), houseWallMat, 3, 4.8, 0, wallESub);
  add(tbox(0.15, 3, 5, 1), houseWall2Mat, -3, 4.8, 0, wallWSub);
  const winE = add(tbox(0.06, 1.0, 0.9, 1), warmWinMat, 3.06, 5.0, 0, wallESub, { cast: false });
  winE.userData.ndSkip = true;
  const winW = add(tbox(0.06, 1.0, 0.9, 1), warmWinMat, -3.06, 5.0, 0, wallWSub, { cast: false });
  winW.userData.ndSkip = true;
  // roof + chimney + ceiling (ceiling goes with the roof in the collapse)
  gableRoof(6.6, 1.6, 5.6, roofMat, 0, 6.3, 0, roofSub, houseWallMat);
  add(tbox(0.5, 1.2, 0.5, 1), brickMat, 1.5, 7.6, 0, roofSub, { cast: false });
  add(tbox(6, 0.2, 5, 1), interiorWallMat, 0, 6.35, 0, roofSub, { cast: false }); // ceiling
  // ---- interior (shot 8): furniture, lamp, water lines, flood plane ----
  const interiorGroup = new THREE.Group(); Hg.add(interiorGroup);
  stiltHouseGroup.userData.interior = interiorGroup;
  // a table + two chairs, tilted by the flood
  // FIX ROUND (Galveston S8): the table dominated the bottom 40% as empty
  // brown — moved west to the wall, shrunk, and dressed (books, a mug, a
  // candle) so only its dressed edge shows at the frame's left edge.
  const itable = new THREE.Group(); itable.position.set(-2.7, 3.3, -1.5); itable.rotation.z = 0.08; interiorGroup.add(itable); // against the west wall: the old table occluded the figures
  add(tbox(0.7, 0.1, 1.2, 1), tableMat, 0, 0.75, 0, itable, { cast: false });
  for (const [lx, lz] of [[-0.25, -0.5], [0.25, -0.5], [-0.25, 0.5], [0.25, 0.5]]) add(tbox(0.08, 0.75, 0.08, 1), darkWoodMat, lx, 0.37, lz, itable, { cast: false });
  for (const [px, pz] of [[-0.15, 0.1], [0.15, -0.1]]) {
    const paper = add(new THREE.PlaneGeometry(0.4, 0.3), whiteMat, px, 0.82, pz, itable, { cast: false });
    paper.rotation.x = -Math.PI / 2;
  }
  add(tbox(0.35, 0.06, 0.25, 1), toon({ color: '#7a2a2a' }), -0.1, 0.84, -0.35, itable, { cast: false }); // a book on the table
  add(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 8), creamMat, 0.2, 0.86, 0.3, itable, { cast: false }); // a mug
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 6), creamMat, -0.2, 0.89, 0.35, itable, { cast: false }); // a candle
  for (const [cx, cz, cr] of [[-2.8, -2.5, 0], [2.8, -2.5, 0.4]]) { // ROUND 4: against the north wall (z -2.5, was -1.5) + outward (x +/-2.8, was +/-2.0) — at the figures' depth they overlapped the outer figures; now behind the figure line, flanking it
    const ch = new THREE.Group(); ch.position.set(cx, 3.3, cz); ch.rotation.y = cr; ch.rotation.z = 0.12; interiorGroup.add(ch);
    add(tbox(0.7, 0.08, 0.7, 1), chairMat, 0, 0.45, 0, ch, { cast: false });
    add(tbox(0.7, 0.9, 0.08, 1), chairMat, 0, 0.9, -0.32, ch, { cast: false });
  }
  // a hanging lamp, swinging in the storm
  lampSwing = new THREE.Group(); lampSwing.position.set(0, 6.3, 0); interiorGroup.add(lampSwing);
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5), ironMat, 0, -0.3, 0, lampSwing, { cast: false });
  add(new THREE.CylinderGeometry(0.12, 0.2, 0.25, 8), lampMat, 0, -0.7, 0, lampSwing, { cast: false });
  const lampGlow2 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), lampGlowMat);
  lampGlow2.position.set(0, -0.7, 0); lampGlow2.userData.ndSkip = true; lampGlow2.renderOrder = 1; lampSwing.add(lampGlow2);
  // the water lines on the north wall (interior face, z -2.4):
  // FIX ROUND (Galveston S8): the old thin boxes read as wall trim, not a
  // water mark. Now textured stain planes (dark wet band, wavy lower edge,
  // drip streaks) — the new line rises with waterK in worldState (its centre
  // sits 0.25 m below the line, since the stain's band tops the plane).
  waterLineOld = add(new THREE.PlaneGeometry(5.6, 0.7), waterStainOldMat, 0, 3.85, -2.4, interiorGroup, { cast: false }); // ROUND 2: 0.5 -> 0.7 m tall (and centre 3.95 -> 3.85 so the band's top stays at the same line) — the 0.5 m stain read as a thin trim line, not a water mark
  waterLineOld.userData.ndSkip = true;
  waterLineNew = add(new THREE.PlaneGeometry(5.6, 0.7), waterStainMat, 0, 3.85, -2.4, interiorGroup, { cast: false });
  waterLineNew.userData.ndSkip = true;
  // a framed picture + a clock on the wall, tilting with the room
  const pic = add(tbox(0.06, 0.9, 0.7, 1), frameGoldMat, -2.9, 5.2, -1, interiorGroup, { cast: false });
  pic.rotation.z = 0.06;
  add(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 16), new THREE.MeshBasicMaterial({ map: P.tex(P.clockFace(24)), fog: true }), 2.9, 5.4, 0.5, interiorGroup, { cast: false }).rotation.z = Math.PI / 2;
  // two ceiling beams (the top of S8 was bare ceiling)
  for (const bz of [-1.5, 1.5]) add(tbox(6, 0.3, 0.3, 1), darkWoodMat, 0, 6.25, bz, interiorGroup, { cast: false });
  // the flood plane inside the room (rises with waterK)
  floodPlane = add(new THREE.PlaneGeometry(5.6, 4.6), floodMat, 0, 3.35, 0, interiorGroup, { cast: false });
  floodPlane.rotation.x = -Math.PI / 2; floodPlane.userData.ndSkip = true;
  // FIX ROUND (Galveston S8): a sheen overlay on the flood plane (soft white
  // foam texture at low opacity, so the floor reads as water, not a blue
  // floor) + a warm lamp reflection streak under the lamp + ripple rings at
  // the six figures' feet. All follow the flood plane's y in worldState.
  const floodSheen = add(new THREE.PlaneGeometry(5.6, 4.6), foamBlobMat(), 0, 3.37, 0, interiorGroup, { cast: false });
  floodSheen.rotation.x = -Math.PI / 2; floodSheen.userData.ndSkip = true; floodSheen.material.opacity = 0.22;
  stiltHouseGroup.userData.floodSheen = floodSheen;
  const lampReflect = add(new THREE.PlaneGeometry(0.5, 1.6), new THREE.MeshBasicMaterial({ map: P.tex(glowCanvas), transparent: true, opacity: 0.4, fog: false, depthWrite: false }), 0, 3.38, 0.8, interiorGroup, { cast: false });
  lampReflect.rotation.x = -Math.PI / 2; lampReflect.userData.ndSkip = true;
  stiltHouseGroup.userData.lampReflect = lampReflect;
  const interiorRipples = [];
  for (const [rx, rz] of [[-1.5, -2.0], [-0.9, -1.2], [-0.3, -0.4], [0.3, -2.0], [0.9, -1.2], [1.5, -0.4]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.42, 24), rippleMat());
    ring.rotation.x = -Math.PI / 2; ring.position.set(rx, 3.37, rz); ring.userData.ndSkip = true; ring.renderOrder = 1;
    ring.visible = false; interiorGroup.add(ring); interiorRipples.push(ring);
  }
  stiltHouseGroup.userData.interiorRipples = interiorRipples;
  // ---- dark water around the base + debris planks for the collapse ----
  baseWater = add(new THREE.PlaneGeometry(30, 27), darkWaterMat, 0, 0.35, -2, Hg, { cast: false }); // dark night water (the pale flood colour read as a bright pool)
  baseWater.rotation.x = -Math.PI / 2; baseWater.userData.ndSkip = true; baseWater.userData.baseY = 0.35;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, rr = 4 + (i % 3);
    const p = add(tbox(1.2, 0.15, 0.3, 1), plankMat, Math.cos(a) * rr, 0.5, -2 + Math.sin(a) * rr, Hg, { cast: false });
    p.rotation.y = a; p.visible = false;
    p.userData.base = [Math.cos(a) * rr, 0.5, -2 + Math.sin(a) * rr];
    p.userData.dir = [Math.cos(a), 0, Math.sin(a)];
    p.userData.rot = (i % 3 - 1) * 0.8;
    debrisPlanks.push(p);
  }
  // a street sign on a post at the corner (in frame right of the stairs)
  // FIX ROUND (Galveston S9): the sign sat at local x 1.5, ON its post — the
  // post bisected the text ("25T | & Q"). Now at x -0.5, 2 m clear of the post.
  // (The bisection cause was never fully understood — the sign is opaque and
  // the post is behind it — so verify the still: if it bisects again, the
  // sign plane itself must move further in +z.)
  add(new THREE.CylinderGeometry(0.12, 0.12, 3.0, 8), ironMat, 1.5, 1.5, 6, Hg, { cast: false }); // taller: the sign floated 0.2 m above the old 2.2 m post
  wallSign('25TH & Q', 1.6, 0.4, -0.5, 2.4, 6.2, Hg); // z 6.2: clear of the post's south face (6.12) - at z 6 the post z-fought and hid the H
  // FIX ROUND (Galveston S7): the street corner reads via a flooded curb line
  // poking above the water + a lamp post with a warm glow at the corner.
  add(tbox(20, 0.3, 0.4, 1), concreteMat, 0, 0.4, 8, Hg, { cast: false }); // curb along the cross street (world z 28), top 0.2 m above the water
  add(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 8), ironMat, 3.0, 1.5, 8.5, Hg, { cast: false }); // lamp post at the corner
  add(tbox(0.3, 0.25, 0.3, 1), lampMat, 3.0, 3.1, 8.5, Hg, { cast: false }); // lamp head
  const cornerGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), new THREE.MeshBasicMaterial({ map: P.tex(glowCanvas), transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
  cornerGlow.position.set(3.0, 3.1, 8.7); cornerGlow.userData.ndSkip = true; cornerGlow.renderOrder = 1; Hg.add(cornerGlow); // ROUND 3: bigger (2.2x1.4) + dedicated brighter material (opacity 0.85, was the shared lampGlowMat at 0.5) — the glow was invisible against the dusk sky
  // wave crests lapping at the stilts (visible in S7 + S9)
  const stiltCrests = [];
  for (const [cx, cz, cs] of [[-3, 4, 3], [2, 5, 3.5], [0, -4, 3]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(cs, cs * 0.5), waveCrestMat());
    w.rotation.x = -Math.PI / 2; w.position.set(cx, 0.45, cz); w.userData.ndSkip = true; w.userData.baseY = 0.45; w.userData.baseX = cx;
    w.renderOrder = 1; w.visible = false; Hg.add(w); stiltCrests.push(w);
  }
  stiltHouseGroup.userData.stiltCrests = stiltCrests;
}
const stiltRain = makeRain(stiltHouseGroup, 0, 0, 24, 24, 2.5, 11, 60);

// ---------- The night water (shots 10, 11) ----------
// Dark sea scattered with wreckage; the plank Cline + his daughters cling to.
const nightWaterGroup = new THREE.Group(); scene.add(nightWaterGroup);
let plankGroup;
const wreckPlanks = [];
{
  const Ng = nightWaterGroup;
  add(new THREE.PlaneGeometry(100, 60), seaDarkMat, -70, DECK - 0.04, -50, Ng, { cast: false }).rotation.x = -Math.PI / 2;
  // wreckage planks + a broken roof piece + a door, bobbing on the swell
  const r = P.rng(77);
  for (let i = 0; i < 16; i++) {
    const px = -84 + r() * 28, pz = -62 + r() * 24, ps = 2.5 + r() * 1.0; // bigger, clustered around the look point (the old 1.4 m planks were specks)
    const p = add(tbox(ps, 0.14, 0.5, 1), plankMat, px, DECK + 0.1, pz, Ng, { cast: false });
    p.rotation.y = r() * Math.PI; p.userData.baseY = DECK + 0.1; p.userData.phase = r() * 6.28; p.userData.baseX = px;
    wreckPlanks.push(p);
  }
  // flat foam patches break up the black water
  // FIX ROUND (Galveston S10): the old wave-texture rectangles read as paper
  // sheets — now irregular soft foam blobs (foamBlobMat), varied sizes and
  // rotations, several smaller patches.
  [[-78, -46, 2.5], [-64, -52, 3.5], [-72, -58, 2.5], [-60, -46, 2], [-80, -56, 2.2], [-66, -60, 2.8]].forEach(([fx, fz, fs], i) => {
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(fs, fs * 0.7), foamBlobMat());
    fp.rotation.x = -Math.PI / 2; fp.rotation.z = i * 0.9; fp.position.set(fx, DECK + 0.15, fz); fp.userData.ndSkip = true; fp.userData.baseY = DECK + 0.15; fp.userData.phase = 0.5; fp.userData.baseX = fx;
    Ng.add(fp); wreckPlanks.push(fp);
  });
  // FIX ROUND (Galveston S10): five DEDICATED planks, one per lying figure,
  // oriented along x (screen-horizontal) at the figure spots — the figures in
  // story.js lie flat on these (phase 0.5, matching their y formula).
  for (const [px, pz] of [[-74, -50], [-70, -55], [-66, -51], [-72, -57], [-68, -59]]) {
    const p = add(tbox(2.6, 0.14, 0.5, 1), plankMat, px, DECK + 0.2, pz, Ng, { cast: false });
    p.rotation.y = 0; p.userData.baseY = DECK + 0.2; p.userData.phase = 0.5; p.userData.baseX = px;
    wreckPlanks.push(p);
  }
  const roofPiece = add(tbox(2.2, 0.15, 1.6, 1), roofMat, -60, DECK + 0.12, -58, Ng, { cast: false });
  roofPiece.rotation.y = 0.7; roofPiece.userData.baseY = DECK + 0.12; roofPiece.userData.phase = 1.3; roofPiece.userData.baseX = -60;
  wreckPlanks.push(roofPiece);
  const doorPiece = add(tbox(0.9, 0.12, 1.9, 1), darkWoodMat, -84, DECK + 0.1, -40, Ng, { cast: false });
  doorPiece.rotation.y = 2.2; doorPiece.userData.baseY = DECK + 0.1; doorPiece.userData.phase = 3.1; doorPiece.userData.baseX = -84;
  wreckPlanks.push(doorPiece);
  // the plank: Cline + three girls cling to it (cards are placed in story.js)
  plankGroup = new THREE.Group(); plankGroup.position.set(-98, DECK + 0.3, -52); Ng.add(plankGroup);
  add(tbox(2.2, 0.15, 0.9, 1), plankMat, 0, 0, 0, plankGroup, { cast: false });
  // FIX ROUND (Galveston S11): the second plank was 1.2 m at local (1.4, 0.9)
  // — its east end (world x -96.0) sat outside the frame (frame edge -96.2).
  // Shortened to 1.0 m and moved west, so it fits fully.
  add(tbox(1.0, 0.12, 0.6, 1), plankMat, 0.9, -0.05, 0.9, plankGroup, { cast: false }).rotation.y = 0.3;
  plankGroup.userData.baseY = DECK + 0.3;
}

// ---------- The seawall (shot 12) ----------
// Daylight debris field; a long pale 17-foot seawall at the sea's edge.
const seawallGroup = new THREE.Group(); scene.add(seawallGroup);
{
  const Sg = seawallGroup;
  add(new THREE.PlaneGeometry(80, 40), sandMat, 0, DECK, -10, Sg, { cast: false }).rotation.x = -Math.PI / 2;
  // the seawall: 60 m long, 5.2 m high (17 feet), pale concrete, with a cap
  // and buttresses on the land side
  // FIX ROUND (Galveston S12): the wall face is now the large-block texture
  // (seawallBlocksMat) with a darker base line, not the fine stone repeat
  // that read as a flat brown slab; the buttresses moved inward (x +-10 sat
  // exactly on the frame edges — now +-5, fully in frame).
  add(tbox(60, 5.2, 1.5, 1), seawallBlocksMat, 0, DECK + 2.6, -26, Sg);
  add(tbox(60.5, 0.35, 1.9, 1), seawallTopMat, 0, DECK + 5.35, -26, Sg, { cast: false });
  add(tbox(60, 0.4, 1.6, 1), toon({ color: '#8a7f6e' }), 0, DECK + 0.2, -26, Sg, { cast: false }); // darker base course
  for (const bx of [-5, -2.5, 0, 2.5, 5]) add(tbox(1.2, 3.5, 1.2, 1), toon({ color: '#9a8f7a' }), bx, DECK + 1.75, -24.8, Sg); // ROUND 3: plain warm concrete (was the block texture — on a 1.2 m box the 3x repeat made the blocks tiny and stripy; was flat concreteMat before that, stark grey)
  // the sea beyond the wall + foam at its base
  // FIX ROUND (Galveston S12): the sea plane extended to z -206 (it ended at
  // -60, so the horizon sat just past the wall) — the high camera now shows a
  // wide band of sea + horizon beyond the wall.
  add(new THREE.PlaneGeometry(200, 180), seaDayMat, 0, DECK, -116, Sg, { cast: false }).rotation.x = -Math.PI / 2;
  const wallFoam = add(new THREE.PlaneGeometry(60, 1.0), foamMat, 0, DECK + 0.05, -26.8, Sg, { cast: false });
  wallFoam.rotation.x = -Math.PI / 2; wallFoam.userData.ndSkip = true;
  seawallGroup.userData.foam = wallFoam;
  const wallWaves = [];
  for (const [wx, wz, ws] of [[-8, -50, 12], [4, -58, 14], [10, -54, 10]]) { // ROUND 2: moved beyond z -45 — the sightline over the wall's top (y 7.35) hits the sea at z -45.3, so the old z -34..-40 crests were HIDDEN behind the wall; bigger now that they are further out
    const w = new THREE.Mesh(new THREE.PlaneGeometry(ws, ws * 0.5), waveCrestMat());
    w.rotation.x = -Math.PI / 2; // FLAT on the water
    w.position.set(wx, DECK + 0.1, wz); w.userData.ndSkip = true; w.userData.baseY = DECK + 0.1; w.userData.baseX = wx;
    w.renderOrder = 1; Sg.add(w); wallWaves.push(w);
  }
  seawallGroup.userData.waves = wallWaves;
  // gulls + low clouds over the sea so the sky band is not empty
  for (const [gx, gy, gz, gs] of [[-8, 12, -40, 1.2], [6, 14, -50, 1.4], [0, 16, -60, 1.1]]) {
    const gull = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), gullMat());
    gull.position.set(gx, gy, gz); gull.scale.setScalar(gs); gull.userData.ndSkip = true; Sg.add(gull);
  }
  makeCloud(Sg, -16, 24, -100, 22, 10);
  makeCloud(Sg, 14, 26, -110, 26, 11); // ROUND 3: far north (z -100..-110, was -60..-70) + higher (y 24-26) — the 30 m clouds at 60 m filled the top of the frame as giant white blobs
  // the debris field: scattered planks, rubble, a broken roof, a ruined wall stub
  const r = P.rng(55);
  for (let i = 0; i < 8; i++) {
    const px = -30 + r() * 60, pz = -20 + r() * 26;
    const p = add(tbox(1.2 + r() * 1.2, 0.15, 0.3, 1), plankMat, px, DECK + 0.1, pz, Sg, { cast: false });
    p.rotation.y = r() * Math.PI;
  }
  for (const [px, pz, pr] of [[-14, -8, 0.9], [8, -14, 1.2], [20, -6, 0.8], [-24, -16, 1.0]]) {
    const p = add(new THREE.SphereGeometry(pr, 8, 6), rubbleMat, px, DECK + 0.12, pz, Sg, { cast: false });
    p.scale.y = 0.4;
  }
  // debris near the camera axis so the field is not empty where the camera looks
  for (const [dx, dz, dl, dr] of [[-6, -8, 2.4, 0.3], [5, -12, 1.8, 1.1], [-2, -16, 2.0, 0.6], [8, -4, 1.5, 2.0]]) {
    const dp = add(tbox(dl, 0.15, 0.45, 1), plankMat, dx, DECK + 0.12, dz, Sg, { cast: false });
    dp.rotation.y = dr;
  }
  for (const [rx, rz, rr] of [[-4, -6, 0.9], [7, -14, 1.0]]) {
    const rp = add(new THREE.SphereGeometry(rr, 8, 6), rubbleMat, rx, DECK + 0.12, rz, Sg, { cast: false });
    rp.scale.y = 0.4;
  }
  const wallRoof2 = add(tbox(3.0, 0.2, 2.2, 1), roofMat, 2, DECK + 0.3, -10, Sg, { cast: false });
  wallRoof2.rotation.set(0.15, 0.5, 0.2);
  const broof = add(tbox(3.2, 0.2, 2.4, 1), roofMat, -8, DECK + 0.35, -12, Sg, { cast: false });
  broof.rotation.set(0.15, 0.6, 0.2);
  add(tbox(3, 1.6, 0.5, 1), rubbleMat, 14, DECK + 0.8, -10, Sg);
  add(tbox(1.4, 0.8, 0.5, 1), burntMat, 13.2, DECK + 2.0, -10, Sg, { cast: false });
  // two bent, bare trees in the debris
  bareTree(-28, -4, 6, 1, Sg);
  bareTree(26, -16, 5, 0.9, Sg);
}

// ---------- Diegetic text (3 total, one per frame, never more) ----------
// "8 SEPTEMBER 1900" in shot 1 (sky title above the city — it TRACKS the
// camera in worldState, 20 m out along the look ray, 5.4 m above it, as in
// the Great Fire lane shot).
const dateBoard = billboard(skyTitle('8 SEPTEMBER 1900'), 7, 1.75, -9.6, 9.5, -4.5);
dateBoard.visible = false;
// "ISAAC CLINE, 38" in shot 3 — FIXED on the north wall above the window
// (a tracking board would land outside the room, behind the wall, and be
// occluded). Size 2.2x0.55 at y 4.7, on the lintel face, inside the frame of
// the desk camera (which looks slightly up).
const clineBoard = billboard(skyTitle('ISAAC CLINE, 38'), 2.2, 0.55, 67.6, 4.85, -6.5); // ROUND 4: x 67.3 -> 67.6, y 4.7 -> 4.85 (onto the lintel, clear of the curtain's top) + renderOrder 1 — billboard() sets renderOrder -1, so the opaque red curtain (renderOrder 0, behind the board in 3D) drew over the board's left edge and hid the "I"
clineBoard.renderOrder = 1;
clineBoard.visible = false;
// "25TH & Q" in shot 7 is the diegetic street sign on the post (see the stilt
// house section above) — no sky title, so the frame never carries two texts.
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
  const outdoor = !['office', 'desk', 'interior'].includes(S.id);
  cityGroup.visible = ['city', 'street'].includes(S.id);
  officeGroup.visible = ['office', 'desk'].includes(S.id);
  topoGroup.visible = S.id === 'topo';
  beachGroup.visible = S.id === 'beach';
  stiltHouseGroup.visible = ['stilthouse', 'interior', 'collapse'].includes(S.id);
  nightWaterGroup.visible = ['nightwater', 'plank'].includes(S.id);
  seawallGroup.visible = S.id === 'seawall';
  // the far ground: sand by day, dark at night
  farGroundMat.color.setHex(S.light === 'dayClear' ? 0xc9b078 : S.light === 'stormDay' ? 0xb8a888 : S.light === 'stormTop' ? 0x8a8a7a : S.light === 'stormDark' ? 0x3a3a34 : S.light === 'dusk' ? 0x5a4a48 : S.light === 'nightSea' || S.light === 'nightStorm' ? 0x141a24 : 0x3a3028);
  // --- waves + foam: gentle swell on every sea plane ---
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
  const driveFoam = (mesh, k, base = 0.75) => {
    if (!mesh) return;
    mesh.visible = k > 0.02;
    if (mesh.visible) mesh.material.opacity = base + 0.15 * Math.sin(f * 0.15);
  };
  driveWaves(cityGroup.userData.waves, S.id === 'city' ? 1 : 0);
  driveFoam(cityGroup.userData.foam, S.id === 'city' ? 1 : 0);
  driveWaves(cityGroup.userData.streetWaves, S.id === 'street' ? 1 : 0);
  driveWaves(beachGroup.userData.waves, S.id === 'beach' ? 1 : 0);
  driveFoam(beachGroup.userData.foam, S.id === 'beach' ? 1 : 0);
  driveWaves(seawallGroup.userData.waves, S.id === 'seawall' ? 1 : 0);
  driveFoam(seawallGroup.userData.foam, S.id === 'seawall' ? 1 : 0);
  // --- the thin sheet of water on the street (shot 6 only) ---
  cityGroup.userData.streetWater.visible = S.id === 'street';
  if (S.id === 'street') cityGroup.userData.streetWater.material.opacity = 0.45 + 0.15 * Math.sin(f * 0.2);
  cityGroup.userData.streetFoam.visible = S.id === 'street';
  cityGroup.userData.streetSheen.visible = S.id === 'street'; // ROUND 2: the sheen follows the foam edge
  for (const fp of cityGroup.userData.streetFoam) fp.visible = S.id === 'street'; // ROUND 4: the foreground foam patches follow the sheen
  // FIX ROUND (Galveston S6): ripple rings at the walkers' feet, following
  // them as they wade (walkers at x [-2,-0.7,0.7,2], z streetWalkZ - 5 + i*0.4).
  for (let i = 0; i < 4; i++) {
    const ring = cityGroup.userData.streetRipples[i];
    ring.visible = S.id === 'street';
    if (ring.visible) {
      ring.position.set([-2, -0.7, 0.7, 2][i], DECK + 0.2, S.streetWalkZ - 5 + i * 0.4);
      ring.scale.setScalar(1 + 0.3 * Math.sin(f * 0.3 + i * 1.3));
      ring.material.opacity = 0.3 + 0.2 * Math.sin(f * 0.25 + i * 1.3);
    }
  }
  // --- rain: streaks cycle downward inside their box ---
  const driveRain = (g, k) => {
    if (!g) return;
    g.visible = k > 0;
    if (!g.visible) return;
    const span = g.userData.y1 - g.userData.y0;
    for (const m of g.userData.streaks) {
      m.position.y = g.userData.y0 + (((m.userData.phase * span - f * 0.45) % span) + span) % span;
      m.material.opacity = 0.5;
    }
  };
  driveRain(officeRain, (S.id === 'office' || S.id === 'desk') ? 1 : 0);
  driveRain(cityRain, S.id === 'street' ? 1 : 0);
  driveRain(stiltRain, (S.id === 'stilthouse' || S.id === 'collapse') ? 1 : 0);
  // --- the storm swirl (shot 4): drifts toward the island, then bounces off ---
  swirlGroup.visible = S.id === 'topo';
  if (S.id === 'topo') {
    swirlGroup.position.x = S.swirlX;
    swirlGroup.rotation.y = S.swirlRot;
  }
  // --- the horse cart (shot 5): cart + horse travel east; legs trot, wheels spin ---
  if (S.id === 'beach') {
    const cx = S.cartX;
    cartGroup.position.set(cx, DECK, 24);
    horseGroup.position.set(cx + 1.8, DECK + 0.05 * Math.abs(Math.sin(S.cartWalk.phase * Math.PI * 2)), 24); // closer to the cart: the old 2.5 m offset made the rig too wide for the frame
    for (let i = 0; i < horseLegs.length; i++) {
      horseLegs[i].rotation.x = Math.sin(S.cartWalk.phase * Math.PI * 2 + (i % 2 ? Math.PI : 0) + (i < 2 ? 0 : 0.6)) * 0.5;
    }
    for (const w of cartWheels) w.rotation.z = -(cx - 78) / 0.55;
  }
  // --- the stilt house (shots 7, 8, 9) ---
  const subs = stiltHouseGroup.userData.subs;
  if (S.id === 'stilthouse' || S.id === 'interior' || S.id === 'collapse') {
    // the south wall is hidden in the interior shot so the camera looks in
    subs.wallSSub.visible = S.id !== 'interior';
    stiltHouseGroup.userData.interior.visible = S.id !== 'collapse';
    // the house shudders at the end of shot 7 (tiltK f620-643)
    stiltHouseGroup.rotation.z = 0.02 * S.tiltK + 0.005 * Math.sin(f * 0.8) * S.tiltK;
    // the dark water laps at the stilts
    baseWater.position.y = baseWater.userData.baseY + 0.05 * Math.sin(f * 0.25);
    baseWater.material.opacity = 0.65 + 0.1 * Math.sin(f * 0.2);
    // FIX ROUND (Galveston S7): foam rings at the stilt bases + wave crests
    // lapping at the stilts, pulsing so the water visibly moves.
    for (let i = 0; i < stiltHouseGroup.userData.stiltRings.length; i++) {
      const ring = stiltHouseGroup.userData.stiltRings[i];
      ring.visible = S.id === 'stilthouse' || S.id === 'collapse';
      if (ring.visible) {
        ring.scale.setScalar(1 + 0.25 * Math.sin(f * 0.3 + i * 1.1));
        ring.material.opacity = 0.4 + 0.25 * Math.sin(f * 0.25 + i);
      }
    }
    driveWaves(stiltHouseGroup.userData.stiltCrests, (S.id === 'stilthouse' || S.id === 'collapse') ? 1 : 0);
  }
  // the interior (shot 8): the water line jumps up on "collapsed" (f670-692),
  // the flood plane rises with it, the lamp swings, the room shudders
  if (S.id === 'interior') {
    waterLineNew.position.y = 3.85 + 1.2 * S.waterK; // the stain plane's centre sits 0.35 m below the line it marks (plane is 0.7 m tall now, ROUND 2)
    floodPlane.position.y = 3.35 + 0.5 * S.waterK;
    floodPlane.material.opacity = 0.65 + 0.15 * S.waterK;
    lampSwing.rotation.z = Math.sin(f * 0.15) * 0.12;
    stiltHouseGroup.rotation.z = 0.01 * Math.sin(f * 0.5) * S.waterK;
    // FIX ROUND (Galveston S8): the sheen + lamp reflection + ripple rings
    // follow the flood plane up, so the floor reads as water.
    const sheen = stiltHouseGroup.userData.floodSheen, refl = stiltHouseGroup.userData.lampReflect;
    sheen.visible = true; sheen.position.y = floodPlane.position.y + 0.02;
    sheen.material.opacity = 0.2 + 0.08 * Math.sin(f * 0.2);
    refl.visible = true; refl.position.y = floodPlane.position.y + 0.03;
    refl.material.opacity = 0.35 + 0.1 * Math.sin(f * 0.2);
    for (let i = 0; i < stiltHouseGroup.userData.interiorRipples.length; i++) {
      const ring = stiltHouseGroup.userData.interiorRipples[i];
      ring.visible = true;
      ring.position.y = floodPlane.position.y + 0.02;
      ring.scale.setScalar(1 + 0.3 * Math.sin(f * 0.3 + i * 1.3));
      ring.material.opacity = 0.3 + 0.2 * Math.sin(f * 0.25 + i * 1.3);
    }
  } else {
    stiltHouseGroup.userData.floodSheen.visible = false;
    stiltHouseGroup.userData.lampReflect.visible = false;
    for (const ring of stiltHouseGroup.userData.interiorRipples) ring.visible = false;
  }
  // the collapse (shot 9): the house tilts, the roof separates, the walls split
  // and fall outward, the floor sinks, debris planks fly out on the black waves
  if (S.id === 'collapse') {
    const k = S.collapseK;
    stiltHouseGroup.rotation.z = 0.1 * k;
    stiltHouseGroup.position.y = DECK - 0.5 * k;
    subs.roofSub.position.y = -1.2 * k; subs.roofSub.rotation.z = -0.35 * k; subs.roofSub.rotation.x = 0.15 * k;
    subs.wallNSub.position.set(0, -0.8 * k, -1.5 * k); subs.wallNSub.rotation.x = 0.3 * k;
    subs.wallSSub.position.set(0, -0.8 * k, 1.5 * k); subs.wallSSub.rotation.x = -0.3 * k;
    subs.wallESub.position.set(1.5 * k, -0.8 * k, 0); subs.wallESub.rotation.z = 0.3 * k;
    subs.wallWSub.position.set(-1.5 * k, -0.8 * k, 0); subs.wallWSub.rotation.z = -0.3 * k;
    subs.floorSub.position.y = -0.6 * k; subs.floorSub.rotation.z = 0.12 * k;
    for (const p of debrisPlanks) {
      p.visible = k > 0.02;
      if (p.visible) {
        p.position.set(p.userData.base[0] + p.userData.dir[0] * 4 * k, p.userData.base[1] + 1.2 * k, p.userData.base[2] + p.userData.dir[2] * 4 * k);
        p.rotation.z = p.userData.rot * k;
      }
    }
    baseWater.position.y = baseWater.userData.baseY + 0.15 * Math.sin(f * 0.5);
  } else {
    for (const p of debrisPlanks) p.visible = false;
    if (S.id !== 'stilthouse' && S.id !== 'interior') {
      stiltHouseGroup.rotation.z = 0; stiltHouseGroup.position.y = DECK;
      subs.roofSub.position.y = 0; subs.roofSub.rotation.z = 0; subs.roofSub.rotation.x = 0;
      subs.wallNSub.position.set(0, 0, 0); subs.wallNSub.rotation.x = 0;
      subs.wallSSub.position.set(0, 0, 0); subs.wallSSub.rotation.x = 0;
      subs.wallESub.position.set(0, 0, 0); subs.wallESub.rotation.z = 0;
      subs.wallWSub.position.set(0, 0, 0); subs.wallWSub.rotation.z = 0;
      subs.floorSub.position.y = 0; subs.floorSub.rotation.z = 0;
    }
  }
  // --- the night water (shots 10, 11): wreckage bobs on the swell ---
  if (S.id === 'nightwater' || S.id === 'plank') {
    for (const p of wreckPlanks) {
      p.position.y = p.userData.baseY + 0.06 * Math.sin(f * 0.3 + p.userData.phase);
      p.rotation.z = 0.04 * Math.sin(f * 0.2 + p.userData.phase);
    }
    plankGroup.position.y = plankGroup.userData.baseY + 0.08 * Math.sin(f * 0.25);
    plankGroup.rotation.z = 0.05 * Math.sin(f * 0.2);
  }
  // the moon hangs over the night sea (shots 10, 11) — in frame north-west
  // for the top-down shots (the default spot was 35 m off the camera axis)
  // FIX ROUND (Galveston S10): lower (y 7) + smaller (scale 0.7, 11.2 m) so
  // the top fits inside the frame — at y 10 it was cut.
  if (S.id === 'nightwater' || S.id === 'plank') { moonMesh.position.set(-75, 7, -100); moonMesh.scale.setScalar(0.7); }
  else { moonMesh.position.set(-35, 20, -50); moonMesh.scale.setScalar(1); }
  moonMesh.visible = S.light === 'nightSea';
  // the desk lamp glow pulses gently (shots 2, 3)
  if (officeGroup.userData.lampGlow) {
    officeGroup.userData.lampGlow.material.opacity = (S.id === 'office' || S.id === 'desk') ? 0.4 + 0.2 * S.flickerK : 0;
  }
  // diegetic text: "8 SEPTEMBER 1900" in shot 1, "ISAAC CLINE, 38" in shot 3 —
  // one text per frame, never more. Both TRACK the camera (20 m out along the
  // look ray, 5.4 m above it) so they sit in the sky, inside the frame.
  const trackBoard = (board, on) => {
    board.visible = on;
    if (!on) return;
    board.material.opacity = 0.95;
    const C = camAt(f);
    const dx = C.look[0] - C.pos[0], dy = C.look[1] - C.pos[1], dz = C.look[2] - C.pos[2];
    const dl = Math.hypot(dx, dy, dz);
    board.position.set(C.pos[0] + dx / dl * 20, C.pos[1] + dy / dl * 20 + 5.4, C.pos[2] + dz / dl * 20);
  };
  trackBoard(dateBoard, S.id === 'city');
  // "ISAAC CLINE, 38" is FIXED on the north wall above the window (see
  // world_gv.inc) — a tracking board would land outside the room.
  clineBoard.visible = S.id === 'desk';
  if (clineBoard.visible) clineBoard.material.opacity = 0.95;
  // warm fill light: the desk lamp, the office window, the stilt-house lamp,
  // the collapse glow, the moon over the night sea
  if (S.id === 'office' || S.id === 'desk') { dropGlow.intensity = 2.0; dropGlow.position.set(68, 4.5, -2); }
  else if (S.id === 'city') { dropGlow.intensity = 1.0; dropGlow.position.set(0, 6, -10); }
  else if (S.id === 'street') { dropGlow.intensity = 1.0; dropGlow.position.set(0, 5, -5); }
  else if (S.id === 'beach') { dropGlow.intensity = 1.2; dropGlow.position.set(90, 5, 20); }
  else if (S.id === 'topo') { dropGlow.intensity = 1.5; dropGlow.position.set(-70, 10, -50); }
  else if (S.id === 'stilthouse') { dropGlow.intensity = 1.2; dropGlow.position.set(-70, 6, 20); }
  else if (S.id === 'interior') { dropGlow.intensity = 2.0; dropGlow.position.set(-70, 6.5, 18); }
  else if (S.id === 'collapse') { dropGlow.intensity = 1.0; dropGlow.position.set(-70, 6, 20); }
  else if (S.id === 'nightwater' || S.id === 'plank') { dropGlow.intensity = 1.2; dropGlow.position.set(-85, 5, -50); }
  else if (S.id === 'seawall') { dropGlow.intensity = 1.5; dropGlow.position.set(0, 6, -20); }
  else dropGlow.intensity = 0;
  // the trees + palms sway (a slow breeze)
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


