  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth01 = (t) => { t = clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const u = S.u;
  for (const [id, g] of Object.entries(naGroups)) g.visible = S.id === id;
  for (const [id, m] of Object.entries(naDyn.signs)) m.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  moonMesh.visible = false;
  // clouds drift slowly past (the fall / flight sense of speed)
  naDyn.clouds.forEach((c) => { c.position.x = c.userData.baseX + Math.sin(f * 0.016 + c.userData.ph) * 1.15; });
  // propellers spin
  naDyn.props.forEach((pr, i) => { pr.rotation.x = f * (1.9 + (i % 3) * 0.23); });
  // planes bob / bank gently; the fighter closes in
  if (naDyn.planes.far) { naDyn.planes.far.position.y = DECK + 8.15 + Math.sin(f * 0.05) * 0.22; naDyn.planes.far.rotation.z = 0.14 + Math.sin(f * 0.04) * 0.03; }
  if (naDyn.planes.lanc) { naDyn.planes.lanc.position.y = DECK + 3.15 + Math.sin(f * 0.055) * 0.16; naDyn.planes.lanc.rotation.z = -0.05 + Math.sin(f * 0.045) * 0.025; }
  if (naDyn.planes.fight) {
    const k = S.id === 'lancaster' ? u : 0;
    naDyn.planes.fight.position.set(2.95 - k * 0.6, DECK + 5.6 - k * 0.5 + Math.sin(f * 0.07) * 0.12, -5.5 + k * 0.7);
    naDyn.planes.fight.rotation.z = 0.1 + Math.sin(f * 0.06) * 0.04;
  }
  if (naDyn.planes.tail) { naDyn.planes.tail.position.y = DECK + 4.35 + Math.sin(f * 0.05 + 1) * 0.18; naDyn.planes.tail.rotation.z = -0.09 - u * 0.1; }
  // tracer fire flickers in bursts
  naDyn.tracers.forEach((t) => {
    const burst = (Math.sin(f * 0.32 + t.userData.ph * 2.1) > 0.05) ? 1 : 0.12;
    t.material.opacity = (S.id === 'lancaster' ? 0.92 : 0) * burst * (0.7 + 0.3 * Math.sin(f * 1.7 + t.userData.ph));
    t.visible = S.id === 'lancaster';
  });
  // searchlights sweep
  naDyn.beams.forEach((b) => { b.rotation.z = b.userData.baseTilt + Math.sin(f * 0.021 + b.userData.ph) * 0.17; b.visible = S.id === 'lancaster'; });
  // wind streaks rush upward past the falling man (downward on screen = he falls)
  for (const [id, list] of Object.entries(naDyn.wind)) {
    const on = S.id === id;
    for (const w of list) {
      w.visible = on; if (!on) continue;
      const d = w.userData, k = (d.ph + f * 0.011 * d.sp * 3.2) % 1;
      w.position.set(d.x0 + Math.sin(f * 0.09 + d.ph * 9) * 0.22, DECK + 8.6 - k * 9.2, d.z0);
      w.material = naWind;
    }
  }
  // snowfall
  for (const [id, list] of Object.entries(naDyn.snow)) {
    const on = S.id === id;
    for (const fl of list) {
      fl.visible = on; if (!on) continue;
      const d = fl.userData, k = (d.ph + f * d.sp / 30 * 3.4) % 1;
      fl.position.set(d.x0 + Math.sin(f * 0.06 + d.ph * 12) * 0.55, DECK + 7.6 - k * 7.4, d.z0);
    }
  }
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
        for (const m of g.children) m.material.opacity = 0.09 * k;
        if (g.userData.baseY === undefined) g.userData.baseY = g.position.y;
        g.position.y = g.userData.baseY + ((f % 90) / 90) * 1.5;
        g.scale.setScalar(g.userData.baseScale * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
      }
    }
  };
  const fireOn = { fall: .9, lancaster: 1, turret: 1, jump: 1 };
  for (const [id, list] of Object.entries(naDyn.flames))
    setFlames(list, S.id === id ? (fireOn[id] || 0.85) : 0, 0.05 * Math.sin(f * 0.09) + (id === 'lancaster' || id === 'jump' ? 0.3 : 0));
  for (const [id, list] of Object.entries(naDyn.smoke))
    driveSmoke(list, S.id === id ? 0.8 : 0);
  // fire glow wash inside the fuselage pulses with the flames
  if (naDyn.lampGlow) naDyn.lampGlow.material.opacity = S.id === 'turret' ? 0.11 + 0.05 * S.flickerK : 0;
