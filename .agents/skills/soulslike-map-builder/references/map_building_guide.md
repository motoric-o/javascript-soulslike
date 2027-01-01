# Building the new map

Part of the [soulslike-map-builder](../SKILL.md) skill. For everyone who builds an area of the new map in Blender, and for the AI agent helping them. Read this whole file first, then the sheet of your area.

| Area | Sheet | Drawing | Name in commands |
| :--- | :--- | :--- | :--- |
| Forest | [map_forest.md](./map_forest.md) | [picture](./images/map_forest.png) | `forest` |
| Kingdom Town and Geron's arena | [map_town.md](./map_town.md) | [picture](./images/map_town.png) | `town` |
| Castle | [map_castle.md](./map_castle.md) | [picture](./images/map_castle.png) | `castle` |
| Lower Kingdom | [map_lower_kingdom.md](./map_lower_kingdom.md) | [picture](./images/map_lower_kingdom.png) | `lower` |

**Contents:** 1 The short version · 2 What is fixed and what is yours · 3 Tools and keys · 4 Setup · 5 Work order, step by step · 6 Measurements · 7 Collections and names · 8 Modelling and materials · 9 Colliders · 10 Markers · 11 Light · 12 Limits · 13 Models you can reuse · 14 Handing in · 15 Problems and answers

---

## 1. The short version

1. A script makes your Blender file. Every floor, staircase, door, enemy and item is already marked at its exact place.
2. You build walls, ceilings, houses and scenery around that, first as plain blocks, then as finished models.
3. You add simple invisible shapes (colliders) so nobody falls out or walks through walls.
4. The script checks your file and tells you what is wrong. Fix it until it says `READY TO EXPORT`.
5. The script exports the files. You hand them in with screenshots and a short note.
6. The project lead audits the area afterwards.

**The map in the game today stays as it is.** The new map is a separate set of files. Never change anything in `public/models/map/`.

**When sources disagree**, this order counts: your area sheet, then this guide, then the drawing. Some details on the drawings are older. `floor_map_spec.md` is about the old map, so don't use it here.

**When you get stuck:** decide something sensible, keep going, and write it in your hand-in note. Small deviations are fine as long as they are written down. Ask first only when a route would be blocked, or when a fixed position (Section 2) can't work.

---

## 2. What is fixed and what is yours

**Fixed. Don't change these:**

- Positions, sizes and heights of floors, stairs, openings, gates and arenas
- Marker names and positions
- The free floor inside both boss arenas: nothing with a collider, except Geron's fountain
- The two places where areas meet yours (called connections, see your sheet)
- Metres as the unit, and 0, 0, 0 as the shared origin

**Yours to design:**

- The look of walls, ceilings, roofs, windows, arches, trims and floors, within the style in Section 8
- Which props stand where, as long as the routes stay free (Section 6)
- Everything behind walls and out of reach
- The exact shape of rocks, tree groups and ruins in the forest

**Not your job, so don't make them:**

| Thing | Who does it |
| :--- | :--- |
| Enemies, Orin, NPCs, Memory Echoes, item orbs, fog gates | The game puts them on your markers |
| Ladders | Optional. Without a model in `Ladders` the game draws its own; you always leave the room (Section 6) |
| Moving gates, one-way doors, levers and the lift platform | Separate models, added after the audit. You build the opening around them |
| Water | The game draws it. You build the basin, the bed or the bank |
| Lamps as light sources | You build the lamp model and place a light marker (Section 11) |
| Navigation mesh for enemies | Made from your colliders after the audit |
| Game code, loading the new files | Done after the audit |

---

## 3. Tools and keys

**Rule: finish this section before you build anything.** Install the add-ons, and if you work with an AI agent, connect Blender MCP and set up its sources too. The semi-realistic style (Section 8) depends on realistic textures and models, and the default low-poly sources don't have them.

| Tool | Needed? | Cost | Key |
| :--- | :--- | :--- | :--- |
| **Blender 5.3.1**, the same version for everyone | Yes | Free | None |
| **Add-ons** (list below) | Yes, the ones for your area | Free | None |
| **Blender MCP** (lets an AI agent work in your Blender) | Yes, if an AI agent helps you build | Free, some extras cost money | Your own, only for the sources below |

**Blender version:** a file saved in a newer Blender may not open in an older one. Check yours under **Help > About Blender**.

### Add-ons

Node Wrangler comes with Blender: turn it on under **Edit > Preferences > Add-ons**. Install the others under **Edit > Preferences > Get Extensions**.

| Add-on | What it does | Who |
| :--- | :--- | :--- |
| **Node Wrangler** | Connects a whole set of textures at once with `Ctrl+Shift+T` | Everyone |
| **Bool Tool** | Cuts doors and windows out of walls | Everyone |
| **LoopTools** | Tidies edges, circles and bridges | Everyone |
| **Archimesh** | Makes doors, windows, roofs and columns to start from | Town, Castle, Lower Kingdom |
| **Stair Builder** | Makes stair models. Match the steps on your sheet | Town, Castle, Lower Kingdom |
| **Scatter Objects** | Spreads rocks, plants and rubble over a surface | Everyone |
| **A.N.T. Landscape** | Makes hills and rock shapes | Forest |

They only help you start. The results still have to follow the sheet, the style and the limits. If one can't be found, continue without it and write it in your hand-in note.

### Blender MCP and its sources

Get the add-on and its instructions from [mcp-for-blender.com](https://mcp-for-blender.com/). Turn the sources on and paste your keys in the add-on's own settings: **Edit > Preferences > Add-ons > MCP for Blender**.

| Source | Use it for | Key | Turn on? |
| :--- | :--- | :--- | :--- |
| **Poly Haven** | Realistic textures and some models. Look here first | None, just turn it on | **Yes** |
| **Sketchfab** | Realistic and scanned models: statues, ruins, furniture, rocks | Free, your own | **Yes** |
| **Poly Pizza** | Simple shapes only. Most models are too cartoony, so give them our textured materials | Free, your own | Optional |
| **Tripo** | Generating one special prop that you can't find anywhere | Your own. New accounts may get some free credits, after that it costs money | Optional, last choice |

You don't need the other sources in the add-on (Hyper3D, Meshy, Hunyuan3D, World Labs, fal.ai, RenderBoy, Premium).

**Getting the keys:**

- **Sketchfab:** make a free account on [sketchfab.com](https://sketchfab.com), open [your account settings](https://sketchfab.com/settings/password) and copy the **API token**.
- **Poly Pizza:** make a free account on [poly.pizza](https://poly.pizza), then create a key at [poly.pizza/settings/api](https://poly.pizza/settings/api).
- **Tripo:** make an account on [platform.tripo3d.ai](https://platform.tripo3d.ai) and create a key there. Read its current licence terms first: a model may only be used if they allow it in a published game.

**Check it:** ask your agent "Which Blender sources are on?". It should answer that Poly Haven and Sketchfab are on.

**Without an AI agent** you need no keys. Download by hand from the same websites. [ambientCG](https://ambientcg.com) is another good source of free CC0 textures.

**Rules for keys:** everyone uses their own. Never write one into a file of this project, a `.blend`, a commit, a screenshot or the group chat. If it happens, delete the key on the website and make a new one.

**Rules for downloaded models:**

- Use only **CC0** or **CC-BY** models. Check the licence of each one, because Sketchfab also has models with stricter licences. Nothing "non-commercial", nothing taken from other games.
- For everything you download, also CC0, write its name, author, link and licence in your hand-in note and add it to `Game/data/credits.js`. CC-BY without a credit may not be used.
- Look in Section 13 first. A model we already have costs nothing.
- It must fit the style in Section 8. If the shape is good but the look is cartoony, give it our textured materials.
- Realistic models are often far too heavy. Before you copy one around, bring it under the limits in Section 12: reduce the triangles, shrink its textures to 1024 × 1024 and merge its materials into yours.
- Don't spend money on this. If the free credits of a generator are used up, stop using it.

---

## 4. Setup (once)

Run all commands in PowerShell, from the `javascript-soulslike` folder.

**0. Finish Section 3 first:** add-ons installed, and Blender MCP with Poly Haven and Sketchfab on if you use an AI agent.

**1. Get the newest project.** Pull the latest `development` and check that `tools/blender/map_area.py` and `tools/blender/map_areas.json` exist.

**2. Make your own branch**, for example `map/castle`.

**3. Create your Blender file.** Replace `castle` with your area, in both places:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup --python tools/blender/map_area.py -- start castle "../map_work/castle.blend"
```

It must end with `DONE`. The file goes into a new folder `map_work` **next to** the project, so it isn't uploaded to Git by accident. The command refuses to overwrite an existing file. If Blender is installed elsewhere, change the first path.

**4. Open the file in Blender** and check these settings:

- **View (N panel > View tab):** Clip End `2000 m`. Otherwise far parts disappear.
- **Snapping (magnet at the top):** Increment, with Absolute Grid Snap on. Turn it off in the forest.
- **Edit > Preferences > Navigation:** in the Walk settings, turn **Gravity** on and set View Height `1.6 m` and Walk Speed `4.3 m/s`. This is Orin's eye height and running speed.

**5. Turn on backups.** Save numbered copies every day (`castle_01.blend`, `castle_02.blend`) and copy the newest one to your cloud storage. Git does not keep this file for you.

### What you see in the file

| Collection | Contents | Yours to edit? |
| :--- | :--- | :--- |
| `Guide (do not edit)` | Coloured floors, wire boxes for room heights, openings and big pieces, names of places | No. It isn't exported. Hide the parts you don't need with the eye |
| `Visual` | Empty. Buildings, walls, floors, ground | Yes |
| `Props` | Empty. Everything that is copied: trees, crates, lamps, shelves | Yes |
| `Colliders` | Already holds flat floors and ramps for all stairs (in the forest only the bridge, because its ground is made by hand) | Yes, add the rest |
| `Far` | Empty. Your plain-block version, seen from far away | Yes |
| `Markers` | One arrow per enemy, item, gate, lever, Memory Echo and lamp | Only as Section 10 says |

A wire box in the guide shows the full space of a room: its floor, and its ceiling at the right height. Walls go **outside** the box, never inside it.

---

## 5. Work order, step by step

Do the whole area in each step before you start the next one. A complete plain area is worth more than one beautiful room.

### Step 1: Look around

Open the drawing beside Blender. Walk your sheet's "Way through" once from start to end with **View > Navigation > Walk Navigation** (`Shift` + `` ` ``). You should be able to say where Orin comes in, what he sees first, and where he leaves.

### Step 2: Plain blocks

Build everything as plain grey boxes in `Visual`: walls, ceilings, house bodies, towers, big pieces. No details, no textures.

- Start with the walls around each floor, then ceilings, then houses, then big props.
- Every edge of a floor needs a wall, a railing or a house, unless it leads to another floor or is a planned drop.

**Done when** you can walk the whole area in Walk Navigation and no wall is missing.

### Step 3: Colliders

Add the colliders now, while the shapes are still simple (Section 9). Then run the check:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup "../map_work/castle.blend" --python tools/blender/map_area.py -- check
```

Save in Blender before you run it: the check reads the saved file. It changes nothing.

**Done when** no error mentions colliders, floors or markers.

### Step 4: Save the far version

Copy your plain blocks into `Far`: select them, `Shift+D`, then `M` > `Far`. Delete everything there that can't be seen from outside, such as inner walls and furniture. Give all of it one material named `Far`. At most 8,000 triangles.

The Lower Kingdom is underground and can't be seen from outside. Put one plain box around the whole area into `Far` there.

Hide `Far` afterwards. It stands in the same place as your real walls.

### Step 5: Hand in the plain version (checkpoint 1)

Export and hand in as Section 14 describes. **Don't wait for an answer.** Continue with step 6.

### Step 6: The kit

Make the pieces you will repeat, once, and well: one wall, one wall with a window, one pillar, one door frame, one railing, one stair, one lamp. Your sheet lists them under "Pieces to make". Check Section 13 first.

### Step 7: Replace the blocks

Go room by room in the order Orin walks. Replace blocks with finished pieces, in the style of Section 8. The colliders stay as they are.

### Step 8: Props and light

Add props, lamps and light markers (Section 11). Put details where Orin looks: door frames, stair tops, around items and at the end of long views.

### Step 9: Check, walk, export, hand in (checkpoint 2)

1. Run the check until it says `READY TO EXPORT`.
2. Go through your sheet's self-check and the list in Section 14.
3. Export and hand in.

**If time runs short:** finish the main route first, then the side rooms, then decoration. A plain but complete area can ship. A half area can't.

---

## 6. Measurements

### Directions and units

- 1 Blender unit = 1 metre. x = east, y = north, z = up.
- 0, 0, 0 is the castle gate at bridge height. All four files share it, so the areas fit together by themselves. **Never move your area to the origin.**
- Heights on the sheets are the top of the floor you walk on.

### Orin and the enemies

| Thing | Size |
| :--- | :--- |
| Orin | 1.8 m tall, runs 4.3 m/s, sprints 6.7 m/s |
| Largest normal enemy | 2.5 m tall |
| Smallest doorway | 3 m wide, 4 m high in the clear |
| Smallest free path past props on a main route | 3 m |
| Free height above every floor | 2.6 m at least, better 4 m, because the camera needs room |

### Buildings

- Right angles only, on a 3 m or 6 m grid. Exceptions: the forest, and the two octagon arenas.
- Walls 3 m thick between big rooms, 1.5 m around houses. Never thinner than 0.5 m.
- The wall face on the room side lies exactly on the edge of the guide floor.
- Houses are 12 to 18 m high. Floors inside are 0.3 m thick or more.

### Stairs

| Kind | Step height | Step depth | Slope |
| :--- | :--- | :--- | :--- |
| Large stairs | 0.25 m | 0.50 m | 26.6° |
| Stairs in the stair tower T3 | 0.25 m | 0.375 m | 33.7° |
| Steep indoor stairs (T2, T5, T6) | 0.25 m | 0.333 m | 36.9° |

Your sheet gives the number of steps for each staircase. Model real steps in `Visual`. The collider stays the **smooth ramp** that is already there. The step edges must touch the ramp: its line runs through the front edges of the steps, so no step stands out above it by more than a few centimetres.

### Slopes and natural ground

**Build slopes gentle. You never need a steep hill to stop the player.** On the new map, ground steeper than 50° is slippery: Orin can't climb it, and he slides down with the full fall damage. So walkable and closed ground must look clearly different:

| Ground | Slope |
| :--- | :--- |
| Orin walks here | 0 to 15° is best, 30° at most. Stairs are the only exception |
| Orin must not get up here | 50° or more, or a wall, or an invisible box |
| **Avoid** | 30 to 50°. Nobody can tell whether it is a path |

- The planned slopes may be **gentler** than on the sheet where there is room for a longer way. Their start and end heights stay the same. Write it in your note.
- Hillsides and banks that are only scenery can be as gentle as you like, as long as an invisible box closes them.
- Ground over 50° stops Orin from climbing up, but not from falling down. Where he must not fall, still use a box or a railing.

### Drops and falling

| Height | What happens |
| :--- | :--- |
| Under 6 m | Nothing |
| 6 to 9 m | Hard landing, no damage |
| 9 m | About 17% of maximum health |
| 18 m | About 67% |
| 24 m and more | Death |

Any edge with a drop of more than 6 m needs a railing (1.1 m, with collider) or a wall, except where the sheet plans a jump.

### Ladders

Without a model, the game draws its own iron ladder: 0.9 m wide, usually 24 rungs and 9 m. The marker's `rungs` says how many: one rung is 0.375 m. You always leave the room:

- A **flat, vertical wall** behind it, at least 2 m wide, over the whole height of the ladder. The rungs stand 0.3 m in front of it.
- Flat floor of 2 × 2 m at the bottom and at the top.
- 1.5 m of free air behind the climber, all the way up.
- No railing at the top where Orin climbs over (2 m wide gap).

**Modelling a ladder (optional):** an area doesn't have to model its ladder. If you do, put it in the `Ladders` collection (not `Visual` or `Props`):

- One mesh object. Its origin sits on the **lower** floor directly under the rungs (same position and rotation as the ladder's marker, scale `(1, 1, 1)`).
- Add a custom property `marker` set to the marker's exact name (for example `LADDER_FOREST_CLIFF`). This property links the model to the marker, not the object's name.
- Place rung `k` at `k × 0.375 m` so the top rung is level with the upper floor (the climbing animations are authored for `0.375 m` rung spacing).
- For a folded shortcut ladder, you may also add a second mesh with the same `marker` property plus `part` = `folded`, with its origin on the **upper** floor right above the rungs to show the raised bundle. Without it, the game draws its own raised bundle.
- `map_area.py check` validates origin, rotation, scale, height bounds, triangle/material counts and textures. `export` (or `export ladders`) writes `<area>_ladders.glb` separately.

---

## 7. Collections and names

- The five collections `Visual`, `Props`, `Colliders`, `Far` and `Markers` must keep exactly these names. You can make sub-collections inside them, for example `Visual > Market`.
- `Ladders` is an optional sixth collection (created empty by `start`) for modelled ladders exported to `<area>_ladders.glb`. If an area doesn't model its ladder, leave it empty.
- Give objects readable English names: `Tavern front wall`, not `Cube.047`.
- Colliders start with `COL_`, for example `COL_TAVERN_WALL_N`.
- **The forest ground collider must be one object named exactly `COL_TERRAIN_F05`.** The game plays soil footsteps on it.
- Your own test objects, reference pictures and cameras: put them in the Guide collection or delete them. Anything outside the five collections isn't exported.

---

## 8. Modelling and materials

### Style

**Semi-realistic dark fantasy, about the level of Dark Souls 3.** The world should look believable, old and heavy. It doesn't have to look like a photo, and it must not look like a cartoon or a low-poly game.

| | Do | Don't |
| :--- | :--- | :--- |
| **Shapes** | Real proportions. Slightly uneven stones, chipped corners, sagging beams | Toy-like, chubby or exaggerated shapes. Perfectly straight, clean boxes |
| **Surfaces** | Realistic textures: stone, plaster, wood, metal and cloth with dirt, cracks, moss and wear | One flat colour on a large surface. Painted cartoon outlines or gradients |
| **Colours** | Muted and natural: greys, browns, dark greens, faded cloth | Bright or strongly saturated colours, except fire, lamps and magic |
| **Rock and cliffs** | Craggy, with hard broken edges and a rough rock texture | Smooth, melted-looking rock. Square, block-like ledges |
| **Grass and soil** | Soft, rounded ground | Visible triangles |
| **Shine** | Mostly rough. Only wet stone and metal shine a little | Plastic-looking surfaces |

- Tired and abandoned, not gory. No modern objects and no real writing or logos.
- Few large details beat many small ones. **Let the textures carry the small detail** (cracks, joints, wood grain), not extra triangles. All limits in Section 12 stay the same.
- The first hand-in stays plain blocks. The style counts for the second one.
- Not sure? Look at a screenshot of a similar place in Dark Souls 3 for the mood. Never copy its models or textures.

### Modelling rules

1. **Copy repeated things with `Alt+D`, not `Shift+D`.** `Alt+D` shares one model, so 40 crates cost about as much as one. This matters more for speed than anything else here.
2. **Never mirror with a negative scale.** Rotate instead.
3. **Don't join props or trees into buildings.** They stay separate objects in `Props`.
4. **Don't model what nobody sees:** the back of closed houses, the underside of floors, the inside of solid blocks.
5. Apply scale before the check: `Ctrl+A > Scale`. In `Visual`, apply the rotation too. In `Props` you may turn copies freely and scale them evenly (the same number for x, y and z).
6. Normals point outwards: `Alt+N > Recalculate Outside` in Edit Mode. Turn on **Viewport Overlays > Face Orientation**: everything you can see should be blue.
7. No two faces in exactly the same place. They flicker in the game.
8. Join the plain walls of one room into one object when it is finished. Keep an area under about 400 objects in `Visual`.
9. Modifiers are fine. The export applies them.

### Materials

- Only the **Principled BSDF** with these inputs: Base Color, Roughness, Metallic, Normal, Emission, and Alpha for leaves. A Color Attribute node (vertex colours) into Base Color also works. Procedural nodes such as Noise, ColorRamp or Mix **don't export**.
- Image textures: at most 1024 × 1024. They need a UV map. Repeat textures by scaling the UVs, not with a Mapping node.
- At most **15 materials** in your area. When you paste or import models, Blender makes copies such as `Stone.001`. Merge them: select one object with each, then pick the original in the material list.
- Every large surface (walls, floors, roofs, rock, wood) needs a **colour texture**. Add a **normal** and a **roughness** texture where Orin comes close. Plain colours are only fine for small or dark parts such as nails, chains and window holes.
- Good textures: [Poly Haven](https://polyhaven.com/textures), 1K size. Take colour, normal (the **GL** version) and roughness. Leave out displacement, because the game doesn't use it.
- Keep the size of stones and planks believable next to Orin (about 1.8 m tall), and the same in every room.
- Reuse the materials from the current map (Section 13), so that all areas match. Some of them have no texture yet; the list there says which.
- No transparent glass. Use a dark or glowing solid material for windows. Leaves use a picture with hard cut-out edges.

---

## 9. Colliders

Colliders are invisible simple shapes. They decide where Orin and the enemies can walk, what stops the camera, and later where enemies can find their way. **Most map bugs come from missing or messy colliders.**

### Rules

1. **Boxes, not copies of the models.** A house is one box. A pillar is one box. A market stall is one box.
2. Name them `COL_…`, put them in `Colliders`, apply the scale. They need no material.
3. **Closed and thick.** Every collider is a closed shape and at least 0.5 m thick. Thin planes let things through.
4. **Overlap them slightly** at corners. A 2 cm gap is enough to get stuck in.
5. **Walls reach the ceiling**, or go 10 m above the floor outside. Otherwise the camera slides through.
6. Rooms lower than 10 m need a **ceiling collider** too.
7. Stairs keep their smooth ramp. Don't add colliders for single steps.
8. Door openings stay **open**. Don't put a collider where a gate, a one-way door or a fog gate will be: those bring their own.
9. Props Orin would bump into need a box: tables, carts, crates, shelves, pillars. Small things need none: books, cups, plants under 0.4 m, rubble under 0.3 m.
10. No tiny ledges or narrow gaps. A gap Orin can enter must be 1.5 m wide or closed completely.
11. If a place looks reachable but isn't meant to be, close it with a plain invisible box.
12. Hills and rocks under 50° don't stop Orin, and he can fall down anywhere. Close them with boxes (see "Slopes and natural ground" in Section 6).

### What the script already made

`COL_FLOOR_…` and `COL_STAIRS_…` are the exact floors and ramps, 0.5 m thick. Keep them. The planned holes (bridge, lift shaft) are already cut out.

---

## 10. Markers

Every arrow in `Markers` is something the game will place: an enemy, an item, a gate, a lamp.

- **The origin of the arrow stands on the floor.** Its **direction** is where the thing looks. In Blender, an arrow with rotation Z = 0 looks **south** (−y). 90° looks east, 180° north, −90° west.
- The name and the values under **Object Properties > Custom Properties** tell the game what it is. Don't change them, and don't rename, scale or parent a marker.
- You may move a marker by up to **1.5 m** when something stands in its way. Move it further only if it can't work otherwise, and write it down.
- **Never move:** `CONNECTION_…`, `BOSS_…`, `ARENA_CENTRE`, `INTERACT_T03_FINAL_CHOICE`, `WATER_…`, `LIFT_…`, `LADDER_…`, `FOG_GATE_…` and `GATE_…`.
- Keep 1.5 m free around every enemy, item, lever, NPC and Memory Echo.
- In the forest, markers are put on your ground automatically during the export, if they are less than 1 m off.

| Prefix | Meaning |
| :--- | :--- |
| `SPAWN_` | Where Orin starts |
| `CONNECTION_` | Where two areas meet |
| `ENEMY_STD_`, `ENEMY_ELITE_` | Normal enemy, strong enemy. `type` says which one, `pack` says who helps whom |
| `PATROL_<enemy>_1, _2 …` | The points this enemy walks between |
| `BOSS_` | Boss |
| `REST_` | Memory Echo |
| `MEMORY_` | Memory the player can read |
| `ITEM_`, `ECHO_` | Loot, Reminiscence Echo |
| `NPC_`, `INTERACT_` | Spirit, blacksmith, the final choice |
| `GATE_`, `DOOR_` | Moving gate or door. `width`, `height` and `opens_from` describe it |
| `LEVER_` | Lever. `target` says what it opens |
| `FOG_GATE_` | Fog gate |
| `LADDER_`, `LIFT_`, `WATER_` | Ladder, lift, water surface |
| `LIGHT_` | Lamp |
| `MEMORIES_` | A group of floating Memories (Lower Kingdom). The game draws them, so keep the place open and model nothing |

---

## 11. Light

Blender lights are **not** exported. Work like this:

1. Build the lamp, torch or fireplace as a normal prop. Give its glowing part a material with Emission, so that it looks lit.
2. Add a light marker at the flame: copy an existing `LIGHT_` marker with `Shift+D`. If your area has none, add an Empty (Arrows) in `Markers` and give it two custom properties of type String: `category` = `light`, and `color`.
3. Name it `LIGHT_<area letter>_<place>_<number>`, for example `LIGHT_C_KITCHEN_1`. Area letters: F, T, C, L.

**Real fire:** for `fire`, model a simple solid flame with a material whose name ends in `fire`, within 3 m of the marker. The game hides it and shows real fire of the same size there: from 0.4 m high a campfire with smoke, below that a lantern or torch.

| `color` | Look | Where |
| :--- | :--- | :--- |
| `fire` | Orange, flickering | Fireplaces, camp fires, torches |
| `warm` | Soft yellow | Lanterns, candles, windows |
| `blue` | Pale blue | Lower Kingdom. Its sheet plans a few `warm` candles too, and no fire |
| `violet` | Violet-blue | Sealed Wing |
| `moon` | Cold white-blue, weak | Moonlight through windows |

**The limit that matters:** the game lights only the **8 nearest** lamps at once, and only within about 30 m. So place one lamp every 9 to 15 m, not five in one corner. Everything else can glow with Emission alone.

Put light where Orin should go: doors, stairs, levers and items. Enemies must be visible before they attack.

---

## 12. Limits

The check reports all of these.

| Thing | Limit |
| :--- | :--- |
| `Visual` of one area | 150,000 triangles |
| One tree | 1,500 triangles |
| One normal prop | 500 triangles, 1,500 for special ones |
| One landmark (statue, large gate, fountain) | 8,000 triangles |
| `Colliders` | 15,000 triangles |
| `Far` | 8,000 triangles, 1 material |
| Materials | 15 |
| Textures | 1024 × 1024 |

Show the numbers in Blender with **Viewport Overlays > Statistics**. If a model is too heavy, use the **Decimate** modifier (Collapse), then look at it from 5 m away. If it still looks right, it is right.

**The trees in the current map have 3,000 to 6,300 triangles.** Bring them under 1,500 before you copy them around.

---

## 13. Models you can reuse

Import them with **File > Import > glTF 2.0**. It brings in a whole file at once, so do it in a **second, empty Blender window**, copy the parts you need with `Ctrl+C`, and paste them into your file with `Ctrl+V`. Then:

- Move the pasted object into `Visual` or `Props`.
- Move its origin to the object: **Object > Set Origin > Origin to Geometry**.
- Clear its parent (`Alt+P > Clear and Keep Transformation`) and apply its scale.
- Merge its materials with the ones you already have (Section 8).

**`public/models/map/surface_visual.glb`** (old forest, town and castle)

| What | Object names |
| :--- | :--- |
| Houses, 370 to 840 triangles | `C02 · South block …`, `C02 · West town edge …`, `C05 · Court north east …`, `C05 · Outer north neighborhood …` |
| Market stalls | `C02 · EastRoad Vendor Stall Back / North / South`, `C02 · Dyer and cloth merchant`, `C02 · Wayside potter`, `C02 · Orchard goods` |
| Wagons | `C02 · NE CrossStreet Wagon Barricade`, `VIS_S2_ROOK_ALCOVE_WAGON` |
| Barrels and crates | `C02 · EastRoad Vendor Barrels South`, `C02 · EastRoad Vendor Crates North`, `C05 · North passage store crates` |
| Fountain (must be used for Geron's arena) | `C05 · Fountain of the four springs` |
| Lanterns | `A2 · Lantern wall brackets` |
| Vaults and ribs | `C06 · Continuous barrel vault`, `C06 · Lantern house and undercroft ribs` |
| Stone bridge | `C04 · Stone arch bridge and dry moat` |
| Tents | `TENT_01`, `TENT_02` |
| Trees, bushes, ferns, rocks | `CommonTree…`, `DeadTree…`, `Pine…`, `TwistedTree…`, `Bush_Common…`, `Fern_1…`, `Rock_Medium_1…` |

**`public/models/map/lower_visual.glb`** (old Lower Kingdom)

| What | Object names |
| :--- | :--- |
| Memory shelves | `VIS_L06_ArchiveShelves_01` to `_04` |
| Books. Heavy: over 5,000 triangles per shelf, so take only a few rows | `A03_BOOKS_L06_Shelf01_Batched`, light ones: `VIS_L07_ShelfProp_Books_01` |
| Collapsed shelf, broken shelves | `VIS_L07_CollapsedShelf_LeverC`, `VIS_L09_BrokenShelves_01` |
| Bays and tablets | `VIS_L07_AlcovePedestal_01`, `A03_L07_MemoryBay_01_Tablet` |
| Bookcases, reading table, benches, lectern | `A03_L09_Prop_…` |
| Arches | `A03_L04_EastStoneArch`, `DET_B_L10_ThresholdArch_01` |
| Rubble | `ENV_RUBBLE_L08_01`, `VIS_L07_ShelfProp_Rubble_…` |

**`public/models/props/`**: `lantern_post.glb` is a lamp you can use. The levers, gates and the lift there are only for checking sizes.

**Materials worth keeping**

These have a texture and can be used as they are: `Old town · weathered masonry`, `Royal courses · dressed ashlar`, `Road · worn cobblestone`, both roofs, `A03_Brick_Wall`, `Rocks`, `Bark_…`, `Leaves_…`, and every `MI_…` material (`MI_UnevenBrick`, `MI_RockTrim`, `MI_Plaster`, `MI_WoodTrim`, `MI_Trim_Metal` and so on, most of them with normal and roughness textures too).

**All others in this table are one plain colour.** Use them as the colour guide, and give them a realistic texture in the same tone before you put them on a large surface.

| Use | Names |
| :--- | :--- |
| Town walls and plaster | `Old town · weathered masonry`, `Limewash · ash / bone / clay / lichen` |
| Royal stone, castle | `Royal courses · dressed ashlar`, `Mouldings · pale cut limestone`, `MAT_CASTLE_STONE` |
| Roofs | `Roof · smoke slate`, `Roof · weathered madder` |
| Wood and metal | `Oak · rubbed edges`, `MAT_DARK_WOOD`, `Forge · wrought iron`, `MAT_BRASS_ACCENT` |
| Streets | `Road · worn cobblestone` |
| Cloth | `Geron · oxblood cloth`, `Market textiles · …` |
| Lower Kingdom | `A03_Archive_Dressed_Stone`, `A03_Slate_Flagstones`, `A03_Ruin_Fractured_Stone`, `MAT_LOWER_SLATE` |
| Forest | `Bark_…`, `Leaves_…`, `Rocks`, `M_Terrain_VertexColor` |

---

## 14. Handing in

### Export

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup "../map_work/castle.blend" --python tools/blender/map_area.py -- export
```

It runs the check first, then writes these files into `public/models/map_v2/`. Your `.blend` isn't changed.

- `castle_visual.glb`, `castle_collider.glb`, `castle_far.glb`, `castle_markers.json`

**Don't use Blender's own export menu.** The script also moves everything to its place in the game, and the menu doesn't.

### Last look before you hand in

- [ ] The check says `READY TO EXPORT`.
- [ ] Every warning is fixed, or explained in the note.
- [ ] I walked the main route from start to end with Walk Navigation, and every side route.
- [ ] No holes: I looked along every wall, corner and stair edge.
- [ ] Every opening has the size on the sheet, and nothing stands in it.
- [ ] Every item, lever and Memory Echo can be reached, with 1.5 m free around it.
- [ ] Face Orientation shows only blue where Orin can look.
- [ ] Second hand-in: every large surface has a realistic texture, and nothing looks cartoony or plain (Section 8, Style).
- [ ] My sheet's self-check is done.

### What to send

1. A pull request from your branch to `development` with **only** your four files in `public/models/map_v2/`. Don't merge it yourself.
2. Your newest `.blend`, through the team's shared drive.
3. Screenshots: one from above, and one from Orin's eye height in each room.
4. This note, filled in:

```markdown
Area and checkpoint (1 plain / 2 finished):
Check result (copy the whole output):
What I changed from the sheet, where and why:
Markers I moved by more than 1.5 m:
Warnings I left, and why:
Not finished:
Downloaded models, textures and sounds: name, author, link, licence (also add them to Game/data/credits.js):
```

The audit happens after you hand in. You don't need to wait for it.

---

## 15. Problems and answers

| Problem | Answer |
| :--- | :--- |
| `STOPPED: … already exists` | The file is there already. Open it, or choose another name for a fresh start |
| `This file wasn't made with 'start'` | You are building in another file. Make one with `start` and copy your work into it |
| I can't click the guide | That is on purpose. Hide or show it with the eye in the outliner |
| Parts disappear when I zoom out | View > Clip End `2000 m` |
| `no collider floor at …` | Go to the x and y in the message: N panel > View > 3D Cursor, type the position, then `Shift+S`. A floor is missing, too low, or has a hole |
| `open edge, Orin could walk out` | A wall collider is missing there, or it is lower than 1 m. If the jump is planned on the sheet, explain it in the note |
| `less than 2.6 m of room` | Something hangs too low: a ceiling, a beam, or a collider of the floor above |
| `Scale not applied` | Select the objects, `Ctrl+A > Scale` |
| `mirrored with a negative scale` | Rotate the original by 180° instead, or apply the scale and recalculate the normals |
| `materials, the limit is 15` | Merge the copies that end in `.001`, `.002` |
| `objects are in no working collection` | Select them, press `M`, choose the right collection |
| A texture is missing or pink | File > External Data > Find Missing Files, then Pack Resources |
| A surface is invisible from one side in the game | Its normals point the wrong way (Section 8, rule 6) |
| Surfaces flicker | Two faces lie in the same place. Delete one or move it by 2 cm |
| I can't see my work in the game | Correct. The game doesn't load the new files yet. Use Walk Navigation |

