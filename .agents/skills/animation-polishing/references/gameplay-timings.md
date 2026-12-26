# Gameplay Timing & Locomotion Speed Reference (30 FPS)

Read this reference on-demand before shifting attack timings, dodge windows, or locomotion stride lengths. If values appear out of date, always check the **Live Source-of-Truth Files** listed at the bottom.

**Frame Conversion (30 FPS, 1-indexed Blender frames):**
* Normal playback (`timeScale = 1.0`): `frame = 1 + round(t * 30)`
* Scaled wind-up (`windup: { clipTime: C, duration: D }`):
  * For `t < D`: `clipTime = t * (C / D)`
  * For `t >= D`: `clipTime = C + (t - D)`
  * Then `frame = 1 + round(clipTime * 30)`

> **Rule:** Never shift the visual active slash, thrust impact, parry peak, or roll evasion window outside the **Active / iFrame** Blender frame range below unless the corresponding JS/JSON config is intentionally updated with it.

---

## 1. Combat Attack Timings (Blender Frames @ 30 FPS)

### Iron Shortsword (`Game/data/items/weapons/iron_shortsword.js`)
| Clip | Lunge Frames | **Active Hitbox** | Roll / Move Cancel | Combo Window | State End |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `SwordSeq1` | `f6–f14` | **`f7–f12`** (`0.20–0.36s`) | `f21` / `f30` | `f20–f48` | `f60` (`1.97s`) |
| `SwordSeq2` | `f6–f14` | **`f7–f13`** (`0.20–0.40s`) | `f21` / `f30` | `f20–f48` | `f60` (`1.97s`) |
| `SwordHeavy` | `f15–f23` | **`f18–f24`** (`0.55–0.76s`) | `f38` / `f42` | `f40–f63` | `f56` (`1.83s`) |
| `SwordSeq1_2H` | `f6–f14` | **`f7–f12`** (`0.20–0.38s`) | `f21` / `f30` | `f20–f48` | `f60` (`1.97s`) |
| `SwordSeq2_2H` | `f6–f14` | **`f7–f14`** (`0.20–0.42s`) | `f21` / `f30` | `f20–f48` | `f60` (`1.97s`) |
| `SwordHeavy_2H` | `f15–f23` | **`f18–f24`** (`0.55–0.76s`) | `f38` / `f42` | `f40–f63` | `f56` (`1.83s`) |

### Knight Greatsword (`Game/data/items/weapons/knight_greatsword.js`)
*Note: Game applies `windup` playback scaling (`Seq`: `0.20s` clip over `0.26s` game time; `Heavy`: `0.56s` clip over `0.44s` game time). Table shows resulting **Blender clip frames**.*

| Clip | Lunge Frames | **Active Hitbox** | Roll / Move Cancel | State End (Clip) |
| :--- | :--- | :--- | :--- | :--- |
| `GreatswordSeq1` | `f6–f14` | **`f7–f12`** (`t=0.26–0.42s`) | `f22` / `f25` | `f31` (`t=1.05s`) |
| `GreatswordSeq2` | `f4–f11` | **`f7–f13`** (`t=0.26–0.46s`) | `f32` / `f40` | `f46` (`t=1.55s`) |
| `GreatswordHeavy` | `f16–f26` | **`f18–f25`** (`t=0.44–0.67s`) | `f32` / `f35` | `f41` (`t=1.20s`) |
| `GreatswordSeq1_2H` | `f6–f14` | **`f7–f12`** (`t=0.26–0.44s`) | `f22` / `f25` | `f31` (`t=1.05s`) |
| `GreatswordSeq2_2H` | `f4–f11` | **`f7–f14`** (`t=0.26–0.48s`) | `f22` / `f25` | `f31` (`t=1.05s`) |
| `GreatswordHeavy_2H` | `f16–f26` | **`f18–f25`** (`t=0.44–0.67s`) | `f32` / `f35` | `f41` (`t=1.20s`) |

### Unarmed, Shields, Dodges & Criticals
| Clip | Key Gameplay Window (Blender Frames) | Cancel / Move End | State End (Clip) | Source |
| :--- | :--- | :--- | :--- | :--- |
| `Punch_Right` / `Punch_Left` | **Active Hitbox `f4–f8`** (Light & Heavy), Lunge `f2–f6` | `f11` / `f12` | `f14` (`0.44s`) | `Game/data/unarmed.js` |
| `ShieldBash` | **Active Hitbox `f11–f17`**, **iFrames `f10–f18`**, Lunge `f9–f15` | `f24` / `f28` | `f36` (`1.15s`, hard stop) | `Game/data/items/shields/kite_shield.js` |
| `Parry` | **Active Parry `f5–f9`** (`0.133–0.266s`, ends as shield swings out) | `f20` (buckler) / `f23` (kite) | `f30` / `f36` | `Game/data/items/shields/*.js` |
| `Roll` | **iFrames & Leap `f1–f14`** (`0.00–0.433s`, leap `7.3` → roll `2.8 m/s`) | Move ends `f16` (`0.50s`) | `f20` (`0.64s`) | `Game/config/player/config.json` |
| `Roll_Heavy` | **iFrames `f5–f14`** (`0.12–0.42s`), Leap `f1–f14` | Move ends `f22` (`0.70s`) | `f36` (`1.15s`) | `Game/config/player/config.json` |
| `Backstep` (`1.45x` speed) | **iFrames `f3–f12`** (`t=0.04–0.25s`), Move `f2–f11` | — | `f20` (`t=0.44s`) | `Game/config/player/config.json` |
| `Riposte` / `GreatswordRiposte` | **Beat 1 (Impale):** `14%` of clip; **Beat 2 (Pull-out):** `73%` of clip | — | Full clip | `Game/entities/Player/PlayerCombat.js` |

*Attack Swing iFrames:* Standard weapon swings grant brief iFrames centered on the middle `50%` (`swingIFrameShare: 0.5`) of their `[activeStart, activeEnd]` window.

---

## 2. Locomotion Speed & Anti-Foot-Sliding Reference

From `Game/config/player/config.json` (`model.height = 1.8 m`) and `Game/entities/locomotionRate.js`:

| Clip | Engine Speed (`m/s`) | Normalized Target (`heights/s`) | Current Measured `CLIP_GROUND_SPEEDS` | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `Walk` | **`2.0`** | `1.11` | `0.44` (`0.79 m/s` @ 1x) | Stride currently much shorter than `2.0 m/s` |
| `Jog` | **`4.3`** | `2.39` | `0.86` (`1.55 m/s` @ 1x) | Stride currently much shorter than `4.3 m/s` |
| `Sprint` | **`6.7`** | `3.72` | `2.13` (`3.83 m/s` @ 1x) | Stride shorter than `6.7 m/s` |
| `Block` (`Walk`/`Jog` mod) | `× 0.85` | — | Uses masked lower body | Keep upper-body guard yaw `0°` |

*Playback Rate Clamp (`locomotionRate.js`):* Engine clamps locomotion `timeScale` to `[0.8, 1.0]` (`MAX_RATE = 1.0`) so clips never play sped up past normal speed. Therefore, **foot sliding must be reduced by giving each cycle an appropriate stride length and steady planted-foot velocity**.

### How to Measure & Match Planted-Foot Speed in Blender
1. Measure Orin's rig height in Blender Units (`H_BU`, ground `Z = 0` to top of head).
2. Compute target planted-foot backward speed (`+Y` travel per second while flat at `Z ≈ 0.000`):
   * `target_BU_per_sec = engine_speed_m_s * (H_BU / 1.8)`
   * `target_BU_per_frame = target_BU_per_sec / 30.0`
3. **Constant Stance Velocity:** While a foot is planted on the ground, its frame-to-frame `+Y` displacement should stay **nearly uniform** (matching `target_BU_per_frame` as closely as natural stride anatomy allows) with zero mid-stance stalling or speeding up.
4. Note: After changing stride lengths significantly, remind the user to re-measure `CLIP_GROUND_SPEEDS` via `clipSpeeds()` in the game console and update `Game/entities/locomotionRate.js`.

---

## 3. Live Source-of-Truth Files

Cross-check these files in the workspace if any gameplay timing or speed has been tuned:
* Player speeds, rolls, backstep, heal: `Game/config/player/config.json`
* Locomotion playback rate & measured clip speeds: `Game/entities/locomotionRate.js`
* Shortsword combos & heavy attacks: `Game/data/items/weapons/iron_shortsword.js`
* Greatsword combos & heavy attacks: `Game/data/items/weapons/knight_greatsword.js`
* Unarmed punches: `Game/data/unarmed.js`
* Shield parries & shield bash: `Game/data/items/shields/wooden_buckler.js`, `heater_shield.js`, `kite_shield.js`
* Critical beats & windup scaling logic: `Game/entities/Player/PlayerCombat.js`
