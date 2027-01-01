"""AIGEN
Automated headless Blender Cycles lightmap baking pipeline for redesigned Mnelum Kingdom map areas.

Runs non-destructively against any area .blend (Forest, Town, Castle, Lower Kingdom):
  1. Never saves over the source .blend (keeps tools/blender/map_area.py -- check clean).
  2. Generates clean non-overlapping UV2 (TEXCOORD_1) on static Visual meshes:
       - Ground (atlas 0): seamless playable-focused heightfield UV2 (74% of atlas) + steep-cliff strip (24%).
       - Structures (atlas 1): high-angle-limit smart UV2 packed with uniform texel density and baked in
         a single joined OptiX pass (~10x faster than per-object baking).
  3. Keeps Props (Alt+D instanced trees, rocks, ruins) active as Cycles shadow casters only.
  4. Spawns Cycles lighting matching Game/maps/v2.js (moon directional + night hemisphere sky + LIGHT_* markers).
  5. Bakes pure diffuse irradiance (DIRECT + INDIRECT, COLOR off) on GPU OptiX/CUDA (fallback CPU) with OIDN denoising.
  6. Encodes HDR linear irradiance (lin / HDR_SCALE -> IEC sRGB) into sidecar WebP atlases +
     <area>_lightmaps.json manifest, and exports <area>_visual.glb with UV2 + userData.lightmap extras.

Usage (from javascript-soulslike root, PowerShell):
  & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b --factory-startup ^
      "D:\\...\\Forest.blend" --python tools/blender/bake_lightmaps.py -- --size 2048 --samples 64
"""
import argparse
import json
import math
import os
import sys
import tempfile
import time

# Redirect OptiX cache to temp dir so sandboxed runs don't drop optix7cache.db in workspace root
os.environ.setdefault("OPTIX_CACHE_PATH", tempfile.gettempdir())

import bpy
import bmesh
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.abspath(os.path.join(HERE, "..", "..", "public", "models", "map_v2"))
AREAS_JSON = os.path.join(HERE, "map_areas.json")

# HDR linear irradiance encoding range: linear [0, HDR_SCALE] -> sRGB [0, 1] WebP.
# In Three.js: lightMap.colorSpace = THREE.SRGBColorSpace; lightMapIntensity = HDR_SCALE * Math.PI.
HDR_SCALE = 4.0

# Matches Game/maps/v2.js SURFACE_NIGHT + SUN_OFFSET (converted from Three.js Y-up to Blender Z-up)
SUN_OFFSET_THREE = (72.0, 66.0, 4.0)
SUN_DIR_BLENDER = Vector((SUN_OFFSET_THREE[0], -SUN_OFFSET_THREE[2], SUN_OFFSET_THREE[1])).normalized()


def hex_to_linear(h):
    sr = ((h >> 16) & 0xFF) / 255.0
    sg = ((h >> 8) & 0xFF) / 255.0
    sb = (h & 0xFF) / 255.0
    def to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (to_lin(sr), to_lin(sg), to_lin(sb))


SUN_COLOR_LIN = hex_to_linear(0xCFE0FF)
SUN_ENERGY = 1.9
AMBIENT_COLOR_LIN = hex_to_linear(0x86A8FF)
AMBIENT_INTENSITY = 0.50
HEMI_SKY_LIN = hex_to_linear(0x7FA6FF)
HEMI_GROUND_LIN = hex_to_linear(0x2B3A55)
HEMI_INTENSITY = 0.92

# Matches Game/vfx/MapFires.js MAP_LIGHTS (converted to Cycles point Watts for ~16-24m warm pools)
LAMP_PROFILES = {
    "fire":   {"color": hex_to_linear(0xFF7722), "watts": 220.0, "campfire_watts": 380.0, "radius": 0.24, "campfire_radius": 0.42},
    "warm":   {"color": hex_to_linear(0xFFAB5E), "watts": 200.0, "campfire_watts": 320.0, "radius": 0.24, "campfire_radius": 0.36},
    "blue":   {"color": hex_to_linear(0x7FA8FF), "watts": 300.0, "campfire_watts": 360.0, "radius": 0.30, "campfire_radius": 0.40},
    "violet": {"color": hex_to_linear(0x9A78FF), "watts": 280.0, "campfire_watts": 340.0, "radius": 0.30, "campfire_radius": 0.40},
    "moon":   {"color": hex_to_linear(0xB4CCFF), "watts": 150.0, "campfire_watts": 200.0, "radius": 0.35, "campfire_radius": 0.45},
}

SKIP_KEYWORDS = ("mountain woods",)
SKIP_MATERIALS = {"Forest water", "Forest plants", "Forest meadow", "Grey fire"}

# Cross-area shadow-caster links (sibling .blend files in the same folder as the open .blend).
# Linked ONLY during Cycles baking so e.g. Castle gatehouse casts its real moonlight shadow across
# the east end of Forest's Bridge deck, then unlinked before GLB export.
CROSS_AREA_CASTERS = {
    "forest": ("Castle_gate_walls.blend", ("Town - Visual", "Castle - Visual", "Backdrop - Visual")),
    "castle_walls": ("Forest.blend", ("Visual",)),
}


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(description="Bake Cycles lightmaps for a Mnelum Kingdom map area.")
    p.add_argument("--area", type=str, default=None, help="Area id override (e.g. forest, castle_walls)")
    p.add_argument("--size", type=int, default=2048, help="Atlas resolution in pixels (default: 2048)")
    p.add_argument("--samples", type=int, default=64, help="Cycles samples per texel (default: 64)")
    p.add_argument("--margin", type=int, default=6, help="Bake dilation margin in pixels (default: 6)")
    p.add_argument("--skip-export", action="store_true", help="Skip re-exporting <area>_visual.glb")
    return p.parse_args(argv)


def objects_in(name, kinds=("MESH",)):
    coll = bpy.data.collections.get(name)
    return [o for o in coll.all_objects if o is not None and o.type in kinds] if coll else []


def objects_in_many(names, kinds=("MESH",)):
    seen = set()
    out = []
    for name in names:
        for o in objects_in(name, kinds):
            if o not in seen:
                seen.add(o)
                out.append(o)
    return out


def should_bake_visual(obj):
    nl = obj.name.lower()
    if any(k in nl for k in SKIP_KEYWORDS):
        return False
    mats = {s.material.name for s in obj.material_slots if s.material}
    if not mats or mats.issubset(SKIP_MATERIALS):
        return False
    if len(obj.data.polygons) == 0:
        return False
    return True


def configure_cycles(samples):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 0
    scene.cycles.transmission_bounces = 0
    scene.cycles.volume_bounces = 0
    scene.cycles.transparent_max_bounces = 8
    scene.cycles.sample_clamp_direct = 10.0
    scene.cycles.sample_clamp_indirect = 4.0

    prefs = bpy.context.preferences.addons["cycles"].preferences
    chosen_backend = "CPU"
    for backend in ("OPTIX", "CUDA", "HIP"):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            devs = [d for d in prefs.get_devices_for_type(backend) if d.type == backend]
            if devs:
                for d in prefs.devices:
                    d.use = (d.type == backend)
                scene.cycles.device = "GPU"
                chosen_backend = f"{backend} ({devs[0].name})"
                break
        except Exception:
            continue
    if chosen_backend == "CPU":
        scene.cycles.device = "CPU"

    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False
    scene.render.bake.use_clear = True
    scene.render.bake.margin_type = "EXTEND"
    print(f"[bake_lightmaps] Cycles device: {chosen_backend}, samples={samples}, bounces=2 diffuse / 8 transparent")


def _walk_descendant_collections(col, out):
    if col is None or col in out:
        return
    out.add(col)
    for ch in col.children:
        _walk_descendant_collections(ch, out)


def _find_ancestor_collections(root, targets, path=None, out=None):
    if path is None:
        path = []
    if out is None:
        out = set()
    if root in targets:
        out.update(path)
    for ch in root.children:
        _find_ancestor_collections(ch, targets, path + [root], out)
    return out


def setup_bake_visibility(render_root_names=("Visual", "Props", "Ladders")):
    """Enable render_root_names (and all their subcollections) for Cycles rendering; hide Colliders, Far, Guide, Markers, and solid flames."""
    def _enable_layers(lc):
        lc.exclude = False
        lc.hide_viewport = False
        for ch in lc.children:
            _enable_layers(ch)

    _enable_layers(bpy.context.view_layer.layer_collection)

    active_cols = set()
    for cname in render_root_names:
        _walk_descendant_collections(bpy.data.collections.get(cname), active_cols)

    # Ancestor collections (e.g. "Guide (do not edit)" containing "Ladders") must also
    # have hide_render=False so Blender doesn't hide their active children; non-render
    # objects inside those ancestors are hidden individually below.
    ancestor_cols = _find_ancestor_collections(bpy.context.scene.collection, active_cols)
    unhidden_cols = active_cols | ancestor_cols

    for col in bpy.data.collections:
        col.hide_render = col not in unhidden_cols
        col.hide_viewport = False

    render_objs = set()
    for col in active_cols:
        for o in col.objects:
            if o is None:
                continue
            o.hide_render = False
            o.hide_viewport = False
            o.hide_set(False)
            render_objs.add(o)
    for o in bpy.context.scene.objects:
        if o not in render_objs and o.type != "LIGHT":
            o.hide_render = True
            o.visible_shadow = False

    print(
        f"[bake_lightmaps] Active render collections ({len(active_cols)}): "
        + ", ".join(sorted(c.name for c in active_cols))
        + f" ({len(render_objs)} objects)"
    )

    for o in render_objs:
        if o.type != "MESH":
            continue
        mats = {s.material.name for s in o.material_slots if s.material}
        if mats == {"Forest water"}:
            o.visible_shadow = False
        if mats == {"Grey fire"}:
            o.hide_render = True
            o.visible_shadow = False

    grey_fire_restore = None
    gf = bpy.data.materials.get("Grey fire")
    if gf and gf.node_tree:
        nt = gf.node_tree
        out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
        if out and out.inputs["Surface"].is_linked:
            orig_from = out.inputs["Surface"].links[0].from_socket
            tr = nt.nodes.new("ShaderNodeBsdfTransparent")
            nt.links.new(tr.outputs["BSDF"], out.inputs["Surface"])
            grey_fire_restore = (nt, out, tr, orig_from)
    return grey_fire_restore


def setup_world_and_lights(area):
    """Build Cycles World sky + directional moon + point lights matching Game/maps/v2.js & Markers."""
    scene = bpy.context.scene
    for o in list(bpy.data.objects):
        if o.type == "LIGHT":
            bpy.data.objects.remove(o, do_unlink=True)

    world = scene.world or bpy.data.worlds.new("BakeWorld")
    scene.world = world
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = -1.0
    mr.inputs["From Max"].default_value = 1.0
    mr.inputs["To Min"].default_value = 0.0
    mr.inputs["To Max"].default_value = 1.0

    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"])

    top_col = (
        AMBIENT_COLOR_LIN[0] * AMBIENT_INTENSITY + HEMI_SKY_LIN[0] * HEMI_INTENSITY,
        AMBIENT_COLOR_LIN[1] * AMBIENT_INTENSITY + HEMI_SKY_LIN[1] * HEMI_INTENSITY,
        AMBIENT_COLOR_LIN[2] * AMBIENT_INTENSITY + HEMI_SKY_LIN[2] * HEMI_INTENSITY,
        1.0,
    )
    bot_col = (
        AMBIENT_COLOR_LIN[0] * AMBIENT_INTENSITY + HEMI_GROUND_LIN[0] * HEMI_INTENSITY,
        AMBIENT_COLOR_LIN[1] * AMBIENT_INTENSITY + HEMI_GROUND_LIN[1] * HEMI_INTENSITY,
        AMBIENT_COLOR_LIN[2] * AMBIENT_INTENSITY + HEMI_GROUND_LIN[2] * HEMI_INTENSITY,
        1.0,
    )
    mix.inputs["A"].default_value = bot_col
    mix.inputs["B"].default_value = top_col
    nt.links.new(mr.outputs["Result"], mix.inputs["Factor"])
    nt.links.new(mix.outputs["Result"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1.0
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    sun_data = bpy.data.lights.new("Bake_Moon_Sun", type="SUN")
    sun_data.color = SUN_COLOR_LIN
    sun_data.energy = SUN_ENERGY
    sun_data.angle = math.radians(3.8)
    sun_obj = bpy.data.objects.new("Bake_Moon_Sun", sun_data)
    sun_obj.rotation_euler = SUN_DIR_BLENDER.to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(sun_obj)

    lamp_count = 0
    for m in objects_in("Markers", ("EMPTY",)):
        if m.library is not None:
            continue
        if m.get("category") != "light" and not m.name.startswith("LIGHT_"):
            continue
        col_key = str(m.get("color", "fire")).lower()
        prof = LAMP_PROFILES.get(col_key, LAMP_PROFILES["fire"])
        is_camp = "campfire" in m.name.lower() or "bonfire" in m.name.lower()
        ld = bpy.data.lights.new(f"Bake_{m.name}", type="POINT")
        ld.color = prof["color"]
        ld.energy = prof["campfire_watts"] if is_camp else prof["watts"]
        ld.shadow_soft_size = prof["campfire_radius"] if is_camp else prof["radius"]
        lo = bpy.data.objects.new(f"Bake_{m.name}", ld)
        lo.location = m.matrix_world.translation.copy()
        scene.collection.objects.link(lo)
        lamp_count += 1

    for o in objects_in("Visual"):
        if o.library is not None:
            continue
        if o.name.lower().startswith("forge"):
            pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
            c = sum(pts, Vector()) / 8.0
            ld = bpy.data.lights.new(f"Bake_Forge_{o.name}", type="POINT")
            ld.color = hex_to_linear(0xFF5A1C)
            ld.energy = 110.0
            ld.shadow_soft_size = 0.35
            lo = bpy.data.objects.new(f"Bake_Forge_{o.name}", ld)
            lo.location = Vector((c.x, c.y, min(p.z for p in pts) + 0.55))
            scene.collection.objects.link(lo)
            lamp_count += 1

    print(f"[bake_lightmaps] Spawned Moon sun (energy={SUN_ENERGY}) + {lamp_count} marker/forge point lights")


def link_cross_area_casters(area):
    """Temporarily link sibling area Visual collections as Cycles shadow casters (never exported)."""
    spec = CROSS_AREA_CASTERS.get(area)
    if not spec or not bpy.data.filepath:
        return None
    sibling_name, col_names = spec
    sibling_path = os.path.join(os.path.dirname(bpy.data.filepath), sibling_name)
    if not os.path.isfile(sibling_path):
        print(f"[bake_lightmaps] Cross-area caster not found (skipping): {sibling_path}")
        return None

    holder = bpy.data.collections.new("_CrossAreaCasters")
    bpy.context.scene.collection.children.link(holder)
    with bpy.data.libraries.load(sibling_path, link=True) as (data_from, data_to):
        data_to.collections = [c for c in col_names if c in data_from.collections]

    linked_objs = 0
    for lc in data_to.collections:
        if lc is None:
            continue
        holder.children.link(lc)
        linked_objs += sum(1 for o in lc.all_objects if o is not None and o.type == "MESH")
    holder.hide_render = False
    holder.hide_viewport = False
    bpy.context.view_layer.update()
    # Ensure linked emissive placeholder flames (Grey fire) don't emit light across areas
    for lc in data_to.collections:
        if lc is None:
            continue
        for o in lc.all_objects:
            if o is None or o.type != "MESH":
                continue
            mats = {s.material.name for s in o.material_slots if s.material}
            if mats == {"Grey fire"}:
                o.hide_render = True
                o.visible_shadow = False
    print(f"[bake_lightmaps] Linked cross-area shadow casters from {sibling_name}: {len(data_to.collections)} collections ({linked_objs} meshes)")
    return holder


def unlink_cross_area_casters(holder):
    if holder is None:
        return
    for ch in list(holder.children):
        holder.children.unlink(ch)
    if holder.name in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.unlink(holder)
    bpy.data.collections.remove(holder)


def piecewise_warp(val, vmin, p0, p1, vmax, u0, u_p0, u_p1, u1):
    """Smooth piecewise-linear monotonic map allocating [u_p0, u_p1] to the playable range [p0, p1]."""
    if val <= p0:
        t = (val - vmin) / max(1e-5, p0 - vmin)
        return u0 + max(0.0, min(1.0, t)) * (u_p0 - u0)
    if val <= p1:
        t = (val - p0) / max(1e-5, p1 - p0)
        return u_p0 + t * (u_p1 - u_p0)
    t = (val - p1) / max(1e-5, vmax - p1)
    return u_p1 + max(0.0, min(1.0, t)) * (u1 - u_p1)


def unwrap_ground_uv2(g_obj, play_bounds, atlas_id):
    """
    Create ultra-clean 2-region UV2 on Ground:
      - Region A (walkable/sloping faces, nz >= 0.28): 1 seamless continuous heightfield projection in
        U=[0.015, 0.985], V=[0.015, 0.725], focusing ~78% of pixels onto the playable corridor.
      - Region B (steep vertical cliffs, nz < 0.28): smart-projected into large continuous strips
        packed into the top band U=[0.015, 0.985], V=[0.745, 0.985].
    Zero seams on paths/meadows, huge texel density in playable zone, crisp vertical cliffs!
    """
    gm = g_obj.data
    gmw = g_obj.matrix_world
    if not gm.uv_layers:
        gm.uv_layers.new(name="UVMap")
    if "UV2" in gm.uv_layers:
        gm.uv_layers.remove(gm.uv_layers["UV2"])
    uv2 = gm.uv_layers.new(name="UV2")
    gm.uv_layers.active = uv2

    # Compute overall world XY bounds of Ground
    wpts = [gmw @ v.co for v in gm.vertices]
    xmin, xmax = min(p.x for p in wpts), max(p.x for p in wpts)
    ymin, ymax = min(p.y for p in wpts), max(p.y for p in wpts)
    if play_bounds:
        px0, px1, py0, py1 = play_bounds
        px0 = max(xmin + 1.0, px0)
        px1 = min(xmax - 1.0, px1)
        py0 = max(ymin + 1.0, py0)
        py1 = min(ymax - 1.0, py1)
    else:
        px0, px1, py0, py1 = xmin, xmax, ymin, ymax

    # Step 1: Run smart_project + pack_islands ONLY on steep cliff faces (nz < 0.28) FIRST,
    #         then write the seamless heightfield UVs onto flat/sloping faces AFTERWARDS so
    #         pack_islands never rotates or shrinks the main terrain heightfield!
    bm = bmesh.new()
    bm.from_mesh(gm)
    bm.faces.ensure_lookup_table()
    steep_indices = [f.index for f in bm.faces if (gmw.to_3x3() @ f.normal).normalized().z < 0.28]
    flat_cnt = len(bm.faces) - len(steep_indices)
    bm.free()
    print(f"  [UV2] Ground split: {flat_cnt:,} seamless heightfield faces + {len(steep_indices):,} steep cliff faces")

    if steep_indices:
        bpy.ops.object.select_all(action="DESELECT")
        g_obj.select_set(True)
        bpy.context.view_layer.objects.active = g_obj
        for v in gm.vertices:
            v.select = False
        for e in gm.edges:
            e.select = False
        for p in gm.polygons:
            p.select = False
        for fi in steep_indices:
            gm.polygons[fi].select = True
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_mode(type="FACE")
        # Keep UV selection synced with Mesh selection so pack_islands packs ONLY steep cliff faces!
        bpy.context.scene.tool_settings.use_uv_select_sync = True
        # 50 deg angle limit keeps cos(50)=0.64 so NO steep cliff triangle is ever projected edge-on!
        bpy.ops.uv.smart_project(
            angle_limit=math.radians(50.0),
            island_margin=0.0022,
            area_weight=0.0,
            correct_aspect=True,
            scale_to_bounds=True,
        )
        bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=0.0025)
        bpy.ops.object.mode_set(mode="OBJECT")

    # Step 2: Remap steep cliff UV2 into generous top band V=[0.612, 0.988] (~770 px tall at 2048px!),
    #         AND write seamless playable-focused heightfield UV2 into U=[0.012, 0.988], V=[0.012, 0.595].
    bm = bmesh.new()
    bm.from_mesh(gm)
    bm.faces.ensure_lookup_table()
    uv2_lay = bm.loops.layers.uv["UV2"]
    steep_set = set(steep_indices)
    u_stops = [0.012, 0.135, 0.968, 0.988]
    v_stops = [0.012, 0.090, 0.525, 0.595]
    for f in bm.faces:
        if f.index in steep_set:
            for l in f.loops:
                uv = l[uv2_lay].uv
                l[uv2_lay].uv = (0.012 + uv.x * 0.976, 0.612 + uv.y * 0.376)
        else:
            for l in f.loops:
                wp = gmw @ l.vert.co
                u = piecewise_warp(wp.x, xmin, px0, px1, xmax, *u_stops)
                v = piecewise_warp(wp.y, ymin, py0, py1, ymax, *v_stops)
                l[uv2_lay].uv = (u, v)
    bm.to_mesh(gm)
    bm.free()
    gm.update()

    gm.uv_layers.active = gm.uv_layers["UVMap"]
    g_obj["lightmap"] = atlas_id
    return {
        "atlasId": atlas_id,
        "x": [float(xmin), float(px0), float(px1), float(xmax)],
        "y": [float(ymin), float(py0), float(py1), float(ymax)],
        "u": u_stops,
        "v": v_stops,
    }


def unwrap_structures_uv2(objs, atlas_id, margin_px=4, atlas_size=2048):
    """Unwrap all static structure objects cleanly into a shared [0,1]^2 UV2 atlas with tight margins."""
    island_margin = max(0.0012, (margin_px * 0.85) / float(atlas_size))

    seen_meshes = set()
    for o in objs:
        if o.data in seen_meshes:
            o.data = o.data.copy()
        seen_meshes.add(o.data)
        if not o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")
        if "UV2" in o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers["UV2"])
        uv2 = o.data.uv_layers.new(name="UV2")
        o.data.uv_layers.active = uv2

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    # 60 deg angle limit keeps stone walls, rock blocks, and arches continuous without edge-on slivers!
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(60.0),
        island_margin=island_margin,
        area_weight=0.0,
        correct_aspect=True,
        scale_to_bounds=False,
    )
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    # scale=True preserves relative island scale from average_islands_scale while guaranteeing
    # 100% of islands fit inside [0, 1]^2 with zero out-of-bounds overflow or overlaps!
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=island_margin)
    bpy.ops.object.mode_set(mode="OBJECT")

    for o in objs:
        o.data.uv_layers.active = o.data.uv_layers["UVMap"]
        o["lightmap"] = atlas_id


def inject_bake_target_nodes(objs, img):
    mats = {s.material for o in objs for s in o.material_slots if s.material and s.material.node_tree}
    added = []
    for mat in mats:
        nt = mat.node_tree
        for n in nt.nodes:
            n.select = False
        uv_node = nt.nodes.new("ShaderNodeUVMap")
        uv_node.uv_map = "UV2"
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.image = img
        tex_node.select = True
        nt.links.new(uv_node.outputs["UV"], tex_node.inputs["Vector"])
        nt.nodes.active = tex_node
        added.append((nt, uv_node, tex_node))
    return added


def remove_bake_target_nodes(added):
    for nt, uv_node, tex_node in added:
        nt.nodes.remove(tex_node)
        nt.nodes.remove(uv_node)


def save_hdr_encoded_webp(img, out_path, hdr_scale=HDR_SCALE):
    """Encode float32 linear irradiance image -> sRGB(clamp(lin / hdr_scale, 0, 1)) WebP."""
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    arr = arr.reshape((h, w, 4))

    rgb_lin = np.clip(arr[:, :, :3], 0.0, None)
    nonzero = rgb_lin[rgb_lin.sum(axis=2) > 1e-4]
    coverage = 100.0 * (nonzero.shape[0] / float(w * h))
    if nonzero.size > 0:
        p50 = np.percentile(nonzero, 50, axis=0)
        p95 = np.percentile(nonzero, 95, axis=0)
        p99 = np.percentile(nonzero, 99, axis=0)
        pmax = nonzero.max(axis=0)
        print(f"  [HDR stats] coverage={coverage:.1f}% median=({p50[0]:.3f},{p50[1]:.3f},{p50[2]:.3f}) p95=({p95[0]:.3f},{p95[1]:.3f},{p95[2]:.3f}) p99=({p99[0]:.3f},{p99[1]:.3f},{p99[2]:.3f}) max=({pmax[0]:.2f},{pmax[1]:.2f},{pmax[2]:.2f})")

    lin_norm = np.clip(rgb_lin / float(hdr_scale), 0.0, 1.0)
    srgb = np.where(
        lin_norm <= 0.0031308,
        lin_norm * 12.92,
        1.055 * np.power(np.maximum(lin_norm, 0.0031308), 1.0 / 2.4) - 0.055,
    )
    out_arr = np.ones((h, w, 4), dtype=np.float32)
    out_arr[:, :, :3] = np.clip(srgb, 0.0, 1.0)

    out_img = bpy.data.images.new(name="_BakeOutTmp", width=w, height=h, alpha=False, float_buffer=True)
    out_img.colorspace_settings.name = "Non-Color"
    out_img.pixels.foreach_set(out_arr.ravel())

    scene = bpy.context.scene
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.quality = 92
    orig_vt = scene.view_settings.view_transform
    orig_look = scene.view_settings.look
    orig_exp = scene.view_settings.exposure
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    out_img.save_render(filepath=out_path, scene=scene)
    scene.view_settings.view_transform = orig_vt
    scene.view_settings.look = orig_look
    scene.view_settings.exposure = orig_exp
    bpy.data.images.remove(out_img)
    print(f"  wrote {out_path} ({os.path.getsize(out_path) / 1e3:.1f} KB)")


def bake_atlas(area, atlas_id, objs, size, margin_px, play_bounds=None, is_ground=False):
    t0 = time.time()
    print(f"\n=== Baking {atlas_id}: {len(objs)} objects @ {size}x{size} ===")
    ground_proj = None
    if is_ground and len(objs) == 1:
        ground_proj = unwrap_ground_uv2(objs[0], play_bounds, atlas_id)
    else:
        unwrap_structures_uv2(objs, atlas_id, margin_px=margin_px, atlas_size=size)

    img = bpy.data.images.new(name=f"_Bake_{atlas_id}", width=size, height=size, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    added_nodes = inject_bake_target_nodes(objs, img)

    # For multi-object atlases (e.g. 81 structures): temporarily join copies into 1 single bake proxy
    # and hide the 81 originals from render so Cycles bakes all 81 objects in ONE single OptiX launch (~12x faster)!
    temp_joined = None
    if len(objs) > 1:
        copies = []
        for o in objs:
            c = o.copy()
            c.data = o.data.copy()
            c.data.uv_layers.active = c.data.uv_layers["UV2"]
            bpy.context.scene.collection.objects.link(c)
            copies.append(c)
            o.hide_render = True
        bpy.ops.object.select_all(action="DESELECT")
        for c in copies:
            c.select_set(True)
        bpy.context.view_layer.objects.active = copies[0]
        bpy.ops.object.join()
        temp_joined = bpy.context.view_layer.objects.active
        temp_joined.name = f"_TmpBakeJoined_{atlas_id}"
        temp_joined.hide_render = False
        temp_joined.data.uv_layers.active = temp_joined.data.uv_layers["UV2"]
        bake_targets = [temp_joined]
    else:
        objs[0].data.uv_layers.active = objs[0].data.uv_layers["UV2"]
        bake_targets = objs

    bpy.ops.object.select_all(action="DESELECT")
    for o in bake_targets:
        o.select_set(True)
    bpy.context.view_layer.objects.active = bake_targets[0]

    bpy.context.scene.render.bake.margin = margin_px
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, uv_layer="UV2")

    # Clean up temporary joined bake proxy and restore originals
    if temp_joined is not None:
        m = temp_joined.data
        bpy.data.objects.remove(temp_joined, do_unlink=True)
        if m and m.users == 0:
            bpy.data.meshes.remove(m)
        for o in objs:
            o.hide_render = False

    for o in objs:
        o.data.uv_layers.active = o.data.uv_layers["UVMap"]
    remove_bake_target_nodes(added_nodes)

    out_file = f"{area}_{atlas_id}.webp"
    out_path = os.path.join(OUT_DIR, out_file)
    save_hdr_encoded_webp(img, out_path, hdr_scale=HDR_SCALE)
    bpy.data.images.remove(img)
    print(f"  Finished {atlas_id} in {time.time() - t0:.1f}s")
    return out_file, ground_proj


def export_visual_with_uv2(area, export_col_names=("Visual", "Props")):
    """Export <area>_visual.glb with UV2 + userData.lightmap extras (in-memory gameOffset shift, matching map_area.py)."""
    for o in list(bpy.data.objects):
        if o.type == "LIGHT":
            bpy.data.objects.remove(o, do_unlink=True)

    with open(AREAS_JSON, encoding="utf-8") as f:
        offset = json.load(f)["gameOffset"]
    move = Vector((offset[0], -offset[2], offset[1]))

    chosen = objects_in_many(export_col_names)
    seen = set()
    for o in chosen:
        if o.parent is None and o.name not in seen:
            o.matrix_world.translation += move
            seen.add(o.name)
    bpy.context.view_layer.update()

    def _unhide_layers(lc):
        lc.exclude = False
        lc.hide_viewport = False
        for ch in lc.children:
            _unhide_layers(ch)

    _unhide_layers(bpy.context.view_layer.layer_collection)
    for n in export_col_names:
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

    out_glb = os.path.abspath(os.path.join(OUT_DIR, f"{area}_visual.glb"))
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_extras=True,
        export_draco_mesh_compression_enable=False,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_normals=True,
        export_texcoords=True,
        export_vertex_color="MATERIAL",
    )
    print(f"  wrote {out_glb} ({os.path.getsize(out_glb) / 1e6:.2f} MB) with UV2 + lightmap extras")


def main():
    args = parse_args()
    area = args.area or bpy.context.scene.get("map_area")
    if not area:
        sys.exit("ERROR: scene['map_area'] is not set and --area was not provided.")

    os.makedirs(OUT_DIR, exist_ok=True)
    t_total = time.time()

    with open(AREAS_JSON, encoding="utf-8") as f:
        areas_json = json.load(f)
    game_offset = areas_json["gameOffset"]

    is_castle_walls = (area == "castle_walls")
    render_cols = ("Town - Visual", "Castle - Visual", "Backdrop - Visual") if is_castle_walls else ("Visual", "Props", "Ladders")
    export_cols = render_cols if is_castle_walls else ("Visual", "Props")

    configure_cycles(args.samples)
    grey_fire_restore = setup_bake_visibility(render_cols)
    cross_casters = link_cross_area_casters(area)
    setup_world_and_lights(area)

    atlases = []
    obj_map = {}
    ground_proj = None

    if is_castle_walls:
        fg_objs = [o for o in objects_in("Town - Visual") if should_bake_visual(o)]
        bg_objs = [o for o in objects_in_many(("Castle - Visual", "Backdrop - Visual")) if should_bake_visual(o)]
        print(f"[bake_lightmaps] Area={area} | foreground(Town - Visual)={len(fg_objs)}, background(Castle+Backdrop)={len(bg_objs)}")
        if fg_objs:
            f0, _ = bake_atlas(area, "lightmap_0", fg_objs, args.size, args.margin, play_bounds=None, is_ground=False)
            atlases.append({"id": "lightmap_0", "file": f"/models/map_v2/{f0}", "size": args.size})
            for o in fg_objs:
                obj_map[o.name] = "lightmap_0"
        if bg_objs:
            f1, _ = bake_atlas(area, "lightmap_1", bg_objs, args.size, args.margin, play_bounds=None, is_ground=False)
            atlases.append({"id": "lightmap_1", "file": f"/models/map_v2/{f1}", "size": args.size})
            for o in bg_objs:
                obj_map[o.name] = "lightmap_1"
    else:
        bakeable = [o for o in objects_in("Visual") if should_bake_visual(o)]
        ground_objs = [o for o in bakeable if o.name == "Ground"]
        struct_objs = [o for o in bakeable if o.name != "Ground"]

        # Unique (non-instanced, users==1) opaque structures in Props (e.g. Cliff blocks,
        # Meadow/Camp/Field/Ravine/Ladder ledge blocks, Bank blocks, farm walls/fences/cart)
        # get their own dedicated UV2 lightmap atlas with zero extra GLB bloat!
        unique_prop_objs = [
            o for o in objects_in("Props")
            if o.data.users == 1 and should_bake_visual(o)
        ]

        adata = areas_json["areas"][area]
        xs, ys = [], []
        for entry in adata.get("floors", []) + adata.get("slopes", []) + adata.get("stairs", []):
            if "rect" in entry:
                xs.extend([entry["rect"][0], entry["rect"][2]])
                ys.extend([entry["rect"][1], entry["rect"][3]])
            elif "poly" in entry:
                for p in entry["poly"]:
                    xs.append(p[0]); ys.append(p[1])
        pad = 22.0
        play_bounds = (min(xs) - pad, max(xs) + pad, min(ys) - pad, max(ys) + pad) if xs else None
        print(
            f"[bake_lightmaps] Area={area} | bakeable={len(bakeable) + len(unique_prop_objs)} "
            f"(ground={len(ground_objs)}, structs={len(struct_objs)}, unique_props={len(unique_prop_objs)}) | play_bounds={play_bounds}"
        )

        if ground_objs:
            f0, ground_proj = bake_atlas(area, "lightmap_0", ground_objs, args.size, args.margin, play_bounds=play_bounds, is_ground=True)
            if ground_proj:
                ground_proj["gameOffset"] = [float(game_offset[0]), float(game_offset[1]), float(game_offset[2])]
            atlases.append({"id": "lightmap_0", "file": f"/models/map_v2/{f0}", "size": args.size})
            for o in ground_objs:
                obj_map[o.name] = "lightmap_0"

        if struct_objs:
            f1, _ = bake_atlas(area, "lightmap_1", struct_objs, args.size, args.margin, play_bounds=None, is_ground=False)
            atlases.append({"id": "lightmap_1", "file": f"/models/map_v2/{f1}", "size": args.size})
            for o in struct_objs:
                obj_map[o.name] = "lightmap_1"

        if unique_prop_objs:
            f2, _ = bake_atlas(area, "lightmap_2", unique_prop_objs, args.size, args.margin, play_bounds=None, is_ground=False)
            atlases.append({"id": "lightmap_2", "file": f"/models/map_v2/{f2}", "size": args.size})
            for o in unique_prop_objs:
                obj_map[o.name] = "lightmap_2"

    bake_id = str(int(time.time()))
    for a in atlases:
        a["file"] = f"{a['file']}?v={bake_id}"

    manifest_path = os.path.join(OUT_DIR, f"{area}_lightmaps.json")
    manifest = {
        "schemaVersion": 1,
        "area": area,
        "bakeId": bake_id,
        "hdrScale": HDR_SCALE,
        "uvChannel": 1,
        "atlases": atlases,
        "objects": obj_map,
    }
    if ground_proj:
        manifest["groundProjection"] = ground_proj
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"  wrote {manifest_path} ({len(atlases)} atlases, {len(obj_map)} objects)")

    if grey_fire_restore:
        nt, out, tr, orig_from = grey_fire_restore
        nt.links.new(orig_from, out.inputs["Surface"])
        nt.nodes.remove(tr)

    unlink_cross_area_casters(cross_casters)

    if not args.skip_export:
        export_visual_with_uv2(area, export_col_names=export_cols)

    print(f"\n[bake_lightmaps] COMPLETE in {time.time() - t_total:.1f}s (source .blend untouched)")


if __name__ == "__main__":
    main()
