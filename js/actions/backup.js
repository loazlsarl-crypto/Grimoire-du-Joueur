// Sauvegardes : export et import JSON, impression, réglages de la table.
import { buildExport, parseImport, cloneCharacter, classLabel, nowIso, nextStamp, localDate } from '../data/model.js';
import { blobToDataUrl, dataUrlToBlob } from '../data/storage.js';
import { normalizeMap, cloneMap } from '../data/maps.js';
import { parseNum } from '../rules/calc.js';
import { esc } from '../ui/dom.js';
import { confirmDialog, toast } from '../ui/dialogs.js';
import { buildPrint } from '../ui/print.js';
import { showText } from '../core/files.js';

const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'personnage';

async function makeExport(ctx, list, scope) {
  const portraits = {};
  if (ctx.ui.exportPortraits !== false) {
    for (const c of list) {
      const b = await ctx.portraits.get(c.identity.portraitId);
      if (b) portraits[c.identity.portraitId] = await blobToDataUrl(b);
    }
  }
  return buildExport(list, { portraits, scope, maps: scope === 'all' ? ctx.db.maps : [] });
}

// Valide le fichier et affiche l'aperçu ; rien n'est modifié avant « Importer » puis confirmation.
function previewImport(ctx, text) {
  const box = document.getElementById('import-preview');
  const res = parseImport(text);
  if (!res.ok) {
    ctx.ui.pendingImport = null;
    box.innerHTML = `<div class="banner err" role="alert"><b>Import refusé, aucune donnée modifiée.</b><ul>${res.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>`;
    return;
  }
  ctx.ui.pendingImport = res;
  const ids = new Set(ctx.db.characters.map((c) => c.id));
  const conflicts = res.characters.filter((c) => ids.has(c.id)).length;
  box.innerHTML = `<div class="card preview">
    <h3>Aperçu : ${res.characters.length} personnage(s)</h3>
    <ul>${res.characters.map((c) => `<li><b>${esc(c.identity.name || 'Sans nom')}</b> · ${esc(classLabel(c.identity.cls))}${c.identity.level !== null ? ' niv. ' + esc(c.identity.level) : ''} · modifié ${esc(new Date(c.updatedAt).toLocaleString('fr-FR'))}${ids.has(c.id) ? ' <span class="tag warn">déjà présent</span>' : ''}</li>`).join('')}</ul>
    <fieldset><legend>Mode d’import</legend>
      <label class="check"><input type="radio" name="imp-mode" value="merge" checked><span>Fusionner : ajouter les nouveaux ; remplacer un existant seulement si la version importée est plus récente</span></label>
      <label class="check"><input type="radio" name="imp-mode" value="duplicate"><span>Dupliquer : tout ajouter comme nouveaux personnages</span></label>
      <label class="check"><input type="radio" name="imp-mode" value="replace"><span>Remplacer : écraser les personnages de même identifiant</span></label>
    </fieldset>
    <p class="hint">${conflicts} personnage(s) déjà présent(s) sur cet appareil.</p>
    <button type="button" class="btn primary" id="imp-go" data-action="import-apply">Importer</button>
  </div>`;
}

// Version choisie explicitement par le joueur (remplacement, ou retour d'un élément supprimé) : elle devient
// la plus récente, sinon la synchronisation la remplacerait ou la supprimerait de nouveau.
function makeNewest(db, x, replaced) {
  if (replaced) x.updatedAt = nextStamp(replaced.updatedAt);
  else if (db.deleted[x.id] >= x.updatedAt) x.updatedAt = nextStamp(db.deleted[x.id]);
}

// Plans du fichier : ajoutés ; remplacés seulement en mode « remplacer » ou si plus récents.
function importMaps(db, maps, mode) {
  for (const raw of maps || []) {
    const im = normalizeMap(raw);
    const i = db.maps.findIndex((x) => x.id === im.id);
    makeNewest(db, im, mode === 'replace' && db.maps[i]);
    if (mode === 'duplicate') db.maps.push(i >= 0 ? cloneMap(im, ' (import)') : im);
    else if (i < 0) db.maps.push(im);
    else if (mode === 'replace' || im.updatedAt > db.maps[i].updatedAt) db.maps[i] = im;
  }
}

export const actions = {
  async export(b, ctx) {
    const scope = b.dataset.scope;
    const list = scope === 'all' ? ctx.db.characters : [ctx.c].filter(Boolean);
    if (!list.length) return;
    const text = JSON.stringify(await makeExport(ctx, list, scope), null, 2);
    const name = scope === 'all' ? `grimoire-groupe-${localDate()}.json` : `grimoire-${slug(list[0].identity.name || 'personnage')}-${localDate()}.json`;
    const saved = await ctx.download(name, text);
    if (saved) { ctx.db.lastBackupAt = nowIso(); ctx.save(); ctx.render(); toast('Export prêt.'); }
    else if (saved === false) showText('Copiez ce JSON', text);
  },

  async 'export-copy'(_b, ctx) {
    const text = JSON.stringify(await makeExport(ctx, ctx.db.characters, 'all'), null, 2);
    try { await navigator.clipboard.writeText(text); toast('JSON copié dans le presse-papiers.'); ctx.db.lastBackupAt = nowIso(); ctx.save(); }
    catch { showText('Copiez ce JSON', text); }
  },

  'import-text'(_b, ctx) { previewImport(ctx, document.getElementById('import-text').value); },

  async 'import-apply'(_b, ctx) {
    const res = ctx.ui.pendingImport; const db = ctx.db;
    if (!res) return;
    const mode = document.querySelector('input[name="imp-mode"]:checked')?.value || 'merge';
    const plan = { add: [], replace: [], skip: [] };
    for (const c of res.characters) {
      const ex = db.characters.find((x) => x.id === c.id);
      if (mode === 'duplicate') plan.add.push(ex ? cloneCharacter(c, { suffix: ' (import)' }) : c);
      else if (!ex) plan.add.push(c);
      else if (mode === 'replace' || (mode === 'merge' && c.updatedAt > ex.updatedAt)) plan.replace.push(c);
      else plan.skip.push(c);
    }
    const msg = `${plan.add.length} ajout(s), ${plan.replace.length} remplacement(s), ${plan.skip.length} ignoré(s)${res.maps?.length ? `, ${res.maps.length} plan(s) dans le fichier` : ''}.`;
    if (!(await confirmDialog('Confirmer l’import', msg + (plan.replace.length ? ' Les personnages remplacés seront écrasés.' : ''), { ok: 'Importer', danger: plan.replace.length > 0 }))) return;
    // portraits : stockés sous un nouvel identifiant pour ne jamais partager un blob par erreur
    // (un portrait illisible ou sans place n'interrompt pas l'import ; absent du fichier, celui d'ici est gardé)
    let lost = 0;
    const storePortrait = async (c, old = null) => {
      const pid = c.identity.portraitId;
      const data = pid && res.portraits[pid];
      if (pid && !ctx.portraits.has(pid)) c.identity.portraitId = old;
      if (data) try { c.identity.portraitId = await ctx.portraits.put(dataUrlToBlob(data)); } catch (e) { console.warn(e); lost++; }
    };
    importMaps(db, res.maps, mode);
    for (const c of plan.add) { await storePortrait(c); makeNewest(db, c); db.characters.push(c); }
    for (const c of plan.replace) {
      const old = db.characters.find((x) => x.id === c.id)?.identity.portraitId;
      await storePortrait(c, old);
      const i = db.characters.findIndex((x) => x.id === c.id); // la synchronisation a pu changer la liste entre-temps
      makeNewest(db, c, mode === 'replace' && db.characters[i]);
      if (i < 0) db.characters.push(c); else db.characters[i] = c;
      await ctx.portraits.dropIfUnused(old);
    }
    if (!db.activeCharacterId && db.characters.length) db.activeCharacterId = db.characters[0].id;
    ctx.ui.pendingImport = null;
    ctx.save(); ctx.render();
    toast(`Import terminé : ${msg}${lost ? ` ${lost} portrait(s) non enregistré(s).` : ''}`);
  },

  print(b, ctx) {
    const what = b.dataset.what;
    if (what === 'sheet' && !ctx.c) return;
    printHtml(ctx, buildPrint(what, ctx.c));
  },
};

// Remplit la zone d'impression puis ouvre la boîte d'impression du navigateur.
export function printHtml(ctx, html) {
  document.getElementById('print-root').innerHTML = html;
  ctx.flush();
  setTimeout(() => {
    if (!ctx.printPage('Grimoire du joueur')) toast('Si la fenêtre d’impression ne s’ouvre pas, utilisez la version autonome de l’application.');
  }, 50);
}

export const changes = {
  async 'import-file'(input, ctx) {
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) { toast('Fichier trop volumineux.'); return; }
    previewImport(ctx, await f.text());
  },

  setting(el, ctx) {
    const s = ctx.db.settings; const k = el.dataset.setting;
    if (el.type === 'checkbox') s[k] = el.checked;
    else {
      const v = parseNum(el.value);
      if (v === undefined) { toast('Valeur invalide.'); return; }
      s[k] = v;
    }
    ctx.save();
  },
};
