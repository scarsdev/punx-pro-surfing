import * as T from 'three';

/** Loose boardshorts for any standing skinned body (the roster's and
 * the anatomy pilot's): the waistband and seat ride the hips; each leg is cloth, hanging
 * from the crotch to just below the knee, falling onto the thigh and knee
 * under gravity and swinging with the body. Measured in the rig's rest pose as
 * fractions of the thigh (hip joint to knee). It replaced a garment
 * shrink-wrapped to the skin (it read as compression tights) and then a rigid
 * tube carried by the thigh (it read as stiff), then cloth held to that
 * tube's flared shape (it still stood out from the leg like a cone). */
export const BOARDSHORTS={
 /** Waistband top and the crotch, above / below the hip joints, and the hem below the knees. */
 waist:.26,band:.1,crotch:.17,hem:.13,
 rings:22,segments:28,
 /** Room between skin and fabric: snug at the waistband, opening to a loose hem. */
 easeWaist:.006,easeHem:.03,
 /** The least room round a leg below the crotch. */
 easeLeg:.02,
 /** How fast the leg may narrow ring to ring at rest (m): cut straight off the seat and thigh. */
 taper:.005,
 /** Cloth: substep, constraint passes, velocity kept per substep, and stiffness along, across and against bending. */
 step:1/120,passes:5,damping:.985,stretch:1,shear:.3,bend:.035,
 /** The hem band's stiffness across and against bending. */
 hemShear:.8,hemBend:.45,
 /** Share of a link's stiffness kept when it is squeezed shorter: fabric
  * gathers rather than holding its length (holding it, the front of the hip
  * bowed out into a puff whenever the thigh came up). The hem band keeps
  * more. */
 gather:.12,hemGather:.5,
 /** Skin clearance for the fabric (m), the share of a limb's skin inside its
  * collision capsule, and how much a touching cloth point keeps sliding. */
 clearance:.006,limbFill:.65,friction:.6,
 /** How far a leg point may hang from where the thigh would carry it (m):
  * close under the crotch, where the leg eases out of the seat, and wide at
  * the hem, room to drape but never for the leg to pass through the cloth. */
 tetherCrotch:.008,tetherHem:.11,
 /** Held closer than this (m), a point just follows its hold: no leash or
  * limb collision (the thighs' capsules are fat with hip at the top and
  * pushed the top of each leg out into a shelf). */
 looseFrom:.03,
 /** Below that, only a loose leash round the leg: how far (m) beyond the
  * thigh or shin's surface a point may hang, so gravity drapes it onto the
  * leg but it can never slip off. */
 leash:.06,
 /** How far the skin under the hanging legs is drawn in toward the bone (m), so it never shows through. */
 tuck:.012,
 /** The hem's thickness, turned in at the edge. */
 hemInset:.006,
 /** At the back of the hem, the share carried by the calf (it rides down the calf rather than folding behind the knee). */
 calfRide:.6,
};
const ARM=/clavicle|arm|hand|thumb|index|middle|ring|pinky|neck|head/i;
const smooth=(a:number,b:number,x:number)=>{const t=T.MathUtils.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
type Skin={p:T.Vector3;bones:number[];weights:number[]};
/** A tapered capsule round a bone, radii measured from its own skin at rest. */
type Limb={from:number;to:number;radii:number[]};

/** Cut boardshorts for a skinned body in its rest pose: one tube per leg, each
 * running up over its own half of the hips and past the middle (the two
 * overlap down the front and back like the seams of the real thing). Vertex
 * colours carry a slightly darker waistband and hem, as multipliers of the
 * material's colour (a lighter side panel cut off hard under the waistband
 * and made the leg read as a separate lump). Call `update` after every pose
 * (bones in their unmirrored world frame) and `settle` when a pose is first
 * shown. `under` are garments the body was cut away beneath (the anatomy pilot's own
 * tight shorts): they stand in for the missing skin, and the waistband rises
 * to cover the cut. */
export function fitBoardshorts(body:T.SkinnedMesh,material:T.Material,under:T.SkinnedMesh[]=[]){
 let top:T.Object3D=body;while(top.parent)top=top.parent;top.updateMatrixWorld(true);
 const bones=body.skeleton.bones,boneIndex=(name:string)=>{const i=bones.findIndex(b=>b.name===name);if(i<0)throw new Error(`Boardshorts need the ${name} bone`);return i;};
 const at=(i:number)=>bones[i].getWorldPosition(new T.Vector3());
 const thighs=[boneIndex('thigh_l'),boneIndex('thigh_r')],calves=[boneIndex('calf_l'),boneIndex('calf_r')],feet=[boneIndex('foot_l'),boneIndex('foot_r')];
 const hips=thighs.map(at),knees=calves.map(at),mid=at(boneIndex('pelvis')).x;
 const hipY=(hips[0].y+hips[1].y)/2,kneeY=(knees[0].y+knees[1].y)/2,thigh=hipY-kneeY;
 // The skin at rest, world space, without the arms (the anatomy pilot rests in an A pose).
 const surface:Skin[]=[],v=new T.Vector3();let coverTop=-Infinity;
 for(const mesh of [body,...under]){
  const geometry=mesh.geometry,joints=geometry.getAttribute('skinIndex'),weights=geometry.getAttribute('skinWeight'),count=geometry.getAttribute('position').count;
  // Same joints by name (a garment may list them in another order).
  const remap=mesh.skeleton.bones.map(b=>bones.findIndex(o=>o.name===b.name));
  for(let i=0;i<count;i++){
   const ids=[0,1,2,3].map(k=>remap[joints.getComponent(i,k)]),ws=[0,1,2,3].map(k=>weights.getComponent(i,k));
   if(ids.some((b,k)=>b<0&&ws[k]>0))continue;
   if(ids.reduce((sum,b,k)=>sum+(b>=0&&ARM.test(bones[b].name)?ws[k]:0),0)>.2)continue;
   mesh.getVertexPosition(i,v);mesh.applyBoneTransform(i,v);v.applyMatrix4(mesh.matrixWorld);
   if(mesh!==body)coverTop=Math.max(coverTop,v.y);
   surface.push({p:v.clone(),bones:ids.map(b=>Math.max(b,0)),weights:ws});
  }
 }
 const C=BOARDSHORTS,waistY=Math.max(hipY+C.waist*thigh,coverTop+.004),crotchY=hipY-C.crotch*thigh,hemY=kneeY-C.hem*thigh;
 const skin=surface.filter(o=>o.p.y>hemY-.08&&o.p.y<waistY+.05),legSkin=surface.filter(o=>o.p.y>kneeY-.35*thigh&&o.p.y<hipY+.1);
 const dominant=(o:Skin)=>o.bones[o.weights.indexOf(Math.max(...o.weights))];
 // Each thigh and shin as a tapered capsule the fabric falls against.
 const limbs:Limb[]=[];
 for(const [from,to] of [[thighs[0],calves[0]],[thighs[1],calves[1]],[calves[0],feet[0]],[calves[1],feet[1]]]){
  const a=at(from),b=at(to),ab=b.clone().sub(a),length2=ab.lengthSq(),bins:number[][]=[[],[],[],[],[],[]];
  for(const o of legSkin){if(dominant(o)!==from)continue;const t=T.MathUtils.clamp(o.p.clone().sub(a).dot(ab)/length2,0,1);bins[Math.min(5,Math.floor(t*6))].push(a.clone().addScaledVector(ab,t).distanceTo(o.p));}
  const radii=bins.map(d=>{d.sort((p,q)=>p-q);return d.length?d[Math.floor(d.length*C.limbFill)]:NaN;});
  for(let k=0;k<6;k++)if(!Number.isFinite(radii[k]))radii[k]=radii.find(Number.isFinite)??.05;
  // The top of a thigh's skin takes in the hip and seat: no fatter than the leg below it.
  for(let k=0;k<2;k++)radii[k]=Math.min(radii[k],radii[2]*1.08);
  limbs.push({from,to,radii});
 }
 const levels:number[]=[waistY,waistY-C.band*thigh];
 for(let k=1;k<=C.rings;k++)levels.push(T.MathUtils.lerp(levels[1],hemY,k/C.rings));
 const spacing=(levels[1]-hemY)/C.rings,N=C.segments;
 // Simulation points (one per ring and bearing), their rest shape, and how
 // the waistband ones follow the skin.
 const rest:number[]=[],colours:number[]=[],index:number[]=[],free:boolean[]=[];
 // The hem's turned-in edge isn't simulated: it is placed inside the hem
 // every step (as cloth it worked out through the outside and read as torn).
 const lining:({source:number;up:number}|undefined)[]=[];
 // The waistband points' bones, and each leg point's tether: where the thigh
 // (and, at the back of the hem, the calf) would carry it, and how far from
 // there it may hang.
 const follow:{bone:number;w:number;local:T.Vector3}[][]=[],reach:number[]=[],legOf:number[]=[],links:[number,number,number,number,number][]=[];
 const carried=(world:T.Vector3,mix:[number,number][])=>mix.filter(([,w])=>w>0).map(([bone,w])=>({bone,w,local:world.clone().applyMatrix4(bones[bone].matrixWorld.clone().invert())}));
 for(const [sideIndex,s] of [1,-1].entries()){
  const hip=hips[sideIndex],knee=knees[sideIndex],side=skin.filter(o=>(o.p.x-mid)*s>-.004);
  // The tube's axis: down the thigh bone below the hip joint, straight up above it.
  const centre=(y:number)=>{if(y>=hip.y)return new T.Vector2(mid+(hip.x-mid)*.92,hip.z);const t=(hip.y-y)/(hip.y-knee.y);return new T.Vector2(T.MathUtils.lerp(hip.x,knee.x,t),T.MathUtils.lerp(hip.z,knee.z,t));};
  // Radius per ring and bearing (0 outward, a quarter turn to the front, a half to the middle).
  const radii:number[][]=levels.map((y,k)=>{
   const c=centre(y),r=new Array<number>(N).fill(NaN),slab=k<2?.018:spacing*.8;
   for(const o of side){
    if(Math.abs(o.p.y-y)>slab)continue;
    const dx=(o.p.x-c.x)*s,dz=o.p.z-c.y,j=Math.round((Math.atan2(dz,dx)+Math.PI*2)/(Math.PI*2)*N)%N,d=Math.hypot(dx,dz);
    if(!(d<=r[j]))r[j]=d;
   }
   // Empty bearings take their neighbours' (linearly round the ring).
   const known=r.map((d,j)=>Number.isFinite(d)?j:-1).filter(j=>j>=0);
   if(!known.length)throw new Error('Boardshorts found no skin at a ring');
   for(let j=0;j<N;j++)if(!Number.isFinite(r[j])){
    const after=known.find(q=>q>j)??known[0]+N,before=[...known].reverse().find(q=>q<j)??known[known.length-1]-N;
    r[j]=T.MathUtils.lerp(r[(before+N)%N],r[after%N],(j-before)/(after-before));
   }
   // Above the crotch the half-body is open toward the middle: carry the
   // fabric across the centre line there, a little past the crotch itself
   // (the two legs overlap there like the gusset, no skin between them).
   // It stops at the body's own front and back at this height (the lower back, the tailbone and the seat behind):
   // carried on to the centre line along a bearing running back, it stood up to 20 cm off the back, a shelf over
   // the seat with the waistband's inside showing (user, Oct 2026: "align with the tailbone ... skin tight around
   // the waist").
   const fill=smooth(crotchY-.045,crotchY+.02,y),toMiddle=Math.abs(c.x-mid)+.012;
   let zBack=Infinity,zFront=-Infinity;
   for(const o of skin){if(Math.abs(o.p.y-y)>slab||Math.abs(o.p.x-mid)>.07)continue;zBack=Math.min(zBack,o.p.z);zFront=Math.max(zFront,o.p.z);}
   for(let j=0;j<N;j++){
    const a=j/N*Math.PI*2,cos=Math.cos(a),sin=Math.sin(a);if(cos>=-.2)continue;
    let target=Math.min(toMiddle/-cos,.2);
    if(sin<-.05&&Number.isFinite(zBack))target=Math.min(target,(c.y-zBack)/-sin);
    if(sin>.05&&Number.isFinite(zFront))target=Math.min(target,(zFront-c.y)/sin);
    r[j]=Math.max(r[j],T.MathUtils.lerp(r[j],target,fill));
   }
   // Soften the muscle under it.
   for(let pass=0;pass<2;pass++){const copy=[...r];for(let j=0;j<N;j++)r[j]=copy[(j+N-1)%N]*.25+copy[j]*.5+copy[(j+1)%N]*.25;}
   const q=(waistY-y)/(waistY-hemY),ease=Math.max(T.MathUtils.lerp(C.easeWaist,C.easeHem,q),y<crotchY?C.easeLeg:0);for(let j=0;j<N;j++)r[j]+=ease;
   return r;
  });
  // Each leg cut to its own thigh (carried down from the hips, the legs came
  // out as wide as half the seat and ballooned under the waistband).
  for(let k=1;k<levels.length;k++)if(levels[k-1]<crotchY-.02)for(let j=0;j<N;j++)radii[k][j]=Math.max(radii[k][j],radii[k-1][j]-C.taper*(levels[k-1]-levels[k])/spacing);
  for(let k=2;k<levels.length-1;k++)radii[k]=radii[k].map((r,j)=>radii[k-1][j]*.25+r*.5+radii[k+1][j]*.25);
  // Rings: the waistband's inner face, the outside from the waistband to the
  // hem, and the hem's turned-in edge.
  const last=levels.length-1;
  const rings:{y:number;axis:number;radius:(j:number)=>number;colour:number;up?:number}[]=[
   {y:waistY-.025,axis:waistY,radius:j=>radii[0][j]-.006,colour:.7},
   ...levels.map((y,k)=>({y,axis:y,radius:(j:number)=>radii[k][j]+(k<2?.002:0),colour:k<2?.82:k===last?.9:1})),
   {y:hemY,axis:hemY,radius:j=>radii[last][j]-C.hemInset,colour:.7,up:0},
  ];
  const base=rest.length/3,hemRing=base+(levels.length)*N;
  for(const [k,ring] of rings.entries()){
   const c=centre(ring.axis),y=ring.y;
   for(let j=0;j<N;j++){
    const a=j/N*Math.PI*2,r=ring.radius(j),world=new T.Vector3(c.x+Math.cos(a)*r*s,y,c.y+Math.sin(a)*r);
    // Fixed to the body above a line running from the hip joint on the
    // outside down to the crotch on the inside, like the front and seat
    // panels of the real thing; cloth below. (Fixed level to the crotch, the
    // seat ended in a hard ledge where the legs fell away from it; level at
    // the hips, the two legs parted in a notch down the front.)
    const pinLine=T.MathUtils.lerp(hipY+.015,crotchY-.005,(1-Math.cos(a))/2),pinned=y>=pinLine&&k<=levels.length;
    rest.push(world.x,world.y,world.z);free.push(!pinned&&ring.up===undefined);lining.push(ring.up===undefined?undefined:{source:hemRing+j,up:ring.up});
    colours.push(ring.colour);
    // Where each point sits on the body: the skin under it, easing onto the
    // thigh toward the crotch, and at the back of the hem partly onto the calf
    // (a world-space linear blend of the bones). The waistband and hips are
    // fixed there; the rest is held ever more loosely down the leg.
    legOf.push(sideIndex);
    if(ring.up!==undefined){follow.push([]);reach.push(0);continue;}
    let near=side[0],best=Infinity;for(const o of side){const d=o.p.distanceToSquared(world);if(d<best){best=d;near=o;}}
    const mix=new Map<number,number>(),add=(b:number,w:number)=>{if(w>0)mix.set(b,(mix.get(b)??0)+w);};
    const ride=smooth(hipY+.03,crotchY-.06,y),calf=C.calfRide*smooth(kneeY+.04,hemY,y)*Math.max(0,-Math.sin(a));
    for(let q=0;q<4;q++)add(near.bones[q],near.weights[q]*(1-ride));
    add(thighs[sideIndex],ride*(1-calf));add(calves[sideIndex],ride*calf);
    const top4=[...mix].sort((p,q)=>q[1]-p[1]).slice(0,4),total=top4.reduce((sum,[,w])=>sum+w,0);
    follow.push(carried(world,top4.map(([bone,w])=>[bone,w/total])));
    reach.push(pinned?0:T.MathUtils.lerp(C.tetherCrotch,C.tetherHem,smooth(.05,.6,T.MathUtils.clamp((pinLine-y)/(pinLine-hemY),0,1))));
   }
   if(k){
    const a0=base+(k-1)*N,a1=base+k*N;
    for(let j=0;j<N;j++){const j1=(j+1)%N;index.push(a0+j,a1+j,a0+j1,a0+j1,a1+j,a1+j1);}
   }
  }
  // Cloth links within the tube: along and round the rings, across the
  // diagonals and, softly, every other point against bending. The stitched
  // hem band holds its line (soft as the rest, it crumpled and read as torn).
  const R=rings.length,id=(k:number,j:number)=>base+k*N+(j+N)%N,band=levels.length-2;
  for(let k=0;k<R;k++)for(let j=0;j<N;j++){
   const hem=k>=band,bend=hem?C.hemBend:C.bend,shear=hem?C.hemShear:C.shear,gather=hem?C.hemGather:C.gather;
   const add=(a:number,b:number,stiffness:number)=>{if((free[a]||free[b])&&!lining[a]&&!lining[b])links.push([a,b,0,stiffness,gather]);};
   add(id(k,j),id(k,j+1),C.stretch);add(id(k,j),id(k,j+2),bend);
   if(k+1<R){add(id(k,j),id(k+1,j),C.stretch);add(id(k,j),id(k+1,j+1),shear);add(id(k,j+1),id(k+1,j),shear);}
   if(k+2<R)add(id(k,j),id(k+2,j),bend);
  }
 }
 const points=free.length,p=new Float32Array(rest),prev=new Float32Array(rest),target=new Float32Array(points*3),from=new Float32Array(points*3);
 // Links flat in typed arrays (the solver's inner loop): ends, rest length, stiffness.
 const linkA=Int32Array.from(links,l=>l[0]),linkB=Int32Array.from(links,l=>l[1]),linkStiff=Float32Array.from(links,l=>l[3]),linkGather=Float32Array.from(links,l=>l[4]),moving=Uint8Array.from(free,f=>+f);
 const linkLength=Float32Array.from(links,([a,b])=>Math.hypot(rest[b*3]-rest[a*3],rest[b*3+1]-rest[a*3+1],rest[b*3+2]-rest[a*3+2]));
 // Render mesh: the seam point repeated per ring so the woven texture wraps.
 const ringCount=points/N,rendered=ringCount*(N+1),renderIndex:number[]=[],renderUv:number[]=[],renderColour:number[]=[];
 const unique=(r:number)=>Math.floor(r/(N+1))*N+(r%(N+1))%N;
 for(let r=0;r<rendered;r++){const u=unique(r),j=r%(N+1),c=colours[u];renderColour.push(c,c,c);renderUv.push(j/N*2,(waistY-rest[u*3+1])/(waistY-hemY)*1.6);}
 // Where each point lies on the side panel's fabric (m, at rest): round
 // the ring from the outside line (+ toward the front), and down from the
 // waistband's lower edge. It travels with the cloth, so the print folds
 // and swings with it.
 const bandY=levels[1],panel:number[]=[];
 for(let ring=0;ring<ringCount;ring++){
  const at0=ring*N,across=new Array<number>(N).fill(0),gap=(a:number,b:number)=>Math.hypot(rest[b*3]-rest[a*3],rest[b*3+1]-rest[a*3+1],rest[b*3+2]-rest[a*3+2]);
  for(let j=1;j<=N/2;j++)across[j]=across[j-1]+gap(at0+j-1,at0+j);
  for(let j=N-1;j>N/2;j--)across[j]=(j===N-1?0:across[j+1])-gap(at0+(j+1)%N,at0+j);
  for(let j=0;j<=N;j++)panel.push(j===N?0:across[j],bandY-rest[(at0+j%N)*3+1]);
 }
 for(let t=0;t<index.length;t+=3){
  // Map each triangle onto the rendered ring copies, using the seam copy on the far side.
  const tri=[index[t],index[t+1],index[t+2]].map(u=>({ring:Math.floor(u/N),j:u%N}));
  const wraps=tri.some(o=>o.j===N-1)&&tri.some(o=>o.j===0);
  for(const o of tri)renderIndex.push(o.ring*(N+1)+(wraps&&o.j===0?N:o.j));
 }
 const shorts=new T.BufferGeometry(),position=new T.Float32BufferAttribute(new Float32Array(rendered*3),3);
 shorts.setAttribute('position',position);shorts.setAttribute('uv',new T.Float32BufferAttribute(renderUv,2));shorts.setAttribute('color',new T.Float32BufferAttribute(renderColour,3));shorts.setAttribute('panel',new T.Float32BufferAttribute(panel,2));shorts.setIndex(renderIndex);
 const mesh=new T.Mesh(shorts,material);mesh.name='Boardshorts';mesh.frustumCulled=false;top.add(mesh);
 const toLocal=new T.Matrix4(),w=new T.Vector3(),q=new T.Vector3();
 const capsule=limbs.map(()=>({a:new T.Vector3(),ab:new T.Vector3(),length2:1}));
 /** The waistband's targets, the legs' tethers and the limb capsules from the current bones. */
 function track(){
  for(let i=0;i<points;i++){
   const f=follow[i];w.set(0,0,0);
   for(const b of f)w.addScaledVector(q.copy(b.local).applyMatrix4(bones[b.bone].matrixWorld),b.w);
   target[i*3]=w.x;target[i*3+1]=w.y;target[i*3+2]=w.z;
  }
  limbs.forEach((limb,k)=>{const c=capsule[k];c.a.setFromMatrixPosition(bones[limb.from].matrixWorld);c.ab.setFromMatrixPosition(bones[limb.to].matrixWorld).sub(c.a);c.length2=Math.max(c.ab.lengthSq(),1e-6);});
 }
 function collide(i:number){
  const x=i*3;let touched=false;
  // Held loosely near where the thigh would carry it.
  w.set(p[x]-target[x],p[x+1]-target[x+1],p[x+2]-target[x+2]);const off=w.length();
  if(off>reach[i]){const k=(off-reach[i])/off;p[x]-=w.x*k;p[x+1]-=w.y*k;p[x+2]-=w.z*k;}
  if(reach[i]<C.looseFrom)return;
  // On a loose leash round its own thigh and shin: free to fall onto the leg
  // and swing, never off it.
  let nearest=Infinity,limit=0;q.set(0,0,0);
  for(const k of [legOf[i],legOf[i]+2]){
   const c=capsule[k];w.set(p[x]-c.a.x,p[x+1]-c.a.y,p[x+2]-c.a.z);
   const t=T.MathUtils.clamp(w.dot(c.ab)/c.length2,0,1);w.addScaledVector(c.ab,-t);const d=w.length();
   if(d<nearest){nearest=d;q.copy(w);const f=t*5,i0=Math.min(4,Math.floor(f));limit=T.MathUtils.lerp(limbs[k].radii[i0],limbs[k].radii[i0+1],f-i0)+C.leash;}
  }
  if(nearest>limit){q.multiplyScalar((limit-nearest)/nearest);p[x]+=q.x;p[x+1]+=q.y;p[x+2]+=q.z;}
  for(let k=0;k<limbs.length;k++){
   const c=capsule[k];w.set(p[x]-c.a.x,p[x+1]-c.a.y,p[x+2]-c.a.z);
   const t=T.MathUtils.clamp(w.dot(c.ab)/c.length2,0,1);w.addScaledVector(c.ab,-t);
   const f=t*5,i0=Math.min(4,Math.floor(f)),radius=T.MathUtils.lerp(limbs[k].radii[i0],limbs[k].radii[i0+1],f-i0)+C.clearance,d=w.length();
   if(d<radius&&d>1e-6){w.multiplyScalar((radius-d)/d);p[x]+=w.x;p[x+1]+=w.y;p[x+2]+=w.z;touched=true;}
  }
  // Fabric on the skin drags along with it rather than skating.
  if(touched)for(let a=0;a<3;a++)prev[x+a]=p[x+a]-(p[x+a]-prev[x+a])*C.friction;
 }
 function step(dt:number,blend:number){
  const gravity=-9.81*dt*dt;
  for(let i=0;i<points;i++){
   const x=i*3;
   if(lining[i])continue;
   if(!free[i]){for(let a=0;a<3;a++){const value=from[x+a]+(target[x+a]-from[x+a])*blend;prev[x+a]=p[x+a];p[x+a]=value;}continue;}
   for(let a=0;a<3;a++){const now=p[x+a],velocity=(now-prev[x+a])*C.damping;prev[x+a]=now;p[x+a]=now+velocity+(a===1?gravity:0);}
  }
  for(let pass=0;pass<C.passes;pass++){
   for(let l=0;l<linkA.length;l++){
    const a=linkA[l],b=linkB[l],ax=a*3,bx=b*3,dx=p[bx]-p[ax],dy=p[bx+1]-p[ax+1],dz=p[bx+2]-p[ax+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d<1e-9)continue;
    const stretch=d-linkLength[l],fa=moving[a]?moving[b]?.5:1:0,fb=moving[b]?moving[a]?.5:1:0,k=stretch/d*linkStiff[l]*(stretch<0?linkGather[l]:1);
    p[ax]+=dx*k*fa;p[ax+1]+=dy*k*fa;p[ax+2]+=dz*k*fa;p[bx]-=dx*k*fb;p[bx+1]-=dy*k*fb;p[bx+2]-=dz*k*fb;
   }
   for(let i=0;i<points;i++)if(free[i])collide(i);
  }
  line();
 }
 const inward=new T.Vector3();
 /** The hem's turned-in edge: just inside each hem point, toward the leg's
  * own axis (smooth point to point, so the edge stays clean through the folds). */
 function line(){
  for(let i=0;i<points;i++){
   const l=lining[i];if(!l)continue;
   const x=l.source*3,above=(l.source-2*N)*3;
   q.set(p[above]-p[x],p[above+1]-p[x+1],p[above+2]-p[x+2]).normalize();
   let nearest=Infinity;
   for(const k of [legOf[i],legOf[i]+2]){
    const c=capsule[k];w.set(p[x]-c.a.x,p[x+1]-c.a.y,p[x+2]-c.a.z);
    const t=T.MathUtils.clamp(w.dot(c.ab)/c.length2,0,1);w.addScaledVector(c.ab,-t);
    if(w.length()<nearest){nearest=w.length();inward.copy(w).negate();}
   }
   inward.addScaledVector(q,-inward.dot(q)).normalize();
   for(let a=0;a<3;a++)p[i*3+a]=prev[i*3+a]=p[x+a]+inward.getComponent(a)*C.hemInset+q.getComponent(a)*l.up;
  }
 }
 function publish(){
  toLocal.copy(top.matrixWorld).invert();
  for(let r=0;r<rendered;r++){const u=unique(r)*3;w.set(p[u],p[u+1],p[u+2]).applyMatrix4(toLocal);position.setXYZ(r,w.x,w.y,w.z);}
  position.needsUpdate=true;shorts.computeVertexNormals();
  // One normal either side of each ring's seam.
  const normals=shorts.getAttribute('normal');
  for(let r=0;r<rendered;r+=N+1){w.fromBufferAttribute(normals,r);q.fromBufferAttribute(normals,r+N);w.add(q).normalize();normals.setXYZ(r,w.x,w.y,w.z);normals.setXYZ(r+N,w.x,w.y,w.z);}
  normals.needsUpdate=true;
 }
 let carry=0;
 /** Advance the cloth to the current pose (dt 0 just follows the waistband). */
 function update(dt:number){
  from.set(target);track();
  if(dt<=0){for(let i=0;i<points;i++)if(!free[i]&&!lining[i])for(let a=0;a<3;a++)p[i*3+a]=prev[i*3+a]=target[i*3+a];line();publish();return;}
  carry=Math.min(carry+Math.min(dt,1/20),1/20);const steps=Math.floor(carry/C.step);carry-=steps*C.step;
  for(let s=1;s<=steps;s++)step(C.step,s/steps);
  publish();
 }
 /** Drop the legs onto the current pose and let them hang still. */
 function settle(seconds=1){
  track();from.set(target);
  // Start each leg carried rigidly by its thigh, then let it fall.
  p.set(target);prev.set(target);line();
  for(let t=0;t<seconds;t+=C.step)step(C.step,1);
  for(let i=0;i<points*3;i++)prev[i]=p[i];carry=0;publish();
 }
 // Draw the skin under the hanging legs in toward the bone (unseen there),
 // so the knee and thigh never show through the cloth as it swings.
 {
  const position=body.geometry.getAttribute('position'),inverse=new T.Matrix3().setFromMatrix4(body.matrixWorld.clone().invert()),closest=new T.Vector3();
  const segments=[[thighs[0],calves[0]],[thighs[1],calves[1]],[calves[0],feet[0]],[calves[1],feet[1]]].map(([a,b])=>({a:at(a),b:at(b),bones:[a,b]}));
  const joints=body.geometry.getAttribute('skinIndex'),weights=body.geometry.getAttribute('skinWeight');
  for(let i=0;i<position.count;i++){
   body.getVertexPosition(i,v);body.applyBoneTransform(i,v);v.applyMatrix4(body.matrixWorld);
   const depth=smooth(hemY+.01,hemY+.05,v.y)*(1-smooth(crotchY,crotchY+.02,v.y));if(depth<=0)continue;
   let best=0;for(let k=1;k<4;k++)if(weights.getComponent(i,k)>weights.getComponent(i,best))best=k;
   const segment=segments.find(o=>o.bones[0]===joints.getComponent(i,best));if(!segment)continue;
   const ab=segment.b.clone().sub(segment.a);closest.copy(segment.a).addScaledVector(ab,T.MathUtils.clamp(v.clone().sub(segment.a).dot(ab)/ab.lengthSq(),0,1));
   const toward=closest.sub(v),d=toward.length();if(d<1e-4)continue;
   toward.multiplyScalar(Math.min(C.tuck,d*.2)*depth/d).applyMatrix3(inverse);
   position.setXYZ(i,position.getX(i)+toward.x,position.getY(i)+toward.y,position.getZ(i)+toward.z);
  }
  position.needsUpdate=true;
 }
 track();from.set(target);settle(.01);
 return {mesh,update,settle,waistY,hemY,kneeY,hipY};
}

/** Side-panel prints, down the outside of each leg from the waistband to the
 * hem, centred a little forward of the outside line (as on the real thing;
 * on the line, the select camera only saw them edge-on). */
export const PANEL_FORWARD=.05;
export const PANEL_STYLES=['solid','twin','pinstripes','chevron','check','diagonal','dots','zigzag','tartan','leopard','camo','hazard','patches'] as const;
export type BoardshortPanel={style:typeof PANEL_STYLES[number];/** Across the leg (m). */width:number;color:T.ColorRepresentation;color2:T.ColorRepresentation;/** The shorts' own cloth in place of black: jean shorts. */cloth?:number;/** That cloth dyed, not denim (the player's pick of colour: shorts-colour.ts). */plain?:boolean};
/** The black the shorts are cut in (a `cloth` is this much lighter, whatever the material's own shade). */
const BLACK_CLOTH=new T.Color(0x141518),RIDE_BLACK_CLOTH=new T.Color(0x2b2e32);
/** Print the side panel on a boardshorts material (the geometry's `panel`
 * attribute from fitBoardshorts); `set` changes the design, not the shader. */
export function printBoardshortPanel(material:T.MeshStandardMaterial){
 const uniforms={panelColor:{value:new T.Color()},panelColor2:{value:new T.Color()},panelWidth:{value:.12},panelStyle:{value:0},panelDenim:{value:0}},black=material.color.clone();
 // (The ride's shorts carry their black in their vertices, under a white material.)
 const reference=black.r>.9?RIDE_BLACK_CLOTH:black.r>0?black:BLACK_CLOTH;
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 panel;varying vec2 vPanel;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPanel=panel;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 panelColor,panelColor2;uniform float panelWidth,panelStyle,panelDenim;varying vec2 vPanel;
float panelHash(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5453);}
float panelBar(float x,float centre,float half_,float aa){return 1.-smoothstep(half_-aa,half_+aa,abs(x-centre));}`).replace('#include <color_fragment>',`#include <color_fragment>
{
 // x: -1..1 across the panel; d: metres down from the waistband.
 float x=(vPanel.x-${PANEL_FORWARD.toFixed(3)})/(panelWidth*.5),d=vPanel.y,aa=max(fwidth(x),.002),da=max(fwidth(d),.0005);
 float band=panelBar(x,0.,1.,aa)*smoothstep(-da,da,d),m=0.;vec3 col=panelColor;int style=int(panelStyle+.5);
 if(style==0){m=band;col=mix(panelColor,panelColor2,panelBar(abs(x),.8,.05,aa));}
 else if(style==1){m=band*max(panelBar(x,-.52,.3,aa),panelBar(x,.52,.3,aa));col=x<0.?panelColor:panelColor2;}
 else if(style==2){float f=abs(fract((x+1.)*2.5)-.5);m=band*(1.-smoothstep(.2-aa*2.5,.2+aa*2.5,f));}
 else if(style==3){float c=fract((d+abs(x)*panelWidth*.45)/.055);m=band*(1.-smoothstep(.5-da*20.,.5+da*20.,c));}
 else if(style==4){float cell=panelWidth/3.;vec2 g=floor(vec2((x+1.)*1.5,d/cell));m=band;col=mod(g.x+g.y,2.)<1.?panelColor:panelColor2;}
 else if(style==5){float c=fract((d+x*panelWidth*.5)/.045);m=band*(1.-smoothstep(.5-da*20.,.5+da*20.,c));}
 else if(style==6){float cell=panelWidth*.42;vec2 q=vec2(x*panelWidth*.5,d)/cell;q.x+=mod(floor(q.y),2.)*.5;vec2 f=fract(q)-.5;m=band*(1.-smoothstep(.3-aa,.3+aa,length(f)));}
 else if(style==7){float z=abs(fract(d/.07)-.5)*4.-1.;m=band*max(panelBar(x,z*.5,.22,aa),max(panelBar(x,-.93,.05,aa),panelBar(x,.93,.05,aa)));col=abs(x)>.85?panelColor2:panelColor;}
 // Tartan: two crossing setts and a fine over-check.
 else if(style==8){vec2 g=vec2(x*panelWidth*.5,d)/.05;float sx=step(.5,fract(g.x)),sy=step(.5,fract(g.y));m=band;col=mix(panelColor*.45,panelColor,(sx+sy)*.5);
  col=mix(col,panelColor2,max(panelBar(fract(g.x+.25),.5,.06,.02),panelBar(fract(g.y+.25),.5,.06,.02)));}
 // Leopard: dark broken rings on the colour.
 else if(style==9){vec2 g=vec2(x*panelWidth*.5,d)/.034;vec2 c=floor(g),f=fract(g)-.5-(vec2(panelHash(c),panelHash(c+7.))-.5)*.4;float r=length(f*vec2(1.,.8+.5*panelHash(c+3.)));
  m=band;col=mix(panelColor,panelColor2,(1.-smoothstep(.3,.36,r))*smoothstep(.13,.19,r)*step(.25,panelHash(c+11.))*step(.12,abs(fract(atan(f.y,f.x)*.48+panelHash(c))-.5)));}
 // Camo: three shades in soft blots.
 else if(style==10){vec2 g=vec2(x*panelWidth*.5,d)*26.;float n=sin(g.x*1.3+sin(g.y*1.7))*sin(g.y*1.1+sin(g.x*2.3))+.4*sin(g.x*3.1+g.y*2.7);m=band;col=n>.35?panelColor2:n<-.3?panelColor*.55:panelColor;}
 // Hazard: fat slanting stripes.
 else if(style==11){float c=fract((d+x*panelWidth*.5)/.09);m=band;col=c<.5?panelColor:panelColor2;}
 // Patches: stitched-on squares of other cloth, askew, down the leg.
 else if(style==12){vec2 g=vec2(x*.5+.5,d/panelWidth/.95);float row=floor(g.y),odd=mod(row,2.);vec2 f=vec2(g.x,fract(g.y))-.5;f.x+=(odd-.5)*.16;float a=(panelHash(vec2(row,3.))-.5)*.5;f=vec2(cos(a)*f.x-sin(a)*f.y,sin(a)*f.x+cos(a)*f.y);
  float box=max(abs(f.x),abs(f.y)),inside=1.-smoothstep(.33,.34,box);m=band*inside*step(.5,d/panelWidth);col=odd>.5?panelColor2:panelColor;
  col=mix(col,vec3(.93,.9,.8),(1.-smoothstep(.02,.03,abs(box-.28)))*step(.5,fract((abs(f.x)>abs(f.y)?f.y:f.x)*9.)));}
 // Denim: a twill's slant and worn, paler thighs.
 if(panelDenim>.5&&d>-.5){float twill=fract((vPanel.x+d)*260.);diffuseColor.rgb*=.86+.22*step(.5,twill);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.02,.5*(1.-smoothstep(.04,.11,abs(vPanel.x-${PANEL_FORWARD.toFixed(3)}+.07)))*smoothstep(.1,.2,d)*(1.-smoothstep(.3,.45,d)));}
 diffuseColor.rgb=mix(diffuseColor.rgb,col,m);
}`);
 };
 material.customProgramCacheKey=()=>'boardshorts-panel';
 return {set(panel:BoardshortPanel){uniforms.panelColor.value.set(panel.color);uniforms.panelColor2.value.set(panel.color2);uniforms.panelWidth.value=panel.width;uniforms.panelStyle.value=PANEL_STYLES.indexOf(panel.style);
  uniforms.panelDenim.value=panel.cloth===undefined||panel.plain?0:1;material.color.copy(black);if(panel.cloth!==undefined)material.color.multiply(new T.Color(panel.cloth)).multiply(new T.Color(1/reference.r,1/reference.g,1/reference.b));}};
}
