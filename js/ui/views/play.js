// Mode Partie : tableau de bord du personnage (portrait, PV, caractéristiques, dés, sorts, armes, notes).
import { ATTRIBUTES, DICE, THIEF_SKILLS, classLabel, classGroup, classMagic, isCaster, magicWords } from '../../data/model.js';
import { tacoEffective, acTotal, weaponTaco, weaponDmg, fmt, isEmpty } from '../../rules/calc.js';
import { esc } from '../dom.js';
import { dieIcon } from '../components/dice.js';
import { preparedList } from '../components/spells.js';
import { historyList } from '../components/history.js';
import { hpWidget, hpOutputs } from '../components/hp.js';
import { rollHtml, weaponRollButtons } from '../components/roll.js';
import { COMPETENCES, chosenTalents } from '../../data/catalog.js';

export const title = 'Partie';

export function render(c, ctx) {
  const cb = c.combat;
  const cls = c.identity.cls;
  // armes équipées ; si aucune n'est cochée « Équipée », toutes les armes, pour toujours pouvoir lancer
  const equipped = cb.weapons.filter((w) => w.equipped);
  const weapons = equipped.length ? equipped : cb.weapons;
  const lastRoll = ctx.ui.lastRoll;

  const hp = hpWidget(c, { flash: ctx.ui.hpFlash });

  const id = c.identity;
  const url = ctx.portraitUrl(id.portraitId);
  const xpPct = !isEmpty(id.xp) && Number(id.xpNext) > 0 ? Math.max(0, Math.min(100, (Number(id.xp) / Number(id.xpNext)) * 100)) : 0;
  const num = (x) => (isEmpty(x) ? '—' : esc(Number(x).toLocaleString('fr-FR').replace(/\s/g, '\u00a0')));
  const hero = `<section class="card hero">
      <a class="hero-pic" href="#fiche" aria-label="Ouvrir la fiche">${url ? `<img src="${esc(url)}" alt="Portrait de ${esc(id.name || 'personnage')}">` : `<span>${esc((id.name || '?').trim().charAt(0).toUpperCase() || '?')}</span><small>Portrait à ajouter dans la fiche</small>`}</a>
      ${hp}
      <div class="xp"><div class="gauge-head"><h3>Expérience</h3><b>${num(id.xp)}/${num(id.xpNext)}</b></div>
        <div class="gauge gold"><i style="width:${xpPct.toFixed(1)}%"></i></div></div>
    </section>`;

  const score = Object.fromEntries(ATTRIBUTES.map((a) => [a.id, a]));
  const tiles = `<div class="score-grid">${['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => `<a class="score" href="#fiche" title="${esc(score[k].label)}"><span>${score[k].short}</span><b>${esc(fmt(c.attributes[k].score))}</b></a>`).join('')}</div>`;
  const stats = `<div class="stat-row">
      <div class="stat"><span class="lbl">CA</span><output data-out="ac">${esc(fmt(acTotal(cb).value))}</output></div>
      <div class="stat"><span class="lbl">TACO</span><output data-out="taco">${esc(fmt(tacoEffective(cb).value))}</output></div>
      <div class="stat"><span class="lbl">Initiative</span><output>${esc(cb.initiative || '—')}</output></div>
      <div class="stat"><span class="lbl">Vitesse</span><output>${esc(cb.speed || id.speed || '—')}</output></div>
    </div>`;

  const wpn = weapons.length ? weapons.map((w) => {
    const r = weaponTaco(w, cb, c.classData.warrior.masteries.find((m) => m.id === w.masteryId));
    return `<li class="card weapon">
      <div><b>${esc(w.name || 'Arme sans nom')}</b><small class="detail">TACO ${esc(fmt(r.value))} · Dégâts ${esc(w.dmgSM || '—')} / ${esc(w.dmgL || '—')}${weaponDmg(w).value ? ` (${weaponDmg(w).value > 0 ? '+' : ''}${weaponDmg(w).value})` : ''}${w.attacks ? ' · ' + esc(w.attacks) + ' att./rd' : ''}</small></div>
      <div class="w-btns">
        ${!isEmpty(w.ammo) ? `<span class="ammo">Mun. <b data-out="ammo:${esc(w.id)}">${esc(w.ammo)}</b></span><button type="button" class="btn small" data-action="ammo-use" data-id="${esc(w.id)}" aria-label="Retirer une munition : ${esc(w.name || 'arme sans nom')}"${Number(w.ammo) <= 0 ? ' disabled' : ''}>−1</button>` : ''}
        ${weaponRollButtons(w, { primary: true })}
      </div></li>`;
  }).join('') : '<li class="empty">Aucune arme. Ajoutez-en dans l’écran Combat.</li>';

  const dice = `<div class="dice"><h3 class="sr-only">Dés</h3>
      <div class="dice-btns">${DICE.map((d) => `<button type="button" class="die" data-action="roll" data-sides="${d}" aria-label="Lancer D${d}">${dieIcon(d)}<b>${d}</b></button>`).join('')}</div>
      <div class="dice-opts">
        <label for="dice-count">Nombre</label><input id="dice-count" type="text" inputmode="numeric" value="${esc(ctx.ui.diceCount ?? 1)}" data-ui="diceCount">
        <label for="dice-mod">Modificateur</label><input id="dice-mod" type="text" inputmode="text" value="${esc(ctx.ui.diceMod ?? 0)}" data-ui="diceMod">
      </div>
      <div class="roll-result" aria-live="polite" id="roll-result">${lastRoll ? rollHtml(lastRoll) : '<span class="hint">Choisissez un dé.</span>'}</div>
    </div>`;

  const effects = cb.effects.length ? `<ul class="effects">${cb.effects.map((e) => `<li>
      <span>${esc(e.name || 'Effet')}</span>
      <span class="tag${e.unit === 'rounds' && Number(e.duration) === 0 && !isEmpty(e.duration) ? ' warn' : ''}" data-out="eff:${esc(e.id)}">${esc(effLabel(e))}</span></li>`).join('')}</ul>` : '<p class="empty">Aucun effet en cours.</p>';

  // modules de magie : toujours pour un lanceur de sorts, sinon (paladin, rôdeur) dès qu'un sort est préparé
  const magic = classMagic(cls).filter((k) => isCaster(cls) || c.classData[k].preparations.length).map((k) => `<section class="card"><h2>${esc(magicWords(cls, k).play)}</h2>${preparedList(c.classData[k], k, { compact: true })}
      <button type="button" class="btn small" data-action="recover" data-cls="${k}">Récupération…</button></section>`).join('');
  let thief = '';
  if (classGroup(cls) === 'thief') {
    thief = `<section class="card"><h2>Talents de voleur</h2><ul class="tskills">${THIEF_SKILLS.map(([k, l]) => `<li><span>${l}</span><b data-out="th:${k}">—</b><button type="button" class="btn small" data-action="roll-thief" data-skill="${k}" aria-label="Jet D100 : ${esc(l)}">D100</button></li>`).join('')}</ul></section>`;
  }

  const tl = chosenTalents(c);
  const talents = tl.length ? `<section class="card"><h2>Talents</h2><ul class="play-talents">${tl.map((t) => `<li><b>${esc(t.name)}${c.talents[t.id].ranks > 1 ? ' ×' + c.talents[t.id].ranks : ''}</b>${c.talents[t.id].note ? ` <i>(${esc(c.talents[t.id].note)})</i>` : ''}<small class="detail">${esc(t.effect)}</small></li>`).join('')}</ul></section>` : '';
  const known = COMPETENCES.filter((k) => c.competences[k.id].known);
  const comps = known.length ? `<details class="card comp-quick"><summary><h2>Compétences</h2></summary><ul class="tskills">${known.map((k) => `<li><span>${esc(k.name)}</span><b data-out="ct:${k.id}">—</b><button type="button" class="btn small" data-action="roll-comp" data-id="${k.id}" aria-label="Jet D100 : ${esc(k.name)}">D100</button></li>`).join('')}</ul></details>` : '';

  const arms = `<section class="card"><h2>${equipped.length ? 'Armes équipées' : 'Armes'}</h2><ul class="weapons">${wpn}</ul>
      <div class="fld"><label for="f-combat_ammo">Munitions restantes (notes)</label><input id="f-combat_ammo" type="text" data-path="combat.ammo" data-kind="text" value="${esc(cb.ammo)}"></div></section>`;
  // lanceur de sorts : les sorts d'abord ; sinon les armes
  return `<div class="play">
    <div class="play-head sr-only"><h1>${esc(id.name || 'Sans nom')}</h1><span>${esc(classLabel(cls))}${!isEmpty(id.level) ? ', niveau ' + esc(id.level) : ''}</span></div>
    <div class="play-grid">
      <div class="col">${hero}
        <section class="card p-effects"><h2>Effets en cours</h2>${effects}
          <button type="button" class="btn small" data-action="next-round">Round suivant</button></section>
      </div>
      <div class="col"><section class="card p-scores"><h2>Caractéristiques</h2>${tiles}${stats}${dice}</section>
        <section class="card p-note"><h2>Note rapide</h2>
          <label for="quick-note" class="sr-only">Note rapide</label>
          <textarea id="quick-note" rows="2" data-submit="quick-note" data-ui="quickNote" placeholder="Indice, décision, événement…">${esc(ctx.ui.quickNote || '')}</textarea>
          <button type="button" class="btn small" data-action="quick-note">Ajouter au journal</button></section>
      </div>
      <div class="col">${isCaster(cls) ? magic + arms : arms + magic}${thief}${talents}${comps}
        <section class="card"><h2>Dernières actions</h2>${historyList(c, 8)}</section>
      </div>
    </div></div>`;
}

function effLabel(e) {
  if (isEmpty(e.duration)) return e.unit === 'autre' ? 'manuel' : '—';
  if (e.unit === 'rounds' && Number(e.duration) === 0) return 'terminé';
  const unit = e.unit === 'autre' ? '' : Number(e.duration) === 1 ? e.unit.replace(/s$/, '') : e.unit; // « 1 round »
  return `${e.duration} ${unit}`.trim();
}


export function outputs(c) {
  const cb = c.combat;
  const o = hpOutputs(c);
  for (const e of cb.effects) o['eff:' + e.id] = effLabel(e);
  for (const w of cb.weapons) if (!isEmpty(w.ammo)) o['ammo:' + w.id] = String(w.ammo);
  return o;
}
