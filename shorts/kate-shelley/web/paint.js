// Canvas2D painted textures (our own). All deterministic.
import * as THREE from './lib/three.module.js';

export const rng = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const tex = (c, rx = 1, ry = 1) => {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
const speckle = (g, w, h, r, n, cols, rad = [1, 3]) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[(r() * cols.length) | 0]; g.beginPath(); g.ellipse(r() * w, r() * h, rad[0] + r() * rad[1], rad[0] + r() * rad[1] * 0.7, r() * 3, 0, 7); g.fill(); } };

export function planks(seed = 1, rot = 0) {
  const [c, g] = cv(512, 512), r = rng(seed), n = 8, w = 512 / n;
  for (let i = 0; i < n; i++) {
    const L = 52 + r() * 10, H = 30 + r() * 6;
    g.fillStyle = hsl(H, 42, L); g.fillRect(i * w, 0, w, 512);
    for (let k = 0; k < 14; k++) { g.strokeStyle = hsl(H - 4, 40, L - 10 - r() * 8, 0.5); g.lineWidth = 1 + r() * 2; g.beginPath(); const x = i * w + 4 + r() * (w - 8); g.moveTo(x, 0); g.bezierCurveTo(x + r() * 6 - 3, 170, x + r() * 6 - 3, 340, x + r() * 4 - 2, 512); g.stroke(); }
    const cut = r() * 512; g.fillStyle = 'rgba(40,24,14,.9)'; g.fillRect(i * w, cut, w, 4);
    for (const y of [cut - 18, cut + 18]) { g.fillStyle = '#2b2620'; g.beginPath(); g.arc(i * w + w * 0.3, y, 2.6, 0, 7); g.arc(i * w + w * 0.7, y, 2.6, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(30,18,10,.95)'; g.fillRect(i * w, 0, 3, 512);
    if (r() < 0.5) { g.fillStyle = hsl(H, 40, L - 16, .8); g.beginPath(); g.ellipse(i * w + w / 2, r() * 512, 5, 9, 0, 0, 7); g.fill(); }
  }
  return c;
}
export function beam(seed = 2, base = [30, 40, 40]) {
  const [c, g] = cv(256, 512), r = rng(seed);
  g.fillStyle = hsl(base[0], base[1], base[2]); g.fillRect(0, 0, 256, 512);
  for (let k = 0; k < 40; k++) { g.strokeStyle = hsl(base[0] - 3, base[1], base[2] - 8 - r() * 10, .45); g.lineWidth = 1 + r() * 3; g.beginPath(); const x = r() * 256; g.moveTo(x, 0); g.bezierCurveTo(x + 8, 170, x - 8, 340, x + r() * 10 - 5, 512); g.stroke(); }
  return c;
}
/** rotting pile: wet dark lower part, moss, rot holes, pale fungus streaks */
export function rotten(seed = 3) {
  const [c, g] = cv(256, 1024), r = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, '#6b4a2e'); gr.addColorStop(0.45, '#4f3722'); gr.addColorStop(0.8, '#33281c'); gr.addColorStop(1, '#22231a');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 1024);
  for (let k = 0; k < 50; k++) { g.strokeStyle = `rgba(20,12,6,${.3 + r() * .4})`; g.lineWidth = 1 + r() * 3; g.beginPath(); const x = r() * 256; g.moveTo(x, 0); g.bezierCurveTo(x + 10, 300, x - 10, 700, x + r() * 10 - 5, 1024); g.stroke(); }
  // moss bands near the water line and patches
  for (let i = 0; i < 260; i++) { const y = 650 + Math.pow(r(), 0.6) * 374; g.fillStyle = hsl(85 + r() * 25, 45, 26 + r() * 14, .85); g.beginPath(); g.ellipse(r() * 256, y, 4 + r() * 12, 3 + r() * 6, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 70; i++) { g.fillStyle = hsl(95, 40, 30 + r() * 10, .8); g.beginPath(); g.ellipse(r() * 256, r() * 650, 3 + r() * 8, 2 + r() * 5, 0, 0, 7); g.fill(); }
  // rot holes with cracks
  for (let i = 0; i < 9; i++) {
    const x = r() * 256, y = 200 + r() * 760, w = 10 + r() * 26, h = 18 + r() * 50;
    g.fillStyle = '#120c08'; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill();
    g.strokeStyle = '#8a6a48'; g.lineWidth = 3; g.beginPath(); g.ellipse(x - 2, y - 2, w, h, 0, 3.6, 5.6); g.stroke();
    g.strokeStyle = '#120c08'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + 6, y - h - 40 - r() * 60); g.moveTo(x, y + h); g.lineTo(x - 5, y + h + 30 + r() * 50); g.stroke();
  }
  // pale fungus spots
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(226,214,180,${.5 + r() * .4})`; g.beginPath(); g.ellipse(r() * 256, 150 + r() * 700, 2 + r() * 4, 2 + r() * 3, 0, 0, 7); g.fill(); }
  return c;
}
export function stone(seed = 4, hue = 36, sat = 14, lig = 66, bw = 128, bh = 64) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#4a4238'; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 512 / bh; row++) for (let col = -1; col < 512 / bw + 1; col++) {
    const x = col * bw + (row % 2) * bw / 2, y = row * bh, L = lig - 6 + r() * 12;
    g.fillStyle = hsl(hue + r() * 8 - 4, sat, L); g.beginPath(); g.roundRect(x + 3, y + 3, bw - 6, bh - 6, 6); g.fill();
    g.fillStyle = hsl(hue, sat, L + 7, .6); g.fillRect(x + 6, y + 5, bw - 14, 5);
    g.fillStyle = hsl(hue, sat, L - 12, .5); g.fillRect(x + 6, y + bh - 10, bw - 12, 5);
    speckle(g, 0, 0, r, 0, ['#000']);
    for (let k = 0; k < 6; k++) { g.fillStyle = hsl(hue, sat, L - 8 - r() * 8, .6); g.beginPath(); g.ellipse(x + r() * bw, y + r() * bh, 2 + r() * 5, 1 + r() * 3, 0, 0, 7); g.fill(); }
  }
  return c;
}
export function mossy(c0, seed = 5, amt = 1) {
  const [c, g] = cv(c0.width, c0.height), r = rng(seed); g.drawImage(c0, 0, 0);
  for (let i = 0; i < 500 * amt; i++) { const y = c.height * (0.4 + 0.6 * Math.pow(r(), 0.5)); g.fillStyle = hsl(90 + r() * 30, 40, 28 + r() * 16, .85); g.beginPath(); g.ellipse(r() * c.width, y, 4 + r() * 10, 3 + r() * 6, 0, 0, 7); g.fill(); }
  // ivy strands with leaves
  for (let s = 0; s < 8 * amt; s++) {
    let x = r() * c.width, y = c.height;
    for (let k = 0; k < 40; k++) { x += (r() - 0.5) * 18; y -= 8 + r() * 6; g.fillStyle = hsl(100 + r() * 20, 45, 30 + r() * 15); g.beginPath(); g.ellipse(x, y, 7, 5, r() * 3, 0, 7); g.fill(); g.strokeStyle = '#1d2b14'; g.lineWidth = 1.5; g.stroke(); }
  }
  return c;
}
export function grass(seed = 6) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#6fa04a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { g.fillStyle = hsl(85 + r() * 20, 42, 38 + r() * 14, .5); g.beginPath(); g.ellipse(r() * 512, r() * 512, 20 + r() * 50, 12 + r() * 30, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 1400; i++) { const x = r() * 512, y = r() * 512; g.strokeStyle = hsl(80 + r() * 30, 45, 30 + r() * 25, .9); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 4 - 2, y - 5 - r() * 7); g.stroke(); }
  for (let i = 0; i < 30; i++) { g.fillStyle = ['#f3e27a', '#ffffff', '#e8a0c0'][i % 3]; g.beginPath(); g.arc(r() * 512, r() * 512, 2.5, 0, 7); g.fill(); }
  return c;
}
export function dirt(seed = 7) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#a88a62'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 300; i++) { g.fillStyle = hsl(30 + r() * 10, 25, 40 + r() * 25, .6); g.beginPath(); g.ellipse(r() * 512, r() * 512, 3 + r() * 14, 2 + r() * 8, r() * 3, 0, 7); g.fill(); }
  return c;
}
export function plaster(seed = 8, hue = 40) {
  const [c, g] = cv(256, 256), r = rng(seed);
  g.fillStyle = hsl(hue, 40, 86); g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) { g.fillStyle = hsl(hue, 30, 76 + r() * 8, .5); g.beginPath(); g.ellipse(r() * 256, r() * 256, 10 + r() * 30, 6 + r() * 16, 0, 0, 7); g.fill(); }
  g.fillStyle = hsl(hue, 20, 60, .5); g.fillRect(0, 236, 256, 20);
  return c;
}
export function roof(seed = 9) {
  const [c, g] = cv(256, 256), r = rng(seed);
  g.fillStyle = '#7b2e1c'; g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const x = col * 32 + (row % 2) * 16, y = row * 32; g.fillStyle = hsl(12 + r() * 8, 58, 42 + r() * 10);
    g.beginPath(); g.ellipse(x + 16, y + 16, 14, 17, 0, 0, Math.PI); g.lineTo(x + 2, y); g.fill();
    g.fillStyle = 'rgba(255,220,180,.25)'; g.fillRect(x + 6, y + 2, 5, 22);
  }
  return c;
}
export function marble(seed = 10) {
  const [c, g] = cv(256, 512), r = rng(seed);
  g.fillStyle = '#efe7d6'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(160,140,110,.25)'; g.fillRect(i * 32 + 2, 0, 6, 512); }
  for (let k = 0; k < 10; k++) { g.strokeStyle = 'rgba(150,140,130,.35)'; g.lineWidth = 1.5; g.beginPath(); let x = r() * 256, y = 0; g.moveTo(x, y); while (y < 512) { x += r() * 30 - 15; y += 20 + r() * 30; g.lineTo(x, y); } g.stroke(); }
  return c;
}
export function banner() {
  const [c, g] = cv(256, 512);
  g.fillStyle = '#b8282b'; g.fillRect(0, 0, 256, 512);
  g.fillStyle = '#8a1c22'; for (let i = 0; i < 5; i++) g.fillRect(20 + i * 50, 0, 12, 512);
  g.strokeStyle = '#e6b84a'; g.lineWidth = 12; g.strokeRect(14, 14, 228, 484);
  g.fillStyle = '#e6b84a'; g.font = 'bold 66px DejaVu Serif, serif'; g.textAlign = 'center'; g.fillText('SPQR', 128, 300);
  g.lineWidth = 9; g.beginPath(); g.arc(128, 180, 60, 0.4, Math.PI - 0.4, true); g.stroke();
  for (let i = 0; i < 9; i++) { const a = Math.PI + 0.35 + i * 0.3; g.beginPath(); g.ellipse(128 + Math.cos(a) * 60, 180 - Math.sin(a) * 60 * -1, 10, 5, a, 0, 7); g.fill(); }
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 32, 512); g.lineTo(i * 32 + 16, 470); g.lineTo(i * 32 + 32, 512); g.fillStyle = '#000'; g.globalCompositeOperation = 'destination-out'; g.fill(); g.globalCompositeOperation = 'source-over'; }
  return c;
}
/** interior of the helmet, planar-mapped: rusty iron + the carved message */
export function helmetInside(reveal = 1) {
  const [c, g] = cv(1024, 1024), r = rng(77);
  const gr = g.createRadialGradient(512, 512, 40, 512, 512, 520); gr.addColorStop(0, '#6d675e'); gr.addColorStop(0.7, '#575148'); gr.addColorStop(1, '#3a352f');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 220; i++) { g.fillStyle = hsl(22 + r() * 12, 55, 28 + r() * 16, .35 + r() * .4); g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 4 + r() * 26, 3 + r() * 14, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(30,26,22,${.2 + r() * .3})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const x = r() * 1024, y = r() * 1024; g.moveTo(x, y); g.lineTo(x + r() * 60 - 30, y + r() * 60 - 30); g.stroke(); }
  const lines = ['THE BRIDGE', 'IS NOT', 'SAFE'], ys = [400, 530, 670], sz = [104, 112, 150];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, li) => {
    g.font = `bold ${sz[li]}px DejaVu Serif, serif`;
    const w = g.measureText(t).width; let x = 512 - w / 2;
    for (const ch of t) {
      const cw = g.measureText(ch).width, a = (r() - 0.5) * 0.12, dy = (r() - 0.5) * 10;
      g.save(); g.translate(x + cw / 2, ys[li] + dy); g.rotate(a);
      g.fillStyle = '#d6cdbd'; g.fillText(ch, 3, 4);       // lit lower lip of the groove
      g.fillStyle = '#16120f'; g.fillText(ch, 0, 0);       // groove
      g.fillStyle = 'rgba(70,60,50,.9)'; g.fillText(ch, -2, -3);
      g.restore(); x += cw;
    }
  });
  // scratch-out flourish under the words
  g.strokeStyle = '#16120f'; g.lineWidth = 7; g.beginPath(); g.moveTo(330, 765); g.lineTo(700, 760); g.stroke();
  g.strokeStyle = '#cbbfa9'; g.lineWidth = 3; g.beginPath(); g.moveTo(332, 772); g.lineTo(702, 767); g.stroke();
  return c;
}
export function radial(col = '0,0,0', a = 0.55) {
  const [c, g] = cv(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.55, `rgba(${col},${a * 0.6})`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c;
}

/** Krakatoa painters — flat with dark seams, same style as the rest of the kit. */

/** Volcano cone: dark basalt with vertical lava-flow streaks, ash near the top, faint orange glow at the crater rim (canvas top = cone apex). */
export function volcano(seed = 21) {
  const [c, g] = cv(512, 512), r = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#5a504a'); gr.addColorStop(0.25, '#6e5f56'); gr.addColorStop(1, '#7d6c5e');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) {
    const x = r() * 512, w = 4 + r() * 14, dark = r() < 0.6;
    g.fillStyle = dark ? `rgba(60,50,44,${.35 + r() * .4})` : `rgba(150,125,100,${.25 + r() * .3})`;
    // drawn twice (x and x-512) so the streak pattern wraps seamlessly at the texture seam
    for (const xx of [x, x - 512]) {
      g.beginPath(); g.moveTo(xx, 0);
      g.bezierCurveTo(xx + r() * 20 - 10, 170, xx + r() * 20 - 10, 340, xx + r() * 16 - 8, 512);
      g.lineTo(xx + w, 512);
      g.bezierCurveTo(xx + w + r() * 16 - 8, 340, xx + w + r() * 20 - 10, 170, xx + w, 0);
      g.closePath(); g.fill();
    }
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(170,155,140,${.15 + r() * .25})`; g.beginPath(); g.ellipse(r() * 512, r() * 140, 6 + r() * 22, 4 + r() * 10, 0, 0, 7); g.fill(); }
  speckle(g, 512, 512, r, 500, ['#6a5a4c', '#8a7666', '#9a8878'], [1, 3]);
  // (no crater glow: the old orange gradient at the canvas top rendered as a
  // hard orange band across the cone at mid-height in the hook still)
  return c;
}
/** Glowing cracks overlay (transparent background): jagged orange fissures running down the cone. Drawn on a slightly larger cone whose opacity follows the explosion. */
// Freshly exposed rock: the same volcano texture painted a stop lighter,
// so the sliding face reads as new rock against the weathered cone.
/** @param {number} seed */
export function volcanoLight(seed = 21) {
  const [c, g] = cv(512, 512), r = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#8a7a6c'); gr.addColorStop(0.25, '#9a8878'); gr.addColorStop(1, '#a89484');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) {
    const x = r() * 512, w = 4 + r() * 14, dark = r() < 0.6;
    g.fillStyle = dark ? `rgba(90,76,64,${.35 + r() * .4})` : `rgba(180,155,130,${.25 + r() * .3})`;
    for (const xx of [x, x - 512]) {
      g.beginPath(); g.moveTo(xx, 0);
      g.bezierCurveTo(xx + r() * 20 - 10, 170, xx + r() * 20 - 10, 340, xx + r() * 16 - 8, 512);
      g.lineTo(xx + w, 512);
      g.bezierCurveTo(xx + w + r() * 16 - 8, 340, xx + w + r() * 20 - 10, 170, xx + w, 0);
      g.closePath(); g.fill();
    }
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(200,185,170,${.15 + r() * .25})`; g.beginPath(); g.ellipse(r() * 512, r() * 140, 6 + r() * 22, 4 + r() * 10, 0, 0, 7); g.fill(); }
  speckle(g, 512, 512, r, 500, ['#9a8878', '#b8a894', '#c8b8a8'], [1, 3]);
  return c;
}
/** Freshly exposed rock for the sliding north-face slab: mid-grey with a few
 * WIDE dark fissures (jagged cracks, not thin streaks) and pale rock patches,
 * so the slab reads as rock at any repeat — the old volcanoLight painter's
 * 26 thin brown streaks read as wood planks when repeated every 2 m. */
export function slabRock(seed = 21) {
  const [c, g] = cv(512, 512), r = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#7d7a74'); gr.addColorStop(0.5, '#8a8580'); gr.addColorStop(1, '#75706a');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  // a few wide, jagged dark fissures running down the face
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 7; i++) {
    let x = 30 + r() * 452, y = 0;
    g.strokeStyle = `rgba(52,48,44,${.55 + r() * .3})`; g.lineWidth = 6 + r() * 8;
    g.beginPath(); g.moveTo(x, y);
    while (y < 512) { y += 40 + r() * 60; x += (r() - 0.5) * 60; g.lineTo(x, y); }
    g.stroke();
  }
  // pale rock patches and speckle — no thin vertical striping anywhere
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(190,180,168,${.12 + r() * .2})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 10 + r() * 30, 6 + r() * 16, r() * 3, 0, 7); g.fill(); }
  speckle(g, 512, 512, r, 400, ['#6a6560', '#9a9590', '#5a5550'], [1, 3]);
  return c;
}
export function volcanoCracks(seed = 22) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    let x = r() * 512, y = 0;
    g.strokeStyle = i % 3 ? '#ff7a26' : '#ffd23e'; g.lineWidth = 1.5 + r() * 2;
    g.shadowColor = '#ff5a1e'; g.shadowBlur = 12;
    g.beginPath(); g.moveTo(x, y);
    while (y < 512) { y += 30 + r() * 50; x += (r() - 0.5) * 70; g.lineTo(x, y); }
    g.stroke();
  }
  g.shadowBlur = 0;
  return c;
}
/** Globe: blue oceans, rough Earth-like continent blobs, faint lat/long grid, pale polar caps. */
export function globe(seed = 23) {
  const [c, g] = cv(1024, 512), r = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#3a7ab8'); gr.addColorStop(0.5, '#2f6fb0'); gr.addColorStop(1, '#2a5f96');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  const blob = (cx, cy, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, rx, ry, (r() - 0.5) * 0.6, 0, 7); g.fill(); };
  blob(150, 150, 70, 90, '#5d8a3a'); blob(170, 300, 55, 70, '#6a9a44'); blob(240, 210, 28, 21, '#b8a05e'); // Americas
  blob(520, 230, 60, 80, '#7a9a44'); blob(540, 130, 45, 35, '#8aa050'); blob(500, 330, 25, 18, '#b8a05e'); // Africa / Europe
  blob(700, 140, 110, 60, '#6a9a44'); blob(820, 180, 60, 45, '#8aa050'); blob(860, 360, 32, 21, '#b8a05e'); // Asia / Australia
  for (let i = 0; i < 10; i++) { g.fillStyle = ['#5d8a3a', '#8aa050', '#b8a05e'][i % 3]; g.beginPath(); g.ellipse(r() * 1024, 60 + r() * 390, 5 + r() * 14, 4 + r() * 9, 0, 0, 7); g.fill(); }
  // no polar caps: the canvas top/bottom edges pinch to a point at the sphere poles and a white band reads as a white disc from above
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.5;
  for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke(); }
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 128); g.lineTo(1024, i * 128); g.stroke(); }
  return c;
}
/** Clock face with hands at 10:02 (hour just past 10, minute at 2 minutes). */
export function clockFace(seed = 24) {
  const [c, g] = cv(1024, 1024);
  const cx = 512, cy = 512;
  g.fillStyle = '#f6ead0'; g.beginPath(); g.arc(cx, cy, 500, 0, 7); g.fill();
  g.lineWidth = 26; g.strokeStyle = '#2b2620'; g.beginPath(); g.arc(cx, cy, 486, 0, 7); g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, big = i % 5 === 0, r1 = big ? 430 : 455, r2 = 470;
    g.strokeStyle = '#2b2620'; g.lineWidth = big ? 14 : 6;
    g.beginPath(); g.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1); g.lineTo(cx + Math.sin(a) * r2, cy - Math.cos(a) * r2); g.stroke();
  }
  g.fillStyle = '#2b2620'; g.font = 'bold 120px DejaVu Serif, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('12', cx, cy - 350); g.fillText('3', cx + 350, cy); g.fillText('6', cx, cy + 350); g.fillText('9', cx - 350, cy);
  const hand = (deg, len, w, col) => { const a = deg * Math.PI / 180; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len); g.stroke(); };
  hand(301, 260, 34, '#2b2620'); // hour hand, just past 10
  hand(12, 380, 24, '#2b2620');  // minute hand, 2 minutes
  g.fillStyle = '#b8282b'; g.beginPath(); g.arc(cx, cy, 34, 0, 7); g.fill();
  g.fillStyle = '#f6ead0'; g.beginPath(); g.arc(cx, cy, 14, 0, 7); g.fill();
  return c;
}
/** Barometer dial: cream face, tick arc, red storm zone, STORM / FAIR labels. Needle is a separate 3D box. */
export function barometer(seed = 25) {
  const [c, g] = cv(256, 256);
  const cx = 128, cy = 128;
  g.fillStyle = '#f2e8d0'; g.beginPath(); g.arc(cx, cy, 126, 0, 7); g.fill();
  g.lineWidth = 8; g.strokeStyle = '#3a2c1c'; g.beginPath(); g.arc(cx, cy, 120, 0, 7); g.stroke();
  g.strokeStyle = '#b8282b'; g.lineWidth = 12; g.beginPath(); g.arc(cx, cy, 100, Math.PI * 0.75, Math.PI * 1.25); g.stroke();
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * 0.75 + i / 12 * Math.PI * 1.5, big = i % 3 === 0, r1 = big ? 86 : 96, r2 = 108;
    g.strokeStyle = '#2b2620'; g.lineWidth = big ? 6 : 3;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); g.stroke();
  }
  g.fillStyle = '#2b2620'; g.font = 'bold 22px DejaVu Serif, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('STORM', 62, 150); g.fillText('FAIR', 196, 150);
  g.fillStyle = '#2b2620'; g.beginPath(); g.arc(cx, cy, 10, 0, 7); g.fill();
  return c;
}
/** The Radarange cabinet front (512x1024, maps to a 1.0 x 2.2 m plane): a white-metal
 * door with a dark glass window, a plain gauge dial (tick marks + needle, NO numerals
 * — a clock face reads as a grandfather clock), a brass handle and bottom vent slats. */
export function cabFront() {
  const [c, g] = cv(512, 1024);
  // the white-metal door, slightly lighter at the top
  const grad = g.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#ecece6'); grad.addColorStop(1, '#dcdcd2');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 1024);
  // the door outline
  g.lineWidth = 8; g.strokeStyle = '#3a3a3a';
  g.beginPath(); g.roundRect(24, 24, 464, 976, 18); g.stroke();
  // the dark glass window, upper half, with a diagonal shine
  g.fillStyle = '#3a4048'; g.beginPath(); g.roundRect(70, 170, 220, 260, 12); g.fill();
  g.strokeStyle = '#5a626e'; g.lineWidth = 4; g.beginPath(); g.roundRect(70, 170, 220, 260, 12); g.stroke();
  g.strokeStyle = 'rgba(220,230,240,0.5)'; g.lineWidth = 14;
  g.beginPath(); g.moveTo(110, 420); g.lineTo(250, 180); g.stroke();
  // the gauge dial, top right: cream face, brass ring, tick marks, one needle — no numbers
  g.fillStyle = '#f2e8d0'; g.beginPath(); g.arc(390, 300, 78, 0, 7); g.fill();
  g.lineWidth = 10; g.strokeStyle = '#b08a4a'; g.beginPath(); g.arc(390, 300, 78, 0, 7); g.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5, big = i % 5 === 0, r1 = big ? 52 : 60, r2 = 68;
    g.strokeStyle = '#2b2620'; g.lineWidth = big ? 5 : 3;
    g.beginPath(); g.moveTo(390 + Math.cos(a) * r1, 300 + Math.sin(a) * r1); g.lineTo(390 + Math.cos(a) * r2, 300 + Math.sin(a) * r2); g.stroke();
  }
  g.strokeStyle = '#b8282b'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(390, 300); g.lineTo(390 + Math.cos(-0.6) * 56, 300 + Math.sin(-0.6) * 56); g.stroke();
  g.fillStyle = '#2b2620'; g.beginPath(); g.arc(390, 300, 8, 0, 7); g.fill();
  // the brass door handle, right side below the dial
  g.fillStyle = '#b08a4a'; g.beginPath(); g.roundRect(418, 500, 26, 240, 10); g.fill();
  g.strokeStyle = '#7a5a28'; g.lineWidth = 3; g.beginPath(); g.roundRect(418, 500, 26, 240, 10); g.stroke();
  // vent slats across the bottom
  g.fillStyle = '#3a3a3a';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.roundRect(90, 830 + i * 46, 332, 22, 8); g.fill(); }
  return c;
}
/** The Radarange SILHOUETTE front (512x1024, maps to a 1.2 x 2.5 m plane on the office
 * wall): the same cabinet read as a dark shape on the wall — dark grey-brown field
 * (clearly lighter than near-black), a door seam down the middle, a plain gauge dial
 * (tick marks + needle, NO numerals), a handle and bottom vent slats, so the giant
 * silhouette behind Spencer reads as a tall cabinet, not a black void slab. */
export function cabSilhouette() {
  const [c, g] = cv(512, 1024);
  // the dark grey-brown door, slightly lighter at the top
  const grad = g.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#6e6458'); grad.addColorStop(1, '#5c5347');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 1024);
  // the door outline
  g.lineWidth = 8; g.strokeStyle = '#3a352c';
  g.beginPath(); g.roundRect(24, 24, 464, 976, 18); g.stroke();
  // the recessed door panel, a touch darker than the field
  g.fillStyle = '#5a5146'; g.beginPath(); g.roundRect(48, 48, 416, 928, 12); g.fill();
  g.lineWidth = 4; g.strokeStyle = '#3a352c'; g.beginPath(); g.roundRect(48, 48, 416, 928, 12); g.stroke();
  // the centre door seam
  g.lineWidth = 5; g.strokeStyle = '#3a352c';
  g.beginPath(); g.moveTo(256, 48); g.lineTo(256, 976); g.stroke();
  // the gauge dial, top centre: pale face, dark ring, tick marks, one needle — no numbers
  g.fillStyle = '#8a8072'; g.beginPath(); g.arc(256, 300, 78, 0, 7); g.fill();
  g.lineWidth = 10; g.strokeStyle = '#3a352c'; g.beginPath(); g.arc(256, 300, 78, 0, 7); g.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5, big = i % 5 === 0, r1 = big ? 52 : 60, r2 = 68;
    g.strokeStyle = '#2b2620'; g.lineWidth = big ? 5 : 3;
    g.beginPath(); g.moveTo(256 + Math.cos(a) * r1, 300 + Math.sin(a) * r1); g.lineTo(256 + Math.cos(a) * r2, 300 + Math.sin(a) * r2); g.stroke();
  }
  g.strokeStyle = '#b8282b'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(256, 300); g.lineTo(256 + Math.cos(-0.6) * 56, 300 + Math.sin(-0.6) * 56); g.stroke();
  g.fillStyle = '#2b2620'; g.beginPath(); g.arc(256, 300, 8, 0, 7); g.fill();
  // the door handle, right side below the dial
  g.fillStyle = '#8a7a52'; g.beginPath(); g.roundRect(418, 500, 26, 240, 10); g.fill();
  g.strokeStyle = '#5a4a28'; g.lineWidth = 3; g.beginPath(); g.roundRect(418, 500, 26, 240, 10); g.stroke();
  // vent slats across the bottom
  g.fillStyle = '#3a352c';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.roundRect(90, 830 + i * 46, 332, 22, 8); g.fill(); }
  return c;
}
/** A banknote face (512x320, maps to a 0.48 x 0.28 m plane on top of the bill stack):
 * green field, dark border, a "$" in a pale oval — so the top of the stack reads as a
 * banknote, not a flat green slab. */
export function billFace() {
  const [c, g] = cv(512, 320);
  g.fillStyle = '#7aa85a'; g.fillRect(0, 0, 512, 320);
  g.lineWidth = 10; g.strokeStyle = '#3a6a2a'; g.strokeRect(14, 14, 484, 292);
  g.lineWidth = 4; g.strokeStyle = '#4a7a3a'; g.strokeRect(34, 34, 444, 252);
  g.fillStyle = '#8ac06a'; g.beginPath(); g.ellipse(256, 160, 110, 88, 0, 0, 7); g.fill();
  g.lineWidth = 5; g.strokeStyle = '#3a6a2a'; g.beginPath(); g.ellipse(256, 160, 110, 88, 0, 0, 7); g.stroke();
  g.fillStyle = '#2a4a1a'; g.font = 'bold 120px DejaVu Serif, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('$', 256, 168);
  g.fillStyle = '#4a7a3a';
  for (const [cx, cy] of [[64, 64], [448, 64], [64, 256], [448, 256]]) { g.beginPath(); g.arc(cx, cy, 14, 0, 7); g.fill(); }
  return c;
}
/** Pale beach sand with speckles and shell flecks. */
export function sand(seed = 26) {
  const [c, g] = cv(256, 256), r = rng(seed);
  g.fillStyle = '#d9c08a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = `hsla(38,${30 + r() * 20}%,${55 + r() * 25}%,.7)`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 2, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(255,250,230,.8)'; g.beginPath(); g.ellipse(r() * 256, r() * 256, 3 + r() * 4, 2 + r() * 3, r() * 3, 0, 7); g.fill(); }
  return c;
}
/** Stylised ocean wave crest on a transparent background, for billboards on the tracking strip. */
export function wave(seed = 27) {
  const [c, g] = cv(512, 256), r = rng(seed);
  g.fillStyle = '#2f6fb0';
  g.beginPath(); g.moveTo(0, 256); g.lineTo(0, 150);
  g.bezierCurveTo(120, 90, 220, 200, 320, 120); g.bezierCurveTo(400, 60, 460, 110, 512, 90);
  g.lineTo(512, 256); g.closePath(); g.fill();
  g.fillStyle = '#f4fbff';
  g.beginPath(); g.moveTo(0, 150);
  g.bezierCurveTo(120, 90, 220, 200, 320, 120); g.bezierCurveTo(400, 60, 460, 110, 512, 90);
  g.lineTo(512, 130); g.bezierCurveTo(430, 150, 380, 110, 300, 160); g.bezierCurveTo(200, 230, 110, 130, 0, 190);
  g.closePath(); g.fill();
  for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(244,251,255,.9)'; g.beginPath(); g.ellipse(20 + r() * 470, 120 + r() * 110, 3 + r() * 7, 2 + r() * 4, 0, 0, 7); g.fill(); }
  return c;
}

/** Year Without a Summer painters — flat with dark seams, same style. */

/** Snow-covered ground: pale blue-white with faint sparkle and soft drifts. */
export function snowGround(seed = 31) {
  const [c, g] = cv(256, 256), r = rng(seed);
  g.fillStyle = '#e8eef7'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(190,205,230,${.25 + r() * .3})`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 12 + r() * 30, 6 + r() * 12, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${.5 + r() * .5})`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2, 0, 0, 7); g.fill(); }
  return c;
}
/** Corn field ground: deep green with darker stalk rows running one way. */
export function cornGround(seed = 32) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#4a7a2e'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    g.fillStyle = y % 64 ? '#3d6a26' : '#557f35'; g.fillRect(0, y, 512, 16);
    for (let x = 0; x < 512; x += 14) { g.fillStyle = `rgba(30,60,20,${.3 + r() * .3})`; g.fillRect(x + r() * 6, y + 2, 3, 12); }
  }
  speckle(g, 512, 512, r, 200, ['#2e5220', '#6a9a44'], [1, 2]);
  return c;
}
/** Fireplace flame: orange-yellow glow on transparent, for a billboard in the firebox. */
export function fireGlow(seed = 33) {
  const [c, g] = cv(256, 256), r = rng(seed);
  const gr = g.createRadialGradient(128, 190, 10, 128, 170, 150);
  gr.addColorStop(0, 'rgba(255,210,90,.95)'); gr.addColorStop(0.45, 'rgba(255,130,40,.85)'); gr.addColorStop(0.8, 'rgba(200,60,20,.45)'); gr.addColorStop(1, 'rgba(200,60,20,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(128, 20);
  g.bezierCurveTo(170, 90, 200, 130, 190, 200); g.bezierCurveTo(160, 240, 90, 240, 66, 200);
  g.bezierCurveTo(56, 130, 90, 90, 128, 20); g.fill();
  for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(255,230,150,${.5 + r() * .5})`; g.beginPath(); g.ellipse(90 + r() * 76, 120 + r() * 90, 3 + r() * 5, 6 + r() * 10, 0, 0, 7); g.fill(); }
  return c;
}
/** Flame TONGUES (Hindenburg fix round, Dec 2026): tall, pointed, flickering
 * flame tongues in orange/yellow with a darker smoke base — NO white dots
 * inside, NO smooth egg outline. The old fireGlow teardrop read as glowing
 * orange egg-blobs with white dots at close range. Canvas 256x384 (tall);
 * the tongue fills the height, the plane is scaled taller than wide. */
export function flameTongue(seed = 33) {
  const [c, g] = cv(256, 384), r = rng(seed);
  // darker smoke base: soft, low, fading up — the fire sits on scorched fabric
  const sg = g.createRadialGradient(128, 352, 4, 128, 352, 95);
  sg.addColorStop(0, 'rgba(46,28,18,.9)'); sg.addColorStop(0.6, 'rgba(46,28,18,.45)'); sg.addColorStop(1, 'rgba(46,28,18,0)');
  g.fillStyle = sg; g.fillRect(0, 255, 256, 129);
  // outer tongue: tall, pointed, slightly S-curved, wavy edge
  const grad = g.createLinearGradient(0, 380, 0, 16);
  grad.addColorStop(0, '#b82e0e'); grad.addColorStop(0.35, '#ef6a16'); grad.addColorStop(0.7, '#ff9a28'); grad.addColorStop(1, '#ffc838');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(128, 10); // the pointed tip, flicked to one side
  g.bezierCurveTo(148, 70, 196, 118, 201, 208);
  g.bezierCurveTo(204, 288, 182, 348, 128, 372);
  g.bezierCurveTo(74, 348, 52, 288, 55, 208);
  g.bezierCurveTo(60, 118, 108, 70, 128, 10);
  g.fill();
  // a second, smaller lobe offset to the side so the edge flickers, not smooth
  g.fillStyle = 'rgba(255,120,30,.85)';
  g.beginPath();
  g.moveTo(152, 58);
  g.bezierCurveTo(178, 128, 186, 198, 170, 278);
  g.bezierCurveTo(162, 318, 142, 348, 128, 360);
  g.bezierCurveTo(140, 298, 138, 198, 132, 128);
  g.closePath(); g.fill();
  // inner tongue: bright yellow, pointed
  const ig = g.createLinearGradient(0, 380, 0, 90);
  ig.addColorStop(0, '#ffe98a'); ig.addColorStop(0.6, '#ffb830'); ig.addColorStop(1, '#ff8a20');
  g.fillStyle = ig;
  g.beginPath();
  g.moveTo(128, 92);
  g.bezierCurveTo(146, 150, 162, 200, 158, 270);
  g.bezierCurveTo(152, 320, 138, 350, 128, 358);
  g.bezierCurveTo(118, 350, 104, 320, 98, 270);
  g.bezierCurveTo(94, 200, 110, 150, 128, 92);
  g.fill();
  // core: pale yellow at the base (a smooth core, never white dots)
  g.fillStyle = 'rgba(255,244,180,.95)';
  g.beginPath();
  g.moveTo(128, 250);
  g.bezierCurveTo(142, 290, 144, 320, 128, 344);
  g.bezierCurveTo(112, 320, 114, 290, 128, 250);
  g.fill();
  // embers: a few TINY dots at the base only
  for (let i = 0; i < 4; i++) {
    g.fillStyle = `rgba(255,${140 + r() * 60 | 0},40,.9)`;
    g.beginPath(); g.arc(100 + r() * 56, 350 + r() * 22, 1.5 + r() * 1.5, 0, 7); g.fill();
  }
  return c;
}
/** Storm sky (Hindenburg fix round): dark navy storm clouds with lighter
 * bellies and two pale lightning bolts — reads as a storm behind glass,
 * where the old dark-on-dark ashCloud smudges vanished. */
export function stormSky(seed = 37) {
  const [c, g] = cv(512, 256), r = rng(seed);
  g.fillStyle = '#141a2e'; g.fillRect(0, 0, 512, 256);
  // layered cloud bellies: dark blue-grey puffs with pale undersides
  for (let i = 0; i < 26; i++) {
    const x = 20 + r() * 472, y = 30 + r() * 180, rad = 26 + r() * 48;
    const gr = g.createRadialGradient(x, y, 2, x, y, rad);
    const shade = 38 + r() * 30 | 0;
    gr.addColorStop(0, `rgba(${shade + 26},${shade + 28},${shade + 48},.95)`);
    gr.addColorStop(0.7, `rgba(${shade},${shade + 2},${shade + 18},.85)`);
    gr.addColorStop(1, 'rgba(20,24,46,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  // pale cloud rims catching light
  for (let i = 0; i < 12; i++) {
    const x = 30 + r() * 452, y = 20 + r() * 60, rad = 14 + r() * 26;
    const gr = g.createRadialGradient(x, y, 2, x, y, rad);
    gr.addColorStop(0, 'rgba(150,165,200,.8)'); gr.addColorStop(1, 'rgba(150,165,200,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  // two jagged lightning bolts, pale yellow-white
  const bolt = (x0, y0) => {
    g.strokeStyle = 'rgba(255,240,170,.95)'; g.lineWidth = 5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x0, y0);
    let x = x0, y = y0;
    for (let i = 0; i < 6; i++) { x += (r() - 0.5) * 44; y += 22 + r() * 18; g.lineTo(x, y); }
    g.stroke();
    g.strokeStyle = 'rgba(255,255,230,.7)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x0, y0);
    x = x0; y = y0;
    for (let i = 0; i < 6; i++) { x += (r() - 0.5) * 44; y += 22 + r() * 18; g.lineTo(x, y); }
    g.stroke();
  };
  bolt(120 + r() * 60, 10); bolt(330 + r() * 60, 0);
  return c;
}
/** Airship shadow (Hindenburg fix round): a long dark airship-shaped shadow —
 * elongated oval body with tail fins — drawn DIAGONALLY on transparent so the
 * plane itself can stay axis-aligned. The old 46x7 rectangle read as a dark
 * slab, not an airship. */
export function airshipShadow(seed = 38) {
  // ROUND 2 (s04): canvas 1024x352 to match the 26x9 plane (2.9:1); the oval
  // is drawn straight now — the plane's rotation.z (-1.15) sets the diagonal,
  // so the fins land at the far (north-west) end and the nose at the near end
  const [c, g] = cv(1024, 352), r = rng(seed);
  g.fillStyle = 'rgba(18,16,26,.92)';
  // the hull: a long pointed oval
  g.beginPath();
  g.moveTo(30, 176);
  g.bezierCurveTo(120, 107, 400, 85, 760, 104);
  g.bezierCurveTo(920, 115, 990, 148, 994, 176);
  g.bezierCurveTo(990, 203, 920, 236, 760, 247);
  g.bezierCurveTo(400, 267, 120, 245, 30, 176);
  g.fill();
  // the tail fins: a cross at the left (tail) end
  // ROUND 4: the fins were ~35 px past the oval — invisible at street scale,
  // so the shadow read as a plain band. Now ~140 px past the oval (3 m on a
  // 22 m shadow) so the airship shape reads from the crowd's viewpoint
  g.beginPath(); g.moveTo(40, 176); g.lineTo(240, 40); g.lineTo(300, 137); g.lineTo(150, 176); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(40, 176); g.lineTo(240, 312); g.lineTo(300, 214); g.lineTo(150, 176); g.closePath(); g.fill();
  // the control car bump under the nose end
  g.beginPath(); g.ellipse(880, 231, 46, 19, 0, 0, 7); g.fill();
  return c;
}
/** Pale smoke (Hindenburg fix round): light grey-white puffs on transparent,
 * for thin smoke catching the light at night — the dark ashCloud vanished
 * against the night field in the skeleton shot. */
export function paleSmoke(seed = 39) {
  const [c, g] = cv(512, 256), r = rng(seed);
  // FIX (Halifax fix round): one fixed neutral grey, no per-puff hue
  // jitter, and every puff kept a full radius inside the canvas so the
  // alpha fades to 0 before the edge — the old version's warm/cool jitter
  // plus edge-clipped puffs read as a rainbow pastel smear.
  for (let i = 0; i < 34; i++) {
    const rad = 24 + r() * 52;
    const x = rad + 8 + r() * (512 - 2 * rad - 16), y = rad + 8 + r() * (256 - 2 * rad - 16);
    const gr = g.createRadialGradient(x, y, 2, x, y, rad);
    gr.addColorStop(0, 'rgba(204,204,204,.85)');
    gr.addColorStop(1, 'rgba(204,204,204,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  return c;
}
/** Rug pattern (Hindenburg fix round): deep red with a cream border and
 * diamond motifs, for the lounge foreground rug. */
export function rugPattern(seed = 40) {
  const [c, g] = cv(512, 256), r = rng(seed);
  g.fillStyle = '#7a2020'; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#e8d8a8'; g.lineWidth = 10; g.strokeRect(14, 14, 484, 228);
  g.strokeStyle = 'rgba(232,216,168,.7)'; g.lineWidth = 4; g.strokeRect(34, 34, 444, 188);
  g.fillStyle = '#e8d8a8';
  for (let i = 0; i < 5; i++) {
    const x = 86 + i * 85, y = 128;
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-18, -18, 36, 36); g.restore();
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#7a2020'; g.fillRect(-9, -9, 18, 18); g.fillStyle = '#e8d8a8'; g.restore();
  }
  return c;
}
/** Book cover: dark leather with a gold border frame and a blank centre (no title — the cover is blank by design). */
export function bookCover(seed = 34) {
  const [c, g] = cv(512, 384), r = rng(seed);
  g.fillStyle = '#3a2a1e'; g.fillRect(0, 0, 512, 384);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(20,12,8,${.15 + r() * .3})`; g.fillRect(r() * 512, r() * 384, 2 + r() * 4, 2 + r() * 3); }
  g.strokeStyle = '#c9a227'; g.lineWidth = 6; g.strokeRect(26, 26, 460, 332);
  g.strokeStyle = 'rgba(201,162,39,.6)'; g.lineWidth = 2; g.strokeRect(40, 40, 432, 304);
  g.fillStyle = '#2a1e14'; g.fillRect(246, 0, 20, 384); // spine
  return c;
}
/** Rain streaks: pale diagonal streaks on transparent, for a scrolling rain plane. */
export function rainStreaks(seed = 35) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.strokeStyle = 'rgba(210,225,245,.55)'; g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = r() * 512, y = r() * 512, len = 24 + r() * 30;
    g.lineWidth = 1.5 + r() * 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - len * 0.18, y + len); g.stroke();
  }
  return c;
}
/** Ash cloud: dense dark grey puffs on transparent, for the spreading ash sky. */
export function ashCloud(seed = 36) {
  const [c, g] = cv(512, 256), r = rng(seed);
  // FIX (Halifax fix round): one fixed neutral grey, puffs kept inside
  // the canvas edge — see paleSmoke.
  for (let i = 0; i < 42; i++) {
    const rad = 24 + r() * 52;
    const x = rad + 8 + r() * (512 - 2 * rad - 16), y = rad + 8 + r() * (256 - 2 * rad - 16);
    const gr = g.createRadialGradient(x, y, 2, x, y, rad);
    gr.addColorStop(0, 'rgba(56,56,56,1)');
    gr.addColorStop(1, 'rgba(56,56,56,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  return c;
}
/** Creature-shaped ash: a dark silhouette of a tall head and broad shoulders on transparent — the closing shot's ash cloud. */
export function creatureAsh(seed = 37) {
  const [c, g] = cv(512, 512), r = rng(seed);
  // Frankenstein's creature as a DARK silhouette: flat-top head, neck bolts, broad SQUARE shoulders.
  // (was a rounded dome head with no bolts and 40 ragged ash puffs around the whole outline — it read as a
  //  vague grey smudge, not a monster. The puffs are gone from the head/shoulders; a few remain at the bottom
  //  edge only, where the figure dissolves into ash.)
  g.fillStyle = 'rgba(28,24,22,.96)';
  g.beginPath();
  // head: FLAT TOP (a rectangle with slightly rounded corners), flat brow — the monster's signature
  g.moveTo(206, 56); g.lineTo(306, 56); g.lineTo(312, 120); g.lineTo(306, 190);
  // neck
  g.lineTo(282, 196); g.lineTo(282, 232);
  // shoulders: broad, SQUARE, sloping only slightly — the monster's massive frame
  g.lineTo(452, 262); g.lineTo(462, 360); g.lineTo(446, 470); g.lineTo(66, 470);
  g.lineTo(50, 360); g.lineTo(60, 262); g.lineTo(230, 232); g.lineTo(230, 196);
  g.lineTo(206, 190); g.lineTo(200, 120); g.closePath(); g.fill();
  // neck bolts: two short horizontal bars sticking out of the neck (the other signature)
  g.fillRect(196, 208, 34, 14);
  g.fillRect(282, 208, 34, 14);
  // ash dissolving at the bottom edge only (a few dark puffs where the figure meets the smoke)
  for (let i = 0; i < 14; i++) {
    g.fillStyle = `rgba(40,36,34,${.5 + r() * .4})`;
    g.beginPath(); g.arc(90 + r() * 330, 450 + r() * 40, 8 + r() * 16, 0, 7); g.fill();
  }
  return c;
}
/** Dream bubble: a thick white ring with a faint fill and a small tail, on transparent. */
export function dreamBubble(seed = 38) {
  const [c, g] = cv(512, 512);
  g.fillStyle = 'rgba(245,245,240,.07)';
  g.beginPath(); g.ellipse(256, 230, 210, 180, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(245,245,240,.95)'; g.lineWidth = 16;
  g.beginPath(); g.ellipse(256, 230, 210, 180, 0, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(245,245,240,.85)'; g.lineWidth = 12;
  g.beginPath(); g.arc(150, 430, 26, 0, 7); g.stroke();
  g.beginPath(); g.arc(110, 470, 14, 0, 7); g.stroke();
  return c;
}
/** Snowflakes: white dots of varying size on transparent, for falling-snow billboards. */
export function snowflakes(seed = 39) {
  const [c, g] = cv(512, 512), r = rng(seed);
  for (let i = 0; i < 70; i++) {
    const x = r() * 512, y = r() * 512, rad = 2 + r() * 6;
    g.fillStyle = `rgba(255,255,255,${.6 + r() * .4})`;
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    if (rad > 5) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - rad, y); g.lineTo(x + rad, y); g.moveTo(x, y - rad); g.lineTo(x, y + rad); g.stroke(); }
  }
  return c;
}

/** London Beer Flood painters — flat with dark seams, same style as the rest of the kit. */

/** Red-brown London brick: running bond, dark mortar, soot variation. */
export function brickWall(seed = 41) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#3a2a22'; g.fillRect(0, 0, 512, 512);
  const bw = 64, bh = 32;
  for (let row = 0; row < 512 / bh; row++) for (let col = -1; col < 512 / bw + 1; col++) {
    const x = col * bw + (row % 2) * bw / 2, y = row * bh, L = 32 + r() * 12;
    g.fillStyle = hsl(12 + r() * 10, 42, L); g.beginPath(); g.roundRect(x + 3, y + 3, bw - 6, bh - 6, 4); g.fill();
    g.fillStyle = hsl(12, 40, L + 8, .5); g.fillRect(x + 6, y + 5, bw - 14, 4);
    g.fillStyle = hsl(12, 40, L - 10, .5); g.fillRect(x + 6, y + bh - 9, bw - 12, 4);
    if (r() < 0.25) { g.fillStyle = 'rgba(20,16,12,.6)'; g.beginPath(); g.ellipse(x + r() * bw, y + r() * bh, 6 + r() * 12, 4 + r() * 8, 0, 0, 7); g.fill(); }
  }
  return c;
}
/** Cobblestone street: grey rounded stones with dark gaps, worn lighter in the middle. */
export function cobbles(seed = 42) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#3a3630'; g.fillRect(0, 0, 512, 512);
  const s = 42;
  for (let row = 0; row < 512 / s + 1; row++) for (let col = 0; col < 512 / s + 1; col++) {
    const x = col * s + (row % 2) * s / 2, y = row * s, L = 42 + r() * 16;
    g.fillStyle = hsl(40 + r() * 20, 8, L);
    g.beginPath(); g.ellipse(x + s / 2, y + s / 2, s / 2 - 3, s / 2 - 4, (r() - 0.5) * 0.4, 0, 7); g.fill();
    g.fillStyle = `rgba(255,250,240,${.08 + r() * .12})`;
    g.beginPath(); g.ellipse(x + s / 2 - 4, y + s / 2 - 6, s / 4, s / 6, 0, 0, 7); g.fill();
  }
  return c;
}
/** Porter beer: deep brown liquid with lighter swirls and foam flecks — for flood planes and wave bodies. */
export function beerWave(seed = 43) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#4a2a12'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(${120 + r() * 60 | 0},${70 + r() * 30 | 0},${25 + r() * 15 | 0},${.25 + r() * .3})`;
    g.lineWidth = 3 + r() * 8; g.beginPath();
    const x = r() * 512, y = r() * 512;
    g.moveTo(x, y); g.bezierCurveTo(x + 40 + r() * 60, y + (r() - 0.5) * 40, x + 100 + r() * 60, y + (r() - 0.5) * 40, x + 180 + r() * 60, y + (r() - 0.5) * 60); g.stroke();
  }
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(232,220,192,${.3 + r() * .5})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 2 + r() * 6, 1 + r() * 4, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(20,10,4,${.3 + r() * .3})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 12, 3 + r() * 8, 0, 0, 7); g.fill(); }
  return c;
}
/** Beer foam: creamy blobs on transparent, for wave crests and flood edges. */
export function beerFoam(seed = 44) {
  const [c, g] = cv(512, 128), r = rng(seed);
  for (let i = 0; i < 36; i++) {
    const x = 20 + r() * 472, y = 30 + r() * 68, rad = 12 + r() * 26;
    const gr = g.createRadialGradient(x, y, 2, x, y, rad);
    gr.addColorStop(0, 'rgba(240,230,205,1)'); gr.addColorStop(1, 'rgba(240,230,205,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  return c;
}
/** Open ledger page: cream paper, ruled lines, a column of figures — for the office counter. */
export function ledgerPage(seed = 45) {
  const [c, g] = cv(512, 384), r = rng(seed);
  g.fillStyle = '#f2ead8'; g.fillRect(0, 0, 512, 384);
  g.fillStyle = '#e8dfc8'; g.fillRect(256, 0, 4, 384); // centre fold
  g.strokeStyle = 'rgba(60,50,40,.55)'; g.lineWidth = 2;
  for (let y = 60; y < 384; y += 34) { g.beginPath(); g.moveTo(24, y); g.lineTo(488, y); g.stroke(); }
  g.strokeStyle = 'rgba(60,50,40,.35)';
  for (const x of [180, 330]) { g.beginPath(); g.moveTo(x, 24); g.lineTo(x, 360); g.stroke(); }
  // handwritten figures: short dark strokes in the columns
  g.strokeStyle = 'rgba(30,25,20,.8)'; g.lineWidth = 3; g.lineCap = 'round';
  for (let row = 0; row < 9; row++) for (const x of [60, 200, 350]) {
    const y = 48 + row * 34;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14 + r() * 30, y + (r() - 0.5) * 6); g.stroke();
  }
  return c;
}

/** The Woman Who Fell Seventy-Five Stories painters — flat with dark seams, same style. */

/** Empire State Building limestone: pale stone with a regular grid of dark windows. */
export function towerFace(seed = 51) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#c8bfa8'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 200; i++) { g.fillStyle = `hsla(40,${12 + r() * 10}%,${68 + r() * 12}%,.5)`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 6 + r() * 20, 4 + r() * 10, 0, 0, 7); g.fill(); }
  // window grid: dark inset panes with a pale sill line under each row
  const cols = 8, rows = 10, cw = 512 / cols, ch = 512 / rows;
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const x = col * cw + 10, y = row * ch + 8, w = cw - 20, h = ch - 18;
    g.fillStyle = '#2b2620'; g.fillRect(x, y, w, h);
    g.fillStyle = r() < 0.18 ? 'rgba(232,200,120,.85)' : 'rgba(120,140,160,.5)'; // a few lit windows
    g.fillRect(x + 3, y + 3, w - 6, h - 6);
    g.fillStyle = 'rgba(240,235,220,.7)'; g.fillRect(x - 2, y + h + 2, w + 4, 3);
  }
  // vertical limestone ribs between window columns
  g.fillStyle = 'rgba(90,80,60,.35)';
  for (let col = 0; col <= cols; col++) g.fillRect(col * cw - 2, 0, 4, 512);
  return c;
}
/** Numbered floor strip for the falling shaft: tall canvas, floor numbers every 5 floors
 *  (75, 70, 65 ... 5) with a tick line at each floor. Scrolled by texture offset. */
export function floorStrip(seed = 52) {
  const [c, g] = cv(256, 2048), r = rng(seed);
  g.fillStyle = '#3a3f46'; g.fillRect(0, 0, 256, 2048);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(20,22,26,${.2 + r() * .3})`; g.fillRect(r() * 256, r() * 2048, 4 + r() * 10, 3 + r() * 8); }
  // guide rails down both edges
  g.fillStyle = '#5a5f66'; g.fillRect(0, 0, 14, 2048); g.fillRect(242, 0, 14, 2048);
  g.fillStyle = '#2a2d32'; g.fillRect(4, 0, 3, 2048); g.fillRect(249, 0, 3, 2048);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let k = 0; k < 15; k++) {
    const y = 68 + k * 128, floor = 75 - k * 5;
    g.fillStyle = '#d8dce4'; g.font = 'bold 64px DejaVu Sans, sans-serif';
    g.fillText(String(floor), 128, y);
    g.fillStyle = '#8a9098'; g.fillRect(20, y + 44, 216, 4); // tick line under each number
    g.fillStyle = '#6a7078'; g.font = 'bold 20px DejaVu Sans, sans-serif';
    g.fillText('FLOOR', 128, y + 78);
  }
  return c;
}
/** Shaft wall: dark riveted steel panels with vertical rails. */
export function shaftWall(seed = 53) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#3d4148'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(18,20,24,${.25 + r() * .35})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 14, 3 + r() * 8, 0, 0, 7); g.fill(); }
  // panel seams every 128 px
  g.fillStyle = 'rgba(16,18,22,.9)';
  for (let x = 0; x < 512; x += 128) g.fillRect(x, 0, 5, 512);
  for (let y = 0; y < 512; y += 128) g.fillRect(0, y, 512, 5);
  // rivets along the seams
  g.fillStyle = '#565b63';
  for (let x = 0; x < 512; x += 128) for (let y = 16; y < 512; y += 32) { g.beginPath(); g.arc(x + 10, y, 4, 0, 7); g.fill(); }
  // oil streaks running down
  for (let i = 0; i < 14; i++) {
    const x = r() * 512, y = r() * 300, len = 60 + r() * 160;
    g.fillStyle = `rgba(12,12,16,${.3 + r() * .3})`; g.fillRect(x, y, 5 + r() * 6, len);
  }
  return c;
}
/** Jagged crash hole: a torn black opening with scorched edges and bent steel, on transparent. */
export function crashHole(seed = 54) {
  const [c, g] = cv(512, 512), r = rng(seed);
  // scorched halo around the hole
  const gr = g.createRadialGradient(256, 256, 60, 256, 256, 250);
  gr.addColorStop(0, 'rgba(20,14,10,.95)'); gr.addColorStop(0.6, 'rgba(40,28,18,.7)'); gr.addColorStop(1, 'rgba(40,28,18,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill();
  // the hole itself: jagged black polygon
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, rad = 120 + r() * 70;
    pts.push([256 + Math.cos(a) * rad, 256 + Math.sin(a) * rad * 0.85]);
  }
  g.fillStyle = '#0a0806'; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
  g.closePath(); g.fill();
  // torn steel teeth around the rim
  g.strokeStyle = '#6a5a44'; g.lineWidth = 7; g.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, rad = 130 + r() * 60;
    const x0 = 256 + Math.cos(a) * rad, y0 = 256 + Math.sin(a) * rad * 0.85;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * 34, y0 + Math.sin(a) * 30); g.stroke();
  }
  // bent window frames caught in the hole
  g.strokeStyle = '#3a3f46'; g.lineWidth = 9;
  g.strokeRect(200, 210, 110, 90);
  g.beginPath(); g.moveTo(200, 255); g.lineTo(310, 255); g.moveTo(255, 210); g.lineTo(255, 300); g.stroke();
  return c;
}
/** Titanic hull side: black steel, white sheer line at the top, two rows of round
 *  portholes (most lit warm, a few dark), rivet seams. Tiles along the hull. */
export function shipSide(seed = 61) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#14161a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(40,44,52,${.25 + r() * .35})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 14, 3 + r() * 8, 0, 0, 7); g.fill(); }
  // plate seams
  g.fillStyle = 'rgba(8,10,12,.9)';
  for (let x = 0; x < 512; x += 128) g.fillRect(x, 0, 4, 512);
  for (let y = 0; y < 512; y += 128) g.fillRect(0, y, 512, 4);
  // white sheer line near the top of the hull
  g.fillStyle = '#e8e4d8'; g.fillRect(0, 26, 512, 14);
  g.fillStyle = 'rgba(20,22,26,.6)'; g.fillRect(0, 40, 512, 3);
  // two rows of portholes: dark rims, warm lit glass (a few dark)
  for (const rowY of [150, 330]) {
    for (let col = 0; col < 4; col++) {
      const x = 64 + col * 128, y = rowY;
      g.fillStyle = '#0c0e10'; g.beginPath(); g.arc(x, y, 30, 0, 7); g.fill();
      g.fillStyle = '#2a2e34'; g.beginPath(); g.arc(x, y, 26, 0, 7); g.fill();
      g.fillStyle = r() < 0.75 ? '#ffd890' : '#1e2830'; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x - 6, y - 7, 6, 0, 7); g.fill();
    }
  }
  return c;
}
/** Titanic white superstructure: cream-white plating with rows of small square lit
 *  windows and a thin deck line. Tiles along the superstructure. */
export function shipDeck(seed = 62) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#efe8d8'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) { g.fillStyle = `hsla(40,${10 + r() * 8}%,${78 + r() * 10}%,.5)`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 5 + r() * 16, 4 + r() * 8, 0, 0, 7); g.fill(); }
  // panel seams
  g.fillStyle = 'rgba(120,110,90,.5)';
  for (let x = 0; x < 512; x += 128) g.fillRect(x, 0, 3, 512);
  // two rows of small square windows, most lit warm
  for (const rowY of [140, 330]) {
    for (let col = 0; col < 8; col++) {
      const x = 32 + col * 64, y = rowY;
      g.fillStyle = '#3a3428'; g.fillRect(x - 2, y - 2, 28, 28);
      g.fillStyle = r() < 0.7 ? '#ffcf7a' : '#2a3438'; g.fillRect(x, y, 24, 24);
    }
  }
  // thin deck line at the bottom
  g.fillStyle = '#8a7a5a'; g.fillRect(0, 480, 512, 10);
  return c;
}

/** Golden wheat field ground: warm gold base, darker stalk rows, pale tips. */
export function wheat(seed = 61) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#c9a24a'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    g.fillStyle = y % 64 ? '#c19c46' : '#cfa955'; g.fillRect(0, y, 512, 16);
    for (let x = 0; x < 512; x += 10) { g.fillStyle = `rgba(120,90,30,${.2 + r() * .2})`; g.fillRect(x + r() * 5, y + 2, 2, 12); }
  }
  for (let i = 0; i < 1600; i++) { const x = r() * 512, y = r() * 512; g.strokeStyle = `hsl(42,${55 + r() * 20}%,${45 + r() * 25}%,.9)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 4 - 2, y - 5 - r() * 7); g.stroke(); }
  for (let i = 0; i < 200; i++) { g.fillStyle = `hsla(45,70%,${70 + r() * 15}%,.8)`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 2 + r() * 3, 1 + r() * 2, 0, 0, 7); g.fill(); }
  return c;
}
/** Red dirt road / track: rust-red base with darker ruts and pale dust speckle. */
export function redDirt(seed = 62) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#a85a38'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 300; i++) { g.fillStyle = `hsl(16,${40 + r() * 20}%,${32 + r() * 22}%,.6)`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 3 + r() * 14, 2 + r() * 8, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 120; i++) { g.fillStyle = `hsla(30,50%,${65 + r() * 15}%,.7)`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 2, 0, 0, 7); g.fill(); }
  return c;
}
/** Muddy dam bank: dark wet brown with pale dry cracks. */
export function mud(seed = 63) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#6a4a2e'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 200; i++) { g.fillStyle = `hsl(28,${30 + r() * 20}%,${25 + r() * 20}%,.7)`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 16, 3 + r() * 10, r() * 3, 0, 7); g.fill(); }
  for (let k = 0; k < 24; k++) { g.strokeStyle = 'rgba(220,190,140,.5)'; g.lineWidth = 1.5; g.beginPath(); let x = r() * 512, y = r() * 512; g.moveTo(x, y); for (let s = 0; s < 4; s++) { x += r() * 30 - 15; y += r() * 30 - 15; g.lineTo(x, y); } g.stroke(); }
  return c;
}
/** Thatch: straw-gold base with darker horizontal straw strokes + pale tips. */
export function thatch(seed = 64) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#c9a24a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) { const x = r() * 512, y = r() * 512; g.strokeStyle = `hsl(42,${50 + r() * 25}%,${38 + r() * 28}%,.85)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 6 - 3, y + 6 + r() * 10); g.stroke(); }
  for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(90,60,20,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, r() * 512); g.lineTo(512, r() * 512 + r() * 20 - 10); g.stroke(); }
  return c;
}
/** Painted map ground: green land, blue lake strip, brown roads, village dots. */
export function mapGround(seed = 65) {
  const [c, g] = cv(1024, 720), r = rng(seed);
  g.fillStyle = '#7aa64c'; g.fillRect(0, 0, 1024, 720);
  for (let i = 0; i < 500; i++) { g.fillStyle = `hsla(95,45%,${45 + r() * 20}%,.5)`; g.beginPath(); g.ellipse(r() * 1024, r() * 720, 4 + r() * 18, 3 + r() * 10, r() * 3, 0, 7); g.fill(); }
  // Lake Victoria: a blue strip along the west (left) edge
  g.fillStyle = '#5a9ac8'; g.beginPath(); g.moveTo(0, 0); g.lineTo(150, 0); g.bezierCurveTo(110, 200, 190, 420, 130, 720); g.lineTo(0, 720); g.closePath(); g.fill();
  g.fillStyle = '#7ab8e0'; g.beginPath(); g.moveTo(0, 0); g.lineTo(90, 0); g.bezierCurveTo(70, 220, 120, 460, 80, 720); g.lineTo(0, 720); g.closePath(); g.fill();
  // dirt roads: one north-south spine + branches
  g.strokeStyle = '#a8763e'; g.lineWidth = 14; g.lineCap = 'round';
  g.beginPath(); g.moveTo(300, 0); g.bezierCurveTo(340, 240, 300, 480, 340, 720); g.stroke();
  g.beginPath(); g.moveTo(320, 300); g.lineTo(800, 260); g.stroke();
  g.beginPath(); g.moveTo(320, 520); g.lineTo(850, 580); g.stroke();
  // village dots along the roads
  g.fillStyle = '#5a3a24';
  for (const [vx, vy] of [[320, 120], [330, 420], [520, 280], [700, 270], [600, 550], [820, 580], [450, 650]]) { g.beginPath(); g.arc(vx, vy, 9, 0, 7); g.fill(); }
  // painted border
  g.strokeStyle = '#3a2c1c'; g.lineWidth = 10; g.strokeRect(5, 5, 1014, 710);
  return c;
}

/** Painted harbour chart for the Vasa map shot: blue harbour water, green land
 *  (quay at the bottom, Södermalm bluffs at the top), a dotted route from the
 *  quay to the bluffs with a tiny ship icon, and the diegetic text
 *  "Just over 1 km" along the route. Canvas 1024x720 matches the 3.2x2.25 map plane.
 *  The text is drawn large and centred so it reads whole from the ~50 deg map camera. */
export function harbourMap(seed = 71) {
  const [c, g] = cv(1024, 720), r = rng(seed);
  // the harbour water
  g.fillStyle = '#5a9ac8'; g.fillRect(0, 0, 1024, 720);
  for (let i = 0; i < 260; i++) { g.fillStyle = `hsla(205,55%,${60 + r() * 15}%,.5)`; g.beginPath(); g.ellipse(r() * 1024, r() * 720, 4 + r() * 16, 3 + r() * 8, r() * 3, 0, 7); g.fill(); }
  // wave strokes
  g.strokeStyle = 'rgba(220,240,255,.6)'; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 40; i++) { const x = r() * 1024, y = 120 + r() * 480; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20, y - 6, x + 44, y); g.stroke(); }
  // Södermalm bluffs along the top (north): green hills with a few houses
  g.fillStyle = '#6a9a4a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1024, 0); g.lineTo(1024, 90);
  g.bezierCurveTo(800, 150, 600, 60, 400, 120); g.bezierCurveTo(250, 160, 120, 100, 0, 130); g.closePath(); g.fill();
  g.fillStyle = '#5a8a3a';
  for (let i = 0; i < 300; i++) { g.beginPath(); g.ellipse(r() * 1024, r() * 110, 3 + r() * 10, 2 + r() * 6, 0, 0, 7); g.fill(); }
  // bluff houses: tiny red-roofed squares along the ridge
  for (const [hx, hy] of [[120, 60], [300, 80], [520, 55], [700, 85], [880, 60]]) {
    g.fillStyle = '#e8dcc0'; g.fillRect(hx, hy, 34, 24);
    g.fillStyle = '#a83a2a'; g.beginPath(); g.moveTo(hx - 4, hy); g.lineTo(hx + 17, hy - 18); g.lineTo(hx + 38, hy); g.closePath(); g.fill();
  }
  // the quay along the bottom (south): stone strip + waterfront houses
  g.fillStyle = '#9a8a6a'; g.fillRect(0, 640, 1024, 80);
  g.fillStyle = '#b8a888'; g.fillRect(0, 640, 1024, 10);
  for (const [hx, hw] of [[60, 90], [220, 110], [420, 80], [600, 120], [800, 90]]) {
    g.fillStyle = '#e8dcc0'; g.fillRect(hx, 596, hw, 44);
    g.fillStyle = '#3a4a6a'; g.beginPath(); g.moveTo(hx - 4, 596); g.lineTo(hx + hw / 2, 576); g.lineTo(hx + hw + 4, 596); g.closePath(); g.fill();
  }
  // the dotted route: from the quay (bottom centre) to the bluffs (top)
  g.strokeStyle = '#2b2118'; g.lineWidth = 7; g.setLineDash([4, 22]); g.lineCap = 'round';
  g.beginPath(); g.moveTo(512, 640); g.bezierCurveTo(480, 500, 560, 380, 512, 240); g.bezierCurveTo(490, 170, 500, 140, 512, 120); g.stroke();
  g.setLineDash([]);
  // a tiny ship icon on the route, halfway out
  g.save(); g.translate(528, 380); g.rotate(-0.15);
  g.fillStyle = '#5a3a24'; g.beginPath(); g.moveTo(-34, 0); g.lineTo(34, 0); g.lineTo(22, 16); g.lineTo(-22, 16); g.closePath(); g.fill();
  g.fillStyle = '#f2ead8'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -52); g.lineTo(26, -8); g.closePath(); g.fill();
  g.strokeStyle = '#2b2118'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -52); g.stroke();
  g.restore();
  // an X marks the quay start, a circle the bluff end
  g.strokeStyle = '#a83a2a'; g.lineWidth = 8; g.lineCap = 'round';
  g.beginPath(); g.moveTo(492, 620); g.lineTo(532, 660); g.moveTo(532, 620); g.lineTo(492, 660); g.stroke();
  g.beginPath(); g.arc(512, 120, 22, 0, 7); g.stroke();
  // the diegetic text: large, dark, centred on the water right of the route
  g.fillStyle = '#2b2118'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 64px DejaVu Serif, serif';
  g.fillText('Just over 1 km', 700, 470);
  // painted border
  g.strokeStyle = '#3a2c1c'; g.lineWidth = 10; g.strokeRect(5, 5, 1014, 710);
  return c;
}

/** Sail cloth: warm cream with horizontal seam lines and a faint centre crease.
 *  Tiles along the sail. */
export function sailCloth(seed = 72) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#f2ead8'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { g.fillStyle = `hsla(40,${10 + r() * 8}%,${78 + r() * 10}%,.25)`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 5 + r() * 12, 4 + r() * 7, 0, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(120,100,70,.35)'; g.lineWidth = 2;
  for (let y = 64; y < 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.strokeStyle = 'rgba(120,100,70,.3)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke();
  return c;
}
/** Forest floor: dark leaf litter — brown-green base, leaf speckles, twigs. */
export function jungleFloor(seed = 81) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#4a3a26'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const cols = ['#5a4a2e', '#3a2e1e', '#6a5a34', '#2e3a1e', '#7a6a3a'];
    g.fillStyle = cols[(r() * cols.length) | 0];
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 3 + r() * 9, 2 + r() * 5, r() * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 40; i++) { // twigs
    g.strokeStyle = 'rgba(40,28,16,.8)'; g.lineWidth = 1.5 + r() * 2;
    const x = r() * 512, y = r() * 512, a = r() * 3, l = 20 + r() * 40;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return c;
}
/** Canopy seen from above: dark green base with lighter canopy blobs. */
export function canopyTop(seed = 82) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#2e4a22'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) {
    const cols = ['#3a5a28', '#24401c', '#4a6a32', '#1e3418', '#557a38'];
    g.fillStyle = cols[(r() * cols.length) | 0];
    const x = r() * 512, y = r() * 512, rx = 14 + r() * 34, ry = 10 + r() * 24, rot = r() * 3;
    // draw each blob wrapped (Round E: blobs clipped at the tile edge read as a
    // grid of straight seams across the canopy carpet in the aerial shots)
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
      g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, rot, 0, 7); g.fill();
    }
  }
  return c;
}
/** Airship fabric: pale silver-grey cotton with longitudinal seam lines and a
 * panel grid, plus faint mottling so the huge hull is not a flat slab. The
 * cylinder UV wraps the texture around the hull: x runs along the hull. */
export function airshipFabric(seed = 91) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#e6e8ec'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 250; i++) {
    const cols = ['#eceef2', '#d8dbe0', '#e2e4e8', '#d0d3d8'];
    g.fillStyle = cols[(r() * cols.length) | 0];
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 10, 3 + r() * 6, r() * 3, 0, 7); g.fill();
  }
  // longitudinal seams (run along the hull) + ring seams (around the hull).
  // Subtle: the round-A seams read as wood panelling at close range.
  g.strokeStyle = 'rgba(110,115,125,.35)'; g.lineWidth = 2;
  for (let y = 0; y <= 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.strokeStyle = 'rgba(110,115,125,.3)'; g.lineWidth = 2;
  for (let x = 0; x <= 512; x += 85) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  // faint rivet dots along the seams
  g.fillStyle = 'rgba(100,105,115,.35)';
  for (let y = 0; y <= 512; y += 64) for (let x = 8; x < 512; x += 24) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
  return c;
}
/** Scorched airship fabric: the same panel grid, charred black-brown, for the
 * burnt skeleton's remaining skin patches. */
export function scorchedFabric(seed = 92) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#2a241e'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 500; i++) {
    const cols = ['#3a2e22', '#1e1812', '#4a3826', '#241c14'];
    g.fillStyle = cols[(r() * cols.length) | 0];
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 14, 3 + r() * 8, r() * 3, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(12,10,8,.7)'; g.lineWidth = 2;
  for (let y = 0; y <= 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  return c;
}
/** Forested mountain slope: mid-green base with darker/lighter canopy blobs and
 * tiny dark tree dots — the lower flanks of St. Helens, not flat lawn green. */
export function forestSlope(seed = 104) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#4a7a32'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    const cols = ['#3a5a28', '#2e5220', '#5a8a3a', '#6a9a44', '#24401c'];
    g.fillStyle = cols[(r() * cols.length) | 0];
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 8 + r() * 26, 6 + r() * 18, r() * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 500; i++) { // tiny dark tree dots
    g.fillStyle = `hsla(110,${40 + r() * 20}%,${14 + r() * 12}%,.85)`;
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 2 + r() * 3, 3 + r() * 5, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 120; i++) { // pale dry-grass speckle
    g.fillStyle = `hsla(70,40%,${55 + r() * 20}%,.4)`;
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 2, 0, 0, 7); g.fill();
  }
  return c;
}
/** Seismograph paper: cream roll with a red centre line and a wild black
 * zigzag trace — the drum's paper as it scribbles during the 5.1 quake. */
export function seismoPaper(seed = 101) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#f2ead8'; g.fillRect(0, 0, 512, 512);
  // FIX (parent gate): the old trace was drawn HORIZONTALLY in the canvas,
  // but on this drum (axis along world x) canvas-x runs AROUND the
  // circumference — so the trace appeared on the face as a thin VERTICAL
  // zigzag and read as a crack in a barrel. The trace must run along the
  // drum's axis, i.e. VERTICALLY in the canvas (canvas-y = world-x), with
  // the wobble in canvas-x. Two traces 180 deg apart (x 128 and 384) so one
  // is always on the front as the drum turns.
  g.strokeStyle = 'rgba(180,60,40,.55)'; g.lineWidth = 3;
  for (const cx of [128, 384]) { g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, 512); g.stroke(); }
  g.strokeStyle = 'rgba(120,100,70,.3)'; g.lineWidth = 1;
  for (let y = 64; y < 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  // the wild trace: small wiggles, then a big scribble burst in the middle
  g.strokeStyle = '#1e1a16'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const cx of [128, 384]) {
    g.beginPath(); g.moveTo(cx, 0);
    let x = cx;
    for (let y = 0; y <= 512; y += 6) {
      const amp = (y > 200 && y < 400) ? 18 + r() * 42 : 3 + r() * 4;
      x = cx + (r() - 0.5) * 2 * amp;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return c;
}
/** Volcanic debris / ash ground: mid-grey base with darker clods, pale ash
 * speckle and a few embedded rock chunks — the buried landscape. */
export function ashDebris(seed = 102) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.fillStyle = '#8a8580'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 500; i++) {
    const cols = ['#7a7570', '#9a9590', '#6a6560', '#a8a39c', '#5a5550'];
    g.fillStyle = cols[(r() * cols.length) | 0];
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 3 + r() * 14, 2 + r() * 8, r() * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 60; i++) { // embedded rock chunks
    g.fillStyle = `hsl(30,${8 + r() * 10}%,${30 + r() * 20}%,.8)`;
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 10, 3 + r() * 7, r() * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 300; i++) { // pale ash speckle
    g.fillStyle = `hsla(40,5%,${75 + r() * 20}%,.5)`;
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2, 0, 0, 7); g.fill();
  }
  return c;
}
/** Quake marks (transparent background): orange zigzag fissure lines radiating
 * from the volcano — flat decals on the ground for the map shot. */
export function quakeMarks(seed = 103) {
  const [c, g] = cv(512, 512), r = rng(seed);
  g.clearRect(0, 0, 512, 512);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 7; i++) {
    const cx = 256 + (r() - 0.5) * 160, cy = 256 + (r() - 0.5) * 160;
    const a = r() * Math.PI * 2, len = 60 + r() * 120;
    // FIX (parent gate): the old marks were too thin to read from the map
    // camera — thicker lines, stronger glow.
    g.strokeStyle = i % 2 ? '#e86a20' : '#f2a03a'; g.lineWidth = 8 + r() * 6;
    g.shadowColor = '#e86a20'; g.shadowBlur = 12;
    g.beginPath(); g.moveTo(cx, cy);
    let x = cx, y = cy;
    const steps = 6 + (r() * 4 | 0);
    for (let s = 0; s < steps; s++) {
      x += Math.cos(a) * len / steps + (r() - 0.5) * 36;
      y += Math.sin(a) * len / steps + (r() - 0.5) * 36;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  g.shadowBlur = 0;
  return c;
}

/** Sea view through the office window (Galveston fix round): a stormy sky,
 * a grey-green sea with wave lines, and a dark stilt-house silhouette with
 * a palm on the horizon — the old flat green backdrop read as a painted
 * wall, not a window. Canvas 1024x512; horizon at y 230. */
export function seaView(seed = 201) {
  const [c, g] = cv(1024, 512), r = rng(seed);
  // The plane is 8x4 m at y 2..6 behind a window showing y 2.6..4.4 and the
  // middle half of the texture — so the horizon and the house must sit in
  // canvas y 205..435, x 256..768.
  const sky = g.createLinearGradient(0, 0, 0, 280);
  sky.addColorStop(0, '#9aa8a4'); sky.addColorStop(0.7, '#c2cbc2'); sky.addColorStop(1, '#dcdcc8');
  g.fillStyle = sky; g.fillRect(0, 0, 1024, 280);
  // dark storm cloud band across the top
  for (let i = 0; i < 14; i++) {
    const x = r() * 1024, y = r() * 90, rad = 60 + r() * 110;
    const gr = g.createRadialGradient(x, y, 4, x, y, rad);
    gr.addColorStop(0, 'rgba(74,80,78,.75)'); gr.addColorStop(1, 'rgba(74,80,78,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  // bright patch behind the stilt house so the silhouette pops
  const glow = g.createRadialGradient(580, 280, 10, 580, 280, 220);
  glow.addColorStop(0, 'rgba(255,250,220,.5)'); glow.addColorStop(1, 'rgba(255,250,220,0)');
  g.fillStyle = glow; g.fillRect(360, 60, 440, 300);
  // sea
  const sea = g.createLinearGradient(0, 280, 0, 512);
  sea.addColorStop(0, '#5a7672'); sea.addColorStop(0.5, '#3d5a5e'); sea.addColorStop(1, '#243f46');
  g.fillStyle = sea; g.fillRect(0, 280, 1024, 232);
  // horizon line
  g.fillStyle = 'rgba(220,228,210,.8)'; g.fillRect(0, 278, 1024, 4);
  // wave lines, longer and brighter near the bottom
  for (let i = 0; i < 26; i++) {
    const y = 295 + Math.pow(r(), 1.4) * 205, x = r() * 1024, len = 30 + r() * 130;
    g.strokeStyle = `rgba(235,242,230,${.25 + r() * .5})`; g.lineWidth = 2 + r() * 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (r() - .5) * 6); g.stroke();
  }
  // stilt-house silhouette on the horizon, centred in the visible band
  g.fillStyle = '#23282a';
  g.fillRect(480, 252, 200, 48); // body
  g.beginPath(); g.moveTo(468, 254); g.lineTo(580, 212); g.lineTo(692, 254); g.closePath(); g.fill(); // roof
  g.fillRect(520, 224, 14, 30); g.fillRect(632, 224, 14, 30); // chimneys
  for (const sx of [492, 532, 572, 612, 652]) g.fillRect(sx, 300, 9, 42); // stilts into the sea
  g.fillRect(468, 300, 224, 8); // platform
  // palm silhouette at the left of the visible band
  g.strokeStyle = '#23282a'; g.lineWidth = 10; g.lineCap = 'round';
  g.beginPath(); g.moveTo(330, 282); g.quadraticCurveTo(320, 240, 334, 208); g.stroke();
  g.lineWidth = 6;
  for (let i = 0; i < 6; i++) {
    const a = -0.4 - i * 0.45;
    g.beginPath(); g.moveTo(334, 208);
    g.quadraticCurveTo(334 + Math.cos(a) * 44, 208 + Math.sin(a) * 34, 334 + Math.cos(a) * 68, 208 + Math.sin(a) * 52);
    g.stroke();
  }
  // faint rain streaks across the sky
  g.strokeStyle = 'rgba(220,230,235,.18)'; g.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const x = r() * 1024, y = r() * 270, len = 14 + r() * 22;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - len * 0.15, y + len); g.stroke();
  }
  return c;
}
/** Hurricane spiral (Galveston fix round): three tapering white/grey arms
 * winding into a clear eye, on transparent — the old crossed dark ash
 * planes read as a dirt smudge on the sand. Canvas 1024x1024. */
export function spiral(seed = 202) {
  const [c, g] = cv(1024, 1024), r = rng(seed);
  const cx = 512, cy = 512;
  // ROUND 3: TWO arms, 2.2 turns, narrower bands (60 -> 35) — the 3-arm
  // 2.6-turn version overlapped into a near-solid white disc; with 2 arms the
  // radial gap between successive turns (200 px) is far wider than the band
  // (60 px), so sand shows between the bands and it reads as a spiral, not a disc.
  for (let arm = 0; arm < 2; arm++) {
    const off = arm * Math.PI;
    for (let i = 0; i < 220; i++) {
      const t = i / 220, th = off + t * Math.PI * 2.2, rad = 40 + t * 440;
      const x = cx + Math.cos(th) * rad, y = cy + Math.sin(th) * rad;
      const w = 60 - t * 25;
      const L = 88 - t * 12 + r() * 6;
      g.fillStyle = `hsla(210,6%,${L}%,${.8 - t * .45})`;
      g.beginPath(); g.arc(x, y, w, 0, 7); g.fill();
    }
  }
  // soft outer puffs so the arm ends feather instead of stopping hard
  for (let i = 0; i < 24; i++) {
    const a = r() * Math.PI * 2, rad = 380 + r() * 120;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad, w = 20 + r() * 26;
    const gr = g.createRadialGradient(x, y, 2, x, y, w);
    gr.addColorStop(0, 'rgba(238,238,232,.7)'); gr.addColorStop(1, 'rgba(238,238,232,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, w, 0, 7); g.fill();
  }
  return c;
}
/** Foam blob (Galveston fix round): an irregular cluster of soft white
 * foam puffs on transparent — no blue body, no hard rectangle edge, so it
 * reads as water foam and not paper. Canvas 512x512. */
export function foamBlob(seed = 203) {
  const [c, g] = cv(512, 512), r = rng(seed);
  for (let i = 0; i < 34; i++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.55);
    const x = 256 + Math.cos(a) * d * 190, y = 256 + Math.sin(a) * d * 110;
    const rad = 18 + r() * 52;
    const gr = g.createRadialGradient(x, y, 2, x, y, rad);
    gr.addColorStop(0, `rgba(244,248,246,${.75 + r() * .2})`);
    gr.addColorStop(0.7, 'rgba(244,248,246,.45)');
    gr.addColorStop(1, 'rgba(244,248,246,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  for (let i = 0; i < 60; i++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.7);
    const x = 256 + Math.cos(a) * d * 200, y = 256 + Math.sin(a) * d * 118;
    g.fillStyle = `rgba(255,255,255,${.5 + r() * .4})`;
    g.beginPath(); g.arc(x, y, 2 + r() * 5, 0, 7); g.fill();
  }
  return c;
}
/** Water stain (Galveston fix round): a dark wet band with a wavy lower
 * edge and drip streaks, on transparent — for the rising flood line on the
 * interior wall. Canvas 1024x128. */
export function waterStain(seed = 204) {
  const [c, g] = cv(1024, 128), r = rng(seed);
  g.beginPath(); g.moveTo(0, 6);
  g.lineTo(1024, 6); g.lineTo(1024, 78);
  for (let x = 1024; x >= 0; x -= 32) g.lineTo(x, 72 + Math.sin(x * 0.02 + seed) * 14 + r() * 10);
  g.closePath();
  const gr = g.createLinearGradient(0, 0, 0, 110);
  gr.addColorStop(0, 'rgba(42,34,24,.92)'); gr.addColorStop(0.7, 'rgba(52,44,32,.85)'); gr.addColorStop(1, 'rgba(52,44,32,0)');
  g.fillStyle = gr; g.fill();
  g.fillStyle = 'rgba(220,210,180,.18)'; g.fillRect(0, 6, 1024, 4);
  // drip streaks below the wavy edge
  for (let i = 0; i < 26; i++) {
    const x = r() * 1024, y0 = 74 + r() * 20, len = 12 + r() * 26;
    g.strokeStyle = `rgba(48,40,28,${.35 + r() * .35})`; g.lineWidth = 2 + r() * 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (r() - .5) * 4, y0 + len); g.stroke();
  }
  return c;
}
/** Seawall blocks (Galveston fix round): large pale concrete blocks with
 * strong dark seams and a darker base course — the old fine stone repeat
 * read as a flat brown slab at distance. Canvas 512x512. */
export function seawallBlocks(seed = 205) {
  const [c, g] = cv(512, 512), r = rng(seed);
  // ROUND 3: rewritten — 2x2 LARGE blocks per tile, clean flat fills, strong
  // dark seams, NO speckle/highlight. The 3x2 version with speckle read as
  // dense corduroy stripes when stretched over the 60 m wall.
  g.fillStyle = '#3a332b'; g.fillRect(0, 0, 512, 512);
  const bw = 512 / 2, bh = 512 / 2;
  for (let row = 0; row < 2; row++) for (let col = -1; col < 3; col++) {
    const x = col * bw + (row % 2) * bw / 2, y = row * bh, L = 72 + r() * 8;
    g.fillStyle = hsl(42 + r() * 6, 11, L);
    g.fillRect(x + 7, y + 7, bw - 14, bh - 14);
  }
  // darker base course
  g.fillStyle = '#6b5f4c'; g.fillRect(0, 512 - 58, 512, 58);
  g.fillStyle = 'rgba(20,16,12,.5)'; g.fillRect(0, 512 - 62, 512, 5);
  return c;
}
/** Gull (Galveston fix round): a small dark gull silhouette — two curved
 * wings — on transparent, for sky dressing. Canvas 128x128. */
export function gull(seed = 206) {
  const [c, g] = cv(128, 128), r = rng(seed);
  g.strokeStyle = '#2e2e2e'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(64, 66);
  g.quadraticCurveTo(46, 44, 22, 52); g.stroke();
  g.beginPath(); g.moveTo(64, 66);
  g.quadraticCurveTo(82, 44, 106, 52); g.stroke();
  return c;
}
