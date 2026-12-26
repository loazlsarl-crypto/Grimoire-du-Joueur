// Contexte partagé : état de l'application, persistance et historique.
// Le même objet « ctx » est passé à tous les écrans (render, outputs, mount, sync) et à toutes
// les actions : aucun écran ni aucune action n'importe le noyau.
import { getPath, setPath, uid, nowIso } from '../data/model.js';
import { toast } from '../ui/dialogs.js';

let saveTimer = null, saving = Promise.resolve(), dirty = false;

export const ctx = {
  db: null,            // base : personnages, plans, réglages
  storage: null,       // persistance (IndexedDB, localStorage ou mémoire)
  route: 'accueil',    // écran affiché
  routes: [],          // écrans déclarés (voir app.js)
  chapters: [],        // chapitres : regroupement des écrans dans les menus (voir app.js)
  ui: { secState: {}, mark: {}, lastPage: {} }, // état d'interface non enregistré (filtres, outil de dessin, dernier jet…)
  cloud: null,         // sauvegarde en ligne (voir cloud.js)
  onSaved: null,       // appelé après chaque enregistrement local réussi

  // personnage actif
  get c() { return ctx.db?.characters.find((c) => c.id === ctx.db.activeCharacterId) || null; },
  get storageKind() { return ctx.storage?.kind || '—'; },

  setStatus(kind, text) {
    const el = document.getElementById('save-status');
    el.dataset.state = kind;
    el.textContent = text;
  },

  // enregistrement différé
  save() {
    dirty = true;
    ctx.setStatus('pending', 'Modification…');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(ctx.flush, 350);
  },

  // enregistrement immédiat
  flush() {
    clearTimeout(saveTimer);
    if (!dirty) return saving;
    dirty = false;
    saving = saving.then(() => ctx.storage.save(ctx.db))
      .then(() => { ctx.setStatus('ok', 'Enregistré'); ctx.onSaved?.(); })
      .catch((e) => { console.error(e); dirty = true; ctx.setStatus('err', 'Erreur d’enregistrement'); });
    return saving;
  },

  // marque un personnage comme modifié et enregistre
  touch(c) { if (c) c.updatedAt = nowIso(); ctx.save(); },

  // historique des actions rapides ; changes : [{path, delta}] pour l'annulation
  addHistory(c, kind, label, changes = []) {
    const e = { id: uid(), at: nowIso(), kind, label, changes, undone: false };
    c.history.push(e);
    if (c.history.length > 300) c.history.splice(0, c.history.length - 300);
    return e;
  },

  undoEntry(c, e) {
    if (!e || e.undone) return false;
    for (const ch of e.changes) {
      if (getPath(c, ch.path) === undefined) { toast('Annulation impossible : l’élément a été supprimé.'); return false; }
    }
    for (const ch of e.changes) setPath(c, ch.path, (Number(getPath(c, ch.path)) || 0) - ch.delta);
    e.undone = true;
    ctx.addHistory(c, 'undo', `Annulé : ${e.label}`);
    return true;
  },

  // fournis par les autres modules du noyau au démarrage
  render: null,      // shell.js : redessine l'écran courant
  renderNav: null,   // shell.js : redessine la navigation
  refresh: null,     // shell.js : recalcule les valeurs affichées ([data-out])
  go: null,          // shell.js : change d'écran
  mark: null,        // shell.js : ouvre une section par son signet
  portraits: null,   // portraits.js
  portraitUrl: null, // portraits.js
  download: null,    // files.js
};
