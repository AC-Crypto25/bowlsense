export function calcSpeed({start,end,fps,slow=false,captureFps=fps,pitchLength=20.12,distance=null}){
  if (![start,end,fps,captureFps,pitchLength].every(Number.isFinite)||fps<=0||captureFps<=0||pitchLength<=1.62||start<0||end<=start) throw Error('Check the timing, frame rate and pitch length.');
  const n=(end-start)*fps;
  if(n<3-1e-8)throw Error('Select endpoints at least three playback frames apart.');
  const effectiveFps=slow?captureFps:fps;
  const elapsed=slow?(end-start)*fps/captureFps:end-start;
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
