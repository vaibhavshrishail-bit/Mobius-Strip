"""Run in Blender 4.3+ with -b -t 3 -P sculpt.py. Export local coordinates for the tour."""
import bpy, math, os, struct
from math import pi, cos, sin, exp
bpy.ops.wm.read_factory_settings(use_empty=True)
root=os.path.dirname(os.path.abspath(__file__))
os.makedirs(root+'/build',exist_ok=True)
def surface(name,verts,faces,styles):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x,-z,y) for x,y,z in verts],[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    for n,col,metal in [('Lacquer',(0.75,.026,.05,1),.26),('Gold',(1,.53,.12,1),.91),('Obsidian',(.02,.015,.045,1),.41),('Sand',(.9,.38,.105,1),.03)]:
        m=bpy.data.materials.new(n);m.diffuse_color=col;m.metallic=metal;m.roughness=.23
        mesh.materials.append(m)
    for f,s in zip(mesh.polygons,styles):
        f.material_index=s;f.use_smooth=True
    mesh.calc_loop_triangles()
    with open(root+'/build/'+name+'.mesh','wb') as out:
        for f in mesh.loop_triangles:
            out.write(struct.pack('<9fI',*(x for i in f.vertices for x in verts[i]),f.material_index))
    return obj
v=[];faces=[];styles=[]
# Turned and fluted hard enamel with inlaid gold and black relief bands.
profile=[(.0,.34,2),(.028,.396,1),(.036,.403,1),(.06,.405,2),(.084,.404,1),(.094,.402,1),(.107,.39,1),(.132,.366,0),(.151,.352,0),(.157,.352,1),(.174,.356,1),(.19,.354,0),(.204,.326,0),(.223,.31,1),(.236,.31,1),(.242,.297,0),(.28,.256,0),(.34,.202,0),(.415,.161,0),(.485,.142,0),(.56,.147,0),(.6,.168,1),(.613,.205,1),(.64,.219,2),(.655,.214,1),(.675,.194,1),(.702,.125,1)]
N=64
for i,(y,r,m) in enumerate(profile):
    for j in range(N):
        a=2*pi*j/N
        k=r+(.014*cos(12*a+y*3) if .25<y<.6 else .0)
        v.append((k*cos(a),y,k*sin(a)))
        if i:
            a=(i-1)*N+j;b=(i-1)*N+(j+1)%N
            faces.append((a,a+N,b+N,b));styles.append(profile[i-1][2])
pawn=surface('pawn',v,faces,styles)
pawn.location.x=10
# Interlocking dune ridges, with shallower windward faces and steep slip faces.
v=[];faces=[];styles=[]
M=156
for j in range(61):
    for i in range(M+1):
        x=-7.6+15.2*i/M;z=-4.55+j*.116
        h=.12+.06*cos(x*2+z*4)
        for k in range(6):
            q=x+k*1.51
            d=z+4.33-1.02*k+.54*cos(.75*q)+.26*sin(1.7*q+.4)
            h+=(3.41-.54*k)*(.6+.35*sin(q*.83)+.12*cos(q*1.91))*exp(-((d*d+.025)**.5-.14)*(1.5 if d>0 else 2.9))
        h*=max(0,min(1,(7.6-abs(x))*1.9))*max(0,min(1,(2.31-z)*1.9))
        v.append((x,max(.014,h),z))
        if i*j:
            k=len(v)-1
            faces.append((k,k-1,k-2-M,k-1-M));styles.append(3)
surface('dunes',v,faces,styles)
bpy.ops.wm.save_as_mainfile(filepath=root+'/build/Miniatures.blend')
