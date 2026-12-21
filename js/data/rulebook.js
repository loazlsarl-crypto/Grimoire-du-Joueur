// Tableaux du livre de règles de la table (version 1.5), transcrits d'après les photos fournies
// par le groupe : tableaux 92 et 94 (armes) et 95 à 99 (listes de sorts).
// Ces listes servent uniquement à pré-remplir une ligne ; tout reste modifiable à la main.
// Non transcrit : tableau 93 (longueur, espace, facteur de rapidité, ajustements par type d'armure).
// Seconde source au choix : OSRIC 2.2 (voir osric.js).

import { OSRIC_MELEE, OSRIC_MISSILE, OSRIC_SPELL_LISTS } from './osric.js';

// Sources des tableaux proposées dans les listes de choix (armes, sorts).
export const SOURCES = [
  { id: 'book', label: 'Mon livre' },
  { id: 'osric', label: 'OSRIC' },
];
export const isSource = (id) => SOURCES.some((s) => s.id === id);

// [nom, poids en po, dégâts P/M, dégâts G, note]
const T92 = [
  ['Aklys', '35', '1-6', '1-3', ''],
  ['Attrape-homme', '80', '1-2', '1-2', ''],
  ['Bardiche', '125', '2-8', '3-12', ''],
  ['Bâton', '50', '1-6', '1-6', ''],
  ['Bâton d’escrime', '15', '1-6', '1-3', ''],
  ['Bec de Corbin', '100', '1-8', '1-6', ''],
  ['Bouclier de poing avec pointe', '35', '1-4', '1-3', ''],
  ['Canne d’escrime', '40', '1-6', '1-4', ''],
  ['Carreau d’arbalète de poing', '1', '1-3', '1-2', ''],
  ['Carreau d’arbalète légère', '1', '1-4', '1-4', '2 mains'],
  ['Carreau d’arbalète lourde', '2', '2-5', '2-7', '2 mains'],
  ['Chausse-trappe', '2-4', '1', '1-2', ''],
  ['Chauve-souris', '50', '2-8', '2-8', 'Ainsi que Ranson, Rhonca, Runka'],
  ['Cimeterre', '40', '1-8', '1-8', 'Ainsi que Sabre, Tulwar'],
  ['Corsèque', '50', '2-7', '2-12', 'Ainsi que Korseke'],
  ['Couteau', '6', '1-3', '1-2', ''],
  ['Couteau de brèche', '75', '1-6', '1-10', ''],
  ['Dague', '10', '1-4', '1-3', ''],
  ['Épée à deux mains', '250', '1-10', '3-18', '2 mains – appelée aussi Espadon'],
  ['Épée bâtarde', '100', '2-8', '2-16', '2 mains (à une main : comme une épée longue)'],
  ['Épée courte', '35', '1-6', '1-8', ''],
  ['Épée fauchon', '60-80', '2-7', '2-8', ''],
  ['Épée khopesh', '75', '2-8', '1-6', ''],
  ['Épée large', '75', '2-8', '2-7', ''],
  ['Épée longue', '60', '1-8', '1-12', ''],
  ['Épieu de cavalier', '40', '2-5', '1-4', ''],
  ['Épieu de fantassin', '60', '2-7', '2-8', ''],
  ['Étoile du matin', '125', '2-8', '2-7', 'Ainsi que Morning-star, Morgenstern, Godentag'],
  ['Fauchard', '60', '1-6', '1-8', ''],
  ['Fauchard-crochet', '80', '1-4', '1-4', ''],
  ['Fléau de cavalier', '35', '2-5', '2-5', ''],
  ['Fléau de fantassin', '150', '2-7', '2-8', ''],
  ['Flèche (arcs)', '2', '1-6', '1-6', '2 mains'],
  ['Fléchette', '5', '1-3', '1-2', ''],
  ['Fouet', '25-35', '1-2', '1', ''],
  ['Fourche de guerre', '75', '1-8', '2-8', ''],
  ['Fourche fauchard', '80', '1-8', '1-10', ''],
  ['Fronde, bille', '2', '2-5', '2-7', ''],
  ['Fronde, pierre', '1', '1-4', '1-4', ''],
  ['Fustibale, pierre', '4', '1-8', '2-8', ''],
  ['Fustibale, bille', '5', '2-8', '3-9', ''],
  ['Garrot', '1', '1-4', '1-6', ''],
  ['Glaive-Guisarme', '100', '2-8', '2-12', 'Ainsi que scorpion'],
  ['Guisarme', '80', '2-8', '1-8', ''],
  ['Guisarme Voulge', '150', '2-8', '2-8', ''],
  ['Hache d’armes', '75', '1-8', '1-8', 'Appelée aussi Hache de bataille ou Hache de guerre'],
  ['Hachette', '50', '1-6', '1-4', 'Ainsi que Hache de jet'],
  ['Hallebarde', '175', '1-10', '2-12', ''],
  ['Harpon', '50-60', '2-8', '2-12', ''],
  ['Javelot', '20', '1-6', '1-6', ''],
  ['Lance (cheval léger)', '50', '1-6', '1-8', ''],
  ['Lance (cheval moyen)', '100', '2-7', '2-12', ''],
  ['Lance (cheval lourd)', '150', '3-9', '3-18', ''],
  ['Lance de fantassin', '40-60', '1-6', '1-8', ''],
  ['Lasso', '20', '-', '-', ''],
  ['Marteau', '50', '2-5', '1-4', ''],
  ['Marteau de Lucerne', '150', '2-8', '1-6', ''],
  ['Masse d’armes, cavalier', '50', '1-6', '1-4', ''],
  ['Masse d’armes, fantassin', '100', '2-7', '1-6', ''],
  ['Massue', '30', '1-6', '1-3', ''],
  ['Matraque', '10', '1-2', '1-2', ''],
  ['Pertuisane', '80', '1-6', '2-7', ''],
  ['Pique', '80', '1-6', '1-12', ''],
  ['Propulseur (javelot)', '30', '1-6', '1-6', ''],
  ['Sarbacane (aiguille)', '15', '1', '1', ''],
  ['Serpe Guisarme', '150', '2-8', '1-10', ''],
  ['Trident', '50', '2-7', '3-12', ''],
  ['Voulge', '125', '2-8', '2-8', ''],
];

// Tableau 94 : [nom, cadence de tir, portée courte, moyenne, longue, nom de la ligne du tableau 92 pour les dégâts, poids]
const T94 = [
  ['Aklys', '1', '1', '-', '-', 'Aklys'],
  ['Arbalète de poing', '1', '2', '4', '6', 'Carreau d’arbalète de poing', '20'],
  ['Arbalète légère', '1', '6', '12', '18', 'Carreau d’arbalète légère', '50'],
  ['Arbalète lourde', '½', '8', '16', '24', 'Carreau d’arbalète lourde', '80'],
  ['Arc court', '2', '5', '10', '15', 'Flèche (arcs)', '50'],
  ['Arc court composite', '2', '5', '10', '18', 'Flèche (arcs)', '50'],
  ['Arc long', '2', '7', '14', '21', 'Flèche (arcs)', '100'],
  ['Arc long composite', '2', '6', '12', '21', 'Flèche (arcs)', '80'],
  ['Couteau', '2', '1', '2', '3', 'Couteau'],
  ['Dague', '2', '1', '2', '3', 'Dague'],
  ['Fléchette', '3', '1½', '3', '4½', 'Fléchette'],
  ['Fronde : bille', '1', '5', '10', '20', 'Fronde, bille'],
  ['Fronde : pierre', '1', '4', '8', '16', 'Fronde, pierre'],
  ['Fustibale : bille', '½', '-', '3-6', '9', 'Fustibale, bille'],
  ['Fustibale : pierre', '½', '-', '3-6', '9', 'Fustibale, pierre'],
  ['Hache de jet', '1', '1', '2', '3', 'Hachette'],
  ['Harpon', '1', '1', '2', '3', 'Harpon'],
  ['Javelot', '1', '2', '4', '6', 'Javelot'],
  ['Lance de fantassin', '1', '1', '2', '3', 'Lance de fantassin'],
  ['Lasso', '½', '1', '2', '3', 'Lasso'],
  ['Marteau', '1', '1', '2', '3', 'Marteau'],
  ['Massue', '1', '1', '2', '3', 'Massue'],
  ['Propulseur (javelot)', '1', '3', '6', '9', 'Propulseur (javelot)'],
  ['Sarbacane (aiguille)', '2', '1', '2', '3', 'Sarbacane (aiguille)'],
];

const by92 = new Map(T92.map((r) => [r[0], r]));
const AMMO = /^(Carreau|Flèche|Fronde|Fustibale)/;

// Groupes d'armes du livre de la table (poids en po).
export const WEAPON_GROUPS = [
  { id: 'melee', source: 'book', label: 'Armes de mêlée (tableau 92)',
    items: T92.filter((r) => !AMMO.test(r[0])).map(([name, weight, dmgSM, dmgL, note]) => ({ name, weight: `${weight} po`, dmgSM, dmgL, note, range: '', attacks: '' })) },
  { id: 'missile', source: 'book', label: 'Projectiles et armes lancées (tableau 94)',
    items: T94.map(([name, rate, c, m, l, src, w]) => {
      const d = by92.get(src);
      return { name, weight: `${w || d[1]} po`, dmgSM: d[2], dmgL: d[3], note: w ? `Dégâts : ${src.toLowerCase()}` : 'Arme lancée', range: `C ${c} / M ${m} / L ${l}`, attacks: rate };
    }) },
];

// Groupes d'armes d'OSRIC (encombrement en kg, prix).
export const OSRIC_WEAPON_GROUPS = [
  { id: 'osric-melee', source: 'osric', label: 'OSRIC – tableau principal des armes',
    items: OSRIC_MELEE.map(([name, dmgSM, dmgL, kg, price, note]) => ({ name, weight: `${kg} kg`, price, dmgSM, dmgL, note, range: '', attacks: '' })) },
  { id: 'osric-missile', source: 'osric', label: 'OSRIC – armes à distance',
    items: OSRIC_MISSILE.map(([name, dmgSM, dmgL, rate, range, kg, price, note]) => ({ name, weight: `${kg} kg`, price, dmgSM, dmgL, note, range: `${range} (−2 au toucher par incrément)`, attacks: rate })) },
];

export const weaponGroups = (source) => [...WEAPON_GROUPS, ...OSRIC_WEAPON_GROUPS].filter((g) => !source || g.source === source);

// Champs d'une ligne d'arme pré-remplis d'après le tableau.
export function weaponFromTable(w) {
  return { name: w.name, dmgSM: w.dmgSM, dmgL: w.dmgL, range: w.range, attacks: w.attacks, type: w.note };
}

const L = (s) => s.split(';').map((x) => x.trim()).filter(Boolean);

export const SPELL_LISTS = {
  cleric: { label: 'Clerc (tableau 95)', module: 'cleric', levels: {
    1: L('Apaisement; Aquagenèse; Bénédiction; Cérémonie; Détection de la Magie; Détection des Déguisements; Détection du Mal; Endurance au Froid/à la Chaleur; Injonction; Invisibilité aux Morts-vivants; Lumière; Pierre Magique; Pluie; Présage; Protection contre le Mal; Purification de l’Eau et des Aliments; Résistance au Froid; Sanctuaire; Soins Mineurs; Union'),
    2: L('Aide; Augure; Cantique; Charme-serpents; Détection de la Vie; Détection des Charmes; Détection des Pièges; Diable de Poussière; Discours Captivant; Langage Animal; Marteau Spirituel; Méditation; Messager; Paralysie; Perception des Alignements; Résistance au Feu; Retardement du Poison; Silence sur 5 mètres; Symbole Sacré; Wivern de Garde'),
    3: L('Catalepsie; Délivrance de la Paralysie; Désenvoûtement; Dissipation de la Magie; Fusion avec la Pierre; Glyphe de Garde; Guérison de la Cécité; Guérison des Maladies; Localisation d’Objets; Lumière Éternelle; Manne; Marche sur les Eaux; Nécro-Animation; Nécromancie; Portes de la Mort; Prière; Protection contre le Plan Négatif; Traversée des Flammes; Trombe d’Eau; Vêtement Magique'),
    4: L('Abaissement des Eaux; Abjuration; Bâtons à Serpents; Contre-Poison; Croissance d’Épines; Détection des Mensonges; Divination; Exorcisme; Immunité contre les Sorts; Insectes Géants; Langage des Plantes; Langues; Manteau de Peur; Octroi de sort; Protection contre le Mal sur 3 mètres; Soins Majeurs'),
    5: L('Arc-en-ciel; Bénitier Magique; Changement de Plan; Communion; Dissipation du Mal; Expiation; Fléau d’Insectes; Golem; Marche Aérienne; Nécro-Animation de Monstres; Pierres Acérées; Pilier de Feu; Quête Religieuse; Rappel à la Vie; Soin Ultime; Vision Réelle'),
    6: L('Animation des Objets; Barrière de Lames; Festin des Héros; Guérison; Interdiction; Invocation des Animaux; Langage des Monstres; Lithomancie; Orientation; Rappel; Séparation des Eaux; Serviteur Aérien'),
    7: L('Asile; Contrôle du Climat; Exaction; Marche des Vents; Parole Sacrée/Maudite; Régénération; Restauration; Résurrection; Seuil; Sort Astral; Symbole; Tremblement de Terre'),
  } },
  druid: { label: 'Druide (tableau 96)', module: 'cleric', levels: {
    1: L('Amitié Animale; Aura Féerique; Cérémonie; Détection de la Magie; Détection des Pièges Sylvestres; Détection du Poison; Enchevêtrement; Invisibilité aux Animaux; Langage Animal; Localisation des Animaux; Passage sans Trace; Perception de l’Équilibre; Pluie; Prévision du Temps; Purification de l’Eau; Shillelagh'),
    2: L('Aquagenèse; Baie Magique; Catalepsie; Charme-Personnes ou Mammifères; Croc-en-Jambe; Distorsion du Bois; Eau Divinatoire; Flamme; Lame de Feu; Localisation des Plantes; Métal Brûlant; Obscurcissement; Peau d’Écorce; Piège à Feu; Retardement du Poison; Soins Mineurs'),
    3: L('Arbre; Contre-Poison; Croissance d’Épines; Embroussaillement; Guérison des Maladies; Invocation d’Insectes; Invocation de la Foudre; Lithomorphose; Paralysie Animale; Perception des Alignements; Piège Sylvestre; Protection contre le Feu; Pyrotechnie; Rayon d’Étoile; Respiration Aquatique; Trombe d’Eau'),
    4: L('Contrôle de la Température sur 3 mètres; Dissipation de la Magie; Embrasement; Forêt Hallucinatoire; Invocation Animale I; Invocation des Créatures Sylvestres; Langage des Plantes; Paralysie Végétale; Porte Végétale; Protection contre la Foudre; Répulsion des Insectes; Soins Majeurs'),
    5: L('Bâtons à Serpents; Bouclier Anti-Plantes; Communion avec la Nature; Contrôle des Vents; Croissance Animale; Fléau d’Insectes; Invocation Animale II; Mur de Feu; Passe-Plantes; Pierres Acérées; Rayon de Lune; Transmutation de Pierre en Boue'),
    6: L('Bouclier Anti-Animal; Chêne Vivant; Débilité Mentale; Graines de Feu; Invocation Animale III; Invocation d’un Élémental du Feu; Invocation du Temps; Mur d’Épines; Répulsion du Bois; Soin Ultime; Transit Végétal; Transmutation d’Eau en Poussière'),
    7: L('Animation de la Roche; Bâton Sylvanien; Chariot de Sustarre; Confusion; Contrôle du Climat; Doigt de Mort; Invocation d’un Élémental de Terre; Mort Rampante; Rayon de Soleil; Réincarnation; Tempête de Feu; Transmutation du Métal en Bois'),
  } },
  mage: { label: 'Magicien (tableau 98)', module: 'mage', levels: {
    1: L('Agrandissement; Alarme; Altération des Feux Normaux; Amitié; Armure; Aura Magique de Nystul; Bouclier; Charme-Personnes; Chute de Plume; Compréhension des Langues; Course; Détection de la Magie; Disque Flottant de Tenser; Eau de Feu; Écriture; Effacement; Escalade d’Araignée; Fermeture; Fonte; Graisse; Identification; Invocation d’un Familier; Lecture de la Magie; Lumière; Lumières Dansantes; Mains Brûlantes; Marque de Magicien; Message; Monture; Moquerie; Pluie; Poigne Électrique; Poussée; Projectile Magique; Protection contre le Mal; Réparation; Saut; Serviteur Invisible; Sommeil; Ventriloquie'),
    2: L('Bouche Magique; Bruitage; Corde Enchantée; Détection de l’Invisibilité; Détection du Mal; ESP; Flèche Acide de Melf; Force; Fouet; Fracassement; Image Miroir; Invisibilité; Irritation; Lévitation; Lien; Localisation d’Objets; Lumière Éternelle; Nuage Puant; Or des Fous; Oubli; Ouverture; Perception des Alignements; Peur; Piège de Léomund; Poches Profondes; Préservation; Protection contre les Tours Mineurs; Pyrotechnie; Rayon d’Affaiblissement; Rire Incontrôlable et Hideux de Tasha; Sphère Enflammée; Ténèbres sur 5 mètres; Toile d’Araignée; Verrou Magique; Vocalisation; Zéphyr'),
    3: L('Boule de Feu; Catalepsie; Chaumière de Léomund; Clairaudience; Clairvoyance; Détection des Illusions; Dissipation de la Magie; Flèche de Feu; Force Fantasmagorique; Foudre; Infravision; Intermittence; Invisibilité sur 3 Mètres; Invocation de Monstre I; Langues; Matière; Minuscules Météores de Melf; Mur de Vent; Objet; Page Secrète; Paralysie; Protection contre le Mal sur 3 mètres; Protection contre les Projectiles Normaux; Rafale de Vent; Ralentissement; Rapidité; Respiration Aquatique; Runes Explosives; Sceau du Serpent Sépia; Suggestion; Trombe d’Eau; Vol'),
    4: L('Abri Sûr de Léomund; Allométamorphose; Arme Enchantée; Autométamorphose; Bouclier de Feu; Charme-Monstres; Confusion; Cri; Désenvoûtement; Dissipation des Illusions; Effroi; Embroussaillement; Excavation; Extension I; Feu Charmeur; Globe Mineur d’Invulnérabilité; Invocation de Monstre II; Maladresse; Miroir Magique; Moyen Mnémonique de Rary; Mur de Feu; Mur de Glace; Œil Magique; Peau de Pierre; Phytomorphose; Piège à Feu; Porte Dimensionnelle; Sphère Résiliente d’Otiluke; Tempête de Glace; Tentacules Noires d’Evard; Terrain Hallucinatoire; Ultravision'),
    5: L('Chien Fidèle de Mordenkainen; Coffre Secret de Léomund; Cône de Froid; Contact d’Autres Plans; Croissance Animale; Débilité Mentale; Distorsion des Distances; Domination; Eau Aérée; Envoi; Évitement; Extension II; Fabrication; Invocation d’Élémental; Invocation de Monstre III; Lamentable discussion de Léomund; Lithomorphose; Main d’Interposition de Bigby; Métempsycose; Mur de Fer; Mur de Force; Mur de Roc; Nécro-Animation; Nuage Létal; Paralysie des Monstres; Passe-Muraille; Révocation; Télékinésie; Téléportation; Transmutation de Pierre en Boue'),
    6: L('Abaissement des Eaux; Bulle Anti-Magique; Chasseur Invisible; Contingence; Contrôle du Climat; Désintégration; Élucubration de Mordenkainen; Enchaînement d’Éclairs; Enchantement; Extension III; Glissement de Terrain; Globe d’Invulnérabilité; Holographie; Incantation Mortelle; Invocation de Monstre IV; Main de Force de Bigby; Mauvais Œil; Mythomancie; Punition Spirituelle; Quête Magique; Réincarnation; Répulsion; Séparation des Eaux; Sphère Glaciale d’Otiluke; Transformation de Tenser; Transmutation d’Eau en Poussière; Transmutation de Pierre en Chair; Transvision; Traquenard; Vigiles et Sentinelles'),
    7: L('Bannissement; Boule de Feu à Retardement; Cacodémon; Cage de Force; Charme-Plantes; Disparition; Duo-Dimension; Épée de Mordenkainen; Inversion de la Gravité; Invisibilité de Masse; Invocation de Monstre V; Invocation Instantanée de Drawmij; Isolement; Magnifique Manoir de Mordenkainen; Mot de Pouvoir : « Étourdissement »; Poigne de Bigby; Porte de Phase; Renvoi; Simulacre; Souhait Mineur; Statue; Téléportation Sans Erreur; Tourment; Véritable Nom'),
    8: L('Antipathie/Sympathie; Attache; Charme-Masse; Clone; Cristairin; Danse Irrésistible d’Otto; Emprisonnement de l’Âme; Ensevelissement; Immunité Magique de Serten; Invocation de Monstre VI; Labyrinthe; Mot de Pouvoir : « Cécité »; Nuage Incendiaire; Permanence; Poing de Bigby; Protection d’Esprit; Requête; Sphère Télékinétique d’Otiluke; Symbole; Transformation d’Objets'),
    9: L('Absorption d’Énergie; Arrêt du Temps; Asile; Disjonction de Mordenkainen; Emprisonnement; Fragilité de Cristal; Hétéromorphisme; Invocation de Monstre VII; Main Broyante de Bigby; Mot de Pouvoir : « Mort »; Nuée de Météores; Seuil; Sort Astral; Souhait Majeur; Sphère Prismatique; Stase Temporelle'),
  } },
  illusionist: { label: 'Illusionniste (tableau 99)', module: 'mage', levels: {
    0: L('Assombrissement; Bruit; Brume; Illusion en Deux Dimensions; Lumières Colorées; Masque; Mirage; Petit Arc-En-Ciel'),
    1: L('Apparition; Armure Spectrale; Bruitage; Changement d’Apparence; Détection de l’Invisibilité; Détection des Illusions; Force Fantasmagorique; Hypnotisme; Jet de Couleurs; Lecture de la Magie Illusoire; Lumière; Lumières Dansantes; Mur de Brouillard; Orbe Chromatique; Réflexion des Regards; Ténèbres'),
    2: L('Auto-Altération; Bouche Magique; Cécité; Désinformation; Détection de la Magie; Fascination; Force Fantasmagorique Améliorée; Image Miroir; Invisibilité; Motif Hypnotique; Nappe de Brouillard; Surdité; Trouble; Ultravision; Vent de Murmures; Ventriloquie'),
    3: L('Corde Enchantée; Dissipation des Illusions; Écriture Illusoire; Effroi; Force Spectrale; Forme Ectoplasmique; Invisibilité sur 3 Mètres; Lumière Éternelle; Monture Fantôme; Non-Détection; Paralysie Musculaire; Suggestion; Ténèbres Éternelles; Terrain Hallucinatoire; Tromperie; Vent Spectral'),
    4: L('Brouillard Dense; Confusion; Création Mineure; Dissipation de l’Épuisement; Dissipation de la Magie; Émotion; Emplacement Vacant; Invisibilité Améliorée; Monstres des Ombres; Motif Arc-En-Ciel; Phytomorphose; Tueur Fantasmagorique'),
    5: L('Chaos; Création Majeure; Holographie; Illusion Avancée; Invocation des Ombres; Labyrinthe; Magie des Ombres; Miroir Magique; Monstres Demi-Ombre; Porte des Ombres; Rêve; Tempus Fugit'),
    6: L('Brouillard Mortel; Fantasmagorie; Illusion Permanente; Illusion Programmée; Invocation des Animaux; Magie Demi-Ombre; Mirage des Arcanes; Ombres; Subterfuge; Suggestion de Masse; Vision Réelle; Voile Illusoire'),
    7: L('Altération de la Réalité; Destin; Jet Prismatique; Marche des Ombres; Mur Prismatique; Sort Astral; Vision; Sorts de Niveau 1 de Magicien'),
  } },
  cantrips: { label: 'Tours mineurs (tableau 97)', module: 'mage', named: true, levels: {
    'Utilitaires': L('Couleur; Coiffure; Dépoussiérage; Douceur; Éclat; Emballage; Épice; Extermination; Germination; Humidification; Lustre; Nettoyage; Nœud; Rafraîchissement; Rassemblement; Réchauffement; Refroidissement; Salage; Saveur; Séchage'),
    'Inversés': L('Aigreur; Caillage; Croissance Capillaire; Dénouage; Effilochage; Emmêlement; Flétrissement; Nœud Serré; Poussière; Renversement; Souillure; Ternissement'),
    'Prestidigitation': L('Changement; Dissimulation; Distraction; Empalmage; Présentation; Transformation'),
    'Affectant les personnes': L('Bâillement; Clignement; Clin d’Œil; Éternuement; Grattage; Hochement; Rire Bête; Rot; Tic; Toux'),
    'Personnels': L('Abeille; Araignée; Déverrouillage; Doigt de Feu; Insecte; Lumière Bleue; Moucherons; Nuage de Fumée; Pincement; Souris'),
    'Bruitages': L('Boum !; Cliquetis; Gémissement; Grincement; Pas; Plainte; Sifflet; Toc-Toc'),
  } },
};

// Listes de sorts propres à chaque classe, par module de magie (« cleric » = magie divine,
// « mage » = magie profane). Les autres listes du module restent proposées, après celles-ci.
export const CLASS_SPELL_LISTS = {
  cleric: { cleric: ['cleric'] },
  paladin: { cleric: ['cleric'] },
  druid: { cleric: ['druid'] },
  ranger: { cleric: ['druid'], mage: ['mage'] },
  mage: { mage: ['mage', 'cantrips'] },
  illusionist: { mage: ['illusionist', 'cantrips'] },
};

const LISTS_BY_SOURCE = { book: SPELL_LISTS, osric: OSRIC_SPELL_LISTS };

// Listes proposées dans un module de magie (« mage » ou « cleric »), sous forme de groupes à cocher.
// source : 'book', 'osric' ou rien (les deux) ; cls : classe du personnage, pour mettre ses listes en tête.
export function spellGroups(module, { source = 'book', cls = '' } = {}) {
  const out = [];
  const own = CLASS_SPELL_LISTS[cls]?.[module] || [];
  for (const src of source ? [source] : SOURCES.map((s) => s.id)) {
    const entries = Object.entries(LISTS_BY_SOURCE[src]).filter(([, l]) => l.module === module);
    const rank = ([id]) => (own.includes(id) ? own.indexOf(id) : own.length);
    entries.sort((a, b) => rank(a) - rank(b));
    for (const [id, list] of entries) {
      for (const [lvl, names] of Object.entries(list.levels)) {
        const level = list.named || lvl === '0' ? null : Number(lvl);
        const sub = list.named ? lvl : lvl === '0' ? 'Illusions mineures' : `Niveau ${lvl}`;
        out.push({ id: `${src === 'book' ? '' : src + '-'}${id}:${lvl}`, list: id, source: src, own: own.includes(id), label: `${list.label.replace(/ \(.*/, '')}${src === 'book' ? '' : ' (OSRIC)'} – ${sub}`, level,
          items: names.map((name) => ({ name, level, note: level ? '' : `${list.named ? 'Tour mineur' : 'Illusion mineure'}${list.named ? ' – ' + lvl : ''}`, ref: list.label })) });
      }
    }
  }
  return out;
}
