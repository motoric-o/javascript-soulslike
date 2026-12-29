"""
Build a game-ready character (.glb + .blend) from FBX files (rig + mesh or rig-only).

Run through tools/build-character.js (npm run build:character -- <Folder>), or directly:
  blender -b --factory-startup --python tools/blender/build_character_rig.py -- <characterDir> <logFile>

<characterDir> holds the FBX files, optional textures, and an optional character.json:
{
  "name": "TestKnight",                     // output file names (default: folder name)
  "base": "Orin-attack1.fbx",               // FBX whose mesh + skeleton are kept (default: first clip's FBX)
  "clips": { "OrinAttack1": "Orin-attack1.fbx" },
                                            // clip name -> FBX (default: every .fbx, named after its file)
                                            // or { "file": ..., "action": ..., "trimEnd": 2, "startAtZero": true }
                                            // startAtZero: for loops. Clips normally start at frame 1 (0.033 s), so a
                                            // loop would hold its first pose for one frame every time round
  "texture": null,                          // optional single texture override for all materials
  "alpha": "opaque",                        // "opaque" (default) | "clip" | "blend" | { "default": "opaque", "Helmet": "clip" }
  "partBones": {},                          // optional mesh-part name -> bone name override
  "height": 1.8,                            // metres, measured in the bind pose
  "idle": { "from": "OrinAttack1", "frame": 2 }, // held-pose "Idle" clip when there is no Idle FBX (null = skip)
  "boneFrames": { "from": "../Orin/Orin.glb", "bones": ["LeftFoot", "RightFoot"] }
                                            // optional: give these bones the same rest orientation (axes/roll)
                                            // as in another built character, so clips authored on that rig
                                            // (retargeted by absolute orientation) turn the parts the same way
  "removeParts": ["Head"]                   // optional: mesh parts to leave out (bones are kept), e.g. a
                                            // body part that a helmet/accessory fully covers
  "extraBones": { "Weapon": { "parent": "LeftHand", "offset": [0, 0.593, 0], "length": 0.5 } }
                                            // optional: bones the base FBX doesn't have, e.g. for a held weapon.
                                            // Offset and length in the FBX's units, along the parent's own axes.
                                            // A clip without this bone leaves it at rest
  "moveWeights": { "bones": { "CapeUpper": "UpperTorso" }, "meshes": { "Cape": null, "Armour": 1.5 }, "fade": [4.05, 3.4] }
                                            // optional: let extra bones carry a loose part, e.g. a stiff cape. Each bone takes over
                                            // the weight of the bone named after it, so clips without keys on it look as before.
                                            // Meshes by the end of their name: null = all of it, a number = only the connected pieces
                                            // that reach that far behind the character. Above the first fade height nothing moves
                                            // over, below the second everything does. Lengths in the FBX's units, in the bind pose
}
"""
import bpy
import json
import os
import re
import struct
import sys
import traceback
from mathutils import Matrix, Vector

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
            cfg.setdefault("obj", objs[0])
        else:
            cfg["texture"] = images[0] if len(images) == 1 else None
            if len(images) > 1:
                log("WARNING: several images and no .obj/.mtl; set \"texture\" in character.json. Keeping FBX materials.")
    cfg.setdefault("alpha", "opaque")
    cfg.setdefault("partBones", {})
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
    if hasattr(act, "layers") and len(act.layers):
        for layer in act.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    yield from bag.fcurves
    elif hasattr(act, "fcurves"):
        yield from act.fcurves


def strip_non_bone_fcurves(act):
    """Remove object-level fcurves from an armature action; warn if root motion is non-constant."""
    to_remove = []
    for fc in list(fcurves_of(act)):
        if not fc.data_path.startswith("pose.bones["):
            vals = [kp.co.y for kp in fc.keyframe_points]
            if vals and (max(vals) - min(vals)) > 1e-4:
                log(f"WARNING: action {act.name!r} has non-constant armature fcurve {fc.data_path!r} (stripped)")
            to_remove.append(fc)
    if not to_remove:
        return
    if hasattr(act, "layers") and len(act.layers):
        for layer in act.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for fc in to_remove:
                        if fc in list(bag.fcurves):
                            bag.fcurves.remove(fc)
    elif hasattr(act, "fcurves"):
        for fc in to_remove:
            act.fcurves.remove(fc)


def mesh_z_range(meshes):
    dg = bpy.context.evaluated_depsgraph_get()
    zs = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        zs += [(ev.matrix_world @ v.co).z for v in me.vertices]
        ev.to_mesh_clear()
    return min(zs), max(zs)


def point_to_segment_dist(p, a, b):
    ab = b - a
    denom = ab.dot(ab)
    if denom < 1e-12:
        return (p - a).length
    t = max(0.0, min(1.0, (p - a).dot(ab) / denom))
    return (p - (a + ab * t)).length


def clean_part_name(mesh_name):
    leaf = mesh_name.split("/")[-1]
    leaf = re.sub(r"\.\d{3}$", "", leaf)
    if leaf.endswith(".MeshPart"):
        leaf = leaf[:-len(".MeshPart")]
    return leaf


def match_bone_for_part(part, arm, part_bones_cfg):
    bones = {b.name: b for b in arm.data.bones}
    lower_map = {b.lower(): b for b in bones}
    clean = clean_part_name(part.name)

    if part.name in part_bones_cfg and part_bones_cfg[part.name] in bones:
        return part_bones_cfg[part.name]
    if clean in part_bones_cfg and part_bones_cfg[clean] in bones:
        return part_bones_cfg[clean]
    if clean in bones:
        return clean
    if clean.lower() in lower_map:
        return lower_map[clean.lower()]

    # Nearest bone fallback
    center_world = part.matrix_world @ (sum((Vector(c) for c in part.bound_box), Vector()) / 8.0)
    arm_inv = arm.matrix_world.inverted()
    center_arm = arm_inv @ center_world
    best_name, best_dist = None, float("inf")
    for b in arm.data.bones:
        d = point_to_segment_dist(center_arm, b.head_local, b.tail_local)
        if d < best_dist:
            best_dist = d
            best_name = b.name
    log(f"WARNING: no name match for rigid part {part.name!r}; falling back to nearest bone {best_name!r} (dist={best_dist:.3f})")
    return best_name


def sample_part_world_verts(part, indices):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = part.evaluated_get(dg)
    me = ev.to_mesh()
    pts = [ev.matrix_world @ me.vertices[i].co for i in indices]
    ev.to_mesh_clear()
    return pts


def bind_rigid_parts(arm, meshes, cfg, base_action):
    """Skin unskinned/unparented rigid MeshParts to their matching bones."""
    rigid = [o for o in meshes if not any(m.type == 'ARMATURE' for m in o.modifiers)]
    if not rigid:
        return

    scene = bpy.context.scene
    if arm.animation_data is None:
        arm.animation_data_create()

    # Sample reference world positions at 3 frames before modifying anything
    sample_frames = []
    if base_action:
        f0, f1 = int(base_action.frame_range[0]), int(base_action.frame_range[1])
        sample_frames = sorted({f0, (f0 + f1) // 2, f1})
    else:
        sample_frames = [scene.frame_current]

    ref_samples = {}
    for o in rigid:
        n = len(o.data.vertices)
        step = max(1, n // 8)
        idxs = list(range(0, n, step))[:8]
        ref_samples[o.name] = (idxs, {})

    for f in sample_frames:
        scene.frame_set(f)
        bpy.context.view_layer.update()
        for o in rigid:
            idxs, by_frame = ref_samples[o.name]
            by_frame[f] = sample_part_world_verts(o, idxs)

    # Bind at the first sample frame
    scene.frame_set(sample_frames[0])
    bpy.context.view_layer.update()
    arm_inv = arm.matrix_world.inverted()

    for o in rigid:
        bone_name = match_bone_for_part(o, arm, cfg.get("partBones", {}))
        pb = arm.pose.bones[bone_name]
        b_rest = arm.data.bones[bone_name].matrix_local
        b_pose_inv = pb.matrix.inverted()
        m_bake = b_rest @ b_pose_inv @ arm_inv @ o.matrix_world

        o.data.transform(m_bake)
        o.data.update()
        if o.animation_data:
            o.animation_data_clear()
        o.parent = arm
        o.matrix_parent_inverse = Matrix.Identity(4)
        o.matrix_basis = Matrix.Identity(4)

        vg = o.vertex_groups.get(bone_name) or o.vertex_groups.new(name=bone_name)
        vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
        mod = o.modifiers.new("Armature", 'ARMATURE')
        mod.object = arm
        log(f"bound rigid part {o.name!r} -> bone {bone_name!r}")

    # Verify accuracy across the same 3 frames
    if base_action:
        arm.animation_data.action = base_action
    for f in sample_frames:
        scene.frame_set(f)
        bpy.context.view_layer.update()
        for o in rigid:
            idxs, by_frame = ref_samples[o.name]
            now_pts = sample_part_world_verts(o, idxs)
            err = max((a - b).length for a, b in zip(now_pts, by_frame[f])) if now_pts else 0.0
            if err > 1e-4:
                log(f"WARNING: bind error for {o.name!r} at frame {f}: {err:.6f}")
    log(f"self-check: bound {len(rigid)} rigid parts (verified across frames {sample_frames})")


def resolve_alpha_mode(mat_name, alpha_cfg):
    if isinstance(alpha_cfg, str):
        return alpha_cfg
    if isinstance(alpha_cfg, dict):
        default = alpha_cfg.get("default", "opaque")
        for key, mode in alpha_cfg.items():
            if key != "default" and key.lower() in mat_name.lower():
                return mode
        return default
    return "opaque"


def apply_alpha_policy(alpha_cfg):
    for mat in bpy.data.materials:
        mode = resolve_alpha_mode(mat.name, alpha_cfg)
        if mode == "blend":
            continue
        if not mat.use_nodes or not mat.node_tree:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue
        alpha_in = bsdf.inputs.get("Alpha")
        if not alpha_in:
            continue

        if mode == "opaque":
            for link in list(alpha_in.links):
                src = link.from_node
                nt.links.remove(link)
                if src.type == 'TEX_IMAGE' and src.image:
                    src.image.alpha_mode = 'NONE'
            alpha_in.default_value = 1.0
            if hasattr(mat, "blend_method"):
                mat.blend_method = 'OPAQUE'
            if hasattr(mat, "surface_render_method"):
                mat.surface_render_method = 'DITHERED'
        elif mode == "clip":
            if alpha_in.is_linked:
                src_sock = alpha_in.links[0].from_socket
                nt.links.remove(alpha_in.links[0])
                rnd = nt.nodes.new("ShaderNodeMath")
                rnd.operation = 'ROUND'
                nt.links.new(src_sock, rnd.inputs[0])
                nt.links.new(rnd.outputs["Value"], alpha_in)
            if hasattr(mat, "blend_method"):
                mat.blend_method = 'CLIP'
            if hasattr(mat, "alpha_threshold"):
                mat.alpha_threshold = 0.5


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
        img.alpha_mode = 'NONE'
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


def inspect_glb_json(glb_path):
    with open(glb_path, "rb") as f:
        data = f.read()
    json_len = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20:20 + json_len].decode("utf-8"))
    rigid_nodes = [n["name"] for n in gltf.get("nodes", []) if "mesh" in n and "skin" not in n]
    blend_mats = [m["name"] for m in gltf.get("materials", []) if m.get("alphaMode") == "BLEND"]
    log(f"GLB_CHECK rigid_nodes={len(rigid_nodes)} {rigid_nodes} | blend_materials={len(blend_mats)} {blend_mats}")


def read_glb_bone_rotations(glb_path):
    """Bind-pose bone axes from a GLB's inverse bind matrices, in Blender world space (Z-up)."""
    with open(glb_path, "rb") as f:
        data = f.read()
    json_len = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20:20 + json_len].decode("utf-8"))
    bin_start = 20 + json_len + 8
    skin = gltf["skins"][0]
    acc = gltf["accessors"][skin["inverseBindMatrices"]]
    view = gltf["bufferViews"][acc["bufferView"]]
    base = bin_start + view.get("byteOffset", 0) + acc.get("byteOffset", 0)
    gl_to_blender = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))  # glTF (x, y, z) -> Blender (x, -z, y)
    rots = {}
    for k, node_index in enumerate(skin["joints"]):
        m = struct.unpack_from("<16f", data, base + k * 64)
        ibm = Matrix([[m[c * 4 + r] for c in range(4)] for r in range(4)])  # column-major -> rows
        bone_to_world = ibm.inverted().to_3x3().normalized()
        rots[gltf["nodes"][node_index]["name"]] = gl_to_blender @ bone_to_world
    return rots


def apply_reference_bone_frames(arm, cfg):
    """Re-orient the listed bones' rest (head and length kept) to match a reference character's bind axes."""
    spec = cfg.get("boneFrames")
    if not spec:
        return
    ref_path = os.path.normpath(os.path.join(CHAR_DIR, spec["from"]))
    if not os.path.exists(ref_path):
        raise RuntimeError(f"boneFrames reference not found: {ref_path}")
    ref = read_glb_bone_rotations(ref_path)
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    arm_rot = arm.matrix_world.to_3x3().normalized()
    for name in spec["bones"]:
        eb = arm.data.edit_bones.get(name)
        if eb is None or name not in ref:
            raise RuntimeError(f"boneFrames: bone {name!r} missing in {'base rig' if eb is None else ref_path}")
        before = eb.matrix.to_3x3().normalized()
        target = arm_rot.inverted() @ ref[name]  # world -> armature space
        head, length = eb.head.copy(), eb.length
        m = target.to_4x4()
        m.translation = head
        eb.matrix = m
        eb.length = length
        diff = (before.inverted() @ target).to_quaternion().angle
        log(f"boneFrames: {name} re-oriented by {diff * 57.29578:.1f} deg to match {os.path.basename(ref_path)}")
    bpy.ops.object.mode_set(mode='OBJECT')


# AIGEN
# prompt: Geron's halberd moves on its own Weapon bone in his clips, but his base rig doesn't have that bone; let character.json add it
def add_extra_bones(arm, cfg):
    """Add bones the base rig doesn't have, with the parent's orientation, so clips can move them."""
    spec = cfg.get("extraBones")
    if not spec:
        return
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    bones = arm.data.edit_bones
    for name, bone in spec.items():
        parent = bones.get(bone["parent"])
        if parent is None or name in bones:
            raise RuntimeError(f"extraBones: {name!r} {'already exists' if name in bones else 'has no parent ' + repr(bone['parent'])}")
        eb = bones.new(name)
        eb.head, eb.tail = (0, 0, 0), (0, bone.get("length", 0.5), 0)
        eb.parent = parent
        eb.use_connect = False
        eb.use_deform = False
        eb.matrix = parent.matrix @ Matrix.Translation(bone.get("offset", (0, 0, 0)))
        log(f"extraBones: added {name!r} under {bone['parent']!r}")
    bpy.ops.object.mode_set(mode='OBJECT')


# AIGEN
# prompt: Geron's cape is stiff and would stand up like a sail when he dies face down; let the built model carry it on its own bones, like Geron.blend does
def move_weights(arm, meshes, cfg):
    """Hand the weight of a loose part over to the extra bones that carry it."""
    spec = cfg.get("moveWeights")
    if not spec:
        return
    top, bottom = spec["fade"]
    for end, behind in spec["meshes"].items():
        found = [o for o in meshes if o.name.endswith(end)]
        if len(found) != 1:
            raise RuntimeError(f"moveWeights: {len(found)} meshes end with {end!r}; meshes are {sorted(o.name for o in meshes)}")
        o = found[0]
        to_arm = arm.matrix_world.inverted() @ o.matrix_world
        co = [to_arm @ v.co for v in o.data.vertices]
        chosen = range(len(co))
        if behind is not None:
            root = list(chosen)

            def find(i):
                while root[i] != i:
                    root[i] = root[root[i]]
                    i = root[i]
                return i
            for e in o.data.edges:
                a, b = (find(i) for i in e.vertices)
                root[a] = b
            reach = {}
            for i, c in enumerate(co):
                reach[find(i)] = max(reach.get(find(i), -1e9), c.y)
            chosen = [i for i in range(len(co)) if reach[find(i)] > behind]
        names = {g.index: g.name for g in o.vertex_groups}
        moved = 0
        for bone, source in spec["bones"].items():
            if bone not in arm.data.bones:
                raise RuntimeError(f"moveWeights: there is no bone {bone!r}")
            arm.data.bones[bone].use_deform = True
            old = o.vertex_groups[source]
            new = o.vertex_groups.new(name=bone)
            for i in chosen:
                t = max(0.0, min(1.0, (top - co[i].z) / (top - bottom)))
                t = t * t * (3 - 2 * t)
                w = next((g.weight for g in o.data.vertices[i].groups if names.get(g.group) == source), 0.0)
                if t <= 0 or w <= 0:
                    continue
                new.add([i], w * t, 'REPLACE')
                if t < 1:
                    old.add([i], w * (1 - t), 'REPLACE')
                else:
                    old.remove([i])
                moved += 1
        log(f"moveWeights: {o.name!r}: {moved} weights moved to {sorted(spec['bones'])}")


def rest_poses_match(arm, other, tol=1e-4):
    for b in arm.data.bones:
        ob = other.data.bones.get(b.name)
        if not ob:
            continue
        for i in range(4):
            for j in range(4):
                if abs(b.matrix_local[i][j] - ob.matrix_local[i][j]) > tol:
                    return False
    return True


def retarget_action_to_arm(arm, other, src_act):
    """Bake src_act from `other` onto `arm` via COPY_TRANSFORMS when rest poses differ."""
    scene = bpy.context.scene
    if arm.animation_data is None:
        arm.animation_data_create()
    if other.animation_data is None:
        other.animation_data_create()
    other.animation_data.action = src_act

    f0, f1 = int(src_act.frame_range[0]), int(src_act.frame_range[1])
    for pb in arm.pose.bones:
        if pb.name in other.pose.bones:
            con = pb.constraints.new('COPY_TRANSFORMS')
            con.target = other
            con.subtarget = pb.name
            con.target_space = 'POSE'
            con.owner_space = 'POSE'

    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    arm.animation_data.action = None
    bpy.ops.nla.bake(
        frame_start=f0,
        frame_end=f1,
        step=1,
        only_selected=False,
        visual_keying=True,
        clear_constraints=True,
        use_current_action=False,
        bake_types={'POSE'},
    )
    baked = arm.animation_data.action
    arm.animation_data.action = None
    other.animation_data.action = None
    return baked


def build():
    cfg = load_config()
    log("config", json.dumps(cfg))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30

    # 1. Base FBX: keep its mesh + skeleton, bind any rigid parts to their bones
    arm, _ = import_fbx(cfg["base"])
    arm.name = cfg["name"]
    arm.data.name = cfg["name"] + "Rig"
    bone_names = {b.name for b in arm.data.bones}
    base_action = arm.animation_data.action if arm.animation_data else None
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    remove = set(cfg.get("removeParts", []))
    if remove:
        dropped = [o for o in meshes if clean_part_name(o.name) in remove]
        missing = remove - {clean_part_name(o.name) for o in dropped}
        if missing:
            raise RuntimeError(f"removeParts: no mesh part named {sorted(missing)}; parts are {sorted(clean_part_name(o.name) for o in meshes)}")
        for o in dropped:
            log(f"removeParts: dropped mesh part {o.name!r}")
            bpy.data.objects.remove(o, do_unlink=True)
        meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    if not meshes:
        raise RuntimeError(f"{cfg['base']} has no mesh")

    apply_reference_bone_frames(arm, cfg)
    bind_rigid_parts(arm, meshes, cfg, base_action)
    add_extra_bones(arm, cfg)  # AIGEN: after the parts, so none of them can end up on an extra bone
    move_weights(arm, meshes, cfg)  # AIGEN

    # 2. Take only the armature action from every clip FBX
    clips = {}
    trim_ends = {}
    start_at_zero = set()  # AIGEN
    for clip, entry in cfg["clips"].items():
        if isinstance(entry, dict):
            fname = entry["file"]
            action_name = entry.get("action")
            if entry.get("trimEnd"):
                trim_ends[clip] = int(entry["trimEnd"])
            if entry.get("startAtZero"):  # AIGEN
                start_at_zero.add(clip)
        else:
            fname = entry
            action_name = None
        if fname == cfg["base"] and base_action is not None and base_action not in clips.values():
            act = base_action
        else:
            before_actions = set(bpy.data.actions)
            other, objs = import_fbx(fname)
            imported_actions = [a for a in bpy.data.actions if a not in before_actions]

            target_name = action_name or clip
            matched = next(
                (a for a in imported_actions if a.name == target_name or a.name.split("|")[-1] == target_name),
                None,
            )
            if action_name and matched is None:
                avail = [a.name for a in imported_actions]
                raise RuntimeError(f"{fname} has no action matching {action_name!r}; found {avail}")

            act = matched or (other.animation_data.action if other.animation_data else None)
            missing = bone_names - {b.name for b in other.data.bones}
            if missing:
                log(f"WARNING: {fname} skeleton is missing {len(missing)} bones, e.g. {sorted(missing)[:3]}")
            if act is not None and not rest_poses_match(arm, other):
                log(f"retargeting {clip!r} ({fname}) to match base rest pose")
                act = retarget_action_to_arm(arm, other, act)
            if other.animation_data:
                other.animation_data.action = None
            for extra_act in imported_actions:
                if extra_act is not act and extra_act not in clips.values():
                    bpy.data.actions.remove(extra_act)
            for o in objs:
                bpy.data.objects.remove(o, do_unlink=True)
        if act is None:
            raise RuntimeError(f"{fname} has no animation")
        strip_non_bone_fcurves(act)
        act.name = clip
        act.use_fake_user = True
        clips[clip] = act

    if base_action and base_action not in clips.values():
        bpy.data.actions.remove(base_action)

    # Purge orphan actions, armatures, meshes, materials, images left by clip imports
    for act in list(bpy.data.actions):
        if act not in clips.values():
            bpy.data.actions.remove(act)
    for coll in (bpy.data.armatures, bpy.data.meshes, bpy.data.materials, bpy.data.images):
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

    # 4. Materials + alpha policy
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
            o.data.materials.clear()
            o.data.materials.append(mat)
    apply_alpha_policy(cfg.get("alpha", "opaque"))

    for o in meshes:
        if o.data.uv_layers:
            o.data.uv_layers.active_index = 0
            o.data.uv_layers[0].active_render = True
        if "/" in o.name or o.name.endswith(".MeshPart"):
            o.name = f"{clean_part_name(o.name)}_Mesh"

    # 5. Scale to target height and apply transforms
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

    # 6. One NLA track per clip -> GLB export
    for name, act in clips.items():
        arm.animation_data.action = act
        scene.frame_set(int(act.frame_range[0]))
        bpy.context.view_layer.update()
        lo, hi = mesh_z_range(meshes)
        log(f"clip {name}: frames {tuple(act.frame_range)}  feet {lo:.2f} m  top {hi:.2f} m")
        arm.animation_data.action = None
        track = arm.animation_data.nla_tracks.new()
        track.name = name
        """AIGEN
        prompt: Walk, Jog and Sprint froze for one frame per loop because every clip starts at 0.033 s; let chosen clips start at 0
        without moving the others, because attack timings are tuned to the late start
        """
        strip = track.strips.new(name, 0 if name in start_at_zero else int(act.frame_range[0]), act)
        if name in trim_ends:
            strip.frame_end = max(strip.frame_start + 1, strip.frame_end - trim_ends[name])
            log(f"trimmed {name} strip end by {trim_ends[name]} -> ({strip.frame_start}, {strip.frame_end})")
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
    inspect_glb_json(glb)


ok = True
try:
    build()
except Exception:
    traceback.print_exc()
    ok = False
log("BUILD_OK" if ok else "BUILD_FAILED")
bpy.ops.wm.quit_blender()
