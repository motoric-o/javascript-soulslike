---
name: soulslike-map-builder
description: >-
  Build an area of the new Mnelum Kingdom map in Blender: Forest, Kingdom Town
  with Geron's arena, Castle or Lower Kingdom. Use for creating the area's
  Blender file, modelling, colliders, markers, light markers, checking,
  exporting, handing in, or auditing a map area. Not for game code.
---

# Soulslike Map Builder

Everything needed to build one area of the new map in Blender. It stands on its own: you don't need `soulslike-dev-handoff`, which is for game code.

## 1. Where things stand

- The four areas were designed and locked on December 30, 2026. Building them in Blender comes now.
- **The Lower Kingdom has a new, final layout since January 1, 2027.** Only the lift stayed where it was. Blocks built before that don't fit any more: start a new file and bring over the models and materials ([sheet](./references/map_lower_kingdom.md)).
- The new map is a separate set of files in `public/models/map_v2/`. The game doesn't load them yet; GavMS writes that part (`.agents/plans/MAP_LOADER_PLAN.md`). The map in the game today, `public/models/map/`, stays as it is.
- Every builder hands in twice. The project lead audits both.

| Hand-in | When | What |
| :--- | :--- | :--- |
| First | **Sunday, January 3** | The whole area in plain blocks, with colliders, markers and the far version |
| Second | **Wednesday, January 6** | The finished area |

| Area | Builder |
| :--- | :--- |
| Forest | Lead |
| Kingdom Town and Geron's arena | Hans-Maulana |
| Castle | GavMS |
| Lower Kingdom | FerdinandBrian |

- **Shared pieces:** the Lower Kingdom reuses the arena wall and pillar of the town, and the vaults and columns of the castle's undercroft. Their builders make these first and share them early.

## 2. What to read

Read the guide first, then **only the sheet of your area**.

| What | File |
| :--- | :--- |
| How to build, check, export and hand in | [references/map_building_guide.md](./references/map_building_guide.md) |
| Forest | [references/map_forest.md](./references/map_forest.md) |
| Kingdom Town and Geron's arena | [references/map_town.md](./references/map_town.md) |
| Castle | [references/map_castle.md](./references/map_castle.md) |
| Lower Kingdom | [references/map_lower_kingdom.md](./references/map_lower_kingdom.md) |
| Drawings of all areas | `references/images/` |

| Tool | What it does |
| :--- | :--- |
| `tools/blender/map_area.py` | Makes the Blender file (`start`), checks it (`check`), exports it (`export`) |
| `tools/blender/map_areas.json` | Every position and size. The tables in the sheets come from here |

**When sources disagree:** the area sheet, then the guide, then the drawing. `floor_map_spec.md`, `BLENDER_MCP_SPEC.md` and `public/models/map/markers.json` are about the old map. Don't use them here.

## 3. The rules that matter most

1. Never change `public/models/map/`, `Game/`, `Engine/`, `map_area.py` or `map_areas.json`.
2. Positions, sizes and marker names are fixed. The look is the builder's, within one style: **semi-realistic dark fantasy, about the level of Dark Souls 3**. Realistic, worn textures and muted colours; no cartoony or flat-coloured low-poly look (guide, Section 8).
3. Never move the area to the origin. All four areas share 0, 0, 0.
4. Colliders are plain, closed, thick boxes. Repeated models are copied with `Alt+D`.
5. Export only with the script, never with Blender's export menu.
6. API keys are personal. Never write one into a file, a commit or the chat.
7. **Set up before building** (guide, Section 3): install the add-ons for your area. If an AI agent helps you, also connect Blender MCP and turn on Poly Haven and Sketchfab.
8. When something is unclear, decide, continue, and write it into the hand-in note.
9. **Credit everything you download.** For every 3D model, texture and sound, free ones too: name, author, link and licence in the hand-in note, and a line in `Game/data/credits.js`.
10. **After the plain blocks, script your area:** real fire, sounds, levers, gates, doors and shortcuts, by `.agents/plans/MAP_SCRIPTING_PLAN.md`. For that work only, you may change the files in `Game/` that it names.

## 4. For AI agents

1. Ask which area it is, if that isn't clear.
2. **Before building, check the setup and remind the person of what is missing.** Use `get_addon_status` for the sources and Blender's preferences for the add-ons, and compare with the guide, Section 3. Wait until they have installed it or say they want to go on without it. Never ask for a key in the chat: they paste it into the add-on's settings themselves.
3. Read positions from `map_areas.json`. Don't measure them from the pictures.
   - `rect` is `[x0, y0, x1, y1]`, `poly` is a list of corners, `z` is the floor, `h` the free height above it.
   - Stairs climb from `z0` to `z1` in the direction `up`. `steps` is the number of steps.
   - `blocks` are the big pieces, `markers` are enemies, items, gates and lamps.
4. When you script in Blender, put everything into the five working collections, use linked copies (`object.copy()` without copying `.data`) for repeated things, and give objects readable names.
5. Work in small pieces: one room, look at it, then the next. Save a numbered copy before a large change.
6. Save the file and run the check after every room. Never report something as finished while the check shows errors.
7. If the sheet and the scene disagree, tell the person and write it into the hand-in note.
