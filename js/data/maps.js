// Plans de donjon : modèle et opérations pures (testables sous Node).
import { uid, nowIso } from './model.js';
import { AMBIENCE_IDS, DEFAULT_AMBIENCE } from './ambiences.js';

// Un plan n'a pas de taille fixe : la zone dessinée (sols, salles, symboles) le délimite.
// Seule une borne de sécurité évite des coordonnées absurdes.
export const MAP_LIMIT = 5000;

// Terrains peints case par case. Une case sans terrain est de la roche pleine.
export const TERRAINS = [
  { id: 'floor', label: 'Sol', color: '#f6f0e2' },
  { id: 'water', label: 'Eau', color: '#bcd7ea' },
  { id: 'lava', label: 'Lave', color: '#f0a868' },
  { id: 'pit', label: 'Fosse', color: '#8b8f94' },
  { id: 'grass', label: 'Herbe', color: '#cfe0b5' },
  { id: 'rubble', label: 'Éboulis', color: '#e3d8c2' },
];
export const TERRAIN_IDS = TERRAINS.map((t) => t.id);

// Formes tracées en glissant d'un point à un autre (la dimension s'affiche pendant le tracé).
export const SHAPES = [
  { id: 'room', label: 'Salle', hint: 'Glissez d’un coin à l’autre pour tracer une salle rectangulaire. Collée à une autre salle, un mur les sépare ; tracée par-dessus, elle devient une pièce à part.' },
  { id: 'round', label: 'Salle ronde', hint: 'Glissez pour tracer une salle ronde ou ovale.' },
  { id: 'corridor', label: 'Couloir', hint: 'Glissez du départ à l’arrivée : couloir d’une case de large, avec un coude.' },
  { id: 'link', label: 'Trait de liaison', hint: 'Glissez d’une salle à une autre pour les relier par un trait sur ce plan.' },
  { id: 'wipe', label: 'Effacer zone', hint: 'Glissez pour effacer tout un rectangle (sol et symboles).' },
];
export const SHAPE_IDS = SHAPES.map((t) => t.id);

// Symboles posés sur une case (un seul par case), par famille.
export const SYMBOL_GROUPS = [
  { label: 'Portes et passages', symbols: [
    { id: 'door', label: 'Porte' }, { id: 'locked', label: 'Porte verrouillée' }, { id: 'secret', label: 'Porte secrète' },
    { id: 'portcullis', label: 'Herse' }, { id: 'window', label: 'Fenêtre' }, { id: 'stairs', label: 'Escalier' }, { id: 'trapdoor', label: 'Trappe' }, { id: 'portal', label: 'Connecteur vers un plan' },
  ] },
  { label: 'Mobilier et décor', symbols: [
    { id: 'pillar', label: 'Pilier' }, { id: 'statue', label: 'Statue' }, { id: 'altar', label: 'Autel' }, { id: 'fountain', label: 'Puits / fontaine' },
    { id: 'table', label: 'Table' }, { id: 'bed', label: 'Lit' }, { id: 'barrel', label: 'Tonneau' }, { id: 'fire', label: 'Feu / brasero' }, { id: 'lever', label: 'Levier' },
  ] },
  { label: 'Rencontres', symbols: [
    { id: 'monster', label: 'Monstre' }, { id: 'npc', label: 'PNJ' }, { id: 'trap', label: 'Piège' }, { id: 'treasure', label: 'Trésor' },
  ] },
  { label: 'Repères', symbols: [{ id: 'entry', label: 'Entrée' }, { id: 'note', label: 'Repère numéroté' }] },
];
export const SYMBOLS = SYMBOL_GROUPS.flatMap((g) => g.symbols);
export const SYMBOL_IDS = SYMBOLS.map((s) => s.id);
export const DEFAULT_SCALE = 1; // mètres par case

export function newMap({ name = 'Nouveau plan', ambience = DEFAULT_AMBIENCE } = {}) {
  const t = nowIso();
  return { id: uid(), name, ambience, cells: {}, rooms: {}, tokens: [], links: [], notes: '', scale: DEFAULT_SCALE, createdAt: t, updatedAt: t };
}

export function normalizeMap(raw) {
  const m = raw && typeof raw === 'object' ? raw : {};
  const out = {
    id: typeof m.id === 'string' && m.id ? m.id : uid(),
    name: typeof m.name === 'string' ? m.name : 'Plan',
    ambience: AMBIENCE_IDS.includes(m.ambience) ? m.ambience : 'classic', // plan d'avant les ambiances : aspect inchangé
    cells: {}, rooms: {}, tokens: [], links: [],
    notes: typeof m.notes === 'string' ? m.notes : '',
    scale: typeof m.scale === 'number' && m.scale > 0 && m.scale <= 1000 ? m.scale : DEFAULT_SCALE,
    createdAt: typeof m.createdAt === 'string' ? m.createdAt : nowIso(),
    updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : nowIso(),
  };
  if (m.cells && typeof m.cells === 'object') {
    for (const [k, v] of Object.entries(m.cells)) {
      if (/^-?\d+,-?\d+$/.test(k) && TERRAIN_IDS.includes(v)) { const [x, y] = k.split(',').map(Number); if (inside(out, x, y)) out.cells[x + ',' + y] = v; }
    }
  }
  // pièce de chaque case tracée comme salle (les couloirs et le sol peint n'en ont pas)
  if (m.rooms && typeof m.rooms === 'object') {
    for (const [k, v] of Object.entries(m.rooms)) if (out.cells[k] && typeof v === 'string' && /^[\w-]{1,40}$/.test(v)) out.rooms[k] = v;
  } else roomsFromFloor(out); // plan d'avant les pièces : chaque zone de sol d'un seul tenant devient une pièce
  // identifiants uniques : deux éléments de même identifiant (fichier abîmé) n'en feraient plus qu'un au premier déplacement
  const ids = new Set();
  const own = (id) => { const v = typeof id === 'string' && id && !ids.has(id) ? id : uid(); ids.add(v); return v; };
  const int = (v) => Number.isInteger(v) && Math.abs(v) <= MAP_LIMIT;
  for (const l of Array.isArray(m.links) ? m.links : []) {
    if (l && int(l.x0) && int(l.x1) && int(l.y0) && int(l.y1) && (l.x0 !== l.x1 || l.y0 !== l.y1)) out.links.push({ id: own(l.id), x0: l.x0, y0: l.y0, x1: l.x1, y1: l.y1 });
  }
  const seen = new Set();
  for (const t of Array.isArray(m.tokens) ? m.tokens : []) {
    if (!t || !SYMBOL_IDS.includes(t.k) || !int(t.x) || !int(t.y)) continue;
    const key = t.x + ',' + t.y;
    if (seen.has(key)) continue;
    seen.add(key);
    out.tokens.push({ id: own(t.id), x: t.x, y: t.y, k: t.k, label: typeof t.label === 'string' ? t.label : '', ...(t.k === 'portal' ? { to: typeof t.to === 'string' ? t.to : '' } : {}) });
  }
  return out;
}

const key = (x, y) => x + ',' + y;
export const inside = (_m, x, y) => Number.isInteger(x) && Number.isInteger(y) && Math.abs(x) <= MAP_LIMIT && Math.abs(y) <= MAP_LIMIT;
export const cellAt = (m, x, y) => m.cells[key(x, y)] || null;
export const tokenAt = (m, x, y) => m.tokens.find((t) => t.x === x && t.y === y) || null;

export function paint(m, x, y, terrain) {
  if (!inside(m, x, y) || m.cells[key(x, y)] === terrain) return false;
  m.cells[key(x, y)] = terrain;
  return true;
}

export function fillRect(m, x0, y0, x1, y1, terrain = 'floor') {
  let n = 0;
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) if (paint(m, x, y, terrain)) n++;
  return n;
}

// Connecteur dont une extrémité est sur la case.
export const linkAt = (m, x, y) => m.links.find((l) => (l.x0 === x && l.y0 === y) || (l.x1 === x && l.y1 === y)) || null;

// Relie deux cases par un connecteur (ignoré si les deux extrémités sont identiques ou déjà reliées).
export function addLink(m, x0, y0, x1, y1) {
  if (!inside(m, x0, y0) || !inside(m, x1, y1) || (x0 === x1 && y0 === y1)) return null;
  if (m.links.some((l) => (l.x0 === x0 && l.y0 === y0 && l.x1 === x1 && l.y1 === y1) || (l.x0 === x1 && l.y0 === y1 && l.x1 === x0 && l.y1 === y0))) return null;
  const l = { id: uid(), x0, y0, x1, y1 };
  m.links.push(l);
  return l;
}

// Gomme : retire d'abord le symbole de la case, puis un connecteur qui s'y termine, sinon le sol.
export function eraseAt(m, x, y) {
  const t = tokenAt(m, x, y);
  if (t) { m.tokens.splice(m.tokens.indexOf(t), 1); return 'token'; }
  const l = linkAt(m, x, y);
  if (l) { m.links.splice(m.links.indexOf(l), 1); return 'link'; }
  if (m.cells[key(x, y)]) { delete m.cells[key(x, y)]; delete m.rooms?.[key(x, y)]; return 'cell'; }
  return null;
}

// Pose un symbole (remplace celui de la case ; reposer le même l'enlève). Le sol est créé au besoin.
export function placeToken(m, x, y, k) {
  if (!inside(m, x, y) || !SYMBOL_IDS.includes(k)) return null;
  const cur = tokenAt(m, x, y);
  if (cur) {
    m.tokens.splice(m.tokens.indexOf(cur), 1);
    if (cur.k === k) return null;
  }
  if (!m.cells[key(x, y)]) m.cells[key(x, y)] = 'floor';
  const t = { id: uid(), x, y, k, label: '' };
  if (k === 'portal') t.to = ''; // identifiant du plan de destination
  m.tokens.push(t);
  return t;
}

// Numérotation des repères dans l'ordre de pose.
export function noteNumbers(m) {
  const out = new Map();
  let n = 0;
  for (const t of m.tokens) if (t.k === 'note') out.set(t.id, ++n);
  return out;
}

export function cloneMap(m, suffix = ' (copie)') {
  const c = structuredClone(m);
  c.id = uid();
  for (const t of c.tokens) t.id = uid();
  for (const l of c.links) l.id = uid();
  c.name = (c.name || 'Plan') + suffix;
  c.createdAt = c.updatedAt = nowIso();
  return c;
}

// Annulation : pile d'instantanés par plan (état de session, non enregistré).
export function pushUndo(stacks, m) {
  const st = (stacks[m.id] ||= []);
  st.push(JSON.stringify({ cells: m.cells, rooms: m.rooms || {}, tokens: m.tokens, links: m.links }));
  // 60 étapes, moins sur un plan immense (chaque instantané y pèse plusieurs mégaoctets)
  let total = st.reduce((n, s) => n + s.length, 0);
  while (st.length > 60 || (st.length > 5 && total > 4e7)) total -= st.shift().length;
}
// Retire le dernier instantané sans l'appliquer (geste sans effet).
export function dropUndo(stacks, m) { stacks[m.id]?.pop(); }
// Restaure le dernier instantané ; false s'il n'y en a pas. Les descriptions et destinations saisies depuis
// sont gardées : on annule un tracé, pas un texte.
export function popUndo(stacks, m) {
  const snap = stacks[m.id]?.pop();
  if (!snap) return false;
  const now = new Map(m.tokens.map((t) => [t.id, t]));
  Object.assign(m, JSON.parse(snap));
  for (const t of m.tokens) { const n = now.get(t.id); if (n) { t.label = n.label; if ('to' in n) t.to = n.to; } }
  return true;
}
// Annuler ou rétablir : passe d'une pile à l'autre. Toute nouvelle modification vide la pile à rétablir.
export function stepHistory(from, to, m) {
  if (!from[m.id]?.length) return false;
  pushUndo(to, m);
  return popUndo(from, m);
}

// Cases couvertes par une forme tracée de (x0, y0) à (x1, y1).
export function shapeCells(m, shape, x0, y0, x1, y1) {
  const out = [];
  const add = (x, y) => { if (inside(m, x, y)) out.push([x, y]); };
  const ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.min(y0, y1), by = Math.max(y0, y1);
  if (shape === 'link') { add(x0, y0); if (x0 !== x1 || y0 !== y1) add(x1, y1); return out; }
  if (shape === 'corridor') { // d'abord à l'horizontale, puis à la verticale
    for (let x = ax; x <= bx; x++) add(x, y0);
    for (let y = ay; y <= by; y++) if (y !== y0) add(x1, y);
  } else if (shape === 'round') {
    const cx = (ax + bx) / 2, cy = (ay + by) / 2, rx = (bx - ax + 1) / 2, ry = (by - ay + 1) / 2;
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) add(x, y);
  } else {
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) add(x, y);
  }
  return out;
}

// Applique une forme : pose du sol, ou efface sol et symboles pour « wipe ». Retourne le nombre de cases modifiées.
// Une salle (rectangulaire ou ronde) forme une pièce : collée à une autre pièce, un mur les sépare.
// Tracée par-dessus une pièce existante, elle prend les cases qu'elle recouvre (ce qui sépare aussi
// deux salles d'un ancien plan restées d'un seul tenant). Un couloir n'a pas de mur avec les pièces.
export function applyShape(m, shape, x0, y0, x1, y1) {
  if (shape === 'link') return addLink(m, x0, y0, x1, y1) ? 1 : 0;
  const rooms = (m.rooms ||= {});
  const room = shape === 'room' || shape === 'round' ? uid() : null;
  let n = 0;
  for (const [x, y] of shapeCells(m, shape, x0, y0, x1, y1)) {
    const k = key(x, y);
    let l;
    if (shape === 'wipe') while ((l = linkAt(m, x, y))) { m.links.splice(m.links.indexOf(l), 1); n++; }
    if (shape !== 'wipe') {
      const painted = paint(m, x, y, 'floor');
      const claimed = room && rooms[k] !== room;
      if (claimed) rooms[k] = room;
      if (painted || claimed) n++;
      continue;
    }
    const t = tokenAt(m, x, y);
    if (t) { m.tokens.splice(m.tokens.indexOf(t), 1); n++; }
    if (m.cells[k]) { delete m.cells[k]; delete rooms[k]; n++; }
  }
  return n;
}

const SIDES = [['e', 1, 0], ['s', 0, 1], ['w', -1, 0], ['n', 0, -1]];

// Anciens plans : chaque zone de sol d'un seul tenant (cases voisines par un côté) devient une pièce,
// pour qu'une salle tracée ensuite à côté garde un mur avec elle.
export function roomsFromFloor(m) {
  const rooms = (m.rooms ||= {});
  for (const start of Object.keys(m.cells)) {
    if (rooms[start]) continue;
    const id = uid(); const todo = [start]; rooms[start] = id;
    while (todo.length) {
      const [x, y] = todo.pop().split(',').map(Number);
      for (const [, dx, dy] of SIDES) { const k = key(x + dx, y + dy); if (m.cells[k] && !rooms[k]) { rooms[k] = id; todo.push(k); } }
    }
  }
  return m;
}
// Cases dessinées, [x, y, terrain], limitées à une zone { x, y, cols, rows } : on parcourt la zone ou le
// plan, le plus petit des deux.
export function cellsIn(m, area = null) {
  const out = []; const all = Object.keys(m.cells);
  if (area && area.cols * area.rows < all.length) {
    for (let y = area.y; y < area.y + area.rows; y++) for (let x = area.x; x < area.x + area.cols; x++) { const v = m.cells[key(x, y)]; if (v) out.push([x, y, v]); }
    return out;
  }
  for (const k of all) {
    const i = k.indexOf(','), x = +k.slice(0, i), y = +k.slice(i + 1);
    if (!area || (x >= area.x && y >= area.y && x < area.x + area.cols && y < area.y + area.rows)) out.push([x, y, m.cells[k]]);
  }
  return out;
}
const roomOf = (m, x, y) => (m.cells[key(x, y)] && m.rooms?.[key(x, y)]) || null;

// Murs intérieurs : bords entre deux cases de pièces différentes (chaque bord une fois, côté est ou sud).
export function roomWalls(m, cells = cellsIn(m)) {
  const out = [];
  for (const [x, y] of cells) {
    const r = roomOf(m, x, y);
    if (!r) continue;
    for (const [side, dx, dy] of SIDES.slice(0, 2)) { const o = roomOf(m, x + dx, y + dy); if (o && o !== r) out.push({ x, y, side }); }
  }
  return out;
}

// Tous les murs du plan, en arêtes de la grille : { x, y, d } part du sommet (x, y) vers la droite (« h »)
// ou vers le bas (« v »). Murs extérieurs (sol contre roche) et murs entre deux pièces.
export function wallEdges(m, area = null) {
  const out = []; const cells = cellsIn(m, area);
  for (const [x, y] of cells) {
    if (!cellAt(m, x, y - 1)) out.push({ x, y, d: 'h' });
    if (!cellAt(m, x, y + 1)) out.push({ x, y: y + 1, d: 'h' });
    if (!cellAt(m, x - 1, y)) out.push({ x, y, d: 'v' });
    if (!cellAt(m, x + 1, y)) out.push({ x: x + 1, y, d: 'v' });
  }
  for (const w of roomWalls(m, cells)) out.push(w.side === 'e' ? { x: w.x + 1, y: w.y, d: 'v' } : { x: w.x, y: w.y + 1, d: 'h' });
  return out;
}

// Détection des angles : sommets où les murs tournent (« corner »), se rejoignent (« tee », « cross »)
// ou s'arrêtent (« end »). Les marches d'une salle ronde (angles alternés à une case) sont marquées
// step : elles suivent un arrondi, sans pierre d'angle.
export function wallCorners(edges) {
  const arms = new Map(); // sommet → [droite, bas, gauche, haut]
  const arm = (x, y, i) => { const k = key(x, y); if (!arms.has(k)) arms.set(k, [false, false, false, false]); arms.get(k)[i] = true; };
  for (const e of edges) {
    if (e.d === 'h') { arm(e.x, e.y, 0); arm(e.x + 1, e.y, 2); } else { arm(e.x, e.y, 1); arm(e.x, e.y + 1, 3); }
  }
  const out = [];
  const isTurn = (a) => a && a.filter(Boolean).length === 2 && a[0] !== a[2];
  // marche voisine : angle à une case de là, tourné dans l'autre sens
  const stairs = (x, y) => {
    const a = arms.get(key(x, y)); const dx = a[0] ? 1 : -1, dy = a[1] ? 1 : -1;
    const along = arms.get(key(x + dx, y)), down = arms.get(key(x, y + dy));
    return [isTurn(along) && along[dy > 0 ? 3 : 1] && [x + dx, y], isTurn(down) && down[dx > 0 ? 2 : 0] && [x, y + dy]].filter(Boolean);
  };
  for (const [k, a] of arms) {
    const n = a.filter(Boolean).length; const [x, y] = k.split(',').map(Number);
    if (n === 2 && !isTurn(a)) continue; // mur droit
    const kind = n === 1 ? 'end' : n === 2 ? 'corner' : n === 3 ? 'tee' : 'cross';
    // au moins trois marches de suite : c'est un arrondi ; un simple décrochement garde ses pierres d'angle
    const next = kind === 'corner' ? stairs(x, y) : [];
    out.push({ x, y, kind, step: next.length === 2 || (next.length === 1 && stairs(...next[0]).length === 2) });
  }
  return out;
}

export const WALL_DOORS = ['door', 'locked', 'secret', 'portcullis', 'window'];
// Côté du mur dans lequel se place une porte ou une fenêtre (« e », « s », « w », « n ») : d'abord un mur
// entre deux pièces, puis l'ouverture sur un couloir, puis un mur extérieur. null : elle reste au milieu de
// sa case (couloir, ou case qui ne touche aucun mur).
export function doorSide(m, t) {
  if (!WALL_DOORS.includes(t.k)) return null;
  const r = roomOf(m, t.x, t.y);
  if (!r) return null;
  const around = SIDES.map(([side, dx, dy]) => ({ side, cell: cellAt(m, t.x + dx, t.y + dy), room: roomOf(m, t.x + dx, t.y + dy) }));
  const inner = around.find((n) => n.room && n.room !== r);
  if (inner) return inner.side;
  const [e, s, w, n] = around.map((x) => !x.cell);
  if ((e && w) || (n && s)) return null; // passage d'une case de large
  return (around.find((x) => x.cell && !x.room) || around.find((x) => !x.cell))?.side || null;
}

// Dimension d'une forme en cours de tracé : en cases, puis en mètres selon l'échelle du plan.
export function shapeSize(m, shape, x0, y0, x1, y1) {
  const w = Math.abs(x1 - x0) + 1, h = Math.abs(y1 - y0) + 1;
  const sc = m.scale || DEFAULT_SCALE;
  const mt = (n) => String(Math.round(n * sc * 10) / 10).replace('.', ',');
  if (shape === 'link') { const d = Math.hypot(x1 - x0, y1 - y0); return `${mt(d / sc)} case${d >= 2 ? 's' : ''} · ${mt(d)} m`; }
  if (shape === 'corridor') { const len = w + h - 1; return `${len} case${len > 1 ? 's' : ''} · ${mt(len)} m`; }
  return `${w} × ${h} cases · ${mt(w)} × ${mt(h)} m`;
}

// Connecteurs vers d'autres plans, lettrés A, B, C… dans l'ordre de pose.
export function portalLetters(m) {
  const out = new Map();
  let n = 0;
  for (const t of m.tokens) if (t.k === 'portal') { out.set(t.id, n < 26 ? String.fromCharCode(65 + n) : String(n + 1)); n++; }
  return out;
}

// Vue globale : pour chaque plan, ses connecteurs et leur destination (null si non choisie ou supprimée).
export function mapGraph(maps) {
  const byId = new Map(maps.map((m) => [m.id, m]));
  return maps.map((m) => {
    const letters = portalLetters(m);
    return { map: m, portals: m.tokens.filter((t) => t.k === 'portal').map((t) => ({ token: t, letter: letters.get(t.id), target: byId.get(t.to) || null })) };
  });
}

// Retire les destinations qui pointent vers un plan supprimé.
export function unlinkMap(maps, id) {
  for (const m of maps) for (const t of m.tokens) if (t.k === 'portal' && t.to === id) t.to = '';
}

// Étendue du dessin (sols, symboles, traits) : { x0, y0, x1, y1 }, ou null si le plan est vide.
export function contentBounds(m) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  for (const k of Object.keys(m.cells)) { const [x, y] = k.split(',').map(Number); add(x, y); }
  for (const t of m.tokens) add(t.x, t.y);
  for (const l of m.links) { add(l.x0, l.y0); add(l.x1, l.y1); }
  return x0 === Infinity ? null : { x0, y0, x1, y1 };
}

// Zone affichée : le dessin entouré d'une marge libre, au moins minCols × minRows, centrée sur le dessin.
export function mapView(m, { margin = 1, minCols = 1, minRows = 1 } = {}) {
  const b = contentBounds(m) || { x0: 0, y0: 0, x1: -1, y1: -1 };
  const grow = (lo, hi, min) => {
    let a = lo - margin, z = hi + margin;
    const missing = min - (z - a + 1);
    if (missing > 0) { a -= Math.floor(missing / 2); z += Math.ceil(missing / 2); }
    return [a, z];
  };
  const [x0, x1] = grow(b.x0, b.x1, minCols), [y0, y1] = grow(b.y0, b.y1, minRows);
  return { x: x0, y: y0, cols: x1 - x0 + 1, rows: y1 - y0 + 1 };
}

// Texte d'étendue : « Étendue 12 × 8 cases (12 × 8 m) · 1 case = 1 m ».
export function extentLabel(m) {
  const sc = m.scale || DEFAULT_SCALE;
  const mt = (n) => String(Math.round(n * sc * 10) / 10).replace('.', ',');
  const each = `1 case = ${String(sc).replace('.', ',')} m`;
  const b = contentBounds(m);
  if (!b) return `Plan vide, sans limite de taille · ${each}`;
  const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1;
  return `Étendue ${w} × ${h} cases (${mt(w)} × ${mt(h)} m) · ${each}`;
}
