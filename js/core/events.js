// Répartiteur d'événements. Toute interaction est déclarée dans le HTML d'un écran, par attribut :
//   data-path     champ lié au personnage (voir fields.js)
//   data-ui       clé d'état d'interface (ctx.ui) ; avec data-rerender, l'écran est redessiné
//   data-action   clic             → actions[nom](élément, ctx)
//   data-change   événement change → changes[nom](élément, ctx)
//   data-input    événement input  → inputs[nom](élément, ctx)
//   data-submit   Ctrl+Entrée      → actions[nom](élément, ctx)
import { toast } from '../ui/dialogs.js';
import { ctx } from './context.js';
import { main, sync, onHash } from './shell.js';
import { onFieldChange } from './fields.js';

const registry = { actions: {}, changes: {}, inputs: {} };

// Enregistre un module d'actions : { actions, changes, inputs }. Un nom ne peut être déclaré qu'une fois.
export function register(mod) {
  for (const kind of Object.keys(registry)) {
    for (const [name, fn] of Object.entries(mod[kind] || {})) {
      if (registry[kind][name]) throw new Error(`Gestionnaire « ${name} » déclaré deux fois (${kind})`);
      registry[kind][name] = fn;
    }
  }
}

async function run(kind, name, el) {
  const fn = registry[kind][name];
  if (!fn) { console.warn(`Aucun gestionnaire « ${name} » (${kind})`); return; }
  try { await fn(el, ctx); } catch (err) { console.error(err); toast('Erreur : ' + err.message); }
}

// Après un nouveau rendu, rend le focus au bouton équivalent (même action, mêmes paramètres).
function refocus(b) {
  if (b.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
  const sel = Object.entries(b.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, (ch) => '-' + ch.toLowerCase())}="${CSS.escape(v)}"]`).join('');
  main().querySelector(sel)?.focus();
}

export function start() {
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    e.preventDefault();
    await run('actions', b.dataset.action, b);
    refocus(b);
  });

  document.addEventListener('input', (e) => {
    const el = e.target; const d = el.dataset; const discrete = el.type === 'checkbox' || el.tagName === 'SELECT';
    if (d.path && d.kind !== 'select' && d.kind !== 'check') onFieldChange(el, 'input');
    if (d.ui && !discrete) { ctx.ui[d.ui] = el.value; sync(); }
    if (d.input) run('inputs', d.input, el);
  });

  document.addEventListener('change', (e) => {
    const el = e.target; const d = el.dataset; const discrete = el.type === 'checkbox' || el.tagName === 'SELECT';
    if (d.path) onFieldChange(el, 'change');
    if (d.ui && discrete) { ctx.ui[d.ui] = el.type === 'checkbox' ? el.checked : el.value; if (d.rerender) ctx.render(); else sync(); }
    if (d.change) run('changes', d.change, el);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.dataset?.submit) run('actions', e.target.dataset.submit, e.target);
  });

  // mémorise l'ouverture des sections repliables, par écran
  main().addEventListener('toggle', (e) => {
    const d = e.target;
    if (d.dataset.auto) { delete d.dataset.auto; return; } // ouverte par un signet, pas par le joueur
    if (d.matches?.('details.sec')) ctx.ui.secState[ctx.route + '|' + d.dataset.key] = d.open;
  }, true);

  window.addEventListener('hashchange', onHash);
  window.addEventListener('pagehide', () => ctx.flush(true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') ctx.flush(true); });
}
