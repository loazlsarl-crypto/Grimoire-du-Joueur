// Fichiers sortants : téléchargement, avec repli sur une boîte « copier ».
import { esc } from '../ui/dom.js';
import { openDialog, toast } from '../ui/dialogs.js';
import { ctx } from './context.js';

// Application Android (android/) : le téléphone propose où enregistrer le fichier.
const android = () => window.GrimoireAndroid;
const toBase64 = (blob) => new Promise((done, fail) => {
  const r = new FileReader();
  r.onload = () => done(String(r.result).split(',')[1] || '');
  r.onerror = () => fail(r.error);
  r.readAsDataURL(blob);
});
async function saveOnAndroid(name, blob) {
  const base64 = await toBase64(blob);
  const state = await new Promise((done) => { window.grimoireSaved = done; android().save(name, blob.type || 'application/octet-stream', base64); });
  return state === 'cancel' ? null : state === 'ok';
}

// Retourne true si le téléchargement a pu être lancé de façon fiable, false s'il a échoué, null si le joueur a annulé.
export async function download(name, data) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/json' });
  if (android()) { try { return await saveOnAndroid(name, blob); } catch (e) { console.warn(e); return false; } }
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

// Ouvre la boîte d'impression ; retourne false si l'application ne peut pas savoir si elle s'est ouverte.
export function printPage(title) {
  if (android()) { android().print(title); return true; }
  try { window.print(); } catch { /* bloqué */ }
  return false;
}

ctx.download = download;
ctx.printPage = printPage;
