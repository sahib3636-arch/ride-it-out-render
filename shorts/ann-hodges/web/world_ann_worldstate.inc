
function worldState(S, f) {
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const u = S.u;
  for (const [id, g] of Object.entries(pgGroups)) g.visible = S.id === id;
  bareTrees.forEach((g, i) => { g.rotation.z = Math.sin(f * 0.045 + i * 1.3) * 0.022; g.rotation.x = Math.cos(f * 0.038 + i) * 0.014; });
  for (const c of curtainsAll) { c.rotation.z = Math.sin(f * .07 + c.userData.phase) * .035; c.rotation.x = Math.cos(f * .055 + c.userData.phase) * .02; }
  for (const fl of flamesAll) { const s = 1 + Math.sin(f * .55 + fl.userData.phase) * .22; fl.scale.set(1, s, 1); fl.material.opacity = .78 + Math.sin(f * .7 + fl.userData.phase) * .16; }
  for (const gl of glowsAll) gl.material.opacity = .72 + Math.sin(f * .23 + gl.position.x) * .18;
  for (const bd of birdsAll) {
    bd.position.x = bd.userData.x0 + Math.sin(f * .022 + bd.userData.phase) * 1.7;
    bd.position.y = bd.userData.y0 + Math.sin(f * .09 + bd.userData.phase) * .32;
    bd.children.forEach(w => { if (w.userData.side) w.rotation.z = w.userData.side * (.45 + Math.sin(f * .42 + bd.userData.phase) * .4); });
  }
  const puff = (list, op, sc = 1) => list.forEach((m, i) => {
    m.children.forEach(c => c.material.opacity = op);
    const cyc = ((f * 0.012 + i * 0.37) % 1 + 1) % 1;
    m.scale.setScalar(m.userData.baseScale * sc * (0.8 + cyc * 0.55)); });
  for (const sm of smokesAll) puff(sm, .4, .85);
  if (S.id === 'nap' || S.id === 'bounce') {
    const q = S.id === 'nap' ? quilt1 : quilt4;
    q.position.y = DECK + Math.sin(f * .11) * .028; q.rotation.z = Math.sin(f * .07) * .006;
  }
  if (S.id === 'fireball') {
    const t = clamp01(u / .78), e = t * t;
    const x = -4.9 + e * 4.0, y = DECK + 9.6 - e * 4.85, z = -7 + e * 4.55;
    fireball2.position.set(x, y, z); fireball2.visible = u < .8;
    fireball2.rotation.z = f * .3; fireball2.scale.setScalar(1 + Math.sin(f * .6) * .08);
    trail2.visible = u < .82;
    trail2.children.forEach(tr => { const i = tr.userData.i, tt = clamp01((u - i * .022) / .78), ee = tt * tt;
      tr.position.set(-4.9 + ee * 4.0 - i * .16, DECK + 9.6 - ee * 4.85 + i * .13, -7 + ee * 4.55 - i * .05);
      tr.visible = u > i * .022; });
    const burst = clamp01((u - .78) / .22);
    debris2.forEach(d => { const a = d.userData.a, sp = d.userData.sp;
      d.visible = burst > 0;
      d.position.set(-.9 + Math.cos(a) * burst * 2.1 * sp, DECK + 4.75 + Math.sin(burst * Math.PI) * 1.15 * sp - burst * burst * 2.6, -2.45 + Math.sin(a) * burst * 1.5 * sp);
      d.rotation.set(f * .22 + a, f * .17, a); });
  }
  if (S.id === 'chimney') {
    dust3.forEach(d => { const cyc = ((f * .016 + d.userData.phase) % 1 + 1) % 1;
      d.position.y = DECK + 5.5 - cyc * 3.6;
      d.position.x = d.userData.x0 + Math.sin(f * .06 + d.userData.phase * 9) * .22;
      d.material.opacity = .85 * (1 - cyc * .55); });
  }
  if (S.id === 'bounce') {
    // ceiling hole -> radio top (u .42) -> Ann thigh (u .78) -> rest on quilt
    let x, y, z = .75;
    if (u < .42) { const t = clamp01(u / .42), e = t * t;
      x = .7 + e * 1.22; y = DECK + 6.1 - e * 4.05; z = -.6 + e * 1.25; }
    else if (u < .78) { const t = clamp01((u - .42) / .36);
      x = 1.92 - t * 1.32; y = DECK + 2.05 + Math.sin(t * Math.PI) * 1.05 - t * .72; z = .65 + t * .05; }
    else { const t = clamp01((u - .78) / .22);
      x = .6 + t * .28; y = DECK + 1.33 - Math.sin(t * Math.PI) * .1 + t * .02; z = .7; }
    rock4.position.set(x, y, z); rock4.rotation.z = -u * 7; rock4.rotation.x = u * 3;
  }
  if (S.id === 'bruise') {
    const x = -1.55 + u * 2.7;
    bruise5.position.set(x + .2, DECK + .8 + Math.abs(Math.sin(f * .24)) * .03, 1.62);
    bruise5.rotation.z = Math.sin(f * .1) * .06;
  }
  if (S.id === 'settle') {
    const t = clamp01((u - .15) / .55), e = t * t * (3 - 2 * t);
    money8.position.set(-.15 + e * .85, DECK + 1.18 + Math.sin(e * Math.PI) * .22, 1.28 - e * .12);
    money8.rotation.y = e * .35;
  }
  if (S.id === 'alone') {
    leaves9.forEach(lf => { const cyc = ((f * .011 + lf.userData.phase) % 1 + 1) % 1;
      lf.position.x = lf.userData.x0 + cyc * 3.2;
      lf.position.y = DECK + .22 + Math.sin(cyc * Math.PI * 3 + lf.userData.phase) * .3 + cyc * .25;
      lf.position.z = lf.userData.z0 + Math.sin(cyc * 6 + lf.userData.phase) * .35;
      lf.rotation.set(f * .08 + lf.userData.phase, f * .06, lf.userData.phase); });
  }
  if (S.id === 'museum') {
    spark10.forEach(sp => { const a = f * .055 + sp.userData.phase;
      sp.position.set(Math.cos(a) * .95, DECK + 2.15 + Math.sin(a * 1.4) * .55, .95);
      sp.material.opacity = .3 + .5 * Math.abs(Math.sin(f * .13 + sp.userData.phase)); });
  }
  motesAll2.forEach(m => { m.position.y += Math.sin(f * 0.05 + m.userData.phase) * 0.0035;
    m.position.x += Math.cos(f * 0.04 + m.userData.phase) * 0.0025; });
  const outdoor = ['fireball', 'crowds', 'landlady', 'alone'].includes(S.id);
  for (const [ci, c] of clouds.entries()) {
    if (!c.userData.isCloud) continue;
    c.position.x = c.userData.baseX + ((f / 30 * 5 + ci * 100) % 200) - 100;
    c.visible = outdoor;
    if (c.visible) { c.material.opacity = 0.55; c.material.color.set('#ffffff'); }
  }
  moonMesh.visible = false;
  const glowAt = { nap:[0,6,5,0.9], fireball:[60,7,5,0.8], chimney:[120,6,5,0.9], bounce:[180,6,5,0.9],
    bruise:[0,6,66,0.9], crowds:[60,7,66,0.8], landlady:[120,7,66,0.8], settle:[180,6,66,0.9],
    alone:[0,7,126,0.85], museum:[60,6.5,126,1.05] }[S.id];
  if (glowAt) { dropGlow.intensity = glowAt[3]; dropGlow.position.set(glowAt[0], glowAt[1], glowAt[2]); }
  else dropGlow.intensity = 0;
  waterU.t.value = f / 30;
}
