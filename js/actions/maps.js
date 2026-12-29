// Plans de donjon : gestion des plans, outils, annulation, export PNG et impression.
import { newMap, cloneMap, noteNumbers, mapGraph, unlinkMap, pushUndo, stepHistory, contentBounds, extentLabel } from '../data/maps.js';
import { copySelection, rotateSelection, applySelection, removeSelection, covered } from '../data/mapedit.js';
import { AMBIENCES, AMBIENCE_IDS, DEFAULT_AMBIENCE } from '../data/ambiences.js';
import { nextStamp, markDeleted } from '../data/model.js';
import { openDialog, confirmDialog, toast } from '../ui/dialogs.js';
import { buildMapPrint } from '../ui/print.js';
import { loadSkin } from '../ui/components/textures.js';
import { currentSelection } from '../ui/components/mapeditor.js';
import { drawMap, drawAmbience, currentMap, cellSize, CELL_MIN, CELL_MAX } from '../ui/components/mapcanvas.js';
import { printHtml } from './backup.js';

const changed = (ctx, m) => { m.updatedAt = nextStamp(m.updatedAt); ctx.save(); };
// tracé modifié : ce qui avait été annulé ne peut plus être rétabli
const drawn = (ctx, m) => { if (ctx.ui.mapRedo) delete ctx.ui.mapRedo[m.id]; changed(ctx, m); ctx.render(); };
const history = (ctx, from, to, empty) => {
  const m = currentMap(ctx);
  if (!m) return;
  if (!stepHistory(ctx.ui[from] ||= {}, ctx.ui[to] ||= {}, m)) { toast(empty); return; }
  changed(ctx, m); ctx.render();
};
// applique une opération à la sélection (annulable) ; op retourne la nouvelle sélection, ou null
const onSelection = (ctx, op, refused) => {
  const m = currentMap(ctx); const sel = currentSelection(ctx, m);
  if (!sel) return;
  const next = op(sel, m);
  if (!next) { toast(refused); return; }
  pushUndo(ctx.ui.mapUndo ||= {}, m);
  ctx.ui.mapSel = applySelection(m, next);
  if (covered(next)) toast('La salle en recouvre une autre : éloignez-la pour retrouver les cases recouvertes.');
  drawn(ctx, m);
};
const open = (ctx, m) => { ctx.ui.mapId = m ? m.id : null; ctx.save(); ctx.render(); };

// Image du plan à taille fixe, indépendante du zoom de l'écran ; null si le navigateur ne peut pas la dessiner.
// Un canvas trop grand reste vide sans erreur (Safari s'arrête à 16 millions de pixels) : second essai plus petit.
function snapshotCanvas(m, opts = {}) {
  for (const pixels of [4e7, 1.6e7]) {
    const off = document.createElement('canvas');
    drawMap(off, m, 32, { scale: 1, pixels, ...opts });
    try { if (off.getContext('2d').getImageData(0, 0, 1, 1).data[3]) return off; } catch { /* pas assez de mémoire */ }
  }
  toast('Ce plan est trop étendu pour en faire une image sur cet appareil.');
  return null;
}

function setAmbience(ctx, id) {
  const m = currentMap(ctx);
  if (!m || !AMBIENCE_IDS.includes(id) || m.ambience === id) return;
  m.ambience = id; changed(ctx, m); ctx.render();
}

export const actions = {
  async 'map-new'(_b, ctx) {
    const v = await openDialog({ title: 'Nouveau plan',
      body: `<div class="fld"><label for="nm-name">Nom</label><input id="nm-name" type="text" autocomplete="off" value="Niveau ${ctx.db.maps.length + 1}"></div>
        <fieldset class="amb-pick"><legend>Ambiance (modifiable à tout moment)</legend><div class="amb-grid">${AMBIENCES.map((a) => `<label class="amb"><input type="radio" name="nm-amb" value="${a.id}"${a.id === DEFAULT_AMBIENCE ? ' checked' : ''}><canvas class="amb-ic" width="192" height="120" data-ambience="${a.id}" aria-hidden="true"></canvas><b>${a.label}</b></label>`).join('')}</div></fieldset>
        <p class="hint">Le plan n’a pas de taille fixe : il s’agrandit au fur et à mesure que vous tracez sols et salles.</p>`,
      buttons: [{ label: 'Annuler', value: null }, { label: 'Créer', cls: 'primary', value: (w) => ({ name: w.querySelector('#nm-name').value.trim() || 'Plan', ambience: w.querySelector('[name="nm-amb"]:checked').value }) }],
      onOpen: (w) => w.querySelectorAll('canvas.amb-ic').forEach(drawAmbience) });
    if (!v) return;
    const m = newMap(v);
    ctx.db.maps.push(m);
    ctx.ui.mapId = m.id; ctx.ui.studioTab = 'trace'; ctx.save(); ctx.flush();
    ctx.go('atelier');
  },

  // atelier plein écran ; « Fermer » revient à l'écran Plans, comme le bouton Retour du téléphone
  'map-studio'(_b, ctx) { ctx.go('atelier'); },
  'studio-close'() { location.replace('#plans'); },
  'studio-tab'(b, ctx) { ctx.ui.studioTab = b.dataset.tab; ctx.render(); },
  'map-ambience'(b, ctx) { setAmbience(ctx, b.dataset.id); },

  // ouvre un plan (vue globale, ou destination d'un connecteur)
  'map-open'(b, ctx) {
    const m = ctx.db.maps.find((x) => x.id === b.dataset.id);
    if (m) { ctx.ui.mapId = m.id; ctx.render(); }
  },

  // un autre outil modifie le plan : la sélection, qui en garde une copie, ne vaut plus
  'map-tool'(b, ctx) { if (ctx.ui.mapTool !== b.dataset.tool) ctx.ui.mapSel = null; ctx.ui.mapTool = b.dataset.tool; ctx.render(); },

  'map-zoom'(b, ctx) { ctx.ui.mapCell = Math.max(CELL_MIN, Math.min(CELL_MAX, cellSize(ctx) + Number(b.dataset.step))); ctx.render(); },

  // vue d'ensemble : tout le dessin tient dans la zone visible, centré
  'map-fit'(_b, ctx) {
    const m = currentMap(ctx); const box = document.getElementById('map-scroll');
    if (!m || !box) return;
    const b = contentBounds(m);
    if (!b) { toast('Le plan est vide : tracez une salle pour commencer.'); return; }
    const cols = b.x1 - b.x0 + 3, rows = b.y1 - b.y0 + 3; // une case de marge autour
    const fit = Math.floor(Math.min((box.clientWidth - 2) / cols, (box.clientHeight - 2) / rows));
    ctx.ui.mapCell = Math.max(CELL_MIN, Math.min(CELL_MAX, fit));
    (ctx.ui.mapCenter ||= {})[m.id] = { x: (b.x0 + b.x1 + 1) / 2, y: (b.y0 + b.y1 + 1) / 2 };
    ctx.render();
  },

  'map-undo'(_b, ctx) { history(ctx, 'mapUndo', 'mapRedo', 'Rien à annuler.'); },
  'map-redo'(_b, ctx) { history(ctx, 'mapRedo', 'mapUndo', 'Rien à rétablir.'); },

  // salle, couloir ou objet sélectionné avec l'outil « Modifier »
  'map-sel-copy'(_b, ctx) { onSelection(ctx, copySelection, 'Pas de place libre pour la copie.'); },
  'map-sel-rotate'(_b, ctx) { onSelection(ctx, rotateSelection, 'Trop près du bord du plan pour tourner.'); },
  'map-sel-remove'(_b, ctx) {
    const m = currentMap(ctx); const sel = currentSelection(ctx, m);
    if (!sel) return;
    pushUndo(ctx.ui.mapUndo ||= {}, m);
    removeSelection(m, sel); ctx.ui.mapSel = null;
    toast('Supprimé. « Annuler » pour le retrouver.');
    drawn(ctx, m);
  },
  'map-sel-done'(_b, ctx) { ctx.ui.mapSel = null; ctx.render(); },

  async 'map-clear'(_b, ctx) {
    const m = currentMap(ctx);
    if (!m || !(await confirmDialog('Tout effacer ?', `Le dessin de « ${m.name} » sera effacé (annulable avec « Annuler »).`, { ok: 'Effacer', danger: true }))) return;
    pushUndo(ctx.ui.mapUndo ||= {}, m);
    m.cells = {}; m.rooms = {}; m.tokens = []; m.links = [];
    drawn(ctx, m);
  },

  async 'map-del'(_b, ctx) {
    const m = currentMap(ctx);
    if (!m || !(await confirmDialog('Supprimer ce plan ?', `« ${m.name} » sera supprimé définitivement.`, { ok: 'Supprimer', danger: true }))) return;
    ctx.db.maps.splice(ctx.db.maps.indexOf(m), 1);
    markDeleted(ctx.db, m.id, m.updatedAt);
    unlinkMap(ctx.db.maps, m.id);
    for (const k of ['mapUndo', 'mapRedo']) if (ctx.ui[k]) delete ctx.ui[k][m.id];
    open(ctx, ctx.db.maps[0]);
  },

  'map-dup'(_b, ctx) {
    const m = currentMap(ctx);
    if (!m) return;
    const copy = cloneMap(m);
    ctx.db.maps.push(copy);
    open(ctx, copy);
  },

  async 'map-png'(_b, ctx) {
    const m = currentMap(ctx);
    if (!m) return;
    await loadSkin(m);
    snapshotCanvas(m)?.toBlob(async (blob) => {
      if (!blob || (await ctx.download(`plan-${m.name || 'donjon'}.png`, blob)) === false) toast('Téléchargement impossible ici : utilisez la version autonome.');
    }, 'image/png');
  },

  'map-print'(_b, ctx) {
    const m = currentMap(ctx);
    if (!m) return;
    const image = snapshotCanvas(m, { plain: true });
    if (!image) return;
    const portals = mapGraph(ctx.db.maps).find((g) => g.map === m).portals.map((p) => `${p.letter} → ${p.target ? p.target.name || 'Sans nom' : 'à relier'}`);
    printHtml(ctx, buildMapPrint(m, image.toDataURL('image/png'), noteNumbers(m), portals));
  },
};

export const changes = {
  'map-ambience'(el, ctx) { setAmbience(ctx, el.value); },

  'map-select'(el, ctx) { ctx.ui.mapId = el.value; ctx.render(); },

  // destination d'un connecteur : un plan existant, ou un nouveau plan créé à la volée
  'map-portal-target'(el, ctx) {
    const m = currentMap(ctx);
    const t = m.tokens.find((x) => x.id === el.dataset.portal);
    if (!t) return;
    if (el.value === '+') {
      const target = newMap({ name: `Niveau ${ctx.db.maps.length + 1}`, ambience: m.ambience });
      target.scale = m.scale;
      ctx.db.maps.push(target);
      t.to = target.id;
      toast(`« ${target.name} » créé et relié.`);
    } else t.to = el.value;
    changed(ctx, m); ctx.render();
  },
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
    if (dim) dim.textContent = extentLabel(m);
    changed(ctx, m);
  },
  'map-notes'(el, ctx) { const m = currentMap(ctx); m.notes = el.value; changed(ctx, m); },
  'map-note'(el, ctx) {
    const m = currentMap(ctx);
    const t = m.tokens.find((x) => x.id === el.dataset.note);
    if (t) { t.label = el.value; changed(ctx, m); }
  },
};
