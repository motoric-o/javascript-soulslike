/** AIGEN */
import ConsumableItem from "../../../items/ConsumableItem.js";

export default () => new ConsumableItem({
    id: "eucalyptus_flask",
    name: "Eucalyptus Flask",
    description: "A soothing draught of distilled eucalyptus that restores vitality. Replenishes at bonfires.",
    qty: 3,
    maxQty: 5,
    replenishable: true,
    healAmount: 65,
    staminaRestore: 0,
    useDuration: 0.9,
});
