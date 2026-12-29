// Écran Compétences : compétences et talents de la table (à cocher), compétences libres, langues, aptitudes.
import { TALENT_GROUPS, TALENT_BY_ID, COMPETENCES, TALENT_COUNT_TABLE, TALENT_LEVELS, COMPETENCE_RULE, talentCount } from '../../data/catalog.js';
import { classLabel, classGroup, ATTRIBUTES } from '../../data/model.js';
import { competenceFormula, competenceBase, competenceTotal, fmt, isEmpty } from '../../rules/calc.js';
import { esc, field, section, list, ico } from '../dom.js';
import { langChips } from '../components/languages.js';

export const title = 'Compétences';

const SHORT = Object.fromEntries(ATTRIBUTES.map((a) => [a.id, a.short]));

// Avertissements indicatifs : rien n'est interdit, le MJ tranche.
function talentWarnings(t, c) {
  const w = [];
  if (t.cls && t.cls !== classGroup(c.identity.cls)) w.push(`réservé au ${classLabel(t.cls).toLowerCase()}`);
  if (t.req) {
    const sc = c.attributes[t.req.attr].score;
    if (!isEmpty(sc) && Number(sc) < t.req.min) w.push(`${SHORT[t.req.attr]} ${t.req.min} requis`);
  }
  if (t.parent && !(c.talents[t.parent]?.ranks > 0)) w.push(`nécessite ${TALENT_BY_ID[t.parent].name}`);
  return w;
}

function talentRow(t, c) {
  const st = c.talents[t.id];
  const locked = t.parent && !(c.talents[t.parent]?.ranks > 0) && !st.ranks;
  const boxes = Array.from({ length: t.max }, (_, i) => `<button type="button" class="tbox${st.ranks > i ? ' on' : ''}" role="checkbox" aria-checked="${st.ranks > i}"
      data-action="talent" data-id="${t.id}" data-rank="${i + 1}"${locked ? ' disabled' : ''}
      aria-label="${esc(t.name)}${t.max > 1 ? ` (${i + 1}ᵉ fois)` : ''}">${st.ranks > i ? '✓' : ''}</button>`).join('');
  const warn = st.ranks ? talentWarnings(t, c) : [];
  return `<li class="talent${st.ranks ? ' on' : ''}${t.parent ? ' sub' : ''}${TALENT_BY_ID[t.parent]?.parent ? ' sub2' : ''}${locked ? ' locked' : ''}">
    <div class="tboxes">${boxes}</div>
    <div class="ttxt"><b>${esc(t.name)}</b>${t.cls ? `<span class="tag">${esc(classLabel(t.cls))}</span>` : ''}${t.req ? `<span class="tag">${SHORT[t.req.attr]} ${t.req.min}</span>` : ''}
      ${warn.map((x) => `<span class="tag warn">${esc(x)}</span>`).join('')}
      <small>${esc(t.effect)}</small>
      ${st.ranks && t.note ? field(`talents.${t.id}.note`, st.note, { label: t.note }) : ''}</div></li>`;
}


export function render(c, ctx) {
  const ui = ctx.ui;
  const toggle = (id, key, label, cls = '') => `<label class="check${cls}" for="${id}"><input type="checkbox" id="${id}" data-ui="${key}" data-rerender="1"${ui[key] ? ' checked' : ''}><span>${label}</span></label>`;
  const comps = `<p class="hint">Cochez les compétences connues. Base calculée d’après les caractéristiques (arrondi à l’entier inférieur), plus les points répartis ; correction possible. ${esc(COMPETENCE_RULE)}.</p>
    <p class="comp-budget">Points répartis : <b data-out="compSpent">0</b> %<span data-out="compBudget"></span></p>
    <div class="row-actions">${toggle('comp-only', 'compOnly', 'Connues seulement')}${toggle('comp-edit', 'compEdit', 'Répartir les points', ' phone-only')}</div>
    <div class="tbl-wrap"><table class="tbl comps stack${ui.compOnly ? ' only' : ''}${ui.compEdit ? ' edit' : ''}"><thead><tr><th>Compétence</th><th>Connue</th><th>Base %</th><th>Points répartis</th><th>Correction</th><th>Total %</th><th>Jet</th></tr></thead><tbody>
    ${COMPETENCES.map((k) => {
      const st = c.competences[k.id];
      return `<tr class="${st.known ? '' : 'unknown'}"><th scope="row">${esc(k.name)}${k.cls ? `<span class="tag">${esc(classLabel(k.cls))}</span>` : ''}<small class="detail">${esc(competenceFormula(k))}</small></th>
        <td class="c-known">${field(`competences.${k.id}.known`, st.known, { kind: 'check', label: 'Connue', attrs: `aria-label="Connue : ${esc(k.name)}"` })}</td>
        <td class="c-pts c-base"><output data-out="cb:${k.id}">—</output></td>
        <td class="c-pts c-bonus">${field(`competences.${k.id}.bonus`, st.bonus, { kind: 'num', min: 0, aria: `${k.name} : points répartis` })}</td>
        <td class="c-pts c-man">${field(`competences.${k.id}.manual`, st.manual, { kind: 'num', min: 0, aria: `${k.name} : correction manuelle`, placeholder: 'auto' })}</td>
        <td class="tot"><output data-out="ct:${k.id}">—</output><small class="detail" data-out="ct:${k.id}:d"></small></td>
        <td class="c-roll"><button type="button" class="btn small" data-action="roll-comp" data-id="${k.id}" aria-label="Jet D100 : ${esc(k.name)}"${st.known ? '' : ' disabled'}>D100</button></td></tr>`;
    }).join('')}</tbody></table></div>`;

  const n = talentCount(c);
  const talents = `<div class="talent-head">
      <div class="talent-count"><b data-out="talentN">${n}</b> talent(s) choisi(s)<span data-out="talentMax"></span></div>
      ${field('talentsAllowed', c.talentsAllowed, { label: 'Nombre de talents autorisés', kind: 'num', min: 0, cls: 'narrow' })}
    </div>
    <p class="hint">${esc(TALENT_COUNT_TABLE)}. ${esc(TALENT_LEVELS)}. Les effets sont affichés pour mémoire : reportez vous-même les bonus sur la fiche, rien n’est modifié automatiquement.</p>
    ${toggle('talent-only', 'talentOnly', 'Mes talents seulement')}
    <div class="talent-groups${ui.talentOnly ? ' only' : ''}">${TALENT_GROUPS.map((g) => `<div class="tgroup"><h3>${esc(g.label)}</h3><ul class="talents">${g.talents.map((t) => talentRow({ max: 1, ...t }, c)).join('')}</ul></div>`).join('')}</div>`;

  const skills = list('skills', c.skills, (s, p) => `<div class="grid g5">
      ${field(p + '.name', s.name, { label: 'Compétence', cls: 'span2' })}
      ${field(p + '.attr', s.attr, { label: 'Carac.' })}
      ${field(p + '.adj', s.adj, { label: 'Ajust.', kind: 'num' })}
      ${field(p + '.score', s.score, { label: 'Score / seuil', kind: 'num' })}
      ${field(p + '.notes', s.notes, { label: 'Notes / domaine', cls: 'span4' })}
      <div class="fld"><span class="lbl">&nbsp;</span><button type="button" class="btn small" data-action="roll-skill" data-id="${esc(s.id)}">${ico('die')} Jet D20</button></div>
    </div>`, { addLabel: 'Ajouter une compétence', empty: 'Aucune autre compétence.' });

  const langs = list('languages', c.languages, (l, p) => `<div class="grid g5">
      ${field(p + '.name', l.name, { label: 'Langue', cls: 'span2' })}
      <div class="fld checks span3"><span class="lbl">Maîtrise</span><div class="row-actions">
        ${field(p + '.spoken', l.spoken, { kind: 'check', label: 'Parlé' })}
        ${field(p + '.read', l.read, { kind: 'check', label: 'Lu' })}
        ${field(p + '.written', l.written, { kind: 'check', label: 'Écrit' })}
      </div></div>
      ${field(p + '.notes', l.notes, { label: 'Notes', cls: 'span5' })}
    </div>`, { addLabel: 'Ajouter une langue', empty: 'Aucune langue.' });

  return section('Compétences', comps)
    + section('Talents', talents)
    + section('Autres compétences (saisie libre)', skills, { tab: 'Autres', open: c.skills.length > 0 })
    + section('Langues', langChips(c) + `<p class="hint">Cochez les langues connues ; ajoutez les autres à la main.</p>` + langs)
    + section('Aptitudes, avantages et limitations', field('abilities', c.abilities, { label: 'Aptitudes raciales / de classe, traits, restrictions et conditions', kind: 'area', rows: 6 }), { tab: 'Aptitudes' });
}

export function outputs(c) {
  const o = {};
  let spent = 0;
  for (const k of COMPETENCES) {
    const st = c.competences[k.id];
    const r = competenceTotal(k, c.attributes, st);
    o['cb:' + k.id] = fmt(competenceBase(k, c.attributes).value);
    o['ct:' + k.id] = st.known ? fmt(r.value) : '—';
    o[`ct:${k.id}:d`] = st.known ? r.detail : 'non connue';
    if (st.known) spent += Number(st.bonus) || 0;
  }
  o.compSpent = String(spent);
  const lvl = c.identity.level;
  o.compBudget = isEmpty(lvl) ? '' : ` sur ${20 * Number(lvl)} % (20 % × niveau ${lvl})${spent > 20 * Number(lvl) ? ' — dépassé' : ''}`;
  const n = talentCount(c);
  o.talentN = String(n);
  o.talentMax = isEmpty(c.talentsAllowed) ? '' : ` sur ${c.talentsAllowed}${n > Number(c.talentsAllowed) ? ' — dépassé' : ''}`;
  return o;
}
