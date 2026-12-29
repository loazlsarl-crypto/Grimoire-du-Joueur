// Scénarios d'acceptation du cahier des charges, exécutés dans Chromium (Playwright).
// Usage : node tests/acceptance.cjs   (lance son propre serveur statique sur localhost)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

let failures = 0, passes = 0;
async function check(name, fn) {
  try { await fn(); passes++; console.log('  ✓ ' + name); }
  catch (e) { failures++; console.log('  ✗ ' + name + '\n      ' + (e.stack || e).toString().split('\n').slice(0, 3).join('\n      ')); }
}
// scénario qui a son propre contexte de navigateur : il tourne en même temps que les autres
const side = [];
function checkAside(name, fn) { side.push(check(name, fn)); }
function eq(a, b, msg) { if (a !== b) { const s = (x) => { const t = JSON.stringify(x); return t && t.length > 300 ? diff(a, b) : t; }; throw new Error(`${msg || ''} attendu ${s(b)}, obtenu ${s(a)}`); } }
function diff(a, b) { a = String(a); b = String(b); let i = 0; while (a[i] === b[i]) i++; return `…[diff à ${i}] ${a.slice(i - 60, i + 60)} || ${b.slice(i - 60, i + 60)}`; }
function ok(v, msg) { if (!v) throw new Error(msg || 'condition fausse'); }

(async () => {
  const srv = await serve();
  const BASE = `http://localhost:${srv.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage(); globalThis.__page = page;
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => { errors.push('Boîte native inattendue : ' + d.message()); d.dismiss(); });

  const go = async (route) => { await page.evaluate((r) => { location.hash = r; }, route); await page.waitForTimeout(120); };
  const flush = () => page.evaluate(() => window.__grimoire.flush());
  const db = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__grimoire.db)));
  const confirmModal = async (label) => { await page.locator('.modal .btn', { hasText: label }).click(); await page.waitForTimeout(80); };
  const fillNum = async (sel, v) => { await page.fill(sel, String(v)); };
  const out = (key) => page.locator(`[data-out="${key}"]`).first().textContent();

  await page.goto(BASE);
  await page.waitForFunction(() => window.__grimoire?.db);

  console.log('Création');
  await check('démarre avec une fiche vierge', async () => {
    const d = await db();
    eq(d.characters.length, 1); eq(d.characters[0].identity.name, '');
    ok(page.url().endsWith('#fiche'), 'route #fiche');
  });
  const classes = [['Aldra', 'warrior'], ['Sill', 'thief'], ['Mira', 'mage'], ['Frère Odo', 'cleric']];
  await check('crée les quatre classes et renseigne des champs', async () => {
    await page.fill('#f-identity_name', classes[0][0]);
    await page.fill('#f-identity_campaign', 'Les Marches');
    await fillNum('#f-identity_level', 3);
    for (const [name, cls] of classes.slice(1)) {
      await go('accueil');
      await page.click('[data-action="new-char"]');
      await page.fill('#nc-name', name);
      await page.selectOption('#nc-cls', cls);
      await page.fill('#nc-camp', 'Les Marches');
      await confirmModal('Créer');
      await page.fill('#f-identity_race', 'Humain');
      await page.fill('#f-attributes_int_score', '16');
    }
    const d = await db();
    eq(d.characters.length, 4);
    eq(d.characters.map((c) => c.identity.cls).sort().join(), 'cleric,mage,thief,warrior');
  });
  await check('changement de personnage et rechargement : tout reste intact', async () => {
    const before = (await db()).characters;
    await page.selectOption('#char-switch', before[0].id);
    await flush();
    await page.reload(); await page.waitForFunction(() => window.__grimoire?.db);
    const after = (await db()).characters;
    eq(JSON.stringify(after), JSON.stringify(before));
    eq((await db()).activeCharacterId, before[0].id);
    eq(await page.inputValue('#char-switch'), before[0].id);
  });
  await check('changement de classe confirmé conserve le module masqué', async () => {
    await go('classe');
    await page.fill('#f-classData_warrior_favorite', 'Parade croisée');
    await go('fiche');
    await page.selectOption('#f-identity_cls', 'thief');
    await confirmModal('Annuler');
    eq((await db()).characters[0].identity.cls, 'warrior', 'annulation');
    await page.selectOption('#f-identity_cls', 'thief');
    await confirmModal('Changer de classe');
    await page.selectOption('#f-identity_cls', 'warrior');
    await confirmModal('Changer de classe');
    eq((await db()).characters[0].classData.warrior.favorite, 'Parade croisée');
  });

  console.log('Combat');
  await check('PV 22/17, dégâts 4 puis soins 3 = 16 ; annuler les soins = 13', async () => {
    await go('combat');
    await fillNum('#f-combat_hpMax', 22);
    await fillNum('#f-combat_hpCur', 17);
    await go('partie');
    await page.fill('#hp-amount', '4'); await page.click('.hp-card [data-action="hp-damage"][data-from]');
    await page.fill('#hp-amount', '3'); await page.click('.hp-card [data-action="hp-heal"][data-from]');
    eq((await out('hp')).trim(), '16 / 22');
    await page.click('.hp-card [data-action="undo-last"]');
    eq((await out('hp')).trim(), '13 / 22');
    await go('combat');
    eq(await page.inputValue('#f-combat_hpCur'), '13', 'fiche Combat actualisée');
  });
  await check('aucune suppression automatique à 0 PV ; PV négatifs refusés par défaut', async () => {
    await go('partie');
    await page.fill('#hp-amount', '50'); await page.click('.hp-card [data-action="hp-damage"][data-from]');
    eq((await out('hp')).trim(), '0 / 22');
    eq((await db()).characters.length, 4);
    await page.click('.hp-card [data-action="undo-last"]');
    eq((await out('hp')).trim(), '13 / 22');
  });
  await check('dés : D20 et 3d6+2 affichent chaque résultat et le total', async () => {
    await page.fill('#dice-count', '3'); await page.fill('#dice-mod', '2');
    await page.click('[data-action="roll"][data-sides="6"]');
    const dies = await page.locator('#roll-result .dies b').allTextContents();
    eq(dies.length, 3);
    const total = Number((await page.locator('#roll-result .tot').textContent()).replace(/[^0-9-]/g, ''));
    eq(total, dies.reduce((a, b) => a + Number(b), 0) + 2);
  });

  console.log('Inventaire');
  await check('3 objets de poids 2 = 6 ; quantité 4 = 8', async () => {
    await go('sac');
    await page.click('[data-action="row-add"][data-list="inventory.items"]');
    const id = (await db()).characters[0].inventory.items[0].id;
    const base = `#f-inventory_items__${id.replace(/[^A-Za-z0-9_-]/g, '_')}_`;
    await page.fill(base + 'name', 'Flasques d’huile');
    await page.fill(base + 'qty', '3');
    await page.fill(base + 'unitWeight', '2');
    eq((await out('iw:' + id)).trim(), '6 kg');
    await page.fill(base + 'qty', '4');
    eq((await out('iw:' + id)).trim(), '8 kg');
    eq((await out('load')).trim(), '8 kg');
  });
  await check('consommer une potion sans valeur négative', async () => {
    await page.click('[data-action="row-add"][data-list="inventory.magicItems"]');
    const id = (await db()).characters[0].inventory.magicItems[0].id;
    const base = `#f-inventory_magicItems__${id.replace(/[^A-Za-z0-9_-]/g, '_')}_`;
    await page.fill(base + 'name', 'Potion de soins');
    await page.fill(base + 'charges', '1');
    await page.press(base + 'charges', 'Tab');
    await page.click(`[data-action="consume"][data-id="${id}"]`);
    await confirmModal('Consommer');
    eq((await db()).characters[0].inventory.magicItems[0].charges, 0);
    ok(await page.locator(`[data-action="consume"][data-id="${id}"]`).isDisabled(), 'bouton désactivé à 0');
    await page.fill(base + 'charges', '-2');
    eq(await page.getAttribute(base + 'charges', 'aria-invalid'), 'true');
    eq((await db()).characters[0].inventory.magicItems[0].charges, 0, 'valeur négative non enregistrée');
  });
  await check('bourse : retrait supérieur au contenu refusé', async () => {
    await page.fill('#f-inventory_purse_po', '10');
    await page.click('[data-action="coin"][data-coin="po"][data-dir="-1"]');
    await page.fill('#dlg-num', '15'); await confirmModal('Valider');
    eq((await db()).characters[0].inventory.purse.po, 10);
    await page.click('[data-action="coin"][data-coin="po"][data-dir="-1"]');
    await page.fill('#dlg-num', '4'); await confirmModal('Valider');
    eq((await db()).characters[0].inventory.purse.po, 6);
  });

  console.log('Sorts');
  await check('préparer deux occurrences, en lancer une, l’autre disponible ; annuler et récupérer', async () => {
    const mira = (await db()).characters.find((c) => c.identity.cls === 'mage');
    await page.selectOption('#char-switch', mira.id);
    await go('classe');
    await page.fill('#f-classData_mage_slots_0_base', '2');
    await page.click('[data-action="row-add"][data-list="classData.mage.spells"]');
    const sid = (await db()).characters.find((c) => c.id === mira.id).classData.mage.spells[0].id;
    const base = `#f-classData_mage_spells__${sid.replace(/[^A-Za-z0-9_-]/g, '_')}_`;
    await page.fill(base + 'level', '1');
    await page.fill(base + 'name', 'Projectile magique');
    await page.click(`[data-action="prepare"][data-id="${sid}"]`);
    await page.click(`[data-action="prepare"][data-id="${sid}"]`);
    let m = (await db()).characters.find((c) => c.id === mira.id).classData.mage;
    eq(m.preparations.length, 1); eq(m.preparations[0].quantityPrepared, 2);
    // troisième préparation : dépassement -> refus sans dérogation
    await page.click(`[data-action="prepare"][data-id="${sid}"]`);
    await confirmModal('Annuler');
    m = (await db()).characters.find((c) => c.id === mira.id).classData.mage;
    eq(m.preparations[0].quantityPrepared, 2, 'dépassement refusé');
    await go('partie');
    const pid = m.preparations[0].id;
    await page.click(`[data-action="cast"][data-id="${pid}"]`);
    eq((await out('pc:' + pid)).trim(), '1 / 2');
    await page.click(`[data-action="uncast"][data-id="${pid}"]`);
    eq((await out('pc:' + pid)).trim(), '2 / 2');
    await page.click(`[data-action="cast"][data-id="${pid}"]`);
    await page.click(`[data-action="cast"][data-id="${pid}"]`);
    eq((await out('pc:' + pid)).trim(), '0 / 2');
    await page.click(`[data-action="cast"][data-id="${pid}"]`);
    await confirmModal('Annuler');
    eq((await out('pc:' + pid)).trim(), '0 / 2', 'pas de lancer au-delà sans dérogation');
    await page.click('[data-action="recover"][data-cls="mage"]');
    await confirmModal('Récupérer');
    eq((await out('pc:' + pid)).trim(), '2 / 2');
    await go('classe');
    eq((await out('sl:mage:1:r')).trim(), '2');
  });

  console.log('Talents et compétences');
  await check('compétence calculée d’après les caractéristiques, points répartis, case « connue »', async () => {
    const aldra = (await db()).characters.find((c) => c.identity.cls === 'warrior');
    await page.selectOption('#char-switch', aldra.id);
    await go('fiche');
    for (const [k, val] of [['str', 19], ['dex', 15], ['con', 17], ['int', 9], ['wis', 13], ['cha', 12]]) await page.fill(`#f-attributes_${k}_score`, String(val));
    await go('competences');
    eq((await out('ct:fouille')).trim(), '55'); // (13 + 9) / 2 × 5
    eq((await out('ct:natation')).trim(), '90'); // (19 + 17) / 2 × 5
    eq((await out('ct:diplomatie')).trim(), '56'); // (13 + 9 + 12) / 3 × 5, arrondi inférieur
    eq((await out('ct:ecouter')).trim(), '15');
    await page.fill('#f-competences_fouille_bonus', '10');
    eq((await out('ct:fouille')).trim(), '65');
    eq((await out('ct:forge')).trim(), '—', 'non connue par défaut');
    await page.check('#f-competences_forge_known');
    eq((await out('ct:forge')).trim(), '34'); // (15 + 19) / 2 × 2
  });
  await check('talents à cocher : rangs multiples, talent dépendant verrouillé, affichage en mode Partie', async () => {
    const sub = page.locator('[data-action="talent"][data-id="spe-martiale-sup"][data-rank="1"]');
    ok(await sub.isDisabled(), 'sous-talent verrouillé sans le parent');
    await page.click('[data-action="talent"][data-id="spe-martiale"][data-rank="1"]');
    await page.click('[data-action="talent"][data-id="rage"][data-rank="1"]');
    await page.click('[data-action="talent"][data-id="robustesse"][data-rank="2"]');
    ok(!(await sub.isDisabled()), 'sous-talent déverrouillé');
    eq((await out('talentN')).trim(), '4');
    await page.click('[data-action="talent"][data-id="robustesse"][data-rank="2"]');
    eq((await db()).characters.find((c) => c.identity.cls === 'warrior').talents.robustesse.ranks, 1);
    await page.fill('#f-talents_spe-martiale_note', 'Cimeterre');
    await go('partie');
    const txt = await page.locator('.play-talents').textContent();
    ok(txt.includes('Spécialisation martiale') && txt.includes('Cimeterre') && txt.includes('Rage de berserker'), txt);
  });

  await check('listes à cocher de la feuille : alignement, langues, rations, vade retro', async () => {
    await go('fiche');
    await page.click('[data-action="align"][data-value="Chaotique neutre"]');
    await page.fill('#f-fiche-con', '+3');
    eq((await db()).characters.find((x) => x.identity.cls === 'warrior').attributes.con.hpBonus, '+3');
    await go('competences');
    await page.click('[data-action="lang-toggle"][data-name="Commun"]');
    await page.click('[data-action="lang-toggle"][data-name="Orque"]');
    await page.click('[data-action="lang-toggle"][data-name="Orque"]');
    const c = (await db()).characters.find((x) => x.identity.cls === 'warrior');
    eq(c.identity.alignment, 'Chaotique neutre');
    eq(c.languages.map((l) => l.name).join(), 'Commun');
    await go('sac');
    await page.click('[data-action="rations"][data-n="5"]');
    await page.click('[data-action="rations"][data-n="5"]');
    eq((await db()).characters.find((x) => x.id === c.id).inventory.rations, 4);
    const odo = (await db()).characters.find((x) => x.identity.cls === 'cleric');
    await page.selectOption('#char-switch', odo.id);
    await go('classe');
    await page.click('[data-action="turning-preset"]');
    await page.click('[data-action="turning-preset"]');
    eq((await db()).characters.find((x) => x.id === odo.id).classData.cleric.turning.length, 12);
  });
  await check('arme : total toucher (Force + Magie) reporté dans le TACO final', async () => {
    const aldra = (await db()).characters.find((c) => c.identity.cls === 'warrior');
    await page.selectOption('#char-switch', aldra.id);
    await go('combat');
    await page.fill('#f-combat_tacoBase', '18');
    await page.click('[data-action="row-add"][data-list="combat.weapons"]');
    const wid = (await db()).characters.find((c) => c.id === aldra.id).combat.weapons[0].id;
    const base = `#f-combat_weapons__${wid.replace(/[^A-Za-z0-9_-]/g, '_')}_`;
    await page.fill(base + 'name', 'Cimeterre');
    await page.fill(base + 'hitStr', '3'); await page.fill(base + 'hitMagic', '0');
    await page.fill(base + 'dmgStr', '7');
    eq((await out('wh:' + wid)).trim(), '+3');
    eq((await out('wd:' + wid)).trim(), '+7');
    eq((await out('wt:' + wid)).trim(), '15');
  });

  await check('tableaux du livre : choisir une arme et des sorts dans les listes', async () => {
    const pick = async (names, q) => { for (const n of names) { await page.fill('#pick-q', q ? n : ''); await page.locator('.pick-item:visible', { hasText: n }).first().locator('input').check(); } };
    const mageId = (await db()).characters.find((x) => x.identity.cls === 'mage').id;
    const active = async () => (await db()).characters.find((x) => x.id === mageId);
    await page.selectOption('#char-switch', mageId);
    await go('combat');
    await page.click('[data-action="pick-weapon"]');
    await pick(['Épée longue', 'Arc long composite'], true);
    await page.click('#dialog-root .btn.primary');
    let c = await active();
    const w = c.combat.weapons.slice(-2);
    eq(w[0].name, 'Épée longue'); eq(w[0].dmgSM, '1-8'); eq(w[0].dmgL, '1-12');
    eq(w[1].range, 'C 6 / M 12 / L 21'); eq(w[1].attacks, '2');
    await go('classe');
    const before = c.classData.mage.spells.length;
    await page.click('[data-action="pick-spell"]');
    await pick(['Boule de Feu', 'Toile d’Araignée'], true);
    await page.click('#dialog-root .btn.primary');
    c = await active();
    const sp = c.classData.mage.spells.slice(before);
    eq(sp.map((s) => s.name + ':' + s.level).join(), 'Toile d’Araignée:2,Boule de Feu:3');
    await page.click('[data-action="pick-spell"]');
    await page.fill('#pick-q', 'boule de feu');
    ok(await page.locator('.pick-item:visible', { hasText: /^Boule de Feu/ }).first().locator('input').isDisabled(), 'sort déjà au grimoire non reproposé');
    await page.keyboard.press('Escape');
  });

  console.log('Plans de donjon');
  await check('tracer une salle, poser une porte et un repère, annuler, persistance', async () => {
    await go('plans');
    await page.click('[data-action="map-new"]');
    await page.fill('#nm-name', 'Crypte');
    await confirmModal('Créer');
    await page.waitForSelector('.studio');
    await page.click('[data-action="map-ambience"][data-id="classic"], [data-tab="ambience"]');
    await page.click('[data-action="map-ambience"][data-id="classic"]');
    await page.click('[data-action="studio-close"]');
    await page.waitForSelector('#map-select');
    // point écran du centre d'une case du plan (coordonnées libres, négatives comprises) ; fait défiler au besoin
    const cellPt = (cx, cy) => page.evaluate(([cx, cy]) => {
      const c = document.querySelector('#map-space'), s = document.querySelector('#map-scroll');
      const cell = +c.dataset.cell, lx = (cx - c.dataset.x0) * cell + cell / 2, ly = (cy - c.dataset.y0) * cell + cell / 2;
      if (lx - s.scrollLeft < cell || lx - s.scrollLeft > s.clientWidth - cell) s.scrollLeft = lx - s.clientWidth / 2;
      if (ly - s.scrollTop < cell || ly - s.scrollTop > s.clientHeight - cell) s.scrollTop = ly - s.clientHeight / 2;
      let r = c.getBoundingClientRect();
      if (r.top + ly < 100 || r.top + ly > innerHeight - 30) { window.scrollBy(0, r.top + ly - innerHeight / 2); r = c.getBoundingClientRect(); }
      return [r.left + lx, r.top + ly];
    }, [cx, cy]);
    const openMods = async () => { if (!(await page.locator('#map-mods').evaluate((d) => d.open))) await page.click('#map-mods > summary'); };
    {
      const tap = async () => { await page.evaluate(() => window.scrollTo(0, 0)); const bb = await page.locator('#map-scroll').boundingBox(); await page.mouse.click(bb.x + 60, bb.y + 60); };
      await tap(); await page.mouse.move(300, 500); await page.mouse.down(); await page.mouse.move(420, 560); await page.mouse.up();
      eq(Object.keys((await db()).maps[0].cells).length, 0, 'aucun outil choisi : rien ne se dessine');
      await page.click('.map-tools [data-tool="room"]'); await tap();
      eq(Object.keys((await db()).maps[0].cells).length, 0, 'un simple toucher ne crée pas de salle');
      ok(/Glissez/.test(await page.textContent('#map-dim')));
    }
    await page.click('.map-tools [data-tool="room"]');
    await page.evaluate(() => window.scrollTo(0, 0));
    await cellPt(6, 5); await cellPt(2, 2); // le défilement se cale avant de relever les points
    const [p1, p2, p3] = [await cellPt(2, 2), await cellPt(4, 3), await cellPt(6, 5)];
    await page.mouse.move(...p1); await page.mouse.down(); await page.mouse.move(...p2); await page.mouse.move(...p3);
    eq(await page.textContent('#map-dim'), 'Salle : 5 × 4 cases · 5 × 4 m', 'dimension affichée pendant le tracé');
    await page.mouse.up();
    ok(!/Salle/.test(await page.textContent('#map-dim')), 'dimension retirée après le tracé');
    let m = (await db()).maps[0];
    eq(Object.keys(m.cells).length, 20, 'salle 5 × 4');
    const clickCell = async (cx, cy) => { await page.mouse.click(...(await cellPt(cx, cy))); };
    await openMods();
    await page.click('.map-tools [data-tool="door"]');
    await clickCell(2, 3);
    await page.click('.map-tools [data-tool="note"]');
    await clickCell(4, 4);
    m = (await db()).maps[0];
    eq(m.tokens.map((t) => t.k).join(), 'door,note');
    await page.fill(`[data-note="${m.tokens[1].id}"]`, 'Sarcophage');
    await page.click('.map-status [data-action="map-undo"]');
    eq((await db()).maps[0].tokens.length, 1, 'annulation du repère');
    await page.click('.map-tools [data-tool="erase"]');
    await clickCell(6, 5);
    eq(Object.keys((await db()).maps[0].cells).length, 19);
    await flush();
    await page.reload(); await page.waitForFunction(() => window.__grimoire?.db);
    m = (await db()).maps[0];
    eq(m.name, 'Crypte'); eq(Object.keys(m.cells).length, 19); eq(m.tokens.length, 1);
    await page.click('.map-tools [data-tool="link"]');
    const [l1, l2] = [await cellPt(5, 3), await cellPt(12, 3)];
    await page.mouse.move(...l1); await page.mouse.down(); await page.mouse.move(...l2, { steps: 2 });
    eq(await page.textContent('#map-dim'), 'Trait de liaison : 7 cases · 7 m');
    await page.mouse.up();
    eq((await db()).maps[0].links.length, 1, 'connecteur enregistré');
    await page.click('.map-tools [data-tool="corridor"]');
    {
      const [c1, c2] = [await cellPt(2, 2), await cellPt(-6, 2)];
      await page.mouse.move(...c1); await page.mouse.down(); await page.mouse.move(...c2, { steps: 3 }); await page.mouse.up();
      ok((await db()).maps[0].cells['-6,2'] === 'floor', 'tracé à gauche de l’origine : le plan s’agrandit');
      ok(await page.evaluate(() => +document.querySelector('#map-space').dataset.x0 <= -14), 'marge libre redonnée au-delà du nouveau dessin');
      await page.click('.map-status [data-action="map-undo"]');
      eq((await db()).maps[0].cells['-6,2'], undefined, 'annulation du couloir');
    }
    await openMods();
    await page.click('.map-tools [data-tool="portal"]');
    await clickCell(2, 3);
    await page.selectOption('[data-change="map-portal-target"]', '+');
    let all = (await db()).maps;
    eq(all.length, 2, 'nouveau plan créé depuis le connecteur');
    eq(all[0].tokens.find((t) => t.k === 'portal').to, all[1].id, 'porte reliée au nouveau plan');
    await page.click('.map-legend [data-action="map-open"]');
    eq(await page.inputValue('#map-select'), all[1].id, 'le connecteur ouvre le plan de destination');
    await page.click(`.map-graph [data-action="map-open"][data-id="${all[0].id}"]`);
    await page.click('.map-tools [data-tool="pan"]');
    await clickCell(2, 3);
    eq(await page.inputValue('#map-select'), all[1].id, 'outil Déplacer : toucher le connecteur ouvre la destination');
    await page.click(`.map-graph [data-action="map-open"][data-id="${all[0].id}"]`);
    await page.click('[data-action="map-fit"]');
    ok(await page.evaluate(() => {
      const c = document.querySelector('#map-space'), s = document.querySelector('#map-scroll'), cell = +c.dataset.cell;
      const m = window.__grimoire.db.maps[0], xs = Object.keys(m.cells).map((k) => +k.split(',')[0]), ys = Object.keys(m.cells).map((k) => +k.split(',')[1]);
      const l = (Math.min(...xs) - c.dataset.x0) * cell - s.scrollLeft, r = (Math.max(...xs) + 1 - c.dataset.x0) * cell - s.scrollLeft;
      const t = (Math.min(...ys) - c.dataset.y0) * cell - s.scrollTop, b = (Math.max(...ys) + 1 - c.dataset.y0) * cell - s.scrollTop;
      return l >= 0 && r <= s.clientWidth && t >= 0 && b <= s.clientHeight;
    }), 'vue d’ensemble : tout le dessin est visible');
    eq(await page.textContent('#map-dim'), 'Étendue 11 × 4 cases (11 × 4 m) · 1 case = 1 m', 'étendue du dessin affichée');
    await page.click('[data-action="map-zoom"][data-step="6"]');
    const painted = await page.evaluate(() => { const c = document.querySelector('#map-canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 225) n++; return n; });
    ok(painted > 1000, 'le plan est dessiné sur le canvas');
  });

  await check('zoom à deux doigts sur le plan (téléphone) et Ctrl + molette (ordinateur)', async () => {
    const tctx = await browser.newContext({ viewport: { width: 412, height: 860 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const tp = await tctx.newPage();
    try {
      await tp.goto(BASE + '#plans'); await tp.waitForFunction(() => window.__grimoire?.db);
      await tp.click('[data-action="map-new"]'); await tp.locator('.modal .btn', { hasText: 'Créer' }).click();
      await tp.waitForSelector('.studio'); await tp.click('[data-action="studio-close"]'); await tp.waitForSelector('#map-select');
      await tp.evaluate(() => { const g = window.__grimoire, m = g.db.maps[0]; for (let x = 0; x < 10; x++) for (let y = 0; y < 6; y++) m.cells[x + ',' + y] = 'floor'; g.render(); });
      await tp.click('.map-trace [data-tool="room"]');
      await tp.locator('#map-scroll').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const bb = await tp.locator('#map-scroll').boundingBox();
      const mx = Math.round(bb.x + bb.width / 2), my = Math.round(bb.y + bb.height / 2);
      const under = () => tp.evaluate(([x, y]) => { const c = document.querySelector('#map-space'), r = c.getBoundingClientRect(), cell = +c.dataset.cell; return [+c.dataset.x0 + (x - r.left) / cell, +c.dataset.y0 + (y - r.top) / cell]; }, [mx, my]);
      const cdp = await tctx.newCDPSession(tp);
      const pinch = async (from, to) => {
        const pts = (d) => [{ x: mx - d, y: my, id: 1 }, { x: mx + d, y: my, id: 2 }];
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(from) });
        for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(from + (to - from) * i / 6) });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await tp.waitForTimeout(150);
      };
      const cell0 = await tp.evaluate(() => +document.querySelector('#map-space').dataset.cell);
      const [ux, uy] = await under();
      await pinch(30, 45);
      const cell1 = await tp.evaluate(() => +document.querySelector('#map-space').dataset.cell);
      ok(cell1 >= cell0 * 1.4 && cell1 <= cell0 * 1.6, `écarter deux doigts agrandit le plan (${cell0} → ${cell1})`);
      const [vx, vy] = await under();
      ok(Math.abs(vx - ux) < 1 && Math.abs(vy - uy) < 1, 'le point entre les doigts reste en place');
      eq(await tp.evaluate(() => Object.keys(window.__grimoire.db.maps[0].cells).length), 60, 'un pincement ne dessine rien');
      await pinch(80, 20);
      ok(await tp.evaluate(() => +document.querySelector('#map-space').dataset.cell) < cell1, 'rapprocher deux doigts réduit le plan');
      await tp.click('.map-trace [data-tool="pan"]');
      await tp.locator('#map-scroll').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const c2 = await tp.evaluate(() => +document.querySelector('#map-space').dataset.cell);
      await pinch(30, 60);
      ok(await tp.evaluate(() => +document.querySelector('#map-space').dataset.cell) > c2, 'zoom aussi avec l’outil Déplacer');
    } finally { await tctx.close(); }
    await go('plans');
    await page.evaluate(() => window.scrollTo(0, 0));
    const before = await page.evaluate(() => +document.querySelector('#map-space').dataset.cell);
    const sb = await page.locator('#map-scroll').boundingBox();
    await page.mouse.move(sb.x + sb.width / 2, sb.y + 100);
    await page.keyboard.down('Control'); await page.mouse.wheel(0, 200); await page.keyboard.up('Control');
    await page.waitForTimeout(400);
    ok(await page.evaluate(() => +document.querySelector('#map-space').dataset.cell) < before, 'Ctrl + molette zoome le plan');
  });

  await check('modifier : sélectionner, glisser, agrandir, tourner, copier, supprimer, rétablir', async () => {
    const mctx = await browser.newContext({ viewport: { width: 412, height: 860 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const mp = await mctx.newPage(); const errs = []; mp.on('pageerror', (e) => errs.push(e.message));
    try {
      await mp.goto(BASE + '#plans'); await mp.waitForFunction(() => window.__grimoire?.db);
      await mp.click('[data-action="map-new"]'); await mp.locator('.modal .btn', { hasText: 'Créer' }).click(); await mp.waitForSelector('.studio');
      await mp.evaluate(async () => { const M = await import('./js/data/maps.js'); const g = window.__grimoire, m = g.db.maps[0]; M.applyShape(m, 'room', 0, 0, 4, 3); M.placeToken(m, 1, 1, 'altar'); g.ui.mapCell = 26; g.render(); });
      const cdp = await mctx.newCDPSession(mp);
      // point écran d'une position du plan, en cases (0.5 : milieu de la case)
      const at = (x, y) => mp.evaluate(([x, y]) => { const s = document.querySelector('#map-space'), r = s.getBoundingClientRect(), c = +s.dataset.cell; return { x: r.left + (x - s.dataset.x0) * c, y: r.top + (y - s.dataset.y0) * c }; }, [x, y]);
      const touch = async (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ ...p, id: 1 }] : [] });
      const drag = async (a, b) => { const p = await at(...a), q = await at(...b); await touch('touchStart', p); for (let i = 1; i <= 5; i++) await touch('touchMove', { x: p.x + (q.x - p.x) * i / 5, y: p.y + (q.y - p.y) * i / 5 }); await touch('touchEnd'); await mp.waitForTimeout(60); };
      const tap = async (a) => { await touch('touchStart', await at(...a)); await touch('touchEnd'); await mp.waitForTimeout(60); };
      const box = () => mp.evaluate(() => { const k = Object.keys(window.__grimoire.db.maps[0].cells).map((s) => s.split(',').map(Number)); const f = (g, i) => Math[g](...k.map((p) => p[i])); return [f('min', 0), f('min', 1), f('max', 0), f('max', 1), k.length].join(); });
      await mp.click('.studio [data-tool="select"]');
      await drag([2.5, 2.5], [2.5, 5.5]); // défilement vertical : la salle reste entière à l'écran
      eq(await box(), '0,0,4,3,20', 'glisser une salle non sélectionnée ne la déplace pas');
      await tap([2.5, 2.5]);
      ok(/Salle 5 × 4 cases/.test(await mp.textContent('.map-sel')), 'salle sélectionnée');
      await drag([2.5, 2.5], [4.5, 3.5]);
      eq(await box(), '2,1,6,4,20', 'salle déplacée de 2 et 1 cases');
      eq(await mp.evaluate(() => { const t = window.__grimoire.db.maps[0].tokens[0]; return t.x + ',' + t.y; }), '3,2', 'son autel la suit');
      await drag([7, 5], [9, 6]);
      eq(await box(), '2,1,8,5,35', 'poignée du coin : 7 × 5');
      await mp.click('[data-action="map-sel-rotate"]');
      eq((await box()).split(',')[4], '35');
      ok(/Salle 5 × 7/.test(await mp.textContent('.map-sel')), 'salle tournée');
      await mp.click('.map-status [data-action="map-undo"]');
      eq(await box(), '2,1,8,5,35', 'annuler'); eq(await mp.locator('.map-sel').count(), 0);
      await mp.click('.map-status [data-action="map-redo"]');
      ok(await box() !== '2,1,8,5,35', 'rétablir');
      await mp.click('.map-status [data-action="map-undo"]');
      await tap([5.5, 4.5]); await mp.click('[data-action="map-sel-copy"]');
      eq((await box()).split(',')[4], '70', 'copie à côté');
      await mp.click('[data-action="map-sel-remove"]');
      eq(await box(), '2,1,8,5,35', 'copie supprimée');
      await tap([5.5, 4.5]); await mp.click('[data-action="map-sel-done"]');
      eq(await mp.locator('.map-sel').count(), 0, 'terminé'); eq(errs.join(), '');
    } finally { await mctx.close(); }
  });

  await check('gestes au doigt : sélection périmée, tremblement, geste rapide, glissement, écran tourné', async () => {
    const tc = await browser.newContext({ viewport: { width: 412, height: 860 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const tp = await tc.newPage();
    try {
      await tp.goto(BASE + '#plans'); await tp.waitForFunction(() => window.__grimoire?.db);
      await tp.click('[data-action="map-new"]'); await tp.locator('.modal .btn', { hasText: 'Créer' }).click(); await tp.waitForSelector('.studio');
      const cdp = await tc.newCDPSession(tp);
      const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ ...p, id: 1 }] : [] });
      const at = (x, y) => tp.evaluate(([x, y]) => { const s = document.querySelector('#map-space'), r = s.getBoundingClientRect(), c = +s.dataset.cell; return { x: r.left + (x - s.dataset.x0) * c, y: r.top + (y - s.dataset.y0) * c }; }, [x, y]);
      const drag = async (a, b, n = 3) => { const p = await at(...a), q = await at(...b); await touch('touchStart', p); for (let i = 1; i <= n; i++) await touch('touchMove', { x: p.x + (q.x - p.x) * i / n, y: p.y + (q.y - p.y) * i / n }); await touch('touchEnd'); await tp.waitForTimeout(60); };
      const tool = (t, tab) => tp.click(`[data-tab="${tab}"]`).then(() => tp.click(`.studio-tools [data-tool="${t}"]`));
      const map = () => tp.evaluate(() => JSON.parse(JSON.stringify(window.__grimoire.db.maps[0]))); const cells = async () => Object.keys((await map()).cells).length;
      await tp.evaluate(async () => { const M = await import('./js/data/maps.js'); const g = window.__grimoire; M.applyShape(g.db.maps[0], 'room', 0, 0, 4, 3); M.placeToken(g.db.maps[0], 1, 1, 'altar'); g.ui.mapCell = 26; g.render(); });
      await tool('select', 'trace'); await touch('touchStart', await at(3.5, 2.5)); await touch('touchEnd'); await tp.waitForSelector('.map-sel');
      await tool('room', 'trace'); await drag([0.5, 6.5], [3.5, 8.5]); eq(await cells(), 32);
      await tool('select', 'trace'); await drag([3.5, 2.5], [5.5, 2.5]);
      eq(await cells(), 32, 'la salle tracée depuis la sélection n’est pas perdue');
      await tool('erase', 'trace'); await drag([1.4, 1.5], [1.6, 1.5]);
      eq((await map()).tokens.length, 0); eq(await cells(), 32, 'un doigt qui tremble n’efface pas aussi le sol');
      await tool('water', 'terrain'); await drag([-5.5, 4.5], [4.5, 4.5], 2);
      eq(await cells(), 43, 'geste rapide sans trous');
      await tool('door', 'doors'); await drag([1.5, 1.5], [1.5, 4.5]); eq((await map()).tokens.length, 0, 'glisser avec un symbole ne pose rien');
      await tp.setViewportSize({ width: 860, height: 412 }); await tp.waitForTimeout(200);
      ok(await tp.evaluate(() => { const a = document.querySelector('#map-scroll').getBoundingClientRect(), b = document.querySelector('#map-canvas').getBoundingClientRect(); return b.left <= a.left && b.top <= a.top && b.right >= a.right && b.bottom >= a.bottom; }), 'écran tourné : plan redessiné partout');
    } finally { await tc.close(); }
  });

  await check('atelier plein écran : ambiance, tracé, angles, retour', async () => {
    await go('plans');
    await page.click('[data-action="map-new"]');
    await page.fill('#nm-name', 'Grotte');
    await page.locator('.amb-pick .amb', { hasText: 'Caverne' }).click();
    await confirmModal('Créer');
    await page.waitForSelector('.studio');
    const cur = async () => (await db()).maps.find((x) => x.name === 'Grotte');
    eq((await cur()).ambience, 'cave', 'ambiance choisie à la création');
    ok(await page.evaluate(() => { const r = document.querySelector('.studio').getBoundingClientRect(); return r.width === innerWidth && r.height === innerHeight; }), 'plein écran');
    const bb = await page.locator('#map-scroll').boundingBox();
    const drag = async () => { await page.mouse.move(bb.x + 100, bb.y + 100); await page.mouse.down(); await page.mouse.move(bb.x + 200, bb.y + 180); await page.mouse.move(bb.x + 260, bb.y + 220); await page.mouse.up(); };
    await drag();
    eq(Object.keys((await cur()).cells).length, 0, 'rien ne se dessine sans outil');
    await page.click('.studio [data-tool="room"]');
    await drag();
    const m = await cur(); const n = Object.keys(m.cells).length;
    ok(n >= 20, 'salle tracée dans l’atelier');
    const colors = () => page.evaluate(() => { const c = document.querySelector('#map-canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const s = new Set(); for (let i = 0; i < d.length; i += 40) s.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return s.size; });
    ok(await colors() > 300, 'textures dessinées');
    await page.click('[data-tab="ambience"]');
    await page.click('[data-action="map-ambience"][data-id="ice"]');
    eq((await cur()).ambience, 'ice');
    eq(Object.keys((await cur()).cells).length, n, 'changer d’ambiance ne touche pas au tracé');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#map-select');
    eq(await page.inputValue('#map-amb'), 'ice');
    eq(await page.locator('.studio').count(), 0, 'Échap ferme l’atelier');
    ok(!/Atelier/.test(await page.textContent('#bottom-nav')), 'l’atelier ne figure pas dans le menu');
    await page.click('[data-action="map-studio"]'); await page.waitForSelector('.studio');
    await page.waitForFunction(() => document.querySelector('#save-status').dataset.state === 'ok');
    await page.reload(); await page.waitForSelector('.studio #map-canvas');
    eq(await page.inputValue('#map-name'), 'Grotte', 'le même plan est rouvert après un rechargement');
    await page.goBack(); await page.waitForSelector('#map-select');
    await page.click('#map-settings > summary'); await page.click('[data-action="map-del"]'); await confirmModal('Supprimer');
  });

  console.log('Sauvegarde en ligne');
  checkAside('deux appareils, un compte : création, synchronisation, suppression, erreurs', async () => {
    // faux serveur Supabase : comptes, jetons et table grimoire_saves en mémoire
    const users = {}, rows = {};
    const session = (u) => ({ access_token: 'tok-' + u.id, refresh_token: 'ref-' + u.id, expires_in: 3600, user: { id: u.id, email: u.email } });
    const mock = async (route) => {
      const req = route.request(), url = new URL(req.url()), body = req.postData() ? JSON.parse(req.postData()) : {};
      const json = (status, data) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: data === undefined ? '' : JSON.stringify(data) });
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
      const auth = (req.headers().authorization || '').replace('Bearer tok-', '');
      if (url.pathname === '/auth/v1/signup') {
        if (users[body.email]) return json(422, { msg: 'User already registered' });
        users[body.email] = { id: 'u' + (Object.keys(users).length + 1), email: body.email, password: body.password };
        return json(200, session(users[body.email]));
      }
      if (url.pathname === '/auth/v1/token') {
        const u = users[body.email];
        return u && u.password === body.password ? json(200, session(u)) : json(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
      }
      if (url.pathname === '/auth/v1/logout') return json(204);
      if (url.pathname === '/rest/v1/grimoire_saves') {
        if (!auth) return json(401, { message: 'JWT expired' });
        if (req.method() === 'GET') return json(200, rows[auth] ? [rows[auth]] : []);
        if (body.user_id !== auth) return json(403, { message: 'row-level security' });
        rows[auth] = { data: body.data, updated_at: body.updated_at };
        return json(201);
      }
      return json(404, { message: 'inconnu' });
    };
    const device = async () => {
      const cx = await browser.newContext({ viewport: { width: 1000, height: 900 } });
      await cx.addInitScript(() => localStorage.setItem('grimoire-cloud-config', JSON.stringify({ url: 'https://cloud.test', key: 'sb_publishable_test' })));
      await cx.route('https://cloud.test/**', mock);
      const p = await cx.newPage();
      await p.goto(BASE + '#sauvegardes'); await p.waitForFunction(() => window.__grimoire?.db);
      return { cx, p };
    };
    const state = (p) => p.locator('.cloud-state').getAttribute('data-state');
    const synced = (p) => p.waitForFunction(() => window.__grimoire.cloud.state === 'ok' && !window.__grimoire.cloud.busy, null, { timeout: 10000 });
    const names = (p) => p.evaluate(() => window.__grimoire.db.characters.map((c) => c.identity.name).sort().join());
    const A = await device(), B = await device();
    try {
      // appareil A : création du compte, envoi du personnage
      await A.p.fill('#cloud-email', 'mj@exemple.fr'); await A.p.fill('#cloud-password', 'secret1');
      await A.p.click('[data-action="cloud-signup"]'); await synced(A.p);
      eq(await state(A.p), 'ok'); ok(/mj@exemple\.fr/.test(await A.p.textContent('#cloud-card')));
      eq(rows.u1.data.characters.length, 1, 'personnage envoyé en ligne');
      await A.p.evaluate(() => { location.hash = 'fiche'; });
      await A.p.fill('[data-path="identity.name"]', 'Nyx');
      await A.p.waitForFunction(() => window.__grimoire.cloud.lastSync && window.__grimoire.cloud.state === 'ok', null, { timeout: 10000 });
      await A.p.waitForTimeout(3500);
      eq(rows.u1.data.characters[0].identity.name, 'Nyx', 'modification envoyée automatiquement');
      // appareil B : mauvais mot de passe, puis connexion et réception
      await B.p.fill('#cloud-email', 'mj@exemple.fr'); await B.p.fill('#cloud-password', 'mauvais');
      await B.p.click('[data-action="cloud-login"]'); await B.p.waitForTimeout(300);
      ok(/incorrect/.test(await B.p.textContent('#cloud-card')), 'erreur de connexion en français');
      await B.p.fill('#cloud-password', 'secret1'); await B.p.click('[data-action="cloud-login"]'); await synced(B.p);
      eq(await names(B.p), ',Nyx', 'B reçoit Nyx et garde sa propre fiche');
      eq(rows.u1.data.characters.length, 2, 'la fiche de B part en ligne');
      await A.p.evaluate(() => { location.hash = 'sauvegardes'; }); await A.p.waitForTimeout(150);
      await A.p.click('[data-action="cloud-sync"]'); await synced(A.p);
      eq(await names(A.p), ',Nyx', 'A reçoit la fiche de B');
      // suppression sur B : disparaît aussi sur A
      const nyx = await B.p.evaluate(() => window.__grimoire.db.characters.find((c) => c.identity.name === 'Nyx').id);
      await B.p.evaluate(() => { location.hash = 'accueil'; }); await B.p.waitForTimeout(150);
      await B.p.click(`[data-action="del-char"][data-id="${nyx}"]`); await B.p.locator('.modal .btn', { hasText: 'Supprimer' }).click();
      await B.p.waitForTimeout(3500); await synced(B.p);
      ok(!rows.u1.data.characters.some((c) => c.id === nyx) && rows.u1.data.deleted[nyx], 'suppression envoyée');
      await A.p.click('[data-action="cloud-sync"]'); await synced(A.p);
      eq(await names(A.p), '', 'Nyx supprimé aussi sur A');
      // sauvegarde plus ancienne remise en place : la synchronisation ne la remplace ni ne la supprime ; l'aperçu reste affiché
      const old = await A.p.evaluate(async (id) => {
        const { buildExport, newCharacter } = await import('./js/data/model.js');
        const c = newCharacter({ name: 'Nyx retrouvée' }); c.id = id; c.createdAt = c.updatedAt = '2020-01-01T00:00:00.000Z';
        return JSON.stringify(buildExport([c]));
      }, nyx);
      await A.p.setInputFiles('#import-file', { name: 'ancien.json', mimeType: 'application/json', buffer: Buffer.from(old) });
      await A.p.waitForSelector('#imp-go');
      await A.p.evaluate(() => window.__grimoire.cloud.syncNow()); await synced(A.p);
      await A.p.click('#imp-go'); await A.p.locator('.modal .btn', { hasText: 'Importer' }).click();
      await A.p.waitForFunction(() => window.__grimoire.db.characters.length === 2);
      await A.p.click('[data-action="cloud-sync"]'); await synced(A.p);
      eq(await names(A.p), ',Nyx retrouvée', 'personnage restauré gardé après synchronisation');
      // lien reçu par e-mail : un compte ouvert n'est jamais remplacé ; sinon le joueur confirme d'abord
      const link = `access_token=x.${Buffer.from(JSON.stringify({ sub: 'pirate', email: 'autre@exemple.fr' })).toString('base64url')}.x&refresh_token=r&expires_in=3600&type=signup`;
      const openLink = async (d) => { const p = await d.cx.newPage(); await p.goto(BASE + '#' + link); await p.waitForFunction(() => window.__grimoire?.cloud && document.querySelector('#main').dataset.view === 'sauvegardes'); return p; };
      const other = await openLink(A); ok(/ouvre un autre compte/.test(await other.textContent('.modal')), 'le joueur est prévenu'); await other.click('.modal .btn');
      eq(await other.evaluate(() => window.__grimoire.cloud.email), 'mj@exemple.fr', 'compte conservé'); await other.close();
      const C = await device(), p2 = await openLink(C);
      await p2.locator('.modal', { hasText: 'autre@exemple.fr' }).locator('.btn', { hasText: 'Annuler' }).click();
      eq(await p2.evaluate(() => window.__grimoire.cloud.connected), false, 'refus : pas connecté'); ok(!rows.pirate); await C.cx.close();
      // déconnexion : les données restent sur l'appareil
      await A.p.click('[data-action="cloud-logout"]'); await A.p.locator('.modal .btn', { hasText: 'Se déconnecter' }).click(); await A.p.waitForTimeout(200);
      ok(await A.p.locator('#cloud-email').isVisible(), 'formulaire de connexion après déconnexion');
      eq(await A.p.evaluate(() => window.__grimoire.db.characters.length), 2, 'données gardées sur l’appareil');
    } finally { await A.cx.close(); await B.cx.close(); }
  });

  checkAside('deux onglets ouverts : aucun n’écrase le travail de l’autre ; connexion IndexedDB rouverte', async () => {
    const cx = await browser.newContext();
    try {
      const open = async () => { const p = await cx.newPage(); await p.goto(BASE + '#fiche'); await p.waitForFunction(() => document.querySelector('#save-status').dataset.state === 'ok'); return p; };
      const T1 = await open(), T2 = await open();
      await T1.fill('#f-identity_name', 'Nyx'); await T1.evaluate(() => window.__grimoire.flush());
      await T2.waitForFunction(() => window.__grimoire.c.identity.name === 'Nyx');
      await T2.evaluate(() => window.__grimoire.storage.db.close()); // fermée par le navigateur
      await T2.fill('#f-identity_race', 'Elfe'); await T2.evaluate(() => window.__grimoire.flush());
      await T1.reload(); await T1.waitForFunction(() => window.__grimoire?.c);
      eq(await T1.evaluate(() => { const i = window.__grimoire.c.identity; return i.name + ' ' + i.race; }), 'Nyx Elfe');
    } finally { await cx.close(); }
  });

  console.log('Sauvegarde');
  let exported;
  await check('export JSON fidèle puis import en remplacement', async () => {
    await go('sauvegardes');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-action="export"][data-scope="all"]')]);
    exported = fs.readFileSync(await dl.path(), 'utf8');
    await page.waitForTimeout(300);
    const data = JSON.parse(exported);
    eq(data.app, 'grimoire-du-joueur'); eq(data.characters.length, 4); eq(data.maps.length, 2, 'plans inclus dans l’export du groupe');
    const before = await db();
    // modifier puis réimporter en mode remplacement
    await page.evaluate(() => { window.__grimoire.db.characters[0].identity.name = 'Modifié'; });
    await page.setInputFiles('#import-file', { name: 'groupe.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
    await page.waitForSelector('#imp-go');
    await page.check('input[name="imp-mode"][value="replace"]');
    await page.click('#imp-go');
    await confirmModal('Importer');
    const after = await db();
    eq(after.characters.length, 4);
    eq(after.characters[0].identity.name, before.characters[0].identity.name);
    eq(JSON.stringify(after.characters.map((c) => c.identity)), JSON.stringify(before.characters.map((c) => c.identity)));
  });
  await check('JSON malformé rejeté sans perte', async () => {
    const before = JSON.stringify((await db()).characters);
    await page.fill('#import-text', '{ "app": "grimoire-du-joueur", "characters": [ ');
    await page.click('[data-action="import-text"]');
    ok(await page.locator('#import-preview .banner.err').isVisible(), 'message d’erreur');
    eq(JSON.stringify((await db()).characters), before);
  });
  await check('import en duplication ajoute des copies', async () => {
    await page.setInputFiles('#import-file', { name: 'groupe.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
    await page.waitForSelector('#imp-go');
    await page.check('input[name="imp-mode"][value="duplicate"]');
    await page.click('#imp-go');
    await confirmModal('Importer');
    eq((await db()).characters.length, 8);
  });
  await check('suppression confirmée (annulation possible avant)', async () => {
    await go('accueil');
    const victim = (await db()).characters[7];
    await page.click(`[data-action="del-char"][data-id="${victim.id}"]`);
    await confirmModal('Annuler');
    eq((await db()).characters.length, 8);
    for (let i = 0; i < 4; i++) {
      const v = (await db()).characters.at(-1);
      await page.click(`[data-action="del-char"][data-id="${v.id}"]`);
      await confirmModal('Supprimer');
    }
    eq((await db()).characters.length, 4);
  });
  await check('champs vides conservés (vide ≠ 0)', async () => {
    const c = (await db()).characters.find((x) => x.identity.cls === 'thief');
    eq(c.identity.level, null); eq(c.combat.hpMax, null);
    await page.selectOption('#char-switch', c.id);
    await go('fiche');
    await page.fill('#f-identity_level', '0');
    eq((await db()).characters.find((x) => x.id === c.id).identity.level, 0);
    await page.fill('#f-identity_level', '');
    eq((await db()).characters.find((x) => x.id === c.id).identity.level, null);
  });
  await check('injection HTML neutralisée', async () => {
    await page.fill('#f-identity_name', '<img src=x onerror="window.__pwned=1">');
    await go('accueil');
    await go('partie');
    eq(await page.evaluate(() => window.__pwned), undefined); eq(await page.locator('img[src="x"]').count(), 0, 'aucune balise créée');
    ok((await page.locator('.play-head h1').textContent()).includes('<img'), 'texte affiché littéralement');
    await go('fiche'); await page.fill('#f-identity_name', 'Sill');
  });
  await check('archivage et filtre par campagne', async () => {
    await go('accueil');
    const c = (await db()).characters[1];
    await page.click(`[data-action="arch-char"][data-id="${c.id}"]`);
    eq(await page.locator('.chars > li.char').count(), 3);
    await page.check('#show-arch');
    eq(await page.locator('.chars > li.char').count(), 4);
    await page.click(`[data-action="arch-char"][data-id="${c.id}"]`);
    await page.selectOption('#camp-filter', 'Les Marches');
    eq(await page.locator('.chars > li.char').count(), 4);
  });
  await check('fonctionnement hors ligne après chargement (service worker)', async () => {
    await flush();
    await page.goto(BASE + '#accueil');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await page.waitForFunction(() => window.__grimoire?.db);
    await ctx.setOffline(true);
    await page.reload(); await page.waitForFunction(() => window.__grimoire?.db);
    eq((await db()).characters.length, 4);
    await go('partie');
    ok(await page.locator('.hp-card').isVisible());
    await ctx.setOffline(false);
  });

  console.log('Classes et tableaux OSRIC');
  await check('crée paladin, rôdeur, assassin, illusionniste et druide : onglet propre à chaque classe', async () => {
    const extra = [['Aelis', 'paladin', 'Pouvoirs du paladin'], ['Tarn', 'ranger', 'Aptitudes du rôdeur'], ['Vesh', 'assassin', 'Aptitudes de l’assassin'],
      ['Nyx', 'illusionist', 'Aptitudes magiques'], ['Brann', 'druid', 'Pouvoirs du druide']];
    for (const [name, cls, first] of extra) {
      await go('accueil');
      await page.click('[data-action="new-char"]');
      await page.fill('#nc-name', name);
      await page.selectOption('#nc-cls', cls);
      await confirmModal('Créer');
      await go('classe');
      eq((await page.locator('#main details.sec h2').first().textContent()).trim(), first);
    }
    eq((await db()).characters.length, 9);
    await go('classe');
    ok(await page.locator('#main', { hasText: 'Sorts de druide connus' }).isVisible(), 'druide : sorts, pas prières');
  });
  await check('armes : choix Mon livre / OSRIC, la source utilisée est retenue', async () => {
    const aelis = (await db()).characters.find((c) => c.identity.cls === 'paladin');
    await page.selectOption('#char-switch', aelis.id);
    await go('combat');
    await page.click('[data-action="pick-weapon"]');
    ok(await page.locator('.pick-src input[value="book"]').isChecked(), 'Mon livre par défaut');
    await page.locator('.pick-group:not([hidden]) .pick-item', { hasText: 'Cimeterre' }).click();
    await page.click('.pick-src label:has-text("OSRIC")');
    const legends = await page.$$eval('.pick-group', (a) => a.filter((f) => !f.hidden).map((f) => f.querySelector('legend').textContent));
    ok(legends.length === 2 && legends.every((l) => l.startsWith('OSRIC')), legends.join(', '));
    eq((await page.locator('#pick-count').textContent()).trim(), 'Aucune sélection.', 'la case cochée dans Mon livre ne compte plus');
    await page.locator('.pick-group:not([hidden]) .pick-item', { hasText: 'Fléau lourd' }).click();
    await confirmModal('Ajouter aux armes');
    const c = (await db()).characters.find((x) => x.id === aelis.id);
    eq(c.combat.weapons.map((w) => `${w.name} ${w.dmgSM}/${w.dmgL}`).join(), 'Fléau lourd 1d6+1/2d4');
    eq(c.identity.rules, 'osric');
    await page.click('[data-action="pick-weapon"]');
    ok(await page.locator('.pick-src input[value="osric"]').isChecked(), 'OSRIC proposé ensuite');
    await confirmModal('Annuler');
  });
  await check('sorts : listes de la classe en tête, dans les deux sources', async () => {
    const brann = (await db()).characters.find((c) => c.identity.cls === 'druid');
    await page.selectOption('#char-switch', brann.id);
    await go('classe');
    await page.click('[data-action="pick-spell"]');
    const first = () => page.$eval('.pick-group:not([hidden]) legend', (l) => l.textContent);
    eq(await first(), 'Druide – Niveau 1');
    await page.click('.pick-src label:has-text("OSRIC")');
    eq(await first(), 'Druide (OSRIC) – Niveau 1');
    await page.locator('.pick-group:not([hidden]) .pick-item', { hasText: 'Shillelagh' }).click();
    await confirmModal('Ajouter aux sorts');
    const sp = (await db()).characters.find((x) => x.id === brann.id).classData.cleric.spells;
    eq(sp.map((s) => `${s.name} ${s.level} ${s.ref}`).join(), 'Shillelagh 1 Druide (OSRIC)');
  });

  console.log('Écrans');
  const routes = ['accueil', 'fiche', 'combat', 'sac', 'competences', 'classe', 'journal', 'partie', 'plans', 'sauvegardes'];
  const base = await db(), all = base.characters;
  for (const [label, vp] of [['téléphone 360 px', { width: 360, height: 780 }], ['tablette 820 px', { width: 820, height: 1180 }], ['ordinateur 1366 px', { width: 1366, height: 900 }]]) {
    checkAside(`${label} : aucun débordement horizontal, sur chaque écran et chaque classe`, async () => {
      const cx = await browser.newContext({ viewport: vp }), page = await cx.newPage();
      await page.goto(BASE + '#fiche'); await page.waitForFunction(() => window.__grimoire?.db);
      await page.evaluate((d) => { const g = window.__grimoire; g.db = d; g.save(); g.render(); }, base);
      const go = async (r) => { await page.evaluate((x) => { location.hash = x; }, r); await page.waitForTimeout(120); };
      const bad = [];
      for (const c of all) {
        await page.selectOption('#char-switch', c.id);
        for (const r of routes) {
          await go(r);
          const o = await page.evaluate(() => {
            const w = document.documentElement.clientWidth;
            const sw = document.documentElement.scrollWidth;
            const wide = [...document.querySelectorAll('#main *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > w + 1 && !e.closest('.tbl-wrap, .marks'); }).slice(0, 3).map((e) => e.tagName + '.' + e.className);
            return { sw, w, wide };
          });
          if (o.sw > o.w || o.wide.length) bad.push(`${c.identity.cls}/${r}: ${o.sw}>${o.w} ${o.wide.join(' ')}`);
        }
      }
      ok(!bad.length, bad.join('\n')); await cx.close();
    });
  }
  await check('boutons tactiles ≥ 40 px sur téléphone', async () => {
    await page.setViewportSize({ width: 360, height: 780 });
    await go('partie');
    const small = await page.evaluate(() => [...document.querySelectorAll('#main button, #bottom-nav a, #bottom-nav button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 40).map((b) => b.textContent.trim()));
    ok(!small.length, small.join(', '));
  });
  await check('téléphone : arme avec munitions, écriture et tableaux entiers, champ atteint au clavier visible', async () => {
    await page.setViewportSize({ width: 360, height: 780 });
    const undo = await page.evaluate(() => { // arc de passage, retiré à la fin
      const g = window.__grimoire; g.c.combat.weapons.push({ id: 'arc-test', name: 'Arc long gypse', dmgSM: '1-6', dmgL: '1-6', ammo: 12, equipped: true }); g.render(); return g.ui.mark.combat ?? null;
    });
    const cut = await page.$$eval('.w-btns > *', (a) => a.filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map((e) => e.textContent.trim()));
    await page.evaluate(() => { window.__grimoire.ui.mark.combat = '*'; }); await go('combat');
    const lines = await page.$$eval('#main input[type=text]', (a) => a.filter((e) => e.offsetParent && e.scrollHeight > e.clientHeight).map((e) => e.id));
    const wide = await page.$$eval('.tbl-wrap', (a) => a.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.firstChild.className));
    const hidden = [];
    await page.evaluate(() => { window.scrollTo(0, 0); document.getElementById('main').focus(); });
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const h = await page.evaluate(() => { const e = document.activeElement, nav = document.querySelector('#bottom-nav').getBoundingClientRect().top; return e.closest('#main') && e.getBoundingClientRect().bottom > nav + 1 ? e.id || e.className : ''; });
      if (h) hidden.push(h);
    }
    await page.evaluate((m) => { const g = window.__grimoire; g.c.combat.weapons = g.c.combat.weapons.filter((w) => w.id !== 'arc-test'); if (m) g.ui.mark.combat = m; else delete g.ui.mark.combat; g.render(); }, undo);
    eq(cut.join(), '', 'boutons d’arme coupés'); eq(lines.join(), '', 'bas des lettres coupé'); eq(wide.join(), '', 'tableau à faire défiler'); eq(hidden.join(), '', 'champ caché par la barre');
  });
  await check('téléphone : chapitres, signets (une section à la fois), « Tout » et sommaire', async () => {
    await page.setViewportSize({ width: 412, height: 860 });
    const visible = () => page.$$eval('#main > details.sec', (a) => a.filter((d) => d.offsetParent).map((d) => `${d.dataset.key}${d.open ? '' : ' (fermée)'}`));
    await go('fiche');
    await page.selectOption('#char-switch', all.find((c) => c.identity.cls === 'warrior').id);
    eq((await page.$$eval('#bottom-nav a', (a) => a.map((x) => x.textContent.trim()))).join(), 'Personnage,Équipement,Classe,Combat,Journal');
    eq((await visible()).join(), 'Identité');
    await page.click('.marks button:has-text("Compagnon")'); // section repliée par défaut : le signet l'ouvre
    eq((await visible()).join(), 'Familier / compagnon');
    await page.click('.marks button:has-text("Tout")');
    const every = await visible();
    eq(every.length, 6); ok(every.includes('Familier / compagnon (fermée)'), 'le signet ne change pas l’état replié');
    await page.click('.marks button:has-text("Identité")');
    await page.click('.marks-foot button:has-text("Caractéristiques")');
    eq((await visible()).join(), 'Caractéristiques');
    await page.click('.pages a:has-text("Compétences")'); ok(page.url().endsWith('#competences'));
    await page.click('#bottom-nav a:has-text("Équipement")'); await page.click('#bottom-nav a:has-text("Personnage")');
    ok(page.url().endsWith('#competences'), 'le chapitre rouvre sa dernière page');
    for (const r of routes) { // chaque écran s'atteint par le sommaire
      await page.click('#toc'); await page.click(`.toc a[href="#${r}"]`); await page.waitForTimeout(60);
      ok(page.url().endsWith('#' + r), r); ok(!(await page.locator('.modal').count()), 'sommaire refermé');
    }
  });
  await check('ordinateur : raccourcis de sections en haut de page, polices locales chargées', async () => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await go('combat');
    eq(await page.locator('#main > details.sec:visible').count(), 5);
    await page.click('.marks button:has-text("Protection")');
    const top = await page.locator('#main > details.sec[data-key="Jets de protection"]').evaluate((d) => d.getBoundingClientRect().top);
    ok(top >= 0 && top < 500, `section amenée à l'écran (${top})`);
    const fonts = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family); });
    ok(!fonts.length, fonts.join()); ok(await page.evaluate(() => document.fonts.check('20px Livre') && document.fonts.check('18px Main')));
  });
  await check('impression A4 : fiche de chaque classe et formulaires vierges', async () => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({ media: 'print' });
    for (const c of all) {
      await page.evaluate((id) => { window.__grimoire.db.activeCharacterId = id; }, c.id);
      await go('accueil');
      await go('sauvegardes');
      await page.evaluate(() => { window.print = () => {}; });
      await page.evaluate(() => document.querySelector('[data-action="print"][data-what="sheet"]').click());
      await page.waitForTimeout(100);
      const n = await page.locator('#print-root .ppage').count();
      ok(n >= 6, `${c.identity.cls} : ${n} pages`);
      ok(await page.locator('#print-root').isVisible(), 'zone d’impression visible en média print');
      ok(!(await page.locator('#bottom-nav').isVisible()), 'menus masqués');
    }
    const pdf = await page.pdf({ format: 'A4' });
    ok(pdf.length > 10000, 'PDF généré');
    await page.evaluate(() => document.querySelector('[data-action="print"][data-what="blank-common"]').click());
    await page.waitForTimeout(100);
    eq(await page.locator('#print-root .ppage').count(), 7);
    await page.emulateMedia({ media: 'screen' });
  });
  checkAside('téléphone, clavier ouvert : le champ atteint n’est jamais caché sous une barre', async () => {
    const cx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }); const p = await cx.newPage();
    await p.goto(BASE + '#fiche'); await p.waitForFunction(() => window.__grimoire?.db);
    await p.click('.marks [data-key="*"]');
    for (const vp of [{ width: 412, height: 500 }, { width: 915, height: 180 }]) { // hauteur laissée par le clavier (application Android)
      await p.setViewportSize(vp); await p.evaluate(() => window.scrollTo(0, 0));
      const hidden = await p.evaluate(() => [...document.querySelectorAll('#main input, #main textarea, #main select')].filter((f) => f.checkVisibility() && f.type !== 'checkbox' && f.type !== 'file').filter((f) => {
        f.focus(); const r = f.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(20, r.height / 2)) !== f;
      }).map((f) => f.id));
      eq(hidden.join(), '', `${vp.width} × ${vp.height}`);
    }
    await cx.close();
  });
  checkAside('atelier sur téléphone couché : outils sur une ligne, le plan prend toute la hauteur', async () => {
    const cx = await browser.newContext({ viewport: { width: 756, height: 369 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }); const p = await cx.newPage();
    await p.goto(BASE + '#plans'); await p.waitForFunction(() => window.__grimoire?.db);
    await p.click('[data-action="map-new"]'); await p.locator('.modal .btn', { hasText: 'Créer' }).click(); await p.waitForSelector('.studio');
    await p.click('.studio [data-tool="room"]');
    const r = await p.evaluate(() => { const b = (q) => document.querySelector(q).getBoundingClientRect(); const s = b('#map-scroll');
      const btns = [...document.querySelectorAll('.studio-top .btn, .map-status .btn')].map((x) => { const y = x.getBoundingClientRect(); return { l: y.left, r: y.right, h: y.height, w: y.width, n: x.getAttribute('aria-label') }; }).sort((x, y) => x.l - y.l);
      return { s: [s.right, s.bottom, s.height], btns, name: b('#map-name').right, bar: b('.map-status').left }; });
    eq(r.s.slice(0, 2).join(), '756,369', 'plan jusqu’aux bords'); ok(r.s[2] >= 315, `hauteur du plan ${r.s[2]}`);
    eq(r.btns.length, 7); ok(r.btns.every((x, i) => x.n && x.h >= 40 && x.w >= 40 && x.r <= 756 && (!i || x.l >= r.btns[i - 1].r)), JSON.stringify(r.btns)); ok(r.name <= r.bar, 'le nom ne passe pas sous la barre');
    await p.click('.map-status [data-tool="pan"]'); eq(await p.locator('.map-status [data-tool="pan"]').count(), 0, 'arrêter de dessiner');
    await cx.close();
  });
  await check('application Android : export, annulation et impression passent par le téléphone', async () => {
    const cx = await browser.newContext(); const p = await cx.newPage();
    await p.addInitScript(() => {
      window.calls = []; window.answer = 'ok';
      window.GrimoireAndroid = {
        save: (name, mime, b64) => { window.calls.push({ name, mime, b64 }); setTimeout(() => window.grimoireSaved(window.answer), 20); },
        print: (title) => window.calls.push({ print: title }),
      };
    });
    await p.goto(page.url().split('#')[0] + '#sauvegardes');
    await p.waitForSelector('[data-action="export"][data-scope="all"]');
    await p.click('[data-action="export"][data-scope="all"]');
    await p.waitForFunction(() => window.__grimoire.db.lastBackupAt);
    const out = await p.evaluate(() => { const [c] = window.calls; return { ...c, text: new TextDecoder().decode(Uint8Array.from(atob(c.b64), (x) => x.charCodeAt(0))) }; });
    ok(/^grimoire-groupe-.*\.json$/.test(out.name), out.name); eq(out.mime, 'application/json'); eq(JSON.parse(out.text).characters.length, 1);
    await p.evaluate(() => { window.answer = 'cancel'; window.__grimoire.db.lastBackupAt = null; });
    await p.click('[data-action="export"][data-scope="all"]');
    await p.waitForFunction(() => window.calls.length === 2); await p.waitForTimeout(150);
    ok(!(await p.locator('.modal').count()), 'annuler n’affiche rien'); eq(await p.evaluate(() => window.__grimoire.db.lastBackupAt), null);
    await p.evaluate(() => document.querySelector('[data-action="print"][data-what="blank-common"]').click());
    await p.waitForFunction(() => window.calls.length === 3); ok(await p.evaluate(() => !!window.calls[2].print));
    eq(await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
    await cx.close();
  });
  // chaque scénario part d'une base neuve, dans son propre contexte
  const fresh = async (route, fn) => {
    const cx = await browser.newContext(); const p = await cx.newPage();
    await p.goto(BASE + route); await p.waitForFunction(() => window.__grimoire?.db && document.querySelector('#main').dataset.view);
    await fn(p, cx); await cx.close();
  };
  const edit = (p, src) => p.evaluate((x) => { const g = window.__grimoire; new Function('c', x)(g.c); g.render(); }, src);
  checkAside('saisie faite juste avant de fermer ou de recharger : enregistrée', () => fresh('#fiche', async (p) => {
    for (const v of ['Nain', 'Elfe', 'Gnome']) { await p.fill('#f-identity_race', v); await p.reload(); await p.waitForSelector('#f-identity_race'); eq(await p.inputValue('#f-identity_race'), v); }
  }));
  checkAside('lecture en échec au démarrage : les données ne sont pas remplacées par une fiche vierge', () => fresh('#fiche', async (p) => {
    await p.fill('#f-identity_name', 'Héros'); await p.evaluate(() => window.__grimoire.flush());
    await p.addInitScript(() => {
      if (sessionStorage.fail !== '1') return;
      sessionStorage.fail = '0'; let n = 0; const get = IDBObjectStore.prototype.get;
      IDBObjectStore.prototype.get = function (k) { if (k === 'db' && ++n >= 2) throw new DOMException('panne', 'UnknownError'); return get.call(this, k); };
    });
    await p.evaluate(() => { sessionStorage.fail = '1'; }); await p.reload();
    await p.waitForSelector('.banner.err'); await p.reload(); await p.waitForSelector('#f-identity_name');
    eq(await p.inputValue('#f-identity_name'), 'Héros');
  }));
  checkAside('boîtes : Entrée ne rouvre pas, double clic, texte sélectionné, Retour, Échap et clavier', () => fresh('#fiche', async (p) => {
    const n = () => p.locator('.modal').count();
    const to = async (r) => { await p.evaluate((x) => { location.hash = x; }, r); await p.waitForTimeout(100); };
    await to('sac'); await p.click('[data-action="coin"][data-coin="po"][data-dir="1"]'); await p.fill('#dlg-num', '10'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
    eq(await n(), 0, 'après Entrée'); eq(await p.evaluate(() => window.__grimoire.c.inventory.purse.po), 10);
    await p.click('[data-action="coin"][data-coin="po"][data-dir="1"]'); await p.goBack(); await p.waitForTimeout(150); eq(await n(), 0, 'après Retour');
    await to('accueil'); await p.dblclick('[data-action="new-char"]'); eq(await n(), 1, 'double clic');
    await p.fill('#nc-name', 'Un nom'); const b = await p.locator('#nc-name').boundingBox();
    await p.mouse.move(b.x + 40, b.y + 8); await p.mouse.down(); await p.mouse.move(10, b.y + 8, { steps: 4 }); await p.mouse.up(); eq(await n(), 1, 'sélection relâchée dehors');
    await p.keyboard.press('Escape'); eq(await n(), 0, 'Échap');
    await p.click('#toc'); await p.keyboard.press('Tab'); eq(await p.evaluate(() => document.activeElement.closest('.toc') && document.activeElement.tagName), 'A', 'liens du sommaire');
  }));
  checkAside('mode Partie : note en cours gardée, dés mal saisis refusés, PV vides, dernier jet propre au personnage', () => fresh('#partie', async (p) => {
    await p.click('.hp-step.damage[data-amount="5"]'); eq(await p.evaluate(() => window.__grimoire.c.combat.hpCur), null, 'vide ≠ 0');
    await edit(p, 'c.combat.hpMax = 20; c.combat.hpCur = 20');
    await p.fill('#quick-note', 'Indice'); await p.click('.hp-step.damage[data-amount="1"]'); eq(await p.inputValue('#quick-note'), 'Indice');
    await p.click('button[data-action="quick-note"]'); eq(await p.inputValue('#quick-note'), '');
    await p.fill('#dice-mod', '2x'); await p.click('[data-sides="6"]'); eq(await p.locator('.roll').count(), 0, 'modificateur illisible');
    await p.fill('#dice-mod', '2'); await p.click('[data-sides="6"]'); eq(await p.locator('.roll').count(), 1);
    await p.evaluate(() => { const g = window.__grimoire; const d = structuredClone(g.c); d.id = 'autre'; g.db.characters.push(d); g.render(); });
    await p.selectOption('#char-switch', 'autre'); eq(await p.locator('.roll').count(), 0, 'jet de l’autre personnage');
  }));
  checkAside('suppression pendant une synchronisation : seul le personnage choisi disparaît', () => fresh('#accueil', async (p) => {
    await p.evaluate(() => { const g = window.__grimoire; g.db.characters = ['A', 'B', 'C'].map((n) => { const c = structuredClone(g.c); c.id = c.identity.name = n; return c; }); g.db.activeCharacterId = 'A'; g.render(); });
    await p.click('[data-action="del-char"][data-id="B"]');
    await p.evaluate(() => { const { db } = window.__grimoire; db.characters = db.characters.filter((c) => c.id !== 'A'); });
    await p.locator('.modal .btn.danger').click(); await p.waitForTimeout(100);
    eq(await p.evaluate(() => window.__grimoire.db.characters.map((c) => c.id).join()), 'C');
  }));
  checkAside('« Aller au contenu » reste sur l’écran, ligne ajoutée visible malgré une recherche', () => fresh('#journal', async (p) => {
    await p.focus('.skip'); await p.keyboard.press('Enter'); await p.waitForTimeout(100); eq(await p.evaluate(() => window.__grimoire.route), 'journal');
    await p.evaluate(() => { const g = window.__grimoire; g.ui.noteQuery = 'dragon'; g.render(); });
    await p.click('[data-action="row-add"][data-list="journal.notes"]'); ok(await p.locator('ul[data-list="journal.notes"] li.row-card').isVisible());
  }));
  await Promise.all(side);
  await check('aucune erreur JavaScript ni boîte native', async () => { ok(!errors.length, errors.join('\n')); });

  await browser.close();
  srv.close();
  console.log(`\n${passes} réussis, ${failures} échoués`);
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
