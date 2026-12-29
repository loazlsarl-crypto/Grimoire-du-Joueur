// Construit dist/grimoire-du-joueur.html : toute l'application dans un seul fichier,
// à ouvrir directement dans un navigateur (sans serveur, sans installation).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const dataUri = (p) => `data:image/webp;base64,${readFileSync(new URL(p, root)).toString('base64')}`;
const js = (await build({ entryPoints: [new URL('js/app.js', root).pathname], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', charset: 'utf8' })).outputFiles[0].text
  .replace(/textures\/plans\/[\w.-]+\.webp/g, (p) => dataUri(p)); // textures des plans, citées dans js/data/ambiences.js
// les textures (dossier textures/) sont intégrées au fichier
const css = read('styles.css').replace(/url\((textures\/[\w./-]+\.webp)\)/g, (_, p) => `url(${dataUri(p)})`)
  .replace(/url\((fonts\/[\w.-]+\.woff2)\)/g, (_, p) => `url(data:font/woff2;base64,${readFileSync(new URL(p, root)).toString('base64')})`); // polices
const svg = 'data:image/svg+xml;base64,' + Buffer.from(read('icons/icon.svg')).toString('base64');
let html = read('index.html')
  .replace(/<link rel="manifest"[^>]*>\n/, '')
  .replace(/<link rel="apple-touch-icon"[^>]*>\n/, '')
  .replace(/<!-- seuls les scripts[^\n]*\n<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '') // ici, script et images sont dans la page
  .replace(/<meta name="claude:search"[^>]*>\n/, '')
  .replace(/icons\/icon\.svg/g, svg);
const parts = html.split('<link rel="stylesheet" href="styles.css">');
if (parts.length !== 2) throw new Error('feuille de style introuvable dans index.html');
html = parts.join(`<style>\n${css}\n</style>`);
const tag = '<script type="module" src="js/app.js"></script>';
if (!html.includes(tag)) throw new Error('script principal introuvable dans index.html');
html = html.replace(tag, () => '');
html = html.replace('</body>', () => `<script>\n${js.replace(/<\/script/gi, '<\\/script')}</script>\n</body>`);
mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/grimoire-du-joueur.html', root), html);
console.log('dist/grimoire-du-joueur.html', Math.round(html.length / 1024), 'Ko');
