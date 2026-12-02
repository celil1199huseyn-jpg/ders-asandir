"""StickRise: real CMU motion-capture preview (Blender, CPU, no API keys)."""
import bpy, math, re, json, os, urllib.request
from mathutils import Vector, Matrix
from pathlib import Path

def get(url):
    req=urllib.request.Request(url, headers={"User-Agent":"StickRise-motion-test"})
    with urllib.request.urlopen(req,timeout=60) as f: return f.read()
def source():
    # Find exact paths rather than guessing the dataset directory.
    for repo,branch in [("una-dinosauria/cmu-mocap","master"),("Shriinivas/cmubvh","main")]:
        try:
            url=f"https://api.github.com/repos/{repo}/git/trees/{branch}?recursive=1"
            tree=json.loads(get(url))["tree"]
            paths=[x["path"] for x in tree if x.get("type")=="blob" and re.search(r"(^|/)35_0[123]\.bvh$",x["path"],re.I)]
            for p in sorted(paths):
                try:
                    raw=get(f"https://raw.githubusercontent.com/{repo}/{branch}/{p}").decode()
                    if "MOTION" in raw and "HIERARCHY" in raw:
                        print("MOCAP SOURCE:",repo,p,flush=True)
                        return raw
                except Exception as e: print(e)
        except Exception as e: print("Source error:",e)
    raise RuntimeError("No actual motion capture data downloaded; synthetic fallback forbidden")

def parse(raw):
    hierarchy,motion=raw.split("MOTION",1)
    t=re.findall(r"[^\s{}]+|[{}]",hierarchy)
    idx=1; nodes=[]; cursor=0
    def node(parent=-1):
        nonlocal idx,cursor
        kind=t[idx];idx+=1
        if kind=="End": idx+=1; name=nodes[parent]["name"]+"_end"
        else: name=t[idx];idx+=1
        assert t[idx]=="{";idx+=1
        i=len(nodes); n={"name":name,"parent":parent,"offset":Vector((0,0,0)),"channels":[],"start":cursor};nodes.append(n)
        while t[idx]!="}":
            k=t[idx]
            if k=="OFFSET":
                n["offset"]=Vector(map(float,t[idx+1:idx+4]));idx+=4
            elif k=="CHANNELS":
                count=int(t[idx+1]);n["channels"]=t[idx+2:idx+2+count];n["start"]=cursor;cursor+=count;idx+=2+count
            elif k in ("JOINT","End"): node(i)
            else: raise ValueError(k)
        idx+=1
    node()
    dt=float(re.search(r"Frame Time:\s*([\d.eE+-]+)",motion).group(1))
    lines=motion.strip().splitlines()[2:]
    frames=[list(map(float,l.split())) for l in lines if l.strip()]
    assert frames and all(len(f)==cursor for f in frames)
    return nodes,frames,dt

def fk(nodes,frame):
    mats=[]
    for n in nodes:
        m=Matrix.Translation(n["offset"])
        for c,v in zip(n["channels"],frame[n["start"]:]):
            ax=c[0].upper()
            if c.endswith("position"):
                p=Vector((0,0,0));p["XYZ".index(ax)]=v;m=m@Matrix.Translation(p)
            elif c.endswith("rotation"): m=m@Matrix.Rotation(math.radians(v),4,ax)
        if n["parent"]>=0: m=mats[n["parent"]]@m
        mats.append(m)
    return [m.translation.copy() for m in mats]

nodes,frames,dt=parse(source())
fps=60
count=min(120,int((len(frames)-1)*dt*fps)+1)
assert count>=60,"Too short for motion test"
poses=[fk(nodes,frames[min(len(frames)-1,round(i/fps/dt))]) for i in range(count)]
# Standard BVH Y-up; convert to Blender Z-up.
poses=[[Vector((p.x,-p.z,p.y)) for p in frame] for frame in poses]
height=max(p.z for p in poses[0])-min(p.z for p in poses[0])
assert height>0
scale=1.72/height
ground=min(p.z for frame in poses for p in frame)
origin=poses[0][0]
poses=[[Vector(((p.x-origin.x)*scale,(p.y-origin.y)*scale,(p.z-ground)*scale)) for p in frame] for frame in poses]
print("Frames:",count,"source dt:",dt,"joints:",len(nodes),flush=True)

bpy.ops.object.select_all(action="SELECT");bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine="CYCLES";scene.cycles.device="CPU";scene.cycles.samples=32
scene.cycles.use_denoising=False
for layer in scene.view_layers:
    if hasattr(layer.cycles, 'use_denoising'):
        layer.cycles.use_denoising=False
scene.render.resolution_x=540;scene.render.resolution_y=960;scene.render.resolution_percentage=100
scene.render.fps=fps;scene.frame_start=1;scene.frame_end=count
scene.world.color=(0.12,0.12,0.12)
def mat(name,color,metal=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    bs=m.node_tree.nodes.get("Principled BSDF");bs.inputs["Base Color"].default_value=(*color,1);bs.inputs["Metallic"].default_value=metal;bs.inputs["Roughness"].default_value=.38
    return m
white=mat("Ivory",(0.83,.88,.94),.12);dark=mat("Graphite",(.025,.039,.065),.1);gold=mat("Amber",(.85,.33,.055),.25)
def sphere(name,r,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=12,radius=r)
    o=bpy.context.object;o.name=name;o.data.materials.append(m)
    for poly in o.data.polygons: poly.use_smooth=True
    return o
def limb(name,r):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=1)
    o=bpy.context.object;o.name=name;o.data.materials.append(white)
    for poly in o.data.polygons: poly.use_smooth=True
    o.rotation_mode="QUATERNION";return o
# Exclude fingers and terminal head segment; use a head sphere.
def norm(s): return s.lower().replace("_","")
head=next((i for i,n in enumerate(nodes) if norm(n["name"])=="head"),None)
assert head is not None, "No head joint"
edges=[]
for i,n in enumerate(nodes):
    if n["parent"]<0: continue
    name=norm(n["name"])
    if any(x in name for x in ("finger","thumb","index","middle","ring","pinky","headend")): continue
    if name.endswith("end") and not ("toe" in name or "foot" in name): continue
    if poses[0][i].__sub__(poses[0][n["parent"]]).length<.025: continue
    edges.append((i,n["parent"],limb(n["name"],.042 if any(x in name for x in ("spine","chest","neck","hip")) else .032)))
joints={i:sphere(nodes[i]["name"],.037,white) for i in set([a for a,b,o in edges]+[b for a,b,o in edges]) if i!=head}
hero=sphere("Head",.115,white)
# Dark stage and a warm guide stripe.
bpy.ops.mesh.primitive_plane_add(size=200);bpy.context.object.data.materials.append(dark);bpy.context.object.location.z=-.045
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,-.02));o=bpy.context.object;o.scale=(.025,100,.012);o.data.materials.append(gold)
def aim(o,point): o.rotation_euler=(Vector(point)-o.location).to_track_quat("-Z","Y").to_euler()
def light(name,loc,power,color,size):
    bpy.ops.object.light_add(type="AREA",location=loc);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.color=color;o.data.shape="DISK";o.data.size=size;aim(o,(0,0,.8));return o
lights=[(light("Key",(3,-4,5),900,(.80,.9,1),5),Vector((3,-4,5))),(light("Gold rim",(-3,3,4),1100,(1,.43,.13),4),Vector((-3,3,4)))]
bpy.ops.object.camera_add();camera=bpy.context.object;scene.camera=camera;camera.data.type="ORTHO";camera.data.ortho_scale=2.8
# Follow measured hip position while preserving relative body motion.
travel=poses[-1][0]-poses[0][0];travel.z=0
forward=travel.normalized() if travel.length>.08 else Vector((0,1,0))
side=Vector((forward.y,-forward.x,0))
for k,ps in enumerate(poses,1):
    for i,j,o in edges:
        a,b=ps[j],ps[i];v=b-a
        o.location=(a+b)/2;o.rotation_quaternion=v.to_track_quat("Z","Y");o.scale=(1,1,max(v.length,.001))
        for path in ("location","rotation_quaternion","scale"):o.keyframe_insert(path,frame=k)
    for i,o in joints.items():
        o.location=ps[i];o.keyframe_insert("location",frame=k)
    hero.location=ps[head]+Vector((0,0,.045));hero.keyframe_insert("location",frame=k)
    root=ps[0];target=Vector((root.x,root.y,.88));camera.location=target+side*5-forward*2+Vector((0,0,.35));aim(camera,target)
    camera.keyframe_insert("location",frame=k);camera.keyframe_insert("rotation_euler",frame=k)
    for o,offset in lights:
        o.location=Vector((root.x,root.y,0))+offset;aim(o,target);o.keyframe_insert("location",frame=k);o.keyframe_insert("rotation_euler",frame=k)
out=Path("stickrise-output");out.mkdir(exist_ok=True)
scene.render.image_settings.file_format="PNG"
scene.render.filepath=str(out/"frame_")
bpy.ops.wm.save_as_mainfile(filepath=str((out/"mocap_preview.blend").resolve()))
bpy.ops.render.render(animation=True)
