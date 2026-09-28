import * as T from 'three';

// Published JJF Techflex Medium dimensions; outline reconstructed from the
// manufacturer's side photograph, not a scan or its proprietary CAD model.
// https://futuresfins.com/products/john-john-florence-techflex-m
export const THRUSTER_TEMPLATE={height:4.56*.0254,base:4.45*.0254,cant:6.5*Math.PI/180,thickness:.007} as const;
// Depth, forward edge, trailing edge. X values are multiples of the root chord.
// The concave trailing edge and swept rounded tip replace the broad delta foil.
const stations=[
 [0,.50,-.50],[.10,.454,-.485],[.25,.353,-.481],
 [.40,.246,-.514],[.55,.115,-.592],[.70,-.030,-.760],
 [.80,-.190,-.940],[.90,-.370,-.950],[.97,-.550,-.870],[1,-.700,-.700],
];
function edge(v:number,column:number){
 let i=0;while(i<stations.length-2&&v>stations[i+1][0])i++;
 const slope=(a:number,b:number)=>(stations[b][column]-stations[a][column])/(stations[b][0]-stations[a][0]);
 const tangent=(k:number)=>{
  if(k===0)return slope(0,1);if(k===stations.length-1)return slope(k-1,k);
  const a=slope(k-1,k),b=slope(k,k+1);return a*b<=0?0:2*a*b/(a+b);
 };
 const h=stations[i+1][0]-stations[i][0],u=(v-stations[i][0])/h;
 return (2*u**3-3*u*u+1)*stations[i][column]+(u**3-2*u*u+u)*h*tangent(i)
  +(-2*u**3+3*u*u)*stations[i+1][column]+(u**3-u*u)*h*tangent(i+1);
}
export function finProfile(depth:number){
 const v=T.MathUtils.clamp(depth,0,1);
 return {leading:edge(v,1)*THRUSTER_TEMPLATE.base,trailing:edge(v,2)*THRUSTER_TEMPLATE.base};
}
/** sideSign=0: symmetric centre; +/-1: flat inside and foiled outside. */
export function createThrusterFinGeometry(sideSign:number){
 const p:number[]=[],uv:number[]=[],idx:number[]=[],rows=64,cols=32;
 for(let side=0;side<2;side++)for(let r=0;r<=rows;r++){
  const v=r/rows,profile=finProfile(v);
  for(let j=0;j<=cols;j++){
   const u=j/cols;
   const half=Math.max(0,5*THRUSTER_TEMPLATE.thickness*(.2969*Math.sqrt(u)-.126*u-.3516*u*u+.2843*u**3-.1036*u**4)*Math.sqrt(1-v));
   const z=sideSign===0?(side===0?half:-half):sideSign>0?(side===0?2*half:0):(side===0?0:-2*half);
   p.push(T.MathUtils.lerp(profile.leading,profile.trailing,u),-THRUSTER_TEMPLATE.height*v,z);uv.push(u,v);
  }
 }
 const sheet=(rows+1)*(cols+1);
 for(let side=0;side<2;side++)for(let r=0;r<rows;r++)for(let j=0;j<cols;j++){
  const a=side*sheet+r*(cols+1)+j,b=a+cols+1;
  if(side===0)idx.push(a,a+1,b,a+1,b+1,b);else idx.push(a,b,a+1,a+1,b,b+1);
 }
 // Close the root inside its single long fin box; no winglets or tip plates.
 for(let j=0;j<cols;j++)idx.push(j,sheet+j,j+1,j+1,sheet+j,sheet+j+1);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
 g.computeVertexNormals();g.computeBoundingBox();return g;
}
