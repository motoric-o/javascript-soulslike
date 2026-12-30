/** AIGEN
 * Multi-Enemy Aggro & Combat Coordinator:
 * - Limits simultaneous active attackers via attack tokens (default max 2)
 * - Assigns evenly-spaced outer-ring angular slots for waiting aggro'd enemies (CIRCLE_WAIT)
 * - Rotates tokens fairly on combo finish, stamina exhaustion, stagger, stun, or death
 * - Provides smooth enemy-to-enemy separation steering so groups never stack
 */
import { STATES } from "./Character.js";
import { AI_STATES } from "./EnemyAI.js";

const AGGRO_STATES = new Set([
    AI_STATES.CHASE,
    AI_STATES.PIVOT, // AIGEN: turning around keeps its attack token
    AI_STATES.STRAFE,
    AI_STATES.ATTACK,
    AI_STATES.GRABBING, // AIGEN: a grab keeps its attack token
    AI_STATES.RECOVER,
    AI_STATES.CIRCLE_WAIT,
]);

const INCAPACITATED_STATES = new Set([
    AI_STATES.STAGGER,
    AI_STATES.STUNNED,
    AI_STATES.CRITICAL_VICTIM,
    AI_STATES.GET_UP, // AIGEN: rising enemies can't hold a token
    AI_STATES.SCRIPTED, // AIGEN: nor can a boss during its intro or phase change
    AI_STATES.CLIMBING, // AIGEN: climbing enemies hold no token and don't count as waiting
    AI_STATES.DEAD,
]);

export default class EnemyGroupCoordinator {
    constructor(options = {}) {
        this.maxActiveAttackers = options.maxActiveAttackers ?? 2;
        this.outerRingMin = options.outerRingMin ?? 4.6;
        this.outerRingMax = options.outerRingMax ?? 6.2;
        this.tokenTransferCooldown = options.tokenTransferCooldown ?? 0.6;
        this.separationRadius = options.separationRadius ?? 1.6;
        this.separationStrength = options.separationStrength ?? 3.2;

        this.enemies = new Set();
        this.activeTokens = new Set();
        this.tokenCooldowns = new Map();
        this.slotAngles = new Map();
        this.globalTransferCooldown = 0;
        // AIGEN: gap between swings so grouped enemies never strike at the same instant
        this.swingGap = options.swingGap ?? 0.55; // seconds between swings of two different enemies
        this.swingTimer = 0;
        this.lastSwinger = null;
        // AIGEN: prompt: crossbows of one group don't all shoot at once
        this.shotGap = options.shotGap ?? 1.2; // seconds between two shots
        this.shotTimer = 0;
    }

    register(enemy) {
        if (!enemy) return;
        this.enemies.add(enemy);
        if (enemy.ai) {
            enemy.ai.coordinator = this;
        }
    }

    unregister(enemy) {
        if (!enemy) return;
        this.enemies.delete(enemy);
        this.activeTokens.delete(enemy);
        this.tokenCooldowns.delete(enemy);
        this.slotAngles.delete(enemy);
        if (enemy.ai && enemy.ai.coordinator === this) {
            enemy.ai.coordinator = null;
        }
    }

    clear() {
        for (const enemy of this.enemies) {
            if (enemy.ai && enemy.ai.coordinator === this) {
                enemy.ai.coordinator = null;
            }
        }
        this.enemies.clear();
        this.activeTokens.clear();
        this.tokenCooldowns.clear();
        this.slotAngles.clear();
        this.globalTransferCooldown = 0;
    }

    hasAttackToken(enemy) {
        return this.activeTokens.has(enemy);
    }

    releaseToken(enemy, cooldown = 1.25) {
        if (!enemy) return;
        if (this.activeTokens.delete(enemy)) {
            this.tokenCooldowns.set(enemy, Math.max(0.2, cooldown));
            this.globalTransferCooldown = Math.max(this.globalTransferCooldown, this.tokenTransferCooldown);
        }
    }

    /** AIMOD
     * prompt: let grouped enemies be more careful: ring slots, engaged and waiting counts, and staggered swings
     */
    get ringRadius() {
        return (this.outerRingMin + this.outerRingMax) * 0.5;
    }

    getSlotAngle(enemy) {
        return this.slotAngles.get(enemy);
    }

    getEngagedCount(enemy) {
        let count = 0;
        for (const other of this.enemies) {
            if (other.ai?.weaponMode === "ranged") continue; // AIGEN: he doesn't make the others hold back
            if (other !== enemy && !other.isDead && AGGRO_STATES.has(other.ai?.aiState)) count++;
        }
        return count;
    }

    hasWaiters(enemy) {
        for (const other of this.enemies) {
            if (other === enemy || other.isDead || this.activeTokens.has(other)) continue;
            if (other.ai?.weaponMode === "ranged") continue; // AIGEN: he shoots without a token
            if (AGGRO_STATES.has(other.ai?.aiState) && !other.ai._needsStaminaRecovery()) return true;
        }
        return false;
    }

    /** AIGEN
     * prompt: when one enemy notices the player or is hit, bring the rest of its pack a moment later
     */
    alertPack(source) {
        const pack = source?.pack;
        if (!pack) return;
        for (const other of this.enemies) {
            if (other === source || other.pack !== pack || other.isDead || other.state === STATES.DEAD || !other.ai) continue;
            const aiState = other.ai.aiState;
            if (aiState === AI_STATES.IDLE || aiState === AI_STATES.RETURN_HOME) {
                other.ai.receiveAlert(0.2 + Math.random() * 0.5);
            }
        }
    }

    canSwing(enemy) {
        return this.swingTimer <= 0 || this.lastSwinger === enemy;
    }

    noteSwing(enemy) {
        this.lastSwinger = enemy;
        this.swingTimer = this.swingGap;
    }

    /** AIGEN
     * prompt: leave a moment between two shots of a group
     */
    canShoot() {
        return this.shotTimer <= 0;
    }

    noteShot() {
        this.shotTimer = this.shotGap;
    }

    getSeparationVector(enemy) {
        const out = { x: 0, z: 0 };
        if (!enemy?.model || enemy.isDead || enemy.ai?.aiState === AI_STATES.CLIMBING) return out; // AIMOD: climbing enemies are left out of separation push
        const pos = enemy.model.getPosition();
        const r = this.separationRadius;
        const rSq = r * r;

        for (const other of this.enemies) {
            if (other === enemy || other.isDead || other.state === STATES.DEAD || other.ai?.aiState === AI_STATES.CLIMBING || !other.model) continue; // AIMOD: skip climbing enemies
            const oPos = other.model.getPosition();
            const dx = pos.x - oPos.x;
            const dz = pos.z - oPos.z;
            const dSq = dx * dx + dz * dz;
            if (dSq > 1e-5 && dSq < rSq) {
                const d = Math.sqrt(dSq);
                const weight = (r - d) / r;
                out.x += (dx / d) * weight * this.separationStrength;
                out.z += (dz / d) * weight * this.separationStrength;
            }
        }
        return out;
    }

    update(dt, player) {
        this.swingTimer = Math.max(0, this.swingTimer - dt); // AIGEN: tick the shared swing gap
        this.shotTimer = Math.max(0, this.shotTimer - dt); // AIGEN
        if (this.globalTransferCooldown > 0) {
            this.globalTransferCooldown = Math.max(0, this.globalTransferCooldown - dt);
        }
        for (const [enemy, cd] of this.tokenCooldowns.entries()) {
            const next = cd - dt;
            if (next <= 0) this.tokenCooldowns.delete(enemy);
            else this.tokenCooldowns.set(enemy, next);
        }

        const playerAlive = player && player.state !== STATES.DEAD && player.model;
        if (!playerAlive) {
            this.activeTokens.clear();
            this.slotAngles.clear();
            return;
        }

        const playerPos = player.model.getPosition();

        // 1. Prune tokens from dead, idle, or incapacitated enemies
        for (const enemy of [...this.activeTokens]) {
            const aiState = enemy.ai?.aiState;
            if (
                !this.enemies.has(enemy) ||
                enemy.isDead ||
                enemy.state === STATES.DEAD ||
                !AGGRO_STATES.has(aiState) ||
                INCAPACITATED_STATES.has(aiState) ||
                enemy.ai.weaponMode === "ranged" // AIGEN: prompt: a shooting guard never takes a sword guard's turn, nor a place in the ring
            ) {
                this.activeTokens.delete(enemy);
            }
        }

        // 2. Gather aggro'd enemies that are able to participate
        const aggroList = [];
        for (const enemy of this.enemies) {
            if (enemy.isDead || enemy.state === STATES.DEAD || !enemy.model || !enemy.ai) continue;
            if (enemy.ai.weaponMode === "ranged") continue; // AIGEN
            const aiState = enemy.ai.aiState;
            if (!AGGRO_STATES.has(aiState) || INCAPACITATED_STATES.has(aiState)) continue;
            const pos = enemy.model.getPosition();
            const dx = pos.x - playerPos.x;
            const dz = pos.z - playerPos.z;
            const dist = Math.hypot(dx, dz);
            const angle = Math.atan2(dx, dz);
            aggroList.push({ enemy, dist, angle });
        }

        // 3. Fill open attack token slots fairly (prefer ready enemies with no cooldown & closest to player)
        while (this.activeTokens.size < this.maxActiveAttackers && this.globalTransferCooldown <= 0) {
            let best = null;
            let bestScore = Infinity;
            for (const entry of aggroList) {
                if (this.activeTokens.has(entry.enemy)) continue;
                if (entry.enemy.ai._needsStaminaRecovery?.()) continue;
                const cd = this.tokenCooldowns.get(entry.enemy) ?? 0;
                // Strongly prefer enemies off cooldown, then closest distance
                const score = entry.dist + cd * 12.0;
                if (score < bestScore) {
                    bestScore = score;
                    best = entry.enemy;
                }
            }
            if (!best) break;
            this.activeTokens.add(best);
            this.tokenCooldowns.delete(best);
        }

        // 4. Assign evenly-spaced outer-ring angular slots to non-token aggro'd enemies
        const waiters = aggroList
            .filter((e) => !this.activeTokens.has(e.enemy))
            .sort((a, b) => a.angle - b.angle);

        this.slotAngles.clear();
        if (waiters.length > 0) {
            const baseAngle = waiters[0].angle;
            const step = (Math.PI * 2) / Math.max(waiters.length, 3);
            for (let i = 0; i < waiters.length; i++) {
                this.slotAngles.set(waiters[i].enemy, baseAngle + i * step);
            }
        }
    }
}
