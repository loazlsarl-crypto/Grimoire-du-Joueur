// Jauge de points de vie partagée par le mode Partie et l'écran Combat.
import { fmt, isEmpty } from '../../rules/calc.js';
import { esc, ico } from '../dom.js';

const R = 52;
const C = 2 * Math.PI * R;

// État purement indicatif (affichage) : le MJ reste seul juge des conséquences.
export function hpState(cb) {
  const max = isEmpty(cb.hpMax) ? null : Number(cb.hpMax);
  const cur = isEmpty(cb.hpCur) ? max : Number(cb.hpCur);
  if (max === null || max <= 0 || cur === null) return { key: 'unknown', label: 'PV à renseigner', pct: 0 };
  const pct = Math.max(0, Math.min(100, (cur / max) * 100));
  if (cur <= 0) return { key: 'down', label: 'À terre', pct };
  if (pct <= 25) return { key: 'critical', label: 'État critique', pct };
  if (pct <= 50) return { key: 'hurt', label: 'Blessé', pct };
  if (cur < max) return { key: 'light', label: 'Légèrement blessé', pct };
  return { key: 'full', label: 'Indemne', pct };
}

const ringStyle = (pct) => `stroke-dashoffset:${(C * (1 - pct / 100)).toFixed(1)}`;

export function hpWidget(c, { flash = '' } = {}) {
  const cb = c.combat;
  const st = hpState(cb);
  const temp = !isEmpty(cb.hpTemp) && Number(cb.hpTemp) > 0 ? Number(cb.hpTemp) : 0;
  const quick = (kind, n) => `<button type="button" class="hp-step ${kind}" data-action="hp-${kind}" data-amount="${n}" aria-label="${kind === 'damage' ? 'Dégâts' : 'Soins'} ${n}">${kind === 'damage' ? '−' : '+'}${n}</button>`;
  return `<section class="hp-card${flash ? ' flash-' + flash : ''}" data-out="hpcard" data-state="${st.key}" aria-label="Points de vie">
    <div class="hp-gauge">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle class="track" cx="60" cy="60" r="${R}"/>
        <circle class="arc" cx="60" cy="60" r="${R}" stroke-dasharray="${C.toFixed(1)}" data-out="hpring" style="${ringStyle(st.pct)}"/>
      </svg>
      <div class="hp-num"><b data-out="hpCur">${esc(fmt(cb.hpCur))}</b><span>sur <i data-out="hpMax">${esc(fmt(cb.hpMax))}</i> PV</span></div>
      <output class="sr-only" data-out="hp">${esc(fmt(cb.hpCur))} / ${esc(fmt(cb.hpMax))}</output>
    </div>
    <div class="hp-side">
      <div class="hp-status"><span class="dot"></span><span data-out="hpLabel">${esc(st.label)}</span>
        <span class="hp-temp" data-out="hpTemp"${temp ? '' : ' hidden'}>${temp ? `+${temp} temporaires` : ''}</span></div>
      <div class="hp-steps">${quick('damage', 5)}${quick('damage', 1)}${quick('heal', 1)}${quick('heal', 5)}</div>
      <div class="hp-input">
        <label for="hp-amount" class="sr-only">Montant</label>
        <input id="hp-amount" type="text" inputmode="numeric" autocomplete="off" placeholder="Montant">
        <button type="button" class="btn danger" data-action="hp-damage" data-from="hp-amount">Dégâts</button>
        <button type="button" class="btn ok" data-action="hp-heal" data-from="hp-amount">Soins</button>
      </div>
      <button type="button" class="btn ghost small" data-action="undo-last" data-kind="hp">${ico('undo')} Annuler la dernière action sur les PV</button>
    </div>
  </section>`;
}

export function hpOutputs(c) {
  const cb = c.combat;
  const st = hpState(cb);
  const temp = !isEmpty(cb.hpTemp) && Number(cb.hpTemp) > 0 ? Number(cb.hpTemp) : 0;
  return {
    hp: `${fmt(cb.hpCur)} / ${fmt(cb.hpMax)}`, hpCur: fmt(cb.hpCur), hpMax: fmt(cb.hpMax), hpLabel: st.label,
    hpring: { style: ringStyle(st.pct) }, hpcard: { state: st.key },
    hpTemp: { text: temp ? `+${temp} temporaires` : '', hidden: !temp },
  };
}
