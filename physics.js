export function calcSpeed({start,end,fps,slow=false,captureFps=fps,pitchLength=20.12,distance=null,decodedFrameCount=null}){
  if (![start,end,fps,captureFps,pitchLength].every(Number.isFinite)||fps<=0||captureFps<=0||pitchLength<=1.62||start<0||end<=start) throw Error('Check the timing, frame rate and pitch length.');
  const n=Number.isInteger(decodedFrameCount)&&decodedFrameCount>=0?decodedFrameCount:(end-start)*fps;
  if(n<3-1e-8)throw Error('Select endpoints at least three playback frames apart.');
  const effectiveFps=slow?captureFps:fps;
  const elapsed=slow?n/captureFps:end-start;
  const d=distance===null?pitchLength-1.62:distance;
  const e=distance===null?0.5:0.25;
  if(!Number.isFinite(d)||d<=e||d>pitchLength+2)throw Error('Check the measured flight distance.');
  const frameTime=1/effectiveFps;
  const ms=d/elapsed,kmh=ms*3.6;
  return {n,elapsed,d,ms,kmh,mph:ms*2.236936,low:(d-e)/(elapsed+frameTime)*3.6,high:(d+e)/(elapsed-frameTime)*3.6,e,frameTime,warning:kmh<30||kmh>165};
}
export function lengthZone(length,style,pitchLength=20.12){
 if(!Number.isFinite(length)||length<0||length>pitchLength||pitchLength<=0)throw Error('Enter a ground-measured bounce distance on the pitch.');
 const x=length*20.12/pitchLength;
 if(x<2)return 'Yorker';
 if(x<(style==='spin'?3:6))return 'Full';
 if(x<=(style==='spin'?5:8))return 'Good length';
 return 'Short';
}

// Estimate along-pitch speed from tracked positions in the first few decoded
// frame intervals after release; never infer release speed from whole-flight time alone.
export function estimateReleaseSpeed({points,release,arrival,slowFactor=1,captureFps=null,mapX,positionErrorM=.05,bounce=null}){
 if(!Array.isArray(points)||!Number.isFinite(release)||!Number.isFinite(arrival)||arrival<=release||!Number.isFinite(slowFactor)||slowFactor<=0||typeof mapX!=='function')return null;
 const ordered=points.filter(p=>Number.isFinite(p.t)&&Number.isFinite(p.x)&&p.t>=release-.00001&&p.t<=Math.min(arrival,release+.12*slowFactor,bounce??Infinity)).sort((a,b)=>a.t-b.t).slice(0,8);
 if(ordered.length<4||Math.abs(ordered[0].t-release)>.00005)return null;
 const decoded=Number.isFinite(captureFps)&&captureFps>0&&ordered.every(p=>Number.isInteger(p.frame));
 const time=p=>decoded?(p.frame-ordered[0].frame)/captureFps:(p.t-ordered[0].t)/slowFactor;
 const a=ordered.map(p=>({t:time(p),s:mapX(p.x)}));if(a.some(p=>!Number.isFinite(p.s)))return null;
 const span=a.at(-1).t-a[0].t;if(span<.012||span>.13)return null;
 if(ordered.every(p=>Number.isInteger(p.frame))&&ordered.some((p,i)=>i&&p.frame-ordered[i-1].frame!==1))return null;
 const delta=a.at(-1).s-a[0].s,dir=Math.sign(delta);
 if(Math.abs(delta)<.25||a.some((p,i)=>i&&dir*(p.s-a[i-1].s)<-.03))return null;
 const slopes=[];for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){const dt=a[j].t-a[i].t;if(dt>0)slopes.push(dir*(a[j].s-a[i].s)/dt);}
 slopes.sort((a,b)=>a-b);const ms=slopes[Math.floor(slopes.length/2)];
 if(ms<5||ms>60)return null;
 // Spread of slopes and position uncertainty; this is not a validated statistical CI.
 const mid=a.map(p=>p.s-dir*ms*p.t).sort((x,y)=>x-y)[Math.floor(a.length/2)];
 const residual=Math.max(...a.map(p=>Math.abs(p.s-(mid+dir*ms*p.t))));
 if(residual>Math.max(.15,Math.abs(delta)*.18))return null;
 const error=(Math.max(0,positionErrorM)+residual)*2/span;
 return{kmh:ms*3.6,mph:ms*2.236936,lowKmh:Math.max(0,(ms-error)*3.6),highKmh:(ms+error)*3.6,spanS:span,frameCount:ordered.length,distanceM:Math.abs(delta),method:'early along-pitch slope',firstFrame:ordered[0].frame??null,lastFrame:ordered.at(-1).frame??null};
}
