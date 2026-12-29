// Impression A4 noir et blanc : fiche remplie ou formulaires vierges.
import { ATTRIBUTES, SAVES, AC_PARTS, COINS, THIEF_SKILLS, THIEF_COLS, COMBAT_SITUATIONS, QUEST_STATUS, CLASS_POWERS, classLabel, ofClass, magicWords, newCharacter } from '../data/model.js';
import { tacoEffective, acTotal, acRear, saveFinal, weaponTaco, weaponHit, weaponDmg, itemWeight, inventoryLoad, thiefTotal, slotSummary, xpRunning, fmt, fmtWeight } from '../rules/calc.js';
import { esc } from './dom.js';
import { extentLabel } from '../data/maps.js';
import { ALL_TALENTS, COMPETENCES, EQUIP_SLOTS, BACKGROUND_FIELDS, COMPANION_FIELDS } from '../data/catalog.js';
import { competenceTotal, competenceFormula } from '../rules/calc.js';

const v = (x) => esc(x === null || x === undefined ? '' : x);
const box = (label, value, cls = '') => `<div class="pbox ${cls}"><span>${esc(label)}</span><b>${v(value)}</b></div>`;
const pad = (rows, n) => rows.concat(Array.from({ length: Math.max(0, n - rows.length) }, () => ({})));
const check = (b) => (b ? '☒' : '☐');
// Total signé suivi de ses parties, comme les colonnes de l'en-tête : « +3 (1 / 2 / –) ».
const split = (r, parts) => (r.value === null ? '' : v(`${r.value >= 0 ? '+' : ''}${r.value} (${parts.map((x) => x ?? '–').join(' / ')})`));

function table(headers, rows, cols, cls = '') {
  return `<table class="ptbl ${cls}"><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>
    ${rows.map((r) => `<tr>${cols.map((f) => `<td>${typeof f === 'function' ? f(r) : v(r[f])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function page(c, kicker, title, sub, body, blank) {
  return `<section class="ppage"><header><span>AD&amp;D 2e édition / Dossier du joueur</span><span>${esc(kicker)}</span></header>
    <h1>${esc(title)}</h1><p class="psub">${esc(sub)}</p>
    ${kicker !== 'Personnage' ? `<p class="pwho">Personnage : <b>${blank ? '' : v(c.identity.name)}</b> &nbsp; Niveau : <b>${blank ? '' : v(c.identity.level)}</b></p>` : ''}
    ${body}<footer>Fiche de jeu personnelle · modèle non officiel</footer></section>`;
}
const band = (t) => `<h2 class="band">${esc(t)}</h2>`;

function identityPage(c, blank) {
  const i = c.identity;
  const body = `<div class="pgrid">
      ${box('Nom du personnage', i.name, 'w3')}${box('Joueur', i.player)}${box('Campagne', i.campaign, 'w2')}
      ${box('Race', i.race)}${box('Classe', blank ? '' : classLabel(i.cls))}${box('Niveau', i.level)}
      ${box('Alignement', i.alignment)}${box('Divinité', i.deity)}${box('Origine / région', i.origin)}
      ${box('Âge', i.age)}${box('Sexe', i.sex)}${box('Taille', i.height)}${box('Poids', i.weight)}${box('Yeux', i.eyes)}${box('Cheveux', i.hair)}
      ${box('XP actuels', i.xp)}${box('XP prochain niveau', i.xpNext)}${box('Dé de vie', i.hitDie)}${box('Vitesse / mouvement', i.speed)}
    </div>
    ${band('Caractéristiques')}
    <table class="ptbl attrs"><tbody>${ATTRIBUTES.map((a) => `<tr><th>${a.short}<small>${a.label}</small></th><td class="sc"><span>Score</span><b>${v(c.attributes[a.id].score)}</b></td>
      ${a.fields.map(([k, l]) => `<td><span>${esc(l)}</span><b>${v(c.attributes[a.id][k])}</b></td>`).join('')}</tr>`).join('')}</tbody></table>
    ${band('Autres ajustements')}
    <div class="pgrid">${box('FOR exceptionnelle', c.adjustments.exceptionalStr)}${box('Limite d’encombrement', c.adjustments.encumbranceLimit)}${box('Bonus d’XP', c.adjustments.xpBonus)}</div>
    ${box('Particularités raciales, historiques ou personnelles', c.adjustments.particularities, 'tall')}`;
  return page(c, 'Personnage', 'Identité et caractéristiques', 'Profil du héros et ajustements permanents.', body, blank);
}

function combatPage(c, blank) {
  const cb = c.combat;
  const val = (r) => (blank ? '' : fmt(r.value));
  const body = `${band('État du personnage')}
    <div class="pgrid g5">${box('PV maximum', cb.hpMax)}${box('PV actuels', cb.hpCur)}${box('PV temporaires', cb.hpTemp)}${box('Initiative', cb.initiative)}${box('Vitesse', cb.speed)}
      ${box('TACO de base', cb.tacoBase)}${box('Bonus / malus', cb.tacoMod)}${box('TACO effectif', val(tacoEffective(cb)))}${box('CA totale', val(acTotal(cb)))}${box('CA de dos', val(acRear(cb)))}</div>
    ${band('Classe d’armure et jets de protection')}
    <div class="two">${table(['Protection', 'CA / mod.'], AC_PARTS.map(([k, l]) => ({ l: l + (cb.acNames?.[k] ? ' : ' + cb.acNames[k] : ''), x: cb.ac[k] })), ['l', 'x'])}
      ${table(['Jet de protection', 'Base', 'Mod.', 'Autre', 'Final'], SAVES.map(([k, l]) => ({ l, ...cb.saves[k], f: blank ? '' : fmt(saveFinal(cb.saves[k]).value) })), ['l', 'base', 'mod', 'other', 'f'])}</div>
    ${band('Armes et attaques')}
    ${table(['Arme', 'Toucher (Force / Magie / autre)', 'TACO final', 'Dégâts P/M', 'Dégâts G', 'Bonus dégâts (Force / Magie)', 'Portée', 'Type', 'Att. / rd', 'Mun.'], pad(cb.weapons, 6),
      [(w) => v(w.name) + (w.equipped ? ' (équipée)' : ''), (w) => (w.id ? split(weaponHit(w), [w.hitStr, w.hitMagic, w.hitBonus]) : ''), (w) => (w.id ? v(fmt(weaponTaco(w, cb, c.classData.warrior.masteries.find((m) => m.id === w.masteryId)).value)) : ''), 'dmgSM', 'dmgL', (w) => (w.id ? split(weaponDmg(w), [w.dmgStr, w.dmgMagic]) : ''), 'range', 'type', 'attacks', 'ammo'], 'arms')}
    ${band('Suivi en combat')}
    <div class="pgrid">${box('Munitions restantes', cb.ammo)}${box('Effet en cours / durée', cb.effects.map((e) => `${e.name} (${e.duration ?? '—'} ${Number(e.duration) === 1 ? e.unit.replace(/s$/, '') : e.unit})${e.notes ? ' : ' + e.notes : ''}`).join(' ; '), 'w2')}${box('Fatigue / état', cb.fatigue)}</div>
    ${box('Effets temporaires, blessures et notes', cb.wounds, 'tall')}`;
  return page(c, 'Combat', 'Combat et protection', 'Santé, classe d’armure, TACO, jets de protection et attaques.', body, blank);
}

function inventoryPage(c, blank) {
  const inv = c.inventory;
  const L = inventoryLoad(inv);
  const body = `${band('Bourse et richesse')}
    <div class="pgrid g6">${COINS.map(([k, l]) => box(l, inv.purse[k])).join('')}${box('Autres', inv.purse.other)}</div>
    <div class="pgrid">${box('Charge totale', blank ? '' : `${fmtWeight(L.worn)} ${inv.weightUnit}${L.missing ? ' (incomplet)' : ''}`)}${box('Charge maximale', inv.maxLoad)}${box('Encombrement / mouvement', inv.encumbrance)}</div>
    ${band('Équipement transporté')}
    ${table(['Objet / contenant', 'Qté', 'Poids unitaire', 'Poids total', 'Emplacement / notes'], pad(inv.items, 11),
      ['name', 'qty', 'unitWeight', (it) => (it.id ? v(fmtWeight(itemWeight(it))) : ''), (it) => (it.id ? v((it.worn ? 'porté' : 'stocké') + (it.location ? ' · ' + it.location : '')) : '')])}
    ${band('Objets magiques, potions et consommables')}
    ${table(['Objet', 'Charges / quantité', 'Effet / durée', 'Notes'], pad(inv.magicItems, 6), ['name', 'charges', 'effect', 'notes'])}`;
  return page(c, 'Inventaire', 'Inventaire et équipement', 'Richesse, objets portés, charges et consommables.', body, blank);
}

function skillsPage(c, blank) {
  const body = `${band('Compétences non martiales (si utilisées)')}
    ${table(['Compétence', 'Carac.', 'Ajust.', 'Score / seuil', 'Notes / domaine'], pad(c.skills, 9), ['name', 'attr', 'adj', 'score', 'notes'])}
    ${band('Langues')}
    ${table(['Langue', 'Parlé', 'Lu', 'Écrit', 'Notes'], pad(c.languages, 5), ['name', (l) => (l.id ? check(l.spoken) : ''), (l) => (l.id ? check(l.read) : ''), (l) => (l.id ? check(l.written) : ''), 'notes'])}
    ${band('Aptitudes, avantages et limitations')}
    ${box('Aptitudes raciales / de classe, traits, restrictions et conditions', c.abilities, 'tall')}`;
  return page(c, 'Compétences', 'Compétences et aptitudes', 'Langues, compétences et particularités du personnage.', body, blank);
}

function journalPage(c, blank) {
  const j = c.journal;
  const cum = Object.fromEntries(xpRunning(j.xp).map((r) => [r.id, r.cumul]));
  const st = Object.fromEntries(QUEST_STATUS);
  const body = `${band('Quêtes et objectifs')}
    ${table(['Quête / objectif', 'Lieu / PNJ', 'État / indice', 'Récompense / suite'], pad(j.quests, 5), ['name', 'place', (q) => (q.id ? v(`${st[q.status] || ''}${q.clue ? ' · ' + q.clue : ''}`) : ''), 'reward'])}
    ${band('Rencontres et contacts')}
    ${table(['Nom', 'Lieu / organisation', 'Relation / information'], pad(j.contacts, 4), ['name', 'place', 'relation'])}
    ${band('Expérience et progression')}
    ${table(['Date / séance', 'Raison / événement', 'XP gagnés', 'XP cumulés'], pad(j.xp, 4), ['date', 'reason', 'gained', (e) => (e.id ? v(cum[e.id]) : '')])}
    ${band('Journal libre')}
    ${box('Indices, événements importants, décisions du groupe', j.notes.map((n) => `${n.date} — ${n.text}`).join('\n'), 'tall')}`;
  return page(c, 'Campagne', 'Journal de campagne', 'Quêtes, rencontres, expérience et notes du joueur.', body, blank);
}

function warriorPage(c, blank) {
  const w = c.classData.warrior;
  const body = `${band('Maîtrise des armes')}
    ${table(['Arme / groupe', 'Points investis', 'Spécialisation', 'Bonus toucher', 'Bonus dégâts', 'Att. / rd'], pad(w.masteries, 6), ['weapon', 'points', 'specialization', 'hit', 'dmg', 'attacks'])}
    ${band('Styles et manœuvres (selon les règles de la table)')}
    ${table(['Style / manœuvre', 'Prérequis / équipement', 'Effet / modificateur'], pad(w.styles, 4), ['name', 'prereq', 'effect'])}
    ${band('Options de combat et défense')}
    ${table(['Situation', 'Option / réaction', 'Bonus / conséquence'], COMBAT_SITUATIONS.map(([k, l]) => ({ l, ...w.options[k] })), ['l', 'option', 'bonus'])}
    ${box('Technique favorite, équipement de prédilection, notes', w.favorite, 'tall')}`;
  return page(c, classLabel(c.identity.cls), 'Maîtrises martiales', 'Compétences martiales, spécialisations et tactiques.', body, blank);
}

function thiefPage(c, blank) {
  const t = c.classData.thief;
  const body = `${band('Compétences de voleur (%)')}
    ${table(['Compétence', ...THIEF_COLS.map(([, l]) => l), 'Total %'], THIEF_SKILLS.map(([k, l]) => ({ l, ...t.skills[k], tot: blank ? '' : fmt(thiefTotal(t.skills[k]).value) })), ['l', ...THIEF_COLS.map(([k]) => k), 'tot'])}
    <div class="pgrid g4">${box('Attaque dans le dos : dégâts', t.backstab)}${box('Attaque dans le dos : bonus toucher', t.backstabHit)}${box('Outils / trousse', t.tools)}${box('Points restants à répartir', t.pointsLeft)}</div>
    ${band('Poisons')}
    ${table(['Nom du poison', 'Type', 'Durée', 'Jet réussi', 'Jet raté'], pad(t.poisons, 4), ['name', 'type', 'duration', 'success', 'fail'])}
    ${band('Repérage, pièges et serrures')}
    ${table(['Lieu / objet', 'Indice / méthode', 'Résultat / effets'], pad(t.traps, 5), ['place', 'clue', 'result'])}
    ${band('Infiltration et contacts')}
    ${box('Accès, passages secrets, faux noms, guildes, caches et butin', t.infiltration, 'tall')}`;
  return page(c, classLabel(c.identity.cls), 'Talents de voleur', 'Compétences en pourcentage, pièges et infiltration.', body, blank);
}

function slotsTable(m, blank) {
  return table(['Niveau de sort', 'Empl. de base', 'Bonus / autre', 'Empl. totaux', 'Utilisés / restant'], m.slots.map((s, i) => {
    const sum = slotSummary(m, i + 1);
    return { l: i + 1, base: s.base, bonus: s.bonus, t: blank ? '' : fmt(sum.total), u: blank || !sum.prepared ? '' : `${sum.cast} / ${sum.remaining}` };
  }), ['l', 'base', 'bonus', 't', 'u']);
}

// Sorts connus, par niveau, avec tous leurs détails.
function spellTable(m, w, min) {
  return table(['Niv.', w.name, w.school, 'Réf.', 'Portée', 'Durée', 'Temps inc.', 'Cible / zone', 'Jet de prot.', 'Composantes / notes'], pad([...m.spells].sort((a, b) => (a.level ?? 99) - (b.level ?? 99)), min),
    ['level', 'name', 'school', 'ref', 'range', 'duration', 'castTime', 'target', 'save', (s) => v([s.components, s.notes].filter(Boolean).join(' · '))], 'spells');
}

function prepPage(c, key, blank) {
  const m = c.classData[key];
  const w = magicWords(c.identity.cls, key);
  const rows = m.preparations.map((p) => ({ p, s: m.spells.find((x) => x.id === p.spellId) || {} }));
  const body = `${band(w.prep)}
    ${table(['Niv.', 'Sort', 'Portée', 'Durée', 'Temps inc.', 'Préparé', 'Lancé'], pad(rows, 10),
      [(r) => v(r.s?.level), (r) => v(r.s?.name), (r) => v(r.s?.range), (r) => v(r.s?.duration), (r) => v(r.s?.castTime), (r) => v(r.p?.quantityPrepared), (r) => v(r.p?.quantityCast)])}
    ${band('Détails des sorts et effets actifs')}
    ${table(['Sort / effet', 'Cible / zone', 'Jet de protection', 'Composantes / particularités'], pad(m.effects, 5), ['name', 'target', 'save', 'components'])}
    ${band('Réserves et récupération')}
    <div class="pgrid">${box(w.rest, m.reserves.lastRest)}${box('Composantes manquantes', m.reserves.missingComponents)}${box('Effets à surveiller', m.reserves.watch)}</div>
    ${box('Notes de magie / sorts à rechercher', m.reserves.notes, 'tall')}`;
  return page(c, classLabel(c.identity.cls), key === 'mage' || w.page === 'Druide' ? 'Préparation des sorts' : 'Préparation des prières', 'Sorts disponibles, détails et suivi des lancements.', body, blank);
}

function magePages(c, blank) {
  const m = c.classData.mage;
  const body = `<div class="pgrid">${box('École / spécialité', m.school)}${box('Écoles interdites', m.forbidden)}${box('Niveau de lanceur', m.casterLevel)}</div>
    ${band('Aptitudes magiques')}
    <div class="pgrid">${box('Chance d’apprendre un sort', m.learnChance)}${box('Maximum de sorts par niveau', m.maxPerLevel)}${box('Temps / conditions d’étude', m.study)}</div>
    ${band('Sorts par niveau')}${slotsTable(m, blank)}
    ${band('Grimoire – sorts connus')}
    ${spellTable(m, magicWords(c.identity.cls, 'mage'), 9)}`;
  return page(c, classLabel(c.identity.cls), `Grimoire ${ofClass(c.identity.cls === 'ranger' ? 'mage' : c.identity.cls)}`, 'École, capacités, emplacements et sorts connus.', body, blank) + prepPage(c, 'mage', blank);
}

function clericPages(c, blank) {
  const m = c.classData.cleric;
  const body = `<div class="pgrid">${box('Divinité / culte', m.deity)}${box('Symbole sacré', m.holySymbol)}${box('Niveau de lanceur', m.casterLevel)}</div>
    ${band('Sphères de magie')}
    ${table(['Sphères majeures', 'Sphères mineures', 'Restrictions / dons accordés'], pad(m.spheres, 3), ['major', 'minor', 'restrictions'])}
    ${band('Sorts par niveau')}${slotsTable(m, blank)}
    ${band('Renvoi / contrôle des morts-vivants (si applicable)')}
    ${table(['Type de créature', 'Seuil / résultat de référence', 'Résultat / durée / notes'], pad(m.turning, 5), ['creature', 'threshold', 'result'])}
    ${band('Devoirs religieux')}
    ${box('Préceptes, prières, obligations et restrictions de la foi', m.duties, 'tall')}
    ${band(magicWords(c.identity.cls, 'cleric').book)}
    ${spellTable(m, magicWords(c.identity.cls, 'cleric'), 4)}`;
  return page(c, classLabel(c.identity.cls), 'Foi et magie divine', 'Divinité, sphères, sorts et renvoi des morts-vivants.', body, blank) + prepPage(c, 'cleric', blank);
}

function tablePage(c, blank) {
  const body = `${band('Compétences (%)')}
    ${table(['', 'Compétence', 'Formule', 'Points', 'Total %'], COMPETENCES.map((k) => ({ k, st: c.competences[k.id] })),
      [(r) => check(!blank && r.st.known), (r) => v(r.k.name), (r) => v(competenceFormula(r.k)), (r) => (blank ? '' : v(r.st.bonus)), (r) => (blank || !r.st.known ? '' : v(fmt(competenceTotal(r.k, c.attributes, r.st).value)))])}
    ${band('Talents')}
    ${table(['', 'Talent', 'Effet'], ALL_TALENTS.map((t) => ({ t, st: c.talents[t.id] })),
      [(r) => Array.from({ length: r.t.max }, (_, i) => check(!blank && r.st.ranks > i)).join(' '), (r) => v((r.t.parent ? '› ' : '') + r.t.name + (!blank && r.st.note ? ` (${r.st.note})` : '')), (r) => v(r.t.effect)])}
    <div class="pgrid">${box('Nombre de talents autorisés', blank ? '' : c.talentsAllowed)}</div>`;
  return page(c, 'Table', 'Talents et compétences', 'Règles de la table : compétences en pourcentage et talents choisis.', body, blank);
}

function backgroundPage(c, blank) {
  const body = BACKGROUND_FIELDS.map((g) => `${band(g.title)}<div class="pgrid">${g.fields.map(([k, l, kind]) => box(l, c.background[k], kind ? 'tall' : '')).join('')}</div>`).join('')
    + `${band('Objets magiques équipés')}<div class="pgrid">${EQUIP_SLOTS.map(([k, l]) => box(l, c.inventory.equipped[k])).join('')}</div>
    <div class="pgrid">${box('Rations', blank ? '' : c.inventory.rations)}${box('Gemmes', c.inventory.gems.map((g) => `${g.count ?? ''} ${g.name} (${g.value})`).join(' ; '), 'w2')}</div>
    ${band('Familier / compagnon')}<div class="pgrid g5">${COMPANION_FIELDS.map(([k, l]) => box(l, c.companion[k])).join('')}</div>
    <div class="pgrid">${box('Attaques', c.companion.attacks)}${box('Particularités', c.companion.particularities)}${box('Équipement', c.companion.equipment)}</div>`;
  return page(c, 'Historique', 'Historique, objets équipés et compagnon', 'Famille, personnalité, emplacements d’objets et familier.', body, blank);
}

// Aptitudes propres à une classe (paladin, rôdeur, druide, assassin).
function powersPage(id) {
  return (c, blank) => {
    const def = CLASS_POWERS[id]; const d = c.classData[id];
    const body = `<div class="pgrid">${def.fields.map(([k, l, kind]) => box(l, d[k], kind ? 'tall w3' : 'w2')).join('')}</div>`;
    return page(c, classLabel(id), def.title, 'Valeurs selon les règles de la table (livre ou OSRIC).', body, blank);
  };
}
const join = (...fs) => (c, blank) => fs.map((f) => f(c, blank)).join('');

const CLASS_PAGES = {
  warrior: warriorPage,
  paladin: join(powersPage('paladin'), warriorPage, clericPages),
  ranger: join(powersPage('ranger'), warriorPage, clericPages, magePages),
  thief: thiefPage,
  assassin: join(powersPage('assassin'), thiefPage),
  mage: magePages,
  illusionist: magePages,
  cleric: clericPages,
  druid: join(powersPage('druid'), clericPages),
};

export function buildPrint(what, c) {
  if (what === 'sheet') {
    return [identityPage, combatPage, inventoryPage, skillsPage, tablePage, journalPage, backgroundPage].map((f) => f(c, false)).join('') + CLASS_PAGES[c.identity.cls](c, false);
  }
  const blank = newCharacter();
  if (what === 'blank-common') return [identityPage, combatPage, inventoryPage, skillsPage, tablePage, journalPage, backgroundPage].map((f) => f(blank, true)).join('');
  const k = what.replace('blank-', '');
  return CLASS_PAGES[k] ? CLASS_PAGES[k](newCharacter({ cls: k }), true) : '';
}

// Page d'un plan de donjon : image du plan, légende des repères et notes.
export function buildMapPrint(m, imageUrl, numbers, portals = []) {
  return `<section class="ppage pmap"><header><span>Plan de donjon</span><span>${esc(extentLabel(m))}</span></header><h1>${esc(m.name)}</h1>
    <img src="${imageUrl}" alt="">
    ${m.tokens.filter((t) => t.k === 'note').map((t) => `<p><b>${numbers.get(t.id)}.</b> ${esc(t.label)}</p>`).join('')}
    ${portals.length ? `<p><b>Connecteurs :</b> ${portals.map(esc).join(' · ')}</p>` : ''}
    ${m.notes ? `<p class="pnotes">${esc(m.notes)}</p>` : ''}</section>`;
}
