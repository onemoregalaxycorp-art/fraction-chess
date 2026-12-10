# Увеличение текстур модели нейросетью Real-ESRGAN (локально, без интернета; программа — %LOCALAPPDATA%\realesrgan\app).
# Цветовая карта (Base Color) — через Real-ESRGAN ×4, затем до размера TARGET; карты нормалей/шероховатости — обычным
# масштабированием, но не больше OTHER_MAX (по умолчанию 2048: для них 4096 почти не видно, а вес растёт). Экспорт GLB с WebP
# (FC_Q, по умолчанию 95). Огромный результат нейросети (×4, у досок 8192) уменьшается до TARGET системным Python + PIL — вне Blender.
# Запуск: blender -b --python tools/tex_upscale.py -- <in.glb> <out.glb> [TARGET=2048] [MODEL=realesrgan-x4plus]
import os, sys, subprocess, tempfile, bpy
import numpy as np
a = sys.argv[sys.argv.index("--") + 1:]
src, out = a[0], a[1]
TARGET = int(a[2]) if len(a) > 2 else 2048
MODEL = a[3] if len(a) > 3 else 'realesrgan-x4plus'
EXE = os.path.join(os.environ.get('LOCALAPPDATA', ''), 'realesrgan', 'app', 'realesrgan-ncnn-vulkan.exe')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
base, other = set(), set()
for o in objs:
    for m in o.data.materials:
        if not m or not m.node_tree: continue
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                l = n.inputs['Base Color'].links
                if l and l[0].from_node.type == 'TEX_IMAGE' and l[0].from_node.image: base.add(l[0].from_node.image)
            if n.type == 'TEX_IMAGE' and n.image: other.add(n.image)
other -= base
tmp = tempfile.mkdtemp(prefix='fc_up_')
for i, img in enumerate(base):
    w = img.size[0]
    if w >= TARGET: print('SKIP', img.name, w); continue
    p_in, p_out = os.path.join(tmp, f'in{i}.png'), os.path.join(tmp, f'out{i}.png')
    img.filepath_raw = p_in; img.file_format = 'PNG'; img.save()
    r = subprocess.run([EXE, '-i', p_in, '-o', p_out, '-n', MODEL, '-s', '4', '-f', 'png'], capture_output=True, text=True)
    if r.returncode or not os.path.exists(p_out): print('ESRGAN FAIL', img.name, r.stderr[-400:]); continue
    subprocess.run([os.environ.get('FC_PY', 'python'), '-I', '-c',
                    'import sys;from PIL import Image;Image.MAX_IMAGE_PIXELS=None;Image.open(sys.argv[1]).resize((int(sys.argv[3]),)*2,Image.LANCZOS).save(sys.argv[2])',
                    p_out, p_out, str(TARGET)], check=True)
    up = bpy.data.images.load(p_out)
    img.scale(TARGET, TARGET)                      # то же имя/узлы — переносим пиксели увеличенной копии
    buf = np.empty(TARGET * TARGET * 4, dtype=np.float32); up.pixels.foreach_get(buf); img.pixels.foreach_set(buf)
    img.update(); img.pack()
    print('UP', img.name, w, '->', TARGET)
OTHER = min(TARGET, int(os.environ.get('OTHER_MAX', '2048')))
for img in other:
    if img.size[0] < OTHER: print('SCALE', img.name, img.size[0], '->', OTHER); img.scale(OTHER, OTHER); img.pack()
for o in bpy.context.scene.objects: o.select_set(o in objs)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format=os.environ.get('FC_IMG', 'WEBP'),
                          export_image_quality=int(os.environ.get('FC_Q', '95')), export_apply=True, export_yup=True)
print('DONE', out)
