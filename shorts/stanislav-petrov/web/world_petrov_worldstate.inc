  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth01 = (t) => { t = clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const u = S.u;
  for (const [id, g] of Object.entries(spGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  moonMesh.visible = false;
  // missile blips pulse (ring grows, dot + arc flicker)
  for (const [id, list] of Object.entries(spDyn.blips)) {
    const on = S.id === id;
    for (const b of list) {
      b.visible = on; if (!on) continue;
      const pulse = 0.72 + 0.28 * Math.sin(f * 0.34 + b.userData.ph * 2.2);
      if (b.geometry && b.geometry.type === 'TorusGeometry') b.scale.setScalar(0.85 + 0.3 * pulse);
      if (b.material && b.material.transparent) b.material.opacity = 0.45 + 0.55 * pulse;
    }
  }
  // console lamps blink in patterns
  spDyn.lights.forEach((l) => {
    const on = Math.sin(f * 0.21 + (l.userData.ph || 0) * 3.1) > -0.25;
    if (l.material) l.material.opacity = on ? 1 : 0.25;
    if (l.material) l.material.transparent = true;
    const s = on ? 1.18 : 0.82; l.scale.setScalar(s);
  });
  // radar sweep rotates, finding nothing
  spDyn.sweeps.forEach((sw) => { sw.rotation.z = -f * 0.055; });
  // satellites bob and slowly turn
  spDyn.sats.forEach((sat, i) => {
    sat.position.y = sat.userData.baseY + Math.sin(f * 0.045 + i * 2) * 0.22;
    sat.rotation.z = Math.sin(f * 0.03 + i) * 0.06;
    sat.rotation.y = Math.sin(f * 0.022 + i * 1.7) * 0.14;
  });
  // clouds drift
  spDyn.clouds.forEach((c) => { c.position.x = c.userData.baseX + Math.sin(f * 0.014 + c.userData.ph) * 0.85; });
  // sun glints shimmer on the cloud tops
  spDyn.glints.forEach((gl) => {
    if (gl.material) gl.material.opacity = 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(f * 0.3 + gl.userData.ph * 2.4));
  });
  // big-screen glow breathes; redder while blips are up
  for (const [id, glow] of Object.entries(spDyn.glows)) {
    glow.visible = S.id === id;
    if (glow.visible) glow.material.opacity = (id === 'dawn' ? 0.05 : 0.1) + 0.045 * S.flickerK;
  }
