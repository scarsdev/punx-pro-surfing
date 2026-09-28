/** Image-space travel time for southwest swell meeting Cloudbreak's reef.
 * A fast-marching eikonal solve slows the front over a graded shallow shelf.
 * Crests inherit their arrival direction from the SW boundary, rather than
 * being drawn as offsets from the perimeter or straight across the reef flat.
 */
const SIZE=256;
const REEF:readonly (readonly [number,number])[]=[
 [.612,.449],[.590,.446],[.567,.437],[.550,.439],[.532,.452],[.518,.470],
 [.517,.489],[.523,.512],[.535,.539],[.551,.566],[.568,.595],[.583,.622],
 [.600,.647],[.621,.670],[.644,.690],[.661,.713],[.673,.739],[.683,.766],
 [.699,.790],[.718,.803],[.746,.802],[.763,.777],[.765,.737],[.750,.690],
 [.734,.638],[.719,.583],[.708,.539],[.700,.492],[.687,.460],[.650,.450],
];
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function reefDistance(x:number,y:number){
 let inside=false,distance=Infinity;
 for(let i=0,j=REEF.length-1;i<REEF.length;j=i++){
  const a=REEF[j],b=REEF[i],dx=b[0]-a[0],dy=b[1]-a[1];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy));
  distance=Math.min(distance,Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t));
 }
 return inside?-distance:distance;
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
export interface CloudbreakRefractionField {size:number;arrival:Float64Array;rgba:Uint8Array;min:number;range:number}
let cached:CloudbreakRefractionField|undefined;
export function getCloudbreakRefractionField():CloudbreakRefractionField{
 if(cached)return cached;
 const count=SIZE*SIZE,h=1/(SIZE-1),arrival=new Float64Array(count).fill(Infinity),speed=new Float32Array(count);
 const accepted=new Uint8Array(count),boundary=new Uint8Array(count),heap=new ArrivalHeap();
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const i=y*SIZE+x,px=x*h,py=y*h;
  speed[i]=.18+.82*smooth(-.008,.055,reefDistance(px,py));
  if(x===0||y===SIZE-1){boundary[i]=1;arrival[i]=px*.8-py*.6;heap.push(i,arrival[i]);}
 }
 const update=(i:number)=>{
  if(accepted[i]||boundary[i])return;
  const x=i%SIZE,y=Math.floor(i/SIZE);
  const ax=x>0&&accepted[i-1]?arrival[i-1]:Infinity,bx=x<SIZE-1&&accepted[i+1]?arrival[i+1]:Infinity;
  const ay=y>0&&accepted[i-SIZE]?arrival[i-SIZE]:Infinity,by=y<SIZE-1&&accepted[i+SIZE]?arrival[i+SIZE]:Infinity;
  const a=Math.min(ax,bx),b=Math.min(ay,by),step=h/speed[i];let next:number;
  if(!Number.isFinite(a))next=b+step;
  else if(!Number.isFinite(b))next=a+step;
  else if(Math.abs(a-b)>=step)next=Math.min(a,b)+step;
  else next=(a+b+Math.sqrt(Math.max(0,2*step*step-(a-b)*(a-b))))/2;
  if(next<arrival[i]){arrival[i]=next;heap.push(i,next);}
 };
 while(heap.nodes.length){
  const [i,time]=heap.pop();if(accepted[i]||time!==arrival[i])continue;accepted[i]=1;
  const x=i%SIZE,y=Math.floor(i/SIZE);
  if(x>0)update(i-1);if(x<SIZE-1)update(i+1);if(y>0)update(i-SIZE);if(y<SIZE-1)update(i+SIZE);
 }
 const min=-.7,range=2.3,rgba=new Uint8Array(count*4);
 for(let i=0;i<count;i++){const packed=Math.round(clamp((arrival[i]-min)/range)*65535);rgba[i*4]=packed>>8;rgba[i*4+1]=packed&255;rgba[i*4+3]=255;}
 cached={size:SIZE,arrival,rgba,min,range};return cached;
}
export function cloudbreakRefractedTravel(x:number,y:number){
 const field=getCloudbreakRefractionField(),px=clamp(x)*(field.size-1),py=clamp(y)*(field.size-1);
 const ix=Math.floor(px),iy=Math.floor(py),jx=Math.min(ix+1,field.size-1),jy=Math.min(iy+1,field.size-1),fx=px-ix,fy=py-iy;
 const a=field.arrival[iy*field.size+ix]*(1-fx)+field.arrival[iy*field.size+jx]*fx;
 const b=field.arrival[jy*field.size+ix]*(1-fx)+field.arrival[jy*field.size+jx]*fx;
 return a*(1-fy)+b*fy;
}
