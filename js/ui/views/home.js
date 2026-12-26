// Accueil : liste des personnages, filtre par campagne, création, duplication, archivage.
import { classLabel } from '../../data/model.js';
import { fmt } from '../../rules/calc.js';
import { esc, ico, fmtDateTime } from '../dom.js';

export const title = 'Accueil';

export function render(_c, ctx) {
  const all = ctx.db.characters;
  const campaigns = [...new Set(all.map((c) => c.identity.campaign.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  const camp = ctx.ui.campaign || '';
  const showArch = !!ctx.ui.showArchived;
  const shown = all
    .filter((c) => (showArch ? true : !c.archived))
    .filter((c) => !camp || c.identity.campaign.trim() === camp)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const cards = shown.map((c) => {
    const url = ctx.portraitUrl(c.identity.portraitId);
    const active = c.id === ctx.db.activeCharacterId;
    return `<li class="card char${active ? ' active' : ''}${c.archived ? ' archived' : ''}">
      <button type="button" class="char-open" data-action="open-char" data-id="${esc(c.id)}" aria-label="Ouvrir ${esc(c.identity.name || 'Sans nom')}">
        <span class="avatar">${url ? `<img src="${esc(url)}" alt="">` : esc((c.identity.name || '?').trim().charAt(0).toUpperCase() || '?')}</span>
        <span class="char-txt"><b>${esc(c.identity.name || 'Sans nom')}</b>
          <small>${esc(classLabel(c.identity.cls))}${c.identity.level !== null ? ' · niv. ' + esc(c.identity.level) : ''}${c.identity.campaign ? ' · ' + esc(c.identity.campaign) : ''}</small>
          <small>PV ${esc(fmt(c.combat.hpCur))} / ${esc(fmt(c.combat.hpMax))} · modifié ${esc(fmtDateTime(c.updatedAt))}</small>
          ${c.archived ? '<span class="tag">archivé</span>' : ''}${active ? '<span class="tag gold">actif</span>' : ''}</span>
      </button>
      <div class="char-tools">
        <button type="button" class="btn small primary" data-action="play-char" data-id="${esc(c.id)}">${ico('die')} Jouer</button>
        <button type="button" class="btn small" data-action="dup-char" data-id="${esc(c.id)}">${ico('copy')} Dupliquer</button>
        <button type="button" class="btn small" data-action="arch-char" data-id="${esc(c.id)}">${ico('archive')} ${c.archived ? 'Désarchiver' : 'Archiver'}</button>
        <button type="button" class="btn small danger" data-action="del-char" data-id="${esc(c.id)}">${ico('trash')} Supprimer</button>
      </div></li>`;
  }).join('');

  return `<div class="home-head">
      <h1>Personnages</h1>
      <button type="button" class="btn primary" data-action="new-char">${ico('plus')} Nouveau personnage</button>
    </div>
    <div class="filters">
      <div class="fld"><label for="camp-filter">Campagne</label>
        <select id="camp-filter" data-ui="campaign" data-rerender="1"><option value="">Toutes</option>${campaigns.map((x) => `<option value="${esc(x)}"${x === camp ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      <label class="check" for="show-arch"><input type="checkbox" id="show-arch" data-ui="showArchived" data-rerender="1"${showArch ? ' checked' : ''}><span>Afficher les archivés</span></label>
    </div>
    <ul class="chars">${cards || '<li class="empty">Aucun personnage à afficher.</li>'}</ul>`;
}
