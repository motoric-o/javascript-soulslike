import default_config from "../config/character/default_config.json";
import { getDamageAbsorption } from "../data/progression.js"; // AIGEN

export const STATES = Object.freeze({
    IDLE: "idle",
    JOG: "jog",
    WALK: "walk",
    SPRINT: "sprint",
    STAGGER: "stagger",
    STUNNED: "stunned",
    GET_UP: "get_up", // AIGEN: an enemy rising after a critical hit
    BREAK: "break",
    DEAD: "dead",
    ROLL: "roll",
    BACKSTEP: "backstep",
    ATTACK: "attack",
    PARRY: "parry",
    CLIMB: "climb",
    DESCEND: "descend",
    FALL: "fall",
    LAND: "land",
});

export const ACT_STATES = Object.freeze({
    IDLE: "idle",
    HEALING: "healing",
    BLOCK: "block",
    PICKING_UP: "picking_up", // AIGEN: taking an item off the ground, walking at most
    CONSUMING: "consuming", // AIGEN: consuming an echo, as slow as healing
    RELOADING: "reloading", // AIGEN: charging a crossbow, as slow as healing
});

export const NON_SR_STATES = [
    STATES.SPRINT,
    STATES.STAGGER,
    STATES.STUNNED,
    STATES.GET_UP,
    STATES.DEAD,
    STATES.ROLL,
    STATES.BACKSTEP,

    STATES.ATTACK,
    STATES.PARRY,
]

export default class Character {
    constructor(name, stats = default_config, model = null, cc = null) {
        this.name = name;
        const levels = { ...default_config.levels, ...stats?.levels };
        const calc = this.getCalculatedStats(levels);
        this.stats = {
            ...default_config,
            ...calc,
            ...stats,
            levels,
            maxHealth: stats?.maxHealth ?? calc.maxHealth,
            maxStamina: stats?.maxStamina ?? calc.maxStamina,
        };

        this.health = this.stats.maxHealth;
        this.stamina = this.stats.maxStamina;
        this.poise = this.stats.maxPoise ?? 30;

        this.state = STATES.IDLE;
        this.actState = ACT_STATES.IDLE;

        this.staminaRegenDelay = 0;
        this.poiseRegenDelay = 0;
        this.staminaExhausted = false;
        this.invulnerable = false;

        this.model = model;
        this.cc = cc;
    }

    getCalculatedStats(levels) {
        return {
            "maxHealth": 100 + (levels.vigor - 10) * 15,
            "maxStamina": 100 + (levels.endurance - 10) * 10, // AIMOD: was vitality
            "damageAbsorption": getDamageAbsorption(levels), // AIGEN: from Vitality; only the player has levels
        };
    }

    getState() {
        return this.state;
    }

    setState(newState) {
        if (this.state == STATES.DEAD) {
            return this.state;
        }

        const prev = this.state;
        this.state = newState;

        return prev;
    }

    /** AIGEN
     * prompt: add getActState and setActState helpers matching getState/setState
     */
    getActState() {
        return this.actState;
    }

    setActState(newActState) {
        if (this.state == STATES.DEAD) {
            return this.actState;
        }

        const prev = this.actState;
        this.actState = newActState;

        return prev;
    }

    canMove() {
        return [STATES.IDLE, STATES.WALK, STATES.JOG, STATES.SPRINT].includes(this.state);
    }

    canBlock() {
        return [STATES.IDLE, STATES.WALK, STATES.JOG, STATES.SPRINT].includes(this.state) && [ACT_STATES.IDLE, ACT_STATES.BLOCK].includes(this.actState);
    }

    canHeal() {
        return [STATES.IDLE, STATES.WALK, STATES.JOG, STATES.SPRINT].includes(this.state) && [ACT_STATES.IDLE].includes(this.actState);
    }

    canAct() {
        return [STATES.IDLE, STATES.WALK, STATES.JOG, STATES.SPRINT].includes(this.state) && [ACT_STATES.IDLE, ACT_STATES.BLOCK].includes(this.actState);
    }

    consumeStamina(amount, regenDelay = 0.8) {
        if (this.stamina <= 0) {
            return;
        }

        this.stamina = Math.max(0, this.stamina - amount);
        this.staminaRegenDelay = regenDelay;

        if (this.stamina == 0) {
            this.staminaRegenDelay = 1;
            this.staminaExhausted = true;
        }
        return true;
    }

    updateStamina(dt) {
        if (NON_SR_STATES.includes(this.state) || NON_SR_STATES.includes(this.actState)) {
            return;
        }

        if (this.staminaRegenDelay > 0) {
            this.staminaRegenDelay -= dt;
            return;
        }

        this.stamina = this.stats.maxStamina;
    }

    takeDamage(damage) {
        if (this.invulnerable || this.state == STATES.DEAD) {
            return;
        }

        this.health = Math.max(0, this.health - damage);

        if (this.health <= 0) {
            this.setState(STATES.DEAD);
        }

        return damage;
    }

    attachModel(model, cc = null) {
        this.model = model;
        this.cc = cc;

        return this;
    }
}