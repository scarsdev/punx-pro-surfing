import {sectionPower,SWELL_STUDIES} from './atlas-swell-profile';

// Image-space registration for the existing calm aerial. Only this overlay's
// shore and bank coordinates change; timing and section energy use the old study.
export type SnapperPoint=readonly [number,number];
export const SNAPPER_AERIAL_BANK:readonly SnapperPoint[]=[
 [.697,.245],[.673,.246],[.644,.276],[.610,.312],[.565,.342],
 [.510,.357],[.450,.357],[.397,.352],[.365,.340],[.328,.352],
 [.280,.363],[.205,.337],[.135,.309],[.060,.269],[-.02,.222],
];
const SHORE:readonly SnapperPoint[]=[
 [0,.254],[.10,.325],[.20,.378],[.28,.407],[.315,.386],[.34,.384],
 [.40,.388],[.48,.392],[.54,.379],[.59,.352],[.63,.325],[.65,.295],
 [.670,.278],[.692,.307],[.721,.34],[.737,.363],[.744,.40],[.751,.44],
 [.779,.463],[.85,.455],[1,.47],
];
const SIZE=256;
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export function snapperImageShoreline(x:number){
 const q=clamp(x);
 for(let i=1;i<SHORE.length;i++)if(q<=SHORE[i][0]){
  const a=SHORE[i-1],b=SHORE[i],t=(q-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t;
 }
 return SHORE[SHORE.length-1][1];
}
function lineDistance(x:number,y:number,a:SnapperPoint,b:SnapperPoint){
 const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy));
 return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);
}
function snapperPointWaterMask(x:number,y:number){
 // Keep the sand, river and the photographed rocks/groyne outside the pass.
 const sea=1-smooth(-.005,.001,y-snapperImageShoreline(x));
 const groyne=smooth(.002,.006,lineDistance(x,y,[.338,.389],[.384,.353]));
 const rocks=smooth(.95,1.15,Math.hypot((x-.670)/.021,(y-.285)/.027));
 return sea*groyne*rocks;
}
// East-facing beaches on both sides of the river entrance, traced from
// this plate. Values are [image y, coastal x]; the middle interval is a
// channel, not another beach, so its bank never produces whitewater.
const SOUTHEAST_COAST:readonly SnapperPoint[]=[
 [.32,.723],[.36,.739],[.40,.741],[.43,.753],[.451,.776],
 [.465,.841],[.493,.860],[.516,.851],[.535,.826],
 [.57,.838],[.63,.853],[.70,.869],[.78,.888],[.86,.903],[.94,.922],[1.02,.943],
];
export function snapperSoutheastCoast(y:number){
 const q=clamp(y,SOUTHEAST_COAST[0][0],SOUTHEAST_COAST.at(-1)![0]);
 for(let i=1;i<SOUTHEAST_COAST.length;i++)if(q<=SOUTHEAST_COAST[i][0]){
  const a=SOUTHEAST_COAST[i-1],b=SOUTHEAST_COAST[i];
  const t=(q-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t;
 }
 return SOUTHEAST_COAST.at(-1)![1];
}
function southeastBlend(x:number,y:number){return smooth(.716,.745,x)*smooth(.312,.345,y);}
export function snapperSoutheastSample(x:number,y:number){
 const depth=x-snapperSoutheastCoast(y);
 const north=smooth(.341,.365,y)*(1-smooth(.440,.461,y));
 const south=smooth(.523,.550,y);
 const beach=Math.max(north,south);
 let water=smooth(.001,.008,depth);
 // Keep both river walls and the photographed southern pier free of foam.
 const structures:readonly (readonly [SnapperPoint,SnapperPoint])[]=[
  [[.759,.462],[.791,.470]],[[.791,.470],[.840,.459]],
  [[.750,.535],[.797,.516]],[[.797,.516],[.850,.510]],
  [[.812,.598],[.914,.558]],
 ];
 for(const [a,b] of structures)water*=smooth(.002,.005,lineDistance(x,y,a,b));
 // Retain the easterly offshore bearing and increase travel time over the
 // beach shelf. The coastline slope turns the same fronts into the beach.
 const delay=.16*(Math.exp(-Math.max(0,depth)/.055)-Math.exp(-(1-snapperSoutheastCoast(y))/.055));
 const travel=-.985*x+.174*y+delay;
 return {water,travel,distance:beach>.01?.016-depth:-.20,power:1.12,u:beach*.5};
}
export function snapperImageWaterMask(x:number,y:number){
 const blend=southeastBlend(x,y);
 return snapperPointWaterMask(x,y)*(1-blend)+snapperSoutheastSample(x,y).water*blend;
}
function bankPoint(u:number):SnapperPoint{
 const t=clamp(u)*(SNAPPER_AERIAL_BANK.length-1),i=Math.min(SNAPPER_AERIAL_BANK.length-2,Math.floor(t)),f=t-i;
 const a=SNAPPER_AERIAL_BANK[Math.max(0,i-1)],b=SNAPPER_AERIAL_BANK[i],c=SNAPPER_AERIAL_BANK[i+1],d=SNAPPER_AERIAL_BANK[Math.min(SNAPPER_AERIAL_BANK.length-1,i+2)];
 const value=(k:number)=>.5*(2*b[k]+(-a[k]+c[k])*f+(2*a[k]-5*b[k]+4*c[k]-d[k])*f*f+(-a[k]+3*b[k]-3*c[k]+d[k])*f*f*f);
 return [value(0),value(1)];
}
const BANK=Array.from({length:161},(_,i)=>bankPoint(i/160));
export function snapperImageBankSample(x:number,y:number){
 let nearest=Infinity,distance=0,u=0;
 for(let i=0;i<BANK.length-1;i++){
  const a=BANK[i],b=BANK[i+1],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(length*length));
  const px=x-a[0]-dx*t,py=y-a[1]-dy*t,d=Math.hypot(px,py);
  if(d<nearest){nearest=d;distance=(px*dy-py*dx)/length;u=(i+t)/(BANK.length-1);}
 }
 return {distance,u,power:sectionPower('snapper',u)};
}
class ArrivalHeap {
 nodes:number[]=[];times:number[]=[];
 push(node:number,time:number){
  let i=this.nodes.length;this.nodes.push(node);this.times.push(time);
  while(i>0){const parent=(i-1)>>1;if(this.times[parent]<=time)break;this.nodes[i]=this.nodes[parent];this.times[i]=this.times[parent];i=parent;}
  this.nodes[i]=node;this.times[i]=time;
 }
 pop():[number,number]{
  const result:[number,number]=[this.nodes[0],this.times[0]],node=this.nodes.pop()!,time=this.times.pop()!;
  if(this.nodes.length){let i=0;while(i*2+1<this.nodes.length){let c=i*2+1;if(c+1<this.nodes.length&&this.times[c+1]<this.times[c])c++;if(this.times[c]>=time)break;this.nodes[i]=this.nodes[c];this.times[i]=this.times[c];i=c;}this.nodes[i]=node;this.times[i]=time;}
  return result;
 }
}

export interface SnapperRefractionField {size:number;arrival:Float64Array;travelData:Uint8Array;maskData:Uint8Array;start:number;scale:number}
let cached:SnapperRefractionField|undefined;
function bilinear(data:Float64Array,x:number,y:number){
 const px=clamp(x)*(SIZE-1),py=clamp(y)*(SIZE-1),ix=Math.floor(px),iy=Math.floor(py),jx=Math.min(ix+1,SIZE-1),jy=Math.min(iy+1,SIZE-1),fx=px-ix,fy=py-iy;
 return (data[iy*SIZE+ix]*(1-fx)+data[iy*SIZE+jx]*fx)*(1-fy)+(data[jy*SIZE+ix]*(1-fx)+data[jy*SIZE+jx]*fx)*fy;
}
export function getSnapperRefractionField():SnapperRefractionField{
 if(cached)return cached;
 const count=SIZE*SIZE,h=1/(SIZE-1),arrival=new Float64Array(count).fill(Infinity),speed=new Float32Array(count);
 const accepted=new Uint8Array(count),boundary=new Uint8Array(count),heap=new ArrivalHeap();
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const i=y*SIZE+x,px=x*h,py=y*h,depth=snapperImageShoreline(px)-py;
  // Gradual shelf shoaling turns predominantly easterly fronts into the bay.
  speed[i]=depth<-.002?0:.17+.83*smooth(0,.14,depth);
  if((x===SIZE-1||y===0)&&speed[i]>0){boundary[i]=1;arrival[i]=-.985*px+.174*py;heap.push(i,arrival[i]);}
 }
 const update=(i:number)=>{
  if(accepted[i]||boundary[i]||speed[i]===0)return;
  const x=i%SIZE,y=Math.floor(i/SIZE);
  const a=Math.min(x>0&&accepted[i-1]?arrival[i-1]:Infinity,x<SIZE-1&&accepted[i+1]?arrival[i+1]:Infinity);
  const b=Math.min(y>0&&accepted[i-SIZE]?arrival[i-SIZE]:Infinity,y<SIZE-1&&accepted[i+SIZE]?arrival[i+SIZE]:Infinity);
  const step=h/speed[i];let next:number;
  if(!Number.isFinite(a))next=b+step;
  else if(!Number.isFinite(b))next=a+step;
  else if(Math.abs(a-b)>=step)next=Math.min(a,b)+step;
  else next=(a+b+Math.sqrt(Math.max(0,2*step*step-(a-b)*(a-b))))/2;
  if(next<arrival[i]){arrival[i]=next;heap.push(i,next);}
 };
 while(heap.nodes.length){const [i,time]=heap.pop();if(accepted[i]||time!==arrival[i])continue;accepted[i]=1;
  const x=i%SIZE,y=Math.floor(i/SIZE);if(x>0)update(i-1);if(x<SIZE-1)update(i+1);if(y>0)update(i-SIZE);if(y<SIZE-1)update(i+SIZE);
 }
 // Dry pixels have no visible energy; a finite sentinel keeps interpolation safe.
 for(let i=0;i<count;i++)if(!Number.isFinite(arrival[i]))arrival[i]=1.5;
 const start=bilinear(arrival,...bankPoint(0)),end=bilinear(arrival,...bankPoint(.97));
 const scale=SWELL_STUDIES.snapper.duration/(end-start);
 const travelData=new Uint8Array(count*4),maskData=new Uint8Array(count*4);
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const i=y*SIZE+x,px=x*h,py=y*h,pointBank=snapperImageBankSample(px,py);
  const southeast=snapperSoutheastSample(px,py),blend=southeastBlend(px,py);
  const bank={distance:pointBank.distance*(1-blend)+southeast.distance*blend,power:pointBank.power*(1-blend)+southeast.power*blend,u:pointBank.u*(1-blend)+southeast.u*blend};
  const travelTime=arrival[i]*(1-blend)+southeast.travel*blend;
  const travel=Math.round(clamp((travelTime+1)/2.5)*65535),distance=Math.round(clamp((bank.distance+.4)/.6)*65535);
  travelData[i*4]=travel>>8;travelData[i*4+1]=travel&255;travelData[i*4+2]=distance>>8;travelData[i*4+3]=distance&255;
  maskData[i*4]=Math.round(snapperImageWaterMask(px,py)*255);
  maskData[i*4+1]=Math.round(clamp(bank.power/3)*255);
  maskData[i*4+2]=Math.round(bank.u*255);maskData[i*4+3]=255;
 }
 cached={size:SIZE,arrival,travelData,maskData,start,scale};return cached;
}
export function snapperEasterlyTravel(x:number,y:number){return bilinear(getSnapperRefractionField().arrival,x,y);}
