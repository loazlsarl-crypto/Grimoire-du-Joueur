// Boîte de choix dans une liste : recherche, filtre par groupe, cases à cocher.
import { esc } from '../dom.js';
import { openDialog } from '../dialogs.js';

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// groups : [{id, label, items:[{name, sub, taken}]}]. Retourne [{group, item}] ou null.
export function pickDialog({ title, groups, addLabel = 'Ajouter la sélection', hint = '', allLabel = 'Toutes les listes' }) {
  const body = `
    <div class="grid g2 pick-head">
      <div class="fld"><label for="pick-q">Rechercher</label><input id="pick-q" type="search" autocomplete="off" placeholder="Nom…"></div>
      <div class="fld"><label for="pick-g">Liste</label><select id="pick-g"><option value="">${esc(allLabel)}</option>${groups.map((g) => `<option value="${esc(g.id)}">${esc(g.label)}</option>`).join('')}</select></div>
    </div>
    ${hint ? `<p class="hint">${esc(hint)}</p>` : ''}
    <div class="pick-list" tabindex="0" aria-label="Liste">
      ${groups.map((g, gi) => `<fieldset class="pick-group" data-g="${esc(g.id)}"><legend>${esc(g.label)}</legend>
        ${g.items.map((it, ii) => `<label class="pick-item${it.taken ? ' taken' : ''}" data-n="${esc(norm(it.name))}"><input type="checkbox" value="${gi}:${ii}"${it.taken ? ' disabled' : ''}><span><b>${esc(it.name)}</b>${it.sub ? ` <small>${esc(it.sub)}</small>` : ''}${it.taken ? ' <small>(déjà ajouté)</small>' : ''}</span></label>`).join('')}
      </fieldset>`).join('')}
      <p class="empty" id="pick-none" hidden>Aucun résultat.</p>
    </div>
    <p class="hint" id="pick-count" aria-live="polite">Aucune sélection.</p>`;
  return openDialog({
    title, body,
    buttons: [{ label: 'Annuler', value: null }, { label: addLabel, cls: 'primary', value: (w) => {
      const sel = [...w.querySelectorAll('.pick-list input:checked')].map((i) => { const [gi, ii] = i.value.split(':').map(Number); return { group: groups[gi], item: groups[gi].items[ii] }; });
      return sel.length ? sel : undefined;
    } }],
    onOpen(w) {
      const q = w.querySelector('#pick-q'), g = w.querySelector('#pick-g');
      const filter = () => {
        const n = norm(q.value.trim()); let shown = 0;
        w.querySelectorAll('.pick-group').forEach((fs) => {
          let any = false;
          const gOk = !g.value || fs.dataset.g === g.value;
          fs.querySelectorAll('.pick-item').forEach((l) => { const ok = gOk && (!n || l.dataset.n.includes(n)); l.hidden = !ok; if (ok) { any = true; shown++; } });
          fs.hidden = !any;
        });
        w.querySelector('#pick-none').hidden = shown > 0;
      };
      q.addEventListener('input', filter); g.addEventListener('change', filter);
      w.querySelector('.pick-list').addEventListener('change', () => {
        const n = w.querySelectorAll('.pick-list input:checked').length;
        w.querySelector('#pick-count').textContent = n ? `${n} élément(s) sélectionné(s).` : 'Aucune sélection.';
      });
    },
  });
}
