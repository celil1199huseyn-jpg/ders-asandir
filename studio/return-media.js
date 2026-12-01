import {assertProductionMedia} from '../pipeline/lib/production-format.js';
export function selectReturnProject(projects,{projectId,replyTo}={}){
 const allowed=projects.filter(p=>p.channel==='finance'&&['pending','rejected'].includes(p.status));
 const exact=allowed.filter(p=>projectId?p.id===projectId:replyTo&&p.messageId===replyTo);
 if(exact.length===1)return {project:exact[0]};
 if(projectId||replyTo)return {choices:allowed.map(({id,title})=>({id,title}))};
 return allowed.length===1?{project:allowed[0]}:{choices:allowed.map(({id,title})=>({id,title}))};
}
export function acceptReturnedMedia(project,file,media){
 // Finance with owner-supplied music has the narrated-short audio contract.
 assertProductionMedia(media,'short');
 if(project.channel!=='finance'||!['pending','rejected'].includes(project.status))throw new Error('Project cannot accept a replacement');
 return {...project,video:file,originalVideo:project.originalVideo||project.video,status:'pending',ownerMusic:true,mediaVerified:true};
}
export function scheduledYoutubeStatus(iso,{now=new Date(),madeForKids=false}={}){
 const at=new Date(iso);if(!Number.isFinite(at.getTime())||at<=now)throw new Error('Publishing time must be in the future');
 return {privacyStatus:'private',publishAt:at.toISOString(),selfDeclaredMadeForKids:madeForKids};
}
