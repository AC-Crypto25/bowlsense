import {gray,detectMotion,traceCandidates,findDelivery,poseMetrics} from './vision-math.js';
let modelPromise;
async function model(){if(!modelPromise)modelPromise=(async()=>{const {FilesetResolver,PoseLandmarker}=await import('./vendor/vision_bundle.mjs');const files=await FilesetResolver.forVisionTasks(new URL('./vendor/wasm',location.href).href);return PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:new URL('./models/pose_landmarker_lite.task',location.href).href,delegate:'CPU'},runningMode:'IMAGE',numPoses:3,minPoseDetectionConfidence:.4,minPosePresenceConfidence:.4});})();return modelPromise;}
export async function runScan(reader,{start,end,release,arm,view,slowFactor=1,creaseX=null,signal,onProgress}){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});const frames=[],poses=[],timeline=[];let prev=null,cur=null,shake=0,pose=null,poseError=null,idx=0;try{pose=await model();}catch(e){poseError='Pose model unavailable: '+e.message;}
 for await(const sample of reader.sink.samples(reader.first+start,reader.first+end)){
  if(signal.aborted){sample.close();throw Error('Analysis cancelled.');}
  try{const t=sample.timestamp-reader.first;const w=Math.min(640,sample.displayWidth),h=Math.round(w*sample.displayHeight/sample.displayWidth);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}sample.draw(ctx,0,0,w,h);
   const frame=++idx;timeline.push({frame,t,duration:sample.duration});const g=gray(ctx.getImageData(0,0,w,h).data);if(prev&&cur){const d=detectMotion(prev.g,cur.g,g,w,h);if(d.shake)shake++;frames.push({t:cur.t,frame:cur.frame,points:d.points.map(p=>({...p,frame:cur.frame}))});}prev=cur;cur={t,g,frame};
   if(pose&&(!poses.length||t-poses.at(-1).t>=.08*slowFactor)){try{const r=pose.detect(canvas),people=r.landmarks,p=people.length===1?people[0]:null;poses.push({t,p,people,aspect:w/h,ambiguous:people.length>1});}catch(e){poseError='Pose inference unavailable: '+e.message;pose=null;}}
   if(idx%10===0){onProgress(Math.min(.85,.85*(t-start)/(end-start)));await new Promise(r=>setTimeout(r,0));}
  }finally{sample.close();}
 }
 // Run anchored tracking over overlapping short windows to avoid linking unrelated
 // movement across a long run-up. Keep the best distinct delivery and flag ambiguity.
 const window=2.5*slowFactor,stride=1.25*slowFactor,found=[];let fallback=null;
 for(let a=start;a<end;a+=stride){
   if(signal.aborted)throw Error('Analysis cancelled.');
   const b=Math.min(end,a+window),local=frames.filter(f=>f.t>=a&&f.t<=b),pp=poses.filter(p=>p.t>=a-.2*slowFactor&&p.t<=b+.2*slowFactor);
   const d=findDelivery(local,pp,{arm,view,slowFactor,creaseX});
   if(d)found.push(d);
   if(!d){const t=traceCandidates(local);if(!fallback||t.path.length>fallback.path.length)fallback=t;}
   onProgress(.85+.14*Math.min(1,(a-start+stride)/(end-start)));await new Promise(r=>setTimeout(r,0));
 }
 found.sort((a,b)=>b.score-a.score);const best=found[0]||null;
 const ambiguous=best&&(best.ambiguous||found.some(x=>Math.abs(x.releaseTime-best.releaseTime)>.45*slowFactor&&x.score>=best.score-.4));
 const cameraShake=shake>Math.max(2,frames.length*.1);
 const auto=best&&!ambiguous&&!cameraShake?best:null,track=best||fallback||{path:[],coverage:0,confidence:'low'};
 const releaseTime=track.releaseTime??track.path[0]?.t??null,arrivalTime=track.arrivalTime??track.path.at(-1)?.t??null;
 // Select only the detected bowling person's pose for the release overlay.
 if(best?.releasePose){const near=poses.reduce((p,q)=>!p||Math.abs(q.t-releaseTime)<Math.abs(p.t-releaseTime)?q:p,null);if(near)near.p=best.releasePose;}
 const p=poses.filter(x=>x.p).sort((a,b)=>Math.abs(a.t-(releaseTime??start))-Math.abs(b.t-(releaseTime??start)))[0];
 const metrics=p&&Math.abs(p.t-(releaseTime??start))<.15*slowFactor?poseMetrics(p.p,{arm,view,aspect:p.aspect}):{};
 let bounce=null,score=0;for(let i=2;i<track.path.length-2;i++){const a=track.path[i-2],b=track.path[i],c=track.path[i+2],down=b.y-a.y,up=b.y-c.y;if(down>.006&&up>.006&&down+up>score){bounce=b;score=down+up;}}
 return {track,poses,metrics,poseError,releaseTime,arrivalTime,auto,ambiguous:!!ambiguous,bounce,shake:cameraShake,count:idx,timeline};
}
