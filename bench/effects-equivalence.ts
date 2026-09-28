// Compare particle-effect buffers between two source trees (bit-for-bit).
// Usage: node --import tsx bench/effects-equivalence.ts <srcA> <srcB>
import {createBreakProfile} from '../src/break-profile';
const [,,a,b]=process.argv;
async function run(root:string){
 const {ridingDefaults}=await import(root+'/wave.ts');
 const {createWhitewater}=await import(root+'/whitewater.ts');
 const {createCrestSpray}=await import(root+'/crest-spray.ts');
 const {createArcadeCrest}=await import(root+'/arcade-crest.ts');
 const out:number[]=[];
 for(const id of ['jbay','skeleton-bay','cloudbreak'] as const){
  const s={...ridingDefaults,profile:createBreakProfile(id)};
  const ww=createWhitewater(),cs=createCrestSpray(),ac=createArcadeCrest();
  for(const t of [58,61.5,64,70]){
   ww.update(t,s,1,undefined,0,true);cs.update(t,s,1,undefined,true);ac.update(t,s,undefined,true);
   for(const m of [ww.mesh,cs.mesh,ac.mesh])for(const attr of Object.values(m.geometry.attributes) as any[])out.push(...(attr.array as Float32Array).slice(0,60000));
  }
 }
 return Float32Array.from(out);
}
const A=await run(a),B=await run(b);
let diff=0;for(let i=0;i<A.length;i++)if(!Object.is(A[i],B[i]))diff++;
console.log(`compared ${A.length} values, ${diff} differ`);
