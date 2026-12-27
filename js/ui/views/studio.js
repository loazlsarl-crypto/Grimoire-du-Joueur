// Atelier : fenêtre plein écran pour dessiner un plan. Le plan occupe toute la place ; les outils sont
// rangés par onglets, et l'ambiance choisie donne les textures (murs et angles se posent tout seuls).
import { TERRAIN_IDS, SHAPES, SYMBOL_GROUPS } from '../../data/maps.js';
import { AMBIENCES, ambienceOf } from '../../data/ambiences.js';
import { esc, ico } from '../dom.js';
import { currentMap, currentTool } from '../components/mapcanvas.js';
import { toolButton, toolHint, mapStatus, mapBoard, portalList, noteList, mountEditor } from '../components/mapeditor.js';

export const title = 'Atelier de plans';

const ids = (g) => g.symbols.map((s) => s.id);
const TABS = [
  { id: 'ambience', label: 'Ambiance' },
  { id: 'trace', label: 'Tracer', tools: SHAPES.map((t) => t.id) },
  { id: 'terrain', label: 'Sols et eau', tools: TERRAIN_IDS },
  { id: 'doors', label: 'Portes', tools: ids(SYMBOL_GROUPS[0]) },
  { id: 'decor', label: 'Décor', tools: ids(SYMBOL_GROUPS[1]) },
  { id: 'marks', label: 'Repères', tools: [...ids(SYMBOL_GROUPS[2]), ...ids(SYMBOL_GROUPS[3])] },
];

export function render(_c, ctx) {
  const m = currentMap(ctx);
  const close = `<button type="button" class="btn small" data-action="studio-close" aria-label="Fermer l’atelier">${ico('close')} <span class="lbl">Fermer</span></button>`;
  if (!m) return `<div class="studio"><header class="studio-top">${close}</header><p class="empty">Aucun plan. <button type="button" class="btn primary" data-action="map-new">${ico('plus')} Nouveau plan</button></p></div>`;
  const tool = currentTool(ctx);
  const tab = TABS.find((t) => t.id === ctx.ui.studioTab) || TABS[1];
  const amb = ambienceOf(m);
  const tools = tab.tools
    ? `<div class="tool-grid">${['pan', 'select', 'erase', ...tab.tools].map((id) => toolButton(tool, id)).join('')}</div>`
    : `<div class="amb-grid">${AMBIENCES.map((a) => `<button type="button" class="amb${a === amb ? ' on' : ''}" data-action="map-ambience" data-id="${a.id}" aria-pressed="${a === amb}" title="${esc(a.hint)}"><canvas class="amb-ic" width="192" height="120" data-ambience="${a.id}" aria-hidden="true"></canvas><b>${esc(a.label)}</b></button>`).join('')}</div>`;
  const has = (k) => m.tokens.some((t) => t.k === k);
  return `<div class="studio" role="dialog" aria-label="Atelier de plans" tabindex="-1">
    <header class="studio-top">${close}
      <label class="sr-only" for="map-name">Nom du plan</label><input id="map-name" type="text" autocomplete="off" data-input="map-name" value="${esc(m.name)}">
      <span class="studio-amb">${esc(amb.label)}</span></header>
    <div class="studio-body">
      <div class="studio-panel">
        <div class="studio-tabs" role="group" aria-label="Familles d’outils">${TABS.map((t) => `<button type="button" class="${t === tab ? 'on' : ''}" data-action="studio-tab" data-tab="${t.id}" aria-pressed="${t === tab}">${esc(t.label)}</button>`).join('')}</div>
        <div class="studio-tools">${tools}
          ${tab.id === 'doors' && has('portal') ? portalList(m, ctx.db.maps) : ''}${tab.id === 'marks' && has('note') ? noteList(m) : ''}</div>
        <p class="hint">${esc(tab.tools ? toolHint(tool) : 'L’ambiance change les textures de tout le plan, sans toucher au tracé.')}</p>
      </div>
      <div class="studio-main">${mapStatus(m, tool)}
        ${mapBoard(m, ctx)}</div>
    </div></div>`;
}

export function mount(root, ctx) {
  mountEditor(root, ctx);
  const box = root.querySelector('.studio');
  // Échap termine la modification en cours, sinon ferme l'atelier ; le focus reste dans la fenêtre après chaque rendu
  box.onkeydown = (e) => { if (e.key === 'Escape') (box.querySelector('[data-action="map-sel-done"]') || box.querySelector('[data-action="studio-close"]')).click(); };
  setTimeout(() => { if (box.isConnected && document.activeElement === document.body) box.focus({ preventScroll: true }); });
}
