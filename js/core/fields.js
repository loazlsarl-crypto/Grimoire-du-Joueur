// Liaison des champs : un élément [data-path] écrit directement dans le personnage affiché.
import { getPath, setPath, classLabel } from '../data/model.js';
import { parseNum } from '../rules/calc.js';
import { confirmDialog } from '../ui/dialogs.js';
import { ctx } from './context.js';

// Champs dont le changement modifie la structure de l'écran (et non une simple valeur calculée).
const RERENDER = /\.(unit|masteryId|includeMastery|equipped|known)$/;
const RERENDER_KEEP_FOCUS = /\.charges$/;

function readField(el) {
  const kind = el.dataset.kind;
  if (kind === 'check') return { ok: true, value: el.checked };
  if (kind === 'num') {
    const min = el.dataset.min !== undefined ? Number(el.dataset.min) : -Infinity;
    const v = parseNum(el.value, { min, int: !el.dataset.dec });
    if (v === undefined) return { ok: false, msg: min >= 0 ? 'Nombre positif ou nul attendu' : 'Nombre attendu' };
    return { ok: true, value: v };
  }
  return { ok: true, value: el.value };
}

function showError(el, msg) {
  const errId = el.id + '-err';
  let err = document.getElementById(errId);
  if (!msg) { el.removeAttribute('aria-invalid'); err?.remove(); return; }
  el.setAttribute('aria-invalid', 'true');
  if (!err) { err = document.createElement('small'); err.className = 'err'; err.id = errId; el.insertAdjacentElement('afterend', err); el.setAttribute('aria-describedby', errId); }
  err.textContent = msg + ' : valeur non enregistrée.';
}

function restoreFocus(id, caret) {
  const el = document.getElementById(id);
  if (el) { el.focus(); if (el.setSelectionRange && el.type === 'text') el.setSelectionRange(caret, caret); }
}

async function changeClass(c, el, value) {
  const prev = c.identity.cls;
  if (value === prev) return;
  const ok = await confirmDialog('Changer de classe ?', `Passer de ${classLabel(prev)} à ${classLabel(value)}. Les données de l’onglet ${classLabel(prev).toLowerCase()} sont conservées et réapparaîtront si vous revenez à cette classe.`, { ok: 'Changer de classe' });
  if (!ok) { el.value = prev; return; }
  c.identity.cls = value;
  ctx.addHistory(c, 'class', `Classe : ${classLabel(prev)} → ${classLabel(value)}`);
  ctx.touch(c); ctx.renderNav(); ctx.refresh();
}

export async function onFieldChange(el, evType) {
  // Le personnage visé est celui affiché quand le champ a été rendu (pas forcément l'actif,
  // ex. : un champ qui perd le focus pendant un changement de personnage).
  const root = el.closest('[data-char]');
  const c = ctx.db.characters.find((x) => x.id === root?.dataset.char);
  if (!c) return;
  const path = el.dataset.path;
  const r = readField(el);
  showError(el, r.ok ? '' : r.msg);
  if (!r.ok) return;

  if (path === 'identity.cls') { if (evType === 'change') await changeClass(c, el, r.value); return; }
  // nombre entier : les décimales ne sont pas gardées, le champ montre ce qui est enregistré
  if (evType === 'change' && el.dataset.kind === 'num' && !el.dataset.dec && /[.,]/.test(el.value)) el.value = String(r.value);
  if (getPath(c, path) === r.value) return; // aucun changement réel
  try { setPath(c, path, r.value); } catch (e) { console.error(e); return; }
  ctx.touch(c);
  // le même champ peut apparaître deux fois (ex. Ajust. CON) : garder les copies à jour
  root.querySelectorAll(`[data-path="${CSS.escape(path)}"]`).forEach((x) => { if (x !== el && x.type !== 'checkbox') x.value = el.value; });
  if (path === 'identity.name') ctx.renderNav();
  const discrete = el.dataset.kind === 'select' || el.dataset.kind === 'check';
  if ((discrete && RERENDER.test(path)) || RERENDER_KEEP_FOCUS.test(path)) {
    const focused = document.activeElement === el, caret = el.selectionStart;
    ctx.render();
    if (focused) restoreFocus(el.id, caret);
    return;
  }
  ctx.refresh();
}
