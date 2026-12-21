// Écran Plans : éditeur de plans de donjon sur grille.
import { TERRAINS, TERRAIN_IDS, SHAPES, SHAPE_IDS, SYMBOL_GROUPS, paint, eraseAt, placeToken, tokenAt, noteNumbers, shapeCells, shapeSize, applyShape, pushUndo, dropUndo, popUndo, mapGraph, SYMBOLS, SYMBOL_IDS, mapView, contentBounds, extentLabel } from '../../data/maps.js';
import { nowIso } from '../../data/model.js';
import { esc, ico, section } from '../dom.js';
import { drawMap, drawToolIcon, currentMap, currentTool, cellSize, CELL_MIN, CELL_MAX } from '../components/mapcanvas.js';

export const title = 'Plans';

const HINTS = {
  ...Object.fromEntries(TERRAINS.map((t) => [t.id, `Glissez pour peindre : ${t.label.toLowerCase()}.`])),
  ...Object.fromEntries(SHAPES.map((t) => [t.id, t.hint])),
  erase: 'Touchez pour effacer un symbole, un connecteur, puis le sol.', pan: 'Rien ne se dessine : faites défiler le plan, ou choisissez un outil.',
};
const LABELS = { ...Object.fromEntries([...TERRAINS, ...SHAPES, ...SYMBOLS].map((t) => [t.id, t.label])), erase: 'Gomme', pan: 'Déplacer' };
const SYMBOL_HINT = 'Touchez une case pour poser le symbole ; touchez-le à nouveau pour l’enlever.';

export function render(_c, ctx) {
  const maps = ctx.db.maps;
  const cur = currentMap(ctx);
  const tool = currentTool(ctx);
  const head = `<div class="home-head"><h1>Plans de donjon</h1>
      <button type="button" class="btn primary" data-action="map-new">${ico('plus')} Nouveau plan</button></div>`;
  if (!cur) return head + `<div class="card"><p>Aucun plan pour l’instant. Créez-en un pour dessiner salles, couloirs, portes et repères.</p></div>`;
  const tbtn = (id, label, hint) => `<button type="button" class="tool${tool === id ? ' on' : ''}" data-action="map-tool" data-tool="${id}" aria-pressed="${tool === id}" title="${esc(hint || label)}"><canvas class="tool-ic" width="56" height="56" data-icon="${id}" aria-hidden="true"></canvas><span>${esc(label)}</span></button>`;
  const isModule = TERRAIN_IDS.includes(tool) || SYMBOL_IDS.includes(tool);
  const graph = mapGraph(maps);
  const portals = graph.find((g) => g.map === cur).portals;
  const others = maps.filter((m) => m !== cur);
  const portalRow = (p) => `<li><span class="lvl sq">${esc(p.letter)}</span>
      <label class="sr-only" for="portal-${esc(p.token.id)}">Connecteur ${esc(p.letter)} : plan de destination</label>
      <select id="portal-${esc(p.token.id)}" data-change="map-portal-target" data-portal="${esc(p.token.id)}">
        <option value="">— choisir le plan —</option>${others.map((m) => `<option value="${esc(m.id)}"${p.target === m ? ' selected' : ''}>${esc(m.name || 'Sans nom')}</option>`).join('')}<option value="+">+ Nouveau plan…</option></select>
      <button type="button" class="btn small primary" data-action="map-open" data-id="${esc(p.target?.id || '')}"${p.target ? '' : ' disabled'}>Ouvrir</button></li>`;
  const linked = graph.some((g) => g.portals.length);
  const overview = `<ul class="map-graph">${graph.map((g) => `<li class="${g.map === cur ? 'on' : ''}"><button type="button" class="btn small${g.map === cur ? ' primary' : ''}" data-action="map-open" data-id="${esc(g.map.id)}"${g.map === cur ? ' aria-current="true"' : ''}>${esc(g.map.name || 'Sans nom')}</button>
      ${g.portals.length ? g.portals.map((p) => `<span class="tag${p.target ? '' : ' warn'}">${esc(p.letter)} → ${esc(p.target ? p.target.name || 'Sans nom' : 'à relier')}</span>`).join('') : '<span class="hint">aucun connecteur</span>'}</li>`).join('')}</ul>`;
  const nums = noteNumbers(cur);
  const notes = cur.tokens.filter((t) => t.k === 'note');
  return head + `
    <div class="card map-bar">
      <div class="fld"><label for="map-select">Plan</label><select id="map-select" data-change="map-select">${maps.map((m) => `<option value="${esc(m.id)}"${m.id === cur.id ? ' selected' : ''}>${esc(m.name || 'Sans nom')}</option>`).join('')}</select></div>
    </div>
    <div class="map-layout">
      <div class="map-tools" role="toolbar" aria-label="Outils de dessin">
        <div class="card map-trace">
          <div class="tool-grid">${SHAPES.map((t) => tbtn(t.id, t.label, t.hint)).join('')}${tbtn('erase', 'Gomme', HINTS.erase)}${tbtn('pan', 'Déplacer', HINTS.pan)}</div>
          <p class="hint" id="map-hint">${esc(HINTS[tool] || SYMBOL_HINT)}</p>
        </div>
        ${section('Modules', `<div class="map-mods">
          <h3>Terrains</h3><div class="tool-grid">${TERRAINS.map((t) => tbtn(t.id, t.label, HINTS[t.id])).join('')}</div>
          ${SYMBOL_GROUPS.map((g) => `<h3>${esc(g.label)}</h3><div class="tool-grid">${g.symbols.map((sy) => tbtn(sy.id, sy.label)).join('')}</div>`).join('')}
        </div>`, { open: isModule, id: 'map-mods' })}
      </div>
      <div class="map-main">
        <div class="map-status">
          <span class="tag${tool === 'pan' ? '' : ' warn'}" id="map-tool-now">Outil : ${esc(LABELS[tool])}</span>
          <p class="map-dim" id="map-dim" role="status">${esc(extentLabel(cur))}</p>
          <button type="button" class="btn small" data-action="map-zoom" data-step="-6" aria-label="Réduire">${ico('minus')}</button>
          <button type="button" class="btn small" data-action="map-zoom" data-step="6" aria-label="Agrandir">${ico('plus')}</button>
          <button type="button" class="btn small" data-action="map-fit">${ico('map')} Vue d’ensemble</button>
          <button type="button" class="btn small" data-action="map-undo" data-place="canvas">${ico('undo')} Annuler</button>
          ${tool === 'pan' ? '' : `<button type="button" class="btn small" data-action="map-tool" data-tool="pan" data-place="canvas">Arrêter de dessiner</button>`}
        </div>
        <div class="tbl-wrap map-scroll" id="map-scroll"><canvas id="map-canvas" aria-label="Plan ${esc(cur.name)}"></canvas></div>
        ${section('Réglages du plan', `<div class="map-set">
      <div class="fld"><label for="map-name">Nom du plan</label><input id="map-name" type="text" autocomplete="off" data-input="map-name" value="${esc(cur.name)}"></div>
      <div class="fld"><label for="map-scale">Échelle (mètres par case)</label><input id="map-scale" type="text" inputmode="decimal" autocomplete="off" data-input="map-scale" value="${esc(String(cur.scale).replace('.', ','))}"></div>
      <div class="row-actions">
        <button type="button" class="btn small" data-action="map-png">${ico('save')} Image PNG</button>
        <button type="button" class="btn small" data-action="map-print">${ico('print')} Imprimer</button>
        <button type="button" class="btn small" data-action="map-dup">${ico('copy')} Dupliquer</button>
        <button type="button" class="btn small danger" data-action="map-clear">Tout effacer</button>
        <button type="button" class="btn small danger" data-action="map-del">${ico('trash')} Supprimer</button>
      </div></div>`, { open: false, id: 'map-settings' })}
        <div class="card"><h2>Connecteurs vers d’autres plans</h2>
          ${portals.length ? `<ul class="map-legend">${portals.map(portalRow).join('')}</ul>` : '<p class="empty">Posez un « connecteur vers un plan » sur une porte, un escalier ou une trappe pour le relier à un autre plan.</p>'}
          <p class="hint">Avec l’outil « Déplacer », touchez un connecteur sur le plan pour ouvrir sa destination.</p>
          ${linked || maps.length > 1 ? `<h3>Vue globale</h3>${overview}` : ''}
        </div>
        <div class="card"><h2>Légende des repères</h2>
          ${notes.length ? `<ul class="map-legend">${notes.map((t) => `<li><span class="lvl">${nums.get(t.id)}</span><label class="sr-only" for="note-${esc(t.id)}">Repère ${nums.get(t.id)}</label><input id="note-${esc(t.id)}" type="text" autocomplete="off" data-input="map-note" data-note="${esc(t.id)}" value="${esc(t.label)}" placeholder="Description du repère ${nums.get(t.id)}"></li>`).join('')}</ul>` : '<p class="empty">Posez des « repères numérotés » sur le plan pour les décrire ici.</p>'}
          <div class="fld"><label for="map-notes">Notes du plan</label><textarea id="map-notes" rows="3" data-input="map-notes">${esc(cur.notes)}</textarea></div>
        </div>
      </div>
    </div>`;
}

// Dessin au pointeur sur le canvas : seule interaction qui ne peut pas être déclarée en HTML.
export function mount(root, ctx) {
  const m = currentMap(ctx);
  const canvas = root.querySelector('#map-canvas');
  if (!m || !canvas) return;
  ctx.ui.mapId = m.id;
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

  root.querySelectorAll('canvas.tool-ic').forEach(drawToolIcon);
  // un doigt fait défiler (outil Déplacer) ou dessine ; deux doigts zooment le plan, jamais la page
  canvas.style.touchAction = tool === 'pan' ? 'pan-x pan-y' : 'none';
  redraw();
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
