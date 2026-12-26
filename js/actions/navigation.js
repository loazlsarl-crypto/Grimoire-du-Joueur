// Navigation : sommaire, signets et changement de personnage actif.
import { ico } from '../ui/dom.js';
import { openDialog } from '../ui/dialogs.js';

export const actions = {
  more(_b, ctx) {
    const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
    let n = 0;
    const page = (id) => { const r = ctx.routes.find((x) => x.id === id); return `<li><a href="#${id}" class="${ctx.route === id ? 'on' : ''}">${ico(r.icon)}<span>${r.label}</span><i aria-hidden="true">${roman[n++]}</i></a></li>`; };
    openDialog({
      title: 'Sommaire',
      body: `<nav aria-label="Sommaire"><ul class="toc">${ctx.chapters.map((ch) => `<li>${ch.pages.length > 1 ? `<div class="toc-h">${ch.label}</div>` : ''}<ul>${ch.pages.map(page).join('')}</ul></li>`).join('')}</ul></nav>`,
      buttons: [{ label: 'Fermer', value: null }],
      onOpen: (w) => w.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => w.querySelector('.modal-btns button').click())),
    });
  },

  mark(b, ctx) { ctx.mark(b.dataset.key); },
};

export const changes = {
  'switch-char'(el, ctx) {
    if (!el.value) return;
    ctx.db.activeCharacterId = el.value;
    ctx.save(); ctx.render();
  },
};
