// Sauvegardes : export/import JSON, impression A4, paramètres et aide.
import { CLASSES } from '../../data/model.js';
import { esc, ico, fmtDateTime } from '../dom.js';

export const title = 'Sauvegardes';

export function render(c, ctx) {
  const s = ctx.db.settings;
  return `<h1>Sauvegardes, impression et paramètres</h1>
  <section class="card">
    <h2>Exporter</h2>
    <p>Fichier JSON versionné, lisible par cette application sur un autre appareil. Dernière sauvegarde exportée : <b>${esc(fmtDateTime(ctx.db.lastBackupAt))}</b>.</p>
    <label class="check" for="exp-portrait"><input type="checkbox" id="exp-portrait" data-ui="exportPortraits"${ctx.ui.exportPortraits !== false ? ' checked' : ''}><span>Inclure les portraits</span></label>
    <div class="row-actions">
      <button type="button" class="btn primary" data-action="export" data-scope="character"${c ? '' : ' disabled'}>${ico('save')} Exporter ${esc(c?.identity.name || 'le personnage actif')}</button>
      <button type="button" class="btn" data-action="export" data-scope="all">${ico('save')} Exporter tout le groupe</button>
      <button type="button" class="btn ghost" data-action="export-copy">${ico('copy')} Copier le JSON du groupe</button>
    </div>
  </section>
  <section class="card">
    <h2>Importer</h2>
    <p>Le fichier est validé, puis un aperçu permet de choisir : fusionner, dupliquer ou remplacer. Rien n’est écrasé sans confirmation.</p>
    <label class="btn" for="import-file">${ico('save')} Choisir un fichier JSON</label>
    <input id="import-file" type="file" accept="application/json,.json" class="sr-only" data-change="import-file">
    <div class="paste"><p class="hint">Ou collez le JSON ici :</p>
      <label for="import-text" class="sr-only">JSON à importer</label>
      <textarea id="import-text" rows="4" placeholder="{ &quot;app&quot;: &quot;grimoire-du-joueur&quot;, … }"></textarea>
      <button type="button" class="btn small" data-action="import-text">Analyser</button></div>
    <div id="import-preview"></div>
  </section>
  <section class="card">
    <h2>Imprimer (A4, noir et blanc)</h2>
    <div class="row-actions">
      <button type="button" class="btn primary" data-action="print" data-what="sheet"${c ? '' : ' disabled'}>${ico('print')} Fiche complète du personnage actif</button>
      <button type="button" class="btn" data-action="print" data-what="blank-common">${ico('print')} Fiche vierge (socle commun)</button>
      ${CLASSES.map((k) => `<button type="button" class="btn small" data-action="print" data-what="blank-${k.id}">Pages vierges ${esc(k.label.toLowerCase())}</button>`).join('')}
    </div>
    <p class="hint">Utilisez « Enregistrer en PDF » dans la fenêtre d’impression du navigateur.</p>
  </section>
  <section class="card">
    <h2>Paramètres de la table</h2>
    <label class="check" for="set-neg"><input type="checkbox" id="set-neg" data-change="setting" data-setting="allowNegativeHp"${s.allowNegativeHp ? ' checked' : ''}><span>Autoriser les PV négatifs</span></label>
    <div class="fld narrow"><label for="set-floor">Plancher des PV négatifs (vide = aucun)</label><input id="set-floor" type="text" inputmode="text" data-change="setting" data-setting="negativeHpFloor" value="${esc(s.negativeHpFloor ?? '')}"></div>
    <label class="check" for="set-clamp"><input type="checkbox" id="set-clamp" data-change="setting" data-setting="clampHealToMax"${s.clampHealToMax !== false ? ' checked' : ''}><span>Les soins ne dépassent pas les PV maximum</span></label>
    <p class="hint">Un personnage n’est jamais supprimé automatiquement, quels que soient ses PV.</p>
    <p>Stockage local : <b>${esc(ctx.storageKind)}</b>. Aucune donnée n’est envoyée à un serveur.</p>
  </section>
  <section class="card help">
    <h2>Aide</h2>
    <ul>
      <li><b>Tout s’enregistre automatiquement</b> sur cet appareil ; l’état est affiché en haut (« Enregistré » ou « Erreur »).</li>
      <li><b>Champs calculés</b> : la valeur auto s’affiche avec son détail ; saisissez une valeur dans le petit champ « auto » pour la corriger à la main.</li>
      <li><b>Champ vide ≠ 0</b> : un champ laissé vide n’est pas compté comme zéro.</li>
      <li><b>Changer d’appareil</b> : exportez le groupe, puis importez le fichier sur l’autre appareil. Pas de synchronisation automatique.</li>
      <li>Les valeurs suivent les règles de votre MJ : l’application ne contient aucune table officielle.</li>
    </ul>
  </section>`;
}
