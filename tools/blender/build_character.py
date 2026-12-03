"""
Build a game-ready character (.glb + .blend) from Mixamo FBX files.

Run through tools/build-character.js (npm run build:character -- <Folder>), or directly:
  blender -b --factory-startup --python tools/blender/build_character.py -- <characterDir> <logFile>

<characterDir> holds the FBX files, an optional texture, and an optional character.json:
{
  "name": "Knight",                         // output file names (default: folder name)
  "base": "Sword And Shield Walk.fbx",      // FBX whose mesh + skeleton are kept (default: first clip's FBX)
  "clips": { "Walk": "Sword And Shield Walk.fbx", "Slash": "Sword And Shield Slash.fbx" },
                                            // clip name -> FBX (default: every .fbx, named after its file)
  "texture": "Handle1_diff.png",            // replaces all materials with one textured material
                                            // (default: the only image in the folder; none = keep FBX materials)
  "height": 1.8,                            // metres, measured in the bind pose
  "idle": { "from": "Slash", "frame": 1 }   // make a held-pose "Idle" clip when there is no Idle FBX (null = skip)
}
"""
import bpy
import json
import os
import sys
import traceback

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
CHAR_DIR = os.path.abspath(argv[0])
LOG = argv[1] if len(argv) > 1 else None
if LOG:
    sys.stdout = open(LOG, "w", encoding="utf-8")
    sys.stderr = sys.stdout

IMAGE_EXT = (".png", ".jpg", ".jpeg", ".tga", ".webp")


def log(*a):
    print(*a)
    sys.stdout.flush()


def clip_name_from_file(fname):
    stem = os.path.splitext(fname)[0]
    return "".join(w[:1].upper() + w[1:] for w in stem.replace("-", " ").replace("_", " ").split())


def load_config():
    path = os.path.join(CHAR_DIR, "character.json")
    cfg = {}
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            cfg = json.load(f)
    files = sorted(os.listdir(CHAR_DIR))
    cfg.setdefault("name", os.path.basename(CHAR_DIR.rstrip("\\/")))
    if not cfg.get("clips"):
        fbx = [f for f in files if f.lower().endswith(".fbx")]
        cfg["clips"] = {clip_name_from_file(f): f for f in fbx}
    if not cfg["clips"]:
        raise RuntimeError(f"No .fbx files found in {CHAR_DIR}")
    cfg.setdefault("base", next(iter(cfg["clips"].values())))
    if "texture" not in cfg:
        images = [f for f in files if f.lower().endswith(IMAGE_EXT)]
        objs = [f for f in files if f.lower().endswith(".obj")]
        if objs and os.path.exists(os.path.join(CHAR_DIR, os.path.splitext(objs[0])[0] + ".mtl")):
            cfg["texture"] = None
            cfg.setdefault("obj", objs[0])  # per-part textures come from the OBJ's .mtl
        else:
            cfg["texture"] = images[0] if len(images) == 1 else None
            if len(images) > 1:
                log("WARNING: several images and no .obj/.mtl; set \"texture\" in character.json. Keeping FBX materials.")
    cfg.setdefault("height", 1.8)
    if "idle" not in cfg:
        first = next(iter(cfg["clips"]))
        cfg["idle"] = None if "Idle" in cfg["clips"] else {"from": first, "frame": 1}
    return cfg


def import_fbx(fname):
    path = os.path.join(CHAR_DIR, fname)
    if not os.path.exists(path):
        raise RuntimeError(f"Missing file: {path}")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    arms = [o for o in new if o.type == 'ARMATURE']
    if not arms:
        raise RuntimeError(f"{fname} has no armature")
    return arms[0], new


def fcurves_of(act):
    # Blender 4.4+ layered actions, with a fallback for older versions
    if hasattr(act, "layers") and len(act.layers):
        for layer in act.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    yield from bag.fcurves
    elif hasattr(act, "fcurves"):
        yield from act.fcurves


def mesh_z_range(meshes):
    dg = bpy.context.evaluated_depsgraph_get()
    zs = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        zs += [(ev.matrix_world @ v.co).z for v in me.vertices]
        ev.to_mesh_clear()
    return min(zs), max(zs)


def make_material(name, diffuse, normal=None):
    mat = bpy.data.materials.new(name)
    try:
        mat.use_nodes = True
    except Exception:
        pass
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs["Roughness"].default_value = 0.7
    bsdf.inputs["Metallic"].default_value = 0.0
    if diffuse:
        img = bpy.data.images.load(os.path.join(CHAR_DIR, diffuse), check_existing=True)
        img.alpha_mode = 'NONE'  # Roblox atlases are only transparent in the gaps between UV islands
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        tex.location = (-400, 300)
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if normal:
        img = bpy.data.images.load(os.path.join(CHAR_DIR, normal), check_existing=True)
        img.colorspace_settings.name = 'Non-Color'
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        tex.location = (-600, -200)
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.location = (-250, -200)
        nt.links.new(tex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def read_obj_mtl(obj_name):
    """Map OBJ group (= FBX mesh name) -> material, and material -> {diffuse, normal} from the .mtl."""
    part_to_mtl, group = {}, None
    with open(os.path.join(CHAR_DIR, obj_name), encoding="utf-8", errors="ignore") as f:
        for line in f:
            if line.startswith(("g ", "o ")):
                group = line.split(None, 1)[1].strip()
            elif line.startswith("usemtl ") and group:
                part_to_mtl.setdefault(group, line.split(None, 1)[1].strip())
    maps, cur = {}, None
    with open(os.path.join(CHAR_DIR, os.path.splitext(obj_name)[0] + ".mtl"), encoding="utf-8", errors="ignore") as f:
        for line in f:
            parts = line.strip().split(None, 1)
            if len(parts) < 2:
                continue
            key, val = parts[0].lower(), os.path.basename(parts[1].split()[-1])
            if key == "newmtl":
                cur = parts[1].strip()
                maps[cur] = {}
            elif cur and key == "map_kd":
                maps[cur]["diffuse"] = val
            elif cur and key in ("map_bump", "bump", "norm"):
                maps[cur]["normal"] = val
    return part_to_mtl, maps


def reset_pose(arm):
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)


def build():
    cfg = load_config()
    log("config", json.dumps(cfg))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30

    # 1. Base FBX: keep its mesh + skeleton
    arm, base_objs = import_fbx(cfg["base"])
    arm.name = cfg["name"]
    arm.data.name = cfg["name"] + "Rig"
    bone_names = {b.name for b in arm.data.bones}
    base_action = arm.animation_data.action if arm.animation_data else None

    # 2. Take only the action from every clip FBX
    clips = {}
    for clip, fname in cfg["clips"].items():
        if fname == cfg["base"] and base_action is not None and base_action not in clips.values():
            act = base_action
        else:
            other, objs = import_fbx(fname)
            act = other.animation_data.action if other.animation_data else None
            missing = bone_names - {b.name for b in other.data.bones}
            if missing:
                log(f"WARNING: {fname} skeleton is missing {len(missing)} bones, e.g. {sorted(missing)[:3]}")
            if other.animation_data:
                other.animation_data.action = None
            for o in objs:
                bpy.data.objects.remove(o, do_unlink=True)
        if act is None:
            raise RuntimeError(f"{fname} has no animation")
        act.name = clip
        act.use_fake_user = True
        clips[clip] = act
    if base_action and base_action not in clips.values():
        bpy.data.actions.remove(base_action)
    for coll in (bpy.data.armatures, bpy.data.meshes):
        for d in list(coll):
            if d.users == 0:
                coll.remove(d)
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = None

    # 3. Optional held-pose Idle
    idle = cfg.get("idle")
    if idle:
        src = clips[idle["from"]]
        arm.animation_data.action = src
        scene.frame_set(int(idle.get("frame", 1)))
        act = bpy.data.actions.new("Idle")
        act.use_fake_user = True
        arm.animation_data.action = act
        for pb in arm.pose.bones:
            for f in (1, 30):
                pb.keyframe_insert("location", frame=f)
                pb.keyframe_insert("rotation_quaternion", frame=f)
                pb.keyframe_insert("scale", frame=f)
        clips = {"Idle": act, **clips}
        arm.animation_data.action = None
    reset_pose(arm)

    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    if not meshes:
        raise RuntimeError(f"{cfg['base']} has no mesh (download the base FBX 'With Skin')")

    # 4. Materials: one texture for everything, or per-part textures from the OBJ/MTL export
    if cfg.get("texture"):
        mat = make_material(cfg["name"] + "Material", cfg["texture"])
        for o in meshes:
            o.data.materials.clear()
            o.data.materials.append(mat)
    elif cfg.get("obj"):
        part_to_mtl, mtl_maps = read_obj_mtl(cfg["obj"])
        mats = {name: make_material(name, maps.get("diffuse"), maps.get("normal")) for name, maps in mtl_maps.items()}
        fallback = next(iter(mats.values()), None)
        for o in meshes:
            part = o.name.split(".")[0]
            mat = mats.get(part_to_mtl.get(part)) or fallback
            if mat is None:
                continue
            if part not in part_to_mtl:
                log(f"WARNING: mesh {o.name} not found in {cfg['obj']}; using {mat.name}")
            o.data.materials.clear()
            o.data.materials.append(mat)
            log(f"material {o.name} -> {mat.name}")
    for o in meshes:
        if o.data.uv_layers:
            o.data.uv_layers.active_index = 0
            o.data.uv_layers[0].active_render = True

    # 5. Scale to the target height, then apply all transforms (Mixamo FBX = 0.01 scale + 90 deg rotation).
    #    Bone-local location keys scale by the same factor, so animations stay in proportion.
    bpy.context.view_layer.update()
    lo, hi = mesh_z_range(meshes)
    arm.scale = [s * (cfg["height"] / (hi - lo)) for s in arm.scale]
    bpy.context.view_layer.update()
    factor = arm.scale.x
    for act in clips.values():
        for fc in fcurves_of(act):
            if fc.data_path.endswith(".location"):
                for kp in fc.keyframe_points:
                    kp.co.y *= factor
                    kp.handle_left.y *= factor
                    kp.handle_right.y *= factor
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # 6. One NLA track per clip -> one glTF animation per clip; report each clip's height as a sanity check
    for name, act in clips.items():
        arm.animation_data.action = act
        scene.frame_set(int(act.frame_range[0]))
        bpy.context.view_layer.update()
        lo, hi = mesh_z_range(meshes)
        log(f"clip {name}: frames {tuple(act.frame_range)}  feet {lo:.2f} m  top {hi:.2f} m")
        arm.animation_data.action = None
        track = arm.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, int(act.frame_range[0]), act)
    reset_pose(arm)
    scene.frame_set(1)

    blend = os.path.join(CHAR_DIR, cfg["name"] + ".blend")
    glb = os.path.join(CHAR_DIR, cfg["name"] + ".glb")
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    bpy.ops.export_scene.gltf(
        filepath=glb,
        export_format='GLB',
        export_animations=True,
        export_animation_mode='NLA_TRACKS',
        export_skins=True,
        export_force_sampling=True,
        export_image_format='AUTO',
        export_apply=False,
    )
    log("WROTE", blend)
    log("WROTE", glb)
    log("CLIPS", ", ".join(clips))


ok = True
try:
    build()
except Exception:
    traceback.print_exc()
    ok = False
log("BUILD_OK" if ok else "BUILD_FAILED")
bpy.ops.wm.quit_blender()
