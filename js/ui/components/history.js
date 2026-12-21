// Liste des actions rapides enregistrées, avec annulation.
import { esc, ico, fmtDateTime } from '../dom.js';

export function historyList(c, limit = 50) {
  const h = c.history.slice(-limit).reverse();
  if (!h.length) return '<p class="empty">Aucune action rapide enregistrée.</p>';
  return `<ul class="hist">${h.map((e) => `<li class="${e.undone ? 'undone' : ''}">
      <span class="when">${esc(fmtDateTime(e.at))}</span>
      <span class="what">${esc(e.label)}</span>
      ${e.changes?.length && !e.undone ? `<button type="button" class="btn small ghost" data-action="undo" data-id="${esc(e.id)}">${ico('undo')} Annuler</button>` : ''}
      ${e.undone ? '<span class="tag">annulé</span>' : ''}
    </li>`).join('')}</ul>`;
}
