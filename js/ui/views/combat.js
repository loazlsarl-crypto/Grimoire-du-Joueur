// Écran Combat : santé, CA, TACO, jets de protection, armes et suivi.
import { AC_PARTS, SAVES } from '../../data/model.js';
import { tacoEffective, acTotal, acRear, saveFinal, weaponTaco, weaponHit, weaponDmg, fmt } from '../../rules/calc.js';
import { esc, field, calcField, section, list, ico } from '../dom.js';
import { hpWidget } from '../components/hp.js';
import { weaponRollButtons } from '../components/roll.js';

export const title = 'Combat';

function weaponRow(w, p, c) {
  const masteries = c.classData.warrior.masteries;
  const mastery = masteries.find((m) => m.id === w.masteryId);
  const r = weaponTaco(w, c.combat, mastery);
  return `<div class="grid g4">
      ${field(p + '.name', w.name, { label: 'Arme', cls: 'span2' })}
      ${field(p + '.hitStr', w.hitStr, { label: 'Toucher Force', kind: 'num' })}
      ${field(p + '.hitMagic', w.hitMagic, { label: 'Toucher Magie', kind: 'num' })}
      ${field(p + '.hitBonus', w.hitBonus, { label: 'Toucher autre', kind: 'num' })}
      <div class="fld"><span class="lbl">Total toucher</span><output class="big" data-out="wh:${esc(w.id)}">—</output></div>
      ${field(p + '.dmgStr', w.dmgStr, { label: 'Dégâts Force', kind: 'num' })}
      ${field(p + '.dmgMagic', w.dmgMagic, { label: 'Dégâts Magie', kind: 'num' })}
      <div class="fld"><span class="lbl">Total dégâts</span><output class="big" data-out="wd:${esc(w.id)}">—</output></div>
      ${calcField(p + '.tacoManual', w.tacoManual, r, { label: 'TACO final', out: 'wt:' + w.id })}
      ${field(p + '.dmgSM', w.dmgSM, { label: 'Dégâts P/M' })}
      ${field(p + '.dmgL', w.dmgL, { label: 'Dégâts G' })}
      ${field(p + '.range', w.range, { label: 'Portée' })}
      ${field(p + '.type', w.type, { label: 'Type' })}
      ${field(p + '.attacks', w.attacks, { label: 'Att. / rd' })}
      ${field(p + '.ammo', w.ammo, { label: 'Munitions (facultatif)', kind: 'num', min: 0 })}
      ${masteries.length ? field(p + '.masteryId', w.masteryId, { label: 'Maîtrise liée', kind: 'select', options: [['', '— aucune —'], ...masteries.map((m) => [m.id, m.weapon || 'Maîtrise sans nom'])] }) : ''}
      ${masteries.length ? field(p + '.includeMastery', w.includeMastery, { kind: 'check', label: 'Ajouter le bonus de maîtrise au TACO' }) : ''}
    </div>
    <div class="row-actions">
      ${field(p + '.equipped', w.equipped, { kind: 'check', label: 'Équipée' })}
      ${weaponRollButtons(w)}
    </div>`;
}

export function render(c, ctx) {
  const cb = c.combat;
  const P = 'combat.';
  const health = `${hpWidget(c, { flash: ctx?.ui.hpFlash })}<div class="grid g5">
      ${field(P + 'hpMax', cb.hpMax, { label: 'PV maximum', kind: 'num', min: 0 })}
      ${field(P + 'hpCur', cb.hpCur, { label: 'PV actuels', kind: 'num' })}
      ${field(P + 'hpTemp', cb.hpTemp, { label: 'PV temporaires', kind: 'num', min: 0 })}
      ${field('attributes.con.hpBonus', c.attributes.con.hpBonus, { label: 'Ajust. CON', id: 'f-sante-con' })}
      ${field('identity.hitDie', c.identity.hitDie, { label: 'Dé de vie', id: 'f-sante-dv' })}
      ${field(P + 'initiative', cb.initiative, { label: 'Initiative' })}
      ${field(P + 'speed', cb.speed, { label: 'Vitesse' })}
    </div>
    <div class="grid g3">
      ${field(P + 'tacoBase', cb.tacoBase, { label: 'TACO de base', kind: 'num' })}
      ${field(P + 'tacoMod', cb.tacoMod, { label: 'Bonus / malus au toucher', kind: 'num' })}
      ${calcField(P + 'tacoEffManual', cb.tacoEffManual, tacoEffective(cb), { label: 'TACO effectif', out: 'taco' })}
    </div>
    <p class="hint">Convention : TACO effectif = TACO de base − bonus au toucher. CA descendante (10 = sans armure).</p>`;

  const acTable = `<table class="tbl"><thead><tr><th>Protection</th><th>Nom</th><th>CA / mod.</th></tr></thead><tbody>
      ${AC_PARTS.map(([k, l]) => `<tr><th scope="row">${l}</th><td>${k === 'dex' ? '' : field(`${P}acNames.${k}`, cb.acNames[k], { aria: `${l} : nom`, placeholder: k === 'armor' ? 'ex. cuir clouté' : '' })}</td><td>${field(`${P}ac.${k}`, cb.ac[k], { kind: 'num', aria: `${l} : CA ou modificateur` })}</td></tr>`).join('')}
    </tbody></table>
    <p class="hint">Armure : valeur de CA (10 si vide). Autres lignes : modificateurs signés (−1 = améliore la CA).</p>
    <div class="grid g2">
      ${calcField(P + 'acManual', cb.acManual, acTotal(cb), { label: 'CA totale', out: 'ac' })}
      ${calcField(P + 'acRearManual', cb.acRearManual, acRear(cb), { label: 'CA de dos', out: 'acRear' })}
    </div>`;

  const saves = `<div class="tbl-wrap"><table class="tbl saves"><thead><tr><th>Jet de protection</th><th>Base</th><th>Mod. divers / carac.</th><th>Autre</th><th>Final</th></tr></thead><tbody>
      ${SAVES.map(([k, l]) => {
        const s = cb.saves[k]; const r = saveFinal(s);
        return `<tr><th scope="row">${l}</th>
          <td>${field(`${P}saves.${k}.base`, s.base, { kind: 'num', aria: `${l} : base` })}</td>
          <td>${field(`${P}saves.${k}.mod`, s.mod, { kind: 'num', aria: `${l} : modificateur` })}</td>
          <td>${field(`${P}saves.${k}.other`, s.other, { kind: 'num', aria: `${l} : autre modificateur` })}</td>
          <td><div class="final"><output data-out="sv:${k}">${esc(fmt(r.value))}</output>${field(`${P}saves.${k}.manual`, s.manual, { kind: 'num', aria: `${l} : correction manuelle`, placeholder: 'auto' })}</div></td></tr>`;
      }).join('')}
    </tbody></table></div>
    <p class="hint">Final = base + modificateurs, sauf correction manuelle.</p>`;

  const weapons = list('combat.weapons', cb.weapons, (w, p) => weaponRow(w, p, c), { addLabel: 'Ajouter une arme', empty: 'Aucune arme.' });

  const effects = list('combat.effects', cb.effects, (e, p) => `<div class="grid g4">
      ${field(p + '.name', e.name, { label: 'Effet', cls: 'span2' })}
      ${field(p + '.duration', e.duration, { label: 'Durée restante', kind: 'num', min: 0 })}
      ${field(p + '.unit', e.unit, { label: 'Unité', kind: 'select', options: [['rounds', 'rounds (décompte auto)'], ['tours', 'tours'], ['autre', 'autre / manuel']] })}
      ${field(p + '.notes', e.notes, { label: 'Notes', cls: 'span4' })}
    </div>${e.unit === 'rounds' && Number(e.duration) === 0 && e.duration !== null ? '<p class="tag warn">Terminé</p>' : ''}`, { addLabel: 'Ajouter un effet', empty: 'Aucun effet en cours.' });

  const state = `<div class="grid g2">
      ${field(P + 'ammo', cb.ammo, { label: 'Munitions restantes' })}
      ${field(P + 'fatigue', cb.fatigue, { label: 'Fatigue / état' })}
    </div>
    <h3>Effets en cours</h3>
    <div class="row-actions"><button type="button" class="btn" data-action="next-round">Round suivant</button></div>
    ${effects}
    ${field(P + 'wounds', cb.wounds, { label: 'Effets temporaires, blessures et notes', kind: 'area' })}`;

  return section('État du personnage', health, { tab: 'État' })
    + section('Armes et attaques', `<div class="row-actions"><button type="button" class="btn" data-action="pick-weapon">${ico('plus')} Choisir dans le tableau des armes</button></div>` + weapons, { tab: 'Armes' })
    + section('Classe d’armure', acTable, { tab: 'Armure' })
    + section('Jets de protection', saves, { tab: 'Protection' })
    + section('Suivi en combat', state, { tab: 'Suivi' });
}

export function outputs(c) {
  const cb = c.combat;
  const o = {};
  const put = (k, r) => { o[k] = fmt(r.value); o[k + ':d'] = r.detail; };
  put('taco', tacoEffective(cb));
  put('ac', acTotal(cb));
  put('acRear', acRear(cb));
  for (const [k] of SAVES) o['sv:' + k] = fmt(saveFinal(cb.saves[k]).value);
  const sg = (r) => (r.value === null ? '—' : (r.value >= 0 ? '+' : '') + r.value);
  for (const w of cb.weapons) { o['wh:' + w.id] = sg(weaponHit(w)); o['wd:' + w.id] = sg(weaponDmg(w)); }
  for (const w of cb.weapons) put('wt:' + w.id, weaponTaco(w, cb, c.classData.warrior.masteries.find((m) => m.id === w.masteryId)));
  return o;
}
