// Éditeur de plan partagé par l'écran Plans et l'atelier plein écran : boutons d'outils, listes, dessin au pointeur.
import { TERRAINS, TERRAIN_IDS, SHAPES, SHAPE_IDS, paint, eraseAt, placeToken, tokenAt, noteNumbers, shapeCells, shapeSize, applyShape, pushUndo, dropUndo, popUndo, mapGraph, SYMBOLS, mapView, contentBounds, extentLabel } from '../../data/maps.js';
import { nextStamp } from '../../data/model.js';
import { esc, ico } from '../dom.js';
import { loadSkin } from './textures.js';
import { selectAt, isCurrent, selectionBox, selectionHas, moveSelection, resizeSelection, applySelection, covered, blocked } from '../../data/mapedit.js';
import { toast } from '../dialogs.js';
import { drawMap, drawOverlay, handlesOf, drawToolIcon, drawAmbience, currentMap, currentTool, cellSize, CELL_MIN, CELL_MAX } from './mapcanvas.js';

export const HINTS = {
  ...Object.fromEntries(TERRAINS.map((t) => [t.id, `Glissez pour peindre : ${t.label.toLowerCase()}.`])),
  ...Object.fromEntries(SHAPES.map((t) => [t.id, t.hint])),
  erase: 'Touchez pour effacer un symbole, un connecteur, puis le sol.', select: 'Touchez une salle, un couloir ou un objet pour le sélectionner, puis faites-le glisser. Les poignées rondes changent la taille d’une salle.', pan: 'Rien ne se dessine : faites défiler le plan, ou choisissez un outil.',
};
const LABELS = { ...Object.fromEntries([...TERRAINS, ...SHAPES, ...SYMBOLS].map((t) => [t.id, t.label])), erase: 'Gomme', select: 'Modifier', pan: 'Déplacer' };
const SYMBOL_HINT = 'Touchez une case pour poser le symbole ; touchez-le à nouveau pour l’enlever.';
export const toolHint = (tool) => HINTS[tool] || SYMBOL_HINT;

export const toolButton = (current, id, label = LABELS[id], hint = HINTS[id]) => `<button type="button" class="tool${current === id ? ' on' : ''}" data-action="map-tool" data-tool="${id}" aria-pressed="${current === id}" title="${esc(hint || label)}"><canvas class="tool-ic" width="56" height="56" data-icon="${id}" aria-hidden="true"></canvas><span>${esc(label)}</span></button>`;

// Barre d'état : outil en cours, dimensions, zoom, annulation.
export const mapStatus = (m, tool) => `<div class="map-status">
          <span class="tag${tool === 'pan' ? '' : ' warn'}" id="map-tool-now">Outil : ${esc(LABELS[tool])}</span>
          <p class="map-dim" id="map-dim" role="status">${esc(extentLabel(m))}</p>
          <button type="button" class="btn small" data-action="map-zoom" data-step="-6" aria-label="Réduire">${ico('minus')}</button>
          <button type="button" class="btn small" data-action="map-zoom" data-step="6" aria-label="Agrandir">${ico('plus')}</button>
          <button type="button" class="btn small" data-action="map-fit" title="Vue d’ensemble" aria-label="Vue d’ensemble">${ico('map')} <span class="lbl">Vue d’ensemble</span></button>
          <button type="button" class="btn small" data-action="map-undo" data-place="canvas" title="Annuler" aria-label="Annuler">${ico('undo')} <span class="lbl">Annuler</span></button>
          <button type="button" class="btn small" data-action="map-redo" title="Rétablir" aria-label="Rétablir">${ico('redo')} <span class="lbl">Rétablir</span></button>
          ${tool === 'pan' ? '' : `<button type="button" class="btn small" data-action="map-tool" data-tool="pan" data-place="canvas" title="Arrêter de dessiner" aria-label="Arrêter de dessiner"><span class="ic-only">${ico('move')}</span><span class="lbl">Arrêter de dessiner</span></button>`}
        </div>`;

// Sélection en cours (outil « Modifier »), ou null si le plan a changé depuis.
export const currentSelection = (ctx, m = currentMap(ctx)) => (m && currentTool(ctx) === 'select' && isCurrent(ctx.ui.mapSel, m) ? ctx.ui.mapSel : null);

function selectionLabel(sel, m) {
  if (sel.type === 'token') return SYMBOLS.find((t) => t.id === sel.tokens[0].k).label;
  if (sel.type === 'corridor') return `Couloir : ${sel.cells.length} case${sel.cells.length > 1 ? 's' : ''}`;
  const b = selectionBox(sel); return `Salle ${shapeSize(m, 'room', b.x0, b.y0, b.x1, b.y1)}`;
}

// Zone de dessin : le plan défile dans #map-scroll, seule la partie visible est dessinée ; la barre de la
// sélection flotte au-dessus, sans déplacer le plan.
export function mapBoard(m, ctx) {
  const sel = currentSelection(ctx, m);
  const act = (attr, icon, label, cls = '') => `<button type="button" class="btn small ${cls}" ${attr}>${ico(icon)} ${label}</button>`;
  return `<div class="map-board">
          <div class="tbl-wrap map-scroll" id="map-scroll"><div id="map-space"><canvas id="map-canvas" aria-label="Plan ${esc(m.name)}"></canvas><canvas id="map-over" aria-hidden="true"></canvas></div></div>
          ${sel ? `<div class="map-sel" role="toolbar" aria-label="Modifier la sélection"><b>${esc(selectionLabel(sel, m))}</b>
            ${act('data-action="map-sel-copy"', 'copy', 'Copier')}${sel.type === 'token' ? '' : act('data-action="map-sel-rotate"', 'rotate', 'Tourner')}${act('data-action="map-sel-remove"', 'trash', 'Supprimer', 'danger')}${act('data-action="map-sel-done"', 'check', 'Terminé', 'primary')}</div>` : ''}</div>`;
}

// Connecteurs du plan : choix du plan de destination.
export function portalList(m, maps) {
  const portals = mapGraph(maps).find((g) => g.map === m).portals;
  const others = maps.filter((x) => x !== m);
  if (!portals.length) return '<p class="empty">Posez un « connecteur vers un plan » sur une porte, un escalier ou une trappe pour le relier à un autre plan.</p>';
  return `<ul class="map-legend">${portals.map((p) => `<li><span class="lvl sq">${esc(p.letter)}</span>
      <label class="sr-only" for="portal-${esc(p.token.id)}">Connecteur ${esc(p.letter)} : plan de destination</label>
      <select id="portal-${esc(p.token.id)}" data-change="map-portal-target" data-portal="${esc(p.token.id)}">
        <option value="">— choisir le plan —</option>${others.map((x) => `<option value="${esc(x.id)}"${p.target === x ? ' selected' : ''}>${esc(x.name || 'Sans nom')}</option>`).join('')}<option value="+">+ Nouveau plan…</option></select>
      <button type="button" class="btn small primary" data-action="map-open" data-id="${esc(p.target?.id || '')}"${p.target ? '' : ' disabled'}>Ouvrir</button></li>`).join('')}</ul>`;
}

// Légende : description de chaque repère numéroté.
export function noteList(m) {
  const nums = noteNumbers(m); const notes = m.tokens.filter((t) => t.k === 'note');
  return notes.length ? `<ul class="map-legend">${notes.map((t) => `<li><span class="lvl">${nums.get(t.id)}</span><label class="sr-only" for="note-${esc(t.id)}">Repère ${nums.get(t.id)}</label><input id="note-${esc(t.id)}" type="text" autocomplete="off" data-input="map-note" data-note="${esc(t.id)}" value="${esc(t.label)}" placeholder="Description du repère ${nums.get(t.id)}"></li>`).join('')}</ul>` : '<p class="empty">Posez des « repères numérotés » sur le plan pour les décrire ici.</p>';
}

// Dessin au pointeur sur le canvas : seule interaction qui ne peut pas être déclarée en HTML.
export function mountEditor(root, ctx) {
  const m = currentMap(ctx);
  const canvas = root.querySelector('#map-canvas');
  if (!m || !canvas) return;
  ctx.ui.mapId = m.id;
  try { sessionStorage.setItem('grimoire-plan', m.id); } catch { /* cadre sans stockage */ } // plan rouvert après un rechargement
  const stacks = (ctx.ui.mapUndo ||= {});
  const tool = currentTool(ctx);
  const cell = cellSize(ctx);
  // zone affichée : le dessin et une large marge libre (au moins une demi-fenêtre de chaque côté),
  // recalculée après chaque tracé : le plan s'agrandit dans toutes les directions, sans limite.
  const box = root.querySelector('#map-scroll');
  const space = root.querySelector('#map-space'), over = root.querySelector('#map-over');
  let size, fitCols, fitRows, view;
  const layout = () => {
    size = [box.clientWidth, box.clientHeight];
    fitCols = Math.ceil(size[0] / cell); fitRows = Math.ceil((size[1] || window.innerHeight * 0.6) / cell);
    view = mapView(m, { margin: Math.max(8, Math.ceil(fitCols / 2), Math.ceil(fitRows / 2)), minCols: fitCols, minRows: fitRows });
    space.style.width = view.cols * cell + 'px'; space.style.height = view.rows * cell + 'px';
    Object.assign(space.dataset, { x0: view.x, y0: view.y, cell });
  };
  layout();
  // fenêtre dessinée : la partie visible et un tiers d'écran autour ; elle suit le défilement
  let win = null;
  const seen = () => ({ x0: box.scrollLeft / cell, y0: box.scrollTop / cell, x1: (box.scrollLeft + box.clientWidth) / cell, y1: (box.scrollTop + box.clientHeight) / cell });
  const span = (a, b, extra, max) => { const lo = Math.max(0, Math.floor(a - extra)), hi = Math.min(max, Math.ceil(b + extra)); return [lo, Math.max(1, hi - lo)]; };
  const redraw = () => {
    const v = seen();
    const [x, cols] = span(v.x0, v.x1, fitCols / 3, view.cols), [y, rows] = span(v.y0, v.y1, fitRows / 3, view.rows);
    win = { x: view.x + x, y: view.y + y, cols, rows };
    for (const cv of [canvas, over]) { cv.style.left = x * cell + 'px'; cv.style.top = y * cell + 'px'; }
    drawMap(canvas, m, cell, { view: win }); overlay();
  };
  const follow = () => { // redessine dès que la partie visible sort de la fenêtre dessinée
    const v = seen(), x = win.x - view.x, y = win.y - view.y;
    if (v.x0 < x || v.y0 < y || Math.min(v.x1, view.cols) > x + win.cols || Math.min(v.y1, view.rows) > y + win.rows) redraw();
  };
  let preview = null;
  const sel = currentSelection(ctx, m);
  const marks = (x) => x && { cells: (x.cells.length ? x.cells : x.tokens).map((c) => [c.x, c.y]), box: x.kind ? selectionBox(x) : null };
  let shown = marks(sel);
  const overlay = () => {
    const v = seen(), px = (n, o) => (n + (o === 'x' ? view.x - win.x : view.y - win.y)) * cell;
    drawOverlay(over, win, cell, { preview, selection: shown, clip: { x0: px(v.x0, 'x'), y0: px(v.y0, 'y'), x1: px(v.x1, 'x'), y1: px(v.y1, 'y') } });
  };
  let queued = 0; // au plus un dessin du calque par image affichée
  const show = (p) => { preview = p; if (!queued) queued = requestAnimationFrame(() => { queued = 0; if (over.isConnected) overlay(); }); };
  const changed = () => { m.updatedAt = nextStamp(m.updatedAt); if (ctx.ui.mapRedo) delete ctx.ui.mapRedo[m.id]; ctx.save(); };
  const pos = (e) => { const r = space.getBoundingClientRect(); return { x: view.x + Math.floor((e.clientX - r.left) / cell), y: view.y + Math.floor((e.clientY - r.top) / cell) }; };
  const clamp = (p) => ({ x: Math.max(view.x, Math.min(view.x + view.cols - 1, p.x)), y: Math.max(view.y, Math.min(view.y + view.rows - 1, p.y)) });
  // terrain ou gomme, de la dernière case touchée jusqu'à p : un geste rapide ne laisse pas de trous, un doigt
  // qui tremble n'efface pas deux fois la même case, et rien ne se peint hors de la partie visible
  const brush = (p) => {
    const a = drag.last, n = a ? Math.max(Math.abs(p.x - a.x), Math.abs(p.y - a.y)) : 1; const v = seen(); const done = [];
    drag.last = p;
    for (let i = 1; i <= n; i++) {
      const x = a ? Math.round(a.x + (p.x - a.x) * i / n) : p.x, y = a ? Math.round(a.y + (p.y - a.y) * i / n) : p.y;
      const c = x - view.x, r = y - view.y;
      if (c + 1 <= v.x0 || c >= v.x1 || r + 1 <= v.y0 || r >= v.y1) continue;
      if (tool === 'erase' ? eraseAt(m, x, y) : paint(m, x, y, tool)) done.push([x, y]);
    }
    if (!done.length) return;
    drag.dirty = true; // seul le voisinage des cases modifiées est redessiné
    const lo = (i) => Math.min(...done.map((q) => q[i])) - 2, hi = (i) => Math.max(...done.map((q) => q[i])) + 3;
    drawMap(canvas, m, cell, { view: win, region: { x: lo(0), y: lo(1), cols: hi(0) - lo(0), rows: hi(1) - lo(1) } });
  };
  const dim = root.querySelector('#map-dim'); const dimIdle = dim.textContent;
  // forme en cours : aperçu sur le plan et dimension au-dessus
  const showShape = (d) => {
    const label = shapeSize(m, tool, d.x0, d.y0, d.x1, d.y1);
    dim.textContent = `${SHAPES.find((t) => t.id === tool).label} : ${label}`;
    show({ shape: tool, label, cells: shapeCells(m, tool, d.x0, d.y0, d.x1, d.y1) });
  };

  const icons = () => root.querySelectorAll('canvas.tool-ic').forEach((cv) => drawToolIcon(cv, m));
  icons();
  // listes d'outils : elles gardent leur défilement après chaque rendu (l'outil choisi reste visible)
  const kept = (ctx.ui.mapStrips ||= {});
  for (const s of ['.map-tools', '.studio-tabs', '.studio-tools', '.studio-tools .tool-grid', '.studio-tools .amb-grid']) {
    const el = root.querySelector(s); const k = s === '.studio-tabs' ? s : s + ctx.ui.studioTab;
    if (!el) continue;
    [el.scrollLeft, el.scrollTop] = kept[k] || [0, 0];
    el.addEventListener('scroll', () => { kept[k] = [el.scrollLeft, el.scrollTop]; });
  }
  root.querySelectorAll('canvas.amb-ic').forEach(drawAmbience);
  // un doigt fait défiler (outil Déplacer) ou dessine ; deux doigts zooment le plan, jamais la page
  space.style.touchAction = tool === 'pan' ? 'pan-x pan-y' : 'none';
  // images de l'ambiance arrivées après le premier dessin : redessiner
  loadSkin(m)?.then(() => { if (canvas.isConnected) { icons(); redraw(); } });
  // position de lecture gardée en cases (centre de la fenêtre) : stable quand le plan s'agrandit ou au zoom
  const saved = ctx.ui.mapCenter?.[m.id];
  const b = contentBounds(m);
  const center = saved || (b ? { x: (b.x0 + b.x1 + 1) / 2, y: (b.y0 + b.y1 + 1) / 2 } : { x: view.x + view.cols / 2, y: view.y + view.rows / 2 });
  const lookAt = (c) => { box.scrollLeft = (c.x - view.x) * cell - box.clientWidth / 2; box.scrollTop = (c.y - view.y) * cell - box.clientHeight / 2; redraw(); };
  lookAt(center);
  // téléphone tourné, clavier ouvert, fenêtre agrandie : la zone libre est recalculée, le plan reste centré
  // au même endroit (une différence plus petite qu'une barre de défilement ne compte pas)
  const resized = new ResizeObserver(() => {
    if (!box.isConnected) { // écran quitté ou redessiné : un trait en cours est gardé et enregistré, annulable
      resized.disconnect();
      if (drag?.dirty) changed(); else if (drag && !drag.edit) dropUndo(stacks, m);
      drag = null; return;
    }
    if (Math.abs(box.clientWidth - size[0]) < 20 && Math.abs(box.clientHeight - size[1]) < 20) return;
    cancel(); zoom = null; space.style.transform = '';
    layout(); lookAt(ctx.ui.mapCenter?.[m.id] || center);
  });
  resized.observe(box);
  box.onscroll = () => {
    if (zoom) return;
    follow();
    (ctx.ui.mapCenter ||= {})[m.id] = { x: view.x + (box.scrollLeft + box.clientWidth / 2) / cell, y: view.y + (box.scrollTop + box.clientHeight / 2) / cell };
  };

  let drag = null;
  // outil « Déplacer » : toucher un connecteur ouvre le plan de destination
  space.onclick = (e) => {
    if (tool !== 'pan') return;
    const p = pos(e); const t = tokenAt(m, p.x, p.y);
    if (t?.k === 'portal' && ctx.db.maps.some((x) => x.id === t.to)) { ctx.ui.mapId = t.to; ctx.render({ keepScroll: true }); }
  };
  // geste interrompu (deuxième doigt, appel système…) : tout ce qu'il a tracé est retiré
  const cancel = () => {
    if (!drag) return;
    const d = drag; drag = null; preview = null; shown = marks(sel); dim.textContent = dimIdle;
    if (d.edit) overlay(); else { popUndo(stacks, m); redraw(); }
  };

  // Outil « Modifier ». Toucher sélectionne ; seule une sélection déjà faite se déplace, et ses poignées la
  // redimensionnent. Glisser ailleurs fait défiler le plan : on ne déplace rien par erreur.
  const handleAt = (e) => {
    if (!sel?.kind) return null;
    const r = space.getBoundingClientRect(); const x = e.clientX - r.left + view.x * cell, y = e.clientY - r.top + view.y * cell;
    const b = selectionBox(sel); const reach = Math.max(9, Math.min(22, (Math.min(b.x1 - b.x0, b.y1 - b.y0) + 1) * cell / 3));
    let best = null, d = reach;
    for (const h of handlesOf(b)) { const n = Math.hypot(h[2] * cell - x, h[3] * cell - y); if (n < d) { d = n; best = h; } }
    return best;
  };
  const editStart = (e, p) => {
    const handle = handleAt(e);
    drag = { edit: true, x: e.clientX, y: e.clientY, p, next: null,
      ...(handle ? { mode: 'resize', handle } : sel && selectionHas(sel, p.x, p.y) ? { mode: 'move' } : { mode: 'scroll', left: box.scrollLeft, top: box.scrollTop }) };
  };
  const editMove = (e, p) => {
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
    drag.moved = true;
    if (drag.mode === 'scroll') { box.scrollLeft = drag.left + drag.x - e.clientX; box.scrollTop = drag.top + drag.y - e.clientY; return; }
    // déplacement : case sous le doigt ; poignée : nombre de cases parcourues par le bord tiré
    const q = drag.mode === 'move' ? clamp(p) : { x: Math.round((e.clientX - drag.x) / cell), y: Math.round((e.clientY - drag.y) / cell) };
    if (drag.at && drag.at.x === q.x && drag.at.y === q.y) return;
    drag.at = q;
    let label;
    if (drag.mode === 'move') {
      const dx = q.x - drag.p.x, dy = q.y - drag.p.y;
      drag.next = dx || dy ? moveSelection(sel, dx, dy) : null;
      const n = (v, plus, minus) => (v ? `${Math.abs(v)} ${v > 0 ? plus : minus}` : '');
      label = [n(dx, '→', '←'), n(dy, '↓', '↑')].filter(Boolean).join('  ') || 'Sur place';
    } else {
      const b = selectionBox(sel); const [hx, hy] = drag.handle;
      const to = { x0: hx < 0 ? Math.min(b.x0 + q.x, b.x1) : b.x0, x1: hx > 0 ? Math.max(b.x1 + q.x, b.x0) : b.x1, y0: hy < 0 ? Math.min(b.y0 + q.y, b.y1) : b.y0, y1: hy > 0 ? Math.max(b.y1 + q.y, b.y0) : b.y1 };
      drag.next = Object.keys(to).some((k) => to[k] !== b[k]) ? resizeSelection(sel, m, to) : null;
      label = shapeSize(m, 'room', to.x0, to.y0, to.x1, to.y1);
    }
    dim.textContent = label;
    shown = marks(drag.next || sel);
    show({ shape: 'select', label, cells: shown.cells });
  };
  const editEnd = () => {
    const d = drag; drag = null; preview = null; dim.textContent = dimIdle;
    if (d.mode === 'scroll' || !d.moved) {
      if (d.moved) return;
      const p = d.p;
      ctx.ui.mapSel = selectAt(m, p.x, p.y); // un objet posé dans la salle se choisit en le touchant
      if (ctx.ui.mapSel || sel) ctx.render();
      return;
    }
    const refused = d.next && blocked(d.next);
    if (!d.next || refused) { shown = marks(sel); overlay(); if (refused) toast(refused); return; }
    pushUndo(stacks, m); ctx.ui.mapSel = applySelection(m, d.next); changed();
    if (covered(d.next)) toast('La salle en recouvre une autre : éloignez-la pour retrouver les cases recouvertes.');
    ctx.render();
  };
  space.onpointerdown = (e) => {
    if (tool === 'pan' || (e.button !== undefined && e.button > 0)) return;
    if (zoom && !zoom.d0) { zoomEnd(); return; } // zoom à la molette pas encore posé : les cases ne sont pas à leur place
    if (drag || e.isPrimary === false) { cancel(); return; }
    e.preventDefault();
    const p = pos(e);
    try { space.setPointerCapture(e.pointerId); } catch { /* sans capture */ }
    if (tool === 'select') { editStart(e, p); return; }
    pushUndo(stacks, m);
    if (SHAPE_IDS.includes(tool)) { const q = clamp(p); drag = { shape: true, x0: q.x, y0: q.y, x1: q.x, y1: q.y }; showShape(drag); }
    else if (tool === 'erase' || TERRAIN_IDS.includes(tool)) { drag = {}; brush(p); }
    else drag = { symbol: true, x: p.x, y: p.y, cx: e.clientX, cy: e.clientY }; // posé au lever du doigt : un pincement ou un glissement ne pose rien
  };
  space.onpointermove = (e) => {
    if (!drag) return;
    const p = pos(e);
    if (drag.symbol) { if (Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) > Math.max(20, cell)) cancel(); return; }
    if (drag.edit) { editMove(e, p); return; }
    if (drag.shape) { const q = clamp(p); drag.x1 = q.x; drag.y1 = q.y; showShape(drag); }
    else brush(p);
  };
  space.onpointercancel = cancel;
  space.onpointerup = () => {
    if (!drag) return;
    if (drag.edit) { editEnd(); return; }
    if (drag.symbol) { // la légende change si un repère est posé ou retiré
      const { x, y } = drag; drag = null;
      placeToken(m, x, y, tool); changed();
      if (tool === 'note' || tool === 'portal' || tokenAt(m, x, y)?.k !== tool) ctx.render(); else redraw();
      return;
    }
    // une forme se trace en glissant : un simple toucher (une seule case) ne crée rien
    const tap = drag.shape && drag.x0 === drag.x1 && drag.y0 === drag.y1;
    const dirty = drag.shape ? !tap && applyShape(m, tool, drag.x0, drag.y0, drag.x1, drag.y1) > 0 : drag.dirty;
    dim.textContent = tap ? 'Glissez pour tracer : un simple toucher ne crée rien.' : dimIdle;
    drag = null; preview = null;
    if (dirty) { changed(); ctx.render(); } else { dropUndo(stacks, m); overlay(); }
  };

  // Zoom à deux doigts (et Ctrl + molette, ou pincement du pavé tactile) : aperçu immédiat par mise à
  // l'échelle, puis le plan est redessiné net à la nouvelle taille. Le point entre les doigts reste en place.
  let zoom = null;
  const zoomStart = (cx, cy) => {
    const r = box.getBoundingClientRect();
    zoom = { mx: view.x + (box.scrollLeft + cx - r.left) / cell, my: view.y + (box.scrollTop + cy - r.top) / cell, next: cell };
    space.style.transformOrigin = '0 0';
  };
  const zoomTo = (next, cx, cy) => {
    zoom.next = Math.max(CELL_MIN, Math.min(CELL_MAX, next));
    const r = box.getBoundingClientRect();
    space.style.transform = `scale(${zoom.next / cell})`;
    box.scrollLeft = (zoom.mx - view.x) * zoom.next - (cx - r.left);
    box.scrollTop = (zoom.my - view.y) * zoom.next - (cy - r.top);
  };
  const zoomEnd = () => {
    if (!zoom) return;
    const z = zoom; zoom = null;
    if (!box.isConnected) return; // déjà redessiné par une autre action
    (ctx.ui.mapCenter ||= {})[m.id] = { x: view.x + (box.scrollLeft + box.clientWidth / 2) / z.next, y: view.y + (box.scrollTop + box.clientHeight / 2) / z.next };
    const next = Math.round(z.next);
    if (next === cell) { space.style.transform = ''; follow(); return; }
    ctx.ui.mapCell = next;
    ctx.render();
  };
  const pair = (e) => { const [a, b] = e.touches; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
  box.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 2) return;
    if (e.cancelable) e.preventDefault();
    cancel(); // le premier doigt ne dessine rien
    const t = pair(e); zoomStart(t.x, t.y); zoom.d0 = t.d;
  }, { passive: false });
  box.addEventListener('touchmove', (e) => {
    if (!zoom || e.touches.length !== 2) return;
    if (e.cancelable) e.preventDefault();
    const t = pair(e); zoomTo(cell * t.d / zoom.d0, t.x, t.y);
  }, { passive: false });
  const lift = (e) => { if (zoom?.d0 && e.touches.length < 2) zoomEnd(); };
  box.addEventListener('touchend', lift);
  box.addEventListener('touchcancel', lift);
  let wheelEnd = 0;
  box.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    if (!zoom) zoomStart(e.clientX, e.clientY);
    zoomTo(zoom.next * Math.exp(-e.deltaY / 300), e.clientX, e.clientY);
    clearTimeout(wheelEnd); wheelEnd = setTimeout(zoomEnd, 200);
  }, { passive: false });
}
