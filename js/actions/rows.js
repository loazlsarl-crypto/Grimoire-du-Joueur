// Listes dynamiques : ajouter, déplacer, supprimer une ligne (toutes les listes de la fiche).
import { ROW_FACTORIES, getPath } from '../data/model.js';
import { confirmDialog } from '../ui/dialogs.js';

function move(b, ctx, dir) {
  const c = ctx.c;
  const arr = getPath(c, b.dataset.list);
  const i = arr.findIndex((x) => x.id === b.dataset.id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  ctx.touch(c); ctx.render();
}

// Une ligne qui ne contient que ses valeurs par défaut se supprime sans confirmation.
const isFilled = (row, blank = {}) => Object.entries(row).some(([k, v]) => k !== 'id' && v !== '' && v !== null && v !== false
  && v !== blank[k] && !(k === 'unit' || k === 'status' || k === 'date'));

export const actions = {
  'row-add'(b, ctx) {
    const c = ctx.c; const path = b.dataset.list;
    const make = ROW_FACTORIES[path];
    if (!make) return;
    const row = make();
    getPath(c, path).push(row);
    ctx.touch(c); ctx.render();
    const li = document.querySelector(`#main li[data-row="${CSS.escape(row.id)}"]`);
    if (!li) return;
    li.hidden = false; // une recherche en cours (contacts, notes) cacherait la ligne vide
    li.querySelector('input,textarea,select')?.focus();
  },

  'row-up'(b, ctx) { move(b, ctx, -1); },
  'row-down'(b, ctx) { move(b, ctx, 1); },

  async 'row-del'(b, ctx) {
    const c = ctx.c; const path = b.dataset.list; const id = b.dataset.id;
    const arr = getPath(c, path);
    const row = arr.find((x) => x.id === id);
    if (!row) return;
    // éléments liés : préparations d'un sort, armes rattachées à une maîtrise
    const prepList = /classData\.(mage|cleric)\.spells/.test(path) ? getPath(c, path.replace('spells', 'preparations')) : null;
    const preps = prepList ? prepList.filter((p) => p.spellId === id) : [];
    const extra = preps.length ? ` Ses ${preps.length} préparation(s) seront aussi retirées.` : '';
    if ((isFilled(row, ROW_FACTORIES[path]?.()) || extra) && !(await confirmDialog('Supprimer cette ligne ?', `La ligne et son contenu seront supprimés.${extra}`, { ok: 'Supprimer', danger: true }))) return;
    if (arr.includes(row)) arr.splice(arr.indexOf(row), 1);
    for (const p of preps) prepList.splice(prepList.indexOf(p), 1);
    if (path === 'classData.warrior.masteries') for (const w of c.combat.weapons) if (w.masteryId === id) w.masteryId = '';
    ctx.touch(c); ctx.render();
  },
};
