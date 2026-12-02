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
                n["offset"]=Vector(list(map(float,t[idx+1:idx+4])));idx+=4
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


# Episode 2: Don't wait for 2027. Start today.
# Directorial brief: same ivory stick figure, measured human motion only.
# A grey person waits beside a 2027 sign, while the ivory protagonist
# takes action today, accelerates, and reaches a golden threshold.
# No subtitles, no audio; dates/words are physical signs in the scene.
shot=int(os.environ.get("STICKRISE_SHOT","1"))
spec={1:("040/40_10",2.5,0.7),2:("035/35_02",3.0,0.0),3:("127/127_04",3.5,0.0),4:("035/35_01",2.8,0.0)}
clip,duration,start=spec[shot]
def load(clip):
    url="https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/data/"+clip+".bvh"
    raw=get(url).decode()
    print("MOCAP SOURCE:",url,flush=True)
    return parse(raw)
refnodes,refframes,refdt=load("035/35_01")
nodes,frames,dt=load(clip)
fps=60
count=round(duration*fps)
assert round(start/dt)+round((count-1)/fps/dt)<len(frames), "Motion clip too short"
assert [n["name"] for n in nodes]==[n["name"] for n in refnodes], "Incompatible skeleton"
def zup(p): return Vector((p.x,-p.z,p.y))
refpose=[zup(p) for p in fk(refnodes,refframes[0])]
refheight=max(p.z for p in refpose)-min(p.z for p in refpose)
scale=1.72/refheight
rawposes=[[zup(p) for p in fk(nodes,frames[round((start+i/fps)/dt)])] for i in range(count)]
names={n["name"]:i for i,n in enumerate(nodes)}
root0=rawposes[0][0]
travel=rawposes[-1][0]-root0;travel.z=0
if travel.length>5:
    heading=travel.normalized()
else:
    # BVH hips lateral axis provides standing direction.
    lateral=rawposes[0][names["RHipJoint"]]-rawposes[0][names["LHipJoint"]];lateral.z=0
    heading=Vector((-lateral.y,lateral.x,0)).normalized()
if heading.length<.1: heading=Vector((0,1,0))
side=Vector((-heading.y,heading.x,0))
def local(v): return Vector((v.dot(heading),v.dot(side),v.z))
# Retarget measured directions to the approved test actor's bone lengths.
# This retains the same body proportions even for captures of another actor.
lengths=[0 if n["parent"]<0 else (refpose[i]-refpose[n["parent"]]).length*scale for i,n in enumerate(refnodes)]
subject_height=max(p.z for p in rawposes[0])-min(p.z for p in rawposes[0])
root_scale=1.72/max(subject_height,.1)
poses=[]
for raw in rawposes:
    p=[local(raw[0]-root0)*root_scale]
    for i,n in enumerate(nodes[1:],1):
        par=n["parent"];delta=local(raw[i]-raw[par])
        p.append(p[par]+(delta.normalized()*lengths[i] if delta.length>1e-6 else Vector((0,0,0))))
    poses.append(p)
ground=min(p.z for ps in poses for p in ps)
poses=[[p-Vector((0,0,ground)) for p in ps] for ps in poses]
print("Shot",shot,"frames",count,"native fps",fps,"travel",poses[-1][0]-poses[0][0],flush=True)

bpy.ops.object.select_all(action="SELECT");bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine="CYCLES";scene.cycles.device="CPU";scene.cycles.samples=32
scene.cycles.use_denoising=False
for layer in scene.view_layers:
    if hasattr(layer.cycles,"use_denoising"):layer.cycles.use_denoising=False
scene.render.resolution_x=540;scene.render.resolution_y=960;scene.render.resolution_percentage=100
scene.render.fps=fps;scene.frame_start=1;scene.frame_end=count
scene.world.color=(.12,.12,.12)
def mat(name,color,metal=0,emission=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    bs=m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=(*color,1)
    bs.inputs["Metallic"].default_value=metal
    bs.inputs["Roughness"].default_value=.38
    if emission:
        key="Emission Color" if "Emission Color" in bs.inputs else "Emission"
        bs.inputs[key].default_value=(*color,1)
        if "Emission Strength" in bs.inputs:bs.inputs["Emission Strength"].default_value=emission
    return m
white=mat("Ivory",(.83,.88,.94),.12)
grey=mat("Waiting",(.23,.29,.36),.10)
body=grey if shot==1 else white
dark=mat("Graphite",(.025,.039,.065),.1)
gold=mat("Amber",(.85,.33,.055),.25,.6)
chalk=mat("Cool ink",(.72,.78,.85),0,.25)
def sphere(name,r,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=12,radius=r)
    o=bpy.context.object;o.name=name;o.data.materials.append(m)
    for poly in o.data.polygons:poly.use_smooth=True
    return o
def limb(name,r):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=1)
    o=bpy.context.object;o.name=name;o.data.materials.append(body)
    for poly in o.data.polygons:poly.use_smooth=True
    o.rotation_mode="QUATERNION";return o
def norm(s):return s.lower().replace("_","")
head=next(i for i,n in enumerate(nodes) if norm(n["name"])=="head")
edges=[]
for i,n in enumerate(nodes):
    if n["parent"]<0:continue
    name=norm(n["name"])
    if any(x in name for x in ("finger","thumb","index","middle","ring","pinky","headend")):continue
    if name.endswith("end") and not ("toe" in name or "foot" in name):continue
    if lengths[i]<.025:continue
    edges.append((i,n["parent"],limb(n["name"],.042 if any(x in name for x in ("spine","chest","neck","hip")) else .032)))
joints={i:sphere(nodes[i]["name"],.037,body) for i in set([a for a,b,o in edges]+[b for a,b,o in edges]) if i!=head}
hero=sphere("Head",.115,body)
def cube(name,loc,dimensions,material):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object;o.name=name;o.dimensions=dimensions
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(material);return o
bpy.ops.mesh.primitive_plane_add(size=200)
bpy.context.object.data.materials.append(dark);bpy.context.object.location.z=-.045
for y in (-.62,.62):cube("Lane border",(0,y,-.025),(80,.025,.018),gold)
for x in range(-3,15):
    cube("Distance marker",(x,-.55,-.018),(.035,.12,.015),gold)
def aim(o,point):o.rotation_euler=(Vector(point)-o.location).to_track_quat("-Z","Y").to_euler()
def light(name,loc,power,color,size):
    bpy.ops.object.light_add(type="AREA",location=loc)
    o=bpy.context.object;o.name=name;o.data.energy=power;o.data.color=color;o.data.shape="DISK";o.data.size=size
    aim(o,(0,0,.8));return o
lights=[(light("Key",(3,-4,5),900,(.80,.9,1),5),Vector((3,-4,5))),
        (light("Gold rim",(-3,3,4),1100,(1,.43,.13),4),Vector((-3,3,4)))]
bpy.ops.object.camera_add();camera=bpy.context.object;scene.camera=camera;camera.data.type="ORTHO"
camera.data.ortho_scale=3.15 if shot in (1,4) else 2.72
offset=Vector((2.1,-5,.65)) if shot in (1,4) else Vector((1.25,-5,.35))
def board(text,position,ink):
    # Real physical calendar/sign; text is mounted on the plate, not overlay.
    p=Vector(position);normal=Vector((offset.x,offset.y,0)).normalized()
    rot=normal.to_track_quat("Z","Y")
    plate=cube("Calendar plate",p,(1.05,.46,.055),dark);plate.rotation_euler=rot.to_euler()
    bpy.ops.object.text_add(location=p+normal*.036)
    o=bpy.context.object;o.name="Physical sign "+text;o.rotation_euler=rot.to_euler()
    o.data.body=text;o.data.align_x="CENTER";o.data.align_y="CENTER"
    o.data.size=.23 if len(text)<=5 else .14
    o.data.extrude=.002;o.data.materials.append(ink)
    cube("Sign post",(p.x,p.y,(p.z-.22)/2),(.035,.035,p.z-.22),dark)
endx=poses[-1][0].x
if shot==1:board("2027",(.35,.48,2.0),chalk)
if shot==2:board("TODAY",(.8,.48,2.0),gold)
if shot==3:
    for x in range(1,max(2,int(endx)+2)):
        cube("Progress light",(x,.75,.05),(.055,.055,.12),gold)
if shot==4:
    gatex=endx-.22
    for y in (-.76,.76):
        cube("Finish gate",(gatex,y,1.03),(.075,.075,2.12),gold)
    cube("Gate lintel",(gatex,0,2.09),(.075,1.6,.08),gold)
    cube("Finish stripe",(gatex,0,-.01),(.09,1.6,.018),gold)
    board("DAY 1",(gatex,.47,2.35),gold)
    light("Finish glow",(gatex,0,2.02),180,(1,.48,.1),1.4)
for k,ps in enumerate(poses,1):
    for i,j,o in edges:
        a,b=ps[j],ps[i];v=b-a
        o.location=(a+b)/2;o.rotation_quaternion=v.to_track_quat("Z","Y");o.scale=(1,1,max(v.length,.001))
        for path in ("location","rotation_quaternion","scale"):o.keyframe_insert(path,frame=k)
    for i,o in joints.items():
        o.location=ps[i];o.keyframe_insert("location",frame=k)
    hero.location=ps[head]+Vector((0,0,.045));hero.keyframe_insert("location",frame=k)
    root=ps[0]
    focus=Vector((root.x*.92,root.y*.85,1.04 if shot in (1,4) else .91))
    if shot==1:focus.x+=.12
    camera.location=focus+offset;aim(camera,focus)
    camera.keyframe_insert("location",frame=k);camera.keyframe_insert("rotation_euler",frame=k)
    for o,d in lights:
        o.location=Vector((root.x,root.y,0))+d;aim(o,focus)
        o.keyframe_insert("location",frame=k);o.keyframe_insert("rotation_euler",frame=k)
out=Path("episode2-output");out.mkdir(exist_ok=True)
scene.render.image_settings.file_format="PNG"
scene.render.filepath=str(out/"frame_")
bpy.ops.wm.save_as_mainfile(filepath=str((out/("shot"+str(shot)+".blend")).resolve()))
bpy.ops.render.render(animation=True)
