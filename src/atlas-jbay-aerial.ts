import {sectionPower,SWELL_STUDIES} from './atlas-swell-profile';

export type JbayPoint=readonly [number,number];
// Registered against the retained north-up satellite reference and clean plate.
// Local swell has already wrapped into the bay: fronts enter from the lower
// right, turn over the coastal shelf, then peel north along the right-hander.
// This is an image-space visual reconstruction, not surveyed bathymetry.
// Keep the full peeling line farther offshore, as requested in the review.
export const JBAY_AERIAL_BANK:readonly JbayPoint[]=[
 [.623,.563],[.643,.522],[.664,.480],[.666,.440],[.652,.398],
 [.636,.358],[.621,.314],[.612,.270],[.597,.226],[.578,.182],
 [.555,.138],[.531,.093],[.505,.047],[.487,.010],
];
// [image y, wet shoreline x], including the point and the beaches below it.
const COAST:readonly JbayPoint[]=[
 [0,.422],[.04,.437],[.08,.451],[.12,.469],[.16,.487],
 [.20,.505],[.24,.519],[.28,.532],[.32,.543],[.36,.557],
 [.40,.578],[.435,.589],[.46,.579],[.49,.550],[.52,.528],
 [.56,.514],[.60,.517],[.64,.522],[.675,.516],[.70,.503],
 [.73,.499],[.76,.504],[.79,.514],[.83,.523],[.87,.525],
 [.90,.516],[.93,.504],[.96,.520],[1,.568],
];
const SIZE=256;
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export function jbayImageShoreline(y:number){
 const q=clamp(y);
 for(let i=1;i<COAST.length;i++)if(q<=COAST[i][0]){
  const a=COAST[i-1],b=COAST[i],t=(q-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t;
 }
 return COAST.at(-1)![1];
}
export function jbayImageWaterMask(x:number,y:number){return smooth(.003,.010,x-jbayImageShoreline(y));}
function bankPoint(u:number):JbayPoint{
 const q=clamp(u)*(JBAY_AERIAL_BANK.length-1),i=Math.min(JBAY_AERIAL_BANK.length-2,Math.floor(q)),t=q-i;
 const a=JBAY_AERIAL_BANK[Math.max(0,i-1)],b=JBAY_AERIAL_BANK[i],c=JBAY_AERIAL_BANK[i+1],d=JBAY_AERIAL_BANK[Math.min(JBAY_AERIAL_BANK.length-1,i+2)];
 const v=(k:number)=>.5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t);
 return [v(0),v(1)];
}
const BANK=Array.from({length:161},(_,i)=>bankPoint(i/160));
export function jbayImageBankSample(x:number,y:number){
 let nearest=Infinity,distance=0,u=0;
 for(let i=0;i<BANK.length-1;i++){
  const a=BANK[i],b=BANK[i+1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(len*len)),px=x-a[0]-t*dx,py=y-a[1]-t*dy,d=Math.hypot(px,py);
  if(d<nearest){nearest=d;distance=(px*dy-py*dx)/len;u=(i+t)/(BANK.length-1);}
 }
 return {nearest,distance,u};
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
export interface JbayAerialField {size:number;arrival:Float64Array;travelData:Uint8Array;maskData:Uint8Array;start:number;scale:number}
let cached:JbayAerialField|undefined;
export function getJbayAerialField():JbayAerialField{
 if(cached)return cached;
 const count=SIZE*SIZE,h=1/(SIZE-1),arrival=new Float64Array(count).fill(Infinity),speed=new Float32Array(count);
 const accepted=new Uint8Array(count),boundary=new Uint8Array(count),heap=new ArrivalHeap();
 const banks=Array.from({length:count},(_,i)=>jbayImageBankSample((i%SIZE)*h,Math.floor(i/SIZE)*h));
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const i=y*SIZE+x,px=x*h,py=y*h,depth=px-jbayImageShoreline(py),bank=banks[i];
  if(depth<=.001)continue;
  const main=1-smooth(.535,.615,py);
  const shelf=(-bank.distance)*main+(depth-.024)*(1-main);
  speed[i]=.20+.80*smooth(-.010,.145,shelf);
  if(x===SIZE-1||y===SIZE-1){boundary[i]=1;arrival[i]=-.573576*px-.819152*py;heap.push(i,arrival[i]);}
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
 const start=bilinear(arrival,...bankPoint(.03)),end=bilinear(arrival,...bankPoint(.96));
 const scale=SWELL_STUDIES.jbay.duration/Math.max(.08,end-start);
 const travelData=new Uint8Array(count*4),maskData=new Uint8Array(count*4);
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const i=y*SIZE+x,px=x*h,py=y*h,bank=banks[i],depth=px-jbayImageShoreline(py);
  const main=1-smooth(.535,.615,py);
  const distance=bank.distance*main+(.024-depth)*(1-main);
  const power=sectionPower('jbay',bank.u)*main+.53*(1-main);
  const packed=Math.round(clamp((arrival[i]+1.5)/3)*65535),d=Math.round(clamp((distance+.4)/.8)*65535);
  travelData[i*4]=packed>>8;travelData[i*4+1]=packed&255;travelData[i*4+2]=d>>8;travelData[i*4+3]=d&255;
  maskData[i*4]=Math.round(jbayImageWaterMask(px,py)*255);maskData[i*4+1]=Math.round(clamp(power/3)*255);
  maskData[i*4+2]=Math.round(main*255);maskData[i*4+3]=Math.round(bank.u*255);
 }
 cached={size:SIZE,arrival,travelData,maskData,start,scale};return cached;
}
export function jbayRefractedTravel(x:number,y:number){return bilinear(getJbayAerialField().arrival,x,y);}
// One moving phase drives the dark offshore face, breaking lip and trailing
// whitewater, so the breaker cannot detach into an independent offset track.
export const jbayAerialShader=`
 uniform sampler2D jbayTravelField,jbayWaterField;
 uniform float jbayArrivalStart,jbayArrivalScale;
 vec3 jbayAerialWaves(vec2 p){
  vec2 uv=(p*255.+.5)/256.;vec4 packed=texture2D(jbayTravelField,uv),mask=texture2D(jbayWaterField,uv);
  float wet=mask.r;if(wet<.01)return vec3(0.);
  vec2 unpack16=vec2(65280./65535.,255./65535.);
  float travel=dot(packed.rg,unpack16)*3.-1.5,d=dot(packed.ba,unpack16)*.8-.4;
  float arrival=18.+(travel-jbayArrivalStart)*jbayArrivalScale;
  arrival+=.40*sin(p.x*16.+p.y*13.)+.14*sin(p.x*31.-p.y*21.);
  float power=mask.g*3.;
  float grain=noise(p*1050.+vec2(aerialTime*.15,-aerialTime*.22));
  float texture=noise(p*430.+vec2(-aerialTime*.12,aerialTime*.28));
  float froth=noise(p*210.+vec2(-aerialTime*.21,aerialTime*.15));
  float foam=0.,face=0.,interval=${SWELL_STUDIES.jbay.interval.toFixed(1)};
  float currentWave=floor((aerialTime-arrival)/interval);
  for(int k=0;k<3;k++){
   float wave=currentWave+float(k)-1.,age=aerialTime-arrival-wave*interval;
   float set=mod(wave,7.);
   float strength=set<3.?(.86+.14*sin(set*1.7)):(.28+.06*sin(set*1.3));
   // Larger waves stand up just outside the smaller in-between waves.
   float broken=smoothstep(-.001,.003,d-(1.-strength)*.006);
   float raggedAge=age+((grain-.5)*.7+(froth-.5)*.65)*broken;
   float lip=exp(-pow(raggedAge/(.64+.16*power),2.));
   float wash=smoothstep(-.12,.6,raggedAge)*(1.-smoothstep(4.,10.,age));
   float decay=exp(-max(0.,d)/.048)*(1.-smoothstep(.028,.047,d));
   float aeration=.42+.58*smoothstep(.20,.75,texture);
   foam+=(lip*(.64+.36*grain)+wash*aeration*(.14+.54*grain+.38*froth))*broken*decay*strength*(.50+.56*power);
   face+=exp(-pow((age+.60)/1.10,2.))*strength*(1.-broken*.8);
  }
  face*=1.-smoothstep(.022,.048,d);
  return vec3(foam,face,wet);
 }
`;
