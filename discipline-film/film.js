import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createProceduralHuman,mixamoMapping} from 'three-procedural-locomotion';
import RAPIER from '@dimforge/rapier3d-compat';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0);
const W=720,H=1280,FPS=60,N=14,STEP=.40,RISE=.19,TOP=N*RISE,END=N*STEP+.45;
const scene=new T.Scene();scene.background=new T.Color(0x121016);scene.fog=new T.FogExp2(0x121016,.035);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(W,H);renderer.setPixelRatio(1);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;document.body.appendChild(renderer.domElement);
const camera=new T.OrthographicCamera(-3,3,5.333,-5.333,.1,80);
scene.add(new T.HemisphereLight(0xd5e3ff,0x3a271e,1.35));
const key=new T.DirectionalLight(0xffd39c,3.1);key.position.set(-5,10,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-7,right:7,top:8,bottom:-8,near:.1,far:35});key.shadow.normalBias=.025;scene.add(key);key.target.position.set(0,1,2.8);scene.add(key.target);
const rim=new T.DirectionalLight(0xc0d9ff,1.7);rim.position.set(6,4,-4);scene.add(rim);
const mat=(color,roughness=.6,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const stone=mat(0x45434a,.88),edge=new T.MeshStandardMaterial({color:0xe2a953,emissive:0xe8a132,emissiveIntensity:1.15,roughness:.45}),floor=mat(0x1a1b22,.9),white=mat(0xece9e2,.38),gold=mat(0xffc34c,.28,.72);
const collision=[],ground=[];
function block(x,y,z,w,h,d,m,collisionOn=false){const a=new T.Mesh(new T.BoxGeometry(w,h,d),m);a.position.set(x,y,z);a.castShadow=true;a.receiveShadow=true;scene.add(a);if(collisionOn){collision.push([x,y,z,w,h,d]);ground.push(a)}return a}
block(0,-.14,1.9,18,.28,20,floor,true);
const lanes=[-1.55,0,1.55];
for(let j=0;j<3;j++){let x=lanes[j];for(let i=0;i<N;i++){let h=(i+1)*RISE,z=(i+.5)*STEP;block(x,h/2,z,1.40,h,STEP,stone,true);block(x,h-.008,z-STEP/2+.019,1.38,.018,.025,edge)}}
block(0,TOP/2,N*STEP+1.15,5.1,TOP,2.3,stone,true);
block(0,TOP-.012,N*STEP+.025,5.0,.024,.035,edge);
for(let j=0;j<2;j++){let x=(lanes[j]+lanes[j+1])/2;for(let i=0;i<N;i++){let h=(i+1)*RISE;block(x,h/2+.035,(i+.5)*STEP,.12,h+.07,STEP,stone)}}
for(let i=0;i<9;i++){let z=-2+i*1.35;for(const side of [-1,1]){const rock=new T.Mesh(new T.DodecahedronGeometry(1,0),mat(0x24232b,.95));rock.position.set(side*(4.8+(i%3)*.5),.1+(i%4)*.25,z);rock.scale.set(1.6,2.1+(i%3)*.75,1.8);rock.rotation.set(i*.8,i*.6,i*.35);scene.add(rock)}}
function mesh(g,m){const a=new T.Mesh(g,m);a.castShadow=true;a.receiveShadow=true;scene.add(a);return a}
const trophy=new T.Group();scene.add(trophy);trophy.position.set(0,TOP,N*STEP+1.52);
function cup(g,y){const a=new T.Mesh(g,gold);a.position.y=y;trophy.add(a);return a}
cup(new T.CylinderGeometry(.24,.31,.12,40),.06);cup(new T.CylinderGeometry(.065,.09,.34,32),.26);cup(new T.LatheGeometry([new T.Vector2(.06,0),new T.Vector2(.14,.09),new T.Vector2(.22,.22),new T.Vector2(.25,.35),new T.Vector2(.25,.37),new T.Vector2(.22,.37),new T.Vector2(.20,.22),new T.Vector2(.08,.07)],40),.41);
for(const s of [-1,1]){const a=cup(new T.TorusGeometry(.14,.025,10,28),.61);a.position.x=s*.24;a.scale.y=1.25}
const halo=new T.PointLight(0xffb948,3.4,4.2,2);halo.position.set(0,TOP+1.1,N*STEP+1.5);scene.add(halo);
scene.updateMatrixWorld(true);
const root=(await new GLTFLoader().loadAsync('/human.glb')).scene;root.position.set(0,0,-.50);scene.add(root);root.updateMatrixWorld(true);
const human=createProceduralHuman({model:root,mapping:mixamoMapping,ground,seed:15,config:{walkSpeed:1.05}});
const norm=s=>String(s).replace(/[^a-zA-Z0-9]/g,'').toLowerCase(),bones=[];root.traverse(o=>{if(o.isBone)bones.push(o);if(o.isMesh)o.visible=false});
function bone(n){const b=bones.find(o=>norm(o.name)===norm(n));if(!b)throw Error('Missing rig bone '+n);return b}
const m=mixamoMapping,ids={hip:m.hips,chest:m.chest,head:m.head,lh:m.left.thigh,lk:m.left.shin,la:m.left.foot,lt:m.left.toe,rh:m.right.thigh,rk:m.right.shin,ra:m.right.foot,rt:m.right.toe,ls:m.leftArm.upperArm,le:m.leftArm.forearm,lw:m.leftArm.hand,rs:m.rightArm.upperArm,re:m.rightArm.forearm,rw:m.rightArm.hand};
const rig=Object.fromEntries(Object.entries(ids).map(([k,v])=>[k,bone(v)]));const pose=()=>{root.updateMatrixWorld(true);return Object.fromEntries(Object.entries(rig).map(([k,b])=>[k,b.getWorldPosition(V())]))};
let samples=[],steps=0;human.on('footstep',()=>steps++);human.moveTo(V(0,TOP,END),{avoid:false});
for(let i=0;i<3600;i++){human.update(1/120);if(i%2===0){const z=human.position.z;if(!samples.length||z>samples.at(-1).z+.0001)samples.push({z,p:pose()})}if(human.position.z>END-.10&&human.speed<.15)break}
if(samples.at(-1).z<END-.4||steps<N)throw Error('Locomotion failed: '+JSON.stringify({z:human.position.z,steps,expected:END,warnings:human.warnings}));
const z0=samples[0].z,z1=samples.at(-1).z;
const clamp=(x)=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,x)=>a+(b-a)*x;
const blend=(a,b,u)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k].clone().lerp(b[k],u)]));
function walking(p,x){let z=mix(z0,z1,clamp(p)),lo=0,hi=samples.length-1;while(hi-lo>1){let mid=(lo+hi)>>1;if(samples[mid].z<z)lo=mid;else hi=mid}let a=samples[lo],b=samples[hi],q=blend(a.p,b.p,clamp((z-a.z)/Math.max(.0001,b.z-a.z)));for(const v of Object.values(q))v.x+=x;return q}
const groundY=z=>z<0?0:z>=N*STEP?TOP:(Math.floor(z/STEP)+1)*RISE;
function low(p,x,crawl=false,phase=0){const z=mix(z0,z1,clamp(p)),j=Math.max(0,Math.min(N-1,Math.floor(z/STEP))),cz=(j+.5)*STEP,y=groundY(cz),q={};const P=(a,b,c)=>V(x+a,y+b,cz+c);
q.hip=P(0,crawl?.39:.25,-.09);q.chest=P(0,crawl?.54:.67,crawl?.30:.02);q.head=P(0,crawl?.70:.85,crawl?.39:.11);
for(const [s,k] of [[-1,'l'],[1,'r']]){const w=Math.sin(phase+s*Math.PI/2)*.065;const az=cz-.11+w;const handz=cz+(crawl?.48+w:.25);q[k+'h']=q.hip.clone().add(V(s*.095,0,0));q[k+'k']=P(s*.12,crawl?.10:.22,.21+w);q[k+'a']=V(x+s*.13,groundY(az)+.06,az);q[k+'t']=q[k+'a'].clone().add(V(0,-.015,.12));q[k+'s']=q.chest.clone().add(V(s*.18,0,0));q[k+'e']=P(s*.23,crawl?.37:.42,.26);q[k+'w']=V(x+s*.19,groundY(handz)+.04,handz);}
return q}
const bodyParts=[['hip','chest',.095],['chest','head',.057],['lh','lk',.060],['lk','la',.047],['rh','rk',.060],['rk','ra',.047],['ls','le',.042],['le','lw',.034],['rs','re',.042],['re','rw',.034],['chest','ls',.062],['chest','rs',.062],['hip','lh',.063],['hip','rh',.063]];
function segment(o,a,b,r){const d=b.clone().sub(a);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(UP,d.clone().normalize());o.scale.set(1,Math.max(.01,d.length()),1);}
function sprite(text,color){const c=document.createElement('canvas');c.width=768;c.height=128;const g=c.getContext('2d');g.font='bold 58px Arial';g.textAlign='center';g.textBaseline='middle';g.lineWidth=10;g.strokeStyle='#171319';g.strokeText(text,384,66);g.fillStyle=color;g.fillText(text,384,66);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const s=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthTest:false}));s.scale.set(1.62,.27,1);s.renderOrder=50;scene.add(s);return s}
function actor(name,col){const parts=bodyParts.map(([a,b,r])=>({a,b,r,o:mesh(new T.CylinderGeometry(r,r,1,16,1),white)}));const joints={};for(const k of ['hip','chest','lh','lk','la','rh','rk','ra','ls','le','lw','rs','re','rw'])joints[k]=mesh(new T.SphereGeometry(k==='hip'?.102:k==='chest'?.105:k.endsWith('w')?.049:k.endsWith('k')?.06:.047,16,12),white);
const head=mesh(new T.SphereGeometry(.128,28,20),white),feet=['l','r'].map(()=>mesh(new T.SphereGeometry(1,18,12),white));const label=sprite(name,col);
return {set(q){for(const a of parts)segment(a.o,q[a.a],q[a.b],a.r);for(const [k,o] of Object.entries(joints))o.position.copy(q[k]);head.position.copy(q.head).add(V(0,.072,0));for(let i=0;i<2;i++){const k=i?'r':'l',a=q[k+'a'],b=q[k+'t'],o=feet[i];o.position.copy(a).lerp(b,.55);o.scale.set(.057,.048,.115);const dz=b.clone().sub(a);dz.y=0;if(dz.length()>.001)o.quaternion.setFromUnitVectors(V(0,0,1),dz.normalize())}label.position.copy(head.position).add(V(0,.27,0));return head.position.clone()},label}}
}
const chars=[actor('MOTIVATION','#ffc18a'),actor('EGO','#ff8381'),actor('DISCIPLINE','#f9e5a6')];
const winner=sprite('WON','#ffe48b');winner.visible=false;
await RAPIER.init();const world=new RAPIER.World({x:0,y:-9.81,z:0});world.timestep=1/120;
for(const [x,y,z,w,h,d] of collision){const b=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x,y,z));world.createCollider(RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2).setFriction(.35),b)}
const fallStart=low(.965,0,true,0);
const ragParts=[],ragMap={};
function ragPart(a,b,r,mass){const A=fallStart[a],B=fallStart[b],p=A.clone().lerp(B,.5),d=B.clone().sub(A),q=new T.Quaternion().setFromUnitVectors(UP,d.clone().normalize());const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(q).setLinvel(0,0,-2.2).setLinearDamping(.10).setAngularDamping(.3));world.createCollider(RAPIER.ColliderDesc.capsule(Math.max(.015,d.length()/2-r),r).setMass(mass).setFriction(.27),body);const o={a,b,body,ends:[A.clone().sub(p).applyQuaternion(q.clone().invert()),B.clone().sub(p).applyQuaternion(q.clone().invert())],p,q};ragParts.push(o);return o}
const torso=ragPart('hip','chest',.10,10),neck=ragPart('chest','head',.09,4);
function join(a,b,k){const at=fallStart[k],local=o=>at.clone().sub(o.p).applyQuaternion(o.q.clone().invert());const j=world.createImpulseJoint(RAPIER.JointData.spherical(local(a),local(b)),a.body,b.body,true);j.setContactsEnabled(false)}
join(torso,neck,'chest');
for(const k of ['l','r']){const thigh=ragPart(k+'h',k+'k',.06,4),shin=ragPart(k+'k',k+'a',.045,2.5),arm=ragPart(k+'s',k+'e',.04,1.8),fore=ragPart(k+'e',k+'w',.035,1);join(torso,thigh,k+'h');join(thigh,shin,k+'k');join(torso,arm,k+'s');join(arm,fore,k+'e')}
torso.body.applyImpulse({x:0,y:0,z:-14},true);
function ragPose(){const q={},counts={};for(const o of ragParts){let p=o.body.translation(),r=o.body.rotation(),rot=new T.Quaternion(r.x,r.y,r.z,r.w);for(let i=0;i<2;i++){let k=i?o.b:o.a,v=o.ends[i].clone().applyQuaternion(rot).add(V(p.x,p.y,p.z));if(!q[k]){q[k]=v;counts[k]=1}else{q[k].add(v);counts[k]++}}}for(const k in q)q[k].divideScalar(counts[k]);for(const k of ['l','r']){const d=q[k+'a'].clone().sub(q[k+'k']).normalize();q[k+'t']=q[k+'a'].clone().addScaledVector(d,.10)}return q}
const rag=[];for(let i=0;i<1200;i++){if(i%2===0)rag.push(ragPose());world.step()}
const fallEnd=rag.at(-1).hip;
const bills=[];for(let i=0;i<36;i++){const c=document.createElement('canvas');c.width=128;c.height=64;const g=c.getContext('2d');g.fillStyle='#a9d3a0';g.fillRect(0,0,128,64);g.strokeStyle='#356c45';g.lineWidth=5;g.strokeRect(5,5,118,54);g.fillStyle='#356c45';g.font='bold 40px Arial';g.textAlign='center';g.fillText('$',64,46);const map=new T.CanvasTexture(c);const a=mesh(new T.PlaneGeometry(.20,.10),new T.MeshBasicMaterial({map,side:T.DoubleSide}));a.visible=false;bills.push(a)}
function timeline(t,points){for(let j=1;j<points.length;j++)if(t<=points[j][0])return mix(points[j-1][1],points[j][1],clamp((t-points[j-1][0])/(points[j][0]-points[j-1][0])));return points.at(-1)[1]}
const MK=[[0,.025],[2.4,.22],[3.45,.16],[4.5,.16],[8.4,.52],[9.7,.46],[10.7,.46],[14.4,.79],[15.6,.71],[21,.71],[27,1],[30,1]],EK=[[0,.13],[5.7,.55],[7.1,.55],[7.6,.59],[8.1,.55],[8.8,.55],[9.3,.59],[9.8,.55],[10.5,.55],[15.7,.965],[16,.965]];
function mp(t){let p=timeline(t,MK),q=walking(p,lanes[0]);let u=0;for(const [a,b,c,d] of [[2.4,3.45,3.7,4.5],[8.4,9.7,9.95,10.7],[14.4,15.6,21,21.9]])if(t>=a&&t<=d)u=t<b?ease((t-a)/(b-a)):t<c?1:1-ease((t-c)/(d-c));if(u>0)q=blend(q,low(p,lanes[0]),u);return q}
function ep(t){if(t>=16){const f=Math.min(rag.length-1,Math.round((t-16)*60));return blend(fallStart,rag[f],ease((t-16)/.2))}let p=timeline(t,EK),q=walking(p,0);if(t>=5.7&&t<10.5)q=blend(q,low(p,0),ease((t-5.7)/.65)*.75);if(t>=10.5)q=blend(q,low(p,0,true,t*8),ease((t-10.5)/.8));if(t>=15.7)q=blend(q,fallStart,ease((t-15.7)/.3));return q}
function finalPose(q,x,dir,t,otherX){const old=q.hip.clone(),z=N*STEP+.83;const angle=dir*Math.PI/2*ease((t-27)/.9),c=Math.cos(angle),s=Math.sin(angle);for(const v of Object.values(q)){v.sub(old);let a=v.x,b=v.z;v.x=a*c+b*s+x;v.z=-a*s+b*c+z;v.y+=old.y}const close=ease((t-28.4)/.6);const hand=V(mix(x,otherX,.5),TOP+1.08,z+.02);const hug=V(otherX,TOP+1.31,z-.14);const right=q.rw.clone().lerp(hand,ease((t-27.5)/.55)).lerp(hug,close);q.rw=right;q.re=q.rs.clone().lerp(right,.48).add(V(0,-.08,.04));q.lw.lerp(V(otherX,TOP+1.18,z+.16),close);q.le=q.ls.clone().lerp(q.lw,.48).add(V(0,-.05,.08));return q}
window.meta={walkSteps:steps,walkEndZ:z1,egoFallStartY:fallStart.hip.y,egoFallEndY:fallEnd.y,egoFallEndZ:fallEnd.z,warnings:human.warnings.map(String),nativeFps:FPS};
window.renderFrame=(frame)=>{const t=frame/FPS;let d=walking(clamp(t/21),lanes[2]),a=mp(t),e=ep(t);
if(t>=21&&t<27){let v=ease((t-21)/.8)*(1-ease((t-25)/1));d.rw.lerp(d.rs.clone().add(V(.16,.34,.02)),v);d.re.lerp(d.rs.clone().add(V(.18,.12,.02)),v);d.lw.lerp(d.ls.clone().add(V(-.16,.34,.02)),v);d.le.lerp(d.ls.clone().add(V(-.18,.12,.02)),v)}
if(t>=27){let u=ease((t-27)/1.2),x1=mix(lanes[0],-.50,u),x2=mix(lanes[2],.50,u);a=finalPose(a,x1,1,t,x2);d=finalPose(d,x2,-1,t,x1)}
const heads=[chars[0].set(a),chars[1].set(e),chars[2].set(d)];winner.visible=t>=21&&t<27;winner.position.copy(heads[2]).add(V(0,.58,0));
for(let i=0;i<bills.length;i++){let age=t-21-i*.055;const b=bills[i];b.visible=age>=0&&t<29;if(b.visible){b.position.set(-1.8+(i*79%360)/100+Math.sin(age*2+i)*.12,TOP+2.7-(age*(.48+i%5*.07)%2.8),N*STEP+.15+(i*71%190)/100);b.rotation.set(age*1.4+i,age*.9+i*.6,age*1.6+i*.2)}}
let focus=V(0,0,0);for(const h of heads)focus.add(h);focus.divideScalar(3);const topFocus=V(0,TOP+1.0,N*STEP+.8),w=ease((t-21)/4);focus.lerp(topFocus,w);
const distance=Math.max(...heads.map(h=>h.distanceTo(focus)));let height=mix(9.3+Math.min(1.6,distance*.26),5.3,w);if(t>=27)height=mix(height,4.4,ease((t-27)/2));camera.left=-height*W/H/2;camera.right=-camera.left;camera.top=height/2;camera.bottom=-height/2;camera.updateProjectionMatrix();camera.position.copy(focus).add(V(5.5,4.4,-8.6));camera.lookAt(focus.x,focus.y-.40,focus.z);renderer.render(scene,camera);return renderer.domElement.toDataURL('image/jpeg',.91).split(',')[1]};
window.ready=true;
