# Reminiscence Echoes, Loot & Items

*Checked on Dec 29, 2026 against the game code and `public/models/map/markers.json`. The spots were read from the data, not walked to in game.*

Descriptions in *italics* are the exact text the player sees in the inventory.

**Where the data lives**

| What | File |
| :--- | :--- |
| Echoes and loot placed in the map | `Game/scenes/WorldItems.js` |
| Item names, descriptions and stats | `Game/data/items/` |
| Enemy drops | `Game/data/enemies/*.js` |
| Which enemy stands where | `Game/scenes/WorldEnemies.js` |
| Starting items | `Game/entities/Player/Player.js` (constructor) |

Positions are game coordinates `(X, Y, Z)`, where `Y` is up and north is `-Z`. They include the small offsets set in `WorldItems.js`.

---

## 1. Reminiscence Echoes

There are five, plus the First Remnant's echo, which isn't an item.

| # | Echo | Description | Where | Max HP lost on release | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Echo of the Departed** | *A stray recollection left in the forest by those who fled Mnelum.* | Forest side of the postern shortcut (`S2`), at the dead end beside the broken cart. `(183.5, -14.0, 60.4)` | 5% | Placed |
| 2 | **Echo of the Abandoned** | *The memory of a town that went on living after its people were gone.* | Castle Town, north-east plaza, guarded by a Veteran Guard and 2 Guard Knights. `(186.0, -13.4, -55.0)` | 5% | Placed |
| 3 | **Echo of the Unforgiven** | *Sealed away with the memories the kingdom could not bear to face.* | Lower Kingdom, in the passage from the Sealed Wing (`L08`) to the Broken Archive (`L09`). `(244.2, -52.5, -90.9)` | 5% | Placed |
| 4 | **Reminiscence Echo** (no final name) | *A deeply rooted recollection of Mnelum, waiting to be named.* | Lower Kingdom, in the Archive Passage (`S4`) between `L09` and `L06`. `(212.9, -51.8, -39.0)` | 5% | **Temporary spot, name and description** |
| 5 | **Geron's Reminiscence Echo** | *The heaviest of Orin's ties to Mnelum: the man he once admired and followed.* | Not in the map. Goes straight into the inventory after Geron is defeated. | 10% | Boss reward |
| – | **The First Remnant's echo** | None, because it never enters the inventory | Appears in the pool of the Main Chamber after his last words. `(222.1, -52.4, -127.5)` | None | Final choice |

**What the player can do with the five**

- **Consume:** gives 2,000 memories. Max HP stays the same.
- **Release:** lowers max HP for good and raises the counter beside the HP bar. All five together cost 30%.

**What the First Remnant's echo decides**

| Choice | Condition | Ending |
| :--- | :--- | :--- |
| Consume | Always | Enduring Kingdom |
| Release | Otherwise | Ashen |
| Release | At least 2 echoes released when Geron is beaten, and all 5 when the final boss is beaten | Verdant |

**Item ids:** `reminiscence_departed`, `reminiscence_abandoned`, `reminiscence_unforgiven`, `reminiscence_fourth`, `reminiscence_geron`.

---

## 2. Loot placed in the map

Ten pickups. Each can be taken once and never comes back. "Gives" is what the game really gives. The `item` written on the marker is often different, and the game ignores it.

| Marker | Where | Gives | Position | Item written on the marker |
| :--- | :--- | :--- | :--- | :--- |
| `ITEM_F05_01` | Forest Camp, north-west side | Smith Shard x1 | `(-9.3, -0.3, -21.1)` | `memory_shard` |
| `ITEM_F05_02` | Forest, off the trail to the north, near the Outer Gate | Kite Shield (Bash) | `(99.3, -15.3, -34.1)` | `memory_shard` |
| `ITEM_F05_03` | Forest, far off the trail to the south | Smith Shard x2 | `(57.6, -9.3, 39.2)` | `heater_shield` (not in the game) |
| `ITEM_C02_01` | Castle Town, west end of the south street | Crossbow x1, Bolt x6 | `(145.7, -13.6, 21.6)` | `knight_greatsword` |
| `ITEM_C02_02` | Castle Town, north side | Knight Greatsword | `(156.5, -13.4, -40.4)` | `memory_shard` |
| `ITEM_C02_03` | Castle Town, south-west side | Tower Shield | `(135.3, -13.8, 35.4)` | `eucalyptus_flask` |
| `ITEM_C02_04` | Castle Town, south-east side | Smith Shard x2, Bolt x6 | `(176.5, -13.4, 35.3)` | `memory_shard`, `bolt` |
| `ITEM_L07_01` | Memory Alcoves (`L07`) | Smith Shard x3, Bolt x8 | `(262.1, -52.5, -28.0)` | `memory_shard`, `bolt` |
| `ITEM_L08_01` | Passage from `L08` to `L09`, about 2 m from the Echo of the Unforgiven | Smith Shard x3 | `(242.4, -52.5, -89.5)` | `memory_shard` |
| `ITEM_L09_01` | Archive Passage (`S4`), about 2 m from the fourth echo | Smith Shard x3 | `(212.9, -51.8, -41.4)` | `tower_shield` |

**Total:** 14 Smith Shards and 4 pieces of equipment.

---

## 3. Loot from enemies

Ordinary enemies leave a glowing orb. They come back when Orin rests, so their loot can be earned again. An orb left behind disappears when its enemy comes back. Memories are given at once.

| Enemy | Where | Count | Drop | Chance | Memories each |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Bandit | Forest | 3 | Smith Shard x1, Bolt x2 | 30%, 30% | 90 |
| Shield Knight (elite) | Forest, before the Outer Gate | 1 | Smith Shard x2, Bolt x5 | 100%, 100% | 400 |
| Guard Knight | Castle Town | 7 | Smith Shard x1, Bolt x3 | 30%, 40% | 195 |
| Guard Crossbowman | Castle Town, one in each pack | 3 | Smith Shard x1, Bolt x5 | 30%, 100% | 195 |
| Bandit Crossbowman | Forest, the second and third groups on the trail | 2 | Smith Shard x1, Bolt x4 | 30%, 60% | 90 |
| Veteran Guard (elite) | Castle Town, south street and north-east plaza | 2 | Smith Shard x1, Bolt x5 | 80%, 100% | 312 |
| Remnant | Lower Kingdom | 8 | Smith Shard x1, Bolt x2 | 40%, 30% | 187 |
| Greatsword Knight (elite) | Broken Archive | 1 | Smith Shard x2, Bolt x6 | 100%, 100% | 765 |
| **Geron, the Gatekeeper** | Castle Courtyard | 1 | Geron's Reminiscence Echo | 100% | 1,500 |
| **The King / First Remnant** | Main Chamber | 1 | None (his echo is the final choice) | – | 0 |

Beating every ordinary enemy once gives about 13 Smith Shards on average. The Hollow Knight (Smith Shard x1, 40%) isn't in the map, only in the test area.

---

## 4. Items the player can have

Attack and defense are at upgrade level +0.

### Weapons

| Item | Description | Attack | Weight | How to get it |
| :--- | :--- | :--- | :--- | :--- |
| **Iron Straightsword** | *A reliable, well-balanced straight sword forged for nimble strikes.* | 42 | 3.5 | Starting item, equipped |
| **Knight Greatsword** | *A heavy, two-handed blade favored by vanguard knights for sweeping blows.* | 74 | 8.5 | `ITEM_C02_02` in Castle Town |
| **Crossbow** | *A guard's crossbow of steel and oak. It needs a moment to charge after every shot, and its bolts have to be found.* | 40 | 2.0 | `ITEM_C02_01` in Castle Town |

### Shields

| Item | Description | Damage blocked | Stability | Weight | Skill | How to get it |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Kite Shield (Parry)** | *A sturdy kite shield that blocks most physical damage and can turn a blow aside with a well-timed parry.* | 80% | 55 | 4.5 | Parry | Starting item, equipped |
| **Kite Shield (Bash)** | *A sturdy kite shield carried to be driven into the enemy, breaking their footing and their posture.* | 80% | 55 | 4.5 | Shield Bash | `ITEM_F05_02` in the Forest |
| **Tower Shield** | *A wall of wood and iron. Hard to carry and impossible to deflect with, but very little gets past it.* | 90% | 75 | 9.0 | None | `ITEM_C02_03` in Castle Town |

### Consumables

| Item | Description | Effect | How to get it |
| :--- | :--- | :--- | :--- |
| **Eucalyptus Flask** | *A soothing draught of distilled eucalyptus that restores vitality. Replenishes at Memory Echoes.* | Heals 45% of max HP. 5 charges, refilled by resting. | Starting item, x5 |
| **Bolt** | *A short bolt with a steel tip. Shot with a crossbow. Fallen soldiers often still carry a few.* | Ammunition for the crossbow. Up to 30. Resting doesn't refill it, and shot bolts can't be picked up again. | Enemy drops, `ITEM_C02_04` (x6), `ITEM_L07_01` (x8) |

### Materials

| Item | Description | Use | How to get it |
| :--- | :--- | :--- | :--- |
| **Smith Shard** (id `memory_shard`) | *A crystallized fragment of tempered resolve. Used alongside accumulated memories to reinforce weapons.* | Upgrades weapons at the camp's blacksmith. Shields can't be upgraded. | Map loot, enemy drops |

| Upgrade | +1 | +2 | +3 | +4 | +5 | Total |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Smith Shards | 1 | 2 | 3 | 4 | 6 | **16** |
| Memories | 100 | 200 | 350 | 500 | 800 | **1,950** |

The 14 in the map and a few drops take one weapon to +5. Counting drops, a player finds about 13 before Geron.

### Key items

The five Reminiscence Echoes from section 1.

### Not items

- **Memories** are the currency for levels and upgrades. Orin starts with none. A new game in the greybox gives a test kit instead (`Player.grantTestKit()`): 250 memories, 3 shards and all equipment. When he dies he leaves them behind and can pick them up again, but dying before that loses them.
- **Memory Echoes** are the resting points.
- **Discoverable Memories and inscriptions** are texts, listed in `memories_and_inscriptions.md`. The texts aren't shown in the game yet.

---

## 5. Still to decide

Both wait for the map redesign.

1. **The fourth echo isn't final.** It needs a name, a description and a confirmed spot.
2. **Two echoes aren't hidden.** The Echo of the Unforgiven and the fourth echo lie in passages the player walks through, each about 2 m from a Smith Shard pickup. `narration.md` wants them slightly off the main path.
