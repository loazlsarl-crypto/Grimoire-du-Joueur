// Liste des sorts préparés (écrans Classe et Partie).
import { esc, ico } from '../dom.js';

export function preparedList(m, key, { compact = false } = {}) {
  const preps = m.preparations;
  if (!preps.length) return '<p class="empty">Aucun sort préparé.</p>';
  const sorted = [...preps].sort((a, b) => {
    const sa = m.spells.find((s) => s.id === a.spellId), sb = m.spells.find((s) => s.id === b.spellId);
    return (Number(sa?.level) || 99) - (Number(sb?.level) || 99);
  });
  return `<ul class="preps">${sorted.map((p) => {
    const sp = m.spells.find((s) => s.id === p.spellId);
    const name = sp ? (sp.name || 'Sort sans nom') : 'Sort supprimé';
    const rest = p.quantityPrepared - p.quantityCast;
    return `<li class="prep${rest <= 0 ? ' spent' : ''}" data-prep="${esc(p.id)}">
      <div class="prep-main"><span class="lvl">${esc(sp?.level ?? '?')}</span>
        <span class="nm">${esc(name)}</span>
        <span class="cnt" data-out="pc:${esc(p.id)}">${rest} / ${p.quantityPrepared}</span></div>
      ${!compact && sp ? `<small class="detail">${esc([sp.range && 'Portée ' + sp.range, sp.duration && 'Durée ' + sp.duration, sp.castTime && 'Inc. ' + sp.castTime].filter(Boolean).join(' · '))}</small>` : ''}
      <div class="prep-btns">
        <button type="button" class="btn small primary" data-action="cast" data-cls="${key}" data-id="${esc(p.id)}">Lancer</button>
        <button type="button" class="btn small" data-action="uncast" data-cls="${key}" data-id="${esc(p.id)}"${p.quantityCast <= 0 ? ' disabled' : ''}>Annuler lancer</button>
        ${compact ? '' : `<button type="button" class="icon" data-action="prep-dec" data-cls="${key}" data-id="${esc(p.id)}" aria-label="Retirer une préparation">${ico('minus')}</button>
        <button type="button" class="icon" data-action="prep-inc" data-cls="${key}" data-id="${esc(p.id)}" aria-label="Ajouter une préparation">${ico('plus')}</button>`}
      </div></li>`;
  }).join('')}</ul>`;
}
