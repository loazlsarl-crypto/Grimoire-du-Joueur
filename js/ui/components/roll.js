// Affichage d'un résultat de jet de dés.
import { esc, ico } from '../dom.js';
import { damageDice } from '../../rules/calc.js';

export function rollHtml(r) {
  return `<div class="roll"><span class="rl">${esc(r.label)}${r.context ? ' · ' + esc(r.context) : ''}</span>
    <span class="dies">${r.rolls.map((x) => `<b>${x}</b>`).join('')}${r.mod ? `<i>${r.mod > 0 ? '+' : '−'}${Math.abs(r.mod)}</i>` : ''}</span>
    <span class="tot">= ${r.total}</span>${r.note ? `<small class="detail">${esc(r.note)}</small>` : ''}</div>`;
}

// Boutons de jet d'une arme : toucher (D20 contre le TACO), puis dégâts contre P/M et contre G
// lorsque le texte des dégâts se lit comme des dés (« 1-8 » → D8).
export function weaponRollButtons(w, { primary = false } = {}) {
  // un bouton par champ de dégâts rempli ; s'ils sont tous vides, un bouton qui explique quoi saisir
  let dmg = [['sm', 'P/M', w.dmgSM], ['l', 'G', w.dmgL]].filter(([, , t]) => String(t ?? '').trim());
  if (!dmg.length) dmg = [['sm', '', '']];
  return `<button type="button" class="btn small${primary ? ' primary' : ''}" data-action="roll-weapon" data-id="${esc(w.id)}" title="Jet pour toucher : D20 contre le TACO">${ico('die')} Toucher (D20)</button>`
    + dmg.map(([k, l, t]) => `<button type="button" class="btn small" data-action="roll-damage" data-id="${esc(w.id)}" data-size="${k}" title="${t ? `Dégâts contre une créature ${l === 'G' ? 'grande' : 'petite ou moyenne'} : ${esc(t)}` : 'Dégâts à renseigner dans l’écran Combat'}">${ico('die')} Dégâts${l ? ' ' + l : ''}</button>`).join('');
}
