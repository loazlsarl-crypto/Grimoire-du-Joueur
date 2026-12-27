// Onglet spécifique à la classe choisie, et module de magie commun (mage / clerc).
import { THIEF_SKILLS, THIEF_COLS, COMBAT_SITUATIONS, CLASS_POWERS, ofClass, magicWords, classMagic, classLabel } from '../../data/model.js';
import { thiefTotal, slotSummary, readySpells, canCast, fmt, isEmpty } from '../../rules/calc.js';
import { esc, field, section, list, ico } from '../dom.js';
import { BACKSTAB_MULTS } from '../../data/catalog.js';
import { preparedList } from '../components/spells.js';

export const title = 'Classe';

// ---------- guerrier ----------
function warrior(c) {
  const w = c.classData.warrior;
  const P = 'classData.warrior.';
  const masteries = list(P + 'masteries', w.masteries, (m, p) => `<div class="grid g6">
      ${field(p + '.weapon', m.weapon, { label: 'Arme / groupe', cls: 'span2' })}
      ${field(p + '.points', m.points, { label: 'Points investis', kind: 'num', min: 0 })}
      ${field(p + '.specialization', m.specialization, { label: 'Spécialisation' })}
      ${field(p + '.hit', m.hit, { label: 'Bonus toucher', kind: 'num' })}
      ${field(p + '.dmg', m.dmg, { label: 'Bonus dégâts', kind: 'num' })}
      ${field(p + '.attacks', m.attacks, { label: 'Att. / rd' })}
    </div>`, { addLabel: 'Ajouter une maîtrise', empty: 'Aucune maîtrise.' });
  const styles = list(P + 'styles', w.styles, (s, p) => `<div class="grid g3">
      ${field(p + '.name', s.name, { label: 'Style / manœuvre' })}
      ${field(p + '.prereq', s.prereq, { label: 'Prérequis / équipement' })}
      ${field(p + '.effect', s.effect, { label: 'Effet / modificateur' })}
    </div>`, { addLabel: 'Ajouter un style', empty: 'Aucun style.' });
  const options = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Situation</th><th>Option / réaction</th><th>Bonus / conséquence</th></tr></thead><tbody>
    ${COMBAT_SITUATIONS.map(([k, l]) => `<tr><th scope="row">${l}</th>
      <td>${field(`${P}options.${k}.option`, w.options[k].option, { aria: `${l} : option` })}</td>
      <td>${field(`${P}options.${k}.bonus`, w.options[k].bonus, { aria: `${l} : bonus` })}</td></tr>`).join('')}
    </tbody></table></div>`;
  return section('Maîtrise des armes', masteries + '<p class="hint">Une maîtrise peut être liée à une arme dans l’écran Combat. Son bonus n’y est ajouté que si vous cochez l’option : jamais deux fois.</p>')
    + section('Styles et manœuvres (selon les règles de la table)', styles)
    + section('Options de combat et défense', options)
    + section('Technique favorite, équipement de prédilection, notes', field(P + 'favorite', w.favorite, { label: 'Notes', kind: 'area' }));
}

// ---------- voleur ----------
function thief(c) {
  const t = c.classData.thief;
  const P = 'classData.thief.';
  const rows = THIEF_SKILLS.map(([k, l]) => {
    const s = t.skills[k];
    return `<tr><th scope="row">${l}</th>
      ${THIEF_COLS.map(([col, cl]) => `<td>${field(`${P}skills.${k}.${col}`, s[col], { kind: 'num', aria: `${l} : ${cl}` })}</td>`).join('')}
      <td>${field(`${P}skills.${k}.manual`, s.manual, { kind: 'num', aria: `${l} : correction manuelle`, placeholder: 'auto' })}</td>
      <td class="tot"><output data-out="th:${k}">${esc(fmt(thiefTotal(s).value))}</output><small class="detail" data-out="th:${k}:d"></small></td>
      <td><button type="button" class="btn small" data-action="roll-thief" data-skill="${k}" aria-label="Jet D100 : ${l}">D100</button></td></tr>`;
  }).join('');
  const table = `<div class="tbl-wrap"><table class="tbl thief stack"><thead><tr><th>Compétence</th>${THIEF_COLS.map(([, l]) => `<th>${l}</th>`).join('')}<th>Correction</th><th>Total %</th><th>Jet</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="hint">Total = base + race + DEX + armure + niveau/autre (valeurs signées), sauf correction manuelle. Le jet D100 affiche le résultat brut : le MJ tranche.</p>
    <div class="grid g3">
      ${field(P + 'backstab', t.backstab, { label: 'Attaque dans le dos : dégâts', kind: 'select', options: [['', '—'], ...BACKSTAB_MULTS.map((x) => [x, x]), ...(t.backstab && !BACKSTAB_MULTS.includes(t.backstab) ? [[t.backstab, t.backstab]] : [])] })}
      ${field(P + 'backstabHit', t.backstabHit, { label: 'Attaque dans le dos : bonus toucher', placeholder: '+4' })}
      ${field(P + 'tools', t.tools, { label: 'Outils / trousse' })}
      ${field(P + 'pointsLeft', t.pointsLeft, { label: 'Points restants à répartir', kind: 'num' })}
    </div>`;
  const poisons = list(P + 'poisons', t.poisons, (r, p) => `<div class="grid g5">
      ${field(p + '.name', r.name, { label: 'Nom du poison' })}
      ${field(p + '.type', r.type, { label: 'Type' })}
      ${field(p + '.duration', r.duration, { label: 'Durée' })}
      ${field(p + '.success', r.success, { label: 'Jet réussi' })}
      ${field(p + '.fail', r.fail, { label: 'Jet raté' })}
    </div>`, { addLabel: 'Ajouter un poison', empty: 'Aucun poison.' });
  const traps = list(P + 'traps', t.traps, (r, p) => `<div class="grid g3">
      ${field(p + '.place', r.place, { label: 'Lieu / objet' })}
      ${field(p + '.clue', r.clue, { label: 'Indice / méthode' })}
      ${field(p + '.result', r.result, { label: 'Résultat / effets' })}
    </div>`, { addLabel: 'Ajouter un repérage', empty: 'Aucun repérage.' });
  return section('Compétences de voleur (%)', table)
    + section('Poisons', poisons)
    + section('Repérage, pièges et serrures', traps)
    + section('Infiltration et contacts', field(P + 'infiltration', t.infiltration, { label: 'Accès, passages secrets, faux noms, guildes, caches et butin', kind: 'area', rows: 5 }));
}

// ---------- magie commune ----------

// prefix : distingue les sections quand une classe a deux modules (rôdeur) ; open : sections dépliées
function magic(c, key, { prefix = '', open = true } = {}) {
  const m = c.classData[key];
  const P = `classData.${key}.`;
  const w = magicWords(c.identity.cls, key);
  const sec = (t, body) => section(prefix + t, body, { open });
  const levels = m.slots.length;
  const slots = `<div class="tbl-wrap"><table class="tbl slots"><thead><tr><th>Niv.</th><th>Empl. de base</th><th>Bonus / autre</th><th>Empl. totaux</th><th>Préparés</th><th>Lancés</th><th>Restants</th></tr></thead><tbody>
    ${m.slots.map((s, i) => `<tr><th scope="row">${i + 1}</th>
      <td>${field(`${P}slots.${i}.base`, s.base, { kind: 'num', min: 0, aria: `Niveau ${i + 1} : emplacements de base` })}</td>
      <td>${field(`${P}slots.${i}.bonus`, s.bonus, { kind: 'num', aria: `Niveau ${i + 1} : bonus` })}</td>
      <td><output data-out="sl:${key}:${i + 1}:t">—</output></td>
      <td><output data-out="sl:${key}:${i + 1}:p">0</output></td>
      <td><output data-out="sl:${key}:${i + 1}:c">0</output></td>
      <td><output data-out="sl:${key}:${i + 1}:r">0</output></td></tr>`).join('')}
    </tbody></table></div>
    <p class="hint">Totaux = base + bonus. Restants = préparés − lancés. Une préparation au-delà des emplacements demande une dérogation confirmée.</p>`;

  const pick = `<div class="row-actions"><button type="button" class="btn" data-action="pick-spell" data-cls="${key}">${ico('plus')} Choisir dans les tableaux de sorts</button></div>`;
  const book = pick + list(P + 'spells', m.spells, (s, p) => `<div class="grid g6">
      ${field(p + '.level', s.level, { label: 'Niv.', kind: 'num', min: 1 })}
      ${field(p + '.name', s.name, { label: w.name, cls: 'span2' })}
      ${field(p + '.school', s.school, { label: w.school })}
      ${field(p + '.ref', s.ref, { label: 'Réf. / page' })}
      <div class="fld"><span class="lbl">&nbsp;</span><button type="button" class="btn small primary" data-action="prepare" data-cls="${key}" data-id="${esc(s.id)}">Préparer</button></div>
      ${field(p + '.range', s.range, { label: 'Portée' })}
      ${field(p + '.duration', s.duration, { label: 'Durée' })}
      ${field(p + '.castTime', s.castTime, { label: 'Temps d’inc.' })}
      ${field(p + '.target', s.target, { label: 'Cible / zone' })}
      ${field(p + '.save', s.save, { label: 'Jet de protection' })}
      ${field(p + '.components', s.components, { label: 'Composantes' })}
      ${field(p + '.notes', s.notes, { label: 'Particularités / notes', cls: 'span6' })}
    </div>`, { addLabel: w.addRow, empty: 'Aucun sort saisi.' });

  const effects = list(P + 'effects', m.effects, (e, p) => `<div class="grid g4">
      ${field(p + '.name', e.name, { label: 'Sort / effet' })}
      ${field(p + '.target', e.target, { label: 'Cible / zone' })}
      ${field(p + '.save', e.save, { label: 'Jet de protection' })}
      ${field(p + '.components', e.components, { label: 'Composantes / particularités' })}
    </div>`, { addLabel: 'Ajouter un effet actif', empty: 'Aucun effet actif.' });

  const r = m.reserves;
  const reserves = `<div class="grid g3">
      ${field(P + 'reserves.lastRest', r.lastRest, { label: w.rest })}
      ${field(P + 'reserves.missingComponents', r.missingComponents, { label: 'Composantes manquantes' })}
      ${field(P + 'reserves.watch', r.watch, { label: 'Effets à surveiller' })}
    </div>
    ${field(P + 'reserves.notes', r.notes, { label: 'Notes de magie / sorts à rechercher', kind: 'area' })}
    <button type="button" class="btn" data-action="recover" data-cls="${key}">Récupération (repos / prière)…</button>`;

  return sec(`Emplacements par niveau (1 à ${levels})`, slots)
    + sec(w.prep, preparedList(m, key))
    + sec(w.book, book)
    + sec('Détails des sorts et effets actifs', effects)
    + sec('Réserves et récupération', reserves);
}

function mage(c) {
  const m = c.classData.mage;
  const P = 'classData.mage.';
  const head = `<div class="grid g3">
      ${field(P + 'school', m.school, { label: 'École / spécialité' })}
      ${field(P + 'forbidden', m.forbidden, { label: 'Écoles interdites (si applicable)' })}
      ${field(P + 'casterLevel', m.casterLevel, { label: 'Niveau de lanceur', kind: 'num', min: 0 })}
      ${field(P + 'learnChance', m.learnChance, { label: 'Chance d’apprendre un sort' })}
      ${field(P + 'maxPerLevel', m.maxPerLevel, { label: 'Maximum de sorts par niveau' })}
      ${field(P + 'study', m.study, { label: 'Temps / conditions d’étude' })}
    </div>`;
  return section('Aptitudes magiques', head) + magic(c, 'mage');
}

function faith(c) {
  const m = c.classData.cleric;
  const P = 'classData.cleric.';
  return section('Foi', `<div class="grid g3">
      ${field(P + 'deity', m.deity, { label: 'Divinité / culte' })}
      ${field(P + 'holySymbol', m.holySymbol, { label: 'Symbole sacré' })}
      ${field(P + 'casterLevel', m.casterLevel, { label: 'Niveau de lanceur', kind: 'num', min: 0 })}
    </div>`);
}

function spheres(c) {
  const P = 'classData.cleric.';
  return section('Sphères de magie', list(P + 'spheres', c.classData.cleric.spheres, (s, p) => `<div class="grid g3">
      ${field(p + '.major', s.major, { label: 'Sphères majeures' })}
      ${field(p + '.minor', s.minor, { label: 'Sphères mineures' })}
      ${field(p + '.restrictions', s.restrictions, { label: 'Restrictions / dons accordés' })}
    </div>`, { addLabel: 'Ajouter une ligne', empty: 'Aucune sphère.' }));
}

function turning(c) {
  const P = 'classData.cleric.';
  const rows = list(P + 'turning', c.classData.cleric.turning, (t, p) => `<div class="grid g3">
      ${field(p + '.creature', t.creature, { label: 'Type de créature' })}
      ${field(p + '.threshold', t.threshold, { label: 'Seuil / résultat de référence' })}
      ${field(p + '.result', t.result, { label: 'Résultat / durée / notes' })}
    </div>`, { addLabel: 'Ajouter un type de créature', empty: 'Aucune entrée.' });
  return section('Renvoi / contrôle des morts-vivants (si applicable)', `<button type="button" class="btn small" data-action="turning-preset">Ajouter les types de la feuille (squelette, zombie, goule…)</button>` + rows);
}

function duties(c, label = 'Préceptes, prières, obligations et restrictions de la foi') {
  return section('Devoirs religieux', field('classData.cleric.duties', c.classData.cleric.duties, { label, kind: 'area' }));
}

// Aptitudes propres à une classe (paladin, rôdeur, druide, assassin) : champs libres.
function powers(c, id) {
  const def = CLASS_POWERS[id]; const d = c.classData[id]; const P = `classData.${id}.`;
  return section(def.title, `<div class="grid g2">${def.fields.map(([k, l, kind]) => field(P + k, d[k], { label: l, ...(kind === 'area' ? { kind: 'area', cls: 'span2' } : {}) })).join('')}</div>
    <p class="hint">Valeurs selon les règles de la table (livre ou OSRIC) : rien n’est calculé ici.</p>`);
}

const cleric = (c) => faith(c) + spheres(c) + magic(c, 'cleric') + turning(c) + duties(c);

// Composition de l'onglet pour chaque classe ; les données des modules sont partagées
// (ex. un paladin utilise le module de magie divine et le tableau de renvoi du clerc).
const LAYOUTS = {
  warrior,
  thief,
  mage,
  cleric,
  illusionist: mage,
  paladin: (c) => powers(c, 'paladin') + warrior(c) + faith(c) + magic(c, 'cleric', { prefix: 'Prières : ', open: false }) + turning(c),
  ranger: (c) => powers(c, 'ranger') + warrior(c) + magic(c, 'cleric', { prefix: 'Sorts de druide : ', open: false }) + magic(c, 'mage', { prefix: 'Sorts de magicien : ', open: false }),
  druid: (c) => powers(c, 'druid') + faith(c) + magic(c, 'cleric') + duties(c, 'Préceptes, fêtes, obligations et restrictions'),
  assassin: (c) => powers(c, 'assassin') + thief(c),
};

// En-tête des classes à sorts : la couverture du livre et ce qui reste à lancer.
const BOOKS = { cleric: 'Livre de prières', paladin: 'Livre de prières', druid: 'Livre des sorts', ranger: 'Livre des sorts' };
const bookHead = (c, cls) => `<header class="book-head"><span class="book" data-book="${cls}" aria-hidden="true"></span>
    <div><h2>${BOOKS[cls] || 'Grimoire'}</h2><p class="who">${esc([c.identity.name, classLabel(cls)].filter(Boolean).join(' · '))}</p>
      <p class="ready"><b data-out="bk:ready"></b> <span data-out="bk:levels"></span></p></div></header>`;

function readyText(c) {
  const cls = c.identity.cls;
  const r = readySpells(classMagic(cls).map((k) => c.classData[k]));
  const prayer = cls === 'cleric' || cls === 'paladin'; const s = r.left > 1 ? 's' : '';
  if (!r.prepared) return [prayer ? 'Aucune prière préparée' : 'Aucun sort préparé', ''];
  if (!r.left) return [prayer ? 'Toutes les prières sont lancées' : 'Tous les sorts sont lancés', ''];
  return [`${r.left} ${prayer ? 'prière' : 'sort'}${s} prêt${prayer ? 'e' : ''}${s}`, r.levels.map(([lv, n]) => `niv. ${lv} : ${n}`).join(' · ')];
}

export function render(c) {
  const cls = c.identity.cls;
  const about = `<p class="hint">Onglet ${esc(ofClass(cls))}. Les données des autres classes sont conservées même si elles sont masquées.</p>`;
  return (classMagic(cls).length ? bookHead(c, cls) : '') + LAYOUTS[cls](c) + about;
}

export function outputs(c) {
  const o = {};
  [o['bk:ready'], o['bk:levels']] = readyText(c);
  const t = c.classData.thief;
  for (const [k] of THIEF_SKILLS) { const r = thiefTotal(t.skills[k]); o['th:' + k] = fmt(r.value); o[`th:${k}:d`] = r.detail; }
  for (const key of ['mage', 'cleric']) {
    const m = c.classData[key];
    for (let lv = 1; lv <= m.slots.length; lv++) {
      const s = slotSummary(m, lv);
      o[`sl:${key}:${lv}:t`] = fmt(s.total);
      o[`sl:${key}:${lv}:p`] = String(s.prepared) + (s.overPrepared ? ' ⚠' : '');
      o[`sl:${key}:${lv}:c`] = String(s.cast);
      o[`sl:${key}:${lv}:r`] = String(s.remaining);
    }
  }
  return o;
}

