/** AIGEN
 * prompt 1: add the equip load rule: a fixed maximum load, and a heavy roll once the equipped weight is above half of it
 * prompt 2: Vitality raises the maximum
 * With LOAD_PER_LEVEL 1, a normal roll with the greatsword needs Vitality 11 with the buckler, 16 with a kite shield and 25 with the tower shield.
 */
export const BASE_EQUIP_LOAD = 20; // at Vitality 10
export const LOAD_PER_LEVEL = 1;
export const HEAVY_LOAD_RATIO = 0.5; // the roll is heavy above this share of the maximum, so above 10.0 at Vitality 10

export function getMaxEquipLoad({ vitality = 10 } = {}) {
    return BASE_EQUIP_LOAD + Math.max(0, vitality - 10) * LOAD_PER_LEVEL;
}

/** @returns {{ weight: number, max: number, heavy: boolean }} */
export function getEquipLoad(weight, levels) {
    const max = getMaxEquipLoad(levels);
    return { weight, max, heavy: weight > max * HEAVY_LOAD_RATIO };
}

/** AIGEN
 * prompt: format a load for the menus as its weight, the maximum and its share of the maximum, such as "12.5 / 20 (63%)"
 */
export function formatEquipLoad(weight, levels) {
    const load = getEquipLoad(weight, levels);
    return `${load.weight} / ${load.max} (${Math.round(load.weight / load.max * 100)}%)`;
}
