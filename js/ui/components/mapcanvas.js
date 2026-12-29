// Dessin d'un plan de donjon sur un canvas (écran Plans, export PNG, impression).
import { cellAt, noteNumbers, portalLetters, mapView, cellsIn, wallEdges, wallCorners, doorSide, TERRAINS } from '../../data/maps.js';
import { skinFor, loadSkin } from './textures.js';
import { PROPS, drawProp } from './mapprops.js';

const INK = '#1d2329', ROCK = '#39424b', FLOOR = '#f6f0e2', GRID = '#cfc5b0', GOLD = '#b8862e', RED = '#a3382e', WOOD = '#a9793f';
const COLOR = Object.fromEntries(TERRAINS.map((t) => [t.id, t.color]));
const IN_WALL = ['door', 'locked', 'secret', 'portcullis', 'window']; // symboles orientés selon le mur

function text(g, str, cx, cy, size, color = INK, font = 'system-ui, sans-serif') {
  g.fillStyle = color; g.font = `700 ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(str, cx, cy + size * 0.06);
}

function drawSymbol(g, k, cx, cy, s, num, m, x, y, wallAcross = null, skin = null) {
  const across = IN_WALL.includes(k) && (wallAcross ?? (m ? !cellAt(m, x - 1, y) && !cellAt(m, x + 1, y) && !(!cellAt(m, x, y - 1) && !cellAt(m, x, y + 1)) : false));
  if (skin && PROPS.includes(k)) { drawProp(g, k, cx, cy, s, skin, across); return; } // dans les matières de l'ambiance
  g.save();
  g.lineWidth = Math.max(1.5, s / 12); g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round';
  const r = s * 0.32;
  const circle = (rad, fill, stroke = true) => { g.beginPath(); g.arc(cx, cy, rad, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) g.stroke(); };
  const box = (w, h, fill) => { g.fillStyle = fill; g.fillRect(cx - w / 2, cy - h / 2, w, h); g.strokeRect(cx - w / 2, cy - h / 2, w, h); };
  const line = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 4) { g.moveTo(cx + p[i] * s, cy + p[i + 1] * s); g.lineTo(cx + p[i + 2] * s, cy + p[i + 3] * s); } g.stroke(); };
  if (IN_WALL.includes(k)) {
    // dans un mur horizontal (passage nord-sud) si la roche est à gauche et à droite
    if (across) { g.translate(cx, cy); g.rotate(Math.PI / 2); g.translate(-cx, -cy); }
    if (k === 'door') box(s * 0.3, s * 0.7, '#fff');
    else if (k === 'locked') { box(s * 0.3, s * 0.7, '#fff'); circle(s * 0.07, INK, false); }
    else if (k === 'secret') { box(s * 0.3, s * 0.7, FLOOR); if (across) { g.translate(cx, cy); g.rotate(-Math.PI / 2); g.translate(-cx, -cy); } text(g, 'S', cx, cy, s * 0.5, INK, 'Georgia, serif'); }
    else if (k === 'portcullis') { line(0, -0.4, 0, 0.4); for (const d of [-0.3, -0.1, 0.1, 0.3]) { g.beginPath(); g.arc(cx, cy + d * s, s * 0.06, 0, 7); g.fill(); } }
    else if (k === 'window') { g.lineWidth = Math.max(1.5, s / 14); line(-0.08, -0.38, -0.08, 0.38, 0.08, -0.38, 0.08, 0.38); }
  } else if (k === 'stairs') {
    for (let i = 0; i < 5; i++) { const yy = -0.36 + i * 0.18, half = 0.38 - i * 0.06; line(-half, yy, half, yy); }
  } else if (k === 'trapdoor') { box(s * 0.6, s * 0.6, '#fff'); g.lineWidth = Math.max(1, s / 18); line(-0.3, -0.3, 0.3, 0.3); }
  else if (k === 'pillar') circle(r * 0.8, INK, false);
  else if (k === 'statue') { circle(r, '#fff'); g.fillStyle = INK; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.35 : r * 0.8; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.fill(); }
  else if (k === 'altar') { box(s * 0.72, s * 0.44, '#fff'); line(0, -0.14, 0, 0.14, -0.1, -0.05, 0.1, -0.05); }
  else if (k === 'fountain') { circle(r, '#fff'); circle(r * 0.6, COLOR.water); }
  else if (k === 'table') box(s * 0.7, s * 0.44, WOOD);
  else if (k === 'bed') { box(s * 0.46, s * 0.74, '#fff'); line(-0.23, -0.2, 0.23, -0.2); }
  else if (k === 'barrel') { circle(r * 0.85, WOOD); line(-0.2, 0, 0.2, 0); }
  else if (k === 'fire') { circle(r, COLOR.lava); circle(r * 0.45, RED, false); }
  else if (k === 'lever') { g.lineWidth = Math.max(2, s / 9); line(-0.22, 0.24, 0.16, -0.2); g.beginPath(); g.arc(cx + 0.16 * s, cy - 0.2 * s, s * 0.1, 0, 7); g.fill(); line(-0.3, 0.3, 0.02, 0.3); }
  else if (k === 'trap') { g.strokeStyle = RED; g.lineWidth = Math.max(2, s / 9); line(-0.32, -0.32, 0.32, 0.32, 0.32, -0.32, -0.32, 0.32); }
  else if (k === 'treasure') { g.fillStyle = GOLD; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.closePath(); g.fill(); g.stroke(); }
  else if (k === 'monster' || k === 'npc') { circle(r, k === 'monster' ? RED : '#2f5f8a', false); text(g, k === 'monster' ? 'M' : 'P', cx, cy, s * 0.42, '#fff'); }
  else if (k === 'entry') { g.fillStyle = '#2f7a40'; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r * 0.8); g.lineTo(cx - r, cy + r * 0.8); g.closePath(); g.fill(); g.stroke(); }
  else if (k === 'portal') { g.fillStyle = GOLD; g.beginPath(); g.roundRect(cx - s * 0.38, cy - s * 0.38, s * 0.76, s * 0.76, s * 0.14); g.fill(); g.stroke(); text(g, String(num ?? 'A'), cx, cy, s * 0.5); }
  else if (k === 'note') { g.strokeStyle = GOLD; g.lineWidth = Math.max(2, s / 10); circle(r * 1.1, '#fff'); text(g, String(num ?? '1'), cx, cy, s * (num > 9 ? 0.4 : 0.5)); }
  g.restore();
}

// Connecteur entre deux points : trait pointillé doré cerné de sombre, avec une pastille à chaque bout.
function drawLink(g, ax, ay, bx, by, r) {
  g.save(); g.lineCap = 'round';
  for (const [color, width, dash] of [[INK, r * 0.9, []], [GOLD, r * 0.5, [r * 0.9, r * 0.9]]]) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  }
  g.setLineDash([]);
  for (const [x, y] of [[ax, ay], [bx, by]]) { g.beginPath(); g.arc(x, y, r * 0.75, 0, 7); g.fillStyle = GOLD; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1.5, r * 0.25); g.stroke(); }
  g.restore();
}

// Arêtes bout à bout réunies en longs traits : [x, y, d, longueur]. Bien plus rapide à tracer.
function wallRuns(edges) {
  const lines = new Map();
  for (const e of edges) { const k = e.d + (e.d === 'h' ? e.y : e.x); if (!lines.has(k)) lines.set(k, { d: e.d, at: e.d === 'h' ? e.y : e.x, from: [] }); lines.get(k).from.push(e.d === 'h' ? e.x : e.y); }
  const out = [];
  for (const { d, at, from } of lines.values()) {
    from.sort((a, b) => a - b);
    for (let i = 0; i < from.length;) { let j = i + 1; while (j < from.length && from[j] === from[j - 1] + 1) j++; out.push(d === 'h' ? [from[i], at, d, j - i] : [at, from[i], d, j - i]); i = j; }
  }
  return out;
}
function strokeRuns(g, runs, cell, d = 0) {
  g.beginPath();
  for (const [x, y, dir, n] of runs) { const px = x * cell + d, py = y * cell + d; g.moveTo(px, py); g.lineTo(px + (dir === 'h' ? n * cell : 0), py + (dir === 'v' ? n * cell : 0)); }
  g.stroke();
}

// Murs texturés : ombre portée, contour sombre, matière, puis une pierre à chaque angle détecté.
function drawWalls(g, edges, cell, skin) {
  const w = cell * 0.3;
  const runs = wallRuns(edges); const path = (d = 0) => strokeRuns(g, runs, cell, d);
  g.save(); g.lineCap = 'square';
  g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = w; path(cell * 0.1);
  g.strokeStyle = '#141416'; g.lineWidth = w + Math.max(1.5, cell / 14); path();
  g.strokeStyle = skin('wall'); g.lineWidth = w; path();
  const r = cell * 0.22, b = Math.max(1, cell / 22);
  for (const c of wallCorners(edges)) {
    if (c.step) continue;
    const x = c.x * cell, y = c.y * cell;
    g.fillStyle = skin('wall'); g.fillRect(x - r, y - r, r * 2, r * 2);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x - r, y - r, r * 2, r * 2);
    g.lineWidth = b; g.lineCap = 'butt';
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x - r + b, y + r - b); g.lineTo(x - r + b, y - r + b); g.lineTo(x + r - b, y - r + b); g.stroke();
    g.strokeStyle = '#141416'; g.strokeRect(x - r, y - r, r * 2, r * 2);
  }
  g.restore();
}

// Bord d'un terrain (eau, lave, fosse…) là où il touche un autre terrain.
function drawShores(g, m, cell, cells) {
  g.save(); g.lineCap = 'round'; g.lineWidth = Math.max(1.5, cell / 9); g.strokeStyle = 'rgba(20,18,16,.38)'; g.beginPath();
  for (const [x, y, v] of cells) {
    const e = cellAt(m, x + 1, y), s = cellAt(m, x, y + 1);
    if (e && e !== v) { g.moveTo((x + 1) * cell, y * cell); g.lineTo((x + 1) * cell, (y + 1) * cell); }
    if (s && s !== v) { g.moveTo(x * cell, (y + 1) * cell); g.lineTo((x + 1) * cell, (y + 1) * cell); }
  }
  g.stroke(); g.restore();
}

// Motif d'un terrain dans sa case (en plus de la couleur de fond).
function drawTerrain(g, v, px, py, c) {
  g.fillStyle = COLOR[v] || FLOOR; g.fillRect(px, py, c, c);
  if (v === 'pit') { g.fillStyle = '#4a4f55'; g.fillRect(px + c * 0.18, py + c * 0.18, c * 0.64, c * 0.64); }
  else if (v === 'rubble') { g.fillStyle = '#8c8372'; for (const [dx, dy, r] of [[0.28, 0.3, 0.09], [0.66, 0.42, 0.12], [0.4, 0.72, 0.1]]) { g.beginPath(); g.arc(px + dx * c, py + dy * c, r * c, 0, 7); g.fill(); } }
  else if (v === 'water' || v === 'lava') { g.strokeStyle = v === 'water' ? '#7fb0d0' : '#d2703a'; g.lineWidth = 1; g.beginPath(); g.moveTo(px + c * 0.2, py + c * 0.55); g.quadraticCurveTo(px + c * 0.35, py + c * 0.35, px + c * 0.5, py + c * 0.55); g.quadraticCurveTo(px + c * 0.65, py + c * 0.75, px + c * 0.8, py + c * 0.55); g.stroke(); }
  else if (v === 'grass') { g.strokeStyle = '#7fa35a'; g.lineWidth = 1; g.beginPath(); for (const dx of [0.3, 0.5, 0.7]) { g.moveTo(px + dx * c, py + c * 0.7); g.lineTo(px + (dx + 0.05) * c, py + c * 0.4); } g.stroke(); }
}

export function drawToolIcon(cv, m = null) {
  const g = cv.getContext('2d'); const skin = skinFor(g, m, cv.width - 20); const k = cv.dataset.icon; const S = cv.width;
  const line = getComputedStyle(cv).color; // encre du thème : claire la nuit, foncée le jour
  g.clearRect(0, 0, S, S);
  g.strokeStyle = line; g.lineWidth = 3; g.lineCap = 'round';
  const frame = (x, y, w, h) => { g.fillStyle = FLOOR; g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); };
  if (k in COLOR) { if (skin) { g.fillStyle = skin(k); g.fillRect(10, 10, S - 20, S - 20); } else drawTerrain(g, k, 10, 10, S - 20); g.strokeRect(10, 10, S - 20, S - 20); }
  else if (k === 'room') frame(6, 14, S - 12, S - 28);
  else if (k === 'round') { g.fillStyle = FLOOR; g.beginPath(); g.ellipse(S / 2, S / 2, S / 2 - 6, S / 2 - 12, 0, 0, 7); g.fill(); g.stroke(); }
  else if (k === 'link') { drawLink(g, 12, S - 14, S - 12, 14, 9); }
  else if (k === 'corridor') { g.strokeStyle = line; g.lineWidth = 16; g.lineCap = 'butt'; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(4, 16); g.lineTo(S - 16, 16); g.lineTo(S - 16, S - 4); g.stroke(); g.strokeStyle = FLOOR; g.lineWidth = 10; g.stroke(); }
  else if (k === 'select') { // cadre de sélection et poignées
    g.setLineDash([6, 5]); g.strokeRect(10, 10, S - 20, S - 20); g.setLineDash([]);
    for (const [x, y] of [[10, 10], [S - 10, 10], [10, S - 10], [S - 10, S - 10]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fillStyle = GOLD; g.fill(); g.stroke(); }
  } else if (k === 'erase' || k === 'wipe') {
    g.fillStyle = ROCK; g.fillRect(10, 10, S - 20, S - 20);
    if (k === 'wipe') { g.setLineDash([5, 5]); g.strokeStyle = GOLD; g.strokeRect(5, 5, S - 10, S - 10); g.setLineDash([]); }
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 20); g.lineTo(S - 20, S - 20); g.moveTo(S - 20, 20); g.lineTo(20, S - 20); g.stroke();
  } else if (k === 'pan') {
    g.lineWidth = 4; g.beginPath(); g.moveTo(S / 2, 8); g.lineTo(S / 2, S - 8); g.moveTo(8, S / 2); g.lineTo(S - 8, S / 2); g.stroke();
    for (const [a, b, c, d] of [[S / 2, 8, -7, 8], [S / 2, 8, 7, 8], [S / 2, S - 8, -7, -8], [S / 2, S - 8, 7, -8]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(a + c, b + d); g.stroke(); }
  } else { g.fillStyle = skin ? skin('floor') : FLOOR; g.fillRect(4, 4, S - 8, S - 8); drawSymbol(g, k, S / 2, S / 2, S - 8, 1, null, 0, 0, null, skin); }
}

// Forme en cours de tracé : cases surlignées et étiquette de dimension, toujours lisible dans le plan.
function drawPreview(g, p, cell, clip) {
  const wipe = p.shape === 'wipe';
  g.fillStyle = wipe ? 'rgba(163,56,46,.4)' : 'rgba(212,166,86,.45)';
  let ax = Infinity, ay = Infinity, bx = -Infinity, by = -Infinity;
  for (const [x, y] of p.cells) { g.fillRect(x * cell, y * cell, cell, cell); ax = Math.min(ax, x); ay = Math.min(ay, y); bx = Math.max(bx, x); by = Math.max(by, y); }
  if (bx === -Infinity) return;
  if (p.shape === 'link' && p.cells.length === 2) { const [a, b] = p.cells; drawLink(g, (a[0] + 0.5) * cell, (a[1] + 0.5) * cell, (b[0] + 0.5) * cell, (b[1] + 0.5) * cell, cell * 0.3); }
  g.strokeStyle = wipe ? RED : GOLD; g.lineWidth = 2; g.setLineDash([6, 4]);
  g.strokeRect(ax * cell, ay * cell, (bx - ax + 1) * cell, (by - ay + 1) * cell); g.setLineDash([]);
  g.font = '700 13px system-ui, sans-serif';
  const tw = g.measureText(p.label).width + 14, th = 24;
  let lx = (ax + bx + 1) * cell / 2 - tw / 2, ly = ay * cell - th - 6;
  if (ly < clip.y0 + 2) ly = (by + 1) * cell + 6;            // pas de place au-dessus : en dessous
  if (ly + th > clip.y1 - 2) ly = Math.max(clip.y0 + 4, ay * cell + 4);          // ni en dessous : à l'intérieur
  lx = Math.max(clip.x0 + 2, Math.min(clip.x1 - tw - 2, lx));
  g.fillStyle = INK; g.beginPath(); g.roundRect(lx, ly, tw, th, 6); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.label, lx + tw / 2, ly + th / 2 + 1);
}


// Poignées d'une salle sélectionnée : coins et milieux de côtés, [sens x, sens y, x, y] en cases.
export function handlesOf(b) {
  const xs = [b.x0, (b.x0 + b.x1 + 1) / 2, b.x1 + 1], ys = [b.y0, (b.y0 + b.y1 + 1) / 2, b.y1 + 1];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]].map(([hx, hy]) => [hx, hy, xs[hx + 1], ys[hy + 1]]);
}

// Calque au-dessus du plan : tracé ou déplacement en cours, salle sélectionnée. Redessiné seul, sans
// toucher au plan : le geste reste fluide même sur un très grand donjon.
// clip : partie visible, en pixels du calque, où garder l'étiquette de dimension.
export function drawOverlay(canvas, view, cell, { preview = null, selection = null, clip }, scale = window.devicePixelRatio || 1) {
  const W = view.cols * cell, H = view.rows * cell;
  const w = Math.round(W * scale), h = Math.round(H * scale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; }
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(scale, 0, 0, scale, 0, 0);
  if (selection) {
    g.save(); g.translate(-view.x * cell, -view.y * cell);
    const has = new Set(selection.cells.map(([x, y]) => x + ',' + y));
    g.fillStyle = 'rgba(232,184,84,.22)'; g.beginPath();
    for (const [x, y] of selection.cells) g.rect(x * cell, y * cell, cell, cell);
    g.fill();
    g.beginPath(); // contour de la sélection
    for (const [x, y] of selection.cells) {
      const px = x * cell, py = y * cell;
      if (!has.has(x + ',' + (y - 1))) { g.moveTo(px, py); g.lineTo(px + cell, py); }
      if (!has.has(x + ',' + (y + 1))) { g.moveTo(px, py + cell); g.lineTo(px + cell, py + cell); }
      if (!has.has((x - 1) + ',' + y)) { g.moveTo(px, py); g.lineTo(px, py + cell); }
      if (!has.has((x + 1) + ',' + y)) { g.moveTo(px + cell, py); g.lineTo(px + cell, py + cell); }
    }
    g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#f2c65e'; g.lineWidth = 3; g.stroke();
    if (selection.box) for (const [, , x, y] of handlesOf(selection.box)) { g.beginPath(); g.arc(x * cell, y * cell, 8, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); }
    g.restore();
  }
  if (preview) drawPreview(g, { ...preview, cells: preview.cells.map(([x, y]) => [x - view.x, y - view.y]) }, cell, clip || { x0: 0, y0: 0, x1: W, y1: H });
}

// view : zone affichée { x, y, cols, rows } en cases (par défaut le dessin et une case de marge).
// region : ne redessine que cette partie d'un canvas déjà dessiné avec la même vue (case peinte…).
// plain : dessin au trait quelle que soit l'ambiance (impression en noir et blanc)
// pixels : surface maximale de l'image
export function drawMap(canvas, m, cell, { view = mapView(m, { minCols: 8, minRows: 6 }), region = null, scale = window.devicePixelRatio || 1, plain = false, pixels = 4e7 } = {}) {
  const W = view.cols * cell, H = view.rows * cell;
  // un très grand plan reste dessinable : la finesse baisse avant la limite des navigateurs
  const max = Math.min(16000 / W, 16000 / H, Math.sqrt(pixels / (W * H)));
  if (scale > max) scale = cell * max > 2 ? Math.floor(cell * max) / cell : max; // cases d'un nombre entier de pixels : image nette
  const g = canvas.getContext('2d');
  if (!region) {
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  }
  const area = region || view;
  g.save();
  if (region) { // bords au pixel près, pour ne laisser aucune couture
    const k = cell * scale, x = Math.floor((region.x - view.x) * k), y = Math.floor((region.y - view.y) * k);
    g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(x, y, Math.ceil(region.cols * k) + 1, Math.ceil(region.rows * k) + 1); g.clip();
  }
  g.setTransform(scale, 0, 0, scale, 0, 0);
  const skin = plain ? null : skinFor(g, m, cell);
  const toPlan = () => g.setTransform(scale, 0, 0, scale, -view.x * cell * scale, -view.y * cell * scale); // coordonnées du plan
  if (skin) { // roche texturée, calée sur les cases du plan
    toPlan(); g.fillStyle = skin('rock'); g.fillRect((area.x - 1) * cell, (area.y - 1) * cell, (area.cols + 2) * cell, (area.rows + 2) * cell);
  } else { // roche pleine, hachurée
    g.fillStyle = ROCK; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
    const i0 = -H - (((view.x - view.y) * cell - H) % 8 + 8) % 8; // hachures calées sur le plan
    g.beginPath(); for (let i = i0; i < W; i += 8) { g.moveTo(i, 0); g.lineTo(i + H, H); } g.stroke();
    toPlan();
  }
  // seules les cases visibles sont dessinées, avec la marge qu'il faut pour reconnaître les angles
  const near = { x: area.x - 4, y: area.y - 4, cols: area.cols + 8, rows: area.rows + 8 };
  const cells = cellsIn(m, near);
  if (skin) { // un seul remplissage par matière
    const byKind = new Map();
    for (const c of cells) { if (!byKind.has(c[2])) byKind.set(c[2], []); byKind.get(c[2]).push(c); }
    for (const [v, list] of byKind) {
      g.fillStyle = skin(v);
      const has = new Set(list.map(([x, y]) => x + ',' + y));
      for (const [x, y] of list) { // cases voisines réunies en bandes
        if (has.has((x - 1) + ',' + y)) continue;
        let n = 1; while (has.has((x + n) + ',' + y)) n++;
        g.fillRect(x * cell, y * cell, n * cell, cell);
      }
    }
  } else for (const [x, y, v] of cells) drawTerrain(g, v, x * cell, y * cell, cell);
  g.strokeStyle = skin ? 'rgba(0,0,0,.2)' : GRID; g.lineWidth = 1; g.beginPath();
  for (const [x, y] of cells) g.rect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1);
  g.stroke();
  // murs : autour du sol, et entre deux pièces collées l'une à l'autre
  const edges = wallEdges(m, near);
  if (skin) { drawShores(g, m, cell, cells); drawWalls(g, edges, cell, skin); } else {
    g.strokeStyle = INK; g.lineWidth = Math.max(2, cell / 8); g.lineCap = 'square';
    strokeRuns(g, wallRuns(edges), cell);
  }
  for (const l of m.links) drawLink(g, (l.x0 + 0.5) * cell, (l.y0 + 0.5) * cell, (l.x1 + 0.5) * cell, (l.y1 + 0.5) * cell, cell * 0.3);
  const nums = noteNumbers(m), letters = portalLetters(m);
  for (const t of m.tokens) {
    if (t.x < near.x || t.y < near.y || t.x >= near.x + near.cols || t.y >= near.y + near.rows) continue;
    // porte contre un mur : dessinée dans ce mur
    const side = doorSide(m, t);
    const off = { e: [0.5, 0], w: [-0.5, 0], s: [0, 0.5], n: [0, -0.5] }[side] || [0, 0];
    drawSymbol(g, t.k, (t.x + 0.5 + off[0]) * cell, (t.y + 0.5 + off[1]) * cell, cell, nums.get(t.id) ?? letters.get(t.id), m, t.x, t.y, side ? side === 'n' || side === 's' : null, skin);
  }
  g.restore();
}

// Vignette d'une ambiance : une petite salle avec un angle, une porte et de l'eau.
export function drawAmbience(cv) {
  const { width, height } = cv; const cells = {};
  for (let y = 0; y < 4; y++) for (let x = 0; x < 7; x++) if (y > 0 || x < 4) cells[x + ',' + y] = x > 4 && y > 1 ? 'water' : 'floor';
  const m = { ambience: cv.dataset.ambience, cells, links: [], rooms: Object.fromEntries(Object.keys(cells).map((k) => [k, +k.split(',')[0] < 3 ? 'a' : 'b'])), tokens: [{ id: 'd', k: 'door', x: 2, y: 2, label: '' }] };
  drawMap(cv, m, 24, { view: { x: -0.5, y: -0.5, cols: 8, rows: 5 }, scale: Math.min(width / 192, height / 120) });
  cv.style.width = cv.style.height = '';
  loadSkin(m)?.then(() => { if (cv.isConnected) drawAmbience(cv); });
}

// État de l'éditeur, lu dans ctx.ui (partagé entre l'écran et les actions des plans).
export const currentMap = ({ db, ui }) => db.maps.find((m) => m.id === ui.mapId) || db.maps[0] || null;
// Par défaut « Déplacer » : rien ne se dessine tant qu'un outil n'a pas été choisi.
export const currentTool = ({ ui }) => ui.mapTool || 'pan';
// taille d'une case à l'écran, en pixels (zoom)
export const CELL_MIN = 6, CELL_MAX = 48;
export const cellSize = ({ ui }) => ui.mapCell || (window.innerWidth < 760 ? 26 : 24);
