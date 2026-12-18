"""Convert a Mixamo-style FBX clip to the GLB format Kumarn's BodyAnimator expects.

The avatar's motion clips are the raw VRoid/Mixamo rig exported from Blender, with
the meshes stripped so the file stays small; the app retargets the bones at
runtime (see `src/lib/vrmAnimation.ts`). Keep this script next to the project so
new animations can be added the same way.

Usage (Blender 4.x/5.x, from the project root):

    "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b --factory-startup \
        --python tools/fbx-to-glb.py -- "C:\\path\\Standing Idle.fbx" \
        public/animations/Idle.glb Idle

Arguments: <input.fbx> <output.glb> <clip name>

Notes:
  - Only the armature is exported (body/hair/face meshes, lights and colliders
    are removed), matching the existing Talking/Waving/Laughing clips.
  - The clip keeps the source frame rate (the FBX importer sets the scene FPS),
    so a 30 fps FBX gives a 30 fps GLB.
  - After converting, add the file to `MOTION` in `src/components/KumarnAvatar.tsx`
    and map a `BodyState` in `src/lib/vrmAnimation.ts`.
"""

import sys

import bpy


def main() -> None:
    args = sys.argv[sys.argv.index("--") + 1:]
    if len(args) != 3:
        raise SystemExit("usage: <input.fbx> <output.glb> <clip name>")
    src, dst, clip_name = args

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=src)

    scene = bpy.context.scene
    armatures = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    if not armatures:
        raise SystemExit("no armature found in " + src)
    arm = armatures[0]

    # Keep only the skeleton: the app supplies its own skin and materials.
    for obj in list(bpy.data.objects):
        if obj is not arm:
            bpy.data.objects.remove(obj, do_unlink=True)

    action = arm.animation_data.action
    action.name = clip_name
    action.use_fake_user = True

    start, end = action.frame_range
    scene.frame_start = int(round(start))
    scene.frame_end = int(round(end))

    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm

    bpy.ops.export_scene.gltf(
        filepath=dst,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_anim_single_armature=True,
        export_apply=False,
    )
    print(f"wrote {dst} ({clip_name}, {end - start:.0f} frames @ {scene.render.fps} fps)")


main()
