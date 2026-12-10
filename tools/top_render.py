# Вид сверху готовой модели доски (ортокамера, кадр [-1, 1] в координатах Blender) — для разметки предметов головоломок.
# Запуск: blender -b --python tools/top_render.py -- <in.glb> <out.png>
import bpy, sys
a = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
sc = bpy.context.scene
cam = bpy.data.cameras.new("c"); cam.type = 'ORTHO'; cam.ortho_scale = 2.0
co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); co.location = (0, 0, 5); sc.camera = co
sc.render.resolution_x = sc.render.resolution_y = 1024
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'TEXTURE'
sc.render.filepath = a[1]; bpy.ops.render.render(write_still=True)
