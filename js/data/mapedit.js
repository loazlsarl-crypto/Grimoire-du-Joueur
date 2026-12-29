// Modification d'un plan : sélectionner une salle, un couloir ou un objet, puis le déplacer, le tourner,
// le redimensionner, le copier ou le retirer. Opérations pures (testables sous Node).
//
// Une sélection garde à part ce qui a été soulevé (cells, tokens, bouts de traits) et le plan sans elle
// (base). Le plan est recomposé à chaque opération : une salle glissée sur une autre puis ailleurs rend
// intactes les cases qu'elle recouvrait.
import { uid } from './model.js';
import { inside, cellAt, tokenAt, shapeCells, doorSide, contentBounds } from './maps.js';

const key = (x, y) => x + ',' + y;
const AROUND = [[1, 0], [0, 1], [-1, 0], [0, -1]];

// Rectangle entourant la sélection.
export function selectionBox(sel) {
  const pts = sel.cells.length ? sel.cells : sel.tokens;
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const lo = (a) => a.reduce((n, v) => Math.min(n, v), Infinity), hi = (a) => a.reduce((n, v) => Math.max(n, v), -Infinity);
  return { x0: lo(xs), y0: lo(ys), x1: hi(xs), y1: hi(ys) };
}
export const selectionHas = (sel, x, y) => (sel.cells.length ? sel.cells : sel.tokens).some((p) => p.x === x && p.y === y);

// Forme régulière (rectangle ou ovale plein) : la seule que l'on sait redimensionner.
function regular(cells, b) {
  for (const kind of ['room', 'round']) {
    const want = shapeCells(null, kind, b.x0, b.y0, b.x1, b.y1);
    if (want.length === cells.length) { const has = new Set(cells.map((c) => key(c.x, c.y))); if (want.every(([x, y]) => has.has(key(x, y)))) return kind; }
  }
  return null;
}

// Ce qui se trouve sous la case : l'objet s'il y en a un, sinon la salle entière, sinon le couloir (cases
// voisines sans salle). null sur la roche.
export function selectAt(m, x, y) {
  const token = tokenAt(m, x, y);
  if (token) return lift(m, 'token', [], [token]);
  if (!cellAt(m, x, y)) return null;
  const room = m.rooms?.[key(x, y)];
  let keys;
  if (room) keys = Object.keys(m.cells).filter((k) => m.rooms[k] === room);
  else {
    const seen = new Set([key(x, y)]); const todo = [[x, y]];
    while (todo.length) { const [a, b] = todo.pop(); for (const [dx, dy] of AROUND) { const k = key(a + dx, b + dy); if (m.cells[k] && !m.rooms?.[k] && !seen.has(k)) { seen.add(k); todo.push([a + dx, b + dy]); } } }
    keys = [...seen];
  }
  const has = new Set(keys);
  return lift(m, room ? 'room' : 'corridor', keys, m.tokens.filter((t) => has.has(key(t.x, t.y))));
}

function lift(m, type, keys, tokens) {
  const has = new Set(keys), ids = new Set(tokens.map((t) => t.id));
  const base = { cells: { ...m.cells }, rooms: { ...m.rooms }, tokens: m.tokens.filter((t) => !ids.has(t.id)), links: m.links.map((l) => ({ ...l })) };
  const cells = keys.map((k) => { const [x, y] = k.split(',').map(Number); return { x, y, v: m.cells[k], room: m.rooms?.[k] || null }; });
  for (const k of keys) { delete base.cells[k]; delete base.rooms[k]; }
  const links = m.links.flatMap((l) => [0, 1].filter((n) => has.has(key(l['x' + n], l['y' + n]))).map((n) => ({ id: l.id, n, x: l['x' + n], y: l['y' + n] })));
  const sel = { mapId: m.id, type, cells, tokens: tokens.map((t) => ({ ...t })), links, base, order: m.tokens.map((t) => t.id), mark: m.cells };
  sel.kind = type === 'room' ? regular(cells, selectionBox(sel)) : null;
  return sel;
}

// Une sélection n'est valable que tant que le plan n'a pas été modifié par ailleurs (annulation, gomme…).
export const isCurrent = (sel, m) => !!sel && sel.mapId === m.id && sel.mark === m.cells;

const shifted = (sel, f) => ({ ...sel, cells: sel.cells.map(f), tokens: sel.tokens.map(f), links: sel.links.map(f) });

export function moveSelection(sel, dx, dy) {
  const b = selectionBox(sel);
  if (!inside(null, b.x0 + dx, b.y0 + dy) || !inside(null, b.x1 + dx, b.y1 + dy)) return null;
  return shifted(sel, (p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
}

// Quart de tour vers la droite, autour du centre ; null si la sélection sortait des limites du plan.
export function rotateSelection(sel) {
  const b = selectionBox(sel); const d = Math.trunc((b.x1 - b.x0 - (b.y1 - b.y0)) / 2);
  const x0 = b.x0 + d, y0 = b.y0 - d;
  if (!inside(null, x0, y0) || !inside(null, x0 + b.y1 - b.y0, y0 + b.x1 - b.x0)) return null;
  return shifted(sel, (p) => ({ ...p, x: x0 + (b.y1 - p.y), y: y0 + (p.x - b.x0) }));
}

// Nouvelle taille d'une salle régulière. Les terrains peints restent en place ; une porte posée contre un
// mur suit ce mur ; un objet qui se retrouverait dehors est ramené sur la case libre la plus proche.
export function resizeSelection(sel, m, to) {
  if (!sel.kind) return null;
  const from = selectionBox(sel); const room = sel.cells[0].room;
  const old = new Map(sel.cells.map((c) => [key(c.x, c.y), c.v]));
  const cells = shapeCells(null, sel.kind, to.x0, to.y0, to.x1, to.y1).map(([x, y]) => ({ x, y, v: old.get(key(x, y)) || 'floor', room }));
  const free = new Map(cells.map((c) => [key(c.x, c.y), c]));
  const nearest = (x, y) => { let best = null, d = Infinity; for (const c of free.values()) { const n = (c.x - x) ** 2 + (c.y - y) ** 2; if (n < d) { d = n; best = c; } } return best; };
  const tokens = [];
  for (const t of sel.tokens) {
    const side = doorSide(m, t);
    const x = side === 'e' && t.x === from.x1 ? to.x1 : side === 'w' && t.x === from.x0 ? to.x0 : t.x;
    const y = side === 's' && t.y === from.y1 ? to.y1 : side === 'n' && t.y === from.y0 ? to.y0 : t.y;
    const c = nearest(x, y);
    if (!c) return null; // plus assez de place pour les objets : on ne perd rien
    free.delete(key(c.x, c.y)); tokens.push({ ...t, x: c.x, y: c.y });
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  return { ...sel, cells, tokens, links: sel.links.map((l) => ({ ...l, x: clamp(l.x, to.x0, to.x1), y: clamp(l.y, to.y0, to.y1) })) };
}

// Copie posée à côté, à la première place libre (à droite, dessous, à gauche, dessus, sinon après le dessin).
export function copySelection(sel, m) {
  const b = selectionBox(sel); const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1;
  const room = sel.cells[0]?.room ? uid() : null;
  const copy = { ...sel, cells: sel.cells.map((c) => ({ ...c, room })), tokens: sel.tokens.map((t) => ({ ...(m.tokens.find((o) => o.id === t.id) || t), id: uid() })), links: [],
    base: { cells: m.cells, rooms: m.rooms || {}, tokens: m.tokens, links: m.links } };
  copy.order = [...m.tokens.map((t) => t.id), ...copy.tokens.map((t) => t.id)];
  if (sel.type === 'token') { // un objet : première case de sol libre autour
    for (let r = 1; r < 30; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const c = moveSelection(copy, dx, dy); if (c && !blocked(c)) return c;
    }
    return null;
  }
  for (const [dx, dy] of [[w + 1, 0], [0, h + 1], [-w - 1, 0], [0, -h - 1]]) { const c = moveSelection(copy, dx, dy); if (c && !covered(c)) return c; }
  return moveSelection(copy, contentBounds(m).x1 + 2 - b.x0, 0);
}

// Nombre de cases d'autres salles recouvertes par la sélection.
export const covered = (sel) => sel.cells.reduce((n, c) => n + (sel.base.cells[key(c.x, c.y)] ? 1 : 0), 0);
// Raison pour laquelle un objet seul ne peut pas être posé là, ou ''.
export function blocked(sel) {
  if (sel.type !== 'token') return '';
  const [t] = sel.tokens;
  if (!sel.base.cells[key(t.x, t.y)]) return 'Posez l’objet sur un sol.';
  return sel.base.tokens.some((o) => o.x === t.x && o.y === t.y) ? 'Cette case a déjà un objet.' : '';
}

// Écrit la sélection dans le plan. Les descriptions et destinations saisies entre-temps sont gardées, ainsi
// que l'ordre des symboles (il numérote les repères).
export function applySelection(m, sel) {
  const now = new Map(m.tokens.map((t) => [t.id, t]));
  const cells = { ...sel.base.cells }, rooms = { ...sel.base.rooms };
  for (const c of sel.cells) { const k = key(c.x, c.y); cells[k] = c.v; if (c.room) rooms[k] = c.room; else delete rooms[k]; }
  const taken = new Set(sel.tokens.map((t) => key(t.x, t.y)));
  const all = new Map([...sel.base.tokens.filter((t) => !taken.has(key(t.x, t.y))), ...sel.tokens].map((t) => [t.id, { ...t, ...now.get(t.id), x: t.x, y: t.y }]));
  const links = sel.base.links.map((l) => ({ ...l })); const byId = new Map(links.map((l) => [l.id, l]));
  for (const e of sel.links) { const l = byId.get(e.id); if (l) { l['x' + e.n] = e.x; l['y' + e.n] = e.y; } }
  Object.assign(m, { cells, rooms, tokens: sel.order.filter((id) => all.has(id)).map((id) => all.get(id)), links: links.filter((l) => l.x0 !== l.x1 || l.y0 !== l.y1) });
  return { ...sel, mark: m.cells };
}

// Retire la sélection du plan, avec les traits qui s'y terminaient.
export function removeSelection(m, sel) {
  const gone = new Set(sel.links.map((l) => l.id));
  Object.assign(m, { cells: { ...sel.base.cells }, rooms: { ...sel.base.rooms }, tokens: sel.base.tokens.map((t) => ({ ...(m.tokens.find((o) => o.id === t.id) || t) })), links: sel.base.links.filter((l) => !gone.has(l.id)) });
}
