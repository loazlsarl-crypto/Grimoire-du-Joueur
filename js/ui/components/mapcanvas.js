// Dessin d'un plan de donjon sur un canvas (écran Plans, export PNG, impression).
import { cellAt, noteNumbers, portalLetters, mapView, roomWalls, doorSide, TERRAINS } from '../../data/maps.js';

const INK = '#1d2329', ROCK = '#39424b', FLOOR = '#f6f0e2', GRID = '#cfc5b0', GOLD = '#b8862e', RED = '#a3382e', WOOD = '#a9793f';
const COLOR = Object.fromEntries(TERRAINS.map((t) => [t.id, t.color]));
const IN_WALL = ['door', 'locked', 'secret', 'portcullis', 'window']; // symboles orientés selon le mur

function text(g, str, cx, cy, size, color = INK, font = 'system-ui, sans-serif') {
  g.fillStyle = color; g.font = `700 ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(str, cx, cy + size * 0.06);
}

function drawSymbol(g, k, cx, cy, s, num, m, x, y, wallAcross = null) {
  g.save();
  g.lineWidth = Math.max(1.5, s / 12); g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round';
  const r = s * 0.32;
  const circle = (rad, fill, stroke = true) => { g.beginPath(); g.arc(cx, cy, rad, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) g.stroke(); };
  const box = (w, h, fill) => { g.fillStyle = fill; g.fillRect(cx - w / 2, cy - h / 2, w, h); g.strokeRect(cx - w / 2, cy - h / 2, w, h); };
  const line = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 4) { g.moveTo(cx + p[i] * s, cy + p[i + 1] * s); g.lineTo(cx + p[i + 2] * s, cy + p[i + 3] * s); } g.stroke(); };
  if (IN_WALL.includes(k)) {
    // dans un mur horizontal (passage nord-sud) si la roche est à gauche et à droite
    const across = wallAcross ?? (m ? !cellAt(m, x - 1, y) && !cellAt(m, x + 1, y) && !(!cellAt(m, x, y - 1) && !cellAt(m, x, y + 1)) : false);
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

// Motif d'un terrain dans sa case (en plus de la couleur de fond).
function drawTerrain(g, v, px, py, c) {
  g.fillStyle = COLOR[v] || FLOOR; g.fillRect(px, py, c, c);
  if (v === 'pit') { g.fillStyle = '#4a4f55'; g.fillRect(px + c * 0.18, py + c * 0.18, c * 0.64, c * 0.64); }
  else if (v === 'rubble') { g.fillStyle = '#8c8372'; for (const [dx, dy, r] of [[0.28, 0.3, 0.09], [0.66, 0.42, 0.12], [0.4, 0.72, 0.1]]) { g.beginPath(); g.arc(px + dx * c, py + dy * c, r * c, 0, 7); g.fill(); } }
  else if (v === 'water' || v === 'lava') { g.strokeStyle = v === 'water' ? '#7fb0d0' : '#d2703a'; g.lineWidth = 1; g.beginPath(); g.moveTo(px + c * 0.2, py + c * 0.55); g.quadraticCurveTo(px + c * 0.35, py + c * 0.35, px + c * 0.5, py + c * 0.55); g.quadraticCurveTo(px + c * 0.65, py + c * 0.75, px + c * 0.8, py + c * 0.55); g.stroke(); }
  else if (v === 'grass') { g.strokeStyle = '#7fa35a'; g.lineWidth = 1; g.beginPath(); for (const dx of [0.3, 0.5, 0.7]) { g.moveTo(px + dx * c, py + c * 0.7); g.lineTo(px + (dx + 0.05) * c, py + c * 0.4); } g.stroke(); }
}

export function drawToolIcon(cv) {
  const g = cv.getContext('2d'); const k = cv.dataset.icon; const S = cv.width;
  g.clearRect(0, 0, S, S);
  g.strokeStyle = INK; g.lineWidth = 3; g.lineCap = 'round';
  const frame = (x, y, w, h) => { g.fillStyle = FLOOR; g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); };
  if (k in COLOR) { drawTerrain(g, k, 10, 10, S - 20); g.strokeRect(10, 10, S - 20, S - 20); }
  else if (k === 'room') frame(6, 14, S - 12, S - 28);
  else if (k === 'round') { g.fillStyle = FLOOR; g.beginPath(); g.ellipse(S / 2, S / 2, S / 2 - 6, S / 2 - 12, 0, 0, 7); g.fill(); g.stroke(); }
  else if (k === 'link') { drawLink(g, 12, S - 14, S - 12, 14, 9); }
  else if (k === 'corridor') { g.strokeStyle = INK; g.lineWidth = 16; g.lineCap = 'butt'; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(4, 16); g.lineTo(S - 16, 16); g.lineTo(S - 16, S - 4); g.stroke(); g.strokeStyle = FLOOR; g.lineWidth = 10; g.stroke(); }
  else if (k === 'erase' || k === 'wipe') {
    g.fillStyle = ROCK; g.fillRect(10, 10, S - 20, S - 20);
    if (k === 'wipe') { g.setLineDash([5, 5]); g.strokeStyle = GOLD; g.strokeRect(5, 5, S - 10, S - 10); g.setLineDash([]); }
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 20); g.lineTo(S - 20, S - 20); g.moveTo(S - 20, 20); g.lineTo(20, S - 20); g.stroke();
  } else if (k === 'pan') {
    g.lineWidth = 4; g.beginPath(); g.moveTo(S / 2, 8); g.lineTo(S / 2, S - 8); g.moveTo(8, S / 2); g.lineTo(S - 8, S / 2); g.stroke();
    for (const [a, b, c, d] of [[S / 2, 8, -7, 8], [S / 2, 8, 7, 8], [S / 2, S - 8, -7, -8], [S / 2, S - 8, 7, -8]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(a + c, b + d); g.stroke(); }
  } else { g.fillStyle = FLOOR; g.fillRect(4, 4, S - 8, S - 8); drawSymbol(g, k, S / 2, S / 2, S - 8, 1, null); }
}

// Forme en cours de tracé : cases surlignées et étiquette de dimension, toujours lisible dans le plan.
function drawPreview(g, p, cell, W, H) {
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
  if (ly < 2) ly = (by + 1) * cell + 6;            // pas de place au-dessus : en dessous
  if (ly + th > H - 2) ly = ay * cell + 4;          // ni en dessous : à l'intérieur
  lx = Math.max(2, Math.min(W - tw - 2, lx));
  g.fillStyle = INK; g.beginPath(); g.roundRect(lx, ly, tw, th, 6); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.label, lx + tw / 2, ly + th / 2 + 1);
}

// view : zone affichée { x, y, cols, rows } en cases (par défaut le dessin et une case de marge).
// preview : { shape, cells: [[x, y]…], label }
export function drawMap(canvas, m, cell, { view = mapView(m, { minCols: 8, minRows: 6 }), preview = null, scale = window.devicePixelRatio || 1 } = {}) {
  const W = view.cols * cell, H = view.rows * cell;
  // un très grand plan reste dessinable : la finesse baisse avant la limite des navigateurs
  scale = Math.max(0.1, Math.min(scale, 16000 / W, 16000 / H, Math.sqrt(1.2e8 / (W * H))));
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  canvas.dataset.x0 = view.x; canvas.dataset.y0 = view.y; canvas.dataset.cell = cell;
  const g = canvas.getContext('2d');
  g.setTransform(scale, 0, 0, scale, 0, 0);
  // roche pleine, hachurée
  g.fillStyle = ROCK; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
  g.beginPath(); for (let i = -H; i < W; i += 8) { g.moveTo(i, 0); g.lineTo(i + H, H); } g.stroke();
  g.setTransform(scale, 0, 0, scale, -view.x * cell * scale, -view.y * cell * scale); // coordonnées du plan
  // terrains
  for (const [k, v] of Object.entries(m.cells)) {
    const [x, y] = k.split(',').map(Number);
    drawTerrain(g, v, x * cell, y * cell, cell);
    g.strokeStyle = GRID; g.lineWidth = 1; g.strokeRect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1);
  }
  // murs : trait épais entre terrain et roche
  g.strokeStyle = INK; g.lineWidth = Math.max(2, cell / 8); g.lineCap = 'square';
  g.beginPath();
  for (const k of Object.keys(m.cells)) {
    const [x, y] = k.split(',').map(Number); const px = x * cell, py = y * cell;
    if (!cellAt(m, x, y - 1)) { g.moveTo(px, py); g.lineTo(px + cell, py); }
    if (!cellAt(m, x, y + 1)) { g.moveTo(px, py + cell); g.lineTo(px + cell, py + cell); }
    if (!cellAt(m, x - 1, y)) { g.moveTo(px, py); g.lineTo(px, py + cell); }
    if (!cellAt(m, x + 1, y)) { g.moveTo(px + cell, py); g.lineTo(px + cell, py + cell); }
  }
  g.stroke();
  // murs entre deux pièces collées l'une à l'autre
  g.beginPath();
  for (const w of roomWalls(m)) {
    const px = w.x * cell, py = w.y * cell;
    if (w.side === 'e') { g.moveTo(px + cell, py); g.lineTo(px + cell, py + cell); } else { g.moveTo(px, py + cell); g.lineTo(px + cell, py + cell); }
  }
  g.stroke();
  for (const l of m.links) drawLink(g, (l.x0 + 0.5) * cell, (l.y0 + 0.5) * cell, (l.x1 + 0.5) * cell, (l.y1 + 0.5) * cell, cell * 0.3);
  const nums = noteNumbers(m), letters = portalLetters(m);
  for (const t of m.tokens) {
    // porte contre un mur entre deux pièces : dessinée dans ce mur, elle relie les deux pièces
    const side = doorSide(m, t);
    const off = { e: [0.5, 0], w: [-0.5, 0], s: [0, 0.5], n: [0, -0.5] }[side] || [0, 0];
    drawSymbol(g, t.k, (t.x + 0.5 + off[0]) * cell, (t.y + 0.5 + off[1]) * cell, cell, nums.get(t.id) ?? letters.get(t.id), m, t.x, t.y, side ? side === 'n' || side === 's' : null);
  }
  g.setTransform(scale, 0, 0, scale, 0, 0);
  if (preview) drawPreview(g, { ...preview, cells: preview.cells.map(([x, y]) => [x - view.x, y - view.y]) }, cell, W, H);
}

// État de l'éditeur, lu dans ctx.ui (partagé entre l'écran et les actions des plans).
export const currentMap = ({ db, ui }) => db.maps.find((m) => m.id === ui.mapId) || db.maps[0] || null;
// Par défaut « Déplacer » : rien ne se dessine tant qu'un outil n'a pas été choisi.
export const currentTool = ({ ui }) => ui.mapTool || 'pan';
// taille d'une case à l'écran, en pixels (zoom)
export const CELL_MIN = 6, CELL_MAX = 48;
export const cellSize = ({ ui }) => ui.mapCell || (window.innerWidth < 760 ? 26 : 24);
