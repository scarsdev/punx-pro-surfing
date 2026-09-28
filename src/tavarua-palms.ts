import * as T from 'three';
/** Finer pinnate crowns for the close resort shot; separate from gameplay LODs. */
export function tavaruaPalmGeometry(){
 const top=new T.Vector3(.8,7.8,.2),curve=new T.CatmullRomCurve3([new T.Vector3(),new T.Vector3(.09,2.8,0),new T.Vector3(.4,5.6,.1),top]);
 const trunk=new T.TubeGeometry(curve,22,.13,9,false),vertices:number[]=[];
 function triangle(a:T.Vector3,b:T.Vector3,c:T.Vector3){vertices.push(...a,...b,...c);}
 for(let frond=0;frond<16;frond++){
  const angle=frond*2.39996,f=new T.Vector3(Math.cos(angle),0,Math.sin(angle)),s=new T.Vector3(-f.z,0,f.x),length=3.1+(frond%4)*.26;
  const at=(t:number)=>top.clone().addScaledVector(f,t*length).add(new T.Vector3(0,1.25*Math.sin(t*Math.PI)-t*t*(.9+frond%3*.26),0));
  for(let j=0;j<24;j++){
   const t=j/24,a=at(t),b=at((j+1)/24);
   triangle(a.clone().addScaledVector(s,-.023),b,a.clone().addScaledVector(s,.023));
   if(j<2||j>22)continue;
   for(const side of [-1,1]){
    const tip=at(Math.min(1,t+.14)).addScaledVector(s,side*(.08+.61*Math.sin(t*Math.PI))).add(new T.Vector3(0,-.10-.15*t,0));
    const mid=a.clone().lerp(tip,.6).add(new T.Vector3(0,.04,0));
    triangle(a,mid.clone().addScaledVector(f,.047),tip);triangle(a,tip,mid.clone().addScaledVector(f,-.038));
   }
  }
 }
 const fronds=new T.BufferGeometry();fronds.setAttribute('position',new T.Float32BufferAttribute(vertices,3));fronds.computeVertexNormals();
 const coconuts=new T.SphereGeometry(.25,7,6);coconuts.scale(1,.85,1);coconuts.translate(.8,7.62,.2);
 return {trunk,fronds,coconuts};
}
