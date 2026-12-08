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
