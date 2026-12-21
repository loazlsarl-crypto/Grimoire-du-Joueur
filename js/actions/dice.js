// Jets de dés : dés libres, armes, compétences, talents de voleur. Résultats bruts, le MJ tranche.
import { parseNum, rollDice, weaponTaco, competenceTotal, thiefTotal, isEmpty, fmt } from '../rules/calc.js';
import { COMPETENCES } from '../data/catalog.js';
import { openDialog, toast } from '../ui/dialogs.js';
import { rollHtml } from '../ui/components/roll.js';

// Enregistre et affiche un jet : dans le mode Partie s'il est ouvert, sinon dans une boîte.
function show(ctx, r) {
  ctx.ui.lastRoll = r;
  const c = ctx.c;
  if (c) {
    ctx.addHistory(c, 'roll', `Jet ${r.label}${r.context ? ' (' + r.context + ')' : ''} : ${r.rolls.join(', ')}${r.mod ? (r.mod > 0 ? ' +' : ' ') + r.mod : ''} = ${r.total}`);
    ctx.touch(c);
  }
  if (document.getElementById('roll-result')) ctx.render();
  else openDialog({ title: 'Résultat du jet', body: rollHtml(r), buttons: [{ label: 'Fermer', value: null, cls: 'primary' }] });
}

export const actions = {
  roll(b, ctx) {
    const count = parseNum(ctx.ui.diceCount ?? 1, { min: 1 }) ?? 1;
    const mod = parseNum(ctx.ui.diceMod ?? 0) ?? 0;
    if (count === undefined || count > 100) { toast('Nombre de dés : 1 à 100.'); return; }
    let r;
    try { r = rollDice({ sides: Number(b.dataset.sides), count, mod }); } catch (e) { toast(e.message); return; }
    show(ctx, r);
  },

  'roll-weapon'(b, ctx) {
    const c = ctx.c;
    const w = c.combat.weapons.find((x) => x.id === b.dataset.id);
    if (!w) return;
    const t = weaponTaco(w, c.combat, c.classData.warrior.masteries.find((m) => m.id === w.masteryId));
    const r = rollDice({ sides: 20 });
    const note = isEmpty(t.value) ? 'TACO non renseigné.' : `Convention : CA touchée = TACO final (${t.value}) − jet = ${t.value - r.total}. Le MJ tranche.`;
    show(ctx, { ...r, context: w.name || 'Arme', note });
  },

  'roll-skill'(b, ctx) {
    const s = ctx.c.skills.find((x) => x.id === b.dataset.id);
    if (!s) return;
    show(ctx, { ...rollDice({ sides: 20 }), context: s.name || 'Compétence', note: `Seuil saisi : ${fmt(s.score)}${isEmpty(s.adj) ? '' : ` (ajust. ${s.adj})`}. Le MJ tranche.` });
  },

  'roll-comp'(b, ctx) {
    const c = ctx.c;
    const k = COMPETENCES.find((x) => x.id === b.dataset.id);
    if (!k) return;
    const t = competenceTotal(k, c.attributes, c.competences[k.id]);
    show(ctx, { ...rollDice({ sides: 100 }), context: k.name, note: `Résultat brut. Total de la compétence : ${fmt(t.value)} %. Le MJ tranche.` });
  },

  'roll-thief'(b, ctx) {
    const t = thiefTotal(ctx.c.classData.thief.skills[b.dataset.skill]);
    const label = b.closest('tr,li')?.querySelector('th,span')?.textContent || 'Talent';
    show(ctx, { ...rollDice({ sides: 100 }), context: label, note: `Résultat brut. Total saisi : ${fmt(t.value)} %.` });
  },
};
