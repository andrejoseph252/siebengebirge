# light painted into the land, seen from straight above
import bpy,sys,math,numpy as np,time
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='s.blend');sc=bpy.context.scene;job=sys.argv[-1].split(',')
sc.render.engine='CYCLES';cy=sc.cycles;cy.device='CPU';cy.use_denoising=True;cy.max_bounces=4;cy.diffuse_bounces=3;cy.glossy_bounces=1;cy.sample_clamp_indirect=6;cy.adaptive_threshold=.03;cy.use_adaptive_sampling=True
sc.render.use_persistent_data=True;sc.render.image_settings.file_format='OPEN_EXR';sc.render.image_settings.color_depth='16';sc.view_settings.view_transform='Standard'
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.type='ORTHO';cam.data.clip_end=3000
sun=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN'));sc.collection.objects.link(sun);a,e=math.radians(268),math.radians(11);v=Vector((math.sin(a)*math.cos(e),math.cos(a)*math.cos(e),math.sin(e)));sun.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler();sun.data.angle=math.radians(.8)
wd=bpy.data.worlds.new('w');sc.world=wd;wd.use_nodes=True;nt=wd.node_tree;bg=next(n for n in nt.nodes if n.type=='BACKGROUND');env=nt.nodes.new('ShaderNodeTexEnvironment');env.image=bpy.data.images.load('sky-gold.exr');env.image.colorspace_settings.name='Linear Rec.709';nt.links.new(env.outputs[0],bg.inputs[0])
for m in bpy.data.materials:
    for n in m.node_tree.nodes if m.node_tree else []:
        if n.type=='BSDF_PRINCIPLED': n.inputs['Emission Strength'].default_value=0
O=bpy.data.objects
def vis(o,x): o.visible_camera=x
if job[0]=='land':
    sun.data.energy=6.5*1.35;sun.data.color=(1,.60,.27);bg.inputs[1].default_value=.8*.85
    cam.location=(0,0,100);cam.rotation_euler=(0,0,0)
    for nm,half,px,spp in [('p',8,2048,20),('n',44,3072,12),('m',79,1024,14)]:
        if nm not in job[1:]: continue
        for o in O:
            if o.name.startswith('route_') or o.name=='rhine' : o.hide_render=True
            if o.name in('forest','walls','roofs','gables','windows') or o.name.split('.')[0] in('c','cy','co','hr','hg'): vis(o,nm=='m')
            if o.name=='windows': o.hide_render=True
        cam.data.ortho_scale=2*half;sc.render.resolution_x=sc.render.resolution_y=px;cy.samples=spp;sc.render.filepath=f'bk/{nm}.exr';t=time.time();bpy.ops.render.render(write_still=True);print('DONE',nm,time.time()-t,flush=True)
if job[0]=='tree':
    for o in list(O):
        if o.type=='MESH' and o.name not in('a0','a1','a2','a3','a4','b0','b1','b2'): O.remove(o)
    lib=bpy.data.collections['lib'];T=[O[n] for n in('a0','a1','a2','a3','a4','b0','b1','b2')]
    for o in T:
        if o.name not in sc.collection.objects: sc.collection.objects.link(o)
    m=bpy.data.materials['tree'];b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED');at=next(n for n in m.node_tree.nodes if n.type=='ATTRIBUTE' and n.attribute_name=='low')
    for l in list(b.inputs['Base Color'].links): m.node_tree.links.remove(l)
    m.node_tree.links.new(at.outputs['Fac'],b.inputs['Base Color'])
    CW,CH=64,96;SX=1.30;sc.render.film_transparent=True;cam.data.sensor_fit='HORIZONTAL';cam.data.ortho_scale=8*SX;sc.render.resolution_x,sc.render.resolution_y=8*CW,CH;cy.samples=64;sc.render.image_settings.color_mode='RGBA';cy.max_bounces=2
    ZS=1.7
    for el in(6,32,64):
        for y in range(16):
            az=math.radians(y*22.5);el_=math.radians(el);f=Vector((math.sin(az)*math.cos(el_),math.cos(az)*math.cos(el_),-math.sin(el_)));r=Vector((math.cos(az),-math.sin(az),0));u=r.cross(f)
            cam.rotation_euler=f.to_track_quat('-Z','Y').to_euler();cam.location=-f*600
            for i,o in enumerate(T):
                s=1.0 if i<5 else 1.25;hh=ZS*.88 if i<5 else ZS*1.05
                o.scale=(s,s,hh);c=r*((i-3.5)*SX)+f*((i*3%8-3.5)*60)-Vector((0,0,.5*ZS*math.cos(el_)*1.0))*1.0
                # the cell shows the tree from its foot (bottom) to 1.38 above it
                c=r*((i-3.5)*SX)+f*((i*3%8-3.5)*60)-u*(.5*SX*CH/CW-{6:.03,32:.16,64:.46}[el]);o.location=c
            for k in('sun','sky'):
                sun.data.energy=math.pi if k=='sun' else 0;sun.data.color=(1,1,1);bg.inputs[1].default_value=0 if k=='sun' else 1
                sc.render.filepath=f'bk/t-{el}-{y}-{k}.exr';bpy.ops.render.render(write_still=True)
    print('DONE trees',flush=True)
