/** AIGEN
 * prompt: ladders to climb with the interact button, from the bottom or the top, for up to 3 climbers
 * - base is on the lower floor, exactly under the rungs. yaw is the way a climber faces, toward the wall 0.3 m behind the rungs.
 * - Rung k is at k * RUNG; the top rung is level with the upper floor. The rails end there, because the clip for getting off has none above it.
 * - "In front" is the climber's side of the rungs. The top stand is behind them, so it has a negative distance.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"; // AIGEN
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import { game, INPUT_CONTEXTS } from "../scripts/Game.js";
import { actionPrompt } from "../ui/inputLabels.js";
import { removeStaticObject } from "../scripts/core/removeStaticObject.js";
import { isOpened, markOpened } from "../scripts/core/Mechanisms.js"; // AIGEN: remember kicked-down shortcut ladders
import { playLadderKick, playLadderLand, playSfx } from "../audio/SoundFX.js"; // AIMOD: layered ladder kick and landing sounds
import { shakeCamera } from "../scripts/camera/CameraShake.js"; // AIGEN
import { groundImpact } from "../vfx/ParticlePresets.js"; // AIGEN
import { STATES } from "./Character.js";
import { CLIMBER_GAP, FIRST_RUNG, RUNG, STAND_BOTTOM, STAND_TOP, TOP_MARGIN } from "./ladderClimb.js";

const FAR_AWAY = 1e6;
const MIN_RUNGS = 8;
const MAX_CLIMBERS = 3;
const MAX_ENEMY_CLIMBERS = 2; // AIGEN: at most 2 enemies climb one ladder at a time
const REACH_UP = 1; // metres of height between him and the floor of an end that he can use
const HALF_WIDTH = 0.45; // between the rails
const RAIL = 0.08;
// AIGEN: folded shortcut ladder (Phase 5.1)
const BUNDLE_HEIGHT = 1.0; // metres high at the upper edge
const BUNDLE_Z = 0.36; // behind the rungs, resting on the upper floor edge without blocking STAND_TOP
const KICK_STAND_IN_FRONT = -(BUNDLE_Z + 0.5); // 0.50 m behind the bundle
const KICK_CLIP = "LadderKick";
const KICK_TOUCH = 0.6; // seconds into LadderKick when the boot hits the bundle
const KICK_DURATION = 1.7;
const DROP_TIME = 0.35; // seconds to drop to full length
const BOUNCE_1_END = 0.53;
const BOUNCE_2_END = 0.65;

/** AIGEN
 * prompt: make the ladder metal: grey iron with a few patches of rust
 * One small picture for every ladder. It is stretched along the rails, so the rust runs down them in streaks.
 */
function ironTexture(width = 32, height = 256) {
    const random = (x, y) => {
        const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        return n - Math.floor(n);
    };
    const noise = (u, v, cells) => {
        const x = u * cells;
        const y = v * cells;
        const [x0, y0] = [Math.floor(x), Math.floor(y)];
        const [fx, fy] = [x - x0, y - y0];
        const at = (i, j) => random((x0 + i) % cells, (y0 + j) % cells); // wraps around, so it repeats without a seam
        return THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(0, 0), at(1, 0), fx), THREE.MathUtils.lerp(at(0, 1), at(1, 1), fx), fy);
    };
    const [iron, rust, colour] = [new THREE.Color(0x676d75), new THREE.Color(0x5a4638), new THREE.Color()];
    const pixels = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const [u, v] = [x / width, y / height];
            const patch = noise(u, v, 4) * 0.5 + noise(u, v, 11) * 0.3 + noise(u, v, 29) * 0.2;
            colour.copy(iron).lerp(rust, THREE.MathUtils.smoothstep(patch, 0.52, 0.74) * 0.65).multiplyScalar(0.75 + 0.5 * noise(u, v, 32));
            colour.convertLinearToSRGB();
            pixels.set([colour.r * 255, colour.g * 255, colour.b * 255, 255].map((c) => Math.min(255, Math.round(c))), (y * width + x) * 4);
        }
    }
    const map = new THREE.DataTexture(pixels, width, height);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
}

const material = new THREE.MeshStandardMaterial({ map: ironTexture(), roughness: 0.5, metalness: 0.3 }); // AIMOD: iron instead of wood
const bandMaterial = new THREE.MeshStandardMaterial({ color: 0x383a3f, roughness: 0.5, metalness: 0.7 }); // AIGEN: iron strap on folded bundle
const railGeometry = new THREE.BoxGeometry(RAIL, 1, RAIL);
const rungGeometry = new THREE.CylinderGeometry(0.04, 0.04, HALF_WIDTH * 2, 8).rotateZ(Math.PI / 2);
const bandGeometry = new THREE.BoxGeometry(HALF_WIDTH * 2 + RAIL + 0.04, 0.06, RAIL * 2.2); // AIGEN
/** AIGEN
 * prompt: the ladder must not float in front of the wall: brackets hold it, and its rails stand on foot plates
 * The bracket goes from a rail through the wall 0.3 m behind it. The board walls of the forest are a little further away (0.37 m), so it is longer.
 */
const BRACKET_EVERY = 6; // rungs
const bracketGeometry = mergeGeometries([
    new THREE.BoxGeometry(0.05, 0.06, 0.42).translate(0, 0, 0.21),
    new THREE.BoxGeometry(0.2, 0.26, 0.1).translate(0, 0, 0.33), // the plate on the wall
]);
const footGeometry = new THREE.BoxGeometry(0.2, 0.05, 0.2).translate(0, 0.025, 0);

export default class Ladder {
    constructor(scene, { id, base, yaw = 0, rungs, folded = false }) {
        if (rungs < MIN_RUNGS) throw new Error(`Ladder ${id}: at least ${MIN_RUNGS} rungs, not ${rungs}`);
        this.id = id;
        this.scene = scene;
        this.base = base.clone();
        this.yaw = yaw;
        this.rungs = rungs;
        this.height = rungs * RUNG;
        this.folded = Boolean(folded) && !isOpened(id); // AIMOD: saved shortcut ladders stay unfolded
        this._dropping = null; // AIGEN: { time, landed, bounce1 } while dropping after being kicked
        this._destroyed = false; // AIGEN: guard against late async useModel() after scene exit
        this.occupants = [];
        this.forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        this.side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

        this.interactRadius = 1;
        this.position = new THREE.Vector3(FAR_AWAY, 0, FAR_AWAY); // the end he can use, see refreshNearest()
        this._end = null;
        this._showingPrompt = false;

        this._buildModel();
        this._buildCollider();
    }

    _buildModel() {
        this.model = new THREE.Group();
        this.model.name = `Ladder ${this.id}`;
        this.model.position.copy(this.base);
        this.model.rotation.y = this.yaw;

        // AIMOD: pivot the full ladder from the top so a folded shortcut drops cleanly down to the floor
        this.ladderGroup = new THREE.Group();
        this.ladderGroup.position.y = this.height;
        for (const x of [-1, 1]) {
            const rail = new THREE.Mesh(railGeometry, material);
            rail.scale.y = this.height;
            rail.position.set(x * HALF_WIDTH, -this.height / 2, 0);
            this.ladderGroup.add(rail);
        }
        this.rungMesh = new THREE.InstancedMesh(rungGeometry, material, this.rungs);
        const matrix = new THREE.Matrix4();
        for (let k = 1; k <= this.rungs; k++) this.rungMesh.setMatrixAt(k - 1, matrix.makeTranslation(0, k * RUNG - this.height, 0));
        this.ladderGroup.add(this.rungMesh);
        // AIGEN: brackets between the rungs, the last one right below the upper floor, and a plate under each rail
        const heights = [];
        for (let k = 1.5; k < this.rungs - 2; k += BRACKET_EVERY) heights.push(k * RUNG);
        heights.push((this.rungs - 0.5) * RUNG);
        this.bracketMesh = new THREE.InstancedMesh(bracketGeometry, material, heights.length * 2);
        heights.forEach((y, i) => {
            for (const side of [0, 1]) this.bracketMesh.setMatrixAt(i * 2 + side, matrix.makeTranslation((side * 2 - 1) * HALF_WIDTH, y - this.height, 0));
        });
        this.ladderGroup.add(this.bracketMesh);
        for (const x of [-1, 1]) {
            const foot = new THREE.Mesh(footGeometry, material);
            foot.position.set(x * HALF_WIDTH, -this.height, 0);
            this.ladderGroup.add(foot);
        }
        // AIMOD: only the bundle shows while the ladder is folded
        this.ladderGroup.visible = !this.folded;
        this.model.add(this.ladderGroup);

        // AIGEN: 1.00 m folded bundle sitting at the top edge when folded
        this.bundleGroup = new THREE.Group();
        this.bundleGroup.position.set(0, this.height, BUNDLE_Z);
        for (const x of [-1, 1]) {
            for (const zOff of [-0.045, 0.045]) {
                const post = new THREE.Mesh(railGeometry, material);
                post.scale.y = BUNDLE_HEIGHT;
                post.position.set(x * HALF_WIDTH, BUNDLE_HEIGHT / 2, zOff);
                this.bundleGroup.add(post);
            }
        }
        for (const y of [0.22, 0.52, 0.82]) {
            const bar = new THREE.Mesh(rungGeometry, material);
            bar.position.set(0, y, 0);
            this.bundleGroup.add(bar);
        }
        const band = new THREE.Mesh(bandGeometry, bandMaterial);
        band.position.set(0, BUNDLE_HEIGHT * 0.5, 0);
        this.bundleGroup.add(band);
        this.bundleGroup.visible = this.folded;
        this.model.add(this.bundleGroup);

        this.model.traverse((child) => {
            if (child.isMesh) child.castShadow = child.receiveShadow = true;
        });
        this.scene.root.add(this.model);
    }

    /** AIGEN
     * prompt: let a ladder swap its drawn geometry for a loaded model (and optional folded bundle model), keeping the drawn fallback if the model does not fit
     */
    useModel(model, foldedModel = null) {
        if (this._destroyed || !model) return false;
        model.removeFromParent();
        model.position.set(0, 0, 0);
        model.rotation.set(0, 0, 0);
        model.quaternion.identity();
        model.scale.set(1, 1, 1);
        model.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(model);
        if (box.isEmpty() || Math.abs(box.min.y) > 0.25 || Math.abs(box.max.y - this.height) > 0.25) {
            console.warn(
                `[Ladder] ${this.id}: model height [${box.min.y.toFixed(2)}, ${box.max.y.toFixed(2)}] m does not match ladder height ${this.height.toFixed(2)} m`
            );
            return false;
        }

        this.ladderGroup.clear();
        this.rungMesh?.dispose();
        this.rungMesh = null;
        this.bracketMesh?.dispose();
        this.bracketMesh = null;

        model.position.set(0, -this.height, 0);
        model.traverse((child) => {
            if (child.isMesh) child.castShadow = child.receiveShadow = true;
        });
        this.ladderGroup.add(model);

        if (foldedModel) {
            foldedModel.removeFromParent();
            foldedModel.position.set(0, 0, -BUNDLE_Z);
            foldedModel.rotation.set(0, 0, 0);
            foldedModel.quaternion.identity();
            foldedModel.scale.set(1, 1, 1);
            foldedModel.traverse((child) => {
                if (child.isMesh) child.castShadow = child.receiveShadow = true;
            });
            this.bundleGroup.clear();
            this.bundleGroup.add(foldedModel);
        }

        return true;
    }

    _buildCollider() {
        const box = new THREE.Mesh(new THREE.BoxGeometry(HALF_WIDTH * 2 + RAIL, this.height, RAIL), new THREE.MeshBasicMaterial());
        box.visible = false;
        box.position.copy(this.base);
        box.position.y += this.height / 2;
        box.rotation.y = this.yaw;
        this.collider = new PhysicalObject(box);
        this.collider.tags.push("ladder", "camera_ignore");
        this.collider.collisionBlacklistTags.push("camera");
        this.scene.addStaticObject(this.collider);
    }

    /** A point in front of the middle of the rungs, height metres above the lower floor. */
    pointAt(inFront, height, target = new THREE.Vector3()) {
        target.copy(this.base).addScaledVector(this.forward, -inFront);
        target.y += height;
        return target;
    }

    // --- climbers (LadderClimber objects) ---

    canEnter(end) {
        if (this.folded || this._dropping || this.occupants.length >= MAX_CLIMBERS) return false;
        const entry = end === "bottom" ? FIRST_RUNG : this.rungs - TOP_MARGIN;
        return this.occupants.every((other) => Math.abs(other.rungHeight - entry) >= CLIMBER_GAP);
    }

    /** AIGEN: count enemy climbers currently on this ladder */
    enemyCount() {
        let count = 0;
        for (const other of this.occupants) if (other.owner?.ai) count++;
        return count;
    }

    /** AIGEN: enemies respect both the shared spacing cap and the 2-enemy limit per ladder */
    canEnemyEnter(end) {
        return this.canEnter(end) && this.enemyCount() < MAX_ENEMY_CLIMBERS;
    }

    enter(climber) {
        if (!this.occupants.includes(climber)) this.occupants.push(climber);
    }

    leave(climber) {
        const i = this.occupants.indexOf(climber);
        if (i !== -1) this.occupants.splice(i, 1);
    }

    nearestAbove(climber) {
        return this._nearest(climber, 1);
    }

    nearestBelow(climber) {
        return this._nearest(climber, -1);
    }

    _nearest(climber, way) {
        let best = null;
        for (const other of this.occupants) {
            const apart = (other.rungHeight - climber.rungHeight) * way;
            if (other === climber || apart < 0) continue;
            if (!best || apart < (best.rungHeight - climber.rungHeight) * way) best = other;
        }
        return best;
    }

    // --- interaction ---

    /** The end on his floor, if he is on the right side of the rungs for it. */
    refreshNearest(playerPos) {
        const x = playerPos.x - this.base.x;
        const z = playerPos.z - this.base.z;
        const inFront = -(x * this.forward.x + z * this.forward.z);
        const height = playerPos.y - this.base.y;
        this._end = null;
        if (Math.abs(height) <= REACH_UP && inFront > 0.1) this._end = "bottom";
        else if (Math.abs(height - this.height) <= REACH_UP && inFront < -0.1) this._end = "top";
        if (!this._end || this._dropping) this.position.set(FAR_AWAY, 0, FAR_AWAY);
        else if (this.folded && this._end === "top") this.pointAt(KICK_STAND_IN_FRONT, this.height, this.position);
        else this.pointAt(this._end === "bottom" ? STAND_BOTTOM : STAND_TOP, this._end === "top" ? this.height : 0, this.position);
    }

    update(dt, player, screenBanner, isTarget) {
        if (this._dropping) this._updateDrop(dt);
        // AIGEN: keep collider disabled while folded or mid-drop, solid once settled
        this.collider?.collider?.setEnabled?.(!this.folded && !this._dropping);

        const end = this._end;
        const basicReady =
            isTarget &&
            end &&
            !this._dropping &&
            player?.model &&
            player.state !== STATES.DEAD &&
            player.canAct() &&
            !screenBanner?.isLootPopupOpen &&
            game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY);

        // AIGEN: folded shortcut ladder prompts ("Kick down the ladder" at top, "The ladder is raised" at bottom)
        if (this.folded) {
            if (!basicReady) {
                this._hidePrompt(screenBanner);
                return;
            }
            this._showingPrompt = true;
            if (end === "bottom") {
                screenBanner?.showInteractionPrompt("The ladder is raised");
                return;
            }
            screenBanner?.showInteractionPrompt(`${actionPrompt("interact")} Kick down the ladder`);
            if (game.Input.isActionPressed("interact", INPUT_CONTEXTS.GAMEPLAY) && this._startKick(player)) {
                this._hidePrompt(screenBanner);
            }
            return;
        }

        const canInteract = basicReady && this.canEnter(end);
        if (!canInteract) {
            this._hidePrompt(screenBanner);
            return;
        }
        this._showingPrompt = true;
        screenBanner?.showInteractionPrompt(`${actionPrompt("interact")} ${end === "bottom" ? "Climb up" : "Climb down"}`);
        if (game.Input.isActionPressed("interact", INPUT_CONTEXTS.GAMEPLAY) && player.controls.startClimb(this, end)) {
            this._hidePrompt(screenBanner);
        }
    }

    /** AIGEN: stand 0.50 m from the bundle and play LadderKick; at 0.600 s the ladder drops */
    _startKick(player) {
        const stand = this.pointAt(KICK_STAND_IN_FRONT, this.height);
        const clipLen = player.model?.actions?.get(KICK_CLIP)?.getClip?.()?.duration ?? KICK_DURATION;
        return player.controls.startMechanism({
            clip: KICK_CLIP,
            stand: { x: stand.x, z: stand.z },
            yaw: this.yaw + Math.PI,
            duration: clipLen,
            events: [
                { time: KICK_TOUCH - 0.12, run: () => playSfx("swingPunch", { file: 2, volume: 0.65, pitch: [0.84, 0.92] }) }, // AIGEN: boot swing before contact
                { time: KICK_TOUCH, run: () => this._beginDrop() },
            ],
        });
    }

    _beginDrop() {
        if (!this.folded || this._dropping) return;
        this.bundleGroup.visible = false;
        this.ladderGroup.visible = true;
        this.ladderGroup.scale.y = 0.08;
        this.ladderGroup.position.y = this.height;
        this._dropping = { time: 0, landed: false, bounce1: false };
        const top = this.pointAt(0, this.height);
        const mid = this.pointAt(0, this.height * 0.5);
        playLadderKick(top); // AIMOD: layered kick impact
        playSfx("ladderDrop", { at: mid, delay: 0.04 });
        // AIGEN: quick section/rung rattles as the ladder unfolds downward
        playSfx("ladderRung", { at: mid, delay: 0.13, volume: 0.85, rate: 0.9 });
        playSfx("ladderRung", { at: mid, delay: 0.24, volume: 0.95, rate: 0.82 });
    }

    _updateDrop(dt) {
        const d = this._dropping;
        d.time += dt;
        if (d.time < DROP_TIME) {
            const u = d.time / DROP_TIME;
            this.ladderGroup.scale.y = THREE.MathUtils.lerp(0.08, 1, u * u);
            this.ladderGroup.position.y = this.height;
            return;
        }
        this.ladderGroup.scale.y = 1;
        if (!d.landed) {
            d.landed = true;
            playLadderLand(this.base, 0); // AIMOD: layered main ground impact
            groundImpact(this.scene, this.base, { size: 0.9 });
            shakeCamera(0.35, { at: this.base, range: 20, duration: 0.35 });
        }
        if (d.time < BOUNCE_1_END) {
            const u = (d.time - DROP_TIME) / (BOUNCE_1_END - DROP_TIME);
            this.ladderGroup.position.y = this.height + Math.sin(u * Math.PI) * 0.22;
            return;
        }
        if (!d.bounce1) {
            d.bounce1 = true;
            playLadderLand(this.base, 1); // AIMOD: first bounce clatter
            shakeCamera(0.14, { at: this.base, range: 16, duration: 0.2 });
        }
        if (d.time < BOUNCE_2_END) {
            const u = (d.time - BOUNCE_1_END) / (BOUNCE_2_END - BOUNCE_1_END);
            this.ladderGroup.position.y = this.height + Math.sin(u * Math.PI) * 0.08;
            return;
        }
        playLadderLand(this.base, 2); // AIGEN: final settle tap
        this.ladderGroup.position.y = this.height;
        this.folded = false;
        this._dropping = null;
        markOpened(this.id);
    }

    _hidePrompt(screenBanner) {
        if (!this._showingPrompt) return;
        this._showingPrompt = false;
        screenBanner?.hideInteractionPrompt();
    }

    destroy() {
        this._destroyed = true; // AIGEN
        this.occupants.length = 0;
        removeStaticObject(this.scene, this.collider);
        this.collider = null;
        this.rungMesh?.dispose(); // AIMOD: null-safe after useModel() removes drawn parts
        this.rungMesh = null;
        this.bracketMesh?.dispose(); // AIMOD: null-safe after useModel() removes drawn parts
        this.bracketMesh = null;
        this.model.removeFromParent();
    }
}
