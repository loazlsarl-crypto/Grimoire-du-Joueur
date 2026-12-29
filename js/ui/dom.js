// Aides d'interface : échappement HTML et générateurs de champs liés au modèle.
// Toute valeur saisie passe par esc() avant d'entrer dans une chaîne HTML.

export function esc(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const fid = (path) => 'f-' + path.replace(/[^A-Za-z0-9_-]/g, '_');

// Champ lié : data-path = chemin dans le personnage actif.
// kind : text | num | area | check | select | date
export function field(path, value, o = {}) {
  const id = o.id || fid(path);
  const kind = o.kind || 'text';
  const lab = o.label ? `<label for="${id}">${esc(o.label)}</label>` : '';
  const aria = !o.label && o.aria ? ` aria-label="${esc(o.aria)}"` : '';
  const ph = o.placeholder !== undefined && o.placeholder !== null ? ` placeholder="${esc(o.placeholder)}"` : '';
  const common = `id="${id}" data-path="${esc(path)}" data-kind="${kind}"${aria}${ph}${o.attrs ? ' ' + o.attrs : ''}`;
  let ctl;
  if (kind === 'area') {
    ctl = `<textarea ${common} rows="${o.rows || 3}">${esc(value)}</textarea>`;
  } else if (kind === 'check') {
    return `<label class="check${o.cls ? ' ' + o.cls : ''}" for="${id}"><input type="checkbox" ${common}${value ? ' checked' : ''}><span>${esc(o.label || o.aria || '')}</span></label>`;
  } else if (kind === 'select') {
    ctl = `<select ${common}>${(o.options || []).map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  } else if (kind === 'num') {
    const min = o.min !== undefined ? ` data-min="${o.min}"` : '';
    const mode = o.min !== undefined && o.min >= 0 ? 'numeric' : 'text';
    ctl = `<input type="text" inputmode="${mode}" pattern="[\\-+]?[0-9]*[.,]?[0-9]*" autocomplete="off" ${common}${min}${o.dec ? ' data-dec="1"' : ''} value="${esc(value)}">`;
  } else if (kind === 'date') {
    ctl = `<input type="date" ${common} value="${esc(value)}">`;
  } else {
    ctl = `<input type="text" autocomplete="off" ${common} value="${esc(value)}">`;
  }
  const extra = o.after || '';
  return `<div class="fld${o.cls ? ' ' + o.cls : ''}">${lab}${ctl}${extra}</div>`;
}

// Valeur calculée avec correction manuelle facultative.
export function calcField(path, manual, result, o = {}) {
  const id = fid(path);
  return `<div class="fld calc${o.cls ? ' ' + o.cls : ''}">
    <label for="${id}">${esc(o.label)}</label>
    <div class="calc-row">
      <output class="big" data-out="${esc(o.out)}">${esc(result.value ?? '—')}</output>
      <input type="text" inputmode="text" id="${id}" data-path="${esc(path)}" data-kind="num" autocomplete="off"
        value="${esc(manual)}" placeholder="auto" aria-label="${esc(o.label)} : correction manuelle" title="Correction manuelle (laisser vide pour le calcul)">
    </div>
    <small class="detail" data-out="${esc(o.out)}:d">${esc(result.detail)}</small>
  </div>`;
}

// Section repliable. tab : nom court affiché sur le signet (par défaut, le début du titre).
export function section(title, body, { open = true, id = '', actions = '', tab = '' } = {}) {
  return `<details class="sec" data-key="${esc(title)}"${tab ? ` data-tab="${esc(tab)}"` : ''}${open ? ' open' : ''}${id ? ` id="${id}"` : ''}><summary><h2>${esc(title)}</h2>${actions ? `<span class="sec-act">${actions}</span>` : ''}</summary><div class="sec-body">${body}</div></details>`;
}

// Liste dynamique : cartes réordonnables, ajout et suppression.
export function list(path, rows, rowFn, { addLabel = 'Ajouter', empty = 'Aucune entrée.', reorder = true, cls = '' } = {}) {
  const items = rows.map((r, i) => `<li class="card row-card" data-row="${esc(r.id)}">
      <div class="row-body">${rowFn(r, `${path}.@${r.id}`, i)}</div>
      <div class="row-tools">
        ${reorder ? `<button type="button" class="icon" data-action="row-up" data-list="${esc(path)}" data-id="${esc(r.id)}" aria-label="Monter"${i === 0 ? ' disabled' : ''}>${ico('up')}</button>
        <button type="button" class="icon" data-action="row-down" data-list="${esc(path)}" data-id="${esc(r.id)}" aria-label="Descendre"${i === rows.length - 1 ? ' disabled' : ''}>${ico('down')}</button>` : ''}
        <button type="button" class="icon danger" data-action="row-del" data-list="${esc(path)}" data-id="${esc(r.id)}" aria-label="Supprimer la ligne">${ico('trash')}</button>
      </div></li>`).join('');
  return `<ul class="rows ${cls}" data-list="${esc(path)}">${items || `<li class="empty">${esc(empty)}</li>`}</ul>
    <button type="button" class="btn add" data-action="row-add" data-list="${esc(path)}">${ico('plus')} ${esc(addLabel)}</button>`;
}

const ICONS = {
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  die: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/>',
  home: '<path d="M4 11l8-7 8 7v9H4z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 15-5 16 0"/>',
  sword: '<path d="M14 4h6v6L9 21l-3-3L17 7M5 15l4 4M3 21l3-3"/>',
  swords: '<path d="M4 4l12 12M20 4L8 16M4 4v3l3 0M20 4v3l-3 0M13 18l5-5M11 18l-5-5M16 16l4 4M8 16l-4 4"/>',
  bag: '<path d="M6 10a6 6 0 0112 0v10H6z"/><path d="M9 5a3 3 0 016 0M6 13h12M10 13v3h4v-3"/>',
  book: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v14"/>',
  star: '<path d="M12 3l2.7 6 6.3.6-4.8 4.2 1.4 6.2L12 16.8 6.4 20l1.4-6.2L3 9.6 9.3 9z"/>',
  scroll: '<path d="M8 4h11a2 2 0 012 2v2h-4"/><path d="M8 4a2 2 0 00-2 2v11H3v1a2 2 0 002 2h10a2 2 0 002-2V6a2 2 0 012-2"/>',
  play: '<path d="M12 3l8 4v6c0 4-3.5 7-8 8-4.5-1-8-4-8-8V7z"/>',
  map: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2z"/><path d="M9 4v14M15 6v14"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
  move: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  rotate: '<path d="M20 12a8 8 0 11-3-6.2"/><path d="M20 3v5h-5"/>',
  check: '<path d="M5 13l4 4L19 7"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  archive: '<path d="M3 5h18v4H3zM5 9v11h14V9M10 13h4"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-8h16v8h-3M7 14h10v7H7z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/>',
};
export function ico(name) {
  return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
}

export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}
