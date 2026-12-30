// USER
import Character, { STATES, ACT_STATES, NON_SR_STATES } from "../Character.js";
import PlayerControls from "./PlayerControls.js";
/** AIMOD
 * prompt: fix default_config.json import path, remove unused Velocity child, and add fallback pose clips + camera setter
 */
import * as THREE from "three";
import default_config from "../../config/character/default_config.json";
import playerConfig from "../../config/player/config.json";
import { HurtboxRig, HurtboxRegistry } from "../../combat/HurtboxRig.js";
import ProceduralHurtAnimator from "../../combat/ProceduralHurtAnimator.js";
import Inventory from "../../items/Inventory.js";
import ModelObject from "../../../Engine/GameObjects/3D/ModelObject.js";
import { setSkinnedBounds } from "../skinnedBounds.js"; // AIGEN
import CharacterController from "../../../Engine/GameObjects/Physics/CharacterController.js";
import { R15_MASKS, makePoseClip } from "../../../Engine/Util/AnimationBuilder.js";
import { registerShieldClips } from "../../combat/shieldClips.js"; // AIMOD: shared masked shield clips
import { registerLadderClips } from "../ladderClips.js"; // AIGEN
import { registerLandHardClip } from "../landHardClip.js"; // AIGEN
import { registerGetUpClips } from "../../combat/getUpClips.js"; // AIGEN: stand-in get-up clips, for rising after a grab
import { Vector3 } from "../../../Engine/Util/Math.js";
import { applyGroundOffset } from "../../../Engine/Util/ThreeHelpers.js";
import { game } from "../../scripts/Game.js";
import { getTotalCost } from "../../data/progression.js"; // AIGEN: level-up costs
import { MAX_SLOPE_CLIMB_ANGLE, MIN_SLOPE_SLIDE_ANGLE, slideCharacter } from "../groundChecks.js"; // AIMOD: shared slope limits, and sliding out of a grab
import { blockSparks, bloodSpurt, bloodDirection, parryRing } from "../../vfx/ParticlePresets.js"; // AIGEN: the player bleeds on unblocked hits
import DeathDissolve from "../../vfx/DeathDissolve.js"; // AIGEN: the enemies' death dissolve, for the player too
import { ECHO_RELEASE_COSTS } from "../../data/items/echoes/reminiscence_echoes.js"; // AIGEN: released echoes lower max HP
import { KNOCKDOWNS } from "../../combat/knockdowns.js"; // AIGEN
import { fallDamageShare } from "../../data/fallDamage.js"; // AIGEN
import { OTHER_HIT_TAKES } from "../../data/ladderCombat.js"; // AIGEN
import { hitsWithHeavyBlade, playGetUp, playPlayerDeath, playPlayerHurt, playSfx, playWeaponHit } from "../../audio/SoundFX.js"; // AIGEN: combat sounds
import EchoRelease, { CONSUME, PRAY, findNearbyReminiscence } from "./EchoRelease.js"; // AIGEN
import { shakeCamera } from "../../scripts/camera/CameraShake.js"; // AIGEN
import { getReloadDraw, registerCrossbowClips, RELOAD_TIMES, setBoltVisible, setStringDraw } from "../../combat/crossbowClips.js"; // AIGEN

const STRONG_HIT = 0.3; // AIGEN: share of max health from which a hit gets a louder hurt sound

// AIGEN: scratch objects for updateFlaskPose()
const _fist = new THREE.Vector3(0.01, 0.18, 0); // centre of the left fist in the hand bone's space
const _up = new THREE.Vector3(0, 1, 0);
const _handPos = new THREE.Vector3();
const _headPos = new THREE.Vector3();
const _drinkDir = new THREE.Vector3();
const _turn = new THREE.Quaternion();
const _aim = new THREE.Quaternion();
const _handQuat = new THREE.Quaternion();

const LADDER_LANDING = 0.6; // AIGEN: clip time of Knockdown_Launch just before the back hits the floor
const GET_UP_START = 0.7; // AIGEN: seconds skipped at the start of GetUp_Back, so the player lies still only briefly

// USER
export const PLAYER_STATES = Object.freeze({
    ...STATES,
    HEALING: "healing",
    BONFIRE_REST: "bonfire_rest",
    CRITICAL: "critical",
    FOG_TRAVERSE: "fog_traverse", // AIGEN: pushing through a fog gate
    MECHANISM: "mechanism", // AIGEN: pulling a lever or opening a door
    GRABBED: "grabbed", // AIGEN: held by an enemy's grab; GET_UP from STATES follows it
    LAND_HARD: "land_hard", // AIGEN: locked for a moment after a fall from 6 m or more
});

export default class Player extends Character {
    /** AIMOD
     * prompt: accept optional cameraController, remove Velocity child, and register fallback pose clips when model is attached
     */
    constructor(name, stats = default_config, model = null, cc = null, cameraController = null) {
        super(name, stats, model, cc);

        this.controls = new PlayerControls(this, cameraController);

        /** AIGEN
         * prompt: add releasedSouls counter, starter inventory, and equipment slots for HUD and DS1 menus
         */
        // AIMOD: Reminiscence Echoes replace the released-souls counter; ids of each echo consumed or released
        this.releasedEchoes = [];
        this.consumedEchoes = [];
        this.memories = 0; // AIMOD: was 250, see grantTestKit()
        this.isTwoHanding = false;
        this.grab = null; // AIGEN: { time, duration, attacker } while grabbed or getting up
        this.echoRelease = null; // AIGEN: the echo in his hands while he releases or consumes one
        this.inventory = new Inventory(this);
        /** AIMOD
         * prompt: take the greatsword, bash shield and tower shield off Orin, so their pickups in the map aren't pointless
         * They come from scenes/WorldItems.js now.
         */
        this.inventory.addItem("iron_straightsword", 1);
        this.inventory.addItem("kite_shield_parry", 1);
        this.inventory.addItem("eucalyptus_flask", 5);

        this.inventory.equip("rightHand", "iron_straightsword");
        this.inventory.equip("leftHand", "kite_shield_parry"); // AIMOD
        this.inventory.equip("consumable", "eucalyptus_flask");
        this.respawnPoint = Vector3(0, 0.2, 0);

        if (this.model) {
            this._initModelSystems();
        }
    }

    /** AIGEN
     * prompt: Orin starts with only his sword, shield and flasks; in the greybox he gets the other equipment, shards and memories to test with
     */
    grantTestKit() {
        for (const id of ["knight_greatsword", "kite_shield_bash", "tower_shield"]) this.inventory.addItem(id, 1);
        this.inventory.addItem("memory_shard", 3);
        this.addMemories(250);
    }

    /** AIGEN
     * prompt: consuming plays a clip that only slows him down, like healing
     * The echo is spent as he crushes it, so a hit before that costs nothing.
     * @returns false if he can't do it right now
     */
    consumeEcho(item) {
        if (!item || !this.inventory.getEntry(item.id)) return false;
        const scene = game.Scene?.currentScene;
        if (!scene || !this.model?.hasAnimation(`${CONSUME.clip}_Arms`)) return this._spendConsumedEcho(item);
        const started = this.controls.startConsume(CONSUME, () => {
            this.echoRelease?.scatter();
            this._spendConsumedEcho(item);
        });
        if (started) this.echoRelease = new EchoRelease(scene, this.model, CONSUME);
        return started;
    }

    /** AIGEN
     * prompt: consuming a Reminiscence Echo gives 2,000 memories and leaves max HP alone
     */
    _spendConsumedEcho(item) {
        if (!this.inventory.getEntry(item.id)) return false;
        this.consumedEchoes.push(item.id);
        playSfx("echoConsume"); // AIGEN
        this.inventory.removeItem(item.id, 1);
        this.addMemories(item.consumeMemories ?? 2000);
        game?.Event?.fire("player:echoesChanged", { consumed: this.consumedEchoes.length, released: this.releasedEchoes.length });
        return true;
    }

    /** AIGEN
     * prompt 1: releasing plays a clip: a prayer near a Reminiscence, crushing the echo anywhere else; he can't walk meanwhile
     * prompt 2: always the prayer. Near a Reminiscence he turns to it, anywhere else he prays the way he faces
     * The echo is spent when it starts to fade, so a release that is cut short before that costs nothing.
     * @returns false if he can't act right now
     */
    releaseEcho(item) {
        if (!item || !this.inventory.getEntry(item.id)) return false;
        const { model, controls } = this;
        const scene = game.Scene?.currentScene;
        const pos = model?.getPosition();
        const place = pos ? findNearbyReminiscence(scene, pos) : null;
        if (!scene || !model?.hasAnimation(PRAY.clip)) return this._spendReleasedEcho(item);
        const started = controls.startMechanism({
            clip: PRAY.clip,
            stand: { x: pos.x, z: pos.z },
            yaw: place ? Math.atan2(place.position.x - pos.x, place.position.z - pos.z) : controls.facingYaw,
            duration: model.actions.get(PRAY.clip).getClip().duration,
            events: [{ time: PRAY.at, run: () => {
                this.echoRelease?.scatter();
                this._spendReleasedEcho(item);
            } }],
        });
        if (started) this.echoRelease = new EchoRelease(scene, model, PRAY);
        return started;
    }

    /** AIGEN
     * prompt: the glowing echo in his hands while he releases or consumes it
     * Call after the animation mixer has updated.
     */
    updateEchoRelease(dt) {
        const { controls } = this;
        if (controls.consume && this.actState !== ACT_STATES.CONSUMING) controls.endConsume(); // a hit, a grab, a fall or death
        const time = (controls.mechanism ?? controls.consume)?.time;
        if (this.echoRelease && time !== undefined) this.echoRelease.update(dt, time, this.controls.cameraController.camera.root);
    }

    /** AIGEN
     * prompt: releasing a Reminiscence Echo raises the HUD counter and lowers max HP for good
     */
    _spendReleasedEcho(item) {
        if (!this.inventory.getEntry(item.id)) return false;
        this.releasedEchoes.push(item.id);
        playSfx("echoRelease");
        this.inventory.removeItem(item.id, 1);
        this.applyLevels(this.stats.levels); // recomputes max HP with the new cost
        game?.Event?.fire("player:echoReleased", item.id); // AIGEN: the text on the screen, see ScreenBanner.js
        game?.Event?.fire("player:echoesChanged", { consumed: this.consumedEchoes.length, released: this.releasedEchoes.length });
        return true;
    }

    /** AIGEN
     * prompt: max HP is the levelled value minus the share lost to released echoes (never below 40%)
     * baseMaxHealth keeps the levelled value for the HUD limiter. releasedEchoes is read with ?? because
     * the Character constructor calls this before the field exists.
     */
    getCalculatedStats(levels) {
        const stats = super.getCalculatedStats(levels);
        const lost = (this.releasedEchoes ?? []).reduce((sum, id) => sum + (ECHO_RELEASE_COSTS[id] ?? 0), 0);
        stats.baseMaxHealth = stats.maxHealth;
        stats.maxHealth = Math.round(stats.maxHealth * Math.max(0.4, 1 - lost));
        return stats;
    }

    addMemories(amount = 0) {
        if (amount <= 0) return this.memories;
        this.memories += Math.round(amount);
        game?.Event?.fire("player:memoriesChanged", this.memories);
        return this.memories;
    }

    spendMemories(amount = 0) {
        const cost = Math.max(0, Math.round(amount));
        if (this.memories < cost) return false;
        this.memories -= cost;
        game?.Event?.fire("player:memoriesChanged", this.memories);
        return true;
    }

    /** AIMOD
     * prompt: take every carried memory when the player dies
     */
    loseMemories() {
        const amount = this.memories;
        this.memories = 0;
        if (amount > 0) game?.Event?.fire("player:memoriesChanged", this.memories);
        return amount;
    }

    /** AIMOD
     * prompt 1: let the player pay memories to raise attributes, updating max HP and stamina
     * prompt 2: raising max HP must not raise current HP
     * prompt 3: + damage absorption from Vitality
     * Set attributes and everything calculated from them. A new object is used so default_config.json is never changed.
     */
    applyLevels(levels) {
        const next = { ...this.stats.levels, ...levels };
        const { maxHealth, maxStamina, baseMaxHealth, damageAbsorption } = this.getCalculatedStats(next);
        const addedStamina = Math.max(0, maxStamina - this.stats.maxStamina);
        this.stats.levels = next;
        this.stats.maxHealth = maxHealth;
        this.stats.baseMaxHealth = baseMaxHealth; // AIGEN: for the HUD's HP limiter
        this.stats.maxStamina = maxStamina;
        this.stats.damageAbsorption = damageAbsorption; // AIGEN
        this.health = Math.min(maxHealth, this.health); // AIMOD: a higher max HP does not heal
        this.stamina = Math.min(maxStamina, this.stamina + addedStamina);
    }

    /** Pay for and apply higher attributes. Returns false if there aren't enough memories. */
    levelUp(levels) {
        const cost = getTotalCost(this.stats.levels, levels);
        if (cost <= 0 || !this.spendMemories(cost)) return false;
        this.applyLevels(levels);
        return true;
    }

    getCombatStats() {
        return this.inventory.getCombatStats(this.stats.levels);
    }

    /** AIGEN: toggle two-handing stance on right-hand weapon (stows left-hand shield, enables 50% weapon guard) */
    setTwoHanding(active) {
        const hasRightWeapon = Boolean(this.inventory?.getEquipped?.("rightHand"));
        const next = Boolean(active) && hasRightWeapon;
        if (this.isTwoHanding === next) return this.isTwoHanding;
        this.isTwoHanding = next;

        this.syncHandProps(); // AIMOD
        if (this.actState === ACT_STATES.BLOCK) {
            this.model?.stopOverlay("upper", 0.08);
        }
        game?.Event?.fire("inventory:equipmentChanged", { slot: "rightHand", item: this.inventory?.getEquipped?.("rightHand") ?? null });
        return this.isTwoHanding;
    }

    toggleTwoHand() {
        const before = this.isTwoHanding;
        const now = this.setTwoHanding(!before);
        if (now !== before) playSfx("gripSwitch"); // AIGEN: only for the button, not when gear changes end it
        return now;
    }

    /** AIGEN
     * prompt: switch a hand to its other equipment slot with the D-pad
     * @param {"rightHand" | "leftHand"} hand
     * @returns {boolean} false when the other slot is empty or he switched just before
     */
    cycleHand(hand) {
        if (this.controls.cycleTimer > 0 || !this.inventory.cycleHand(hand)) return false;
        this.controls.cycleTimer = 0.3;
        playSfx("gripSwitch");
        return true;
    }

    /** AIGEN
     * prompt: hold the flask upright at the waist and tip it to the mouth while drinking
     * Call after the animation mixer has updated. The wrist turns too much for one fixed rotation.
     */
    updateFlaskPose() {
        const flask = this.inventory?.getEquipped?.("consumable")?._attachedObject;
        if (!flask?.visible) return;
        const hand = flask.parent;
        const head = this.model.getBone("Head");
        if (!hand || !head) return;

        // 0 with the hand low (bottle upright), 1 with the hand up at head height (bottle tipped to drink)
        const rise = hand.getWorldPosition(_handPos).y - head.getWorldPosition(_headPos).y;
        const tip = THREE.MathUtils.smoothstep(rise, -0.3, 0);

        const yaw = this.controls.facingYaw;
        _drinkDir.set(-Math.sin(yaw), -0.5, -Math.cos(yaw)).normalize(); // neck into the face, base raised
        _turn.setFromUnitVectors(_up, _drinkDir);
        _aim.identity().slerp(_turn, tip).multiply(_turn.setFromAxisAngle(_up, yaw));
        flask.quaternion.copy(hand.getWorldQuaternion(_handQuat).invert()).multiply(_aim);

        // Put the lower middle of the bottle in the fist
        flask.position.set(0, -0.09 * flask.scale.y, 0).applyQuaternion(flask.quaternion).add(_fist);
    }

    /** AIGEN
     * prompt: show the flask in the left hand only while drinking, and put the shield away for it
     * The one place that decides what's visible in the hands; also covers two-handing and criticals.
     * prompt 2: put the shield away while the left hand picks up an item
     */
    syncHandProps() {
        const drinking = this.actState === ACT_STATES.HEALING;
        const pickingUp = this.actState === ACT_STATES.PICKING_UP;
        /** AIMOD
         * prompt: praying, pushing through fog and two-handing put the shield on his back; praying and pushing
         * through fog sheathe the sword (straight sword at the left hip, greatsword on the back)
         */
        const handsFree = [PLAYER_STATES.BONFIRE_REST, PLAYER_STATES.FOG_TRAVERSE, PLAYER_STATES.MECHANISM, STATES.CLIMB].includes(this.state) // AIMOD: + MECHANISM, CLIMB
            || this.actState === ACT_STATES.CONSUMING // AIMOD: and while he consumes an echo
            || Boolean(this.grab?.stowed); // AIGEN: lying below a ladder he fell from
        const shieldItem = this.inventory?.getEquipped?.("leftHand");
        // AIGEN: prompt: a shield or sword cuts through the bow while he charges it, so the other hand's item is away meanwhile
        const reload = this.actState === ACT_STATES.RELOADING ? this.controls?.reload : null;
        const shieldStowed = handsFree || this.isTwoHanding || reload?.hand === "rightHand"; // AIMOD: + charging
        shieldItem?.setStowed?.(this, shieldStowed);
        const shield = shieldItem?._attachedObject;
        if (shield) {
            // on the back it stays visible; in the hand it hides while the hand holds the flask or an item
            shield.visible = shieldStowed || (!drinking && !pickingUp && this.state !== PLAYER_STATES.CRITICAL && (this.state !== PLAYER_STATES.GRABBED || this.grab?.keepShield)); // AIMOD: + GRABBED, both hands are on the enemy's wrist, unless the grab keeps the shield
        }
        const weaponItem = this.inventory?.getEquipped?.("rightHand");
        weaponItem?.setStowed?.(this, handsFree || reload?.hand === "leftHand"); // AIMOD: + charging
        // AIGEN: prompt: a sound for drawing and sheathing the weapon, the same as switching between one and two hands
        if (weaponItem && handsFree !== (this._handsFree ?? handsFree) && this.state !== STATES.DEAD) playSfx("gripSwitch");
        this._handsFree = handsFree;
        if (weaponItem?._attachedObject) weaponItem._attachedObject.visible = true;
        const flask = this.inventory?.getEquipped?.("consumable")?._attachedObject;
        if (flask) flask.visible = drinking;
        for (const item of [weaponItem, shieldItem]) if (item?.ranged) this._syncCrossbow(item, reload); // AIGEN
    }

    /** AIGEN
     * prompt: the string is pulled back and a bolt lies on the crossbow while it is loaded; the shot lets both go, the charge brings them back
     */
    _syncCrossbow(item, reload) {
        const model = item._attachedObject;
        if (!model) return;
        const charging = reload?.item === item;
        setStringDraw(model, charging ? getReloadDraw(reload.time) : Number(item.loaded));
        setBoltVisible(model, charging ? reload.time >= RELOAD_TIMES.bolt : item.loaded && this.inventory.getQuantity(item.ranged.ammoId) > 0);
    }

    /** AIGEN
     * prompt: wire cameraController to PlayerControls and register temporary hardcoded pose clips for combat/block/heal
     */
    setCameraController(cameraController) {
        this.controls.setCameraController(cameraController);
        return this;
    }

    attachModel(model, cc = null) {
        super.attachModel(model, cc);
        if (this.model) {
            this._initModelSystems();
        }
        return this;
    }

    _initModelSystems() {
        this.registerFallbackAnimations();
        if (!this.hurtboxRig) {
            this.hurtboxRig = new HurtboxRig(this, this.model);
            HurtboxRegistry.register(this.hurtboxRig);
        }
        if (!this.hurtAnimator) {
            this.hurtAnimator = new ProceduralHurtAnimator(this.model);
        }

        // Attach equipped weapon/shield meshes now that bones exist on the model
        for (const [slot, item] of Object.entries(this.inventory?.equipment ?? {})) { // AIMOD: + slot, the hand it is in
            if (item && !item._attachedObject && typeof item.onEquip === "function") {
                item.onEquip(this, slot);
            }
        }
        // AIGEN: prompt: two equipment slots per hand; the items on standby load now, not at the first switch
        for (const { slots } of Object.values(this.inventory?.hands ?? {})) {
            for (const item of slots) item?.preload();
        }
    }

    /** AIGEN
     * prompt: fill every bone a temporary clip is missing from the first frame of Idle
     */
    _fillFromIdle(clip) {
        const idle = this.model.actions.get("Idle")?.getClip();
        if (!idle) return;
        const posed = new Set(clip.tracks.map((t) => t.name));
        for (const track of idle.tracks) {
            if (posed.has(track.name)) continue;
            const firstFrame = Array.from(track.values.slice(0, track.getValueSize()));
            clip.tracks.push(new track.constructor(track.name, [0], firstFrame));
        }
    }

    /** AIGEN
     * prompt 1: fold WeaponBlock's waist turn into UpperTorso so a two-handed block on the move turns the whole upper body
     * prompt 2: do it for any two-handed guard clip, so a weapon's own block (GreatswordBlock) gets the same fix
     * prompt 3: only for PickUp now, whose bend is in the waist; guards no longer turn the torso
     */
    _addWaistTurnToGuard(guardName = "PickUp") {
        const m = this.model;
        const clipOf = (name) => m.actions.get(name)?.getClip();
        const guard = clipOf(guardName);
        const idle = clipOf("Idle");
        const masked = clipOf(`${guardName}_Upper`);
        const bones = ["HumanoidRootPart", "LowerTorso", "UpperTorso"];
        const trackOf = (clip, bone) => clip?.tracks.find((t) => t.name === `${bone}.quaternion`);
        const guardTracks = bones.map((bone) => trackOf(guard, bone));
        const idleTracks = bones.slice(0, 2).map((bone) => trackOf(idle, bone));
        if (!masked || [...guardTracks, ...idleTracks].some((t) => !t)) return;

        const idleHips = new THREE.Quaternion().fromArray(idleTracks[0].values)
            .multiply(new THREE.Quaternion().fromArray(idleTracks[1].values))
            .invert();
        const interpolants = guardTracks.map((t) => t.createInterpolant());
        const times = [...new Set(guardTracks.flatMap((t) => Array.from(t.times)))].sort((a, b) => a - b);
        const values = [];
        const q = new THREE.Quaternion();
        for (const time of times) {
            const upper = idleHips.clone();
            for (const interpolant of interpolants) upper.multiply(q.fromArray(interpolant.evaluate(time)));
            values.push(upper.x, upper.y, upper.z, upper.w);
        }

        // A new clip: the masked one shares its tracks with the full one
        const turned = new THREE.QuaternionKeyframeTrack(guardTracks[2].name, times, values);
        const tracks = masked.tracks.map((t) => (t.name === turned.name ? turned : t));
        m.mixer.uncacheClip(masked);
        m.addAnimation(new THREE.AnimationClip(masked.name, masked.duration, tracks));
    }

    registerFallbackAnimations() {
        const m = this.model;
        if (!m || !m.root) return;

        /** AIMOD
         * prompt 1: a guard or a carried weapon only holds the arms; the head and torso follow the movement clip
         * prompt 2: picking up and healing move everything from the torso up
         * _Arms clips play over a movement clip without arms (_NoArms), and _Upper clips (torso, head, arms) over its legs (_Lower), because two clips on one bone average.
         */
        const bothArms = [...R15_MASKS.LEFT_ARM, ...R15_MASKS.RIGHT_ARM];

        registerGetUpClips(m); // AIGEN
        registerShieldClips(m); // AIMOD: the masked shield-arm clips are shared with shield-carrying enemies

        // AIMOD: weapons with their own guard clip (GreatswordBlock) get the same masked version
        // AIMOD: + consuming an echo, whose body and head follow the walk
        for (const source of ["WeaponBlock", "GreatswordBlock", "SwordIdle_2H", "GreatswordIdle_2H", CONSUME.clip]) {
            if (m.hasAnimation(source) && !m.hasAnimation(`${source}_Arms`)) {
                m.createMaskedAnimation(source, `${source}_Arms`, bothArms, { exclude: false, includeDescendants: true });
            }
        }
        for (const source of ["Heal", "PickUp"]) {
            if (m.hasAnimation(source) && !m.hasAnimation(`${source}_Upper`)) {
                m.createMaskedAnimation(source, `${source}_Upper`, R15_MASKS.UPPER_BODY, { exclude: false, includeDescendants: true });
                if (source === "PickUp") this._addWaistTurnToGuard(source); // the bend is in the waist, which the mask drops
            }
        }
        for (const source of ["Walk", "Jog", "Sprint", "Idle"]) {
            if (m.hasAnimation(source) && !m.hasAnimation(`${source}_Lower`)) {
                m.createMaskedAnimation(source, `${source}_Lower`, R15_MASKS.UPPER_BODY, { exclude: true, includeDescendants: true });
            }
        }

        /** AIGEN
         * prompt: a one-handed greatsword holds only its sword arm still on the move
         */
        // AIMOD: the 2H idle too, for drinking two-handed
        for (const idleName of ["GreatswordIdle", "GreatswordIdle_2H"]) {
            if (m.hasAnimation(idleName) && !m.hasAnimation(`${idleName}_RightArm`)) {
                m.createMaskedAnimation(idleName, `${idleName}_RightArm`, R15_MASKS.RIGHT_ARM, {
                    exclude: false,
                    includeDescendants: true,
                });
            }
        }

        /** AIGEN
         * prompt: the right-arm carry averaged with the run's own arm swing; give it base clips that leave the right arm out
         * _NoRightArm is for moving with a right-arm carry, _NoArms for anything that holds both arms,
         * ShieldBlock_NoRightArm for a standing shield guard that keeps the weapon pose.
         */
        for (const source of ["Walk", "Jog", "Sprint", "Idle", "ShieldBlock"]) {
            if (m.hasAnimation(source) && !m.hasAnimation(`${source}_NoRightArm`)) {
                m.createMaskedAnimation(source, `${source}_NoRightArm`, R15_MASKS.RIGHT_ARM, { exclude: true, includeDescendants: true });
            }
        }
        for (const source of ["Walk", "Jog", "Sprint", "Idle"]) { // AIMOD: + Sprint, for two-handed weapons
            if (m.hasAnimation(source) && !m.hasAnimation(`${source}_NoArms`)) {
                m.createMaskedAnimation(source, `${source}_NoArms`, bothArms, { exclude: true, includeDescendants: true });
            }
        }

        // AIGEN: drinking with a greatsword leaves the sword arm to the right-arm carry layer
        if (m.hasAnimation("Heal_Upper") && !m.hasAnimation("Heal_Upper_NoRightArm")) {
            m.createMaskedAnimation("Heal_Upper", "Heal_Upper_NoRightArm", R15_MASKS.RIGHT_ARM, {
                exclude: true,
                includeDescendants: true,
            });
        }

        registerCrossbowClips(m); // AIGEN
        registerLadderClips(m); // AIGEN
        registerLandHardClip(m); // AIGEN

        const fallbacks = [];
        if (!m.hasAnimation("Block_Upper")) {
            fallbacks.push(makePoseClip("Block_Upper", {
                LeftUpperArm: [{ time: 0, rot: [-65, 35, 0] }],
                LeftLowerArm: [{ time: 0, rot: [-45, 0, 0] }],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("WeaponBlock_Arms")) {
            fallbacks.push(makePoseClip("WeaponBlock_Arms", {
                UpperTorso: [{ time: 0, rot: [-4, 18, 0] }],
                RightUpperArm: [{ time: 0, rot: [-62, -26, -10] }],
                RightLowerArm: [{ time: 0, rot: [-55, 0, 0] }],
                LeftUpperArm: [{ time: 0, rot: [-58, 34, 8] }],
                LeftLowerArm: [{ time: 0, rot: [-58, 0, 0] }],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Punch_Right")) {
            fallbacks.push(makePoseClip("Punch_Right", {
                UpperTorso: [
                    { time: 0, rot: [0, -14, 0] },
                    { time: 0.14, rot: [-8, 28, 0] },
                    { time: 0.42, rot: [0, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [-25, -10, 0] },
                    { time: 0.14, rot: [-88, -12, 0] },
                    { time: 0.42, rot: [0, 0, 0] },
                ],
                RightLowerArm: [
                    { time: 0, rot: [-65, 0, 0] },
                    { time: 0.14, rot: [-8, 0, 0] },
                    { time: 0.42, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Punch_Left")) {
            fallbacks.push(makePoseClip("Punch_Left", {
                UpperTorso: [
                    { time: 0, rot: [0, 14, 0] },
                    { time: 0.14, rot: [-8, -28, 0] },
                    { time: 0.42, rot: [0, 0, 0] },
                ],
                LeftUpperArm: [
                    { time: 0, rot: [-25, 10, 0] },
                    { time: 0.14, rot: [-88, 12, 0] },
                    { time: 0.42, rot: [0, 0, 0] },
                ],
                LeftLowerArm: [
                    { time: 0, rot: [-65, 0, 0] },
                    { time: 0.14, rot: [-8, 0, 0] },
                    { time: 0.42, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        // AIGEN: temporary punches only pose the torso and one arm, so hold the other bones in Idle
        for (const clip of fallbacks) {
            if (clip.name.startsWith("Punch_")) this._fillFromIdle(clip);
        }
        if (!m.hasAnimation("Riposte")) {
            fallbacks.push(makePoseClip("Riposte", {
                LowerTorso: [
                    { time: 0, pos: [0, 0, 0], rot: [0, 0, 0] },
                    { time: 0.22, pos: [0, -0.03, -0.04], rot: [4, 0, 0] },
                    { time: 0.32, pos: [0, -0.06, 0.14], rot: [-12, 0, 0] },
                    { time: 0.78, pos: [0, -0.08, 0.18], rot: [-14, 0, 0] },
                    { time: 0.94, pos: [0, 0, 0], rot: [4, 0, 0] },
                    { time: 1.35, pos: [0, 0, 0], rot: [0, 0, 0] },
                ],
                UpperTorso: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.22, rot: [4, -25, 0] },
                    { time: 0.32, rot: [-12, 24, 0] },
                    { time: 0.78, rot: [-14, 26, 0] },
                    { time: 0.94, rot: [8, -28, 0] },
                    { time: 1.35, rot: [0, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.22, rot: [15, -20, 10] },
                    { time: 0.32, rot: [-88, 6, 0] },
                    { time: 0.78, rot: [-92, 6, 0] },
                    { time: 0.94, rot: [-50, -30, 15] },
                    { time: 1.35, rot: [0, 0, 0] },
                ],
                RightLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.22, rot: [-75, 0, 0] },
                    { time: 0.32, rot: [-5, 0, 0] },
                    { time: 0.78, rot: [-5, 0, 0] },
                    { time: 0.94, rot: [-35, 0, 0] },
                    { time: 1.35, rot: [0, 0, 0] },
                ],
                LeftUpperLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.32, rot: [-35, 0, 0] },
                    { time: 0.78, rot: [-35, 0, 0] },
                    { time: 1.35, rot: [0, 0, 0] },
                ],
                LeftLowerLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.32, rot: [35, 0, 0] },
                    { time: 0.78, rot: [35, 0, 0] },
                    { time: 1.35, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Backstab")) {
            fallbacks.push(makePoseClip("Backstab", {
                LowerTorso: [
                    { time: 0, pos: [0, 0, 0], rot: [0, 0, 0] },
                    { time: 0.18, pos: [0, -0.02, 0.04], rot: [-4, 0, 0] },
                    { time: 0.28, pos: [0, -0.05, 0.12], rot: [-10, 0, 0] },
                    { time: 0.76, pos: [0, -0.06, 0.14], rot: [-12, 0, 0] },
                    { time: 0.90, pos: [0, 0, 0], rot: [2, 0, 0] },
                    { time: 1.30, pos: [0, 0, 0], rot: [0, 0, 0] },
                ],
                UpperTorso: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.18, rot: [-8, -16, 0] },
                    { time: 0.28, rot: [-14, 22, 0] },
                    { time: 0.76, rot: [-14, 26, 0] },
                    { time: 0.90, rot: [6, -24, 0] },
                    { time: 1.30, rot: [0, 0, 0] },
                ],
                LeftUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.18, rot: [-72, 18, 0] },
                    { time: 0.76, rot: [-72, 18, 0] },
                    { time: 0.90, rot: [-95, 6, 0] },
                    { time: 1.30, rot: [0, 0, 0] },
                ],
                LeftLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.18, rot: [-25, 0, 0] },
                    { time: 0.76, rot: [-25, 0, 0] },
                    { time: 0.90, rot: [-5, 0, 0] },
                    { time: 1.30, rot: [0, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.18, rot: [12, -18, 12] },
                    { time: 0.28, rot: [-88, 4, 0] },
                    { time: 0.76, rot: [-90, 8, 0] },
                    { time: 0.90, rot: [-42, -26, 12] },
                    { time: 1.30, rot: [0, 0, 0] },
                ],
                RightLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.18, rot: [-70, 0, 0] },
                    { time: 0.28, rot: [-5, 0, 0] },
                    { time: 0.76, rot: [-5, 0, 0] },
                    { time: 0.90, rot: [-30, 0, 0] },
                    { time: 1.30, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Heal_Upper")) {
            fallbacks.push(makePoseClip("Heal_Upper", {
                RightUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.25, rot: [-95, 20, -15] },
                    { time: 0.65, rot: [-105, 25, -15] },
                    { time: 0.9, rot: [0, 0, 0] },
                ],
                RightLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.25, rot: [-60, 0, 0] },
                    { time: 0.65, rot: [-65, 0, 0] },
                    { time: 0.9, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("SwordSeq1")) {
            fallbacks.push(makePoseClip("SwordSeq1", {
                UpperTorso: [
                    { time: 0, rot: [0, 20, 0] },
                    { time: 0.18, rot: [10, -35, 0] },
                    { time: 0.42, rot: [0, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [-40, -25, 20] },
                    { time: 0.18, rot: [-85, 35, -15] },
                    { time: 0.42, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("HeavyAttack")) {
            fallbacks.push(makePoseClip("HeavyAttack", {
                UpperTorso: [
                    { time: 0, rot: [-10, 30, 0] },
                    { time: 0.35, rot: [22, -40, 0] },
                    { time: 0.7, rot: [0, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [-120, -15, 10] },
                    { time: 0.35, rot: [-35, 35, -20] },
                    { time: 0.7, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Parry")) {
            fallbacks.push(makePoseClip("Parry", {
                UpperTorso: [
                    { time: 0, rot: [0, -10, 0] },
                    { time: 0.15, rot: [0, 30, 0] },
                    { time: 0.38, rot: [0, 0, 0] },
                ],
                LeftUpperArm: [
                    { time: 0, rot: [-55, 25, 0] },
                    { time: 0.15, rot: [-75, -35, -20] },
                    { time: 0.38, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("SprintPivot")) {
            fallbacks.push(makePoseClip("SprintPivot", {
                LowerTorso: [
                    { time: 0, pos: [0, 0, 0], rot: [-10, 0, 0] },
                    { time: 0.08, pos: [0, -0.09, 0], rot: [-20, 0, 0] },
                    { time: 0.14, pos: [0, -0.14, 0], rot: [-24, 0, 0] },
                    { time: 0.3, pos: [0, -0.14, 0], rot: [-24, 0, 0] },
                ],
                UpperTorso: [
                    { time: 0, rot: [-12, 0, 0] },
                    { time: 0.08, rot: [-25, 0, 0] },
                    { time: 0.14, rot: [-32, 0, 0] },
                    { time: 0.3, rot: [-32, 0, 0] },
                ],
                RightUpperLeg: [
                    { time: 0, rot: [-25, 0, 0] },
                    { time: 0.1, rot: [-55, 0, 0] },
                    { time: 0.22, rot: [-75, 0, 0] },
                    { time: 0.3, rot: [-75, 0, 0] },
                ],
                RightLowerLeg: [
                    { time: 0, rot: [25, 0, 0] },
                    { time: 0.1, rot: [55, 0, 0] },
                    { time: 0.22, rot: [75, 0, 0] },
                    { time: 0.3, rot: [75, 0, 0] },
                ],
                LeftUpperLeg: [
                    { time: 0, rot: [15, 0, 0] },
                    { time: 0.1, rot: [30, 0, 0] },
                    { time: 0.22, rot: [42, 0, 0] },
                    { time: 0.3, rot: [42, 0, 0] },
                ],
                LeftLowerLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.1, rot: [5, 0, 0] },
                    { time: 0.22, rot: [5, 0, 0] },
                    { time: 0.3, rot: [5, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Pray")) {
            fallbacks.push(makePoseClip("Pray", {
                LowerTorso: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [0, 0, 0] },
                    { time: 2.85, rot: [0, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                UpperTorso: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-6, 0, 0] },
                    { time: 2.85, rot: [-6, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                Head: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-28, 0, 0] },
                    { time: 2.85, rot: [-28, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                LeftUpperLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [0, 0, -2] },
                    { time: 2.85, rot: [0, 0, -2] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                RightUpperLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [0, 0, 2] },
                    { time: 2.85, rot: [0, 0, 2] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                LeftLowerLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                RightLowerLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                LeftUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-68, 42, 10] },
                    { time: 2.85, rot: [-68, 42, 10] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                LeftLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-62, 0, 0] },
                    { time: 2.85, rot: [-62, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                LeftHand: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [0, 0, 0] },
                    { time: 2.85, rot: [0, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-68, -42, -10] },
                    { time: 2.85, rot: [-68, -42, -10] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                RightLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-62, 0, 0] },
                    { time: 2.85, rot: [-62, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                RightHand: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [0, 0, 0] },
                    { time: 2.85, rot: [0, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Rest_Down")) {
            fallbacks.push(makePoseClip("Rest_Down", {
                LowerTorso: [
                    { time: 0, pos: [0, 0, 0], rot: [0, 0, 0] },
                    { time: 0.45, pos: [0, -0.33, 0], rot: [-6, 0, 0] },
                ],
                UpperTorso: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-10, 0, 0] },
                ],
                Head: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-18, 0, 0] },
                ],
                LeftUpperLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-82, 0, 0] },
                ],
                LeftLowerLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [88, 0, 0] },
                ],
                RightUpperLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [12, 0, 0] },
                ],
                RightLowerLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [95, 0, 0] },
                ],
                LeftUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-38, 12, 6] },
                ],
                LeftLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-40, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-32, -12, -6] },
                ],
                RightLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-45, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Rest_Loop")) {
            fallbacks.push(makePoseClip("Rest_Loop", {
                LowerTorso: [{ time: 0, pos: [0, -0.33, 0], rot: [-6, 0, 0] }],
                UpperTorso: [{ time: 0, rot: [-10, 0, 0] }],
                Head: [{ time: 0, rot: [-18, 0, 0] }],
                LeftUpperLeg: [{ time: 0, rot: [-82, 0, 0] }],
                LeftLowerLeg: [{ time: 0, rot: [88, 0, 0] }],
                RightUpperLeg: [{ time: 0, rot: [12, 0, 0] }],
                RightLowerLeg: [{ time: 0, rot: [95, 0, 0] }],
                LeftUpperArm: [{ time: 0, rot: [-38, 12, 6] }],
                LeftLowerArm: [{ time: 0, rot: [-40, 0, 0] }],
                RightUpperArm: [{ time: 0, rot: [-32, -12, -6] }],
                RightLowerArm: [{ time: 0, rot: [-45, 0, 0] }],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Rest_Up")) {
            fallbacks.push(makePoseClip("Rest_Up", {
                LowerTorso: [
                    { time: 0, pos: [0, -0.33, 0], rot: [-6, 0, 0] },
                    { time: 0.45, pos: [0, 0, 0], rot: [0, 0, 0] },
                ],
                UpperTorso: [
                    { time: 0, rot: [-10, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                Head: [
                    { time: 0, rot: [-18, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                LeftUpperLeg: [
                    { time: 0, rot: [-82, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                LeftLowerLeg: [
                    { time: 0, rot: [88, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                RightUpperLeg: [
                    { time: 0, rot: [12, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                RightLowerLeg: [
                    { time: 0, rot: [95, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                LeftUpperArm: [
                    { time: 0, rot: [-38, 12, 6] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                LeftLowerArm: [
                    { time: 0, rot: [-40, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [-32, -12, -6] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                RightLowerArm: [
                    { time: 0, rot: [-45, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }

        if (fallbacks.length > 0) {
            m.addAnimations(fallbacks);
        }
    }

    // USER
    canRoll() {
        return [STATES.IDLE, STATES.WALK, STATES.JOG, STATES.SPRINT].includes(this.state) && [ACT_STATES.IDLE, ACT_STATES.BLOCK, ACT_STATES.RELOADING].includes(this.actState); // AIMOD: + RELOADING, a roll breaks off the charge
    }

    /** AIGEN: require non-exhausted stamina and either a left-hand shield (1H) or right-hand weapon (2H) to block */
    canBlock() {
        if (!super.canBlock() || this.staminaExhausted || this.stamina <= 0) {
            return false;
        }
        if (this.isTwoHanding) {
            const weapon = this.inventory?.getEquipped?.("rightHand"); // AIMOD: a crossbow can't block, in either hand
            return Boolean(weapon) && !weapon.ranged;
        }
        const shield = this.inventory?.getEquipped?.("leftHand");
        return Boolean(shield) && !shield.ranged;
    }

    /** AIGEN
     * prompt 1: single shared death routine so both takeDamage death paths and kill() behave identically
     * prompt 2: play baked Death clip once on player death
     * prompt 3: a player killed by a grab stays in the lying pose instead of jumping into the Death clip
     */
    _enterDeath(attacker = null, { keepPose = false } = {}) {
        this.grab = null;
        if (this.controls) this.controls.drink = null; // AIGEN: a drink in progress is lost
        this.controls?.endFogTraverse?.(); // AIGEN: and a fog traverse stops
        this.controls?.endMechanism?.(); // AIGEN: and a lever pull
        this.controls?.endClimb(); // AIGEN: and he lets go of a ladder
        this.controls?.inputBuffer?.clear(); // AIGEN: and so are queued presses
        this.setActState(ACT_STATES.IDLE); // must run before DEAD, which locks both states
        this.setState(STATES.DEAD);
        playPlayerDeath(); // AIGEN: death cry, body drop and dissolve
        this.controls?.combat?.cancelAttack();
        if (this.hurtboxRig) this.hurtboxRig.enabled = false;
        this.model?.stopAllOverlays(0.08);
        if (!keepPose && this.model?.hasAnimation("Death")) {
            this.model.playOnce("Death", 0.1);
        }

        /** AIGEN
         * prompt: apply the enemies' death effect to the player: dissolve once Orin is down, dust blowing away from the killer
         * MainLoop ticks it with updateDeath(dt) during the YOU DIED phase; respawn() removes it.
         */
        this._deathDissolve?.destroy();
        const facing = this.controls?.facingYaw ?? 0;
        const wind = new THREE.Vector3(-Math.sin(facing), 0, -Math.cos(facing));
        if (attacker?.model && this.model) {
            const a = attacker.model.getPosition();
            const p = this.model.getPosition();
            const away = new THREE.Vector3(p.x - a.x, 0, p.z - a.z);
            if (away.lengthSq() > 1e-6) wind.copy(away.normalize());
        }
        this._deathDissolve = new DeathDissolve(this, { scene: game.Scene?.currentScene, wind, start: 1.3, duration: 2.8, linger: 1.2 });
    }

    // AIGEN: advance the death dissolve while dead
    updateDeath(dt) {
        if (this._deathDissolve?.update(dt)) this._deathDissolve = null;
    }

    /** AIGEN
     * prompt: add kill() so falling out of the world ignores i-frames and guarding
     * Unconditional death that ignores i-frames and guarding (falling out of the world, scripted deaths).
     */
    kill() {
        if (this.state === STATES.DEAD) return;
        this.controls?.endFogTraverse?.(); // AIGEN: a scripted death ends a fog traverse
        this.controls?.endMechanism?.(); // AIGEN: and a lever pull
        this.controls?.endClimb(); // AIGEN
        this.health = 0;
        this._enterDeath();
    }

    /** AIGEN
     * prompt: a fall costs a share of max health; rolling, blocking, parrying and Vitality don't reduce it
     * Not through takeDamage(), which ignores hits during a roll, so rolling off a cliff would be free.
     */
    takeFallDamage(share) {
        if (share <= 0 || [STATES.DEAD, PLAYER_STATES.GRABBED].includes(this.state) || game.Scene?.currentScene?.cutscenes?.active) return;
        this._loseHealth(Math.ceil(this.stats.maxHealth * share), null, { moveId: "fall" });
        if (this.health <= 0) this._enterDeath();
        else playPlayerHurt(true);
    }

    /** AIGEN
     * prompt: an enemy's grab locks the player in a victim clip, hurts them at set times, leaves them on the ground and lets them get up; nothing else can hurt them until they stand
     * GRABBED lasts as long as the victim clip, then GET_UP, then IDLE. PlayerControls.update() ticks both with updateGrab().
     */
    canBeGrabbed() {
        return !this.invulnerable && ![STATES.DEAD, PLAYER_STATES.GRABBED, STATES.GET_UP, STATES.CLIMB].includes(this.state); // AIMOD: + CLIMB
    }

    beginGrabbed({ clip = null, duration = null, yaw = null, attacker = null, keepShield = false } = {}) { // AIMOD: + keepShield, a grab can leave the shield on the arm
        if (!this.canBeGrabbed() || !this.model) return false;
        this._lockIntoClip({ clip, duration, yaw, attacker, keepShield });
        return true;
    }

    /** AIMOD
     * prompt: a knockdown takes over the player the same way as a grab, so both share this
     */
    _lockIntoClip({ clip = null, duration = null, yaw = null, attacker = null, keepShield = false, fade = 0.08 } = {}) {
        const m = this.model;
        this.controls?.beginGrabbed(yaw);
        this.setActState(ACT_STATES.IDLE);
        this.setState(PLAYER_STATES.GRABBED);
        this.invulnerable = true;
        m.stopAllOverlays(0.08);

        const name = clip && m.hasAnimation(clip) ? clip : "CriticalVictim";
        const hasClip = m.hasAnimation(name);
        if (hasClip) {
            m.playOnce(name, fade);
            m.currentAction.timeScale = 1; // playOnce() keeps the last timeScale
        }
        const length = hasClip ? m.actions.get(name)?.getClip?.()?.duration : null;
        this.grab = { time: 0, duration: duration ?? length ?? 2, attacker, keepShield }; // AIMOD
        this.syncHandProps();
    }

    /** AIGEN
     * prompt: moves marked in the moveset data knock the player down: thrown backwards by a thrust, or upwards by a launch. They get up like after a grab, and nothing can hurt them until they stand
     * The player turns to face where the hit came from, because both clips fall backwards.
     * @param {string} kind a name from KNOCKDOWNS
     * @param {THREE.Vector3 | null} pushDir unit vector away from the attacker; null: backwards
     * @returns {boolean} false when the kind or its clip is missing, so the caller can stagger the player instead
     */
    beginKnockdown(kind, pushDir = null, attacker = null) {
        const fall = KNOCKDOWNS[kind];
        if (!fall || !this.controls || !this.model?.hasAnimation(fall.clip)) return false;
        const facing = this.controls.facingYaw;
        const x = pushDir?.x ?? -Math.sin(facing);
        const z = pushDir?.z ?? -Math.cos(facing);
        this._lockIntoClip({ clip: fall.clip, duration: fall.getUp, yaw: Math.atan2(-x, -z), keepShield: true, fade: 0.04 }); // the hit is over in two frames
        this.grab.fling = { x, z, distance: fall.distance, time: fall.stop, full: fall.slam / fall.stop, elapsed: 0, body: attacker?.model ?? null };
        this.grab.impacts = [...fall.impacts];
        return true;
    }

    /** Only the enemy holding the player can hurt them. HP may reach 0 here, but death waits for the end of the clip. */
    takeGrabHit(amount, attacker, hitInfo = {}) {
        if (this.state !== PLAYER_STATES.GRABBED || this.grab?.attacker !== attacker) return 0;
        amount = this._absorb(amount); // AIGEN
        this._loseHealth(amount, attacker, { moveId: "grab" }); // AIMOD: reports the damage
        if (this.health > 0) playPlayerHurt((hitInfo.severity ?? 1) > 1.3); // AIGEN: prompt: grabs hurt too, the last hit most
        shakeCamera(0.4); // AIGEN
        this.hurtAnimator?.triggerHit({
            region: hitInfo.region ?? "upperTorso",
            hitDirection: hitInfo.hitDirection ?? null,
            severity: hitInfo.severity ?? 1.0,
        });
        return amount;
    }

    updateGrab(dt) {
        const grab = this.grab;
        if (!grab) {
            this._endGetUp(); // never stay locked without a timer
            return;
        }
        grab.time += dt;
        if (grab.fling) this._updateFling(grab, dt); // AIGEN
        // AIGEN: the slam and the bounces of a knockdown
        while (grab.impacts?.length && grab.time >= grab.impacts[0].time) {
            const { volume, shake } = grab.impacts.shift();
            playSfx("bodyDrop", { volume });
            playSfx("armorRattle", { volume: volume * 2 });
            shakeCamera(shake, { duration: 0.35 });
        }
        /** AIGEN
         * prompt 1: a thrown player breaks the ground where they land
         * prompt 2: no debris when Orin lands, only the sound of the fall
         * The first moments don't count, because the feet have only just left the floor.
         */
        if (grab.landing) {
            grab.landing.time += dt;
            if (grab.landing.time > 0.2 && this.cc?.grounded) {
                playSfx("bodyDrop");
                playSfx("armorRattle", { volume: 2 });
                shakeCamera(0.35, { duration: 0.35 });
                grab.landing = null;
            }
        }
        if (grab.time < grab.duration) return;
        if (this.state === PLAYER_STATES.GRABBED) this.endGrab(grab.attacker);
        else this._endGetUp();
    }

    /** AIGEN
     * prompt: the last hit of a grab can throw the player quite a distance away from the enemy
     * Fast at first and slowing down; a wall or an edge stops it. The victim clip keeps playing.
     */
    throwFromGrab(attacker, yaw, { distance = 6, time = 0.6, lift = 4 } = {}) {
        if (this.state !== PLAYER_STATES.GRABBED || this.grab?.attacker !== attacker) return;
        this.grab.fling = { x: Math.sin(yaw), z: Math.cos(yaw), distance, time, elapsed: 0, body: attacker.model };
        this.grab.duration = Math.max(this.grab.duration, this.grab.time + time); // never stands up while still flying
        this.grab.landing = { time: 0 }; // AIGEN: heard as he comes down
        playSfx("grabThrow"); // AIGEN
        if (this.controls) this.controls.verticalVelocity = lift;
    }

    _updateFling(grab, dt) {
        const fling = grab.fling;
        // AIMOD: a knockdown keeps its full speed for the first part (full, 0 to 1) and only then slows down
        const full = fling.full ?? 0;
        const covered = (t) => (fling.distance * (t - Math.max(0, t - full) ** 2 / (2 * (1 - full)))) / ((1 + full) / 2);
        const from = covered(fling.elapsed / fling.time);
        fling.elapsed = Math.min(fling.time, fling.elapsed + dt);
        const step = covered(fling.elapsed / fling.time) - from;
        slideCharacter(this, fling.x * step, fling.z * step, fling.body);
        if (fling.elapsed >= fling.time) grab.fling = null;
    }

    /** The clip is over, or the enemy died or was reset: die if the grab took the last HP, else get up. */
    endGrab(attacker = null) {
        if (this.state !== PLAYER_STATES.GRABBED || (attacker && this.grab?.attacker !== attacker)) return;
        if (this.health <= 0) {
            this._enterDeath(this.grab?.attacker ?? null, { keepPose: true });
            return;
        }
        const m = this.model;
        this.setState(STATES.GET_UP);
        const hasClip = m.hasAnimation("GetUp_Back");
        if (hasClip) {
            m.playOnce("GetUp_Back", 0.12);
            m.currentAction.timeScale = 1;
            m.currentAction.time = GET_UP_START;
        }
        const length = hasClip ? m.actions.get("GetUp_Back").getClip().duration - GET_UP_START : 0;
        this.grab = { time: 0, duration: length, attacker: null };
        if (hasClip) playGetUp(GET_UP_START); // AIGEN
        this.syncHandProps();
    }

    _endGetUp() {
        this.grab = null;
        this.invulnerable = false;
        this.controls?.endGetUp();
        this.setState(STATES.IDLE);
    }

    /** AIGEN
     * prompt: the player has no posture break: hits only wear down poise and return "stagger" or "none", never "stunned"
     */
    applyPoiseAndPostureDamage(poiseDamage = 0) {
        if (poiseDamage <= 0 || this.state === STATES.DEAD) return "none";

        this.poise = Math.max(0, this.poise - poiseDamage);
        this.poiseRegenDelay = this.stats.poiseRegenDelay ?? 2.5;
        if (this.poise <= 0) {
            this.poise = this.stats.maxPoise ?? 30;
            return "stagger";
        }
        return "none";
    }

    /** AIGEN
     * prompt: the player's poise comes back after its delay, and nothing else regenerates since the player has no posture
     */
    updatePostureAndPoise(dt) {
        if (this.state === STATES.DEAD || this.state === STATES.STUNNED) return;
        const maxPoise = this.stats.maxPoise ?? 30;
        if (this.poise >= maxPoise) return;
        if (this.poiseRegenDelay > 0) this.poiseRegenDelay -= dt;
        else this.poise = maxPoise;
    }

    /** AIGEN
     * prompt: block and parry sparks come from the shield, or from the hands of a two-handed guard
     */
    _guardPoint() {
        const hand = this.model?.root?.getObjectByName?.(this.isTwoHanding ? "RightHand" : "LeftHand");
        return hand ? hand.getWorldPosition(new THREE.Vector3()) : this.model.getPosition().clone().add(new THREE.Vector3(0, 1.1, 0));
    }

    /** AIGEN: player takeDamage with i-frames, frontal parry, shield block + guard break, procedural hurt recoil & poise */
    takeDamage(amount, attacker = null, hitInfo = {}) {
        if (this.invulnerable || this.state === STATES.DEAD || this.controls?.dodgedWithin(hitInfo.dodgeGrace)) { // AIMOD: + dodgeGrace, a hit that is easier to roll through
            return 0;
        }

        if (this.controls?.climb) return this._takeHitOnLadder(amount, attacker, hitInfo); // AIGEN

        // Frontal arc check (~150 deg front hemisphere) for parry & shield block
        let isFrontal = true;
        if (attacker?.model && this.model) {
            const yaw = this.controls?.facingYaw ?? this.model.root?.rotation?.y ?? 0;
            const fwdX = Math.sin(yaw);
            const fwdZ = Math.cos(yaw);
            const pPos = this.model.getPosition();
            const aPos = attacker.model.getPosition();
            const dx = aPos.x - pPos.x;
            const dz = aPos.z - pPos.z;
            const len = Math.hypot(dx, dz);
            if (len > 0.001) {
                isFrontal = (fwdX * (dx / len) + fwdZ * (dz / len)) >= 0.25;
            }
        }

        // 1. Active Shield Parry (respects enemy behavior.canBeParried and move.parryable)
        const moveParryable = attacker?.ai?.isCurrentMoveParryable?.() ?? true;
        if (isFrontal && moveParryable && this.controls?.combat?.isParryActive?.()) {
            attacker?.onParried?.(this);
            playSfx("parry"); // AIGEN
            // AIGEN: prompt: a parry looks clearly different from a block
            parryRing(game.Scene?.currentScene, this._guardPoint(), bloodDirection(null, this.model.getPosition(), attacker?.model?.getPosition?.()));
            shakeCamera(0.25, { duration: 0.25 }); // AIGEN
            this.hurtAnimator?.triggerHit({
                region: "leftArm",
                hitDirection: hitInfo.hitDirection ?? null,
                severity: 0.75,
            });
            game.hitstopTimer = 0.08;
            return 0;
        }

        // Compute horizontal push-away knockback direction (away from attacker)
        const getPushDir = () => {
            if (attacker?.model && this.model) {
                const pPos = this.model.getPosition();
                const aPos = attacker.model.getPosition();
                const push = new THREE.Vector3(pPos.x - aPos.x, 0, pPos.z - aPos.z);
                if (push.lengthSq() > 1e-6) return push.normalize();
            }
            if (hitInfo.hitDirection) {
                const push = new THREE.Vector3(hitInfo.hitDirection.x, 0, hitInfo.hitDirection.z);
                if (push.lengthSq() > 1e-6) return push.normalize();
            }
            return null;
        };

        // 2. Shield Block (100% negation) or Two-Hand Weapon Guard (50% negation) & Guard Break
        if (isFrontal && this.actState === ACT_STATES.BLOCK) {
            const guardItem = this.isTwoHanding
                ? this.inventory?.getEquipped?.("rightHand")
                : this.inventory?.getEquipped?.("leftHand");
            if (guardItem) {
                const reduction = this.isTwoHanding ? 0.50 : (guardItem.getDamageReduction?.() ?? 1.0);
                const stability = guardItem.getStability?.() ?? guardItem.stability ?? 20;
                const incomingStam = (hitInfo.poiseDamage ?? amount * 0.8) * 1.15;
                const stamCost = Math.max(5, Math.round(incomingStam * (1 - Math.min(85, stability) / 100)));

                // Immediately face the attacker when absorbing a hit with guard raised
                if (attacker?.model && this.model) {
                    const pPos = this.model.getPosition();
                    const aPos = attacker.model.getPosition();
                    const faceYaw = Math.atan2(aPos.x - pPos.x, aPos.z - pPos.z);
                    if (this.controls) {
                        this.controls.facingYaw = faceYaw;
                        this.controls._idleBodyAligning = false;
                    }
                    this.model.setRotation(0, faceYaw, 0);
                }

                const guardBroken = this.stamina <= stamCost;
                this.consumeStamina(stamCost, guardBroken ? 1.2 : (this.controls?.config?.stamina?.blockRegenDelay ?? 0.5)); // AIMOD: stamina comes back 0.5 s after a block (was 0.85), set in config.json
                playSfx(guardBroken ? "guardBreak" : "block"); // AIGEN: shield or weapon guard takes the hit
                // AIGEN: prompt: sparks where a block takes the hit
                blockSparks(game.Scene?.currentScene, this._guardPoint(), bloodDirection(null, this.model.getPosition(), attacker?.model?.getPosition?.()), guardBroken ? 2.5 : hitsWithHeavyBlade(attacker) ? 1.7 : 1);
                shakeCamera(guardBroken ? 0.6 : hitsWithHeavyBlade(attacker) ? 0.35 : 0.15, { duration: guardBroken ? 0.5 : 0.3 }); // AIGEN

                // Clean block uses full guard negation (0 HP chip for 100% shields); guard break bleeds partial damage
                const effectiveReduction = guardBroken ? reduction * 0.5 : reduction;
                const chipDamage = this._absorb(Math.round(amount * (1 - effectiveReduction))); // AIMOD: Vitality absorbs part of what gets through
                this._loseHealth(chipDamage, attacker, { blocked: true }); // AIMOD: reports the damage

                this.hurtAnimator?.triggerHit({
                    region: this.isTwoHanding ? "rightArm" : "leftArm",
                    hitDirection: hitInfo.hitDirection ?? null,
                    severity: guardBroken ? 1.1 : 0.5,
                });
                const pushDir = getPushDir();
                if (pushDir && this.controls) {
                    const baseKb = 12.5 * (hitInfo.severity ?? 1.0);
                    const kbMag = guardBroken
                        ? baseKb * 0.9
                        : baseKb * Math.max(0.28, 1 - stability / 90);
                    this.controls.applyKnockback(pushDir.multiplyScalar(kbMag));
                }
                game.hitstopTimer = guardBroken ? 0.06 : 0.035;

                if (this.health <= 0) {
                    this._enterDeath(attacker); // AIMOD: use shared death path; the dust blows away from the killer
                    return chipDamage;
                }

                if (guardBroken) playPlayerHurt(true); // AIGEN: prompt: a loud hurt sound also fits a broken guard

                // Guard break when stamina is exhausted; otherwise brief block-stun movement lock
                if (guardBroken || this.stamina <= 0 || this.staminaExhausted) {
                    this.setActState(ACT_STATES.IDLE);
                    this.controls?.triggerStunned(2.0); // AIMOD: align guard-break stun duration with 2.0s GuardBreak clip
                } else {
                    this.controls?.triggerBlockStun(0.5);
                }
                return chipDamage;
            }
        }

        // 3. Direct Unblocked Hit
        amount = this._absorb(amount); // AIGEN: only here, because blocking takes stamina for the full hit
        this._loseHealth(amount, attacker); // AIMOD: reports the damage
        playWeaponHit("hit", attacker); // AIMOD: lower for a greatsword
        shakeCamera(hitsWithHeavyBlade(attacker) ? 0.55 : 0.28, { duration: 0.35 }); // AIGEN: prompt: shake the camera where it fits: hits taken

        this._bleed(attacker, hitInfo); // AIGEN

        // AIGEN: a hit that knocks down moves the whole body, so the small recoil on top of it is left out
        if (this.health > 0 && hitInfo.knockdown && this.beginKnockdown(hitInfo.knockdown, getPushDir(), attacker)) {
            playPlayerHurt(true); // AIMOD: thrown off his feet
            return amount;
        }

        this.hurtAnimator?.triggerHit({
            region: hitInfo.region ?? "upperTorso",
            hitDirection: hitInfo.hitDirection ?? null,
            severity: hitInfo.severity ?? 1.0,
        });

        if (this.health <= 0) {
            this._enterDeath(attacker); // AIMOD: use shared death path; the dust blows away from the killer
            return amount;
        }
        playPlayerHurt(amount >= this.stats.maxHealth * STRONG_HIT); // AIMOD: a grunt, only for a hit the player survives; louder when it takes a lot

        // Hyper-armor poise only resists stagger while attacking; otherwise any direct hit staggers.
        // Only apply knockback when the hit actually staggers or stuns the player.
        const hasHyperArmor = this.state === STATES.ATTACK;
        const outcome = this.applyPoiseAndPostureDamage(hitInfo.poiseDamage ?? 0);
        const didStaggerOrStun = outcome === "stagger" || !hasHyperArmor; // AIMOD: no posture break, so no "stunned" outcome
        if (didStaggerOrStun) {
            const pushDir = getPushDir();
            if (pushDir && this.controls) {
                this.controls.applyKnockback(pushDir.multiplyScalar(12.5 * (hitInfo.severity ?? 1.0)));
            }
        }
        if (outcome === "stagger" || !hasHyperArmor) {
            this.controls?.triggerStagger(0.45);
        }

        return amount;
    }

    // AIGEN: an unblocked hit draws blood, at the blade's hit point or the chest
    _bleed(attacker, hitInfo) {
        const scene = game.Scene?.currentScene;
        const chest = this.model?.root?.getObjectByName?.("UpperTorso");
        const point = hitInfo.hitPoint?.clone?.() ?? (chest ? chest.getWorldPosition(new THREE.Vector3()) : null);
        if (scene && point) bloodSpurt(scene, point, bloodDirection(hitInfo.hitDirection, this.model.getPosition(), attacker?.model?.getPosition?.()));
    }

    /** AIGEN
     * prompt: a hit on a ladder costs health and stamina, but no stagger, knockback, knockdown or block; without either he loses his grip
     * PlayerControls._updateClimb() makes him fall in its next tick.
     */
    _takeHitOnLadder(amount, attacker, hitInfo) {
        if (this.health <= 0) return 0; // dead already, and still getting on or off
        amount = this._absorb(amount);
        this._loseHealth(amount, attacker, { moveId: hitInfo.moveId ?? attacker?.ai?.currentMove?.id ?? null }); // AIMOD: pass ladder_punch / ladder_kick moveId to fight report
        playWeaponHit("hit", attacker);
        shakeCamera(hitsWithHeavyBlade(attacker) ? 0.55 : 0.28, { duration: 0.35 });
        this._bleed(attacker, hitInfo);
        this.hurtAnimator?.triggerHit({
            region: hitInfo.region ?? "upperTorso",
            hitDirection: hitInfo.hitDirection ?? null,
            severity: (hitInfo.severity ?? 1) * 0.7, // his hands should stay near the rungs
        });
        const climb = this.controls.climb;
        if (this.actState === ACT_STATES.HEALING) this.setActState(ACT_STATES.IDLE); // AIGEN: a hit stops the drink, as on the ground
        if (climb.shake()) {
            this.consumeStamina(this.stats.maxStamina * (hitInfo.ladderStamina ?? OTHER_HIT_TAKES));
            if (this.stamina <= 0) climb.slipPending = true; // AIMOD: only a hit at/to 0 stamina knocks him off
        }
        if (this.health > 0) playPlayerHurt(amount >= this.stats.maxHealth * STRONG_HIT);
        return amount;
    }

    /** AIGEN
     * prompt: after falling off a ladder he lands on his back, bounces and gets up like after a knockdown, or stays lying if he is dead
     * endGrab() does either, as at the end of every knockdown.
     */
    landFromLadder(height) {
        this.controls.endClimb();
        const { clip, getUp, impacts } = KNOCKDOWNS.launch;
        this._lockIntoClip({ clip, duration: getUp, yaw: this.controls.facingYaw, keepShield: true, fade: 0.05 });
        if (this.model.hasAnimation(clip)) this.model.currentAction.time = LADDER_LANDING;
        this.grab.time = LADDER_LANDING;
        this.grab.impacts = impacts.filter(({ time }) => time >= LADDER_LANDING);
        this.grab.stowed = true; // sword and shield stay on his back until he gets up
        this.syncHandProps();
        // Not takeFallDamage(): it does nothing while he is locked, and would play Death over this
        const share = fallDamageShare(height);
        if (share <= 0 || this.health <= 0) return;
        this._loseHealth(Math.ceil(this.stats.maxHealth * share), null, { moveId: "fall" });
        if (this.health > 0) playPlayerHurt(true);
    }


    /** AIGEN
     * prompt: Vitality absorbs a share of the damage of every hit; a hit that hurts still costs at least 1 HP
     */
    _absorb(damage) {
        return damage > 0 ? Math.max(1, Math.round(damage * (1 - this.stats.damageAbsorption))) : damage;
    }

    /** AIGEN
     * prompt: tell listeners such as the fight report about every hit: how much health it cost, from whom, with which move, and whether it was blocked
     * amount is the health really lost, so a killing blow only counts what was left. A clean block can cost 0.
     */
    _loseHealth(amount, attacker, { blocked = false, moveId = attacker?.ai?.currentMove?.id ?? null } = {}) {
        const lost = Math.min(amount, this.health);
        this.health = Math.max(0, this.health - amount);
        game?.Event?.fire("player:damaged", { amount: lost, attacker, moveId, blocked });
    }

    /** AIGEN: respawn player at Memory Echo / checkpoint with full vitals & refilled flasks */
    respawn(spawnPos = this.respawnPoint ?? Vector3(0, 0.2, 2.5)) {
        this.health = this.stats.maxHealth;
        if (this.controls) this.controls.drink = null; // AIGEN: no drink carries over a respawn
        this.controls?.endFogTraverse?.(); // AIGEN: nor a fog traverse
        this.controls?.endMechanism?.(); // AIGEN: nor a lever pull
        this.controls?.endClimb(); // AIGEN: nor a climb
        this._deathDissolve?.destroy(); // AIGEN: whole and visible again after a dissolve death
        this._deathDissolve = null;
        DeathDissolve.reset(this);
        this.controls?.inputBuffer?.clear(); // AIGEN
        this.stamina = this.stats.maxStamina;
        this.staminaExhausted = false;
        this.staminaRegenDelay = 0;
        this.poise = this.stats.maxPoise ?? 30;
        this.invulnerable = false;
        this.grab = null; // AIGEN
        this.state = STATES.IDLE;
        this.actState = ACT_STATES.IDLE;
        if (this.controls) {
            this.controls.combat?.cancelAttack();
            this.controls.knockback.set(0, 0, 0);
            this.controls.rollTrail.set(0, 0, 0);
            this.controls.verticalVelocity = 0;
            this.controls.staggerTimer = 0;
            this.controls.leanPitch = 0;
            this.controls.leanRoll = 0;
            this.controls.cameraController?.setLockTarget?.(null);
        }
        this.inventory?.refillBonfireItems?.();
        if (this.hurtboxRig) this.hurtboxRig.enabled = true;
        this.model?.setPosition(spawnPos.x, spawnPos.y, spawnPos.z);
        this.model?.play("Idle", 0.1);
    }

    updateStamina(dt, regenRate = 25) {
        if (NON_SR_STATES.includes(this.state) || NON_SR_STATES.includes(this.actState)) {
            return;
        }

        if (this.staminaRegenDelay > 0) {
            this.staminaRegenDelay -= dt;
            return;
        }

        const rate = (this.actState == ACT_STATES.BLOCK) ? regenRate / 2 : regenRate;
        this.stamina = Math.min(this.stats.maxStamina, this.stamina + rate * dt);

        if (this.stamina/this.stats.maxStamina >= 0.8) {
            this.staminaExhausted = false;
        }
    }

    /** AIGEN
     * prompt: add static Player.spawn helper to instantiate Orin, scale to height, attach capsule + CharacterController, and add to scene
     */
    static async spawn(scene, spawnPos = Vector3(0, 0.2, 0), config = playerConfig) {
        const { url, height = 1.8, colliderRadius = 0.4, groundOffset = 0 } = config.model;
        const root = await game.Assets.instantiate(url);

        root.updateMatrixWorld(true);
        const box = new THREE.Box3();
        root.traverse((child) => {
            if (child.isSkinnedMesh) {
                child.geometry.computeBoundingBox();
                box.union(child.geometry.boundingBox.clone().applyMatrix4(child.matrixWorld));
            }
        });
        if (box.isEmpty()) box.setFromObject(root);
        const rawHeight = box.getSize(new THREE.Vector3()).y || 1;
        root.scale.setScalar(height / rawHeight);
        applyGroundOffset(root, groundOffset);

        setSkinnedBounds(root, height); // AIGEN: prompt: a hand went missing in the middle of an animation
        const model = new ModelObject(root);
        model.tags.push("player_body"); // AIGEN: enemies falling off a ladder above him look for the floor below him; not "player", which some NPCs' blacklists already use
        model.setColliderShape("capsule", {
            halfHeight: Math.max(height / 2 - colliderRadius, 0.05),
            radius: colliderRadius,
            offset: { x: 0, y: height / 2, z: 0 },
        });
        model.setAnimations(await game.Assets.getAnimations(url));

        const cc = new CharacterController("PlayerCC")
            .setOffset(0.02)
            .setMaxSlopeClimbAngle(MAX_SLOPE_CLIMB_ANGLE) // AIGEN: steeper Forest ground is climbable
            .setMinSlopeSlideAngle(MIN_SLOPE_SLIDE_ANGLE)
            .setAutoStep(0.4, 0.25, true)
            .setSnapToGround(0.35)
            .setApplyImpulsesToDynamicBodies(true);

        model.addChild(cc);
        model.setPosition(spawnPos.x, spawnPos.y, spawnPos.z);
        scene.addObject(model);
        model.play("Idle");

        // AIMOD: prompt: free the kept models of items that aren't in his hands when the scene is left; hanging in it, they go with it (SceneCleanup.js)
        const player = new Player("Orin", default_config, model, cc);
        scene.onExit?.push(() => player.inventory.leaveModelsIn(scene.root));
        return player;
    }
}
