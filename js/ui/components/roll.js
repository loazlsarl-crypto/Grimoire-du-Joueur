// Affichage d'un résultat de jet de dés.
import { esc } from '../dom.js';

export function rollHtml(r) {
  return `<div class="roll"><span class="rl">${esc(r.label)}${r.context ? ' · ' + esc(r.context) : ''}</span>
    <span class="dies">${r.rolls.map((x) => `<b>${x}</b>`).join('')}${r.mod ? `<i>${r.mod > 0 ? '+' : '−'}${Math.abs(r.mod)}</i>` : ''}</span>
    <span class="tot">= ${r.total}</span>${r.note ? `<small class="detail">${esc(r.note)}</small>` : ''}</div>`;
}
