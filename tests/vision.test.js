import {test} from 'node:test';import assert from 'node:assert/strict';
import {detectMotion,traceCandidates,sideCalibration,groundCalibration,roughTurn,angle,poseMetrics} from '../vision-math.js';
const near=(a,b,t=1e-3)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
test('moving blob and motion rejection',()=>{const w=100,h=50,a=new Uint8Array(w*h),b=a.slice(),c=a.slice();for(let x=0;x<3;x++)for(let y=0;y<3;y++)b[(20+y)*w+40+x]=240;const d=detectMotion(a,b,c,w,h);assert.equal(d.points.length,1);near(d.points[0].x,.41);assert.equal(detectMotion(a,new Uint8Array(w*h).fill(255),c,w,h).shake,true);});
test('synthetic constant-velocity path, with spurious static candidate',()=>{const frames=Array.from({length:25},(_,i)=>({t:i/60,points:[{x:.1+i*.02,y:.3+i*.005,score:1},{x:.8,y:.8,score:.8}]}));const t=traceCandidates(frames);assert.ok(t.path.length>=22);near(t.path[0].x,.1);assert.ok(t.coverage>=.9);});
test('no moving path',()=>assert.equal(traceCandidates([{t:0,points:[]}]).path.length,0));
test('side-on projective calibration',()=>{const L=20.12,s=[0,1.22,L-1.22,L],points=s.map(v=>({x:(v+3)/(30+v*.2),y:.5}));const c=sideCalibration(points,L);near(c.map({x:(9+3)/(30+9*.2),y:.2}).s,9);assert.throws(()=>sideCalibration([points[0],points[0],points[2],points[3]],L));});
test('behind ground homography',()=>{const p=[{x:.2,y:.9},{x:.8,y:.9},{x:.4,y:.2},{x:.6,y:.2}],L=20.12,c=groundCalibration(p,L);near(c.map(p[0]).s,1.22);near(c.map(p[3]).s,L-1.22);near(c.map(p[3]).w,1.525);assert.throws(()=>groundCalibration([p[0],p[3],p[2],p[1]],L));});
test('turn sign and rounding',()=>assert.equal(roughTurn({s:1,w:0},{s:11,w:0},{s:19,w:.21}),20));
test('pose angles and missing values',()=>{assert.equal(angle({x:0,y:0},{x:0,y:1},{x:1,y:1}),90);assert.equal(poseMetrics(Array(33).fill({x:0,y:0,visibility:0})).frontKnee,null);});
import {findDelivery} from '../vision-math.js';
function syntheticPeople(){
 const person=(x,y,h,wrist)=>{const p=Array.from({length:33},(_,i)=>({x:x+(i%2?.01:-.01),y:y+(i%5)*h/4,visibility:1}));p[12]={x,y:y+h*.25,visibility:1};p[16]={...wrist,visibility:1};return p;};
 return [person(.13,.23,.38,{x:.17,y:.22}),person(.78,.3,.16,{x:.77,y:.40})];
}
test('automatic wrist-to-visible-receiver detection',()=>{
 const people=syntheticPeople(),frames=Array.from({length:32},(_,i)=>({t:i/60,points:[{x:.17+i*.02,y:.22+i*.005,score:1}]}));
 const poses=frames.filter((_,i)=>i%5===0).map(f=>({t:f.t,people}));
 const r=findDelivery(frames,poses,{arm:'right',view:'side'});assert.ok(r);assert.ok(r.releaseTime<=.05);assert.ok(r.arrivalTime>.4);assert.equal(r.arrivalEvidence,'visible batter zone');
});
test('reject unanchored motion and missing receiving zone',()=>{
 const frames=Array.from({length:32},(_,i)=>({t:i/60,points:[{x:.17+i*.02,y:.22+i*.005,score:1}]}));
 assert.equal(findDelivery(frames,[]),null);
 assert.equal(findDelivery(frames,[{t:0,people:[syntheticPeople()[0]]}]),null);
});
test('reject short path that disappears before arrival',()=>{
 const people=syntheticPeople(),frames=Array.from({length:32},(_,i)=>({t:i/60,points:i<18?[{x:.17+i*.02,y:.22+i*.005,score:1}]:[]}));
 assert.equal(findDelivery(frames,frames.map(f=>({t:f.t,people}))),null);
});
