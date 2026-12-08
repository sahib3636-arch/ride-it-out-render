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


// ---------- Slocum world ----------
// East River + pier + steamer General Slocum at the origin; Lamp Room interior
// (60, DECK, -30); preserver deck corner (60, DECK, 30); chart map (0, DECK, -60);
// island shore (-60, DECK, -30); prison cell (-60, DECK, 30); Little Germany
// street (120, DECK, 30). DECK = 2 is ground level everywhere.
// The steamer is one Group (steamerGroup) so worldState can move it +x in S8;
// a second, blackened copy is beached at the island for S9.

// ---------- materials for this short (appended to the shared block above) ----------
const riverMat = toon({ color: '#3a6a7a' }); // the East River, flat toon blue-green
const riverDeepMat = toon({ color: '#2a4a5a' }); // river under the island shore
const pierWoodMat = texM(P.planks(1), 8, 2, '#8a6a44'); // pier deck, worn planks
const pierPostMat = toon({ color: '#4a3a28' }); // pier posts + pilings
const hullWhiteMat = toon({ color: '#f2eee2' }); // the Slocum's white hull (clean, S1/S2)
const hullRedMat = toon({ color: '#8a2a24' }); // hull trim stripe + waterline band
const hullBlackMat = toon({ color: '#1e1c1a' }); // the blackened hull (S9) + burnt funnels
const deckMat2 = texM(P.planks(1), 6, 2, '#b89a6a'); // steamer deck planks
const deckhouseMat = toon({ color: '#f2eee2' }); // white deckhouse
const deckhouseTrimMat = toon({ color: '#8a2a24' }); // deckhouse trim
const funnelMat = toon({ color: '#d9a845' }); // yellow funnels with black tops
const funnelTopMat = toon({ color: '#1e1c1a' });
const paddleMat = toon({ color: '#8a2a24' }); // paddle boxes, red
const railMat = toon({ color: '#e8e0d0' }); // white rail
const ropeMat = toon({ color: '#a88a5a' }); // rope, tan
const lifeboatMat = toon({ color: '#e8e0d0' }); // white lifeboats
const lifeboatTrimMat = toon({ color: '#8a2a24' });
const canvasMat = toon({ color: '#d8c9a6' }); // life-preserver canvas, pale
// a pale cork-dust canvas: soft cream blobs (radial gradients), NOT the dark
// ashCloud — the ashCloud tint read as dark smoke/dirt, not pale dust (round A)
const dustCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  for (const [x, y, r] of [[64, 64, 52], [38, 44, 30], [92, 48, 28], [44, 90, 26], [88, 88, 30]]) {
    const gr = g.createRadialGradient(x, y, 2, x, y, r);
    gr.addColorStop(0, 'rgba(232,220,196,0.95)'); gr.addColorStop(0.7, 'rgba(232,220,196,0.5)'); gr.addColorStop(1, 'rgba(232,220,196,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return c;
})();
const dustMat = () => new THREE.MeshBasicMaterial({ map: P.tex(dustCanvas), transparent: true, opacity: 0, fog: true, depthWrite: false, side: THREE.DoubleSide }); // cork dust: PALE TAN, powdery — never blue, never streaky, never dark
const sprayMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.rainStreaks(35)), transparent: true, opacity: 0, fog: true, depthWrite: false, side: THREE.DoubleSide, color: '#cfe8f2' }); // burst hose spray: pale blue-white streaks
const lampRoomWoodMat = texM(P.planks(1), 2, 2, '#6a4a2a'); // Lamp Room walls, dark wood
const strawMat = toon({ color: '#d9b23a' }); // straw pile, yellow
const ragMat = toon({ color: '#7a6a5a' }); // oily rags, grey-brown
const oilCanMat = toon({ color: '#3a3a3e' }); // lamp-oil cans, dark tin
const oilCanRedMat = toon({ color: '#8a2a24' }); // one red oil can
const cellStoneMat = texM(P.stone(4), 2, 2, '#8a8578'); // prison cell walls, grey stone
const cotWoodMat = toon({ color: '#5a4a34' }); // prison cot frame
const blanketGreyMat = toon({ color: '#6a6a62' }); // prison blanket, grey
const tinMat = toon({ color: '#8a8a8e' }); // tin cup
const streetHouseMat = texM(P.brickWall(41), 2, 2, '#a8886a'); // Little Germany row houses, brick
const doorShutMat = toon({ color: '#3a2a1e' }); // shut doors, dark wood
const churchDoorMat = toon({ color: '#2a2018' }); // the closed church door
const hatMat = toon({ color: '#2a2a30' }); // the child's hat in the road
const leafRustMat = toon({ color: '#a85a2a' }); // the drifting leaf, rust
const curtainMat2 = toon({ color: '#7a3a3a' }); // the twitching curtain, deep red
const beamMat2 = texM(P.beam(2), 1, 2); // ceiling beams
const winFrameMat = toon({ color: '#4a3524' }); // window frames, dark wood
const tugHullMat = toon({ color: '#2a2a30' }); // tugs, dark hulls
const beachSandMat = texM(P.sand(26), 30, 30); // island beach sand
const grassBankMat = texM(P.grass(6), 20, 20); // island grass bank
const skylineMat = texM(P.brickWall(41), 4, 2, '#9a8a7a'); // Manhattan rooftops across the river
const skylineWinMat = new THREE.MeshBasicMaterial({ color: '#3a3a44', fog: true }); // skyline windows, dark
const crateMat = toon({ color: '#7a5a34' }); // pier crates
const barrelMat = toon({ color: '#6a4a2a' }); // pier barrels
const basketMat = toon({ color: '#a8824a' }); // picnic baskets

// the chart map canvas: parchment, the East River, Manhattan shore, the dotted
// route, the island with its label drawn LARGE. The ONLY text on it is the
// island label + a small "EAST RIVER" — the short's S7 text element.
const mapCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 700; const g = c.getContext('2d');
  g.fillStyle = '#e8dcb8'; g.fillRect(0, 0, 1024, 700); // parchment
  g.strokeStyle = '#8a7a5a'; g.lineWidth = 4; g.strokeRect(10, 10, 1004, 680);
  g.strokeStyle = '#6a5a42'; g.lineWidth = 2; g.strokeRect(24, 24, 976, 652);
  // land: Manhattan (left/bottom) + the far shore (right), pale green-tan
  g.fillStyle = '#c9b078';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(430, 0); g.lineTo(330, 700); g.lineTo(0, 700); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(1024, 0); g.lineTo(1024, 700); g.lineTo(820, 700); g.lineTo(900, 0); g.closePath(); g.fill();
  // the East River: a blue band running bottom-left to top-right
  g.fillStyle = '#5a8ab0';
  g.beginPath(); g.moveTo(430, 0); g.lineTo(900, 0); g.lineTo(820, 700); g.lineTo(330, 700); g.closePath(); g.fill();
  // river wave strokes
  g.strokeStyle = '#7aa8c8'; g.lineWidth = 3;
  for (let i = 0; i < 8; i++) { const y = 90 + i * 70; g.beginPath(); g.moveTo(480 + i * 8, y); g.quadraticCurveTo(560 + i * 8, y - 12, 640 + i * 8, y); g.stroke(); }
  // Manhattan shore blocks (tiny, no text)
  g.fillStyle = '#a8886a';
  for (let i = 0; i < 14; i++) { const x = 60 + (i % 4) * 80, y = 60 + Math.floor(i / 4) * 90; g.fillRect(x, y, 52, 40); }
  // the church spire on the Manhattan shore
  g.fillStyle = '#5a4a3a'; g.beginPath(); g.moveTo(180, 620); g.lineTo(196, 560); g.lineTo(212, 620); g.closePath(); g.fill();
  // North Brother Island: a green island shape, top-right in the river
  g.fillStyle = '#7a9a5a';
  g.beginPath(); g.ellipse(700, 150, 95, 55, 0.3, 0, 7); g.fill();
  g.strokeStyle = '#4a6a3a'; g.lineWidth = 4; g.beginPath(); g.ellipse(700, 150, 95, 55, 0.3, 0, 7); g.stroke();
  // trees on the island
  g.fillStyle = '#4a6a3a';
  for (const [tx, ty] of [[660, 140], [700, 165], [740, 135]]) { g.beginPath(); g.arc(tx, ty, 12, 0, 7); g.fill(); }
  // the dotted route: pier (bottom-left) to the island
  g.strokeStyle = '#8a2a24'; g.lineWidth = 5; g.setLineDash([14, 12]);
  g.beginPath(); g.moveTo(300, 640); g.quadraticCurveTo(480, 420, 640, 190); g.stroke();
  g.setLineDash([]);
  // the pier mark: a small red X where the route starts
  g.strokeStyle = '#8a2a24'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(288, 628); g.lineTo(312, 652); g.moveTo(312, 628); g.lineTo(288, 652); g.stroke();
  // the island label — LARGE, legible from the map camera. NORTH of the
  // island ellipse, clear of the steamer's smoke: rounds A-D put it south of
  // the island, on the route, and the smoke kept covering it. 28 px fits the
  // narrow portrait frame (the R was cut at 36 px). Round G: moved 15 px
  // north (NORTH BROTHER y 55→40, ISLAND 95→80) — at f676 the arriving
  // steamer's smoke washed over "NORTH BROTHER"; the shift + the shorter
  // route end clear both lines. NORTH BROTHER top (y 26) stays inside
  // the inner border (y 24).
  g.fillStyle = '#2b2118'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 28px DejaVu Serif, serif';
  g.fillText('NORTH BROTHER', 660, 40);
  g.fillText('ISLAND', 660, 80);
  // "EAST RIVER" — small chart lettering along the river, subordinate to the island label
  g.font = 'bold 30px DejaVu Serif, serif'; g.fillStyle = '#2a4a5a';
  g.save(); g.translate(560, 430); g.rotate(-0.9); g.fillText('EAST RIVER', 0, 0); g.restore();
  // compass rose, top-left
  g.strokeStyle = '#2b2118'; g.lineWidth = 3;
  g.beginPath(); g.arc(90, 90, 34, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(90, 52); g.lineTo(98, 90); g.lineTo(90, 128); g.lineTo(82, 90); g.closePath(); g.fillStyle = '#2b2118'; g.fill();
  g.font = 'bold 26px DejaVu Serif, serif'; g.fillText('N', 90, 40);
  return c;
})();
const chartMat = new THREE.MeshBasicMaterial({ map: P.tex(mapCanvas), fog: true });

// ---------- helpers (local to this short) ----------
// a paddle steamer: hull (extruded plan with a pointed bow), deck, deckhouse,
// two funnels, paddle boxes + turning wheels, mast + flag, rail, lifeboats on
// davits, wheelhouse. Returns {group, wheelL, wheelR, flag, flames, smoke}.
// burnt=true builds the blackened S9 wreck (charred hull/funnels, no flag).
const makeSteamer = (parent, burnt = false) => {
  const g = new THREE.Group(); parent.add(g);
  const hullM = burnt ? hullBlackMat : hullWhiteMat;
  const trimM = burnt ? hullBlackMat : hullRedMat;
  // the hull: extruded plan shape (pointed bow), 1.8 m deep
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-10, -2.5); hullShape.lineTo(9, -2.5); hullShape.lineTo(11.5, 0);
  hullShape.lineTo(9, 2.5); hullShape.lineTo(-10, 2.5); hullShape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 1.8, bevelEnabled: false });
  const hull = new THREE.Mesh(hullGeo, hullM); hull.rotation.x = -Math.PI / 2; hull.position.y = -0.4; hull.castShadow = true; g.add(hull);
  // the red trim stripe along the hull side
  add(tbox(20.5, 0.22, 5.15, 1), trimM, -0.2, 0.55, 0, g, { cast: false });
  // the deck
  add(tbox(21, 0.14, 4.9, 2), burnt ? hullBlackMat : deckMat2, -0.2, 1.45, 0, g, { cast: false });
  // the deckhouse: white box with windows, running most of the deck
  add(tbox(13, 1.9, 2.0, 2), burnt ? hullBlackMat : deckhouseMat, -1, 2.45, 0, g);
  add(tbox(13.2, 0.14, 2.1, 1), burnt ? hullBlackMat : deckhouseTrimMat, -1, 3.45, 0, g, { cast: false });
  // deckhouse windows: warm glass in the morning, dark once the fire takes hold
  // (burnt copy: dark from the start — a charred wreck has no lit windows)
  const winMat = new THREE.MeshBasicMaterial({ color: burnt ? '#2a2a30' : '#ffcf8a', fog: true });
  for (let i = 0; i < 6; i++) {
    const w = add(tbox(0.55, 0.7, 0.06, 1), winMat, -6.2 + i * 2.1, 2.5, 1.03, g, { cast: false });
    w.userData.ndSkip = true;
    const w2 = add(tbox(0.55, 0.7, 0.06, 1), winMat, -6.2 + i * 2.1, 2.5, -1.03, g, { cast: false });
    w2.userData.ndSkip = true;
  }
  g.userData.winMat = winMat;
  // two funnels on the deckhouse roof, yellow with black tops
  for (const fx of [-3.2, 0.8]) {
    add(new THREE.CylinderGeometry(0.55, 0.62, 2.0, 12), burnt ? hullBlackMat : funnelMat, fx, 4.4, 0, g);
    add(new THREE.CylinderGeometry(0.57, 0.55, 0.5, 12), funnelTopMat, fx, 5.25, 0, g, { cast: false });
  }
  // the wheelhouse at the bow end of the deckhouse
  add(tbox(1.6, 1.6, 2.2, 1), burnt ? hullBlackMat : deckhouseMat, 6.8, 2.3, 0, g);
  add(tbox(1.7, 0.12, 2.3, 1), burnt ? hullBlackMat : deckhouseTrimMat, 6.8, 3.15, 0, g, { cast: false });
  const ww = add(tbox(1.2, 0.6, 0.06, 1), winMat, 6.8, 2.5, 1.13, g, { cast: false });
  ww.userData.ndSkip = true;
  // paddle boxes at midship, both sides: flat red boxes hugging the hull
  // (the old full cylinder discs read as giant red domes — round A).
  // The turning wheels hide behind the boxes.
  const wheels = {};
  for (const [side, z] of [[1, 2.75], [-1, -2.75]]) {
    add(tbox(3.4, 2.0, 0.45, 1), burnt ? hullBlackMat : paddleMat, 0, 1.1, z, g);
    add(tbox(3.5, 0.12, 0.5, 1), trimM, 0, 2.15, z, g, { cast: false });
    // a pale stripe + the wheel hub on the outer face, so the box reads as
    // machinery, not a blank red wall (round B: it dominated S1/S5 as a slab)
    add(tbox(3.44, 0.1, 0.46, 1), burnt ? hullBlackMat : toon({ color: '#e8e0d0' }), 0, 1.9, z, g, { cast: false });
    const hub = add(new THREE.CylinderGeometry(0.25, 0.25, 0.5, 10), burnt ? hullBlackMat : ironMat, 0, 1.1, z + side * 0.02, g, { cast: false });
    hub.rotation.x = Math.PI / 2;
    const wheel = new THREE.Group(); wheel.position.set(0, 0.9, z + side * 0.15); g.add(wheel);
    for (let i = 0; i < 8; i++) {
      const sp = add(tbox(0.18, 1.5, 0.08, 1), woodMat, 0, 0.85, 0, wheel, { cast: false });
      const holder = new THREE.Group(); holder.rotation.z = i * Math.PI / 4; holder.add(sp); wheel.add(holder);
      sp.position.set(0, 0.85, 0);
    }
    wheels[side > 0 ? 'R' : 'L'] = wheel;
  }
  // the rail along both deck edges
  for (const z of [-2.35, 2.35]) {
    add(tbox(21, 0.07, 0.07, 1), railMat, -0.2, 2.5, z, g, { cast: false });
    for (let i = 0; i < 11; i++) add(tbox(0.06, 0.9, 0.06, 1), railMat, -10 + i * 2, 2.0, z, g, { cast: false });
  }
  // the mast at the bow + a flag (fluttering in worldState)
  add(new THREE.CylinderGeometry(0.06, 0.08, 4.5, 6), woodMat, 10.2, 3.6, 0, g, { cast: false });
  const flagCanvas = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 80; const q = c.getContext('2d');
    q.fillStyle = '#8a2a24'; q.fillRect(0, 0, 128, 80);
    q.fillStyle = '#f2eee2'; q.fillRect(0, 26, 128, 28); return c;
  })();
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.85),
    new THREE.MeshBasicMaterial({ map: P.tex(flagCanvas), transparent: false, fog: true, side: THREE.DoubleSide }));
  flag.position.set(10.9, 5.4, 0); flag.userData.ndSkip = true; g.add(flag);
  // lifeboats on davits along the south rail (the rail the S5 camera looks up at).
  // The boat is a white hull with a thin red RIM stripe and two thwarts — the
  // old full red lid read as a red-topped box (round A).
  const boats = [];
  for (const bx of [-8, -4, 0, 4, 8]) {
    const boat = new THREE.Group(); boat.position.set(bx, 2.45, 2.9); g.add(boat);
    add(tbox(2.2, 0.45, 0.7, 1), burnt ? hullBlackMat : lifeboatMat, 0, 0, 0, boat);
    // the red RIM: a thin stripe along the top OUTER edge only — the old
    // full-top plate read as a red lid (round A/B)
    add(tbox(2.24, 0.07, 0.1, 1), burnt ? hullBlackMat : lifeboatTrimMat, 0, 0.22, 0.32, boat, { cast: false });
    for (const tx of [-0.6, 0.6]) add(tbox(0.12, 0.04, 0.6, 1), burnt ? hullBlackMat : lifeboatMat, tx, 0.2, 0, boat, { cast: false }); // thwarts
    // the davit arms + the lashing ropes (thick enough to read — the boats
    // are TIED FAST; round F: the 0.028 ropes were invisible at shot distance)
    for (const dx of [-0.9, 0.9]) {
      strut([dx, 0.1, -0.25], [dx, 1.0, -0.25], 0.05, ironMat, boat);
      strut([dx, 1.0, -0.25], [dx, 0.3, 0], 0.05, ropeMat, boat);
    }
    // paint daubed at the seams: BIG visible blobs where the boat meets the
    // davit. Round F: the old daubs were #e8e0d0 — the same colour as the
    // white boat, so they were invisible. Red-brown paint reads on white
    // (charred dark on the burnt S9 wreck, so that passing shot is unchanged).
    add(tbox(0.5, 0.32, 0.1, 1), toon({ color: burnt ? '#3a2a22' : '#9a4a28' }), -0.9, 0.1, 0.36, boat, { cast: false });
    add(tbox(0.5, 0.32, 0.1, 1), toon({ color: burnt ? '#3a2a22' : '#9a4a28' }), 0.9, 0.1, 0.36, boat, { cast: false });
    boats.push(boat);
  }
  g.userData.boats = boats;
  // flames + smoke are added by the caller (makeFlames/makeSmoke) so each
  // steamer copy gets its own gated set.
  return { group: g, wheelL: wheels.L, wheelR: wheels.R, flag, winMat };
};
// a small tug: dark hull, cabin, funnel, a smoke puff
const makeTug = (parent, x, z, ry = 0) => {
  const g = new THREE.Group(); g.position.set(x, 1.9, z); g.rotation.y = ry; parent.add(g);
  add(tbox(4.5, 1.0, 2.0, 1), tugHullMat, 0, 0.5, 0, g);
  add(tbox(1.8, 1.2, 1.6, 1), toon({ color: '#8a7a5a' }), -0.4, 1.6, 0, g);
  add(new THREE.CylinderGeometry(0.3, 0.35, 1.4, 8), funnelTopMat, 0.6, 2.2, 0, g, { cast: false });
  add(tbox(0.3, 0.3, 0.3, 1), brassMat, -1.6, 1.2, 0, g, { cast: false });
  return g;
};
// pale cork-dust puffs: tan, powdery, drifting DOWN (never blue, never streaky)
const makeDust = (parent, spots) => {
  const out = [];
  for (const [dx, dy, dz, ds] of spots) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), dustMat());
    m.position.set(dx, dy, dz); m.scale.setScalar(ds); m.userData.ndSkip = true;
    m.userData.baseY = dy; m.userData.baseX = dx; m.userData.phase = dx * 3.1;
    parent.add(m); out.push(m);
  }
  return out;
};

// ---------- the East River + pier + steamer (S1, S2, S4, S5, S8) ----------
const riverGroup = new THREE.Group(); scene.add(riverGroup);
{
  // the river: a big flat toon plane at y 1.9, under everything at the origin
  const river = add(new THREE.PlaneGeometry(500, 500), riverMat, 0, 1.9, -20, riverGroup, { cast: false });
  river.rotation.x = -Math.PI / 2;
  // the far shore: a low green-brown bank across the river (the horizon)
  add(tbox(300, 2.2, 8, 4), texM(P.grass(6), 60, 2, '#7a8a5a'), 0, 1.6, -52, riverGroup, { cast: false });
  // Manhattan skyline across the river: low brick rooftops + a church spire
  const skyGroup = new THREE.Group(); skyGroup.position.set(0, DECK, -46); riverGroup.add(skyGroup);
  const skyline = [[-40, 5, 6], [-28, 7, 8], [-16, 6, 7], [-4, 8, 9], [8, 6, 7], [20, 7, 8], [32, 5, 6], [44, 6, 7]];
  for (const [sx, sh, sw] of skyline) {
    add(tbox(sw, sh, 5, 2), skylineMat, sx, sh / 2, 0, skyGroup);
    gableRoof(sw, 1.6, 5.4, roofMat, sx, sh, 0, skyGroup, skylineMat);
    for (let i = 0; i < 3; i++) {
      const w = add(tbox(0.7, 0.9, 0.06, 1), skylineWinMat, sx - sw / 4 + i * sw / 4, sh * 0.55, 2.53, skyGroup, { cast: false });
      w.userData.ndSkip = true;
    }
  }
  // the church spire on the skyline
  add(tbox(3, 6, 3, 1), churchMat, -16, 3, -1, skyGroup);
  add(new THREE.ConeGeometry(2.2, 4.5, 4), spireMat, -16, 8.2, -1, skyGroup);
  // a few trees along the far bank
  leafyTree(-30, -48, 7, 1, riverGroup);
  leafyTree(24, -48, 8, 1.1, riverGroup);
  leafyTree(38, -48, 6.5, 0.9, riverGroup);
}
// the wooden pier at East 3rd Street: deck, posts, crates, barrels, a handcart
const pierGroup = new THREE.Group(); scene.add(pierGroup);
{
  add(tbox(28, 0.25, 6, 4), pierWoodMat, 0, 1.9, 0.5, pierGroup, { cast: false }); // the pier deck
  for (let i = 0; i < 8; i++) {
    add(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 6), pierPostMat, -13 + i * 3.7, 1.0, -2.2, pierGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 6), pierPostMat, -13 + i * 3.7, 1.0, 3.2, pierGroup, { cast: false });
  }
  // crates + barrels + a handcart waiting on the pier
  add(tbox(1.2, 1.0, 1.2, 1), crateMat, -10, 2.55, 2.2, pierGroup);
  add(tbox(0.9, 0.8, 0.9, 1), crateMat, -8.6, 2.45, 2.4, pierGroup);
  add(tbox(1.0, 0.9, 1.0, 1), crateMat, -9.4, 3.5, 2.2, pierGroup, { cast: false });
  for (const [bx, bz] of [[9, 2.4], [10.2, 2.0], [9.6, 1.2]]) {
    add(new THREE.CylinderGeometry(0.45, 0.5, 1.0, 10), barrelMat, bx, 2.55, bz, pierGroup);
    add(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 10), ironMat, bx, 2.9, bz, pierGroup, { cast: false });
  }
  // the handcart: bed + two big wheels + handles
  const cart = new THREE.Group(); cart.position.set(6, DECK, 2.6); cart.rotation.y = 0.4; pierGroup.add(cart);
  add(tbox(1.6, 0.1, 0.9, 1), woodMat, 0, 0.5, 0, cart);
  for (const s of [-1, 1]) {
    const wh = add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 12), darkWoodMat, 0, 0.42, s * 0.5, cart, { cast: false });
    wh.rotation.x = Math.PI / 2;
  }
  add(tbox(0.08, 0.08, 1.0, 1), woodMat, 1.0, 0.6, 0, cart, { cast: false }).rotation.z = 0.5;
  // coiled rope + a picnic basket left on the pier
  add(new THREE.TorusGeometry(0.4, 0.12, 8, 14), ropeMat, -4, 2.1, 2.8, pierGroup, { cast: false }).rotation.x = Math.PI / 2;
  add(tbox(0.7, 0.45, 0.5, 1), basketMat, 5.5, 2.28, 1.2, pierGroup, { cast: false });
  add(tbox(0.7, 0.06, 0.1, 1), darkWoodMat, 5.5, 2.55, 1.2, pierGroup, { cast: false });
}
// the steamer General Slocum, docked at the pier (group origin at y 2, z -5)
const steamerGroup = new THREE.Group(); steamerGroup.position.set(0, 2, -5); scene.add(steamerGroup);
const steamer = makeSteamer(steamerGroup, false);
// the S5 lashing rope (round F): a THICK rope the straining crewman pulls,
// running from his hands up over the top of the lifeboat at x 4, with two
// wraps across that boat's top. Gated to S5 in worldState (the pull rope
// would dangle with no crewman in the other deck shots). Positions are in
// steamerGroup LOCAL coords (deck local y 1.5; the crewman stands at world
// (1.8, 3.4, -2.9), hands ~local (1.8, 2.4, 2.1)).
const lashRopeGroup = new THREE.Group(); steamerGroup.add(lashRopeGroup);
{
  strut([1.8, 2.4, 2.1], [3.4, 2.75, 3.1], 0.07, ropeMat, lashRopeGroup); // the pull rope, hands to boat top
  strut([3.5, 2.74, 3.28], [3.5, 2.74, 2.52], 0.06, ropeMat, lashRopeGroup); // wrap 1 over the boat top
  strut([4.5, 2.74, 3.28], [4.5, 2.74, 2.52], 0.06, ropeMat, lashRopeGroup); // wrap 2 over the boat top
  strut([3.5, 2.74, 3.28], [3.5, 2.2, 3.3], 0.06, ropeMat, lashRopeGroup); // wrap 1 down the south face
  strut([4.5, 2.74, 3.28], [4.5, 2.2, 3.3], 0.06, ropeMat, lashRopeGroup); // wrap 2 down the south face
}
// flames on the main steamer: two small tongues at the deckhouse doorway
// (S4/S5, the fire behind the crew) + four big tongues along the deck (S8,
// the ship ablaze bow to stern, streaming aft). Smoke above the funnels.
// NOTE: positions are in steamerGroup LOCAL coords — the deck is at local y 1.5.
const shipFlamesDoor = makeFlames(steamerGroup, [[6.0, 1.6, 0, 1.2], [5.2, 1.6, 0.6, 1.0]]);
// the deck flames sit at the deck EDGES (local z ±1.4, outside the deckhouse):
// flames at local z 0 were INSIDE the deckhouse and only their tips showed (round A).
const shipFlamesDeck = makeFlames(steamerGroup, [[-8, 1.6, 1.4, 2.2], [-3, 1.6, 1.4, 2.6], [2, 1.6, 1.4, 2.8], [7, 1.6, 1.4, 2.4], [-5, 1.6, -1.4, 2.0], [3, 1.6, -1.4, 2.2]]);
const shipSmoke = makeSmoke(steamerGroup, [[-3.2, 7.0, 0, 2.5], [0.8, 7.0, 0, 2.8], [3, 6.5, 0, 2.2]]);
// the burst hose (S4): the hose reel + the kink + the spray fan. The spray is
// a fan of pale blue-white streak planes, fanning sideways from the nozzle.
// NOTE: steamerGroup LOCAL coords — the deck is at local y 1.5, the south
// walkway at local z ~1.8, the crew at world (7, 3.4, -3.2) = local (7, 1.4, 1.8).
const hoseGroup = new THREE.Group(); hoseGroup.position.set(0, 0, 0); steamerGroup.add(hoseGroup);
{
  // the hose reel on the deckhouse's east wall, clear of the bow-deck crew
  // (round D: the reel at the bow read as a grey boulder behind the 4th
  // crewman). The hose runs along the deck to the nozzle the crewman holds.
  add(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12), ironMat, 6.0, 1.9, 1.2, hoseGroup, { cast: false }).rotation.x = Math.PI / 2;
  // the hose: a dark line from the reel to the nozzle the crewman holds
  strut([6.0, 1.9, 1.2], [9.4, 2.6, 1.7], 0.06, toon({ color: '#3a2a1e' }), hoseGroup);
  // the burst kink: a pale puff where the rotten hose gives way
  const burstPuff = add(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: '#dfeef5', transparent: true, opacity: 0, fog: true, depthWrite: false }), 10.2, 2.3, 1.45, hoseGroup, { cast: false });
  burstPuff.userData.ndSkip = true;
  hoseGroup.userData.burstPuff = burstPuff;
}
const sprayGroup = new THREE.Group(); sprayGroup.position.set(9.4, 2.6, 1.7); steamerGroup.add(sprayGroup);
const sprayPlanes = [];
{
  // five streak planes fanning sideways (-x) and down from the nozzle
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), sprayMat());
    m.position.set(-1.1, -0.2 - i * 0.18, 0.1 + i * 0.12);
    m.rotation.z = 0.25 + i * 0.12; m.rotation.y = 0.3 - i * 0.15;
    m.userData.ndSkip = true; m.renderOrder = 1; sprayGroup.add(m); sprayPlanes.push(m);
  }
}
// the wake behind the racing ship (S8): white foam blobs on the river,
// positioned relative to shipX in worldState
const wakeGroup = new THREE.Group(); scene.add(wakeGroup);
const wakeBlobs = [];
{
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2 - i * 0.3, 1.1), foamMat);
    m.rotation.x = -Math.PI / 2; m.position.set(0, 1.95, -5); m.userData.ndSkip = true; m.renderOrder = 1;
    wakeGroup.add(m); wakeBlobs.push(m);
  }
}
// wind streaks blowing across the water (S8): long thin pale streak planes
const windGroup = new THREE.Group(); scene.add(windGroup);
const windStreaks = [];
{
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.35), sprayMat());
    m.rotation.x = -Math.PI / 2; m.rotation.z = 0.12;
    m.position.set(-20 + i * 7, 2.0, -2 + (i % 3) * 4);
    m.userData.ndSkip = true; m.userData.baseX = m.position.x; m.renderOrder = 1;
    windGroup.add(m); windStreaks.push(m);
  }
}

// ---------- the Lamp Room interior (60, DECK, -30) — S3 ----------
// Room x 56..64, z -34..-26, floor y 2, ceiling y 5.2. Complete: floor, 4
// walls, ceiling + beam. Shelves with lamp-oil cans, coiled rope, a straw
// pile, oily rags, a lamp. The flame creeps up from the straw.
const lampRoomGroup = new THREE.Group(); scene.add(lampRoomGroup);
{
  const G = lampRoomGroup, cx = 60, cz = -30;
  add(tbox(8, 0.15, 8, 4), texM(P.planks(1), 4, 4, '#7a5a34'), cx, 1.95, cz, G, { cast: false }); // floor
  add(tbox(8, 0.15, 8, 4), texM(P.planks(1), 1, 6, '#6a4a2a'), cx, 5.25, cz, G, { cast: false }); // ceiling
  add(tbox(0.25, 0.25, 8, 1), beamMat2, cx, 5.05, cz, G, { cast: false }); // ceiling beam
  add(tbox(8, 3.4, 0.25, 4), lampRoomWoodMat, cx, 3.7, -34, G); // north wall
  add(tbox(8, 3.4, 0.25, 4), lampRoomWoodMat, cx, 3.7, -26, G); // south wall
  add(tbox(0.25, 3.4, 8, 4), lampRoomWoodMat, 56, 3.7, cz, G); // west wall
  add(tbox(0.25, 3.4, 8, 4), lampRoomWoodMat, 64, 3.7, cz, G); // east wall
  // the door on the south wall (shut): planks + iron bands
  add(tbox(1.2, 2.2, 0.1, 1), toon({ color: '#4a3520' }), cx, 3.1, -25.9, G, { cast: false });
  add(tbox(1.2, 0.1, 0.12, 1), ironMat, cx, 3.9, -25.85, G, { cast: false });
  add(tbox(1.2, 0.1, 0.12, 1), ironMat, cx, 2.5, -25.85, G, { cast: false });
  // shelves on the north wall with lamp-oil cans
  for (const sy of [3.0, 3.9]) add(tbox(4.5, 0.08, 0.5, 1), darkWoodMat, 60, sy, -33.8, G, { cast: false });
  for (let i = 0; i < 4; i++) {
    add(new THREE.CylinderGeometry(0.22, 0.24, 0.55, 10), i === 2 ? oilCanRedMat : oilCanMat, 58.2 + i * 1.1, 3.32, -33.8, G, { cast: false });
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 6), ironMat, 58.2 + i * 1.1, 3.68, -33.8, G, { cast: false });
  }
  for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.2, 0.22, 0.5, 10), oilCanMat, 58.6 + i * 1.2, 4.22, -33.8, G, { cast: false });
  // the straw pile + oily rags in the south-west corner, where the fire starts.
  // The straw is a low mound (flattened sphere) with thin sticks at varied
  // angles — the old chunky planks read as yellow boards (round A).
  const strawMound = add(new THREE.SphereGeometry(1, 12, 8), strawMat, 58.6, 2.02, -31.5, G, { cast: false });
  strawMound.scale.set(0.9, 0.22, 0.7);
  const straw = new THREE.Group(); straw.position.set(58.6, DECK, -31.5); G.add(straw);
  for (let i = 0; i < 12; i++) {
    const s = add(tbox(0.9, 0.035, 0.05, 1), strawMat, (i % 4) * 0.3 - 0.45, 0.14 + Math.floor(i / 4) * 0.07, (i % 3) * 0.3 - 0.3, straw, { cast: false });
    s.rotation.y = i * 0.55; s.rotation.z = (i % 3 - 1) * 0.12;
  }
  for (const [rx, rz, ry] of [[-0.3, 0.2, 0.1], [0.3, -0.2, 0.25], [0.1, 0.35, 0.1]]) {
    const r = add(tbox(0.5, 0.08, 0.4, 1), ragMat, 58.6 + rx, 2.06 + ry * 0.4, -31.5 + rz, G, { cast: false });
    r.rotation.y = rx * 2;
  }
  // a coiled rope + a lamp on a wall bracket
  add(new THREE.TorusGeometry(0.45, 0.13, 8, 14), ropeMat, 62.8, 2.6, -33.7, G, { cast: false }); // coiled rope hanging on the wall (vertical)
  add(tbox(0.3, 0.35, 0.3, 1), brassMat, 62.8, 3.6, -33.8, G, { cast: false });
  add(new THREE.CylinderGeometry(0.12, 0.16, 0.3, 8), oilCanMat, 62.8, 3.9, -33.8, G, { cast: false });
  // the flame: tongues creeping up from the straw + glow + smoke
  G.userData.flames = makeFlames(G, [[58.6, 2.15, -31.5, 1.0], [58.3, 2.15, -31.2, 0.8], [58.9, 2.15, -31.7, 0.7]]);
  G.userData.smoke = makeSmoke(G, [[58.6, 3.4, -31.5, 1.2], [58.6, 4.1, -31.5, 1.6]]);
  const glow = add(new THREE.PlaneGeometry(3.2, 2.4), wallGlowMat, 58.6, 3.2, -33.8, G, { cast: false });
  glow.userData.ndSkip = true;
  G.userData.glow = glow;
}

// ---------- the preserver deck corner (60, DECK, 30) — S6 ----------
// A corner of the steamer deck: floor, deckhouse wall behind (north) with a
// porthole + a hanging preserver ring + a rope coil, a picnic basket, a rail
// in front of the mother (hiding her lower legs so she reads as kneeling).
// The canvas preserver prop sits on the child's chest; the canvas splits and
// pale dust spills as dustK rises.
const preserverGroup = new THREE.Group(); scene.add(preserverGroup);
{
  const G = preserverGroup, cx = 60, cz = 30;
  add(tbox(8, 0.15, 8, 4), texM(P.planks(1), 4, 4, '#b89a6a'), cx, 1.95, cz, G, { cast: false }); // deck floor
  add(tbox(8, 3.2, 0.25, 4), deckhouseMat, cx, 3.6, 26, G); // deckhouse wall (north)
  add(tbox(8, 0.14, 0.3, 1), deckhouseTrimMat, cx, 5.25, 26, G, { cast: false });
  // a porthole in the deckhouse wall
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 14), brassMat, 57.5, 3.8, 26.15, G, { cast: false }).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 14), new THREE.MeshBasicMaterial({ color: '#ffe8b8', fog: true }), 57.5, 3.8, 26.15, G, { cast: false }).rotation.x = Math.PI / 2;
  // a spare preserver ring hanging on the wall + a rope coil
  add(new THREE.TorusGeometry(0.45, 0.09, 8, 16), canvasMat, 62.5, 3.9, 26.2, G, { cast: false });
  add(new THREE.TorusGeometry(0.4, 0.12, 8, 14), ropeMat, 62.5, 2.6, 26.2, G, { cast: false });
  // a picnic basket + a folded blanket on the deck
  add(tbox(0.7, 0.45, 0.5, 1), basketMat, 57.8, 2.25, 31.5, G, { cast: false });
  add(tbox(0.7, 0.06, 0.1, 1), darkWoodMat, 57.8, 2.52, 31.5, G, { cast: false });
  add(tbox(0.9, 0.12, 0.6, 1), blanketGreyMat, 62.8, 2.1, 32, G, { cast: false });
  // the rail in front of the mother (south): a solid bulwark, 0.7 m high,
  // hiding both figures' lower legs — they read as standing at the ship's rail.
  add(tbox(3.5, 0.7, 0.1, 1), railMat, 59.5, 2.35, 31.8, G, { cast: false });
  add(tbox(3.5, 0.07, 0.12, 1), darkWoodMat, 59.5, 2.74, 31.8, G, { cast: false });
  // the canvas preserver on the child's chest: two halves that split apart.
  // The child is only 1.4 m tall (s 0.62), so his chest is at y ~2.65 — the
  // preserver must sit THERE, not on his face (round A/B: it covered his chin).
  const preserver = new THREE.Group(); preserver.position.set(60.3, 2.65, 30.35); G.add(preserver);
  const halfL = add(tbox(0.2, 0.26, 0.1, 1), canvasMat, -0.11, 0, 0, preserver, { cast: false });
  const halfR = add(tbox(0.2, 0.26, 0.1, 1), canvasMat, 0.11, 0, 0, preserver, { cast: false });
  // the straps over the child's shoulders — short, so they stay off his face
  add(tbox(0.05, 0.2, 0.05, 1), ropeMat, -0.11, 0.17, 0.02, preserver, { cast: false });
  add(tbox(0.05, 0.2, 0.05, 1), ropeMat, 0.11, 0.17, 0.02, preserver, { cast: false });
  G.userData.preserver = preserver; G.userData.halfL = halfL; G.userData.halfR = halfR;
  // the dust: pale tan puffs spilling DOWN from the split canvas + a growing pile
  G.userData.dust = makeDust(G, [[60.2, 2.65, 30.4, 0.35], [60.35, 2.55, 30.45, 0.3], [60.25, 2.45, 30.35, 0.4], [60.4, 2.35, 30.4, 0.28], [60.15, 2.25, 30.42, 0.32], [60.3, 2.15, 30.38, 0.36]]);
  const pile = add(new THREE.SphereGeometry(1, 12, 8), toon({ color: '#e8dcc4' }), 60.3, 2.0, 30.45, G, { cast: false });
  pile.scale.set(0.12, 0.02, 0.12);
  G.userData.dustPile = pile;
}

// ---------- the chart map (0, DECK, -60) — S7 ----------
// A big chart laid on a dark table: the parchment map plane + a small 3D
// burning steamer that streaks along the dotted route toward the island.
const mapGroup = new THREE.Group(); scene.add(mapGroup);
{
  add(tbox(34, 0.4, 24, 2), toon({ color: '#4a3524' }), 0, 1.8, -60, mapGroup, { cast: false }); // the table
  const chart = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), chartMat);
  chart.rotation.x = -Math.PI / 2; chart.position.set(0, 2.05, -60); chart.receiveShadow = true; mapGroup.add(chart);
  chart.userData.ndSkip = true;
  // a brass compass + a ruler on the table beside the chart
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 16), brassMat, -14, 2.05, -50, mapGroup, { cast: false });
  add(tbox(2.2, 0.05, 0.35, 1), woodMat, 12, 2.05, -50, mapGroup, { cast: false }).rotation.y = 0.3;
}
const mapSteamerGroup = new THREE.Group(); mapSteamerGroup.position.set(-10, 2.1, -52); mapGroup.add(mapSteamerGroup);
const mapSteamer = makeSteamer(mapSteamerGroup, false);
mapSteamer.group.scale.setScalar(0.32);
const mapFlames = makeFlames(mapSteamerGroup, [[-1, 0.5, 0, 1.6], [0.5, 0.5, 0, 1.8], [2, 0.5, 0, 1.4]]);
const mapSmoke = makeSmoke(mapSteamerGroup, [[0, 2.4, 0, 2.2], [1, 2.8, 0, 2.6]]);

// ---------- the island shore (-60, DECK, -30) — S9 ----------
// North Brother Island: a sand beach sloping into the river (south), a grass
// bank with trees (north), the BLACKENED hull beached on the sand — tilted,
// its keel on the sand, waterline visible, NOT sunk. Two tugs in the water
// nearby, a blanket + a stretcher on the beach, smoke wisps off the wreck.
const islandGroup = new THREE.Group(); scene.add(islandGroup);
{
  // the beach: sand, sloping gently down to the water at z -14
  add(tbox(40, 0.3, 22, 4), beachSandMat, -60, 1.9, -26, islandGroup, { cast: false });
  // the river water south of the beach
  const iw = add(new THREE.PlaneGeometry(120, 40), riverDeepMat, -60, 1.9, 2, islandGroup, { cast: false });
  iw.rotation.x = -Math.PI / 2;
  // the grass bank north of the beach + trees
  add(tbox(40, 0.3, 10, 4), grassBankMat, -60, 1.95, -42, islandGroup, { cast: false });
  leafyTree(-72, -40, 8, 1, islandGroup);
  leafyTree(-48, -42, 7, 0.9, islandGroup);
  bareTree(-66, -38, 7, 1, islandGroup);
  // driftwood + a blanket + a stretcher on the beach
  add(tbox(1.8, 0.15, 0.3, 1), trunkMat, -54, 2.1, -20, islandGroup, { cast: false }).rotation.y = 0.6;
  add(tbox(1.2, 0.08, 0.7, 1), blanketGreyMat, -56, 2.08, -22, islandGroup, { cast: false });
  add(tbox(1.9, 0.08, 0.7, 1), woodMat, -63, 2.1, -21, islandGroup, { cast: false });
  add(tbox(0.7, 0.15, 0.6, 1), whiteMat, -63, 2.18, -21, islandGroup, { cast: false });
}
// the beached wreck: the blackened steamer, tilted, keel on the sand
const wreckGroup = new THREE.Group(); wreckGroup.position.set(-60, 2.3, -24); wreckGroup.rotation.y = -0.35; wreckGroup.rotation.z = 0.1; scene.add(wreckGroup);
const wreck = makeSteamer(wreckGroup, true);
const wreckSmoke = makeSmoke(wreckGroup, [[-3, 6.5, 0, 3], [2, 6.0, 0, 2.5], [6, 5.0, 0, 2]]);
// the tugs that rushed in, bobbing in the water off the beach — in the river
// just south of the sand (z -13/-11), inside the S9 frame's lower left.
// Round C put them south-east of the beach, behind the S9 camera.
const tug1 = makeTug(islandGroup, -53, -16, 0.5);
const tug2 = makeTug(islandGroup, -48, -15, -0.4);
const tugSmoke1 = makeSmoke(tug1, [[0.6, 3.2, 0, 1.2]]);
const tugSmoke2 = makeSmoke(tug2, [[0.6, 3.2, 0, 1.2]]);

// ---------- the prison cell (-60, DECK, 30) — S10 ----------
// Room x -64..-56, z 26..34, floor y 2, ceiling y 5.6. Stone walls, a cot with
// a blanket, a tin cup on a stool, a small high window with a light shaft.
// IRON BARS across the front (south, z 31): vertical bars + top/bottom rails
// + stone walls — this reads as a PRISON CELL, not a fence.
const cellGroup = new THREE.Group(); scene.add(cellGroup);
{
  const G = cellGroup, cx = -60, cz = 30;
  add(tbox(8, 0.15, 8, 4), toon({ color: '#5a564e' }), cx, 1.95, cz, G, { cast: false }); // floor, dark stone-grey
  add(tbox(8, 0.15, 8, 4), texM(P.planks(1), 1, 6, '#5a4a34'), cx, 5.65, cz, G, { cast: false }); // ceiling
  add(tbox(8, 3.6, 0.25, 4), cellStoneMat, cx, 3.8, 26, G); // north wall
  add(tbox(0.25, 3.6, 8, 4), cellStoneMat, -64, 3.8, cz, G); // west wall
  add(tbox(0.25, 3.6, 8, 4), cellStoneMat, -56, 3.8, cz, G); // east wall
  // the south side is OPEN to the corridor where the camera stands — the bars
  // close it: a row of vertical iron bars + top/bottom rails at z 31, between
  // the camera (z 33.4) and the cot, so the captain is seen THROUGH bars.
  // (The room has no south wall: the bars ARE the cell front.)
  const barsFront = new THREE.Group(); barsFront.position.set(0, 0, 0); G.add(barsFront);
  for (let i = 0; i < 11; i++) {
    const bx = -62.75 + i * 0.55;
    add(new THREE.CylinderGeometry(0.04, 0.04, 3.4, 6), ironMat, bx, 3.7, 31, barsFront, { cast: false });
  }
  add(tbox(6.2, 0.14, 0.14, 1), ironMat, -60, 5.45, 31, barsFront, { cast: false });
  add(tbox(6.2, 0.14, 0.14, 1), ironMat, -60, 2.0, 31, barsFront, { cast: false });
  // the cot against the west wall: frame + mattress + grey blanket
  const cot = new THREE.Group(); cot.position.set(-60.3, DECK, 28.6); G.add(cot);
  add(tbox(2.2, 0.12, 0.9, 1), cotWoodMat, 0, 0.45, 0, cot);
  for (const [sx, sz] of [[-1, -0.4], [1, -0.4], [-1, 0.4], [1, 0.4]])
    add(tbox(0.08, 0.45, 0.08, 1), cotWoodMat, sx, 0.22, sz, cot, { cast: false });
  add(tbox(2.1, 0.14, 0.85, 1), whiteMat, 0, 0.58, 0, cot, { cast: false });
  add(tbox(1.2, 0.1, 0.85, 1), blanketGreyMat, -0.4, 0.66, 0, cot, { cast: false });
  // a stool + a tin cup + a small stack of books
  add(new THREE.CylinderGeometry(0.3, 0.36, 0.5, 10), cotWoodMat, -58.2, 2.25, 28.2, G, { cast: false });
  add(new THREE.CylinderGeometry(0.08, 0.06, 0.16, 8), tinMat, -58.2, 2.58, 28.2, G, { cast: false });
  for (let i = 0; i < 3; i++) add(tbox(0.3, 0.06, 0.22, 1), toon({ color: ['#7a2a2a', '#2a4a6a', '#4a6a2a'][i] }), -58.2, 2.55 + i * 0.07, 27.4, G, { cast: false });
  // the small high window on the north wall + a shaft of light
  add(tbox(0.9, 1.1, 0.06, 1), new THREE.MeshBasicMaterial({ color: '#c8ccd8', fog: true }), -60, 4.6, 26.15, G, { cast: false }).userData.ndSkip = true;
  add(tbox(1.0, 0.08, 0.08, 1), ironMat, -60, 5.18, 26.2, G, { cast: false });
  add(tbox(1.0, 0.08, 0.08, 1), ironMat, -60, 4.02, 26.2, G, { cast: false });
  add(tbox(0.08, 1.2, 0.08, 1), ironMat, -60.45, 4.6, 26.2, G, { cast: false });
  add(tbox(0.08, 1.2, 0.08, 1), ironMat, -59.55, 4.6, 26.2, G, { cast: false });
  const shaft = add(new THREE.PlaneGeometry(1.6, 4.2), new THREE.MeshBasicMaterial({ color: '#c8ccd8', transparent: true, opacity: 0.12, fog: false, depthWrite: false, side: THREE.DoubleSide }), -60, 3.4, 28.5, G, { cast: false });
  shaft.rotation.x = 0.45; shaft.userData.ndSkip = true;
  // a bucket in the corner + a folded blanket on the floor
  add(new THREE.CylinderGeometry(0.28, 0.22, 0.45, 10), ironMat, -57, 2.25, 27, G, { cast: false });
  add(tbox(0.8, 0.12, 0.6, 1), blanketGreyMat, -57.5, 2.08, 32.5, G, { cast: false });
}

// ---------- the Little Germany street (120, DECK, 30) — S11 ----------
// A cobbled street running east-west, row houses both sides with SHUT doors
// and dark windows, a church with its door CLOSED at the east end, lamp posts,
// ONE child's hat lying in the road. No people — the street is EMPTY.
const streetGroup = new THREE.Group(); scene.add(streetGroup);
{
  const G = streetGroup;
  add(tbox(30, 0.15, 14, 6), cobbleMat, 120, 1.95, 30, G, { cast: false }); // the cobbled street
  // row houses, north side (z 24) and south side (z 36): brick, two storeys,
  // shut doors, dark windows, one curtain that twitches
  const houses = [
    [112, 23.2, 0], [118, 23.2, 0], [124, 23.2, 0],
    [112, 36.8, Math.PI], [118, 36.8, Math.PI], [124, 36.8, Math.PI],
  ];
  for (const [hx, hz, ry] of houses) {
    const h = new THREE.Group(); h.position.set(hx, DECK, hz); h.rotation.y = ry; G.add(h);
    add(tbox(5.5, 5.5, 3.5, 2), streetHouseMat, 0, 2.75, 0, h);
    gableRoof(5.5, 1.6, 3.9, roofMat, 0, 5.5, 0, h, streetHouseMat);
    // the SHUT door (dark wood, closed) + a step
    add(tbox(1.1, 2.2, 0.12, 1), doorShutMat, 0, 1.1, 1.8, h);
    add(tbox(1.4, 0.15, 0.5, 1), stoneMat, 0, 0.08, 2.0, h, { cast: false });
    add(new THREE.SphereGeometry(0.05, 8, 6), brassMat, 0.35, 1.1, 1.88, h, { cast: false });
    // dark windows, two storeys
    for (const [wx, wy] of [[-1.8, 1.6], [1.8, 1.6], [-1.8, 3.8], [1.8, 3.8]]) {
      const w = add(tbox(0.9, 1.1, 0.06, 1), windowDarkMat, wx, wy, 1.78, h, { cast: false });
      w.userData.ndSkip = true;
      add(tbox(1.0, 0.08, 0.08, 1), winFrameMat, wx, wy + 0.6, 1.8, h, { cast: false });
      add(tbox(1.0, 0.08, 0.08, 1), winFrameMat, wx, wy - 0.6, 1.8, h, { cast: false });
    }
  }
  // the church at the east end (x 130): stone, spire, its door CLOSED.
  // Round F: the door + round window were on the NORTH face (local z -3.05),
  // but the S11 camera sits level with that face, so they read edge-on and
  // the church was a blank brick wall. The face the camera sees is the WEST
  // face (local x -2.5), so the door, the round window, a CROSS and two
  // windows all sit on the west face now.
  const ch = new THREE.Group(); ch.position.set(130, DECK, 30); G.add(ch);
  add(tbox(5, 7, 6, 2), churchMat, 0, 3.5, 0, ch);
  gableRoof(5, 2.2, 6.4, churchRoofMat, 0, 7, 0, ch, churchMat);
  add(new THREE.CylinderGeometry(1.6, 1.6, 5.5, 4), churchMat, 0, 9.5, 0, ch);
  add(new THREE.ConeGeometry(2.2, 3.5, 4), spireMat, 0, 14, 0, ch);
  // the CLOSED church door on the west face + an iron band + a brass knob
  add(tbox(0.14, 3.0, 1.8, 1), churchDoorMat, -2.56, 1.5, 0, ch);
  add(tbox(0.16, 0.1, 1.8, 1), ironMat, -2.57, 2.3, 0, ch, { cast: false });
  add(new THREE.SphereGeometry(0.06, 8, 6), brassMat, -2.63, 1.1, 0.45, ch, { cast: false });
  // a stone step in front of the door, so it reads as a door
  add(tbox(0.5, 0.15, 2.2, 1), stoneMat, -2.7, 0.08, 0, ch, { cast: false });
  // a round church window above the closed door, on the west face
  add(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 16), new THREE.MeshBasicMaterial({ color: '#3a3a44', fog: true }), -2.56, 4.8, 0, ch, { cast: false }).rotation.z = Math.PI / 2;
  // the CROSS above the door on the west face, gold so it reads on the brick
  add(tbox(0.1, 1.0, 0.14, 1), toon({ color: '#c8a848' }), -2.58, 6.1, 0, ch, { cast: false });
  add(tbox(0.1, 0.14, 0.7, 1), toon({ color: '#c8a848' }), -2.58, 6.3, 0, ch, { cast: false });
  // two dark windows on the west face, flanking the door
  for (const wz of [-1.9, 1.9]) {
    const w = add(tbox(0.06, 1.2, 0.9, 1), windowDarkMat, -2.56, 3.4, wz, ch, { cast: false });
    w.userData.ndSkip = true;
    add(tbox(0.08, 0.08, 1.0, 1), winFrameMat, -2.58, 4.05, wz, ch, { cast: false });
    add(tbox(0.08, 0.08, 1.0, 1), winFrameMat, -2.58, 2.75, wz, ch, { cast: false });
  }
  // lamp posts along the street
  for (const lx of [114, 122]) {
    for (const lz of [25.5, 34.5]) {
      add(new THREE.CylinderGeometry(0.07, 0.09, 3.4, 6), ironMat, lx, 3.7, lz, G, { cast: false });
      add(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe8b8', fog: true }), lx, 5.5, lz, G, { cast: false }).userData.ndSkip = true;
    }
  }
  // the child's hat lying in the road — small, dark, centre frame.
  // Scaled up 1.4x so it reads as a hat at 8 m (round B: too small to read).
  const hat = new THREE.Group(); hat.position.set(120, 2.05, 30); hat.rotation.y = 0.7; hat.scale.setScalar(1.4); G.add(hat);
  add(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 14), hatMat, 0, 0.02, 0, hat, { cast: false });
  add(new THREE.CylinderGeometry(0.16, 0.2, 0.22, 12), hatMat, 0, 0.13, 0, hat, { cast: false });
  G.userData.hat = hat;
  // the drifting leaf: a small rust plane that crosses the cobbles with leafK
  const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.25), new THREE.MeshBasicMaterial({ map: P.tex((() => { const c = document.createElement('canvas'); c.width = 64; c.height = 48; const q = c.getContext('2d'); q.fillStyle = '#a85a2a'; q.beginPath(); q.ellipse(32, 24, 26, 16, 0.4, 0, 7); q.fill(); return c; })()), transparent: true, fog: true, depthWrite: false, side: THREE.DoubleSide }));
  leaf.position.set(113, 2.15, 31.5); leaf.rotation.x = -Math.PI / 2; leaf.userData.ndSkip = true;
  G.add(leaf);
  G.userData.leaf = leaf;
  // a curtain that twitches in one north-side window (the only sign of life)
  const curtain = add(tbox(0.5, 1.0, 0.05, 1), curtainMat2, 116.2, 3.8, 25.05, G, { cast: false });
  G.userData.curtain = curtain;
  // a fallen barrel tipped on its side + scattered papers near the church
  add(new THREE.CylinderGeometry(0.45, 0.5, 1.0, 10), barrelMat, 127, 2.45, 33, G, { cast: false }).rotation.z = Math.PI / 2;
  for (const [px, pz, ry] of [[125, 31, 0.4], [126.5, 29.5, 1.1], [124, 32.5, 0.9]]) {
    const p = add(tbox(0.35, 0.02, 0.25, 1), whiteMat, px, 2.04, pz, G, { cast: false });
    p.rotation.y = ry;
  }
}

// ---------- Diegetic text (3 total, one per frame, never more) ----------
// "15 June 1904" (S1) and "≈1,021 died (estimated)" (S9) TRACK the camera in
// worldState, 20 m out along the look ray, 5.4 m above it (as in the Blizzard
// lane shot). S7's "North Brother Island" is drawn ON the map canvas.
const dateBoard = billboard(skyTitle('15 June 1904'), 9.5, 2.4, 0, 9.5, -4.5);
dateBoard.visible = false;
const tollBoard = billboard(skyTitle('\u22481,021 died (estimated)'), 9.5, 2.4, 0, 9.5, -4.5);
tollBoard.visible = false;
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
  const riverShots = ['pier', 'deck', 'crew', 'lifeboats', 'burningship'];
  riverGroup.visible = riverShots.includes(S.id);
  pierGroup.visible = S.id === 'pier';
  steamerGroup.visible = riverShots.includes(S.id);
  wakeGroup.visible = S.id === 'burningship';
  windGroup.visible = S.id === 'burningship';
  lampRoomGroup.visible = S.id === 'lamproom';
  preserverGroup.visible = S.id === 'dust';
  mapGroup.visible = S.id === 'map';
  islandGroup.visible = S.id === 'grounded';
  wreckGroup.visible = S.id === 'grounded';
  cellGroup.visible = S.id === 'prison';
  streetGroup.visible = S.id === 'street';
  // --- the steamer: docked at the pier (x 0) for S1/S2/S4/S5, racing +x in S8
  if (S.id === 'burningship') steamerGroup.position.x = S.shipX;
  else steamerGroup.position.x = 0;
  // --- the paddle wheels turn: slowly at the pier, fast at full speed
  const wheelSpeed = S.id === 'burningship' ? 0.35 : S.id === 'deck' ? 0.06 : 0.02;
  steamer.wheelL.rotation.z = f * wheelSpeed;
  steamer.wheelR.rotation.z = f * wheelSpeed;
  // --- the flag flutters
  steamer.flag.rotation.y = Math.sin(f * 0.15) * 0.25;
  // --- deckhouse windows: warm by morning, dark once the fire takes hold
  steamer.winMat.color.setHex(S.id === 'pier' || S.id === 'deck' ? 0xffcf8a : 0x3a3a44);
  // --- fire on the main steamer: doorway tongues in S4/S5 (the fire behind
  // the crew), the whole deck ablaze in S8 (streaming aft with the wind)
  const setFlames = (list, op, lean) => {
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
  if (S.id === 'crew' || S.id === 'lifeboats') setFlames(shipFlamesDoor, 0.85, 0);
  else setFlames(shipFlamesDoor, 0, 0);
  if (S.id === 'burningship') setFlames(shipFlamesDeck, 0.95, -0.45); // streaming aft
  else setFlames(shipFlamesDeck, 0, 0);
  // --- smoke above the funnels: thin in the morning, thick when burning
  const setSmoke = (list, op) => {
    for (const g of list) {
      g.visible = op > 0.01;
      if (!g.visible) continue;
      g.children.forEach((m) => { m.material.opacity = op * (0.7 + 0.3 * Math.sin(f * 0.1 + g.position.x)); });
      g.position.y = g.userData.baseY !== undefined ? g.userData.baseY : g.position.y;
      g.scale.setScalar(g.userData.baseScale * (1 + 0.08 * Math.sin(f * 0.12 + g.position.x)));
    }
  };
  if (S.id === 'burningship') setSmoke(shipSmoke, 0.45);
  else if (S.id === 'crew' || S.id === 'lifeboats') setSmoke(shipSmoke, 0.25);
  else setSmoke(shipSmoke, 0);
  // --- the burst hose (S4): the spray fan + the burst puff appear at f407
  {
    const k = S.burstK;
    sprayGroup.visible = k > 0.01;
    hoseGroup.userData.burstPuff.material.opacity = k * 0.9;
    for (const m of sprayPlanes) m.material.opacity = k * (0.75 + 0.25 * S.flickerK);
  }
  // --- the S5 lashing rope (round F): the thick pull rope + wraps over the
  // boat at x 4 — only in the lifeboats shot (the pull rope would dangle
  // with no crewman in the other deck shots)
  lashRopeGroup.visible = S.id === 'lifeboats';
  // --- the wake behind the racing ship (S8): foam blobs trailing aft
  if (S.id === 'burningship') {
    wakeBlobs.forEach((m, i) => {
      m.position.set(S.shipX - 13 - i * 2.2, 1.95, -5 + Math.sin(i * 1.3) * 1.2);
      m.material.opacity = 0.75 - i * 0.1;
      m.scale.setScalar(1 + 0.1 * Math.sin(f * 0.3 + i));
    });
    // wind streaks blow +x across the water, tracking the ship and wrapping around
    for (const m of windStreaks) {
      m.material.opacity = 0.5;
      m.position.x = S.shipX - 12 + (windStreaks.indexOf(m) * 5) + ((f * 0.4) % 5);
      m.position.z = -2 + (windStreaks.indexOf(m) % 3) * 4;
    }
  } else {
    for (const m of windStreaks) m.material.opacity = 0;
  }
  // --- the Lamp Room flame (S3): tongues grow with flameK, glow brightens,
  // smoke rises. Fire must read as FIRE: orange tongues + yellow core + smoke + glow.
  if (S.id === 'lamproom') {
    const k = S.flameK;
    setFlames(lampRoomGroup.userData.flames, 0.25 + k * 0.7, 0);
    setSmoke(lampRoomGroup.userData.smoke, 0.15 + k * 0.35);
    lampRoomGroup.userData.glow.material.opacity = 0.15 + k * 0.55;
    dropGlow.intensity = 1.0 + k * 1.5; dropGlow.position.set(58.6, 3.5, -31);
  }
  // --- the dust spill (S6): the canvas halves split apart, pale tan dust
  // puffs drift DOWN and the pile on the deck grows. Dust, NOT water: tan,
  // powdery, slow, falling straight down.
  if (S.id === 'dust') {
    const k = S.dustK;
    preserverGroup.userData.halfL.position.x = -0.11 - k * 0.09;
    preserverGroup.userData.halfR.position.x = 0.11 + k * 0.09;
    preserverGroup.userData.halfL.rotation.z = k * 0.25;
    preserverGroup.userData.halfR.rotation.z = -k * 0.25;
    for (const m of preserverGroup.userData.dust) {
      // each puff falls from the split canvas to the deck, staggered by phase
      const cyc = (((m.userData.baseY - f * 0.02 * (1 + k)) % 1.0) + 1.0) % 1.0;
      m.position.y = 2.05 + cyc * 0.6; // falls from the split canvas (y 2.65) to the deck
      m.position.x = m.userData.baseX + Math.sin(f * 0.08 + m.userData.phase) * 0.06;
      m.material.opacity = k * 0.85;
      m.scale.setScalar(0.3 + (1 - cyc) * 0.25);
    }
    const pile = preserverGroup.userData.dustPile;
    pile.scale.set(0.12 + k * 0.35, 0.02 + k * 0.12, 0.12 + k * 0.35);
    pile.material.opacity = 0.3 + k * 0.7;
  }
  // --- the map steamer (S7): streaks along the dotted route toward the island
  // Round G: the old timing (S.mapShipK, smootherstep f597–676 from story.js)
  // has ~zero velocity for the first ~25 frames — f597/f614 were a frozen
  // map and the steamer only entered at ~f623 (freezedetect 0.567 s at
  // 19.9–20.47 s). The run now starts 80 frames before the cut at a
  // CONSTANT rate, so the steamer is already fully in frame at f597
  // (k≈0.50) and visibly moving from frame one. It follows the DRAWN
  // dotted route (quadratic bezier through the canvas route points,
  // mapped to world coords) instead of the old straight lerp, which cut
  // up to ~2 m inside the curve. The bow yaws with the route tangent.
  // S.mapShipK (story.js) is no longer consumed for positioning.
  // Round G, 2nd pass: the first fix ended the route at the island's
  // shore (3.28,-63.93) — but the bow, its flame, the mast and the tall
  // smoke puff project ~2–3 m north of the ship, and at f676 they sat
  // over "ISLAND" (the N/D unreadable). The route now ends ~2.6 m short
  // of the drawn end, the bow ~0.2 m off the island's south shore, so the
  // full "NORTH BROTHER ISLAND" label stays clear.
  if (S.id === 'map') {
    const k = clamp01((f - 517) / (676 - 517));
    // canvas route: pier (300,640) → ctrl (480,420) → island (640,190);
    // canvas (px,py) → world x = -15 + 30*px/1024, z = -70 + 20*py/700.
    // P1 is the route end pulled ~2.6 m short along the route (3.0,-62.06
    // vs the drawn end 3.75,-64.57) so the bow stops just off the shore.
    const P0 = [-6.21, -51.71], C = [-0.94, -58.0], P1 = [3.0, -62.06];
    const q = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
    const rx = q(P0[0], C[0], P1[0], k), rz = q(P0[1], C[1], P1[1], k);
    const tx = 2 * (1 - k) * (C[0] - P0[0]) + 2 * k * (P1[0] - C[0]);
    const tz = 2 * (1 - k) * (C[1] - P0[1]) + 2 * k * (P1[1] - C[1]);
    mapSteamerGroup.position.set(rx, 2.1, rz);
    mapSteamerGroup.rotation.y = Math.atan2(-tz, tx); // bow along the route tangent
    setFlames(mapFlames, 0.9, -0.3);
    setSmoke(mapSmoke, 0.5); // thinner: the smoke kept covering the island label
    mapSteamer.flag.rotation.y = Math.sin(f * 0.15) * 0.25;
  } else {
    setFlames(mapFlames, 0, 0);
    setSmoke(mapSmoke, 0);
  }
  // --- the wreck (S9): smoke wisps off the blackened hull; the tugs bob
  if (S.id === 'grounded') {
    setSmoke(wreckSmoke, 0.35);
    setSmoke(tugSmoke1, 0.4);
    setSmoke(tugSmoke2, 0.4);
    tug1.position.y = 1.9 + Math.sin(f * 0.2) * 0.08;
    tug2.position.y = 1.9 + Math.sin(f * 0.2 + 1.5) * 0.08;
    tug1.rotation.z = Math.sin(f * 0.15) * 0.02;
    tug2.rotation.z = Math.sin(f * 0.15 + 1) * 0.02;
  } else {
    setSmoke(wreckSmoke, 0);
    setSmoke(tugSmoke1, 0);
    setSmoke(tugSmoke2, 0);
  }
  // --- the street (S11): the leaf drifts across the cobbles, the curtain twitches
  if (S.id === 'street') {
    const k = S.leafK;
    const leaf = streetGroup.userData.leaf;
    leaf.position.x = 113 + k * 9;
    leaf.position.z = 31.5 + Math.sin(f * 0.2) * 0.8;
    leaf.rotation.z = f * 0.05;
    streetGroup.userData.curtain.rotation.z = Math.sin(f * 0.3) * 0.04;
    streetGroup.userData.curtain.position.x = 116.2 + Math.sin(f * 0.3) * 0.03;
  }
  // --- the engine clouds drift; hidden indoors (they are scene-level, not per-set)
  const outdoor = !['lamproom', 'dust', 'prison'].includes(S.id);
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    if (!c.visible) continue;
    const storm = ['fireDeck', 'fireDay'].includes(S.light);
    c.material.opacity = storm ? 0.6 : 0.55;
    c.material.color.set(storm ? '#8a7a6a' : '#ffffff');
  }
  // diegetic text: "15 June 1904" (S1), "≈1,021 died (estimated)" (S9)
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
  trackBoard(dateBoard, S.id === 'pier');
  trackBoard(tollBoard, S.id === 'grounded');
  // warm fill light: the Lamp Room flame, the deck fire, the cell window,
  // the island sun, the street lamps
  if (S.id === 'lamproom') { /* dropGlow set above, by flameK */ }
  else if (S.id === 'crew' || S.id === 'lifeboats') { dropGlow.intensity = 1.8; dropGlow.position.set(5, 4.5, -3); }
  else if (S.id === 'burningship') { dropGlow.intensity = 2.0; dropGlow.position.set(S.shipX, 5, -5); }
  else if (S.id === 'grounded') { dropGlow.intensity = 1.2; dropGlow.position.set(-60, 6, -20); }
  else if (S.id === 'prison') { dropGlow.intensity = 1.0; dropGlow.position.set(-60, 4.5, 28); }
  else if (S.id === 'dust') { dropGlow.intensity = 1.2; dropGlow.position.set(60, 4, 30); }
  else if (S.id === 'pier') { dropGlow.intensity = 1.2; dropGlow.position.set(0, 6, 2); }
  else if (S.id === 'deck') { dropGlow.intensity = 1.0; dropGlow.position.set(0, 5, -3); }
  else if (S.id === 'map') { dropGlow.intensity = 1.0; dropGlow.position.set(0, 8, -60); }
  else if (S.id === 'street') { dropGlow.intensity = 1.0; dropGlow.position.set(120, 5, 30); }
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


