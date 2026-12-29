// Persistance locale : IndexedDB (portraits en Blob), repli localStorage puis mémoire.
// Aucun envoi réseau.
import { uid, migrateDatabase } from './model.js';
import { mergeInto } from './sync.js';

const DB_NAME = 'grimoire-du-joueur';
const DB_VERSION = 1;
const LS_KEY = 'grimoire-du-joueur:db';
const LS_PORTRAIT = 'grimoire-du-joueur:portrait:';

function openIdb() {
  return new Promise((resolve, reject) => {
    let req;
    try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { reject(e); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('state')) db.createObjectStore('state');
      if (!db.objectStoreNames.contains('portraits')) db.createObjectStore('portraits');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB bloquée'));
  });
}

function tx(db, store, mode, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Transaction annulée'));
  });
}
const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

// L'application peut être ouverte dans plusieurs onglets ou fenêtres : chaque enregistrement porte une
// marque (rev). Si la marque enregistrée n'est pas la nôtre, un autre onglet a écrit entre-temps : on
// fusionne avec sa version (la plus récente de chaque élément) au lieu de l'écraser.
class IdbBackend {
  constructor(db) {
    this.db = db; this.kind = 'IndexedDB'; this.rev = undefined;
    this.onChange = null; // appelé quand un autre onglet vient d'enregistrer
    try { this.channel = new BroadcastChannel(DB_NAME); this.channel.onmessage = () => this.onChange?.(); } catch { /* non disponible */ }
  }
  // connexion fermée par le navigateur (longue mise en veille) : rouverte une fois
  async run(store, mode, fn) {
    try { return await tx(this.db, store, mode, fn); } catch (e) {
      if (e?.name !== 'InvalidStateError' && e?.name !== 'UnknownError') throw e;
      this.db = await openIdb();
      return tx(this.db, store, mode, fn);
    }
  }
  async load() {
    return this.run('state', 'readonly', (s) => { reqP(s.get('rev')).then((rev) => { this.rev = rev; }); return reqP(s.get('db')); });
  }
  // leaving : la page se ferme ; on écrit sans relire la marque, la réponse arriverait trop tard (les autres
  // onglets ont déjà transmis leurs modifications). commit() : validé tout de suite, pour la même raison.
  async save(data, { leaving = false } = {}) {
    const rev = uid();
    await this.run('state', 'readwrite', (s) => {
      const write = () => { s.put(data, 'db'); s.put(rev, 'rev'); s.transaction.commit?.(); };
      if (leaving) { write(); return; }
      s.get('rev').onsuccess = (e) => {
        if (e.target.result === this.rev) write();
        else s.get('db').onsuccess = (e2) => { if (e2.target.result) mergeInto(data, e2.target.result, { sameDevice: true }); write(); };
      };
    });
    this.rev = rev;
    this.channel?.postMessage(rev);
  }
  // intègre à « data » ce qu'un autre onglet a enregistré ; false si rien de nouveau
  async pull(data) {
    const [rev, stored] = await this.run('state', 'readonly', (s) => Promise.all([reqP(s.get('rev')), reqP(s.get('db'))]));
    if (rev === this.rev || !stored) return false;
    mergeInto(data, stored, { sameDevice: true });
    data.settings = stored.settings; data.lastBackupAt = stored.lastBackupAt;
    this.rev = rev;
    return true;
  }
  async getPortrait(id) { return this.run('portraits', 'readonly', (s) => reqP(s.get(id))); }
  async putPortrait(id, blob) { return this.run('portraits', 'readwrite', (s) => { s.put(blob, id); }); }
  async deletePortrait(id) { return this.run('portraits', 'readwrite', (s) => { s.delete(id); }); }
}

class LsBackend {
  constructor() { this.kind = 'localStorage'; }
  async load() {
    const t = localStorage.getItem(LS_KEY);
    try { return t ? JSON.parse(t) : null; } catch (e) { localStorage.setItem(LS_KEY + ':illisible', t); throw e; } // copie gardée avant toute réécriture
  }
  async save(data) { localStorage.setItem(LS_KEY, JSON.stringify(data)); }
  async getPortrait(id) { const d = localStorage.getItem(LS_PORTRAIT + id); return d ? dataUrlToBlob(d) : null; }
  async putPortrait(id, blob) { localStorage.setItem(LS_PORTRAIT + id, await blobToDataUrl(blob)); }
  async deletePortrait(id) { localStorage.removeItem(LS_PORTRAIT + id); }
}

class MemoryBackend {
  constructor() { this.kind = 'mémoire (non persistant)'; this.data = null; this.p = new Map(); }
  async load() { return this.data ? structuredClone(this.data) : null; }
  async save(d) { this.data = structuredClone(d); }
  async getPortrait(id) { return this.p.get(id) ?? null; }
  async putPortrait(id, b) { this.p.set(id, b); }
  async deletePortrait(id) { this.p.delete(id); }
}

// Séance passée sur le repli localStorage (IndexedDB indisponible ce jour-là) : ce qui y a été saisi
// rejoint la base principale, puis le repli est vidé. Une fiche vierge jamais touchée est laissée de côté.
async function recoverFallback(idb) {
  try {
    const ls = new LsBackend(), raw = await ls.load();
    if (!raw) return;
    const old = migrateDatabase(raw), db = migrateDatabase(await idb.load());
    old.characters = old.characters.filter((c) => c.identity.name || c.updatedAt !== c.createdAt);
    for (const c of old.characters) {
      const id = c.identity.portraitId, b = id && await ls.getPortrait(id);
      if (b) await idb.putPortrait(id, b);
    }
    mergeInto(db, old, { sameDevice: true });
    await idb.save(db);
    localStorage.removeItem(LS_KEY);
  } catch (e) { console.warn('Repli localStorage non repris', e); }
}

export async function openStorage() {
  try {
    if (globalThis.indexedDB) {
      const db = await openIdb();
      const b = new IdbBackend(db);
      await b.load(); // vérifie l'accès réel
      await recoverFallback(b);
      return b;
    }
  } catch (e) { console.warn('IndexedDB indisponible', e); }
  try {
    const k = LS_KEY + ':test';
    localStorage.setItem(k, '1'); localStorage.removeItem(k);
    return new LsBackend();
  } catch (e) { console.warn('localStorage indisponible', e); }
  return new MemoryBackend();
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl) {
  const [head, b64] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] || 'application/octet-stream';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

// Réduit une image importée (portrait) pour limiter la taille stockée.
export async function shrinkImage(file, max = 512) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(bmp, 0, 0, w, h);
    return await new Promise((res) => canvas.toBlob((b) => res(b || file), 'image/jpeg', 0.85));
  } catch { return file; }
}
