// Écran Plans : liste, réglages et éditeur de plans de donjon sur grille.
import { TERRAINS, TERRAIN_IDS, SHAPES, SYMBOL_GROUPS, SYMBOL_IDS, mapGraph } from '../../data/maps.js';
import { AMBIENCES, ambienceOf } from '../../data/ambiences.js';
import { esc, ico, section } from '../dom.js';
import { currentMap, currentTool } from '../components/mapcanvas.js';
import { toolButton, toolHint, mapStatus, portalList, noteList, mountEditor } from '../components/mapeditor.js';

export const title = 'Plans';

export function render(_c, ctx) {
  const maps = ctx.db.maps;
  const cur = currentMap(ctx);
  const tool = currentTool(ctx);
  const head = `<div class="home-head"><h1>Plans de donjon</h1>
      <button type="button" class="btn primary" data-action="map-new">${ico('plus')} Nouveau plan</button></div>`;
  if (!cur) return head + `<div class="card"><p>Aucun plan pour l’instant. Créez-en un pour dessiner salles, couloirs, portes et repères.</p></div>`;
  const isModule = TERRAIN_IDS.includes(tool) || SYMBOL_IDS.includes(tool);
  const graph = mapGraph(maps);
  const linked = graph.some((g) => g.portals.length);
  const overview = `<ul class="map-graph">${graph.map((g) => `<li class="${g.map === cur ? 'on' : ''}"><button type="button" class="btn small${g.map === cur ? ' primary' : ''}" data-action="map-open" data-id="${esc(g.map.id)}"${g.map === cur ? ' aria-current="true"' : ''}>${esc(g.map.name || 'Sans nom')}</button>
      ${g.portals.length ? g.portals.map((p) => `<span class="tag${p.target ? '' : ' warn'}">${esc(p.letter)} → ${esc(p.target ? p.target.name || 'Sans nom' : 'à relier')}</span>`).join('') : '<span class="hint">aucun connecteur</span>'}</li>`).join('')}</ul>`;
  return head + `
    <div class="card map-bar">
      <div class="fld"><label for="map-select">Plan</label><select id="map-select" data-change="map-select">${maps.map((m) => `<option value="${esc(m.id)}"${m.id === cur.id ? ' selected' : ''}>${esc(m.name || 'Sans nom')}</option>`).join('')}</select></div>
      <div class="fld"><label for="map-amb">Ambiance</label><select id="map-amb" data-change="map-ambience">${AMBIENCES.map((a) => `<option value="${a.id}"${a === ambienceOf(cur) ? ' selected' : ''}>${esc(a.label)}</option>`).join('')}</select></div>
      <button type="button" class="btn primary" data-action="map-studio">${ico('map')} Ouvrir l’atelier plein écran</button>
    </div>
    <div class="map-layout">
      <div class="map-tools" role="toolbar" aria-label="Outils de dessin">
        <div class="card map-trace">
          <div class="tool-grid">${[...SHAPES.map((t) => t.id), 'erase', 'pan'].map((id) => toolButton(tool, id)).join('')}</div>
          <p class="hint" id="map-hint">${esc(toolHint(tool))}</p>
        </div>
        ${section('Modules', `<div class="map-mods">
          <h3>Terrains</h3><div class="tool-grid">${TERRAINS.map((t) => toolButton(tool, t.id)).join('')}</div>
          ${SYMBOL_GROUPS.map((g) => `<h3>${esc(g.label)}</h3><div class="tool-grid">${g.symbols.map((sy) => toolButton(tool, sy.id)).join('')}</div>`).join('')}
        </div>`, { open: isModule, id: 'map-mods' })}
      </div>
      <div class="map-main">
        ${mapStatus(cur, tool)}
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
          ${portalList(cur, maps)}
          <p class="hint">Avec l’outil « Déplacer », touchez un connecteur sur le plan pour ouvrir sa destination.</p>
          ${linked || maps.length > 1 ? `<h3>Vue globale</h3>${overview}` : ''}
        </div>
        <div class="card"><h2>Légende des repères</h2>
          ${noteList(cur)}
          <div class="fld"><label for="map-notes">Notes du plan</label><textarea id="map-notes" rows="3" data-input="map-notes">${esc(cur.notes)}</textarea></div>
        </div>
      </div>
    </div>`;
}

export const mount = mountEditor;
