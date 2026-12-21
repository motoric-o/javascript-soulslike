/** AIGEN
 * prompt: replace the buckler and heater shield with two kite shields and a tower shield
 */
import iron_shortsword from "./weapons/iron_shortsword.js";
import knight_greatsword from "./weapons/knight_greatsword.js";
import { kite_shield_parry, kite_shield_bash } from "./shields/kite_shield.js";
import tower_shield from "./shields/tower_shield.js";
import eucalyptus_flask from "./consumables/eucalyptus_flask.js";
import memory_shard from "./loots/memory_shard.js";
import { ECHO_FACTORIES } from "./echoes/reminiscence_echoes.js"; // AIGEN: Reminiscence Echoes

export const ITEM_FACTORIES = {
    // Weapons
    iron_shortsword,
    knight_greatsword,

    // Shields
    kite_shield_parry,
    kite_shield_bash,
    tower_shield,

    // Consumables
    eucalyptus_flask,

    // Materials / Loots
    memory_shard,

    // Key Items
    ...ECHO_FACTORIES, // AIGEN
};
