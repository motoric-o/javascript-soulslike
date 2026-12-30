# Boss movesets

What each boss can do right now. Last updated: December 29, 2026.

**How to read it**
- **Damage** is what one hit takes from the player in the game, before armor. A level 10 player has about 190 health.
- **Time between hits** is in seconds, for a player who stands still and gets hit by everything.
- **Distance** is how far away the player can be, in meters, when he starts the move.
- **Can't parry** means it has to be rolled or walked out of.
- **Id** is what you type in the browser console to make him use that move: see "Testing a move" below.
- **(a → b)** in brackets: the two moves blend into one.
- ***Delay*:** the wind-up is slowed down inside the blend.
- ***Creep*:** a long delay that starts at a crawl, keeps getting faster, and is at full speed when he strikes.
- Two rules for all combos: three hits of a normal combo never kill from full health, and only a signature may kill if everything hits.
- The numbers live in `Game/data/enemies/movesets/` (`first_remnant.js`, `king.js`, `geron.js`). If this page and the code differ, the code is right.

## Testing a move

Open the browser console (F12) during a boss fight and type:

- `bossMove("d_chop")` makes him start that combo next. The rest of the combo follows by itself, so you only need the id of its first move.
- `bossMove("d_chop", 5)` does it five times.
- `bossMove()` lists every id he can use right now.

Stay inside the move's distance, or he walks up to you first. To get to a boss, use `finalArena()` or `geronCourt()`; `damage("60%")` brings him into his next phase. Moves from below 50% or 40% health only work once he is there.

---

# Orin, The First Remnant

Second form of the final boss. 3300 health.

## Signature

**Low stance dash → rising slash → right swing → late double spin → leap slam**

Id: `sig_leap`

| Hit | Damage | Time after the hit before |
| :--- | :--- | :--- |
| 1. Dash out of the low stance, cut to his right | 54 | 1.3 from the start |
| 2. Rising slash | 51 | 0.45 |
| 3. Right swing, with a delay in its wind-up | 42 | about 0.87 |
| 4. Double spin, first | 27 | 1.15 |
| 5. Double spin, second | 27 | 0.2 |
| 6. Leap slam (can't parry) | 78 | 1.07 |

- Distance 0 to 10, in any direction: he turns to the player during the stance. Every 45 s at most, and not in the first 12 s.
- Kills from full health if everything hits (279). Well-timed rolls avoid all of it.

## Combos

| Combo | Id | Moves | Damage | Time between hits | Distance |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A** | `a_sweep` | Left swing → *delay* → right swing → *delay* → (three-quarter spin → leap slam with a *creep* in the air) | 36, 39, 42, 66 | 0.85, 0.9, 1.7 | 0 to 4.2 |
| **B** | `b_thrust` | Stepping thrust → (leap slam → slow part of a turn → leap slam) | 39, 57, 78 | 1.0, 1.42 | 2.5 to 8 |
| **C** | `c_sweep` | Left swing → *delay* → right swing | 54, 57 | 0.85 | 0 to 4.2 |
| **D** | `d_chop` | *Delay* → one-handed overhead chop → small *delay* → double spin | 54, 36, 36 | 0.85, 0.2; the chop lands 0.52 after he starts | 0 to 3.6 |
| **E** | `e_sweep` | Left swing → *delay* → right swing → chop | 48, 51, 72 | 0.85, 1.00 | 0 to 4.2 |
| **Thrust** | `combo2_seq1` | Stepping thrust alone; knocks the player down backwards | 57 | one hit | 5 to 8 |
| **Roll** | `roll_in` | Roll in → rising slash (throws the player up) | 54 | hits 0.57 after the roll | 4 to 7 |

- **The leap slams can't be parried.** He always uses the quick one, never at random; only in A does he hang in the air first.
- **In A** he starts to blend into the leap slam halfway through the spin. The spin plays on to about three quarters while the leap takes over. He jumps, hangs in the air for the 1.2 s creep while he drifts higher, then dives.
- **In B** he stays down with the sword in the ground for only a moment after the first slam, then rises into a small part of combo A's turn, which doesn't hit, and jumps out of it again.
- **A, C and E start the same,** and so do B and the thrust, so the opening doesn't give away what follows.

## Single moves

| Move | Id | Damage | Distance | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Two-handed chop | `combo4_seq1` | 72 | 0 to 4 | Rarer, because it also ends combo E |
| Turning sweep | `turn_sweep` | 57 | 0 to 4.2 | For a player beside or behind him |
| Dark burst | `burst` | 60 blade, 45 ring | 0 to 6 | Can't parry. Two rings below 40% health. Every 10 s at most |
| Far leap slam | `far_leap` | 66 | 5.5 to 9; 3 to 9 when the player heals | He flies at the player from the moment he jumps, unlike his other leaps. Punishes a player who stays far away or drinks (80% chance per drink, if he faces them). Hits after 0.78 s. Every 8 s at most |
| Grab | `grab` | 26, 26, 47 | 2.5 to 6 | Leaps, hangs with body and sword aimed down at the player, creeps forward, then thrusts so fast that the camera shakes. Can't be blocked or parried. Every 14 s at most |
| Punch | `punch` | 21 | 0 to 1.5 | Only for a player who hugs him |

## Movement and dodging

- **Backstep:** sometimes answers a heavy attack.
- **Roll away:** sometimes answers any attack.
- **Roll closer** (`roll_close`, 4.5 to 9 m) and **roll to the side** (`roll_side`, any distance up to 9 m).

## Below 40% health

The burst sends two rings (its id is `burst_double` then), he has more stamina, and he pauses a little less between attacks. The moves stay the same.

---

# The King

First form of the final boss. 3300 health, and he changes into the First Remnant at 50%. He uses the older, slower versions of the same swings, with longer pauses. His combos blend from hit to hit like the First Remnant's, with a slower wind-up, so the time between the hits is the same as before.

| Move | Id | Damage | Distance |
| :--- | :--- | :--- | :--- |
| Stepping thrust → rising slash (throws the player up) | `combo2_seq1` | 51, 46 | 5 to 8 |
| Left swing → right swing | `combo3_seq1` | 49, 51 | 0 to 4.2 |
| Left swing → *delay* → right swing → chop (the First Remnant's E) | `e_sweep` | 43, 46, 65 | 0 to 4.2 |
| One-handed chop → *small delay* → double spin (the First Remnant's D) | `d_chop` | 49, 32, 32 | 0 to 3.6 |
| Far leap slam (also punishes drinking from 3 to 9) | `far_leap` | 59 | 5.5 to 9 |
| Two-handed chop | `combo4_seq1` | 65 | 0 to 4 |
| Turning sweep, for a player beside or behind him | `turn_sweep` | 51 | 0 to 4.2 |
| Throat grab (can't be blocked or parried) | `grab` | 34, 61 | 0 to 3 |

---

# Geron

2450 health. More moves below 50%. His combos blend from hit to hit like the First Remnant's, except from a thrust into a sweep and from a sweep into a chop. The wind-ups are slowed to match, so the time between the hits is the same as before.

## From the start

| Combo | Id | Moves | Damage | Time between hits | Distance |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A** | `twin_thrust` | Twin thrust → low sweep → quick chop | 20, 20, 42, 53 | 0.35, 0.90, 1.18 | 0 to 4.2 |
| **B** | `combo1_seq1` | Drill thrust → sweep → chop | 37, 44, 53 | about 1.1, 1.2 | 0 to 4 |
| **C** | `combo3_seq1` | Low sweep → sweep | 42, 44 | 0.77 | 1.5 to 3.7 |
| **C2** | `lowchop_sweep` | Low sweep → sweep → chop | 42, 44, 53 | 0.77, 1.21 | 1.5 to 3.7 |
| **E** | `spin_thrust` | Drill thrust → spinning sweep → quick chop | 37, 44, 53 | about 1.1, 1.2 | 0 to 4 |

| Single move | Id | Damage | Distance | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Charge | `combo2_seq1` | 48 | 4.4 to 9 | His main answer to a far player. Knocks the player backwards |
| Jab | `combo4_seq1` | 24 | 0 to 2 | Only for a player who stands close |

## Added below 50% health

| Combo | Id | Moves | Damage | Time between hits | Distance |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **B2** | `drillslam_thrust` | Drill thrust → sweep → slam with a ring | 37, 44, 57 | about 1.1, 2.4 | 0 to 4 |
| **C3** | `lowslam_sweep` | Low sweep → sweep → slam with a ring | 42, 44, 57 | 0.77, 2.4 | 1.5 to 3.7 |
| **D** | `breaker_slam` | Slam → tearing thrust → spinning sweep → quick chop | 42, 29, 29, 42 | 1.15, 1.15, 1.18 | 2 to 4.2 |
| **Flurry** | `flurry` | Three thrusts; the first two hit a player who walks but can just miss one who jogs sideways, and the third is accurate, which knocks the player backwards | 26, 26, 34 | 0.35, 0.78 | 0 to 4.2 |

| Single move | Id | Damage | Distance | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Slam | `slam` | 57 axe, 31 wave | 2 to 4.2 | Can't parry. The broken ground runs straight ahead and gets wider. Throws the player up |
| Far slam | `slam_far` | 31 wave | 4.2 to 8.5 | The same slam from a distance; it leads a moving player |
| Spin | `spin` | 46 | 0 to 3.8 | |
| Throat grab | `grab` | 28, 50 | 0 to 3 | Can't be blocked or parried. Every 12 s at most |

## Signature, below 50% health

**Warning (butt of the halberd on the floor) → charge → sweep → low sweep → twin cleave → slam with a ring**

Id: `sig_warning`

- Damage: 48, 44, 42, 25, 25, 50. Kills from full health if everything hits (234).
- Time between hits: about 1.1, 1.0, 1.1, 0.35, 1.0.
- The two cleaves can be avoided with one roll, but only with good timing: he aims again for the second.
- Distance 3 to 10. Every 45 s at most, and not in the first 8 s.
