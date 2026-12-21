// Plans de donjon : modèle et opérations pures (testables sous Node).
import { uid, nowIso } from './model.js';

export const MAP_SIZES = [['30x20', 'Petit (30 × 20)'], ['40x30', 'Moyen (40 × 30)'], ['60x40', 'Grand (60 × 40)']];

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
  { id: 'room', label: 'Salle', hint: 'Glissez d’un coin à l’autre pour tracer une salle rectangulaire.' },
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

export function newMap({ name = 'Nouveau plan', size = '40x30' } = {}) {
  const [cols, rows] = size.split('x').map(Number);
  const t = nowIso();
  return { id: uid(), name, cols, rows, cells: {}, tokens: [], links: [], notes: '', scale: DEFAULT_SCALE, createdAt: t, updatedAt: t };
}

export function normalizeMap(raw) {
  const m = raw && typeof raw === 'object' ? raw : {};
  const clamp = (v, d) => (Number.isInteger(v) && v >= 5 && v <= 120 ? v : d);
  const out = {
    id: typeof m.id === 'string' && m.id ? m.id : uid(),
    name: typeof m.name === 'string' ? m.name : 'Plan',
    cols: clamp(m.cols, 40), rows: clamp(m.rows, 30), cells: {}, tokens: [], links: [],
    notes: typeof m.notes === 'string' ? m.notes : '',
    scale: typeof m.scale === 'number' && m.scale > 0 && m.scale <= 1000 ? m.scale : DEFAULT_SCALE,
    createdAt: typeof m.createdAt === 'string' ? m.createdAt : nowIso(),
    updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : nowIso(),
  };
  if (m.cells && typeof m.cells === 'object') {
    for (const [k, v] of Object.entries(m.cells)) {
      if (/^\d+,\d+$/.test(k) && TERRAIN_IDS.includes(v)) { const [x, y] = k.split(',').map(Number); if (x < out.cols && y < out.rows) out.cells[k] = v; }
    }
  }
  const int = (v, max) => Number.isInteger(v) && v >= 0 && v < max;
  for (const l of Array.isArray(m.links) ? m.links : []) {
    if (l && int(l.x0, out.cols) && int(l.x1, out.cols) && int(l.y0, out.rows) && int(l.y1, out.rows) && (l.x0 !== l.x1 || l.y0 !== l.y1)) out.links.push({ id: typeof l.id === 'string' && l.id ? l.id : uid(), x0: l.x0, y0: l.y0, x1: l.x1, y1: l.y1 });
  }
  const seen = new Set();
  for (const t of Array.isArray(m.tokens) ? m.tokens : []) {
    if (!t || !SYMBOL_IDS.includes(t.k) || !Number.isInteger(t.x) || !Number.isInteger(t.y) || t.x < 0 || t.y < 0 || t.x >= out.cols || t.y >= out.rows) continue;
    const key = t.x + ',' + t.y;
    if (seen.has(key)) continue;
    seen.add(key);
    out.tokens.push({ id: typeof t.id === 'string' && t.id ? t.id : uid(), x: t.x, y: t.y, k: t.k, label: typeof t.label === 'string' ? t.label : '', ...(t.k === 'portal' ? { to: typeof t.to === 'string' ? t.to : '' } : {}) });
  }
  return out;
}

const key = (x, y) => x + ',' + y;
export const inside = (m, x, y) => x >= 0 && y >= 0 && x < m.cols && y < m.rows;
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
  if (m.cells[key(x, y)]) { delete m.cells[key(x, y)]; return 'cell'; }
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
  st.push(JSON.stringify({ cells: m.cells, tokens: m.tokens, links: m.links }));
  if (st.length > 60) st.shift();
}
// Retire le dernier instantané sans l'appliquer (geste sans effet).
export function dropUndo(stacks, m) { stacks[m.id]?.pop(); }
// Restaure le dernier instantané ; false s'il n'y en a pas.
export function popUndo(stacks, m) {
  const snap = stacks[m.id]?.pop();
  if (!snap) return false;
  Object.assign(m, JSON.parse(snap));
  return true;
}

// Cases couvertes par une forme tracée de (x0, y0) à (x1, y1), limitées au plan.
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
export function applyShape(m, shape, x0, y0, x1, y1) {
  if (shape === 'link') return addLink(m, x0, y0, x1, y1) ? 1 : 0;
  let n = 0;
  for (const [x, y] of shapeCells(m, shape, x0, y0, x1, y1)) {
    let l;
    if (shape === 'wipe') while ((l = linkAt(m, x, y))) { m.links.splice(m.links.indexOf(l), 1); n++; }
    if (shape !== 'wipe') { if (paint(m, x, y, 'floor')) n++; continue; }
    const t = tokenAt(m, x, y);
    if (t) { m.tokens.splice(m.tokens.indexOf(t), 1); n++; }
    if (m.cells[key(x, y)]) { delete m.cells[key(x, y)]; n++; }
  }
  return n;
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
