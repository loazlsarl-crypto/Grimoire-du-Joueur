// Sauvegarde en ligne (Supabase, API REST, sans bibliothèque) : compte e-mail + mot de passe,
// puis synchronisation automatique des personnages et des plans entre les appareils du compte.
import { ctx } from './context.js';
import { CLOUD_CONFIG } from '../data/cloud-config.js';
import { mergeDatabases, cloudPayload, sameData, readRemote } from '../data/sync.js';
import { nowIso } from '../data/model.js';

const SESSION_KEY = 'grimoire-cloud-session';
const CONFIG_KEY = 'grimoire-cloud-config'; // autre projet Supabase (facultatif)
const TABLE = 'grimoire_saves';

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
};

// Messages du serveur traduits pour le joueur.
const MESSAGES = [
  [/invalid login credentials/i, 'E-mail ou mot de passe incorrect.'],
  [/email not confirmed/i, 'Adresse e-mail pas encore confirmée : ouvrez le lien reçu par e-mail.'],
  [/already registered|already been registered|user_already_exists/i, 'Un compte existe déjà avec cette adresse : connectez-vous.'],
  [/password should be at least|weak.?password/i, 'Mot de passe trop court : 6 caractères au minimum.'],
  [/unable to validate email|invalid.*email|email.*invalid/i, 'Adresse e-mail invalide.'],
  [/rate limit|too many/i, 'Trop de tentatives : réessayez dans quelques minutes.'],
  [/jwt expired|invalid jwt|refresh token/i, 'Session expirée : reconnectez-vous.'],
  [/failed to fetch|networkerror|load failed/i, 'Pas de connexion au serveur.'],
];
const french = (msg) => (MESSAGES.find(([re]) => re.test(msg))?.[1]) || msg;

export const cloud = {
  state: 'off',     // off (non configuré) · out (déconnecté) · sync · ok · err · offline
  message: '',
  lastSync: null,
  busy: false,
  get config() { const o = store.get(CONFIG_KEY); return o?.url && o?.key ? o : CLOUD_CONFIG; },
  get configured() { return !!(this.config.url && this.config.key); },
  get session() { return store.get(SESSION_KEY); },
  get email() { return this.session?.user?.email || ''; },
  get connected() { return !!this.session?.access_token; },
};
ctx.cloud = cloud;

function set(state, message = '') {
  cloud.state = state; cloud.message = message;
  if (ctx.route === 'sauvegardes') ctx.render();
}

async function request(path, { method = 'GET', body, auth = true, headers = {} } = {}) {
  const { url, key } = cloud.config;
  const token = auth && cloud.session?.access_token;
  let res;
  try {
    res = await fetch(url.replace(/\/+$/, '') + path, {
      method,
      headers: { apikey: key, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) { const err = new Error(french(e.message || 'Failed to fetch')); err.offline = true; throw err; }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = (data && (data.msg || data.error_description || data.message || data.error_code || data.error)) || `Erreur ${res.status}`;
    const err = new Error(french(String(msg))); err.status = res.status; throw err;
  }
  return data;
}

function keepSession(s) {
  if (!s?.access_token) return false;
  const expires = s.expires_at || Math.floor(Date.now() / 1000) + Number(s.expires_in || 3600);
  store.set(SESSION_KEY, { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: expires, user: { id: s.user?.id, email: s.user?.email } });
  return true;
}

// Jeton valable au moins une minute encore ; sinon renouvelé (ou session close si refusée).
async function fresh() {
  const s = cloud.session;
  if (!s) throw new Error('Non connecté.');
  if (s.expires_at * 1000 > Date.now() + 60000) return;
  try {
    keepSession(await request('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token }, auth: false }));
  } catch (e) {
    if (!e.offline) { store.set(SESSION_KEY, null); set('out', 'Session expirée : reconnectez-vous.'); }
    throw e;
  }
}

// les liens reçus par e-mail s'ouvrent dans le navigateur : depuis l'application Android, ils mènent au site
const siteUrl = () => (window.GrimoireAndroid ? 'https://loazlsarl-crypto.github.io/Grimoire-du-Joueur/' : location.href.split('#')[0]);

export async function signIn(email, password) {
  keepSession(await request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, auth: false }));
  set('sync', 'Connecté.');
  await syncNow();
}

// Création de compte : connecté tout de suite, ou après confirmation par e-mail selon le projet.
export async function signUp(email, password) {
  const r = await request(`/auth/v1/signup?redirect_to=${encodeURIComponent(siteUrl())}`, { method: 'POST', body: { email, password }, auth: false });
  if (keepSession(r)) { set('sync', 'Compte créé.'); await syncNow(); return 'session'; }
  set('out', `Compte créé : ouvrez le lien de confirmation envoyé à ${email}, puis connectez-vous.`);
  return 'confirm';
}

export async function recover(email) {
  await request(`/auth/v1/recover?redirect_to=${encodeURIComponent(siteUrl())}`, { method: 'POST', body: { email }, auth: false });
  set(cloud.connected ? cloud.state : 'out', `Si un compte existe pour ${email}, un lien pour changer le mot de passe vient d’être envoyé.`);
}

export async function changePassword(password) {
  await fresh();
  await request('/auth/v1/user', { method: 'PUT', body: { password } });
  ctx.ui.cloudRecovery = false;
  set('ok', 'Mot de passe modifié.');
}

export async function signOut() {
  try { await request('/auth/v1/logout', { method: 'POST' }); } catch { /* déconnexion locale quoi qu'il arrive */ }
  store.set(SESSION_KEY, null);
  set('out', 'Déconnecté. Les données restent sur cet appareil.');
}

// Retour d'un lien reçu par e-mail (confirmation, mot de passe) : #access_token=…&refresh_token=…&type=…
export function captureRedirect() {
  const h = location.hash.replace(/^#/, '');
  if (!/(^|&)(access_token|error_description)=/.test(h)) return false;
  const p = new URLSearchParams(h);
  history.replaceState(null, '', location.pathname + location.search + '#sauvegardes');
  if (p.get('error_description')) { cloud.message = french(p.get('error_description')); return true; }
  keepSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_at: Number(p.get('expires_at')) || undefined, expires_in: p.get('expires_in') });
  if (p.get('type') === 'recovery') ctx.ui.cloudRecovery = true;
  cloud.message = p.get('type') === 'recovery' ? 'Choisissez votre nouveau mot de passe.' : 'Adresse confirmée : vous êtes connecté.';
  return true;
}

async function whoAmI() {
  const s = cloud.session;
  if (s && !s.user?.id) { const u = await request('/auth/v1/user'); keepSession({ ...s, user: u }); }
}

let applying = false, again = false, timer = null;

// Synchronisation : lit la copie en ligne, fusionne, met à jour cet appareil et la copie en ligne.
export async function syncNow() {
  if (!cloud.configured || !cloud.connected || !ctx.db) return;
  if (cloud.busy) { again = true; return; }
  cloud.busy = true;
  set('sync', 'Synchronisation…');
  try {
    await fresh(); await whoAmI();
    const uid = cloud.session.user.id;
    const rows = await request(`/rest/v1/${TABLE}?select=data,updated_at&user_id=eq.${encodeURIComponent(uid)}`);
    const remote = rows?.[0]?.data || null;
    const merged = remote ? mergeDatabases(ctx.db, remote) : ctx.db;
    if (merged !== ctx.db && !sameData(merged, ctx.db)) {
      for (const k of ['characters', 'maps', 'deleted', 'activeCharacterId']) ctx.db[k] = merged[k];
      applying = true; ctx.save(); applying = false;
      ctx.render();
    }
    if (!remote || !sameData(ctx.db, readRemote(remote))) {
      await request(`/rest/v1/${TABLE}`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: { user_id: uid, data: cloudPayload(ctx.db), updated_at: nowIso() } });
    }
    cloud.lastSync = nowIso();
    cloud.busy = false;
    set('ok', '');
  } catch (e) {
    cloud.busy = false;
    if (cloud.connected) set(e.offline ? 'offline' : 'err', e.message);
  } finally {
    cloud.busy = false;
    if (again) { again = false; schedule(500); }
  }
}

// Après chaque enregistrement local : envoi groupé quelques secondes plus tard.
export function schedule(ms = 2500) {
  if (applying || !cloud.configured || !cloud.connected) return;
  clearTimeout(timer); timer = setTimeout(syncNow, ms);
}

Object.assign(cloud, { signIn, signUp, recover, changePassword, signOut, syncNow });

export function startCloud() {
  if (!cloud.configured) { cloud.state = 'off'; return; }
  cloud.state = cloud.connected ? 'ok' : 'out';
  ctx.onSaved = () => schedule();
  addEventListener('online', () => syncNow());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
  if (cloud.connected) syncNow();
}
