// Combat : points de vie, munitions, rounds, choix d'une arme dans les tableaux du livre.
import { ROW_FACTORIES } from '../data/model.js';
import { SOURCES, weaponGroups, weaponFromTable } from '../data/rulebook.js';
import { parseNum, applyHp, nextRound, isEmpty } from '../rules/calc.js';
import { askNumber, toast } from '../ui/dialogs.js';
import { pickDialog } from '../ui/components/picker.js';

// Montant : bouton rapide (data-amount), champ voisin (data-from) ou question.
async function hp(kind, b, ctx) {
  const c = ctx.c;
  if (isEmpty(c.combat.hpCur) && isEmpty(c.combat.hpMax)) { toast('Renseignez d’abord les PV dans l’écran Combat.'); return; } // vide ≠ 0
  const src = b.dataset.from && document.getElementById(b.dataset.from);
  let amount;
  if (b.dataset.amount) amount = Number(b.dataset.amount);
  else if (src && src.value.trim() !== '') {
    amount = parseNum(src.value, { min: 1 });
    if (amount === undefined || amount === null) { toast('Montant : entier positif attendu.'); src.focus(); return; }
  } else {
    amount = await askNumber(kind === 'damage' ? 'Dégâts subis' : 'Soins reçus', { label: 'Points de vie', min: 1 });
    if (!amount) return;
  }
  const r = applyHp(c.combat, kind, amount, ctx.db.settings);
  const from = c.combat.hpCur;
  c.combat.hpCur = r.after;
  ctx.addHistory(c, 'hp', `${kind === 'damage' ? 'Dégâts' : 'Soins'} ${amount} : PV ${r.before} → ${r.after}`, [{ path: 'combat.hpCur', delta: r.delta, from, to: r.after }]);
  ctx.ui.hpFlash = r.delta ? kind : '';
  ctx.touch(c); ctx.render();
  ctx.ui.hpFlash = '';
  if (src) document.getElementById(b.dataset.from)?.focus();
  if (kind === 'damage' && r.after <= 0) toast(`PV à ${r.after}. Le personnage n’est jamais supprimé automatiquement.`);
}

export const actions = {
  'hp-damage': (b, ctx) => hp('damage', b, ctx),
  'hp-heal': (b, ctx) => hp('heal', b, ctx),

  'ammo-use'(b, ctx) {
    const c = ctx.c;
    const w = c.combat.weapons.find((x) => x.id === b.dataset.id);
    if (!w || isEmpty(w.ammo) || Number(w.ammo) <= 0) return;
    w.ammo = Number(w.ammo) - 1;
    ctx.addHistory(c, 'ammo', `${w.name || 'Arme'} : 1 munition (reste ${w.ammo})`, [{ path: `combat.weapons.@${w.id}.ammo`, delta: -1 }]);
    ctx.touch(c); ctx.render();
  },

  'next-round'(_b, ctx) {
    const c = ctx.c;
    const changed = nextRound(c.combat.effects);
    ctx.db.settings.round = (ctx.db.settings.round || 0) + 1;
    ctx.addHistory(c, 'round', `Round suivant : ${changed.length} effet(s) décompté(s)`, changed.map((id) => ({ path: `combat.effects.@${id}.duration`, delta: -1 })));
    ctx.touch(c); ctx.render();
    toast(changed.length ? `${changed.length} effet(s) en rounds décompté(s).` : 'Aucun effet en rounds à décompter.');
  },

  async 'pick-weapon'(_b, ctx) {
    const c = ctx.c;
    const sel = await pickDialog({ title: 'Tableau des armes', allLabel: 'Tous les tableaux', addLabel: 'Ajouter aux armes',
      hint: 'Dégâts P/M et G, portées et cadence sont repris du tableau choisi ; tout reste modifiable ensuite.',
      sources: SOURCES, source: c.identity.rules,
      groups: weaponGroups().map((g) => ({ id: g.id, label: g.label, source: g.source,
        items: g.items.map((w) => ({ ...w, sub: [`${w.dmgSM} / ${w.dmgL}`, w.range, w.attacks && `${w.attacks} tir(s)/rd`, w.weight, w.price].filter(Boolean).join(' · ') })) })) });
    if (!sel) return;
    for (const { item } of sel) c.combat.weapons.push({ ...ROW_FACTORIES['combat.weapons'](), ...weaponFromTable(item) });
    c.identity.rules = sel[0].group.source; // la source utilisée devient celle proposée la prochaine fois
    ctx.touch(c); ctx.render();
    toast(`${sel.length} arme(s) ajoutée(s).`);
  },
};
