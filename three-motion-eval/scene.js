import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createProceduralHuman, mixamoMapping } from 'three-procedural-locomotion';
import RAPIER from '@dimforge/rapier3d-compat';
const mode=new URLSearchParams(location.search).get('test')||'stairs';
const scene=new T.Scene();scene.background=new T.Color(0x101014);scene.fog=new T.Fog(0x101014,12,28);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(540,960);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;document.body.prepend(renderer.domElement);
const cam=new T.PerspectiveCamera(39,540/960,.05,80);
scene.add(new T.HemisphereLight(0xcddfff,0x3e2d20,1.6));
const sun=new T.DirectionalLight(0xffecd0,3);sun.position.set(3,7,-2);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-5;sun.shadow.camera.right=5;sun.shadow.camera.top=5;sun.shadow.camera.bottom=-5;sun.shadow.bias=-.0005;scene.add(sun);
const rim=new T.DirectionalLight(0xb8c6ff,1.3);rim.position.set(-4,4,5);scene.add(rim);
const stone=new T.MeshStandardMaterial({color:0x555761,roughness:.88});
const ivory=new T.MeshStandardMaterial({color:0xf1eee8,roughness:.43});
const ground=[];const boxes=[];const V=(x,y,z)=>new T.Vector3(x,y,z);const UP=V(0,1,0);
function box(x,y,z,w,h,d,mat=stone){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.receiveShadow=true;m.castShadow=true;scene.add(m);ground.push(m);boxes.push([x,y,z,w,h,d]);return m}
box(0,-.12,1,9,.24,12);
const rise=.16,tread=.33,N=8;
for(let i=0;i<N;i++){const h=(i+1)*rise;box(0,h/2,(i+.5)*tread,2.3,h,tread);}
box(0,N*rise/2,N*tread+1.4,2.3,N*rise,2.8);
scene.updateMatrixWorld(true);
const meshes=[];let human,root,world,steps=0;
const stats={mode,steps:0,startY:0,endY:0,maxY:0,frames:0,warnings:[]};
const capsule=(r)=>{const m=new T.Mesh(new T.CapsuleGeometry(r,1,5,12),ivory);m.castShadow=true;scene.add(m);return m};
const ball=(r)=>{const m=new T.Mesh(new T.SphereGeometry(r,20,14),ivory);m.castShadow=true;scene.add(m);return m};
function setSegment(m,a,b,r){const d=b.clone().sub(a);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UP,d.clone().normalize());m.scale.set(1,Math.max(.02,d.length()-2*r)/(1),1);}
let updatePose=()=>{};
if(mode==='stairs'){
 document.getElementById('label').textContent='STAIR LOCOMOTION';
 root=(await new GLTFLoader().loadAsync('/human.glb')).scene;
 root.position.set(0,0,-1.1);scene.add(root);root.updateMatrixWorld(true);
 human=createProceduralHuman({model:root,mapping:mixamoMapping,ground,seed:15,config:{walkSpeed:1.05}});
 stats.warnings=human.warnings.map(String);stats.startY=human.position.y;
 human.on('footstep',()=>steps++);
 const norm=x=>String(x).replace(/[^a-zA-Z0-9]/g,'').toLowerCase();const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o);if(o.isMesh)o.visible=false});
 function bone(name){const found=bones.find(o=>norm(o.name)===norm(name));if(!found)throw Error('Missing bone '+name);return found;}
 const segs=[];
 function seg(a,b,r){segs.push({a:bone(a),b:bone(b),m:capsule(r),r});}
 const mp=mixamoMapping;
 seg(mp.hips,mp.chest,.075);seg(mp.chest,mp.head,.047);
 for(const side of ['left','right']){const leg=mp[side],arm=mp[side+'Arm'];seg(leg.thigh,leg.shin,.043);seg(leg.shin,leg.foot,.037);seg(leg.foot,leg.toe,.037);seg(mp.chest,arm.upperArm,.046);seg(arm.upperArm,arm.forearm,.035);seg(arm.forearm,arm.hand,.028);}
 const head=ball(.105),hb=bone(mp.head);
 updatePose=()=>{root.updateMatrixWorld(true);for(const s of segs)setSegment(s.m,s.a.getWorldPosition(V(0,0,0)),s.b.getWorldPosition(V(0,0,0)),s.r);head.position.copy(hb.getWorldPosition(V(0,0,0))).add(V(0,.08,0));};
 human.moveTo(V(0,N*rise,N*tread+1.0),{avoid:false});
}else{
 document.getElementById('label').textContent='RAGDOLL PHYSICS';
 await RAPIER.init();world=new RAPIER.World({x:0,y:-9.81,z:0});world.timestep=1/120;
 for(const [x,y,z,w,h,d] of boxes){const body=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x,y,z));world.createCollider(RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2).setFriction(.85),body)}
 const bodies=[];const base=N*rise;const z=N*tread+.13;
 function part(a,b,r,mass){const p=a.clone().add(b).multiplyScalar(.5),delta=b.clone().sub(a),q=new T.Quaternion().setFromUnitVectors(UP,delta.clone().normalize()),hh=Math.max(.01,delta.length()/2-r);
 const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(q).setLinvel(0,0,-.65).setAngularDamping(.45).setLinearDamping(.12));world.createCollider(RAPIER.ColliderDesc.capsule(hh,r).setMass(mass).setFriction(.75),body);const mesh=new T.Mesh(new T.CapsuleGeometry(r,2*hh,6,12),ivory);mesh.castShadow=true;scene.add(mesh);const o={body,mesh,p,q};bodies.push(o);return o;}
 const pelvis=V(0,base+.87,z),chest=V(0,base+1.32,z-.07),head=V(0,base+1.52,z-.11);
 const torso=part(pelvis,chest,.09,10),neck=part(chest,head,.095,3);
 function join(a,b,at){const local=o=>at.clone().sub(o.p).applyQuaternion(o.q.clone().invert());const j=world.createImpulseJoint(RAPIER.JointData.spherical(local(a),local(b)),a.body,b.body,true);j.setContactsEnabled(false);}
 join(torso,neck,chest);
 for(const sign of [-1,1]){const hip=pelvis.clone().add(V(.10*sign,0,0)),knee=V(.10*sign,base+.47,z+.02),ankle=V(.10*sign,base+.08,z+.04),sh=chest.clone().add(V(.17*sign,0,0)),elbow=V(.24*sign,base+1.05,z-.14),hand=V(.22*sign,base+.89,z-.28);const thigh=part(hip,knee,.065,4),shin=part(knee,ankle,.05,2.5),arm=part(sh,elbow,.045,1.8),fore=part(elbow,hand,.04,1);join(torso,thigh,hip);join(thigh,shin,knee);join(torso,arm,sh);join(arm,fore,elbow);}
 torso.body.applyImpulse({x:0,y:0,z:-10},true);stats.startY=torso.body.translation().y;
 updatePose=()=>{for(const o of bodies){o.mesh.position.copy(o.body.translation());o.mesh.quaternion.copy(o.body.rotation());}stats.endY=torso.body.translation().y;};
 root=torso.mesh;
}
let previous=-1;
window.renderFrame=(frame)=>{if(frame!==previous+1)throw Error('Sequential frames required');previous=frame;
 for(let i=0;i<4;i++){if(human)human.update(1/120);else world.step();}
 updatePose();const p=human?human.position:root.position;
 if(human){stats.endY=p.y;stats.maxY=Math.max(stats.maxY,p.y);stats.steps=steps;}stats.frames=frame+1;
 cam.position.copy(p).add(V(4.1,2.25,2.0));cam.lookAt(p.x,p.y+(human ? .8 : .25),p.z);renderer.render(scene,cam);return stats;};
window.ready=true;