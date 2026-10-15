import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults,ridingDefaults,peelPosition,waveLifecycle} from './wave';
import {createBreakProfile,breakPosition,breakPeelTime} from './break-profile';
import {lipSprayAnchor} from './crest-spray';
import {CALM} from './wind';
import {featherSample,createArcadeCrest} from './arcade-crest';
test('feathering is deterministic, finite and absent before breaking',()=>{
 for(const time of [0,20,26,40,60])for(let i=0;i<360;i+=7)for(const t of [0,.5,1]){
  const p=featherSample(i,t,time,defaults);
  assert.deepEqual(p,featherSample(i,t,time,defaults));
  assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.alpha>=0&&p.alpha<=1);
  if(time===0)assert.equal(p.alpha,0);
 }
});
test('feather pool reuses buffers and releases GPU resources',()=>{
 const crest=createArcadeCrest(),position=crest.mesh.geometry.attributes.position;
 crest.update(26,defaults);crest.update(30,defaults);
 assert.equal(crest.mesh.geometry.attributes.position,position);assert.equal(position.count,10080);
 assert.equal(crest.mesh.geometry.drawRange.count,360*6*6);
 crest.update(30,defaults,undefined,true);assert.equal(crest.mesh.geometry.drawRange.count,720*6*6);
 assert.ok(Array.from(position.array).every(Number.isFinite));
 let releases=0;crest.mesh.geometry.addEventListener('dispose',()=>releases++);crest.mesh.material.addEventListener('dispose',()=>releases++);
 crest.dispose();assert.equal(releases,2);
});
test("Beran's feathers come off its falling lip: each ribbon is rooted on the lip as it is now, never left across the barrel",()=>{
 // (The user, Oct 2026: "they should be feathering off the falling lip line not mid-way across the heaving barrel ceiling".)
 const p=createBreakProfile('beran',1),s={...ridingDefaults,profile:p},x0=breakPosition(p,.35),time=breakPeelTime(p,x0,s.speed);
 const pocket=peelPosition(waveLifecycle(time,s).peelTime,s);
 const stranded=(onLip:boolean)=>{
  const crest=createArcadeCrest();crest.update(time,s,CALM,true,2.2,onLip);
  const pos=crest.mesh.geometry.attributes.position.array,alpha=crest.mesh.geometry.attributes.featherAlpha.array;
  let near=0,off=0;
  for(let i=0;i<720;i++){
   const root=i*7*2,mid=(i*7+3)*2;if(alpha[mid]<.01)continue;
   const x=(pos[root*3]+pos[(root+1)*3])/2;if(Math.abs(x-pocket)>12)continue;
   const lip=lipSprayAnchor(x,time,s),rise=pos[root*3+1]-lip[1];near++;
   // (Within the table's reading between metres: the lip turns over fastest right at the curl.)
   if(rise<-.2||rise>.8||Math.abs(pos[root*3+2]-lip[2])>.2)off++;
  }
  crest.dispose();return {near,off};
 };
 const riding=stranded(true),born=stranded(false);
 assert.ok(riding.near>=10,`${riding.near} ribbons by the curl`);
 assert.equal(riding.off,0,'every root on the lip');
 assert.ok(born.off>0,'(rooted where they were born, some are left behind as the lip throws on)');
});
