// Écran Personnage : identité, portrait, caractéristiques et ajustements.
import { ATTRIBUTES, CLASSES } from '../../data/model.js';
import { SOURCES } from '../../data/rulebook.js';
import { ALIGNMENTS, ALIGNMENT_ABBR, BACKGROUND_FIELDS, COMPANION_FIELDS } from '../../data/catalog.js';
import { langChips } from '../components/languages.js';

const withCurrent = (opts, cur) => [['', '—'], ...opts.map((x) => [x, x]), ...(cur && !opts.includes(cur) ? [[cur, cur]] : [])];
import { esc, field, section, ico } from '../dom.js';

export const title = 'Personnage';

export function render(c, ctx) {
  const id = c.identity;
  const P = 'identity.';
  const portrait = ctx.portraitUrl(id.portraitId);
  const identity = `
    <div class="ident">
      <div class="ident-fields grid g3">
        ${field(P + 'name', id.name, { label: 'Nom du personnage', cls: 'span2' })}
        ${field(P + 'player', id.player, { label: 'Joueur' })}
        ${field(P + 'campaign', id.campaign, { label: 'Campagne' })}
        ${field(P + 'race', id.race, { label: 'Race' })}
        ${field(P + 'cls', id.cls, { label: 'Classe', kind: 'select', options: CLASSES.map((k) => [k.id, k.label]) })}
        ${field(P + 'level', id.level, { label: 'Niveau', kind: 'num', min: 0 })}
        ${field(P + 'deity', id.deity, { label: 'Divinité' })}
        ${field(P + 'origin', id.origin, { label: 'Origine / région' })}
        ${field(P + 'rules', id.rules, { label: 'Tableaux proposés (armes, sorts)', kind: 'select', options: SOURCES.map((x) => [x.id, x.id === 'osric' ? 'OSRIC 2.2' : x.label]) })}
      </div>
      <div class="portrait-box">
        <div class="portrait">${portrait ? `<img src="${esc(portrait)}" alt="Portrait de ${esc(id.name || 'personnage')}">` : `<span>Portrait / symbole</span>`}</div>
        <label class="btn small" for="portrait-file">Importer une image</label>
        <input id="portrait-file" type="file" accept="image/*" class="sr-only" data-change="portrait">
        ${id.portraitId ? `<button type="button" class="btn small ghost" data-action="portrait-del">Retirer</button>` : ''}
      </div>
    </div>
    <div class="grid g6">
      ${field(P + 'age', id.age, { label: 'Âge' })}
      ${field(P + 'sex', id.sex, { label: 'Sexe', kind: 'select', options: withCurrent(['H', 'F'], id.sex) })}
      ${field(P + 'height', id.height, { label: 'Taille' })}
      ${field(P + 'weight', id.weight, { label: 'Poids' })}
      ${field(P + 'eyes', id.eyes, { label: 'Yeux' })}
      ${field(P + 'hair', id.hair, { label: 'Cheveux' })}
    </div>
    <div class="grid g3">
      ${field(P + 'xp', id.xp, { label: 'XP actuels', kind: 'num', min: 0 })}
      ${field(P + 'xpNext', id.xpNext, { label: 'XP prochain niveau', kind: 'num', min: 0 })}
      ${field(P + 'speed', id.speed, { label: 'Vitesse / mouvement' })}
    </div>
    <p class="hint" data-out="xpHint"></p>
    <a class="btn primary" href="#partie">${ico('play')} Ouvrir le mode Partie</a>`;

  const big = `<div class="attr-big">${ATTRIBUTES.map((a) => `
      <div class="attr-tile">
        <label for="f-attributes_${a.id}_score"><b>${a.short}</b><small>${a.label}</small></label>
        <input id="f-attributes_${a.id}_score" type="text" inputmode="numeric" autocomplete="off" data-path="attributes.${a.id}.score" data-kind="num" data-min="0" value="${esc(c.attributes[a.id].score)}">
      </div>`).join('')}</div>`;

  const details = ATTRIBUTES.map((a) => section(`${a.short} · ${a.label}`,
    `<div class="grid g3">${a.fields.map(([k, l]) => field(`attributes.${a.id}.${k}`, c.attributes[a.id][k], { label: l })).join('')}</div>`,
    { open: false })).join('');

  const adj = c.adjustments;
  const others = `<div class="grid g3">
      ${field('adjustments.exceptionalStr', adj.exceptionalStr, { label: 'FOR exceptionnelle (si applicable)' })}
      ${field('adjustments.encumbranceLimit', adj.encumbranceLimit, { label: 'Limite d’encombrement' })}
      ${field('adjustments.xpBonus', adj.xpBonus, { label: 'Bonus d’XP (si applicable)' })}
    </div>
    ${field('adjustments.particularities', adj.particularities, { label: 'Particularités raciales, historiques ou personnelles', kind: 'area' })}`;

  const otherLangs = c.languages.filter((l) => l.name.trim()).map((l) => l.name).join(', ');
  const side = `<div class="sheet-side">
      <div class="side-block"><h3>Santé</h3>
        ${field('combat.hpMax', c.combat.hpMax, { label: 'Total de PV', kind: 'num', min: 0, id: 'f-fiche-pvmax' })}
        ${field('attributes.con.hpBonus', c.attributes.con.hpBonus, { label: 'Ajust. CON', id: 'f-fiche-con' })}
        ${field(P + 'hitDie', id.hitDie, { label: 'Dé de vie', placeholder: 'ex. 1d10' })}</div>
      <div class="side-block"><h3>Alignement</h3>
        <div class="align-grid" role="radiogroup" aria-label="Alignement">${ALIGNMENTS.map((a, i) => `<button type="button" role="radio" aria-checked="${id.alignment === a}" class="align${id.alignment === a ? ' on' : ''}" data-action="align" data-value="${esc(a)}" title="${esc(a)}" aria-label="${esc(a)}">${ALIGNMENT_ABBR[i]}</button>`).join('')}</div>
        <p class="align-name" data-out="alignName">${esc(id.alignment || 'Non choisi')}</p></div>
      <div class="side-block"><h3>Langues</h3>${langChips(c)}
        <p class="hint">Connues : ${esc(otherLangs || 'aucune')}. Détail (parlé, lu, écrit) et autres langues dans l’écran Compétences.</p></div>
    </div>`;

  const bg = BACKGROUND_FIELDS.map((g) => `<h3>${esc(g.title)}</h3><div class="grid g2">${g.fields.map(([k, l, kind]) => field('background.' + k, c.background[k], { label: l, kind: kind || 'text', rows: 2 })).join('')}</div>`).join('');
  const co = c.companion;
  const companion = `<div class="grid g6">${COMPANION_FIELDS.map(([k, l]) => field('companion.' + k, co[k], { label: l })).join('')}</div>
    <div class="grid g3">${field('companion.attacks', co.attacks, { label: 'Attaques (arme, attaque, dommages, portée)', kind: 'area' })}
    ${field('companion.particularities', co.particularities, { label: 'Particularités', kind: 'area' })}
    ${field('companion.equipment', co.equipment, { label: 'Équipement', kind: 'area' })}</div>`;
  const filled = (o) => Object.values(o).some((x) => x !== '' && x !== null);

  return section('Identité', identity) + section('Caractéristiques', big + `<div class="attr-details">${details}</div>`)
    + section('Santé, alignement et langues', side, { tab: 'Santé et langues' }) + section('Autres ajustements', others, { tab: 'Ajustements' })
    + section('Historique et personnalité', bg, { tab: 'Histoire', open: filled(c.background) })
    + section('Familier / compagnon', companion, { tab: 'Compagnon', open: filled(co) });
}

export function outputs(c) {
  const xpLog = c.journal.xp.reduce((a, e) => a + (Number(e.gained) || 0), 0);
  let xpHint = '';
  if (c.journal.xp.length && xpLog !== Number(c.identity.xp ?? 0)) xpHint = `Le journal d’expérience totalise ${xpLog} XP (champ « XP actuels » : ${c.identity.xp ?? 'vide'}). Le total n’est jamais modifié silencieusement.`;
  return { xpHint };
}
