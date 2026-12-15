# Bugfix and Stability Plan

- **Status:** IN PROGRESS
- **Target:** Roadmap Milestone 1
- **Written against:** `feat/upgrades-and-group-ai` at `a4c7691`
- **Issues file:** `.agents/issues/BUGFIX_STABILITY_ISSUES.md` (create only when escalating)

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Dead colliders, falling out of the world, resting i-frames | No | DONE |
| 2 | Enemies walk home after losing the player | No | DONE |
| 3 | Enemy death animation and loot notification | No | DONE |
| 4A | Forest FPS drops and see-through leaves | No | DONE |
| 4B | Striped terrain and shadows that follow the player | No | DONE |
| 5 | Scene cleanup on travel, helper fixes, bundle splitting | **Yes, ask first** | IN REVIEW |

Follow `.claude/CLAUDE.md`. Stop for review after every phase. 4A and 4B count as separate phases.

---

## Goal

After this plan, the player will notice that:

- Dead enemies no longer block movement.
- Falling off the map kills them instead of dropping them forever.
- Nothing can hurt them while they rest.
- Enemies that lose them walk back to their post and heal.
- Killed enemies collapse and fade, and dropped loot is announced.
- Looking across the forest no longer drops the frame rate.
- Tree leaves are solid from every angle, and the ground has no striped pattern.
- Shadows work in Castle Town and the courtyard, not only in the Forest.
- Repeated fast travel doesn't steadily use more GPU memory.

## Non-goals

Don't add or change any of these:

- New enemy types, elite stats, bosses, levelling, saving, audio or pathfinding.
- Combat balance: damage, stamina, timings and ranges stay as they are.
- The map files, Blender assets or `Orin.glb`. Phase 4A fixes the foliage materials in code after loading, not in the files.
- Enemy leash rules. Phase 2 changes what happens **after** an enemy leashes, not when.

## Context

**Read before starting:** `Game/entities/Enemy.js`, `Game/entities/EnemyAI.js`, `Game/scripts/core/MainLoop.js`, and `.agents/skills/soulslike-dev-handoff/references/architecture_and_gotchas.md`. Each phase lists any other files it needs.

**This plan replaces the suggested fixes in `known_issues_and_fixes.md`.** Several of those were incomplete:

| Handoff suggestion | What this plan does, and why |
| :--- | :--- |
| Kill plane at `y = -95` | Uses `-70`. The lowest collider in the final map is at `-52.7`, so `-95` only makes the fall longer. |
| Kill with `takeDamage(99999)` | Adds `player.kill()`. `takeDamage()` returns 0 during i-frames, so rolling off a ledge would not kill. |
| Make the shadow area follow the player | Also fades shadows out underground. The Lower Kingdom is outside today's shadow area, so it's fully lit. Its ceilings would otherwise block the sun and darken it. |
| Nothing about shadow stripes | Adds `normalBias`. Today's `bias` alone leaves stripes on sloped ground. |
| Dispose everything in the old scene | Skips anything owned by the asset cache. Cloned models share geometry and materials with it, and with the next scene. |
| `manualChunks` | Uses `codeSplitting`, its replacement in this project's Vite 8. |

**Attribution tags:** most code blocks below leave out their tags to stay readable. Add them as described under "Attribution tags" in `.claude/CLAUDE.md`, each with a `prompt:` line describing what the task asks for.

**Gotchas that apply:**

- `PlayerCombat.cancelAttack()` sets `player.invulnerable = false`. Always set `invulnerable = true` **after** calling it.
- `Character.setState()` and `setActState()` do nothing once the state is `DEAD`.
- `MainLoop`'s update skips everything after the `hitstopTimer` check during hitstop. That's fine for all code in this plan.
- `PhysicalObject.setPosition()` and `setRotation()` update both the mesh and the Rapier body. Don't write to `model.root.position` directly.

**Useful while testing:**

- The game starts in the greybox. Rest at its Memory Echo and choose Fast Travel to reach the Forest.
- `]` toggles the debug overlay, which shows colliders, hurtboxes and an `I-FRAMES: ACTIVE / off` status.
- To reach the courtyard or Guard Hall quickly, temporarily set `activated: true` on `rest_c05` and `rest_l05` in `MEMORY_ECHO_DESTINATIONS` (`MainLoop.js`). **Undo this before the phase is committed.**

**Expected build output:** until Phase 5, `npx vite build` prints three `IMPORT_IS_UNDEFINED` warnings from `ThreeHelpers.js` and a chunk-size warning. Exit code 0 with only those is a pass.

## Engine changes

All are in Phase 5. Ask the user before making them.

| # | File and function | Change | Reason | Used by | Applied |
| :--- | :--- | :--- | :--- | :--- | :--- |
| E1 | `Engine/Util/ThreeHelpers.js`, `disposeObject()` | Replace the body and add an options argument | Calls `THREE.disposeObject`, which doesn't exist, so it throws | Nothing yet. Phase 5 is the first use. | Yes |
| E2 | Same file, `worldToScreen()` | Replace the body | Calls a function that doesn't exist | Nothing | Yes |
| E3 | Same file, `screenToWorld()` | Replace the body | Calls a function that doesn't exist | Nothing | Yes |

Exact code is in Task 5.1.

---

# Phase 1: Dead colliders, falling and resting

**Status:** DONE

**Files:** `Game/entities/Enemy.js`, `Game/entities/TargetDummy.js`, `Game/entities/Player/Player.js`, `Game/entities/MemoryEcho.js`, `Game/scenes/WorldScene.js`, `Game/scenes/GreyboxScene.js`, `Game/scripts/core/MainLoop.js`

### Task 1.1: Turn off colliders on dead enemies

**Cause:** `Enemy.die()` hides the model and disables its hurtboxes, but its Rapier capsule stays solid. The target dummy has the same bug.

- [x] In `Enemy.js`, add this method above `die()`:

```js
_setColliderEnabled(enabled) {
    this.model?.collider?.setEnabled?.(enabled);
}
```

- [x] In `die()`, return immediately if `this.isDead` is already true, so rewards can't be given twice.
- [x] In `die()`, call `this._setColliderEnabled(false)` after `this.hurtboxRig.enabled = false`.
- [x] In `resetToSpawn()`, call `this._setColliderEnabled(true)` after `this.hurtboxRig.enabled = true`.
- [x] In `TargetDummy.js`, call `dummy.collider?.setEnabled?.(false)` where `dummy.takeDamage` sets `hurtboxRig.enabled = false`. Call it with `true` where the respawn code in `scene.bindToUpdate` sets it back to `true`.

Verified: with Rapier 0.21, a disabled collider no longer blocks a character controller or raycasts, and re-enabling it restores both.

### Task 1.2: Give the player one death path

**Cause:** the death code is duplicated in `Player.takeDamage()`, and there's no way to kill an invulnerable player.

- [x] In `Player.js`, add these methods above `takeDamage()`:

```js
_enterDeath() {
    this.setActState(ACT_STATES.IDLE); // must run before DEAD, which locks both states
    this.setState(STATES.DEAD);
    this.controls?.combat?.cancelAttack();
    if (this.hurtboxRig) this.hurtboxRig.enabled = false;
}

/** Unconditional death that ignores i-frames and guarding (falling out of the world, scripted deaths). */
kill() {
    if (this.state === STATES.DEAD) return;
    this.health = 0;
    this._enterDeath();
}
```

- [x] In `takeDamage()`, replace the four duplicated lines in **both** `if (this.health <= 0)` blocks with `this._enterDeath();`. Keep each block's `return chipDamage;` or `return amount;`.

### Task 1.3: Add a kill plane

- [x] In `createWorldScene()`, set `scene.killPlaneY = -70;` just after `scene.getMarker` is assigned.
- [x] In `createGreyboxScene()`, set `scene.killPlaneY = -15;` before returning the scene.
- [x] In `MainLoop.js`, inside `scene.bindToUpdate`, add this after the `scene.updateLevelCulling` block:

```js
const killPlaneY = scene.killPlaneY ?? -70;
if (player.state !== STATES.DEAD && player.model.getPosition().y < killPlaneY) {
    player.kill();
}
```

- [x] In the `for (const enemy of scene.enemies ?? [])` loop just below, after `enemy.update(dt, player)`, call `enemy.die(null)` if the enemy isn't dead and its `model.getPosition().y` is below `killPlaneY`. Passing `null` means no reward. The enemy returns at the next rest or player death.

The existing "YOU DIED" block handles the rest. `respawn()` already resets falling speed.

### Task 1.4: Make resting safe

**Cause:** `_playPrayAnimation()` grants invulnerability, but `_playRestAnimation()` doesn't.

All changes are in `MemoryEcho.js`:

- [x] In `_playRestAnimation()`, set `player.invulnerable = true;` immediately before `player.setActState(ACT_STATES.IDLE);`. This must come after `cancelAttack()`.
- [x] In `_standUpFromRest()`, set `player.invulnerable = false;` in the `Rest_Up` finished callback. In the early-return branch, do the same inside an `if (player)` check, because `player` can be null there.
- [x] In `_completeFastTravel()`, set `player.invulnerable = false;` next to the final `this._resting = false;` (the same-scene path). The cross-scene path creates a new `Player`, so it needs nothing.

### Phase 1 checks

- [x] `npx vite build` exits with code 0.

In-game:

1. **Greybox, kill the Hollow Knight, then walk through where it died.** Nothing blocks you.
2. **Kill the target dummy and walk through its spot before it returns.** Nothing blocks you. It's solid again after about 2.5 seconds.
3. **Rest, then walk into the revived Hollow Knight.** It's solid again.
4. **Walk off the edge of the greybox floor.** "YOU DIED" appears after a short fall, and you respawn at the Memory Echo, able to move.
5. **Roll off the edge.** Same result.
6. **Turn on the debug overlay and rest.** `I-FRAMES: ACTIVE` shows from kneeling until you finish standing, then changes to `off`.
7. **Fast travel to the Forest, take a hit, and die to an enemy.** Damage and death still work normally, including while blocking.

**Stop here for review.**

---

# Phase 2: Enemies return home

**Status:** DONE

**Files:** `Game/entities/EnemyAI.js`, `Game/data/enemies/EnemyConfigSchema.js`, `Game/ui/hud/EnemyHPBar.js`. Read `Game/entities/EnemyGroupCoordinator.js`, but don't change it.

### Design

When the player gets farther than `leashRange`, the enemy enters a new `RETURN_HOME` state and jogs in a straight line to `enemy.spawnPos`.

| While returning | Result |
| :--- | :--- |
| Player is within `aggroRange` and visible | Fight again, using the same rules as `IDLE` |
| Within 0.6 m of home | Refill health, stamina, poise and posture, then go `IDLE` |
| Player is more than 40 m away | `enemy.resetToSpawn()` immediately, since the player can't see it clearly |
| No progress for 2 seconds and player is more than `aggroRange + 4` away | `enemy.resetToSpawn()`. This handles walls, because there's no pathfinding yet. |
| No progress, but the player is closer than that | Keep trying. Never teleport near the player. |

The coordinator needs no change: `RETURN_HOME` isn't in its `AGGRO_STATES`, so it already removes these enemies' attack tokens.

### Task 2.1: Add the state and settings

- [x] In `EnemyConfigSchema.js`, add `returnSpeed: 3.1,` after `chaseSpeed` in `DEFAULT_ENEMY_CONFIG.ai`. All enemies inherit it.
- [x] In `EnemyAI.js`, add `RETURN_HOME: "return_home",` to `AI_STATES`.
- [x] In the constructor, add `this._homeBestDist = Infinity;` and `this._homeStuckTimer = 0;`. Reset both to the same values in `reset()`.

### Task 2.2: Share the aggro check

- [x] Add a method `_tryAggro(dist, enemyPos, playerPos, playerModel)` that returns a boolean. Move the aggro logic from the `IDLE` branch of `update()` into it: the range and line-of-sight test, then the choice between `CIRCLE_WAIT`, `_enterStrafe()` and `CHASE`. Return `true` if the enemy aggroed.
- [x] Use it in the `IDLE` branch. If it returns `false`, keep the existing idle state and animation. Behaviour there must not change.

### Task 2.3: Implement the return

- [x] Replace the body of the leash check in `update()`, and exclude the new state from its condition:

```js
if (
    this.aiState !== AI_STATES.IDLE &&
    this.aiState !== AI_STATES.RETURN_HOME &&
    dist > this.aiCfg.leashRange
) {
    this.coordinator?.releaseToken(this.enemy, 0);
    this.aiState = AI_STATES.RETURN_HOME;
    this._homeBestDist = Infinity;
    this._homeStuckTimer = 0;
}

if (this.aiState === AI_STATES.RETURN_HOME) {
    this._updateReturnHome(dt, vel, dist, enemyPos, playerPos, player.model);
    return;
}
```

- [x] Add the method:

```js
_updateReturnHome(dt, vel, dist, enemyPos, playerPos, playerModel) {
    if (this._tryAggro(dist, enemyPos, playerPos, playerModel)) {
        this._applyPhysics(dt, vel);
        return;
    }

    const home = this.enemy.spawnPos;
    const dx = home.x - enemyPos.x;
    const dz = home.z - enemyPos.z;
    const homeDist = Math.hypot(dx, dz);

    if (homeDist <= 0.6) {
        this._arriveHome();
        this._applyPhysics(dt, vel);
        return;
    }

    if (homeDist < this._homeBestDist - 0.25) {
        this._homeBestDist = homeDist;
        this._homeStuckTimer = 0;
    } else {
        this._homeStuckTimer += dt;
    }

    const stuckAndUnseen = this._homeStuckTimer > 2.0 && dist > (this.aiCfg.aggroRange ?? 10.5) + 4;
    if (dist > 40 || stuckAndUnseen) {
        this.enemy.resetToSpawn(); // also resets this AI; don't apply movement afterwards
        return;
    }

    const speed = this.aiCfg.returnSpeed ?? 3.1;
    vel.x = (dx / homeDist) * speed;
    vel.z = (dz / homeDist) * speed;
    this._rotateToward(Math.atan2(dx, dz), dt);
    this.enemy.setState(STATES.JOG);
    this._playJog(0.18);
    this._applyPhysics(dt, vel);
}
```

- [x] Add `_arriveHome()`. It does the following:
  - Set `enemy.health`, `stamina`, `poise` and `posture` to their maximums, using the same expressions as `Enemy.resetToSpawn()`.
  - Set `enemy.staminaExhausted = false`, `enemy.recentDamage = 0` and `this.staminaResetTimer = 0`.
  - Set `aiState` to `IDLE` and the enemy state to `STATES.IDLE`, then call `_playIdle(0.2)`.

### Task 2.4: Hide the health bar of returning enemies

- [x] In `EnemyHPBar.update()`, `isAggro` is currently true for every state except `"idle"`. Also exclude `"return_home"`. The bar still shows when the enemy is locked on or was recently hit.

### Phase 2 checks

- [x] `npx vite build` exits with code 0.

In-game:

1. **Greybox: aggro the Hollow Knight, damage it, and sprint to the far corner.** Once you're about 22 m away, it turns around and jogs to where it started, instead of stopping.
2. **Let it get home, then return.** It's back at its post with full health.
3. **Approach it while it's walking home.** It attacks you again from about 10 m.
4. **Forest: aggro the first pair and run back to camp.** Both return, without getting stuck or stacking on each other.
5. **Run far away, past the fog, and return.** They're at their posts.
6. **Fight a group normally.** At most two attack at once and the others circle, as before.

**Stop here for review.**

---

# Phase 3: Death animation and loot notification

**Status:** DONE

**Files:** `Game/entities/Enemy.js`, `Game/ui/hud/ScreenBanner.js`, `Game/ui/styles/ui.css`

### Design

A killed enemy stops being solid or hittable immediately (Phase 1), then plays a 1.6 second death:

| Time | What happens |
| :--- | :--- |
| 0 to 0.65 s | Falls over, away from the attacker |
| 0.65 to 1.0 s | Lies still |
| 1.0 to 1.6 s | Fades out, then is hidden |

If `config.animations.death` names a clip the model has, play that clip instead of the code-driven fall. No enemy has one yet.

Rewards are still given at the moment of death, not after the animation.

### Task 3.1: Animate the death

All changes are in `Enemy.js`.

- [x] Above the class, add: `const DEATH = Object.freeze({ fall: 0.65, fadeStart: 1.0, end: 1.6, angle: 1.4, lift: 0.18 });`
- [x] In the constructor, add `this._death = null;` and `this._fadeMaterials = null;`.
- [x] In `die()`, remove the code that sets `model.root.visible = false`, and call `this._beginDeath(attacker);` in its place.
- [x] Add these methods:

```js
_beginDeath(attacker) {
    const model = this.model;
    if (!model?.root) return;

    const clip = this.config.animations?.death;
    const useClip = Boolean(clip && model.hasAnimation(clip));
    if (useClip) model.playOnce(clip, 0.1);
    else this.ai._playIdle(0.15);

    // Fall away from the attacker: backward if they're in front, forward if they're behind
    const pos = model.getPosition();
    const yaw = this.ai.facingYaw;
    let direction = -1; // negative pitch = backward
    if (attacker?.model) {
        const a = attacker.model.getPosition();
        const facing = Math.sin(yaw) * (a.x - pos.x) + Math.cos(yaw) * (a.z - pos.z);
        if (facing < 0) direction = 1;
    }
    model.root.rotation.order = "YXZ";
    this._death = { time: 0, yaw, direction, useClip, x: pos.x, y: pos.y, z: pos.z, fading: false };
}

_updateDeath(dt) {
    const d = this._death;
    if (!d) return;
    d.time += dt;

    if (!d.useClip) {
        const t = Math.min(1, d.time / DEATH.fall);
        const eased = t * t; // accelerates like a fall
        this.model.setRotation(d.direction * DEATH.angle * eased, d.yaw, 0);
        this.model.setPosition(d.x, d.y + DEATH.lift * eased, d.z); // keeps the body above the ground
    }

    if (d.time >= DEATH.fadeStart) {
        if (!d.fading) {
            d.fading = true;
            this._setFading(true);
        }
        const k = Math.min(1, (d.time - DEATH.fadeStart) / (DEATH.end - DEATH.fadeStart));
        for (const f of this._fadeMaterials) f.material.opacity = f.opacity * (1 - k);
    }

    if (d.time >= DEATH.end) {
        this.model.root.visible = false;
        this._death = null;
    }
}

_setFading(active) {
    if (!this._fadeMaterials) {
        if (!active) return;
        // Clone on first use: materials may be shared with the player or the asset cache
        this._fadeMaterials = [];
        this.model.root.traverse((child) => {
            if (!child.isMesh || !child.material) return;
            const list = Array.isArray(child.material) ? child.material : [child.material];
            const clones = list.map((m) => m.clone());
            child.material = Array.isArray(child.material) ? clones : clones[0];
            for (const material of clones) {
                this._fadeMaterials.push({ material, opacity: material.opacity, transparent: material.transparent });
            }
        });
    }
    for (const f of this._fadeMaterials) {
        f.material.transparent = active ? true : f.transparent;
        f.material.opacity = f.opacity;
        f.material.needsUpdate = true; // three.js needs this when `transparent` changes
    }
}
```

- [x] In `update()`, call `this._updateDeath(dt);` as the first line inside `if (this.isDead)`.
- [x] In `resetToSpawn()`, before making the model visible, set `this._death = null;` and call `this._setFading(false);`. The existing `ai.reset()` call already clears the rotation and restarts the idle animation.

Verified: with rotation order `YXZ`, negative pitch moves the head backward.

### Task 3.2: Announce loot

- [x] In the drops loop in `Enemy.die()`, compare `attacker.inventory.getQuantity(drop.itemId)` before and after `addItem()`. If it increased, fire this event:

```js
game.Event?.fire("loot:acquired", {
    itemId: drop.itemId,
    name: attacker.inventory.getItem(drop.itemId)?.name ?? drop.itemId,
    qty: gained,
});
```

Comparing quantities avoids announcing items lost to a full stack. Don't fire this from `Inventory.addItem()`, because that also runs for starting items.

- [x] In `ScreenBanner.js`, add `<div class="ds-loot-list" data-ref="lootList"></div>` after the interact prompt, and add `lootList` to `this.refs`.
- [x] Add `showLootToast({ itemId, name, qty = 1 })`:
  - Keep active notifications in `this._lootToasts`, a `Map` from `itemId` to `{ el, textEl, qty, timer }`.
  - If that item is already showing, add to its `qty` and restart its timer, so a group of kills shows one line.
  - Otherwise, create a `div.ds-loot-toast` containing a `span` label reading `Item acquired` and a `span` for the text.
  - Show the text as `name`, or `name ×qty` when `qty > 1`. Set it with `textContent`, not `innerHTML`.
  - Each lasts 3 seconds.
- [x] In `update(dt)`, count down each timer. At 0.3 seconds or less, add the class `ds-leaving`. At 0, remove the element and its map entry. If the item drops again while leaving, remove `ds-leaving`.
- [x] In the constructor, subscribe with `this._offLoot = game.Event?.on("loot:acquired", (loot) => this.showLootToast(loot));`. In `destroy()`, call `this._offLoot?.();` and clear the map. Without this, each fast travel would leave an extra listener.
- [x] In `ui.css`, add after the `.ds-interact-prompt.ds-visible` rule:

```css
.ds-loot-list {
    position: fixed;
    left: 50%;
    bottom: 26%;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    pointer-events: none;
}

.ds-loot-toast {
    display: flex;
    align-items: baseline;
    gap: 12px;
    padding: 8px 20px;
    background: rgba(10, 10, 12, 0.9);
    border: 1px solid #71717a;
    color: #f4f4f5;
    font-family: "Times New Roman", Georgia, serif;
    font-size: 16px;
    letter-spacing: 0.05em;
    transition: opacity 0.3s ease;
    animation: dsFadeIn 0.2s ease;
}

.ds-loot-toast.ds-leaving {
    opacity: 0;
}

.ds-loot-label {
    font-size: 12px;
    color: #a1a1aa;
}
```

### Addendum 3A: Pick-up orbs and a closable popup (requested by the user after Task 3.2)

**Replaces the timed toast of Task 3.2.** Decisions made with the user:

- Enemy drops no longer go straight into the inventory. The enemy leaves a white glowing orb where it died.
- Walking within 1.8 m of an orb shows `[E] / [A] Pick up <item>`. Pressing interact picks it up.
- Each picked-up item opens a centred "Item acquired" popup. It stays until the player presses interact (`[E]` / `[A]`) again. While it is open, player input is paused (input context `MENU`). Enemies keep acting.
- Several items show one after another. Input stays paused until the last is closed.
- An orb that wasn't picked up disappears when its enemy respawns (`resetToSpawn()`).
- Memories are still awarded at death. Only item drops use orbs.

Tasks:

- [x] New `Game/entities/LootOrb.js`: white core and soft halo mesh (no real light, to avoid shader recompiles), bobbing. Built from the rolled drops. `update(dt, player, screenBanner)` shows the prompt and handles pick-up. `remove()` detaches and disposes it.
- [x] `Enemy.die()`: roll drops, then spawn a `LootOrb` at the death position (stored in `this._lootOrb`) instead of calling `addItem()`. `resetToSpawn()` removes it.
- [x] `MainLoop.js`: update `scene.lootOrbs` each frame. Close the popup when the player dies.
- [x] `ScreenBanner.js`: replace the toast with `showLootPopup()`, a queue, an interact-to-close check in `update()` using the `MENU` context, and cleanup in `destroy()`. Subscribers of `loot:acquired` are unchanged.
- [x] `ui.css`: replace the toast styles with popup styles.

### Phase 3 checks

- [x] `npx vite build` exits with code 0.

In-game:

1. **Kill the Hollow Knight from the front.** It falls backward, lies briefly, fades and disappears. You can walk through it the whole time.
2. **Kill one from behind.** It falls forward.
3. **Finish one with a riposte and one with a backstab.** The fall starts as the blade comes out, and your character finishes normally.
4. **While it's fading, look at your own character.** Orin doesn't fade.
5. **After a kill, a white glowing orb floats where the enemy died.** Walk within about 1.8 m. `[E] Pick up Memory Shard` shows (`[A]` on a controller).
5b. **Press interact.** The orb vanishes and a centred "Item acquired / Memory Shard" popup shows. You can't move until you press interact again to close it.
5c. **Kill two enemies, leave both orbs, then rest.** Both orbs are gone and both enemies are back.
6. **Rest immediately after a kill, while the body is still fading.** The enemy is back at its post, upright and fully opaque.
7. **Fast travel twice, then pick up one drop.** One popup, and a single close press resumes control.
8. **Lock on, then kill the target.** The lock and health bar disappear at once.

**Stop here for review.**

---

# Phase 4A: Forest FPS and see-through leaves

**Status:** DONE

**Files:** `Game/scenes/WorldScene.js`

### Cause

Both problems come from how the map was exported. The materials `Bark_NormalTree`, `Leaves_NormalTree`, `Leaves_Pine`, `Leaves`, `Flowers` and `MI_Vine` are set to `BLEND` (semi-transparent), although their textures are almost entirely either fully opaque or fully clear. The bark texture is fully opaque.

- **See-through leaves:** three.js turns off depth writing for `BLEND` materials. Branches and trees behind a leaf can then draw over it, depending on the camera angle.
- **FPS drops:** `buildOptimizedVisualGroup()` doesn't merge transparent meshes, so more than 600 of them are drawn one by one. Each is double-sided and transparent, so three.js also draws it twice and refreshes its material both times, every frame. This is CPU time, so lowering the resolution wouldn't help.

The fix makes these materials cutouts: each pixel is either solid or discarded. They then write depth, draw once, and go through the existing chunk merging.

Measured on the user's PC at 1845×909, in a copy of the project, as time to render one frame:

| View | Before | 4A only | 4A and 4B |
| :--- | :--- | :--- | :--- |
| Castle bridge, facing the forest | 16.3 ms, 1559 draw calls | 5.7 ms, 665 calls | 4.9 ms, 656 calls |
| Starting camp, facing the castle | 12.0 ms, 1471 draw calls | 4.5 ms, 865 calls | 5.0 ms, 857 calls |
| Castle Town, facing the forest | 17.7 ms, 1828 draw calls | 4.7 ms, 823 calls | 4.7 ms, 742 calls |

### Task 4A.1: Turn foliage into cutouts

- [x] In `WorldScene.js`, add above `buildOptimizedVisualGroup()`:

```js
const FOLIAGE_ALPHA_TEST = 0.5;

/**
 * The map exports bark, leaves and flowers as BLEND. Treat them as cutouts instead, so they
 * write depth, draw once and can be merged. Safe to run again on cached materials.
 */
function makeFoliageCutout(material) {
    if (!material.transparent || !material.map || material.opacity < 1) return;
    material.transparent = false;
    material.depthWrite = true; // GLTFLoader turns this off for BLEND
    material.alphaTest = FOLIAGE_ALPHA_TEST;
    material.needsUpdate = true;
}
```

- [x] In `buildOptimizedVisualGroup()`, inside `visualRoot.traverse`, add this directly after the first `return` check and **before** the check for `child.material.transparent`:

```js
if (!Array.isArray(child.material)) makeFoliageCutout(child.material);
```

Don't change `CHUNK_SIZE`. A value of 100 was tested: it lowered draw calls but made the bridge view slower.

### Task 4A.2: Keep the leaves bright

Merged trees taller than 2.5 m now cast shadows, through the existing `castShadow` rule. That's intended, since only dead trees cast them before. If leaves also receive shadows, though, the treetops darken each other too much.

- [x] In the merge loop, replace `mesh.receiveShadow = true;` in **both** branches (merged and fallback) with:

```js
mesh.receiveShadow = bucket.material.alphaTest === 0; // leaves cast shadows but don't receive them
```

`Bark_NormalTree` also becomes a cutout, so its trunks don't receive shadows either. That matches how the tests looked.

### Phase 4A checks

- [x] `npx vite build` exits with code 0.
- [x] In the browser console, the `[WorldScene] surface draw calls optimized` line ends at about 515. Before this phase it ended at about 1044.

In-game, with the debug overlay on for the FPS number. The overlay itself costs some FPS, so always compare with it on:

1. **Stand on the castle bridge and face the forest.** FPS is clearly higher than the 54 in the user's screenshot.
2. **Stand at the starting camp and face the castle.** FPS is clearly higher than the 73 in the user's screenshot.
3. **Circle the camera around several leafy trees and bushes, near and far.** Leaves stay solid, and branches only show where there are real gaps.
4. **Look at pines, ferns, flowers and distant trees.** They have clean edges, with no dark boxes around them, and they don't vanish at a distance.
5. **Look at the ground under the trees.** It now has tree shadows.

Striped ground is still expected here. Phase 4B fixes it.

**Stop here for review.**

---

# Phase 4B: Striped terrain and shadows that follow the player

**Status:** DONE

**Files:** `Game/scenes/WorldScene.js`, `Game/scripts/core/MainLoop.js`

### Design

**Stripes:** the lines on the terrain aren't in its texture. They're shadow acne: the ground casts tiny shadows on itself, because the shadow map is too coarse for sloped ground. Turning shadows off removed them in testing, and so did a small `normalBias`, which shifts the shadow lookup slightly away from the surface.

**Following:** The sun's shadow area is centred on the world origin and covers 90 m each way. Castle Town and the courtyard are up to 240 m away, so they have no shadows. Its depth range is also only 100 m while the light is 98 m from its target, so some ground below the origin is already cut off.

The light and its target will move with the player, always keeping the same direction:

- **Extent 70, depth 220.** Shadows reach 70 m from the player at slightly better sharpness than today (0.068 m per pixel, from 0.088).
- **Snapping to shadow pixels.** Without it, shadow edges shimmer as the player moves.
- **Fading underground.** Shadows fade out between `y = -16` and `y = -20`, inside the cellar stairs. Below that, the Lower Kingdom looks exactly as it does now.

Fade with `light.shadow.intensity`. **Don't toggle `light.castShadow`**, because that makes three.js recompile every lit material and causes a visible stutter.

### Task 4B.1: Move the shadow area

In `WorldScene.js`:

- [x] Add above `createWorldScene()`:

```js
const SUN_OFFSET = new THREE.Vector3(45, 80, 35);
const SHADOW_EXTENT = 70;
const SHADOW_MAP_SIZE = 2048;
const SHADOW_FADE_TOP = -16;
const SHADOW_FADE_BOTTOM = -20;

/** Keeps the sun's shadow area on the player, snapped to shadow-map texels so edges don't shimmer. */
function createShadowFollower(light) {
    const basis = new THREE.Matrix4().lookAt(SUN_OFFSET, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    const right = new THREE.Vector3().setFromMatrixColumn(basis, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(basis, 1);
    const texel = (SHADOW_EXTENT * 2) / SHADOW_MAP_SIZE;
    const center = new THREE.Vector3();

    light.shadow.needsUpdate = true; // always render once, even if the player starts underground

    return (playerPos) => {
        const fade = THREE.MathUtils.clamp(
            (playerPos.y - SHADOW_FADE_BOTTOM) / (SHADOW_FADE_TOP - SHADOW_FADE_BOTTOM), 0, 1
        );
        light.shadow.intensity = fade;
        light.shadow.autoUpdate = fade > 0; // skip the shadow pass underground
        if (fade <= 0) return;

        center.copy(playerPos);
        const r = center.dot(right);
        const u = center.dot(up);
        center.addScaledVector(right, Math.round(r / texel) * texel - r);
        center.addScaledVector(up, Math.round(u / texel) * texel - u);
        light.target.position.copy(center);
        light.position.copy(center).add(SUN_OFFSET);
    };
}
```

- [x] In `createWorldScene()`, replace the `env.addDirectionalLight(...)` call. Keep its colour and intensity:

```js
const sun = env.addDirectionalLight(0xfff4e0, 1.35, SUN_OFFSET, {
    castShadow: true,
    mapSize: SHADOW_MAP_SIZE,
    extent: SHADOW_EXTENT,
    far: 220,
    bias: -0.00025,
});
sun.shadow.normalBias = 0.08; // removes the striped shadow acne on sloped ground
```

Both bias values matter. With `bias: -0.00025` and no `normalBias`, the stripes were **worse** than today. They were gone at every tested spot from `normalBias = 0.05` upwards, and `0.08` leaves a margin without visibly detaching shadows from feet. `addDirectionalLight()` has no option for `normalBias`, so set it on the returned light. This avoids an `Engine/` edit.

- [x] After `scene.updateLevelCulling(0);`, add `scene.updateShadowTarget = createShadowFollower(sun);`.

### Task 4B.2: Call it

In `MainLoop.js`:

- [x] After `player` is spawned, call `scene.updateShadowTarget?.(spawnPos);` so the first frame is correct.
- [x] In `scene.bindToUpdate`, after `scene.updateLevelCulling(...)`, call `scene.updateShadowTarget?.(player.model.getPosition());`. The greybox has no such function, so its light is unaffected.

Verified in a copy of the project: the follower and bias values above give clean ground in the forest and working shadows in Castle Town and the courtyard, and the Guard Hall and library look the same as before. The two `MainLoop.js` calls in this task were not part of that test.

Verified: the snapping maths was run for 200 small player movements. A fixed world point kept the same position within its shadow pixel each time, and the centre never moved more than 0.05 m from the player.

### Phase 4B checks

- [x] `npx vite build` exits with code 0.

In-game:

1. **Starting camp: look down at the ground and rotate the camera slowly.** There are no stripes, near or far, on grass or on the dirt path. Orin's shadow still meets the feet.
2. **Walk to Castle Town.** Orin, enemies and buildings cast shadows the whole way.
3. **Stand by a building and walk slowly.** The shadow's edge doesn't crawl or flicker.
4. **Courtyard (use the fast-travel tip in Context).** Shadows are present.
5. **Guard Hall.** It's as bright as before this phase. Compare with a screenshot taken before starting Phase 4B.
6. **Turn on the debug overlay and repeat the two FPS views from Phase 4A.** FPS is about the same as after 4A. Check Castle Town too.
7. **Undo any temporary `activated: true` edits.**

**Stop here for review.**

---

# Phase 5: Scene cleanup, helpers and bundle

**Status:** IN REVIEW

**Files:** `Engine/Util/ThreeHelpers.js`, new `Game/scripts/core/SceneCleanup.js`, `Game/scripts/core/MainLoop.js`, new `vite.config.mjs`

### Task 5.1: Fix the engine helpers

**Ask the user for permission before this task.** Tell them about E1, E2 and E3 from the Engine changes table. Nothing currently calls these three functions, so the change can't affect existing behaviour.

- [x] Replace the three broken functions in `ThreeHelpers.js`, leaving the functions between them alone. Tag each one `AIMOD` with a prompt, and add `// USER` where the untouched functions resume:

```js
/**
 * Free GPU resources under an Object3D (or a GameObject with a root).
 * - skip: Set of geometries/materials to keep, e.g. ones shared with the asset cache
 * - textures: also dispose material textures (off by default, since textures are usually shared)
 */
export function disposeObject(obj, { skip = null, textures = false } = {}) {
    const root = obj?.isObject3D ? obj : obj?.root;
    if (!root?.isObject3D) return;

    const canDispose = (resource) => resource && typeof resource.dispose === "function" && !skip?.has(resource);

    root.traverse((child) => {
        if (canDispose(child.geometry)) child.geometry.dispose();
        if (child.isSkinnedMesh) child.skeleton?.dispose();

        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) {
            if (!canDispose(material)) continue;
            if (textures) {
                for (const value of Object.values(material)) {
                    if (value?.isTexture && canDispose(value)) value.dispose();
                }
            }
            material.dispose();
        }
    });
}

/** World position -> pixels from the top-left. `visible` is false behind the camera or off screen. */
export function worldToScreen(worldPos, camera, width, height) {
    const p = worldPos.clone().project(camera);
    return {
        x: (p.x * 0.5 + 0.5) * width,
        y: (-p.y * 0.5 + 0.5) * height,
        visible: p.z >= -1 && p.z <= 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1,
    };
}

/** Pixels from the top-left -> world position. screenPos.z is NDC depth from -1 (near) to 1 (far). */
export function screenToWorld(screenPos, camera, width, height) {
    return new THREE.Vector3(
        (screenPos.x / width) * 2 - 1,
        -(screenPos.y / height) * 2 + 1,
        screenPos.z ?? 0.5
    ).unproject(camera);
}
```

- [x] Mark E1 to E3 as applied in the Engine changes table, so the user can copy them to the engine repository.
- [x] Run the build. All three `IMPORT_IS_UNDEFINED` warnings are gone.

### Task 5.2: Clean up the scene you left

**Cause:** fast travel removes the old scene's physics bodies, but its merged map geometry, cloned materials, particles and shadow map stay in GPU memory. Each visit to the world adds another copy.

- [x] Create `Game/scripts/core/SceneCleanup.js`:

```js
/** AIGEN
 * prompt: free the GPU resources of the scene left behind by fast travel, without breaking assets shared with the cache
 * Frees GPU resources owned by a scene after it has been exited.
 * Keeps anything shared with the AssetManager cache, because later scenes reuse it.
 */
import { disposeObject } from "../../../Engine/Util/ThreeHelpers.js";
import { game } from "../Game.js";

async function collectCachedResources() {
    const keep = new Set();
    const results = await Promise.allSettled([...game.Assets.assets.values()]);
    for (const result of results) {
        if (result.status !== "fulfilled") continue;
        result.value?.scene?.traverse((child) => {
            if (child.geometry) keep.add(child.geometry);
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            for (const material of materials) if (material) keep.add(material);
        });
    }
    return keep;
}

export async function disposeExitedScene(scene) {
    if (!scene?.root || scene === game.Scene.currentScene) return;

    const skip = await collectCachedResources();
    disposeObject(scene.root, { skip });
    // Environment.clear() already detached the lights, so the traversal above can't reach them
    for (const light of scene.environment?.lights ?? []) light.dispose?.();

    if (game.Scene.scenes.get(scene.name) === scene) game.Scene.removeScene(scene.name);

    const { geometries, textures } = game.renderer.info.memory;
    console.log(`[SceneCleanup] left "${scene.name}": ${geometries} geometries, ${textures} textures remain`);
}
```

- [x] In `startMainLoop()`, store `const previousScene = activeScene;` before `activeScene = scene;`.
- [x] Immediately **after** `game.Scene.enterScene(scene.name, game);`, add:

```js
disposeExitedScene(previousScene).catch((err) => console.warn("[SceneCleanup] failed:", err));
```

It must run after `enterScene()`. Until then, the old scene is still being drawn behind the loading screen. Don't put it in `cleanupActiveLoop()`.

A separate `Enemy.destroy()` isn't needed. The debug blade and hurtbox meshes are attached to the scene root, so this already covers them.

### Task 5.3: Split the bundle

- [x] Create `vite.config.mjs` in the project root. It must be `.mjs`, because `package.json` sets `"type": "commonjs"`.

```js
import { defineConfig } from "vite";

export default defineConfig({
    build: {
        // Rapier embeds its WebAssembly, so its chunk is about 4.3 MB and can't be made smaller here
        chunkSizeWarningLimit: 4500,
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        { name: "rapier", test: /node_modules[\\/]@dimforge[\\/]/ },
                        { name: "three", test: /node_modules[\\/]three[\\/]/ },
                    ],
                },
            },
        },
    },
});
```

This doesn't reduce the first download. It means a code change only re-downloads the game chunk of about 0.5 MB, instead of all 5.5 MB.

Verified: this setup builds into `rapier` (4.3 MB), `three` (0.7 MB) and `index` (0.5 MB).

### Phase 5 checks

- [x] `npx vite build` exits with code 0 and **no warnings**.
- [ ] The dev server still starts with `npx vite`. (user to check)

In-game:

1. **Travel greybox → Forest → greybox, four times, with the browser console open.** Compare the `[SceneCleanup] left "world"` lines. Ignoring the first trip, the numbers stay about the same instead of rising each time.
2. **On each arrival, look around.** Textures, trees, Orin, the enemies, the blacksmith and the Memory Echo spirit all look right. Nothing is black, invisible or missing.
3. **After the last trip, fight, rest and open the menus.** Everything works, and the console has no errors.
4. **Turn on the debug overlay, travel, and look at it again.** Hurtboxes still draw.
5. **Run `npx vite preview` and play briefly.** The built version works too.

**Stop here for review.**

---

## After the last phase

Once the user confirms Phase 5, set this plan to `DONE` and update the handoff:

- **`known_issues_and_fixes.md`:** remove issues 1 to 9.
- **`next_targets_roadmap.md`:** mark Milestone 1 as complete.
- **`SKILL.md` Section 1:** add the kill plane, return-home behaviour, enemy death animation, loot notification, foliage cutouts, following shadows and scene cleanup.
- **`architecture_and_gotchas.md`:** add these:
  - Use `player.kill()` for deaths that must ignore i-frames.
  - `cancelAttack()` clears `invulnerable`, so set i-frames after it.
  - Map foliage is exported as `BLEND`. `makeFoliageCutout()` in `WorldScene.js` turns it into cutouts. Transparent double-sided meshes are drawn twice and can't be merged, so avoid them in large numbers.
  - The sun needs its `normalBias`, or sloped ground shows stripes.
  - Fade shadows with `shadow.intensity`, never by toggling `castShadow`.
  - Dispose scenes only after `enterScene()`, and skip resources in the asset cache.
  - Enemies need `_setColliderEnabled()` on death and on reset.
  - `enemy.isDead` is true while the body is still visible for 1.6 seconds.

## Risks

| Phase | Symptom | Look at first |
| :--- | :--- | :--- |
| 1 | Player stays invulnerable after resting | The `Rest_Up` callback may not have run. `ModelObject.fadeTo()` drops the callback if another animation starts first. |
| 2 | Enemy switches rapidly between returning and chasing | `_tryAggro()` must use `aggroRange` (10.5), not `leashRange` (22). |
| 2 | Enemy slides in its idle pose | Something else is calling `_playIdle()` on the same tick. Check for a missing `return`. |
| 3 | Orin fades too | Materials weren't cloned in `_setFading()`. |
| 3 | The body sinks into or floats above the ground | Adjust `DEATH.lift`. `0.18` is an estimate for a 2.2 m enemy, not measured. |
| 3 | A short stutter on the first kill | Expected once, while three.js compiles the transparent material. Report it if it happens on every kill. |
| 4A | Leaves look thin or ragged far away | Lower `FOLIAGE_ALPHA_TEST` towards `0.3`. |
| 4A | A glass, water or glow effect turned solid | It matched `makeFoliageCutout()`. Skip that material by name. None in the current map should match. |
| 4A | FPS didn't improve | Check that the cutout call runs before the `transparent` check, and that the console line shows about 515. |
| 4B | Stripes are still visible somewhere | Raise `normalBias` in steps of `0.02`, up to `0.15`. |
| 4B | Shadows look detached from feet | Lower `normalBias` towards `0.05`. |
| 4B | Lower FPS in Castle Town | Not expected: it measured 3.0 ms per frame, from 3.5 ms. If it happens, try `SHADOW_EXTENT = 50`. Tell the user before choosing a lower value. |
| 5 | Something is black or missing after travel | Its resource may belong to both scenes but not be in the asset cache. Find it and add it to `skip`. |
| 5 | `[SceneCleanup]` numbers keep rising | Something is created outside the scene root. Compare `renderer.info.memory` before and after each step of `startMainLoop()`. |

## Assumptions

Not confirmed in the running game:

- The `DEATH` timings look right. They're a starting point for the user to adjust.
- `ds-loot-list` doesn't overlap other HUD elements at common window sizes.
- The measured frame times carry over to normal play. They were taken by rendering fixed views, not while playing with the debug overlay on.

## Deviations

- **Phase 4B:** at the user's request, added `createUndergroundDimmer()` in `WorldScene.js`. It lowers ambient (0.6 to 0.2) and sun (1.35 to 0.2) between `y = -13` and `y = -17`, so the Upper Lift Room (about -17.9) and the Lower Kingdom are dark. It runs from `scene.updateShadowTarget`, so `MainLoop.js` is unchanged. Not in the original plan; tune the `AMBIENT_*`, `SUN_*` and `DIM_*` constants.
- **Phase 3:** the timed loot toast (Task 3.2) was replaced at the user's request by world pick-up orbs and a popup closed with interact. See Addendum 3A. The popup still allows camera look: `CameraController` reads look input in the `MENU` context while `game.allowCameraInMenu` is true.
