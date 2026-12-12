/** AIMOD
 * prompt: hydrate Game/data/items/ factories into typed Item, EquipableItem, and ConsumableItem instances
 */
import { ITEM_FACTORIES } from "../data/items/index.js";

export function createItem(itemId, overrides = {}) {
    const factory = ITEM_FACTORIES[itemId];
    if (!factory) {
        console.warn(`ItemFactory: Unknown item "${itemId}"`);
        return null;
    }

    const item = factory();
    if (overrides && Object.keys(overrides).length > 0) {
        Object.assign(item, overrides);
    }
    return item;
}

export function getItemTemplate(itemId) {
    const factory = ITEM_FACTORIES[itemId];
    return factory ? factory() : null;
}

export function listItemIds() {
    return Object.keys(ITEM_FACTORIES);
}
