// Écran Plans : éditeur de plans de donjon sur grille.
import { TERRAINS, TERRAIN_IDS, SHAPES, SHAPE_IDS, SYMBOL_GROUPS, paint, eraseAt, placeToken, tokenAt, noteNumbers, shapeCells, shapeSize, applyShape, pushUndo, dropUndo } from '../../data/maps.js';
import { nowIso } from '../../data/model.js';
import { esc, ico } from '../dom.js';
import { drawMap, drawToolIcon, currentMap, currentTool, cellSize } from '../components/mapcanvas.js';

export const title = 'Plans';

const HINTS = {
  ...Object.fromEntries(TERRAINS.map((t) => [t.id, `Glissez pour peindre : ${t.label.toLowerCase()}.`])),
  ...Object.fromEntries(SHAPES.map((t) => [t.id, t.hint])),
  erase: 'Touchez pour effacer un symbole, un connecteur, puis le sol.', pan: 'Faites défiler le plan sans dessiner.',
};
const SYMBOL_HINT = 'Touchez une case pour poser le symbole ; touchez-le à nouveau pour l’enlever.';

export function render(_c, ctx) {
  const maps = ctx.db.maps;
  const cur = currentMap(ctx);
  const tool = currentTool(ctx);
  const head = `<div class="home-head"><h1>Plans de donjon</h1>
      <button type="button" class="btn primary" data-action="map-new">${ico('plus')} Nouveau plan</button></div>`;
  if (!cur) return head + `<div class="card"><p>Aucun plan pour l’instant. Créez-en un pour dessiner salles, couloirs, portes et repères.</p></div>`;
  const tbtn = (id, label, hint) => `<button type="button" class="tool${tool === id ? ' on' : ''}" data-action="map-tool" data-tool="${id}" aria-pressed="${tool === id}" title="${esc(hint || label)}"><canvas class="tool-ic" width="56" height="56" data-icon="${id}" aria-hidden="true"></canvas><span>${esc(label)}</span></button>`;
  const nums = noteNumbers(cur);
  const notes = cur.tokens.filter((t) => t.k === 'note');
  return head + `
    <div class="card map-bar">
      <div class="fld"><label for="map-select">Plan</label><select id="map-select" data-change="map-select">${maps.map((m) => `<option value="${esc(m.id)}"${m.id === cur.id ? ' selected' : ''}>${esc(m.name || 'Sans nom')}</option>`).join('')}</select></div>
      <div class="fld"><label for="map-name">Nom du plan</label><input id="map-name" type="text" autocomplete="off" data-input="map-name" value="${esc(cur.name)}"></div>
      <div class="fld"><label for="map-scale">Échelle (mètres par case)</label><input id="map-scale" type="text" inputmode="decimal" autocomplete="off" data-input="map-scale" value="${esc(String(cur.scale).replace('.', ','))}"></div>
      <div class="row-actions">
        <button type="button" class="btn small" data-action="map-undo">${ico('undo')} Annuler</button>
        <button type="button" class="btn small" data-action="map-zoom" data-step="-6" aria-label="Réduire">${ico('minus')}</button>
        <button type="button" class="btn small" data-action="map-zoom" data-step="6" aria-label="Agrandir">${ico('plus')}</button>
        <button type="button" class="btn small" data-action="map-fit">${ico('map')} Vue d’ensemble</button>
        <button type="button" class="btn small" data-action="map-png">${ico('save')} Image PNG</button>
        <button type="button" class="btn small" data-action="map-print">${ico('print')} Imprimer</button>
        <button type="button" class="btn small" data-action="map-dup">${ico('copy')} Dupliquer</button>
        <button type="button" class="btn small danger" data-action="map-clear">Tout effacer</button>
        <button type="button" class="btn small danger" data-action="map-del">${ico('trash')} Supprimer</button>
      </div>
    </div>
    <div class="map-layout">
      <div class="card map-tools" role="toolbar" aria-label="Modules de dessin">
        <h2>Tracer</h2><div class="tool-grid">${SHAPES.map((t) => tbtn(t.id, t.label, t.hint)).join('')}${tbtn('erase', 'Gomme', HINTS.erase)}${tbtn('pan', 'Déplacer', HINTS.pan)}</div>
        <h2>Terrains</h2><div class="tool-grid">${TERRAINS.map((t) => tbtn(t.id, t.label, HINTS[t.id])).join('')}</div>
        ${SYMBOL_GROUPS.map((g) => `<h2>${esc(g.label)}</h2><div class="tool-grid">${g.symbols.map((sy) => tbtn(sy.id, sy.label)).join('')}</div>`).join('')}
        <p class="hint" id="map-hint">${esc(HINTS[tool] || SYMBOL_HINT)}</p>
      </div>
      <div class="map-main">
        <p class="map-dim" id="map-dim" role="status">${cur.cols} × ${cur.rows} cases · 1 case = ${esc(String(cur.scale).replace('.', ','))} m</p>
        <div class="tbl-wrap map-scroll" id="map-scroll"><canvas id="map-canvas" aria-label="Plan ${esc(cur.name)} : ${cur.cols} × ${cur.rows} cases"></canvas></div>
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
  const redraw = (preview) => drawMap(canvas, m, cell, { preview });
  const changed = () => { m.updatedAt = nowIso(); ctx.save(); };
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: Math.floor((e.clientX - r.left) / cell), y: Math.floor((e.clientY - r.top) / cell) }; };
  const clamp = (p) => ({ x: Math.max(0, Math.min(m.cols - 1, p.x)), y: Math.max(0, Math.min(m.rows - 1, p.y)) });
  const brush = (p) => (tool === 'erase' ? !!eraseAt(m, p.x, p.y) : paint(m, p.x, p.y, tool));
  const dim = root.querySelector('#map-dim'); const dimIdle = dim.textContent;
  // forme en cours : aperçu sur le plan et dimension au-dessus
  const showShape = (d) => {
    const label = shapeSize(m, tool, d.x0, d.y0, d.x1, d.y1);
    dim.textContent = `${SHAPES.find((t) => t.id === tool).label} : ${label}`;
    redraw({ shape: tool, label, cells: shapeCells(m, tool, d.x0, d.y0, d.x1, d.y1) });
  };

  root.querySelectorAll('canvas.tool-ic').forEach(drawToolIcon);
  canvas.style.touchAction = tool === 'pan' ? 'auto' : 'none';
  redraw();

  let drag = null;
  canvas.onpointerdown = (e) => {
    if (tool === 'pan' || (e.button !== undefined && e.button > 0)) return;
    e.preventDefault();
    const p = pos(e);
    pushUndo(stacks, m);
    if (SHAPE_IDS.includes(tool)) { const q = clamp(p); drag = { shape: true, x0: q.x, y0: q.y, x1: q.x, y1: q.y }; showShape(drag); }
    else if (tool === 'erase' || TERRAIN_IDS.includes(tool)) { drag = { dirty: brush(p) }; redraw(); }
    else { // symbole : la légende change si un repère est posé ou retiré
      placeToken(m, p.x, p.y, tool); changed();
      if (tool === 'note' || tokenAt(m, p.x, p.y)?.k !== tool) ctx.render(); else redraw();
      return;
    }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* sans capture */ }
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const p = pos(e);
    if (drag.shape) { const q = clamp(p); drag.x1 = q.x; drag.y1 = q.y; showShape(drag); }
    else if (brush(p)) { drag.dirty = true; redraw(); }
  };
  canvas.onpointerup = canvas.onpointercancel = () => {
    if (!drag) return;
    const dirty = drag.shape ? applyShape(m, tool, drag.x0, drag.y0, drag.x1, drag.y1) > 0 : drag.dirty;
    dim.textContent = dimIdle;
    drag = null;
    if (dirty) { changed(); ctx.render(); } else { dropUndo(stacks, m); redraw(); }
  };
}
