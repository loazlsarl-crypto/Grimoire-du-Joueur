// Textures des plans : images fournies (textures/plans) ou, à défaut, carreaux répétables fabriqués à la
// volée, gardés en mémoire. Les ambiances et leurs matières sont décrites dans js/data/ambiences.js.
import { ambienceOf, COMMON_MATERIALS } from '../../data/ambiences.js';

const S = 256;        // taille d'un carreau, en pixels
const CELLS = 4;      // nombre de cases couvertes par un carreau (trois fois plus pour la roche, vue en grand)
const cache = new Map();

function random(seed) { // générateur reproductible : une matière a toujours le même aspect
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Bruit doux répétable (0 à 1) : somme de grilles aléatoires interpolées, de plus en plus fines.
function noise(rnd, fx, fy = fx, octaves = 4) {
  const out = new Float32Array(S * S); let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++, fx *= 2, fy *= 2, amp /= 2) {
    const grid = Float32Array.from({ length: fx * fy }, rnd);
    for (let y = 0; y < S; y++) {
      const gy = y * fy / S, y0 = Math.floor(gy), ty = gy - y0, sy = ty * ty * (3 - 2 * ty), r0 = y0 * fx, r1 = ((y0 + 1) % fy) * fx;
      for (let x = 0; x < S; x++) {
        const gx = x * fx / S, x0 = Math.floor(gx), tx = gx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % fx;
        const a = grid[r0 + x0] + (grid[r0 + x1] - grid[r0 + x0]) * sx, b = grid[r1 + x0] + (grid[r1 + x1] - grid[r1 + x0]) * sx;
        out[y * S + x] += (a + (b - a) * sy) * amp;
      }
    }
    total += amp;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

// Blocs en rangées décalées : ombre des joints et teinte propre à chaque bloc.
function blocks(rnd, w, h, joint) {
  const cols = S / w, rows = S / h, tone = Array.from({ length: cols * rows }, rnd);
  return (x, y) => {
    const r = Math.floor(y / h), sx = (x + (r % 2 ? w / 2 : 0)) % S, c = Math.floor(sx / w);
    const d = Math.min(sx % w, w - 1 - (sx % w), y % h, h - 1 - (y % h));
    const lit = d === joint && (sx % w === joint || y % h === joint) ? 0.35 : 0; // arête éclairée en haut à gauche
    return { gap: d < joint, tone: tone[r * cols + c] - 0.5 + lit };
  };
}

// Éclairement de chaque pixel autour de 1, selon le motif.
const KINDS = {
  rock(rnd) { const a = noise(rnd, 6), b = noise(rnd, 32, 32, 2); return (i) => (a[i] - 0.5) * 2.2 + (b[i] - 0.5) * 0.7; },
  slabs(rnd) { const f = blocks(rnd, 64, 64, 2), a = noise(rnd, 8), b = noise(rnd, 64, 64, 1); return (i, x, y) => { const k = f(x, y); return k.gap ? -1.5 : k.tone * 0.8 + (a[i] - 0.5) * 1.3 + (b[i] - 0.5) * 0.4; }; },
  bricks(rnd) { const f = blocks(rnd, 32, 16, 1), a = noise(rnd, 8), b = noise(rnd, 64, 64, 1); return (i, x, y) => { const k = f(x, y); return k.gap ? -1.3 : k.tone + (a[i] - 0.5) + (b[i] - 0.5) * 0.4; }; },
  planks(rnd) { const f = blocks(rnd, 128, 16, 1), a = noise(rnd, 4, 64, 2), b = noise(rnd, 8); return (i, x, y) => { const k = f(x, y); return k.gap ? -1.4 : k.tone * 0.8 + (a[i] - 0.5) * 1.4 + (b[i] - 0.5) * 0.4; }; },
  liquid(rnd) { const a = noise(rnd, 4, 4, 3), b = noise(rnd, 4, 4, 3); return (i, x, y) => { const w = Math.sin((y / S * 6 + a[i] * 3) * 2 * Math.PI) * Math.sin((x / S * 3 + b[i] * 3) * 2 * Math.PI); return w > 0.72 ? 1.1 : w * 0.35 + (a[i] - 0.5); }; },
};

function makeTile([kind, color, contrast], seed) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'); const img = g.createImageData(S, S); const light = KINDS[kind](random(seed));
  const base = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const v = new Float32Array(S * S); let mean = 0;
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) mean += (v[i] = light(i, x, y)) / v.length;
  for (let i = 0; i < v.length; i++) { // la teinte moyenne reste celle de l'ambiance
    const l = 1 + (v[i] - mean) * contrast;
    for (let c = 0; c < 3; c++) img.data[i * 4 + c] = base[c] * l;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv;
}

// Images des ambiances : chargées une fois, réduites par moitiés successives pour rester nettes quand
// le plan est vu de loin.
const images = new Map(); // adresse → { sizes: [canvas…], ready: promesse }
function loadImage(url) {
  if (images.has(url)) return images.get(url).ready;
  const entry = { sizes: null, ready: null }; images.set(url, entry);
  const img = new Image(); img.src = url;
  entry.ready = img.decode().then(() => {
    const sizes = []; let src = img, w = img.naturalWidth;
    do {
      const cv = document.createElement('canvas'); cv.width = cv.height = w;
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, w);
      sizes.push(cv); src = cv; w = Math.round(w / 2);
    } while (w >= 48);
    entry.sizes = sizes;
  }).catch(() => { images.delete(url); }); // hors ligne : le motif fabriqué reste affiché, nouvel essai au prochain dessin
  return entry.ready;
}
// Charge les images de l'ambiance d'un plan ; null si elles sont déjà là (ou s'il n'y en a pas).
export function loadSkin(m) {
  const urls = Object.values(ambienceOf(m).images || {}).filter((u) => !images.get(u)?.sizes);
  return urls.length ? Promise.all(urls.map(loadImage)) : null;
}

// Matières d'un plan pour un contexte de dessin : skin(« floor ») donne un motif calé sur les cases.
// skin.door(x, y, w, h) cadre l'image d'une porte sur ses ferrures ; null si l'ambiance n'a pas d'image.
// Retourne null pour l'ambiance classique (dessin au trait).
export function skinFor(g, m, cell) {
  const a = ambienceOf(m);
  if (!a.wall) return null;
  const patterns = {};
  const pixels = cell * (g.getTransform().a || 1); // taille réelle d'une case sur le canvas
  const sized = (name, target) => { const all = images.get(a.images?.[name])?.sizes; return all && (all.filter((cv) => cv.width >= target).pop() || all[0]); };
  const skin = (name) => {
    if (patterns[name]) return patterns[name];
    const cover = (name === 'rock' ? 3 : 1) * CELLS;
    let tile = sized(name, cover * pixels);
    if (!tile) {
      const id = (a[name] ? a.id : 'common') + ':' + name;
      if (!cache.has(id)) cache.set(id, makeTile(a[name] || COMMON_MATERIALS[name], [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) | 0, 7)));
      tile = cache.get(id);
    }
    const p = g.createPattern(tile, 'repeat');
    p.setTransform(new DOMMatrix().scale(cover * cell / tile.width));
    return (patterns[name] = p);
  };
  skin.accent = a.accent; skin.doorTint = sized('door', 1) ? a.doorTint : null;
  // vantail : 56 % de la hauteur de l'image, avec les deux ferrures au quart et aux trois quarts
  skin.door = (x, y, w, h) => {
    const tile = sized('door', h * pixels / cell / 0.56);
    if (!tile) return null;
    const p = g.createPattern(tile, 'repeat'), k = h / 0.56 / tile.width;
    p.setTransform(new DOMMatrix().translate(x, y).scale(k).translate(-0.069 * tile.width, -0.24 * tile.width));
    return p;
  };
  return skin;
}
