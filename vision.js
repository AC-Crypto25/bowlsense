import {gray,detectMotion,traceCandidates,poseMetrics} from './vision-math.js';
let modelPromise;
async function model(){if(!modelPromise)modelPromise=(async()=>{const {FilesetResolver,PoseLandmarker}=await import('./vendor/vision_bundle.mjs');const files=await FilesetResolver.forVisionTasks(new URL('./vendor/wasm',location.href).href);return PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:new URL('./models/pose_landmarker_lite.task',location.href).href,delegate:'CPU'},runningMode:'IMAGE',numPoses:2,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5});})();return modelPromise;}
export async function runScan(reader,{start,end,release,arm,view,signal,onProgress}){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});const frames=[],poses=[];let prev=null,cur=null,shake=0,pose=null,poseError=null,idx=0;try{pose=await model();}catch(e){poseError='Pose model unavailable: '+e.message;}
 for await(const sample of reader.sink.samples(reader.first+start,reader.first+end)){
  if(signal.aborted){sample.close();throw Error('Analysis cancelled.');}
  try{const t=sample.timestamp-reader.first;const w=Math.min(640,sample.displayWidth),h=Math.round(w*sample.displayHeight/sample.displayWidth);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}sample.draw(ctx,0,0,w,h);
   const g=gray(ctx.getImageData(0,0,w,h).data);if(prev&&cur){const d=detectMotion(prev.g,cur.g,g,w,h);if(d.shake)shake++;frames.push({t:cur.t,points:d.points});}prev=cur;cur={t,g};idx++;
   // Pose estimates at ~15 frames per second; no identity guess when more than one pose is visible.
   if(pose&&(!poses.length||t-poses.at(-1).t>=.06)){try{const r=pose.detect(canvas),p=r.landmarks.length===1?r.landmarks[0]:null;poses.push({t,p,aspect:w/h,ambiguous:r.landmarks.length>1});}catch(e){poseError='Pose inference unavailable: '+e.message;pose=null;}}
   if(idx%5===0){onProgress(Math.min(.98,(t-start)/(end-start)));await new Promise(r=>setTimeout(r,0));}
  }finally{sample.close();}
  if(idx>=900)break;
 }
 const track=traceCandidates(frames);const near=(t)=>poses.filter(x=>x.p).sort((a,b)=>Math.abs(a.t-t)-Math.abs(b.t-t))[0];let releaseTime=track.path[0]?.t??null,arrivalTime=track.path.at(-1)?.t??null;
 // Wrist/ball separation as a conservative proposal; no final claim without confirmation.
 const hand=arm==='left'?15:16;
 if(track.path.length){const match=track.path.find((point,i)=>{if(i===0)return false;const p=near(point.t),before=track.path[i-1],p0=near(before.t);if(!p||!p0||Math.abs(p.t-point.t)>.09||Math.abs(p0.t-before.t)>.09)return false;const a=p.p[hand],b=p0.p[hand];return a?.visibility>=.5&&b?.visibility>=.5&&Math.hypot(before.x-b.x,before.y-b.y)<.055&&Math.hypot(point.x-a.x,point.y-a.y)>.025;});if(match)releaseTime=match.t;}
 const p=near(Number.isFinite(release)?release:releaseTime??start);
 const metrics=p&&Math.abs(p.t-(Number.isFinite(release)?release:releaseTime??start))<.10?poseMetrics(p.p,{arm,view,aspect:p.aspect}):{};
 // Largest vertical direction reversal, only an inspectable candidate.
 let bounce=null,best=0;for(let i=2;i<track.path.length-2;i++){const a=track.path[i-2],b=track.path[i],c=track.path[i+2],down=b.y-a.y,up=b.y-c.y;if(down>.006&&up>.006&&down+up>best){bounce=b;best=down+up;}}
 return {track,poses,metrics,poseError,releaseTime,arrivalTime,bounce,shake:shake>Math.max(2,frames.length*.1),count:idx};
}
