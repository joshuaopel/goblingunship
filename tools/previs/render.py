import bpy
bpy.ops.wm.open_mainfile(filepath=''+__import__('os').environ.get('PREVIS_OUT','.')+'/goblin_gunship_previs.blend')
S=bpy.context.scene
S.render.resolution_percentage=75
S.render.image_settings.file_format='PNG'
S.render.image_settings.compression=15
S.render.filepath=__import__('os').environ.get('PREVIS_OUT','.')+'/frames/f_'
S.render.use_overwrite=False
bpy.ops.render.render(animation=True)
print('ALLDONE',flush=True)
