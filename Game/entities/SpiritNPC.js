/** AIGEN
 * prompt: add a floating violet Spirit NPC that opens the level-up menu
 */
import * as THREE from "three";
import BlacksmithNPC from "./BlacksmithNPC.js";

const HOVER_HEIGHT = 0.22;
const SPIRIT_MODEL_URL = "./models/Ghost1/Ghost1.glb";

export default class SpiritNPC extends BlacksmithNPC {
    constructor(scene, position, screenBanner, levelUpUI, options = {}) {
        super(scene, position, screenBanner, levelUpUI, {
            interactRadius: 1.8,
            promptText: "Strengthen",
            modelUrl: SPIRIT_MODEL_URL,
            height: 1.8,
            ...options,
        });
        this._time = 0;
    }

    _applyMaterials(root) {
        root.traverse((child) => {
            if (!child.isMesh) return;
            child.material = new THREE.MeshStandardMaterial({
                color: 0xf3e8ff,
                emissive: 0xa78bfa,
                emissiveIntensity: 0.9,
                roughness: 0.3,
                metalness: 0.1,
                transparent: true,
                opacity: 0.6,
                depthWrite: false,
            });
            child.castShadow = false;
            child.receiveShadow = false;
        });
    }

    static async spawn(scene, position, screenBanner, levelUpUI, options = {}) {
        const npc = new SpiritNPC(scene, position, screenBanner, levelUpUI, options);
        await npc._spawnModel();
        return npc;
    }

    update(dt, player, isTarget = true) {
        super.update(dt, player, isTarget);
        this._time += dt;
        const y = this.position.y + HOVER_HEIGHT + Math.sin(this._time * 1.4) * 0.07;
        this.model?.setPosition(this.position.x, y, this.position.z);
    }
}
