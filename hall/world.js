/* EarnVille Hall: the hall itself, as an Italian club (default) or a Polish hall. Same flat isometric look as EarnVille Town (64 × 32 tiles, three shades per box). */
(() => {
'use strict';
const TW = 64, TH = 32, W = 21, D = 16, WH = 150, SLAB = 18;
const P = (x, y, z = 0) => [(x - y) * TW / 2, (x + y) * TH / 2 - z];
const toFloor = (X, Y) => [(X / 32 + Y / 16) / 2, (Y / 16 - X / 32) / 2];
const shade = window.shade;
const DOLCI = new Image(); DOLCI.src = '/hall/dolci-red.png';
let c = null;   // the canvas context while drawing
let IT = true;   // which style: the Italian club (the default) or the Polish hall
function poly(pts, fill, stroke, lw){ c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); } }
function box(x0, y0, x1, y1, z0, z1, col, top = 1.1){
  poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], shade(col, .88));
  poly([P(x1, y1, z0), P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1)], shade(col, .7));
  poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], shade(col, top));
}
const floorQuad = (x0, y0, x1, y1, z = 0) => [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)];
// back wall A is the plane y = 0 (top right), wall B is x = 0 (top left)
const qA = (x0, x1, z0, z1, off = 0) => [P(x0, off, z0), P(x1, off, z0), P(x1, off, z1), P(x0, off, z1)];
const qB = (y0, y1, z0, z1, off = 0) => [P(off, y0, z0), P(off, y1, z0), P(off, y1, z1), P(off, y0, z1)];
// draw flat things (text, pictures) onto a wall: fn draws in wall space, x to the right along the wall, y down
function onWallA(x0, z, fn){ const b = P(x0, 0, z); c.save(); c.transform(1, .5, 0, 1, b[0], b[1]); fn(); c.restore(); }
function onWallB(y0, z, fn){ const b = P(0, y0, z); c.save(); c.transform(1, -.5, 0, 1, b[0], b[1]); fn(); c.restore(); }
function ellipseAt(x, y, z, rx, ry, fill){ const p = P(x, y, z); c.fillStyle = fill; c.beginPath(); c.ellipse(p[0], p[1], rx * 32 * 1.414, ry * 16 * 1.414, 0, 0, 7); c.fill(); }
function cyl(x, y, z0, z1, r, col){   // an upright round thing
  const a = P(x, y, z0), b = P(x, y, z1), rx = r * 45, ry = r * 22.6;
  c.fillStyle = shade(col, .8); c.beginPath(); c.ellipse(a[0], a[1], rx, ry, 0, 0, Math.PI); c.lineTo(b[0] - rx, b[1]); c.ellipse(b[0], b[1], rx, ry, 0, Math.PI, 0, true); c.closePath(); c.fill();
  c.fillStyle = shade(col, 1.08); c.beginPath(); c.ellipse(b[0], b[1], rx, ry, 0, 0, 7); c.fill();
}
const text = (t, x, y, font, col, al = 'center') => { c.font = font; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(t, x, y); };

/* ---------- Layout ---------- */
const STAGE = {x0: 7, y0: 0, x1: 13.2, y1: 2.7, z: 12};
const DANCE = {x0: 7, y0: 2.7, x1: 13.2, y1: 6.3};
const TABLES = [
  {id: 'T1', n: 1, kind: 'sq', x: 4.3, y: 8.4},
  {id: 'T2', n: 2, kind: 'sq', x: 4.3, y: 12.9},
  {id: 'T3', n: 3, kind: 'round', x: 10.1, y: 10.3},
  {id: 'T4', n: 4, kind: 'sq', x: 16.6, y: 5.0},
  {id: 'T5', n: 5, kind: 'round', x: 16.3, y: 10.6},
  {id: 'T6', n: 6, kind: 'sq', x: 11.0, y: 14.3}];
for (const t of TABLES) {
  if (t.kind === 'sq') t.seats = [[0, -1.12], [1.12, 0], [0, 1.12], [-1.12, 0]].map(([dx, dy]) => ({x: t.x + dx, y: t.y + dy, dx, dy}));
  else t.seats = Array.from({length: 6}, (_, k) => { const a = -Math.PI * .75 + k * Math.PI / 3, dx = Math.cos(a) * 1.3, dy = Math.sin(a) * 1.3; return {x: t.x + dx, y: t.y + dy, dx, dy}; });
  t.seats.forEach(s => { s.back = s.dx + s.dy > .05; s.flip = s.dx - s.dy > .05; s.behind = s.dx + s.dy < -.05; });
  t.r = t.kind === 'sq' ? .78 : .98;
}
// furniture you bump into: [x0, y0, x1, y1]
const SOLID = [
  [1.4, .25, 5.6, 1.25],    // buffet
  [.25, 1.0, 1.35, 6.1],    // bar counter
  [14.9, .2, 17.3, 1.45],   // piano
  [17.9, .1, 20.6, .8],     // trophy case
  [7.6, .5, 8.8, 1.6], [9.4, .4, 10.8, 1.5], [11.4, .6, 12.3, 1.5], [7.1, .1, 7.6, .7], [12.6, .1, 13.1, .7],   // the band's instruments and speakers
  [6.2, .25, 6.8, .85], [13.4, .25, 14.0, .85],   // flags
  [20.2, 2.6, 20.8, 3.4], [.35, 10.9, .95, 11.6], [19.9, 14.9, 20.8, 15.8]];   // plants, coat rack
for (const t of TABLES) if (t.kind === 'sq') SOLID.push([t.x - t.r, t.y - t.r, t.x + t.r, t.y + t.r]);
const STOOLS = [1.9, 3.1, 4.3, 5.5].map(y => ({x: 1.75, y}));

/* ---------- Walking: a grid of half tiles ---------- */
const G = 2, GW = W * G, GD = D * G;
const blocked = new Uint8Array(GW * GD);
for (let gy = 0; gy < GD; gy++) for (let gx = 0; gx < GW; gx++) {
  const x = (gx + .5) / G, y = (gy + .5) / G;
  let b = x < .55 || y < .5 || x > W - .3 || y > D - .3;
  for (const s of SOLID) if (x > s[0] - .18 && x < s[2] + .18 && y > s[1] - .18 && y < s[3] + .18) b = true;
  for (const t of TABLES) if (t.kind === 'round' && Math.hypot(x - t.x, y - t.y) < t.r + .2) b = true;
  blocked[gy * GW + gx] = b ? 1 : 0;
}
const cellOf = (x, y) => [Math.max(0, Math.min(GW - 1, Math.floor(x * G))), Math.max(0, Math.min(GD - 1, Math.floor(y * G)))];
const free = (gx, gy) => gx >= 0 && gy >= 0 && gx < GW && gy < GD && !blocked[gy * GW + gx];
function nearestFree(gx, gy){
  if (free(gx, gy)) return [gx, gy];
  for (let r = 1; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && free(gx + dx, gy + dy)) return [gx + dx, gy + dy];
  return [gx, gy];
}
/* A* from (x, y) to (tx, ty). The last step may go onto a chair (not walkable on its own). */
function path(x, y, tx, ty){
  const [sx, sy] = nearestFree(...cellOf(x, y)), [ex, ey] = nearestFree(...cellOf(tx, ty));
  const key = (gx, gy) => gy * GW + gx, start = key(sx, sy), goal = key(ex, ey);
  const g = new Map([[start, 0]]), from = new Map(), open = [[0, start]], done = new Set();
  const h = k => Math.hypot((k % GW) - ex, Math.floor(k / GW) - ey);
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, k] = open.splice(bi, 1)[0]; if (k === goal) break; if (done.has(k)) continue; done.add(k);
    const cx = k % GW, cy = Math.floor(k / GW);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx, ny = cy + dy; if (!free(nx, ny)) continue;
      if (dx && dy && (!free(cx + dx, cy) || !free(cx, cy + dy))) continue;
      const nk = key(nx, ny), ng = g.get(k) + (dx && dy ? 1.414 : 1);
      if (ng < (g.has(nk) ? g.get(nk) : 1e9)) { g.set(nk, ng); from.set(nk, k); open.push([ng + h(nk), nk]); }
    }
  }
  if (!from.has(goal) && goal !== start) return [[tx, ty]];
  const pts = []; let k = goal; while (k !== start) { pts.push([(k % GW + .5) / G, (Math.floor(k / GW) + .5) / G]); k = from.get(k); }
  pts.reverse();
  // smooth: drop points while the straight line stays walkable
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * G * 3); for (let i = 1; i < n; i++) { const t = i / n; if (!free(...cellOf(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))) return false; } return true; };
  const out = []; let cur = [x, y], i = 0;
  while (i < pts.length) { let j = pts.length - 1; while (j > i && !clear(cur, pts[j])) j--; out.push(pts[j]); cur = pts[j]; i = j + 1; }
  out.push([tx, ty]);
  return out;
}
const onStage = (x, y) => x > STAGE.x0 && x < STAGE.x1 && y > STAGE.y0 && y < STAGE.y1;

/* ---------- Drawing the hall ---------- */
function drawFloor(){
  // the slab edge under the whole hall, like the town's island
  poly([P(0, D, 0), P(W, D, 0), P(W, D, -SLAB), P(0, D, -SLAB)], '#6b4a2b');
  poly([P(W, D, 0), P(W, 0, 0), P(W, 0, -SLAB), P(W, D, -SLAB)], '#553a20');
  for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
    const dance = x >= DANCE.x0 && x < DANCE.x1 - .1 && y >= 2 && y < DANCE.y1 - .2;
    let col = dance ? ((x + y) % 2 ? (IT ? '#e7a478' : '#f1e3c2') : (IT ? '#c8693d' : '#9b6a3c')) : ((x * 7 + y * 3) % 3 === 0 ? '#c4925a' : (x + y) % 2 ? '#c99a63' : '#cfa06a');
    poly(floorQuad(x, y, x + 1, y + 1), col);
    if (!dance) {   // planks
      c.strokeStyle = '#00000014'; c.lineWidth = .8; c.beginPath();
      for (const k of [.25, .5, .75]) { const a = (x + y) % 2 ? P(x + k, y) : P(x, y + k), b = (x + y) % 2 ? P(x + k, y + 1) : P(x + 1, y + k); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }
      c.stroke();
    }
  }
  // a soft shine on the dance floor and a border around it
  poly(floorQuad(DANCE.x0, 2.7, DANCE.x1, DANCE.y1), null, '#6b4a2b', 2);
  // the welcome rug by the door
  poly(floorQuad(.5, 12.4, 2.6, 14.6), '#b5302a'); poly(floorQuad(.65, 12.55, 2.45, 14.45), null, '#f4c430', 1.5);
  if (IT) {
  const rp = P(1.55, 13.5); c.save(); c.translate(rp[0], rp[1]); c.scale(1, .5); c.rotate(Math.PI / 4); text('BENVENUTI', 0, 0, '700 9px Fredoka, sans-serif', '#fff'); c.restore();
  } else {
  const rp = P(1.55, 13.5); c.save(); c.translate(rp[0], rp[1]); c.scale(1, .5); c.rotate(Math.PI / 4); text('WITAMY', 0, 0, '700 9px Fredoka, sans-serif', '#fff'); c.restore();
  }
  // long rug down the middle
  poly(floorQuad(6.8, 6.9, 13.4, 7.7), '#2f5aa8'); poly(floorQuad(6.9, 7.0, 13.3, 7.6), null, '#ffffff88', 1);
}
function wycinanka(x, y, r, cols){   // a round Polish paper cut: rings of petals
  for (let ring = 0; ring < cols.length; ring++) { const rad = r * (1 - ring * .28), n = 8 + ring * 0; c.fillStyle = cols[ring];
    c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, rr2 = i % 2 ? rad * .62 : rad; c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } c.closePath(); c.fill(); }
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r * .14, 0, 7); c.fill();
}
function eagle(x, y, s){   // white eagle on a red shield
  c.fillStyle = '#c8202f'; c.beginPath(); c.moveTo(x - 22 * s, y - 26 * s); c.lineTo(x + 22 * s, y - 26 * s); c.lineTo(x + 22 * s, y + 6 * s); c.quadraticCurveTo(x + 20 * s, y + 24 * s, x, y + 30 * s); c.quadraticCurveTo(x - 20 * s, y + 24 * s, x - 22 * s, y + 6 * s); c.closePath(); c.fill();
  c.strokeStyle = '#f4c430'; c.lineWidth = 2 * s; c.stroke();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.ellipse(x, y + 2 * s, 5 * s, 10 * s, 0, 0, 7); c.fill();   // body
  for (const k of [-1, 1]) { c.beginPath(); c.moveTo(x + 3 * k * s, y - 4 * s); c.quadraticCurveTo(x + 16 * k * s, y - 18 * s, x + 18 * k * s, y - 6 * s); c.lineTo(x + 15 * k * s, y - 3 * s); c.lineTo(x + 17 * k * s, y + 1 * s); c.lineTo(x + 13 * k * s, y + 2 * s); c.lineTo(x + 14 * k * s, y + 6 * s); c.quadraticCurveTo(x + 8 * k * s, y + 6 * s, x + 3 * k * s, y + 4 * s); c.closePath(); c.fill(); }
  c.beginPath(); c.arc(x + 1.5 * s, y - 10 * s, 3.4 * s, 0, 7); c.fill();   // head
  c.beginPath(); c.moveTo(x - 4 * s, y + 10 * s); c.lineTo(x + 4 * s, y + 10 * s); c.lineTo(x + 6 * s, y + 17 * s); c.lineTo(x, y + 14 * s); c.lineTo(x - 6 * s, y + 17 * s); c.closePath(); c.fill();   // tail
  c.fillStyle = '#f4c430'; c.beginPath(); c.moveTo(x - 2 * s, y - 13 * s); for (let i = 0; i <= 4; i++) c.lineTo(x - 2 * s + i * 1.5 * s, y - (i % 2 ? 14 : 17) * s); c.lineTo(x + 4 * s, y - 13 * s); c.closePath(); c.fill();   // crown
  c.beginPath(); c.moveTo(x + 4.5 * s, y - 10 * s); c.lineTo(x + 7.5 * s, y - 9 * s); c.lineTo(x + 4.5 * s, y - 8 * s); c.fill();   // beak
}
function curtainA(x0, x1, z0, z1){
  const n = Math.round((x1 - x0) * 5);
  for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n; poly(qA(a, b, z0, z1, .02), i % 2 ? '#9b1b2a' : '#b52234'); }
  poly(qA(x0, x1, z1 - 10, z1, .03), '#7d1420');
  for (let i = 0; i < n * 2; i++) { const a = x0 + (x1 - x0) * i / (n * 2); const p = P(a, .04, z1 - 10); c.fillStyle = '#f4c430'; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + 4, p[1] + 2); c.lineTo(p[0] + 2, p[1] + 7); c.closePath(); c.fill(); }
}
function windowA(x0, x1, z0, z1){
  poly(qA(x0 - .08, x1 + .08, z0 - 6, z1 + 6, .01), '#f7f2e6');
  poly(qA(x0, x1, z0, z1, .015), '#9fd6ef');
  poly(qA(x0, x1, z0 + (z1 - z0) * .55, z1, .016), '#b9e4f5');
  const m = (x0 + x1) / 2; poly(qA(m - .03, m + .03, z0, z1, .02), '#f7f2e6'); poly(qA(x0, x1, (z0 + z1) / 2 - 1.5, (z0 + z1) / 2 + 1.5, .02), '#f7f2e6');
  // lace curtains, tied back
  for (const [a, b] of [[x0 - .05, x0 + .28], [x1 - .28, x1 + .05]]) { poly([P(a, .03, z1 + 4), P(b, .03, z1 + 4), P(b - (b > m ? -.05 : .12), .03, z0 + 14), P(a + (a < m ? .02 : .1), .03, z0)], '#fffdf6ee'); }
  poly(qA(x0 - .1, x1 + .1, z1 + 4, z1 + 9, .03), '#c8202f');
  poly(qA(x0 - .12, x1 + .12, z0 - 8, z0 - 5, .04), '#e9dcc0');
  // a flower box on the sill
  for (let i = 0; i < 4; i++) { const p = P(x0 + .15 + i * (x1 - x0 - .3) / 3, .06, z0 - 2); c.fillStyle = ['#e5487f', '#f4b400', '#d9381e', '#ffffff'][i]; c.beginPath(); c.arc(p[0], p[1], 3, 0, 7); c.fill(); }
}
function frameA(x0, x1, z0, z1, draw){ poly(qA(x0 - .06, x1 + .06, z0 - 4, z1 + 4, .01), '#8a5a35'); poly(qA(x0, x1, z0, z1, .015), '#fdf8ec'); if (draw) draw(); }
function frameB(y0, y1, z0, z1, draw){ poly(qB(y0 - .06, y1 + .06, z0 - 4, z1 + 4, .01), '#8a5a35'); poly(qB(y0, y1, z0, z1, .015), '#fdf8ec'); if (draw) draw(); }
function drawWalls(t){
  const top = WH, wain = 44;
  // wall A (y = 0)
  poly(qA(0, W, 0, top), '#f3e6cc'); poly(qA(0, W, 0, wain), '#8a5a35'); poly(qA(0, W, wain, wain + 4), '#6b4422');
  for (let x = .5; x < W; x += 1.4) poly(qA(x, x + 1, 8, wain - 8, .005), '#7a4d2c');
  poly(qA(0, W, top - 4, top), '#c8202f'); poly(qA(0, W, top - 10, top - 4), '#ffffff');
  // wall B (x = 0), a little darker
  poly(qB(0, D, 0, top), '#e8d9bb'); poly(qB(0, D, 0, wain), '#7a4f2e'); poly(qB(0, D, wain, wain + 4), '#5f3c1d');
  for (let y = .5; y < D; y += 1.4) poly(qB(y, y + 1, 8, wain - 8, .005), '#6b4427');
  poly(qB(0, D, top - 4, top), '#c8202f'); poly(qB(0, D, top - 10, top - 4), '#ffffff');
  // the wall tops
  poly([P(0, 0, top), P(W, 0, top), P(W, -.25, top), P(-.25, -.25, top), P(-.25, D, top), P(0, D, top)], '#5c3b1e');
  poly([P(-.25, D, top), P(0, D, top), P(0, D, -SLAB), P(-.25, D, -SLAB)], '#4a2f17');
  poly([P(W, 0, top), P(W, -.25, top), P(W, -.25, -SLAB), P(W, 0, -SLAB)], '#3d2712');

  // ---- wall A: windows, the stage backdrop, the eagle and the sign
  windowA(1.6, 3.0, 62, 112); windowA(3.9, 5.3, 62, 112);
  if (IT) {
  frameA(.35, 1.3, 70, 100, () => onWallA(.35, 100, () => { c.save(); c.scale(30.4 / 64, 30 / 42); c.fillStyle = '#7fb7d8'; c.fillRect(0, 0, 64, 42); c.fillStyle = '#e9eef2'; c.beginPath(); c.moveTo(0, 42); c.lineTo(18, 14); c.lineTo(28, 26); c.lineTo(42, 6); c.lineTo(64, 42); c.fill(); c.fillStyle = '#5c8f4b'; c.fillRect(0, 34, 64, 8); text('DOLOMITI', 32, 38, '700 7px Fredoka, sans-serif', '#fff'); c.restore(); }));
  } else {
  frameA(.35, 1.3, 70, 100, () => onWallA(.35, 100, () => { c.save(); c.scale(30.4 / 64, 30 / 42); c.fillStyle = '#7fb7d8'; c.fillRect(0, 0, 64, 42); c.fillStyle = '#e9eef2'; c.beginPath(); c.moveTo(0, 42); c.lineTo(18, 14); c.lineTo(28, 26); c.lineTo(42, 6); c.lineTo(64, 42); c.fill(); c.fillStyle = '#5c8f4b'; c.fillRect(0, 34, 64, 8); text('TATRY', 32, 38, '700 7px Fredoka, sans-serif', '#fff'); c.restore(); }));
  }
  // the Dolci Group logo, in red, over the trophy case
  if (DOLCI.complete && DOLCI.naturalWidth) onWallA(15.45, 104, () => { const w = 1.6 * 32, h = w * 95 / 300; c.fillStyle = '#fffaf0'; window.rrect(c, -4, -3, w + 8, h + 6, 4); c.fill(); c.strokeStyle = '#c9a24a'; c.lineWidth = 1.5; c.stroke(); c.drawImage(DOLCI, 0, 0, w, h); });
  curtainA(STAGE.x0, STAGE.x1, STAGE.z, 128);
  // big white and red stripes behind the band, like the flag
  if (IT) {
  poly(qA(8.4, 9.53, 60, 104, .035), '#1f9a4a'); poly(qA(9.53, 10.67, 60, 104, .035), '#ffffff'); poly(qA(10.67, 11.8, 60, 104, .035), '#d4213d');
  onWallA(8.4, 104, () => { c.fillStyle = '#ffffffdd'; c.fillRect(2, 13, 105, 22); text('FESTA', 54.4, 18, '700 12px Fredoka, sans-serif', '#1f3550'); text('ITALIANA', 54.4, 30, '700 12px Fredoka, sans-serif', '#c8202f'); });
  } else {
  poly(qA(8.4, 11.8, 60, 104, .035), '#ffffff'); poly(qA(8.4, 11.8, 60, 82, .036), '#d4213d');
  onWallA(8.4, 104, () => { text('POLKA', 54.4, 11, '700 15px Fredoka, sans-serif', '#c8202f'); text('NIGHT', 54.4, 33, '700 15px Fredoka, sans-serif', '#ffffff'); });
  }
  // the sign over the stage
  poly(qA(7.6, 12.6, 129, 146, .05), '#1f3550'); poly(qA(7.7, 12.5, 131, 144, .055), '#f4c430');
  if (IT) {
  onWallA(7.6, 146, () => { text('★  DOLCI HALL  ★', 80, 8.5, '700 12px Fredoka, sans-serif', '#1f3550'); });
  const ep = P(10.1, 0, 113); c.save(); c.translate(ep[0], ep[1]); c.transform(1, .5, 0, 1, 0, 0); c.fillStyle = '#f4c430'; c.beginPath(); c.arc(0, 0, 7.5, 0, 7); c.fill(); c.fillStyle = '#1f9a4a'; c.beginPath(); c.ellipse(-6, -8, 4, 2, -.6, 0, 7); c.ellipse(6, -8, 4, 2, .6, 0, 7); c.fill(); c.restore();
  } else {
  onWallA(7.6, 146, () => { text('★  DOLSKI HALL  ★', 80, 8.5, '700 12px Fredoka, sans-serif', '#1f3550'); });
  const ep = P(10.1, 0, 118); c.save(); c.translate(ep[0], ep[1]); c.transform(1, .5, 0, 1, 0, 0); eagle(0, 0, .42); c.restore();
  }
  const epw = P(6.0, 0, 100); c.save(); c.translate(epw[0], epw[1]); c.transform(1, .5, 0, 1, 0, 0); wycinanka(0, 0, 16, ['#d9381e', '#ffffff', '#1f9a5a', '#f4b400']); c.restore();
  const ep2 = P(14.1, 0, 120); c.save(); c.translate(ep2[0], ep2[1]); c.transform(1, .5, 0, 1, 0, 0); wycinanka(0, 0, 20, ['#1f9a5a', '#f4b400', '#d9381e', '#2f6fd0']); c.restore();
  const ep3 = P(20.5, 0, 122); c.save(); c.translate(ep3[0], ep3[1]); c.transform(1, .5, 0, 1, 0, 0); wycinanka(0, 0, 14, ['#d9381e', '#f4b400', '#2f6fd0']); c.restore();
  // a clock
  const cp = P(19.25, 0, 116); c.save(); c.translate(cp[0], cp[1]); c.transform(1, .5, 0, 1, 0, 0); c.fillStyle = '#fff'; c.strokeStyle = '#6b4422'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill(); c.stroke();
  const now = new Date(), hA = (now.getHours() % 12 + now.getMinutes() / 60) * Math.PI / 6 - Math.PI / 2, mA = now.getMinutes() * Math.PI / 30 - Math.PI / 2;
  c.strokeStyle = '#1f3550'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(hA) * 6, Math.sin(hA) * 6); c.moveTo(0, 0); c.lineTo(Math.cos(mA) * 9, Math.sin(mA) * 9); c.stroke(); c.restore();

  // ---- wall B: the kitchen window, the menu, pictures, the door
  poly(qB(1.3, 5.8, 50, 104, .005), '#5c3b1e'); poly(qB(1.45, 5.65, 54, 100, .01), '#3a2a1c');
  // inside the kitchen: shelves with jars and pots
  for (const z of [64, 82]) poly(qB(1.5, 5.6, z, z + 2, .015), '#8a5a35');
  for (let i = 0; i < 7; i++) { const p = P(.02, 1.8 + i * .55, 84); c.fillStyle = ['#f4b400', '#d9381e', '#9fd6ef', '#1f9a5a', '#f2e6c4', '#ef6c2f', '#e5487f'][i]; c.fillRect(p[0] - 4, p[1] - 9, 8, 9); }
  for (let i = 0; i < 4; i++) { const p = P(.02, 2 + i * 1.05, 66); c.fillStyle = '#9aa7b4'; c.beginPath(); c.ellipse(p[0], p[1] - 5, 9, 6, 0, 0, 7); c.fill(); c.fillStyle = '#6b7a8a'; c.fillRect(p[0] - 9, p[1] - 6, 18, 2); }
  poly(qB(1.2, 5.9, 104, 116, .03), '#c8202f');
  if (IT) {
  onWallB(5.9, 116, () => text('CUCINA  ·  KITCHEN', 75, 6, '700 9.5px Fredoka, sans-serif', '#fff'));
  } else {
  onWallB(5.9, 116, () => text('KUCHNIA  ·  KITCHEN', 75, 6, '700 9.5px Fredoka, sans-serif', '#fff'));
  }
  // the scalloped awning over the window
  for (let i = 0; i < 10; i++) { const y0 = 1.2 + i * .47; poly([P(.06, y0, 104), P(.06, y0 + .47, 104), P(.06, y0 + .235, 97)], i % 2 ? '#ffffff' : '#c8202f'); }
  // menu board
  poly(qB(6.5, 8.9, 58, 112, .01), '#5c3b1e'); poly(qB(6.6, 8.8, 61, 109, .015), '#24362c');
  if (IT) {
  onWallB(8.8, 109, () => { text('MENU', 35, 7, '700 9px Fredoka, sans-serif', '#f4c430'); ['Pizza', 'Spaghetti', 'Lasagna', 'Cannoli', 'Gelato', 'Tiramisù'].forEach((t2, i) => { text(t2, 5, 18 + i * 6.3, '600 5.6px Nunito, sans-serif', '#ffffff', 'left'); text(['$1', '$3', '$4', '$2', '50¢', '$2'][i], 66, 18 + i * 6.3, '700 5.6px Nunito, sans-serif', '#f4c430', 'right'); }); });
  } else {
  onWallB(8.8, 109, () => { text('MENU', 35, 7, '700 9px Fredoka, sans-serif', '#f4c430'); ['Pierogi', 'Kiełbasa', 'Gołąbki', 'Placki', 'Pączki', 'Babka'].forEach((t2, i) => { text(t2, 5, 18 + i * 6.3, '600 5.6px Nunito, sans-serif', '#ffffff', 'left'); text(['$1', '$3', '$4', '$2', '50¢', '$2'][i], 66, 18 + i * 6.3, '700 5.6px Nunito, sans-serif', '#f4c430', 'right'); }); });
  }
  // two family photos and a big paper cut
  frameB(9.5, 10.7, 70, 102, () => onWallB(10.7, 102, () => { c.fillStyle = '#e9dcc0'; c.fillRect(0, 0, 38, 32); for (let i = 0; i < 4; i++) { c.fillStyle = ['#8a5a35', '#3d2712', '#b5652b', '#5a3a22'][i]; c.beginPath(); c.arc(6 + i * 9, 13, 3.4, 0, 7); c.fill(); c.fillRect(3 + i * 9, 17, 6, 10); } text('1952', 19, 29, '700 4.6px Nunito, sans-serif', '#6b4422'); }));
  frameB(11.1, 12.0, 78, 102, () => onWallB(12.0, 102, () => { c.fillStyle = '#f4dfe9'; c.fillRect(0, 0, 29, 24); c.fillStyle = '#fff'; c.beginPath(); c.arc(14, 9, 5, 0, 7); c.fill(); c.fillStyle = '#c8202f'; c.fillRect(8, 14, 12, 8); }));
  const wp = P(0, 8.0, 128); c.save(); c.translate(wp[0], wp[1]); c.transform(1, -.5, 0, 1, 0, 0); wycinanka(0, 0, 15, ['#2f6fd0', '#f4b400', '#d9381e', '#1f9a5a']); c.restore();
  if (IT) {
  const wp2 = P(0, 3.6, 128); c.save(); c.translate(wp2[0], wp2[1]); c.transform(1, -.5, 0, 1, 0, 0); wycinanka(0, 0, 13, ['#1f9a4a', '#ffffff', '#d4213d']); c.restore();
  } else {
  const wp2 = P(0, 3.6, 128); c.save(); c.translate(wp2[0], wp2[1]); c.transform(1, -.5, 0, 1, 0, 0); eagle(0, 0, .5); c.restore();
  }
  // the door: double doors with an EXIT sign
  poly(qB(12.5, 14.7, 0, 92, .005), '#5c3b1e'); poly(qB(12.62, 13.58, 2, 88, .01), '#8a5a35'); poly(qB(13.62, 14.58, 2, 88, .01), '#8a5a35');
  for (const y0 of [12.75, 13.75]) { poly(qB(y0, y0 + .7, 50, 80, .015), '#9fd6ef'); poly(qB(y0, y0 + .7, 12, 42, .015), '#7a4d2c'); }
  for (const y0 of [13.45, 13.75]) { const p = P(.03, y0, 46); c.fillStyle = '#f4c430'; c.beginPath(); c.arc(p[0], p[1], 2.2, 0, 7); c.fill(); }
  if (IT) {
  poly(qB(13.1, 14.1, 98, 107, .02), '#1f9a5a'); onWallB(14.1, 107, () => text('USCITA', 16, 4.5, '700 5.5px Fredoka, sans-serif', '#fff'));
  } else {
  poly(qB(13.1, 14.1, 98, 107, .02), '#1f9a5a'); onWallB(14.1, 107, () => text('WYJŚCIE', 16, 4.5, '700 5.5px Fredoka, sans-serif', '#fff'));
  }
  // flags of Poland and America, crossed over the door
  // bunting along the tops of both walls
  if (IT) {
  for (let i = 0; i < W * 2; i++) { const x = i / 2; if (x > 7.3 && x < 12.6) continue; const a = P(x, .02, 134), b = P(x + .5, .02, 134), m = P(x + .25, .02, 122 + Math.sin(i) * 1); c.fillStyle = ['#1f9a4a', '#ffffff', '#d4213d'][i % 3]; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(m[0], m[1]); c.closePath(); c.fill(); }
  for (let i = 0; i < D * 2; i++) { const y = i / 2, a = P(.02, y, 134), b = P(.02, y + .5, 134), m = P(.02, y + .25, 122); c.fillStyle = ['#1f9a4a', '#ffffff', '#d4213d'][i % 3]; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(m[0], m[1]); c.closePath(); c.fill(); }
  } else {
  for (let i = 0; i < W * 2; i++) { const x = i / 2; if (x > 7.3 && x < 12.6) continue; const a = P(x, .02, 134), b = P(x + .5, .02, 134), m = P(x + .25, .02, 122 + Math.sin(i) * 1); c.fillStyle = i % 2 ? '#ffffff' : '#d4213d'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(m[0], m[1]); c.closePath(); c.fill(); }
  for (let i = 0; i < D * 2; i++) { const y = i / 2, a = P(.02, y, 134), b = P(.02, y + .5, 134), m = P(.02, y + .25, 122); c.fillStyle = i % 2 ? '#ffffff' : '#d4213d'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(m[0], m[1]); c.closePath(); c.fill(); }
  }
  c.strokeStyle = '#6b4422'; c.lineWidth = 1; c.beginPath(); const s1 = P(0, 0, 134), s2 = P(W, 0, 134), s3 = P(0, D, 134); c.moveTo(s3[0], s3[1]); c.lineTo(s1[0], s1[1]); c.lineTo(s2[0], s2[1]); c.stroke();
}

/* ---------- Things standing on the floor: each draws itself; they are sorted front to back ---------- */
const THINGS = [];
const thing = (x, y, draw) => THINGS.push({d: x + y, draw});
// the stage: a platform, drawn before anything that stands on it or in front of it
function drawStage(){
  box(STAGE.x0, STAGE.y0, STAGE.x1, STAGE.y1, 0, STAGE.z, '#9b6a3c');
  for (let x = STAGE.x0; x < STAGE.x1 - .1; x += .5) { const a = P(x, STAGE.y0, STAGE.z), b = P(x, STAGE.y1, STAGE.z); c.strokeStyle = '#00000018'; c.lineWidth = .8; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
  // a skirt of red and white along the front of the stage
  for (let i = 0; i < 25; i++) { const x0 = STAGE.x0 + i * (STAGE.x1 - STAGE.x0) / 25; poly([P(x0, STAGE.y1 + .01, 2), P(x0 + (STAGE.x1 - STAGE.x0) / 25, STAGE.y1 + .01, 2), P(x0 + (STAGE.x1 - STAGE.x0) / 25, STAGE.y1 + .01, STAGE.z - 1), P(x0, STAGE.y1 + .01, STAGE.z - 1)], i % 2 ? '#d4213d' : '#ffffff'); }
  box(9.4, STAGE.y1, 10.8, STAGE.y1 + .35, 0, 6, '#8a5a35');
}
// speakers
for (const [x, y] of [[7.1, .1], [12.6, .1]]) thing(x + .5, y + .6, () => { box(x, y, x + .5, y + .6, STAGE.z, STAGE.z + 34, '#2b2b2b'); const p = P(x + .25, y + .6, STAGE.z + 24); c.fillStyle = '#555'; c.beginPath(); c.ellipse(p[0] - 4, p[1], 5, 6, 0, 0, 7); c.fill(); const p2 = P(x + .25, y + .6, STAGE.z + 10); c.beginPath(); c.ellipse(p2[0] - 4, p2[1], 7, 8, 0, 0, 7); c.fill(); });
// accordion on a chair
thing(8.8, 1.6, () => { box(7.8, .7, 8.6, 1.5, STAGE.z, STAGE.z + 14, '#8a5a35'); box(7.8, .7, 7.95, 1.5, STAGE.z + 14, STAGE.z + 34, '#8a5a35');
  const p = P(8.25, 1.1, STAGE.z + 26); c.save(); c.translate(p[0], p[1]);
  c.fillStyle = '#c8202f'; window.rrect(c, -16, -12, 12, 24, 3); c.fill(); window.rrect(c, 6, -12, 12, 24, 3); c.fill();
  for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#2b2b2b'; c.fillRect(-4 + i * 2, -11, 2, 22); }
  c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) c.fillRect(-14, -9 + i * 4.4, 8, 2.6); c.fillStyle = '#f4c430'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(12, -8 + i * 3.6, 1.2, 0, 7); c.fill(); }
  c.restore(); });
// drum kit with POLKA on the bass drum
thing(10.6, 1.5, () => { const p = P(10.1, .95, STAGE.z + 14); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(p[0], p[1], 15, 15, 0, 0, 7); c.fill(); c.strokeStyle = '#c8202f'; c.lineWidth = 3; c.stroke(); if (IT) text('ITALIA', p[0], p[1], '700 5.5px Fredoka, sans-serif', '#1f9a4a'); else text('POLKA', p[0], p[1], '700 6px Fredoka, sans-serif', '#c8202f');
  cyl(9.6, .6, STAGE.z, STAGE.z + 22, .22, '#c8202f'); cyl(10.6, .6, STAGE.z, STAGE.z + 20, .25, '#c8202f');
  for (const [x, y] of [[9.55, 1.4], [10.75, 1.3]]) { const a = P(x, y, STAGE.z), b = P(x, y, STAGE.z + 36); c.strokeStyle = '#9aa7b4'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.fillStyle = '#f4c430'; c.beginPath(); c.ellipse(b[0], b[1], 11, 3.5, 0, 0, 7); c.fill(); } });
// big upright bass
thing(12, 1.3, () => { const p = P(11.85, 1.05, STAGE.z); c.save(); c.translate(p[0], p[1]); c.fillStyle = '#a0522d'; c.beginPath(); c.ellipse(0, -14, 9, 12, 0, 0, 7); c.ellipse(0, -32, 7, 9, 0, 0, 7); c.fill(); c.fillStyle = '#2b1d14'; c.fillRect(-1.5, -62, 3, 34); c.beginPath(); c.ellipse(0, -20, 2, 4, 0, 0, 7); c.fill(); c.strokeStyle = '#f4f0e0'; c.lineWidth = .5; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i, -60); c.lineTo(i, -8); c.stroke(); } c.restore(); });
// microphone
thing(10.1, 2.2, () => { const a = P(10.1, 2.1, STAGE.z), b = P(10.1, 2.1, STAGE.z + 42); c.strokeStyle = '#3b3b3b'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.fillStyle = '#3b3b3b'; c.beginPath(); c.ellipse(a[0], a[1], 7, 3, 0, 0, 7); c.fill(); c.fillStyle = '#9aa7b4'; c.beginPath(); c.ellipse(b[0], b[1] - 3, 2.6, 4, 0, 0, 7); c.fill(); });
// flags on poles
function flag(x, y, us){ thing(x + .3, y + .3, () => { const a = P(x, y, 0), b = P(x, y, 118); c.fillStyle = '#6b4422'; c.beginPath(); c.ellipse(a[0], a[1], 7, 3.5, 0, 0, 7); c.fill(); c.strokeStyle = '#c9a24a'; c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.fillStyle = '#f4c430'; c.beginPath(); c.arc(b[0], b[1] - 2, 3, 0, 7); c.fill();
  c.save(); c.translate(b[0] + 1, b[1] + 4); const wave = Math.sin(performance.now() / 600 + x) * 2;
  if (!us && IT) { ['#1f9a4a', '#ffffff', '#d4213d'].forEach((col, k) => { c.fillStyle = col; c.fillRect(k * 10, wave * (k - 1) * .3, 10.3, 20); }); } else if (!us) { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(14, wave, 30, 0); c.lineTo(30, 10); c.quadraticCurveTo(14, 10 + wave, 0, 10); c.fill(); c.fillStyle = '#d4213d'; c.beginPath(); c.moveTo(0, 10); c.quadraticCurveTo(14, 10 + wave, 30, 10); c.lineTo(30, 20); c.quadraticCurveTo(14, 20 + wave, 0, 20); c.fill(); }
  else { for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#c8202f'; c.fillRect(0, i * 20 / 7, 30, 20 / 7 + .3); } c.fillStyle = '#2f4ea0'; c.fillRect(0, 0, 13, 11); c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) c.fillRect(2 + (i % 3) * 4, 2 + Math.floor(i / 3) * 4.5, 1.2, 1.2); }
  c.restore(); }); }
flag(6.5, .55, false); flag(13.7, .55, true);
// buffet table with the food
thing(5.6, 1.25, () => {
  box(1.4, .25, 5.6, 1.25, 0, 26, '#ffffff', 1.0);
  if (IT) {
  for (let i = 0; i < 14; i++) { const x0 = 1.4 + i * 4.2 / 14; poly([P(x0, 1.26, 26), P(x0 + .3, 1.26, 26), P(x0 + .15, 1.26, 20)], ['#1f9a4a', '#ffffff', '#d4213d'][i % 3]); }
  // a whole pizza
  { const p = P(2.0, .75, 27); c.fillStyle = '#d99a4e'; c.beginPath(); c.ellipse(p[0], p[1], 14, 7, 0, 0, 7); c.fill(); c.fillStyle = '#d64a2a'; c.beginPath(); c.ellipse(p[0], p[1], 11.5, 5.6, 0, 0, 7); c.fill(); c.fillStyle = '#f6dc7a'; c.beginPath(); c.ellipse(p[0] - 1, p[1] - .5, 9, 4.2, 0, 0, 7); c.fill();
    c.fillStyle = '#a8261c'; for (const [dx, dy] of [[-5, -1], [3, -2], [5, 2], [-2, 2.5], [0, -.5], [-7, 1.5]]) { c.beginPath(); c.ellipse(p[0] + dx, p[1] + dy, 1.8, 1, 0, 0, 7); c.fill(); } c.fillStyle = '#2f8f4b'; for (const [dx, dy] of [[-3, 0], [2, 1]]) { c.beginPath(); c.ellipse(p[0] + dx, p[1] + dy, 1.4, .7, .5, 0, 7); c.fill(); } }
  // a big bowl of spaghetti
  { ellipseAt(2.95, .75, 26.5, .36, .28, '#e8eef4'); const p = P(2.95, .75, 29); c.strokeStyle = '#f1cf7a'; c.lineWidth = 1; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(p[0] + Math.sin(i) * 3, p[1] + Math.cos(i * 2) * 1.2, 6 - i * .3, 2.5, i, 0, 5); c.stroke(); } c.fillStyle = '#c63a22'; c.beginPath(); c.ellipse(p[0], p[1] - 1, 4, 1.8, 0, 0, 7); c.fill(); c.fillStyle = '#7a3b22'; c.beginPath(); c.arc(p[0] - 2, p[1] - 2, 1.3, 0, 7); c.arc(p[0] + 2, p[1] - 1.6, 1.3, 0, 7); c.fill(); }
  // cannoli
  { ellipseAt(3.85, .75, 26.5, .34, .28, '#e8eef4'); for (let i = 0; i < 4; i++) { const p = P(3.72 + (i % 2) * .2, .66 + Math.floor(i / 2) * .16, 28.5); c.fillStyle = '#c98b3c'; window.rrect(c, p[0] - 5, p[1] - 1.8, 10, 3.6, 1.8); c.fill(); c.fillStyle = '#fff6e6'; c.beginPath(); c.arc(p[0] - 5, p[1], 1.9, 0, 7); c.arc(p[0] + 5, p[1], 1.9, 0, 7); c.fill(); c.fillStyle = '#2f8f4b'; c.beginPath(); c.arc(p[0] - 5.6, p[1], .6, 0, 7); c.arc(p[0] + 5.6, p[1], .6, 0, 7); c.fill(); } }
  // tiramisu
  { const p = P(4.65, .7, 26.5); c.fillStyle = '#f3e3c7'; c.fillRect(p[0] - 9, p[1] - 8, 18, 8); c.fillStyle = '#8a5a35'; c.fillRect(p[0] - 9, p[1] - 5, 18, 1.6); c.fillRect(p[0] - 9, p[1] - 2, 18, 1.6); c.fillStyle = '#6b4422'; c.beginPath(); c.ellipse(p[0], p[1] - 8, 9, 2.6, 0, 0, 7); c.fill(); }
  // espresso machine
  { box(5.12, .38, 5.48, .72, 26, 40, '#c0c7cf'); box(5.1, .36, 5.5, .74, 40, 42, '#9aa7b4'); const p = P(5.3, .72, 31); c.fillStyle = '#2b2b2b'; c.fillRect(p[0] - 3, p[1] - 4, 6, 2); c.fillStyle = '#fff'; c.fillRect(p[0] - 1.5, p[1] + 1, 3, 3); c.fillStyle = '#6b3a1e'; c.fillRect(p[0] - 1.2, p[1] + 1.4, 2.4, 1.2); }
  } else {
  for (let i = 0; i < 14; i++) { const x0 = 1.4 + i * 4.2 / 14; poly([P(x0, 1.26, 26), P(x0 + .3, 1.26, 26), P(x0 + .15, 1.26, 20)], i % 2 ? '#d4213d' : '#ffffff'); }
  // pierogi on a platter
  ellipseAt(2.0, .75, 26.5, .38, .3, '#e8eef4'); for (let i = 0; i < 7; i++) { const p = P(1.82 + (i % 3) * .15, .6 + Math.floor(i / 3) * .13, 28); c.fillStyle = '#f2dba4'; c.beginPath(); c.arc(p[0], p[1], 3.4, Math.PI, 0); c.closePath(); c.fill(); c.strokeStyle = '#d9b56e'; c.lineWidth = .6; c.stroke(); }
  // kielbasa
  ellipseAt(2.95, .75, 26.5, .36, .28, '#e8eef4'); for (let i = 0; i < 3; i++) { const p = P(2.85 + i * .12, .66 + i * .05, 28.5); c.strokeStyle = '#8a3b22'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(p[0], p[1] + 6, 8, Math.PI * 1.25, Math.PI * 1.75); c.stroke(); }
  // paczki
  ellipseAt(3.85, .75, 26.5, .34, .28, '#e8eef4'); for (let i = 0; i < 5; i++) { const p = P(3.72 + (i % 3) * .14, .64 + Math.floor(i / 3) * .16, 29); c.fillStyle = '#c98b3c'; c.beginPath(); c.arc(p[0], p[1], 3.6, 0, 7); c.fill(); c.fillStyle = '#ffffffcc'; c.beginPath(); c.arc(p[0] - .8, p[1] - 1.2, 1.6, 0, 7); c.fill(); }
  // babka cake
  const bp = P(4.65, .7, 26.5); c.fillStyle = '#b5652b'; c.beginPath(); c.ellipse(bp[0], bp[1] - 6, 10, 5, 0, 0, 7); c.fill(); c.fillRect(bp[0] - 10, bp[1] - 6, 20, 6); c.beginPath(); c.ellipse(bp[0], bp[1], 10, 5, 0, 0, Math.PI); c.fill(); c.fillStyle = '#fff6e6'; c.beginPath(); c.ellipse(bp[0], bp[1] - 7, 9, 4, 0, 0, 7); c.fill(); c.fillStyle = '#b5652b'; c.beginPath(); c.ellipse(bp[0], bp[1] - 7, 2.5, 1.3, 0, 0, 7); c.fill();
  // coffee urn
  cyl(5.3, .55, 26, 46, .14, '#c0c7cf'); const cp = P(5.3, .55, 48); c.fillStyle = '#2b2b2b'; c.beginPath(); c.arc(cp[0], cp[1] - 1, 2.5, 0, 7); c.fill();
  }
});
// the bar counter along the kitchen wall, with stools
thing(1.35, 6.1, () => { box(.25, 1.0, 1.35, 6.1, 0, 30, '#8a5a35'); box(.2, .95, 1.42, 6.15, 30, 33, '#5c3b1e', 1.2);
  for (let y = 1.4; y < 6; y += .9) poly([P(1.351, y, 6), P(1.351, y + .6, 6), P(1.351, y + .6, 24), P(1.351, y, 24)], '#6b4422');
  // a cash register and a tray of cups
  box(.45, 5.0, 1.05, 5.7, 33, 43, '#9aa7b4'); box(.5, 5.1, .8, 5.6, 43, 50, '#c0c7cf');
  for (let i = 0; i < 4; i++) cyl(.8, 1.5 + i * .3, 33, 39, .07, '#ffffff');
  const jp = P(.8, 3.3, 33); c.fillStyle = '#9fd6ef'; c.fillRect(jp[0] - 4, jp[1] - 14, 8, 14); c.fillStyle = '#f4b400'; c.fillRect(jp[0] - 4, jp[1] - 8, 8, 8);
});
for (const s of STOOLS) thing(s.x, s.y, () => { const a = P(s.x, s.y, 0), b = P(s.x, s.y, 20); c.strokeStyle = '#3b3b3b'; c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); cyl(s.x, s.y, 20, 23, .2, '#c8202f'); });
// piano
thing(17.3, 1.45, () => { box(14.9, .2, 17.3, .9, 0, 62, '#2b2121'); box(14.9, .9, 17.3, 1.45, 26, 34, '#2b2121'); box(14.95, .9, 17.25, 1.25, 34, 36, '#ffffff');
  for (let i = 0; i < 24; i++) if ([1, 3, 6, 8, 10].includes(i % 12)) { const p = P(14.95 + i * .1, 1.0, 36.5); c.fillStyle = '#111'; c.fillRect(p[0] - 1, p[1] - 1.5, 2, 3); }
  // candle holders and a photo on top
  cyl(15.3, .5, 62, 66, .1, '#f4c430'); cyl(16.9, .5, 62, 66, .1, '#f4c430'); const pp = P(16.1, .4, 62); c.fillStyle = '#8a5a35'; c.fillRect(pp[0] - 7, pp[1] - 15, 14, 14); c.fillStyle = '#fdf8ec'; c.fillRect(pp[0] - 5, pp[1] - 13, 10, 10);
  box(15.5, 1.7, 16.7, 2.1, 0, 18, '#2b2121'); });
// trophy case: one trophy per game, each with a nameplate for this week's champion (window.HALL.champs)
const TROPHY_SPOTS = [['chess', 18.55, 8], ['checkers', 19.95, 8], ['tictac', 18.55, 34], ['euchre', 19.95, 34], ['holdem', 19.25, 62]];
function trophy(x, z, s, icon){
  const p = P(x, .8, z); c.fillStyle = '#c99400'; c.fillRect(p[0] - 5 * s, p[1] - 3 * s, 10 * s, 3 * s); c.fillStyle = '#f4c430'; c.fillRect(p[0] - 3 * s, p[1] - 6 * s, 6 * s, 3 * s);
  c.fillRect(p[0] - 1.2 * s, p[1] - 10 * s, 2.4 * s, 4 * s);
  c.beginPath(); c.moveTo(p[0] - 7 * s, p[1] - 21 * s); c.lineTo(p[0] + 7 * s, p[1] - 21 * s); c.quadraticCurveTo(p[0] + 6 * s, p[1] - 10 * s, p[0], p[1] - 10 * s); c.quadraticCurveTo(p[0] - 6 * s, p[1] - 10 * s, p[0] - 7 * s, p[1] - 21 * s); c.fill();
  c.strokeStyle = '#f4c430'; c.lineWidth = 1.4 * s; c.beginPath(); c.arc(p[0] - 7 * s, p[1] - 17 * s, 3 * s, Math.PI * .5, Math.PI * 1.5); c.stroke(); c.beginPath(); c.arc(p[0] + 7 * s, p[1] - 17 * s, 3 * s, -Math.PI * .5, Math.PI * .5); c.stroke();
  c.font = `${7 * s}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(icon, p[0], p[1] - 16 * s);
}
thing(20.6, .8, () => { box(17.9, .1, 20.6, .8, 0, 96, '#6b4422'); poly([P(17.98, .81, 6), P(20.52, .81, 6), P(20.52, .81, 90), P(17.98, .81, 90)], '#cfe9f5cc');
  for (const z of [30, 58]) poly([P(17.98, .81, z), P(20.52, .81, z), P(20.52, .81, z + 2), P(17.98, .81, z + 2)], '#8a5a35');
  const champs = (window.HALL && window.HALL.champs) || {};
  for (const [kind, x, z] of TROPHY_SPOTS) {
    const ch = champs[kind], icon = ({chess: '♟', checkers: '●', tictac: '✕', euchre: '♠', holdem: '♦'})[kind];
    trophy(x, z + 6, ch ? 1.05 : .8, icon);
    // the nameplate: the champion's name and how many wins, or the game's name if nobody has won yet this week
    const p = P(x, .82, z + 3); c.save(); c.translate(p[0], p[1]); c.transform(1, .5, 0, 1, 0, 0);
    c.fillStyle = ch ? '#1f3550' : '#6b4422'; window.rrect(c, -20, -3, 40, 9, 2); c.fill();
    c.fillStyle = ch ? '#f4c430' : '#e9dcc0'; c.font = '700 4.6px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(ch ? (ch.name.length > 11 ? ch.name.slice(0, 10) + '…' : ch.name) + ' · ' + ch.n : ({chess: 'Chess', checkers: 'Checkers', tictac: 'Tic-Tac-Toe', euchre: 'Euchre', holdem: "Hold'em"})[kind], 0, 1.6);
    c.restore();
  }
});
// plants and the coat rack
for (const [x, y] of [[20.5, 3.0], [20.35, 15.35]]) thing(x, y, () => { cyl(x, y, 0, 14, .26, '#b5652b'); const p = P(x, y, 14); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; c.fillStyle = i % 2 ? '#2f8f4b' : '#3fa75b'; c.beginPath(); c.ellipse(p[0] + Math.cos(a) * 8, p[1] - 12 + Math.sin(a) * 5, 7, 11, a, 0, 7); c.fill(); } });
thing(.65, 11.25, () => { const a = P(.65, 11.25, 0), b = P(.65, 11.25, 80); c.strokeStyle = '#5c3b1e'; c.lineWidth = 3; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.fillStyle = '#5c3b1e'; c.beginPath(); c.ellipse(a[0], a[1], 8, 4, 0, 0, 7); c.fill();
  c.fillStyle = '#2f5aa8'; window.rrect(c, b[0] - 11, b[1] + 6, 10, 26, 4); c.fill(); c.fillStyle = '#c8202f'; window.rrect(c, b[0] + 1, b[1] + 4, 10, 30, 4); c.fill(); c.fillStyle = '#f4c430'; c.beginPath(); c.arc(b[0] + 6, b[1] + 2, 5, Math.PI, 0); c.fill(); });

// bocce balls on the terracotta court (Italian club only)
thing(10.5, 5.2, () => { if (!IT) return; for (const [x, y, col] of [[8.4, 3.8, '#d4213d'], [8.9, 4.4, '#d4213d'], [11.6, 3.6, '#1f9a4a'], [12.1, 4.9, '#1f9a4a'], [10.2, 4.3, '#ffffff']]) { const p = P(x, y, 0); c.fillStyle = '#0000002a'; c.beginPath(); c.ellipse(p[0], p[1], 5, 2.5, 0, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(p[0], p[1] - (col === '#ffffff' ? 2.5 : 4), col === '#ffffff' ? 2.5 : 4.2, 0, 7); c.fill(); c.fillStyle = '#ffffff66'; c.beginPath(); c.arc(p[0] - 1.2, p[1] - 5.2, 1.2, 0, 7); c.fill(); } });
/* ---------- Tables and chairs ---------- */
function chair(x, y, dx, dy, part){
  const z = 15, r = .22;
  const bx = x + Math.sign(Math.round(dx * 2)) * r, by = y + Math.sign(Math.round(dy * 2)) * r;
  if (part === 'back') { if (Math.abs(dx) > Math.abs(dy)) box(bx - .03, y - r, bx + .03, y + r, z, z + 22, '#8a5a35'); else box(x - r, by - .03, x + r, by + .03, z, z + 22, '#8a5a35'); poly([P(Math.abs(dx) > Math.abs(dy) ? bx : x - r * .6, Math.abs(dx) > Math.abs(dy) ? y - r * .6 : by, z + 16), P(Math.abs(dx) > Math.abs(dy) ? bx : x + r * .6, Math.abs(dx) > Math.abs(dy) ? y + r * .6 : by, z + 16), P(Math.abs(dx) > Math.abs(dy) ? bx : x + r * .6, Math.abs(dx) > Math.abs(dy) ? y + r * .6 : by, z + 20), P(Math.abs(dx) > Math.abs(dy) ? bx : x - r * .6, Math.abs(dx) > Math.abs(dy) ? y - r * .6 : by, z + 20)], '#c8202f'); return; }
  for (const [lx, ly] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const a = P(x + lx * r * .8, y + ly * r * .8, 0), b = P(x + lx * r * .8, y + ly * r * .8, z - 2); c.strokeStyle = '#5c3b1e'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
  box(x - r, y - r, x + r, y + r, z - 2, z, '#8a5a35');
  box(x - r + .02, y - r + .02, x + r - .02, y + r - .02, z, z + 2, '#c8202f', 1.0);
}
function tableTop(t, game){
  const z = 25;
  if (t.kind === 'sq') {
    for (const [lx, ly] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const a = P(t.x + lx * .6, t.y + ly * .6, 0), b = P(t.x + lx * .6, t.y + ly * .6, z); c.strokeStyle = '#3b3b3b'; c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    box(t.x - t.r, t.y - t.r, t.x + t.r, t.y + t.r, z - 2, z, '#2b2b2b');
    poly(floorQuad(t.x - t.r + .05, t.y - t.r + .05, t.x + t.r - .05, t.y + t.r - .05, z), '#2f7d4f');
  } else {
    cyl(t.x, t.y, 0, z - 3, .12, '#3b3b3b'); const f = P(t.x, t.y, 0); c.fillStyle = '#3b3b3b'; c.beginPath(); c.ellipse(f[0], f[1], 18, 9, 0, 0, 7); c.fill();
    cyl(t.x, t.y, z - 3, z, t.r, '#5c3b1e'); ellipseAt(t.x, t.y, z, t.r - .1, t.r - .1, '#2f7d4f');
  }
  const k = game && game.kind;
  if (!k) { // a deck of cards waiting
    const p = P(t.x, t.y, z); c.fillStyle = '#fff'; c.save(); c.translate(p[0], p[1]); c.scale(1, .5); c.rotate(Math.PI / 4); c.fillRect(-5, -7, 10, 14); c.fillStyle = '#c8202f'; c.fillRect(-4, -6, 8, 12); c.restore(); return; }
  if (k === 'chess' || k === 'checkers') {
    const n = 8, s = .9 / n, x0 = t.x - .45, y0 = t.y - .45;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) poly(floorQuad(x0 + i * s, y0 + j * s, x0 + (i + 1) * s, y0 + (j + 1) * s, z + .5), (i + j) % 2 ? (k === 'chess' ? '#8a5a35' : '#2b2b2b') : (k === 'chess' ? '#f1e3c2' : '#d4213d'));
    // a few pieces
    const pcs = game.mini || [];
    for (const [i, j, col] of pcs) { const p = P(x0 + (i + .5) * s, y0 + (j + .5) * s, z + 1); c.fillStyle = col; c.beginPath(); if (k === 'chess') { c.ellipse(p[0], p[1] - 2, 1.6, 3, 0, 0, 7); } else c.ellipse(p[0], p[1], 2.4, 1.3, 0, 0, 7); c.fill(); }
  } else if (k === 'tictac') {   // a little 3x3 grid with X's and O's
    const n = 3, s = .75 / n, x0 = t.x - .375, y0 = t.y - .375;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) poly(floorQuad(x0 + i * s + .01, y0 + j * s + .01, x0 + (i + 1) * s - .01, y0 + (j + 1) * s - .01, z + .5), '#fff8e8');
    for (const [i, j, col] of (game.mini || [])) { const p = P(x0 + (i + .5) * s, y0 + (j + .5) * s, z + 1); c.fillStyle = col; c.beginPath(); c.ellipse(p[0], p[1], 3.4, 1.9, 0, 0, 7); c.fill(); }
  } else {
    // cards and chips
    const cards = k === 'holdem' ? [[-.3, 0], [-.15, 0], [0, 0], [.15, 0], [.3, 0]].slice(0, game.board || 0) : [[-.1, -.05], [.1, .05], [0, .12], [.05, -.12]].slice(0, game.trick || 0);
    for (const [dx, dy] of cards) { const p = P(t.x + dx, t.y + dy, z + .5); c.save(); c.translate(p[0], p[1]); c.scale(1, .5); c.rotate(Math.PI / 4); c.fillStyle = '#fff'; c.fillRect(-3, -4.5, 6, 9); c.fillStyle = '#c8202f'; c.fillRect(-1, -1, 2, 2); c.restore(); }
    if (k === 'holdem') for (let i = 0; i < 5; i++) { const p = P(t.x + .05, t.y + .3, z + i * 1.2); c.fillStyle = ['#d9381e', '#2f6fd0', '#1f9a5a', '#2b2b2b', '#f4b400'][i]; c.beginPath(); c.ellipse(p[0], p[1], 3.5, 1.8, 0, 0, 7); c.fill(); }
    if (k === 'euchre') { const p = P(t.x - .35, t.y - .35, z + 1); c.save(); c.translate(p[0], p[1]); c.scale(1, .5); c.rotate(Math.PI / 4); c.fillStyle = '#fff'; c.fillRect(-3, -4.5, 6, 9); c.fillStyle = '#2f5aa8'; c.fillRect(-2.5, -4, 5, 8); c.restore(); }
  }
}
// chandeliers hang over the tables and the dance floor
const LIGHTS = [...TABLES.map(t => [t.x, t.y]), [10.1, 4.5]];
function drawLight(x, y){
  const z = 175, p = P(x, y, z), top = P(x, y, 215);
  c.strokeStyle = '#6b4422'; c.lineWidth = 1; c.beginPath(); c.moveTo(top[0], top[1]); c.lineTo(p[0], p[1] - 6); c.stroke();
  c.fillStyle = '#c9a24a'; c.beginPath(); c.ellipse(p[0], p[1], 16, 5, 0, 0, 7); c.fill();
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, lx = p[0] + Math.cos(a) * 15, ly = p[1] + Math.sin(a) * 5; c.fillStyle = '#fff6d8'; window.rrect(c, lx - 2, ly - 9, 4, 9, 1); c.fill(); c.fillStyle = '#ffd25a'; c.beginPath(); c.ellipse(lx, ly - 11, 2, 3, 0, 0, 7); c.fill(); }
  const g = c.createRadialGradient(p[0], p[1], 2, p[0], p[1], 42); g.addColorStop(0, '#fff3c466'); g.addColorStop(1, '#fff3c400'); c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], 42, 0, 7); c.fill();
}

/* ---------- Draw everything ---------- */
window.HALL = {W, D, WH, SLAB, TW, TH, P, toFloor, TABLES, STAGE, path, onStage, SPAWN: [2.2, 13.5],
  get style(){ return IT ? 'italian' : 'polish'; }, setStyle(st){ IT = st !== 'polish'; },
  bounds(){ const xs = [P(0, D)[0] - 20, P(W, 0)[0] + 20], ys = [P(0, 0, WH + 30)[1], P(W, D, -SLAB)[1] + 10]; return {x0: xs[0], x1: xs[1], y0: ys[0], y1: ys[1]}; },
  free(x, y){ return free(...cellOf(x, y)); },
  /* people: [{x, y, draw()}], tableGames: {T1: {kind, ...}} */
  draw(ctx, people, tableGames, sitters){
    c = ctx;
    drawWalls(); drawFloor(); drawStage();
    const list = THINGS.map(t => ({d: t.d, draw: t.draw}));
    for (const t of TABLES) {
      const g = tableGames[t.id];
      t.seats.forEach(s => { const d = s.x + s.y; list.push({d: d - .3, draw: () => chair(s.x, s.y, s.dx, s.dy)}); list.push({d: s.behind ? d - .25 : d + .35, draw: () => chair(s.x, s.y, s.dx, s.dy, 'back')}); });
      list.push({d: t.x + t.y + (t.kind === 'round' ? .1 : 0), draw: () => tableTop(t, g)});
    }
    for (const p of people) list.push({d: p.d != null ? p.d : p.x + p.y + .05, draw: p.draw});
    list.sort((a, b) => a.d - b.d);
    for (const it of list) it.draw();
  }
};
})();
