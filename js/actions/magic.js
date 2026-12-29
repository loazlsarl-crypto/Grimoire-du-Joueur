// Magie (mage et clerc) : préparation, lancer, récupération, choix dans les tableaux de sorts.
import { newSpell, uid, magicWords } from '../data/model.js';
import { UNDEAD_TYPES } from '../data/catalog.js';
import { SOURCES, spellGroups } from '../data/rulebook.js';
import { prepareSpell, wouldExceedSlots, canCast, isEmpty } from '../rules/calc.js';
import { confirmDialog, toast } from '../ui/dialogs.js';
import { pickDialog } from '../ui/components/picker.js';

// Module de magie visé par un bouton (data-cls) et, s'il y a lieu, la préparation (data-id).
function target(b, ctx) {
  const key = b.dataset.cls; const m = ctx.c.classData[key];
  const prep = m.preparations.find((x) => x.id === b.dataset.id) || null;
  return { c: ctx.c, key, m, prep, spell: prep ? m.spells.find((s) => s.id === prep.spellId) : null };
}
const castPath = (key, p) => `classData.${key}.preparations.@${p.id}.quantityCast`;

export const actions = {
  async prepare(b, ctx) {
    const { c, m } = target(b, ctx);
    const sp = m.spells.find((s) => s.id === b.dataset.id);
    if (!sp) return;
    if (isEmpty(sp.level)) { toast('Indiquez le niveau du sort avant de le préparer.'); return; }
    if (wouldExceedSlots(m, sp.id) && !(await confirmDialog('Dépasser les emplacements ?', `Tous les emplacements de niveau ${sp.level} sont déjà occupés. Préparer quand même (dérogation) ?`, { ok: 'Préparer quand même' }))) return;
    const p = prepareSpell(m, sp.id, uid);
    ctx.addHistory(c, 'prep', `Préparé : ${sp.name || 'sort'} (×${p.quantityPrepared})`);
    ctx.touch(c); ctx.render();
    toast(`${sp.name || 'Sort'} préparé (×${p.quantityPrepared}).`);
  },

  async 'prep-inc'(b, ctx) {
    const { c, m, prep: p } = target(b, ctx);
    if (!p) return;
    if (wouldExceedSlots(m, p.spellId) && !(await confirmDialog('Dépasser les emplacements ?', 'Les emplacements de ce niveau sont déjà occupés. Ajouter une préparation (dérogation) ?', { ok: 'Ajouter quand même' }))) return;
    p.quantityPrepared += 1;
    ctx.touch(c); ctx.render();
  },

  'prep-dec'(b, ctx) {
    const { c, m, prep: p } = target(b, ctx);
    if (!p) return;
    if (p.quantityPrepared <= 1) m.preparations.splice(m.preparations.indexOf(p), 1);
    else { p.quantityPrepared -= 1; if (p.quantityCast > p.quantityPrepared) p.quantityCast = p.quantityPrepared; }
    ctx.touch(c); ctx.render();
  },

  async cast(b, ctx) {
    const { c, key, prep: p, spell } = target(b, ctx);
    if (!p) return;
    if (!canCast(p) && !(await confirmDialog('Plus de préparation disponible', 'Toutes les préparations de ce sort ont été lancées. Lancer quand même (dérogation) ?', { ok: 'Lancer quand même' }))) return;
    p.quantityCast += 1;
    ctx.addHistory(c, 'cast', `Lancé : ${spell?.name || 'sort'} (${p.quantityPrepared - p.quantityCast} restant)`, [{ path: castPath(key, p), delta: 1 }]);
    ctx.touch(c); ctx.render();
  },

  uncast(b, ctx) {
    const { c, key, prep: p, spell } = target(b, ctx);
    if (!p || p.quantityCast <= 0) return;
    p.quantityCast -= 1;
    ctx.addHistory(c, 'cast', `Lancer annulé : ${spell?.name || 'sort'}`, [{ path: castPath(key, p), delta: -1 }]);
    ctx.touch(c); ctx.render();
  },

  // jamais automatique : toujours confirmée
  async recover(b, ctx) {
    const { c, key, m } = target(b, ctx);
    const used = m.preparations.filter((p) => p.quantityCast > 0);
    if (!used.length) { toast('Aucun sort lancé à récupérer.'); return; }
    if (!(await confirmDialog('Récupération', `Rendre disponibles les ${used.reduce((a, p) => a + p.quantityCast, 0)} sort(s) lancé(s) ? Les préparations sont conservées.`, { ok: 'Récupérer' }))) return;
    const changes = used.map((p) => ({ path: castPath(key, p), delta: -p.quantityCast }));
    for (const p of used) p.quantityCast = 0;
    const from = m.reserves.lastRest;
    m.reserves.lastRest = new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
    changes.push({ path: `classData.${key}.reserves.lastRest`, from, to: m.reserves.lastRest });
    ctx.addHistory(c, 'recover', 'Récupération des sorts', changes);
    ctx.touch(c); ctx.render();
  },

  async 'pick-spell'(b, ctx) {
    const { c, key, m } = target(b, ctx);
    const have = new Set(m.spells.map((s) => (s.name || '').trim().toLowerCase()));
    const w = magicWords(c.identity.cls, key);
    const sel = await pickDialog({ title: w.tables, addLabel: w.add,
      hint: 'Seuls le nom et le niveau sont repris ; portée, durée et effets restent à noter d’après le livre.',
      sources: SOURCES, source: c.identity.rules,
      groups: spellGroups(key, { source: '', cls: c.identity.cls }).map((g) => ({ ...g, items: g.items.map((s) => ({ ...s, taken: have.has(s.name.toLowerCase()) })) })) });
    if (!sel) return;
    c.identity.rules = sel[0].group.source;
    const maxLevel = m.slots.length;
    for (const { item } of sel) m.spells.push(newSpell({ name: item.name, level: item.level && item.level <= maxLevel ? item.level : null, ref: item.ref, notes: item.note || '' }));
    ctx.touch(c); ctx.render();
    toast(`${sel.length} sort(s) ajouté(s).`);
  },

  // ajoute au tableau de renvoi les types de morts-vivants de la feuille qui manquent
  'turning-preset'(_b, ctx) {
    const c = ctx.c; const list = c.classData.cleric.turning;
    let added = 0;
    for (const t of UNDEAD_TYPES) if (!list.some((r) => r.creature.trim().toLowerCase() === t.toLowerCase())) { list.push({ id: uid(), creature: t, threshold: '', result: '' }); added++; }
    ctx.touch(c); ctx.render();
    toast(added ? `${added} type(s) ajouté(s).` : 'Tous les types sont déjà présents.');
  },
};
