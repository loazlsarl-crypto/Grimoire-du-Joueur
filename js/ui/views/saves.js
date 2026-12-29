// Sauvegardes : export/import JSON, impression A4, paramètres et aide.
import { CLASSES } from '../../data/model.js';
import { esc, ico, fmtDateTime } from '../dom.js';

export const title = 'Sauvegardes';

// Sauvegarde en ligne : formulaire de connexion, ou état de la synchronisation.
function cloudCard(ctx) {
  const cl = ctx.cloud;
  if (!cl?.configured) return '';
  const msg = cl.message ? `<p class="banner${cl.state === 'err' || cl.state === 'offline' ? ' err' : ''}" role="status">${esc(cl.message)}</p>` : '';
  if (!cl.connected) {
    return `<section class="card cloud" id="cloud-card">
    <h2>Sauvegarde en ligne</h2>
    <p>Connectez-vous pour retrouver vos personnages et vos plans sur tous vos appareils (téléphone, tablette, ordinateur). Sans compte, tout reste enregistré sur cet appareil seulement.</p>
    ${msg}
    <div class="grid g2">
      <div class="fld"><label for="cloud-email">Adresse e-mail</label><input id="cloud-email" type="email" autocomplete="email" inputmode="email" data-ui="cloudEmail" value="${esc(ctx.ui.cloudEmail || '')}"></div>
      <div class="fld"><label for="cloud-password">Mot de passe (6 caractères minimum)</label><input id="cloud-password" type="password" autocomplete="current-password"></div>
    </div>
    <div class="row-actions">
      <button type="button" class="btn primary" data-action="cloud-login"${cl.busy ? ' disabled' : ''}>Se connecter</button>
      <button type="button" class="btn" data-action="cloud-signup"${cl.busy ? ' disabled' : ''}>Créer un compte</button>
      <button type="button" class="btn ghost small" data-action="cloud-recover">Mot de passe oublié</button>
    </div>
  </section>`;
  }
  const states = { sync: 'Synchronisation en cours…', ok: 'À jour', err: 'Erreur de synchronisation', offline: 'Hors ligne : la synchronisation reprendra au retour du réseau', out: '' };
  return `<section class="card cloud" id="cloud-card">
    <h2>Sauvegarde en ligne</h2>
    <p>Connecté : <b>${esc(cl.email)}</b>. Personnages et plans sont synchronisés automatiquement entre les appareils de ce compte.</p>
    <p class="cloud-state" data-state="${esc(cl.state)}">${esc(states[cl.state] || '')}${cl.lastSync ? ` · dernière synchronisation : ${esc(fmtDateTime(cl.lastSync))}` : ''}</p>
    ${msg}
    ${ctx.ui.cloudRecovery ? `<div class="fld narrow"><label for="cloud-new-password">Nouveau mot de passe</label><input id="cloud-new-password" type="password" autocomplete="new-password"></div>
    <div class="row-actions"><button type="button" class="btn primary" data-action="cloud-new-password">Enregistrer le mot de passe</button></div>` : ''}
    <div class="row-actions">
      <button type="button" class="btn" data-action="cloud-sync"${cl.busy ? ' disabled' : ''}>Synchroniser maintenant</button>
      <button type="button" class="btn ghost" data-action="cloud-logout">Se déconnecter</button>
    </div>
    <p class="hint">Les portraits restent sur l’appareil où ils ont été ajoutés. Les réglages de la table restent propres à chaque appareil.</p>
  </section>`;
}

export function render(c, ctx) {
  const s = ctx.db.settings;
  return `<div class="view-head"><h1>Sauvegardes</h1></div>
  ${cloudCard(ctx)}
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
    <p>Stockage local : <b>${esc(ctx.storageKind)}</b>. ${ctx.cloud?.connected ? 'Copie en ligne : personnages et plans de ce compte.' : 'Aucune donnée n’est envoyée à un serveur sans connexion à la sauvegarde en ligne.'}</p>
  </section>
  <section class="card help">
    <h2>Aide</h2>
    <ul>
      <li><b>Tout s’enregistre automatiquement</b> sur cet appareil ; l’état est affiché en haut (« Enregistré » ou « Erreur »).</li>
      <li><b>Champs calculés</b> : la valeur auto s’affiche avec son détail ; saisissez une valeur dans le petit champ « auto » pour la corriger à la main.</li>
      <li><b>Champ vide ≠ 0</b> : un champ laissé vide n’est pas compté comme zéro.</li>
      <li><b>Changer d’appareil</b> : connectez-vous à la sauvegarde en ligne sur les deux appareils, ou exportez le groupe puis importez le fichier sur l’autre appareil.</li>
      <li>Les valeurs suivent les règles de votre MJ : les tableaux d’armes et les listes de sorts pré-remplissent des lignes que vous pouvez corriger.</li>
    </ul>
  </section>`;
}
