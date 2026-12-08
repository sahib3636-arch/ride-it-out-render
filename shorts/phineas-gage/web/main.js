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

// ---- S1 rodsky ----
const gRodSky=grp(0,0);let rod1,birds1=[];
{ground(gRodSky,70,60,pgGrass,0,-8);ground(gRodSky,34,16,pgDirt,0,1,DECK+0.02);
 hill(gRodSky,-13,-24,13,7,pgHillF);hill(gRodSky,12,-27,15,8.5,pgHill);hill(gRodSky,0,-34,18,9,pgHillF);
 for(const[x,z,s]of[[-8,-12,1.3],[-10,-6,1],[9,-11,1.4],[11,-5,1],[-6,-16,1.6],[7,-17,1.5]])pine(gRodSky,x,z,s);
 // rocky cut walls
 for(const sd of[-1,1])for(let i=0;i<5;i++)rock(gRodSky,sd*(5.2+i*0.7),DECK+0.8+i*0.55,-4-i*1.6,1.7-i*0.15,i%2?pgRockD:pgRock);
 rails(gRodSky,0,-1.5,26,0.06);
 barrel(gRodSky,-4.2,2.2);barrel(gRodSky,-3.4,2.8,0.9);crate(gRodSky,4.4,DECK,2.4,1.1,0.3);crate(gRodSky,4.5,DECK+1.0,2.4,0.85,-0.2);
 tufts(gRodSky,26,9,3);
 for(let i=0;i<9;i++)pine(gRodSky,-11+i*2.7,-14.5-(i%2)*1.6,0.85+(i%3)*0.18);
 rod1=makeRod(3.4);gRodSky.add(rod1);
 for(let i=0;i<8;i++)birds1.push(bird(gRodSky,0,10,-6,1));
}
// ---- S2 cart ----
const gCart=grp(60,0);let dust2;
{ground(gCart,70,60,pgGrass,0,-8);ground(gCart,26,11,pgDirt,0,-0.5,DECK+0.02);
 hill(gCart,-12,-24,13,7,pgHillF);hill(gCart,13,-26,15,8,pgHill);
 for(const[x,z,s]of[[-8,-10,1.3],[9,-10,1.4],[-10,-4,1],[10.5,-4,1.1]])pine(gCart,x,z,s);
 fence(gCart,-6.5,-5,9,0.15);fence(gCart,7,-5.5,8,-0.1);pine(gCart,-3.9,-9.5,1.45);pine(gCart,4.0,-9.5,1.5);pine(gCart,0.7,-12,1.7);
 rails(gCart,0,-7,26,0);
 // cart centre-left, Gage seated behind its front side
 const cart=new THREE.Group();cart.position.set(-0.8,DECK,0.4);gCart.add(cart);
 add(tbox(3.6,0.18,1.9,1),pgWood,0,1.05,0,cart);
 add(tbox(3.6,0.75,0.12,1),pgWood,0,1.45,0.95,cart); // front side hides seated legs
 add(tbox(3.6,0.75,0.12,1),pgWoodD,0,1.45,-0.95,cart);
 for(const sd of[-1,1])add(tbox(0.12,0.75,1.9,1),pgWood,sd*1.8,1.45,0,cart);
 add(tbox(1.5,0.35,1.2,1),pgHay,-1.0,1.35,0,cart,{cast:false}); // hay
 add(tbox(1.1,0.3,1.0,1),pgCream,0.9,1.3,-0.2,cart,{cast:false}); // blanket roll
 wheel(cart,-1.25,0.78,1.02,0.78);wheel(cart,1.25,0.78,1.02,0.78);
 strut([1.8,0.95,0.55],[2.75,0.5,0.7],0.05,pgWoodD,cart);strut([1.8,0.95,-0.55],[2.75,0.5,-0.7],0.05,pgWoodD,cart);
 barrel(gCart,-2.65,3.1);crate(gCart,3.1,DECK,-1.5,1.1,0.2);
 crate(gCart,1.95,DECK,3.0,0.75,-0.15);rock(gCart,1.45,DECK+0.14,4.5,0.3,pgRockD);
 for(let i=0;i<3;i++)add(tbox(1.15,0.14,0.34,1),pgWoodD,-1.0,DECK+0.1+i*0.16,4.55,gCart,{cast:false});
 // diegetic text mounted on cart front side, fully in frame
 wallSign('VERMONT 1848',1.95,0.55,0.15,DECK+1.58,1.62,gCart);
 // tools leaning
 strut([-4.9,DECK,1.2],[-4.3,DECK+1.5,0.8],0.04,pgWoodD,gCart);
 add(tbox(0.5,0.09,0.09,1),pgIron,-4.28,DECK+1.52,0.78,gCart,{cast:false});
 tufts(gCart,18,10,5);
 dust2=dustPuffs(gCart,[[-2.2,DECK+0.55,3.2,1.2],[2.6,DECK+0.5,2.4,1.0],[-0.4,DECK+0.4,4.0,1.3]]);
}
// ---- S3 hills ----
const gHills=grp(120,0);let barrow3,pick3;
{ground(gHills,80,65,pgGrass,0,-10);ground(gHills,30,10,pgDirt,0,-1.5,DECK+0.02);
 hill(gHills,-16,-28,16,9,pgHillF);hill(gHills,4,-34,20,11,pgHill);hill(gHills,18,-27,14,8,pgHillF);hill(gHills,-4,-22,11,5.5,pgHill);
 for(const[x,z,s]of[[-11,-13,1.5],[-8,-17,1.8],[12,-14,1.6],[15,-9,1.2],[-14,-7,1.1],[8,-19,1.9]])pine(gHills,x,z,s);
 houseBack(gHills,-7.5,-13,4.6,3.0,pgWall2);
 fence(gHills,-7,-6,10,0.1);fence(gHills,8.5,-6.5,9,-0.08);
 rails(gHills,0,0.9,30,0.03);
 // rock face right-back where Gage works
 for(let i=0;i<6;i++)rock(gHills,2.1+i*0.68,DECK+0.65+(i%3)*0.75,-4.9-(i%2)*0.8,1.35,i%2?pgRockD:pgRock);
 barrel(gHills,2.45,3.0);crate(gHills,-2.65,DECK,3.3,0.95,0.3);crate(gHills,-2.6,DECK+0.86,3.3,0.72,0);
 rock(gHills,-2.0,DECK+0.25,4.7,0.5);rock(gHills,1.85,DECK+0.16,4.8,0.34,pgRockD);rock(gHills,0.6,DECK+0.16,4.2,0.34);
 strut([-1.35,DECK,4.3],[-0.9,DECK+1.25,4.0],0.04,pgWoodD,gHills);add(tbox(0.32,0.4,0.06,1),pgIronL,-1.37,DECK+0.2,4.32,gHills,{cast:false});
 for(let i=0;i<4;i++)add(tbox(1.1,0.14,0.34,1),pgWoodD,1.35,DECK+0.1+i*0.16,4.25,gHills,{cast:false});
 // wheelbarrow (animated with walking worker)
 barrow3=new THREE.Group();gHills.add(barrow3);
 add(tbox(1.25,0.42,0.8,1),pgWood,0,0.55,0,barrow3);
 add(new THREE.SphereGeometry(0.42,9,7),pgRockD,0,0.82,0,barrow3,{cast:false}).scale.y=0.6;
 wheel(barrow3,0.72,0.3,0,0.3).rotation.y=Math.PI/2;
 strut([-0.55,0.55,0.3],[-1.25,0.75,0.42],0.035,pgWoodD,barrow3);strut([-0.55,0.55,-0.3],[-1.25,0.75,-0.42],0.035,pgWoodD,barrow3);
 // pick swinging near Gage
 pick3=new THREE.Group();pick3.position.set(2.15,DECK+1.7,-3.3);gHills.add(pick3);
 strut([0,0,0],[0.95,-0.55,0],0.04,pgWoodD,pick3);
 const pk=add(tbox(0.75,0.09,0.09,1),pgIron,1.05,-0.6,0,pick3,{cast:false});pk.rotation.z=0.7;
 tufts(gHills,30,12,7);flowers(gHills,14,9);
}
// ---- S4 packing ----
const gPack=grp(180,0);let tamp4,smoke4,hats4=[];
{ground(gPack,60,50,pgGrass,0,-6);ground(gPack,24,18,pgDirt,0,0,DECK+0.02);
 hill(gPack,-13,-24,13,7,pgHillF);hill(gPack,13,-25,14,8,pgHill);
 for(const[x,z,s]of[[-9,-10,1.4],[9.5,-10,1.4],[-11,-4,1],[11,-4,1.1]])pine(gPack,x,z,s);
 // big rock slab centre with drilled hole
 const slab=add(tbox(5.6,1.1,4.4,7),pgRock,0,DECK+0.55,-1,gPack);slab.rotation.y=0.08;
 for(let i=0;i<8;i++)rock(gPack,Math.sin(i*2.4)*5.0,DECK+0.35,-1.6+Math.cos(i*2.4)*3.4,0.5+(i%3)*0.18,i%2?pgRockD:pgRock);
 const hole=add(new THREE.CylinderGeometry(0.34,0.34,0.1,18),pgDark,0,DECK+1.12,-1,gPack,{cast:false});
 const rim=add(new THREE.TorusGeometry(0.4,0.09,8,20),pgRockD,0,DECK+1.12,-1,gPack,{cast:false});rim.rotation.x=Math.PI/2;
 // powder keg + fuse + tools
 barrel(gPack,-3.35,1.7,1.05);add(tbox(0.5,0.12,0.5,1),pgRed,-3.35,DECK+0.95,1.7,gPack,{cast:false});
 const fuse=add(new THREE.TorusGeometry(0.3,0.04,6,22),pgDark,1.9,DECK+1.14,0.4,gPack,{cast:false});fuse.rotation.x=Math.PI/2;
 strut([1.55,DECK+1.12,0.15],[0.35,DECK+1.12,-0.85],0.03,pgDark,gPack);
 crate(gPack,2.75,DECK,2.5,1.0,0.25);barrel(gPack,-3.6,3.0,0.9);
 strut([2.9,DECK,0.9],[3.7,DECK+1.35,0.5],0.04,pgWoodD,gPack); // shovel handle
 add(tbox(0.34,0.45,0.06,1),pgIronL,2.86,DECK+0.2,0.94,gPack,{cast:false});
 // tamping rod vertical over hole (animated bob, then burst)
 tamp4=makeRod(2.9);tamp4.rotation.z=Math.PI/2-0.18;tamp4.position.set(0,DECK+2.5,-1);gPack.add(tamp4);
 smoke4=dustPuffs(gPack,[[0,DECK+1.9,-1,2.2],[-1.2,DECK+1.6,-0.4,1.6],[1.2,DECK+1.6,-1.6,1.6]]);
 for(const hx of[-3.4,3.4]){const h=new THREE.Group();h.position.set(hx,DECK+2.1,2.6);gPack.add(h);
   add(new THREE.CylinderGeometry(0.42,0.46,0.07,16),pgHay,0,0,0,h,{cast:false});
   add(new THREE.SphereGeometry(0.26,10,7),pgHay,0,0.1,0,h,{cast:false}).scale.y=0.65;h.scale.setScalar(0.55);hats4.push(h);}
 tufts(gPack,20,10,9);
}
// ---- S5 rodarc ----
const gArc=grp(0,60);let rod5,smoke5,hats5=[];
{ground(gArc,70,60,pgGrass,0,-8);ground(gArc,32,16,pgDirt,0,1,DECK+0.02);
 hill(gArc,-13,-24,13,7,pgHillF);hill(gArc,12,-27,15,8.5,pgHill);
 for(const[x,z,s]of[[-8,-12,1.3],[9,-11,1.4],[-10,-5,1],[10.5,-5,1.1]])pine(gArc,x,z,s);
 for(const sd of[-1,1])for(let i=0;i<4;i++)rock(gArc,sd*(5.4+i*0.7),DECK+0.8+i*0.5,-4.5-i*1.5,1.6-i*0.15,i%2?pgRockD:pgRock);
 rails(gArc,0,-2,26,0.04);
 barrel(gArc,-4.8,3.0);crate(gArc,5.0,DECK,2.6,1.1,-0.2);crate(gArc,-5.6,DECK,-0.5,1.0,0.3);
 for(let i=0;i<9;i++)pine(gArc,-11+i*2.7,-14.5-(i%2)*1.6,0.85+(i%3)*0.18);
 smoke5=dustPuffs(gArc,[[-3.2,DECK+2.2,-3.2,3.0],[-2.2,DECK+3.4,-3.6,2.4],[-4.0,DECK+1.4,-2.6,2.0]]);
 rod5=makeRod(3.4);gArc.add(rod5);
 for(const hx of[-1.8,2.2]){const h=new THREE.Group();h.position.set(hx,DECK+2.6,2.4);gArc.add(h);
   add(new THREE.CylinderGeometry(0.42,0.46,0.07,16),pgHay,0,0,0,h,{cast:false});
   add(new THREE.SphereGeometry(0.26,10,7),pgHay,0,0.1,0,h,{cast:false}).scale.y=0.65;h.scale.setScalar(0.55);hats5.push(h);}
 tufts(gArc,22,10,11);
}
// ---- S6 field ----
const gField=grp(60,60);let rod6,tufts6;
{ground(gField,75,62,pgGrass,0,-8);
 hill(gField,-14,-26,15,8,pgHillF);hill(gField,13,-28,16,9,pgHill);hill(gField,0,-36,19,10,pgHillF);
 for(const[x,z,s]of[[-9,-13,1.5],[10,-13,1.5],[-12,-6,1.1],[12,-6,1.2],[6,-18,1.8]])pine(gField,x,z,s);
 leafy(gField,-7.5,-9,1.1);leafy(gField,8,-8,1.0);
 fence(gField,0,-6,20,0.02);
 // distant rock cut left-back (where it came from)
 for(let i=0;i<4;i++)rock(gField,-8.5+i*0.8,DECK+0.7+i*0.4,-9-i,1.4,i%2?pgRockD:pgRock);
 // mound + upright rod centre
 const mound=add(new THREE.SphereGeometry(1.15,14,10),pgDirt,0,DECK-0.55,-1.5,gField,{cast:false});mound.scale.y=0.62;
 rod6=makeRod(3.0);rod6.position.set(0,DECK+1.55,-1.5);rod6.rotation.z=Math.PI/2-0.1;gField.add(rod6);
 // sign front-right
 for(const px of[0.05,1.65])add(tbox(0.13,1.45,0.13,1),pgWoodD,px,DECK+0.72,1.15,gField);
 wallSign('80 FEET AWAY',1.9,0.55,0.85,DECK+1.5,1.23,gField);
 barrel(gField,-2.9,2.6,0.9);crate(gField,-3.5,DECK,1.5,0.95,0.3);
 rock(gField,-1.9,DECK+0.14,4.2,0.32);rock(gField,2.0,DECK+0.12,4.5,0.28,pgRockD);rock(gField,0.5,DECK+0.1,4.9,0.24);
 for(let i=0;i<9;i++)pine(gField,-11+i*2.7,-15.5-(i%2)*1.6,0.85+(i%3)*0.18);
 tufts6=tufts(gField,42,11,13);flowers(gField,26,9);
 for(const[fx,fz,fc]of[[-1.5,3.8,'#e86a8a'],[-0.7,4.6,'#f2d24a'],[0.9,4.1,'#ffffff'],[1.55,4.9,'#c96ad8'],[-1.25,5.3,'#f2d24a']]){
  add(new THREE.SphereGeometry(0.07,8,6),toon({color:fc}),fx,DECK+0.3,fz,gField,{cast:false});
  add(new THREE.CylinderGeometry(0.02,0.02,0.34,5),pgPine,fx,DECK+0.17,fz,gField,{cast:false});
  const tf=add(new THREE.ConeGeometry(0.13,0.44,6),pgPine2,fx+0.32,DECK+0.22,fz+0.15,gField,{cast:false});tf.userData.phase=fx*3;tufts6.push(tf);}
}
// ---- S7 doctor / inn ----
const gDoc=grp(120,60);let smoke7;
{ground(gDoc,70,58,pgGrass,0,-8);ground(gDoc,28,11,pgDirt,0,-0.5,DECK+0.02);
 hill(gDoc,-14,-27,14,8,pgHillF);hill(gDoc,14,-28,15,8.5,pgHill);
 for(const[x,z,s]of[[-10,-11,1.4],[10.5,-11,1.4],[-12,-4,1.1]])pine(gDoc,x,z,s);
 const inn=houseBack(gDoc,0,-6.2,11.5,5.4,pgWall);
 // porch: deck, posts, roof slab
 add(tbox(9.5,0.22,2.6,2),pgWood,0,DECK+0.55,-4.3,gDoc);
 for(const px of[-4.4,-1.5,1.5,4.4])add(tbox(0.16,3.0,0.16,1),pgWoodD,px,DECK+2.1,-3.2,gDoc);
 const proof=add(tbox(10,0.14,3.0,2),pgRoof,0,DECK+3.7,-4.4,gDoc);proof.rotation.x=0.16;
 add(tbox(2.6,0.62,0.1,1),pgWoodD,0,DECK+4.35,-5.9,gDoc,{cast:false}); // blank inn board, no text
 smoke7=dustPuffs(gDoc,[[3.45,DECK+7.6,-7.7,1.7],[3.9,DECK+8.5,-8.0,2.1]]);
 // bench Gage sits on + doctor bag
 add(tbox(2.4,0.16,0.85,1),pgWood,-1.1,DECK+0.72,0.9,gDoc);
 for(const bx of[-2.1,-0.1])add(tbox(0.14,0.72,0.7,1),pgWoodD,bx,DECK+0.36,0.9,gDoc);
 add(tbox(2.4,0.5,0.1,1),pgWood,-1.1,DECK+1.25,0.45,gDoc,{cast:false});
 add(tbox(2.4,0.78,0.1,1),pgWood,-1.1,DECK+0.39,1.32,gDoc);
 const bag=new THREE.Group();bag.position.set(1.25,DECK,2.55);bag.scale.setScalar(0.9);gDoc.add(bag);
 add(tbox(0.95,0.62,0.5,1),toon({color:'#4a2e1e'}),0,0.31,0,bag);
 const bh=add(new THREE.TorusGeometry(0.3,0.045,6,16,Math.PI),pgDark,0,0.62,0,bag,{cast:false});
 add(tbox(0.2,0.14,0.06,1),brassMat,0,0.42,0.28,bag,{cast:false});
 barrel(gDoc,-2.9,3.1);barrel(gDoc,3.1,2.7,0.95);crate(gDoc,2.5,DECK,3.7,0.85,0.25);
 rock(gDoc,-1.55,DECK+0.12,4.7,0.27);rock(gDoc,1.6,DECK+0.11,4.9,0.25,pgRockD);
 fence(gDoc,-7.5,-3,7,0.35);tufts(gDoc,16,11,15);
}
// ---- S8 porch ----
const gPorch=grp(180,60);let wagon8,wagonWheels=[],wagonHorse;
{ground(gPorch,72,60,pgGrass,0,-8);ground(gPorch,30,7.5,pgDirt,0,1.1,DECK+0.02);
 hill(gPorch,-15,-28,15,8,pgHillF);hill(gPorch,15,-29,16,9,pgHill);
 houseBack(gPorch,0,-6.4,11,5.6,pgWall2);
 houseBack(gPorch,-9.8,-8.5,5.2,3.6,pgWall);houseBack(gPorch,10,-8.5,5.2,3.6,pgWall2);
 for(const[x,z,s]of[[-7,-11,1.4],[7.5,-11,1.4]])pine(gPorch,x,z,s);
 leafy(gPorch,-6.2,-3.5,1.15);
 // porch deck at card feet y2.85, posts, roof, rail
 add(tbox(10.5,0.85,2.9,2),pgWood,0,DECK+0.43,-4.6,gPorch);
 for(const px of[-5,-1.7,1.7,5])add(tbox(0.17,3.1,0.17,1),pgWoodD,px,DECK+2.35,-3.35,gPorch);
 const proof=add(tbox(11,0.15,3.3,2),pgRoof,0,DECK+4.0,-4.7,gPorch);proof.rotation.x=0.15;
 add(tbox(10.5,0.1,0.1,1),pgWoodD,0,DECK+1.75,-3.3,gPorch,{cast:false});
 for(let i=0;i<14;i++)add(tbox(0.07,0.85,0.07,1),pgWood,-4.9+i*0.75,DECK+1.3,-3.3,gPorch,{cast:false});
 // board with text on rail centre
 wallSign('NO LONGER GAGE',2.65,0.64,-0.1,DECK+1.58,-3.18,gPorch);
 barrel(gPorch,-3.6,2.2);crate(gPorch,3.7,DECK,2.0,0.95,-0.2);crate(gPorch,-1.25,DECK,4.9,0.65,0.2);
 rock(gPorch,1.95,DECK+0.12,5.0,0.27);rock(gPorch,-0.9,DECK+0.1,5.4,0.23,pgRockD);
 fence(gPorch,-7.5,0.5,6,0.5);flowers(gPorch,16,9);tufts(gPorch,18,11,17);
 // passing wagon front (animated x)
 wagon8=new THREE.Group();wagon8.position.set(-7.35,DECK,1.55);wagon8.scale.setScalar(0.48);gPorch.add(wagon8);
 add(tbox(2.7,0.75,1.5,1),pgWood,-1.4,1.15,0,wagon8);
 add(tbox(2.7,0.5,0.1,1),pgWoodD,-1.4,1.65,0.75,wagon8);
 add(tbox(1.6,0.45,1.1,1),pgHay,-1.6,1.75,0,wagon8,{cast:false});
 wagonWheels=[wheel(wagon8,-2.3,0.62,0.82,0.62),wheel(wagon8,-0.5,0.62,0.82,0.62)];
 strut([0,1.0,0.4],[1.7,1.15,0.35],0.04,pgWoodD,wagon8);strut([0,1.0,-0.4],[1.7,1.15,-0.35],0.04,pgWoodD,wagon8);
 wagonHorse=horse(wagon8,3.1,0,0.92,'#5a4030');
}
// ---- S9 office interior ----
const gOffice=grp(0,120);let pendulum9,minute9,curtain9,motes9=[];
{ // floor, back + side walls, ceiling (complete interior)
 ground(gOffice,13,15,pgWood,0,0,DECK);
 add(tbox(13,5.6,0.35,2),pgWall2,0,DECK+2.8,-4.6,gOffice);
 for(const sd of[-1,1])add(tbox(0.35,5.6,13,2),pgWall,sd*5.6,DECK+2.8,0.5,gOffice);
 add(tbox(13,0.3,14,2),pgCream,0,DECK+5.55,0.2,gOffice,{cast:false});
 for(const bx of[-3.6,0,3.6])add(tbox(0.28,0.34,13,1),pgWoodD,bx,DECK+5.3,0.2,gOffice,{cast:false});
 // rug
 const rug=add(new THREE.PlaneGeometry(5.6,4.2),texM(P.rugPattern(40),1,1),0,DECK+0.03,0.6,gOffice,{cast:false});rug.rotation.x=-Math.PI/2;
 // window left on back wall with daylight + curtains
 add(tbox(2.0,2.7,0.12,1),pgWoodD,-3.4,DECK+3.1,-4.38,gOffice,{cast:false});
 const win=add(tbox(1.75,2.45,0.06,1),pgWinDay,-3.4,DECK+3.1,-4.3,gOffice,{cast:false});win.userData.ndSkip=true;
 add(tbox(0.08,2.45,0.05,1),pgWoodD,-3.4,DECK+3.1,-4.24,gOffice,{cast:false});
 add(tbox(1.75,0.08,0.05,1),pgWoodD,-3.4,DECK+3.1,-4.24,gOffice,{cast:false});
 curtain9=new THREE.Group();curtain9.position.set(-4.35,DECK+4.45,-4.2);gOffice.add(curtain9);
 add(tbox(0.55,2.7,0.08,1),curtainMat,0,-1.35,0,curtain9,{cast:false});
 add(tbox(0.55,2.7,0.08,1),curtainMat,1.9,-1.35,0,curtain9,{cast:false});
 // pendulum clock centre-left back wall
 const clock=new THREE.Group();clock.position.set(-0.9,DECK+3.55,-4.32);gOffice.add(clock);
 add(tbox(0.95,2.5,0.22,1),pgWoodD,0,0,0,clock);
 const face=add(new THREE.CylinderGeometry(0.38,0.38,0.08,24),pgCream,0,0.82,0.14,clock,{cast:false});face.rotation.x=Math.PI/2;
 minute9=new THREE.Group();minute9.position.set(0,0.82,0.2);clock.add(minute9);
 add(tbox(0.05,0.34,0.03,1),pgDark,0,0.15,0,minute9,{cast:false});
 const hour=add(tbox(0.06,0.24,0.03,1),pgDark,0.07,0.9,0.2,clock,{cast:false});hour.rotation.z=-0.9;
 pendulum9=new THREE.Group();pendulum9.position.set(0,0.35,0.14);clock.add(pendulum9);
 add(new THREE.CylinderGeometry(0.025,0.025,1.15,6),brassMat,0,-0.57,0,pendulum9,{cast:false});
 add(new THREE.CylinderGeometry(0.17,0.17,0.06,18),brassMat,0,-1.2,0,pendulum9,{cast:false}).rotation.x=Math.PI/2;
 // shelves with books right back wall
 for(let sh=0;sh<3;sh++){add(tbox(2.6,0.09,0.42,1),pgWoodD,3.6,DECK+2.2+sh*0.95,-4.25,gOffice,{cast:false});
   for(let i=0;i<8;i++)add(tbox(0.2,0.62+(i%3)*0.09,0.3,1),toon({color:['#7a2a2a','#2e4a6a','#3a6a3a','#8a6a2a','#5a3a6a'][i%5]}),2.55+i*0.27,DECK+2.58+sh*0.95,-4.25,gOffice,{cast:false});}
 // framed map (no text) centre back
 add(tbox(1.7,1.25,0.09,1),frameGoldMat,1.15,DECK+3.7,-4.4,gOffice,{cast:false});
 const map=add(tbox(1.5,1.05,0.05,1),new THREE.MeshBasicMaterial({map:P.tex(P.mapGround(65)),fog:true}),1.15,DECK+3.7,-4.33,gOffice,{cast:false});map.userData.ndSkip=true;
 // desk centre-right, papers, lamp, inkwell, chair
 const desk=new THREE.Group();desk.position.set(1.35,DECK,-1.7);gOffice.add(desk);
 add(tbox(3.4,0.16,1.5,1),pgWoodD,0,1.02,0,desk);
 add(tbox(3.4,0.95,0.14,1),pgWood,0,0.5,0.68,desk);
 for(const sd of[-1,1])add(tbox(0.16,1.0,1.4,1),pgWood,sd*1.6,0.5,0,desk);
 for(let i=0;i<4;i++){const pp=add(tbox(0.62,0.03,0.45,1),pgWhite,-0.9+i*0.55,1.13,0.15-(i%2)*0.35,desk,{cast:false});pp.rotation.y=i*0.35;}
 add(new THREE.CylinderGeometry(0.09,0.12,0.16,10),pgDark,1.25,1.18,0.3,desk,{cast:false});
 const lamp=new THREE.Group();lamp.position.set(-1.35,1.1,-0.35);desk.add(lamp);
 add(new THREE.CylinderGeometry(0.16,0.2,0.1,12),brassMat,0,0.05,0,lamp,{cast:false});
 add(new THREE.CylinderGeometry(0.035,0.035,0.5,8),brassMat,0,0.34,0,lamp,{cast:false});
 const shade=add(new THREE.ConeGeometry(0.34,0.34,14,1,true),toon({color:'#2e6a4a'}),0,0.68,0,lamp,{cast:false});
 add(tbox(0.75,0.12,0.75,1),pgWoodD,1.35,DECK+0.62,-3.15,gOffice); // boss chair seat behind desk
 add(tbox(0.75,1.15,0.12,1),pgWoodD,1.35,DECK+1.25,-3.5,gOffice);
 // hat in Gage's hands (prop at belly)
 const hat=new THREE.Group();hat.position.set(-1.5,DECK+1.08,1.25);hat.scale.setScalar(0.62);gOffice.add(hat);
 add(new THREE.CylinderGeometry(0.4,0.44,0.06,16),toon({color:'#5a4632'}),0,0,0,hat,{cast:false});
 add(new THREE.SphereGeometry(0.25,10,7),toon({color:'#5a4632'}),0,0.09,0,hat,{cast:false}).scale.y=0.65;
 // stove + coal scuttle left, coat stand right
 add(new THREE.CylinderGeometry(0.42,0.48,1.15,14),pgIron,-4.5,DECK+0.58,-2.8,gOffice);
 add(new THREE.CylinderGeometry(0.13,0.13,3.6,10),pgIron,-4.5,DECK+2.9,-2.8,gOffice,{cast:false});
 barrel(gOffice,-3.7,-2.2,0.8);
 strut([4.7,DECK,-1.5],[4.7,DECK+2.0,-1.5],0.05,pgWoodD,gOffice);
 for(let i=0;i<4;i++)strut([4.7,DECK+1.85,-1.5],[4.7+Math.cos(i*1.57)*0.42,DECK+2.05,-1.5+Math.sin(i*1.57)*0.42],0.03,pgWoodD,gOffice);
 for(let i=0;i<10;i++){const m=add(new THREE.SphereGeometry(0.035,6,5),
   new THREE.MeshBasicMaterial({color:'#ffe8c0',transparent:true,opacity:0.6,fog:false}),
   -2.5+i*0.55,DECK+2.2+(i%3)*0.7,-1.5+(i%4)*0.8,gOffice,{cast:false});
   m.userData.ndSkip=true;m.userData.phase=i*1.7;motes9.push(m);}
}
// ---- S10 chile stagecoach ----
const gChile=grp(60,120);let coach10,coachWheels=[],horses10=[],dust10;
{ground(gChile,85,65,pgSand,0,-8);ground(gChile,60,9,pgDirt,0,1.2,DECK+0.02);
 // Andes: snow-capped cones
 for(const[x,z,r,h]of[[-20,-34,15,17],[-4,-40,18,21],[13,-36,16,18],[27,-32,13,14]]){
   add(new THREE.ConeGeometry(r,h,9),toon({color:'#8a7a6e'}),x,DECK+h/2-1,z,gChile,{cast:false});
   add(new THREE.ConeGeometry(r*0.38,h*0.36,9),pgWhite,x,DECK+h-h*0.18-1,z,gChile,{cast:false});}
 for(const[x,z,r,h]of[[-12,-26,9,10],[6,-28,10,11],[20,-25,8,8]])add(new THREE.ConeGeometry(r,h,8),toon({color:'#77685c'}),x,DECK+h/2-1,z,gChile,{cast:false});
 hill(gChile,-16,-20,12,5,toon({color:'#b09868'}));hill(gChile,17,-21,13,5.5,toon({color:'#a8905e'}));
 const cactus=(x,z,s=1)=>{const g=new THREE.Group();g.position.set(x,DECK,z);gChile.add(g);const cm=toon({color:'#3a7a44'});
   add(new THREE.CylinderGeometry(0.22*s,0.26*s,2.2*s,10),cm,0,1.1*s,0,g);
   for(const sd of[-1,1]){add(new THREE.CylinderGeometry(0.13*s,0.13*s,0.8*s,8),cm,sd*0.48*s,1.35*s,0,g).rotation.z=sd*0.5;
     add(new THREE.CylinderGeometry(0.12*s,0.12*s,0.75*s,8),cm,sd*0.68*s,1.8*s,0,g);}};
 cactus(-9,-4,1.15);cactus(12.5,-6,1.3);cactus(-13,3.5,0.9);cactus(13.5,4,1.0);cactus(6,-8,0.85);
 for(let i=0;i<10;i++)rock(gChile,Math.sin(i*3.1)*13,DECK+0.3,-6+Math.cos(i*2.2)*7,0.45+(i%3)*0.25,pgRockD);
 tufts(gChile,24,14,19);
 // coach group animated x 58->65 world (local -2->5); Gage card sits at driver box (local coach x+1.9)
 coach10=new THREE.Group();coach10.position.set(-2,DECK,1.2);coach10.scale.setScalar(0.88);gChile.add(coach10);
 const cab=new THREE.Group();cab.position.set(-1.9,0,0);coach10.add(cab);
 add(tbox(3.1,1.9,1.85,2),pgRed,0,1.95,0,cab);
 add(tbox(3.35,0.22,2.05,1),pgWoodD,0,3.0,0,cab);
 add(tbox(2.6,0.4,1.6,1),pgWoodD,0,3.3,0,cab,{cast:false}); // luggage on roof
 crate(cab,-0.7,3.5,0,0.8,0.15);
 for(const wx of[-0.85,0.85]){add(tbox(0.95,0.95,0.08,1),pgWoodD,wx,2.25,0.95,cab,{cast:false});
   const win=add(tbox(0.78,0.78,0.05,1),pgWinDay,wx,2.25,1.0,cab,{cast:false});win.userData.ndSkip=true;}
 add(tbox(0.08,1.7,1.2,1),pgWoodD,1.58,1.9,0,cab,{cast:false});
 // driver box front of cabin
 add(tbox(1.15,0.18,1.7,1),pgWood,0.15,3.12,0,coach10);
 add(tbox(0.14,0.85,1.7,1),pgWood,-0.42,3.5,0,coach10,{cast:false});
 add(tbox(1.0,1.5,1.5,1),pgWoodD,0.15,2.3,0,coach10,{cast:false});
 add(tbox(0.7,0.12,1.5,1),pgWoodD,0.85,2.55,0,coach10,{cast:false});
 coachWheels=[wheel(coach10,-3.15,0.85,0.98,0.85),wheel(coach10,-0.55,0.58,0.98,0.58)];
 strut([0.7,1.55,0.45],[2.6,1.7,0.4],0.045,pgWoodD,coach10);strut([0.7,1.55,-0.45],[2.6,1.7,-0.4],0.045,pgWoodD,coach10);
 horses10=[horse(coach10,3.6,0.52,1.02,'#6a4a2e'),horse(coach10,3.75,-0.58,0.98,'#4a3428')];
 // reins from driver hands toward horses
 strut([0.55,3.15,0.75],[4.6,2.6,0.55],0.02,pgDark,coach10);
 dust10=dustPuffs(gChile,[[-6,DECK+0.8,1.4,2.2],[-8,DECK+1.1,0.8,2.8],[-4.5,DECK+0.6,2.0,1.7]]);
}
// ---- S11 museum ----
const gMuseum=grp(120,120);let caseRod;
{ground(gMuseum,14,16,pgMarble,0,0,DECK);
 add(tbox(14,6.0,0.35,2),pgWall2,0,DECK+3.0,-5.2,gMuseum);
 for(const sd of[-1,1])add(tbox(0.35,6.0,14,2),pgWall,sd*6.0,DECK+3.0,0.4,gMuseum);
 add(tbox(14,0.3,15,2),pgCream,0,DECK+5.95,0.2,gMuseum,{cast:false});
 for(const bx of[-3.8,0,3.8])add(tbox(0.3,0.36,14,1),pgWoodD,bx,DECK+5.68,0.2,gMuseum,{cast:false});
 const sky2=add(tbox(4.6,0.08,3.2,1),pgWinDay,0,DECK+5.78,-1.5,gMuseum,{cast:false});sky2.userData.ndSkip=true;
 // columns
 for(const cx of[-4.6,4.6])for(const cz of[-3.4,1.6]){
   add(new THREE.CylinderGeometry(0.34,0.4,5.4,14),pgMarble,cx,DECK+2.7,cz,gMuseum);
   add(tbox(0.95,0.32,0.95,1),pgCream,cx,DECK+5.45,cz,gMuseum,{cast:false});
   add(tbox(0.95,0.32,0.95,1),pgCream,cx,DECK+0.16,cz,gMuseum,{cast:false});}
 // paintings back wall
 for(const[px,col]of[[-3.6,'#5a7a9a'],[3.6,'#9a6a4a'],[-5.1,'#6a8a5a'],[5.1,'#7a5a7a']]){
   add(tbox(1.55,1.95,0.1,1),frameGoldMat,px,DECK+3.55,-4.98,gMuseum,{cast:false});
   add(tbox(1.32,1.72,0.06,1),toon({color:col}),px,DECK+3.55,-4.9,gMuseum,{cast:false});
   add(new THREE.SphereGeometry(0.34,10,8),pgHillF,px-0.25,DECK+3.25,-4.85,gMuseum,{cast:false}).scale.y=0.7;}
 // side pedestals with vases / busts
 for(const sd of[-1,1]){add(tbox(0.95,1.5,0.95,1),pgMarble,sd*4.0,DECK+0.75,-3.6,gMuseum);
   add(new THREE.CylinderGeometry(0.2,0.34,0.85,12),toon({color:sd<0?'#3a6a8a':'#9a4a3a'}),sd*4.0,DECK+1.95,-3.6,gMuseum,{cast:false});
   add(tbox(0.8,1.25,0.8,1),pgMarble,sd*4.2,DECK+0.63,0.6,gMuseum);
   add(new THREE.SphereGeometry(0.36,12,10),pgBone,sd*4.2,DECK+1.65,0.6,gMuseum,{cast:false}).scale.y=1.15;}
 // central pedestal + glass case: skull + long iron rod
 add(tbox(3.7,1.15,1.7,2),pgWoodD,0,DECK+0.58,-2.6,gMuseum);
 add(tbox(3.9,0.16,1.9,1),pgMarble,0,DECK+1.22,-2.6,gMuseum,{cast:false});
 add(tbox(3.3,0.14,1.35,1),pgRed,0,DECK+1.36,-2.6,gMuseum,{cast:false}); // case cloth
 const glass=add(tbox(3.5,2.05,1.55,1),pgGlass,0,DECK+2.42,-2.6,gMuseum,{cast:false});glass.userData.ndSkip=true;
 for(const ex of[-1.75,1.75])for(const ez of[-3.37,-1.83])add(tbox(0.09,2.1,0.09,1),brassMat,ex,DECK+2.42,ez,gMuseum,{cast:false});
 add(tbox(3.6,0.1,1.65,1),brassMat,0,DECK+3.48,-2.6,gMuseum,{cast:false});
 add(tbox(3.6,0.1,1.65,1),brassMat,0,DECK+1.38,-2.6,gMuseum,{cast:false});
 // cartoon skull left inside case
 const skull=new THREE.Group();skull.position.set(-0.95,DECK+1.95,-2.55);gMuseum.add(skull);
 const cr=add(new THREE.SphereGeometry(0.52,18,14),pgBone,0,0.18,0,skull);cr.scale.set(0.92,1.05,0.95);
 add(tbox(0.62,0.42,0.55,1),pgBone,0,-0.42,0.08,skull);
 for(const ex of[-0.2,0.2]){const eye=add(new THREE.SphereGeometry(0.14,10,8),pgDark,ex,0.12,0.44,skull,{cast:false});eye.scale.z=0.45;}
 const nose=add(new THREE.ConeGeometry(0.09,0.2,3),pgDark,0,-0.14,0.47,skull,{cast:false});nose.rotation.x=Math.PI;
 for(let i=0;i<5;i++)add(tbox(0.035,0.2,0.03,1),pgDark,-0.2+i*0.1,-0.5,0.37,skull,{cast:false}); // teeth lines
 add(tbox(0.8,0.35,0.8,1),pgWoodD,-0.95,DECK+1.55,-2.6,gMuseum,{cast:false}); // skull stand block
 // long iron rod diagonal right inside case, on two supports
 caseRod=makeRod(2.3);caseRod.position.set(0.65,DECK+2.3,-2.6);caseRod.rotation.z=0.55;gMuseum.add(caseRod);
 strut([0.05,DECK+1.43,-2.6],[0.18,DECK+1.85,-2.6],0.035,brassMat,gMuseum);
 strut([1.35,DECK+1.43,-2.6],[1.28,DECK+2.75,-2.6],0.035,brassMat,gMuseum);
 // rope barrier front
 for(const px of[-2.3,2.3]){add(new THREE.CylinderGeometry(0.05,0.05,0.95,8),brassMat,px,DECK+0.48,-0.9,gMuseum,{cast:false});
   add(new THREE.SphereGeometry(0.09,10,8),brassMat,px,DECK+1.0,-0.9,gMuseum,{cast:false});}
 strut([-2.3,DECK+0.92,-0.9],[0,DECK+0.68,-0.9],0.035,pgRed,gMuseum);
 strut([0,DECK+0.68,-0.9],[2.3,DECK+0.92,-0.9],0.035,pgRed,gMuseum);
 const rug=add(new THREE.PlaneGeometry(7.5,4.6),texM(P.rugPattern(40),2,1),0,DECK+0.03,1.6,gMuseum,{cast:false});rug.rotation.x=-Math.PI/2;
}
const pgGroups={rodsky:gRodSky,cart:gCart,hills:gHills,packing:gPack,rodarc:gArc,field:gField,doctor:gDoc,porch:gPorch,office:gOffice,chile:gChile,museum:gMuseum};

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
  const u = S.u; // linear 0..1 across shot: motion from first frame
  for (const [id, g] of Object.entries(pgGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  const C = camAt(f);
  const puff = (list, op, sc = 1) => list.forEach((m, i) => {
    m.children.forEach(c => c.material.opacity = op);
    const cyc = ((f * 0.012 + i * 0.37) % 1 + 1) % 1;
    m.scale.setScalar(m.userData.baseScale * sc * (0.8 + cyc * 0.55));
    m.position.y += Math.sin(f * 0.05 + i * 2) * 0.002;
  });
  if (S.id === 'rodsky') {
    rod1.position.set(-6.5 + u * 13, 8.6 + Math.sin(u * Math.PI) * 2.6, -4.5);
    rod1.rotation.set(f * 0.11, 0.3, f * 0.34); // spinning from frame 0
    birds1.forEach((b, i) => {
      const a = i / birds1.length * Math.PI * 2, r = 1.2 + u * (4.5 + (i % 3));
      b.position.set(Math.cos(a) * r + u * 3, 10.2 + Math.sin(a) * 1.4 + u * 2.2 + Math.sin(f * 0.3 + i) * 0.15, -6 - (i % 3));
      b.rotation.y = 0; b.children.forEach(w => { if (w.userData.side) w.rotation.z = w.userData.side * (0.45 + Math.sin(f * 0.55 + i * 1.7) * 0.55); });
    });
  }
  if (S.id === 'cart') puff(dust2, 0.14, 0.55);
  if (S.id === 'hills') {
    const dist = Math.max(0, (f - 180) / 30) * 0.9;
    barrow3.position.set(-0.75 + dist * 0.7, DECK + Math.abs(Math.sin(f * 0.35)) * 0.03, 2.7);
    barrow3.rotation.z = Math.sin(f * 0.35) * 0.03;
    pick3.rotation.z = Math.sin(f * 0.3) * 0.55 - 0.1;
  }
  if (S.id === 'packing') {
    const burst = clamp01((u - 0.78) / 0.22);
    tamp4.position.y = DECK + 2.5 + Math.abs(Math.sin(f * 0.42)) * 0.55 * (1 - burst) + burst * burst * 4.5;
    tamp4.position.x = burst * 1.8;
    tamp4.rotation.z = Math.PI / 2 - 0.18 + burst * f * 0.02;
    puff(smoke4, burst * 0.75, 0.5 + burst * 1.1);
    hats4.forEach((h, i) => { h.position.y = DECK + 2.1 + burst * (1.6 + i * 0.5) + Math.sin(f * 0.4 + i) * 0.06;
      h.rotation.set(burst * f * 0.06, i, burst * f * 0.045); });
  }
  if (S.id === 'rodarc') {
    rod5.position.set(-7 + u * 14, 6.4 + Math.sin(u * Math.PI) * 4.6, -3.5);
    rod5.rotation.set(f * 0.09, 0.25, f * 0.3);
    puff(smoke5, 0.3 - u * 0.1, 0.6);
    hats5.forEach((h, i) => { const cyc = ((f * 0.014 + i * 0.5) % 1 + 1) % 1;
      h.position.y = DECK + 3.1 - cyc * 1.5; h.rotation.set(f * 0.07 + i, i * 2, f * 0.055); });
  }
  if (S.id === 'field') {
    rod6.rotation.z = Math.PI / 2 - 0.1 + Math.sin(f * 0.85) * 0.055 * (1 - u * 0.55); // quivering, already moving
    rod6.rotation.x = Math.cos(f * 0.7) * 0.03 * (1 - u * 0.5);
    tufts6.forEach(t => t.rotation.z = Math.sin(f * 0.06 + t.userData.phase) * 0.09);
  }
  if (S.id === 'doctor') puff(smoke7, 0.22, 0.7);
  if (S.id === 'porch') {
    wagon8.position.x = -7.35 + u * 13.8;
    wagon8.position.y = DECK + Math.abs(Math.sin(f * 0.5)) * 0.045;
    wagonWheels.forEach(w => w.rotation.z = -f * 0.16);
    wagonHorse.userData.legs.forEach((l, i) => l.rotation.z = Math.sin(f * 0.5 + (i % 2) * Math.PI + (i > 1 ? 0.6 : 0)) * 0.55);
    wagonHorse.userData.tail.rotation.x = Math.sin(f * 0.3) * 0.3;
  }
  if (S.id === 'office') {
    pendulum9.rotation.z = Math.sin(f * 0.21) * 0.36;
    minute9.rotation.z = -u * 1.4 - 0.4;
    curtain9.rotation.z = Math.sin(f * 0.06) * 0.04;
    motes9.forEach(m => { m.position.y += Math.sin(f * 0.05 + m.userData.phase) * 0.0035;
      m.position.x += Math.cos(f * 0.04 + m.userData.phase) * 0.0025; });
  }
  if (S.id === 'chile') {
    coach10.position.x = -2 + u * 7;
    coach10.position.y = DECK + Math.abs(Math.sin(f * 0.62)) * 0.06;
    coach10.rotation.z = Math.sin(f * 0.62) * 0.012;
    coachWheels.forEach((w, i) => w.rotation.z = -f * (i ? 0.24 : 0.17));
    horses10.forEach((h, hi) => {
      h.position.y = Math.abs(Math.sin(f * 0.62 + hi * 0.7)) * 0.14;
      h.userData.legs.forEach((l, i) => l.rotation.z = Math.sin(f * 0.62 + hi * 0.7 + (i % 2) * Math.PI + (i > 1 ? 0.7 : 0)) * 0.7);
      h.userData.tail.rotation.x = Math.sin(f * 0.35 + hi) * 0.35;
    });
    dust10.forEach((m, i) => { m.position.x = -6.5 + u * 7 - i * 1.8;
      m.children.forEach(c => c.material.opacity = 0.42);
      const cyc = ((f * 0.02 + i * 0.33) % 1 + 1) % 1;
      m.scale.setScalar(m.userData.baseScale * (0.75 + cyc * 0.7)); });
  }
  const outdoor = !['office', 'museum'].includes(S.id);
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    if (c.visible) { c.material.opacity = 0.55; c.material.color.set('#ffffff'); }
  }
  moonMesh.visible = false;
  const glowAt = { rodsky:[0,8,4,0.9], cart:[60,6,5,0.9], hills:[120,8,6,0.9], packing:[180,7,4,0.9],
    rodarc:[0,8,66,0.9], field:[60,6,66,0.9], doctor:[120,6,66,0.95], porch:[180,6,66,0.95],
    office:[-2,6,122,1.25], chile:[60,7,127,0.9], museum:[120,6.5,124,1.15] }[S.id];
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


