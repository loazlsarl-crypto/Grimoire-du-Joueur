// Modèle de données : schéma, fabriques, migration et validation d'import.
// Aucune dépendance au DOM : testable sous Node.

import { ALL_TALENTS, COMPETENCES, EQUIP_SLOTS, BACKGROUND_FIELDS, COMPANION_FIELDS } from './catalog.js';
import { isSource } from './rulebook.js';

export const SCHEMA_VERSION = 1;
export const APP_ID = 'grimoire-du-joueur';

// group : grande famille (guerrier, voleur, mage, clerc) qui sert aux talents réservés ;
// magic : modules de magie de la classe (« mage » = profane, « cleric » = divine), le premier est
// le principal ; caster : lance des sorts dès le niveau 1 (sinon seulement à haut niveau).
export const CLASSES = [
  { id: 'warrior', label: 'Guerrier', group: 'warrior', magic: [] },
  { id: 'paladin', label: 'Paladin', group: 'warrior', magic: ['cleric'] },
  { id: 'ranger', label: 'Rôdeur', group: 'warrior', magic: ['cleric', 'mage'] },
  { id: 'thief', label: 'Voleur', group: 'thief', magic: [] },
  { id: 'assassin', label: 'Assassin', group: 'thief', magic: [] },
  { id: 'mage', label: 'Mage', group: 'mage', magic: ['mage'], caster: true },
  { id: 'illusionist', label: 'Illusionniste', group: 'mage', magic: ['mage'], caster: true },
  { id: 'cleric', label: 'Clerc', group: 'cleric', magic: ['cleric'], caster: true },
  { id: 'druid', label: 'Druide', group: 'cleric', magic: ['cleric'], caster: true },
];
const classOf = (id) => CLASSES.find((c) => c.id === id);
export const classLabel = (id) => classOf(id)?.label ?? '—';
export const classGroup = (id) => classOf(id)?.group ?? id;
export const classMagic = (id) => classOf(id)?.magic ?? [];
export const isCaster = (id) => !!classOf(id)?.caster;
// « du guerrier », « de l’illusionniste »
export const ofClass = (id) => { const l = classLabel(id).toLowerCase(); return /^[aeiouyhéèêâ]/.test(l) ? `de l’${l}` : `du ${l}`; };

// Libellés d'un module de magie selon la classe : prières (clerc, paladin) ou sorts (mage, druide…).
export function magicWords(cls, key) {
  if (key === 'mage') return { tables: 'Tableaux de sorts', add: 'Ajouter au grimoire', addRow: 'Ajouter un sort au grimoire', name: 'Nom du sort', school: 'École',
    book: 'Grimoire – sorts connus', prep: 'Sorts mémorisés / préparés', play: 'Sorts mémorisés', rest: 'Dernier repos', page: 'Mage' };
  if (cls === 'druid' || cls === 'ranger') return { tables: 'Tableaux de sorts', add: 'Ajouter aux sorts', addRow: 'Ajouter un sort', name: 'Nom du sort', school: 'Sphère',
    book: 'Sorts de druide connus', prep: 'Sorts de druide préparés', play: 'Sorts de druide préparés', rest: 'Dernière méditation', page: 'Druide' };
  return { tables: 'Tableaux de prières', add: 'Ajouter aux prières', addRow: 'Ajouter une prière', name: 'Nom de la prière', school: 'Sphère',
    book: 'Liste personnelle de prières', prep: 'Prières préparées', play: 'Prières préparées', rest: 'Dernière prière', page: 'Clerc' };
}

// Aptitudes propres aux classes ajoutées (paladin, rôdeur, druide, assassin) : libellés seulement,
// les valeurs sont celles des règles du MJ. [clé, libellé, 'area' pour un texte long]
export const CLASS_POWERS = {
  paladin: { title: 'Pouvoirs du paladin', fields: [
    ['detectEvil', 'Détection du mal (portée, fréquence)'],
    ['layOnHands', 'Imposition des mains (PV par jour)'],
    ['cureDisease', 'Guérison des maladies (fois par semaine)'],
    ['aura', 'Aura de protection contre le mal'],
    ['saves', 'Immunités et bonus aux jets de protection'],
    ['turning', 'Renvoi des morts-vivants (comme un clerc de niveau…)'],
    ['warhorse', 'Destrier (nom, caractéristiques)', 'area'],
    ['code', 'Code de conduite, dîme, limites (objets magiques, compagnons)', 'area'],
  ] },
  ranger: { title: 'Aptitudes du rôdeur', fields: [
    ['tracking', 'Pistage (chances)'],
    ['surprise', 'Surprise (surprendre / être surpris)'],
    ['giantDmg', 'Bonus de dégâts contre les géants et humanoïdes'],
    ['spellsFrom', 'Sorts à partir du niveau…'],
    ['followers', 'Suivants et compagnons', 'area'],
    ['code', 'Restrictions (alignement, groupe, possessions)', 'area'],
  ] },
  druid: { title: 'Pouvoirs du druide', fields: [
    ['identify', 'Identification (plantes, animaux, eau pure)'],
    ['passage', 'Passage sans trace dans la végétation'],
    ['saves', 'Bonus aux jets de protection (feu, foudre…)'],
    ['shapechange', 'Changement de forme (formes, fois par jour)'],
    ['charm', 'Immunité aux charmes des créatures sylvestres'],
    ['rank', 'Rang dans la hiérarchie druidique'],
    ['grove', 'Bosquet sacré, cercle, obligations', 'area'],
  ] },
  assassin: { title: 'Aptitudes de l’assassin', fields: [
    ['assassinate', 'Assassinat : chances selon le niveau de la cible', 'area'],
    ['disguise', 'Déguisement (chances d’être démasqué)'],
    ['languages', 'Langues d’alignement / langues supplémentaires'],
    ['thiefLevel', 'Talents de voleur comme un voleur de niveau…'],
    ['guild', 'Guilde, rang, contrats en cours', 'area'],
  ] },
};

export const ATTRIBUTES = [
  { id: 'str', short: 'FOR', label: 'Force', fields: [
    ['hit', 'Toucher'], ['dmg', 'Dégâts'], ['weightAllow', 'Poids permis'],
    ['openDoors', 'Ouvrir portes'], ['bendBars', 'Forcer barres %'] ] },
  { id: 'int', short: 'INT', label: 'Intelligence', fields: [
    ['languages', 'Langues suppl.'], ['learnSpell', 'Apprendre sorts %'],
    ['minSpells', 'Sorts min. / niv.'], ['maxSpells', 'Sorts max. / niv.'] ] },
  { id: 'wis', short: 'SAG', label: 'Sagesse', fields: [
    ['magicAdj', 'Ajust. aux attaques magiques'], ['spellFailure', '% d’échec du sort'], ['bonusSpells', 'Bonus de sorts (notes)'],
    ['bonus1', 'Bonus sorts niv. 1'], ['bonus2', 'Bonus sorts niv. 2'], ['bonus3', 'Bonus sorts niv. 3'], ['bonus4', 'Bonus sorts niv. 4'], ['bonus5', 'Bonus sorts niv. 5'] ] },
  { id: 'dex', short: 'DEX', label: 'Dextérité', fields: [
    ['reaction', 'Réaction / initiative'], ['missile', 'Ajust. missile'], ['acAdj', 'Ajust. CA'], ['saveAdj', 'Ajust. JDP'], ['surprise', 'Surprise'] ] },
  { id: 'con', short: 'CON', label: 'Constitution', fields: [
    ['hpBonus', 'Ajust. aux points de vie'], ['shock', 'Choc traumatique %'], ['resurrection', 'Résurrection %'], ['poison', 'Poison / autre'] ] },
  { id: 'cha', short: 'CHA', label: 'Charisme', fields: [
    ['henchmen', 'Compagnons max.'], ['loyalty', 'Loyauté'], ['reactions', 'Réactions'] ] },
];

export const SAVES = [
  ['paralysis', 'Paralysie, poison, mort magique'],
  ['wands', 'Baguettes, bâtons, bâtonnets'],
  ['petrification', 'Pétrification, polymorphose'],
  ['breath', 'Souffles'],
  ['spells', 'Sortilèges'],
];

export const AC_PARTS = [
  ['armor', 'Armure'], ['shield', 'Bouclier'], ['dex', 'Dextérité'], ['magic', 'Autre protection'], ['other', 'Autre protection (2)'],
];

export const THIEF_SKILLS = [
  ['pickPockets', 'Vol à la tire'],
  ['openLocks', 'Crochetage'],
  ['traps', 'Détection / désamorçage des pièges'],
  ['moveSilently', 'Déplacement silencieux'],
  ['hide', 'Dissimulation dans l’ombre'],
  ['hearNoise', 'Détection des bruits'],
  ['climb', 'Escalade'],
  ['readLanguages', 'Lecture des langues'],
];
export const THIEF_COLS = [['base', 'Base'], ['race', 'Race'], ['dex', 'DEX'], ['armor', 'Armure'], ['other', 'Niveau / autre']];

export const COMBAT_SITUATIONS = [
  ['melee', 'Au corps à corps'], ['ranged', 'À distance'], ['protect', 'Protection d’un allié'], ['other', 'Autre'],
];

export const QUEST_STATUS = [
  ['todo', 'À faire'], ['doing', 'En cours'], ['done', 'Terminée'], ['dropped', 'Abandonnée'],
];

export const COINS = [['pc', 'PC'], ['pa', 'PA'], ['pe', 'PE'], ['po', 'PO'], ['pp', 'PP']];

export const DICE = [4, 6, 8, 10, 12, 20, 100];

export function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

export const nowIso = () => new Date().toISOString();

// Date de modification, toujours postérieure à la précédente : si l'horloge de l'appareil retarde sur
// celle d'un autre, la synchronisation garderait sinon l'ancienne version.
export function nextStamp(prev) {
  const now = nowIso(), t = Date.parse(prev);
  return typeof prev === 'string' && prev >= now && t ? new Date(t + 1).toISOString() : now;
}
// Dates d'un personnage ou d'un plan lues dans un fichier : une date illisible fausserait les comparaisons.
const isoDate = (v) => { const t = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isNaN(t) ? null : new Date(t).toISOString(); };
function checkDates(x) {
  x.createdAt = isoDate(x.createdAt) || nowIso();
  x.updatedAt = isoDate(x.updatedAt) || x.createdAt;
  return x;
}

// ---------- fabriques ----------
const n = () => null; // valeur numérique vide (distincte de 0)

export function newSlots(levels) {
  return Array.from({ length: levels }, (_, i) => ({ level: i + 1, base: null, bonus: null }));
}

export function newSpell(extra = {}) {
  return { id: uid(), level: null, name: '', school: '', ref: '', components: '', range: '', duration: '',
    castTime: '', target: '', save: '', notes: '', ...extra };
}

export function newPreparation(spellId) {
  return { id: uid(), spellId, quantityPrepared: 1, quantityCast: 0 };
}

function newMagic(levels) {
  return {
    casterLevel: null,
    slots: newSlots(levels),
    spells: [],
    preparations: [],
    effects: [],
    reserves: { lastRest: '', missingComponents: '', watch: '', notes: '' },
  };
}

export function newClassData() {
  return {
    warrior: {
      masteries: [], styles: [],
      options: Object.fromEntries(COMBAT_SITUATIONS.map(([k]) => [k, { option: '', bonus: '' }])),
      favorite: '',
    },
    thief: {
      skills: Object.fromEntries(THIEF_SKILLS.map(([k]) => [k, { base: n(), race: n(), dex: n(), armor: n(), other: n(), manual: n() }])),
      backstab: '', backstabHit: '', poisons: [], tools: '', pointsLeft: null, traps: [], infiltration: '',
    },
    mage: { school: '', forbidden: '', learnChance: '', maxPerLevel: '', study: '', ...newMagic(9) },
    cleric: { deity: '', holySymbol: '', spheres: [], turning: [], duties: '', ...newMagic(7) },
    ...Object.fromEntries(Object.entries(CLASS_POWERS).map(([k, p]) => [k, Object.fromEntries(p.fields.map(([f]) => [f, '']))])),
  };
}

export function newCharacter({ name = '', cls = 'warrior', player = '', campaign = '' } = {}) {
  const t = nowIso();
  const attributes = Object.fromEntries(ATTRIBUTES.map((a) => [a.id, { score: null, ...Object.fromEntries(a.fields.map(([k]) => [k, ''])) }]));
  return {
    id: uid(), createdAt: t, updatedAt: t, archived: false,
    identity: {
      name, player, campaign, portraitId: null, race: '', cls, level: null, alignment: '', deity: '', origin: '',
      age: '', sex: '', height: '', weight: '', eyes: '', hair: '', xp: null, xpNext: null, hitDie: '', speed: '',
      rules: 'book', // tableaux proposés dans les listes de choix : 'book' (livre de la table) ou 'osric'
    },
    attributes,
    adjustments: { exceptionalStr: '', encumbranceLimit: '', xpBonus: '', particularities: '' },
    combat: {
      hpMax: null, hpCur: null, hpTemp: null, initiative: '', speed: '',
      tacoBase: null, tacoMod: null, tacoEffManual: null,
      ac: Object.fromEntries(AC_PARTS.map(([k]) => [k, null])), acManual: null, acRearManual: null,
      acNames: { armor: '', shield: '', magic: '', other: '' },
      saves: Object.fromEntries(SAVES.map(([k]) => [k, { base: null, mod: null, other: null, manual: null }])),
      weapons: [], ammo: '', effects: [], fatigue: '', wounds: '',
    },
    inventory: {
      purse: { pc: null, pa: null, pe: null, po: null, pp: null, other: '' },
      weightUnit: 'kg', maxLoad: null, encumbrance: '', items: [], magicItems: [],
      equipped: Object.fromEntries(EQUIP_SLOTS.map(([k]) => [k, ''])), rations: null, gems: [],
    },
    skills: [], languages: [], abilities: '',
    talentsAllowed: null,
    talents: Object.fromEntries(ALL_TALENTS.map((t) => [t.id, { ranks: 0, note: '' }])),
    background: Object.fromEntries(BACKGROUND_FIELDS.flatMap((g) => g.fields.map(([k]) => [k, '']))),
    companion: { ...Object.fromEntries(COMPANION_FIELDS.map(([k]) => [k, ''])), attacks: '', particularities: '', equipment: '' },
    competences: Object.fromEntries(COMPETENCES.map((k) => [k.id, { known: !!k.base, bonus: null, manual: null }])),
    journal: { quests: [], contacts: [], xp: [], notes: [] },
    classData: newClassData(),
    history: [],
  };
}

export function newDatabase() {
  return { app: APP_ID, schemaVersion: SCHEMA_VERSION, characters: [], activeCharacterId: null,
    settings: { allowNegativeHp: false, negativeHpFloor: -10, clampHealToMax: true, round: 0 }, lastBackupAt: null, maps: [],
    deleted: {} }; // deleted : identifiant supprimé → date (pour que la synchronisation ne le fasse pas revenir)
}

// Fabriques de lignes de listes dynamiques.
export const ROW_FACTORIES = {
  'combat.weapons': () => ({ id: uid(), name: '', hitStr: null, hitMagic: null, dmgStr: null, dmgMagic: null, hitBonus: null, tacoManual: null, dmgSM: '', dmgL: '', range: '', type: '', attacks: '', equipped: false, ammo: null, masteryId: '', includeMastery: false }),
  'combat.effects': () => ({ id: uid(), name: '', duration: null, unit: 'rounds', notes: '' }),
  'inventory.items': () => ({ id: uid(), name: '', qty: 1, unitWeight: null, worn: true, location: '' }),
  'inventory.magicItems': () => ({ id: uid(), name: '', charges: null, effect: '', notes: '' }),
  'skills': () => ({ id: uid(), name: '', attr: '', adj: null, score: null, notes: '' }),
  'languages': () => ({ id: uid(), name: '', spoken: false, read: false, written: false, notes: '' }),
  'journal.quests': () => ({ id: uid(), name: '', place: '', status: 'todo', clue: '', reward: '' }),
  'journal.contacts': () => ({ id: uid(), name: '', place: '', relation: '' }),
  'journal.xp': () => ({ id: uid(), date: localDate(), reason: '', gained: null }),
  'journal.notes': () => ({ id: uid(), date: localDate(), text: '' }),
  'classData.warrior.masteries': () => ({ id: uid(), weapon: '', points: null, specialization: '', hit: null, dmg: null, attacks: '' }),
  'classData.warrior.styles': () => ({ id: uid(), name: '', prereq: '', effect: '' }),
  'inventory.gems': () => ({ id: uid(), name: '', count: null, value: '' }),
  'classData.thief.poisons': () => ({ id: uid(), name: '', type: '', duration: '', success: '', fail: '' }),
  'classData.thief.traps': () => ({ id: uid(), place: '', clue: '', result: '' }),
  'classData.mage.spells': () => newSpell(),
  'classData.mage.effects': () => ({ id: uid(), name: '', target: '', save: '', components: '' }),
  'classData.cleric.spells': () => newSpell(),
  'classData.cleric.effects': () => ({ id: uid(), name: '', target: '', save: '', components: '' }),
  'classData.cleric.spheres': () => ({ id: uid(), major: '', minor: '', restrictions: '' }),
  'classData.cleric.turning': () => ({ id: uid(), creature: '', threshold: '', result: '' }),
};

export function localDate(d = new Date()) {
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------- chemins ----------
// Un chemin "a.b.@id.c" traverse les tableaux par identifiant stable.
export function splitPath(path) { return path.split('.'); }

export function getPath(obj, path) {
  let cur = obj;
  for (const seg of splitPath(path)) {
    if (cur == null) return undefined;
    cur = seg.startsWith('@') ? (Array.isArray(cur) ? cur.find((x) => x && x.id === seg.slice(1)) : undefined) : cur[seg];
  }
  return cur;
}

export function setPath(obj, path, value) {
  const segs = splitPath(path);
  let cur = obj;
  for (let i = 0; i < segs.length - 1; i++) {
    const seg = segs[i];
    const next = seg.startsWith('@') ? cur.find((x) => x && x.id === seg.slice(1)) : cur[seg];
    if (next == null) throw new Error('Chemin introuvable : ' + path);
    cur = next;
  }
  const last = segs[segs.length - 1];
  if (last.startsWith('@')) throw new Error('Chemin invalide');
  if (segs.some((s) => s === '__proto__' || s === 'constructor' || s === 'prototype')) throw new Error('Chemin interdit');
  cur[last] = value;
}

// ---------- migration / normalisation ----------
function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }

// Valeur du type attendu : null ou un nombre par défaut → nombre (« 1,5 » accepté) ou vide ; texte par défaut
// → texte. L'application n'enregistre rien d'autre : seul un fichier modifié à la main est concerné, et un
// texte à la place d'un nombre fausserait les calculs ou entrerait dans la page sans être échappé.
const TEXT_OR_NULL = ['portraitId', 'activeCharacterId', 'lastBackupAt'];
function coerce(k, v, dv) {
  if (TEXT_OR_NULL.includes(k)) return typeof v === 'string' ? v : null;
  if (typeof dv === 'string') return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';
  if (typeof dv === 'boolean') return !!v;
  const x = typeof v === 'string' && v.trim() ? Number(v.trim().replace(',', '.')) : v;
  return Number.isFinite(x) ? x : null;
}

// Complète récursivement un objet avec les valeurs par défaut sans écraser les saisies ; une partie
// d'un autre type que prévu (fichier abîmé) est remplacée par sa valeur par défaut.
function fillDefaults(target, defaults) {
  if (!isObj(target)) return structuredClone(defaults);
  for (const [k, dv] of Object.entries(defaults)) {
    if (!(k in target) || target[k] === undefined) target[k] = structuredClone(dv);
    else if (isObj(dv)) target[k] = fillDefaults(target[k], dv);
    else if (!Array.isArray(dv)) target[k] = coerce(k, target[k], dv);
    else if (!Array.isArray(target[k])) target[k] = [];
  }
  return target;
}

function ensureIds(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  for (const row of list) {
    if (!isObj(row)) continue;
    if (typeof row.id !== 'string' || !row.id || seen.has(row.id)) row.id = uid();
    seen.add(row.id);
  }
  return list.filter(isObj);
}

const LIST_PATHS = Object.keys(ROW_FACTORIES).concat(['history', 'classData.mage.preparations', 'classData.cleric.preparations']);

export function normalizeCharacter(raw) {
  const c = fillDefaults(isObj(raw) ? raw : {}, newCharacter());
  if (typeof c.id !== 'string' || !c.id) c.id = uid();
  checkDates(c);
  if (!CLASSES.some((k) => k.id === c.identity.cls)) c.identity.cls = 'warrior';
  if (!isSource(c.identity.rules)) c.identity.rules = 'book';
  for (const p of LIST_PATHS) {
    const v = getPath(c, p);
    setPath(c, p, ensureIds(v));
    if (!ROW_FACTORIES[p]) continue;
    const { id: _id, ...cols } = ROW_FACTORIES[p]();
    for (const row of getPath(c, p)) for (const [k, dv] of Object.entries(cols)) row[k] = coerce(k, row[k], dv);
  }
  for (const k of ['mage', 'cleric']) {
    const m = c.classData[k];
    const levels = k === 'mage' ? 9 : 7;
    const slots = newSlots(levels);
    m.slots = slots.map((s, i) => ({ ...s, ...(isObj(m.slots?.[i]) ? m.slots[i] : {}), level: i + 1 }));
    // préparations orphelines : conservées mais signalées par l'interface
    for (const p of m.preparations) {
      p.quantityPrepared = Math.max(0, toInt(p.quantityPrepared, 1));
      p.quantityCast = Math.max(0, toInt(p.quantityCast, 0));
    }
  }
  c.archived = !!c.archived;
  return c;
}

function toInt(v, d) { const x = Number(v); return Number.isFinite(x) ? Math.trunc(x) : d; }

export function migrateDatabase(raw) {
  const db = fillDefaults(isObj(raw) ? raw : {}, newDatabase());
  db.schemaVersion = SCHEMA_VERSION;
  db.maps = ensureIds(db.maps).map(checkDates);
  db.deleted = Object.fromEntries(Object.entries(isObj(db.deleted) ? db.deleted : {}).filter(([k, v]) => typeof k === 'string' && typeof v === 'string'));
  db.characters = ensureIds(db.characters).map(normalizeCharacter);
  if (!db.characters.some((c) => c.id === db.activeCharacterId)) db.activeCharacterId = db.characters[0]?.id ?? null;
  return db;
}

// Suppression définitive d'un personnage ou d'un plan : mémorisée pour la synchronisation en ligne.
// updatedAt : dernière modification de l'élément supprimé (la suppression doit être plus récente).
export function markDeleted(db, id, updatedAt) { if (id) (db.deleted ||= {})[id] = nextStamp(updatedAt); }

// ---------- export / import ----------
export function buildExport(characters, { portraits = {}, scope = 'character', maps = [] } = {}) {
  return {
    app: APP_ID, kind: 'export', schemaVersion: SCHEMA_VERSION, exportedAt: nowIso(), scope,
    characters: structuredClone(characters), portraits, maps: structuredClone(maps),
  };
}

// Valide un fichier d'import. Retourne { ok, errors, characters, portraits }.
export function parseImport(text) {
  const errors = [];
  let data;
  try { data = JSON.parse(text); } catch (e) { return { ok: false, errors: ['JSON malformé : ' + e.message] }; }
  if (!isObj(data)) return { ok: false, errors: ['Le fichier ne contient pas un objet JSON.'] };
  if (data.app !== APP_ID) errors.push('Ce fichier ne provient pas du Grimoire du joueur.');
  if (typeof data.schemaVersion !== 'number') errors.push('Version de schéma absente.');
  else if (data.schemaVersion > SCHEMA_VERSION) errors.push(`Version de schéma ${data.schemaVersion} plus récente que l’application (${SCHEMA_VERSION}).`);
  if (!Array.isArray(data.characters) || (data.characters.length === 0 && !(Array.isArray(data.maps) && data.maps.length))) errors.push('Aucun personnage dans le fichier.');
  if (errors.length) return { ok: false, errors };
  const characters = [];
  data.characters.forEach((c, i) => {
    if (!isObj(c) || !isObj(c.identity)) { errors.push(`Personnage n°${i + 1} : structure invalide.`); return; }
    characters.push(normalizeCharacter(structuredClone(c)));
  });
  if (errors.length) return { ok: false, errors };
  const portraits = {};
  if (isObj(data.portraits)) {
    for (const [k, v] of Object.entries(data.portraits)) {
      if (typeof v === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v)) portraits[k] = v;
    }
  }
  return { ok: true, errors: [], characters: ensureIds(characters), portraits, maps: ensureIds(data.maps).map(checkDates) };
}

// Duplique un personnage avec de nouveaux identifiants partout (relations remappées).
export function cloneCharacter(c, { suffix = ' (copie)' } = {}) {
  const copy = structuredClone(c);
  const map = new Map();
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (isObj(v)) {
      if (typeof v.id === 'string' && v !== copy) { const nid = uid(); map.set(v.id, nid); v.id = nid; }
      Object.values(v).forEach(walk);
    }
  };
  walk(copy);
  // relations par id
  for (const w of copy.combat.weapons) if (w.masteryId && map.has(w.masteryId)) w.masteryId = map.get(w.masteryId);
  for (const k of ['mage', 'cleric']) for (const p of copy.classData[k].preparations) if (map.has(p.spellId)) p.spellId = map.get(p.spellId);
  for (const h of copy.history) for (const ch of Array.isArray(h.changes) ? h.changes : []) { // annulation des actions passées
    if (typeof ch?.path === 'string') ch.path = splitPath(ch.path).map((s) => (map.has(s.slice(1)) ? '@' + map.get(s.slice(1)) : s)).join('.');
  }
  copy.id = uid();
  const t = nowIso();
  copy.createdAt = t; copy.updatedAt = t;
  copy.identity.name = (copy.identity.name || 'Sans nom') + suffix;
  return copy;
}
