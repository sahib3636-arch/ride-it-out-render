  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth01 = (t) => { t = clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const u = S.u;
  for (const [id, g] of Object.entries(hoGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  moonMesh.visible = false;
  // leaflets flutter down through the clearing (S3), then settle
  const leafK = S.id === 'leaflet' ? (S.leafK || 0) : 0;
  hoDyn.leaflets.forEach((lf, i) => {
    const d = lf.userData;
    const fall = clamp01(leafK * d.sp + (i % 3) * 0.08);
    lf.position.set(
      d.x0 + Math.sin(f * 0.09 + d.ph) * 0.85 * (1 - fall * 0.6),
      DECK + 7.2 - fall * 6.9 + Math.sin(f * 0.16 + d.ph) * 0.22 * (1 - fall),
      d.z0 + Math.cos(f * 0.07 + d.ph) * 0.5);
    lf.rotation.set(Math.sin(f * 0.14 + d.ph) * 0.9 * (1 - fall) - fall * Math.PI / 2.15,
      d.ph + f * 0.02 * (1 - fall), Math.cos(f * 0.11 + d.ph) * 0.7 * (1 - fall));
  });
  // boat bobbing + foam lines breathing on the shore (S2)
  if (hoDyn.boat) {
    hoDyn.boat.position.y = DECK + 0.55 + Math.sin(f * 0.06) * 0.14;
    hoDyn.boat.rotation.z = Math.sin(f * 0.045 + 1) * 0.035;
    hoDyn.boat.rotation.x = Math.cos(f * 0.05) * 0.025;
  }
  hoDyn.waves.forEach((wv) => {
    wv.position.z = wv.userData.baseZ + Math.sin(f * 0.055 + wv.userData.phase) * 0.85;
    wv.material = hoFoam;
  });
  // birds crossing the relief sky (S8)
  hoDyn.birds.forEach((bd, i) => {
    const k = ((f + i * 70) % 260) / 260;
    bd.position.x = -14 + k * 30;
    bd.position.y = DECK + 11.5 + i * 0.8 + Math.sin(f * 0.12 + bd.userData.ph) * 0.35;
    bd.children.forEach((w) => { if (w.userData.side) w.rotation.z = w.userData.side * (0.25 + 0.4 * Math.sin(f * 0.55 + bd.userData.ph)); });
  });
  const setFlames = (list, op, lean) => {
    if (!list) return;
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
  const driveSmoke = (list, k) => {
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const g = list[i]; g.visible = k > 0.02;
      if (g.visible) {
        for (const m of g.children) m.material.opacity = 0.13 * k;
        if (g.userData.baseY === undefined) g.userData.baseY = g.position.y;
        g.position.y = g.userData.baseY + ((f % 90) / 90) * 1.5;
        g.scale.setScalar(g.userData.baseScale * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
      }
    }
  };
  const fireOn = { hook: .85, leaflet: .7, food: 1, alone: .8, suzuki: .65, refusal: .7 };
  for (const [id, list] of Object.entries(hoDyn.flames))
    setFlames(list, S.id === id ? (fireOn[id] || 0.8) : 0, 0.04 * Math.sin(f * 0.09));
  for (const [id, list] of Object.entries(hoDyn.smoke))
    driveSmoke(list, (S.id === id || (id === 'village' && S.id === 'food')) ? 0.75 : 0);
