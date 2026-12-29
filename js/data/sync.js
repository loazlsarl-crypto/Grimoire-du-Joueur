// Synchronisation en ligne : fusion pure de deux bases (cet appareil et la copie en ligne).
// Règle : pour chaque personnage et chaque plan, la version modifiée le plus récemment l'emporte ;
// une suppression l'emporte sur toute version plus ancienne qu'elle. Si le même personnage a été modifié
// sur deux appareils entre deux synchronisations, seule la version la plus récente est gardée.
import { migrateDatabase, APP_ID, SCHEMA_VERSION } from './model.js';
import { normalizeMap } from './maps.js';

const newest = (a, b) => (String(a || '') >= String(b || '') ? a : b);

// Le portrait reste propre à chaque appareil : une fiche reçue garde celui d'ici.
const keepPortrait = (r, l) => ({ ...r, identity: { ...r.identity, portraitId: l.identity.portraitId } });

function mergeList(local, remote, deleted, adapt = (r) => r) {
  const byId = new Map(local.map((x) => [x.id, x]));
  const order = local.map((x) => x.id);
  for (const r of remote) {
    const l = byId.get(r.id);
    if (!l) { byId.set(r.id, r); order.push(r.id); } else if (String(r.updatedAt || '') > String(l.updatedAt || '')) byId.set(r.id, adapt(r, l));
  }
  return order.map((id) => byId.get(id)).filter((x) => !(deleted[x.id] && deleted[x.id] >= String(x.updatedAt || '')));
}

// Ce qui est enregistré en ligne : personnages, plans et suppressions (pas les réglages de l'appareil).
export function cloudPayload(db) {
  return { app: APP_ID, schemaVersion: SCHEMA_VERSION, characters: db.characters, maps: db.maps, deleted: db.deleted || {} };
}

// Base fusionnée : copie de la base locale où personnages, plans et suppressions intègrent la copie en ligne.
// sameDevice : la seconde base vient d'un autre onglet du même appareil (mêmes portraits).
export function mergeDatabases(local, remoteRaw, { sameDevice = false } = {}) {
  const remote = readRemote(remoteRaw);
  const out = structuredClone(local);
  const deleted = { ...(local.deleted || {}) };
  for (const [id, at] of Object.entries(remote.deleted)) deleted[id] = newest(deleted[id], at);
  out.deleted = deleted;
  out.characters = mergeList(local.characters, remote.characters, deleted, sameDevice ? undefined : keepPortrait);
  out.maps = mergeList(local.maps, remote.maps, deleted);
  if (!out.characters.some((c) => c.id === out.activeCharacterId)) out.activeCharacterId = out.characters.find((c) => !c.archived)?.id ?? out.characters[0]?.id ?? null;
  return out;
}

// Intègre une autre base à celle-ci, sur place.
export function mergeInto(db, other, options) {
  const merged = mergeDatabases(db, other, options);
  for (const k of ['characters', 'maps', 'deleted', 'activeCharacterId']) db[k] = merged[k];
}

// Copie en ligne relue comme une base (valeurs par défaut complétées, plans normalisés).
export function readRemote(remoteRaw) {
  const r = migrateDatabase(structuredClone(remoteRaw || {}));
  r.maps = r.maps.map(normalizeMap);
  return r;
}

// Même contenu synchronisé (personnages sans leur portrait, plans, suppressions) ? L'ordre des éléments et
// celui des clés ne comptent pas : le serveur (jsonb) range les clés à sa façon.
const byId = (list) => [...list].sort((a, b) => (a.id < b.id ? -1 : 1));
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const content = (d) => JSON.stringify(sorted([byId(d.characters).map((c) => keepPortrait(c, { identity: {} })), byId(d.maps), d.deleted || {}]));
export const sameData = (a, b) => content(a) === content(b);
