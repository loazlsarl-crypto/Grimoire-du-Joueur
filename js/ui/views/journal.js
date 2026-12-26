// Écran Journal : quêtes, contacts, expérience, notes et historique des actions rapides.
import { QUEST_STATUS } from '../../data/model.js';
import { xpRunning } from '../../rules/calc.js';
import { esc, field, section, list, ico, fmtDateTime } from '../dom.js';

import { historyList } from '../components/history.js';

export const title = 'Journal';


export function render(c, ctx) {
  const j = c.journal;
  const quests = list('journal.quests', j.quests, (q, p) => `<div class="grid g4">
      ${field(p + '.name', q.name, { label: 'Quête / objectif', cls: 'span2' })}
      ${field(p + '.place', q.place, { label: 'Lieu / PNJ' })}
      ${field(p + '.status', q.status, { label: 'État', kind: 'select', options: QUEST_STATUS })}
      ${field(p + '.clue', q.clue, { label: 'Indice', cls: 'span2' })}
      ${field(p + '.reward', q.reward, { label: 'Récompense / suite', cls: 'span2' })}
    </div>`, { addLabel: 'Ajouter une quête', empty: 'Aucune quête.' });

  const q = ctx.ui.contactQuery || '';
  const contacts = `<div class="search">${ico('search')}<input type="search" id="contact-q" data-ui="contactQuery" placeholder="Rechercher un contact" aria-label="Rechercher un contact" value="${esc(q)}"></div>`
    + list('journal.contacts', j.contacts, (k, p) => `<div class="grid g3" data-search="${esc([k.name, k.place, k.relation].join(' ').toLowerCase())}">
      ${field(p + '.name', k.name, { label: 'Nom' })}
      ${field(p + '.place', k.place, { label: 'Lieu / organisation' })}
      ${field(p + '.relation', k.relation, { label: 'Relation / information' })}
    </div>`, { addLabel: 'Ajouter un contact', empty: 'Aucun contact.' });

  const xp = `<p class="hint">Ajoutez une entrée par gain : le total n’est jamais remplacé silencieusement.</p>`
    + list('journal.xp', j.xp, (e, p) => `<div class="grid g4">
      ${field(p + '.date', e.date, { label: 'Date / séance' })}
      ${field(p + '.reason', e.reason, { label: 'Raison / événement' })}
      ${field(p + '.gained', e.gained, { label: 'XP gagnés', kind: 'num' })}
      <div class="fld"><span class="lbl">XP cumulés</span><output class="big" data-out="xpc:${esc(e.id)}">—</output></div>
    </div>`, { addLabel: 'Ajouter une entrée d’XP', empty: 'Aucune entrée.' })
    + `<div class="row-actions"><span>Total du journal : <b data-out="xpTotal">0</b> XP · XP actuels : <b>${esc(c.identity.xp ?? '—')}</b></span>
       <button type="button" class="btn small" data-action="xp-apply">Reporter le total dans « XP actuels »</button></div>`;

  const nq = ctx.ui.noteQuery || '';
  const notes = `<div class="search">${ico('search')}<input type="search" id="note-q" data-ui="noteQuery" placeholder="Rechercher dans le journal" aria-label="Rechercher dans le journal" value="${esc(nq)}"></div>`
    + list('journal.notes', j.notes, (n, p) => `<div class="grid g4" data-search="${esc((n.date + ' ' + n.text).toLowerCase())}">
      ${field(p + '.date', n.date, { label: 'Date', kind: 'date' })}
      ${field(p + '.text', n.text, { label: 'Indices, événements, décisions du groupe', kind: 'area', cls: 'span3' })}
    </div>`, { addLabel: 'Ajouter une note datée', empty: 'Aucune note.' });

  return section('Quêtes et objectifs', quests, { tab: 'Quêtes' })
    + section('Rencontres et contacts', contacts, { tab: 'Contacts' })
    + section('Expérience et progression', xp, { tab: 'Expérience' })
    + section('Journal libre', notes, { tab: 'Notes' })
    + section('Historique des actions rapides', historyList(c, 100), { tab: 'Historique' });
}

export function outputs(c) {
  const o = {};
  let total = 0;
  for (const r of xpRunning(c.journal.xp)) { o['xpc:' + r.id] = String(r.cumul); total = r.cumul; }
  o.xpTotal = String(total);
  return o;
}

// Filtre visuel (recherche textuelle) appliqué après rendu et à chaque saisie dans une recherche.
export function sync(root, { ui }) {
  const run = (listPath, q) => {
    const ul = root.querySelector(`ul[data-list="${listPath}"]`);
    if (!ul) return;
    const s = (q || '').trim().toLowerCase();
    for (const li of ul.querySelectorAll(':scope > li.row-card')) {
      const hay = li.querySelector('[data-search]')?.dataset.search || '';
      // inclut la saisie en cours (valeurs actuelles des champs)
      const live = [...li.querySelectorAll('input,textarea')].map((x) => x.value.toLowerCase()).join(' ');
      li.hidden = !!s && !(hay + ' ' + live).includes(s);
    }
  };
  run('journal.contacts', ui.contactQuery);
  run('journal.notes', ui.noteQuery);
}
