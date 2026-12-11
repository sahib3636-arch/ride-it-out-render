  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth01 = (t) => { t = clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const u = S.u;
  for (const [id, g] of Object.entries(iqGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  moonMesh.visible = false;
  // flames: opacity + flicker scale (Slocum setFlames pattern)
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
  // smoke: pale puffs rising, opacity by k (Lituya driveSmoke pattern)
  const driveSmoke = (list, k) => {
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const g = list[i]; g.visible = k > 0.02;
      if (g.visible) {
        for (const m of g.children) m.material.opacity = 0.2 * k;
        if (g.userData.baseY === undefined) g.userData.baseY = g.position.y;
        g.position.y = g.userData.baseY + ((f % 90) / 90) * 1.5;
        g.scale.setScalar(g.userData.baseScale * (0.9 + 0.2 * Math.sin(f * 0.2 + i)));
      }
    }
  };
  // S3 backstage: spark flickers, flames climb the muslin curtain + backdrops
  const flameK = S.flameK || 0;
  if (iqDyn.spark) {
    iqDyn.spark.visible = S.id === 'backstage';
    if (iqDyn.spark.visible) iqDyn.spark.scale.setScalar(0.7 + 0.6 * S.flickerK);
  }
  setFlames(iqDyn.flames.back || [], S.id === 'backstage' ? 0.25 + flameK * 0.7 : 0, 0);
  driveSmoke(iqDyn.smoke.back, S.id === 'backstage' ? 0.4 + flameK * 0.6 : 0);
  // S4 stage: the asbestos curtain hangs jammed, tilted, with a slight tremor
  if (iqDyn.curtain) {
    iqDyn.curtain.rotation.z = S.id === 'stage' ? 0.03 + 0.008 * Math.sin(f * 0.8) : 0;
  }
  // S5 fireball: stage doors swing open, fireball bursts over the audience
  const fireK = S.fireK || 0, doorK = S.doorK || 0;
  if (iqDyn.doors[0]) {
    iqDyn.doors[0].rotation.y = S.id === 'fireball' ? -doorK * 1.6 : 0;
    iqDyn.doors[1].rotation.y = S.id === 'fireball' ? doorK * 1.6 : 0;
  }
  if (iqDyn.doorGlow) iqDyn.doorGlow.material.opacity = S.id === 'fireball' ? 0.35 + 0.65 * fireK : 1;
  if (iqDyn.fireball) {
    const fb = iqDyn.fireball;
    fb.visible = S.id === 'fireball' && fireK > 0.02;
    if (fb.visible) {
      const s = 0.15 + 0.85 * fireK;
      fb.scale.set(s, s * (1 + 0.08 * S.flickerK), s);
      fb.children.forEach((m) => { if (m.userData.fbFlame) m.material.opacity = fireK * (0.8 + 0.2 * S.flickerK); });
      const glow = fb.children[0];
      if (glow && glow.material) glow.material.opacity = 0.5 * fireK;
    }
  }
  driveSmoke(iqDyn.smoke.fire, S.id === 'fireball' ? fireK : 0);
  // S7 lobby: the new exit door swings outward to daylight
  if (iqDyn.lobbyDoor) iqDyn.lobbyDoor.rotation.y = S.id === 'lobby' ? (S.doorK || 0) * 1.9 : 0;
  if (iqDyn.doorSpill) iqDyn.doorSpill.material.opacity = S.id === 'lobby' ? 0.35 + 0.55 * (S.doorK || 0) : 0.9;
  // S8 aftermath: charred smoke wisps drift
  driveSmoke(iqDyn.smoke.after, S.id === 'aftermath' ? 0.5 : 0);
