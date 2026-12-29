// Grimoire du joueur – point d'entrée : déclare les écrans, enregistre les actions, démarre.
//
//   js/data       modèle, listes de la table, tableaux du livre, stockage (aucun accès au DOM)
//   js/rules      calculs purs
//   js/core       contexte partagé (ctx), rendu, liaison des champs, répartiteur d'événements
//   js/actions    ce que font les boutons, par domaine : (élément, ctx)
//   js/ui         affichage : écrans (views), fragments partagés (components), dialogues, impression
import { migrateDatabase, newCharacter, newDatabase, classMagic } from './data/model.js';
import { normalizeMap } from './data/maps.js';
import { captureRedirect, startCloud } from './core/cloud.js';
import { openStorage } from './data/storage.js';
import { esc } from './ui/dom.js';
import { ctx } from './core/context.js';
import { portraits } from './core/portraits.js';
import './core/files.js';
import { setRoutes, onHash, main } from './core/shell.js';
import { register, start } from './core/events.js';
import { ACTION_MODULES } from './actions/index.js';
import * as home from './ui/views/home.js';
import * as character from './ui/views/character.js';
import * as combat from './ui/views/combat.js';
import * as inventory from './ui/views/inventory.js';
import * as skills from './ui/views/skills.js';
import * as classtab from './ui/views/classtab.js';
import * as journal from './ui/views/journal.js';
import * as play from './ui/views/play.js';
import * as maps from './ui/views/maps.js';
import * as studio from './ui/views/studio.js';
import * as saves from './ui/views/saves.js';

// needsChar: false → écran utilisable sans personnage ; noHead → l'écran dessine son propre en-tête ;
// parent → fenêtre ouverte depuis un autre écran, absente des menus ; short → nom court (onglets du téléphone).
setRoutes([
  { id: 'accueil', label: 'Personnages', icon: 'home', view: home, needsChar: false },
  { id: 'fiche', label: 'Personnage', short: 'Fiche', icon: 'user', view: character },
  { id: 'combat', label: 'Combat', icon: 'sword', view: combat },
  { id: 'sac', label: 'Équipement', icon: 'bag', view: inventory },
  { id: 'competences', label: 'Compétences', icon: 'star', view: skills },
  { id: 'classe', label: 'Classe', labelFor: (c) => (c && classMagic(c.identity.cls).length ? 'Grimoire' : 'Classe'), icon: 'book', view: classtab },
  { id: 'journal', label: 'Journal', icon: 'scroll', view: journal },
  { id: 'partie', label: 'Mode Partie', short: 'Partie', icon: 'die', view: play, noHead: true },
  { id: 'plans', label: 'Plans', icon: 'map', view: maps, needsChar: false },
  { id: 'atelier', label: 'Atelier de plans', icon: 'map', view: studio, needsChar: false, parent: 'plans' },
  { id: 'sauvegardes', label: 'Sauvegardes', icon: 'save', view: saves, needsChar: false },
], [
  // chapitres du grimoire, dans l'ordre des menus ; icon → bouton de la barre du bas ; labelFor → nom selon la classe
  { id: 'perso', label: 'Personnage', icon: 'user', pages: ['partie', 'fiche', 'competences'] },
  { id: 'equipement', label: 'Équipement', icon: 'bag', pages: ['sac'] },
  { id: 'grimoire', label: 'Grimoire', icon: 'book', pages: ['classe'] },
  { id: 'combat', label: 'Combat', icon: 'swords', pages: ['combat'] },
  { id: 'journal', label: 'Journal', icon: 'scroll', pages: ['journal', 'plans'] },
  { id: 'reglages', label: 'Personnages et sauvegardes', pages: ['accueil', 'sauvegardes'] },
]);

for (const mod of Object.values(ACTION_MODULES)) register(mod);
start();
window.__grimoire = ctx; // accès pour les tests automatisés

async function boot() {
  try {
    ctx.storage = await openStorage();
    let raw;
    // lecture impossible : on s'arrête là, une fiche vierge remplacerait les données enregistrées
    try { raw = await ctx.storage.load(); } catch (e) { ctx.setStatus('err', 'Erreur de lecture'); throw new Error(`lecture des données impossible (${e.message}). Rien n’a été effacé : fermez puis rouvrez l’application.`); }
    ctx.db = raw ? migrateDatabase(raw) : newDatabase();
    ctx.db.maps = ctx.db.maps.map(normalizeMap);
    let first = false;
    if (!ctx.db.characters.length) { // première ouverture : une fiche vierge prête à remplir
      const c = newCharacter();
      ctx.db.characters.push(c);
      ctx.db.activeCharacterId = c.id;
      first = true;
      await ctx.storage.save(ctx.db).catch(() => {});
    }
    try { ctx.ui.mapId = sessionStorage.getItem('grimoire-plan'); } catch { /* cadre sans stockage */ }
    await portraits.load();
    // autre onglet ou fenêtre : ses modifications arrivent ici, au lieu de se faire écraser
    ctx.storage.onChange = async () => { if (await ctx.storage.pull(ctx.db)) { await portraits.load(); ctx.render(); } };
    ctx.setStatus('ok', ctx.storage.kind.startsWith('mémoire') ? 'Non persistant' : 'Enregistré');
    captureRedirect(); // retour d'un lien de confirmation ou de mot de passe reçu par e-mail
    if (first && !location.hash) location.replace('#fiche');
    onHash();
    startCloud();
  } catch (e) {
    console.error(e);
    main().innerHTML = `<div class="banner err">Impossible de démarrer : ${esc(e.message)}</div>`;
  }
  if ('serviceWorker' in navigator && !window.GrimoireAndroid && ( // l'APK contient déjà tous les fichiers
    location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    // nouvelle version installée pendant que l'application est ouverte : on enregistre, puis on recharge
    // pour l'utiliser tout de suite (sinon elle ne servirait qu'au lancement suivant)
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', async () => {
      if (!hadController || reloading) return;
      reloading = true;
      await ctx.flush();
      // enregistrement impossible : recharger perdrait la saisie ; la nouvelle version servira au prochain lancement
      if (document.getElementById('save-status').dataset.state === 'err') { reloading = false; return; }
      location.reload();
    });
    navigator.serviceWorker.register('service-worker.js').then((reg) => {
      // application installée laissée en arrière-plan : vérifier la version à chaque retour
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => { /* cadre sans service worker */ });
  }
}

boot();
