// Coquille : navigation et rendu de l'écran courant.
// Contrat d'un écran (module de js/ui/views) :
//   title            titre
//   render(c, ctx)   HTML de l'écran (c : personnage actif, ou null si l'écran n'en a pas besoin)
//   outputs(c, ctx)  facultatif : valeurs calculées, affichées dans les [data-out="clé"]
//   mount(root, ctx) facultatif : branchements impossibles à déclarer en HTML (canvas…), après chaque rendu
//   sync(root, ctx)  facultatif : ajustement léger après rendu et après une saisie [data-ui] (filtres)
import { classLabel } from '../data/model.js';
import { esc, ico } from '../ui/dom.js';
import { ctx } from './context.js';

const $ = (s) => document.querySelector(s);
export const main = () => $('#main');
let bottom = [];

export function setRoutes(routes, bottomIds) { ctx.routes = routes; bottom = bottomIds; }
const current = () => ctx.routes.find((r) => r.id === ctx.route) || ctx.routes[0];

export function renderNav() {
  const c = ctx.c, db = ctx.db;
  const link = (r, label) => `<a href="#${r.id}" class="${ctx.route === r.id ? 'on' : ''}"${ctx.route === r.id ? ' aria-current="page"' : ''}>${ico(r.icon)}<span>${label}</span></a>`;
  $('#side-nav').innerHTML = `<ul>${ctx.routes.filter((r) => !r.parent).map((r) => `<li>${link(r, r.label)}</li>`).join('')}</ul>`;
  $('#bottom-nav').innerHTML = bottom.map((id) => { const r = ctx.routes.find((x) => x.id === id); return link(r, r.short || r.label); }).join('')
    + `<button type="button" data-action="more" class="${bottom.includes(ctx.route) ? '' : 'on'}" aria-haspopup="dialog">${ico('more')}<span>Plus</span></button>`;
  const opts = db.characters.filter((x) => !x.archived || x.id === db.activeCharacterId)
    .map((x) => `<option value="${esc(x.id)}"${x.id === db.activeCharacterId ? ' selected' : ''}>${esc(x.identity.name || 'Sans nom')} · ${esc(classLabel(x.identity.cls))}</option>`).join('');
  $('#char-switch').innerHTML = opts || '<option value="">Aucun personnage</option>';
  document.title = c && c.identity.name ? `${c.identity.name} – Grimoire du joueur` : 'Grimoire du joueur';
}

export function render({ keepScroll = true } = {}) {
  const r = current();
  const c = ctx.c;
  const y = window.scrollY;
  renderNav();
  const m = main();
  // un champ en cours de saisie est validé avant d'être remplacé
  if (m.contains(document.activeElement) && document.activeElement.dataset?.path) document.activeElement.blur();
  const needsChar = r.needsChar !== false;
  if (needsChar && !c) {
    m.innerHTML = `<div class="card"><p>Aucun personnage sélectionné.</p><button type="button" class="btn primary" data-action="new-char">${ico('plus')} Créer un personnage</button></div>`;
  } else {
    const head = needsChar && !r.noHead
      ? `<div class="view-head"><h1>${esc(r.label)}</h1><span class="who" data-out="who">${esc(c.identity.name || 'Sans nom')} · ${esc(classLabel(c.identity.cls))}</span></div>` : '';
    m.innerHTML = head + r.view.render(c, ctx);
    m.querySelectorAll('details.sec').forEach((d) => {
      const k = ctx.route + '|' + d.dataset.key;
      if (k in ctx.ui.secState) d.open = ctx.ui.secState[k];
    });
  }
  m.dataset.view = r.id;
  m.dataset.char = c ? c.id : '';
  // étiquettes des cellules pour l'affichage en cartes sur téléphone
  m.querySelectorAll('table.stack').forEach((t) => {
    const heads = [...t.tHead.rows[0].cells].map((h) => h.textContent);
    for (const row of t.tBodies[0].rows) [...row.cells].forEach((cell, i) => { if (cell.tagName === 'TD') cell.dataset.l = heads[i] || ''; });
  });
  refresh();
  if (!needsChar || c) { r.view.mount?.(m, ctx); r.view.sync?.(m, ctx); }
  window.scrollTo(0, keepScroll ? y : 0);
}

// Recalcule toutes les valeurs affichées sans redessiner l'écran.
export function refresh() {
  const c = ctx.c;
  if (!c) return;
  const o = {};
  for (const r of ctx.routes) if (r.needsChar !== false && r.view.outputs) Object.assign(o, r.view.outputs(c, ctx));
  o.who = `${c.identity.name || 'Sans nom'} · ${classLabel(c.identity.cls)}`;
  main().querySelectorAll('[data-out]').forEach((el) => {
    const k = el.dataset.out;
    if (!(k in o)) return;
    const val = o[k];
    if (val && typeof val === 'object') {
      if (val.style) el.setAttribute('style', val.style);
      if (val.state) el.dataset.state = val.state;
      if ('text' in val) { el.textContent = val.text; el.hidden = !!val.hidden; }
      return;
    }
    if (el.classList.contains('banner')) { el.hidden = !val; el.textContent = val; return; }
    if (el.textContent !== val) el.textContent = val;
  });
}

// Ajustement léger de l'écran courant (filtres) après une saisie d'interface.
export function sync() { current().view.sync?.(main(), ctx); }

export function go(route) {
  if (location.hash !== '#' + route) location.hash = route;
  else { ctx.route = route; render({ keepScroll: false }); }
}

export function onHash() {
  const h = location.hash.replace(/^#/, '');
  ctx.route = ctx.routes.some((r) => r.id === h) ? h : ctx.routes[0].id;
  render({ keepScroll: false });
}

Object.assign(ctx, { render, renderNav, refresh, go });
