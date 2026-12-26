// Ambiances d'un plan : elles déterminent les textures du sol, des murs, des portes, de la roche et de l'eau.
// Chaque matière : [motif, couleur de base, contraste]. Les motifs sont fabriqués par
// js/ui/components/textures.js (slabs : dalles, bricks : briques, planks : planches, rock : roche, liquid : liquide).
// images : textures du dossier textures/plans qui remplacent ces motifs dès qu'elles sont chargées
// (carreau sans raccord couvrant 4 × 4 cases). Une matière sans image garde son motif.
export const AMBIENCES = [
  { id: 'classic', label: 'Plan classique', hint: 'Traits simples sur fond clair' },
  { id: 'dungeon', label: 'Donjon de pierre', hint: 'Dalles, murs de pierre, portes en chêne',
    floor: ['slabs', '#b3ab9b', 0.22], wall: ['bricks', '#7b746a', 0.4], rock: ['rock', '#2c2b2d', 0.5], door: ['planks', '#80552f', 0.35], water: ['liquid', '#4a83a3', 0.3],
    accent: '#7c2a2a', doorTint: 'rgba(236,160,80,.34)', // tissu ; bois réchauffé pour que la porte se détache du mur
    images: { floor: 'textures/plans/dungeon-floor.webp', wall: 'textures/plans/dungeon-wall.webp', rock: 'textures/plans/dungeon-rock.webp', door: 'textures/plans/dungeon-door.webp', water: 'textures/plans/dungeon-water.webp' } },
  { id: 'cave', label: 'Caverne', hint: 'Terre battue, roche brute, portes de rondins',
    floor: ['rock', '#b09a7a', 0.28], wall: ['rock', '#6b563f', 0.6], rock: ['rock', '#261f19', 0.6], door: ['planks', '#74512f', 0.5], water: ['liquid', '#34808a', 0.3], accent: '#6d5a2c' },
  { id: 'crypt', label: 'Crypte', hint: 'Dalles froides, blocs taillés, portes de bronze',
    floor: ['slabs', '#a4a6ae', 0.25], wall: ['bricks', '#5b5c68', 0.35], rock: ['rock', '#1b1b21', 0.5], door: ['planks', '#5d7a63', 0.3], water: ['liquid', '#4c6f60', 0.3], wood: ['planks', '#5f5146', 0.4], accent: '#46356b' },
  { id: 'manor', label: 'Manoir', hint: 'Parquet, murs de brique, portes en bois verni',
    floor: ['planks', '#c1966a', 0.25], wall: ['bricks', '#8d5e48', 0.35], rock: ['rock', '#2b211c', 0.4], door: ['planks', '#5b3220', 0.35], water: ['liquid', '#5c97b8', 0.25], wood: ['planks', '#6d3f25', 0.35], accent: '#2f5a4c' },
  { id: 'sewer', label: 'Égouts', hint: 'Briques humides, portes de fer, eau trouble',
    floor: ['bricks', '#989c86', 0.28], wall: ['bricks', '#535c4b', 0.45], rock: ['rock', '#1c211b', 0.5], door: ['planks', '#77706a', 0.25], water: ['liquid', '#76863a', 0.35], wood: ['planks', '#66553c', 0.45], accent: '#5a5f2a' },
  { id: 'ice', label: 'Glace', hint: 'Sol gelé, murs de glace, portes givrées',
    floor: ['rock', '#d3e5ed', 0.14], wall: ['rock', '#7fb0ca', 0.4], rock: ['rock', '#1f3340', 0.5], door: ['planks', '#7f98a5', 0.25], water: ['liquid', '#3d8fc0', 0.3], wood: ['planks', '#8b8a86', 0.3], accent: '#2c5f8c' },
];
// Matières communes aux ambiances qui ne les redéfinissent pas (wood : mobilier).
export const COMMON_MATERIALS = {
  lava: ['liquid', '#d9581f', 0.75], grass: ['rock', '#86a45a', 0.4], rubble: ['rock', '#94897a', 0.8], pit: ['rock', '#17181b', 0.4], wood: ['planks', '#80552f', 0.4],
};
export const AMBIENCE_IDS = AMBIENCES.map((a) => a.id);
export const ambienceOf = (m) => AMBIENCES.find((a) => a.id === m?.ambience) || AMBIENCES[0];
export const DEFAULT_AMBIENCE = 'dungeon'; // nouveaux plans ; un plan d'avant les ambiances reste « classic »
