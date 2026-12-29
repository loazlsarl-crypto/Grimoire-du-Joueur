// Coquille : navigation et rendu de l'écran courant.
// Contrat d'un écran (module de js/ui/views) :
//   title            titre
//   render(c, ctx)   HTML de l'écran (c : personnage actif, ou null si l'écran n'en a pas besoin)
//   outputs(c, ctx)  facultatif : valeurs calculées, affichées dans les [data-out="clé"]
//   mount(root, ctx) facultatif : branchements impossibles à déclarer en HTML (canvas…), après chaque rendu
//   sync(root, ctx)  facultatif : ajustement léger après rendu et après une saisie [data-ui] (filtres)
import { classLabel } from '../data/model.js';
import { esc, ico } from '../ui/dom.js';
import { closeDialogs } from '../ui/dialogs.js';
import { ctx } from './context.js';

const $ = (s) => document.querySelector(s);
export const main = () => $('#main');
const onPhone = () => matchMedia('(max-width: 760px)').matches;

export function setRoutes(routes, chapters) { ctx.routes = routes; ctx.chapters = chapters; }
const route = (id) => ctx.routes.find((r) => r.id === id);
// chapitre de l'écran affiché (une fenêtre comme l'atelier appartient au chapitre de son écran parent)
const chapterOf = (id) => ctx.chapters.find((ch) => ch.pages.includes(route(id)?.parent || id));
const current = () => ctx.routes.find((r) => r.id === ctx.route) || ctx.routes[0];

export function renderNav() {
  const c = ctx.c, db = ctx.db;
  for (const r of ctx.routes) if (r.labelFor) r.label = r.labelFor(c); // ex. Grimoire / Classe
  for (const ch of ctx.chapters) if (ch.pages.length === 1) ch.label = route(ch.pages[0]).label;
  const here = chapterOf(ctx.route);
  // un chapitre par bouton ; il rouvre la dernière page consultée de ce chapitre
  if (here) ctx.ui.lastPage[here.id] = route(ctx.route).parent || ctx.route;
  $('#bottom-nav').innerHTML = ctx.chapters.filter((ch) => ch.icon).map((ch) => `<a href="#${ctx.ui.lastPage[ch.id] || ch.pages[0]}" class="${ch === here ? 'on' : ''}"${ch === here ? ' aria-current="true"' : ''}>${ico(ch.icon)}<span>${ch.label}</span></a>`).join('');
  const opts = db.characters.filter((x) => !x.archived || x.id === db.activeCharacterId)
    .map((x) => `<option value="${esc(x.id)}"${x.id === db.activeCharacterId ? ' selected' : ''}>${esc(x.identity.name || 'Sans nom')}</option>`).join('');
  $('#char-switch').innerHTML = opts || '<option value="">Aucun personnage</option>';
  document.title = c && c.identity.name ? `${c.identity.name} – Grimoire du joueur` : 'Grimoire du joueur';
}

// Signets : les sections d'un écran deviennent des pages que l'on tourne sur téléphone (une à la fois,
// ou « Tout » pour la liste repliable) ; sur grand écran, ce sont des raccourcis vers les sections.
const ALL = '*';
function bookmarks(m, r) {
  m.classList.remove('paged');
  const secs = [...m.querySelectorAll(':scope > details.sec, :scope > section.card')];
  if (secs.length < 3) return;
  const items = secs.map((el) => {
    const t = el.dataset.key || el.querySelector('h2').textContent;
    el.dataset.key = t;
    return { el, key: t, label: el.dataset.tab || t.split(/ [(–/]|,/)[0] };
  });
  const want = ctx.ui.mark[r.id];
  const cur = want === ALL ? null : items.find((i) => i.key === want) || items[0];
  const btn = (i) => `<button type="button" data-action="mark" data-key="${esc(i.key)}" class="${i === cur ? 'on' : ''}"${i === cur ? ' aria-current="true"' : ''}>${esc(i.label)}</button>`;
  const bar = document.createElement('nav');
  bar.className = 'marks'; bar.setAttribute('aria-label', 'Sections');
  bar.innerHTML = items.map(btn).join('') + `<button type="button" data-action="mark" data-key="${ALL}" class="${cur ? '' : 'on'}"${cur ? '' : ' aria-current="true"'}>Tout</button>`;
  secs[0].before(bar);
  if (!cur) return;
  m.classList.add('paged');
  for (const i of items) i.el.classList.toggle('off', i !== cur);
  if (onPhone() && cur.el.tagName === 'DETAILS' && !cur.el.open) { cur.el.dataset.auto = '1'; cur.el.open = true; }
  const n = items.indexOf(cur), prev = items[n - 1], next = items[n + 1];
  const turn = (i, txt) => (i ? `<button type="button" class="btn" data-action="mark" data-key="${esc(i.key)}">${txt}</button>` : '');
  secs[secs.length - 1].insertAdjacentHTML('afterend', `<nav class="marks-foot" aria-label="Tourner la page">${turn(prev, `← ${esc(prev?.label)}`)}${turn(next, `${esc(next?.label)} →`)}</nav>`);
  const on = bar.querySelector('.on');
  bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
}

// Ouvre une section par son signet.
export function mark(key) {
  ctx.ui.mark[ctx.route] = key;
  render();
  if (onPhone()) { window.scrollTo(0, 0); return; }
  const d = [...main().children].find((el) => el.dataset.key === key);
  if (!d) return;
  if (d.tagName === 'DETAILS') d.open = true;
  d.querySelector('summary')?.focus({ preventScroll: true }); // sinon le focus revient au signet et la page remonte
  d.scrollIntoView({ block: 'start' });
}

export function render({ keepScroll = true } = {}) {
  const r = current();
  const c = ctx.c;
  const y = window.scrollY;
  renderNav();
  const m = main();
  // case cochée ou bouton actionné au clavier : le focus y revient, au lieu de repartir au début de la page
  const act = m.contains(document.activeElement) && document.activeElement.matches('input[type=checkbox],select,button') && m.dataset.view === r.id ? document.activeElement.id : '';
  // un champ en cours de saisie est validé avant d'être remplacé
  if (m.contains(document.activeElement) && document.activeElement.dataset?.path) document.activeElement.blur();
  if ((m.dataset.char ?? '') !== (c ? c.id : '')) ctx.ui.lastRoll = null; // le dernier jet appartient au personnage quitté
  const needsChar = r.needsChar !== false;
  if (needsChar && !c) {
    m.innerHTML = `<div class="card"><p>Aucun personnage sélectionné.</p><button type="button" class="btn primary" data-action="new-char">${ico('plus')} Créer un personnage</button></div>`;
  } else {
    const head = needsChar && !r.noHead
      ? `<div class="view-head"><h1>${esc(r.label)}</h1></div>` : '';
    const ch = chapterOf(r.id);
    const pages = ch && ch.icon && ch.pages.length > 1 && !r.parent
      ? `<nav class="pages" aria-label="${esc(ch.label)}">${ch.pages.map((id) => `<a href="#${id}" class="${id === r.id ? 'on' : ''}"${id === r.id ? ' aria-current="page"' : ''}>${esc(route(id).short || route(id).label)}</a>`).join('')}</nav>` : '';
    m.innerHTML = pages + head + r.view.render(c, ctx);
    m.querySelectorAll('details.sec').forEach((d) => {
      const k = ctx.route + '|' + d.dataset.key;
      if (k in ctx.ui.secState) d.open = ctx.ui.secState[k];
    });
  }
  bookmarks(m, r);
  m.dataset.view = r.id;
  m.dataset.char = c ? c.id : '';
  // étiquettes des cellules pour l'affichage en cartes sur téléphone
  m.querySelectorAll('table.stack').forEach((t) => {
    const heads = [...t.tHead.rows[0].cells].map((h) => h.textContent);
    for (const row of t.tBodies[0].rows) [...row.cells].forEach((cell, i) => { if (cell.tagName === 'TD') cell.dataset.l = heads[i] || ''; });
  });
  refresh();
  if (!needsChar || c) { r.view.mount?.(m, ctx); r.view.sync?.(m, ctx); }
  if (act) document.getElementById(act)?.focus({ preventScroll: true });
  window.scrollTo(0, keepScroll ? y : 0);
}

// Recalcule toutes les valeurs affichées sans redessiner l'écran.
export function refresh() {
  const c = ctx.c;
  const i = c?.identity;
  $('#who').textContent = i ? [i.race, classLabel(i.cls), i.level === null || i.level === '' ? '' : `Niveau ${i.level}`].filter(Boolean).join(' · ') : '';
  if (!c) return;
  const o = {};
  for (const r of ctx.routes) if (r.needsChar !== false && r.view.outputs) Object.assign(o, r.view.outputs(c, ctx));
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
  if (h === 'main') { // lien « Aller au contenu » : ce n'est pas un écran
    history.replaceState(null, '', '#' + ctx.route);
    if (main().dataset.view) { main().focus(); return; }
  }
  closeDialogs(); // bouton Retour avec une boîte ouverte : elle ne reste pas par-dessus un autre écran
  ctx.route = ctx.routes.some((r) => r.id === h) ? h : ctx.routes[0].id;
  render({ keepScroll: false });
}

Object.assign(ctx, { render, renderNav, refresh, go, mark });
