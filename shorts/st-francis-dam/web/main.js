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


// ---------- St. Francis Dam world ----------
// Stations: calendar cabin (60,-30); dam/canyon origin (S2/S3/S7);
// seep base (60,30) S4/S5; clock cabin (-60,-30); powerhouse valley (-60,30);
// town (120,30); pacific shore (120,-30); rock (0,-60); office (-120,30).
// DECK = 2 is ground level everywhere. Sets gated per shot in worldState.

// ---------- materials ----------
const sfDamMat = texM(P.plaster(8, 36), 2, 2, '#ddd5c2'); // pale concrete, not brick
const sfDamDarkMat = texM(P.plaster(18, 34), 2, 2, '#c2b6a0');
const sfRockMat = texM(P.slabRock(21), 4, 3, '#c8ae8c'); // canyon rock
const sfRockDarkMat = texM(P.slabRock(22), 4, 3, '#ab9474');
const sfDirtMat = texM(P.dirt(7), 18, 18, '#d8c09c');
const sfGrassMat = texM(P.grass(6), 22, 22, '#b0bc7c');
const sfReservoirMat = toon({ color: '#3a7aa8' });
const sfCreekMat = texM(P.slabRock(25), 2, 6, '#7fb8cc'); // grey fissure texture tinted blue: rippled water, not a flat slab (grass tint went green)
const sfMudMat = new THREE.MeshBasicMaterial({ color: '#6a4a28', transparent: true, opacity: 0.92, fog: true });
const sfMudDarkMat = toon({ color: '#54381e' });
const sfFloodMat = new THREE.MeshBasicMaterial({ color: '#335e5c', fog: true }); // muddy blue-green flood water, unlit so it reads as water at night
const sfFloodBrownMat = new THREE.MeshBasicMaterial({ color: '#4d5c46', fog: true }); // churned brown-green toe
const sfFoamMat = new THREE.MeshBasicMaterial({ color: '#eef4f2', transparent: true, opacity: 0.85, fog: true });
const sfSprayMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.rainStreaks(35)), transparent: true, opacity: 0, fog: true, depthWrite: false, side: THREE.DoubleSide, color: '#d8ecf4' });
const sfDustMat = () => new THREE.MeshBasicMaterial({ map: P.tex(P.paleSmoke(39)), transparent: true, opacity: 0, fog: true, depthWrite: false, side: THREE.DoubleSide, color: '#d8c8a8' });
const sfWoodMat = texM(P.planks(1), 3, 2, '#9a7a52');
const sfWoodDarkMat = texM(P.planks(1), 3, 2, '#6e5236');
const sfWallMat = texM(P.plaster(8, 36), 3, 2, '#e0d0b0');
const sfWallDimMat = texM(P.plaster(18, 30), 3, 2, '#c4b294');
const sfRoofMat = texM(P.roof(9), 3, 2, '#8a5a44');
const sfIronMat = toon({ color: '#4a4a4e' });
const sfBrassMat = toon({ color: '#b08a4a' });
const sfPaperMat = toon({ color: '#f2ead2' });
const sfLampGlowMat = new THREE.MeshBasicMaterial({ map: P.tex(glowCanvas), transparent: true, opacity: 0.55, fog: false, depthWrite: false });
const sfWindowDawnMat = new THREE.MeshBasicMaterial({ color: '#f4c890', fog: true });
const sfWindowNightMat = new THREE.MeshBasicMaterial({ color: '#24304c', fog: true });
const sfWindowLitMat = new THREE.MeshBasicMaterial({ color: '#ffd880', fog: true });
const sfOceanMat = toon({ color: '#2e6e9e' });
const sfSandMat = texM(P.sand(26), 24, 24, '#e2d2a8');
const sfPlumeMat = new THREE.MeshBasicMaterial({ color: '#7c4f24', transparent: true, opacity: 0.9, fog: true, depthWrite: false });
const sfMoonRockMat = new THREE.MeshBasicMaterial({ map: P.tex(P.slabRock(23), 4, 3), color: '#939aab', fog: true }); // unlit moonlit rock: fissure detail stays readable at night, never a black slab
const sfMoonRockDarkMat = new THREE.MeshBasicMaterial({ map: P.tex(P.slabRock(24), 4, 3), color: '#767e90', fog: true });
const sfMoonHillMat = new THREE.MeshBasicMaterial({ map: P.tex(P.slabRock(27), 11, 6), color: '#6d7688', fog: true }); // fine repeat so hill fissures are not giant cracks
const sfScrubMat = toon({ color: '#6a7a44' });
const sfScrub2Mat = toon({ color: '#7d8c4e' });

// ---------- local helpers ----------
const sfGroup = (x, z) => { const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); return g; };
const sfRock = (parent, x, y, z, s, mat = sfRockMat) => {
  const m = add(new THREE.DodecahedronGeometry(s, 0), mat, x, y, z, parent, { cast: false });
  m.scale.y = 0.72; m.rotation.set(x * 0.7, z * 1.3, x * 0.3); return m;
};
const sfBush = (parent, x, z, s = 1, baseY = DECK) => {
  const g = new THREE.Group(); g.position.set(x, baseY, z); parent.add(g);
  for (const [bx, by, br, bm] of [[0, 0.42, 0.62, sfScrubMat], [0.45, 0.32, 0.45, sfScrub2Mat], [-0.45, 0.3, 0.42, sfScrubMat]]) {
    const m = add(new THREE.SphereGeometry(br * s, 9, 7), bm, bx * s, by * s, 0, g, { cast: false }); m.scale.y = 0.75;
  }
  return g;
};
// a flood wave: brown-green wall + foam crest cylinder + foam blobs + logs
const sfMakeWave = (parent, w, h) => {
  const g = new THREE.Group(); parent.add(g);
  add(tbox(w, h, 3.2, 3), sfFloodMat, 0, h / 2, 0, g, { cast: false });
  add(tbox(w, h * 0.34, 5.6, 3), sfFloodBrownMat, 0, h * 0.17, 1.9, g, { cast: false }); // churned toe
  const blobs = [];
  for (let i = 0; i < Math.floor(w / 1.1); i++) { // irregular crest foam: varied size/height, no straight bar
    const b = add(new THREE.SphereGeometry(0.3 + ((i * 37) % 5) * 0.08, 8, 6), sfFoamMat,
      -w / 2 + 0.6 + i * 1.1 + ((i * 53) % 7 - 3) * 0.09, h * (0.9 + ((i * 29) % 6) * 0.035), 1.5 + ((i * 41) % 3) * 0.22, g, { cast: false });
    b.scale.y = 0.55 + ((i * 31) % 4) * 0.12; b.userData.ndSkip = true; b.userData.phase = i * 1.7; blobs.push(b);
  }
  for (let i = 0; i < Math.floor(w / 1.6); i++) { // second broken foam row spilling down the face
    const b = add(new THREE.SphereGeometry(0.22 + ((i * 43) % 4) * 0.07, 8, 6), sfFoamMat,
      -w / 2 + 1.0 + i * 1.6, h * (0.68 + ((i * 23) % 4) * 0.05), 1.72, g, { cast: false });
    b.scale.y = 0.5; b.userData.ndSkip = true; b.userData.phase = i * 2.9 + 0.7; blobs.push(b);
  }
  for (let i = 0; i < Math.floor(w / 1.5); i++) { // varied foam + mud streaks down the face
    const mud = i % 3 === 1;
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.22 + ((i * 37) % 4) * 0.11, h * (0.4 + ((i * 29) % 4) * 0.11)),
      new THREE.MeshBasicMaterial({ color: mud ? '#8a6a42' : '#dfe9e4', transparent: true, opacity: mud ? 0.38 : 0.34, fog: true, depthWrite: false }));
    st.position.set(-w / 2 + 0.9 + i * 1.5, h * (0.44 + ((i * 17) % 3) * 0.07), 1.68);
    st.rotation.z = 0.14 + ((i * 47) % 5) * 0.09; st.userData.ndSkip = true; g.add(st);
  }
  for (let i = 0; i < Math.floor(w / 1.5); i++) { // base foam row
    const b = add(new THREE.SphereGeometry(0.34 + (i % 3) * 0.1, 8, 6), sfFoamMat,
      -w / 2 + 0.9 + i * 1.5, h * 0.1, 4.35, g, { cast: false });
    b.scale.y = 0.5; b.userData.ndSkip = true; b.userData.phase = i * 2.3 + 1; blobs.push(b);
  }
  const logs = [];
  for (let i = 0; i < 5; i++) {
    const log = add(new THREE.CylinderGeometry(0.16, 0.16, 2.6, 7), sfWoodDarkMat,
      -w / 2 + 2 + i * (w - 4) / 4, h * 0.72, 2.3, g, { cast: false });
    log.rotation.z = Math.PI / 2; log.rotation.y = i * 0.5; log.userData.phase = i * 2.1; logs.push(log);
  }
  g.userData.blobs = blobs; g.userData.logs = logs; g.userData.h = h;
  return g;
};
// a complete interior room shell: floor, back + side walls, ceiling + beams
const sfRoom = (parent, w, d, h, wallMat = sfWallMat) => {
  add(tbox(w, 0.18, d, 2), sfWoodMat, 0, DECK - 0.09, 0, parent, { cast: false }); // floor
  add(tbox(w, h, 0.25, 2), wallMat, 0, DECK + h / 2, -d / 2, parent, { cast: false }); // back
  add(tbox(0.25, h, d, 2), wallMat, -w / 2, DECK + h / 2, 0, parent, { cast: false });
  add(tbox(0.25, h, d, 2), wallMat, w / 2, DECK + h / 2, 0, parent, { cast: false });
  add(tbox(w, 0.2, d, 2), sfWoodDarkMat, 0, DECK + h, 0, parent, { cast: false }); // ceiling
  for (let i = -1; i <= 1; i++) add(tbox(w, 0.22, 0.3, 1), sfWoodDarkMat, 0, DECK + h - 0.2, i * d / 3, parent, { cast: false });
  add(tbox(w, 0.5, 0.08, 1), sfWoodDarkMat, 0, DECK + 0.25, -d / 2 + 0.17, parent, { cast: false }); // skirting
};
const sfWindow = (parent, x, y, z, w, h, mat) => {
  add(tbox(w + 0.24, h + 0.24, 0.1, 1), sfWoodDarkMat, x, y, z, parent, { cast: false });
  const pane = add(tbox(w, h, 0.06, 1), mat, x, y, z + 0.04, parent, { cast: false }); pane.userData.ndSkip = true;
  add(tbox(0.07, h, 0.08, 1), sfWoodDarkMat, x, y, z + 0.08, parent, { cast: false });
  add(tbox(w, 0.07, 0.08, 1), sfWoodDarkMat, x, y, z + 0.08, parent, { cast: false });
  return pane;
};
const sfLamp = (parent, x, y, z, s = 1) => {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  add(new THREE.CylinderGeometry(0.16 * s, 0.2 * s, 0.1 * s, 10), sfBrassMat, 0, 0.05 * s, 0, g, { cast: false });
  add(new THREE.CylinderGeometry(0.05 * s, 0.09 * s, 0.34 * s, 8), sfBrassMat, 0, 0.26 * s, 0, g, { cast: false });
  const flame = add(new THREE.SphereGeometry(0.11 * s, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#ffc860', fog: false }), 0, 0.52 * s, 0, g, { cast: false });
  flame.scale.y = 1.7; flame.userData.ndSkip = true;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.05 * s, 1.05 * s), sfLampGlowMat.clone());
  glow.position.y = 0.52 * s; glow.userData.ndSkip = true; glow.renderOrder = 1; g.add(glow);
  g.userData.flame = flame; g.userData.glow = glow;
  return g;
};
const sfTable = (parent, x, z, w = 2.2, d = 1.1, h = 0.95) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); parent.add(g);
  add(tbox(w, 0.12, d, 1), sfWoodDarkMat, 0, h, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    add(tbox(0.12, h, 0.12, 1), sfWoodDarkMat, sx * (w / 2 - 0.12), h / 2, sz * (d / 2 - 0.12), g, { cast: false });
  return g;
};
const sfChair = (parent, x, z, ry = 0) => {
  const g = new THREE.Group(); g.position.set(x, DECK, z); g.rotation.y = ry; parent.add(g);
  add(tbox(0.62, 0.09, 0.58, 1), sfWoodMat, 0, 0.55, 0, g, { cast: false });
  add(tbox(0.62, 0.85, 0.09, 1), sfWoodMat, 0, 1.0, -0.26, g, { cast: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    add(tbox(0.08, 0.55, 0.08, 1), sfWoodDarkMat, sx * 0.25, 0.27, sz * 0.23, g, { cast: false });
  return g;
};

// ================= S1 calendar cabin (60,-30) =================
const calGroup = sfGroup(60, -30);
sfRoom(calGroup, 9, 7, 4.6);
const calCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 640; c.height = 880; const g = c.getContext('2d');
  g.fillStyle = '#f6efdc'; g.fillRect(0, 0, 640, 880);
  g.fillStyle = '#a83226'; g.fillRect(0, 0, 640, 150);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 92px DejaVu Sans, sans-serif'; g.fillText('MARCH', 320, 82);
  g.fillStyle = '#2b2118'; g.font = 'bold 380px DejaVu Sans, sans-serif'; g.fillText('12', 320, 380);
  g.font = 'bold 110px DejaVu Sans, sans-serif'; g.fillText('1928', 320, 640);
  g.fillStyle = '#b8a888';
  for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(90 + i * 77, 760 + r * 62, 13, 0, 7); g.fill(); }
  g.strokeStyle = '#8a7a5c'; g.lineWidth = 10; g.strokeRect(5, 5, 630, 870);
  return c;
})();
const calPage = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 2.68),
  new THREE.MeshBasicMaterial({ map: P.tex(calCanvas), fog: true }));
calPage.position.set(-0.75, 4.15, -3.32); calGroup.add(calPage);
add(tbox(2.1, 0.14, 0.08, 1), sfWoodDarkMat, -0.75, 5.56, -3.34, calGroup, { cast: false }); // calendar rail
const calCorner = add(tbox(0.3, 0.3, 0.03, 1), sfPaperMat, 0.08, 2.92, -3.28, calGroup, { cast: false });
calCorner.rotation.z = 0.5;
sfWindow(calGroup, 2.9, 4.35, -3.36, 1.5, 1.9, sfWindowDawnMat);
add(tbox(1.9, 0.1, 0.3, 1), sfWoodDarkMat, 2.9, 3.32, -3.25, calGroup, { cast: false }); // sill
const calDesk = sfTable(calGroup, -2.7, -1.6, 2.4, 1.15);
add(tbox(0.7, 0.06, 0.5, 1), sfPaperMat, -3.1, 3.02, -1.6, calGroup, { cast: false }); // papers
add(tbox(0.5, 0.16, 0.36, 1), toon({ color: '#7a2a2a' }), -2.2, 3.06, -1.75, calGroup, { cast: false }); // ledger
const calLamp = sfLamp(calGroup, -3.55, 2.98, -1.95);
sfChair(calGroup, -2.6, -0.55, Math.PI);
add(tbox(2.6, 0.09, 0.5, 1), sfWoodDarkMat, -3.4, 5.15, -3.2, calGroup, { cast: false }); // shelf
for (let i = 0; i < 5; i++)
  add(tbox(0.24, 0.62, 0.36, 1), toon({ color: ['#7a3a2a', '#3a5a6a', '#6a5a2a', '#4a3a5a', '#5a6a3a'][i] }), -4.35 + i * 0.42, 5.51, -3.2, calGroup, { cast: false });
for (const bx of [1.9, 2.35]) { // boots by the wall
  add(tbox(0.3, 0.55, 0.34, 1), sfWoodDarkMat, bx, DECK + 0.28, -3.05, calGroup, { cast: false });
  add(tbox(0.3, 0.16, 0.62, 1), sfWoodDarkMat, bx, DECK + 0.08, -2.9, calGroup, { cast: false });
}
add(tbox(1.6, 0.09, 0.09, 1), sfWoodDarkMat, 3.9, 5.3, -3.3, calGroup, { cast: false }); // coat rail
add(tbox(0.55, 1.15, 0.16, 1), toon({ color: '#5a4a38' }), 3.65, 4.65, -3.28, calGroup, { cast: false }); // coat
const calRug = add(tbox(3.4, 0.04, 2.2, 1), texM(P.rugPattern(40), 1, 1), 0, DECK + 0.03, -0.8, calGroup, { cast: false });

// ================= dam / canyon (origin) S2 S3 S7 =================
const damGroup = sfGroup(0, 0);
{ // valley floor + creek + downstream ground
  const ground = add(tbox(90, 0.3, 95, 6), sfGrassMat, 0, DECK - 0.16, 2, damGroup, { cast: false });
  add(tbox(46, 0.34, 40, 6), sfDirtMat, 0, DECK - 0.13, 12, damGroup, { cast: false });
  for (let i = 0; i < 6; i++) { // narrow winding creek with muddy banks, edge rocks, foam flecks
    const cx = Math.sin(i * 1.2) * 1.15, cz = 2 + i * 6, ry = Math.cos(i * 1.2) * 0.22;
    add(tbox(1.75, 0.09, 6.6, 2), sfMudDarkMat, cx, DECK + 0.035, cz, damGroup, { cast: false }).rotation.y = ry; // bank
    add(tbox(1.02, 0.11, 6.6, 2), sfCreekMat, cx, DECK + 0.07, cz, damGroup, { cast: false }).rotation.y = ry; // water
    for (const sd of [-1, 1]) sfRock(damGroup, cx + sd * 0.95, DECK + 0.16, cz - 2 + (i % 3) * 1.7, 0.3 + (i % 3) * 0.1);
    const fleck = add(new THREE.SphereGeometry(0.17, 8, 6), sfFoamMat, cx + (i % 2 ? 0.18 : -0.15), DECK + 0.13, cz + 1.2, damGroup, { cast: false });
    fleck.scale.set(1, 0.22, 1.7); fleck.userData.ndSkip = true;
  }
}
// canyon walls: big angled rock slabs + shoulders, both sides, complete enclosure
for (const s of [-1, 1]) {
  const wall = add(tbox(15, 30, 62, 5), s < 0 ? sfRockMat : sfRockDarkMat, s * 23, 11, -4, damGroup);
  wall.rotation.z = s * 0.18;
  const shoulder = add(new THREE.SphereGeometry(13, 12, 9), sfRockMat, s * 24, 4, 14, damGroup, { cast: false });
  shoulder.scale.set(1, 0.85, 1.5);
  const back = add(new THREE.ConeGeometry(15, 26, 9), sfRockDarkMat, s * 21, 12, -34, damGroup, { cast: false });
  for (let i = 0; i < 7; i++) sfRock(damGroup, s * (12.5 + (i % 3) * 1.8), DECK + 0.4, -2 + i * 4.6, 0.7 + (i % 4) * 0.35);
  for (let i = 0; i < 6; i++) sfBush(damGroup, s * (11 + (i % 3) * 2.2), 1 + i * 5.2, 1.1);
  leafyTree(s * 13.5, 9, 7.5, 1, damGroup); leafyTree(s * 15, 20, 8.5, 1.1, damGroup);
  bareTree(s * 12, -3, 6.5, 0.9, damGroup);
}
// reservoir + far hills behind the crest
add(tbox(52, 0.3, 34, 6), sfReservoirMat, 0, 15.1, -27, damGroup, { cast: false });
for (const [hx, hz, hs] of [[-18, -48, 17], [2, -54, 21], [20, -47, 16]]) {
  const hill = add(new THREE.SphereGeometry(hs, 12, 9), sfRockDarkMat, hx, 10, hz, damGroup, { cast: false });
  hill.scale.y = 0.72;
}
// the dam: 9 arc segments; centre three on base pivots for the collapse
const damSegs = [], collapseSegs = [];
for (let i = -4; i <= 4; i++) {
  const x = i * 2.95, z = -8.5 + (1 - (i / 4) ** 2) * 2.1;
  const pivot = new THREE.Group(); pivot.position.set(x, DECK, z); pivot.rotation.y = -i * 0.085;
  damGroup.add(pivot);
  add(tbox(3.05, 14, 2.5, 3), i % 2 ? sfDamDarkMat : sfDamMat, 0, 7, 0, pivot);
  add(tbox(3.2, 0.35, 3.1, 2), sfDamDarkMat, 0, 14.15, 0, pivot, { cast: false }); // crest slab
  add(tbox(3.05, 1.1, 0.35, 2), sfDamDarkMat, 0, 0.55, 1.35, pivot, { cast: false }); // toe step
  for (const px of [-1.25, 0, 1.25]) // crest rail posts (reservoir side)
    add(tbox(0.11, 0.95, 0.11, 1), sfIronMat, px, 14.8, -1.35, pivot, { cast: false });
  add(tbox(3.05, 0.09, 0.09, 1), sfIronMat, 0, 15.28, -1.35, pivot, { cast: false });
  // vertical contraction joints read as seams on the face
  add(tbox(0.09, 13.4, 0.06, 1), sfIronMat, 1.48, 7, 1.27, pivot, { cast: false });
  damSegs.push(pivot);
  if (i >= -1 && i <= 1) collapseSegs.push(pivot);
}
// crest lamp posts
for (const lx of [-8.8, 8.8]) {
  add(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 7), sfIronMat, lx, 17.5, -8.2, damGroup, { cast: false });
  const bulb = add(new THREE.SphereGeometry(0.24, 9, 8), sfWindowLitMat, lx, 18.9, -8.2, damGroup, { cast: false });
  bulb.userData.ndSkip = true;
}
// dam sign (S2 only)
const damSign = wallSign('ST. FRANCIS DAM', 8.2, 1.5, 0, 15.0, -4.55, damGroup);
// brown leak at the west abutment: streak + drips + muddy pool
const leakGroup = new THREE.Group(); damGroup.add(leakGroup);
const leakStreak = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 10.2),
  new THREE.MeshBasicMaterial({ color: '#54381c', transparent: true, opacity: 0.9, fog: true, depthWrite: false }));
leakStreak.position.set(-8.1, 7.9, -5.45); leakStreak.rotation.y = 0.24; leakStreak.renderOrder = 1;
leakGroup.add(leakStreak);
const leakStreak2 = leakStreak.clone(); leakStreak2.scale.set(0.5, 0.72, 1);
leakStreak2.position.set(-7.72, 6.6, -5.35); leakGroup.add(leakStreak2);
const leakStreak3 = leakStreak.clone(); leakStreak3.scale.set(0.38, 0.5, 1);
leakStreak3.position.set(-8.42, 5.6, -5.5); leakGroup.add(leakStreak3);
const leakDrips = [];
for (let i = 0; i < 7; i++) {
  const d = add(new THREE.SphereGeometry(0.11, 7, 6), sfMudMat, -8.1 + (i % 3 - 1) * 0.18, 6, -5.2, leakGroup, { cast: false });
  d.scale.y = 1.9; d.userData.ndSkip = true; d.userData.phase = i / 7; leakDrips.push(d);
}
const leakPool = add(new THREE.CylinderGeometry(2.1, 2.4, 0.16, 14), sfMudDarkMat, -8.1, DECK + 0.09, -3.6, leakGroup, { cast: false });
leakPool.scale.z = 0.72;
// collapse burst: wave wall + spray + tumbling chunks (S7)
for (const [bx, bz] of [[-6.5, 16], [6.8, 18], [-8.5, 8], [8.2, 7]]) sfBush(damGroup, bx, bz, 1.35);
for (const [rx2, rz2] of [[-5.2, 20], [5.6, 13], [-7.8, 12]]) sfRock(damGroup, rx2, DECK + 0.35, rz2, 0.65);
const burstWave = sfMakeWave(damGroup, 17, 7.5); burstWave.position.set(-0.5, DECK, -3);
const burstSpray = [];
for (let i = 0; i < 5; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 6), sfSprayMat());
  m.position.set(-6 + i * 3, 8.5, -4.5); m.userData.ndSkip = true; m.renderOrder = 2;
  damGroup.add(m); burstSpray.push(m);
}
const burstChunks = [];
for (let i = 0; i < 8; i++) {
  const c = add(tbox(1.1 + (i % 3) * 0.5, 0.9, 0.9, 1), sfDamDarkMat, -5 + i * 1.45, 5, -3.5, damGroup, { cast: false });
  c.userData.phase = i * 0.13; burstChunks.push(c);
}

// ================= S4/S5 seep base (60,30) =================
const seepGroup = sfGroup(60, 30);
add(tbox(34, 0.3, 30, 6), sfDirtMat, 0, DECK - 0.16, 2, seepGroup, { cast: false });
add(tbox(30, 0.34, 7, 6), sfGrassMat, 0, DECK - 0.13, 11, seepGroup, { cast: false });
add(tbox(15, 8.5, 2.2, 3), sfDamMat, 0.4, DECK + 4.25, -2.2, seepGroup); // dam base wall
add(tbox(15.4, 0.5, 2.7, 2), sfDamDarkMat, 0.4, DECK + 8.7, -2.2, seepGroup, { cast: false });
add(tbox(15, 1.0, 0.5, 2), sfDamDarkMat, 0.4, DECK + 0.5, -0.95, seepGroup, { cast: false }); // toe
for (const jx of [-4.6, -1.6, 1.5, 4.6])
  add(tbox(0.1, 8.2, 0.07, 1), sfIronMat, jx, DECK + 4.2, -1.06, seepGroup, { cast: false });
// crack + brown seep at centre
for (let i = 0; i < 5; i++) {
  const cr = add(tbox(0.09, 1.5, 0.06, 1), sfIronMat, 0.25 + Math.sin(i * 2.2) * 0.3, DECK + 6.6 - i * 1.35, -1.05, seepGroup, { cast: false });
  cr.rotation.z = Math.sin(i * 2.2) * 0.35;
}
const seepStreak = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 6.4),
  new THREE.MeshBasicMaterial({ color: '#6e4a22', transparent: true, opacity: 0.92, fog: true, depthWrite: false }));
seepStreak.position.set(0.3, DECK + 3.6, -1.0); seepStreak.renderOrder = 1; seepGroup.add(seepStreak);
const seepDrips = [];
for (let i = 0; i < 6; i++) {
  const d = add(new THREE.SphereGeometry(0.13, 7, 6), sfMudMat, 0.3 + (i % 3 - 1) * 0.26, 5, -0.8, seepGroup, { cast: false });
  d.scale.y = 1.9; d.userData.ndSkip = true; d.userData.phase = i / 6; seepDrips.push(d);
}
const seepPool = add(new THREE.CylinderGeometry(1.9, 2.2, 0.15, 14), sfMudDarkMat, 0.35, DECK + 0.08, 0.7, seepGroup, { cast: false });
seepPool.scale.z = 0.7;
const seepRipple = add(new THREE.TorusGeometry(0.55, 0.025, 6, 22), new THREE.MeshBasicMaterial({ color: '#c8b490', transparent: true, opacity: 0.4, fog: true }), 0.35, DECK + 0.18, 0.7, seepGroup, { cast: false });
seepRipple.rotation.x = Math.PI / 2; seepRipple.userData.ndSkip = true;
// dirt road + road crew props: wheelbarrow, shovels, gravel pile, planks
add(tbox(16, 0.12, 3.4, 4), texM(P.dirt(7), 8, 2, '#a8895e'), 0, DECK + 0.05, 5.6, seepGroup, { cast: false });
const barrow = new THREE.Group(); barrow.position.set(2.3, DECK, 3.6); barrow.rotation.y = -0.5; seepGroup.add(barrow);
add(tbox(1.5, 0.55, 0.95, 1), sfIronMat, 0, 0.62, 0, barrow);
add(new THREE.SphereGeometry(0.62, 9, 7), sfDirtMat, 0, 0.92, 0, barrow, { cast: false }).scale.y = 0.45;
const bw = add(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 12), sfWoodDarkMat, 0.85, 0.34, 0, barrow, { cast: false });
bw.rotation.x = Math.PI / 2;
strut([-0.7, 0.55, 0.35], [-1.5, 0.75, 0.45], 0.045, sfWoodDarkMat, barrow);
strut([-0.7, 0.55, -0.35], [-1.5, 0.75, -0.45], 0.045, sfWoodDarkMat, barrow);
for (const [sx, sz, sr] of [[-3.4, 3.8, 0.5], [4.6, 2.2, -0.4]]) { // shovels stuck in ground
  strut([sx, DECK, sz], [sx + sr, DECK + 1.5, sz], 0.045, sfWoodDarkMat, seepGroup);
  add(tbox(0.34, 0.45, 0.06, 1), sfIronMat, sx, DECK + 0.18, sz, seepGroup, { cast: false });
}
add(new THREE.ConeGeometry(1.5, 1.15, 11), sfDirtMat, -4.8, DECK + 0.55, 2.6, seepGroup, { cast: false }); // gravel pile
for (let i = 0; i < 3; i++)
  add(tbox(2.8, 0.14, 0.5, 1), sfWoodMat, -3.2, DECK + 0.12 + i * 0.15, 6.4, seepGroup, { cast: false }).rotation.y = 0.16 * i;
for (let i = 0; i < 6; i++) sfRock(seepGroup, -6.5 + i * 2.7, DECK + 0.3, -0.2 + (i % 2), 0.45 + (i % 3) * 0.2);
sfBush(seepGroup, -6.2, 1.6, 1.2); sfBush(seepGroup, 6.4, 1.2, 1.3); sfBush(seepGroup, 5.6, 7.5, 1.1);
leafyTree(-7.5, 4.5, 8, 1.05, seepGroup); leafyTree(8, 5.5, 7.5, 1, seepGroup);
for (const s of [-1, 1]) { // canyon shoulders behind the wall
  const sh = add(new THREE.SphereGeometry(9, 11, 8), sfRockMat, s * 12, 3, -6, seepGroup, { cast: false });
  sh.scale.set(1, 0.9, 1.2);
}

// ================= S6 clock cabin (-60,-30) =================
const clockGroup = sfGroup(-60, -30);
sfRoom(clockGroup, 9, 7, 4.6, sfWallDimMat);
// tall clock case + dial (ticks only) + hands + pendulum + 11:57 plaque
add(tbox(1.5, 3.9, 0.42, 1), sfWoodDarkMat, -0.7, DECK + 1.95, -3.25, clockGroup);
add(tbox(1.75, 0.3, 0.55, 1), sfWoodDarkMat, -0.7, DECK + 4.0, -3.25, clockGroup, { cast: false });
const clockCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#f4ecd8'; g.beginPath(); g.arc(256, 256, 248, 0, 7); g.fill();
  g.strokeStyle = '#3a2c1c'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 240, 0, 7); g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, big = i % 5 === 0;
    g.strokeStyle = '#2b2118'; g.lineWidth = big ? 13 : 5;
    g.beginPath();
    g.moveTo(256 + Math.sin(a) * (big ? 192 : 208), 256 - Math.cos(a) * (big ? 192 : 208));
    g.lineTo(256 + Math.sin(a) * 228, 256 - Math.cos(a) * 228); g.stroke();
  }
  g.fillStyle = '#2b2118'; g.beginPath(); g.arc(256, 256, 17, 0, 7); g.fill();
  return c;
})();
const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.68, 36),
  new THREE.MeshBasicMaterial({ map: P.tex(clockCanvas), fog: true }));
clockFace.position.set(-0.7, DECK + 3.25, -3.02); clockGroup.add(clockFace);
const hourHand = new THREE.Group(); hourHand.position.set(-0.7, DECK + 3.25, -2.98); clockGroup.add(hourHand);
add(tbox(0.075, 0.4, 0.03, 1), sfIronMat, 0, 0.16, 0, hourHand, { cast: false });
const minuteHand = new THREE.Group(); minuteHand.position.set(-0.7, DECK + 3.25, -2.97); clockGroup.add(minuteHand);
add(tbox(0.055, 0.58, 0.03, 1), sfIronMat, 0, 0.24, 0, minuteHand, { cast: false });
add(tbox(0.85, 1.5, 0.06, 1), toon({ color: '#2e3440' }), -0.7, DECK + 1.35, -3.03, clockGroup, { cast: false }); // glass door
const pendulum = new THREE.Group(); pendulum.position.set(-0.7, DECK + 2.05, -3.0); clockGroup.add(pendulum);
strut([0, 0, 0], [0, -1.05, 0], 0.03, sfBrassMat, pendulum);
add(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 16), sfBrassMat, 0, -1.12, 0, pendulum, { cast: false }).rotation.x = Math.PI / 2;
const clockPlaque = wallSign('11:57', 1.35, 0.5, -0.7, DECK + 0.42, -3.0, clockGroup);
sfWindow(clockGroup, 2.9, 4.3, -3.36, 1.5, 1.9, sfWindowNightMat);
const moonDot = add(new THREE.CircleGeometry(0.3, 20), new THREE.MeshBasicMaterial({ color: '#f2ead2', fog: false }), 3.25, 4.75, -3.3, clockGroup, { cast: false });
moonDot.userData.ndSkip = true;
const clockTable = sfTable(clockGroup, 2.4, -1.4, 2.1, 1.05);
const clockLamp = sfLamp(clockGroup, 2.9, 2.98, -1.7);
add(tbox(0.65, 0.06, 0.45, 1), sfPaperMat, 2.0, 3.02, -1.35, clockGroup, { cast: false });
sfChair(clockGroup, 2.3, -0.35, Math.PI);
// bed along the left wall
add(tbox(1.5, 0.55, 3.1, 1), sfWoodDarkMat, -3.55, DECK + 0.32, -0.9, clockGroup, { cast: false });
add(tbox(1.4, 0.3, 3.0, 1), toon({ color: '#8a94a4' }), -3.55, DECK + 0.72, -0.9, clockGroup, { cast: false });
add(tbox(1.1, 0.24, 0.6, 1), sfPaperMat, -3.55, DECK + 0.92, -2.05, clockGroup, { cast: false });
add(tbox(1.45, 0.16, 1.7, 1), toon({ color: '#6a4a4a' }), -3.55, DECK + 0.9, -0.25, clockGroup, { cast: false });
add(tbox(3.2, 0.04, 2.0, 1), texM(P.rugPattern(40), 1, 1), 0.4, DECK + 0.03, -0.6, clockGroup, { cast: false });

// ================= S8 powerhouse valley (-60,30) =================
const powerGroup = sfGroup(-60, 30);
add(tbox(70, 0.3, 75, 6), sfGrassMat, 0, DECK - 0.16, 4, powerGroup, { cast: false });
add(tbox(30, 0.34, 55, 6), sfDirtMat, 0, DECK - 0.13, 2, powerGroup, { cast: false });
add(tbox(4.2, 0.12, 60, 4), sfCreekMat, 3.5, DECK + 0.05, 0, powerGroup, { cast: false }); // river
for (const s of [-1, 1]) {
  const wall = add(tbox(14, 17, 70, 5), s < 0 ? sfMoonHillMat : sfMoonRockDarkMat, s * 25, 6.5, 0, powerGroup);
  wall.rotation.z = s * 0.1; // gentle slope, no overhanging slab
  for (let i = 0; s < 0 && i < 5; i++) { // strata ledges with scrub on the visible west slope only
    const ledge = add(tbox(1.5, 0.55, 17 - i * 1.6, 3), i % 2 ? sfMoonRockDarkMat : sfMoonRockMat,
      s * (15.9 - i * 0.55), DECK + 2.6 + i * 2.7, -12 + i * 5.5, powerGroup, { cast: false });
    ledge.rotation.z = s * 0.1;
    sfBush(powerGroup, s * (15.4 - i * 0.55), -16 + i * 5.5, 0.95, DECK + 2.85 + i * 2.7);
    sfRock(powerGroup, s * (15.6 - i * 0.55), DECK + 3.1 + i * 2.7, -8 + i * 5.5, 0.55, sfMoonRockDarkMat);
  }
  for (let i = 0; i < 6; i++) { sfRock(powerGroup, s * (13 + (i % 3) * 1.7), DECK + 0.4, -14 + i * 6, 0.7 + (i % 3) * 0.3); sfBush(powerGroup, s * (11.5 + (i % 2) * 2), -10 + i * 6.5, 1.15); }
  leafyTree(s * 13, -6, 8, 1.05, powerGroup); leafyTree(s * 16, s < 0 ? 12 : 4, 8.5, 1.1, powerGroup);
}
{ // moonlit hill closing the valley behind the wave (no sky void / slab edge)
  const farHill = add(new THREE.SphereGeometry(24, 12, 9), sfMoonHillMat, -4, 2, -42, powerGroup, { cast: false });
  farHill.scale.set(1.15, 0.62, 0.8);
  const farHill2 = add(new THREE.SphereGeometry(17, 12, 9), sfMoonHillMat, 17, 1, -38, powerGroup, { cast: false });
  farHill2.scale.set(1, 0.58, 0.8);
}
// powerhouse on a tilt pivot (wave hits late in S8)
const powerHouse = new THREE.Group(); powerHouse.position.set(7.5, DECK, -4); powerGroup.add(powerHouse);
add(tbox(11, 5.6, 7, 3), texM(P.brickWall(41), 4, 2, '#b89878'), 0, 2.8, 0, powerHouse);
const powerRoof = new THREE.Group(); powerRoof.position.set(0, 5.6, 0); powerHouse.add(powerRoof);
gableRoof(11.6, 2.2, 7.6, sfRoofMat, 0, 0, 0, powerRoof, sfWallDimMat);
add(tbox(1.1, 4.6, 1.1, 2), sfDamDarkMat, 4.2, 7.4, -1.8, powerHouse); // chimney
for (let i = 0; i < 4; i++) sfWindow(powerHouse, -3.9 + i * 2.6, 3.6, 3.52, 1.3, 2.0, sfWindowLitMat);
add(tbox(2.0, 3.2, 0.18, 1), sfWoodDarkMat, 0, 1.6, 3.56, powerHouse, { cast: false }); // great door
for (const px of [-4.6, 4.6]) { // penstock pipes down the back hill
  const pipe = add(new THREE.CylinderGeometry(0.38, 0.38, 10, 10), sfIronMat, px, 4.6, -7.5, powerHouse, { cast: false });
  pipe.rotation.x = 0.72;
}
for (let i = 0; i < 3; i++) { // transformer posts + wires
  const tx = 7.5 + i * 0.1, tz = 2 - i * 5;
  add(new THREE.CylinderGeometry(0.14, 0.18, 6.5, 7), sfWoodDarkMat, tx, DECK + 3.25, tz, powerGroup, { cast: false });
  add(tbox(2.4, 0.16, 0.16, 1), sfWoodDarkMat, tx, DECK + 6.1, tz, powerGroup, { cast: false });
  add(tbox(0.8, 1.0, 0.7, 1), sfIronMat, tx, DECK + 5.2, tz, powerGroup, { cast: false });
}
strut([7.5, DECK + 6.1, 2], [7.6, DECK + 6.1, -8], 0.035, sfIronMat, powerGroup);
const wave8 = sfMakeWave(powerGroup, 24, 6.5); wave8.position.set(-4, DECK, -18);
const powerSpray = [];
for (let i = 0; i < 4; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), sfSprayMat());
  m.position.set(-7 + i * 4.5, 6, -2); m.userData.ndSkip = true; m.renderOrder = 2;
  powerGroup.add(m); powerSpray.push(m);
}

// ================= S9 town (120,30) =================
const townGroup = sfGroup(120, 30);
add(tbox(60, 0.3, 70, 6), sfGrassMat, 0, DECK - 0.16, 2, townGroup, { cast: false });
add(tbox(9, 0.14, 58, 5), texM(P.cobbles(42), 4, 24), 0, DECK + 0.04, 2, townGroup, { cast: false }); // street
const townHouses = [];
const houseCols = ['#e4d4b4', '#d8bfa4', '#c9d2c2', '#e0c8c0', '#d4cba8', '#c8cdd8'];
for (let i = 0; i < 5; i++) {
  for (const s of [-1, 1]) {
    const hz = -13 + i * 7.2, hx = s * 6.3;
    const pivot = new THREE.Group(); pivot.position.set(hx, DECK, hz); townGroup.add(pivot);
    const h = makeHouse(pivot, 0, 0, 5.2, 4.6, 3.4, texM(P.plaster(8 + i * 3, 34 + i * 4), 2, 2, houseCols[(i + (s > 0 ? 3 : 0)) % 6]), s > 0 ? Math.PI : 0);
    h.position.y = -DECK; // makeHouse builds at DECK; pivot already at DECK
    add(tbox(0.9, 1.9, 0.12, 1), sfWoodDarkMat, s > 0 ? 1.2 : -1.2, 0.95, s > 0 ? -2.36 : 2.36, pivot, { cast: false });
    pivot.userData.z = hz; pivot.userData.side = s;
    townHouses.push(pivot);
  }
}
for (let i = 0; i < 4; i++) { // lamp posts
  const lx = i % 2 ? 4.9 : -4.9, lz = -9 + i * 8;
  add(new THREE.CylinderGeometry(0.09, 0.12, 4.4, 7), sfIronMat, lx, DECK + 2.2, lz, townGroup, { cast: false });
  const globe = add(new THREE.SphereGeometry(0.34, 10, 8), sfWindowLitMat, lx, DECK + 4.6, lz, townGroup, { cast: false });
  globe.userData.ndSkip = true;
}
leafyTree(-6.2, -4, 7.5, 1, townGroup); leafyTree(6.4, 6, 8, 1.05, townGroup); leafyTree(-6.4, 14, 7, 0.95, townGroup);
sfBush(townGroup, -5.8, 2, 1.1); sfBush(townGroup, 5.9, -7, 1.1);
for (const [hx, hz] of [[-18, -26], [4, -30], [20, -25]]) // dawn hills closing the street
  add(new THREE.SphereGeometry(16, 12, 9), sfRockDarkMat, hx, 1.5, hz - 8, townGroup, { cast: false }).scale.y = 0.55;
const wave9 = sfMakeWave(townGroup, 19, 5.6); wave9.position.set(0, DECK, -16);

// ================= S10 pacific shore (120,-30) =================
const pacGroup = sfGroup(120, -30);
add(tbox(80, 0.3, 26, 6), sfSandMat, 0, DECK - 0.14, 6, pacGroup, { cast: false }); // beach
add(tbox(90, 0.25, 46, 6), sfOceanMat, 0, DECK - 0.28, -29, pacGroup, { cast: false }); // ocean
const plume = add(tbox(17, 0.14, 10, 4), sfPlumeMat, -1, DECK - 0.02, -12, pacGroup, { cast: false });
plume.userData.ndSkip = true;
// brown flood channel spilling from the shore into the plume/ocean, centre frame
const plumeTongue = add(tbox(4.3, 0.13, 9.5, 4), sfPlumeMat.clone(), -0.6, DECK - 0.01, -10.8, pacGroup, { cast: false });
plumeTongue.rotation.y = 0.07; plumeTongue.userData.ndSkip = true;
for (let i = 0; i < 12; i++) { // foam blobs along the plume edges + whitecaps on the blue
  const edge = i < 8;
  const fb = add(new THREE.SphereGeometry(0.42 + (i % 3) * 0.16, 8, 6), sfFoamMat,
    edge ? (i % 2 ? 6.4 : -8.2) + (i % 3) * 0.5 : -11 + i * 2.6,
    DECK + 0.05, edge ? -8.5 - Math.floor(i / 2) * 3.4 : -21 - (i % 3) * 4.5, pacGroup, { cast: false });
  fb.scale.set(1.5, 0.24, 0.8); fb.userData.ndSkip = true;
}
const foamLines = [];
for (let i = 0; i < 4; i++) {
  const fl = add(tbox(40, 0.07, 0.42, 4), sfFoamMat, 0, DECK - 0.05, -6.5 - i * 3.4, pacGroup, { cast: false });
  fl.userData.ndSkip = true; fl.userData.baseZ = -6.5 - i * 3.4; fl.userData.phase = i * 1.4; foamLines.push(fl);
}
for (const [dx, dz] of [[-13, 9], [13.5, 10], [-17, 3], [17, 2]]) { // grass dunes
  const dune = add(new THREE.SphereGeometry(6.5, 11, 8), sfSandMat, dx, DECK - 1.2, dz, pacGroup, { cast: false });
  dune.scale.set(1, 0.42, 0.8);
  sfBush(pacGroup, dx * 0.82, dz - 1.5, 1.25);
}
for (let i = 0; i < 7; i++) sfRock(pacGroup, -13.5 + i * 4.4, DECK + 0.18, -3.2 + (i % 3) * 0.8, 0.3 + (i % 4) * 0.13);
for (let i = 0; i < 9; i++) { // irregular brown/foam blobs breaking the plume's straight far edge
  const pb = add(new THREE.SphereGeometry((i % 3 === 2 ? 0.42 : 0.85) + (i % 3) * 0.22, 9, 7), i % 3 === 2 ? sfFoamMat : sfPlumeMat,
    -8.5 + i * 2.15, DECK + 0.04, -18.6 - (i % 2) * 1.3, pacGroup, { cast: false });
  pb.scale.set(1.45, 0.16, 0.75); pb.userData.ndSkip = true;
}
const pacDebris = [];
for (let i = 0; i < 9; i++) {
  const isBarrel = i % 3 === 2;
  const d = isBarrel
    ? add(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 10), sfWoodDarkMat, -8 + i * 2.1, DECK + 0.15, -4 - (i % 4) * 2.4, pacGroup, { cast: false })
    : add(tbox(2.3, 0.16, 0.55, 1), sfWoodMat, -8 + i * 2.1, DECK + 0.12, -4 - (i % 4) * 2.4, pacGroup, { cast: false });
  d.rotation.y = i * 0.8; d.userData.baseY = d.position.y; d.userData.phase = i * 1.9; pacDebris.push(d);
}
// broken house frame washed up on the sand
const wreckFrame = new THREE.Group(); wreckFrame.position.set(8.6, DECK, -3.2); wreckFrame.rotation.set(0.12, 0.7, 0.18); wreckFrame.scale.setScalar(0.72); pacGroup.add(wreckFrame);
for (const [px, pz] of [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]])
  add(tbox(0.18, 2.6, 0.18, 1), sfWoodDarkMat, px, 1.3, pz, wreckFrame, { cast: false });
add(tbox(3.2, 0.18, 0.18, 1), sfWoodDarkMat, 0, 2.6, -1, wreckFrame, { cast: false });
add(tbox(3.2, 0.18, 0.18, 1), sfWoodDarkMat, 0, 2.6, 1, wreckFrame, { cast: false });
const roofSlab = add(tbox(3.6, 0.14, 2.8, 1), sfRoofMat, 0.5, 2.2, 0, wreckFrame, { cast: false });
roofSlab.rotation.z = 0.42;
const gulls = [];
for (let i = 0; i < 3; i++) {
  const gm = new THREE.MeshBasicMaterial({ map: P.tex(P.gull(206)), transparent: true, opacity: 0.9, fog: true, depthWrite: false, side: THREE.DoubleSide });
  const gull = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), gm);
  gull.position.set(-9 + i * 8, 11 + i * 1.6, -22 - i * 4); gull.userData.ndSkip = true; gull.userData.phase = i * 2.4;
  pacGroup.add(gull); gulls.push(gull);
}

// ================= S11 rock / investigators (0,-60) =================
const rockGroup = sfGroup(0, -60);
add(tbox(60, 0.3, 48, 6), sfDirtMat, 0, DECK - 0.16, 4, rockGroup, { cast: false });
add(tbox(34, 0.34, 20, 6), texM(P.mud(63), 10, 8, '#9a7c58'), 6, DECK - 0.12, -14, rockGroup, { cast: false }); // drained mudflat
// fractured rock face
const rockFace = add(tbox(17, 8, 4.5, 4), sfRockMat, -1, DECK + 3.6, -7.5, rockGroup);
rockFace.rotation.set(-0.14, 0, 0.03); // sloping fractured rock face, sky/hills above
for (const [bx, by, bz, bs] of [[-6.5, 2.2, -5.6, 3.4], [-2.5, 3.1, -5.9, 4.0], [1.8, 2.6, -5.7, 3.6], [5.6, 2.0, -5.8, 3.0], [-4.4, 5.2, -6.6, 3.2], [0.6, 5.8, -6.8, 3.5], [4.8, 4.9, -6.6, 2.9]]) {
  const boulder = add(new THREE.SphereGeometry(bs, 11, 8), sfRockMat, bx, DECK + by, bz, rockGroup, { cast: false });
  boulder.scale.set(1.15, 0.82, 0.72); // overlapping boulders: a rocky slope, not a flat wall
}
sfBush(rockGroup, -7.6, -4.6, 1.0); sfBush(rockGroup, 7.0, -4.4, 1.05); // scrub at the slope base only
{ // talus apron at the slope base where crumbled rock lands
  const apron = add(tbox(16, 0.4, 4.2, 4), sfRockDarkMat, -0.8, DECK + 0.42, -3.9, rockGroup, { cast: false });
  apron.rotation.x = 0.32;
}
for (const s of [-1, 1]) {
  const sh = add(new THREE.SphereGeometry(10, 11, 8), sfRockDarkMat, s * 15, 3.5, -9, rockGroup, { cast: false });
  sh.scale.set(1, 0.95, 1.25);
  sfBush(rockGroup, s * 9.5, 2, 1.2); leafyTree(s * 11.5, 6, 7.5, 1, rockGroup);
}
// broken dam remnant chunk, tilted, right of the face
const remnant = new THREE.Group(); remnant.position.set(7.6, DECK, -4.2); remnant.rotation.z = -0.16; rockGroup.add(remnant);
add(tbox(3.4, 8.5, 2.6, 3), sfDamMat, 0, 4.25, 0, remnant);
add(tbox(3.6, 0.4, 3.1, 2), sfDamDarkMat, 0, 8.65, 0, remnant, { cast: false });
for (let i = 0; i < 9; i++) sfRock(rockGroup, -7.5 + i * 1.9, DECK + 0.35, -3.4 + (i % 3) * 0.9, 0.5 + (i % 4) * 0.3);
// crumbling chunks + dust (animated)
const crumble = [];
for (let i = 0; i < 8; i++) {
  const c = sfRock(rockGroup, -5.5 + i * 1.55, 8, -4.7, 0.3 + (i % 3) * 0.14, sfRockDarkMat);
  c.userData.phase = i / 8; c.userData.baseX = -5.5 + i * 1.55; crumble.push(c);
}
const crumbleDust = [];
for (let i = 0; i < 4; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), sfDustMat());
  m.position.set(-4.5 + i * 3, DECK + 0.9, -4.2); m.userData.ndSkip = true; m.renderOrder = 2;
  m.userData.phase = i * 0.27; rockGroup.add(m); crumbleDust.push(m);
}
for (let i = 0; i < 5; i++) sfRock(rockGroup, -2.2 + i * 0.5, DECK + 0.13, 3.95 + (i % 2) * 0.35, 0.16 + (i % 3) * 0.07, sfRockDarkMat);
// survey tripod, crates, tools
const tripod = new THREE.Group(); tripod.position.set(4.6, DECK, 1.8); rockGroup.add(tripod);
for (let i = 0; i < 3; i++) {
  const a = i / 3 * Math.PI * 2;
  strut([Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75], [0, 1.75, 0], 0.05, sfWoodDarkMat, tripod);
}
add(tbox(0.62, 0.34, 0.4, 1), sfBrassMat, 0, 1.95, 0, tripod, { cast: false });
const scope = add(new THREE.CylinderGeometry(0.11, 0.13, 0.85, 9), sfIronMat, 0, 2.22, 0, tripod, { cast: false });
scope.rotation.z = Math.PI / 2;
add(tbox(1.15, 0.85, 0.85, 1), sfWoodMat, -4.9, DECK + 0.43, 2.6, rockGroup, { cast: false });
add(tbox(0.9, 0.65, 0.7, 1), sfWoodDarkMat, -4.75, DECK + 1.18, 2.55, rockGroup, { cast: false });
strut([-3.6, DECK, 3.4], [-3.1, DECK + 1.45, 3.4], 0.045, sfWoodDarkMat, rockGroup); // pick handle
add(tbox(0.85, 0.12, 0.12, 1), sfIronMat, -3.05, DECK + 1.5, 3.4, rockGroup, { cast: false });

// ================= S12 office (-120,30) =================
const officeGroup = sfGroup(-120, 30);
sfRoom(officeGroup, 9.5, 7.5, 4.7, sfWallDimMat);
add(tbox(4.4, 0.05, 3.0, 1), texM(P.rugPattern(40), 1, 1), 0, DECK + 0.03, 0.4, officeGroup, { cast: false });
const officeDesk = sfTable(officeGroup, -0.3, -0.55, 3.5, 1.5, 1.05);
add(tbox(3.5, 0.85, 0.14, 1), sfWoodDarkMat, -0.3, DECK + 0.55, 0.16, officeGroup, { cast: false }); // desk front panel
const officeLamp = sfLamp(officeGroup, -1.65, 3.1, -0.85, 1.15);
add(tbox(0.85, 0.06, 0.6, 1), sfPaperMat, 0.15, 3.14, -0.5, officeGroup, { cast: false }); // papers
add(tbox(0.7, 0.05, 0.5, 1), sfPaperMat, 0.95, 3.13, -0.75, officeGroup, { cast: false }).rotation.y = 0.3;
add(tbox(0.55, 0.2, 0.4, 1), toon({ color: '#3a4a5a' }), 1.45, 3.2, -0.45, officeGroup, { cast: false }); // report volume
// his hat, held low in front of him on the desk edge (lap reads behind desk)
const hatGroup = new THREE.Group(); hatGroup.position.set(0.85, 3.16, 0.02); officeGroup.add(hatGroup);
add(new THREE.CylinderGeometry(0.42, 0.46, 0.07, 18), toon({ color: '#33302e' }), 0, 0.04, 0, hatGroup, { cast: false });
add(new THREE.CylinderGeometry(0.26, 0.3, 0.3, 18), toon({ color: '#3d3a38' }), 0, 0.2, 0, hatGroup, { cast: false });
add(new THREE.CylinderGeometry(0.305, 0.305, 0.09, 18), toon({ color: '#1e1c1a' }), 0, 0.11, 0, hatGroup, { cast: false });
sfChair(officeGroup, -0.3, -1.75, 0);
// bookshelf left with books
add(tbox(2.0, 3.9, 0.5, 1), sfWoodDarkMat, -3.55, DECK + 1.95, -3.35, officeGroup, { cast: false });
const bookCols = ['#7a3a2a', '#3a5a6a', '#6a5a2a', '#4a3a5a', '#5a6a3a', '#8a5a3a'];
for (let shelf = 0; shelf < 4; shelf++) {
  add(tbox(1.85, 0.09, 0.44, 1), sfWoodMat, -3.55, DECK + 0.75 + shelf * 0.92, -3.12, officeGroup, { cast: false });
  for (let i = 0; i < 6; i++)
    add(tbox(0.22, 0.62 + (i % 3) * 0.08, 0.34, 1), toon({ color: bookCols[(i + shelf) % 6] }),
      -4.28 + i * 0.29, DECK + 1.12 + shelf * 0.92, -3.12, officeGroup, { cast: false });
}
sfWindow(officeGroup, 3.1, 4.45, -3.6, 1.7, 2.2, sfWindowNightMat);
const officeCurtain = add(tbox(0.55, 2.3, 0.09, 1), toon({ color: '#5a2e34' }), 2.05, 4.4, -3.5, officeGroup, { cast: false });
add(tbox(0.55, 2.3, 0.09, 1), toon({ color: '#5a2e34' }), 4.15, 4.4, -3.5, officeGroup, { cast: false });
// framed picture (no text) + wall clock silhouette without numerals is avoided:
// one framed landscape rectangle only.
add(tbox(1.5, 1.05, 0.09, 1), sfBrassMat, 0.9, 5.35, -3.62, officeGroup, { cast: false });
add(tbox(1.32, 0.88, 0.1, 1), toon({ color: '#5a6e72' }), 0.9, 5.35, -3.6, officeGroup, { cast: false });
const officeMotes = [];
for (let i = 0; i < 6; i++) {
  const m = add(new THREE.SphereGeometry(0.035, 6, 5),
    new THREE.MeshBasicMaterial({ color: '#ffe8c0', transparent: true, opacity: 0.65, fog: false }),
    -1.6 + i * 0.55, 3.8 + (i % 3) * 0.4, -0.6, officeGroup, { cast: false });
  m.userData.ndSkip = true; m.userData.phase = i * 1.7; officeMotes.push(m);
}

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
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  // sets gated to their own shots
  calGroup.visible = S.id === 'calendar';
  damGroup.visible = ['damface', 'crest', 'collapse'].includes(S.id);
  seepGroup.visible = ['seep', 'dismiss'].includes(S.id);
  clockGroup.visible = S.id === 'clock';
  powerGroup.visible = S.id === 'powerhouse';
  townGroup.visible = S.id === 'town';
  pacGroup.visible = S.id === 'pacific';
  rockGroup.visible = S.id === 'rock';
  officeGroup.visible = S.id === 'office';
  // diegetic text: one per frame max. Dam sign only in S2.
  damSign.visible = S.id === 'damface';
  // trees/bushes sway (bareTrees holds sway groups from leafyTree/bareTree)
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  // lamps flicker; glow planes face the camera
  const C = camAt(f);
  for (const lamp of [calLamp, clockLamp, officeLamp]) {
    lamp.userData.flame.scale.set(1, 1.55 + 0.3 * S.flickerK, 1);
    lamp.userData.glow.material.opacity = 0.2 + 0.14 * S.flickerK;
    lamp.userData.glow.rotation.y = Math.atan2(C.pos[0] - lamp.getWorldPosition(new THREE.Vector3()).x,
      C.pos[2] - lamp.getWorldPosition(new THREE.Vector3()).z);
  }
  // S1 calendar corner flutters
  calCorner.rotation.x = Math.sin(f * 0.14) * 0.35;
  calCorner.position.z = -3.28 + Math.abs(Math.sin(f * 0.14)) * 0.07;
  // S2/S4/S5 leaks: drips fall in a loop, streaks pulse, ripples expand
  const dripFall = (drips, topY, botY, speed) => {
    for (const d of drips) {
      const cyc = ((d.userData.phase + f * speed) % 1 + 1) % 1;
      d.position.y = topY - cyc * (topY - botY);
      d.material.opacity = 0.95;
    }
  };
  if (S.id === 'damface') {
    dripFall(leakDrips, 12.2, DECK + 0.4, 0.011);
    leakStreak.material.opacity = 0.84 + 0.1 * Math.sin(f * 0.3);
    leakPool.scale.x = 1 + 0.05 * Math.sin(f * 0.12);
  }
  if (S.id === 'seep' || S.id === 'dismiss') {
    dripFall(seepDrips, DECK + 6.2, DECK + 0.35, 0.014);
    seepStreak.material.opacity = 0.85 + 0.12 * Math.sin(f * 0.34);
    const rp = ((f * 0.02) % 1 + 1) % 1;
    seepRipple.scale.setScalar(0.5 + rp * 1.5);
    seepRipple.material.opacity = 0.4 * (1 - rp);
  }
  // S6 clock: minute hand creeps 57 -> 59.6 min, hour hand near 12, pendulum swings
  if (S.id === 'clock') {
    const mins = 57 + clamp01((f - 466) / 86) * 2.6;
    minuteHand.rotation.z = -mins / 60 * Math.PI * 2;
    hourHand.rotation.z = -((11 + mins / 60) / 12) * Math.PI * 2;
    pendulum.rotation.z = Math.sin(f * 0.21) * 0.34;
  }
  // S7 collapse: progress is LINEAR from f540, so at the f553 cut the centre
  // segments are already toppling and the burst wave already advancing —
  // no static opening frame, no smootherstep freeze.
  {
    const k = S.collapseK;
    const on = S.id === 'collapse';
    burstWave.visible = on;
    collapseSegs.forEach((seg, i) => {
      seg.rotation.x = on ? k * (0.62 + i * 0.14) : 0;
      seg.position.y = DECK - (on ? k * k * (1.6 + i * 0.5) : 0);
    });
    if (on) {
      burstWave.position.z = -3.5 + k * 17;
      burstWave.scale.y = 0.55 + k * 0.65;
      burstWave.userData.blobs.forEach((b) => { if (b.userData.y0 === undefined) b.userData.y0 = b.position.y; b.position.y = b.userData.y0 + Math.sin(f * 0.5 + b.userData.phase) * 0.14; });
      burstWave.userData.logs.forEach((l) => { l.rotation.x = f * 0.06 + l.userData.phase; l.position.y = burstWave.userData.h * (0.7 + 0.08 * Math.sin(f * 0.4 + l.userData.phase)); });
      burstSpray.forEach((m, i) => {
        m.material.opacity = 0.28 + k * 0.5;
        m.position.z = -4.5 + k * 13;
        m.position.y = 7.5 + k * 2.5 + Math.sin(f * 0.4 + i * 2) * 0.4;
        m.rotation.y = Math.atan2(C.pos[0] - m.position.x, C.pos[2] - m.position.z);
      });
      burstChunks.forEach((c) => {
        const cyc = clamp01(k * 1.25 - c.userData.phase);
        c.position.y = 11 - cyc * cyc * 8.2;
        c.position.z = -4 + cyc * 9;
        c.rotation.set(cyc * 5 + c.userData.phase * 9, cyc * 3, cyc * 4);
      });
    } else {
      burstSpray.forEach((m) => { m.material.opacity = 0; });
    }
  }
  // wave animation shared by S8/S9 (foam bobbing, logs tumbling)
  const animWave = (wave) => {
    wave.userData.blobs.forEach((b) => { if (b.userData.y0 === undefined) b.userData.y0 = b.position.y; b.position.y = b.userData.y0 + Math.sin(f * 0.5 + b.userData.phase) * 0.14; });
    wave.userData.logs.forEach((l) => { l.rotation.x = f * 0.07 + l.userData.phase; l.position.y = wave.userData.h * (0.7 + 0.08 * Math.sin(f * 0.42 + l.userData.phase)); });
  };
  // S8 powerhouse: wave advances linearly (already moving at f640), hits late
  if (S.id === 'powerhouse') {
    const k = S.wave8K;
    wave8.position.z = -19 + k * 21; // front reaches the powerhouse (z -4) at k~0.85+
    animWave(wave8);
    const hit = clamp01((k - 0.82) / 0.18);
    powerHouse.rotation.z = hit * 0.13;
    powerHouse.position.y = DECK - hit * 0.5;
    powerRoof.rotation.z = hit * 0.3;
    powerRoof.position.y = 5.6 + hit * 0.7;
    powerRoof.position.x = hit * 1.4;
    powerSpray.forEach((m, i) => {
      m.material.opacity = hit * 0.65;
      m.position.z = -1 + hit * 3;
      m.rotation.y = Math.atan2(C.pos[0] - (-60 + m.position.x), C.pos[2] - (30 + m.position.z));
    });
  }
  // S9 town: wave advances linearly down the street; houses topple as it passes
  if (S.id === 'town') {
    const k = S.wave9K;
    const frontZ = -15 + k * 24; // local z of the wave centre
    wave9.position.z = frontZ;
    animWave(wave9);
    townHouses.forEach((h) => {
      const passed = clamp01((frontZ + 2 - h.userData.z) / 6);
      h.rotation.z = -h.userData.side * passed * 0.34;
      h.rotation.x = passed * 0.1;
      h.position.y = DECK - passed * 0.55;
    });
  }
  // S10 pacific: brown plume spreads into the blue, foam laps, debris bobs
  if (S.id === 'pacific') {
    const k = S.plumeK;
    plume.scale.set(0.7 + k * 0.7, 1, 0.65 + k * 1.15);
    plume.position.z = -11 - k * 5;
    plume.material.opacity = 0.72 + k * 0.22;
    plumeTongue.material.opacity = 0.6 + k * 0.3;
    foamLines.forEach((fl) => {
      fl.position.z = fl.userData.baseZ + Math.sin(f * 0.045 + fl.userData.phase) * 1.15;
      fl.material.opacity = 0.55 + 0.35 * Math.sin(f * 0.07 + fl.userData.phase);
    });
    pacDebris.forEach((d) => {
      d.position.y = d.userData.baseY + Math.sin(f * 0.09 + d.userData.phase) * 0.13;
      d.rotation.z = Math.sin(f * 0.07 + d.userData.phase) * 0.14;
    });
    gulls.forEach((g) => {
      g.position.x += Math.sin(f * 0.01 + g.userData.phase) * 0.03 + 0.025;
      g.position.y += Math.sin(f * 0.08 + g.userData.phase) * 0.02;
      g.rotation.y = Math.atan2(C.pos[0] - (120 + g.position.x), C.pos[2] - (-30 + g.position.z));
    });
  }
  // S11 rock crumbles: chunks fall in staggered loops + dust puffs at the base
  if (S.id === 'rock') {
    crumble.forEach((c) => { // short fall at the slope base only — never floating high on the face
      const cyc = ((c.userData.phase + f * 0.0085) % 1 + 1) % 1;
      c.position.y = DECK + 1.05 - cyc * cyc * 0.72;
      c.position.x = c.userData.baseX + cyc * 0.4;
      c.position.z = -4.95 + cyc * 0.95;
      c.rotation.set(cyc * 6, cyc * 4, cyc * 5);
    });
    crumbleDust.forEach((m) => {
      const cyc = ((m.userData.phase + f * 0.0085) % 1 + 1) % 1;
      m.material.opacity = 0.5 * Math.sin(cyc * Math.PI);
      m.scale.setScalar(0.7 + cyc * 1.1);
      m.rotation.y = Math.atan2(C.pos[0] - m.position.x, C.pos[2] - (-60 + m.position.z));
    });
  }
  // S12 office: curtain sway, dust motes drift in the lamplight
  if (S.id === 'office') {
    officeCurtain.rotation.z = Math.sin(f * 0.06) * 0.045;
    officeMotes.forEach((m) => {
      m.position.y += Math.sin(f * 0.05 + m.userData.phase) * 0.004;
      m.position.x += Math.cos(f * 0.04 + m.userData.phase) * 0.003;
    });
  }
  // engine clouds drift; hidden indoors; moon only at night outdoors
  const outdoor = !['calendar', 'clock', 'office'].includes(S.id);
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    if (!c.visible) continue;
    const night = ['collapse', 'powerhouse'].includes(S.id);
    c.material.opacity = night ? 0.32 : 0.55;
    c.material.color.set(night ? '#5a6a8a' : '#ffffff');
  }
  moonMesh.visible = ['collapse', 'powerhouse'].includes(S.id);
  if (moonMesh.visible) moonMesh.position.set(S.id === 'collapse' ? -28 : -92, 30, S.id === 'collapse' ? -70 : -25);
  // warm fill light per shot
  const glowAt = {
    calendar: [60, 4.4, -28.5, 1.2], damface: [0, 9, 6, 1.0], crest: [0, 19, -2, 1.0],
    seep: [60, 5, 33, 1.0], dismiss: [60, 5, 33, 1.0], clock: [-58, 4.4, -28.5, 1.15],
    collapse: [0, 10, 4, 1.2], powerhouse: [-58, 9, 34, 1.15], town: [120, 9, 38, 1.1],
    pacific: [120, 7, -24, 1.0], rock: [0, 7, -52, 1.0], office: [-121.5, 4.6, 29, 1.25],
  }[S.id];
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


