export class FrameProfiler {
 private samples=new Map<string,{values:Float64Array;count:number;cursor:number}>();
 record(name:string,ms:number){
  if(!Number.isFinite(ms)||ms<0)return;
  let sample=this.samples.get(name);
  if(!sample){sample={values:new Float64Array(120),count:0,cursor:0};this.samples.set(name,sample);}
  sample.values[sample.cursor]=ms;sample.cursor=(sample.cursor+1)%120;sample.count=Math.min(120,sample.count+1);
 }
 /** Every section recorded so far (the dev readout's __breakwaterDev.profile()). */
 names(){return [...this.samples.keys()];}
 reset(){this.samples.clear();}
 summary(name:string){
  const s=this.samples.get(name);if(!s)return {mean:0,p95:0,count:0};
  const values=Array.from(s.values.subarray(0,s.count)).sort((a,b)=>a-b);
  return {mean:values.reduce((a,b)=>a+b,0)/s.count,p95:values[Math.ceil(s.count*.95)-1],count:s.count};
 }
}
