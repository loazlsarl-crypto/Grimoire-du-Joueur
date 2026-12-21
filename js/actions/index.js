// Tous les modules d'actions, par domaine. Chacun exporte { actions, changes, inputs } (facultatifs),
// avec la même signature de gestionnaire : (élément, ctx).
import * as navigation from './navigation.js';
import * as characters from './characters.js';
import * as rows from './rows.js';
import * as sheet from './sheet.js';
import * as combat from './combat.js';
import * as dice from './dice.js';
import * as inventory from './inventory.js';
import * as magic from './magic.js';
import * as maps from './maps.js';
import * as backup from './backup.js';
import * as cloud from './cloud.js';

export const ACTION_MODULES = { navigation, characters, rows, sheet, combat, dice, inventory, magic, maps, backup, cloud };
