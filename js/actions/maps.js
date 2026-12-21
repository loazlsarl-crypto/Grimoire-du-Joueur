// Plans de donjon : gestion des plans, outils, annulation, export PNG et impression.
import { MAP_SIZES, newMap, cloneMap, noteNumbers, pushUndo, popUndo } from '../data/maps.js';
import { nowIso } from '../data/model.js';
import { openDialog, confirmDialog, toast } from '../ui/dialogs.js';
import { buildMapPrint } from '../ui/print.js';
import { drawMap, currentMap, cellSize } from '../ui/components/mapcanvas.js';
import { printHtml } from './backup.js';

const changed = (ctx, m) => { m.updatedAt = nowIso(); ctx.save(); };
const open = (ctx, m) => { ctx.ui.mapId = m ? m.id : null; ctx.save(); ctx.render(); };

// Image du plan à taille fixe, indépendante du zoom de l'écran.
function snapshotCanvas(m) {
  const off = document.createElement('canvas');
  drawMap(off, m, 32, { scale: 1 });
  return off;
}

export const actions = {
  async 'map-new'(_b, ctx) {
    const v = await openDialog({ title: 'Nouveau plan',
      body: `<div class="fld"><label for="nm-name">Nom</label><input id="nm-name" type="text" autocomplete="off" value="Niveau ${ctx.db.maps.length + 1}"></div>
        <div class="fld"><label for="nm-size">Taille</label><select id="nm-size">${MAP_SIZES.map(([id, l], i) => `<option value="${id}"${i === 1 ? ' selected' : ''}>${l}</option>`).join('')}</select></div>`,
      buttons: [{ label: 'Annuler', value: null }, { label: 'Créer', cls: 'primary', value: (w) => ({ name: w.querySelector('#nm-name').value.trim() || 'Plan', size: w.querySelector('#nm-size').value }) }] });
    if (!v) return;
    const m = newMap(v);
    ctx.db.maps.push(m);
    open(ctx, m);
  },

  'map-tool'(b, ctx) { ctx.ui.mapTool = b.dataset.tool; ctx.render(); },

  'map-zoom'(b, ctx) { ctx.ui.mapCell = Math.max(6, Math.min(48, cellSize(ctx) + Number(b.dataset.step))); ctx.render(); },

  // vue d'ensemble : le plan entier tient dans la zone visible
  'map-fit'(_b, ctx) {
    const m = currentMap(ctx); const box = document.getElementById('map-scroll');
    if (!m || !box) return;
    const fit = Math.floor(Math.min((box.clientWidth - 2) / m.cols, (window.innerHeight * 0.7) / m.rows));
    ctx.ui.mapCell = Math.max(6, Math.min(48, fit));
    ctx.render();
  },

  'map-undo'(_b, ctx) {
    const m = currentMap(ctx);
    if (!m) return;
    if (!popUndo(ctx.ui.mapUndo ||= {}, m)) { toast('Rien à annuler.'); return; }
    changed(ctx, m); ctx.render();
  },

  async 'map-clear'(_b, ctx) {
    const m = currentMap(ctx);
    if (!m || !(await confirmDialog('Tout effacer ?', `Le dessin de « ${m.name} » sera effacé (annulable avec « Annuler »).`, { ok: 'Effacer', danger: true }))) return;
    pushUndo(ctx.ui.mapUndo ||= {}, m);
    m.cells = {}; m.tokens = []; m.links = [];
    changed(ctx, m); ctx.render();
  },

  async 'map-del'(_b, ctx) {
    const m = currentMap(ctx);
    if (!m || !(await confirmDialog('Supprimer ce plan ?', `« ${m.name} » sera supprimé définitivement.`, { ok: 'Supprimer', danger: true }))) return;
    ctx.db.maps.splice(ctx.db.maps.indexOf(m), 1);
    if (ctx.ui.mapUndo) delete ctx.ui.mapUndo[m.id];
    open(ctx, ctx.db.maps[0]);
  },

  'map-dup'(_b, ctx) {
    const m = currentMap(ctx);
    if (!m) return;
    const copy = cloneMap(m);
    ctx.db.maps.push(copy);
    open(ctx, copy);
  },

  'map-png'(_b, ctx) {
    const m = currentMap(ctx);
    if (!m) return;
    snapshotCanvas(m).toBlob(async (blob) => {
      if (!(await ctx.download(`plan-${m.name || 'donjon'}.png`, blob))) toast('Téléchargement impossible ici : utilisez la version autonome.');
    }, 'image/png');
  },

  'map-print'(_b, ctx) {
    const m = currentMap(ctx);
    if (m) printHtml(ctx, buildMapPrint(m, snapshotCanvas(m).toDataURL('image/png'), noteNumbers(m)));
  },
};

export const changes = {
  'map-select'(el, ctx) { ctx.ui.mapId = el.value; ctx.render(); },
};

export const inputs = {
  'map-name'(el, ctx) {
    const m = currentMap(ctx);
    m.name = el.value;
    const opt = document.querySelector(`#map-select option[value="${CSS.escape(m.id)}"]`);
    if (opt) opt.textContent = m.name || 'Sans nom';
    changed(ctx, m);
  },
  // échelle : nombre positif, virgule acceptée ; une saisie invalide est ignorée
  'map-scale'(el, ctx) {
    const m = currentMap(ctx);
    const v = Number(el.value.trim().replace(',', '.'));
    const ok = Number.isFinite(v) && v > 0 && v <= 1000;
    el.toggleAttribute('aria-invalid', !ok);
    if (!ok) return;
    m.scale = v;
    const dim = document.getElementById('map-dim');
    if (dim) dim.textContent = `${m.cols} × ${m.rows} cases · 1 case = ${String(v).replace('.', ',')} m`;
    changed(ctx, m);
  },
  'map-notes'(el, ctx) { const m = currentMap(ctx); m.notes = el.value; changed(ctx, m); },
  'map-note'(el, ctx) {
    const m = currentMap(ctx);
    const t = m.tokens.find((x) => x.id === el.dataset.note);
    if (t) { t.label = el.value; changed(ctx, m); }
  },
};
