/** AIGEN
 * prompt: a grab that slams the player to the ground breaks it up like Geron's slams, with shield_crumble_01 over his debris sound
 * - Used by a grab hit with `slam` (Geron, the King), and by Player when a throw lands (the First Remnant)
 * - Only for show: the grab's own hits do the damage
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";
import Shockwave from "./Shockwave.js";

const RADIUS = 2.6; // metres
const SPEED = 9; // metres per second

export function grabSlam(target, attacker) {
    const scene = game.Scene?.currentScene;
    if (!scene?.root || !target?.model || !attacker?.model) return;
    const floor = target.model.getPosition();
    const chest = target.hurtboxRig?.parts?.find((part) => part.region === "upperTorso")?.boneObj;
    const center = chest ? chest.getWorldPosition(new THREE.Vector3()) : floor.clone(); // where the body is, which the clip moves away from the model's origin
    center.y = floor.y;
    new Shockwave(scene, center, attacker, { radius: RADIUS, speed: SPEED, damage: 0, poiseDamage: 0, spent: true, look: "debris", sound: "grabSlam" });
}
