/** AIGEN
 * prompt: create base Item class under Game/items/
 */
export default class Item {
    constructor(data = {}) {
        this.id = data.id ?? "unknown";
        this.name = data.name ?? "Unknown Item";
        this.category = data.category ?? "misc";
        this.shortLabel = data.shortLabel ?? "---";
        this.weight = data.weight ?? 0;
        this.description = data.description ?? "";
        this.slot = data.slot ?? null;
        this.stackable = data.stackable ?? false;
        this.maxStack = data.maxStack ?? 1;
    }

    getDisplayName() {
        return this.name;
    }

    isEquipable() {
        return false;
    }

    canUse() {
        return false;
    }

    use() {
        return false;
    }

    getStatSummary() {
        const rows = [];
        if (this.weight > 0) {
            rows.push({ label: "Weight", value: this.weight });
        }
        return rows;
    }
}
