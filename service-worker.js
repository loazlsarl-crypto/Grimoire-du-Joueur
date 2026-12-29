// Service worker : cache local versionné des ressources statiques (fonctionnement hors réseau).
const VERSION = 'grimoire-v1.26.0';
const ASSETS = [
  './', './index.html', './styles.css', './manifest.webmanifest',
  './js/actions/backup.js',
  './js/actions/characters.js',
  './js/actions/combat.js',
  './js/actions/dice.js',
  './js/actions/index.js',
  './js/actions/inventory.js',
  './js/actions/magic.js',
  './js/actions/maps.js',
  './js/actions/navigation.js',
  './js/actions/rows.js',
  './js/actions/sheet.js',
  './js/actions/cloud.js',
  './js/app.js',
  './js/core/context.js',
  './js/core/events.js',
  './js/core/fields.js',
  './js/core/files.js',
  './js/core/portraits.js',
  './js/core/shell.js',
  './js/core/cloud.js',
  './js/data/catalog.js',
  './js/data/maps.js',
  './js/data/mapedit.js',
  './js/data/ambiences.js',
  './js/data/model.js',
  './js/data/rulebook.js',
  './js/data/osric.js',
  './js/data/storage.js',
  './js/data/cloud-config.js',
  './js/data/sync.js',
  './js/rules/calc.js',
  './js/ui/components/dice.js',
  './js/ui/components/spellart.js',
  './js/ui/components/history.js',
  './js/ui/components/hp.js',
  './js/ui/components/languages.js',
  './js/ui/components/mapcanvas.js',
  './js/ui/components/mapeditor.js',
  './js/ui/components/mapprops.js',
  './js/ui/components/textures.js',
  './js/ui/components/picker.js',
  './js/ui/components/roll.js',
  './js/ui/components/spells.js',
  './js/ui/dialogs.js',
  './js/ui/dom.js',
  './js/ui/print.js',
  './js/ui/views/character.js',
  './js/ui/views/classtab.js',
  './js/ui/views/combat.js',
  './js/ui/views/home.js',
  './js/ui/views/inventory.js',
  './js/ui/views/journal.js',
  './js/ui/views/maps.js',
  './js/ui/views/studio.js',
  './js/ui/views/play.js',
  './js/ui/views/saves.js',
  './js/ui/views/skills.js',
  './fonts/vollkorn-400.woff2', './fonts/vollkorn-600.woff2', './fonts/vollkorn-700.woff2', './fonts/charm-400.woff2', './fonts/charm-700.woff2',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './textures/page-light.webp', './textures/card-light.webp', './textures/page-dark.webp', './textures/card-dark.webp', './textures/leather.webp', './textures/tile-light.webp', './textures/button-wax.webp',
  './textures/books/cleric.webp', './textures/books/druid.webp', './textures/books/illusionist.webp', './textures/books/mage.webp', './textures/books/paladin.webp', './textures/books/ranger.webp',
  './textures/plans/dungeon-floor.webp', './textures/plans/dungeon-wall.webp', './textures/plans/dungeon-rock.webp', './textures/plans/dungeon-door.webp', './textures/plans/dungeon-water.webp',
  './textures/corner-tl-light.webp', './textures/corner-tr-light.webp', './textures/corner-tl-dark.webp', './textures/corner-tr-dark.webp',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))) /* jamais le cache HTTP : sinon d'anciens fichiers */).then(() => self.skipWaiting()));
});

// Efface nos anciens caches seulement : ceux d'un autre site du même domaine (GitHub Pages) ne nous appartiennent pas.
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('grimoire-v') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Cache d'abord pour les ressources de l'application, réseau en secours.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
