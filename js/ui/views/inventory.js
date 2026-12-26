// Écran Inventaire : bourse, équipement, objets magiques et charge.
import { COINS } from '../../data/model.js';
import { EQUIP_SLOTS, CONTAINERS, RATION_BOXES } from '../../data/catalog.js';
import { itemWeight, inventoryLoad, fmtWeight, isEmpty } from '../../rules/calc.js';
import { esc, field, section, list, ico } from '../dom.js';

export const title = 'Inventaire';

export function render(c) {
  const inv = c.inventory;
  const unit = esc(inv.weightUnit || '');
  const purse = `<div class="grid g6 purse">${COINS.map(([k, l]) => `
      <div class="coin">
        ${field(`inventory.purse.${k}`, inv.purse[k], { label: l, kind: 'num', min: 0 })}
        <div class="coin-btns">
          <button type="button" class="icon" data-action="coin" data-coin="${k}" data-dir="-1" aria-label="Retirer des ${l}">${ico('minus')}</button>
          <button type="button" class="icon" data-action="coin" data-coin="${k}" data-dir="1" aria-label="Ajouter des ${l}">${ico('plus')}</button>
        </div>
      </div>`).join('')}
      ${field('inventory.purse.other', inv.purse.other, { label: 'Autres' })}
    </div>
    <p class="hint">Aucune conversion automatique entre monnaies. Les boutons +/− sont enregistrés dans l’historique.</p>`;

  const load = `<div class="grid g4">
      ${field('inventory.weightUnit', inv.weightUnit, { label: 'Unité de poids' })}
      <div class="fld"><span class="lbl">Charge totale (portée)</span><output class="big" data-out="load">—</output><small class="detail" data-out="load:d"></small></div>
      ${field('inventory.maxLoad', inv.maxLoad, { label: 'Charge maximale', kind: 'num', min: 0, dec: true })}
      ${field('inventory.encumbrance', inv.encumbrance, { label: 'Encombrement / mouvement' })}
    </div>
    <div class="banner warn" data-out="overload" hidden></div>`;

  const items = list('inventory.items', inv.items, (it, p) => `<div class="grid g5">
      ${field(p + '.name', it.name, { label: 'Objet / contenant', cls: 'span2' })}
      ${field(p + '.qty', it.qty, { label: 'Qté', kind: 'num', min: 0 })}
      ${field(p + '.unitWeight', it.unitWeight, { label: `Poids unitaire (${unit})`, kind: 'num', min: 0, dec: true })}
      <div class="fld"><span class="lbl">Poids total</span><output class="big" data-out="iw:${esc(it.id)}">—</output></div>
      ${field(p + '.location', it.location, { label: 'Contenant / emplacement', cls: 'span3', attrs: 'list="containers"' })}
      ${field(p + '.worn', it.worn, { kind: 'check', label: 'Porté (sinon stocké)', cls: 'span2' })}
    </div>`, { addLabel: 'Ajouter un objet', empty: 'Aucun objet.' });

  const magic = list('inventory.magicItems', inv.magicItems, (m, p) => `<div class="grid g4">
      ${field(p + '.name', m.name, { label: 'Objet', cls: 'span2' })}
      ${field(p + '.charges', m.charges, { label: 'Charges / quantité', kind: 'num', min: 0 })}
      <div class="fld"><span class="lbl">&nbsp;</span><button type="button" class="btn" data-action="consume" data-id="${esc(m.id)}"${isEmpty(m.charges) || Number(m.charges) <= 0 ? ' disabled' : ''}>Consommer 1</button></div>
      ${field(p + '.effect', m.effect, { label: 'Effet / durée', cls: 'span2' })}
      ${field(p + '.notes', m.notes, { label: 'Notes', cls: 'span2' })}
    </div>`, { addLabel: 'Ajouter un objet magique ou consommable', empty: 'Aucun objet magique.' });

  const r = Number(inv.rations) || 0;
  const rations = `<p class="hint">Touchez une case pour indiquer le nombre de rations restantes.</p>
    <div class="ration-boxes" role="group" aria-label="Rations">${Array.from({ length: RATION_BOXES }, (_, i) => `<button type="button" class="tbox${r > i ? ' on' : ''}" role="checkbox" aria-checked="${r > i}" data-action="rations" data-n="${i + 1}" aria-label="${i + 1} ration(s)">${r > i ? '✓' : ''}</button>`).join('')}</div>
    <p><b data-out="rations">${r}</b> ration(s)</p>`;
  const equipped = `<div class="grid g3">${EQUIP_SLOTS.map(([k, l]) => field('inventory.equipped.' + k, inv.equipped[k], { label: l })).join('')}</div>`;
  const gems = list('inventory.gems', inv.gems, (g, p) => `<div class="grid g4">
      ${field(p + '.name', g.name, { label: 'Pierrerie', cls: 'span2' })}
      ${field(p + '.count', g.count, { label: 'Nombre', kind: 'num', min: 0 })}
      ${field(p + '.value', g.value, { label: 'Valeur' })}
    </div>`, { addLabel: 'Ajouter une pierrerie', empty: 'Aucune gemme.' });
  const dl = `<datalist id="containers">${CONTAINERS.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`;

  return dl + section('Équipement transporté', items, { tab: 'Équipement' }) + section('Bourse et richesse', purse, { tab: 'Bourse' }) + section('Charge', load) + section('Objets magiques, potions et consommables', magic, { tab: 'Magie et potions' })
    + section('Objets magiques équipés', equipped, { tab: 'Objets portés' })
    + section('Rations', rations)
    + section('Gemmes', gems);
}

export function outputs(c) {
  const inv = c.inventory;
  const L = inventoryLoad(inv);
  const u = inv.weightUnit ? ' ' + inv.weightUnit : '';
  const o = {
    load: fmtWeight(L.worn) + u,
    'load:d': `Stocké (non compté) : ${fmtWeight(L.stored)}${u}${L.missing ? ` · ${L.missing} objet(s) sans poids : total incomplet` : ''}`,
    overload: L.over ? `Charge dépassée : ${fmtWeight(L.worn)}${u} pour un maximum de ${fmtWeight(L.max)}${u}. Le mouvement n’est pas modifié automatiquement.` : '',
  };
  for (const it of inv.items) { const w = itemWeight(it); o['iw:' + it.id] = w === null ? 'poids ?' : fmtWeight(w) + u; }
  return o;
}
