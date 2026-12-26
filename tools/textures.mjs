// Génère les textures d'interface (SVG procéduraux, sans image externe) et les écrit dans
// styles.css, entre les repères « textures:start » et « textures:end ».
// Usage : node tools/textures.mjs   (puis relancer les tests)
// Textures originales : bruit fractal (feTurbulence) teinté, motif répétable sans raccord.
import { readFileSync, writeFileSync } from 'node:fs';

const T = 320; // taille d'un carreau (px)

// Couche de bruit : fréquence, octaves, graine, couleur RVB (0-1), alpha = gain × R + décalage, opacité.
function layer({ freq, oct = 2, seed = 1, rgb, gain, offset, opacity = 1 }) {
  const [r, g, b] = rgb;
  return { freq, oct, seed, m: `0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${gain} 0 0 0 ${offset}`, opacity };
}

function svg(layers, size = T) {
  const f = layers.map((l, i) => `<filter id='f${i}' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${l.freq}' numOctaves='${l.oct}' seed='${l.seed}' stitchTiles='stitch'/><feColorMatrix values='${l.m}'/></filter>`).join('');
  const r = layers.map((l, i) => `<rect width='${size}' height='${size}' filter='url(%23f${i})'${l.opacity < 1 ? ` opacity='${l.opacity}'` : ''}/>`).join('');
  return `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>${f}${r}</svg>")`;
}

const BROWN = [0.36, 0.25, 0.11];
const LIGHT = [0.93, 0.89, 0.8];
const BLACK = [0, 0, 0];

// Parchemin : taches douces, fibres étirées, grain fin.
const pageLight = svg([
  layer({ freq: 0.006, oct: 3, seed: 3, rgb: BROWN, gain: 0.8, offset: -0.34, opacity: 0.32 }),
  layer({ freq: '0.004 0.06', oct: 2, seed: 9, rgb: BROWN, gain: 1.2, offset: -0.66, opacity: 0.18 }),
  layer({ freq: 0.85, oct: 2, seed: 5, rgb: BROWN, gain: 0.5, offset: -0.18, opacity: 0.7 }),
]);
// Papier des cartes : grain très fin, voile léger.
const cardLight = svg([
  layer({ freq: 0.012, oct: 2, seed: 11, rgb: BROWN, gain: 0.6, offset: -0.3, opacity: 0.25 }),
  layer({ freq: 0.9, oct: 2, seed: 4, rgb: BROWN, gain: 0.4, offset: -0.15, opacity: 0.6 }),
]);
// Mode sombre : pierre ardoise (marbrures claires), papier sombre.
const pageDark = svg([
  layer({ freq: 0.006, oct: 3, seed: 3, rgb: LIGHT, gain: 0.7, offset: -0.33, opacity: 0.4 }),
  layer({ freq: 0.8, oct: 2, seed: 5, rgb: LIGHT, gain: 0.3, offset: -0.12, opacity: 0.6 }),
  layer({ freq: 0.02, oct: 2, seed: 8, rgb: BLACK, gain: 1.2, offset: -0.5, opacity: 0.5 }),
]);
const cardDark = svg([
  layer({ freq: 0.012, oct: 2, seed: 11, rgb: LIGHT, gain: 0.5, offset: -0.25, opacity: 0.3 }),
  layer({ freq: 0.9, oct: 2, seed: 4, rgb: LIGHT, gain: 0.25, offset: -0.1, opacity: 0.5 }),
]);
// Cuir sombre de la barre du haut et du menu du bas.
const leather = svg([
  layer({ freq: 0.03, oct: 3, seed: 2, rgb: BLACK, gain: 1.4, offset: -0.55, opacity: 0.55 }),
  layer({ freq: 0.55, oct: 3, seed: 6, rgb: LIGHT, gain: 0.35, offset: -0.14, opacity: 0.55 }),
  layer({ freq: 0.55, oct: 3, seed: 7, rgb: BLACK, gain: 0.6, offset: -0.22, opacity: 0.6 }),
], 240);

// Coin décoratif doré (motif original : filet, volute et losange).
// transform : orientation du coin (le dessin de base est le coin haut-gauche).
const corner = (color, transform) => `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28' fill='none' stroke='${color.replace('#', '%23')}' stroke-width='1.1' stroke-linecap='round'><g transform='${transform}'><path d='M2 26V7a5 5 0 0 1 5-5h19'/><path d='M5 26V10a5 5 0 0 1 5-5h16' opacity='.55'/><path d='M9 13c0-2.5 1.6-4 4-4'/><path d='M12.5 9.5l1.5-1.5 1.5 1.5-1.5 1.5z' fill='${color.replace('#', '%23')}' stroke='none'/></g></svg>")`;
const BL = 'matrix(1 0 0 -1 0 28)', BR = 'rotate(180 14 14)';
const orns = (c) => `--orn-bl: ${corner(c, BL)}; --orn-br: ${corner(c, BR)};`;

const css = `/* textures:start — généré par tools/textures.mjs, ne pas modifier à la main */
:root {
  --tex-page: ${pageLight};
  --tex-card: ${cardLight};
  --tex-leather: ${leather};
  ${orns('#94681f')}
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme=light]) { --tex-page: ${pageDark}; --tex-card: ${cardDark}; ${orns('#d4a656')} }
}
:root[data-theme=dark] { --tex-page: ${pageDark}; --tex-card: ${cardDark}; ${orns('#d4a656')} }
/* textures:end */`;

const path = new URL('../styles.css', import.meta.url);
const s = readFileSync(path, 'utf8');
const re = /\/\* textures:start[\s\S]*?\/\* textures:end \*\//;
if (!re.test(s)) throw new Error('Repères textures:start / textures:end introuvables dans styles.css');
writeFileSync(path, s.replace(re, css));
console.log(`textures écrites (${css.length} caractères)`);
