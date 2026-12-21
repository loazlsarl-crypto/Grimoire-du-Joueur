// Portraits : blobs enregistrés à part, affichés par URL d'objet.
import { uid } from '../data/model.js';
import { ctx } from './context.js';

const urls = new Map();

export const portraits = {
  url(id) { return id ? urls.get(id) || null : null; },
  has(id) { return urls.has(id); },

  async load() {
    for (const c of ctx.db.characters) {
      const id = c.identity.portraitId;
      if (!id || urls.has(id)) continue;
      try { const b = await ctx.storage.getPortrait(id); if (b) urls.set(id, URL.createObjectURL(b)); } catch { /* portrait manquant */ }
    }
  },

  // enregistre un blob sous un nouvel identifiant
  async put(blob) {
    const id = uid();
    await ctx.storage.putPortrait(id, blob);
    urls.set(id, URL.createObjectURL(blob));
    return id;
  },

  async get(id) { return id ? ctx.storage.getPortrait(id).catch(() => null) : null; },

  async copy(id) {
    const b = await portraits.get(id);
    return b ? portraits.put(b) : null;
  },

  async dropIfUnused(id) {
    if (!id || ctx.db.characters.some((c) => c.identity.portraitId === id)) return;
    await ctx.storage.deletePortrait(id).catch(() => {});
    const u = urls.get(id); if (u) URL.revokeObjectURL(u);
    urls.delete(id);
  },
};

ctx.portraits = portraits;
ctx.portraitUrl = portraits.url;
