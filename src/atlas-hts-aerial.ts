import {sectionPower,SWELL_STUDIES} from './atlas-swell-profile';

export type HtsPoint=readonly [number,number];
// Registered to the user's September 14 Lance's Right satellite close-up.
// Its bay shoreline and southern shoulder locate the curved breaking ledge
// on the existing clean plate. Local incident crests are almost north-south;
// they rotate around the outer elbow and fan across the mouth of the bay.
// These are image-space shelf estimates, not surveyed bathymetry.
// Southern ledge re-registered to the user-approved wide V opening.
export const HTS_AERIAL_BANK:readonly HtsPoint[]=[
 [.688,.505],[.654,.505],[.622,.499],[.594,.489],[.573,.475],
 [.558,.449],[.546,.425],[.534,.406],[.513,.389],[.487,.370],[.464,.354],
];
export const HTS_NORTH_REEF:readonly HtsPoint[]=[
 [.444,.252],[.446,.275],[.454,.294],[.457,.310],[.448,.326],[.447,.338],
];
// [image y, beach x]. Keep separate boundaries so the peninsula blocks
// transport between its exposed west coast and the sheltered eastern reef.
const EAST_COAST:readonly HtsPoint[]=[
 [0,.340],[.08,.344],[.16,.362],[.24,.381],[.32,.416],
 [.39,.453],[.415,.494],[.442,.533],[.48,.549],[.54,.569],
 [.59,.573],[.64,.566],[.69,.566],[.75,.568],[.81,.585],
 [.86,.587],[.91,.610],[.96,.635],[1,.653],
];
const WEST_COAST:readonly HtsPoint[]=[
 [0,-.08],[.13,-.015],[.145,.044],[.165,.100],[.207,.159],
 [.27,.162],[.34,.155],[.40,.181],[.445,.190],[.51,.169],
 [.565,.143],[.62,.154],[.675,.182],[.73,.189],[.78,.205],
 [.82,.189],[.875,.200],[.92,.235],[.96,.281],[1,.282],
];
const SIZE=256;
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
// The user-approved full V is open water; its remaining southern ledge
// is the same curve used by the breaking pass, avoiding foam in the inlet.
const DEEP_PASS:readonly HtsPoint[]=[
 [.444,.332],[.468,.298],[.497,.270],[.531,.224],[.570,.178],
 [.607,.130],[.640,.055],[1,0],[1,.57],[.74,.525],
 ...HTS_AERIAL_BANK,
];
export function htsDeepChannelMask(x:number,y:number){
 let inside=false,d=Infinity;
 for(let i=0,j=DEEP_PASS.length-1;i<DEEP_PASS.length;j=i++){
  const a=DEEP_PASS[j],b=DEEP_PASS[i],dx=b[0]-a[0],dy=b[1]-a[1];
  if((a[1]>y)!==(b[1]>y)&&x<a[0]+dx*(y-a[1])/dy)inside=!inside;
  const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy));
  d=Math.min(d,Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t));
 }
 return inside?smooth(.001,.010,d):0;
}
function coastX(points:readonly HtsPoint[],y:number){
 const q=clamp(y);
 for(let i=1;i<points.length;i++)if(q<=points[i][0]){
  const a=points[i-1],b=points[i],t=(q-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t;
 }
 return points.at(-1)![1];
}
export function htsImageWaterMask(x:number,y:number){
 return Math.max(smooth(.003,.010,x-coastX(EAST_COAST,y)),smooth(.003,.010,coastX(WEST_COAST,y)-x));
}
function bankPoint(u:number,points:readonly HtsPoint[]=HTS_AERIAL_BANK):HtsPoint{
 const t=clamp(u)*(points.length-1),i=Math.min(points.length-2,Math.floor(t)),f=t-i;
 const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];
 const v=(k:number)=>.5*(2*b[k]+(-a[k]+c[k])*f+(2*a[k]-5*b[k]+4*c[k]-d[k])*f*f+(-a[k]+3*b[k]-3*c[k]+d[k])*f*f*f);
 return [v(0),v(1)];
}
const BANK=Array.from({length:121},(_,i)=>bankPoint(i/120));
const NORTH_BANK=Array.from({length:65},(_,i)=>bankPoint(i/64,HTS_NORTH_REEF));
function nearestBank(x:number,y:number,points:readonly HtsPoint[]){
 let nearest=Infinity,distance=0,u=0;
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(len*len)),px=x-a[0]-t*dx,py=y-a[1]-t*dy,d=Math.hypot(px,py);
  if(d<nearest){nearest=d;distance=(px*dy-py*dx)/len;u=(i+t)/(points.length-1);}
 }
 return {nearest,distance,u};
}
export function htsImageBankSample(x:number,y:number){return nearestBank(x,y,BANK);}
function htsNorthBankSample(x:number,y:number){
 const sample=nearestBank(x,y,NORTH_BANK);
 // This secondary edge is traced southward; its reef is to the west.
 return {...sample,distance:-sample.distance};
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
function bilinear(data:Float64Array,x:number,y:number){
 const px=clamp(x)*(SIZE-1),py=clamp(y)*(SIZE-1),ix=Math.floor(px),iy=Math.floor(py),jx=Math.min(ix+1,SIZE-1),jy=Math.min(iy+1,SIZE-1),fx=px-ix,fy=py-iy;
 return (data[iy*SIZE+ix]*(1-fx)+data[iy*SIZE+jx]*fx)*(1-fy)+(data[jy*SIZE+ix]*(1-fx)+data[jy*SIZE+jx]*fx)*fy;
}
export interface HtsAerialField {size:number;arrival:Float64Array;travelData:Uint8Array;maskData:Uint8Array;start:number;scale:number}
let cached:HtsAerialField|undefined;
export function getHtsAerialField():HtsAerialField{
 if(cached)return cached;
 const count=SIZE*SIZE,h=1/(SIZE-1),arrival=new Float64Array(count).fill(Infinity),speed=new Float32Array(count);
 const accepted=new Uint8Array(count),boundary=new Uint8Array(count),heap=new ArrivalHeap();
 const bankSamples=Array.from({length:count},(_,i)=>htsImageBankSample((i%SIZE)*h,Math.floor(i/SIZE)*h));
 const northSamples=Array.from({length:count},(_,i)=>htsNorthBankSample((i%SIZE)*h,Math.floor(i/SIZE)*h));
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const i=y*SIZE+x,px=x*h,py=y*h,east=px-coastX(EAST_COAST,py),west=coastX(WEST_COAST,py)-px,bank=bankSamples[i];
  if(east>.001){
   // A graded shelf slows the same incident front into a curved reef lip.
   const reefInfluence=smooth(0.,.06,bank.u)*(1-smooth(.95,1,bank.u));
   const north=northSamples[i],northInfluence=smooth(0,.10,north.u)*(1-smooth(.9,1,north.u));
   const shelf=Math.min(east-.035,(-bank.distance)*reefInfluence+east*(1-reefInfluence),(-north.distance)*northInfluence+east*(1-northInfluence));
   speed[i]=.17+.83*smooth(-.012,.125,shelf);
   if(x===SIZE-1||y===0){boundary[i]=1;arrival[i]=-.984808*px+.173648*py;heap.push(i,arrival[i]);}
  }else if(west>.001){
   speed[i]=.23+.77*smooth(0,.09,west-.024);
   if(x===0||y===SIZE-1){boundary[i]=1;arrival[i]=.707107*px-.707107*py;heap.push(i,arrival[i]);}
  }
 }
 const update=(i:number)=>{
  if(accepted[i]||boundary[i]||speed[i]===0)return;
  const x=i%SIZE,y=Math.floor(i/SIZE);
  const a=Math.min(x>0&&accepted[i-1]?arrival[i-1]:Infinity,x<SIZE-1&&accepted[i+1]?arrival[i+1]:Infinity);
  const b=Math.min(y>0&&accepted[i-SIZE]?arrival[i-SIZE]:Infinity,y<SIZE-1&&accepted[i+SIZE]?arrival[i+SIZE]:Infinity),step=h/speed[i];let next:number;
  if(!Number.isFinite(a))next=b+step;
  else if(!Number.isFinite(b))next=a+step;
  else if(Math.abs(a-b)>=step)next=Math.min(a,b)+step;
  else next=(a+b+Math.sqrt(Math.max(0,2*step*step-(a-b)*(a-b))))/2;
  if(next<arrival[i]){arrival[i]=next;heap.push(i,next);}
 };
 while(heap.nodes.length){const [i,time]=heap.pop();if(accepted[i]||time!==arrival[i])continue;accepted[i]=1;
  const x=i%SIZE,y=Math.floor(i/SIZE);if(x>0)update(i-1);if(x<SIZE-1)update(i+1);if(y>0)update(i-SIZE);if(y<SIZE-1)update(i+SIZE);
 }
 for(let i=0;i<count;i++)if(!Number.isFinite(arrival[i]))arrival[i]=1.5;
 // Keep one right-hand peel through the tight inside curve. A localized
 // positive shoaling delay orders adjacent reef arrivals; the deep-water
 // phase and incident direction remain those of the refraction solve.
 const rawBank=Array.from({length:161},(_,i)=>bilinear(arrival,...bankPoint(i/160)));
 const orderedBank=[rawBank[0]];
 for(let i=1;i<rawBank.length;i++)orderedBank[i]=Math.max(rawBank[i],orderedBank[i-1]+.0015);
 for(let i=0;i<count;i++){
  const bank=bankSamples[i],q=bank.u*160,k=Math.min(159,Math.floor(q)),t=q-k;
  const delay=(orderedBank[k]-rawBank[k])*(1-t)+(orderedBank[k+1]-rawBank[k+1])*t;
  arrival[i]+=delay*Math.exp(-((bank.nearest/.055)**2));
 }
 const start=bilinear(arrival,...bankPoint(.03)),end=bilinear(arrival,...bankPoint(.96));
 const scale=SWELL_STUDIES.hts.duration/Math.max(.08,end-start);
 const travelData=new Uint8Array(count*4),maskData=new Uint8Array(count*4);
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const i=y*SIZE+x,px=x*h,py=y*h,west=coastX(WEST_COAST,py)-px,bank=bankSamples[i];
  const mainGate=smooth(0,.055,bank.u)*(1-smooth(.95,1,bank.u));
  let distance=bank.distance,power=sectionPower('hts',bank.u),coverage=mainGate;
  const north=northSamples[i];
  if(west>0){distance=.026-west;power=.50;coverage=smooth(.145,.20,py);}
  else if(north.nearest<.050&&north.nearest<bank.nearest){
   distance=north.distance;power=.68;coverage=smooth(0,.1,north.u)*(1-smooth(.85,1,north.u));
  }else if(bank.nearest>.065||mainGate<.01){distance=-.25;power=.35;coverage=0;}
  coverage*=1-htsDeepChannelMask(px,py);
  const packed=Math.round(clamp((arrival[i]+1.5)/3)*65535),d=Math.round(clamp((distance+.4)/.8)*65535);
  travelData[i*4]=packed>>8;travelData[i*4+1]=packed&255;travelData[i*4+2]=d>>8;travelData[i*4+3]=d&255;
  maskData[i*4]=Math.round(htsImageWaterMask(px,py)*255);
  maskData[i*4+1]=Math.round(clamp(power/3)*255);maskData[i*4+2]=Math.round(coverage*255);maskData[i*4+3]=Math.round(bank.u*255);
 }
 cached={size:SIZE,arrival,travelData,maskData,start,scale};return cached;
}
export function htsRefractedTravel(x:number,y:number){return bilinear(getHtsAerialField().arrival,x,y);}

// This pass returns foam, unbroken face, and coverage. Bright water is only
// emitted just shoreward of the registered bank, after the arriving crest.
export const htsAerialShader=`
 uniform sampler2D htsTravelField,htsWaterField;
 uniform float htsArrivalStart,htsArrivalScale;
 vec3 htsAerialWaves(vec2 p){
  vec2 fieldUv=(p*255.+.5)/256.;
  vec4 packed=texture2D(htsTravelField,fieldUv),mask=texture2D(htsWaterField,fieldUv);
  float wet=mask.r;if(wet<.01)return vec3(0.);
  vec2 unpack16=vec2(65280./65535.,255./65535.);
  float travel=dot(packed.rg,unpack16)*3.-1.5;
  float d=dot(packed.ba,unpack16)*.8-.4;
  float arrival=18.+(travel-htsArrivalStart)*htsArrivalScale;
  // Low-amplitude long variation keeps offshore ridges from looking ruled.
  arrival+=.32*sin(p.x*18.+p.y*11.)+.12*sin(p.x*37.-p.y*23.);
  float power=mask.g*3.,u=mask.a,broken=smoothstep(-.001,.002,d)*mask.b;
  float grain=noise(p*880.+vec2(aerialTime*.18,-aerialTime*.17));
  float texture=noise(p*310.+vec2(-aerialTime*.09,aerialTime*.24));
  float foam=0.,face=0.,interval=${SWELL_STUDIES.hts.interval.toFixed(1)};
  float currentWave=floor((aerialTime-arrival)/interval);
  float heavy=clamp((power-.9),0.,1.);
  for(int k=0;k<3;k++){
   float wave=currentWave+float(k)-1.,age=aerialTime-arrival-wave*interval;
   float set=mod(wave,6.);
   float strength=set<3.?(.82+.18*sin(set*1.7)):(.32+.07*sin(set*1.3));
   float raggedAge=age+(grain-.5)*.30*broken;
   float lip=exp(-pow(raggedAge/(.48+.26*heavy),2.));
   float wake=smoothstep(-.12,.45,raggedAge)*(1.-smoothstep(3.5,8.,age));
   float decay=exp(-max(0.,d)/.024*1.5)*(1.-smoothstep(.016,.029,d));
   foam+=(lip*.98+wake*(.18+.62*grain+.20*texture))*broken*decay*strength*min(1.4,.50+.52*power);
   face+=exp(-pow((age+.52)/(.85+.40*heavy),2.))*strength*(1.-broken*.3);
   // The mid-reef double-up is an arriving second ridge, not a static track.
   float doubleUp=exp(-pow((u-.30)/.11,2.))*heavy;
   foam+=exp(-pow((raggedAge-1.3)/.45,2.))*broken*decay*strength*doubleUp*.28;
  }
  // Exhaust the energy on the reef flat after the short breaking corridor.
  face*=1.-smoothstep(.016,.035,d);
  return vec3(foam,face,wet);
 }
`;
