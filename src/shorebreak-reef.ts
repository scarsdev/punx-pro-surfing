import * as T from 'three';
import {brkStageJS,type BreakerStage} from './vendor/shorebreak/stage';
import {computeVertexNormalsFast} from './fast-normals';

/** Adapted from ShoreBreak's breaker.js profile and ballistic lip. This is an
 * authored reef breaker layered over our spectral sea, not a fluid solver.
 * Local impact times travel along the existing reef; the reef itself never turns. */
const clamp=T.MathUtils.clamp, smooth=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b);
export function breakerElevation(g:BreakerStage,q:number){
 if(q<0)return g.ya/Math.cosh(q/g.lb)**2;
 if(q>g.lf)return g.yt*Math.exp(-(((q-g.lf)/1.5)**2));
 const u=clamp(q/g.lf,0,1),cosine=.5+.5*Math.cos(Math.PI*u);
 const steep=u<g.uw?g.hw+(1-g.hw)*Math.pow(Math.max(0,1-(u/g.uw)**g.p),1/g.p):g.hw*Math.pow((1-u)/Math.max(.001,1-g.uw),g.m);
 return g.yt+(g.ya-g.yt)*T.MathUtils.lerp(cosine,steep,g.st);
}
/** x/y pairs below are shoreward distance and elevation, scaled from Href=.45m. */
export function breakerLip(tn:number,g:BreakerStage,s:number,u:number):[number,number]{
 const born=smooth(-.42,-.36,tn),rs=Math.sqrt(s),release=brkStageJS(-.33);
 const rx=g.za*s+T.MathUtils.lerp(.02,.10,smooth(-.42,-.28,tn))*s,ry=g.ya*s-.0375*s;
 let tx:number,ty:number,vx=1.5*rs,vy=-.3*rs;
 if(tn<-.33){const f=smooth(-.42,-.33,tn);tx=g.za*s+T.MathUtils.lerp(.03,.17,f)*s;ty=g.ya*s+T.MathUtils.lerp(-.06,-.043,f)*s;}
 else {const flight=Math.min((tn+.33)*rs,.33*rs);vx=1.05*rs;vy=-.10*rs-9.81*flight;tx=(release.za+.17)*s+vx*flight;ty=(release.ya-.043)*s-.10*rs*flight-4.905*flight*flight;}
 const dx=tx-rx,dy=ty-ry,len=Math.max(.0001,Math.hypot(dx,dy)),vl=Math.hypot(vx,vy),hx=dx/len+vx/vl,hy=dy/len+vy/vl,hl=Math.max(.0001,Math.hypot(hx,hy));
 const p1=rx+.45*Math.max(dx,.02*s)+.1*len,p2x=tx-hx/hl*.35*len,p2y=ty-hy/hl*.35*len;
 const v=1-u;
 return [v*v*v*rx+3*v*v*u*p1+3*v*u*u*p2x+u*u*u*tx,ry+(3*v*u*u*(p2y-ry)+u*u*u*(ty-ry))*born];
}
export interface ReefBreakerOptions {
 xMin:number;xMax:number;sets?:number;height:number;period?:number;peelSpeed?:number;
 seaLevel:number;material:T.Material;
 /** Existing reef angle in venue-local coordinates. out is reused per vertex. */
 place:(x:number,across:number,set:number,out:T.Vector3)=>void;
}
export function createShoreBreakReef(options:ReefBreakerOptions){
 const root=new T.Group();root.name='ShoreBreak staged reef breakers';root.userData.waterModel='shorebreak-stages-ballistic-lip';
 const nx=256,back=18,front=20,tail=12,lip=12,body=back+front+tail+1,stride=body+lip+1;
 const meshes:T.Mesh<T.BufferGeometry,T.Material>[]=[],point=new T.Vector3();
 for(let set=0;set<(options.sets??2);set++){
  const geo=new T.BufferGeometry(),count=(nx+1)*stride,indices:number[]=[];
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('foamAmount',new T.BufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage));
  for(let i=0;i<nx;i++)for(let j=0;j<stride-1;j++){if(j===body-1)continue;const a=i*stride+j,b=a+stride;indices.push(a,b,a+1,a+1,b,b+1);}
  geo.setIndex(indices);const mesh=new T.Mesh(geo,options.material);mesh.frustumCulled=false;mesh.name=`ShoreBreak reef set ${set+1}`;meshes.push(mesh);root.add(mesh);
 }
 let last=-Infinity,disposed=false;
 function update(time:number){if(disposed||!Number.isFinite(time)||Math.floor(time*30)===last)return;last=Math.floor(time*30);
  const period=options.period??48,s=options.height/.56,rs=Math.sqrt(s),speed=options.peelSpeed??19;
  meshes.forEach((mesh,set)=>{const pos=mesh.geometry.attributes.position,foam=mesh.geometry.attributes.foamAmount;
   for(let i=0;i<=nx;i++){
    const x=T.MathUtils.lerp(options.xMin,options.xMax,i/nx),edge=smooth(0,.08,i/nx)*(1-smooth(.9,1,i/nx));
    const elapsed=time+period*.22-set*period*.48-(x-options.xMin)/speed;
    const tn=(((elapsed+period/2)%period+period)%period-period/2)/rs;
    const g=brkStageJS(tn),fade=smooth(-4,-2,tn)*(1-smooth(2,3,tn))*edge;
    const lipFade=smooth(-.42,-.36,tn)*(1-smooth(-.03,.13,tn))*fade;
    const broken=smooth(-.16,.12,tn),age=smooth(.1,2.6,tn),bore=Math.max(0,tn)*2.8;
    const put=(j:number,q:number,y:number,f:number)=>{options.place(x,q,set,point);const k=i*stride+j;pos.setXYZ(k,point.x,options.seaLevel+.025+y,point.z);foam.setX(k,clamp(f,0,1));};
    for(let j=0;j<body;j++){
     const q=j<=back?T.MathUtils.lerp(-7,0,j/back):j<=back+front?g.lf*((j-back)/front)**1.6:T.MathUtils.lerp(g.lf,8,(j-back-front)/tail);
     const h=breakerElevation(g,q)*s*fade,roll=Math.exp(-(((q-bore-.35)/(.38+age*.9))**2))*broken*(1-age);
     const trail=smooth(-.12,.35,q)*(1-smooth(bore+.5,bore+2.5,q));
     const fresh=Math.exp(-(((q-g.lf*.07)/.11)**2))*g.st*(1-broken)*.14;
     put(j,(g.za+q)*s,h+roll*.18*s*fade,(fresh+broken*trail*(1-age)*.9+roll*.55)*fade);
    }
    for(let j=0;j<=lip;j++){
     const u=j/lip,[q,y]=breakerLip(clamp(tn,-.42,.13),g,s,u);
     // Collapse inactive ribbon into the face, preventing a detached sheet at reset.
     put(body+j,T.MathUtils.lerp(g.za*s,q,lipFade),T.MathUtils.lerp(g.ya*s*fade,y*fade,lipFade),lipFade*(.24+.7*smooth(.5,1,u)));
    }
   }
   pos.needsUpdate=true;foam.needsUpdate=true;computeVertexNormalsFast(mesh.geometry);
  });
 }
 update(0);
 return {root,update,setMaterial(material:T.Material){meshes.forEach(m=>m.material=material);},invalidate(){last=-Infinity;},dispose(){if(disposed)return;disposed=true;meshes.forEach(m=>m.geometry.dispose());root.removeFromParent();}};
}
