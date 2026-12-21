/** AIGEN
 * prompt: create StatusPanel showing Orin's character sheet (Souls Released, HP, Stamina, Attributes, Combat Stats)
 */
import MenuNavigator from "./MenuNavigator.js";
import { getPlayerLevel } from "../../data/progression.js";
import { formatEquipLoad } from "../../data/equipLoad.js"; // AIGEN: equip load row

export default class StatusPanel {
    constructor(player, onBack) {
        this.player = player;
        this.onBack = onBack;
        this.root = document.createElement("div");
        this.navigator = new MenuNavigator({ onBack });
    }

    render() {
        const p = this.player;
        const lv = p.stats?.levels ?? {};
        const totalLevel = getPlayerLevel(lv); // AIGEN: shared level formula
        const combat = p.getCombatStats();

        this.root.innerHTML = `
            <h2 class="ds-panel-title">Status</h2>
            <div class="ds-status-grid">
                <div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Name</span><span class="ds-stat-val">${p.name}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Level</span><span class="ds-stat-val">${totalLevel}</span></div>
                    <!-- AIMOD: released Reminiscence Echoes replace released souls -->
                    <div class="ds-stat-row"><span class="ds-stat-label">Echoes Released</span><span class="ds-stat-val">${p.releasedEchoes?.length ?? 0}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Memories</span><span class="ds-stat-val">${p.memories ?? 0}</span></div>
                    <!-- AIMOD: max values only; the HUD already shows current HP and stamina -->
                    <div class="ds-stat-row"><span class="ds-stat-label">HP</span><span class="ds-stat-val">${p.stats.maxHealth}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Stamina</span><span class="ds-stat-val">${p.stats.maxStamina}</span></div>
                </div>
                <div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Vigor</span><span class="ds-stat-val">${lv.vigor ?? 10}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Vitality</span><span class="ds-stat-val">${lv.vitality ?? 10}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Strength</span><span class="ds-stat-val">${lv.strength ?? 10}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Dexterity</span><span class="ds-stat-val">${lv.dexterity ?? 10}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">R-Hand Attack</span><span class="ds-stat-val">${combat.attackPower}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">L-Hand Guard</span><span class="ds-stat-val">${combat.guardDefense}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Equip Load</span><span class="ds-stat-val ${combat.heavyLoad ? "ds-stat-down" : ""}">${formatEquipLoad(combat.equipWeight)}</span></div>
                </div>
            </div>
        `;
        this.navigator.setItems([]);
    }

    update() {
        this.navigator.update();
    }

    destroy() {
        this.navigator.destroy();
    }
}
