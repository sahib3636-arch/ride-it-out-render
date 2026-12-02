FACE.snore = { eye: ["dash", "dash"], brow: [0, -1], mouth: "o" };
FACE.stubborn = { eye: ["lid", "lid"], brow: [4, -3], mouth: "frown" };
FACE.squint = { eye: ["slit", "slit"], brow: [3, -2], mouth: "dash" };
FACE.tired = { eye: ["lid", "lid"], brow: [1, 0], mouth: "dash" }; // bored, sleepless: heavy lids, flat mouth
FACE.sad = { eye: ["lid", "lid"], brow: [2, 3], mouth: "frown" }; // grief: heavy lids, raised inner brows, downturned mouth
// Tanganyika laughter epidemic — the laughter is STRAINED / involuntary, never joyful:
// squeezed-shut eyes + pained brows + wide-open mouth, with tear streaks (O.tears).
FACE.strain = { eye: ["squeeze", "squeeze"], brow: [-3, 2], mouth: "laugh" };
FACE.faint = { eye: ["dash", "dash"], brow: [0, -1], mouth: "dash" }; // passed out: closed eyes, slack mouth
// Percy Spencer — calm and unfazed, one eyebrow raised: he felt no heat. The FACE
// structure gives both brows the same offsets, so the quizzical raised-inner-brow read
// stands in for the single raised eyebrow at this scale.
FACE.calm = { eye: ["lid", "lid"], brow: [4, -2], mouth: "dash" };

// ---------------- Roman-era cast (our own designs), built on the Pen / blob / face helpers above ----------------
const STEEL = "#aeb6bf", BRASS = "#d9a845", LEATHER = "#7a4a2a";
export const OUTFITS = {
  legion: { tunic: "#b8322f", cape: "#8f2228", skin: SKIN, helmet: true, armor: true, spear: true, shield: true },
  old: { tunic: "#9c4a3c", cape: "#6e3330", skin: "#f3d6bb", helmet: "old", armor: true, spear: true, shield: false, beard: "#f4f1ea", brows: "#f4f1ea" },
  toga: { tunic: "#f1ead8", skin: "#f5c9a0", toga: "#6b3c8f", hair: "#3b2a20", stout: true },
  civA: { tunic: "#4f7fb8", skin: "#f5c9a0", hair: "#5a3b2a" },
  civB: { tunic: "#d9a441", skin: SKIN, hair: "#2b211c", dress: "#c25a7a" },
  civC: { tunic: "#5d8a3a", skin: "#c99067", hair: "#1e1714", stout: true },
  workA: { tunic: "#8a5d3b", skin: "#f5c9a0", cap: "#c2733a", apron: "#d8c9a6" },
  workB: { tunic: "#3f6a6f", skin: "#ecd0b6", cap: "#5b4a8a", moustache: "#4a3020" },
  // Year Without a Summer cast — distinct hair/outfit colours so the four at the window and table read apart
  byron: { tunic: "#2e2a4a", cape: "#5a1e28", skin: "#f5c9a0", hair: "#1a1210" },          // dark indigo + dark red cape, black hair
  percy: { tunic: "#3f6a6f", skin: "#f5c9a0", hair: "#c9a227" },                           // teal, blond hair
  mary: { tunic: "#7a4a8a", dress: "#7a4a8a", skin: "#f8dcc0", hair: "#6b3b1e" },           // purple dress, brown hair
  polidori: { tunic: "#6e6e60", skin: "#ecd0b6", hair: "#3b2a20", moustache: "#3b2a20" },   // grey, dark moustache
  farmer: { tunic: "#5d6e3a", skin: "#d9a06a", cap: "#d9b23a", apron: "#d8c9a6" },          // green, straw-yellow cap
  scientist: { tunic: "#e8e4d8", skin: "#f5c9a0", hair: "#8a8a8a" },                       // pale coat, grey hair
  creature: { tunic: "#4a4a4a", skin: "#9ab88a", hair: "#1a1a1a", stout: true, bolts: true, flatTop: true }, // greenish skin, dark, Frankenstein neck bolts + flat-top head
  // London Beer Flood cast — 1814 working London: dark coats, aprons, bonnets, one powdered wig
  crick: { tunic: "#4a3a2e", skin: "#f5c9a0", hair: "#3b2a20" },                       // storehouse clerk: dark brown coat, brown hair
  worker: { tunic: "#6a5a44", skin: "#e8c8a0", cap: "#7a6a4a", apron: "#d8c9a6" },      // brewery worker: brown coat, cap, apron
  coroner: { tunic: "#1e1e26", skin: "#f0d0b0", wig: true },                            // coroner: black coat, powdered wig
  mourner: { tunic: "#2a2226", dress: "#2a2226", skin: "#ecd0b6", hair: "#1a1210" },   // wake mourner: black dress, dark hair
  family: { tunic: "#5a4a3a", skin: "#f5c9a0", hair: "#4a3520" },                       // St Giles family member: muted brown coat
  eleanor: { tunic: "#5a4a3a", dress: "#6a5a48", skin: "#f5c9a0", hair: "#6b3b1e", apron: "#e8e0d0" }, // servant girl: brown dress, white apron
  juror: { tunic: "#3a3a44", skin: "#ecd0b6", hair: "#6a6a5a" },                        // inquest juror: dark grey coat, grey hair
  // The Woman Who Fell Seventy-Five Stories cast — 1945 New York
  betty: { tunic: "#2e3a5a", dress: "#2e3a5a", skin: "#f5c9a0", hair: "#6b3b1e", cap: "#2e3a5a", soot: true }, // Betty Lou Oliver, 20: navy operator uniform + cap, soot-smudged face
  oscar: { tunic: "#1e2e4a", skin: "#e8c8a0", cap: "#f2f2ee" },                        // Oscar: Navy sailor, white cap
  rescuer: { tunic: "#5a4a3a", skin: "#f5c9a0", cap: "#6a5a44" },                     // first-aid worker / rescuer: work clothes + cap
  nurse: { tunic: "#f2f2ee", dress: "#f2f2ee", skin: "#f5c9a0", hair: "#3b2a20", cap: "#ffffff" }, // hospital nurse: white uniform + cap
  // Charles Joughin cast — 1912 Titanic. Bakers in white toques + aprons, carrying loaves.
  joughin: { tunic: "#2e3a4a", skin: "#f5c9a0", hair: "#3b2a20", moustache: "#3b2a20", apron: "#f2f2ee", toque: true }, // chief baker: dark jacket, white apron, moustache, tall white toque
  baker: { tunic: "#e8e4d8", skin: "#f5c9a0", hair: "#4a3520", apron: "#f2f2ee", toque: true, loaves: true }, // one of the thirteen bakers: white jacket + apron, toque, stack of four loaves
  passenger: { tunic: "#3a3a44", skin: "#f5c9a0", hair: "#2b211c" }, // 1912 gentleman: dark coat
  passengerF: { tunic: "#5a3a4a", dress: "#6a4a5a", skin: "#f8dcc0", hair: "#1a1210" }, // Edwardian lady: dark dress, dark hair
  child: { tunic: "#4a6a8a", skin: "#f8dcc0", hair: "#6b4a2a" }, // small boy in a blue coat
  officer: { tunic: "#1e2e4a", skin: "#f5c9a0", cap: "#1e2e4a" }, // ship's officer: navy uniform + peaked cap
  // Emu War cast — 1932 Western Australia. Soldiers in khaki with slouch hats;
  // Meredith in an officer's peaked cap; farmers in slouch hats + work shirts.
  // NOTE: this `farmer` overrides the earlier YWS farmer above (same key, last wins).
  soldier: { tunic: "#8a7a4a", skin: "#e8c8a0", slouch: "#7a6a3e", moustache: "#4a3020" }, // Australian soldier 1932: khaki tunic, slouch hat, moustache
  meredith: { tunic: "#6a5a3a", skin: "#f5c9a0", peaked: "#4a3a28", moustache: "#3b2a20" }, // Major Meredith: darker khaki, officer's peaked cap, moustache
  farmer: { tunic: "#5d6e3a", skin: "#d9a06a", slouch: "#8a7a4a", apron: "#d8c9a6" }, // wheat farmer: green shirt, slouch hat, apron
  // Tanganyika laughter epidemic — 1962 mission school, Kashasha, Lake Victoria.
  // Schoolgirls in simple uniform dresses (varied colours/hair so the three at the
  // front read apart); the teacher in a dark jacket; Nshamba villagers in work
  // clothes. Skin tones are Tanzanian browns. O.tears draws tear streaks (strained,
  // involuntary laughter — never joy). O.bundle draws a cloth bundle at the belly
  // (girls walking home carry their things; use with arms in 'belly' pose).
  schoolgirl: { tunic: "#3a6a8a", dress: "#3a6a8a", skin: "#8a5a3a", hair: "#1a1210", tears: true }, // blue dress, dark hair
  schoolgirl0: { tunic: "#3a6a8a", dress: "#3a6a8a", skin: "#8a5a3a", hair: "#1a1210" }, // same, no tears (before the episode starts)
  schoolgirl20: { tunic: "#7a3a4a", dress: "#7a3a4a", skin: "#a06a42", hair: "#241a12" }, // maroon, no tears
  schoolgirl30: { tunic: "#4a7a3a", dress: "#4a7a3a", skin: "#96603a", hair: "#1e1714" }, // green, no tears
  schoolgirl2: { tunic: "#7a3a4a", dress: "#7a3a4a", skin: "#a06a42", hair: "#241a12", tears: true }, // maroon dress
  schoolgirl3: { tunic: "#4a7a3a", dress: "#4a7a3a", skin: "#96603a", hair: "#1e1714", tears: true }, // green dress
  teacher: { tunic: "#5a4a3a", skin: "#7a5238", hair: "#8a8a8a" }, // mission teacher: dark jacket, grey hair
  villager: { tunic: "#8a6a3a", skin: "#8a5a3a", hair: "#1a1210" }, // Nshamba villager: ochre shirt
  villagerF: { tunic: "#a06a3a", dress: "#a06a3a", skin: "#96603a", hair: "#241a12" }, // Nshamba woman: ochre dress
  // Percy Spencer and the microwave — 1945, Raytheon radar lab. Spencer: pale lab coat
  // over shirt and tie, grey hair, moustache, round spectacles. O.glasses draws the
  // spectacles (romanFront, after faceFront); O.tie draws the necktie; opts.goo draws
  // the melted candy bar + drips at his pocket; opts.bill draws the tiny $2 bill in his
  // right hand, held in front of his torso (the 'belly' pose — never on his head).
  // The colleague wears a dark shirt and tie; opts.yolk draws the exploded
  // egg splat across his face (eyes stay visible above the splat).
  spencer: { tunic: "#e8e4d8", skin: "#f5c9a0", hair: "#8a8a8a", moustache: "#4a3020", glasses: true, tie: "#4a4a5a" }, // Percy Spencer, 51: lab coat, grey hair, moustache, spectacles
  colleague: { tunic: "#4a5a6a", skin: "#ecd0b6", hair: "#3b2a20", tie: "#7a2a2a" }, // Raytheon colleague: dark shirt, dark red tie
  // Antikythera mechanism — 1900 sponge divers, 1902 museum, 1959 study.
  // elias: heavy canvas diving suit (grey-brown), round brass helmet with a viewport
  // (O.diveHelmet, drawn after the face), weighted belt (O.belt), lead boots (O.boots).
  elias: { tunic: "#8a7a68", skin: "#e8c8a0", diveHelmet: true, boots: true, belt: true }, // Elias Stadiatis, 1900: canvas diving suit, brass helmet, lead boots
  crew: { tunic: "#4a5a6a", skin: "#e8c8a0", hair: "#3b2a20", cap: "#7a6a4a" }, // sponge-diving crew: blue-grey shirt, cap
  stais: { tunic: "#2a2a30", skin: "#f5c9a0", hair: "#8a8a8a", moustache: "#4a3020", tie: "#1a1a1a" }, // Spyridon Stais, 1902: dark suit, grey hair, moustache, tie
  price: { tunic: "#5a4a3a", skin: "#f5c9a0", hair: "#6a6a5a", moustache: "#4a3020", glasses: true, tie: "#3a2a2a" }, // Derek de Solla Price, 1950s: tweed jacket, spectacles, moustache
};

/** galea: iron bowl, brass brow band, cheek guards, transverse red crest */
const galea = (p, H, cx, hc, light, thick, ow, old, u) => {
  const crest = old ? "#8d4b3f" : "#d2372f", bowl = old ? "#8f8a7e" : STEEL;
  // crest (behind the bowl top)
  const cy0 = hc - H.b * 0.98;
  const cr = ellPts(cx, cy0, 0.66 * 2 * H.a, 0.42 * 2 * H.b, 180, 360, 0, 40);
  cr.push([cx + 0.66 * 2 * H.a * 0.98, cy0 + 4 * u], [cx - 0.66 * 2 * H.a * 0.98, cy0 + 4 * u]);
  const crP = [...ellPts(cx, cy0 + 2 * u, 0.62 * 2 * H.a, 0.36 * 2 * H.b, 180, 360, 0, 40)];
  p.shadedFill(crP, crest, mul(crest, [0.7, 0.62, 0.7]), light, 0.62 * 2 * H.a, 0.3);
  p.clip(crP, () => { for (let i = -9; i <= 9; i++) p.stroke([[cx + i * 7.4 * u, cy0], [cx + i * 9.4 * u, cy0 - 0.62 * H.b * Math.cos(i / 11)]], 1.4 * u, mul(crest, [0.62, 0.55, 0.62])); });
  if (old) p.clip(crP, () => { for (let i = 0; i < 6; i++) p.ell(cx + (i - 3) * 22 * u, cy0 - 18 * u - (i % 2) * 10 * u, 9 * u, 5 * u, "#6f6a5e", 0); });
  p.inkRing(crP, ow * 0.85, thick);
  p.poly(rrect(cx - 10 * u, cy0 - 6 * u, cx + 10 * u, cy0 + 6 * u, 3 * u), BRASS, 2 * u);
  // bowl: upper head cap
  const bandY = hc - H.b * 0.42;
  const bp = ellPts(cx, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
  p.shadedFill(bp, bowl, mul(bowl, [0.62, 0.64, 0.72]), light, H.a, 0.4);
  p.clip(bp, () => {
    p.stroke(ellPts(cx - 20 * u, bandY - 0.3 * H.b, 0.25 * H.a, 0.18 * H.b, 200, 300, 0, 16), 4 * u, "#ffffff55");
    if (old) for (let i = 0; i < 9; i++) p.ell(cx + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (3 + (i % 3) * 2) * u, (2 + (i % 2)) * u, "#8a4b22", 0);
  });
  p.inkRing(bp, ow * 0.9, thick);
  p.band([[cx - H.a * 1.04, bandY], [cx + H.a * 1.04, bandY]], old ? "#a88a4a" : BRASS, 7 * u, 1.8 * u, "round");
  for (const s of [-1, 1]) p.dot(cx + s * 0.55 * H.a, bandY, 2.2 * u, "#fff3c4");
};
const cheeks = (p, H, cx, hc, light, ow, old, u) => {
  const bowl = old ? "#8f8a7e" : STEEL;
  for (const s of [-1, 1]) {
    const x0 = cx + s * 0.78 * H.a, x1 = cx + s * 1.07 * H.a, y0 = hc - H.b * 0.42, y1 = hc + H.b * 0.48;
    const pts = [[x0, y0], [x1, y0], [x1 - s * 0.04 * H.a, y1 - 0.1 * H.b], [x0 + s * 0.06 * H.a, y1], [x0 - s * 0.05 * H.a, (y0 + y1) / 2]];
    p.shadedFill(pts, bowl, mul(bowl, [0.62, 0.64, 0.72]), light, 0.2 * H.a, 0.3);
    p.poly(pts, null, ow * 0.8);
    p.dot((x0 + x1) / 2, (y0 + y1) / 2 - 0.05 * H.b, 2.2 * u, BRASS);
  }
};
const cobweb = (p, cx, cy, r, u) => {
  const g = p.g; g.save(); g.globalAlpha = 0.8;
  for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.05 + 0.9 * i / 6); p.stroke([[cx, cy], [cx + Math.cos(a) * r, cy + Math.sin(a) * r]], 1.1 * u, "#f2f2f2"); }
  for (let k = 1; k <= 4; k++) { const rr = r * k / 4.3, pts = []; for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.05 + 0.9 * i / 6); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } p.stroke(pts, 1 * u, "#f2f2f2"); }
  g.restore();
};

/** front-facing Roman-era character. opts: expr, blink, look, facing, seed, L/R arm poses, tilt, headTilt, bob, nohelmet, light */
export const romanFront = (p, key, opts = {}) => {
  const O = typeof key === "string" ? OUTFITS[key] : key;
  const { expr = "neutral", blink = 0, look = 0, facing = 0, seed = 3, L = "hang", R = O.spear ? "spear" : "hang", tilt = 0, headTilt = 0,
    bob = 0, nohelmet = false, light = rad(-120), web = false, step = 0 } = opts;
  const lid = lidOf(blink), skin = O.skin ?? SKIN;
  const H = headBlob(seed, 118, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const torsoL = O.stout ? 1.12 : 1.08, legsL = 1.38, sole = 975;
  const torsoBot = sole - legsL * HH - bob * HH, chin = torsoBot - torsoL * HH, hc = chin - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u, cx = 300;
  const legCol = mix(O.tunic, INK, 0.62), armCol = mix(O.tunic, INK, 0.5);
  const helmet = !!O.helmet && !nohelmet, old = O.helmet === "old";
  p.rot = null;
  // ---- cape behind everything ----
  if (O.cape) {
    const cp = [[cx - 0.48 * W, chin + 0.08 * HH], [cx + 0.48 * W, chin + 0.08 * HH], [cx + 0.62 * W, sole - 0.55 * HH], [cx + 0.2 * W, sole - 0.45 * HH], [cx - 0.2 * W, sole - 0.5 * HH], [cx - 0.62 * W, sole - 0.55 * HH]];
    p.gradFill(cp, O.cape, mul(O.cape, [0.6, 0.6, 0.7]), light); p.inkRing(cp, ow * 0.8, thick);
  }
  // ---- legs ----
  // Walk (bodyFront-style): knee bends forward as the foot lifts, foot drawn with an INK
  // outline + fill so it reads at small scale. opts.walk = true while walking, opts.step =
  // walk phase 0..1, opts.lift = leg lift in design units (default 55, a snow trudge).
  // NOTE: the old code used lift 30, no knee bend, no bob/sway — the walk read as a glide.
  const dress = !!O.dress;
  const walking = !!opts.walk;
  const lift = opts.lift ?? 55;
  for (const side of [-1, 1]) {
    const ph = step + (side > 0 ? 0.5 : 0);
    const up = walking ? Math.max(0, Math.sin(Math.PI * 2 * ph)) * lift : 0;
    const hx = cx + side * 16 * u, fx = cx + side * 22 * u, fy = sole - 4 * u - up;
    // knee bends forward as the foot lifts (control point moves with up)
    const kx = (hx + fx) / 2 + side * (2 * u + up * 0.16), ky = (hipY + fy) / 2 - up * 0.08;
    p.stroke(curve([hx, hipY], [kx, ky], [fx, fy]), 5.8 * u, legCol);
    const sandal = O.helmet ? LEATHER : "#5a3b2a";
    if (O.boots) { // lead diving boots: heavy dark boots, not sandals
      const bx0 = Math.min(fx - side * 6 * u, fx + side * 18 * u), bx1 = Math.max(fx - side * 6 * u, fx + side * 18 * u);
      p.poly(rrect(bx0, fy - 14 * u, bx1, fy + 1 * u, 4 * u), "#3a3430", 2 * u);
      p.stroke([[bx0 + 2 * u, fy - 6 * u], [bx1 - 2 * u, fy - 6 * u]], 1.6 * u, "#5a5248");
    } else {
      // foot: toe forward, INK outline first then fill (footStroke-style)
      const fA = [fx - side * 3 * u, fy], fB = [fx + side * 15 * u, fy + 0.5 * u];
      p.stroke([fA, fB], 7.5 * u + 3, INK);
      p.stroke([fA, fB], 7.5 * u, sandal);
    }
    if (O.helmet) for (let k = 1; k <= 3; k++) p.stroke([[fx - 4 * u, fy - k * 0.07 * HH], [fx + 4 * u, fy - k * 0.07 * HH - 2 * u]], 2 * u, LEATHER);
  }
  // ---- upper body ----
  p.rot = tilt ? [rad(tilt), cx, hipY] : null;
  const T = { a: (0.4 * W) / 1.06 * (O.stout ? 1.12 : 1), b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: O.stout ? 0.17 : 0.12, asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = cx + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const S = (side) => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  const arm = (side, pose) => {
    const s = S(side), X = (k) => tcx + side * (T.a * 1.1 + k * u);
    switch (pose) {
      case "spear": return { pts: [s, [X(6), s[1] + 0.42 * HH], [X(10), s[1] + 0.2 * HH]], front: false };
      case "point": return { pts: [s, [X(28), s[1] - 0.02 * HH], [X(62), s[1] - 0.1 * HH]], front: false, finger: true };
      case "up": return { pts: [s, [X(14), s[1] - 0.3 * HH], [X(22), s[1] - 0.75 * HH]], front: false };
      case "wave": return { pts: [s, [X(16), s[1] - 0.2 * HH], [X(30 + 10 * Math.sin(opts.wv || 0)), s[1] - 0.62 * HH]], front: false };
      case "hip": return { pts: [s, [X(22), s[1] + 0.3 * HH], [tcx + side * T.a * 0.95, torsoBot - 0.3 * HH]], front: false };
      case "belly": return { pts: [s, [X(8), s[1] + 0.45 * HH], [tcx + side * 0.25 * T.a, torsoBot - 0.35 * HH]], front: true };
      case "temple": return { pts: [s, [X(26), s[1] + 0.05 * HH], [cx + side * (H.a + 16 * u), hc - 0.1 * HH]], front: false, swirl: true };
      case "lift": return { pts: [s, [X(20), s[1] - 0.25 * HH], [X(4), s[1] - 0.82 * HH]], front: false };
      case "shield": return { pts: [s, [X(4), s[1] + 0.4 * HH], [tcx + side * 0.6 * T.a, torsoBot - 0.1 * HH]], front: true };
      case "cross": return { pts: [s, [X(2), s[1] + 0.38 * HH], [tcx - side * 0.45 * T.a, s[1] + 0.32 * HH]], front: true };
      case "reach": { const lf = (opts.lift || 0) * 0.62 * HH; return { pts: [s, [X(42), s[1] - 0.12 * HH - lf * 0.6], [X(82), s[1] - 0.5 * HH - lf]], front: false }; }
      case "cheek": return { pts: [s, [X(16), s[1] + 0.05 * HH], [cx + side * (H.a + 2 * u), hc + 0.25 * H.b]], front: false };
      case "thumb": return { pts: [s, [X(20), s[1] + 0.12 * HH], [X(44), s[1] - 0.12 * HH]], front: false, thumb: true };
      // walk arm swing: hand swings forward/back with opts.sw (-1..1), opposite arms swing opposite
      // (arm() is called per side, so multiply by side: left and right swing against each other)
      case "swing": { const sw = (opts.sw || 0) * side; return { pts: [s, [X(4), s[1] + 0.48 * HH], [X(3) + sw * 22 * u, chin + 1.04 * HH - Math.abs(sw) * 8 * u]], front: false }; }
      default: return { pts: [s, [X(4), s[1] + 0.48 * HH], [X(3), chin + 1.04 * HH]], front: false };
    }
  };
  const arms = [arm(-1, L), arm(1, R)];
  const drawArm = (a) => {
    p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * u, armCol);
    const [hx, hy] = a.pts[2];
    p.dot(hx, hy, 5.5 * u);
    if (a.finger) { const dx = a.pts[2][0] - a.pts[1][0], dy = a.pts[2][1] - a.pts[1][1], l = Math.hypot(dx, dy); p.stroke([[hx, hy], [hx + dx / l * 14 * u, hy + dy / l * 14 * u]], 2.6 * u); }
    if (a.thumb) p.stroke([[hx, hy], [hx + Math.sign(hx - cx) * 6 * u, hy - 12 * u]], 2.6 * u);
  };
  // spear behind
  if (O.spear && R === "spear") {
    const [hx, hy] = arms[1].pts[2], s0 = [hx + 2 * u, sole - 2 * u], s1 = [hx - 3 * u, 70];
    p.band([s0, s1], old ? "#6d5236" : "#8a5a34", 4.2 * u, 1.4 * u, "round");
    const tip = [[s1[0] - 7 * u, s1[1] + 6 * u], [s1[0], s1[1] - 34 * u], [s1[0] + 7 * u, s1[1] + 6 * u], [s1[0], s1[1] + 14 * u]];
    p.poly(tip, old ? "#8b7c6a" : "#c9cfd6", 2 * u);
    if (web) cobweb(p, s1[0] - 2 * u, s1[1] + 60 * u, 70 * u, u);
  }
  for (const a of arms) if (!a.front) drawArm(a);
  // torso
  if (dress) {
    const D = { a: 0.5 * W * 0.98, b: 0.5 * ((sole - 0.35 * HH) - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(cx, sole - 0.35 * HH - D.b, D);
    p.gradFill(dp, O.dress, mul(O.dress, SH_CLOTH), light); p.inkRing(dp, ow, thick);
  }
  // skirt / pteruges below the torso
  if (!dress) {
    const sk = [[tcx - 0.92 * T.a, torsoBot - 0.2 * HH], [tcx + 0.92 * T.a, torsoBot - 0.2 * HH], [tcx + 1.0 * T.a, torsoBot + 0.3 * HH], [tcx - 1.0 * T.a, torsoBot + 0.3 * HH]];
    p.gradFill(sk, O.tunic, mul(O.tunic, SH_CLOTH), light); p.poly(sk, null, ow * 0.8);
    if (O.armor) for (let i = -3; i <= 3; i++) { const x = tcx + i * 0.27 * T.a, st = [[x - 9 * u, torsoBot - 0.05 * HH], [x + 9 * u, torsoBot - 0.05 * HH], [x + 9 * u, torsoBot + 0.22 * HH], [x - 9 * u, torsoBot + 0.22 * HH]]; p.poly(st, old ? "#5e4632" : LEATHER, 1.6 * u); }
  }
  p.gradFill(tp, O.tunic, mul(O.tunic, SH_CLOTH), light);
  p.clip(tp, () => {
    if (O.armor) {
      const top = chin - 0.1 * HH, bot = torsoBot - 0.25 * HH, n = 5;
      for (let i = 0; i < n; i++) {
        const y0 = top + (bot - top) * i / n, y1 = top + (bot - top) * (i + 1) / n;
        const c = old ? (i % 2 ? "#8d8679" : "#9a9384") : (i % 2 ? "#a7b0ba" : "#bcc4cc");
        p.poly([[tcx - 1.5 * T.a, y0], [tcx + 1.5 * T.a, y0 + 3 * u], [tcx + 1.5 * T.a, y1 + 3 * u], [tcx - 1.5 * T.a, y1]], c, 1.8 * u);
      }
      p.band([[tcx - 1.4 * T.a, torsoBot - 0.2 * HH], [tcx + 1.4 * T.a, torsoBot - 0.2 * HH]], LEATHER, 0.08 * HH, 1.5 * u);
      for (let i = -2; i <= 2; i++) p.dot(tcx + i * 0.3 * T.a, torsoBot - 0.2 * HH, 2.4 * u, BRASS);
      if (old) for (let i = 0; i < 5; i++) p.ell(tcx + Math.sin(i * 1.7) * 0.7 * T.a, top + (bot - top) * ((i * 0.31) % 1), 6 * u, 3 * u, "#8a4b22", 0);
    } else {
      p.band([[tcx - 1.4 * T.a, torsoBot - 0.24 * HH], [tcx + 1.4 * T.a, torsoBot - 0.24 * HH]], O.apron ? "#5a3b2a" : "#e2c27a", 0.05 * HH, 1.2 * u);
      if (O.toga) p.band([[tcx - 1.0 * T.a, chin - 0.1 * HH], [tcx + 1.1 * T.a, torsoBot - 0.1 * HH]], O.toga, 0.16 * HH, 1.6 * u);
      if (O.apron) p.poly([[tcx - 0.55 * T.a, torsoBot - 0.2 * HH], [tcx + 0.55 * T.a, torsoBot - 0.2 * HH], [tcx + 0.6 * T.a, torsoBot + 0.2 * HH], [tcx - 0.6 * T.a, torsoBot + 0.2 * HH]], O.apron, 1.6 * u);
      p.stroke([[tcx - 0.2 * T.a, chin + 0.02 * HH], [tcx, chin + 0.16 * HH], [tcx + 0.2 * T.a, chin + 0.02 * HH]], 2 * u);
    }
  });
  p.inkRing(tp, ow, thick);
  if (O.belt) { // a weighted diving belt with a brass buckle at the waist (Elias)
    p.band([[tcx - 1.0 * T.a, torsoBot - 0.28 * HH], [tcx + 1.0 * T.a, torsoBot - 0.28 * HH]], "#3a3430", 0.09 * HH, 1.6 * u);
    p.poly(rrect(tcx - 8 * u, torsoBot - 0.34 * HH, tcx + 8 * u, torsoBot - 0.22 * HH, 3 * u), "#d9a845", 2 * u);
    for (const s of [-1, 1]) p.dot(tcx + s * 0.55 * T.a, torsoBot - 0.28 * HH, 3 * u, "#8a8a8a"); // lead weights
  }
  if (O.tie) { // a necktie down the shirt front (Spencer / the colleague: shirt and tie)
    p.poly([[tcx - 6 * u, chin + 0.06 * HH], [tcx + 6 * u, chin + 0.06 * HH], [tcx + 7 * u, chin + 0.42 * HH], [tcx, chin + 0.58 * HH], [tcx - 7 * u, chin + 0.42 * HH]], O.tie, 1.6 * u);
  }
  if (O.armor) for (const s of [-1, 1]) { // shoulder plates
    const sp = ellPts(tcx + s * 0.72 * T.a, chin + 0.1 * HH, 0.42 * T.a, 0.13 * HH, 180, 360, s * 8, 20);
    p.poly(sp, old ? "#9a9384" : "#c5ccd3", 1.8 * u);
  }
  if (O.moss) {/* reserved */}
  if (O.loaves) { // a stack of four loaves held at the belly (arms in 'belly' pose grip the sides)
    for (let i = 0; i < 4; i++) {
      const ly = torsoBot - 0.12 * HH - i * 0.13 * HH, lx = tcx + (i % 2 ? 3 : -3) * u;
      p.ell(lx, ly, 0.52 * T.a, 0.075 * HH, i % 2 ? "#c98a4a" : "#b87a3e", 2 * u);
      p.stroke([[lx - 0.3 * T.a, ly - 0.02 * HH], [lx + 0.3 * T.a, ly - 0.02 * HH]], 1.4 * u, "#8a5a28");
    }
  }
  for (const a of arms) if (a.front) drawArm(a);
  if (O.bundle) { // a tied cloth bundle held at the belly (arms in 'belly' pose grip its sides)
    const by = torsoBot - 0.32 * HH, bw = 0.52 * T.a, bh = 0.14 * HH;
    p.ell(tcx, by, bw, bh, "#c9a24a", 2 * u); // the sack
    p.ell(tcx, by - bh * 0.75, bw * 0.45, bh * 0.55, "#b8923e", 2 * u); // the gathered knot on top
    p.stroke([[tcx - bw * 0.3, by - bh * 0.4], [tcx + bw * 0.3, by - bh * 0.4]], 1.6 * u, "#8a6a28");
    p.stroke([[tcx - bw * 0.55, by], [tcx + bw * 0.55, by]], 1.4 * u, "#a8823a");
  }
  if (opts.drink && R === "lift") { // a small glass in the raised right hand ("a drink" — no liquor named)
    const gx = tcx + T.a * 1.1 + 4 * u, gy = chin + 0.12 * HH - 0.82 * HH;
    p.poly(rrect(gx - 7 * u, gy - 12 * u, gx + 7 * u, gy + 10 * u, 3 * u), "#d8a848", 2 * u);
    p.poly(rrect(gx - 7 * u, gy - 12 * u, gx + 7 * u, gy - 4 * u, 3 * u), "#f2d8a0", 0);
  }
  if (opts.goo) { // the melted candy bar sagging from his pocket + brown goo drips (Percy Spencer)
    const gk = opts.goo, px = tcx + 0.55 * T.a, py = torsoBot - 0.05 * HH;
    p.poly(rrect(px - 14 * u, py - 6 * u, px + 14 * u, py + 8 * u, 3 * u), mix(O.tunic, INK, 0.25), 1.6 * u); // the pocket flap
    const bar = [[px - 12 * u, py + 2 * u], [px + 12 * u, py + 6 * u], [px + 10 * u, py + 26 * u], [px - 10 * u, py + 22 * u]];
    p.poly(bar, "#6a3a1a", 2 * u); // the soft sagging bar, half out of the pocket
    p.stroke([[px - 8 * u, py + 12 * u], [px + 8 * u, py + 14 * u]], 1.6 * u, "#8a5a28");
    for (let i = 0; i < 3; i++) { // goo drips running down from the bar, length grows with goo
      const dx = px + (i - 1) * 8 * u, dl = (10 + i * 6) * u * gk;
      p.stroke([[dx, py + 26 * u], [dx, py + 26 * u + dl]], 3 * u, "#5a2e14");
      p.dot(dx, py + 28 * u + dl, 3.5 * u, "#5a2e14");
    }
    if (opts.gooDrop > 0) { // a drop detaching and falling from the pocket
      const dy = py + (30 + opts.gooDrop * 90) * u;
      p.ell(px + 4 * u, dy, 5 * u, 7 * u, "#5a2e14", 1.5 * u);
    }
  }
  // (the $2 bill is drawn after the head, so it sits on top of the head's edge)
  // shield in front, held by the left hand
  if (O.shield && L === "shield") {
    const sx = tcx - 0.55 * T.a, sy = torsoBot + 0.05 * HH, sw = 0.36 * W, sh = 0.78 * HH;
    const sp = rrect(sx - sw, sy - sh, sx + sw, sy + sh, 8 * u);
    p.gradFill(sp, "#c0302c", "#7d1d22", light);
    p.clip(sp, () => {
      p.band([[sx - sw, sy], [sx + sw, sy]], BRASS, 6 * u, 1.2 * u);
      p.band([[sx, sy - sh], [sx, sy + sh]], BRASS, 6 * u, 1.2 * u);
      for (const s of [-1, 1]) { p.stroke([[sx + s * 12 * u, sy - 14 * u], [sx + s * 34 * u, sy - 46 * u], [sx + s * 22 * u, sy - 44 * u], [sx + s * 46 * u, sy - 74 * u]], 3.5 * u, BRASS); p.stroke([[sx + s * 12 * u, sy + 14 * u], [sx + s * 34 * u, sy + 46 * u], [sx + s * 22 * u, sy + 44 * u], [sx + s * 46 * u, sy + 74 * u]], 3.5 * u, BRASS); }
      p.stroke(ellPts(sx - sw * 0.5, sy - sh * 0.7, sw * 0.3, sh * 0.1, 200, 320, 0, 10), 3 * u, "#ffffff44");
    });
    p.ell(sx, sy, 13 * u, 13 * u, "#e6c068", 2.2 * u);
    p.inkRing(sp, ow, thick);
  }
  // ---- head ----
  const [cpx, cpy] = rotAbout([cx, chin], rad(tilt), [cx, hipY]);
  const Ah = tilt + headTilt;
  p.rot = Ah ? [rad(Ah), cx, chin, cpx - cx, cpy - chin] : null;
  if (helmet) galea(p, H, cx, hc, light, thick, ow, old, u);
  const hp = blobPts(cx, hc, H);
  if (O.hair && !helmet) { const hb = blobPts(cx, hc - 0.03 * HH, { ...H, a: H.a * 1.04, b: H.b * 1.05 }); p.poly(hb, O.hair, 0); }
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  if (helmet) {
    const bandY = hc - H.b * 0.42, bp = ellPts(cx, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
    p.shadedFill(bp, old ? "#8f8a7e" : STEEL, mul(old ? "#8f8a7e" : STEEL, [0.62, 0.64, 0.72]), light, H.a, 0.4);
    p.clip(bp, () => { p.stroke(ellPts(cx - 20 * u, bandY - 0.3 * H.b, 0.25 * H.a, 0.18 * H.b, 200, 300, 0, 16), 5 * u, "#ffffff66");
      if (old) for (let i = 0; i < 9; i++) p.ell(cx + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (4 + (i % 3) * 2) * u, (2.5 + (i % 2)) * u, "#8a4b22", 0); });
    p.poly(bp, null, ow * 0.9);
    p.band([[cx - H.a * 1.05, bandY], [cx + H.a * 1.05, bandY]], old ? "#a88a4a" : BRASS, 7 * u, 1.8 * u, "round");
    p.poly(rrect(cx - 4 * u, bandY - 0.55 * H.b, cx + 4 * u, bandY - 3 * u, 2 * u), old ? "#a88a4a" : BRASS, 1.5 * u);
    cheeks(p, H, cx, hc, light, ow, old, u);
  } else if (O.toque) { // tall white baker's toque: puffy crown with scalloped top + a band at the base
    const crown = hc - H.b, tw = 0.66 * H.a, th = 0.34 * HH;
    p.ell(cx, crown - th * 0.55, tw, th * 0.62, "#f2f2ee", ow * 0.9);
    p.ell(cx - tw * 0.55, crown - th * 0.85, tw * 0.5, th * 0.42, "#f8f8f4", ow * 0.8);
    p.ell(cx + tw * 0.55, crown - th * 0.85, tw * 0.5, th * 0.42, "#f8f8f4", ow * 0.8);
    p.ell(cx, crown - th * 1.05, tw * 0.45, th * 0.38, "#ffffff", ow * 0.8);
    p.poly(rrect(cx - tw * 0.98, crown - 0.06 * HH, cx + tw * 0.98, crown + 0.1 * HH, 4 * u), "#e8e8e2", 2 * u);
  } else if (O.slouch) { // Australian slouch hat: wide flat brim, domed crown, dark band,
    // one side pinned up (the right side folds up against the crown)
    const crown = hc - H.b;
    p.ell(cx, crown + 0.04 * HH, 1.45 * H.a, 0.13 * HH, O.slouch, ow * 0.9); // wide brim
    p.ell(cx, crown - 0.1 * HH, 0.68 * H.a, 0.3 * HH, O.slouch, ow * 0.9); // domed crown
    p.band([[cx - 0.6 * H.a, crown + 0.02 * HH], [cx + 0.6 * H.a, crown + 0.02 * HH]], "#4a3a28", 0.05 * HH, 1.5 * u); // hat band
    p.ell(cx + 0.82 * H.a, crown - 0.08 * HH, 0.22 * H.a, 0.12 * HH, mul(O.slouch, [0.78, 0.78, 0.78]), ow * 0.7); // pinned-up fold, right side
    p.dot(cx + 0.82 * H.a, crown - 0.08 * HH, 2.4 * u, "#e8c45a"); // pin badge
  } else if (O.peaked) { // officer's peaked cap: dark crown + band + black visor
    const crown = hc - H.b;
    p.ell(cx, crown - 0.08 * HH, 0.72 * H.a, 0.3 * HH, O.peaked, ow * 0.9); // crown
    p.band([[cx - 0.7 * H.a, crown + 0.06 * HH], [cx + 0.7 * H.a, crown + 0.06 * HH]], "#1a1a1a", 0.045 * HH, 1.5 * u); // cap band
    p.ell(cx, crown + 0.16 * HH, 0.78 * H.a, 0.055 * HH, "#1a1a1a", ow * 0.8); // visor
    p.dot(cx, crown - 0.05 * HH, 2.6 * u, "#e8c45a"); // cap badge
  } else if (O.cap) hatOn(p, { hat: "cap", cap: O.cap, jacket: O.tunic }, hp, H, cx, hc, light, seed, facing, false);
  else if (O.hair) hatOn(p, { hat: "hair", hair: O.hair, jacket: O.tunic }, hp, H, cx, hc, light, seed, facing, false);
  else if (O.helmet && nohelmet) { // bald old head with white side tufts
    for (const s of [-1, 1]) p.ell(cx + s * 0.9 * H.a, hc - 0.1 * H.b, 0.22 * H.a, 0.3 * H.b, "#f4f1ea", 3 * u);
  }
  if (O.flatTop) { // Frankenstein flat-top head: straight dark cap across the crown
    p.poly([[cx - 0.78 * H.a, hc - H.b * 0.55], [cx + 0.78 * H.a, hc - H.b * 0.55], [cx + 0.72 * H.a, hc - H.b * 1.0], [cx - 0.72 * H.a, hc - H.b * 1.0]], O.hair || "#1a1a1a", 2 * u);
  }
  if (O.bolts) { // Frankenstein neck bolts: brass studs at the neck sides
    for (const s of [-1, 1]) { p.ell(cx + s * 0.98 * H.a, chin + 0.05 * HH, 5 * u, 5 * u, "#c9a227", 2 * u); p.dot(cx + s * 0.98 * H.a, chin + 0.05 * HH, 2 * u, "#fff3c4"); }
  }
  if (O.wig) { // coroner's powdered wig: white mass over the crown + curled rolls down both sides
    const wigCol = "#f2ede0", wigDark = "#d8d0c0";
    p.ell(cx, hc - 0.75 * H.b, 0.95 * H.a, 0.5 * H.b, wigCol, ow * 0.8); // crown cap
    for (const s of [-1, 1]) { // side rolls: three stacked curls each side, down to the shoulders
      for (let k = 0; k < 3; k++) {
        p.ell(cx + s * 0.95 * H.a, hc - 0.25 * H.b + k * 0.42 * H.b, 0.32 * H.a, 0.3 * H.b, k % 2 ? wigDark : wigCol, ow * 0.7);
      }
    }
    p.ell(cx, hc - 0.9 * H.b, 0.5 * H.a, 0.22 * H.b, wigCol, ow * 0.7); // top puff
  }
  if (O.beard) {
    const bd = blobPts(cx + 6 * u * facing, hc + 0.85 * H.b, { a: 0.62 * H.a, b: 0.75 * H.b, nTop: 2.4, nBot: 1.6, egg: -0.35, asym: 0, rot: 0, noise: 0.02, seed: seed + 4 });
    p.shadedFill(bd, O.beard, mul(O.beard, [0.86, 0.86, 0.92]), light, 0.6 * H.a, 0.3);
    p.clip(bd, () => { for (let i = -3; i <= 3; i++) p.stroke([[cx + i * 9 * u, hc + 0.45 * H.b], [cx + i * 7 * u, hc + 1.35 * H.b]], 1.2 * u, "#c9c4bb"); });
    p.inkRing(bd, ow * 0.8, thick);
  }
  faceFront(p, cx, hc, W, expr, facing, look, lid, helmet, skin, O.beard ? O.beard : O.moustache, !!O.stout);
  if (O.glasses) { // round spectacles over the eyes (Percy Spencer)
    for (const s of [-1, 1]) p.stroke(ellPts(cx + s * 13 * u, hc, 11 * u, 11 * u, 0, 360, 0, 24), 2 * u, INK);
    p.stroke([[cx - 3 * u, hc - 4 * u], [cx + 3 * u, hc - 4 * u]], 2 * u, INK); // bridge
    p.stroke([[cx - 24 * u, hc - 1 * u], [cx - 0.95 * H.a, hc - 2 * u]], 2 * u, INK); // temples
    p.stroke([[cx + 24 * u, hc - 1 * u], [cx + 0.95 * H.a, hc - 2 * u]], 2 * u, INK);
  }
  if (O.diveHelmet) { // round brass diving helmet: a brass dome over the whole head,
    // a dark round viewport with two eye dots, rim bolts, a neck ring. Drawn after
    // the face so the helmet covers it (the face shows only as eyes in the viewport).
    const hr = 1.12 * H.a;
    p.ell(cx, hc, hr, hr * 0.98, "#c9a24a", ow * 0.9); // brass dome
    p.ell(cx - 0.3 * hr, hc - 0.3 * hr, 0.4 * hr, 0.28 * hr, "#e8c45a", 0); // top highlight
    p.ell(cx, hc + 0.05 * H.b, 0.58 * H.a, 0.55 * H.b, "#1e2a30", 2.2 * u); // the viewport
    p.ell(cx - 0.12 * H.a, hc - 0.05 * H.b, 0.2 * H.a, 0.16 * H.b, "#3a5a6a", 0); // glass glint
    for (const s of [-1, 1]) p.dot(cx + s * 0.18 * H.a, hc + 0.05 * H.b, 5 * u); // eyes in the viewport
    for (let i = 0; i < 8; i++) { // rim bolts
      const a = i / 8 * Math.PI * 2;
      p.dot(cx + Math.cos(a) * 0.92 * hr, hc + Math.sin(a) * 0.9 * hr, 2.6 * u, "#8a6a28");
    }
    p.band([[cx - 0.95 * H.a, hc + 0.95 * H.b], [cx + 0.95 * H.a, hc + 0.95 * H.b]], "#8a6a28", 0.08 * HH, 1.6 * u); // the neck ring
  }
  if (opts.yolk) { // the exploded egg: a flat yellow splat across the lower face (eyes stay visible)
    const k = opts.yolk, sy = hc + 0.5 * H.b;
    p.ell(cx, sy, 0.75 * H.a * (0.4 + 0.6 * k), 0.45 * H.b * (0.4 + 0.6 * k), "#f2c230", 2 * u);
    p.ell(cx - 0.5 * H.a, sy + 0.25 * H.b, 0.3 * H.a * k, 0.22 * H.b * k, "#e8b820", 0);
    p.ell(cx + 0.55 * H.a, sy + 0.2 * H.b, 0.28 * H.a * k, 0.2 * H.b * k, "#e8b820", 0);
    for (const s of [-1, 1]) p.stroke([[cx + s * 0.35 * H.a, sy + 0.35 * H.b], [cx + s * 0.35 * H.a, sy + (0.35 + 0.35 * k) * H.b]], 3 * u, "#e8b820"); // drips
  }
  if (O.soot) { // soot smudges on the cheeks + forehead (Betty, thrown and burned) — drawn over the face
    p.ell(cx - 0.45 * H.a, hc + 0.25 * H.b, 0.3 * H.a, 0.2 * H.b, "rgba(30,26,22,.55)", 0);
    p.ell(cx + 0.5 * H.a, hc + 0.15 * H.b, 0.26 * H.a, 0.18 * H.b, "rgba(30,26,22,.5)", 0);
    p.ell(cx - 0.1 * H.a, hc - 0.55 * H.b, 0.34 * H.a, 0.14 * H.b, "rgba(30,26,22,.4)", 0);
    p.ell(cx + 0.15 * H.a, hc + 0.55 * H.b, 0.2 * H.a, 0.12 * H.b, "rgba(30,26,22,.45)", 0);
  }
  if (O.tears) { // tear streaks under both eyes: the laughter is involuntary, not joy
    for (const s of [-1, 1]) {
      const tx = cx + s * 0.42 * H.a, ty = hc + 0.32 * H.b;
      p.ell(tx, ty, 4.5 * u, 8 * u, "#7ab8e8", 1.5 * u); // a tear bead under the eye
      p.stroke([[tx, ty + 0.15 * H.b], [tx + s * 2 * u, ty + 0.55 * H.b]], 2 * u, "#7ab8e8"); // the streak running down the cheek
    }
  }
  if (O.brows) for (const s of [-1, 1]) p.ell(cx + 7 * u * facing + s * 14 * u, hc - 20 * u, 11 * u, 5 * u, O.brows, 2 * u);
  if (O.beard) { // re-draw the mouth over the beard for open mouths
    if (expr === "shock" || expr === "snore") p.ell(cx + 8 * u * facing, hc + 22 * u, 6 * u, 7 * u, "#5a1e28", 2 * u);
  }
  p.rot = null;
  if (opts.bill) { // one tiny green bill in the right hand, held in front of the torso
    // (the $2 bonus) — drawn after the head so it sits over the torso, NEVER on the
    // head: the old spot (chin - 0.88*HH, "clear of the crown") read as a hat on his
    // head. The hand is arms[1].pts[2] (the 'belly' pose); on "$2" it lifts a little.
    // The arms are drawn under the torso tilt rotation (around cx, hipY) but the bill
    // is drawn after p.rot is cleared, so rotate the hand point by the same tilt —
    // otherwise the bill drifts off the hand by up to ~50 px as the idle tilt varies.
    const [hx0, hy0] = arms[1].pts[2];
    const tr = rad(tilt), ctr = Math.cos(tr), str = Math.sin(tr);
    const hx = cx + (hx0 - cx) * ctr - (hy0 - hipY) * str;
    const hy = hipY + (hx0 - cx) * str + (hy0 - hipY) * ctr;
    const gx = hx, gy = hy - (opts.billUp || 0) * 0.22 * HH;
    const bw = 24 * u, bh = 14 * u, a = -0.35, cs = Math.cos(a), sn = Math.sin(a);
    const corners = [[-bw, -bh], [bw, -bh], [bw, bh], [-bw, bh]].map(([dx, dy]) => [gx + dx * cs - dy * sn, gy + dx * sn + dy * cs]);
    p.poly(corners, "#8ac06a", 2 * u);
    p.stroke([[gx - bw * 0.5, gy], [gx + bw * 0.5, gy]], 1.4 * u, "#3a6a2a");
    p.stroke([[gx - bw * 0.35, gy - bh * 0.6], [gx - bw * 0.35, gy + bh * 0.6]], 1.2 * u, "#e8e0c8"); // the paper band
  }
  if (opts.magnifier) { // a round magnifier in the right hand ('belly' pose), held up to
    // the fragment — drawn after the head, with the same tilt compensation as the bill
    // (the arms are drawn under the torso tilt rotation, but this is drawn after p.rot
    // is cleared, so rotate the hand point by the same tilt or it drifts off the hand).
    const [hx0, hy0] = arms[1].pts[2];
    const tr = rad(tilt), ctr = Math.cos(tr), str = Math.sin(tr);
    const hx = cx + (hx0 - cx) * ctr - (hy0 - hipY) * str;
    const hy = hipY + (hx0 - cx) * str + (hy0 - hipY) * ctr + (opts.magBob || 0) * HH;
    const mr = 26 * u;
    p.stroke(ellPts(hx, hy - mr * 0.4, mr, mr, 0, 360, 0, 28), 3 * u, "#8a6a28"); // brass rim
    p.ell(hx, hy - mr * 0.4, mr * 0.92, mr * 0.92, "rgba(200,230,240,.35)", 0); // the lens
    p.stroke([[hx, hy + mr * 0.6], [hx + 6 * u, hy + mr * 1.6]], 4 * u, "#5a3a24"); // the handle
  }
  if (arms.some((a) => a.swirl)) { // cuckoo swirl next to the temple
    const a = arms.find((x) => x.swirl), [hx, hy] = a.pts[2], ph = opts.swirl || 0, pts = [];
    for (let i = 0; i < 40; i++) { const t = i / 40 * Math.PI * 4 + ph, r = (4 + i * 0.7) * u; pts.push([hx + Math.cos(t) * r, hy - 40 * u + Math.sin(t) * r]); }
    p.stroke(pts, 3 * u, "#ffffff"); p.stroke(pts, 1.4 * u, INK);
  }
};

/** loose helmet prop card (lifted off the old soldier) */
export const helmetCard = (p) => {
  const H = headBlob(3, 118, 0), u = 2 * H.a / 100, hc = 560, light = rad(-120), thick = thickAngle(light), ow = 5 * u;
  galea(p, H, 300, hc, light, thick, ow, true, u);
  const bandY = hc - H.b * 0.42, bp = ellPts(300, bandY, H.a * 1.05, H.b * 0.66, 180, 360, 0, 48);
  // dark inside visible from below
  p.ell(300, bandY, H.a * 1.05, 0.12 * H.b, "#2a221e", 0);
  p.shadedFill(bp, "#8f8a7e", mul("#8f8a7e", [0.62, 0.64, 0.72]), light, H.a, 0.4);
  p.clip(bp, () => { for (let i = 0; i < 9; i++) p.ell(300 + Math.sin(i * 2.3) * 0.8 * H.a, bandY - (0.08 + 0.5 * ((i * 0.37) % 1)) * H.b, (4 + (i % 3) * 2) * u, (2.5 + (i % 2)) * u, "#8a4b22", 0); });
  p.poly(bp, null, ow * 0.9);
  p.band([[300 - H.a * 1.05, bandY], [300 + H.a * 1.05, bandY]], "#a88a4a", 7 * u, 1.8 * u, "round");
  cheeks(p, H, 300, hc, light, ow, true, u);
};

/** ZZZ for the sleeping guard */
export const fxZ = (p, t) => {
  const g = p.g; g.save(); g.font = "900 120px Arial Black, Arial"; g.lineJoin = "round";
  for (let i = 0; i < 3; i++) {
    const k = (t + i / 3) % 1, x = 220 + i * 70 + Math.sin(k * 6) * 20, y = 700 - k * 500, s = 0.5 + k * 0.7;
    g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = Math.min(1, (1 - k) * 2.5);
    g.lineWidth = 16; g.strokeStyle = INK; g.strokeText("Z", 0, 0); g.fillStyle = "#ffffff"; g.fillText("Z", 0, 0); g.restore();
  }
  g.restore();
};
/** falling leaf */
export const fxLeaf = (p, col) => { p.poly([[300, 380], [420, 470], [300, 620], [180, 470]], col, 14); p.stroke([[300, 400], [300, 600]], 8); };
/** dust cloud puff (k 0..1 growth) */
export const fxDust = (p, k, col = "#e8dcc4") => {
  const g = p.g; g.save(); g.globalAlpha = Math.max(0, 1 - k * k);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, r = 90 + 150 * k; p.ell(300 + Math.cos(a) * r, 520 + Math.sin(a) * r * 0.6, 120 + 60 * k, 100 + 50 * k, col, 12); }
  p.ell(300, 520, 170 + 110 * k, 140 + 80 * k, col, 0);
  g.restore();
};
export const fxDrip = (p) => p.ell(300, 500, 40, 64, "#9fd4ff", 10);
/** vertical speed lines streaking past a falling car (k 0..1 fall progress) */
export const fxSpeed = (p, k) => {
  const g = p.g; g.save(); g.globalAlpha = 0.25 + 0.55 * k; g.strokeStyle = "#ffffff"; g.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 60 + (i % 3) * 14, y0 = 80 + ((i * 137) % 300), len = 180 + k * 320;
    g.lineWidth = 5 + (i % 2) * 4;
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + len); g.stroke();
  }
  g.restore();
};
/** saw sparks: a few bright yellow-orange starbursts (t 0..1 cycles the burst phase) */
export const fxSparks = (p, t) => {
  const g = p.g; g.save();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + t * 2, r = 30 + ((i * 53 + t * 200) % 120);
    const x = 300 + Math.cos(a) * r, y = 500 + Math.sin(a) * r * 0.7;
    g.strokeStyle = i % 2 ? "#ffd23e" : "#ff7a26"; g.lineWidth = 5; g.lineCap = "round";
    g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x + 14, y); g.moveTo(x, y - 14); g.lineTo(x, y + 14); g.stroke();
    p.dot(x, y, 6);
  }
  g.restore();
};
export const fxWood = (p, seed) => { p.poly([[200, 420], [400, 400], [420, 560], [230, 600]], "#5b3d22", 14); p.stroke([[240, 450], [380, 440]], 6, "#3a2614"); p.ell(330, 520, 26, 18, "#4d7a32", 0); };

export const headCenter = (seed = 3) => { const H = headBlob(seed, 118, 0), HH = 2 * H.b; return 975 - 1.38 * HH - 1.08 * HH - H.b; };

/** Emu — big flightless bird on the same 600x1000 design canvas (soles y=975).
 * opts: seed, step (0..1 walk phase), walk, run, peck (0..1 head-down, drinking/pecking),
 * tilt (deg lean), bob (small fraction, like romanFront), facing.
 * At s=1 the bird is ~1.8 m tall: head top ~y=180, soles 975. */
export const emuFront = (p, opts = {}) => {
  const { seed = 5, step = 0, walk = false, run = false, peck = 0, tilt = 0, bob = 0, facing = 0 } = opts;
  const light = rad(-120), thick = thickAngle(light), u = 2.2;
  const cx = 300 + 6 * u * facing, sole = 975;
  const FEATHER = "#6a5238", FEATHER_D = "#4a3826", FEATHER_L = "#8a6a44", NECK = "#8a6a48", LEG = "#9a8a72", BEAK = "#3a2a1e", HEAD = "#8a6a4a";
  const ow = 5 * u;
  const lean = (run ? 42 : 8) + peck * 26;
  const headY = 250 + peck * 520 + bob * 40; // head drops to near the ground when pecking/drinking
  const headX = cx + lean + (run ? 18 : 0);
  const bodyY = 640 + bob * 100;
  p.rot = tilt ? [rad(tilt), cx, bodyY] : null;
  // ---- legs: long, two-toed feet pointing forward ----
  for (const side of [-1, 1]) {
    const ph = step + (side > 0 ? 0.5 : 0);
    const up = walk ? Math.max(0, Math.sin(Math.PI * 2 * ph)) * (run ? 70 : 45) : 0;
    const hx = cx + side * 26 * u, fx = cx + side * 34 * u, fy = sole - 4 * u - up;
    const kx = (hx + fx) / 2 + side * (2 * u + up * 0.1), ky = (bodyY + 90 + fy) / 2 - up * 0.06;
    p.stroke(curve([hx, bodyY + 80], [kx, ky], [fx, fy]), 6.5 * u, LEG);
    for (const ta of [-0.5, 0, 0.5]) // three toes fanning forward
      p.stroke([[fx, fy], [fx + Math.sin(ta) * 26 * u + 16 * u, fy + Math.cos(ta) * 2 * u]], 4 * u, LEG);
  }
  // ---- neck: S-curve band from the body up to the head (drawn before the body so the base is tucked in) ----
  const neckPts = curve([cx - 6 * u, bodyY - 70], [cx - 22 * u, (bodyY + headY) / 2], [headX, headY + 26]);
  p.band(neckPts, NECK, 38 * u, 2 * u, "round");
  // ---- body: big shaggy oval ----
  const B = { a: 150, b: 125, nTop: 2.2, nBot: 2.6, egg: 0.12, asym: 0.04 * facing, rot: 0, noise: 0.02, seed: seed + 7 };
  const bp = blobPts(cx, bodyY, B);
  p.shadedFill(bp, FEATHER, mul(FEATHER, [0.62, 0.6, 0.66]), light, 150);
  p.clip(bp, () => { // shaggy feather strokes inside the body
    for (let i = 0; i < 16; i++) {
      const a = rnd(seed, i) * Math.PI * 2, rr = 0.55 + rnd(seed, i + 40) * 0.4;
      const x = cx + Math.cos(a) * 150 * rr, y = bodyY + Math.sin(a) * 125 * rr;
      p.stroke([[x, y], [x + (rnd(seed, i + 80) - 0.5) * 36 * u, y + 10 * u + rnd(seed, i + 120) * 14 * u]], 2.2 * u, i % 2 ? FEATHER_L : FEATHER_D);
    }
  });
  p.inkRing(bp, ow, thick);
  // ---- tail tuft at the rear ----
  for (let i = 0; i < 3; i++)
    p.ell(cx - 150 + i * 8 * u, bodyY - 40 + i * 22 * u, 34 * u, 16 * u, i % 2 ? FEATHER_D : FEATHER_L, ow * 0.6);
  // ---- wing: darker folded wing on the near side ----
  p.ell(cx + 30 * u, bodyY + 10 * u, 95 * u, 70 * u, FEATHER_D, ow * 0.8);
  p.stroke([[cx - 20 * u, bodyY - 30 * u], [cx + 90 * u, bodyY + 20 * u]], 2 * u, FEATHER_L);
  // ---- head: small, dark-capped, with a flat beak ----
  p.ell(headX, headY, 34 * u, 28 * u, HEAD, ow * 0.9);
  p.ell(headX - 6 * u, headY - 12 * u, 26 * u, 14 * u, FEATHER_D, 0); // dark crown cap
  p.poly([[headX + 22 * u, headY - 4 * u], [headX + 62 * u, headY + 6 * u], [headX + 22 * u, headY + 12 * u]], BEAK, 2 * u); // beak, pointing forward
  p.dot(headX + 8 * u, headY - 8 * u, 5.5 * u); // dot eye
  p.dot(headX + 10 * u, headY - 10 * u, 1.8 * u, "#ffffff"); // eye glint
  p.rot = null;
};
