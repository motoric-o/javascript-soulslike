/** AIGEN
 * prompt: add the equip load rule: a fixed maximum load, and a heavy roll once the equipped weight is above half of it
 */
export const MAX_EQUIP_LOAD = 20; // fixed on purpose: if levelling raised it, a levelled player could carry a greatsword and a shield and still roll normally
export const HEAVY_LOAD_RATIO = 0.5; // the roll is heavy above this share of the maximum, so above 10.0

/** @returns {{ weight: number, max: number, heavy: boolean }} */
export function getEquipLoad(weight) {
    return { weight, max: MAX_EQUIP_LOAD, heavy: weight > MAX_EQUIP_LOAD * HEAVY_LOAD_RATIO };
}

/** AIGEN
 * prompt: format a load for the menus as its weight, the maximum and its share of the maximum, such as "12.5 / 20 (63%)"
 */
export function formatEquipLoad(weight) {
    const load = getEquipLoad(weight);
    return `${load.weight} / ${load.max} (${Math.round(load.weight / load.max * 100)}%)`;
}
