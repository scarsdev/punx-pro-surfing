import * as T from 'three';

/** A frame along a ground-plane path: centre, across-direction and arc length. */
export type PathSample={c:T.Vector3;n:T.Vector3;s:number};

/** Samples a path in the XZ plane. */
export function samplePath(f:(t:number)=>T.Vector3,count:number):PathSample[]{
 const out:PathSample[]=[];let s=0,prev:T.Vector3|undefined;
 for(let i=0;i<=count;i++){
  const t=i/count,c=f(t),ahead=f(Math.min(1,t+1e-3)),behind=f(Math.max(0,t-1e-3));
  const tan=ahead.sub(behind).setY(0).normalize(),n=new T.Vector3(-tan.z,0,tan.x);
  if(prev)s+=c.distanceTo(prev);prev=c;out.push({c,n,s});
 }
 return out;
}

/** Sweeps a 2D profile (across offset, height) along a path. UV: u = distance
 * along the profile, v = arc length (both metres). */
export function sweep(path:PathSample[],profile:[number,number][],o:{closed?:boolean;flip?:boolean;height?:(x:number,z:number,across:number)=>number;
 /** v = -world z instead of arc length (keeps textures periodic along z). */
 vAlongZ?:boolean}={}){
 const pos:number[]=[],uv:number[]=[],idx:number[]=[];
 const pl:number[]=[0];for(let j=1;j<profile.length;j++)pl.push(pl[j-1]+Math.hypot(profile[j][0]-profile[j-1][0],profile[j][1]-profile[j-1][1]));
 for(const smp of path)for(let j=0;j<profile.length;j++){
  const [a,y]=profile[j],x=smp.c.x+smp.n.x*a,z=smp.c.z+smp.n.z*a;
  pos.push(x,smp.c.y+y+(o.height?.(x,z,a)??0),z);uv.push(pl[j],o.vAlongZ?-z:smp.s);
 }
 const P=profile.length;
 for(let i=0;i<path.length-1;i++)for(let j=0;j<P-1;j++){const a=i*P+j,b=a+P;if(o.flip)idx.push(a,a+1,b,b,a+1,b+1);else idx.push(a,b,a+1,b,b+1,a+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 return g;
}

/** Semicircle-ish rounded coping profile centred at (a,y). */
export function roundProfile(a:number,y:number,r:number,from=-Math.PI/2,to=Math.PI*.75,steps=10,dir=1):[number,number][]{
 const out:[number,number][]=[];for(let i=0;i<=steps;i++){const t=from+(to-from)*i/steps;out.push([a+dir*Math.cos(t)*r,y+Math.sin(t)*r]);}return out;
}
