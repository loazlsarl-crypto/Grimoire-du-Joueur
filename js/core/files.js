// Fichiers sortants : téléchargement, avec repli sur une boîte « copier ».
import { esc } from '../ui/dom.js';
import { openDialog, toast } from '../ui/dialogs.js';
import { ctx } from './context.js';

// Retourne true si le téléchargement a pu être lancé de façon fiable.
export async function download(name, data) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/json' });
  try {
    if (window.claude?.use) {
      const d = await Promise.race([window.claude.use('downloads'), new Promise((r) => setTimeout(() => r(null), 3000))]);
      if (d) { await d.save({ filename: name, data }); return true; }
    }
  } catch (e) { console.warn(e); }
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return !window.claude || data instanceof Blob; // dans un cadre restreint, proposer aussi la copie
  } catch { return false; }
}

export function showText(title, text) {
  openDialog({
    title, body: `<textarea class="mono" rows="10" readonly aria-label="JSON exporté">${esc(text)}</textarea>`,
    buttons: [{ label: 'Fermer', value: null }, { label: 'Copier', cls: 'primary', value: (w) => {
      const ta = w.querySelector('textarea'); ta.select();
      navigator.clipboard?.writeText(text).then(() => toast('Copié.'), () => { try { document.execCommand('copy'); toast('Copié.'); } catch { toast('Sélectionnez et copiez le texte.'); } });
      return undefined;
    } }],
  });
}

ctx.download = download;
