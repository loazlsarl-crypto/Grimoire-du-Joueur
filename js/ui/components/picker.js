// Boîte de choix dans une liste : recherche, filtre par groupe, cases à cocher.
import { esc } from '../dom.js';
import { openDialog } from '../dialogs.js';

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// groups : [{id, label, source?, items:[{name, sub, taken}]}]. Retourne [{group, item}] ou null.
// sources : [{id, label}] pour choisir les tableaux d'une source (ex. Mon livre / OSRIC) ; source : celle affichée d'abord.
export function pickDialog({ title, groups, addLabel = 'Ajouter la sélection', hint = '', allLabel = 'Toutes les listes', sources = null, source = '' }) {
  const srcSwitch = sources ? `<div class="seg pick-src" role="radiogroup" aria-label="Source des tableaux">${sources.map((s) => `<label><input type="radio" name="pick-src" value="${esc(s.id)}"${s.id === source ? ' checked' : ''}><span>${esc(s.label)}</span></label>`).join('')}</div>` : '';
  const body = `${srcSwitch}
    <div class="grid g2 pick-head">
      <div class="fld"><label for="pick-q">Rechercher</label><input id="pick-q" type="search" autocomplete="off" placeholder="Nom…"></div>
      <div class="fld"><label for="pick-g">Liste</label><select id="pick-g"><option value="">${esc(allLabel)}</option>${groups.map((g) => `<option value="${esc(g.id)}" data-src="${esc(g.source || '')}">${esc(g.label)}</option>`).join('')}</select></div>
    </div>
    ${hint ? `<p class="hint">${esc(hint)}</p>` : ''}
    <div class="pick-list" tabindex="0" aria-label="Liste">
      ${groups.map((g, gi) => `<fieldset class="pick-group" data-g="${esc(g.id)}" data-src="${esc(g.source || '')}"><legend>${esc(g.label)}</legend>
        ${g.items.map((it, ii) => `<label class="pick-item${it.taken ? ' taken' : ''}" data-n="${esc(norm(it.name))}"><input type="checkbox" value="${gi}:${ii}"${it.taken ? ' disabled' : ''}><span><b>${esc(it.name)}</b>${it.sub ? ` <small>${esc(it.sub)}</small>` : ''}${it.taken ? ' <small>(déjà ajouté)</small>' : ''}</span></label>`).join('')}
      </fieldset>`).join('')}
      <p class="empty" id="pick-none" hidden>Aucun résultat.</p>
    </div>
    <p class="hint" id="pick-count" aria-live="polite">Aucune sélection.</p>`;
  // Seules les cases de la source affichée comptent : changer de source n'ajoute pas l'autre.
  // (Une recherche ou un filtre de liste, eux, ne retirent pas les cases déjà cochées.)
  const srcOf = (w) => w.querySelector('input[name="pick-src"]:checked')?.value || '';
  const checked = (w) => [...w.querySelectorAll('.pick-list input:checked')].filter((i) => !sources || i.closest('.pick-group').dataset.src === srcOf(w));
  return openDialog({
    title, body,
    buttons: [{ label: 'Annuler', value: null }, { label: addLabel, cls: 'primary', value: (w) => {
      const sel = checked(w).map((i) => { const [gi, ii] = i.value.split(':').map(Number); return { group: groups[gi], item: groups[gi].items[ii] }; });
      return sel.length ? sel : undefined;
    } }],
    onOpen(w) {
      const q = w.querySelector('#pick-q'), g = w.querySelector('#pick-g');
      const srcOk = (el) => !sources || el.dataset.src === srcOf(w);
      const count = () => {
        const n = checked(w).length;
        w.querySelector('#pick-count').textContent = n ? `${n} élément(s) sélectionné(s).` : 'Aucune sélection.';
      };
      const filter = () => {
        const n = norm(q.value.trim()); let shown = 0;
        g.querySelectorAll('option[data-src]').forEach((o) => { o.hidden = o.disabled = !srcOk(o); });
        if (g.selectedOptions[0]?.disabled) g.value = '';
        w.querySelectorAll('.pick-group').forEach((fs) => {
          let any = false;
          const gOk = srcOk(fs) && (!g.value || fs.dataset.g === g.value);
          fs.querySelectorAll('.pick-item').forEach((l) => { const ok = gOk && (!n || l.dataset.n.includes(n)); l.hidden = !ok; if (ok) { any = true; shown++; } });
          fs.hidden = !any;
        });
        w.querySelector('#pick-none').hidden = shown > 0;
      };
      q.addEventListener('input', filter); g.addEventListener('change', filter);
      w.querySelectorAll('input[name="pick-src"]').forEach((r) => r.addEventListener('change', () => { filter(); count(); }));
      w.querySelector('.pick-list').addEventListener('change', count);
      filter();
    },
  });
}
