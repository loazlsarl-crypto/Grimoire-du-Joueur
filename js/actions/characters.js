// Personnages : création, ouverture, duplication, archivage, suppression, portrait.
import { newCharacter, cloneCharacter, CLASSES, markDeleted } from '../data/model.js';
import { shrinkImage } from '../data/storage.js';
import { esc } from '../ui/dom.js';
import { openDialog, confirmDialog, toast } from '../ui/dialogs.js';

export const actions = {
  async 'new-char'(_b, ctx) {
    const v = await openDialog({
      title: 'Nouveau personnage',
      body: `<div class="fld"><label for="nc-name">Nom</label><input id="nc-name" type="text" autocomplete="off"></div>
        <div class="fld"><label for="nc-cls">Classe</label><select id="nc-cls">${CLASSES.map((k) => `<option value="${k.id}">${k.label}</option>`).join('')}</select></div>
        <div class="fld"><label for="nc-camp">Campagne</label><input id="nc-camp" type="text" autocomplete="off" value="${esc(ctx.ui.campaign || '')}"></div>`,
      buttons: [{ label: 'Annuler', value: null }, { label: 'Créer', cls: 'primary', value: (w) => ({ name: w.querySelector('#nc-name').value.trim(), cls: w.querySelector('#nc-cls').value, campaign: w.querySelector('#nc-camp').value.trim() }) }],
    });
    if (!v) return;
    const c = newCharacter(v);
    ctx.db.characters.push(c);
    ctx.db.activeCharacterId = c.id;
    ctx.save();
    ctx.go('fiche');
  },

  'open-char'(b, ctx) { ctx.db.activeCharacterId = b.dataset.id; ctx.save(); ctx.go('fiche'); },
  'play-char'(b, ctx) { ctx.db.activeCharacterId = b.dataset.id; ctx.save(); ctx.go('partie'); },

  async 'dup-char'(b, ctx) {
    const src = ctx.db.characters.find((x) => x.id === b.dataset.id);
    if (!src) return;
    const copy = cloneCharacter(src);
    copy.identity.portraitId = await ctx.portraits.copy(src.identity.portraitId);
    ctx.db.characters.push(copy);
    ctx.save(); ctx.render();
    toast(`« ${copy.identity.name} » créé.`);
  },

  'arch-char'(b, ctx) {
    const c = ctx.db.characters.find((x) => x.id === b.dataset.id);
    if (!c) return;
    const flip = () => { c.archived = !c.archived; ctx.touch(c); ctx.render(); };
    flip();
    toast(c.archived ? 'Personnage archivé.' : 'Personnage désarchivé.', { action: 'Annuler', onAction: flip });
  },

  async 'del-char'(b, ctx) {
    const db = ctx.db;
    const c = db.characters.find((x) => x.id === b.dataset.id);
    if (!c) return;
    const ok = await confirmDialog('Supprimer définitivement ?', `« ${c.identity.name || 'Sans nom'} » sera supprimé de cet appareil. Pensez à l’exporter avant si besoin. Cette action est irréversible.`, { ok: 'Supprimer', danger: true });
    if (!ok) return;
    const i = db.characters.findIndex((x) => x.id === c.id); // la synchronisation a pu changer la liste entre-temps
    if (i >= 0) db.characters.splice(i, 1);
    markDeleted(db, c.id, c.updatedAt);
    if (db.activeCharacterId === c.id) db.activeCharacterId = db.characters.find((x) => !x.archived)?.id ?? db.characters[0]?.id ?? null;
    await ctx.portraits.dropIfUnused(c.identity.portraitId);
    ctx.save(); ctx.render();
    toast('Personnage supprimé.');
  },

  async 'portrait-del'(_b, ctx) {
    const c = ctx.c; const id = c.identity.portraitId;
    c.identity.portraitId = null;
    await ctx.portraits.dropIfUnused(id);
    ctx.touch(c); ctx.render();
  },
};

export const changes = {
  async portrait(input, ctx) {
    const f = input.files?.[0];
    if (!f) return;
    if (!/^image\//.test(f.type)) { toast('Choisissez une image.'); return; }
    const c = ctx.c;
    try {
      const old = c.identity.portraitId;
      c.identity.portraitId = await ctx.portraits.put(await shrinkImage(f));
      await ctx.portraits.dropIfUnused(old);
      ctx.touch(c); ctx.render();
    } catch (e) { console.error(e); toast('Impossible d’enregistrer le portrait.'); }
  },
};
