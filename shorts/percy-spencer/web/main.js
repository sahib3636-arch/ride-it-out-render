import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { TOTAL, JAM_F, STING_F, smooth, shotAt, camAt, dofAt, lightFor, actorsAt, worldAt, fxAt } from './story.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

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
const grad = (() => { const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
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
      float streak = smoothstep(.78, .85, noise(vW.xz*vec2(1.2,.35) + vec2(0., -t*.6)));
      c = mix(c, glint, streak*.35);
      gl_FragColor = vec4(c,1.);
      #include <fog_fragment>
    }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = 0;
water.userData.nd = waterNd; water.receiveShadow = false; scene.add(water);

// Splice into web/main.js between "// ---------- materials for this short ----------"
// and "// ---------- cards ----------". Stations: the Raytheon lab (0,2,0, shots 1-7),
// the showroom (60,2,0, shots 8-9), the office (0,2,60, shots 10-11).
// Rooms are 3-walled sets (open to the south where the camera sits) with floors extending
// under the camera — the YWS interior pattern. Ceilings gated off only in the two steep
// high-angle shots (popcorn, counter).

// Splice into web/main.js between "// ---------- materials for this short ----------"
// and "// ---------- cards ----------". Stations: the Raytheon lab (0,2,0, shots 1-7),
// the showroom (60,2,0, shots 8-9), the office (0,2,60, shots 10-11).
// Rooms are 3-walled sets (open to the south where the camera sits) with floors extending
// under the camera — the YWS interior pattern. Ceilings gated off only in the two steep
// high-angle shots (popcorn, counter).

// Splice into web/main.js between "// ---------- materials for this short ----------"
// and "// ---------- cards ----------". Stations: the Raytheon lab (0,2,0, shots 1-7),
// the showroom (60,2,0, shots 8-9), the office (0,2,60, shots 10-11).
// Rooms are 3-walled sets (open to the south where the camera sits) with floors extending
// under the camera — the YWS interior pattern. Ceilings gated off only in the two steep
// high-angle shots (popcorn, counter).

// Splice into web/main.js between "// ---------- materials for this short ----------"
// and "// ---------- cards ----------". Stations: the Raytheon lab (0,2,0, shots 1-7),
// the showroom (60,2,0, shots 8-9), the office (0,2,60, shots 10-11).
// Rooms are 3-walled sets (open to the south where the camera sits) with floors extending
// under the camera — the YWS interior pattern. Ceilings gated off only in the two steep
// high-angle shots (popcorn, counter).

// Splice into web/main.js between "// ---------- materials for this short ----------"
// and "// ---------- cards ----------". Stations: the Raytheon lab (0,2,0, shots 1-7),
// the showroom (60,2,0, shots 8-9), the office (0,2,60, shots 10-11).
// Rooms are 3-walled sets (open to the south where the camera sits) with floors extending
// under the camera — the YWS interior pattern. Ceilings gated off only in the two steep
// high-angle shots (popcorn, counter).

// ---------- materials for this short ----------
const labWallMat = texM(P.plaster(8), 1, 1);
const labWallMat2 = texM(P.plaster(18, 28), 1, 1);
const brickMat = texM(P.brickWall(41), 2, 2);
const woodFloorMat = texM(P.planks(1), 4, 2);
const benchWoodMat = texM(P.planks(11), 1, 1);
const steelMat = toon({ color: '#5c5a57' });
const boxSteelMat = toon({ color: '#8a8880' }); // the carried metal box: lighter steel so its front face doesn't read as a black monolith (round A)
const steelDarkMat = toon({ color: '#3d4148' });
const copperMat = toon({ color: '#b87333' });
const brassMat = toon({ color: '#b08a4a' });
const ironMat = toon({ color: '#5c5a57' });
const darkWoodMat = toon({ color: '#4a3524' });
const whiteMetalMat = toon({ color: '#e8e8e2' });
const whiteMetalMat2 = toon({ color: '#d8d8d0' });
const cabinetDarkMat = toon({ color: '#6a6055' }); // the silhouette body: dark grey-brown, clearly lighter than near-black, matching the P.cabSilhouette() field (fix round: '#4a4640' still read as a black void)
const windowLightMat = toon({ color: '#bfe0f0' });
const lampGlowMat = toon({ color: '#ffe8b0' });
const screenGreenMat = toon({ color: '#3a8a4a', emissive: '#1a5a2a', emissiveIntensity: 0.7 });
const paperMat = toon({ color: '#f2ead8' });
const moneyMat = toon({ color: '#7aa85a' });
const moneyDarkMat = toon({ color: '#4a7a3a' });
const skinMat = toon({ color: '#f5c9a0' });
const skinBasicMat = new THREE.MeshBasicMaterial({ color: '#f5c9a0', fog: true }); // the sliding hand, UNLIT like the 2D character cards: the office desk sits in the north wall's shadow, so lit skin renders brown like the desk wood (fix round: the hand read as wooden slats)
const yolkMat = toon({ color: '#f2c230' });
const kernelMat = toon({ color: '#e8d8a0' });
const puffMat = toon({ color: '#f8f8f0' });
const showWallMat = texM(P.plaster(72, 30), 1, 1);
const officeWallMat = texM(P.plaster(52, 40), 1, 1);

// ---------- TERRAIN: plain ground under everything ----------
// One continuous grass ground plane at y=1.98. Stations build their own floors on top.
// (All three stations are indoors; the ground is only a base so nothing floats on void.)
{
  const gGeo = new THREE.PlaneGeometry(1600, 1600);
  const ground = new THREE.Mesh(gGeo, texM(P.grass(6), 40, 40));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 1.98; ground.receiveShadow = true; scene.add(ground);
}
// distant low hills, so the horizon is never empty if a camera ever sees out
for (const [hx, hz, hr] of [[-120, -140, 55], [80, -160, 70], [150, 60, 60], [-140, 80, 65]]) {
  const h = add(new THREE.SphereGeometry(hr, 16, 12), toon({ color: '#7aa64c' }), hx, 8 - hr * 0.32, hz, world, { cast: false });
  h.scale.y = 0.32;
}

// clouds + sun: white day clouds drifting, a pale sun disc high up
const clouds = [];
{ const r = P.rng(90);
  for (let i = 0; i < 10; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
    const a = r() * Math.PI * 2, d = 500 + r() * 250; m.position.set(Math.cos(a) * d, 140 + r() * 120, Math.sin(a) * d); m.scale.setScalar(180 + r() * 120);
    m.userData.baseX = m.position.x;
    m.userData.ndSkip = true; m.userData.isCloud = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  }
  const sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: P.tex(P.radial('255,240,200', 0.95)), transparent: true, opacity: 0.95, fog: false, depthWrite: false }));
  sunDisc.position.set(320, 280, -380); sunDisc.scale.setScalar(46);
  sunDisc.userData.ndSkip = true; sunDisc.renderOrder = -1; scene.add(sunDisc); clouds.push(sunDisc);
}

// billboards that always face the camera — pushed into `clouds` so renderFrame turns them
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
// a wall sign: the same plaque canvas on a wall-facing plane (not a billboard)
const wallSign = (text, w, h, px, py, pz, parent) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: P.tex(textPlaque(text, 1024, 256)), transparent: false, fog: true }));
  m.position.set(px, py, pz); m.userData.ndSkip = true; parent.add(m); return m;
};

// ---------- The Raytheon radar lab (shots 1-7) ----------
// Room x -6..6, z -5..5, floor y=2, ceiling y=7.5, open to the south (camera side).
// The workbench runs along the north wall (z=-3.5) with the magnetron at x=-1, the radar
// set behind it at x=-3.5, the kettle test at x=2, the patent desk in the east corner.
const labGroup = new THREE.Group(); scene.add(labGroup);
let labCeiling, magGlow, radarGlow;
const kernels = [], puffs = [];
let eggMesh, boxGroup, wavesBill, stampGroup, formMesh, formPlainTex, formStampedTex;
{
  add(tbox(12, 0.1, 18, 2), woodFloorMat, 0, 1.96, 4, labGroup, { cast: false }); // floor runs south to z=13, under the camera
  add(tbox(12, 5.5, 0.4, 2), labWallMat, 0, 4.75, -5, labGroup);          // north wall
  add(tbox(0.4, 5.5, 10, 2), labWallMat, 6, 4.75, 0, labGroup);           // east wall
  add(tbox(0.4, 5.5, 10, 2), labWallMat2, -6, 4.75, 0, labGroup);         // west wall
  labCeiling = new THREE.Group(); labGroup.add(labCeiling);
  add(tbox(12, 0.15, 10, 2), M.plank, 0, 7.5, 0, labCeiling, { cast: false }); // ceiling (gated off in the steep popcorn shot only)
  for (const bz of [-3, 0, 3]) add(tbox(12, 0.3, 0.4, 1), M.beamDark, 0, 7.3, bz, labCeiling); // ceiling beams
  // windows with daylight on the east + west walls: bright planes + cross bars
  for (const [wx, ry] of [[5.78, -Math.PI / 2], [-5.78, Math.PI / 2]]) {
    for (const wz of [-1, 2]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0), windowLightMat);
      win.position.set(wx, 4.8, wz); win.rotation.y = ry; win.userData.ndSkip = true; labGroup.add(win);
      const barV = add(tbox(0.06, 2.0, 0.06, 1), darkWoodMat, wx + (wx < 0 ? 0.04 : -0.04), 4.8, wz, labGroup, { cast: false });
      const barH = add(tbox(0.06, 0.06, 1.6, 1), darkWoodMat, wx + (wx < 0 ? 0.04 : -0.04), 4.8, wz, labGroup, { cast: false });
      void barV; void barH;
    }
  }
  // "1945" — diegetic text element 1 of 3: a wall sign above the bench, shot 1 only
  wallSign('1945', 1.8, 0.45, 0, 6.4, -4.78, labGroup);
  // a wall clock on the north wall, east side — at x=3.1 so it sits fully in the wide
  // shot's frame (fix round: at 3.5 it was half-cut at the right edge)
  const clock = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.MeshBasicMaterial({ map: P.tex(P.clockFace(24)), transparent: false, fog: true }));
  clock.position.set(3.1, 6, -4.78); clock.userData.ndSkip = true; labGroup.add(clock);
  // a blueprint poster on the west wall: magnetron diagram (circles + lines on paper)
  const bpC = document.createElement('canvas'); bpC.width = 512; bpC.height = 640; const bg = bpC.getContext('2d');
  bg.fillStyle = '#e8e0c8'; bg.fillRect(0, 0, 512, 640);
  bg.strokeStyle = '#3a3a4a'; bg.lineWidth = 4; bg.strokeRect(20, 20, 472, 600);
  bg.beginPath(); bg.arc(256, 280, 120, 0, 7); bg.stroke();
  bg.beginPath(); bg.arc(256, 280, 70, 0, 7); bg.stroke();
  for (let a = 0; a < 8; a++) { const an = a / 8 * Math.PI * 2; bg.beginPath(); bg.moveTo(256 + Math.cos(an) * 70, 280 + Math.sin(an) * 70); bg.lineTo(256 + Math.cos(an) * 120, 280 + Math.sin(an) * 120); bg.stroke(); }
  bg.fillStyle = '#3a3a4a'; bg.font = 'bold 44px DejaVu Serif, serif'; bg.textAlign = 'center';
  bg.fillText('MAGNETRON', 256, 500); bg.font = '32px DejaVu Serif, serif'; bg.fillText('FIG. 1', 256, 550);
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4),
    new THREE.MeshBasicMaterial({ map: P.tex(bpC), transparent: false, fog: true }));
  poster.position.set(-5.78, 4.6, -2); poster.rotation.y = Math.PI / 2; poster.userData.ndSkip = true; labGroup.add(poster);
  // hanging lamps: cord + shade + warm bulb over the bench and the room — hung from the
  // ceiling group, so they vanish with the ceiling in the steep popcorn shot. The east
  // lamp sits over the kettle end so neither lamp hangs in front of the "1945" sign —
  // at (1.5, -2) so its shade sits fully in the wide shot's frame (fix round: at
  // (2.5, -1) the shade was half-cut at the top-right edge).
  for (const [lx, lz] of [[1.5, -2], [-3, 2]]) {
    const lamp = new THREE.Group(); lamp.position.set(lx, 7.4, lz); labCeiling.add(lamp);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), ironMat, 0, -0.45, 0, lamp, { cast: false });
    const shade = add(new THREE.ConeGeometry(0.35, 0.3, 12), brassMat, 0, -1.0, 0, lamp, { cast: false });
    shade.rotation.x = Math.PI;
    add(new THREE.SphereGeometry(0.14, 10, 8), lampGlowMat, 0, -1.15, 0, lamp, { cast: false });
  }
  // shelves on the west wall: jars, coils, books (kept 0.02 proud of the wall face)
  for (const sy of [3.6, 4.6]) add(tbox(0.35, 0.06, 2.4, 1), darkWoodMat, -5.6, sy, -1, labGroup, { cast: false });
  const jarCols = ['#7a8a3a', '#3a6a8a', '#8a5a3a', '#5a7a5a'];
  for (let i = 0; i < 4; i++) {
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 10), toon({ color: jarCols[i] }), -5.6, 3.78, -1.8 + i * 0.55, labGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 10), toon({ color: jarCols[(i + 2) % 4] }), -5.6, 4.78, -1.8 + i * 0.55, labGroup, { cast: false });
  }
  // the workbench along the north wall: top + legs + lower shelf
  add(tbox(8, 0.12, 1.2, 1), benchWoodMat, 0, 2.9, -3.5, labGroup);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.1, 0.9, 0.1, 1), darkWoodMat, sx * 3.8, 2.45, -3.5 + sz * 0.5, labGroup);
  add(tbox(8, 0.08, 1.0, 1), benchWoodMat, 0, 2.3, -3.5, labGroup, { cast: false }); // lower shelf
  add(tbox(0.5, 0.3, 0.4, 1), steelMat, -3, 2.5, -3.5, labGroup, { cast: false }); // a toolbox on the lower shelf
  add(tbox(0.4, 0.25, 0.35, 1), toon({ color: '#7a3a28' }), 3, 2.48, -3.5, labGroup, { cast: false }); // a book on the lower shelf
  // the magnetron on the bench at x=-1: base + copper tube + fins + glowing core
  add(tbox(0.5, 0.25, 0.4, 1), steelDarkMat, -1, 3.08, -3.5, labGroup); // base
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 12), copperMat, -1, 3.45, -3.5, labGroup); // the tube
  for (let i = 0; i < 4; i++) { // cooling fins around the tube
    const fin = add(tbox(0.42, 0.02, 0.06, 1), copperMat, -1, 3.3 + i * 0.1, -3.5, labGroup, { cast: false });
    fin.rotation.y = i * 0.4;
  }
  add(new THREE.SphereGeometry(0.09, 10, 8), toon({ color: '#ffb43a', emissive: '#ff8a00', emissiveIntensity: 1.2 }), -1, 3.74, -3.5, labGroup, { cast: false }); // the glowing core
  magGlow = billboard(P.radial('255,180,60', 0.8), 1.4, 1.4, -1, 3.5, -3.4); // the hum-glow, flickers
  // cables from the magnetron to the radar set, sagging slightly
  const cable1 = add(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6), toon({ color: '#1a1a1a' }), -2.2, 3.1, -3.9, labGroup, { cast: false });
  cable1.rotation.z = Math.PI / 2 - 0.12; cable1.rotation.y = 0.15;
  const cable2 = add(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 6), toon({ color: '#1a1a1a' }), -2.2, 3.0, -3.7, labGroup, { cast: false });
  cable2.rotation.z = Math.PI / 2 - 0.08; cable2.rotation.y = 0.1;
  // the radar set behind the bench: tall cabinet + green screen + dials + knobs
  add(tbox(1.2, 2.2, 0.6, 1), steelMat, -3.5, 3.1, -4.3, labGroup); // cabinet (base y=2, top y=4.2)
  const screen = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24), screenGreenMat);
  screen.position.set(-3.5, 3.9, -3.98); screen.userData.ndSkip = true; labGroup.add(screen);
  add(new THREE.TorusGeometry(0.34, 0.03, 8, 24), brassMat, -3.5, 3.9, -3.98, labGroup, { cast: false }); // screen rim
  radarGlow = billboard(P.radial('80,200,100', 0.7), 0.9, 0.9, -3.5, 3.9, -3.9); // the screen glow
  for (let i = 0; i < 3; i++) { // dials under the screen
    add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12), brassMat, -3.85 + i * 0.35, 3.3, -3.98, labGroup, { cast: false }).rotation.x = Math.PI / 2;
    const needle = add(tbox(0.015, 0.12, 0.02, 1), toon({ color: '#1a1a1a' }), -3.85 + i * 0.35, 3.32, -3.95, labGroup, { cast: false });
    needle.rotation.z = -0.5 + i * 0.5;
  }
  for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.04, 8, 6), ironMat, -3.9 + i * 0.2, 3.0, -3.97, labGroup, { cast: false }); // knobs
  // dials on the bench front, east of the magnetron
  for (let i = 0; i < 3; i++) {
    add(tbox(0.3, 0.25, 0.2, 1), steelDarkMat, 1.5 + i * 0.5, 3.08, -3.5, labGroup, { cast: false });
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 12), paperMat, 1.5 + i * 0.5, 3.1, -3.39, labGroup, { cast: false }).rotation.x = Math.PI / 2;
  }
  // a stool by the bench + crates by the east wall, north end (round A: at z=-1 they
  // loomed in the patent camera's foreground at the frame's right edge)
  add(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), darkWoodMat, 1.5, 2.55, -2, labGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.05, 0.07, 0.55, 8), darkWoodMat, 1.5, 2.28, -2, labGroup, { cast: false });
  add(tbox(0.7, 0.7, 0.7, 1), benchWoodMat, 5.3, 2.35, -4.3, labGroup); // crate
  add(tbox(0.55, 0.55, 0.55, 1), benchWoodMat, 5.3, 2.97, -4.3, labGroup, { cast: false }); // crate on top
  add(tbox(0.6, 0.6, 0.6, 1), benchWoodMat, 5.3, 2.3, -3.2, labGroup, { cast: false }); // another crate
  // ---- the popcorn test: six kernels scattered around the magnetron on the bench ----
  const kernelSpots = [[-1.7, -3.2], [-0.4, -3.8], [-1.9, -3.7], [-0.2, -3.2], [-1.3, -3.9], [-0.6, -3.6]];
  for (const [kx, kz] of kernelSpots) {
    const k = add(new THREE.SphereGeometry(0.06, 8, 6), kernelMat, kx, 3.0, kz, labGroup, { cast: false });
    k.scale.set(1, 0.8, 1); kernels.push(k);
    const pf = add(new THREE.SphereGeometry(0.09, 10, 8), puffMat, kx, 3.02, kz, labGroup, { cast: false });
    pf.scale.setScalar(0.01); puffs.push(pf);
  }
  // ---- the egg test: a kettle on the bench at x=2, the magnetron mounted above it.
  // The kettle is OPEN (no lid) so the colleague can peer in at the egg.
  add(new THREE.CylinderGeometry(0.28, 0.32, 0.45, 14), steelMat, 2, 3.2, -3.5, labGroup); // the kettle
  const spout = add(new THREE.CylinderGeometry(0.05, 0.08, 0.4, 8), steelMat, 2.32, 3.25, -3.5, labGroup, { cast: false });
  spout.rotation.z = -0.6;
  const handle = add(new THREE.TorusGeometry(0.16, 0.03, 8, 16, Math.PI), ironMat, 1.68, 3.3, -3.5, labGroup, { cast: false });
  handle.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) add(tbox(0.06, 1.1, 0.06, 1), steelDarkMat, 2 + s * 0.35, 3.5, -3.5, labGroup, { cast: false }); // the stand posts, standing on the bench
  add(tbox(0.8, 0.08, 0.2, 1), steelDarkMat, 2, 4.12, -3.5, labGroup, { cast: false }); // the stand top bar
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.35, 12), copperMat, 2, 3.9, -3.5, labGroup); // the small magnetron above the kettle
  eggMesh = add(new THREE.SphereGeometry(0.09, 10, 8), paperMat, 2, 3.5, -3.5, labGroup, { cast: false }); // the egg, peeking from the kettle
  eggMesh.scale.set(1, 1.3, 1);
  // ---- the metal box: open-front box Spencer carries and sets over the magnetron.
  // 0.85 x 0.75 x 0.65 m (round A: the 1.2 m box filled half the frame and hid Spencer);
  // the centre is the group origin, so it spans y -0.375..0.375 around boxY.
  boxGroup = new THREE.Group(); labGroup.add(boxGroup);
  add(tbox(0.85, 0.06, 0.65, 1), boxSteelMat, 0, 0.375, 0, boxGroup); // top
  add(tbox(0.85, 0.75, 0.06, 1), boxSteelMat, 0, 0, -0.295, boxGroup); // back
  for (const s of [-1, 1]) add(tbox(0.06, 0.75, 0.65, 1), boxSteelMat, s * 0.395, 0, 0, boxGroup); // sides
  add(tbox(0.85, 0.08, 0.65, 1), steelDarkMat, 0, -0.335, 0, boxGroup); // bottom rim
  add(tbox(0.4, 0.06, 0.06, 1), brassMat, 0, 0.435, 0, boxGroup, { cast: false }); // handle on top
  // the trapped waves: three glowing sine lines on a transparent plane inside the box
  const wvC = document.createElement('canvas'); wvC.width = 512; wvC.height = 384; const wg = wvC.getContext('2d');
  wg.strokeStyle = '#ffb43a'; wg.lineWidth = 7; wg.lineCap = 'round';
  for (let r = 0; r < 3; r++) {
    wg.beginPath();
    for (let x = 0; x <= 512; x += 8) { const y = 80 + r * 110 + Math.sin(x / 512 * Math.PI * 4 + r * 1.3) * 34; x === 0 ? wg.moveTo(x, y) : wg.lineTo(x, y); }
    wg.stroke();
  }
  wavesBill = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.5),
    new THREE.MeshBasicMaterial({ map: P.tex(wvC), transparent: true, opacity: 0, fog: false, depthWrite: false }));
  wavesBill.position.set(0, 0, 0.15); wavesBill.userData.ndSkip = true; wavesBill.renderOrder = -1; boxGroup.add(wavesBill);
  boxGroup.position.set(-2.15, 2.95, -1.0); // carried position at f409 (worldState drives it)
  // ---- the patent desk in the east corner: form + stamp + pen ----
  add(tbox(1.8, 0.1, 1.0, 1), benchWoodMat, 4.2, 2.85, -3, labGroup); // desk top
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.08, 0.85, 0.08, 1), darkWoodMat, 4.2 + sx * 0.8, 2.42, -3 + sz * 0.4, labGroup);
  add(tbox(0.35, 0.3, 0.3, 1), toon({ color: '#7a3a28' }), 4.9, 3.05, -3.2, labGroup, { cast: false }); // a book on the desk
  // the patent form: plain until the stamp lands, then the red FILED text appears
  formPlainTex = P.tex(P.ledgerPage(45));
  const stampedC = P.ledgerPage(45);
  const sg = stampedC.getContext('2d');
  sg.save(); sg.translate(256, 330); sg.rotate(-0.21); sg.fillStyle = '#b8282b'; sg.textAlign = 'center';
  sg.font = 'bold 52px DejaVu Serif, serif'; sg.fillText('FILED', 0, -10);
  sg.font = 'bold 44px DejaVu Serif, serif'; sg.fillText('8 OCT 1945', 0, 50);
  sg.strokeStyle = '#b8282b'; sg.lineWidth = 5; sg.strokeRect(-190, -80, 380, 170); sg.restore();
  formStampedTex = P.tex(stampedC);
  formMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9),
    new THREE.MeshBasicMaterial({ map: formPlainTex, transparent: false, fog: true }));
  formMesh.rotation.x = -Math.PI / 2; formMesh.position.set(3.9, 2.92, -3); formMesh.userData.ndSkip = true; labGroup.add(formMesh);
  const pen = add(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 6), toon({ color: '#1a1a1a' }), 4.55, 2.92, -2.8, labGroup, { cast: false });
  pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.5;
  // the rubber stamp above the form: handle + base, dips on "filed"
  stampGroup = new THREE.Group(); stampGroup.position.set(3.9, 3.35, -3); labGroup.add(stampGroup);
  add(new THREE.CylinderGeometry(0.09, 0.12, 0.12, 12), darkWoodMat, 0, 0.06, 0, stampGroup, { cast: false }); // stamp base
  add(new THREE.CylinderGeometry(0.05, 0.07, 0.22, 10), toon({ color: '#8a5a2a' }), 0, 0.22, 0, stampGroup, { cast: false }); // stamp handle
  add(new THREE.SphereGeometry(0.06, 10, 8), toon({ color: '#8a5a2a' }), 0, 0.36, 0, stampGroup, { cast: false }); // handle knob
}

// ---------- The showroom (shots 8-9) ----------
// Room x 54..66, z -6..6, floor y=2, ceiling y=7.5. The tall white Radarange cabinet at
// (60,2,-2) with its dial and water-cooling pipe; the hand truck for shot 9.
const showGroup = new THREE.Group(); scene.add(showGroup);
let cabinetGroup, truckGroup, pipeFloor;
{
  add(tbox(12, 0.1, 14, 2), texM(P.planks(1), 4, 2), 60, 1.96, 1, showGroup, { cast: false }); // floor runs south to z=8, under the camera
  add(tbox(12, 5.5, 0.4, 2), showWallMat, 60, 4.75, -6, showGroup);          // north wall
  add(tbox(0.4, 5.5, 12, 2), showWallMat, 54, 4.75, 0, showGroup);           // west wall
  add(tbox(0.4, 5.5, 12, 2), showWallMat, 66, 4.75, 0, showGroup);           // east wall
  add(tbox(12, 0.15, 12, 2), M.plank, 60, 7.5, 0, showGroup, { cast: false }); // ceiling
  for (const bz of [-3, 0, 3]) add(tbox(12, 0.3, 0.4, 1), M.beamDark, 60, 7.3, bz, showGroup); // ceiling beams
  // a big window on the north wall with daylight
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.0), windowLightMat);
  win.position.set(57, 4.5, -5.78); win.userData.ndSkip = true; showGroup.add(win);
  add(tbox(0.08, 3.0, 0.08, 1), darkWoodMat, 57, 4.5, -5.75, showGroup, { cast: false });
  add(tbox(2.5, 0.08, 0.08, 1), darkWoodMat, 57, 4.5, -5.75, showGroup, { cast: false });
  // the Radarange cabinet: 1.2 m wide, 2.6 m tall — taller than a 2.25 m stickman card,
  // which is the "nearly six feet tall" read (a real man is ~5 ft 9 in; the cabinet tops him)
  cabinetGroup = new THREE.Group(); showGroup.add(cabinetGroup);
  add(tbox(1.2, 2.6, 0.9, 1), whiteMetalMat, 0, 1.3, 0, cabinetGroup); // body
  // the door front: one textured plane (window + plain gauge dial + handle + vent slats).
  // Round A: the 3D clock-face dial + door seam + slats read as a grandfather clock.
  const cabFront = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.2),
    new THREE.MeshBasicMaterial({ map: P.tex(P.cabFront()), transparent: false, fog: true }));
  cabFront.position.set(0, 1.3, 0.48); cabFront.userData.ndSkip = true; cabinetGroup.add(cabFront);
  add(tbox(1.24, 0.08, 0.94, 1), steelDarkMat, 0, 0.04, 0, cabinetGroup, { cast: false }); // the plinth
  // the water-cooling pipe: down the cabinet's east side (a child of the cabinet, so it
  // leans with it on the truck), then along the floor to the east wall — the floor run is
  // a child of the showroom and shows only in the upright showroom shot
  add(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 10), copperMat, 0.66, 0.8, 0, cabinetGroup, { cast: false });
  cabinetGroup.position.set(60, 2, -2);
  pipeFloor = add(new THREE.CylinderGeometry(0.06, 0.06, 5.2, 10), copperMat, 63.2, 2.08, -2, showGroup, { cast: false });
  pipeFloor.rotation.z = Math.PI / 2;
  // the hand truck: rails + toe plate + wheels + handles (visible in shot 9 only)
  truckGroup = new THREE.Group(); truckGroup.position.set(60, 2, -1.2); showGroup.add(truckGroup);
  for (const s of [-1, 1]) add(tbox(0.08, 2.2, 0.08, 1), steelDarkMat, s * 0.35, 1.1, 0, truckGroup);
  add(tbox(0.78, 0.08, 0.08, 1), steelDarkMat, 0, 2.15, 0, truckGroup, { cast: false });
  add(tbox(0.78, 0.06, 0.5, 1), steelMat, 0, 0.08, 0.25, truckGroup, { cast: false }); // the toe plate
  for (const s of [-1, 1]) { // the wheels
    const w = add(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 14), toon({ color: '#1a1a1a' }), s * 0.42, 0.22, -0.05, truckGroup, { cast: false });
    w.rotation.z = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 10), brassMat, s * 0.42, 0.22, -0.05, truckGroup, { cast: false }).rotation.z = Math.PI / 2;
  }
  for (const s of [-1, 1]) { // the handles, angled back toward the pushers
    const h = add(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 8), steelDarkMat, s * 0.35, 2.4, 0.2, truckGroup, { cast: false });
    h.rotation.x = 0.7;
  }
  truckGroup.visible = false;
  // set dressing: a few crates in the corner + a wall clock
  add(tbox(0.7, 0.7, 0.7, 1), benchWoodMat, 63.5, 2.35, -4.5, showGroup);
  add(tbox(0.55, 0.55, 0.55, 1), benchWoodMat, 63.5, 3.05, -4.5, showGroup, { cast: false });
  const sclock = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.MeshBasicMaterial({ map: P.tex(P.clockFace(24)), transparent: false, fog: true }));
  sclock.position.set(63, 6, -5.78); sclock.userData.ndSkip = true; showGroup.add(sclock);
}

// ---------- The office (shots 10-11) ----------
// Room x -6..6, z 54..66, floor y=2, ceiling y=7.5. The desk at the north wall (z=55.5)
// holds the banknotes (shot 10) and Spencer (shot 11); the giant Radarange silhouette
// hangs on the north wall behind him.
const officeGroup = new THREE.Group(); scene.add(officeGroup);
let officeCeiling, stackGroup, handProp, bonusPlaque, silhouetteGroup;
{
  add(tbox(12, 0.1, 14, 2), woodFloorMat, 0, 1.96, 61, officeGroup, { cast: false }); // floor runs south to z=68, under the camera
  add(tbox(12, 5.5, 0.4, 2), officeWallMat, 0, 4.75, 54, officeGroup);          // north wall
  add(tbox(0.4, 5.5, 12, 2), officeWallMat, 6, 4.75, 60, officeGroup);         // east wall
  add(tbox(0.4, 5.5, 12, 2), officeWallMat, -6, 4.75, 60, officeGroup);        // west wall
  officeCeiling = new THREE.Group(); officeGroup.add(officeCeiling);
  add(tbox(12, 0.15, 12, 2), M.plank, 0, 7.5, 60, officeCeiling, { cast: false }); // ceiling (gated off in the steep counter shot only)
  for (const bz of [57, 60, 63]) add(tbox(12, 0.3, 0.4, 1), M.beamDark, 0, 7.3, bz, officeCeiling); // ceiling beams
  // a window with warm evening light on the east wall
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0), toon({ color: '#f2d8a0' }));
  win.position.set(5.78, 4.8, 60); win.rotation.y = -Math.PI / 2; win.userData.ndSkip = true; officeGroup.add(win);
  add(tbox(0.06, 2.0, 0.06, 1), darkWoodMat, 5.74, 4.8, 60, officeGroup, { cast: false });
  add(tbox(0.06, 0.06, 1.6, 1), darkWoodMat, 5.74, 4.8, 60, officeGroup, { cast: false });
  // the desk at the north wall
  add(tbox(2.2, 0.1, 1.1, 1), benchWoodMat, 0, 2.85, 55.5, officeGroup); // desk top
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.09, 0.85, 0.09, 1), darkWoodMat, sx * 1.0, 2.42, 55.5 + sz * 0.45, officeGroup);
  add(tbox(0.5, 0.6, 0.9, 1), darkWoodMat, 0.75, 2.55, 55.5, officeGroup, { cast: false }); // drawers
  for (let i = 0; i < 2; i++) add(tbox(0.3, 0.04, 0.06, 1), brassMat, 0.75, 2.45 + i * 0.25, 55.97, officeGroup, { cast: false }); // drawer handles
  // the desk lamp: base + arm + shade + warm bulb — at x=-0.6 so the shade sits fully
  // inside the tight counter shot's frame (fix round: at -0.8 it was half-cut at the
  // left edge; the desk's ends are cropped in the close-up, the lamp must not be)
  add(new THREE.CylinderGeometry(0.12, 0.14, 0.06, 12), brassMat, -0.6, 2.93, 55.3, officeGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), brassMat, -0.6, 3.2, 55.3, officeGroup, { cast: false });
  const lshade = add(new THREE.ConeGeometry(0.22, 0.2, 12), toon({ color: '#2e5a3a' }), -0.6, 3.5, 55.3, officeGroup, { cast: false });
  lshade.rotation.x = Math.PI;
  add(new THREE.SphereGeometry(0.09, 10, 8), lampGlowMat, -0.6, 3.42, 55.3, officeGroup, { cast: false });
  // papers + inkwell on the desk
  add(tbox(0.4, 0.02, 0.3, 1), paperMat, 0.6, 2.92, 55.2, officeGroup, { cast: false });
  add(tbox(0.35, 0.02, 0.28, 1), paperMat, 0.65, 2.94, 55.25, officeGroup, { cast: false });
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 10), ironMat, -0.4, 2.95, 55.8, officeGroup, { cast: false }); // inkwell
  // ---- the banknotes: a tidy stack that slides across the desk (shot 10). The desk
  // is 2.2 m wide (x -1.1..1.1): the stack starts at 0.5 and ends at -0.5 so no bill
  // ever overhangs an edge (round A: at 0.8 a loose bill hung off the east edge, and at
  // -0.8 one hung off the west edge). Fix round: the 3-layer stack read as flat green
  // slabs, and a loose bill overhung the desk's south edge — now 5 layers with slight
  // offsets (a layered-paper edge), a printed banknote face on top, and the loose
  // bills pulled fully onto the desk.
  stackGroup = new THREE.Group(); stackGroup.position.set(0.5, 2.92, 55.8); officeGroup.add(stackGroup);
  for (let i = 0; i < 5; i++) add(tbox(0.5, 0.02, 0.3, 1), i % 2 ? moneyMat : moneyDarkMat, (i % 2 ? 0.008 : -0.008), 0.02 + i * 0.022, (i % 3 - 1) * 0.008, stackGroup, { cast: false });
  add(tbox(0.08, 0.12, 0.32, 1), paperMat, 0, 0.06, 0, stackGroup, { cast: false }); // the paper band
  // the top bill's face: a printed banknote (border + "$"), so the stack reads as money
  const billTop = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.28),
    new THREE.MeshBasicMaterial({ map: P.tex(P.billFace()), transparent: false, fog: true }));
  billTop.rotation.x = -Math.PI / 2; billTop.position.set(0, 0.121, 0); billTop.userData.ndSkip = true; stackGroup.add(billTop);
  const lb1 = add(tbox(0.5, 0.015, 0.3, 1), moneyMat, -0.15, 0.01, 0.08, stackGroup, { cast: false }); lb1.rotation.y = 0.08; // a loose bill
  const lb2 = add(tbox(0.5, 0.015, 0.3, 1), moneyDarkMat, 0.15, 0.01, -0.08, stackGroup, { cast: false }); lb2.rotation.y = -0.08; // another loose bill
  // the hand sliding the stack: a palm resting on the desk + four fingers raised onto
  // the stack top, pointing WEST in the direction of the slide (fix round: the first
  // fix's fingers were thin, gapless and below the stack top, so the hand read as one
  // flat tan slab — the fingers are now thicker with visible gaps, lying on the bills)
  handProp = new THREE.Group(); handProp.position.set(0.7, 2.97, 55.8); officeGroup.add(handProp);
  add(tbox(0.22, 0.05, 0.28, 1), skinBasicMat, 0, 0, 0, handProp, { cast: false }); // palm, resting on the desk
  for (let i = 0; i < 4; i++) add(tbox(0.22, 0.04, 0.045, 1), skinBasicMat, -0.19, 0.07, -0.1125 + i * 0.075, handProp, { cast: false }); // fingers, raised onto the stack top, pointing west
  add(tbox(0.14, 0.04, 0.05, 1), skinBasicMat, 0.02, 0, 0.17, handProp, { cast: false }); // thumb, south side, on the desk
  // the chair behind the desk, pushed aside to the east (round A: at x=0 it hid
  // Spencer's whole torso in the desk shot — only his head showed above it)
  const chair = new THREE.Group(); chair.position.set(1.8, 2, 57.5); chair.rotation.y = Math.PI - 0.4; officeGroup.add(chair);
  add(tbox(0.5, 0.06, 0.5, 1), darkWoodMat, 0, 0.45, 0, chair);
  add(tbox(0.5, 0.7, 0.06, 1), darkWoodMat, 0, 0.8, -0.22, chair);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tbox(0.05, 0.45, 0.05, 1), darkWoodMat, sx * 0.2, 0.22, sz * 0.2, chair);
  // the giant Radarange silhouette on the north wall behind Spencer's desk — a group
  // so it can be gated to the desk shot only (fix round: in the steep counter shot it
  // filled the top 40% of the frame as a featureless black slab)
  silhouetteGroup = new THREE.Group(); officeGroup.add(silhouetteGroup);
  add(tbox(1.3, 2.7, 0.08, 1), cabinetDarkMat, 0, 4.6, 54.25, silhouetteGroup); // the body
  // the cabinet front: a dark grey-brown door with a seam, gauge dial, handle and vent
  // slats (P.cabSilhouette) — the old flat dial + handle read as a black void slab
  const silFront = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.5),
    new THREE.MeshBasicMaterial({ map: P.tex(P.cabSilhouette()), transparent: false, fog: true }));
  silFront.position.set(0, 4.6, 54.3); silFront.userData.ndSkip = true; silhouetteGroup.add(silFront);
  // "BONUS: $2" — diegetic text element 3 of 3: appears above the desk on "$2" (f897).
  // It sits just above the silhouette's top edge (5.95), inside the frame once the camera
  // has pulled back a little (frame top at the wall is ~6.7 by f897).
  bonusPlaque = billboard(textPlaque('BONUS: $2', 1024, 256), 1.6, 0.4, 0, 6.15, 54.6);
  bonusPlaque.material.opacity = 0;
  // bookshelf on the west wall + books + a small plant on the desk (kept proud of the wall)
  add(tbox(0.35, 2.2, 1.6, 1), darkWoodMat, -5.6, 3.1, 58, officeGroup);
  const bookCols = ['#7a3a28', '#3a5a7a', '#5a7a3a', '#8a6a3a', '#6a3a6a'];
  for (let s = 0; s < 3; s++) for (let b = 0; b < 6; b++) {
    add(tbox(0.22, 0.32, 0.16, 1), toon({ color: bookCols[(s * 6 + b) % 5] }), -5.6, 2.5 + s * 0.6, 57.4 + b * 0.24, officeGroup, { cast: false });
  }
  add(new THREE.CylinderGeometry(0.12, 0.1, 0.2, 10), toon({ color: '#8a4a2a' }), -0.2, 3.0, 55.15, officeGroup, { cast: false }); // plant pot — at the desk's north edge, clear of the banknote slide path (fix round: at (-0.5, 55.7) the stack slid underneath it and the plant sat on the money)
  add(new THREE.SphereGeometry(0.16, 8, 6), toon({ color: '#4a8a3a' }), -0.2, 3.2, 55.15, officeGroup, { cast: false }); // plant
}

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
      e = max(e, smoothstep(.02, .06, (ds - d)/d));                            // depth jump, near side only (emu-war C: .006 tripped on the grazing ground)
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9); // crease
    }
    return e * (1. - smoothstep(40., 100., d)); // emu-war C: was (60,140) — the band sat at 60-140 m, i.e. inside the fade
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
  // sets are gated to their own shots (round A lesson: a set visible from another
  // set's camera reads as a strange building / floating slab)
  labGroup.visible = ['lab', 'pocket', 'react', 'popcorn', 'egg', 'box', 'patent'].includes(S.id);
  showGroup.visible = S.id === 'showroom' || S.id === 'truck';
  officeGroup.visible = S.id === 'counter' || S.id === 'desk';
  // the lab ceiling is gated off in the steep popcorn shot only, so the bench reads from
  // above; the office ceiling is gated off in the steep counter shot only
  labCeiling.visible = S.id !== 'popcorn';
  officeCeiling.visible = S.id !== 'counter';
  // the Radarange silhouette hangs on the office north wall for the desk shot only —
  // in the steep counter shot it looms over the desk as a black slab
  silhouetteGroup.visible = S.id === 'desk';
  // diegetic text: "1945" in shot 1, the red FILED stamp on the form in shot 7,
  // "BONUS: $2" above the desk from "$2" (f897) in shot 11
  // (the "1945" wall sign lives in the lab group, so it shows only in lab shots; the
  // wide shot is the only lab shot where the north wall is in frame — the sign is
  // above the bench at y=6.4, out of the close-ups' frames)
  bonusPlaque.material.opacity = S.id === 'desk' && f >= 897 ? 1 : 0;
  // the magnetron hum-glow flickers (lab shots only — the billboards live in the scene,
  // so they are gated to zero elsewhere); the radar screen glows steadily
  const inLab = ['lab', 'pocket', 'react', 'popcorn', 'egg', 'box', 'patent'].includes(S.id);
  magGlow.material.opacity = inLab ? 0.3 + 0.45 * S.glowK : 0;
  radarGlow.material.opacity = inLab ? 0.5 + 0.1 * Math.sin(f * 0.2) : 0;
  // the popcorn kernels pop into white puffs, staggered, each hopping as it pops
  for (let i = 0; i < 6; i++) {
    const k = S.pop[i];
    kernels[i].scale.setScalar(1 - k);
    kernels[i].visible = k < 1;
    puffs[i].scale.setScalar(Math.max(0.01, k * (1 + 0.15 * Math.sin(k * Math.PI))));
    puffs[i].position.y = 3.06 + Math.sin(k * Math.PI) * 0.18;
  }
  // the egg sits in the kettle until the burst, then it is gone (the yolk is on the card)
  eggMesh.visible = S.burst < 0.5;
  // the metal box: carried along the bench, then set over the magnetron; the waves inside
  // stay trapped and wiggle once the box is down
  boxGroup.position.set(S.boxX, S.boxY, S.boxZ);
  boxGroup.visible = S.id === 'box';
  wavesBill.material.opacity = S.wavesK * (0.55 + 0.35 * Math.sin(f * 0.3));
  wavesBill.rotation.z = Math.sin(f * 0.25) * 0.08 * S.wavesK;
  // the stamp dips onto the form on "filed" (0.43 down touches the form at y=2.92); the
  // red FILED text appears once it lands (swap the map only when it changes). After the
  // stamp (f525-545) the stamp slides to rest on the desk beside the form — round A it
  // floated mid-air at y=3.35 for the rest of the shot.
  const ramp = (a, b) => Math.max(0, Math.min(1, (f - a) / (b - a)));
  const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (t * 6 - 15) + 10); };
  const stampRest = smooth(ramp(525, 545));
  stampGroup.position.set(lerp(3.9, 4.3, stampRest), lerp(3.35 - S.stampDip * 0.43, 2.9, stampRest), lerp(-3, -3.2, stampRest));
  stampGroup.visible = S.id === 'patent';
  if ((formMesh.material.map === formStampedTex) !== !!S.stamped) {
    formMesh.material.map = S.stamped ? formStampedTex : formPlainTex;
    formMesh.material.needsUpdate = true;
  }
  // the showroom cabinet stands upright; on the hand truck it leans back toward the
  // pushers (its back against the rails, centre z=-0.75) and rocks with their push.
  // The floor pipe shows only in the upright showroom shot.
  if (S.id === 'showroom') {
    cabinetGroup.position.set(60, 2, -2); cabinetGroup.rotation.x = 0;
  } else if (S.id === 'truck') {
    cabinetGroup.position.set(60, 2.15, -0.75);
    cabinetGroup.rotation.x = 0.18 + S.truckRock * 0.04 * Math.sin(f * 0.5);
  }
  pipeFloor.visible = S.id === 'showroom';
  truckGroup.visible = S.id === 'truck';
  truckGroup.rotation.x = S.truckRock * 0.03 * Math.sin(f * 0.5);
  // the banknotes slide across the desk with the hand pushing them — the hand rides
  // 0.30 east of the stack, and the slide runs +0.4 to -0.4 so stack, loose bills and
  // palm all stay inside the tight counter frame at both ends (fix round: at ±0.5 the
  // loose bill and the palm were cut at the frame edges)
  stackGroup.position.x = lerp(0.4, -0.4, S.stackSlide);
  handProp.position.x = lerp(0.7, -0.1, S.stackSlide);
  // clouds drift with the wind (5 m/s, wrapping over 200 m) — the sky is never a still image
  for (const [ci, c] of clouds.entries()) {
    if (c.userData.isCloud) {
      c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
      c.material.opacity = 0.85 * (S.id === 'desk' ? 0.6 : 1);
    }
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
