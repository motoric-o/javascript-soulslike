# AI and Progression Plan

- **Status:** IN PROGRESS
- **Target:** enemy AI, levelling up, and losing memories on death
- **Written against:** `development` at `0ee057d`
- **Issues file:** `.agents/issues/AI_AND_PROGRESSION_ISSUES.md` (create only when escalating)

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Pathfinding, walking home without teleporting, upright after a posture break | No | DONE |
| 2 | Enemy combat behaviour: aggression, stamina, groups, no more twitching | No | DONE |
| 3 | Levelling up at the Spirit | No | DONE |
| 4 | Losing memories on death and recovering them | No | IN REVIEW |

Follow `.claude/CLAUDE.md`. Stop for review after every phase.

---

## Goal

After this plan, the player will notice that:

- Enemies that lose them jog back to their post around walls, and never vanish and reappear.
- Enemies rush in when they see the player, follow them around corners, and don't swing through walls.
- A lone enemy is more aggressive. In a group, each enemy is a bit more careful and they don't all swing at once.
- Enemies sometimes hold back while they still have stamina. When they run out, they always back off until they recover.
- Enemies keep moving while they recover, and their bodies and heads no longer twitch when they walk backwards.
- Enemies stand upright again after their posture breaks.
- A Spirit in the camp raises Vigor, Vitality, Strength and Dexterity in exchange for Memories, and Strength and Dexterity really change weapon damage.
- Dying leaves all carried Memories where the player stood about 5 seconds earlier. They can be recovered once. Dying again before that loses them for good.

## Non-goals

Don't add or change any of these:

- Saving and loading, main menu, bosses, sound, new enemy types, elite stats, or spawning enemies in the castle and the Lower Kingdom. They come later.
- Attack damage, timings and combos in `movesets/sword_knight.js`.
- The map, `markers.json`, the navmesh files, and `WorldScene.js`. A teammate works on the world.
- The player's movement and animation code.
- What happens on resting or player death: enemies still reset to their posts at once. On death the screen is black, and resting only happens at an Echo.

## Context

**Read before starting:** `Game/entities/EnemyAI.js`, `Game/entities/EnemyGroupCoordinator.js`, `Game/scripts/core/MainLoop.js`, and `.agents/skills/soulslike-dev-handoff/references/architecture_and_gotchas.md`. Each phase lists any other files it needs.

**The code below is tested.** It was built in a throwaway copy of the game, and the blocks were copied from there. Phases 3 and 4 and the walk home were also run in the browser. Copy the blocks as they are, and only adapt them if the real file has changed. What has *not* been judged is how the fights feel to play, so expect to tune the numbers in Task 2.1.

| Measured in simulation | Before | After |
| :--- | :--- | :--- |
| Enemies that walk home on the real map, from up to 110 m away | 0 of 18 (all teleport) | 18 of 18 |
| Sudden body direction changes, per enemy per minute | 248 to 476 | 8 to 25 |
| The same for the head | 240 to 454 | 5 to 15 |
| Swings per minute, one enemy, player standing still | 18 | 22 |
| Swings per minute, four enemies together, player standing still | 50 | 45 to 47 |

**What causes each problem today:**

| Problem | Cause |
| :--- | :--- |
| Teleporting home | `_updateReturnHome()` calls `resetToSpawn()` when the player is more than 40 m away, or the enemy is stuck. |
| Walking into walls | Chasing and returning both use a straight line. `Engine/Core/Navigation.js` exists but nothing in `Game/` uses it. |
| Body twitching | When backing away, the movement angle is about ±180°, and `CIRCLE_WAIT` clamps it to one side. The sign flips almost every tick, so the target yaw jumps by up to 57°. |
| Head twitching | The head turns against the body to keep looking at the player, so it copies every flip. |
| Standing still | `_pickStrafeVariation()` can set `strafeDir` to 0, which means no sideways movement. Found by reading the code; the simulation rarely reached it. |
| Stuck tilt | During stagger and stun nothing calls `_rotateToward()`, so `leanPitch` and `leanRoll` keep their last value. |
| Strength and Dexterity do nothing | `PlayerCombat` uses `weapon.getAttack()` directly. The bonus only appears on the Status screen. |

**APIs to reuse:** `Navigation` (`loadNavMesh`, `findPath`, `hasZone`), `game.Assets.load`, `MenuNavigator`, `BlacksmithNPC`, `WeaponReinforceUI` (as a pattern), `LootOrb`, `Character.getCalculatedStats`, `Player.spendMemories`, `ScreenBanner.showBanner`.

**Don't use `NavAgent`.** It has no way to get unstuck and expects to be a child of the model.

**Gotchas:**

- `model.getPosition()` returns a live object. Copy the numbers if you need them later.
- `player.stats.levels` must be replaced, never edited in place.
- Fast travel to another scene rebuilds everything. Whatever must survive goes in `prevSnapshot` or module state.
- The greybox has no navmesh, so everything must also work with a straight line.

**Attribution tags:** the code blocks leave out their tags to stay readable. Add them as described under "Attribution tags" in `.claude/CLAUDE.md`, each with a `prompt:` line describing what the task asks for. Use `AIMOD` for behaviour the user asked for in the Goal and `AIGEN` for helpers and structure. When a block replaces `AIGEN` code, keep its tag and add the new prompt as `prompt 2:`.

## Engine changes

None.

---

## Phase 1: Pathfinding, walking home and standing upright

**Status:** DONE
**Also read:** `Engine/Core/Navigation.js`

### Task 1.1: Load the navmeshes

- [x] Create `Game/scenes/WorldNavigation.js`:

```js
import Navigation from "../../Engine/Core/Navigation.js";
import { game } from "../scripts/Game.js";

const NAVMESHES = {
    surface: "/models/map/navmesh_surface.glb",
    lower: "/models/map/navmesh_lower.glb",
};
const LOWER_LEVEL_Y = -30; // the surface navmesh ends at -17.9, the lower one starts at -50

let cached = null;

/** Builds both navmesh zones once and reuses them. Resolves to null if they can't be loaded. */
export function loadWorldNavigation() {
    cached ??= build().catch((err) => {
        console.warn("[WorldNavigation] enemies will walk in straight lines:", err);
        cached = null;
        return null;
    });
    return cached;
}

async function build() {
    const navigation = new Navigation();
    for (const [zone, url] of Object.entries(NAVMESHES)) {
        const gltf = await game.Assets.load(url);
        gltf.scene.updateMatrixWorld(true);
        let geometry = null;
        gltf.scene.traverse((child) => {
            if (child.isMesh && !geometry) geometry = child.geometry.clone().applyMatrix4(child.matrixWorld);
        });
        if (!geometry) throw new Error(`${url} has no mesh`);
        navigation.loadNavMesh(zone, geometry);
    }
    return {
        navigation,
        zoneFor: (position) => (position.y < LOWER_LEVEL_Y ? "lower" : "surface"),
    };
}
```

- [x] In `MainLoop.js`, import `loadWorldNavigation`. In `startMainLoop()`, right after the `const scene = ...` line, add:

```js
    if (sceneName === "world") scene.nav = await loadWorldNavigation();
```

**Why a separate file:** it keeps `WorldScene.js` free for the teammate who works on the world. Both meshes are single connected areas, and building them takes about 20 ms once.

### Task 1.2: Add `EnemyNavigator`

- [x] Create `Game/entities/EnemyNavigator.js`:

```js
const WAYPOINT_RADIUS = 0.4;
const REPATH_INTERVAL = 0.5;
const PROGRESS_INTERVAL = 0.5;

export default class EnemyNavigator {
    static budget = 1; // path searches left this tick; MainLoop refills it

    constructor() {
        this.direction = { x: 0, z: 0 }; // reused result of steer()
        this.reset();
    }

    reset() {
        this.path = [];
        this.index = 0;
        this.repathTimer = 0;
        this.hasPath = false;
        this.progressTimer = 0;
        this.progressX = null;
        this.progressZ = null;
        this.sidestepTimer = 0;
        this.sidestepSide = 1;
        this.tries = 0;
        this.stuckTime = 0; // seconds without real progress, 0 while moving normally
    }

    /**
     * Unit direction to walk this tick, following the navmesh when there is one.
     * Without a navmesh or a path it heads straight for the target.
     */
    steer(dt, from, to, speed, navigation = null, zone = null) {
        this._updatePath(dt, from, to, navigation, zone);

        while (this.index < this.path.length) {
            const w = this.path[this.index];
            if (Math.hypot(w.x - from.x, w.z - from.z) >= WAYPOINT_RADIUS) break;
            this.index += 1;
        }
        const goal = this.path[this.index] ?? to;
        let dx = goal.x - from.x;
        let dz = goal.z - from.z;

        this._updateProgress(dt, from, speed);
        if (this.sidestepTimer > 0) {
            this.sidestepTimer -= dt;
            const angle = this.sidestepSide * (this.tries > 4 ? 2.1 : 1.22); // 70 degrees, then 120 if that keeps failing
            const c = Math.cos(angle);
            const s = Math.sin(angle);
            [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
        }

        const len = Math.hypot(dx, dz) || 1;
        this.direction.x = dx / len;
        this.direction.z = dz / len;
        return this.direction;
    }

    _updatePath(dt, from, to, navigation, zone) {
        if (!navigation || !zone || !navigation.hasZone(zone)) {
            this.path = [];
            return;
        }
        this.repathTimer -= dt;
        if (this.hasPath && this.repathTimer > 0) return;
        if (EnemyNavigator.budget <= 0) return; // try again next tick
        EnemyNavigator.budget -= 1;
        this.repathTimer = REPATH_INTERVAL;
        this.hasPath = true;
        this.path = navigation.findPath(from, to, zone);
        this.index = 0;
    }

    _updateProgress(dt, from, speed) {
        if (this.progressX === null) {
            this.progressX = from.x;
            this.progressZ = from.z;
        }
        this.progressTimer += dt;
        if (this.progressTimer < PROGRESS_INTERVAL) return;

        const moved = Math.hypot(from.x - this.progressX, from.z - this.progressZ);
        const blocked = moved < speed * this.progressTimer * 0.35;
        this.stuckTime = blocked ? this.stuckTime + this.progressTimer : 0;
        this.progressTimer = 0;
        this.progressX = from.x;
        this.progressZ = from.z;

        if (this.sidestepTimer > 0) return;
        if (blocked) {
            this.tries += 1;
            this.sidestepSide = this.tries % 2 ? 1 : -1;
            this.sidestepTimer = 0.35 + 0.25 * Math.min(4, this.tries >> 1);
        } else {
            this.tries = 0;
        }
    }
}
```

- [x] In `MainLoop.js`, import `EnemyNavigator`. In the update loop, right after `enemyCoordinator?.update(dt, player);`, add:

```js
        EnemyNavigator.budget = 1; // one path search per tick, shared by all enemies
```

**Why the sidestep:** navmesh corners are tighter than the enemy's body. Without it, enemies got caught on corners on about 1 in 10 trips. **Why the budget:** a search takes about 1 ms, so six on the same tick could drop a frame.

### Task 1.3: Walk home along the path

All in `Game/entities/EnemyAI.js`.

- [x] Add `import EnemyNavigator from "./EnemyNavigator.js";`.
- [x] In the constructor, replace the `_homeBestDist` and `_homeStuckTimer` lines with:

```js
        this.navigator = new EnemyNavigator();
        this.moveVel = { x: 0, z: 0 }; // smoothed walking velocity
        this._frustum = new THREE.Frustum();
        this._viewMatrix = new THREE.Matrix4();
        this._viewSphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
```

- [x] In `reset()`, and in the leash block of `update()` (where the state becomes `RETURN_HOME`), replace the same two lines with:

```js
        this.navigator.reset();
        this.moveVel.x = 0;
        this.moveVel.z = 0;
```

- [x] Replace `_updateReturnHome()` with these three methods:

```js
    _updateReturnHome(dt, vel, dist, enemyPos, playerPos, player) {
        if (this._tryAggro(dist, enemyPos, playerPos, player.model)) {
            this._applyPhysics(dt, vel);
            return;
        }

        const home = this.enemy.spawnPos;
        if (Math.hypot(home.x - enemyPos.x, home.z - enemyPos.z) <= 0.6 && Math.abs(home.y - enemyPos.y) < 2.5) {
            this._arriveHome();
            this._applyPhysics(dt, vel);
            return;
        }

        if (this.navigator.stuckTime > 8 && dist > 35 && !this._isInView(enemyPos, player) && !this._isInView(home, player)) {
            this.enemy.resetToSpawn();
            return;
        }

        this._walkTo(dt, vel, enemyPos, home, this.aiCfg.returnSpeed);
        this._applyPhysics(dt, vel);
    }

    _isInView(position, player) {
        const camera = player.controls?.cameraController?.camera?.root;
        if (!camera?.isCamera) return true;
        this._viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        this._frustum.setFromProjectionMatrix(this._viewMatrix);
        this._viewSphere.center.set(position.x, position.y + 1.1, position.z);
        return this._frustum.intersectsSphere(this._viewSphere);
    }

    _walkTo(dt, vel, enemyPos, target, speed, faceYaw = null) {
        const nav = game?.Scene?.currentScene?.nav ?? null;
        const dir = this.navigator.steer(dt, enemyPos, target, speed, nav?.navigation ?? null, nav?.zoneFor(enemyPos) ?? null);
        const k = 1 - Math.exp(-10 * dt);
        this.moveVel.x += (dir.x * speed - this.moveVel.x) * k;
        this.moveVel.z += (dir.z * speed - this.moveVel.z) * k;
        vel.x = this.moveVel.x;
        vel.z = this.moveVel.z;
        this._rotateToward(faceYaw ?? Math.atan2(dir.x, dir.z), dt, null, 0, 0);
        this.enemy.setState(STATES.JOG);
        this._playJog(0.18);
    }
```

- [x] In `update()`, pass `player` instead of `player.model` as the last argument of `_updateReturnHome()`.

**About the one remaining `resetToSpawn()`:** it's only for an enemy that is truly stuck. It needs 8 seconds without progress, the player more than 35 m away, and both the enemy and its post outside the camera view. Nobody can see it. It never happened on the surface map in testing.

### Task 1.4: Stand upright after a posture break

- [x] In `update()`, add this line in three places:
  1. the critical, stagger and stunned branch, just before its `_applyPhysics()`
  2. the `!playerAlive` branch, just before its `_applyPhysics()`
  3. the `IDLE` branch, right after `this._playIdle(0.2);`

```js
            this._rotateToward(this.facingYaw, dt, null, 0, 0); // keep facing the same way, but straighten up
```

### Phase 1 checks

`npx vite build` must pass. Then, in the world scene:

1. Aggro the first forest knight, then sprint far up the path, more than 22 m away. **Expected:** it turns around and jogs back.
2. Run on until it's more than 40 m away, then turn the camera around. **Expected:** it's still on its way, not already at its post.
3. Lure a knight behind trees, rocks or a wall, then outrun it. **Expected:** it walks around the obstacle and reaches its post. Short sidesteps at corners are fine.
4. Wait at its post. **Expected:** it arrives, goes idle, and its health is full.
5. Break a knight's posture while it's circling. **Expected:** it straightens up within about half a second.
6. Fight both knights in the greybox. **Expected:** it works as before, with no console errors.

**Stop here for review.**

---

## Phase 2: Enemy combat behaviour

**Status:** DONE
**Also read:** `Game/data/enemies/EnemyConfigSchema.js`, `hollow_knight.js`, `remnant_knight.js`

**How it works after this phase:**

- **First sight:** the enemy charges for up to 2.5 s without using stamina.
- **After each combo** it decides to press on or hold back. The chance depends on its stamina, its health, how many other enemies are fighting, and whether the player is exhausted or stunned. Drinking a flask nearby can also provoke it.
- **Holding back** means circling close to the player for 0.8 to 1.9 s, longer in groups. If another enemy is waiting, it gives up its turn.
- **Out of stamina** means it can't afford its cheapest opening attack. It always backs off to about 5.4 m and circles until stamina is back to 70%.
- **Groups:** still at most two attackers at a time, and two different enemies can't start a swing within 0.55 s of each other.

### Task 2.1: Tuning values

- [x] In `EnemyConfigSchema.js`, set `stats.maxStamina` to `140` and replace the `ai` block with:

```js
    ai: {
        aggroRange: 13,
        leashRange: 22.0,
        attackRange: 2.6,
        strafeRange: 4.2,
        walkSpeed: 2.1,
        chaseSpeed: 4.4,
        chargeSpeed: 5.2,
        chargeDuration: 2.5,
        returnSpeed: 3.1,
        backOffSpeed: 2.6,
        chaseStaminaDrain: 4,
        staminaRegen: 32,
        staminaRegenDelay: 0.6,
        windedRecoverFraction: 0.7,
        pressChance: 0.75,
        groupPressPenalty: 0.18,
        passiveMin: 0.8,
        passiveMax: 1.9,
        punishHealChance: 0.6,
        attackCooldown: 0.6,
        turnSpeed: 8.5,
        strafeSwitchInterval: 2.2,
    },
```

| Value | Meaning |
| :--- | :--- |
| `chargeSpeed`, `chargeDuration` | Speed and length of the first rush. The player jogs at 4.3 and sprints at 6.7. |
| `pressChance` | Chance to keep attacking after a combo. `behavior.aggressiveness` multiplies it per enemy. |
| `groupPressPenalty` | How much each other fighting enemy lowers that chance (at most three count). |
| `passiveMin`, `passiveMax` | Seconds spent holding back. |
| `staminaRegen`, `staminaRegenDelay` | Stamina per second, and the pause after an attack. |
| `windedRecoverFraction` | How full stamina must be before it fights again. |
| `backOffSpeed` | Walking speed while out of stamina. |

- [x] In `hollow_knight.js` and `remnant_knight.js`, set `maxStamina` to `140` and delete the whole `ai` block. Both were exact copies of the defaults, so tuning now happens in one place.

### Task 2.2: Group rules

In `Game/entities/EnemyGroupCoordinator.js`:

- [x] At the end of the constructor, add:

```js
        this.swingGap = options.swingGap ?? 0.55; // seconds between swings of two different enemies
        this.swingTimer = 0;
        this.lastSwinger = null;
```

- [x] As the first line of `update()`, add `this.swingTimer = Math.max(0, this.swingTimer - dt);`.
- [x] Replace `getOuterRingSlot()` with:

```js
    get ringRadius() {
        return (this.outerRingMin + this.outerRingMax) * 0.5;
    }

    getSlotAngle(enemy) {
        return this.slotAngles.get(enemy);
    }

    getEngagedCount(enemy) {
        let count = 0;
        for (const other of this.enemies) {
            if (other !== enemy && !other.isDead && AGGRO_STATES.has(other.ai?.aiState)) count++;
        }
        return count;
    }

    hasWaiters(enemy) {
        for (const other of this.enemies) {
            if (other === enemy || other.isDead || this.activeTokens.has(other)) continue;
            if (AGGRO_STATES.has(other.ai?.aiState) && !other.ai._needsStaminaRecovery()) return true;
        }
        return false;
    }

    canSwing(enemy) {
        return this.swingTimer <= 0 || this.lastSwinger === enemy;
    }

    noteSwing(enemy) {
        this.lastSwinger = enemy;
        this.swingTimer = this.swingGap;
    }
```

### Task 2.3: Stamina, decisions and movement

In `Game/entities/EnemyAI.js`:

- [x] Import `ACT_STATES` together with `STATES`.
- [x] In the constructor, replace the `minMoveCost` line with:

```js
        this.minOpenerCost = this.attacks.reduce((min, m) => (m.isOpener ? Math.min(min, m.staminaCost ?? 20) : min), Infinity);
```

- [x] In the constructor, delete the `staminaResetTimer`, `strafeDir`, `strafeSwitchTimer`, `strafeSpeedScale` and `strafeIdealDist` lines. Call `this._resetBehaviour();` right after the `_viewSphere` line.
- [x] In `reset()`, replace the `staminaResetTimer` line and the three lines from Task 1.3 with `this._resetBehaviour();`. In `_arriveHome()`, replace the `staminaResetTimer` line with the same call.
- [x] Delete `_pickStrafeVariation()`. Replace `_needsStaminaRecovery()`, `_nextStrafeInterval()` and `_enterStrafe()`, and add the rest of this block:

```js
    _resetBehaviour() {
        this.winded = false;
        this.regenDelay = 0;
        this.stance = "press";
        this.passiveTimer = 0;
        this.chargeTimer = 0;
        this.sawHeal = false;
        this.strafeDir = Math.random() < 0.5 ? 1 : -1;
        this.strafeSwitchTimer = this._nextStrafeInterval();
        this.strafeIdealDist = 3.1;
        this.slotTimer = 0;
        this.blockedTimer = 0;
        this.hasSight = false;
        this.sightTimer = 0;
        this.moveVel.x = 0;
        this.moveVel.z = 0;
        this.navigator.reset();
    }

    _needsStaminaRecovery() {
        return this.winded;
    }

    _updateStamina(dt) {
        const enemy = this.enemy;
        const max = enemy.stats.maxStamina;
        if (this.aiState === AI_STATES.ATTACK) {
            this.regenDelay = this.aiCfg.staminaRegenDelay;
            return;
        }
        if (this.regenDelay > 0) this.regenDelay -= dt;
        else if (this.aiState !== AI_STATES.CHASE) {
            enemy.stamina = Math.min(max, enemy.stamina + this.aiCfg.staminaRegen * dt);
        }

        if (!this.winded && (enemy.staminaExhausted || enemy.stamina < this.minOpenerCost)) {
            this.winded = true;
            this.coordinator?.releaseToken(enemy, 1.0);
        } else if (this.winded && enemy.stamina >= max * this.aiCfg.windedRecoverFraction) {
            this.winded = false;
            enemy.staminaExhausted = false;
            this.stance = "press";
        }
    }

    _decideStance(player) {
        const cfg = this.aiCfg;
        const enemy = this.enemy;
        const others = Math.min(3, this.coordinator?.getEngagedCount(enemy) ?? 0);

        let chance = cfg.pressChance * (this.behavior.aggressiveness ?? 1);
        chance -= cfg.groupPressPenalty * others;
        chance += 0.2 * (enemy.stamina / enemy.stats.maxStamina - 0.5);
        if (enemy.health < enemy.stats.maxHealth * 0.35) chance -= 0.15;
        if (player.staminaExhausted || player.state === STATES.STUNNED) chance += 0.3;

        if (Math.random() < Math.max(0.08, Math.min(0.95, chance))) {
            this.stance = "press";
            return;
        }
        this.stance = "passive";
        this.passiveTimer = (cfg.passiveMin + Math.random() * (cfg.passiveMax - cfg.passiveMin)) * (1 + 0.25 * others);
        this.strafeIdealDist = 2.9 + Math.random() * 1.0;
        if (this.coordinator?.hasWaiters(enemy)) this.coordinator.releaseToken(enemy, 1.0);
    }

    _nextStrafeInterval() {
        const base = this.aiCfg.strafeSwitchInterval ?? 2.2;
        return base * (0.55 + Math.random() * 1.1);
    }

    _updateStrafeDir(dt) {
        this.strafeSwitchTimer -= dt;
        if (this.strafeSwitchTimer > 0) return;
        this.strafeSwitchTimer = this._nextStrafeInterval();
        if (Math.random() < 0.6) this.strafeDir = -this.strafeDir;
    }

    _enterStrafe() {
        this.aiState = AI_STATES.STRAFE;
        this.enemy.setState(STATES.WALK);
    }

    _holdDistance(dt, vel, toX, toZ, dist, ideal, speed) {
        const inv = dist > 0.001 ? 1 / dist : 0;
        const fwdX = toX * inv;
        const fwdZ = toZ * inv;
        const radial = Math.max(-1, Math.min(1, (dist - ideal) * 0.9));
        const side = this.strafeDir * (1 - 0.55 * Math.abs(radial));

        const k = 1 - Math.exp(-7 * dt);
        this.moveVel.x += ((fwdX * radial - fwdZ * side) * speed - this.moveVel.x) * k;
        this.moveVel.z += ((fwdZ * radial + fwdX * side) * speed - this.moveVel.z) * k;
        vel.x = this.moveVel.x;
        vel.z = this.moveVel.z;

        const forward = Math.max(-1, Math.min(1, (vel.x * fwdX + vel.z * fwdZ) / speed));
        const lateral = Math.max(-1, Math.min(1, (vel.x * fwdZ - vel.z * fwdX) / speed));
        const lean = this.behavior.enableBodyLean === false ? 0 : 1;
        this._rotateToward(
            Math.atan2(toX, toZ) + lateral * 0.6 * lean,
            dt,
            null,
            forward * 0.1 * lean,
            -lateral * 0.14 * lean
        );
        this.enemy.setState(STATES.WALK);
        this._playWalk(0.18);
    }

    _flipIfBlocked(dt, wanted, moved) {
        this.blockedTimer = wanted > 0.5 && moved < wanted * 0.35 ? this.blockedTimer + dt : 0;
        if (this.blockedTimer < 0.35) return;
        this.blockedTimer = 0;
        this.slotTimer = 2.5; // keep this direction for a while instead of turning straight back to the slot
        this.strafeDir = -this.strafeDir;
        this.strafeSwitchTimer = this._nextStrafeInterval();
    }

    _updateSight(dt, enemyPos, playerPos, playerModel) {
        this.sightTimer -= dt;
        if (this.sightTimer > 0) return;
        this.sightTimer = 0.2;
        this.hasSight = this._hasLineOfSight(enemyPos, playerPos, playerModel);
    }
```

- [x] Replace `_tryAggro()` with:

```js
    _tryAggro(dist, enemyPos, playerPos, playerModel) {
        if (dist > this.aiCfg.aggroRange || !this._hasLineOfSight(enemyPos, playerPos, playerModel)) {
            return false;
        }
        this.hasSight = true;
        this.stance = "press";
        this.chargeTimer = this.aiCfg.chargeDuration;
        this.navigator.reset();
        this.aiState = this._hasAttackToken() && !this.winded ? AI_STATES.CHASE : AI_STATES.CIRCLE_WAIT;
        return true;
    }
```

- [x] In `_updateAttack()`, delete `this.coordinator?.releaseToken(this.enemy, 1.35);`. An enemy now only gives up its turn when it holds back and someone else is waiting.

**Why `_holdDistance()` stops the twitching:** it leans by how much of the movement is sideways, not by an angle. Walking straight back has no sideways part, so there's nothing to flip. It also always moves sideways a little, so enemies never stand still.

### Task 2.4: The state machine

- [x] Replace the whole `update()` method, and add `_steerToSlot()` and `_updateChase()` after it:

```js
    update(dt, player) {
        const model = this.enemy.model;
        const cc = this.enemy.cc;
        if (!model || !cc?.controller || !model.collider) return;

        if (this.enemy.state === STATES.DEAD) {
            this.aiState = AI_STATES.DEAD;
            this._setDebugBladeVisible(false);
            return;
        }

        if (this.attackCooldownTimer > 0) {
            this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);
        }

        this._updateStamina(dt);

        const vel = { x: 0, z: 0 };

        // Critical victim lock + Stagger / Stunned recovery timers
        if (this.aiState === AI_STATES.CRITICAL_VICTIM || this.aiState === AI_STATES.STAGGER || this.aiState === AI_STATES.STUNNED) {
            this.stateTimer -= dt;
            if (this.stateTimer <= 0) {
                if (this.aiState === AI_STATES.STUNNED || this.aiState === AI_STATES.CRITICAL_VICTIM) {
                    this.enemy.posture = this.enemy.stats.maxPosture ?? 95;
                }
                this.aiState = AI_STATES.RECOVER;
                this.stateTimer = 0.25;
                this.enemy.setState(STATES.IDLE);
            }
            this._rotateToward(this.facingYaw, dt, null, 0, 0); // stand upright again
            this._applyPhysics(dt, vel);
            return;
        }

        const playerAlive = player && player.state !== STATES.DEAD && player.model;
        if (!playerAlive) {
            this.aiState = AI_STATES.IDLE;
            this.enemy.setState(STATES.IDLE);
            this._playIdle(0.2);
            this._rotateToward(this.facingYaw, dt, null, 0, 0);
            this._applyPhysics(dt, vel);
            return;
        }

        const enemyPos = model.getPosition();
        const playerPos = player.model.getPosition();
        const toPlayerX = playerPos.x - enemyPos.x;
        const toPlayerZ = playerPos.z - enemyPos.z;
        const dist = Math.hypot(toPlayerX, toPlayerZ);
        const targetYaw = Math.atan2(toPlayerX, toPlayerZ);

        // Execute active attack swing
        if (this.aiState === AI_STATES.ATTACK && this.currentMove) {
            this._updateAttack(dt, vel, dist, targetYaw);
            this._applyPhysics(dt, vel);
            return;
        }

        // Recovery pause after a swing or stagger
        if (this.aiState === AI_STATES.RECOVER) {
            this.stateTimer -= dt;
            this._rotateToward(targetYaw, dt);
            if (this.stateTimer <= 0) {
                this._decideStance(player);
                this.moveVel.x = 0;
                this.moveVel.z = 0;
                if (this._hasAttackToken() && !this.winded) this._enterStrafe();
                else this.aiState = AI_STATES.CIRCLE_WAIT;
            }
            this._playIdle(0.2);
            this._applyPhysics(dt, vel);
            return;
        }

        // AIMOD: leash now sends the enemy walking home (RETURN_HOME) instead of freezing in IDLE
        if (
            this.aiState !== AI_STATES.IDLE &&
            this.aiState !== AI_STATES.RETURN_HOME &&
            dist > this.aiCfg.leashRange
        ) {
            this.coordinator?.releaseToken(this.enemy, 0);
            this.aiState = AI_STATES.RETURN_HOME;
            this.navigator.reset();
        }

        if (this.aiState === AI_STATES.RETURN_HOME) {
            this._updateReturnHome(dt, vel, dist, enemyPos, playerPos, player);
            return;
        }

        // IDLE -> aggro check
        if (this.aiState === AI_STATES.IDLE) {
            if (!this._tryAggro(dist, enemyPos, playerPos, player.model)) {
                this.enemy.setState(STATES.IDLE);
                this._playIdle(0.2);
                this._rotateToward(this.facingYaw, dt, null, 0, 0);
            }
            this._applyPhysics(dt, vel);
            return;
        }

        this._updateSight(dt, enemyPos, playerPos, player.model);

        // CIRCLE_WAIT: no attack token or out of stamina, so keep away and circle on the outer ring
        if (this.aiState === AI_STATES.CIRCLE_WAIT) {
            if (this._hasAttackToken() && !this.winded) {
                this.aiState = AI_STATES.CHASE;
            } else {
                const ring = this.coordinator?.ringRadius ?? 5.4;
                if (!this.winded && (!this.hasSight || dist > ring + 2.5)) {
                    this._walkTo(dt, vel, enemyPos, playerPos, this.aiCfg.returnSpeed, this.hasSight ? targetYaw : null);
                } else {
                    this._updateStrafeDir(dt);
                    this._steerToSlot(dt, toPlayerX, toPlayerZ);
                    const speed = this.winded ? this.aiCfg.backOffSpeed : this.aiCfg.walkSpeed;
                    this._holdDistance(dt, vel, toPlayerX, toPlayerZ, dist, ring, speed);
                }
                this._applyPhysics(dt, vel);
                return;
            }
        }

        // STRAFE: has a token; circles in close until it decides to attack again
        if (this.aiState === AI_STATES.STRAFE) {
            if (!this._hasAttackToken() || this.winded) {
                this.aiState = AI_STATES.CIRCLE_WAIT;
            } else {
                const healing = player.actState === ACT_STATES.HEALING;
                if (healing && !this.sawHeal && dist < 7 && Math.random() < this.aiCfg.punishHealChance) {
                    this.stance = "press";
                    this.attackCooldownTimer = 0;
                }
                this.sawHeal = healing;

                if (this.stance === "passive") {
                    this.passiveTimer -= dt;
                    if (this.passiveTimer <= 0) this._decideStance(player);
                }
                const tooFar = dist > this.aiCfg.strafeRange + 2;
                if (!this.hasSight || tooFar || (this.stance === "press" && this.attackCooldownTimer <= 0)) {
                    this.aiState = AI_STATES.CHASE;
                }
            }
            if (this.aiState !== AI_STATES.CHASE) {
                this._updateStrafeDir(dt);
                this._holdDistance(dt, vel, toPlayerX, toPlayerZ, dist, this.strafeIdealDist, this.aiCfg.walkSpeed);
                this._applyPhysics(dt, vel);
                return;
            }
        }

        if (this.aiState === AI_STATES.CHASE) {
            this._updateChase(dt, vel, dist, targetYaw, enemyPos, playerPos);
            this._applyPhysics(dt, vel);
        }
    }

    _steerToSlot(dt, toPlayerX, toPlayerZ) {
        this.slotTimer -= dt;
        if (this.slotTimer > 0) return;
        this.slotTimer = 0.8;
        const slotAngle = this.coordinator?.getSlotAngle(this.enemy);
        if (slotAngle === undefined) return;
        const diff = slotAngle - Math.atan2(-toPlayerX, -toPlayerZ);
        const error = Math.atan2(Math.sin(diff), Math.cos(diff));
        if (Math.abs(error) > 0.35) this.strafeDir = error > 0 ? 1 : -1;
    }

    _updateChase(dt, vel, dist, targetYaw, enemyPos, playerPos) {
        if (!this._hasAttackToken() || this.winded) {
            this.aiState = AI_STATES.CIRCLE_WAIT;
            return;
        }

        const canSwing = this.hasSight && this.attackCooldownTimer <= 0 && (this.coordinator?.canSwing(this.enemy) ?? true);
        if (canSwing && dist <= this.maxAttackRange && this._startAttack(dist)) {
            this.chargeTimer = 0;
            this.coordinator?.noteSwing(this.enemy);
            return;
        }
        if (this.hasSight && dist <= this.aiCfg.attackRange * 0.75) {
            this._enterStrafe(); // close enough but can't swing yet
            return;
        }

        const charging = this.chargeTimer > 0;
        if (charging) this.chargeTimer -= dt;
        else this.enemy.consumeStamina(this.aiCfg.chaseStaminaDrain * dt, 0);

        const speed = charging ? this.aiCfg.chargeSpeed : this.aiCfg.chaseSpeed;
        if (this.hasSight && dist < 4) {
            this.moveVel.x = (playerPos.x - enemyPos.x) / dist * speed;
            this.moveVel.z = (playerPos.z - enemyPos.z) / dist * speed;
            vel.x = this.moveVel.x;
            vel.z = this.moveVel.z;
            this._rotateToward(targetYaw, dt, null, 0, 0);
            this.enemy.setState(STATES.JOG);
            this._playJog(0.15);
        } else {
            this._walkTo(dt, vel, enemyPos, playerPos, speed, this.hasSight ? targetYaw : null);
        }
    }
```

- [x] In `_applyPhysics()`, just before `const pos = model.getPosition();`, add:

```js
        if (this.aiState === AI_STATES.STRAFE || this.aiState === AI_STATES.CIRCLE_WAIT) {
            this._flipIfBlocked(dt, Math.hypot(velocity.x, velocity.z), Math.hypot(hMove.x, hMove.z) / dt);
        }
```

- [x] Search `Game/` for `staminaResetTimer`, `staminaResetDelay`, `minMoveCost`, `getOuterRingSlot`, `_pickStrafeVariation`, `_homeBestDist` and `_homeStuckTimer`. There must be no matches left.

### Phase 2 checks

`npx vite build` must pass. Use the greybox for steps 1 to 5 and the forest for the rest.

1. Walk towards one knight. **Expected:** it rushes in from about 13 m and swings almost at once.
2. Fight it for a minute. **Expected:** it mixes immediate follow-ups with short circling, and it's harder to find a free moment than before.
3. Block or dodge until it has used its stamina, usually after two or three combos. **Expected:** it backs off, keeps circling for about 3 to 4 seconds, then comes back.
4. Walk towards it while it backs off, with lock-on. **Expected:** the body and head stay steady, and it never stands still for more than a moment.
5. Drink a flask about 4 m away while it circles. **Expected:** it often attacks.
6. Fight several knights in the forest. **Expected:** at most two attack, never at the same instant. The others circle.
7. Break line of sight behind a rock or wall. **Expected:** the knight comes around it, and doesn't swing through it.
8. Repeat the Phase 1 checks 1, 4 and 5.

If fights feel too hard or too easy, report it with the enemy count. Change only the values from Task 2.1, starting with `pressChance` and `staminaRegen`.

**Stop here for review.**

---

## Phase 3: Levelling up

**Status:** DONE
**Also read:** `Game/entities/Character.js`, `Game/entities/Player/Player.js`, `Game/entities/BlacksmithNPC.js`, `Game/items/Inventory.js`, `Game/ui/menu/WeaponReinforceUI.js`, `Game/ui/menu/MenuNavigator.js`

### Task 3.1: Costs and levels

- [x] Create `Game/data/progression.js`:

```js
export const MAX_ATTRIBUTE = 40;

export const ATTRIBUTES = [
    { key: "vigor", label: "Vigor", hint: "Raises maximum HP." },
    { key: "vitality", label: "Vitality", hint: "Raises maximum stamina." },
    { key: "strength", label: "Strength", hint: "Raises damage, most of all with heavy weapons." },
    { key: "dexterity", label: "Dexterity", hint: "Raises damage, most of all with light weapons." },
];

/** Level 1 is all four attributes at 10. */
export function getPlayerLevel(levels = {}) {
    return ATTRIBUTES.reduce((sum, a) => sum + (levels[a.key] ?? 10), 0) - 39;
}

/** Memories needed to go from `level` to `level + 1`. */
export function getLevelCost(level) {
    const n = Math.max(0, level - 1);
    return 100 + 35 * n + 5 * n * n;
}

/** Memories needed to go from one set of attributes to a higher one. */
export function getTotalCost(fromLevels, toLevels) {
    let cost = 0;
    for (let level = getPlayerLevel(fromLevels); level < getPlayerLevel(toLevels); level++) cost += getLevelCost(level);
    return cost;
}
```

- [x] In `StatusPanel.js`, replace the `totalLevel` formula with `getPlayerLevel(lv)`.

A knight gives 150 Memories. Level 2 costs 100, level 6 costs 1,000 in total and level 10 costs 3,180 in total. Clearing the six forest knights once, plus the starting 250, reaches level 6 if nothing is spent on weapons.

### Task 3.2: Make Strength and Dexterity count

- [x] `EquipableItem.js` constructor, after `upgradeStep`:

```js
        this.scaling = data.scaling ?? null; // { strength, dexterity }: damage per attribute point above 10
```

- [x] After `upgradeStep` in `iron_shortsword.js`, add `scaling: { strength: 1, dexterity: 2 },`. In `knight_greatsword.js`, add `scaling: { strength: 2.5, dexterity: 0.5 },`.
- [x] In `Inventory.js`, add this method. In `getCombatStats()`, delete the `strength`/`dexterity` and `scaling` lines and use `+ this.getAttackBonus(levels)` instead:

```js
    /** Damage added by Strength and Dexterity for the weapon in the right hand. */
    getAttackBonus({ strength = 10, dexterity = 10 } = {}) {
        const scaling = this.equipment.rightHand?.scaling ?? { strength: 1.5, dexterity: 1.5 };
        return Math.max(0, Math.round((strength - 10) * scaling.strength + (dexterity - 10) * scaling.dexterity));
    }
```

- [x] In `PlayerCombat.js`, where `criticalTotalDamage` is set:

```js
        const attackBonus = this.player.inventory.getAttackBonus(this.player.stats.levels);
        this.criticalTotalDamage = Math.max(1, Math.round((weapon.getAttack() + attackBonus) * critMult * typeScale));
```

- [x] In `PlayerCombat.js`, where `baseDmg` is set:

```js
        const baseDmg = (step.baseDamage ?? (weapon ? weapon.getAttack() : 14))
            + this.player.inventory.getAttackBonus(this.player.stats.levels);
```

Damage at the starting attributes doesn't change. Today's display gives 2 per Strength and 1 per Dexterity for every weapon, which would make Dexterity pointless, so each weapon now has its own values.

### Task 3.3: Player methods

- [x] In `Player.js`, import `getTotalCost` from `../../data/progression.js` and add:

```js
    /** Set attributes and everything calculated from them. A new object is used so default_config.json is never changed. */
    applyLevels(levels) {
        const next = { ...this.stats.levels, ...levels };
        const { maxHealth, maxStamina } = this.getCalculatedStats(next);
        const addedHealth = Math.max(0, maxHealth - this.stats.maxHealth);
        const addedStamina = Math.max(0, maxStamina - this.stats.maxStamina);
        this.stats.levels = next;
        this.stats.maxHealth = maxHealth;
        this.stats.maxStamina = maxStamina;
        this.health = Math.min(maxHealth, this.health + addedHealth);
        this.stamina = Math.min(maxStamina, this.stamina + addedStamina);
    }

    /** Pay for and apply higher attributes. Returns false if there aren't enough memories. */
    levelUp(levels) {
        const cost = getTotalCost(this.stats.levels, levels);
        if (cost <= 0 || !this.spendMemories(cost)) return false;
        this.applyLevels(levels);
        return true;
    }
```

### Task 3.4: The menu

- [x] Create `Game/ui/menu/LevelUpUI.js`:

```js
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game, INPUT_CONTEXTS, popInputContext, pushInputContext } from "../../scripts/Game.js";
import { ATTRIBUTES, MAX_ATTRIBUTE, getLevelCost, getPlayerLevel, getTotalCost } from "../../data/progression.js";
import MenuNavigator from "./MenuNavigator.js";
import "../styles/ui.css";

export default class LevelUpUI {
    constructor() {
        this.isOpen = false;
        this.player = null;
        this.pending = null; // attributes as they would be after confirming
        this._prevCursorLocked = false;

        this.rootEl = new UIElement("level-up-ui", { tag: "div", interactive: true, visible: false });
        this.rootEl.addClass("ds-root").addClass("ds-reinforce-overlay");
        this.rootEl.setHTML(`
            <div class="ds-panel ds-reinforce-panel">
                <div class="ds-rest-menu-title">Strengthen</div>
                <div class="ds-reinforce-grid">
                    <div class="ds-reinforce-list" data-ref="list"></div>
                    <div class="ds-reinforce-detail" data-ref="detail"></div>
                </div>
                <div class="ds-rest-menu-status" data-ref="status"></div>
            </div>
        `);
        const el = this.rootEl.getElement();
        this.refs = {
            list: el.querySelector('[data-ref="list"]'),
            detail: el.querySelector('[data-ref="detail"]'),
            status: el.querySelector('[data-ref="status"]'),
        };
        this.navigator = new MenuNavigator({ cols: 1, wrap: true, onBack: () => this.close() });
        game.UIManager?.addElement(this.rootEl);
    }

    open(player) {
        if (this.isOpen || !player) return;
        this.isOpen = true;
        this.player = player;
        this.pending = { ...player.stats.levels };
        this._prevCursorLocked = game.Input.cursorLocked;
        this.rootEl.show();
        pushInputContext(INPUT_CONTEXTS.MENU);
        const kbm = game.Input.getInputMode() === "kbm";
        if (kbm) game.Input.setCursorLocked(false);
        game.UIManager.setCursorVisible(kbm);
        this.render(0);
    }

    close() {
        if (!this.isOpen) return;
        this.isOpen = false;
        this.player = null;
        this.pending = null;
        this.navigator.clearListeners();
        this.rootEl.hide();
        popInputContext();
        const kbm = game.Input.getInputMode() === "kbm";
        if (kbm) game.Input.setCursorLocked(this._prevCursorLocked);
        game.UIManager.setCursorVisible(kbm && !this._prevCursorLocked);
    }

    _change(attribute, amount, index) {
        const next = { ...this.pending, [attribute.key]: this.pending[attribute.key] + amount };
        if (next[attribute.key] < this.player.stats.levels[attribute.key]) return; // can't go below the current value
        if (next[attribute.key] > MAX_ATTRIBUTE) {
            this.refs.status.textContent = `${attribute.label} is at its maximum.`;
            return;
        }
        if (getTotalCost(this.player.stats.levels, next) > this.player.memories) {
            this.refs.status.textContent = "Not enough Memories.";
            return;
        }
        this.pending = next;
        this.render(index);
    }

    _confirm() {
        if (getTotalCost(this.player.stats.levels, this.pending) === 0) {
            this.refs.status.textContent = "Raise an attribute first.";
            return;
        }
        if (!this.player.levelUp(this.pending)) return;
        this.pending = { ...this.player.stats.levels };
        this.render(0, `Reached level ${getPlayerLevel(this.pending)}.`);
    }

    render(focusIndex = 0, status = null) {
        const { levels } = this.player.stats;
        this.refs.list.innerHTML = "";

        const items = ATTRIBUTES.map((attribute, index) => {
            const value = this.pending[attribute.key];
            const row = document.createElement("button");
            row.type = "button";
            row.className = "ds-rest-option ds-level-row";
            row.innerHTML = `
                <span>${attribute.label}</span>
                <span class="ds-level-value">
                    <span class="ds-level-step" data-step="-1">&minus;</span>
                    <span class="${value > levels[attribute.key] ? "ds-stat-up" : ""}">${value}</span>
                    <span class="ds-level-step" data-step="1">+</span>
                </span>
            `;
            for (const step of row.querySelectorAll("[data-step]")) {
                step.addEventListener("click", (e) => {
                    e.stopPropagation(); // the row's own click would raise the attribute too
                    this._change(attribute, Number(step.dataset.step), index);
                });
            }
            this.refs.list.appendChild(row);
            return {
                el: row,
                onFocus: () => { this.refs.status.textContent = attribute.hint; },
                onLeft: () => this._change(attribute, -1, index),
                onRight: () => this._change(attribute, 1, index),
                onConfirm: () => this._change(attribute, 1, index),
            };
        });

        for (const [label, action] of [["Confirm", () => this._confirm()], ["Leave", () => this.close()]]) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "ds-rest-option";
            button.textContent = label;
            this.refs.list.appendChild(button);
            items.push({ el: button, onFocus: () => { this.refs.status.textContent = ""; }, onConfirm: action });
        }

        this._renderDetail();
        this.navigator.setItems(items, focusIndex);
        this.refs.status.textContent = status ?? ATTRIBUTES[focusIndex]?.hint ?? "";
    }

    _renderDetail() {
        const { player, pending } = this;
        const now = player.stats.levels;
        const level = getPlayerLevel(now);
        const nextLevel = getPlayerLevel(pending);
        const cost = getTotalCost(now, pending);
        const before = player.getCalculatedStats(now);
        const after = player.getCalculatedStats(pending);
        const attack = player.inventory.getCombatStats(now).attackPower;
        const nextAttack = player.inventory.getCombatStats(pending).attackPower;

        const row = (label, from, to = from) => `
            <div class="ds-stat-row">
                <span class="ds-stat-label">${label}</span>
                <span class="ds-stat-val">${from}${to !== from ? ` &rarr; <span class="ds-stat-up">${to}</span>` : ""}</span>
            </div>`;
        const tooExpensive = getLevelCost(nextLevel) > player.memories - cost;
        this.refs.detail.innerHTML = `
            ${row("Level", level, nextLevel)}
            ${row("Memories", player.memories)}
            ${row("Cost", cost)}
            <div class="ds-stat-row">
                <span class="ds-stat-label">Next level costs</span>
                <span class="ds-stat-val ${tooExpensive ? "ds-cost-insufficient" : ""}">${getLevelCost(nextLevel)}</span>
            </div>
            ${row("Max HP", before.maxHealth, after.maxHealth)}
            ${row("Max Stamina", before.maxStamina, after.maxStamina)}
            ${row("R-Hand Attack", attack, nextAttack)}
        `;
    }

    update() {
        if (this.isOpen) this.navigator.update();
    }

    destroy() {
        this.close();
        this.navigator.destroy();
        game?.UIManager?.removeElement(this.rootEl);
    }
}
```

- [x] Append to `Game/ui/styles/ui.css`:

```css
.ds-level-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.ds-level-value {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 84px;
    justify-content: space-between;
}

.ds-level-step {
    padding: 0 6px;
    color: #a1a1aa;
}

.ds-level-step:hover { color: #ffffff; }
```

### Task 3.5: The Spirit

- [x] In `BlacksmithNPC.js`, rename the `reinforceUI` constructor parameter and property to `menuUI` (it's used three times in the class). Add this line after it, and use `this.promptText` in the prompt:

```js
        this.promptText = options.promptText ?? "Reinforce Weapon";
```

- [x] In the same file, move the material block of `_spawnModel()` (the `root.traverse` under the "Warm weathered bronze" comment) into a new method `_applyMaterials(root)`. Call it at the old place.
- [x] Create `Game/entities/SpiritNPC.js`:

```js
import * as THREE from "three";
import BlacksmithNPC from "./BlacksmithNPC.js";

const HOVER_HEIGHT = 0.22;

export default class SpiritNPC extends BlacksmithNPC {
    constructor(scene, position, screenBanner, levelUpUI, options = {}) {
        super(scene, position, screenBanner, levelUpUI, { interactRadius: 1.8, promptText: "Strengthen", ...options });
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

    update(dt, player) {
        super.update(dt, player);
        this._time += dt;
        const y = this.position.y + HOVER_HEIGHT + Math.sin(this._time * 1.4) * 0.07;
        this.model?.setPosition(this.position.x, y, this.position.z);
    }
}
```

### Task 3.6: Wire it into `MainLoop.js`

- [x] Import `SpiritNPC` and `LevelUpUI`. Add `export let levelUpUI = null;`, then destroy it and set it to `null` in `cleanupActiveLoop()`, like `reinforceUI`.
- [x] Add `levels: { ...player.stats.levels },` to `prevSnapshot`. Where the snapshot is restored, add `player.applyLevels(prevSnapshot.levels);`.
- [x] After `reinforceUI = new WeaponReinforceUI();`, add `levelUpUI = new LevelUpUI();` and `let spiritNpc = null;`.
- [x] Change the `interactRadius` of `rest_f05` from `2.5` to `1.9`. The Echo and the Spirit are 3.75 m apart, so their prompts would otherwise overlap.
- [x] After the blacksmith in the world branch:

```js
        spiritNpc = await SpiritNPC.spawn(
            scene,
            markerPos("NPC_SPIRIT_LEVELUP", Vector3(6.875, 0.09, -8.75)),
            screenBanner,
            levelUpUI,
            { yaw: 0 }
        );
```

- [x] After the Echo in the greybox branch:

```js
        spiritNpc = await SpiritNPC.spawn(scene, Vector3(5, 0, 5.5), screenBanner, levelUpUI, { yaw: -Math.PI * 0.75 });
```

- [x] Update it next to the others: `levelUpUI?.update(dt)` after `reinforceUI?.update(dt)`, and both `spiritNpc?.update(dt, player)` and `spiritNpc?.updateHeadLookAt(dt, player)` after the blacksmith's.
- [x] At the start of the death flow, just before the "YOU DIED" banner, add `reinforceUI?.close();` and `levelUpUI?.close();`, so a menu never stays open over a dead player.

### Phase 3 checks

`npx vite build` must pass. Then, in the world scene:

1. Walk to the Spirit next to the camp's Echo. **Expected:** a floating violet figure, and the prompt "[E] Strengthen". Only one prompt shows at any point between it and the Echo.
2. Open the menu. Raise and lower attributes with the arrow keys, the mouse (− and +), and a controller. **Expected:** the preview shows the new level, cost, HP, stamina and attack. You can't go below your current values or spend more than you have.
3. Leave without confirming. **Expected:** nothing changed.
4. Raise Vigor and Strength and confirm. **Expected:** Memories go down, the HP bar gets longer, and the Status screen shows the new level.
5. Hit the training dummy before and after raising Strength by a few points. **Expected:** the damage number goes up.
6. Fast travel to the greybox and back. **Expected:** levels, HP and stamina are kept.
7. Reinforce a weapon at the blacksmith. **Expected:** it works as before.

**Stop here for review.**

---

## Phase 4: Losing memories on death

**Status:** IN REVIEW
**Also read:** `Game/entities/LootOrb.js`

**Rules:** dying drops every carried Memory. Boss souls, items, levels and upgrades are kept. Only one drop exists at a time: dying again removes the old one, even if the player carries nothing. Resting and fast travel don't affect it.

### Task 4.1: Take the memories

- [x] In `Player.js`, after `spendMemories()`, add:

```js
    /** Take every carried memory; returns how many there were. */
    loseMemories() {
        const amount = this.memories;
        this.memories = 0;
        if (amount > 0) game?.Event?.fire("player:memoriesChanged", this.memories);
        return amount;
    }
```

### Task 4.2: The drop

- [x] Create `Game/entities/MemoryDrop.js`:

```js
import { game } from "../scripts/Game.js";
import LootOrb from "./LootOrb.js";

export default class MemoryDrop extends LootOrb {
    constructor(scene, position, amount, onRecovered) {
        super(scene, position, []); // no items: pickUp() is replaced below
        this.amount = amount;
        this.onRecovered = onRecovered;
        this._coreMat.color.set(0x9cc4ff);
        this._haloMat.color.set(0x5b8cff);
        this.group.scale.setScalar(1.5);
    }

    _promptText() {
        const key = game.Input.getInputMode() === "controller" ? "[A]" : "[E]";
        return `${key} Recover lost Memories`;
    }

    pickUp(player) {
        player.addMemories(this.amount);
        this.remove();
        this.onRecovered?.();
    }
}
```

It adds itself to `scene.lootOrbs` through `LootOrb`, so the existing loop in `MainLoop.js` already updates it and handles the prompt.

### Task 4.3: The safe spot and the lost memories

- [x] Create `Game/scripts/core/LostMemories.js`:

```js
import { Vector3 } from "../../../Engine/Util/Math.js";
import { STATES } from "../../entities/Character.js";
import MemoryDrop from "../../entities/MemoryDrop.js";

const SAFE_DELAY = 5; // seconds before death
const SAMPLE_INTERVAL = 0.25;
const TELEPORT_DISTANCE = 8; // further than this between two samples means respawn or fast travel

/** Remembers where the player last stood on the ground about 5 seconds ago. */
export class SafeSpotTracker {
    constructor() {
        this.samples = [];
        this.time = 0;
        this.nextSample = 0;
    }

    update(dt, player) {
        this.time += dt;
        if (this.time < this.nextSample) return;
        this.nextSample = this.time + SAMPLE_INTERVAL;
        if (player.state === STATES.DEAD || !player.cc?.grounded) return;

        const p = player.model.getPosition();
        const last = this.samples[this.samples.length - 1];
        if (last && Math.hypot(p.x - last.x, p.z - last.z) > TELEPORT_DISTANCE) this.samples = [];
        this.samples.push({ time: this.time, x: p.x, y: p.y, z: p.z });
        // keep exactly one sample that is at least SAFE_DELAY old
        while (this.samples.length > 1 && this.samples[1].time <= this.time - SAFE_DELAY) this.samples.shift();
    }

    get spot() {
        return this.samples[0] ?? null;
    }
}

// Module state, so the memories survive fast travel, which rebuilds the scene
let lost = null; // { sceneName, amount, x, y, z }
let drop = null;

/** Take the player's memories at the moment of death. Anything still lying around is gone for good. */
export function loseMemories(scene, player, tracker) {
    drop?.remove();
    drop = null;
    lost = null;
    const spot = tracker.spot ?? player.respawnPoint;
    const amount = player.loseMemories();
    if (amount > 0) lost = { sceneName: scene.name, amount, x: spot.x, y: spot.y, z: spot.z };
}

/** Put the orb in the scene if the lost memories belong to it. Call after respawning and after building a scene. */
export function placeLostMemories(scene, screenBanner) {
    if (!lost || lost.sceneName !== scene.name) return;
    drop = new MemoryDrop(scene, Vector3(lost.x, lost.y, lost.z), lost.amount, () => {
        lost = null;
        drop = null;
        screenBanner?.showBanner("MEMORIES RECOVERED", "bonfire", 2.2);
    });
}
```

**Why only grounded samples:** falling off the map would otherwise leave the Memories in mid-air or below the world.

### Task 4.4: Wire it into `MainLoop.js`

- [x] Import `SafeSpotTracker`, `loseMemories` and `placeLostMemories`.
- [x] Just before `playerHUD = new PlayerHUD(player);`:

```js
    placeLostMemories(scene, screenBanner);
    const safeSpots = new SafeSpotTracker();
```

- [x] After `player.controls.update(dt);`, add `safeSpots.update(dt, player);`.
- [x] In the death flow, just before the "YOU DIED" banner, add `loseMemories(scene, player, safeSpots);`.
- [x] Right after `player.respawn();`, add `placeLostMemories(scene, screenBanner);`.

### Phase 4 checks

`npx vite build` must pass. Then, in the world scene:

1. Note your Memories, walk for 10 seconds, and die to a knight. **Expected:** the counter drops to 0 with a loss number.
2. Go back. **Expected:** a blue orb, larger than item loot, where you were about 5 seconds before dying. "[E] Recover lost Memories" returns the full amount and shows "MEMORIES RECOVERED".
3. Die by falling off the map. **Expected:** the orb is on solid ground near the edge, within reach.
4. Die, rest at an Echo, and fast travel to the greybox and back. **Expected:** the orb is still there.
5. Die, then die again before recovering. **Expected:** the first orb is gone for good. If you carried Memories the second time, they're at the new spot.
6. Die with 0 Memories and no orb left. **Expected:** no orb and no errors.

**Stop here for review.**

---

## Risks

| What could go wrong | Look at first |
| :--- | :--- |
| Fights are too hard or too easy | The values in Task 2.1. They're balanced by simulation, not by playing. |
| An enemy jitters at a corner | `_updateProgress()` in `EnemyNavigator`. Log `stuckTime` and `tries`. |
| Enemies get stuck once the Lower Kingdom has them | The furniture there is tighter than its navmesh. About 1 in 8 trips got stuck in testing. Widen the navmesh margin in Blender before spawning enemies there. |
| Enemies walk into gates or doors that a teammate closes by script | The navmesh doesn't know about moving doors. Enemies sidestep at them but won't find another way. |
| The head still twitches after Phase 2 | Check whether the body is steady first. If it is, look at the order in the render callback: `hurtAnimator.update()` and `updateHeadLookAt()` both change the Head bone. |
| HP or stamina are wrong after travel | `applyLevels()` must run after the new `Player` exists, and `default_config.json` must still show 10 for every level. |

## Assumptions

- The elite forest knight keeps sharing the Hollow Knight config until elites get their own stats.
- The Spirit uses the Orin model as a placeholder, like the blacksmith and the Echo.
- 40 is the cap for each attribute, which gives 550 HP and 400 stamina at most.

## Clarifications

None yet.

## Deviations

- Phase 1: none in the design. Later animation commits had changed `EnemyAI.js` (stagger, stun and victim clips); the Phase 1 edits did not conflict with them.
- Phase 3 review changes (user request): raising max HP no longer raises current HP (fast travel still arrives at full HP); the level menu has no Leave button (Q or B closes it) and Confirm sits at the bottom; levelling and reinforcing ask for confirmation (`ui/menu/ConfirmPrompt.js`); the −/+ spans need the `ui` class so the pointer-locked cursor can click them.
- Phase 3: the greybox Spirit is at (-5, 0, 5.5) instead of (5, 0, 5.5), because a test ramp added after the plan was written covers the original spot.
- Phase 2: the code blocks applied as written, with attribution tags added. After review, the user asked for varied openers: `_pickOpenerMove()` no longer checks `maxRange`, and `_updateChase()` keeps a `nextOpener` and closes to its range before swinging.

## After the last phase

Once the user confirms Phase 4, set this plan to `DONE` and update the handoff:

- **`SKILL.md` Section 1:** add pathfinding and the new enemy behaviour, levelling up, and losing memories on death.
- **`next_targets_roadmap.md`:** mark Milestone 2 and the enemy navmesh part of Milestone 6 as complete.
- **`known_issues_and_fixes.md`:** add the Lower Kingdom navmesh margin from the Risks table.
- **`architecture_and_gotchas.md`:** add `scene.nav` and the one-search-per-tick budget, that enemy tuning lives in `EnemyConfigSchema.js`, that `levels` is in `prevSnapshot`, and that lost memories are module state in `LostMemories.js`.
