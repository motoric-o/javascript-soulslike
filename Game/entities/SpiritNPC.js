/** AIGEN
 * prompt 1: add a floating violet Spirit NPC that opens the level-up menu
 * prompt 2: the Spirit is the person who stood at the Memory Echo in Geron's court (Ghost3)
 * prompt 3: the Spirit speaks before the menu opens
 * prompt 4: white like the people at the Memory Echoes, instead of violet
 * prompt 5: she stands on the ground instead of floating
 */
import * as THREE from "three";
import { SPIRIT_DIALOGUE } from "../data/npcDialogues.js";
import BlacksmithNPC from "./BlacksmithNPC.js";

const SPIRIT_MODEL_URL = "./models/Ghost3/Ghost3.glb";

export default class SpiritNPC extends BlacksmithNPC {
    constructor(scene, position, screenBanner, levelUpUI, options = {}) {
        super(scene, position, screenBanner, levelUpUI, {
            interactRadius: 1.8,
            promptText: "Strengthen",
            modelUrl: SPIRIT_MODEL_URL,
            height: 1.8,
            dialogue: SPIRIT_DIALOGUE,
            ...options,
        });
    }

    _applyMaterials(root) {
        root.traverse((child) => {
            if (!child.isMesh) return;
            child.material = new THREE.MeshStandardMaterial({
                // the same as in MemoryEcho._spawnEchoNpc()
                color: 0xeef6ff,
                emissive: 0xdbeafe,
                emissiveIntensity: 1.3,
                roughness: 0.25,
                metalness: 0.15,
                transparent: true,
                opacity: 0.42,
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
}
