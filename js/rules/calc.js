// Calculs purs. Aucune table officielle n'est codée : seules des additions transparentes
// à partir des valeurs saisies. Chaque calcul renvoie aussi le détail de l'opération.

export const isEmpty = (v) => v === null || v === undefined || v === '';

// Conversion d'une saisie : '' -> null (vide), sinon nombre. Retourne undefined si invalide.
export function parseNum(raw, { min = -Infinity, int = true } = {}) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().replace(',', '.');
  if (s === '') return null;
  if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return undefined;
  let x = Number(s);
  if (int) x = Math.trunc(x);
  if (!Number.isFinite(x) || x < min) return undefined;
  return x;
}

const num = (v) => (isEmpty(v) ? 0 : Number(v));
const fmtSigned = (v) => (v < 0 ? `− ${Math.abs(v)}` : `+ ${v}`);
export const fmt = (v) => (isEmpty(v) ? '—' : String(v));
export const fmtWeight = (v) => (isEmpty(v) ? '—' : String(Math.round(v * 100) / 100).replace('.', ','));

// Somme détaillée de termes [label, valeur]. Les termes vides sont ignorés.
export function sumDetail(terms) {
  const used = terms.filter(([, v]) => !isEmpty(v));
  if (used.length === 0) return { value: null, detail: 'aucune valeur saisie' };
  let value = 0;
  const parts = [];
  used.forEach(([label, v], i) => {
    value += Number(v);
    parts.push(i === 0 ? `${v} (${label})` : `${fmtSigned(Number(v))} (${label})`);
  });
  return { value, detail: `${parts.join(' ')} = ${value}` };
}

// Valeur effective : correction manuelle explicite prioritaire sur le calcul.
export function effective(manual, calc) {
  if (!isEmpty(manual)) return { value: Number(manual), manual: true, detail: `correction manuelle : ${manual} (calcul : ${calc.value ?? '—'})` };
  return { ...calc, manual: false };
}

// ---------- combat ----------
export function tacoEffective(combat) {
  const calc = isEmpty(combat.tacoBase)
    ? { value: null, detail: 'TACO de base non saisi' }
    : { value: num(combat.tacoBase) - num(combat.tacoMod),
        detail: `${combat.tacoBase} (base) ${fmtSigned(-num(combat.tacoMod))} (bonus/malus) = ${num(combat.tacoBase) - num(combat.tacoMod)}` };
  return effective(combat.tacoEffManual, calc);
}

// CA descendante : valeur de l'armure (10 si aucune) + modificateurs signés (négatif = meilleur).
export function acTotal(combat) {
  const ac = combat.ac || {};
  const anyMod = ['shield', 'dex', 'magic', 'other'].some((k) => !isEmpty(ac[k]));
  if (isEmpty(ac.armor) && !anyMod) return effective(combat.acManual, { value: null, detail: 'aucune valeur saisie' });
  const calc = sumDetail([
    ['armure', isEmpty(ac.armor) ? 10 : ac.armor], ['bouclier', ac.shield], ['dextérité', ac.dex],
    ['autre protection', ac.magic], ['autre protection 2', ac.other]]);
  return effective(combat.acManual, calc);
}

export function acRear(combat) {
  const ac = combat.ac || {};
  if (isEmpty(ac.armor) && isEmpty(ac.magic) && isEmpty(ac.other)) return effective(combat.acRearManual, { value: null, detail: 'aucune valeur saisie' });
  const calc = sumDetail([['armure', isEmpty(ac.armor) ? 10 : ac.armor], ['autre protection', ac.magic], ['autre protection 2', ac.other]]);
  calc.detail += ' (sans bouclier ni dextérité)';
  return effective(combat.acRearManual, calc);
}

export function saveFinal(s) {
  const calc = isEmpty(s.base) ? { value: null, detail: 'base non saisie' } : sumDetail([['base', s.base], ['mod. divers/carac.', s.mod], ['autre', s.other]]);
  return effective(s.manual, calc);
}

// Total au toucher et aux dégâts d'une arme (Force + Magie + autre), comme sur la feuille papier.
export function weaponHit(w) { return sumDetail([['Force', w.hitStr], ['Magie', w.hitMagic], ['autre', w.hitBonus]]); }
export function weaponDmg(w) { return sumDetail([['Force', w.dmgStr], ['Magie', w.dmgMagic]]); }

// TACO final d'une arme. Le bonus de maîtrise liée n'est ajouté que si explicitement demandé.
export function weaponTaco(weapon, combat, mastery) {
  const eff = tacoEffective(combat);
  if (isEmpty(eff.value)) return effective(weapon.tacoManual, { value: null, detail: 'TACO effectif inconnu' });
  const terms = [['TACO effectif', eff.value]];
  const hit = weaponHit(weapon);
  if (!isEmpty(hit.value)) terms.push(['total toucher', -hit.value]);
  if (mastery && weapon.includeMastery && !isEmpty(mastery.hit)) terms.push(['maîtrise', -Number(mastery.hit)]);
  const calc = sumDetail(terms);
  if (mastery && !weapon.includeMastery && !isEmpty(mastery.hit)) calc.detail += ` · maîtrise liée (${fmtSigned(Number(mastery.hit))}) non ajoutée`;
  return effective(weapon.tacoManual, calc);
}

// Application de dégâts / soins. Retourne { before, after, delta } sans muter.
export function applyHp({ hpCur, hpMax }, kind, amount, settings = {}) {
  const amt = Math.abs(Math.trunc(Number(amount)));
  if (!Number.isFinite(amt) || amt === 0) throw new Error('Montant invalide');
  const before = isEmpty(hpCur) ? (isEmpty(hpMax) ? 0 : Number(hpMax)) : Number(hpCur);
  let after;
  if (kind === 'damage') {
    after = before - amt;
    const floor = settings.allowNegativeHp ? (isEmpty(settings.negativeHpFloor) ? -Infinity : Number(settings.negativeHpFloor)) : 0;
    if (after < floor) after = Math.min(before, floor);
  } else if (kind === 'heal') {
    after = before + amt;
    if (settings.clampHealToMax !== false && !isEmpty(hpMax) && after > Number(hpMax)) after = Math.max(before, Number(hpMax));
  } else throw new Error('Type inconnu');
  return { before, after, delta: after - before };
}

// ---------- inventaire ----------
export function itemWeight(it) {
  if (isEmpty(it.unitWeight) || isEmpty(it.qty)) return null;
  return Number(it.qty) * Number(it.unitWeight);
}

export function inventoryLoad(inv) {
  let worn = 0, stored = 0, missing = 0;
  for (const it of inv.items || []) {
    const w = itemWeight(it);
    if (w === null) { if (it.name || !isEmpty(it.qty)) missing++; continue; }
    if (it.worn) worn += w; else stored += w;
  }
  const max = isEmpty(inv.maxLoad) ? null : Number(inv.maxLoad);
  return { worn: round2(worn), stored: round2(stored), missing, max, over: max !== null && round2(worn) > max };
}
const round2 = (x) => Math.round(x * 100) / 100;

// ---------- voleur ----------
export function thiefTotal(s) {
  const calc = sumDetail([['base', s.base], ['race', s.race], ['DEX', s.dex], ['armure', s.armor], ['niveau/autre', s.other]]);
  return effective(s.manual, calc);
}

// ---------- magie ----------
export function slotSummary(magic, level) {
  const slot = magic.slots[level - 1] || {};
  const total = isEmpty(slot.base) && isEmpty(slot.bonus) ? null : num(slot.base) + num(slot.bonus);
  let prepared = 0, cast = 0;
  for (const p of magic.preparations) {
    const sp = magic.spells.find((s) => s.id === p.spellId);
    if (!sp || Number(sp.level) !== level) continue;
    prepared += num(p.quantityPrepared); cast += num(p.quantityCast);
  }
  return { level, total, prepared, cast, remaining: prepared - cast, overPrepared: total !== null && prepared > total,
    detail: total === null ? 'emplacements non saisis' : `${num(slot.base)} (base) + ${num(slot.bonus)} (bonus) = ${total}` };
}

// Sorts encore à lancer, tous modules de magie confondus : { left, prepared, levels: [[niveau, nombre], …] }
export function readySpells(modules) {
  let left = 0, prepared = 0; const by = new Map();
  for (const m of modules) for (const p of m.preparations) {
    const n = Math.max(0, num(p.quantityPrepared) - num(p.quantityCast));
    prepared += num(p.quantityPrepared); left += n;
    const lv = m.spells.find((s) => s.id === p.spellId)?.level;
    if (n && !isEmpty(lv)) by.set(Number(lv), (by.get(Number(lv)) || 0) + n);
  }
  return { left, prepared, levels: [...by].sort((a, b) => a[0] - b[0]) };
}

export function canCast(prep) { return num(prep.quantityCast) < num(prep.quantityPrepared); }

// Préparer un sort : incrémente la préparation existante (pas de doublon involontaire).
export function prepareSpell(magic, spellId, uidFn) {
  const existing = magic.preparations.find((p) => p.spellId === spellId);
  if (existing) { existing.quantityPrepared = num(existing.quantityPrepared) + 1; return existing; }
  const p = { id: uidFn(), spellId, quantityPrepared: 1, quantityCast: 0 };
  magic.preparations.push(p);
  return p;
}

export function wouldExceedSlots(magic, spellId) {
  const sp = magic.spells.find((s) => s.id === spellId);
  if (!sp || isEmpty(sp.level)) return false;
  const s = slotSummary(magic, Number(sp.level));
  return s.total !== null && s.prepared + 1 > s.total;
}

export function recoverAll(magic) {
  for (const p of magic.preparations) p.quantityCast = 0;
}

// ---------- dés ----------
export function rollDice({ sides, count = 1, mod = 0 }, rng = Math.random) {
  sides = Math.trunc(Number(sides)); count = Math.trunc(Number(count)); mod = Math.trunc(Number(mod) || 0);
  if (![2, 3, 4, 6, 8, 10, 12, 20, 100].includes(sides)) throw new Error('Dé non supporté'); // D2 et D3 : dégâts de certaines armes
  if (!(count >= 1 && count <= 100)) throw new Error('Nombre de dés invalide (1 à 100)');
  const rolls = Array.from({ length: count }, () => 1 + Math.floor(rng() * sides));
  const sum = rolls.reduce((a, b) => a + b, 0);
  return { sides, count, mod, rolls, total: sum + mod,
    label: `${count}d${sides}${mod ? (mod > 0 ? '+' + mod : mod) : ''}` };
}

// Dés de dégâts lus dans le texte de l'arme : « 1d8 », « 2D4+1 », ou une plage du livre :
// « 1-8 » → 1d8, « 2-8 » → 2d4, « 2-7 » → 1d6+1. null si le texte ne se lit pas comme des dés.
export function damageDice(text) {
  const t = String(text ?? '').trim().toLowerCase().replace(/\s+/g, '').replace(/[–—]/g, '-');
  const ok = (s) => [2, 3, 4, 6, 8, 10, 12, 20, 100].includes(s);
  if (/^\d+$/.test(t) && Number(t) >= 1) return { count: 0, sides: 0, mod: Number(t) }; // dégât fixe
  // le premier jet reconnu dans le texte compte : « 1d6+1 (feu) », « 1-8 épée », « 1d8+1d6 » → 1d8
  let m = t.match(/(?:^|[^\d])(\d*)d(\d+)([+-]\d+)?(?!\d|d\d)/);
  if (m) { const count = Number(m[1] || 1), sides = Number(m[2]), mod = Number(m[3] || 0); return ok(sides) && count >= 1 && count <= 100 ? { count, sides, mod } : null; }
  m = t.match(/(?:^|[^\d])(\d+)-(\d+)([+-]\d+)?(?!\d)/);
  if (!m) return null;
  const a = Number(m[1]), b = Number(m[2]), plus = Number(m[3] || 0); // « 1-8+1 »
  if (a < 1 || b <= a) return null;
  const pair = a > 2 && b === 2 * a; // « 3-6 » : 1d4+2, pas trois dés à deux faces
  if (b % a === 0 && ok(b / a) && !(pair && ok(b - a + 1))) return { count: a, sides: b / a, mod: plus };
  if (ok(b - a + 1)) return { count: 1, sides: b - a + 1, mod: a - 1 + plus };
  return null;
}

// ---------- journal ----------
export function xpRunning(entries) {
  let acc = 0;
  return entries.map((e) => { acc += num(e.gained); return { id: e.id, cumul: acc }; });
}

// ---------- effets ----------
// Round suivant : seuls les effets en rounds avec une durée numérique sont décrémentés.
export function nextRound(effects) {
  const changed = [];
  for (const e of effects) {
    if (e.unit !== 'rounds' || isEmpty(e.duration)) continue;
    if (Number(e.duration) > 0) { e.duration = Number(e.duration) - 1; changed.push(e.id); }
  }
  return changed;
}

// ---------- compétences de la table (%) ----------
const ATTR_SHORT = { str: 'FOR', int: 'INT', wis: 'SAG', dex: 'DEX', con: 'CON', cha: 'CHA' };

export function competenceFormula(def) {
  if (def.flat !== undefined) return `${def.flat} % fixe`;
  const names = def.attrs.map((a) => ATTR_SHORT[a]).join(' + ');
  return def.attrs.length > 1 ? `(${names}) / ${def.attrs.length} × ${def.mult}` : `${names} × ${def.mult}`;
}

// Base = moyenne des caractéristiques × multiplicateur, arrondie à l'entier inférieur.
export function competenceBase(def, attributes) {
  if (def.flat !== undefined) return { value: def.flat, detail: `${def.flat} (fixe)` };
  const scores = def.attrs.map((a) => attributes[a]?.score);
  const missing = def.attrs.filter((a, i) => isEmpty(scores[i])).map((a) => ATTR_SHORT[a]);
  if (missing.length) return { value: null, detail: `${missing.join(', ')} à renseigner` };
  const sum = scores.reduce((x, y) => x + Number(y), 0);
  const value = Math.floor((sum * def.mult) / def.attrs.length);
  const expr = def.attrs.length > 1 ? `(${scores.join(' + ')}) / ${def.attrs.length} × ${def.mult}` : `${scores[0]} × ${def.mult}`;
  return { value, detail: `${expr} = ${value}` };
}

export function competenceTotal(def, attributes, st) {
  const base = competenceBase(def, attributes);
  const calc = base.value === null ? base
    : isEmpty(st.bonus) ? base
      : { value: base.value + Number(st.bonus), detail: `${base.detail} ; ${fmtSigned(Number(st.bonus))} (points répartis) = ${base.value + Number(st.bonus)}` };
  return effective(st.manual, calc);
}
