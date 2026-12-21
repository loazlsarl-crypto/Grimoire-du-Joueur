// Persistance locale : IndexedDB (portraits en Blob), repli localStorage puis mémoire.
// Aucun envoi réseau.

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

class IdbBackend {
  constructor(db) { this.db = db; this.kind = 'IndexedDB'; }
  async load() { return tx(this.db, 'state', 'readonly', (s) => reqP(s.get('db'))); }
  async save(data) { return tx(this.db, 'state', 'readwrite', (s) => { s.put(data, 'db'); }); }
  async getPortrait(id) { return tx(this.db, 'portraits', 'readonly', (s) => reqP(s.get(id))); }
  async putPortrait(id, blob) { return tx(this.db, 'portraits', 'readwrite', (s) => { s.put(blob, id); }); }
  async deletePortrait(id) { return tx(this.db, 'portraits', 'readwrite', (s) => { s.delete(id); }); }
}

class LsBackend {
  constructor() { this.kind = 'localStorage'; }
  async load() { const t = localStorage.getItem(LS_KEY); return t ? JSON.parse(t) : null; }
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

export async function openStorage() {
  try {
    if (globalThis.indexedDB) {
      const db = await openIdb();
      const b = new IdbBackend(db);
      await b.load(); // vérifie l'accès réel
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
