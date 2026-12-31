"""
AIGEN
prompt 1: lay out every floor, stair and marker of a redesigned map area at its exact place in Blender, then check and export the finished area, so teammates never type coordinates
prompt 2: support optional Ladders collection with model validation, separate <area>_ladders.glb export, and standalone 'export ladders' command

The coordinates come from map_areas.json (metres, x east, y north, z up, 0,0,0 = Connection 1).
How to use it, step by step: .agents/skills/soulslike-map-builder/references/map_building_guide.md

  start <area> <file.blend>    makes a new Blender file with the guide, colliders of flat floors and stairs, and all markers
  check                        reads the opened file and prints what is missing or wrong. Changes nothing
  export                       runs the check, then writes the game files into public/models/map_v2. Never saves the .blend
  export ladders               runs the check, then writes only <area>_ladders.glb into public/models/map_v2. Never saves the .blend

<area> is forest, town, castle or lower. Run from the javascript-soulslike folder, in PowerShell:

  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b --factory-startup --python tools/blender/map_area.py -- start castle "../map_work/castle.blend"
  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b --factory-startup "../map_work/castle.blend" --python tools/blender/map_area.py -- check
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, "..", "..", "public", "models", "map_v2")
AREAS = ("forest", "town", "castle", "lower")
WORK = ("Visual", "Props", "Colliders", "Far", "Markers")
FACE = {"S": 0, "E": 90, "N": 180, "W": -90}  # degrees around z. An object at 0 looks along -y, which is south
UP = {"N": (0, 1), "S": (0, -1), "E": (1, 0), "W": (-1, 0)}

MAX_BUILDING_TRIS = 150_000
MAX_COLLIDER_TRIS = 15_000
MAX_FOREST_COLLIDER_TRIS = 140_000  # AIMOD: the forest collides with its own ground, stones and trunks, so that nothing invisible stands beside them
MAX_FAR_TRIS = 8_000
MAX_PROP_TRIS = 1_500
MAX_LANDMARK_TRIS = 8_000
MAX_LADDER_TRIS = 2_000
MAX_LADDER_MATERIALS = 2
MAX_MATERIALS = 15
MAX_TEXTURE = 1024
HEADROOM = 2.6
RUNG = 0.375


def load(area):
    with open(os.path.join(HERE, "map_areas.json"), encoding="utf-8") as file:
        data = json.load(file)
    return data["areas"][area], data["gameOffset"]


# ------------------------------------------------------------------ shapes
def corners(entry):
    if "rect" in entry:
        x0, y0, x1, y1 = entry["rect"]
        return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    points = [tuple(p) for p in entry["poly"]]
    turn = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1]))
    return points if turn > 0 else points[::-1]


def along(path, p):
    """How far along the path p is, from 0 to 1. On a bend it averages the path nearby, so the ground has no sharp steps."""
    if len(path) > 2:
        length, total, weights = 0.0, 0.0, 0.0
        for a, b in zip(path, path[1:]):
            part = math.hypot(b[0] - a[0], b[1] - a[1])
            count = max(1, math.ceil(part / .5))
            for i in range(count):
                t = (i + .5) / count
                weight = part / count / ((a[0] + (b[0] - a[0]) * t - p[0]) ** 2 + (a[1] + (b[1] - a[1]) * t - p[1]) ** 2 + 2) ** 2
                total += weight * (length + part * t)
                weights += weight
            length += part
        return total / weights / length
    total, best = 0.0, (1e9, 0.0)
    for a, b in zip(path, path[1:]):
        d = (b[0] - a[0], b[1] - a[1])
        length = math.hypot(*d)
        t = max(0, min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / length ** 2))
        gap = math.hypot(a[0] + d[0] * t - p[0], a[1] + d[1] * t - p[1])
        if gap < best[0]:
            best = (gap, total + length * t)
        total += length
    return best[1] / total


def height_at(entry, p):
    if "up" in entry:  # stairs
        x0, y0, x1, y1 = entry["rect"]
        t = {"N": (p[1] - y0) / (y1 - y0), "S": (y1 - p[1]) / (y1 - y0), "E": (p[0] - x0) / (x1 - x0), "W": (x1 - p[0]) / (x1 - x0)}[entry["up"]]
        return entry["z0"] + (entry["z1"] - entry["z0"]) * max(0, min(1, t))
    if "path" in entry:  # forest slopes
        return entry["z0"] + (entry["z1"] - entry["z0"]) * along(entry["path"], p)
    return entry["z"]


def inside(shape, p):
    result, j = False, len(shape) - 1
    for i in range(len(shape)):
        a, b = shape[i], shape[j]
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
            result = not result
        j = i
    return result


def prism(name, shape, bottom, top):
    """A closed block. bottom and top are heights per corner."""
    n = len(shape)
    verts = [(x, y, z) for (x, y), z in zip(shape, bottom)] + [(x, y, z) for (x, y), z in zip(shape, top)]
    flat = tessellate_polygon([[Vector((x, y, 0)) for x, y in shape]])
    faces = []
    for a, b, c in flat:
        cross = (shape[b][0] - shape[a][0]) * (shape[c][1] - shape[a][1]) - (shape[b][1] - shape[a][1]) * (shape[c][0] - shape[a][0])
        if cross < 0:
            b, c = c, b
        faces += [(a + n, b + n, c + n), (a, c, b)]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    return bpy.data.objects.new(name, mesh)


def slope_grid(name, entry, size=1.0):
    """The ground of a forest slope as small squares, because a slope that bends isn't flat."""
    shape = corners(entry)
    x0, y0 = min(p[0] for p in shape), min(p[1] for p in shape)
    columns, rows = int((max(p[0] for p in shape) - x0) / size) + 1, int((max(p[1] for p in shape) - y0) / size) + 1
    index, verts, faces = {}, [], []

    def corner(i, j):
        if (i, j) not in index:
            p = (x0 + i * size, y0 + j * size)
            index[(i, j)] = len(verts)
            verts.append((*p, height_at(entry, p) - .02))
        return index[(i, j)]

    for i in range(columns):
        for j in range(rows):
            if inside(shape, (x0 + (i + .5) * size, y0 + (j + .5) * size)):
                faces.append((corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    return bpy.data.objects.new(name, mesh)


def frame(name, entry):
    """Only the edges of a box, to show a height without hiding anything."""
    shape, n = corners(entry), len(corners(entry))
    low = [height_at(entry, p) for p in shape]
    verts = [(*p, z) for p, z in zip(shape, low)] + [(*p, z + entry["h"]) for p, z in zip(shape, low)]
    edges = [e for i in range(n) for e in ((i, (i + 1) % n), (i + n, (i + 1) % n + n))]
    edges += [(i, i + n) for i in range(0, n, max(1, n // 8))]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, edges, [])
    return bpy.data.objects.new(name, mesh)


# ------------------------------------------------------------------ start
def material(name, colour):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.diffuse_color = (*colour, 1)
    return mat


def start(area, path):
    if area not in AREAS:
        sys.exit(f"Unknown area '{area}'. Use one of: {', '.join(AREAS)}")
    path = os.path.abspath(path)
    if os.path.exists(path):
        sys.exit(f"STOPPED: {path} already exists. Nothing was changed. Choose another file name.")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data, _ = load(area)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["map_area"] = area

    def collection(name, parent=scene.collection):
        made = bpy.data.collections.new(name)
        parent.children.link(made)
        return made

    guide = collection("Guide (do not edit)")
    parts = {key: collection(f"Guide {key}", guide) for key in ("floors", "rooms", "openings", "big pieces", "names")}
    work = {name: collection(name) for name in WORK}
    collection("Ladders")

    levels = sorted({round(e.get("z", e.get("z1", 0)), 1) for e in data["floors"] + data["slopes"] + data["stairs"]})

    def colour(z):
        t = levels.index(round(z, 1)) / max(1, len(levels) - 1)
        return (.12 + .5 * t, .32 + .22 * t, .5 - .28 * t)

    def add(coll, obj, look=None, wire=False):
        if look:
            obj.data.materials.append(look)
        if wire:
            obj.display_type = "WIRE"
        obj.hide_render = True
        coll.objects.link(obj)
        return obj

    for entry in data["floors"] + data["slopes"] + data["stairs"]:
        shape = corners(entry)
        tops = [height_at(entry, p) for p in shape]
        z = entry.get("z", entry.get("z1", 0))
        ground = slope_grid(f"G {entry['name']}", entry) if "path" in entry else prism(f"G {entry['name']}", shape, [t - .06 for t in tops], [t - .02 for t in tops])
        add(parts["floors"], ground, material(f"Guide {z:g} m", colour(z)))
        add(parts["rooms"], frame(f"G room {entry['name']}", entry), wire=True)
        label = bpy.data.curves.new(f"G name {entry['name']}", "FONT")
        label.body = f"{entry['name']}\n{entry['z']:g} m" if "z" in entry else f"{entry['name']}\n{entry['z0']:g} to {entry['z1']:g} m"
        label.size = max(.35, min(1.6, min(max(p[0] for p in shape) - min(p[0] for p in shape), 14) / 9))
        label.align_x, label.align_y = "CENTER", "CENTER"
        text = bpy.data.objects.new(label.name, label)
        middle = (sum(p[0] for p in shape) / len(shape), sum(p[1] for p in shape) / len(shape))
        text.location = (*middle, height_at(entry, middle) + .3)
        add(parts["names"], text)
    for entry in data["openings"]:
        add(parts["openings"], frame(f"G opening {entry['name']}", entry), wire=True)
    for entry in data["blocks"]:
        add(parts["big pieces"], frame(f"G piece {entry['name']}", entry), wire=True)

    # The floors and ramps Orin walks on. The forest's ground is modelled by hand, so it only gets its flat, built parts.
    walk = [e for e in data["floors"] + data["stairs"] if area != "forest" or e["name"].startswith("Bridge deck")]
    for entry in walk:
        shape = corners(entry)
        tops = [height_at(entry, p) for p in shape]
        kind = "STAIRS" if "up" in entry else "FLOOR"
        name = f"COL_{kind}_{entry['name'].upper().replace(' ', '_').replace(',', '').replace(chr(39), '')}"
        obj = prism(name, shape, [t - .5 for t in tops], tops)
        obj.display_type = "WIRE"
        work["Colliders"].objects.link(obj)

    for marker in data["markers"]:
        empty = bpy.data.objects.new(marker["name"], None)
        empty.empty_display_type = "ARROWS"
        empty.empty_display_size = 1
        empty.show_name = True
        empty.location = marker["pos"]
        empty.rotation_euler.z = math.radians(FACE[marker["face"]]) if "face" in marker else 0
        empty["category"] = marker["category"]
        for key, value in marker["props"].items():
            empty[key] = value
        work["Markers"].objects.link(empty)

    for coll in (guide, *parts.values()):
        coll.hide_select = True
        coll.hide_render = True
    for window in bpy.context.window_manager.windows:
        for region in window.screen.areas:
            if region.type == "VIEW_3D":
                region.spaces.active.clip_end = 2000
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f"DONE: {path}\n  {len(data['floors']) + len(data['slopes'])} floors, {len(data['stairs'])} stairs, {len(data['markers'])} markers")


# ------------------------------------------------------------------ check
def objects_in(name, kinds=("MESH",)):
    coll = bpy.data.collections.get(name)
    return [o for o in coll.all_objects if o.type in kinds] if coll else []


def triangles(obj, graph):
    mesh = obj.evaluated_get(graph).data
    return sum(len(p.vertices) - 2 for p in mesh.polygons)


def collider_tree(graph):
    verts, faces = [], []
    for obj in objects_in("Colliders"):
        mesh, base = obj.evaluated_get(graph).data, len(verts)
        verts += [obj.matrix_world @ v.co for v in mesh.vertices]
        faces += [[base + i for i in p.vertices] for p in mesh.polygons]
    return BVHTree.FromPolygons(verts, faces) if faces else None


def check():
    area = bpy.context.scene.get("map_area")
    if area not in AREAS:
        sys.exit("This file wasn't made with 'start', so the script doesn't know which area it is.")
    data, _ = load(area)
    graph = bpy.context.evaluated_depsgraph_get()
    errors, warnings, facts = [], [], []

    # objects
    for name in WORK:
        if not bpy.data.collections.get(name):
            errors.append(f"The collection '{name}' is missing. Its name must be exactly that.")
    known = {o.name for name in WORK for o in objects_in(name, ("MESH", "EMPTY", "CURVE", "FONT", "SURFACE", "META", "LIGHT", "CAMERA"))}
    ladders_coll = bpy.data.collections.get("Ladders")
    ladder_objs = list(ladders_coll.all_objects) if ladders_coll else []
    known |= {o.name for o in ladder_objs}
    guide = bpy.data.collections.get("Guide (do not edit)")
    known |= {o.name for o in guide.all_objects} if guide else set()
    lost = sorted(o.name for o in bpy.context.scene.objects if o.name not in known)
    if lost:
        errors.append(f"{len(lost)} objects are in no working collection and won't be exported: {', '.join(lost[:8])}")
    wrong = [o.name for name in ("Visual", "Props", "Colliders", "Far") for o in objects_in(name, ("CURVE", "FONT", "SURFACE", "META", "LIGHT", "CAMERA"))]
    if wrong:
        errors.append(f"Only meshes are exported. Convert or remove: {', '.join(wrong[:8])}")
    for name in ("Visual", "Props", "Colliders"):
        flipped = [o.name for o in objects_in(name) if o.matrix_world.determinant() < 0]
        if flipped:
            errors.append(f"{name}: mirrored with a negative scale, rotate instead: {', '.join(flipped[:8])}")
    scaled = [o.name for name in ("Visual", "Colliders") for o in objects_in(name) if any(abs(s - 1) > .001 for s in o.scale)]
    if scaled:
        errors.append(f"Scale not applied (Ctrl+A > Scale) on {len(scaled)} objects: {', '.join(scaled[:8])}")
    unnamed = [o.name for o in objects_in("Colliders") if not o.name.startswith("COL_")]
    if unnamed:
        errors.append(f"Collider names must start with COL_: {', '.join(unnamed[:8])}")

    # budgets
    built = sum(triangles(o, graph) for o in objects_in("Visual"))
    solid = sum(triangles(o, graph) for o in objects_in("Colliders"))
    far = sum(triangles(o, graph) for o in objects_in("Far"))
    models = {}
    for o in objects_in("Props"):
        models.setdefault(o.data.name, [o, 0])[1] += 1
    prop_total = sum(triangles(o, graph) * count for o, count in models.values())
    facts.append(f"Triangles: buildings {built:,}, props {prop_total:,} ({len(models)} models), colliders {solid:,}, far version {far:,}")
    if built > MAX_BUILDING_TRIS:
        errors.append(f"Visual has {built:,} triangles, the limit is {MAX_BUILDING_TRIS:,}.")
    solid_limit = MAX_FOREST_COLLIDER_TRIS if area == "forest" else MAX_COLLIDER_TRIS  # AIMOD: the hand-made forest has its own limit
    if solid > solid_limit:
        errors.append(f"Colliders have {solid:,} triangles, the limit is {solid_limit:,}. Use boxes, not copies of the models.")
    if far > MAX_FAR_TRIS:
        warnings.append(f"Far has {far:,} triangles, the limit is {MAX_FAR_TRIS:,}.")
    if not far:
        warnings.append("Far is empty. Put the plain-block version there (step 4 of the guide).")
    for o, count in models.values():
        amount = triangles(o, graph)
        if amount > MAX_LANDMARK_TRIS or (amount > MAX_PROP_TRIS and count > 3):
            warnings.append(f"Prop '{o.name}' has {amount:,} triangles and is used {count} times. Limits: {MAX_PROP_TRIS:,}, or {MAX_LANDMARK_TRIS:,} for a landmark used up to 3 times.")

    # materials
    used, blank = set(), []
    for o in objects_in("Visual") + objects_in("Props"):
        mats = [s.material for s in o.material_slots if s.material]
        used.update(mats)
        if not mats:
            blank.append(o.name)
    facts.append(f"Materials: {len(used)}")
    if blank:
        errors.append(f"{len(blank)} objects have no material: {', '.join(blank[:8])}")
    if len(used) > MAX_MATERIALS:
        warnings.append(f"{len(used)} materials, the limit is {MAX_MATERIALS}. Look for copies such as 'Stone.001'.")
    ladder_mats = {s.material for o in ladder_objs if o.type == "MESH" for s in o.material_slots if s.material}
    images = {n.image for m in (used | ladder_mats) if m.node_tree for n in m.node_tree.nodes if n.type == "TEX_IMAGE" and n.image}
    big = [i.name for i in images if max(i.size) > MAX_TEXTURE]
    if big:
        errors.append(f"Textures larger than {MAX_TEXTURE} px: {', '.join(big[:8])}")
    gone = [i.name for i in images if i.size[0] == 0]
    if gone:
        errors.append(f"Texture files not found: {', '.join(gone[:8])}")

    # markers
    tree = collider_tree(graph)
    markers, floating = {o.name: o for o in objects_in("Markers", ("EMPTY",))}, []
    planned = {m["name"]: m for m in data["markers"]}
    missing = [n for n in planned if n not in markers]
    if missing:
        errors.append(f"Markers missing: {', '.join(missing)}")
    for name, o in markers.items():
        if "category" not in o:
            errors.append(f"Marker {name} has no 'category'. Copy an existing marker of the same kind instead of adding a new empty.")
        place = o.matrix_world.translation
        kind = o.get("category")
        if name in planned:
            moved = (place - Vector(planned[name]["pos"])).length
            if moved > 1.5:
                warnings.append(f"Marker {name} is {moved:.1f} m away from the plan.")
        if tree and kind not in ("light", "water", "lift", "seam", "marker", "gate"):
            hit = tree.ray_cast(place + Vector((0, 0, 1)), Vector((0, 0, -1)), 6)[0]
            if hit is None:
                floating.append(name)
            elif abs(hit.z - place.z) > (1 if area == "forest" else .25):  # the forest export puts them on the ground
                errors.append(f"Marker {name} is {place.z - hit.z:+.2f} m off the floor. Put it on the floor.")

    if floating:
        errors.append(f"{len(floating)} markers have no collider floor under them: {', '.join(floating[:6])}")

    # ladders
    if ladder_objs:
        seen_ladders, ladder_count, ladder_tris = {}, 0, 0
        for o in ladder_objs:
            if o.type != "MESH":
                errors.append(f"Ladder '{o.name}' is not a mesh ({o.type}).")
                continue
            marker_name = o.get("marker")
            if not marker_name or not isinstance(marker_name, str):
                errors.append(f"Ladder '{o.name}' has no 'marker' custom property.")
                continue
            if marker_name not in markers:
                errors.append(f"Ladder '{o.name}' references missing marker '{marker_name}' in Markers.")
                continue
            part = str(o.get("part") or "")
            key = (marker_name, part)
            if key in seen_ladders:
                label = f" (part='{part}')" if part else ""
                errors.append(f"Duplicate ladder for marker '{marker_name}'{label}: '{seen_ladders[key]}' and '{o.name}'.")
            else:
                seen_ladders[key] = o.name

            m = markers[marker_name]
            rungs = m.get("rungs")
            if not isinstance(rungs, (int, float)) or rungs <= 0:
                errors.append(f"Marker '{marker_name}' for ladder '{o.name}' has no valid 'rungs' property.")
                continue
            height = rungs * RUNG

            expected_pos = m.matrix_world.translation.copy()
            if part == "folded":
                expected_pos.z += height
            dist = (o.matrix_world.translation - expected_pos).length
            if dist > 0.05:
                errors.append(f"Ladder '{o.name}' origin is {dist:.2f} m from marker '{marker_name}' (limit 0.05 m).")

            rot_diff = math.degrees(o.matrix_world.to_quaternion().normalized().rotation_difference(m.matrix_world.to_quaternion().normalized()).angle)
            if rot_diff > 1.0:
                errors.append(f"Ladder '{o.name}' rotation differs from marker '{marker_name}' by {rot_diff:.1f}° (limit 1°).")
            scale = o.matrix_world.to_scale()
            if o.matrix_world.determinant() < 0 or any(abs(s - 1.0) > 0.001 for s in scale):
                errors.append(f"Ladder '{o.name}' scale is ({scale.x:.3f}, {scale.y:.3f}, {scale.z:.3f}), must be (1, 1, 1).")

            eval_mesh = o.evaluated_get(graph).data
            if part != "folded":
                if not eval_mesh.vertices:
                    errors.append(f"Ladder '{o.name}' has no vertices.")
                else:
                    zs = [v.co.z for v in eval_mesh.vertices]
                    z_min, z_max = min(zs), max(zs)
                    if not (-0.25 <= z_min <= 0.05):
                        errors.append(f"Ladder '{o.name}' lowest point is {z_min:.2f} m (must be between -0.25 and +0.05 m).")
                    if not (height - 0.05 <= z_max <= height + 0.25):
                        errors.append(f"Ladder '{o.name}' highest point is {z_max:.2f} m (must be between {height - 0.05:.2f} and {height + 0.25:.2f} m).")

            tris = triangles(o, graph)
            mats = {s.material for s in o.material_slots if s.material}
            ladder_count += 1
            ladder_tris += tris
            if tris > MAX_LADDER_TRIS:
                warnings.append(f"Ladder '{o.name}' has {tris:,} triangles (limit {MAX_LADDER_TRIS:,}).")
            if len(mats) > MAX_LADDER_MATERIALS:
                warnings.append(f"Ladder '{o.name}' has {len(mats)} materials (limit {MAX_LADDER_MATERIALS}).")
        if ladder_count:
            noun = "model" if ladder_count == 1 else "models"
            facts.append(f"Ladders: {ladder_count} {noun}, {ladder_tris:,} triangles")

    # can Orin stand and walk everywhere, and is every edge closed?
    if not tree:
        errors.append("There are no colliders, so nothing is solid.")
    else:
        floors = data["floors"] + data["slopes"] + data["stairs"]
        shapes = [(e, corners(e)) for e in floors]
        pieces = [(corners(b), b["z"], b["z"] + b["h"]) for b in data["blocks"]]
        down, up = Vector((0, 0, -1)), Vector((0, 0, 1))
        for entry, shape in shapes:
            loose = 1.2 if "path" in entry or area == "forest" else .3
            xs, ys = [p[0] for p in shape], [p[1] for p in shape]
            step = max(.75, min(3, min(max(xs) - min(xs), max(ys) - min(ys)) / 4))
            total, no_floor, low = 0, [], []
            x = min(xs) + step / 2
            while x < max(xs):
                y = min(ys) + step / 2
                while y < max(ys):
                    p = (x, y)
                    z = height_at(entry, p)
                    covered = any(b0 - .1 <= z + .5 <= b1 and inside(s, p) for s, b0, b1 in pieces)
                    covered = covered or any("up" in o and o is not entry and inside(s, p) and z - .1 <= height_at(o, p) < z + HEADROOM + .6 for o, s in shapes)  # under a staircase
                    if inside(shape, p) and not covered:
                        total += 1
                        hit = tree.ray_cast(Vector((x, y, z + 1.3)), down, 1.3 + loose)[0]
                        if hit is None or hit.z > z + loose:
                            no_floor.append(p)
                        elif tree.ray_cast(hit + Vector((0, 0, .3)), up, HEADROOM - .3)[0]:
                            low.append(p)
                    y += step
                x += step
            if total and len(no_floor) > total * (.1 if area == "forest" else .05):  # AIMOD: the rims of the forest's cliffs are hand-made and not straight
                errors.append(f"{entry['name']}: no collider floor at {len(no_floor)} of {total} tested spots, first at x {no_floor[0][0]:.1f}, y {no_floor[0][1]:.1f}")
            if total and len(low) > total * .1:
                warnings.append(f"{entry['name']}: less than {HEADROOM} m of room above the floor at {len(low)} of {total} spots, first at x {low[0][0]:.1f}, y {low[0][1]:.1f}")

            if area == "forest":
                continue  # AIMOD: its edges are rocks and deep drops now, without invisible walls, so a missing wall is no fault there
            holes = []
            for a, b in zip(shape, shape[1:] + shape[:1]):
                length = math.hypot(b[0] - a[0], b[1] - a[1])
                if length < .01:
                    continue
                side = ((b[1] - a[1]) / length, -(b[0] - a[0]) / length)  # points outwards
                for i in range(max(1, int(length))):
                    t = (i + .5) / max(1, int(length))
                    e = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
                    z = height_at(entry, e)
                    out = [(e[0] + side[0] * d, e[1] + side[1] * d) for d in (.3, 1.6, 3.2)]
                    # another floor beside it, or below it: an opening or a drop that belongs there
                    if any(inside(s, q) and height_at(o, q) < z + 1.2 for o, s in shapes if o is not entry for q in out):
                        continue
                    origin = Vector((e[0] - side[0] * .7, e[1] - side[1] * .7, z + 1))
                    if tree.ray_cast(origin, Vector((*side, 0)), 6)[0] is None:
                        holes.append(e)
            if holes:
                warnings.append(f"{entry['name']}: open edge, Orin could walk out at {len(holes)} spots, first at x {holes[0][0]:.1f}, y {holes[0][1]:.1f}")

    print(f"\n===== CHECK: {data['title']} =====")
    for line in facts:
        print("  " + line)
    print(f"\nERRORS ({len(errors)}), fix all of them:")
    for line in errors or ["none"]:
        print("  - " + line)
    print(f"\nWARNINGS ({len(warnings)}), fix them or explain them in your hand-in note:")
    for line in warnings or ["none"]:
        print("  - " + line)
    print("\nRESULT: " + ("NOT READY" if errors else "READY TO EXPORT"))
    return not errors


# ------------------------------------------------------------------ export
def _shift_to_game(names, offset):
    move = Vector((offset[0], -offset[2], offset[1]))
    seen = set()
    for name in names:
        for o in objects_in(name):
            if o.parent is None and o.name not in seen:
                o.matrix_world.translation += move
                seen.add(o.name)
    bpy.context.view_layer.update()


def _write_glb(file, names, textures, extras=False):
    chosen = [o for n in names for o in objects_in(n)]
    if not chosen:
        print(f"  skipped {file}: nothing in {' or '.join(names)}")
        return
    for layer in bpy.context.view_layer.layer_collection.children:
        layer.exclude = False
        layer.hide_viewport = False
    for n in names:
        if n in bpy.data.collections:
            bpy.data.collections[n].hide_viewport = False
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    root_objects = bpy.context.scene.collection.objects
    for o in chosen:
        if o.name not in root_objects:
            root_objects.link(o)
        o.hide_select = False
        o.hide_viewport = False
        o.hide_set(False)
        o.select_set(True)
    path = os.path.abspath(os.path.join(OUT_DIR, file))
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
        export_extras=extras,
        export_draco_mesh_compression_enable=False, export_cameras=False, export_lights=False, export_animations=False,
        export_materials="EXPORT" if textures else "NONE", export_image_format="WEBP" if textures else "NONE",
        export_normals=textures, export_texcoords=textures, export_vertex_color="MATERIAL" if textures else "NONE",  # AIMOD: colliders need only their shape, which makes the file about five times smaller
    )
    print(f"  wrote {path} ({os.path.getsize(path) / 1e6:.1f} MB)")


def export(ladders_only=False):
    ready = check()
    area = bpy.context.scene["map_area"]
    data, offset = load(area)
    os.makedirs(OUT_DIR, exist_ok=True)

    if ladders_only:
        _shift_to_game(("Ladders",), offset)
        _write_glb(f"{area}_ladders.glb", ("Ladders",), True, extras=True)
        if not ready:
            print("NOTE: the check found errors, so this export is only a preview. Don't hand it in yet.")
        return

    tree = collider_tree(bpy.context.evaluated_depsgraph_get()) if area == "forest" else None
    marks = []
    for o in sorted(objects_in("Markers", ("EMPTY",)), key=lambda m: m.name):
        x, y, z = o.matrix_world.translation
        if tree and o.get("category") not in ("light", "water", "lift", "seam", "marker", "gate"):
            hit = tree.ray_cast(Vector((x, y, z + 1)), Vector((0, 0, -1)), 2)[0]  # hand-made ground is never exactly at the planned height
            z = hit.z if hit else z
        yaw = round(o.matrix_world.to_euler().z, 4)
        marks.append({
            "name": o.name, "area": data["area"], "category": o.get("category", "marker"),
            "position": [round(x + offset[0], 3), round(z + offset[1], 3), round(offset[2] - y, 3)],
            "rotationY": yaw, "yaw": yaw,
            "blenderPosition": [round(x, 3), round(y, 3), round(z, 3)],
            "properties": {k: o[k] for k in o.keys() if k != "category" and isinstance(o[k], (str, int, float, bool))},
        })
    with open(os.path.join(OUT_DIR, f"{area}_markers.json"), "w", encoding="utf-8") as file:
        json.dump({"schemaVersion": 2, "worldOrigin": "Connection 1", "coordinateSystem": "threejs_y_up_meters", "markers": {data["area"]: marks}}, file, indent=1)

    # Move everything to its place in the game. Only in memory: this file is never saved.
    _shift_to_game(("Visual", "Props", "Colliders", "Far", "Ladders"), offset)

    _write_glb(f"{area}_visual.glb", ("Visual", "Props"), True)
    _write_glb(f"{area}_collider.glb", ("Colliders",), False)
    _write_glb(f"{area}_far.glb", ("Far",), True)
    _write_glb(f"{area}_ladders.glb", ("Ladders",), True, extras=True)
    print(f"  wrote {area}_markers.json ({len(marks)} markers)")
    if not ready:
        print("NOTE: the check found errors, so this export is only a preview. Don't hand it in yet.")


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if args[:1] == ["start"] and len(args) == 3:
        start(args[1], args[2])
    elif args == ["check"]:
        check()
    elif args == ["export"]:
        export()
    elif args == ["export", "ladders"]:
        export(ladders_only=True)
    else:
        sys.exit(__doc__)
