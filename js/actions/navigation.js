// Navigation : menu « Plus » et changement de personnage actif.
import { ico } from '../ui/dom.js';
import { openDialog } from '../ui/dialogs.js';

export const actions = {
  more(_b, ctx) {
    openDialog({
      title: 'Navigation',
      body: `<nav class="more-nav">${ctx.routes.filter((r) => !r.parent).map((r) => `<a href="#${r.id}" class="btn${ctx.route === r.id ? ' primary' : ''}">${ico(r.icon)} ${r.label}</a>`).join('')}</nav>`,
      buttons: [{ label: 'Fermer', value: null }],
      onOpen: (w) => w.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => w.querySelector('.modal-btns button').click())),
    });
  },
};

export const changes = {
  'switch-char'(el, ctx) {
    if (!el.value) return;
    ctx.db.activeCharacterId = el.value;
    ctx.save(); ctx.render();
  },
};
