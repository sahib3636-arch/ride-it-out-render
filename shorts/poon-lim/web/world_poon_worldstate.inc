
function worldState(S, f) {
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const u = S.u;
  for (const [id, g] of Object.entries(pgGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  const rb = .07 * Math.sin(f * .12);
  for (const w of wavesAll) w.position.y = w.userData.y0 + Math.sin(f * (S.id==='hook'?.24:.13) + w.userData.phase) * (S.id==='hook'?.17:.09);
  for (const fo of foamsAll) { fo.position.x = fo.userData.x0 + Math.sin(f * .03 + fo.userData.phase * 6) * .55;
    fo.position.y = DECK + .06 + Math.sin(f * .14 + fo.userData.phase * 9) * .03;
    const sc = 1 + Math.sin(f * .1 + fo.userData.phase * 7) * .18; fo.scale.set(sc, 1, sc); }
  for (const g of gullsAll) { const flap = g.userData.fly ? Math.sin(f * .42 + g.userData.phase) * .55 : Math.sin(f * .08 + g.userData.phase) * .06;
    g.userData.wings.forEach(wg => wg.rotation.x = wg.userData.side * flap);
    if (g.userData.fly && g !== gull8) { g.position.x = g.userData.x0 + Math.sin(f * .021 + g.userData.phase) * 1.6;
      g.position.y = g.userData.y0 + Math.sin(f * .09 + g.userData.phase) * .35; g.rotation.y = Math.cos(f * .021 + g.userData.phase) * .5; } }
  for (const fl of flagsAll) { fl.rotation.y = Math.sin(f * .16) * .28; fl.rotation.z = Math.sin(f * .23) * .07; }
  for (const r of raftsAll) { r.position.y = DECK + rb; r.rotation.z = Math.sin(f * .09) * .02; r.rotation.x = Math.sin(f * .1 + 1) * .015; }
  const puff = (list, op, sc = 1) => list.forEach((m, i) => {
    m.children.forEach(c => c.material.opacity = op);
    const cyc = ((f * 0.012 + i * 0.37) % 1 + 1) % 1;
    m.scale.setScalar(m.userData.baseScale * sc * (0.8 + cyc * 0.55)); });
  for (const sm of smokesAll) puff(sm, .42, .8);
  if (S.id === 'steward') { tray2.position.set(-1.3 + u * 2.4, DECK + 1.18 + Math.abs(Math.sin(f * .28)) * .05, 2.55); tray2.rotation.z = Math.sin(f * .28) * .04; }
  if (S.id === 'sub') {
    sub3.position.y = DECK + Math.sin(f * .1) * .06; sub3.rotation.z = Math.sin(f * .08) * .012;
    ship3.position.y = DECK + Math.sin(f * .1 + 2) * .05; ship3.rotation.z = Math.sin(f * .07) * .008;
    const torp = (g, delay, z0, z1) => { const t = clamp01(u * 1.35 - delay);
      g.position.set(-.2 + t * 2.2, DECK + .2 + Math.sin(f * .3 + delay * 9) * .03, z0 + t * (z1 - z0));
      g.rotation.y = Math.atan2(-(z1 - z0), 2.2); g.visible = t > 0; };
    torp(torp3a, 0, 2.0, -4.4); torp(torp3b, .3, 3.4, -2.4);
  }
  if (S.id === 'sinking') { const sink = clamp01(u * 1.15);
    ship4.position.y = DECK - sink * 1.55; ship4.rotation.z = -sink * .21 + Math.sin(f * .09) * .01;
    ship4.rotation.x = sink * .05;
    ring4.position.y = DECK + .18 + Math.sin(f * .15) * .08; ring4.rotation.z = Math.sin(f * .11) * .05; }
  if (S.id === 'raft') { const c = clamp01(u * 1.25);
    wake5.position.set(-1.7 + c * 1.5, DECK + .1, 1.5 - c * .7);
    wake5.children.forEach(r => { const cyc = ((f * .02 + r.userData.phase) % 1 + 1) % 1;
      const sc = .7 + cyc * .9; r.scale.set(sc, sc, 1); r.material.opacity = .85 * (1 - cyc * .7); }); }
  if (S.id === 'fishing') {
    const arc = (g, t0, t1, h) => { const t = clamp01((u - t0) / (t1 - t0));
      const vis = u >= t0 && u <= t1; g.visible = vis; if (!vis) return;
      g.position.set(1.75 - t * .5, DECK + .25 + Math.sin(t * Math.PI) * h, 1.85 - t * .3);
      g.rotation.z = Math.cos(t * Math.PI) * .85; };
    arc(fishSmall, .05, .45, 1.1); arc(fishBig, .5, .98, 1.45);
    // line from Poon's hands to the splash point
    const a = new THREE.Vector3(.15, DECK + 1.72 + rb, .55), b = new THREE.Vector3(1.85, DECK + .3, 1.7);
    const d = b.clone().sub(a), len = d.length();
    line7.position.copy(a).addScaledVector(d, .5); line7.scale.set(1, len, 1);
    line7.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    splash7.children.forEach(r => { const cyc = ((f * .025 + r.userData.phase) % 1 + 1) % 1;
      const sc = .7 + cyc * 1.1; r.scale.set(sc, sc, 1); r.material.opacity = .85 * (1 - cyc * .7); });
  }
  if (S.id === 'rain') {
    const land = clamp01(u * 1.5), e = land * land * (3 - 2 * land);
    gull8.position.set(3.2 - e * 1.95, DECK + 4.8 - e * 3.75 + Math.sin(f * .3) * .06 * (1 - e), -1 + e * 2.9);
    gull8.rotation.y = -.5 + e * .9;
    gull8.userData.fly = land < 1;
    for (const rp of rainsAll) { const cyc = ((f * .045 + rp.userData.phase) % 1 + 1) % 1;
      rp.position.y = DECK + 5.2 - cyc * 3.4; rp.material.opacity = .55 + Math.sin(f * .2 + rp.userData.phase * 9) * .15; }
    for (const d of dripsAll) { const cyc = ((f * .03 + d.userData.phase) % 1 + 1) % 1;
      d.position.y = DECK + 2.05 - cyc * 1.05; d.material.opacity = .9 * (1 - cyc * .4); }
    canopy8.rotation.z = Math.sin(f * .09) * .012;
  }
  if (S.id === 'medal') { const pin = clamp01((u - .25) / .35), e = pin * pin * (3 - 2 * pin);
    medal10.position.set(.15 - e * .53, DECK + 1.28 + e * .04 + Math.sin(pin * Math.PI) * .18, 1.3 - e * .12);
    medal10.rotation.y = Math.sin(f * .07) * .08 * (1 - e * .6);
    const ms = 1 + e * .25; medal10.scale.setScalar(ms);
    spark10.forEach(sp => { const a = f * .06 + sp.userData.phase;
      sp.position.set(medal10.position.x + Math.cos(a) * .32, medal10.position.y + Math.sin(a * 1.3) * .3, medal10.position.z + .2);
      sp.material.opacity = e * (.35 + .4 * Math.abs(Math.sin(f * .14 + sp.userData.phase))); });
  }
  motesAll2.forEach(m => { m.position.y += Math.sin(f * 0.05 + m.userData.phase) * 0.0035;
    m.position.x += Math.cos(f * 0.04 + m.userData.phase) * 0.0025; });
  const outdoor = S.id !== 'medal';
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    if (c.visible) { c.material.opacity = S.id === 'rain' ? 0.8 : 0.55; c.material.color.set(S.id === 'rain' ? '#9aa8b4' : '#ffffff'); }
  }
  moonMesh.visible = false;
  const glowAt = { hook:[0,7,5,0.9], steward:[60,6,5,0.9], sub:[120,8,5,0.9], sinking:[180,6,5,0.9],
    raft:[0,6,66,0.9], supplies:[60,6,66,0.9], fishing:[120,6,66,0.9], rain:[180,6,66,0.85],
    rescue:[0,7,126,0.9], medal:[60,6.5,126,1.1] }[S.id];
  if (glowAt) { dropGlow.intensity = glowAt[3]; dropGlow.position.set(glowAt[0], glowAt[1], glowAt[2]); }
  else dropGlow.intensity = 0;
  waterU.t.value = f / 30;
}
