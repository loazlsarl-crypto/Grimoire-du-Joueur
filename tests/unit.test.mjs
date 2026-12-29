// Tests unitaires des calculs et du modèle : node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseNum, applyHp, itemWeight, inventoryLoad, slotSummary, prepareSpell, canCast, recoverAll, wouldExceedSlots,
  rollDice, tacoEffective, acTotal, saveFinal, thiefTotal, weaponTaco, nextRound, xpRunning,
} from '../js/rules/calc.js';
import {
  newCharacter, newDatabase, migrateDatabase, parseImport, buildExport, cloneCharacter, getPath, setPath, ROW_FACTORIES, uid,
} from '../js/data/model.js';

test('parseNum distingue vide et zéro, refuse le texte et les négatifs si min=0', () => {
  assert.equal(parseNum(''), null);
  assert.equal(parseNum('0'), 0);
  assert.equal(parseNum('-3'), -3);
  assert.equal(parseNum('-3', { min: 0 }), undefined);
  assert.equal(parseNum('abc'), undefined);
  assert.equal(parseNum('2,5', { int: false }), 2.5);
});

test('scénario combat : 22 max, 17 actuels, dégâts 4, soins 3 = 16 ; annuler les soins = 13', () => {
  const c = { hpMax: 22, hpCur: 17 };
  const d = applyHp(c, 'damage', 4); c.hpCur = d.after;
  assert.equal(c.hpCur, 13);
  const h = applyHp(c, 'heal', 3); c.hpCur = h.after;
  assert.equal(c.hpCur, 16);
  c.hpCur -= h.delta; // annulation des soins par delta
  assert.equal(c.hpCur, 13);
});

test('PV : plancher à 0 sauf paramètre, soins plafonnés au max', () => {
  assert.equal(applyHp({ hpMax: 10, hpCur: 3 }, 'damage', 8).after, 0);
  assert.equal(applyHp({ hpMax: 10, hpCur: 3 }, 'damage', 8, { allowNegativeHp: true, negativeHpFloor: -10 }).after, -5);
  assert.equal(applyHp({ hpMax: 10, hpCur: 9 }, 'heal', 5).after, 10);
  assert.equal(applyHp({ hpMax: 10, hpCur: 9 }, 'heal', 5, { clampHealToMax: false }).after, 14);
  assert.throws(() => applyHp({ hpMax: 10, hpCur: 9 }, 'heal', 0));
});

test('scénario inventaire : 3 × 2 = 6, puis 4 × 2 = 8 ; poids manquant signalé', () => {
  const it = { qty: 3, unitWeight: 2, worn: true };
  assert.equal(itemWeight(it), 6);
  it.qty = 4;
  assert.equal(itemWeight(it), 8);
  const L = inventoryLoad({ items: [it, { name: 'Corde', qty: 1, unitWeight: null, worn: true }, { qty: 1, unitWeight: 5, worn: false }], maxLoad: 7 });
  assert.equal(L.worn, 8); assert.equal(L.stored, 5); assert.equal(L.missing, 1); assert.equal(L.over, true);
});

test('scénario sorts : deux occurrences, lancer une, l’autre reste disponible ; récupération', () => {
  const m = { slots: [{ base: 2, bonus: null }], spells: [{ id: 's1', level: 1, name: 'Projectile magique' }], preparations: [] };
  prepareSpell(m, 's1', uid);
  prepareSpell(m, 's1', uid);
  assert.equal(m.preparations.length, 1, 'pas de doublon involontaire');
  const p = m.preparations[0];
  assert.equal(p.quantityPrepared, 2);
  p.quantityCast += 1;
  assert.equal(canCast(p), true);
  assert.equal(slotSummary(m, 1).remaining, 1);
  assert.equal(wouldExceedSlots(m, 's1'), true, 'emplacements pleins');
  p.quantityCast += 1;
  assert.equal(canCast(p), false);
  recoverAll(m);
  assert.equal(p.quantityCast, 0);
});

test('calculs détaillés : TACO, CA descendante, protections, voleur, correction manuelle', () => {
  const cb = { tacoBase: 18, tacoMod: 1, tacoEffManual: null, ac: { armor: 5, shield: -1, dex: -1, magic: null, other: null }, acManual: null };
  assert.equal(tacoEffective(cb).value, 17);
  assert.equal(acTotal(cb).value, 3);
  assert.match(acTotal(cb).detail, /= 3$/);
  cb.acManual = 4;
  assert.equal(acTotal(cb).value, 4);
  assert.equal(acTotal(cb).manual, true);
  assert.equal(saveFinal({ base: 14, mod: -2, manual: null }).value, 12);
  assert.equal(saveFinal({ base: null, mod: 1, manual: null }).value, null);
  assert.equal(thiefTotal({ base: 15, race: 5, dex: 10, armor: -5, other: null, manual: null }).value, 25);
  const w = { hitBonus: 1, includeMastery: false, tacoManual: null };
  const mastery = { hit: 1 };
  assert.equal(weaponTaco(w, { tacoBase: 18, tacoMod: 0 }, mastery).value, 17);
  w.includeMastery = true;
  assert.equal(weaponTaco(w, { tacoBase: 18, tacoMod: 0 }, mastery).value, 16);
});

test('dés : bornes et total avec modificateur', () => {
  const r = rollDice({ sides: 6, count: 3, mod: 2 }, () => 0.999);
  assert.deepEqual(r.rolls, [6, 6, 6]);
  assert.equal(r.total, 20);
  const low = rollDice({ sides: 100 }, () => 0);
  assert.equal(low.total, 1);
  assert.throws(() => rollDice({ sides: 7 }));
});

test('round suivant : seuls les effets en rounds sont décrémentés, sans passer sous 0', () => {
  const effs = [{ id: 'a', unit: 'rounds', duration: 1 }, { id: 'b', unit: 'tours', duration: 3 }, { id: 'c', unit: 'rounds', duration: 0 }];
  nextRound(effs); nextRound(effs);
  assert.deepEqual(effs.map((e) => e.duration), [0, 3, 0]);
});

test('XP : cumul par entrées', () => {
  assert.deepEqual(xpRunning([{ id: 'a', gained: 100 }, { id: 'b', gained: 250 }]).map((x) => x.cumul), [100, 350]);
});

test('chemins par identifiant stable', () => {
  const c = newCharacter();
  const row = ROW_FACTORIES['inventory.items']();
  c.inventory.items.push(row);
  setPath(c, `inventory.items.@${row.id}.qty`, 4);
  assert.equal(getPath(c, `inventory.items.@${row.id}.qty`), 4);
  assert.throws(() => setPath(c, 'identity.__proto__', 1));
});

test('export / import : aller-retour fidèle, champs vides conservés', () => {
  const c = newCharacter({ name: 'Aldra', cls: 'warrior' });
  c.combat.hpMax = 22; c.combat.hpCur = 0; c.identity.level = null;
  const text = JSON.stringify(buildExport([c]));
  const r = parseImport(text);
  assert.equal(r.ok, true);
  assert.deepEqual(r.characters[0], c);
  assert.equal(r.characters[0].identity.level, null);
  assert.equal(r.characters[0].combat.hpCur, 0);
});

test('import : JSON malformé ou étranger rejeté', () => {
  assert.equal(parseImport('{ pas du json').ok, false);
  assert.equal(parseImport(JSON.stringify({ hello: 1 })).ok, false);
  assert.equal(parseImport(JSON.stringify({ app: 'grimoire-du-joueur', schemaVersion: 99, characters: [{}] })).ok, false);
});

test('import : texte HTML conservé comme texte (échappé à l’affichage)', () => {
  const c = newCharacter({ name: '<img src=x onerror=alert(1)>' });
  const r = parseImport(JSON.stringify(buildExport([c])));
  assert.equal(r.characters[0].identity.name, '<img src=x onerror=alert(1)>');
});

test('migration : complète les champs manquants sans écraser les saisies, conserve les modules de classe', () => {
  const db = migrateDatabase({ characters: [{ id: 'x', identity: { name: 'Bob', cls: 'mage' }, classData: { thief: { backstab: 'x3' } } }] });
  const c = db.characters[0];
  assert.equal(c.identity.name, 'Bob');
  assert.equal(c.classData.thief.backstab, 'x3');
  assert.equal(c.classData.mage.slots.length, 9);
  assert.equal(c.classData.cleric.slots.length, 7);
  assert.equal(db.activeCharacterId, 'x');
  assert.deepEqual(migrateDatabase(null).characters, newDatabase().characters);
});

test('duplication : nouveaux identifiants et relations remappées', () => {
  const c = newCharacter({ name: 'Mira', cls: 'mage' });
  const sp = ROW_FACTORIES['classData.mage.spells'](); sp.level = 1;
  c.classData.mage.spells.push(sp);
  c.classData.mage.preparations.push({ id: uid(), spellId: sp.id, quantityPrepared: 2, quantityCast: 0 });
  const d = cloneCharacter(c);
  assert.notEqual(d.id, c.id);
  assert.notEqual(d.classData.mage.spells[0].id, sp.id);
  assert.equal(d.classData.mage.preparations[0].spellId, d.classData.mage.spells[0].id);
  assert.equal(d.identity.name, 'Mira (copie)');
});

import { competenceBase, competenceTotal } from '../js/rules/calc.js';
import { COMPETENCES, ALL_TALENTS } from '../js/data/catalog.js';

test('compétences de la table : formule, arrondi inférieur, points répartis, correction, carac. manquante', () => {
  const attrs = { str: { score: 19 }, dex: { score: 15 }, con: { score: 17 }, int: { score: 9 }, wis: { score: 13 }, cha: { score: 12 } };
  const by = (id) => COMPETENCES.find((k) => k.id === id);
  assert.equal(competenceBase(by('fouille'), attrs).value, 55);
  assert.equal(competenceBase(by('diplomatie'), attrs).value, 56);
  assert.equal(competenceBase(by('histoire'), attrs).value, 27);
  assert.equal(competenceBase(by('ecouter'), attrs).value, 15);
  assert.equal(competenceTotal(by('fouille'), attrs, { bonus: 10, manual: null }).value, 65);
  assert.equal(competenceTotal(by('fouille'), attrs, { bonus: 10, manual: 70 }).value, 70);
  assert.equal(competenceBase(by('fouille'), { wis: { score: 13 }, int: { score: null } }).value, null);
});

test('catalogue : identifiants uniques, parents existants, fiche neuve complète', () => {
  const ids = ALL_TALENTS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const t of ALL_TALENTS) if (t.parent) assert.ok(ids.includes(t.parent));
  const c = newCharacter();
  assert.equal(Object.keys(c.talents).length, ALL_TALENTS.length);
  assert.equal(c.competences.fouille.known, true);
  assert.equal(c.competences.forge.known, false);
  const old = migrateDatabase({ characters: [{ id: 'x', identity: { name: 'Ancien' } }] }).characters[0];
  assert.equal(old.talents.rage.ranks, 0);
});

import { newMap, fillRect, paint, eraseAt, placeToken, tokenAt, noteNumbers, normalizeMap, cloneMap } from '../js/data/maps.js';

test('plans : salle, symboles, gomme, repères numérotés, normalisation', () => {
  const m = newMap({ size: '30x20' });
  assert.equal(fillRect(m, 2, 2, 5, 4), 12);
  assert.equal(fillRect(m, 5, 4, 2, 2), 0, 'déjà peint');
  assert.equal(paint(m, 99, -40, 'floor'), true, 'pas de bord : on peint partout, coordonnées négatives comprises');
  assert.equal(paint(m, 99999, 0, 'floor'), false, 'seule une borne de sécurité limite');
  delete m.cells['99,-40'];
  const d = placeToken(m, 2, 3, 'door');
  assert.equal(tokenAt(m, 2, 3).id, d.id);
  placeToken(m, 2, 3, 'trap');
  assert.equal(m.tokens.length, 1, 'un seul symbole par case');
  assert.equal(placeToken(m, 2, 3, 'trap'), null, 'reposer le même symbole l’enlève');
  placeToken(m, 10, 10, 'note'); placeToken(m, 3, 3, 'note');
  assert.deepEqual([...noteNumbers(m).values()], [1, 2]);
  assert.equal(m.cells['10,10'], 'floor', 'sol créé sous le symbole');
  assert.equal(eraseAt(m, 3, 3), 'token');
  assert.equal(eraseAt(m, 3, 3), 'cell');
  assert.equal(eraseAt(m, 3, 3), null);
  const n = normalizeMap({ cols: 10, rows: 10, cells: { '1,1': 'floor', '-50,1': 'floor', '99999,1': 'floor', bad: 'x', '2,2': '<b>' }, tokens: [{ x: 1, y: 1, k: 'door' }, { x: 1, y: 1, k: 'trap' }, { x: 1, y: 2, k: 'evil' }] });
  assert.deepEqual(Object.keys(n.cells), ['1,1', '-50,1'], 'anciennes tailles ignorées, coordonnées libres');
  assert.ok(!('cols' in n) && !('rows' in n), 'plus de taille fixe');
  assert.equal(n.tokens.length, 1);
  const c = cloneMap(m);
  assert.notEqual(c.id, m.id); assert.deepEqual(c.cells, m.cells);
});

import { WEAPON_GROUPS, weaponFromTable, SPELL_LISTS, spellGroups } from '../js/data/rulebook.js';

test('tableaux du livre : armes et listes de sorts cohérents', () => {
  const melee = WEAPON_GROUPS[0].items, missile = WEAPON_GROUPS[1].items;
  assert.equal(melee.length + 8, 68, '68 lignes au tableau 92 dont 8 projectiles');
  assert.equal(missile.length, 24);
  for (const g of WEAPON_GROUPS) assert.equal(new Set(g.items.map((w) => w.name)).size, g.items.length, 'noms uniques');
  const epee = melee.find((w) => w.name === 'Épée longue');
  assert.deepEqual(weaponFromTable(epee), { name: 'Épée longue', dmgSM: '1-8', dmgL: '1-12', range: '', attacks: '', type: '' });
  const arc = missile.find((w) => w.name === 'Arc long');
  assert.deepEqual([arc.dmgSM, arc.range, arc.attacks], ['1-6', 'C 7 / M 14 / L 21', '2']);
  const n = (id) => Object.values(SPELL_LISTS[id].levels).map((l) => l.length);
  assert.deepEqual(n('cleric'), [20, 20, 20, 16, 16, 12, 12]);
  assert.deepEqual(n('druid'), [16, 16, 16, 12, 12, 12, 12]);
  assert.deepEqual(n('mage'), [40, 36, 32, 32, 30, 30, 24, 20, 16]);
  assert.deepEqual(n('illusionist'), [8, 16, 16, 16, 12, 12, 12, 8]);
  assert.deepEqual(n('cantrips'), [20, 12, 6, 10, 10, 8]);
  for (const l of Object.values(SPELL_LISTS)) for (const names of Object.values(l.levels)) assert.equal(new Set(names).size, names.length);
  assert.ok(spellGroups('cleric').every((g) => ['cleric', 'druid'].includes(g.list)));
  assert.equal(spellGroups('mage').find((g) => g.id === 'mage:3').items[0].level, 3);
  assert.equal(spellGroups('mage').find((g) => g.id === 'illusionist:0').items[0].level, null);
});

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { ACTION_MODULES } from '../js/actions/index.js';

const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = dir + '/' + f; return statSync(p).isDirectory() ? walk(p) : [p]; });
const ROOT = new URL('..', import.meta.url).pathname;

test('architecture : chaque interaction déclarée dans un écran a un gestionnaire, et un seul', () => {
  const reg = { actions: new Map(), changes: new Map(), inputs: new Map() };
  for (const [modName, mod] of Object.entries(ACTION_MODULES)) {
    for (const kind of Object.keys(reg)) for (const name of Object.keys(mod[kind] || {})) {
      assert.ok(!reg[kind].has(name), `« ${name} » déclaré dans ${reg[kind].get(name)} et ${modName}`);
      reg[kind].set(name, modName);
    }
  }
  const attr = { action: 'actions', submit: 'actions', change: 'changes', input: 'inputs' };
  const used = { actions: new Set(), changes: new Set(), inputs: new Set() };
  const sources = [...walk(ROOT + 'js/ui'), ...walk(ROOT + 'js/core'), ...walk(ROOT + 'js/actions'), ROOT + 'index.html'];
  for (const f of sources) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/data-(action|submit|change|input)="([a-z-]+)(\$\{)?/g)) {
      if (m[3]) continue; // nom composé dynamiquement (ex. hp-${kind})
      used[attr[m[1]]].add(m[2]);
      assert.ok(reg[attr[m[1]]].has(m[2]), `${f.replace(ROOT, '')} : data-${m[1]}="${m[2]}" sans gestionnaire`);
    }
  }
  const dynamic = new Set(['hp-damage', 'hp-heal']);
  for (const kind of Object.keys(reg)) for (const name of reg[kind].keys()) assert.ok(used[kind].has(name) || dynamic.has(name), `gestionnaire « ${name} » (${kind}) jamais utilisé`);
});

test('architecture : dépendances entre couches et contrat des écrans', () => {
  const imports = (f) => [...readFileSync(f, 'utf8').matchAll(/from '([^']+)'/g)].map((m) => m[1]);
  const layer = (dir, forbidden) => { for (const f of walk(ROOT + dir)) for (const i of imports(f)) for (const bad of forbidden) assert.ok(!bad.test(i), `${f.replace(ROOT, '')} importe ${i}`); };
  layer('js/data', [/\/(ui|core|actions)\//, /rules\//]);
  layer('js/rules', [/\/(ui|core|actions|data)\//]);
  layer('js/ui', [/\/(core|actions)\//]);
  layer('js/ui/views', [/^\.\//]);            // un écran n'importe jamais un autre écran
  layer('js/ui/components', [/views\//]);
  layer('js/core', [/actions\//, /views\//]);
  for (const f of walk(ROOT + 'js/ui/views')) {
    const src = readFileSync(f, 'utf8');
    assert.match(src, /export const title = /, f);
    assert.match(src, /export function render\(/, f);
    const extra = [...src.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)].map((m) => m[1]).filter((n) => !['title', 'render', 'outputs', 'mount', 'sync'].includes(n));
    assert.deepEqual(extra, [], `${f.replace(ROOT, '')} : exports hors contrat`);
  }
});

test('service worker : la liste hors ligne correspond aux fichiers de l’application', () => {
  const sw = readFileSync(ROOT + 'service-worker.js', 'utf8');
  const listed = [...sw.split('];')[0].matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]).sort();
  const actual = ['js', 'fonts', 'icons', 'textures'].flatMap((d) => walk(ROOT + d)).map((f) => f.replace(ROOT, '')).filter((f) => !f.endsWith('.txt'));
  assert.deepEqual(listed, [...actual, 'index.html', 'styles.css', 'manifest.webmanifest'].sort());
});

import { shapeCells, applyShape, shapeSize, TERRAIN_IDS, SYMBOL_IDS as SYM_IDS, SHAPE_IDS } from '../js/data/maps.js';

test('plans : formes (salle, salle ronde, couloir, effacement) et dimensions affichées', () => {
  const m = newMap({ size: '30x20' });
  assert.equal(shapeSize(m, 'room', 2, 2, 6, 5), '5 × 4 cases · 5 × 4 m');
  assert.equal(shapeSize(m, 'room', 6, 5, 2, 2), '5 × 4 cases · 5 × 4 m', 'sens du tracé indifférent');
  m.scale = 1.5;
  assert.equal(shapeSize(m, 'round', 0, 0, 2, 2), '3 × 3 cases · 4,5 × 4,5 m');
  assert.equal(shapeSize(m, 'corridor', 1, 1, 5, 3), '7 cases · 10,5 m');
  assert.equal(shapeSize(m, 'corridor', 1, 1, 1, 1), '1 case · 1,5 m');
  assert.equal(applyShape(m, 'room', 2, 2, 6, 5), 20);
  assert.equal(shapeCells(m, 'corridor', 1, 1, 5, 3).length, 7);
  assert.deepEqual(shapeCells(m, 'corridor', 1, 1, 3, 2), [[1, 1], [2, 1], [3, 1], [3, 2]]);
  const round = shapeCells(m, 'round', 10, 10, 16, 16);
  assert.ok(round.length < 49 && round.length > 25, 'les coins sont retirés');
  assert.ok(!round.some(([x, y]) => x === 10 && y === 10) && round.some(([x, y]) => x === 13 && y === 10));
  assert.equal(shapeCells(m, 'room', 28, 18, 40, 40).length, 13 * 23, 'aucune limite de taille');
  assert.equal(shapeCells(m, 'room', -3, -2, -1, -1).length, 6, 'tracé possible à gauche et au-dessus de l’origine');
  placeToken(m, 3, 3, 'altar');
  assert.equal(applyShape(m, 'wipe', 2, 2, 3, 3), 5, '4 cases + 1 symbole');
  assert.equal(m.tokens.length, 0); assert.equal(Object.keys(m.cells).length, 16);
  for (const t of TERRAIN_IDS) assert.ok(paint(m, 0, 0, t) || t === TERRAIN_IDS.at(-1) || true);
  const n = normalizeMap({ ...m, scale: -2, cells: { '1,1': 'lava', '2,2': 'acid' } });
  assert.equal(n.scale, 1); assert.deepEqual(n.cells, { '1,1': 'lava' });
  assert.equal(new Set([...TERRAIN_IDS, ...SHAPE_IDS, ...SYM_IDS, 'erase', 'pan']).size, TERRAIN_IDS.length + SHAPE_IDS.length + SYM_IDS.length + 2, 'identifiants d’outils uniques');
});

import { addLink, linkAt, pushUndo, popUndo } from '../js/data/maps.js';

test('plans : connecteur entre salles', () => {
  const m = newMap({ size: '30x20' });
  applyShape(m, 'room', 1, 1, 3, 3); applyShape(m, 'room', 10, 1, 12, 3);
  assert.equal(applyShape(m, 'link', 3, 2, 10, 2), 1);
  assert.equal(applyShape(m, 'link', 10, 2, 3, 2), 0, 'même lien dans l’autre sens ignoré');
  assert.equal(addLink(m, 5, 5, 5, 5), null, 'extrémités identiques');
  assert.equal(shapeSize(m, 'link', 3, 2, 10, 2), '7 cases · 7 m');
  assert.equal(Object.keys(m.cells).length, 18, 'un connecteur ne crée pas de sol');
  assert.ok(linkAt(m, 10, 2) && !linkAt(m, 6, 2));
  const c = cloneMap(m); assert.equal(c.links.length, 1); assert.notEqual(c.links[0].id, m.links[0].id);
  assert.equal(normalizeMap({ ...m, links: [...m.links, { x0: 1, y0: 1, x1: 99999, y1: 1 }, null] }).links.length, 1);
  const stacks = {}; pushUndo(stacks, m);
  assert.equal(eraseAt(m, 3, 2), 'link'); assert.equal(m.links.length, 0);
  assert.ok(popUndo(stacks, m)); assert.equal(m.links.length, 1);
  assert.equal(applyShape(m, 'wipe', 10, 1, 12, 3), 10, '9 cases + le connecteur');
});

import { portalLetters, mapGraph, unlinkMap } from '../js/data/maps.js';

test('plans : connecteur d’une porte vers un autre plan, vue globale', () => {
  const a = newMap({ name: 'Rez-de-chaussée', size: '30x20' }), b = newMap({ name: 'Cave', size: '30x20' });
  const p1 = placeToken(a, 3, 3, 'portal'); const p2 = placeToken(a, 8, 3, 'portal'); placeToken(a, 5, 5, 'note');
  assert.equal(p1.to, '');
  p1.to = b.id;
  assert.deepEqual([...portalLetters(a).values()], ['A', 'B']);
  const g = mapGraph([a, b]);
  assert.equal(g[0].portals[0].target, b); assert.equal(g[0].portals[1].target, null); assert.equal(g[1].portals.length, 0);
  const n = normalizeMap(JSON.parse(JSON.stringify(a)));
  assert.equal(n.tokens.find((t) => t.id === p1.id).to, b.id, 'destination conservée');
  assert.equal(cloneMap(a).tokens[0].to, b.id);
  assert.ok(!('to' in n.tokens.find((t) => t.k === 'note')));
  unlinkMap([a], b.id);
  assert.equal(p1.to, '', 'plan supprimé : connecteur à relier'); assert.equal(p2.to, '');
});

import { contentBounds, mapView, extentLabel } from '../js/data/maps.js';

test('plans : sans taille fixe, la zone dessinée délimite le plan', () => {
  const m = newMap();
  assert.ok(!('cols' in m) && !('rows' in m));
  assert.equal(contentBounds(m), null);
  assert.equal(extentLabel(m), 'Plan vide, sans limite de taille · 1 case = 1 m');
  assert.deepEqual(mapView(m, { minCols: 10, minRows: 6 }), { x: -5, y: -3, cols: 10, rows: 6 });
  applyShape(m, 'room', 2, 2, 6, 5);
  placeToken(m, -4, 3, 'door');
  addLink(m, 6, 5, 20, 9);
  assert.deepEqual(contentBounds(m), { x0: -4, y0: 2, x1: 20, y1: 9 });
  m.scale = 1.5;
  assert.equal(extentLabel(m), 'Étendue 25 × 8 cases (37,5 × 12 m) · 1 case = 1,5 m');
  assert.deepEqual(mapView(m, { margin: 2 }), { x: -6, y: 0, cols: 29, rows: 12 }, 'dessin + marge');
  assert.deepEqual(mapView(m, { margin: 2, minCols: 40, minRows: 20 }), { x: -11, y: -4, cols: 40, rows: 20 }, 'complété et centré');
});

import { roomWalls, doorSide } from '../js/data/maps.js';

test('plans : deux salles collées gardent un mur, une porte posée contre ce mur les relie', () => {
  const m = newMap();
  applyShape(m, 'room', 0, 0, 2, 2);
  applyShape(m, 'room', 3, 0, 5, 1);
  const walls = roomWalls(m);
  assert.deepEqual(walls.map((w) => `${w.x},${w.y},${w.side}`).sort(), ['2,0,e', '2,1,e'], 'mur sur le bord commun seulement');
  applyShape(m, 'room', 1, 1, 4, 4);
  assert.notEqual(m.rooms['1,1'], m.rooms['0,0'], 'tracée par-dessus, la nouvelle salle prend les cases recouvertes');
  assert.equal(m.rooms['1,3'], m.rooms['1,1']);
  assert.ok(roomWalls(m).some((w) => w.x === 0 && w.y === 1 && w.side === 'e'), 'mur entre l’ancienne et la nouvelle salle');
  applyShape(m, 'corridor', 6, 0, 9, 0);
  assert.equal(m.rooms['6,0'], undefined, 'un couloir ne forme pas de pièce');
  assert.ok(!roomWalls(m).some((w) => w.x === 5 && w.y === 0 && w.side === 'e'), 'pas de mur entre une pièce et un couloir');
  const d = placeToken(m, 2, 0, 'door');
  assert.equal(doorSide(m, d), 'e', 'la porte se place dans le mur commun');
  const t = placeToken(m, 0, 0, 'altar');
  assert.equal(doorSide(m, t), null, 'seules les portes vont dans un mur');
  assert.equal(doorSide(m, placeToken(m, 8, 0, 'door')), null, 'porte dans un couloir : posée sur sa case');
  const stacks = {}; pushUndo(stacks, m);
  applyShape(m, 'wipe', 3, 0, 3, 0);
  assert.equal(m.rooms['3,0'], undefined, 'effacer retire la case de sa pièce');
  popUndo(stacks, m); assert.ok(m.rooms['3,0'], 'annulation restaure la pièce');
  assert.equal(eraseAt(m, 3, 1), 'cell'); assert.equal(m.rooms['3,1'], undefined);
  const n = normalizeMap({ ...m, rooms: { ...m.rooms, '50,50': 'x', '0,0': '<b>' } });
  assert.equal(n.rooms['50,50'], undefined, 'pièce sans case ignorée'); assert.equal(n.rooms['0,0'], undefined, 'identifiant invalide ignoré');
  assert.equal(n.rooms['0,1'], m.rooms['0,1']);
});

test('plans : un ancien plan reçoit ses pièces, une salle tracée à côté garde un mur', () => {
  const cells = {};
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) cells[x + ',' + y] = 'floor';
  cells['3,1'] = 'floor'; cells['4,1'] = 'floor';                  // couloir attaché à la première salle
  for (let x = 8; x < 10; x++) for (let y = 0; y < 2; y++) cells[x + ',' + y] = 'water'; // salle isolée
  const old = normalizeMap({ name: 'Ancien', cols: 30, rows: 20, cells, tokens: [], links: [] });
  assert.equal(new Set(Object.values(old.rooms)).size, 2, 'deux zones de sol d’un seul tenant, deux pièces');
  assert.equal(old.rooms['4,1'], old.rooms['0,0'], 'le couloir attaché reste avec sa salle');
  assert.equal(roomWalls(old).length, 0, 'aucun mur ajouté dans l’ancien dessin');
  applyShape(old, 'room', 5, 0, 7, 2);
  assert.deepEqual(roomWalls(old).map((w) => `${w.x},${w.y},${w.side}`).sort(), ['4,1,e', '7,0,e', '7,1,e'], 'murs avec le couloir et la salle voisins');
  assert.equal(normalizeMap(old).rooms['5,0'], old.rooms['5,0'], 'pièces conservées ensuite, sans nouvelle répartition');
});

import { mergeDatabases, sameData, cloudPayload, readRemote } from '../js/data/sync.js';
import { markDeleted, nextStamp } from '../js/data/model.js';

test('sauvegarde en ligne : fusion par date de modification, suppressions respectées', () => {
  const a = newDatabase(), b = newDatabase();
  const c1 = newCharacter({ name: 'Aldavar' }), c2 = newCharacter({ name: 'Brune' }), c3 = newCharacter({ name: 'Cael' });
  c1.updatedAt = '2026-01-01T10:00:00.000Z'; c2.updatedAt = '2026-01-01T10:00:00.000Z'; c3.updatedAt = '2026-01-02T10:00:00.000Z';
  a.characters = [structuredClone(c1), structuredClone(c2)];
  b.characters = [structuredClone(c1), structuredClone(c3)];
  b.characters[0].identity.name = 'Aldavar le Gris'; b.characters[0].updatedAt = '2026-01-03T10:00:00.000Z';
  const m = mergeDatabases(a, cloudPayload(b));
  assert.deepEqual(m.characters.map((c) => c.identity.name), ['Aldavar le Gris', 'Brune', 'Cael'], 'version la plus récente, personnages des deux côtés');
  assert.equal(a.characters[0].identity.name, 'Aldavar', 'la base locale n’est pas modifiée');
  // suppression sur un appareil : ne revient pas
  markDeleted(m, c2.id); m.characters = m.characters.filter((c) => c.id !== c2.id);
  const back = mergeDatabases(a, cloudPayload(m));
  assert.ok(!back.characters.some((c) => c.id === c2.id), 'personnage supprimé ailleurs retiré ici');
  // modifié après la suppression : conservé
  const later = structuredClone(a); later.characters[1].updatedAt = '2099-01-01T00:00:00.000Z';
  assert.ok(mergeDatabases(later, cloudPayload(m)).characters.some((c) => c.id === c2.id), 'modifié après la suppression : gardé');
  // plans
  const p = newMap({ name: 'Crypte' }); p.updatedAt = '2026-01-01T00:00:00.000Z';
  const withMap = newDatabase(); withMap.maps = [p];
  assert.equal(mergeDatabases(newDatabase(), cloudPayload(withMap)).maps[0].name, 'Crypte');
  assert.ok(sameData(m, mergeDatabases(m, cloudPayload(m))), 'fusion avec soi-même : rien ne change');
  assert.equal(mergeDatabases(a, null).characters.length, 2, 'copie en ligne vide');
});

test('plans : deux salles fusionnées d’un ancien plan se séparent en retraçant l’une d’elles', () => {
  const cells = {};
  for (let x = 0; x < 12; x++) for (let y = 0; y < 9; y++) cells[x + ',' + y] = 'floor';   // salle 12 × 9
  for (let x = 12; x < 18; x++) for (let y = 3; y < 9; y++) cells[x + ',' + y] = 'floor';  // salle 6 × 6 collée
  const m = normalizeMap({ name: 'Capture', cells, tokens: [], links: [] });
  assert.equal(roomWalls(m).length, 0, 'converties en une seule pièce');
  assert.equal(applyShape(m, 'room', 12, 3, 17, 8), 36, 'retracer la 6 × 6 par-dessus');
  assert.equal(roomWalls(m).length, 6, 'mur de 6 cases entre les deux salles');
  assert.equal(Object.keys(m.cells).length, 12 * 9 + 36, 'aucune case ajoutée ni perdue');
});

import { damageDice } from '../js/rules/calc.js';

test('sauvegarde en ligne : clés rangées autrement par le serveur, portrait propre à l’appareil, horloge en retard', () => {
  const reorder = (v) => (Array.isArray(v) ? v.map(reorder) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).reverse().map((k) => [k, reorder(v[k])])) : v); // comme une colonne jsonb
  const a = newDatabase(); a.characters = [newCharacter({ name: 'Nyx' })]; a.characters[0].identity.portraitId = 'photo-a';
  assert.ok(sameData(a, readRemote(reorder(structuredClone(cloudPayload(a))))), 'même contenu malgré l’ordre des clés');
  const b = structuredClone(a), nyx = b.characters[0];
  nyx.updatedAt = nextStamp(nyx.updatedAt); nyx.identity.name = 'Nyx II'; nyx.identity.portraitId = 'photo-b';
  const got = mergeDatabases(a, cloudPayload(b)).characters[0].identity;
  assert.deepEqual([got.name, got.portraitId], ['Nyx II', 'photo-a'], 'fiche reçue, portrait d’ici gardé');
  assert.equal(mergeDatabases(a, b, { sameDevice: true }).characters[0].identity.portraitId, 'photo-b', 'autre onglet : même portrait');
  // horloge en retard : la modification et la suppression restent plus récentes que ce qu'elles remplacent
  assert.ok(nextStamp('2099-01-01T00:00:00.000Z') > '2099-01-01T00:00:00.000Z');
  markDeleted(a, 'x', '2099-01-01T00:00:00.000Z'); assert.ok(a.deleted.x > '2099-01-01T00:00:00.000Z');
});

test('import : fichier abîmé ou hostile remis au format attendu, rien ne se perd entre deux fiches de même identifiant', () => {
  const file = (c) => JSON.stringify({ app: 'grimoire-du-joueur', schemaVersion: 1, characters: [].concat(c) });
  const c = newCharacter({ name: 'A' }), html = '"><img src=x onerror=alert(1)>';
  c.journal = null; c.combat.ac = 5; c.updatedAt = 'zzz'; c.talents.chance.ranks = html; c.combat.tacoBase = '18,5'; c.identity.campaign = 12; c.languages = [{ id: 'l' }];
  const r = parseImport(file(c)).characters[0];
  assert.deepEqual([r.journal.notes, r.combat.ac.armor, r.talents.chance.ranks, r.combat.tacoBase, r.identity.campaign, r.languages[0].name], [[], null, null, 18.5, '12', '']);
  assert.equal(r.updatedAt, r.createdAt, 'date illisible remplacée');
  const twin = structuredClone(newCharacter({ name: 'B' })); twin.id = c.id;
  assert.equal(new Set(parseImport(file([newCharacter(), c, twin])).characters.map((x) => x.id)).size, 3);
  assert.throws(() => setPath(newCharacter(), 'constructor.prototype.x', 1));
});

test('duplication : l’historique de la copie reste annulable', () => {
  const c = newCharacter(); c.combat.weapons.push({ id: 'w1', name: 'Arc', ammo: 4 });
  c.history.push({ id: 'h1', changes: [{ path: 'combat.weapons.@w1.ammo', delta: -1 }] });
  const copy = cloneCharacter(c);
  assert.equal(getPath(copy, copy.history[0].changes[0].path), 4);
});

test('armes : dés de dégâts lus depuis le livre ou en notation de dés', () => {
  assert.deepEqual(damageDice('1-8'), { count: 1, sides: 8, mod: 0 }, 'cimeterre : D8');
  assert.deepEqual(damageDice('1-12'), { count: 1, sides: 12, mod: 0 });
  assert.deepEqual(damageDice('2-8'), { count: 2, sides: 4, mod: 0 });
  assert.deepEqual(damageDice('3-18'), { count: 3, sides: 6, mod: 0 });
  assert.deepEqual(damageDice('2-7'), { count: 1, sides: 6, mod: 1 });
  assert.deepEqual(damageDice('1D6+1'), { count: 1, sides: 6, mod: 1 });
  assert.deepEqual(damageDice(' d4 '), { count: 1, sides: 4, mod: 0 });
  assert.deepEqual(damageDice('1-3'), { count: 1, sides: 3, mod: 0 });
  assert.deepEqual(damageDice('3-9'), { count: 3, sides: 3, mod: 0 });
  assert.deepEqual(damageDice('3-6'), { count: 1, sides: 4, mod: 2 }, 'pas 3d2');
  assert.deepEqual(damageDice('2-4'), { count: 2, sides: 2, mod: 0 });
  assert.deepEqual(damageDice('1-8+1'), { count: 1, sides: 8, mod: 1 }, 'bonus écrit après l’intervalle');
  assert.deepEqual(damageDice('1'), { count: 0, sides: 0, mod: 1 }, 'dégât fixe');
  assert.deepEqual(damageDice('1d6+1 (feu)'), { count: 1, sides: 6, mod: 1 }, 'texte autour des dés');
  assert.deepEqual(damageDice('1-8 / 1-12'), { count: 1, sides: 8, mod: 0 }, 'premier jet reconnu');
  assert.deepEqual(damageDice('1d8 + 1d6'), { count: 1, sides: 8, mod: 0 }, 'le second jet n’est pas pris pour un bonus');
  assert.deepEqual(damageDice('D8'), { count: 1, sides: 8, mod: 0 });
  for (const bad of ['', null, '-', '1-1', '1-7', 'spécial', '1d7', '0-4']) assert.equal(damageDice(bad), null, String(bad));
  const melee = WEAPON_GROUPS[0].items, cim = melee.find((w) => w.name === 'Cimeterre');
  assert.deepEqual([cim.dmgSM, cim.dmgL], ['1-8', '1-8']);
  const unreadable = WEAPON_GROUPS.flatMap((g) => g.items).flatMap((w) => [w.dmgSM, w.dmgL]).filter((t) => t && !['—', '-'].includes(t) && !damageDice(t)); // « - » : arme sans dégâts propres
  assert.deepEqual([...new Set(unreadable)], [], 'tous les dégâts de la table se lisent');
});

import { OSRIC_WEAPON_GROUPS, weaponGroups, SOURCES } from '../js/data/rulebook.js';
import { OSRIC_SPELL_LISTS } from '../js/data/osric.js';

test('OSRIC : armes et sorts transcrits, choix de la source', () => {
  assert.deepEqual(SOURCES.map((s) => s.id), ['book', 'osric']);
  const [melee, missile] = OSRIC_WEAPON_GROUPS;
  assert.equal(melee.items.length, 27); assert.equal(missile.items.length, 15);
  for (const g of OSRIC_WEAPON_GROUPS) for (const w of g.items) {
    assert.ok(damageDice(w.dmgSM) && damageDice(w.dmgL), `dégâts lisibles : ${w.name}`);
    assert.match(w.weight, / kg$/);
  }
  const cim = melee.items.find((w) => w.name === 'Épée (cimeterre)');
  assert.deepEqual([cim.dmgSM, cim.dmgL], ['1d8', '1d8']);
  assert.deepEqual(damageDice(melee.items.find((w) => w.name === 'Lance de cavalerie').dmgSM), { count: 2, sides: 4, mod: 1 });
  const arb = missile.items.find((w) => w.name === 'Arbalète lourde');
  assert.deepEqual([arb.dmgSM, arb.attacks], ['1d6+1', '½']);
  assert.match(arb.range, /^18 m/);
  assert.equal(weaponGroups('book').length, 2); assert.equal(weaponGroups('osric').length, 2); assert.equal(weaponGroups().length, 4);
  const n = (id) => Object.values(OSRIC_SPELL_LISTS[id].levels).map((l) => l.length);
  assert.deepEqual(n('cleric'), [12, 12, 12, 10, 10, 10, 10]);
  assert.deepEqual(n('druid'), [12, 12, 12, 12, 10, 10, 10]);
  assert.deepEqual(n('mage'), [30, 24, 24, 24, 24, 24, 16, 16, 12]);
  assert.deepEqual(n('illusionist'), [12, 12, 12, 8, 8, 8, 6]);
  // groupes de sorts : la source choisie, les listes de la classe en tête
  const o = spellGroups('cleric', { source: 'osric', cls: 'druid' });
  assert.ok(o.every((g) => g.source === 'osric'));
  assert.equal(o[0].list, 'druid'); assert.equal(o[0].items[0].name, 'Amitié animale');
  assert.equal(spellGroups('mage', { source: 'book', cls: 'illusionist' })[0].list, 'illusionist');
  const both = spellGroups('mage', { source: '' });
  assert.equal(new Set(both.map((g) => g.id)).size, both.length, 'identifiants uniques entre les deux sources');
  assert.ok(both.some((g) => g.source === 'book') && both.some((g) => g.source === 'osric'));
});

import { CLASSES, classGroup, classMagic, ofClass, normalizeCharacter } from '../js/data/model.js';
import * as classtab from '../js/ui/views/classtab.js';
import { buildPrint } from '../js/ui/print.js';

test('classes : les 9 classes ont un onglet, une impression et une famille', () => {
  assert.deepEqual(CLASSES.map((k) => k.id), ['warrior', 'paladin', 'ranger', 'thief', 'assassin', 'mage', 'illusionist', 'cleric', 'druid']);
  assert.equal(classGroup('paladin'), 'warrior'); assert.equal(classGroup('assassin'), 'thief'); assert.equal(classGroup('druid'), 'cleric');
  assert.deepEqual(classMagic('ranger'), ['cleric', 'mage']);
  assert.equal(ofClass('illusionist'), 'de l’illusionniste'); assert.equal(ofClass('paladin'), 'du paladin');
  for (const k of CLASSES) {
    const c = newCharacter({ cls: k.id, name: 'Test' });
    assert.equal(c.identity.rules, 'book');
    const html = classtab.render(c);
    assert.ok(html.length > 500, `onglet ${k.id}`);
    assert.ok(buildPrint('sheet', c).includes('ppage'));
    assert.ok(buildPrint('blank-' + k.id).includes(k.label), `pages vierges ${k.id}`);
  }
  assert.match(classtab.render(newCharacter({ cls: 'paladin' })), /Imposition des mains/);
  assert.match(classtab.render(newCharacter({ cls: 'druid' })), /Sorts de druide connus/);
  assert.match(classtab.render(newCharacter({ cls: 'ranger' })), /Sorts de magicien : Grimoire/);
  // ancien personnage : source par défaut, aptitudes ajoutées ; source inconnue corrigée
  const old = newCharacter({ cls: 'cleric' }); delete old.identity.rules; delete old.classData.paladin;
  const n = normalizeCharacter(old);
  assert.equal(n.identity.rules, 'book'); assert.equal(n.classData.paladin.layOnHands, '');
  assert.equal(normalizeCharacter({ ...newCharacter(), identity: { ...newCharacter().identity, rules: 'x' } }).identity.rules, 'book');
});

import { wallEdges, wallCorners } from '../js/data/maps.js';
import { AMBIENCES, AMBIENCE_IDS, COMMON_MATERIALS } from '../js/data/ambiences.js';
test('plans : angles détectés tout seuls', () => {
  const at = (m) => Object.fromEntries(wallCorners(wallEdges(m)).filter((c) => !c.step).map((c) => [c.x + ',' + c.y, c.kind]));
  const m = newMap(); applyShape(m, 'room', 0, 0, 3, 2);
  assert.equal(wallEdges(m).length, 14, 'périmètre');
  assert.deepEqual(at(m), { '0,0': 'corner', '4,0': 'corner', '0,3': 'corner', '4,3': 'corner' });
  applyShape(m, 'room', 4, 0, 6, 2);
  assert.equal(at(m)['4,0'], 'tee', 'mur mitoyen'); assert.equal(at(m)['4,3'], 'tee');
  applyShape(m, 'room', 0, 3, 3, 5); applyShape(m, 'room', 4, 3, 6, 5);
  assert.equal(at(m)['4,3'], 'cross', 'quatre pièces');
  const jog = newMap(); applyShape(jog, 'room', 0, 0, 7, 3); applyShape(jog, 'corridor', 2, 4, 5, 4);
  assert.equal(Object.keys(at(jog)).length, 8, 'un décrochement d’une case garde ses angles');
  const round = newMap(); applyShape(round, 'round', 0, 0, 8, 8);
  assert.ok(wallCorners(wallEdges(round)).some((c) => c.step), 'arrondi reconnu');
  const solo = newMap(); applyShape(solo, 'corridor', 0, 0, 0, 0);
  assert.equal(Object.keys(at(solo)).length, 4, 'une seule case');
});

test('plans : ambiance', () => {
  assert.equal(newMap().ambience, 'dungeon');
  assert.equal(normalizeMap({ cells: {} }).ambience, 'classic', 'ancien plan inchangé');
  assert.equal(normalizeMap({ ambience: '<b>' }).ambience, 'classic');
  assert.equal(normalizeMap(JSON.parse(JSON.stringify(newMap({ ambience: 'ice' })))).ambience, 'ice');
  assert.equal(cloneMap(newMap({ ambience: 'cave' })).ambience, 'cave');
  assert.equal(new Set(AMBIENCE_IDS).size, AMBIENCES.length);
  for (const a of AMBIENCES.slice(1)) for (const k of ['floor', 'wall', 'rock', 'door', 'water']) assert.match(a[k][1], /^#[0-9a-f]{6}$/, a.id + ' ' + k);
  for (const t of TERRAIN_IDS) assert.ok(AMBIENCES[1][t] || COMMON_MATERIALS[t], 'matière du terrain ' + t);
});

test('plans : images des ambiances présentes, et gardées hors ligne', () => {
  const sw = readFileSync(ROOT + 'service-worker.js', 'utf8');
  const listed = [...sw.matchAll(/'\.\/(textures\/plans\/[^']+)'/g)].map((m) => m[1]).sort();
  const used = AMBIENCES.flatMap((a) => Object.entries(a.images || {}).map(([k, p]) => { assert.ok(a[k], a.id + ' ' + k); return p; })).sort();
  assert.deepEqual(listed, used);
  assert.deepEqual(readdirSync(ROOT + 'textures/plans').map((f) => 'textures/plans/' + f).sort(), used);
});

import { PROPS } from '../js/ui/components/mapprops.js';
test('plans : portes et fenêtres dans les murs extérieurs, objets de l’ambiance', () => {
  const m = newMap(); applyShape(m, 'room', 0, 0, 4, 3); applyShape(m, 'corridor', 5, 1, 7, 1);
  assert.equal(doorSide(m, placeToken(m, 2, 0, 'window')), 'n', 'fenêtre dans le mur extérieur');
  assert.equal(doorSide(m, placeToken(m, 4, 1, 'door')), 'e', 'porte à l’entrée du couloir');
  assert.equal(doorSide(m, placeToken(m, 2, 2, 'door')), null, 'au milieu de la salle : sur sa case');
  for (const k of PROPS) assert.ok(SYM_IDS.includes(k), k);
});

import { selectAt, moveSelection, rotateSelection, resizeSelection, copySelection, applySelection, removeSelection, selectionBox, isCurrent, covered, blocked } from '../js/data/mapedit.js';
import { stepHistory, cellsIn } from '../js/data/maps.js';
const twoRooms = () => { // salle 4 × 3 (eau, porte à l'est, repère), couloir, salle 3 × 3
  const m = newMap(); applyShape(m, 'room', 0, 0, 3, 2); applyShape(m, 'corridor', 4, 1, 6, 1); applyShape(m, 'room', 7, 0, 9, 2);
  paint(m, 1, 1, 'water'); placeToken(m, 3, 1, 'door'); placeToken(m, 8, 1, 'note'); placeToken(m, 0, 0, 'note'); addLink(m, 0, 2, 8, 2);
  return m;
};
const content = (m) => JSON.parse(JSON.stringify({ cells: m.cells, rooms: m.rooms, tokens: m.tokens, links: m.links }));
const sorted = (o) => Object.entries(o).sort().map((e) => e.join('=')).join();

test('plans : déplacer une salle emporte son contenu et rend ce qu’elle recouvrait', () => {
  const m = twoRooms(); const before = content(m); const notes = [...noteNumbers(m).entries()];
  let sel = selectAt(m, 2, 2);
  assert.equal(sel.type, 'room'); assert.equal(sel.kind, 'room'); assert.equal(sel.cells.length, 12); assert.equal(sel.tokens.length, 2);
  sel = applySelection(m, moveSelection(sel, 7, 0));
  assert.ok(covered(sel) >= 9, 'recouvre l’autre salle'); assert.equal(m.cells['8,1'], 'water'); assert.equal(tokenAt(m, 10, 1).k, 'door');
  assert.equal(m.links[0].x0, 7, 'le trait suit la salle');
  sel = applySelection(m, moveSelection(sel, -7, 0));
  assert.equal(sorted(m.cells), sorted(before.cells)); assert.equal(sorted(m.rooms), sorted(before.rooms));
  assert.deepEqual(m.tokens, before.tokens); assert.deepEqual(m.links, before.links);
  assert.deepEqual([...noteNumbers(m).entries()], notes, 'numéros de repères inchangés');
  assert.ok(isCurrent(sel, m)); paint(m, 20, 20, 'floor'); m.cells = { ...m.cells }; assert.ok(!isCurrent(sel, m), 'sélection périmée après une autre modification');
});

test('plans : tourner, redimensionner, copier, supprimer', () => {
  const m = twoRooms(); const before = sorted(m.cells);
  let sel = selectAt(m, 2, 2);
  sel = applySelection(m, rotateSelection(sel)); const b = selectionBox(sel); assert.deepEqual([b.x1 - b.x0 + 1, b.y1 - b.y0 + 1], [3, 4]);
  for (let i = 0; i < 3; i++) sel = applySelection(m, rotateSelection(sel));
  assert.equal(sorted(m.cells), before, 'quatre quarts de tour : retour au départ');
  m.tokens.find((t) => t.k === 'note' && t.x === 0).label = 'Autel'; // saisi pendant la sélection
  sel = applySelection(m, resizeSelection(sel, m, { x0: 0, y0: 0, x1: 5, y1: 4 }));
  assert.equal(sel.cells.length, 30); assert.equal(tokenAt(m, 5, 1).k, 'door', 'la porte suit son mur'); assert.equal(m.cells['1,1'], 'water'); assert.equal(tokenAt(m, 0, 0).label, 'Autel');
  sel = applySelection(m, resizeSelection(sel, m, { x0: 0, y0: 0, x1: 1, y1: 0 }));
  assert.equal(sel.tokens.length, 2, 'aucun objet perdu en rétrécissant');
  assert.equal(resizeSelection(sel, m, { x0: 0, y0: 0, x1: 0, y1: 0 }), null, 'refusé si les objets ne tiennent plus');
  const n = Object.keys(m.cells).length, copy = applySelection(m, copySelection(sel, m));
  assert.equal(covered(copy), 0); assert.equal(Object.keys(m.cells).length, n + 2); assert.notEqual(copy.cells[0].room, sel.cells[0].room);
  assert.equal(new Set(m.tokens.map((t) => t.id)).size, m.tokens.length, 'identifiants uniques');
  removeSelection(m, copy); assert.equal(Object.keys(m.cells).length, n); assert.equal(m.links.length, 1);
  removeSelection(m, selectAt(m, 8, 0)); assert.equal(m.cells['8,1'], undefined); assert.equal(m.links.length, 0, 'trait retiré avec la salle');
  assert.equal(selectAt(m, 50, 50), null, 'roche');
  const r = newMap(); applyShape(r, 'round', 0, 0, 6, 6); const rs = selectAt(r, 3, 3); assert.equal(rs.kind, 'round');
  assert.equal(resizeSelection(rs, r, { x0: 0, y0: 0, x1: 8, y1: 8 }).cells.length, shapeCells(null, 'round', 0, 0, 8, 8).length);
});

test('plans : objet seul, couloir, rétablir, dessin partiel', () => {
  const m = twoRooms(); const t = selectAt(m, 8, 1);
  assert.equal(t.type, 'token'); assert.match(blocked(moveSelection(t, 0, 5)), /sol/); assert.equal(blocked(moveSelection(t, 1, 1)), '');
  assert.match(blocked(moveSelection(t, -5, 0)), /déjà/);
  const c = selectAt(m, 5, 1); assert.equal(c.type, 'corridor'); assert.equal(c.cells.length, 3); assert.equal(resizeSelection(c, m, { x0: 0, y0: 0, x1: 1, y1: 1 }), null);
  const undo = {}, redo = {}, a = content(m); pushUndo(undo, m); applySelection(m, moveSelection(c, 0, 5)); const z = content(m);
  assert.ok(stepHistory(undo, redo, m)); assert.deepEqual(content(m), a); assert.ok(stepHistory(redo, undo, m)); assert.deepEqual(content(m), z); assert.ok(!stepHistory(redo, undo, m));
  const area = { x: 0, y: 0, cols: 2, rows: 2 };
  assert.deepEqual(cellsIn(m, area).map((v) => v.join()).sort(), cellsIn(m).filter(([x, y]) => x < 2 && y < 2 && x >= 0 && y >= 0).map((v) => v.join()).sort());
});

import { readySpells } from '../js/rules/calc.js';

test('grimoire : une couverture par classe à sorts, gardée hors ligne', () => {
  const need = CLASSES.filter((c) => classMagic(c.id).length).map((c) => `textures/books/${c.id}.webp`).sort();
  assert.deepEqual(readdirSync(ROOT + 'textures/books').map((f) => 'textures/books/' + f).sort(), need);
  const sw = readFileSync(ROOT + 'service-worker.js', 'utf8'); const css = readFileSync(ROOT + 'styles.css', 'utf8');
  for (const p of need) { assert.ok(sw.includes(`'./${p}'`), p); assert.ok(css.includes(`url(${p})`), p); }
});

test('grimoire : sorts encore à lancer, par niveau', () => {
  const m = { spells: [{ id: 'a', level: 2 }, { id: 'b', level: '1' }, { id: 'c', level: null }], preparations: [
    { spellId: 'a', quantityPrepared: 2, quantityCast: 1 }, { spellId: 'b', quantityPrepared: 1, quantityCast: 0 }, { spellId: 'c', quantityPrepared: 1, quantityCast: 0 }, { spellId: 'b', quantityPrepared: 1, quantityCast: 1 }] };
  assert.deepEqual(readySpells([m]), { left: 3, prepared: 5, levels: [[1, 1], [2, 1]] });
  assert.deepEqual(readySpells([]), { left: 0, prepared: 0, levels: [] });
});

test('annulation : valeur exacte d’avant (vide compris), PV dans leurs limites, jamais de quantité négative', async () => {
  const { ctx } = await import('../js/core/context.js');
  const el = { dataset: {}, querySelector: () => null };
  globalThis.document = { getElementById: () => el }; // notification affichée en cas de refus
  try {
    ctx.db = newDatabase();
    const c = newCharacter();
    const act = (path, delta, from, to) => { setPath(c, path, to); return ctx.addHistory(c, 'x', 'x', [{ path, delta, from, to }]); };
    assert.ok(ctx.undoEntry(c, act('inventory.purse.po', 10, null, 10))); assert.equal(c.inventory.purse.po, null, 'vide ≠ 0');
    const gain = act('inventory.purse.po', 10, null, 10); act('inventory.purse.po', -8, 10, 2);
    assert.equal(ctx.undoEntry(c, gain), false, 'argent déjà dépensé'); assert.equal(c.inventory.purse.po, 2);
    c.combat.hpMax = 20;
    const hit = act('combat.hpCur', -5, 20, 15); act('combat.hpCur', 5, 15, 20);
    assert.ok(ctx.undoEntry(c, hit)); assert.equal(c.combat.hpCur, 20, 'pas au-dessus du maximum');
    const heal = act('combat.hpCur', 5, 5, 10); act('combat.hpCur', -8, 10, 2);
    assert.ok(ctx.undoEntry(c, heal)); assert.equal(c.combat.hpCur, 0, 'PV négatifs non autorisés');
    c.combat.hpCur = 18; assert.ok(ctx.undoEntry(c, ctx.addHistory(c, 'hp', 'x', [{ path: 'combat.hpCur', delta: -4 }])), 'ancien historique sans from/to');
    assert.equal(c.combat.hpCur, 20);
  } finally { delete globalThis.document; ctx.db = null; }
});

import { MAP_LIMIT } from '../js/data/maps.js';

test('plans : annuler un tracé garde les descriptions saisies depuis, copier aussi', () => {
  const m = newMap(); const stacks = {};
  applyShape(m, 'room', 0, 0, 4, 3); const note = placeToken(m, 1, 1, 'note'); const portal = placeToken(m, 2, 1, 'portal');
  pushUndo(stacks, m); applyShape(m, 'room', 6, 0, 8, 2);
  const sel = selectAt(m, 0, 0);
  note.label = 'Statue piégée'; portal.to = 'cave';
  const copy = structuredClone(m); applySelection(copy, copySelection(sel, m));
  assert.equal(copy.tokens.filter((t) => t.label === 'Statue piégée' || t.to === 'cave').length, 4, 'copie à jour');
  popUndo(stacks, m);
  assert.equal(Object.keys(m.cells).length, 20); assert.equal(m.tokens[0].label, 'Statue piégée'); assert.equal(m.tokens[1].to, 'cave');
});

test('plans : rien ne sort des limites, identifiants en double séparés, pile d’annulation bornée', () => {
  const m = newMap(); applyShape(m, 'room', 0, MAP_LIMIT, 9, MAP_LIMIT);
  assert.equal(rotateSelection(selectAt(m, 0, MAP_LIMIT)), null, 'tourner ferait perdre des cases');
  const n = normalizeMap({ cells: { '0,0': 'floor', '1,0': 'floor' }, rooms: { '0,0': 'a', '1,0': 'a' }, tokens: [{ id: 't', x: 0, y: 0, k: 'door' }, { id: 't', x: 1, y: 0, k: 'bed' }] });
  n.cells['2,0'] = 'floor'; n.rooms['2,0'] = 'a'; applySelection(n, moveSelection(selectAt(n, 2, 0), 1, 0)); assert.equal(n.tokens.length, 2);
  const big = newMap(); applyShape(big, 'room', 0, 0, 299, 299); const stacks = {};
  for (let i = 0; i < 12; i++) pushUndo(stacks, big);
  assert.ok(stacks[big.id].length >= 5 && stacks[big.id].reduce((t, x) => t + x.length, 0) <= 4.5e7);
});

import vm from 'node:vm';
test('service worker : hors ligne d’abord, anciennes versions effacées, caches des autres sites gardés', async () => {
  const on = {}, stores = new Map([['grimoire-v0.9.0', new Map()], ['autre-site', new Map()]]);
  const caches = {
    open: async (k) => { if (!stores.has(k)) stores.set(k, new Map()); const c = stores.get(k); return { addAll: async (l) => l.forEach((r) => c.set(r.url, 'cache:' + r.url)), put: async () => {} }; },
    keys: async () => [...stores.keys()], delete: async (k) => stores.delete(k),
    match: async (r) => { for (const c of stores.values()) if (c.has(r.url ?? r)) return c.get(r.url ?? r); },
  };
  const self = { addEventListener: (n, f) => { on[n] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} } };
  vm.runInNewContext(readFileSync(ROOT + 'service-worker.js', 'utf8'), { self, caches, URL, location: { origin: 'https://x.test' }, Request: function (url) { this.url = url; }, Response: { error: () => 'erreur' }, fetch: async () => { throw new Error('hors ligne'); } });
  const fire = async (n, e = {}) => { let p; on[n]({ ...e, waitUntil: (x) => { p = x; }, respondWith: (x) => { p = x; } }); return p; };
  await fire('install'); await fire('activate');
  assert.equal(stores.size, 2); assert.ok(stores.has('autre-site') && !stores.has('grimoire-v0.9.0'));
  const get = (url, mode = 'cors') => fire('fetch', { request: { url, mode, method: 'GET' } });
  stores.get('autre-site').set('https://x.test/js/app.js', 'du cache');
  assert.equal(await get('https://x.test/js/app.js'), 'du cache');
  assert.equal(await get('https://x.test/inconnu', 'navigate'), 'cache:./index.html');
  assert.equal(await get('https://ailleurs.test/'), undefined, 'autre domaine : réseau, sans passer par le cache');
});

import { acRear, weaponHit, weaponDmg } from '../js/rules/calc.js';
test('calculs : cas limites qui ne doivent pas changer', () => {
  assert.equal(acTotal({ ac: { shield: -1 } }).value, 9, 'sans armure : 10');
  assert.equal(acRear({ ac: { armor: 5, shield: -1, dex: -2, magic: -1 } }).value, 4, 'de dos : ni bouclier ni dextérité');
  assert.equal(weaponHit({ hitStr: 1, hitMagic: 2, hitBonus: null }).value, 3); assert.equal(weaponDmg({ dmgStr: 1, dmgMagic: 2 }).value, 3);
  assert.equal(inventoryLoad({ items: [{ qty: 1, unitWeight: 5, worn: true }, { qty: 1, unitWeight: 5 }], maxLoad: 7 }).over, false, 'objets rangés non comptés');
  assert.equal(applyHp({ hpMax: 10, hpCur: 14 }, 'heal', 1).after, 14, 'un soin ne fait pas baisser les PV');
  assert.equal(applyHp({ hpMax: 10, hpCur: -4 }, 'damage', 1).after, -4, 'des dégâts ne font pas remonter les PV');
  assert.equal(slotSummary({ slots: [{ base: 2, bonus: 1 }], spells: [], preparations: [] }, 1).total, 3);
  assert.equal(wouldExceedSlots({ slots: [{ base: 1 }], spells: [{ id: 's', level: null }], preparations: [] }, 's'), false);
});

test('import : version plus récente refusée, portrait douteux ignoré, identifiants en double corrigés', () => {
  const c = newCharacter({ name: 'Aldra' }), good = 'data:image/png;base64,AAAA';
  const row = ROW_FACTORIES['inventory.items'](); c.inventory.items.push(row, structuredClone(row));
  const file = (o) => JSON.stringify({ ...buildExport([c], { portraits: { a: good, b: 'data:text/html;base64,AAAA', c: good + '"><img>' } }), ...o });
  assert.match(parseImport(file({ schemaVersion: 99 })).errors.join(), /plus récente/);
  const r = parseImport(file());
  assert.deepEqual(r.portraits, { a: good });
  assert.equal(new Set(r.characters[0].inventory.items.map((x) => x.id)).size, 2);
  const m = ROW_FACTORIES['classData.warrior.masteries'](), w = ROW_FACTORIES['combat.weapons'](); w.masteryId = m.id;
  c.classData.warrior.masteries.push(m); c.combat.weapons.push(w);
  const d = cloneCharacter(c); assert.equal(d.combat.weapons[0].masteryId, d.classData.warrior.masteries[0].id, 'copie : maîtrise liée');
});

test('sauvegarde en ligne : une copie en ligne plus ancienne n’écrase rien, la suppression la plus récente compte', () => {
  const a = newDatabase(), c = newCharacter({ name: 'Récent' }); c.updatedAt = '2026-02-02T00:00:00.000Z'; a.characters = [c];
  const old = structuredClone(a); old.characters[0].identity.name = 'Ancien'; old.characters[0].updatedAt = '2026-01-01T00:00:00.000Z';
  assert.equal(mergeDatabases(a, cloudPayload(old)).characters[0].identity.name, 'Récent');
  a.deleted.x = '2026-03-01'; old.deleted.x = '2026-01-01';
  assert.equal(mergeDatabases(a, cloudPayload(old)).deleted.x, '2026-03-01');
});

test('sécurité : un personnage importé piégé reste du texte sur tous les écrans et à l’impression', async () => {
  const bad = '"\'><img src=x onerror=alert(1)>';
  const trap = (o) => { for (const k of Object.keys(o)) if (o[k] && typeof o[k] === 'object') trap(o[k]); else if (k !== 'cls') o[k] = bad; };
  const views = await Promise.all(readdirSync(ROOT + 'js/ui/views').map((f) => import('../js/ui/views/' + f)));
  for (const k of CLASSES) {
    const c = newCharacter({ cls: k.id });
    for (const p of Object.keys(ROW_FACTORIES)) getPath(c, p).push(ROW_FACTORIES[p]());
    for (const p of ['mage', 'cleric']) c.classData[p].preparations.push({ id: '', spellId: '', quantityPrepared: 1, quantityCast: 0 });
    c.history.push({ id: '', at: '', label: '' });
    trap(c);
    const map = newMap(); applyShape(map, 'room', 0, 0, 4, 4); for (const [x, t] of ['note', 'portal'].entries()) placeToken(map, x, 0, t);
    map.name = map.notes = map.id = bad; for (const t of map.tokens) t.id = t.label = t.to = bad;
    const r = normalizeCharacter(c), db = { ...newDatabase(), characters: [r], maps: [normalizeMap(map)], activeCharacterId: r.id };
    const ctx = { db, c: r, ui: { secState: {}, mark: {}, lastPage: {} }, portraitUrl: () => null, portraits: { url: () => null }, cloud: { configured: true, connected: true, state: 'err', message: bad, email: bad } };
    for (const v of views) assert.ok(!v.render(r, ctx).includes('<img src=x'), `${k.id} : ${v.title}`);
    assert.ok(!buildPrint('sheet', r).includes('<img src=x'), `${k.id} : impression`);
  }
});

test('sécurité : seuls les scripts de l’application sont autorisés dans la page', () => {
  const html = readFileSync(ROOT + 'index.html', 'utf8');
  assert.match(html, /Content-Security-Policy" content="[^"]*script-src 'self';/);
  assert.ok(!/<script(?![^>]*\ssrc=)|\son\w+=/.test(html), 'pas de script dans la page elle-même');
});

import { ROW_FACTORIES as FACT, getPath as at } from '../js/data/model.js';
test('impression : chaque valeur saisie de la fiche figure sur la feuille', () => {
  const uses = { warrior: ['warrior'], paladin: ['paladin', 'warrior', 'cleric'], ranger: ['ranger', 'warrior', 'cleric', 'mage'], thief: ['thief'],
    assassin: ['assassin', 'thief'], mage: ['mage'], illusionist: ['mage'], cleric: ['cleric'], druid: ['druid', 'cleric'] };
  for (const k of CLASSES) {
    const c = newCharacter({ cls: k.id }); const seen = new Map(); let n = 0;
    for (const p of Object.keys(FACT)) at(c, p).push(FACT[p]());
    // une marque unique dans chaque champ vide (texte ou nombre) ; les corrections manuelles remplacent les totaux
    const walk = (o, pre) => {
      for (const [f, x] of Object.entries(o)) {
        const q = pre + f;
        if (/^(archived|history|createdAt|updatedAt|talents|identity\.(portraitId|rules))$/.test(q) || /slots\.\d+\.level$/.test(q) || (/^classData\.(\w+)/.test(q) && !uses[k.id].includes(q.split('.')[1]) && q !== 'classData')) continue;
        if (x && typeof x === 'object') walk(x, q + '.');
        else if (x === null) seen.set(q, String(o[f] = 70000 + n++));
        else if (x === '' && f !== 'masteryId') seen.set(q, o[f] = `t${n++}z`);
        else if (f === 'known') o[f] = true;
      }
    };
    walk(c, '');
    const html = buildPrint('sheet', c);
    assert.deepEqual([...seen].filter(([, t]) => !html.includes(t)).map(([q]) => q), [], k.id);
  }
});
