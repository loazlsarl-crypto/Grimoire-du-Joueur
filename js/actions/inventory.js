// Inventaire : bourse, charges des objets magiques, rations.
import { isEmpty } from '../rules/calc.js';
import { askNumber, confirmDialog, toast } from '../ui/dialogs.js';

export const actions = {
  async coin(b, ctx) {
    const c = ctx.c; const k = b.dataset.coin; const dir = Number(b.dataset.dir);
    const label = k.toUpperCase();
    const n = await askNumber(dir > 0 ? `Ajouter des ${label}` : `Retirer des ${label}`, { label: 'Montant', min: 1 });
    if (!n) return;
    const from = c.inventory.purse[k]; const cur = Number(from ?? 0);
    if (dir < 0 && n > cur) { toast(`Impossible : seulement ${cur} ${label} dans la bourse.`); return; }
    const delta = dir * n;
    c.inventory.purse[k] = cur + delta;
    ctx.addHistory(c, 'money', `${delta > 0 ? '+' : '−'}${n} ${label} (bourse : ${cur + delta})`, [{ path: `inventory.purse.${k}`, delta, from, to: cur + delta }]);
    ctx.touch(c); ctx.render();
  },

  async consume(b, ctx) {
    const c = ctx.c;
    const m = c.inventory.magicItems.find((x) => x.id === b.dataset.id);
    if (!m || isEmpty(m.charges) || Number(m.charges) <= 0) { toast('Plus de charge disponible.'); return; }
    if (!(await confirmDialog('Consommer ?', `Utiliser une charge de « ${m.name || 'objet'} » (${m.charges} restante(s)).`, { ok: 'Consommer' }))) return;
    m.charges = Number(m.charges) - 1;
    ctx.addHistory(c, 'consume', `${m.name || 'Objet'} : 1 charge utilisée (reste ${m.charges})`, [{ path: `inventory.magicItems.@${m.id}.charges`, delta: -1 }]);
    ctx.touch(c); ctx.render();
  },

  // cases de rations : cocher jusqu'à la case n, ou décocher la dernière
  rations(b, ctx) {
    const c = ctx.c; const n = Number(b.dataset.n);
    c.inventory.rations = (Number(c.inventory.rations) || 0) >= n ? n - 1 : n;
    ctx.touch(c); ctx.render();
  },
};
