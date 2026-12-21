// Langues courantes à cocher (écrans Personnage et Compétences).
import { LANGUAGE_PRESETS } from '../../data/catalog.js';
import { esc } from '../dom.js';

export function langChips(c) {
  return `<div class="chips" role="group" aria-label="Langues courantes">${LANGUAGE_PRESETS.map((n) => { const on = c.languages.some((l) => l.name.trim().toLowerCase() === n.toLowerCase()); return `<button type="button" class="chip${on ? ' on' : ''}" role="checkbox" aria-checked="${on}" data-action="lang-toggle" data-name="${esc(n)}">${on ? '✓ ' : ''}${esc(n)}</button>`; }).join('')}</div>`;
}
