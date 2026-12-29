// Fiche : cases à cocher de la feuille (alignement, langues, talents), expérience, notes, annulation.
import { uid, localDate } from '../data/model.js';
import { TALENT_BY_ID } from '../data/catalog.js';
import { confirmDialog, toast } from '../ui/dialogs.js';

function undo(ctx, c, e) {
  if (!e) { toast('Rien à annuler.'); return; }
  if (ctx.undoEntry(c, e)) { ctx.touch(c); ctx.render(); toast(`Annulé : ${e.label}`); }
}

export const actions = {
  align(b, ctx) {
    const c = ctx.c; const v = b.dataset.value;
    c.identity.alignment = c.identity.alignment === v ? '' : v;
    ctx.touch(c); ctx.render();
  },

  async 'lang-toggle'(b, ctx) {
    const c = ctx.c; const name = b.dataset.name;
    const i = c.languages.findIndex((l) => l.name.trim().toLowerCase() === name.toLowerCase());
    const l = c.languages[i];
    if (l && (l.read || l.written || l.notes) && !(await confirmDialog('Retirer cette langue ?', `Ce qui est noté pour « ${l.name} » (lu, écrit, notes) sera effacé.`, { ok: 'Retirer', danger: true }))) return;
    if (l) c.languages.splice(c.languages.indexOf(l), 1);
    else c.languages.push({ id: uid(), name, spoken: true, read: false, written: false, notes: '' });
    ctx.touch(c); ctx.render();
  },

  // cases d'un talent : cocher jusqu'au rang demandé, ou décocher le dernier
  talent(b, ctx) {
    const c = ctx.c;
    const t = TALENT_BY_ID[b.dataset.id];
    if (!t) return;
    const st = c.talents[t.id];
    const rank = Number(b.dataset.rank);
    st.ranks = st.ranks >= rank ? rank - 1 : rank;
    ctx.touch(c); ctx.render();
  },

  async 'xp-apply'(_b, ctx) {
    const c = ctx.c;
    const total = c.journal.xp.reduce((a, e) => a + (Number(e.gained) || 0), 0);
    const before = c.identity.xp;
    if (!(await confirmDialog('Reporter le total ?', `« XP actuels » passera de ${before ?? 'vide'} à ${total}.`, { ok: 'Reporter' }))) return;
    c.identity.xp = total;
    ctx.addHistory(c, 'xp', `XP actuels : ${before ?? 'vide'} → ${total}`, [{ path: 'identity.xp', delta: total - (Number(before) || 0), from: before, to: total }]);
    ctx.touch(c); ctx.render();
  },

  'quick-note'(_b, ctx) {
    const c = ctx.c;
    const ta = document.getElementById('quick-note');
    const text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    ctx.ui.quickNote = '';
    c.journal.notes.push({ id: uid(), date: localDate(), text });
    ctx.addHistory(c, 'note', `Note : ${text.slice(0, 60)}`);
    ctx.touch(c); ctx.render();
    toast('Note ajoutée au journal.');
  },

  // annule une entrée précise de l'historique
  undo(b, ctx) {
    const c = ctx.c;
    const e = c.history.find((x) => x.id === b.dataset.id);
    if (e) undo(ctx, c, e);
  },

  // annule la dernière action d'un type donné (ex. : PV)
  'undo-last'(b, ctx) {
    const c = ctx.c;
    undo(ctx, c, [...c.history].reverse().find((x) => x.kind === b.dataset.kind && !x.undone && x.changes.length));
  },
};
