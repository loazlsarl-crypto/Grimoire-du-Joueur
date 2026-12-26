// Vignettes des sorts : un motif original choisi d'après le nom du sort (décor seulement).
const g = (d, o = '') => `<path d="${d}" ${o}/>`;
const FILL = 'fill="currentColor" stroke="none"';
// [motif, teinte, mots cherchés dans le nom sans accents, dessin 64 × 64]
const MOTIFS = [
  ['missile', 225, /projectile|missile|fleche|dard|trait|javelot/, `<circle cx="46" cy="19" r="7" ${FILL}/><circle cx="46" cy="19" r="12" opacity=".4"/>${g('M39 24L8 48M42 28L16 55M36 19L12 35', 'opacity=".75"')}`],
  ['sleep', 262, /sommeil|dormi|reve|repos/, `${g('M40 12a19 19 0 1012 30A16 16 0 0140 12z', FILL)}${g('M14 14h8l-8 9h8M10 32h6l-6 7h6')}`],
  ['mirror', 205, /image|miroir|double|illusion|deguis|invisib|flou|fantasm|ombre/, `${g('M32 14a7 7 0 017 7c0 5-3 9-7 9s-7-4-7-9a7 7 0 017-7zM18 54c0-13 6-20 14-20s14 7 14 20')}${g('M15 20a5 5 0 015 5c0 4-2 6-5 6M5 50c0-9 4-14 9-15M49 20a5 5 0 00-5 5c0 4 2 6 5 6M59 50c0-9-4-14-9-15', 'opacity=".5"')}`],
  ['fire', 14, /feu|flamme|brul|embras|incend|pyro|boule/, `${g('M33 7c3 12 17 17 15 33-1 10-8 16-16 16S16 50 16 40c0-8 6-11 7-19 4 3 6 6 6 10 5-6 6-14 4-24z')}${g('M32 35c4 5 7 8 6 13-1 4-3 5-6 5s-6-2-6-6c0-5 4-7 6-12z', FILL)}`],
  ['lightning', 245, /eclair|foudre|electri|tonnerre|orage|tempete/, `${g('M36 5L16 35h13l-6 24 25-34H34z', FILL)}${g('M10 14l6 5M52 44l6 4M8 44l6-2', 'opacity=".6"')}`],
  ['ice', 195, /glace|froid|givre|gel\b|neige|eau|brouillard|brume|vapeur/, g('M32 6v52M9 19l46 26M9 45l46-26M25 10l7 7 7-7M25 54l7-7 7 7M10 28l9-3-2-9M54 36l-9 3 2 9M10 36l9 3-2 9M54 28l-9-3 2-9')],
  ['shield', 215, /bouclier|armure|protection|resist|sanctuaire|abri|globe|mur|garde|pierre|peau/, `${g('M32 7l21 7v15c0 14-9 23-21 28C20 52 11 43 11 29V14z')}${g('M32 16v31M20 28h24', 'opacity=".7"')}`],
  ['heal', 150, /soin|gueri|vie\b|benedi|priere|secours|restaur|regener|purif|eau benite|aide/, `${g('M32 54S10 40 10 24a11 11 0 0122-4 11 11 0 0122 4c0 16-22 30-22 30z')}${g('M32 25v16M24 33h16')}`],
  ['light', 45, /lumiere|clarte|jour|soleil|lueur|aveugl|couleur|danse/, `<circle cx="32" cy="32" r="10" ${FILL}/>${g('M32 6v9M32 49v9M6 32h9M49 32h9M13 13l7 7M44 44l7 7M51 13l-7 7M20 44l-7 7')}`],
  ['charm', 325, /charme|amiti|suggestion|injonction|ordre|confus|peur|effroi|hypno|immobil|paralys|pattern|domin/, `<circle cx="32" cy="32" r="4" ${FILL}/>${g('M32 32c4-6 12-1 9 7-4 9-19 8-21-3-2-13 13-21 25-14 13 8 12 27-1 33M12 14l5 5M52 12l-3 5')}`],
  ['beast', 95, /animal|animaux|insecte|serpent|loup|monture|convocation|invocation|familier|appel/, `<g ${FILL}><ellipse cx="17" cy="27" rx="5" ry="7"/><ellipse cx="27" cy="16" rx="5" ry="8"/><ellipse cx="39" cy="16" rx="5" ry="8"/><ellipse cx="49" cy="27" rx="5" ry="7"/><path d="M32 30c8 0 16 11 14 18-2 6-9 3-14 3s-12 3-14-3c-2-7 6-18 14-18z"/></g>`],
  ['nature', 120, /plante|arbre|enchevetr|bois|baie|shillelagh|vegeta|nature|toile|corde/, g('M32 58V30M32 44c-14 2-20-6-21-18 13 0 20 6 21 18zM32 32c0-14 7-22 21-23 0 14-7 22-21 23zM18 32l14 12M46 16L32 32')],
  ['death', 285, /mort|squelette|necro|cadavre|goule|vampir|malediction|poison|maladie|blessure/, `${g('M32 8c-13 0-21 9-21 20 0 7 3 11 8 14v9h26v-9c5-3 8-7 8-14 0-11-8-20-21-20z')}<circle cx="24" cy="29" r="5" ${FILL}/><circle cx="40" cy="29" r="5" ${FILL}/>${g('M32 36l-3 6h6zM27 51v-5M32 51v-5M37 51v-5')}`],
  ['knowledge', 190, /detect|lecture|lire|comprehen|identif|vision|clairvoy|augure|divination|langage|savoir|connaissance|localis|message|esp\b/, `${g('M5 32c12-18 42-18 54 0-12 18-42 18-54 0z')}<circle cx="32" cy="32" r="9"/><circle cx="32" cy="32" r="3.5" ${FILL}/>`],
  ['travel', 175, /porte|passage|teleport|vol\b|voler|levitation|saut|marche|rapidite|hate|chute|escalad|araignee|ouverture|verrou|dimension/, `${g('M16 58V26a16 16 0 0132 0v32M22 58V28a10 10 0 0120 0v30')}${g('M32 34v14M27 43l5 5 5-5')}${g('M8 58h48')}`],
  ['star', 232, /./, `${g('M32 7l5 20 20 5-20 5-5 20-5-20-20-5 20-5z')}<circle cx="32" cy="32" r="3" ${FILL}/>${g('M50 9v8M46 13h8M12 47v8M8 51h8', 'opacity=".7"')}`],
];
export function spellMotif(name) {
  const t = String(name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return MOTIFS.find(([, , re]) => re.test(t)) || MOTIFS[MOTIFS.length - 1];
}
export function spellArt(name) {
  const [id, hue, , svg] = spellMotif(name);
  return `<span class="spell-art" data-motif="${id}" style="--h:${hue}" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${svg}</svg></span>`;
}
