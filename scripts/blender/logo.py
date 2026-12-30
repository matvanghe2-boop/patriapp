"""Le logo de Patrium en relief : or brossé, émail vert, bleu nuit.

blender -b --factory-startup -P scripts/blender/logo.py -- <cadre|marque|biais> <px> <échantillons> <sortie.png>

« cadre » : l'icône entière ; « marque » : le P seul, fond transparent (icones.py en fait le reste). Contours : logo-formes.json (repère 0-100, y vers le bas).
"""
import bpy,json,sys,math,mathutils
a=sys.argv[sys.argv.index('--')+1:]
var,vue,taille,ech,sortie='final',a[0],int(a[1]),int(a[2]),a[3]
import os
ICI=os.path.dirname(os.path.abspath(__file__))
S=json.load(open(os.path.join(ICI,'logo-formes.json')))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def lin(h): 
    c=[int(h[i:i+2],16)/255 for i in(1,3,5)]
    return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c)+(1,)
def corps(nom,cle,z0,z1,bis,mat,mesh=False):
    cu=bpy.data.curves.new(nom,'CURVE');cu.dimensions='2D';cu.fill_mode='BOTH'
    for boucle in S[cle]:
        s=cu.splines.new('POLY');s.points.add(len(boucle)-1)
        for p,(x,y) in zip(s.points,boucle): p.co=((x-50+(0 if cle in('fond','cadre') else 1.8))/10,(50-y)/10,0,1)
        s.use_cyclic_u=True
    cu.extrude=(z1-z0)/2-bis;cu.bevel_depth=bis;cu.bevel_resolution=5;cu.offset=-bis
    o=bpy.data.objects.new(nom,cu);o.location.z=(z0+z1)/2;sc.collection.objects.link(o);cu.materials.append(mat)
    if mesh:
        bpy.context.view_layer.update()
        dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        n=bpy.data.objects.new(nom+'_m',me);n.location=o.location;sc.collection.objects.link(n);bpy.data.objects.remove(o);o=n
    return o
class M:
    def __init__(s,nom,**k):
        s.m=bpy.data.materials.new(nom);s.m.use_nodes=True;s.t=s.m.node_tree;s.b=s.t.nodes['Principled BSDF']
        for a,v in k.items(): s.b.inputs[a.replace('_',' ')].default_value=v
        s.co=s.n('ShaderNodeTexCoord').outputs['Object']
    def n(s,t,**k):
        x=s.t.nodes.new(t)
        for a,v in k.items():
            if a in x.inputs: x.inputs[a].default_value=v
            else: setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def tourne(s,ang,ech=(1,1,1)):
        x=s.n('ShaderNodeMapping');x.inputs['Rotation'].default_value=(0,0,ang);x.inputs['Scale'].default_value=ech;s.l(s.co,x.inputs[0]);return x.outputs[0]
    def rampe(s,f,stops):
        x=s.n('ShaderNodeValToRGB');e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for q,(p,c) in zip(e,stops): q.position=p;q.color=lin(c)
        s.l(f,x.inputs[0]);return x.outputs[0]
    def bosse(s,f,force,dist,vers='Normal',prec=None):
        x=s.n('ShaderNodeBump',Strength=force,Distance=dist);s.l(f,x.inputs['Height'])
        if prec: s.l(prec,x.inputs['Normal'])
        s.l(x.outputs[0],s.b.inputs[vers]);return x.outputs[0]
OR='#f2b13a'
def or_poli():
    m=M('or poli',Metallic=1,Roughness=.17,Base_Color=lin('#fcc458'))
    f=m.n('ShaderNodeTexNoise',Scale=9,Detail=6);m.l(m.co,f.inputs[0]);m.bosse(f.outputs[0],.12,.02);return m.m
def or_face():
    m=M('or face',Metallic=1,Roughness=.3,Base_Color=lin(OR))
    f=m.n('ShaderNodeTexNoise',Scale=5,Detail=8);m.l(m.tourne(math.radians(-42),(.35,16,1)),f.inputs[0]);m.bosse(f.outputs[0],.55,.03);m.b.inputs['Roughness'].default_value=.27
    return m.m
def vert():
    m=M('email',Metallic=.75,Roughness=.24,Coat_Weight=1,Coat_Roughness=.03,Base_Color=lin('#0a8a5c'))
    g=m.n('ShaderNodeTexGradient',gradient_type='LINEAR');m.l(m.tourne(math.radians(90),(.12,.12,1)),g.inputs[0])
    w=m.n('ShaderNodeTexWave',wave_type='RINGS',rings_direction='Z',Scale=2.6);mp=m.n('ShaderNodeMapping');mp.inputs['Location'].default_value=(-.7,-1.35,0);m.l(m.co,mp.inputs[0]);m.l(mp.outputs[0],w.inputs[0]);m.bosse(w.outputs['Fac'],.32,.03)
    m.l(m.rampe(w.outputs['Fac'],[(0,'#06704b'),(1,'#17b07c')]),m.b.inputs['Base Color'])
    return m.m
def nuit():
    m=M('nuit',Metallic=.35,Roughness=.38,Coat_Weight=.6,Coat_Roughness=.12,Base_Color=lin('#0b2742'))
    sx=m.n('ShaderNodeSeparateXYZ');m.l(m.co,sx.inputs[0])
    at=m.n('ShaderNodeMath',operation='ARCTAN2');m.l(sx.outputs[1],at.inputs[0]);m.l(sx.outputs[0],at.inputs[1])
    mu=m.n('ShaderNodeMath',operation='MULTIPLY');mu.inputs[1].default_value=90;m.l(at.outputs[0],mu.inputs[0])
    si=m.n('ShaderNodeMath',operation='SINE');m.l(mu.outputs[0],si.inputs[0]);m.bosse(si.outputs[0],.22,.03)
    g=m.n('ShaderNodeTexGradient',gradient_type='SPHERICAL');m.l(m.tourne(0,(.14,.14,.14)),g.inputs[0])
    m.l(m.rampe(g.outputs[0],[(0,'#030b16'),(1,'#0c3050')]),m.b.inputs['Base Color']);return m.m
op,of,ve,nu=or_poli(),or_face(),vert(),nuit()
if vue!='marque':
    corps('fond','fond',-.6,0,.1,nu);corps('cadre','cadre',-.3,.26,.07,op)
corps('or_lisere','or_lisere',0,.42,.08,op);corps('vert_lisere','vert_lisere',0,.42,.08,op)
corps('filet','filet',0,.95,.07,op)
corps('or','or',.2,.98,.06,of);corps('or_bord','or_bord',.2,1.3,.085,op)
v=corps('vert','vert',.2,1.12,.11,ve)
corps('creux','vert_creux',.1,.62,.05,ve)
corps('socle','socle',.2,1.42,.14,ve);corps('bague','bague',.2,1.3,.11,op)
def lampe(loc,t,e,c,ty=None):
    l=bpy.data.lights.new('l','AREA');l.energy=e;l.color=c;l.size=t
    if ty: l.shape='RECTANGLE';l.size_y=ty
    o=bpy.data.objects.new('l',l);o.location=loc;o.rotation_euler=(mathutils.Vector((0,0,.5))-mathutils.Vector(loc)).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(o)
lampe((-7,8,9),5,2500,(1,.93,.82));lampe((9,3,6),2,650,(.75,.87,1),8);lampe((0,-10,5),7,520,(1,.85,.65),1.5);lampe((-10,-3,4),1.5,260,(.8,1,.93),7)
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;t=w.node_tree
tc=t.nodes.new('ShaderNodeTexCoord');wa=t.nodes.new('ShaderNodeTexWave');wa.bands_direction='DIAGONAL';wa.inputs['Scale'].default_value=.55;wa.inputs['Distortion'].default_value=1.5
cr=t.nodes.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].color=(.1,.1,.11,1);cr.color_ramp.elements[1].color=(.95,.88,.78,1);cr.color_ramp.elements[0].position=.35
t.links.new(tc.outputs['Generated'],wa.inputs[0]);t.links.new(wa.outputs['Fac'],cr.inputs[0]);t.links.new(cr.outputs[0],t.nodes['Background'].inputs[0]);t.nodes['Background'].inputs[1].default_value=.95
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co;c.lens=85
co.location=(0,0,24.3) if vue!='biais' else (-7,-13,24)
co.rotation_euler=(mathutils.Vector((0,0,.2))-co.location).to_track_quat('-Z','Y').to_euler()
if vue=='biais': c.lens=84;f=(mathutils.Vector((0,0,.2))-co.location).normalized();d=f.cross(mathutils.Vector((0,1,0))).normalized();h=d.cross(f);co.rotation_euler=mathutils.Matrix((d,h,-f)).transposed().to_euler()
sc.render.engine='CYCLES';sc.cycles.samples=ech;sc.cycles.use_denoising=True;sc.render.film_transparent=True
sc.render.resolution_x=sc.render.resolution_y=taille;sc.view_settings.view_transform='Standard';sc.view_settings.exposure=-.35
try: sc.view_settings.look='None'
except Exception as e: print(e)
sc.render.filepath=sortie;bpy.ops.render.render(write_still=True)
