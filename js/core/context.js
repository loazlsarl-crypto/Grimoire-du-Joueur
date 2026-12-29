// Contexte partagé : état de l'application, persistance et historique.
// Le même objet « ctx » est passé à tous les écrans (render, outputs, mount, sync) et à toutes
// les actions : aucun écran ni aucune action n'importe le noyau.
import { getPath, setPath, uid, nowIso, nextStamp } from '../data/model.js';
import { applyHp } from '../rules/calc.js';
import { toast } from '../ui/dialogs.js';

let saveTimer = null, saving = Promise.resolve(), dirty = false, writing = 0;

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
    saveTimer = setTimeout(() => ctx.flush(), 350);
  },

  // enregistrement immédiat ; leaving : la page se ferme, on n'attend pas l'enregistrement en cours
  flush(leaving = false) {
    clearTimeout(saveTimer);
    if (!dirty && !(leaving && writing)) return saving;
    dirty = false; writing++;
    const write = () => ctx.storage.save(ctx.db, { leaving });
    saving = (leaving ? write() : saving.then(write))
      .then(() => { ctx.setStatus('ok', 'Enregistré'); ctx.onSaved?.(); })
      .catch((e) => { console.error(e); dirty = true; ctx.setStatus('err', 'Erreur d’enregistrement'); })
      .finally(() => { writing--; });
    return saving;
  },

  // marque un personnage comme modifié et enregistre
  touch(c) { if (c) c.updatedAt = nextStamp(c.updatedAt); ctx.save(); },

  // historique des actions rapides ; changes : [{path, delta, from, to}] pour l'annulation.
  // from/to (facultatifs) : valeurs avant et après, pour rendre la valeur exacte (vide compris) si rien n'a changé depuis.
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
    const values = e.changes.map((ch) => {
      const cur = getPath(c, ch.path);
      if ('from' in ch && cur === ch.to) return ch.from;
      if (!ch.delta) return cur;
      // PV modifiés entre-temps : mêmes limites que des soins ou des dégâts (maximum, plancher)
      if (ch.path === 'combat.hpCur') return applyHp(c.combat, ch.delta < 0 ? 'heal' : 'damage', ch.delta, ctx.db.settings).after;
      return (Number(cur) || 0) - ch.delta;
    });
    if (e.changes.some((ch, i) => ch.path !== 'combat.hpCur' && values[i] < 0)) { toast('Annulation impossible : la valeur a changé depuis et deviendrait négative.'); return false; }
    e.changes.forEach((ch, i) => setPath(c, ch.path, values[i]));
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
