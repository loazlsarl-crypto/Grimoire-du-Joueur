# Grimoire du joueur

Application web personnelle de fiches de personnage pour vos parties de jeu de rôle fantasy
(2e édition), en français. Neuf classes : guerrier, paladin, rôdeur, voleur, assassin, mage,
illusionniste, clerc et druide. Fonctionne sur
Android et ordinateur, hors réseau, sans compte (une sauvegarde en ligne est proposée, facultative).

> Application personnelle non officielle. Les règles restent celles de votre MJ : les tableaux d’armes et les
> listes de sorts servent seulement à pré-remplir des lignes modifiables. Les calculs se limitent à des additions
> transparentes (avec le détail affiché) et chaque valeur calculée accepte une correction manuelle.

## Démarrage

Aucune installation ni dépendance. Il faut seulement servir le dossier en HTTP (les modules
JavaScript ne se chargent pas en `file://`) :

```bash
cd grimoire-du-joueur
python3 -m http.server 8080        # ou : npx serve .
```

Ouvrez ensuite <http://localhost:8080>. Au premier lancement, une fiche vierge est créée.

### Installer comme application (PWA)

Servi sur **HTTPS** ou **localhost**, le site est installable :
- Android (Chrome) : menu ⋮ → « Installer l’application » / « Ajouter à l’écran d’accueil ».
- Ordinateur (Chrome / Edge) : icône d’installation dans la barre d’adresse.

Après la première ouverture, l’application fonctionne sans réseau (service worker, cache versionné).
Pour un usage sur téléphone, hébergez le dossier sur n’importe quel hébergement statique HTTPS
(GitHub Pages, Netlify, serveur personnel…).

### Application Android (APK)

`tools/build-apk.sh` construit `dist/grimoire-du-joueur.apk` (Android 7 ou plus récent) : tous les fichiers de
l'application sont dans l'APK, elle marche donc sans réseau. L'enveloppe est dans `android/` (une seule classe,
`MainActivity`) : elle sert les fichiers embarqués, ouvre le sélecteur de fichiers (portrait, import), enregistre les
exports (`js/core/files.js`) et ouvre l'impression Android. L'application s'affiche en plein écran, sans les barres
d'Android (un glissement depuis le bord les montre un instant). L'accès réseau ne sert qu'à la sauvegarde en ligne.
Les données de l'APK sont séparées de celles du navigateur : passer par la sauvegarde en ligne ou par un export/import.
Une mise à jour les conserve ; désinstaller l'application les efface, et la sauvegarde du téléphone par Google ne les contient pas.
La clé de signature (`android/grimoire.keystore` et `android/keystore.pass`) n'est pas dans le dépôt : il faut la
conserver, car une mise à jour signée avec une autre clé ne peut pas s'installer par-dessus.

## Navigation

Barre du bas, un bouton par chapitre : **Personnage** (Partie, Fiche, Compétences), **Équipement**,
**Grimoire** (ou **Classe** si le personnage ne lance pas de sorts), **Combat**, **Journal** (Journal,
Plans). La roue, en haut à droite, ouvre le sommaire : tous les écrans, dont Personnages et
Sauvegardes. Toucher le nom en haut change de personnage. Sur téléphone, les longues pages sont
découpées en signets, une section à la fois ; le signet « Tout » rend la liste repliable complète.
Sur grand écran, les signets sont des raccourcis vers les sections.

## Fonctions

Application pour **joueurs** : la fiche, le jeu à table et ses propres plans. Pas d’outils de meneur
(brouillard de guerre, écran de groupe, gestion des rencontres).

| Écran | Contenu |
|---|---|
| Accueil | Liste des personnages (portrait, classe, niveau, PV, dernière modification), filtre par campagne, création, duplication, archivage, suppression confirmée |
| Personnage | Identité, portrait importé depuis l’appareil, 6 caractéristiques en grand + détails repliables, ajustements |
| Combat | PV, TACO (base − bonus), CA descendante détaillée, CA de dos, 5 jets de protection, armes (TACO final par arme, maîtrise liée sans double bonus), munitions, effets, fatigue, blessures |
| Inventaire | Bourse (PC, PA, PE, PO, PP, autres) avec +/− historisés, équipement (poids total = qté × poids unitaire, porté/stocké), charge et bannière de dépassement, objets magiques avec consommation confirmée |
| Compétences | Compétences non martiales (réordonnables, jet D20), langues (parlé/lu/écrit), aptitudes |
| Classe | Paladin, rôdeur, druide et assassin : leurs aptitudes propres (champs libres) + l’onglet de leur famille (guerrier, voleur, clerc) ; paladin : prières et renvoi des morts-vivants ; rôdeur : sorts de druide et de magicien (sections repliées) ; illusionniste : comme le mage. Guerrier : maîtrises, styles, options de combat. Voleur : 8 talents en % avec détail du calcul et jet D100. Mage (9 niveaux) / Clerc (7 niveaux) : emplacements, grimoire ou liste de prières, préparations, lancer/annuler, effets actifs, récupération confirmée ; clerc : sphères, renvoi des morts-vivants, devoirs |
| Journal | Quêtes (état), contacts (recherche), XP par entrées avec cumul, notes datées (recherche), historique des actions rapides avec annulation |
| Mode Partie (« Personnage › Partie ») | Tableau de bord : portrait, barres de PV et d’expérience, dégâts/soins/annulation, six caractéristiques, CA/TACO/initiative/vitesse, dés D4–D100 (nombre + modificateur), sorts mémorisés avec vignette et bouton « Lancer », armes équipées (toucher et dégâts), effets et « round suivant », talents de voleur, note rapide |
| Tableaux du livre / OSRIC | Dans Combat, « Choisir dans le tableau des armes » ; dans Classe, « Choisir dans les tableaux de sorts ». Deux sources au choix en haut de la liste : **Mon livre** (tableaux 92 et 94 pour les armes, 95 à 99 pour les sorts, avec les tours mineurs) ou **OSRIC 2.2** (tableau principal des armes, armes à distance, sorts de clerc, druide, magicien et illusionniste par niveau). Les listes de la classe du personnage viennent en tête. La source utilisée est retenue pour le personnage (Personnage → « Tableaux proposés »). Recherche, filtre par liste, sélection multiple ; les lignes ajoutées restent modifiables |
| Plans | Éditeur de plans de donjon sur grille. Tracé : salle, salle ronde, couloir coudé, trait de liaison entre salles, effacement de zone, gomme ; la dimension (cases et mètres, selon l’échelle du plan) s’affiche pendant le tracé. Terrains : sol, eau, lave, fosse, herbe, éboulis. 23 symboles par famille (portes et passages, mobilier et décor, rencontres, repères numérotés avec légende). Connecteur vers un autre plan (lettré A, B, C… : on choisit le plan de destination, « Ouvrir » y conduit) et vue globale des plans reliés. Protection contre les faux clics (rien ne se dessine sans outil choisi, un simple toucher ne crée pas de salle, un second doigt annule le geste, « Annuler » au-dessus du plan). Vue d’ensemble, zoom, annulation, plusieurs plans, export PNG, impression. Atelier : « Ouvrir l’atelier plein écran » (ouvert aussi après « Nouveau plan ») donne toute la place au plan, avec les outils par onglets (Ambiance, Tracer, Sols et eau, Portes, Décor, Repères) ; « Fermer », Échap ou le bouton Retour ramènent à l’écran Plans. Ambiance : plan classique, donjon de pierre, caverne, crypte, manoir, égouts, glace ; elle détermine les textures du sol, des murs, de la roche, des portes et de l’eau, se change à tout moment et ne touche pas au tracé. Les portes, herses, fenêtres, escaliers, trappes et le mobilier sont dessinés dans les matières de l’ambiance ; une porte ou une fenêtre posée contre un mur, intérieur ou extérieur, se place dans ce mur. Les murs et leurs pierres d’angle se posent automatiquement (angles, jonctions en T, croisements ; les salles rondes sont reconnues). L’image PNG garde les textures ; l’impression reste au trait, lisible en noir et blanc. Un plan d’avant les ambiances garde l’aspect classique. Modifier : l’outil « Modifier » sélectionne d’un toucher une salle, un couloir ou un objet ; on le fait ensuite glisser (son contenu le suit), on change la taille d’une salle rectangulaire ou ronde avec les poignées, et une barre permet de copier, tourner, supprimer. Seul ce qui est sélectionné peut bouger ; une salle glissée sur une autre puis éloignée lui rend ses cases tant qu’elle reste sélectionnée. « Annuler » et « Rétablir ». Grands plans : seule la partie visible est dessinée et les gestes ont leur propre calque, le tracé reste fluide avec des centaines de salles. Les plans sont enregistrés sur l’appareil et inclus dans « Exporter tout le groupe ». Disposition : le plan et les outils de tracé sont en haut de page ; les modules (terrains et symboles), réduits, sont dans un panneau rabattable « Modules » ; nom, échelle, export et suppression sont dans « Réglages du plan », sous le plan. Taille : un plan n’a pas de taille fixe ; il s’agrandit dans toutes les directions au fur et à mesure du tracé (une marge libre est toujours affichée autour du dessin), et l’étendue réelle du dessin (cases et mètres) est indiquée au-dessus du plan. L’image PNG et l’impression sont rognées au dessin. Zoom : boutons −/+, deux doigts sur le plan (téléphone, tablette) ou Ctrl + molette / pincement du pavé tactile ; un pincement ne dessine rien (un symbole se pose au lever du doigt). Pièces : chaque salle tracée forme une pièce ; deux salles collées gardent un mur entre elles, et une porte (simple, verrouillée, secrète, herse) posée contre ce mur se place dans le mur et relie les deux pièces. Un couloir s’ouvre sur les salles sans mur. Les plans dessinés avant l’apparition des pièces sont convertis à l’ouverture : chaque zone de sol d’un seul tenant devient une pièce. |
| Sauvegardes | Export JSON (un personnage ou le groupe, portraits inclus au choix), import validé avec aperçu et choix fusionner / dupliquer / remplacer, impression A4, paramètres, aide |

Règles de saisie : un champ vide reste vide (≠ 0) ; quantités, emplacements et monnaies refusent
les valeurs négatives ; les modificateurs, la CA et les PV acceptent les signes négatifs ; les PV
négatifs sont un paramètre de table ; un personnage n’est jamais supprimé automatiquement.

### Règles de la table (cases à cocher)

Le fichier `js/data/catalog.js` contient les listes transcrites des feuilles du groupe ; modifiez-le
pour les ajuster :

- **Talents** (Divers, Magie, Voleur, Combat) : cases à cocher, talents à plusieurs rangs, talents
  dépendants verrouillés tant que le talent parent n’est pas pris, étiquettes de classe et de
  caractéristique requise (indicatives). Les effets sont affichés pour mémoire et rappelés en mode
  Partie ; aucun bonus n’est appliqué automatiquement à la fiche.
- **Compétences en %** : case « connue », base calculée d’après les caractéristiques (formule de la
  feuille, arrondi à l’entier inférieur), points répartis, correction manuelle, jet D100.
- Alignement et sexe en liste, langues courantes à cocher, emplacements d’objets magiques équipés,
  cases de rations, gemmes, poisons et attaque dans le dos (voleur), types de morts-vivants du vade
  retro, armes avec colonnes Toucher/Dégâts Force et Magie, historique et personnalité, familier.
- **PV** : jauge circulaire colorée selon l’état, boutons rapides −5 / −1 / +1 / +5, PV temporaires.

## Sauvegarde et confidentialité

- Enregistrement automatique après chaque modification dans **IndexedDB** (portraits stockés en Blob),
  avec repli sur `localStorage` puis mémoire si le navigateur l’interdit. L’état est affiché en haut :
  « Enregistré » ou « Erreur d’enregistrement ».
- Aucune télémétrie. Sans compte, aucune donnée n’est envoyée à un serveur ; avec un compte, personnages et plans sont
  copiés en ligne (voir « Sauvegarde en ligne »).
- Sans compte, pour changer d’appareil : **Exporter** puis **Importer**.
- Application ouverte dans deux onglets : chacun reçoit les modifications de l'autre, aucun n'écrase l'autre.
- Le même personnage modifié sur deux appareils entre deux synchronisations : seule la version la plus récente est gardée.
- Un lien de connexion reçu par e-mail demande une confirmation, et ne remplace jamais un compte déjà ouvert.
- Les données vivent dans le navigateur : vider les données du site les efface. Exportez régulièrement.

## Textures d’interface

Images du dossier `textures/` (WebP, environ 800 Ko en tout, gardées hors ligne) : parchemin et
papier des cartes en clair et en sombre, cuir de la barre du haut et du menu du bas, cases des
nombres et des dés (`tile-light`), boutons bordeaux (`button-wax`), couvertures des livres de sorts (`books/`, une par classe), coins dorés
(en haut des sections, à gauche et à droite). Pour en changer, remplacer un fichier en gardant
son nom (texture sans raccord de 1254 px, affichée à 627 px ; coin carré sur fond transparent), puis
changer `VERSION` dans `service-worker.js`. La version « un seul fichier » les intègre directement.
Elles ne sont jamais imprimées.

Polices : `fonts/` (Vollkorn pour les titres, libellés et nombres ; Charm pour ce que le joueur saisit),
sous licence SIL OFL 1.1, voir `fonts/LICENCES.txt`. Elles sont locales et gardées hors ligne. Les dés
(`js/ui/components/dice.js`) et les vignettes des sorts (`js/ui/components/spellart.js`, motif choisi
d’après le nom du sort) sont des dessins originaux.

Textures des plans : `textures/plans/<ambiance>-<matière>.webp` (sans raccord, 768 px, un carreau couvre
4 × 4 cases), déclarées dans `images` de `js/data/ambiences.js`. Le donjon de pierre a ses images ; les
autres ambiances, et les matières communes, utilisent un motif calculé par `js/ui/components/textures.js`.

## Impression

Sauvegardes → Imprimer : fiche complète du personnage actif (socle commun + pages de sa classe)
ou formulaires vierges. Mise en page A4 noir et blanc sans menus ; choisissez « Enregistrer en PDF »
dans la boîte d’impression du navigateur.

## Structure

```
index.html              coquille de l’application, politique de sécurité (seuls les scripts de js/ s’exécutent)
styles.css              thème (anthracite, parchemin, or) + styles d’impression A4
manifest.webmanifest    PWA
service-worker.js       cache hors ligne versionné
icons/                  icônes originales (SVG + PNG)
fonts/, textures/       polices et images locales
android/                enveloppe de l’application Android
tools/                  construction de l’APK et de la version « un seul fichier »
js/app.js               point d’entrée : déclare les écrans, enregistre les actions, démarre

js/data/                données, sans accès à l’écran
  model.js              schéma (schemaVersion), fabriques, migration, validation d’import
  catalog.js            listes de la table : talents, compétences, langues, emplacements…
  rulebook.js           tableaux du livre : armes (92, 94) et listes de sorts (95 à 99) ; choix de la source
  osric.js              tableaux d’OSRIC 2.2 : armes (kg, prix) et listes de sorts par niveau
  mapedit.js            plans : sélection, déplacement, taille, rotation, copie (opérations pures)
  ambiences.js          ambiances des plans : matières (motif, couleur) du sol, des murs, des portes…
  maps.js               plans de donjon : modèle et opérations (peindre, salle, symboles, annulation)
  storage.js            persistance IndexedDB / localStorage / mémoire
  sync.js               sauvegarde en ligne : fusion de deux bases
  cloud-config.js       adresse et clé publique du projet Supabase
js/rules/calc.js        calculs purs (PV, poids, CA, TACO, emplacements, dés…)

js/core/                noyau
  context.js            ctx : état partagé, enregistrement, historique et annulation
  shell.js              navigation et rendu de l’écran courant
  fields.js             liaison des champs [data-path] au personnage
  events.js             répartiteur : data-action, data-change, data-input, data-submit, data-ui
  portraits.js          portraits (blobs)
  files.js              téléchargement de fichiers, impression (navigateur ou Android)
  cloud.js              sauvegarde en ligne : compte et échanges

js/actions/             ce que font les boutons, par domaine
  navigation, characters, rows, sheet, combat, dice, inventory, magic, maps, backup, cloud

js/ui/                  affichage
  dom.js                échappement HTML, champs liés, listes dynamiques, icônes
  dialogs.js            boîtes de dialogue intégrées, notifications
  print.js              pages d’impression
  views/                un module par écran
  components/           fragments partagés entre écrans (PV, sorts préparés, historique, choix
                        dans une liste, dessin d’un plan…)

tests/unit.test.mjs     tests unitaires (Node), dont les règles d’architecture ci-dessous
tests/acceptance.cjs    scénarios d’acceptation dans Chromium (Playwright)
```

### Règles d’architecture

Tous les écrans et toutes les actions suivent le même contrat ; les tests unitaires le vérifient.

- **Un écran** (`js/ui/views/x.js`) exporte `title`, `render(c, ctx)` et, au besoin, `outputs(c, ctx)`
  (valeurs calculées des `[data-out]`), `mount(root, ctx)` (branchements impossibles en HTML, comme
  le dessin au pointeur) et `sync(root, ctx)` (filtres). Rien d’autre. Un écran n’importe jamais un
  autre écran : ce qui est partagé va dans `components/`.
- **Une interaction** se déclare dans le HTML : `data-action="nom"` (clic), `data-change="nom"`,
  `data-input="nom"`, `data-submit="nom"` (Ctrl+Entrée). Le gestionnaire du même nom se trouve dans
  un module de `js/actions/` et a toujours la signature `(élément, ctx)`. Un nom n’a qu’un
  gestionnaire, et tout gestionnaire est utilisé.
- **`ctx`** est le seul point d’accès à l’état : `ctx.db`, `ctx.ui`, `ctx.c` (personnage actif),
  `ctx.touch(c)`, `ctx.save()`, `ctx.render()`, `ctx.go(écran)`, `ctx.addHistory(…)`,
  `ctx.undoEntry(…)`, `ctx.portraits`, `ctx.download(…)`.
- **Couches** : `data` et `rules` n’importent ni `ui`, ni `core`, ni `actions` ; `ui` n’importe ni
  `core` ni `actions` ; `core` n’importe ni écran ni action.
- **Ajouter un écran** : créer le module dans `views/`, l’ajouter à la liste de `js/app.js` et à la
  liste des fichiers de `service-worker.js` (un test signale tout oubli).

Modèle : `{ schemaVersion, characters[], activeCharacterId, settings, lastBackupAt, maps[] }`. Chaque élément
de liste (arme, objet, sort, préparation, quête, contact, entrée d’XP, note) a un `id` stable ; les
relations se font par `id`. Les modules `classData.warrior/.thief/.mage/.cleric` (et les aptitudes
`.paladin/.ranger/.druid/.assassin`) sont tous conservés, même masqués, lors d’un changement de classe
confirmé. Les classes ajoutées réutilisent les modules de leur famille : un paladin ou un druide utilise
le module de magie divine du clerc, un assassin les talents du voleur (`CLASSES` dans `model.js`).

## Tests

```bash
npm test                    # tests unitaires (node --test), sans dépendance
npm run test:acceptance     # scénarios du cahier des charges, nécessite Playwright + Chromium
```

Les scénarios d’acceptation couvrent : création des 9 classes et rechargement, choix Mon livre / OSRIC
dans les listes d’armes et de sorts, combat
(22/17 → −4 → +3 = 16, annulation des soins = 13), inventaire (3 × 2 = 6 → 4 × 2 = 8, potion sans
valeur négative), sorts (2 préparations, 1 lancée, l’autre disponible, annulation, récupération
confirmée), export/import fidèles, JSON malformé rejeté sans perte, suppression confirmée, champs vides
conservés, injection HTML neutralisée, hors ligne après chargement, absence de débordement horizontal
à 360 px / tablette / ordinateur sur chaque écran et chaque classe, impression A4 de chaque classe.

## Limites connues

- OSRIC : les tableaux de chances de toucher, les chances de base des talents de voleur et les
  ajustements de race/Dextérité ne sont pas automatisés ; les valeurs se saisissent (TAC0 = valeur
  contre la CA 0 dans le tableau de la classe).
- Tableaux du livre : le tableau 93 (facteur de rapidité, ajustements par type d’armure) n’est pas repris ; pour les sorts, seuls le nom et le niveau sont pré-remplis.
- Plans de donjon : le dessin se fait au doigt, au stylet ou à la souris (pas au clavier).
- Synchronisation entre appareils facultative (compte en ligne Supabase) ; portraits et réglages restent sur chaque appareil.
- Aucune règle appliquée automatiquement ; les jets affichent le résultat brut, le MJ tranche.
- Pas de moteur de combat : l’application assiste la partie sur table.
- Dans un aperçu intégré (cadre sandbox), l’impression, le service worker et parfois le stockage
  peuvent être bloqués : utilisez la version autonome servie en HTTP(S).

## Version « un seul fichier HTML »

`npm install` puis `npm run build:html` produit `dist/grimoire-du-joueur.html` : toute l'application dans un fichier, à ouvrir directement dans un navigateur (double-clic), sans serveur.
Les données restent dans le navigateur qui a ouvert le fichier ; le fonctionnement hors ligne est naturel, mais l'installation comme application (PWA) n'est possible que sur un site en https.

## Mise en ligne sur GitHub Pages

Le site est statique et n'utilise que des chemins relatifs : il fonctionne tel quel dans un sous-dossier (`https://<compte>.github.io/Grimoire-du-Joueur/`).
Dans le dépôt : Settings → Pages → Source « Deploy from a branch », branche `main`, dossier `/ (root)`. Le fichier `.nojekyll` évite tout traitement Jekyll.
Après chaque mise à jour, changer la version dans `service-worker.js` pour que les téléphones récupèrent les nouveaux fichiers.


Mises à jour : quand une nouvelle version est en ligne, l’application ouverte l’installe, enregistre les données puis se recharge d’elle-même (vérification aussi à chaque retour au premier plan).

## Sauvegarde en ligne (Supabase, gratuit)

Écran Sauvegardes → « Sauvegarde en ligne » : compte e-mail + mot de passe, puis synchronisation automatique des personnages et des plans entre les appareils du compte (quelques secondes après chaque modification, au retour dans l'application et au retour du réseau). Pour chaque personnage et chaque plan, la version modifiée le plus récemment l'emporte ; une suppression est mémorisée pour ne pas faire revenir l'élément. Les portraits et les réglages de la table restent sur chaque appareil. Sans compte, rien ne quitte l'appareil.

Projet : `js/data/cloud-config.js` (URL du projet et clé publique « publishable », faite pour être visible). Table `grimoire_saves (user_id, data, updated_at)` protégée par des règles de sécurité : chaque compte ne lit et n'écrit que sa propre ligne. Code : `js/data/sync.js` (fusion, testée) et `js/core/cloud.js` (connexion et échanges, API REST, sans bibliothèque).

Armes : « Toucher (D20) » lance le jet d'attaque contre le TACO ; « Dégâts P/M » et « Dégâts G » lancent les dés de dégâts lus dans les champs de l'arme (plage du livre « 1-8 » → 1D8, « 2-8 » → 2D4, « 2-7 » → 1D6+1, notation « 1d6+1 », dégât fixe), plus les bonus de Force et de magie saisis.
