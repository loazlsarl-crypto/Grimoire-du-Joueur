// Catalogue de la table : talents et compétences à cocher, transcrits de la feuille du groupe.
// Ce sont les règles maison du MJ ; modifiez ce fichier pour les ajuster.

// max : nombre de cases (le talent peut être pris plusieurs fois) ; parent : talent requis ;
// cls : classe concernée par l'astérisque de la feuille ; req : caractéristique minimale.
export const TALENT_GROUPS = [
  { id: 'divers', label: 'Divers', talents: [
    { id: 'chance', name: 'Chance des héros', effect: 'Bonus de +1 aux jets de sauvegarde' },
    { id: 'robustesse', name: 'Robustesse', effect: '5 points de vie supplémentaires', max: 2 },
    { id: 'polyglotte', name: 'Polyglotte', effect: 'Lire et parler 2 langues de plus' },
    { id: 'erudit', name: 'Érudit', effect: '+1 Int' },
    { id: 'force-nature', name: 'Force de la nature', effect: '+1 Force' },
    { id: 'volonte', name: 'Volonté de fer', effect: '+1 Sag' },
    { id: 'reflexes', name: 'Réflexes surhumains', effect: '+1 Dex' },
    { id: 'athletique', name: 'Athlétique', effect: '+1 Constitution' },
  ] },
  { id: 'magie', label: 'Magie', talents: [
    { id: 'duree', name: 'Extension de durée de sorts', effect: 'Durée ×2' },
    { id: 'portee', name: 'Extension de portée', effect: 'Portée ×2' },
    { id: 'sort-sup', name: 'Sort supplémentaire', effect: '2 sorts en plus de niveau différent' },
    { id: 'soigneur', name: 'Soigneur', effect: '+1d4 aux soins', cls: 'cleric' },
    { id: 'maitrise-soins', name: 'Maîtrise des soins', effect: 'Permet de convertir n’importe quel sort en sort de soin (niveau équivalent)', cls: 'cleric', parent: 'soigneur' },
    { id: 'spe-magique', name: 'Spécialisation magique', effect: '+2 par dé de dégâts aux sorts produisant un rayon ou un projectile d’énergie', cls: 'mage' },
    { id: 'vade-retro', name: 'Science du Vade retro', effect: '+2 au D20', cls: 'cleric' },
    { id: 'ext-renvoi', name: 'Extension de renvoi', effect: '+1d4 créatures affectées', cls: 'cleric', parent: 'vade-retro' },
  ] },
  { id: 'voleur', label: 'Voleur', talents: [
    { id: 'grimpeur', name: 'Grimpeur', effect: '+15 % en escalade', cls: 'thief' },
    { id: 'doigts', name: 'Doigts agiles', effect: '+15 % en crochetage', cls: 'thief' },
    { id: 'mecanique', name: 'Savoir-faire mécanique', effect: '+15 % trouver / désamorcer les pièges', cls: 'thief' },
    { id: 'ouie', name: 'Ouïe fine', effect: '+15 % en acuité auditive', cls: 'thief' },
    { id: 'ombre', name: 'Ombre', effect: '+15 % en dissimulation', cls: 'thief' },
    { id: 'pieds', name: 'Pieds agiles', effect: '+15 % en déplacement silencieux', cls: 'thief' },
    { id: 'detrousseur', name: 'Détrousseur', effect: '+15 % en pickpocket', cls: 'thief' },
    { id: 'linguistique', name: 'Linguistique', effect: '+15 % en lecture des langues', cls: 'thief' },
  ] },
  { id: 'combat', label: 'Combat', talents: [
    { id: 'puissance', name: 'Attaque en puissance', effect: 'Échanger un malus d’attaque contre un bonus aux dégâts (+3 / −3)', cls: 'warrior', req: { attr: 'str', min: 15 } },
    { id: 'att-reflexes', name: 'Attaques réflexes', effect: 'Porte plus d’une attaque d’opportunité par round', req: { attr: 'dex', min: 13 } },
    { id: 'enchainement', name: 'Enchaînement', effect: 'Si le PJ tue son adversaire, il peut porter une nouvelle attaque à l’adversaire adjacent', cls: 'warrior', parent: 'att-reflexes' },
    { id: 'deux-armes', name: 'Combat à deux armes', effect: 'Réduit de 2 les malus du combat à 2 armes', req: { attr: 'dex', min: 13 } },
    { id: 'expert-deux-armes', name: 'Expert du combat à 2 armes', effect: 'Réduit de 2 les malus du combat à 2 armes', parent: 'deux-armes', req: { attr: 'dex', min: 15 } },
    { id: 'aveugle', name: 'Combat en aveugle', effect: 'Ne subit pas les handicaps habituels dus à l’aveuglement ou à la cécité' },
    { id: 'initiative', name: 'Science de l’initiative', effect: 'Bonus de +4 à l’initiative' },
    { id: 'critique', name: 'Art du critique', effect: 'Critique possible de 18 à 20', cls: 'warrior' },
    { id: 'fumble', name: 'Art du fumble', effect: 'N’est plus affecté par les échecs critiques « 1 »', cls: 'warrior' },
    { id: 'bouclier', name: 'Expertise du bouclier', effect: 'CA du bouclier +1', cls: 'warrior' },
    { id: 'spe-martiale', name: 'Spécialisation martiale', effect: '+1 au toucher et +2 aux dégâts', max: 3, note: 'Arme(s) choisie(s)' },
    { id: 'spe-martiale-sup', name: 'Spécialisation martiale supérieure', effect: '+2 au toucher, +1 aux dégâts', cls: 'warrior', parent: 'spe-martiale', max: 3, note: 'Arme(s) choisie(s)' },
    { id: 'coups-vicieux', name: 'Coups vicieux', effect: '+1d4 sur l’arme choisie', cls: 'warrior', parent: 'spe-martiale-sup', max: 3, note: 'Arme(s) choisie(s)' },
    { id: 'dur-a-cuire', name: 'Dur à cuire', effect: 'Permet de rester conscient entre 0 et −5 PV', cls: 'warrior' },
    { id: 'tir-precis', name: 'Tir précis', effect: 'Peut tirer sur un adversaire engagé au corps à corps sans subir le malus de −4' },
    { id: 'rage', name: 'Rage de berserker', effect: 'Une fois par jour : +4 en Force, +4 en Constitution, mais malus de +2 à la CA. Une crise de rage dure 3 rounds + 1d6.', cls: 'warrior' },
  ] },
];
export const ALL_TALENTS = TALENT_GROUPS.flatMap((g) => g.talents.map((t) => ({ max: 1, ...t, group: g.id })));
export const TALENT_BY_ID = Object.fromEntries(ALL_TALENTS.map((t) => [t.id, t]));

export const TALENT_COUNT_TABLE = 'Nombre de talents (1d20) : 1–4 → 3 · 5–9 → 4 · 10–14 → 5 · 15–19 → 6 · 20 → 7';
export const TALENT_LEVELS = 'Acquisition : 1er au niveau 1, puis niveaux 4, 7, 10, 13, 16 et 19';

// Compétences en % : moyenne des caractéristiques × multiplicateur, ou valeur fixe.
// base : cochée d'office sur la feuille (colonne de gauche).
export const COMPETENCES = [
  { id: 'fouille', name: 'Fouille', attrs: ['wis', 'int'], mult: 5, base: true },
  { id: 'natation', name: 'Natation', attrs: ['str', 'con'], mult: 5, base: true },
  { id: 'endurance', name: 'Endurance', attrs: ['str', 'con'], mult: 5, base: true },
  { id: 'saut', name: 'Saut', attrs: ['str', 'dex'], mult: 5, base: true },
  { id: 'orientation', name: 'Sens de l’orientation', attrs: ['wis', 'int'], mult: 3, base: true },
  { id: 'equitation', name: 'Équitation', attrs: ['dex', 'int'], mult: 3, base: true },
  { id: 'diplomatie', name: 'Diplomatie', attrs: ['wis', 'int', 'cha'], mult: 5, base: true },
  { id: 'histoire', name: 'Histoire ancienne', attrs: ['int'], mult: 3, base: true },
  { id: 'heraldique', name: 'Héraldique', attrs: ['int'], mult: 3, base: true },
  { id: 'religion', name: 'Religion', attrs: ['wis'], mult: 3, base: true },
  { id: 'equilibre', name: 'Équilibre', attrs: ['dex'], mult: 5, base: true },
  { id: 'ecouter', name: 'Écouter', flat: 15, base: true },
  { id: 'dressage', name: 'Dressage d’animaux', attrs: ['int', 'wis'], mult: 3 },
  { id: 'equitation-vol', name: 'Équitation en vol', attrs: ['dex', 'int'], mult: 2 },
  { id: 'char', name: 'Conduite de char', attrs: ['dex', 'int'], mult: 2 },
  { id: 'navigation', name: 'Navigation', attrs: ['wis', 'int'], mult: 3 },
  { id: 'armurier', name: 'Armurier', attrs: ['dex', 'str'], mult: 2 },
  { id: 'arc-fleches', name: 'Fabrication d’arc et flèches', attrs: ['dex', 'str'], mult: 2 },
  { id: 'forge', name: 'Forge d’arme', attrs: ['dex', 'str'], mult: 2 },
  { id: 'astronomie', name: 'Astronomie', attrs: ['int', 'wis'], mult: 2 },
  { id: 'herboristerie', name: 'Herboristerie', attrs: ['int', 'wis'], mult: 2 },
  { id: 'alchimie', name: 'Alchimie', attrs: ['int', 'wis'], mult: 2, cls: 'mage' },
  { id: 'levres', name: 'Lecture sur les lèvres', attrs: ['int', 'wis'], mult: 2, cls: 'thief' },
  { id: 'cordes', name: 'Maîtrise des cordes', attrs: ['dex'], mult: 3 },
];
export const COMPETENCE_RULE = '20 % à répartir par niveau (maximum 10 % dans une compétence)';

// ---------- listes de la feuille de personnage du groupe ----------
export const ALIGNMENT_ABBR = ['LB', 'NB', 'CB', 'LN', 'N', 'CN', 'LM', 'NM', 'CM']; // même ordre que ALIGNMENTS (grille 3 × 3)
export const ALIGNMENTS = ['Loyal bon', 'Neutre bon', 'Chaotique bon', 'Loyal neutre', 'Neutre', 'Chaotique neutre', 'Loyal mauvais', 'Neutre mauvais', 'Chaotique mauvais'];
export const LANGUAGE_PRESETS = ['Commun', 'Elfe', 'Nain', 'Gnome', 'Petite-gens', 'Argot', 'Gobelin', 'Hobgobelin', 'Troll', 'Orque', 'Gnoll', 'Ettin', 'Homme-lézard', 'Kobold', 'Ogre'];
export const EQUIP_SLOTS = [['bandeau', 'Bandeau'], ['lunettes', 'Lunettes'], ['cape', 'Cape'], ['amulette', 'Amulette'], ['robe', 'Robe'], ['gilet', 'Gilet'],
  ['ceinture', 'Ceinture'], ['bracelets', 'Bracelets'], ['gants', 'Gants'], ['anneau1', 'Anneau'], ['anneau2', 'Anneau (second)'], ['bottes', 'Bottes']];
export const CONTAINERS = ['Sac à dos', 'Sur le sac', 'Ceinture', 'Sacoche'];
export const UNDEAD_TYPES = ['Squelette', 'Zombie', 'Goule', 'Nécrophage', 'Ghast', 'Âme en peine', 'Momie', 'Spectre', 'Vampire', 'Fantôme', 'Liche', 'Spécial'];
export const RATION_BOXES = 18;
export const BACKSTAB_MULTS = ['×2', '×3', '×4', '×5'];
export const BACKGROUND_FIELDS = [
  { title: 'Famille', fields: [['father', 'Père'], ['mother', 'Mère'], ['brothers', 'Frères'], ['sisters', 'Sœurs'], ['bonds', 'État des liens', 'area']] },
  { title: 'Apparence', fields: [['appearance', 'Apparence générale', 'area'], ['clothing', 'Style vestimentaire']] },
  { title: 'Traits', fields: [['morals', '3 traits moraux', 'area'], ['moralsHated', '3 traits moraux non supportés', 'area'], ['positive', 'Traits de caractère positifs', 'area'], ['negative', 'Traits de caractère négatifs', 'area']] },
  { title: 'Motivations et goûts', fields: [['motivations', 'Motivations', 'area'], ['likes', 'Aime', 'area'], ['dislikes', 'N’aime pas', 'area']] },
  { title: 'Peurs et manies', fields: [['phobias', 'Phobies', 'area'], ['tics', 'Tics', 'area'], ['fear', 'Plus grande peur', 'area'], ['phrases', 'Phrases et expressions', 'area']] },
];
export const COMPANION_FIELDS = [['name', 'Nom'], ['kind', 'Race / classe'], ['level', 'Niveau'], ['hp', 'PV'], ['speed', 'Vitesse de déplacement'], ['initiative', 'Initiative'],
  ['str', 'FOR'], ['dex', 'DEX'], ['con', 'CON'], ['int', 'INT'], ['wis', 'SAG'], ['cha', 'CHA'], ['ac', 'Classe d’armure'], ['acRear', 'CA de dos'], ['alignment', 'Alignement']];

// Talents choisis par un personnage.
export const talentCount = (c) => ALL_TALENTS.reduce((a, t) => a + (Number(c.talents[t.id]?.ranks) || 0), 0);
export const chosenTalents = (c) => ALL_TALENTS.filter((t) => c.talents[t.id]?.ranks > 0);
