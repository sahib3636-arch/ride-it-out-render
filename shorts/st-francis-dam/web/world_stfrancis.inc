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
