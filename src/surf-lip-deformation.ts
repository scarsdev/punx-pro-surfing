export type LipDeformationImpact={
 /** Surface point and outward surface normal in the mesh frame. */
 center:readonly number[];
 normal:readonly number[];
 /** Seconds since intersection; strength is clamped to [0, 1]. */
 age:number;
 strength:number;
};
export type MutableLipPoint=[number,number,number];
export const LIP_DEFORMATION_LIFETIME=1.1;
export const LIP_DEFORMATION_CREST_RADIUS=2;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};

/** Concentrate existing mesh rows around the hit before sampling the base
 * wave. This is a monotone reparameterization, not a water displacement:
 * it adds local silhouette detail without adding vertices or folding cells.
 */
export function refineLipSampleX(x:number,impact:LipDeformationImpact):number{
 const age=impact.age,strength=clamp(impact.strength),d=x-impact.center[0];
 if(!(age>0&&age<LIP_DEFORMATION_LIFETIME&&strength>0&&Math.abs(d)<12))return x;
 const q=d/12,edge=1-q*q;
 const envelope=strength*smooth(0,.06,age)*(1-smooth(.8,LIP_DEFORMATION_LIFETIME,age));
 // Its derivative is >= 1-.88*envelope, even at maximum compression.
 return impact.center[0]+d*(1-.88*edge*edge*edge*envelope);
}

/** Displace the existing lip mesh, without changing its lower riding face.
 * Pass the same coordinate frame for the point, impact center and normal.
 * `out` may alias `p`; supplying it avoids all per-vertex allocation. The
 * caller recomputes normals after applying this to a mesh's base vertices.
 */
export function deformLipSurface(p:readonly number[],u:number,impact:LipDeformationImpact,out:MutableLipPoint=[0,0,0]):MutableLipPoint{
 const px=p[0],py=p[1],pz=p[2];out[0]=px;out[1]=py;out[2]=pz;
 const age=impact.age,strength=clamp(impact.strength);
 if(!(age>0&&age<LIP_DEFORMATION_LIFETIME&&strength>0&&u>2/7&&u<.82))return out;
 const dx=px-impact.center[0],dy=py-impact.center[1],dz=pz-impact.center[2];
 const x=dx/LIP_DEFORMATION_CREST_RADIUS,y=dy/2.2,z=dz/2.2,r2=x*x+y*y+z*z;
 if(!(r2<1))return out;
 const nx=impact.normal[0],ny=impact.normal[1],nz=impact.normal[2],length=Math.hypot(nx,ny,nz);
 if(!(length>1e-8&&Number.isFinite(length)&&Number.isFinite(strength)))return out;
 const normalX=nx/length,normalY=ny/length,normalZ=nz/length;
 // Cubic compact support gives zero displacement, slope and curvature at
 // the patch edge. Both roof sides receive the same coherent water reaction.
 const edge=1-r2,patch=edge*edge*edge;
 // The outer crown is u=5/7, a common board-through-lip contact. Keep its
 // full reaction and taper just beyond it into the nearby back shoulder.
 const lipBand=smooth(2/7,2/7+.04,u)*(1-smooth(.78,.82,u));
 const envelope=strength*patch*lipBand;
 // The rider first pulls the top of the sheet inward, like a diver entering
 // water. Let that cavity refill before a smaller delayed rebound erupts.
 const cavity=smooth(0,.07,age)*(1-smooth(.14,.35,age));
 const rebound=smooth(.23,.34,age)*(1-smooth(.42,.70,age));
 const warble=smooth(.29,.40,age)*(1-smooth(.50,LIP_DEFORMATION_LIFETIME,age));
 const skew=1+.10*x-.07*z;
 const wave=Math.sin((age-.29)*17.5-x*3.1+z*1.35)*.075*Math.exp(-Math.max(0,age-.29)*2.8)*warble;
 const displaced=envelope*((-.94*cavity+.24*rebound)*skew+wave);
 // Water converges into the entry, then spreads slightly during refill.
 // Subtract its normal projection to keep the sideways motion tangential.
 const dot=dx*normalX+dy*normalY+dz*normalZ;
 const spread=envelope*(-.055*cavity+.06*rebound+.025*wave);
 out[0]=px+normalX*displaced+(dx-normalX*dot)*spread;
 out[1]=py+normalY*displaced+(dy-normalY*dot)*spread;
 out[2]=pz+normalZ*displaced+(dz-normalZ*dot)*spread;
 return out;
}
