export const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function gray(data){const a=new Uint8Array(data.length/4);for(let i=0;i<a.length;i++)a[i]=(data[4*i]*77+data[4*i+1]*150+data[4*i+2]*29)>>8;return a;}
export function detectMotion(prev,cur,next,w,h){
 const mask=new Uint8Array(w*h);let moving=0;
 // Three-frame intersection suppresses static background and old positions.
 for(let i=0;i<mask.length;i++)if(Math.abs(cur[i]-prev[i])>22&&Math.abs(cur[i]-next[i])>22){mask[i]=1;moving++;}
 if(moving>mask.length*.12)return {points:[],shake:true};
 const points=[],stack=[];for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(!mask[i])continue;let sx=0,sy=0,n=0,minX=x,maxX=x,minY=y,maxY=y;mask[i]=0;stack.push(i);while(stack.length){const j=stack.pop(),xx=j%w,yy=(j/w)|0;n++;sx+=xx;sy+=yy;minX=Math.min(minX,xx);maxX=Math.max(maxX,xx);minY=Math.min(minY,yy);maxY=Math.max(maxY,yy);for(const k of [j-1,j+1,j-w,j+w])if(k>=0&&k<mask.length&&mask[k]){mask[k]=0;stack.push(k);}}const dx=maxX-minX+1,dy=maxY-minY+1;if(n>=2&&n<Math.max(30,w*h*.00045)&&Math.max(dx,dy)<w*.09&&n/(dx*dy)>.14)points.push({x:sx/n/w,y:sy/n/h,score:Math.min(1,n/8),area:n});}
 return {points:points.sort((a,b)=>b.score-a.score).slice(0,40),shake:false};
}
export function traceCandidates(frames,{start=null,end=null}={}){
 // Beam search with a constant-velocity prediction, allowing up to four missing samples.
 let beam=[],best=null;
 for(let i=0;i<frames.length;i++){const f=frames[i],next=[];for(const c of f.points){let top=null;for(const p of beam){const gap=i-p.i;if(gap>5)continue;const a=p.path.at(-1),b=p.path.at(-2),dt=f.t-a.t;if(dt<=0)continue;const vx=b?(a.x-b.x)/(a.t-b.t):0,vy=b?(a.y-b.y)/(a.t-b.t):0;const dx=c.x-a.x,dy=c.y-a.y,dist=Math.hypot(dx,dy);if(dist<.001||dist>.12*gap)continue;const err=b?Math.hypot(dx-vx*dt,dy-vy*dt):dist*.2;if(err>.045*gap)continue;const score=p.score+1+c.score*.15-err*9-(gap-1)*.45;if(!top||score>top.score)top={i,path:[...p.path,{...c,t:f.t}],score};}const seedPenalty=start?Math.hypot(c.x-start.x,c.y-start.y)*5:0;next.push(top||{i,path:[{...c,t:f.t}],score:1-seedPenalty});}
 beam=[...next,...beam.filter(p=>i-p.i<5)].sort((a,b)=>b.score-a.score).slice(0,80);for(const p of beam){const first=p.path[0],last=p.path.at(-1),span=Math.hypot(last.x-first.x,last.y-first.y);if(p.path.length<5||span<.035)continue;const score=p.score+(end?-.0-Math.hypot(last.x-end.x,last.y-end.y)*5:0);if(!best||score>best.score)best={...p,score};}}
 if(!best)return {path:[],coverage:0,confidence:'low'};
 const path=best.path;const span=frames.filter(f=>f.t>=path[0].t&&f.t<=path.at(-1).t).length;const coverage=path.length/Math.max(1,span);
 return {path,coverage,confidence:coverage>=.60&&path.length>=10?'medium':'low'};
}
export function solve(a,b){const m=a.map((r,i)=>[...r,b[i]]),n=b.length;for(let c=0;c<n;c++){let p=c;for(let i=c+1;i<n;i++)if(Math.abs(m[i][c])>Math.abs(m[p][c]))p=i;[m[c],m[p]]=[m[p],m[c]];if(Math.abs(m[c][c])<1e-9)throw Error('Marks are too close or nearly collinear.');const d=m[c][c];m[c]=m[c].map(x=>x/d);for(let i=0;i<n;i++)if(i!==c){const k=m[i][c];m[i]=m[i].map((x,j)=>x-k*m[c][j]);}}return m.map(r=>r[n]);}
function least(A,b){const n=A[0].length;return solve(Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>A.reduce((s,r)=>s+r[i]*r[j],0))),Array.from({length:n},(_,i)=>A.reduce((s,r,k)=>s+r[i]*b[k],0)));}
export function sideCalibration(points,L){if(points.length!==4)throw Error('Mark all four pitch points.');const u=points.map(p=>p.x),d=u[3]-u[0];if(Math.abs(d)<.08||u.some((v,i)=>i&&Math.sign(v-u[i-1])!==Math.sign(d)))throw Error('Pitch marks must be separated and in order.');const s=[0,1.22,L-1.22,L],A=u.map((x,i)=>[x,1,-s[i]*x]);const [a,b,c]=least(A,s);const map=p=>({s:(a*p.x+b)/(c*p.x+1)});const error=Math.sqrt(points.reduce((q,p,i)=>q+(map(p).s-s[i])**2,0)/4);if(!Number.isFinite(error)||error>.3||[u[0],u[3]].some(x=>Math.abs(c*x+1)<.03)||(c*u[0]+1)*(c*u[3]+1)<0)throw Error('Calibration mismatch. Re-mark the pitch.');return {map,error};}
export function groundCalibration(points,L,width=3.05){if(points.length!==4||L<=2.44||width<=0)throw Error('Mark the four popping-crease corners.');const area=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);const order=[0,1,3,2],cross=order.map((n,i)=>area(points[n],points[order[(i+1)%4]],points[order[(i+2)%4]]));if(cross.some(x=>Math.abs(x)<.0002||Math.sign(x)!==Math.sign(cross[0])))throw Error('Marks must form a non-crossing pitch quadrilateral.');const target=[[-width/2,1.22],[width/2,1.22],[-width/2,L-1.22],[width/2,L-1.22]],A=[],b=[];points.forEach(({x,y},i)=>{let [w,s]=target[i];A.push([x,y,1,0,0,0,-w*x,-w*y],[0,0,0,x,y,1,-s*x,-s*y]);b.push(w,s);});const h=solve(A,b),map=({x,y})=>{const z=h[6]*x+h[7]*y+1;return {w:(h[0]*x+h[1]*y+h[2])/z,s:(h[3]*x+h[4]*y+h[5])/z};};return {map,error:0};}
export function roughTurn(release,bounce,arrival){if(!release||!bounce||!arrival||bounce.s-release.s<.25||arrival.s-bounce.s<.25)return null;const expected=bounce.w+(bounce.w-release.w)*(arrival.s-bounce.s)/(bounce.s-release.s);return Math.round((arrival.w-expected)*100/5)*5;}
export function angle(a,b,c){if(!a||!b||!c)return null;const x=a.x-b.x,y=a.y-b.y,u=c.x-b.x,v=c.y-b.y,den=Math.hypot(x,y)*Math.hypot(u,v);return den<1e-6?null:Math.round(Math.acos(clamp((x*u+y*v)/den,-1,1))*180/Math.PI/5)*5;}
export function poseMetrics(p,{arm='right',view='side',aspect=1}={}){if(!p)return {};const pt=i=>p[i]&&(p[i].visibility??0)>=.5?{x:p[i].x*aspect,y:p[i].y}:null;const midpoint=(a,b)=>a&&b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:null;const sh=midpoint(pt(11),pt(12)),hip=midpoint(pt(23),pt(24)),nose=pt(0),front=arm==='right'?23:24,other=arm==='right'?15:16,wrist=pt(arm==='right'?16:15);
 return {frontKnee:view==='side'?angle(pt(front),pt(front+2),pt(front+4)):null,trunkLean:sh&&hip?Math.round(Math.atan2(Math.abs(sh.x-hip.x),Math.abs(sh.y-hip.y))*180/Math.PI/5)*5:null,headOffset:view==='behind'&&nose&&hip&&pt(11)&&pt(12)?Math.round(Math.abs(nose.x-hip.x)/Math.max(.001,Math.abs(pt(11).x-pt(12).x))*100)/100:null,nonBowlingArm:pt(other)&&sh?pt(other).y<sh.y?'Above shoulders':'Below shoulders':null,releaseVisible:!!wrist};
}

// Select a trajectory anchored to an observed elevated bowling wrist and a distinct
// visible receiving person (or a calibrated side-on crease). No "last seen = arrival" shortcut.
export function findDelivery(frames,poses,{arm='right',view='side',slowFactor=1,creaseX=null}={}){
 const hand=arm==='left'?15:16,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const visible=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.5;
 const box=p=>{const v=p.filter(visible);if(v.length<8)return null;const x=v.map(q=>q.x),y=v.map(q=>q.y);const l=Math.min(...x),r=Math.max(...x),top=Math.min(...y),bottom=Math.max(...y);return{l,r,top,bottom,x:(l+r)/2,y:(top+bottom)/2,h:bottom-top};};
 const times=poses.filter(p=>p.people?.length||p.p).sort((a,b)=>a.t-b.t);
 let j=0,beam=[],best=null,alternatives=[];
 for(let i=0;i<frames.length;i++){
  const f=frames[i];while(j+1<times.length&&Math.abs(times[j+1].t-f.t)<Math.abs(times[j].t-f.t))j++;
  const pp=times[j],people=pp&&Math.abs(pp.t-f.t)<=.14*slowFactor?(pp.people||[pp.p]):[];
  const candidates=f.points||[],next=[];
  for(const c of candidates){
   // Maintain only the strongest predecessor for each candidate and release seed.
   let top=null;
   for(const path of beam){
    const gap=i-path.i,last=path.path.at(-1),prev=path.path.at(-2),elapsed=(f.t-path.path[0].t)/slowFactor;
    if(gap<1||gap>6||elapsed>1.85||f.t<=last.t)continue;
    const dt=f.t-last.t,d=dist(c,last);if(d>.15*gap||d<.0004)continue;
    const offset={x:c.x-last.x,y:c.y-last.y};
    let err=0;if(prev){const ratio=dt/(last.t-prev.t);err=Math.hypot(offset.x-(last.x-prev.x)*ratio,offset.y-(last.y-prev.y)*ratio);if(err>.055*gap)continue;}
    const displacement=(c.x-last.x)*path.dirX+(c.y-last.y)*path.dirY;
    if(displacement<-.035*gap)continue;
    const score=path.score+1-Math.min(.85,err*10)-(gap-1)*.25;
    if(!top||score>top.score)top={...path,i,score,path:[...path.path,{...c,t:f.t}]};
   }
   if(top)next.push(top);
   // Only begin at a high, visible throwing wrist near a candidate; other motion is ignored.
   for(const person of people){
    const wrist=person?.[hand],shoulder=person?.[arm==='left'?11:12],b=box(person);
    if(!b||b.h<.045||!visible(wrist)||!visible(shoulder)||wrist.y>shoulder.y+.025||dist(c,wrist)>Math.max(.012,Math.min(.065,b.h*.24)))continue;
    let targets=people.filter(p=>p!==person).map(box).filter(Boolean).filter(q=>dist(q,b)>.10&&q.h<Math.max(b.h*1.8,.12));
    if(view==='side'&&Number.isFinite(creaseX))targets.push({x:creaseX,y:c.y,l:creaseX,r:creaseX,top:0,bottom:1,h:0,crease:true});
    for(const target of targets){
      const vx=target.x-c.x,vy=view==='side'?0:target.y-c.y,n=Math.hypot(vx,vy);
      if(n<.075)continue;
      next.push({i,startIndex:i,score:1,path:[{...c,t:f.t}],releasePose:person,target,dirX:vx/n,dirY:vy/n,initialDistance:n});
    }
   }
  }
  beam=[...next,...beam.filter(p=>i-p.i<6&&(f.t-p.path[0].t)/slowFactor<1.85)].sort((a,b)=>b.score-a.score).slice(0,100);
  for(const p of next){
   const first=p.path[0],last=p.path.at(-1),elapsed=(last.t-first.t)/slowFactor,n=p.path.length;
   if(n<6||elapsed<.25||elapsed>1.85)continue;
   const target=p.target,span=dist(first,last);
   // Require separation from the wrist and proximity to the known receiver. For a
   // crease use a crossing; for a person use the visible receiving zone.
   if(span<Math.max(.06,p.initialDistance*.55))continue;
   const previous=p.path.at(-2);
   const hit=target.crease?((previous.x-target.x)*(last.x-target.x)<=0):last.x>=target.l-Math.max(.015,target.h*.20)&&last.x<=target.r+Math.max(.015,target.h*.20)&&last.y>=target.top-.04&&last.y<=target.bottom+.035;
   if(!hit)continue;
   // The previous point must still be approaching the receiving zone.
   if(!target.crease&&(previous.x>=target.l-.015&&previous.x<=target.r+.015&&previous.y>=target.top-.04&&previous.y<=target.bottom+.035))continue;
   const firstIndex=p.startIndex,lastIndex=i;
   const actualCoverage=n/Math.max(1,lastIndex-firstIndex+1);if(actualCoverage<.50)continue;
   const score=actualCoverage*3+Math.min(2,n/10)+Math.min(1,span/.15);
   const result={path:p.path,coverage:actualCoverage,confidence:'medium',releaseTime:first.t,arrivalTime:last.t,releasePoint:first,arrivalPoint:last,releasePose:p.releasePose,arrivalEvidence:target.crease?'calibrated crease crossing':'visible batter zone',score};
   if(!best||score>best.score){if(best)alternatives.push(best);best=result;}else alternatives.push(result);
   // Keep memory bounded on cluttered footage.
   if(alternatives.length>20)alternatives.sort((a,b)=>b.score-a.score).splice(20);
  }
 }
 if(!best)return null;
 const distinct=alternatives.some(p=>Math.abs(p.releaseTime-best.releaseTime)>.45*slowFactor&&p.score>=best.score-.4);
 return distinct?{...best,confidence:'low',ambiguous:true}:best;
}
