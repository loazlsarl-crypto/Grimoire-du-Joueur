// Synchronisation en ligne : fusion pure de deux bases (cet appareil et la copie en ligne).
// Règle : pour chaque personnage et chaque plan, la version modifiée le plus récemment l'emporte ;
// une suppression l'emporte sur toute version plus ancienne qu'elle. Rien n'est jamais perdu sans
// une suppression explicite.
import { migrateDatabase, APP_ID, SCHEMA_VERSION } from './model.js';
import { normalizeMap } from './maps.js';

const newest = (a, b) => (String(a || '') >= String(b || '') ? a : b);

function mergeList(local, remote, deleted) {
  const byId = new Map(local.map((x) => [x.id, x]));
  const order = local.map((x) => x.id);
  for (const r of remote) {
    const l = byId.get(r.id);
    if (!l) { byId.set(r.id, r); order.push(r.id); } else if (String(r.updatedAt || '') > String(l.updatedAt || '')) byId.set(r.id, r);
  }
  return order.map((id) => byId.get(id)).filter((x) => !(deleted[x.id] && deleted[x.id] >= String(x.updatedAt || '')));
}

// Ce qui est enregistré en ligne : personnages, plans et suppressions (pas les réglages de l'appareil).
export function cloudPayload(db) {
  return { app: APP_ID, schemaVersion: SCHEMA_VERSION, characters: db.characters, maps: db.maps, deleted: db.deleted || {} };
}

// Base fusionnée : copie de la base locale où personnages, plans et suppressions intègrent la copie en ligne.
export function mergeDatabases(local, remoteRaw) {
  const remote = readRemote(remoteRaw);
  const out = structuredClone(local);
  const deleted = { ...(local.deleted || {}) };
  for (const [id, at] of Object.entries(remote.deleted)) deleted[id] = newest(deleted[id], at);
  out.deleted = deleted;
  out.characters = mergeList(local.characters, remote.characters, deleted);
  out.maps = mergeList(local.maps, remote.maps, deleted);
  if (!out.characters.some((c) => c.id === out.activeCharacterId)) out.activeCharacterId = out.characters.find((c) => !c.archived)?.id ?? out.characters[0]?.id ?? null;
  return out;
}

// Copie en ligne relue comme une base (valeurs par défaut complétées, plans normalisés).
export function readRemote(remoteRaw) {
  const r = migrateDatabase(structuredClone(remoteRaw || {}));
  r.maps = r.maps.map(normalizeMap);
  return r;
}

// Même contenu synchronisé (personnages, plans, suppressions), quel que soit l'ordre ?
const byId = (list) => [...list].sort((a, b) => (a.id < b.id ? -1 : 1));
const sorted = (o) => Object.fromEntries(Object.entries(o || {}).sort());
export const sameData = (a, b) => JSON.stringify([byId(a.characters), byId(a.maps), sorted(a.deleted)]) === JSON.stringify([byId(b.characters), byId(b.maps), sorted(b.deleted)]);
