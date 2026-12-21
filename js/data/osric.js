// Tableaux d'OSRIC 2.2 (traduction française), transcrits d'après le PDF fourni par le groupe :
// tableau principal des armes, tableau des armes à distance et listes de sorts par niveau.
// OSRIC est un rétro-clone libre (licence OGL) de la 1re édition. Comme pour le livre de la table,
// ces listes servent seulement à pré-remplir une ligne : tout reste modifiable à la main.
// Le poids (encombrement) est en kg dans OSRIC.

const CHARGE = 'Dégâts doublés contre une charge si l’arme est préparée';
const BOW = 'Bonus de Force aux dégâts seulement avec un arc spécial';
const THROWN = 'Arme de jet : bonus de Force aux dégâts';

// [nom, dégâts P/M, dégâts G, encombrement kg, prix, note]
export const OSRIC_MELEE = [
  ['Arme d’hast', '1d6+1', '1d10', '4', '6 po', CHARGE],
  ['Bâton', '1d6', '1d6', '2,5', '—', ''],
  ['Dague', '1d4', '1d3', '0,5', '2 po', ''],
  ['Épée (cimeterre)', '1d8', '1d8', '2,5', '15 po', ''],
  ['Épée courte', '1d6', '1d8', '1,5', '8 po', ''],
  ['Épée bâtarde (claymore)', '2d4', '2d8', '5', '25 po', ''],
  ['Épée à deux mains', '1d10', '3d6', '12,5', '30 po', '2 mains'],
  ['Épée large', '2d4', '1d6+1', '4', '10 po', ''],
  ['Épée longue', '1d8', '1d12', '3,5', '15 po', ''],
  ['Étoile du matin', '2d4', '1d6+1', '6', '5 po', ''],
  ['Fléau léger', '1d4+1', '1d4+1', '2', '6 po', ''],
  ['Fléau lourd', '1d6+1', '2d4', '5', '3 po', ''],
  ['Fléchette', '1d3', '1d2', '0,25', '2 pa', ''],
  ['Gourdin', '1d4', '1d3', '1,5', '2 pc', ''],
  ['Hache de guerre', '1d8', '1d8', '3,5', '5 po', ''],
  ['Hachette', '1d6', '1d4', '2,5', '1 po', ''],
  ['Hallebarde', '1d10', '2d6', '9', '9 po', ''],
  ['Javelot', '1d6', '1d4', '1', '5 pa', CHARGE],
  ['Lance', '1d6', '1d8', '2,5', '1 po', CHARGE],
  ['Lance de cavalerie', '2d4+1', '3d6', '7,5', '6 po', 'Dégâts doublés en charge sur une monture lourde ; ' + CHARGE.toLowerCase() + ' (à pied)'],
  ['Marteau de guerre léger', '1d4+1', '1d4', '2,5', '1 po', ''],
  ['Marteau de guerre lourd', '1d6+1', '1d6', '5', '7 po', ''],
  ['Masse légère', '1d4+1', '1d4+1', '2,5', '4 po', ''],
  ['Masse lourde', '1d6+1', '1d6', '5', '10 po', ''],
  ['Pic léger', '1d4+1', '1d4', '2', '5 po', ''],
  ['Pic lourd', '1d6+1', '2d4', '5', '8 po', ''],
  ['Trident', '1d6+1', '3d4', '2,5', '4 po', CHARGE],
];

// [nom, dégâts P/M, dégâts G, cadence (tirs par round), portée (−2 au toucher par incrément), encombrement kg, prix, note]
export const OSRIC_MISSILE = [
  ['Arbalète légère', '1d4+1', '1d4+1', '1', '18 m', '2', '12 po', 'Carreaux : 2 po les 12'],
  ['Arbalète lourde', '1d6+1', '1d6+1', '½', '18 m', '6', '20 po', 'Pas à cheval ; carreaux : 4 po les 12'],
  ['Arc composite court', '1d6', '1d6', '2', '18 m', '4,5', '75 po', BOW],
  ['Arc composite long', '1d6', '1d6', '2', '21 m', '6,5', '100 po', BOW],
  ['Arc court', '1d6', '1d6', '2', '15 m', '4', '15 po', BOW],
  ['Arc long', '1d6', '1d6', '2', '18 m', '6', '60 po', BOW],
  ['Dague (lancée)', '1d4', '1d3', '2', '3 m', '0,5', '2 po', THROWN],
  ['Fléchette (lancée)', '1d3', '1d2', '3', '4,5 m', '0,25', '2 pa', THROWN],
  ['Fronde : bille', '1d4+1', '1d6+1', '1', '10,5 m', '0,25', '5 pa', 'Billes : 1 po les 12'],
  ['Fronde : pierre', '1d4', '1d4', '1', '10,5 m', '0,25', '5 pa', ''],
  ['Gourdin (lancé)', '1d4', '1d3', '1', '3 m', '1,5', '2 pc', THROWN],
  ['Hachette (lancée)', '1d6', '1d4', '1', '3 m', '2,5', '1 po', THROWN],
  ['Javelot (lancé)', '1d6', '1d4', '1', '6 m', '1', '5 pa', THROWN],
  ['Lance (lancée)', '1d6', '1d8', '1', '4,5 m', '2,5', '1 po', THROWN],
  ['Marteau de guerre léger (lancé)', '1d4+1', '1d4', '1', '3 m', '2,5', '1 po', THROWN],
];

const L = (s) => s.split(';').map((x) => x.trim()).filter(Boolean);

// Listes « Sorts de … par niveau » (pas de tours mineurs dans OSRIC).
export const OSRIC_SPELL_LISTS = {
  cleric: { label: 'Clerc (OSRIC)', module: 'cleric', levels: {
    1: L('Apaisement; Aquagenèse; Bénédiction; Détection de la magie; Détection du mal; Injonction; Lumière; Protection contre le mal; Purification de l’eau et des aliments; Résistance au froid; Sanctuaire; Soins mineurs'),
    2: L('Arme spirituelle; Augure; Cantique; Charme-serpents; Détection des charmes; Détection des pièges; Langage animal; Paralysie; Perception des alignements; Résistance au feu; Retardement du poison; Silence sur 5 mètres'),
    3: L('Catalepsie; Désenvoûtement; Dissipation de la magie; Glyphe de garde; Guérison de la cécité; Guérison des maladies; Localisation d’objets; Lumière éternelle; Manne; Nécro-animation; Nécromancie; Prière'),
    4: L('Abaissement des eaux; Bâtons à serpents; Contre-poison; Détection des mensonges; Divination; Exorcisme; Langage des plantes; Langues; Protection contre le mal sur 3m; Soins majeurs'),
    5: L('Changement de plan; Communion; Dissipation du mal; Expiation; Fléau d’insectes; Pilier de feu; Quête religieuse; Rappel à la vie; Soin ultime; Vision réelle'),
    6: L('Animation des objets; Barrière de lames; Guérison; Invocation des animaux; Langage des monstres; Lithomancie; Orientation; Rappel; Séparation des eaux; Serviteur aérien'),
    7: L('Contrôle du climat; Marche des vents; Parole sacrée; Régénération; Restauration; Résurrection; Seuil; Sort astral; Symbole; Tremblement de terre'),
  } },
  druid: { label: 'Druide (OSRIC)', module: 'cleric', levels: {
    1: L('Amitié animale; Aura féérique; Détection de la magie; Détection des pièges sylvestres; Enchevêtrement; Invisibilité aux animaux; Langage animal; Localisation des animaux; Passage sans trace; Prévision du temps; Purification de l’eau; Shillelagh'),
    2: L('Aquagenèse; Catalepsie; Charme-personnes ou mammifères; Croc-en-jambe; Distorsion du bois; Flamme; Localisation des plantes; Métal brûlant; Obscurcissement; Peau d’écorce; Piège à feu; Soins mineurs'),
    3: L('Arbre; Contre-poison; Embroussaillement; Guérison des maladies; Invocation de la foudre; Invocation d’insectes; Lithomorphose; Paralysie animale; Piège sylvestre; Protection contre le feu; Pyrotechnie; Respiration aquatique'),
    4: L('Contrôle de la température sur 3m; Dissipation de la magie; Embrasement; Forêt hallucinatoire; Invocation animale I; Invocation des créatures sylvestres; Langage des plantes; Paralysie végétale; Porte végétale; Protection contre la foudre; Répulsion des insectes; Soins majeurs'),
    5: L('Bâtons à serpents; Bouclier anti-plantes; Communion avec la nature; Contrôle des vents; Croissance animale; Fléau d’insectes; Invocation animale II; Mur de feu; Passe-plantes; Transmutation de pierre en boue'),
    6: L('Bouclier anti-animal; Débilité mentale; Graines de feu; Invocation animale III; Invocation d’un élémental de feu; Invocation du temps; Mur d’épines; Répulsion du bois; Soin ultime; Transit végétal'),
    7: L('Animation de la roche; Chariot de feu; Confusion; Contrôle du climat; Doigt de mort; Invocation d’un élémental de terre; Mort rampante; Réincarnation; Tempête de feu; Transmutation de métal en bois'),
  } },
  mage: { label: 'Magicien (OSRIC)', module: 'mage', levels: {
    1: L('Agrandissement; Altération des feux normaux; Amitié; Aura magique; Bouclier; Charme-personnes; Chute de plume; Compréhension des langues; Détection de la magie; Disque flottant; Écriture; Effacement; Escalade d’araignée; Fermeture; Identification; Invocation d’un familier; Lecture de la magie; Lumière; Lumières dansantes; Mains brûlantes; Message; Poignée électrique; Poussée; Projectile magique; Protection contre le mal; Réparation; Saut; Serviteur invisible; Sommeil; Ventriloquie'),
    2: L('Bouche magique; Bruitage; Corde enchantée; Détection de l’invisibilité; Détection du mal; E.S.P.; Force; Fracassement; Image miroir; Invisibilité; Lévitation; Localisation d’objets; Lumière éternelle; Nuage puant; Or des fous; Oubli; Ouverture; Peur; Piège illusoire; Pyrotechnie; Rayon d’affaiblissement; Ténèbres sur 5 mètres; Toile d’araignée; Verrou magique'),
    3: L('Boule de feu; Catalepsie; Chaumière; Clairaudience; Clairvoyance; Dissipation de la magie; Flèche de feu; Force fantasmagorique; Foudre; Infravision; Intermittence; Invisibilité sur 3 mètres; Invocation de monstre I; Langues; Paralysie; Protection contre le mal sur 3m; Protection contre les projectiles normaux; Rafale de vent; Ralentissement; Rapidité; Respiration aquatique; Runes explosives; Suggestion; Vol'),
    4: L('Allométamorphose; Arme enchantée; Autométamorphose; Bouclier de feu; Charme-monstres; Confusion; Désenvoûtement; Effroi; Embroussaillement; Excavation; Extension I; Feu charmeur; Globe mineur d’invulnérabilité; Invocation de monstre II; Maladresse; Moyen mnémonique; Mur de feu; Mur de glace; Œil magique; Phytomorphose; Piège à feu; Porte dimensionnelle; Tempête de glace; Terrain hallucinatoire'),
    5: L('Chien fidèle magique; Coffre secret; Cône de froid; Contact d’autres plans; Croissance animale; Débilité mentale; Distorsion des distances; Eau aérée; Extension II; Invocation d’élémental; Invocation de monstre III; Lithomorphose; Main d’interposition; Métempsycose; Mur de fer; Mur de force; Mur de roc; Nécro-animation; Nuage létal; Paralysie des monstres; Passe-murailles; Télékinésie; Téléportation; Transmutation de pierre en boue'),
    6: L('Abaissement des eaux; Bulle anti-magique; Chasseur invisible; Contrôle du climat; Désintégration; Enchantement; Extension III; Glissement de terrain; Globe d’invulnérabilité; Holographie; Incantation mortelle; Invocation de monstre IV; Main de force; Mythomancie; Punition spirituelle; Quête magique; Réincarnation; Répulsion; Séparation des eaux; Sphère glaciale; Transformation; Transmutation de pierre en chair; Transvision; Vigiles et sentinelles'),
    7: L('Boule de feu à retardement; Cacodémon; Charme-plantes; Disparition; Duo-dimension; Épée magique; Inversion de la gravité; Invisibilité de masse; Invocation instantanée; Invocation de monstre V; Mot de pouvoir : “étourdissement”; Poigne; Porte de phase; Simulacre; Souhait mineur; Statue'),
    8: L('Antipathie/sympathie; Charme-masse; Clone; Cristairain; Danse irrésistible; Emprisonnement de l’âme; Immunité magique; Invocation de monstre VI; Labyrinthe; Mot de pouvoir : “cécité”; Nuage incendiaire; Permanence; Poing; Protection d’esprit; Symbole; Transformation d’objets'),
    9: L('Arrêt du temps; Emprisonnement; Hétéromorphisme; Invocation de monstre VII; Main broyante; Mot de pouvoir : “mort”; Nuée de météores; Seuil; Sort astral; Souhait majeur; Sphère prismatique; Stase temporelle'),
  } },
  illusionist: { label: 'Illusionniste (OSRIC)', module: 'mage', levels: {
    1: L('Bruitage; Changement d’apparence; Détection des illusions; Détection de l’invisibilité; Force fantasmagorique; Hypnotisme; Jet de couleurs; Lumière; Lumières dansantes; Mur de brouillard; Réflexion des regards; Ténèbres'),
    2: L('Bouche magique; Cécité; Désinformation; Détection de la magie; Force fantasmagorique améliorée; Image miroir; Invisibilité; Motif hypnotique; Nappe de brouillard; Surdité; Trouble; Ventriloquie'),
    3: L('Corde enchantée; Dissipation des illusions; Écriture illusoire; Effroi; Force spectrale; Invisibilité sur 3 mètres; Lumière éternelle; Non-détection; Paralysie musculaire; Suggestion; Ténèbres éternelles; Terrain hallucinatoire'),
    4: L('Confusion; Création mineure; Dissipation de l’épuisement; Émotion; Invisibilité améliorée; Monstres des ombres; Phytomorphose; Tueur fantasmagorique'),
    5: L('Chaos; Création majeure; Holographie; Invocation des ombres; Labyrinthe; Magie des ombres; Monstres demi-ombres; Porte des ombres'),
    6: L('Illusion permanente; Illusion programmée; Invocation des animaux; Magie demi-ombre; Ombres; Suggestion de masse; Vision réelle; Voile illusoire'),
    7: L('Altération de la réalité; Jet prismatique; Mur prismatique; Sort astral; Vision; Sorts profanes de niveau 1'),
  } },
};
