// Boîtes de dialogue intégrées (pas d'alert/confirm natifs) et notifications.
import { esc } from './dom.js';

let root;
function host() {
  if (!root) root = document.getElementById('dialog-root');
  return root;
}

const opened = []; // boîtes ouvertes, la dernière est au premier plan

// Ferme toutes les boîtes sans rien valider (changement d'écran par le bouton Retour).
export function closeDialogs() { for (const close of [...opened].reverse()) close(null); }

// Éléments accessibles au clavier : visibles, et dans un groupe de boutons radio seulement celui qui est choisi.
const focusables = (wrap) => [...wrap.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter((x) => !x.disabled && x.getClientRects().length
  && !(x.type === 'radio' && !x.checked && wrap.querySelector(`input[name="${CSS.escape(x.name)}"]:checked`)));

// Ouvre une boîte modale. buttons : [{label, value, cls}]. Retourne la valeur choisie (ou null).
export function openDialog({ title, body = '', buttons = [{ label: 'OK', value: true, cls: 'primary' }], onOpen }) {
  return new Promise((resolve) => {
    const prev = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'modal-back';
    wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
      <h2 id="dlg-title">${esc(title)}</h2>
      <div class="modal-body">${body}</div>
      <div class="modal-btns">${buttons.map((b, i) => `<button type="button" class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>
    </div>`;
    const close = (v) => {
      wrap.remove();
      opened.splice(opened.indexOf(close), 1);
      document.removeEventListener('keydown', onKey, true);
      if (prev && prev.focus) prev.focus();
      resolve(v);
    };
    const onKey = (e) => {
      if (opened[opened.length - 1] !== close) return; // une autre boîte est ouverte par-dessus
      if (e.key === 'Escape') { e.preventDefault(); close(null); }
      if (e.key === 'Tab') { // piège de focus
        const f = focusables(wrap);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    let down = null, armed = false;
    wrap.addEventListener('pointerdown', (e) => { down = e.target; });
    wrap.addEventListener('click', (e) => {
      if (e.detail > 1 && !armed) return; // fin du double clic qui a ouvert la boîte
      armed = true;
      const b = e.target.closest('button[data-i]');
      if (b) {
        const btn = buttons[Number(b.dataset.i)];
        const v = typeof btn.value === 'function' ? btn.value(wrap) : btn.value;
        if (v === undefined) return; // validation refusée
        close(v);
      } else if (e.target === wrap && down === wrap) close(null); // pas une sélection de texte relâchée hors de la boîte
    });
    wrap.querySelector('.modal').addEventListener('submit', (e) => e.preventDefault());
    document.addEventListener('keydown', onKey, true);
    host().appendChild(wrap);
    opened.push(close);
    if (onOpen) onOpen(wrap);
    const focusEl = wrap.querySelector('[autofocus]') || wrap.querySelector('input,select,textarea') || wrap.querySelector('.btn.primary') || wrap.querySelector('button');
    focusEl?.focus();
  });
}

export function confirmDialog(title, message, { ok = 'Confirmer', danger = false } = {}) {
  return openDialog({
    title, body: `<p>${esc(message)}</p>`,
    buttons: [{ label: 'Annuler', value: false }, { label: ok, value: true, cls: danger ? 'danger' : 'primary' }],
  }).then((v) => v === true);
}

// Demande un nombre. Retourne le nombre ou null.
export function askNumber(title, { label = 'Valeur', min = 1, value = '' } = {}) {
  return openDialog({
    title,
    body: `<div class="fld"><label for="dlg-num">${esc(label)}</label><input id="dlg-num" type="text" inputmode="numeric" autocomplete="off" value="${esc(value)}"><small class="err" id="dlg-err"></small></div>`,
    onOpen: (w) => w.querySelector('#dlg-num').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault(); // sinon la touche agit aussi sur le bouton qui reprend le focus, et rouvre la boîte
      w.querySelector('.btn.primary').click();
    }),
    buttons: [{ label: 'Annuler', value: null }, { label: 'Valider', cls: 'primary', value: (w) => {
      const raw = w.querySelector('#dlg-num').value.trim();
      const x = Number(raw.replace(',', '.'));
      if (raw === '' || !Number.isInteger(x) || x < min) { w.querySelector('#dlg-err').textContent = `Entier ≥ ${min} attendu.`; return undefined; }
      return x;
    } }],
  });
}

let toastTimer;
export function toast(msg, { action, onAction, ms = 4000 } = {}) {
  const t = document.getElementById('toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button" class="btn small">${esc(action)}</button>` : ''}`;
  t.hidden = false;
  if (action) t.querySelector('button').onclick = () => { t.hidden = true; onAction?.(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
