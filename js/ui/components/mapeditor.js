// Éditeur de plan partagé par l'écran Plans et l'atelier plein écran : boutons d'outils, listes, dessin au pointeur.
import { TERRAINS, TERRAIN_IDS, SHAPES, SHAPE_IDS, paint, eraseAt, placeToken, tokenAt, noteNumbers, shapeCells, shapeSize, applyShape, pushUndo, dropUndo, popUndo, mapGraph, SYMBOLS, mapView, contentBounds, extentLabel } from '../../data/maps.js';
import { nowIso } from '../../data/model.js';
import { esc, ico } from '../dom.js';
import { loadSkin } from './textures.js';
import { drawMap, drawToolIcon, drawAmbience, currentMap, currentTool, cellSize, CELL_MIN, CELL_MAX } from './mapcanvas.js';

export const HINTS = {
  ...Object.fromEntries(TERRAINS.map((t) => [t.id, `Glissez pour peindre : ${t.label.toLowerCase()}.`])),
  ...Object.fromEntries(SHAPES.map((t) => [t.id, t.hint])),
  erase: 'Touchez pour effacer un symbole, un connecteur, puis le sol.', pan: 'Rien ne se dessine : faites défiler le plan, ou choisissez un outil.',
};
const LABELS = { ...Object.fromEntries([...TERRAINS, ...SHAPES, ...SYMBOLS].map((t) => [t.id, t.label])), erase: 'Gomme', pan: 'Déplacer' };
const SYMBOL_HINT = 'Touchez une case pour poser le symbole ; touchez-le à nouveau pour l’enlever.';
export const toolHint = (tool) => HINTS[tool] || SYMBOL_HINT;

export const toolButton = (current, id, label = LABELS[id], hint = HINTS[id]) => `<button type="button" class="tool${current === id ? ' on' : ''}" data-action="map-tool" data-tool="${id}" aria-pressed="${current === id}" title="${esc(hint || label)}"><canvas class="tool-ic" width="56" height="56" data-icon="${id}" aria-hidden="true"></canvas><span>${esc(label)}</span></button>`;

// Barre d'état : outil en cours, dimensions, zoom, annulation.
export const mapStatus = (m, tool) => `<div class="map-status">
          <span class="tag${tool === 'pan' ? '' : ' warn'}" id="map-tool-now">Outil : ${esc(LABELS[tool])}</span>
          <p class="map-dim" id="map-dim" role="status">${esc(extentLabel(m))}</p>
          <button type="button" class="btn small" data-action="map-zoom" data-step="-6" aria-label="Réduire">${ico('minus')}</button>
          <button type="button" class="btn small" data-action="map-zoom" data-step="6" aria-label="Agrandir">${ico('plus')}</button>
          <button type="button" class="btn small" data-action="map-fit">${ico('map')} Vue d’ensemble</button>
          <button type="button" class="btn small" data-action="map-undo" data-place="canvas">${ico('undo')} Annuler</button>
          ${tool === 'pan' ? '' : `<button type="button" class="btn small" data-action="map-tool" data-tool="pan" data-place="canvas">Arrêter de dessiner</button>`}
        </div>`;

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
  const fitCols = Math.ceil(box.clientWidth / cell), fitRows = Math.ceil((box.clientHeight || window.innerHeight * 0.6) / cell);
  const view = mapView(m, { margin: Math.max(8, Math.ceil(fitCols / 2), Math.ceil(fitRows / 2)), minCols: fitCols, minRows: fitRows });
  const redraw = (preview) => drawMap(canvas, m, cell, { view, preview });
  const changed = () => { m.updatedAt = nowIso(); ctx.save(); };
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: view.x + Math.floor((e.clientX - r.left) / cell), y: view.y + Math.floor((e.clientY - r.top) / cell) }; };
  const clamp = (p) => ({ x: Math.max(view.x, Math.min(view.x + view.cols - 1, p.x)), y: Math.max(view.y, Math.min(view.y + view.rows - 1, p.y)) });
  const brush = (p) => (tool === 'erase' ? !!eraseAt(m, p.x, p.y) : paint(m, p.x, p.y, tool));
  const dim = root.querySelector('#map-dim'); const dimIdle = dim.textContent;
  // forme en cours : aperçu sur le plan et dimension au-dessus
  const showShape = (d) => {
    const label = shapeSize(m, tool, d.x0, d.y0, d.x1, d.y1);
    dim.textContent = `${SHAPES.find((t) => t.id === tool).label} : ${label}`;
    redraw({ shape: tool, label, cells: shapeCells(m, tool, d.x0, d.y0, d.x1, d.y1) });
  };

  const icons = () => root.querySelectorAll('canvas.tool-ic').forEach((cv) => drawToolIcon(cv, m));
  icons();
  root.querySelectorAll('canvas.amb-ic').forEach(drawAmbience);
  // un doigt fait défiler (outil Déplacer) ou dessine ; deux doigts zooment le plan, jamais la page
  canvas.style.touchAction = tool === 'pan' ? 'pan-x pan-y' : 'none';
  redraw();
  // images de l'ambiance arrivées après le premier dessin : redessiner, sauf pendant un tracé (qui redessine déjà)
  loadSkin(m)?.then(() => { if (canvas.isConnected) { icons(); if (!drag) redraw(); } });
  // position de lecture gardée en cases (centre de la fenêtre) : stable quand le plan s'agrandit ou au zoom
  const saved = ctx.ui.mapCenter?.[m.id];
  const b = contentBounds(m);
  const center = saved || (b ? { x: (b.x0 + b.x1 + 1) / 2, y: (b.y0 + b.y1 + 1) / 2 } : { x: view.x + view.cols / 2, y: view.y + view.rows / 2 });
  box.scrollLeft = (center.x - view.x) * cell - box.clientWidth / 2;
  box.scrollTop = (center.y - view.y) * cell - box.clientHeight / 2;
  box.onscroll = () => {
    if (zoom) return;
    (ctx.ui.mapCenter ||= {})[m.id] = { x: view.x + (box.scrollLeft + box.clientWidth / 2) / cell, y: view.y + (box.scrollTop + box.clientHeight / 2) / cell };
  };

  let drag = null;
  // outil « Déplacer » : toucher un connecteur ouvre le plan de destination
  canvas.onclick = (e) => {
    if (tool !== 'pan') return;
    const p = pos(e); const t = tokenAt(m, p.x, p.y);
    if (t?.k === 'portal' && ctx.db.maps.some((x) => x.id === t.to)) { ctx.ui.mapId = t.to; ctx.render({ keepScroll: true }); }
  };
  // geste interrompu (deuxième doigt, appel système…) : tout ce qu'il a tracé est retiré
  const cancel = () => { if (!drag) return; drag = null; popUndo(stacks, m); dim.textContent = dimIdle; redraw(); };
  canvas.onpointerdown = (e) => {
    if (tool === 'pan' || (e.button !== undefined && e.button > 0)) return;
    if (drag || e.isPrimary === false) { cancel(); return; }
    e.preventDefault();
    const p = pos(e);
    pushUndo(stacks, m);
    if (SHAPE_IDS.includes(tool)) { const q = clamp(p); drag = { shape: true, x0: q.x, y0: q.y, x1: q.x, y1: q.y }; showShape(drag); }
    else if (tool === 'erase' || TERRAIN_IDS.includes(tool)) { drag = { dirty: brush(p) }; redraw(); }
    else drag = { symbol: true, x: p.x, y: p.y }; // posé au lever du doigt : un pincement ne pose rien
    try { canvas.setPointerCapture(e.pointerId); } catch { /* sans capture */ }
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const p = pos(e);
    if (drag.symbol) return;
    if (drag.shape) { const q = clamp(p); drag.x1 = q.x; drag.y1 = q.y; showShape(drag); }
    else if (brush(p)) { drag.dirty = true; redraw(); }
  };
  canvas.onpointercancel = cancel;
  canvas.onpointerup = () => {
    if (!drag) return;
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
    drag = null;
    if (dirty) { changed(); ctx.render(); } else { dropUndo(stacks, m); redraw(); }
  };

  // Zoom à deux doigts (et Ctrl + molette, ou pincement du pavé tactile) : aperçu immédiat par mise à
  // l'échelle, puis le plan est redessiné net à la nouvelle taille. Le point entre les doigts reste en place.
  let zoom = null;
  const zoomStart = (cx, cy) => {
    const r = box.getBoundingClientRect();
    zoom = { mx: view.x + (box.scrollLeft + cx - r.left) / cell, my: view.y + (box.scrollTop + cy - r.top) / cell, next: cell };
    canvas.style.transformOrigin = '0 0';
  };
  const zoomTo = (next, cx, cy) => {
    zoom.next = Math.max(CELL_MIN, Math.min(CELL_MAX, next));
    const r = box.getBoundingClientRect();
    canvas.style.transform = `scale(${zoom.next / cell})`;
    box.scrollLeft = (zoom.mx - view.x) * zoom.next - (cx - r.left);
    box.scrollTop = (zoom.my - view.y) * zoom.next - (cy - r.top);
  };
  const zoomEnd = () => {
    if (!zoom) return;
    const z = zoom; zoom = null;
    (ctx.ui.mapCenter ||= {})[m.id] = { x: view.x + (box.scrollLeft + box.clientWidth / 2) / z.next, y: view.y + (box.scrollTop + box.clientHeight / 2) / z.next };
    const next = Math.round(z.next);
    if (next === cell) { canvas.style.transform = ''; return; }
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
