// Sauvegarde en ligne : connexion, création de compte, mot de passe, synchronisation.
import { toast, confirmDialog } from '../ui/dialogs.js';

const val = (id) => document.getElementById(id)?.value.trim() || '';

// Exécute une opération du compte en affichant l'erreur éventuelle sous le formulaire.
async function run(ctx, fn) {
  const cloud = ctx.cloud;
  if (cloud.busy) { toast('Synchronisation en cours : réessayez dans un instant.'); return; }
  try { await fn(cloud); } catch (e) { cloud.message = e.message; cloud.state = cloud.connected ? 'err' : 'out'; }
  ctx.render();
}

function credentials() {
  const email = val('cloud-email'), password = document.getElementById('cloud-password')?.value || '';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('Saisissez une adresse e-mail valide.'); return null; }
  if (password.length < 6) { toast('Mot de passe : 6 caractères au minimum.'); return null; }
  return { email, password };
}

export const actions = {
  'cloud-login'(_b, ctx) { const c = credentials(); if (c) run(ctx, (cl) => cl.signIn(c.email, c.password)); },
  'cloud-signup'(_b, ctx) { const c = credentials(); if (c) run(ctx, (cl) => cl.signUp(c.email, c.password)); },
  'cloud-recover'(_b, ctx) {
    const email = val('cloud-email');
    if (!email) { toast('Saisissez d’abord votre adresse e-mail.'); return; }
    run(ctx, (cl) => cl.recover(email));
  },
  'cloud-new-password'(_b, ctx) {
    const p = document.getElementById('cloud-new-password')?.value || '';
    if (p.length < 6) { toast('Mot de passe : 6 caractères au minimum.'); return; }
    run(ctx, (cl) => cl.changePassword(p));
  },
  'cloud-sync'(_b, ctx) { run(ctx, (cl) => cl.syncNow()); },
  async 'cloud-logout'(_b, ctx) {
    if (!(await confirmDialog('Se déconnecter ?', 'Les personnages restent sur cet appareil, mais ne sont plus synchronisés tant que vous n’êtes pas reconnecté.', { ok: 'Se déconnecter' }))) return;
    run(ctx, (cl) => cl.signOut());
  },
};
