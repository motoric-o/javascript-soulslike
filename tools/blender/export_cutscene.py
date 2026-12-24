"""
AIGEN
prompt 1: export a cutscene's camera, cuts, body positions and poses from its Blender file, so the shots designed in Blender play in the game exactly as they are
prompt 2: a file saved in Pose Mode exports too
prompt 3: also a mesh made for a cutscene that belongs to a bone, like the glowing eyes in the enduring kingdom ending

Writes into <outDir>:
  shots.json     cuts, and the camera and every character's position and rotation for each frame, in the game's axes
  <actor>.glb    one per character: the armature only, with its animation (named "Animation" by the exporter)
  <prop>.glb     one per prop: only the mesh, in the space of its bone in the game
The .blend file is only read, never saved. Frame numbers in the game are the Blender frame numbers.

Run it again after changing a shot (Git Bash, from the javascript-soulslike folder):

  BLENDER="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
  SHOTS="../soulslike assets/Cutscene Shots"

  "$BLENDER" -b --factory-startup "$SHOTS/00_KingIntro.blend" --python tools/blender/export_cutscene.py -- \\
      public/cutscenes/king_intro \\
      king=RIG_King:public/models/King/King.glb player=RIG_Orin:public/models/Orin/Orin.glb

  "$BLENDER" -b --factory-startup "$SHOTS/01_RemnantIntro.blend" --python tools/blender/export_cutscene.py -- \\
      public/cutscenes/remnant_intro \\
      king=RIG_King:public/models/King/King.glb remnant=RIG_FirstRemnant:public/models/Orin/Orin.glb player=RIG_Orin:public/models/Orin/Orin.glb

The endings and Geron's intro need no king:

  ORIN=player=RIG_Orin:public/models/Orin/Orin.glb
  EXPORT="--python tools/blender/export_cutscene.py --"

  "$BLENDER" -b --factory-startup "$SHOTS/03_EndingVerdant.blend" $EXPORT public/cutscenes/ending_verdant $ORIN
  "$BLENDER" -b --factory-startup "$SHOTS/04_EndingAshen.blend" $EXPORT public/cutscenes/ending_ashen $ORIN
  "$BLENDER" -b --factory-startup "$SHOTS/05_EndingEnduringKingdom.blend" $EXPORT public/cutscenes/ending_enduring_kingdom $ORIN \\
      eyes=EV_Eyes_Orin@player:Head
  "$BLENDER" -b --factory-startup "$SHOTS/06_GeronIntro.blend" $EXPORT public/cutscenes/geron_intro $ORIN \\
      geron=RIG_Geron:public/models/Geron/Geron.glb

A prop is <name>=<mesh object>@<actor>:<bone>.

What the .blend needs:
  - a camera bound to a timeline marker for every cut. A camera named CAM_BLACK is a black screen
  - one armature per character with the same bones as its game model. The scale may differ, the bones may not
"""
import json
import math
import os
import struct
import sys

import bpy
from mathutils import Matrix

SENSOR_HALF = 18  # mm, half of Blender's default 36 mm sensor
MAX_SCALE_SPREAD = 0.005  # bones must agree on one scale within 0.5%

args = sys.argv[sys.argv.index("--") + 1:]
out_dir = os.path.abspath(args[0])
actors = {}
props = {}
for entry in args[1:]:
    name, rest = entry.split("=", 1)
    if "@" in rest:
        mesh, holder = rest.split("@", 1)
        props[name] = (mesh, *holder.split(":", 1))
        continue
    armature, model = rest.split(":", 1)
    actors[name] = (armature, os.path.abspath(model))
os.makedirs(out_dir, exist_ok=True)

scene = bpy.context.scene
TO_GAME = Matrix.Rotation(-math.pi / 2, 4, "X")  # Blender is Z-up, the game is Y-up


def fail(message):
    print(f"ERROR: {message}")
    sys.stdout.flush()
    os._exit(1)


def flat(position, q):
    return [round(v, 4) for v in position] + [round(v, 5) for v in (q.x, q.y, q.z, q.w)]


def read_glb_nodes(path):
    with open(path, "rb") as f:
        data = f.read()
    length = struct.unpack("<I", data[12:16])[0]
    return {node.get("name"): node for node in json.loads(data[20:20 + length])["nodes"]}


def clip_scale(name, exported, model):
    """The one factor between the bone offsets in the export and in the game's model. Anything else means a changed rig."""
    ours, theirs = read_glb_nodes(exported), read_glb_nodes(model)
    armature = actors[name][0]
    ratios = {}
    for bone, node in ours.items():
        if bone == armature:
            continue
        if bone not in theirs:
            fail(f"{name}: bone '{bone}' doesn't exist in {model}")
        a = math.dist(node.get("translation", (0, 0, 0)), (0, 0, 0))
        b = math.dist(theirs[bone].get("translation", (0, 0, 0)), (0, 0, 0))
        if a > 0.05:
            ratios[bone] = b / a
    low, high = min(ratios.values()), max(ratios.values())
    if high - low > MAX_SCALE_SPREAD * high:
        fail(f"{name}: the bones don't share one scale ({low:.4f} to {high:.4f}), so the rig no longer matches {model}")
    return round(sum(ratios.values()) / len(ratios), 5)


# --- shots, camera and bodies, frame by frame ---
cuts = sorted((m for m in scene.timeline_markers if m.camera), key=lambda m: m.frame)
if not cuts or cuts[0].frame > scene.frame_start:
    fail("the first frame needs a marker with a camera")

shots = {
    "fps": scene.render.fps,
    "start": scene.frame_start,
    "end": scene.frame_end,
    "shots": [{
        "frame": m.frame,
        "name": m.name,
        "black": m.camera.name == "CAM_BLACK",
        "hfov": round(2 * math.degrees(math.atan(SENSOR_HALF / m.camera.data.lens)), 3),
    } for m in cuts],
    "camera": [],
    "actors": {name: {"root": []} for name in actors},
}

for frame in range(scene.frame_start, scene.frame_end + 1):
    scene.frame_set(frame)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    camera = [m.camera for m in cuts if m.frame <= frame][-1]
    matrix = TO_GAME @ camera.evaluated_get(depsgraph).matrix_world
    shots["camera"] += flat(matrix.translation, matrix.to_quaternion())
    for name, (armature, _) in actors.items():
        world = bpy.data.objects[armature].evaluated_get(depsgraph).matrix_world
        # the model itself is already turned Y-up when it is exported, so its rotation is changed on both sides
        turned = TO_GAME @ world.to_quaternion().to_matrix().to_4x4() @ TO_GAME.inverted()
        shots["actors"][name]["root"] += flat((TO_GAME @ world).translation, turned.to_quaternion())

# --- poses ---
if bpy.context.object and bpy.context.object.mode != "OBJECT":
    bpy.ops.object.mode_set(mode="OBJECT")  # the file may have been saved in Pose Mode
for name, (armature, model) in actors.items():
    rig = bpy.data.objects[armature]
    bpy.ops.object.select_all(action="DESELECT")
    rig.hide_viewport = False
    rig.hide_set(False)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig

    # the body's path is already in shots.json
    for layer in rig.animation_data.action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    if curve.data_path in ("location", "rotation_euler", "rotation_quaternion", "scale"):
                        curve.mute = True
    for track in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(track)

    path = os.path.join(out_dir, f"{name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_animation_mode="ACTIVE_ACTIONS",
        export_force_sampling=True,
        export_frame_range=True,
        export_optimize_animation_size=True,
        export_skins=True,
        export_def_bones=False,
    )
    shots["actors"][name]["clipScale"] = clip_scale(name, path, model)

# --- props: the mesh as it sits on its bone at rest, in metres; the exporter turns it Y-up, so it is turned back first ---
for name, (mesh, actor, bone) in props.items():
    rig = bpy.data.objects[actors[actor][0]]
    source = bpy.data.objects[mesh]
    data = source.data.copy()
    data.materials.clear()
    on_bone = rig.data.bones[bone].matrix_local.inverted() @ rig.matrix_world.inverted() @ source.matrix_world
    data.transform(TO_GAME.inverted() @ Matrix.Scale(shots["actors"][actor]["clipScale"], 4) @ on_bone)
    prop = bpy.data.objects.new(name, data)
    scene.collection.objects.link(prop)
    bpy.ops.object.select_all(action="DESELECT")
    prop.select_set(True)
    bpy.context.view_layer.objects.active = prop
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(out_dir, f"{name}.glb"),
        export_format="GLB",
        use_selection=True,
        export_animations=False,
        export_normals=False,
        export_texcoords=False,
        export_materials="NONE",
    )

with open(os.path.join(out_dir, "shots.json"), "w", encoding="utf-8") as f:
    json.dump(shots, f, separators=(",", ":"))

print(f"OK: {len(shots['camera']) // 7} frames, {len(cuts)} shots, scales",
      {name: a["clipScale"] for name, a in shots["actors"].items()})
