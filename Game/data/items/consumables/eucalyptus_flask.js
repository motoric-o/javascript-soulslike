/** AIGEN */
import ConsumableItem from "../../../items/ConsumableItem.js";

export default () => new ConsumableItem({
    id: "eucalyptus_flask",
    name: "Eucalyptus Flask",
    description: "A soothing draught of distilled eucalyptus that restores vitality. Replenishes at bonfires.",
    qty: 3,
    maxCharges: 5,
    refillAtBonfire: true,
    healAmount: 65,
    staminaRestore: 0,
    useDuration: 0.9,
});
