// Portes, passages et mobilier d'un plan texturé, vus de dessus et dessinés dans les matières de
// l'ambiance (voir js/data/ambiences.js). Le dessin au trait des plans classiques est dans mapcanvas.js.
const DARK = '#17150f', IRON = '#5d6066', IRON_LIGHT = '#a9adb3', GOLD = '#d0a040';

export const PROPS = ['door', 'locked', 'secret', 'portcullis', 'window', 'stairs', 'trapdoor', 'pillar', 'statue', 'altar', 'fountain', 'table', 'bed', 'barrel', 'fire', 'lever', 'trap', 'treasure'];

// Dessine le symbole k centré en (cx, cy) dans une case de côté s. across : posé dans un mur horizontal.
export function drawProp(g, k, cx, cy, s, skin, across = false) {
  g.save(); g.translate(cx, cy); g.lineJoin = 'round'; g.lineCap = 'butt';
  if (across) g.rotate(Math.PI / 2);
  const edge = Math.max(1, s / 26);
  const rect = (x, y, w, h, r = 0) => { g.beginPath(); g.roundRect(x * s, y * s, w * s, h * s, r * s); };
  const disc = (x, y, r) => { g.beginPath(); g.arc(x * s, y * s, r * s, 0, 7); };
  // les motifs sont calés sur les cases du plan : le repère du symbole ne doit pas les décaler
  const fill = (paint, light = 0) => {
    if (typeof paint !== 'string') { g.save(); g.clip(); if (across) g.rotate(-Math.PI / 2); g.translate(-cx, -cy); g.fillStyle = paint; g.fillRect(cx - s, cy - s, 2 * s, 2 * s); g.restore(); } else { g.fillStyle = paint; g.fill(); }
    if (light) { g.fillStyle = light > 0 ? `rgba(255,248,230,${light})` : `rgba(0,0,0,${-light})`; g.fill(); }
  };
  const outline = (color = DARK, w = 1) => { g.strokeStyle = color; g.lineWidth = edge * w; g.stroke(); };
  // objet posé au sol : ombre décalée, matière, contour
  const solid = (path, paint, light = 0) => { g.save(); g.translate(s * 0.045, s * 0.055); path(); g.fillStyle = 'rgba(0,0,0,.38)'; g.fill(); g.restore(); path(); fill(paint, light); outline(); };
  const bar = (x, y, w, h, color = IRON) => { rect(x, y, w, h); g.fillStyle = color; g.fill(); outline(DARK, 0.6); };
  const stud = (x, y, r = 0.022, color = IRON_LIGHT) => { disc(x, y, r); g.fillStyle = color; g.fill(); };
  // jambages de pierre de chaque côté d'un passage
  const jambs = () => { for (const y of [-0.5, 0.36]) solid(() => rect(-0.27, y, 0.54, 0.14, 0.02), skin('wall'), 0.3); };

  if (k === 'door' || k === 'locked') {
    const leaf = () => rect(-0.2, -0.36, 0.4, 0.72);
    solid(leaf, 'rgba(0,0,0,0)');
    leaf(); const img = skin.door?.(-0.2 * s, -0.36 * s, 0.4 * s, 0.72 * s);
    if (img) { g.fillStyle = img; g.fill(); } else fill(skin('door'));
    if (skin.doorTint) { g.fillStyle = skin.doorTint; g.fill(); }
    outline();
    for (const y of [-0.24, 0.18]) { bar(-0.2, y, 0.4, 0.06, '#3f4247'); stud(-0.14, y + 0.03); stud(0.14, y + 0.03); }
    if (k === 'door') { disc(0.07, 0, 0.045); g.strokeStyle = GOLD; g.lineWidth = Math.max(1, s / 30); g.stroke(); } else {
      bar(-0.25, -0.045, 0.5, 0.09, IRON);                       // barre et cadenas
      rect(-0.09, -0.09, 0.18, 0.18, 0.03); g.fillStyle = GOLD; g.fill(); outline();
      disc(0, -0.02, 0.03); g.fillStyle = DARK; g.fill(); rect(-0.012, -0.01, 0.024, 0.07); g.fill();
    }
    jambs();
  } else if (k === 'secret') {
    rect(-0.16, -0.38, 0.32, 0.76); fill(skin('wall'), 0.14); g.setLineDash([s * 0.07, s * 0.05]); outline('rgba(255,240,200,.85)', 1); g.setLineDash([]);
    if (across) g.rotate(-Math.PI / 2);
    g.font = `700 ${s * 0.34}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = s * 0.07; g.strokeStyle = DARK; g.strokeText('S', 0, s * 0.02); g.fillStyle = '#fff'; g.fillText('S', 0, s * 0.02);
  } else if (k === 'portcullis') {
    rect(-0.15, -0.38, 0.3, 0.76); g.fillStyle = '#0d0d10'; g.fill();
    for (const y of [-0.29, -0.145, 0, 0.145, 0.29]) bar(-0.15, y - 0.028, 0.3, 0.056, IRON_LIGHT);
    for (const x of [-0.09, 0.04]) bar(x, -0.38, 0.05, 0.76, IRON);
    jambs();
  } else if (k === 'window') {
    rect(-0.15, -0.36, 0.3, 0.72); fill(skin('wall'), 0.3); outline();
    rect(-0.065, -0.3, 0.13, 0.6); g.fillStyle = '#a9d3e2'; g.fill(); outline();
    for (const y of [-0.1, 0.1]) bar(-0.065, y - 0.015, 0.13, 0.03, IRON);
    g.beginPath(); g.moveTo(-0.03 * s, -0.26 * s); g.lineTo(-0.03 * s, -0.14 * s); g.strokeStyle = '#fff'; g.lineWidth = edge; g.stroke();
  } else if (k === 'stairs') {
    for (let i = 0; i < 6; i++) { rect(-0.4, -0.42 + i * 0.14, 0.8, 0.14); fill(skin('wall'), 0.42 - i * 0.16); outline(DARK, 0.8); } // de plus en plus sombre : ça descend
    for (const x of [-0.46, 0.38]) { rect(x, -0.44, 0.08, 0.88); fill(skin('wall'), 0.2); outline(); }
  } else if (k === 'trapdoor') {
    solid(() => rect(-0.36, -0.36, 0.72, 0.72, 0.03), skin('wall'), 0.25);
    rect(-0.28, -0.28, 0.56, 0.56); fill(skin('wood')); outline();
    for (const y of [-0.2, 0.13]) bar(-0.28, y, 0.56, 0.07, '#3f4247');
    disc(0, 0.01, 0.07); g.strokeStyle = IRON_LIGHT; g.lineWidth = Math.max(1, s / 24); g.stroke();
  } else if (k === 'pillar') {
    solid(() => rect(-0.33, -0.33, 0.66, 0.66, 0.05), skin('wall'), 0.12);
    disc(0, 0, 0.27); fill(skin('wall'), 0.36); outline(); disc(-0.03, -0.03, 0.18); fill('rgba(255,255,255,.14)');
  } else if (k === 'statue') {
    solid(() => rect(-0.35, -0.35, 0.7, 0.7, 0.03), skin('wall'), 0.15);
    solid(() => { g.beginPath(); g.ellipse(0, 0.03 * s, 0.27 * s, 0.15 * s, 0, 0, 7); }, '#c9c6bd'); // épaules
    solid(() => disc(0, 0, 0.115), '#e2dfd6');
  } else if (k === 'altar') {
    solid(() => rect(-0.42, -0.25, 0.84, 0.5, 0.03), skin('wall'), 0.34);
    rect(-0.17, -0.25, 0.34, 0.5); fill(skin.accent || '#7c2a2a'); outline(GOLD, 0.9);
    for (const x of [-0.3, 0.3]) { disc(x, 0, 0.1); fill('rgba(255,200,90,.35)'); disc(x, 0, 0.055); fill('#f6e6b4'); outline(DARK, 0.7); }
  } else if (k === 'fountain') {
    solid(() => disc(0, 0, 0.42), skin('wall'), 0.3); disc(0, 0, 0.3); fill(skin('water')); outline(); disc(0, 0, 0.09); fill(skin('wall'), 0.4); outline();
  } else if (k === 'table') {
    solid(() => rect(-0.41, -0.26, 0.82, 0.52, 0.04), skin('wood'), 0.08);
    disc(-0.2, -0.04, 0.09); fill('#d8d2c2'); outline(DARK, 0.7); disc(0.2, 0.06, 0.055); fill(GOLD); outline(DARK, 0.7);
  } else if (k === 'bed') {
    solid(() => rect(-0.28, -0.43, 0.56, 0.86, 0.04), skin('wood')); rect(-0.23, -0.37, 0.46, 0.76, 0.03); fill('#ddd6c6'); outline(DARK, 0.7);
    rect(-0.17, -0.34, 0.34, 0.16, 0.05); fill('#f5f1e6'); outline('#8c8474', 0.7); rect(-0.23, -0.1, 0.46, 0.49, 0.02); fill(skin.accent || '#7c2a2a'); outline(DARK, 0.7); rect(-0.23, -0.1, 0.46, 0.08); fill('rgba(255,255,255,.25)');
  } else if (k === 'barrel') {
    solid(() => disc(0, 0, 0.33), skin('wood')); disc(0, 0, 0.3); outline(IRON, 2); disc(0, 0, 0.23); fill(skin('wood'), 0.16); outline(DARK, 0.7); stud(0.09, 0.06, 0.04, DARK);
  } else if (k === 'fire') {
    const glow = g.createRadialGradient(0, 0, s * 0.1, 0, 0, s * 0.62); glow.addColorStop(0, 'rgba(255,170,60,.65)'); glow.addColorStop(1, 'rgba(255,140,40,0)');
    disc(0, 0, 0.62); g.fillStyle = glow; g.fill();
    solid(() => disc(0, 0, 0.32), skin('wall'), 0.12); disc(0, 0, 0.23); fill(skin('lava')); outline(); disc(0, 0, 0.1); fill('rgba(255,236,150,.85)');
  } else if (k === 'lever') {
    solid(() => rect(-0.2, -0.32, 0.4, 0.64, 0.04), skin('wall'), 0.3); rect(-0.05, -0.24, 0.1, 0.48, 0.05); g.fillStyle = '#0d0d10'; g.fill();
    g.lineCap = 'round'; for (const [c, w] of [[DARK, 0.13], [IRON_LIGHT, 0.075]]) { g.beginPath(); g.moveTo(0, 0.04 * s); g.lineTo(0.2 * s, -0.24 * s); g.strokeStyle = c; g.lineWidth = w * s; g.stroke(); } solid(() => disc(0.2, -0.24, 0.085), '#a3382e');
  } else if (k === 'trap') {
    rect(-0.38, -0.38, 0.76, 0.76, 0.03); g.fillStyle = '#121114'; g.fill(); outline('#c8463a', 2);
    for (const x of [-0.2, 0, 0.2]) for (const y of [-0.2, 0, 0.2]) { g.beginPath(); g.moveTo(x * s, (y - 0.09) * s); g.lineTo((x + 0.05) * s, (y + 0.07) * s); g.lineTo((x - 0.05) * s, (y + 0.07) * s); g.closePath(); g.fillStyle = '#d5d8dc'; g.fill(); outline('#54575c', 0.5); }
  } else if (k === 'treasure') {
    solid(() => rect(-0.35, -0.25, 0.7, 0.5, 0.05), skin('wood')); rect(-0.35, -0.25, 0.7, 0.5, 0.05); outline(GOLD, 1.6);
    for (const x of [-0.24, 0.16]) bar(x, -0.25, 0.08, 0.5, GOLD); bar(-0.35, -0.02, 0.7, 0.03, DARK); rect(-0.07, -0.08, 0.14, 0.17, 0.02); fill('#f0cf72'); outline();
  }
  g.restore();
}
