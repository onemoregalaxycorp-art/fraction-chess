# Крупный план участка модели доски (поиск дыр/артефактов): Eevee, камера смотрит на точку (TX, TY, TZ) с азимута AZ и высоты EL.
# Запуск: blender -b --python tools/corner_shot.py -- <in.glb> <out.png> TX TY TZ AZ_град EL_град DIST [ORTHO_SCALE]
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
tx, ty, tz, az, el, dist = map(float, a[2:8])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
sc.render.resolution_x = sc.render.resolution_y = 900
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.25, 0.05, 0.3, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.2
T = Vector((tx, ty, tz)); azr, elr = math.radians(az), math.radians(el)
P = T + Vector((math.sin(azr) * math.cos(elr), -math.cos(azr) * math.cos(elr), math.sin(elr))) * dist
cam = bpy.data.cameras.new('c'); cam.lens = 50; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
co.location = P; co.rotation_euler = (T - P).to_track_quat('-Z', 'Y').to_euler()
l = bpy.data.lights.new('s', 'SUN'); l.energy = 3; lo = bpy.data.objects.new('s', l); sc.collection.objects.link(lo); lo.rotation_euler = (0.6, 0.2, 0.5)
sc.render.filepath = a[1]; bpy.ops.render.render(write_still=True)
