import {MESH_LENGTH,boardHasDeckPad,boardFlexAmount,boardLength,boardVisualPoint,type BoardId,type BoardFlexInput} from './surf-quiver';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BOARD,DECK_PAD,DECK_PAD_FOOT_RISE,THRUSTER_FINS,boardDeck,boardBottom,createBoardGeometry,deckPadInner,deckPadOuter,deckPadSurface} from './surf-board';
import {createThrusterFinGeometry,THRUSTER_TEMPLATE} from './surf-fin';

/** Original, dimensioned shortboard asset. All details follow the same hull
 * surface used by feet/grabs; no independent decorative flat board plane. */
export function createSurfBoard(){
 const root=new T.Group();root.name='performance-shortboard';
 const fiberglass=new T.MeshPhysicalMaterial({color:0xf5f3e9,roughness:.27,metalness:0,clearcoat:1,clearcoatRoughness:.19});
 const carbon=new T.MeshPhysicalMaterial({color:0x24292b,roughness:.28,clearcoat:.7});
 const eva=new T.MeshStandardMaterial({color:0x151b1f,roughness:.94});
 const groove=new T.MeshStandardMaterial({color:0x30383b,roughness:1});
 const ink=new T.MeshStandardMaterial({color:0x122c34,roughness:.38});
 const teal=new T.MeshStandardMaterial({color:0x258c91,roughness:.4});
 const silver=new T.MeshStandardMaterial({color:0xa6aaa3,metalness:.55,roughness:.35});
 const stringer=new T.MeshStandardMaterial({color:0xbbaa89,roughness:.45});
 const materials=[fiberglass,carbon,eva,groove,ink,teal,silver,stringer];
 const geometries:T.BufferGeometry[]=[];
 function mesh(g:T.BufferGeometry,m:T.Material,name:string){const o=new T.Mesh(g,m);o.name=name;o.castShadow=true;o.receiveShadow=true;root.add(o);geometries.push(g);return o;}
 mesh(createBoardGeometry(),fiberglass,'shaped-fiberglass-hull');
 // Subdivided patch follows nose/tail rocker instead of floating above it.
 function patch(x0:number,x1:number,z0:number,z1:number,surface:(x:number,z:number)=>number,rows=24,cols=8){
  const p:number[]=[],uv:number[]=[],idx:number[]=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const x=T.MathUtils.lerp(x0,x1,i/rows),z=T.MathUtils.lerp(z0,z1,j/cols);p.push(x,surface(x,z),z);uv.push(i/rows,j/cols);}
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;idx.push(a,a+1,b,a+1,b+1,b);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 mesh(patch(BOARD.tail+.012,BOARD.nose-.012,-.0015,.0015,(x,z)=>boardDeck(x,z)+.0007),stringer,'deck-stringer');
 const bottomStringer=patch(BOARD.tail+.012,BOARD.nose-.012,-.0015,.0015,(x,z)=>boardBottom(x,z)-.0007);bottomStringer.setIndex(Array.from(bottomStringer.index!.array).reverse());bottomStringer.computeVertexNormals();mesh(bottomStringer,stringer,'bottom-stringer');
 // The three-piece deck pad, shaped to the tail (surf-board.ts DECK_PAD): a centre piece and two side pieces.
 const D=DECK_PAD,sideFront=(u:number)=>D.front-D.slope*u-D.corner*Math.pow(u,6);
 const centreSpan=(z:number)=>{const q=Math.abs(z)/D.centre;return [D.back+D.centreFoot+DECK_PAD_FOOT_RISE*q*q,D.front-.016*q*q*q*q] as const;};
 /** A point of a piece (u across it, v along it). */
 const padPoint=(side:-1|0|1,u:number,v:number):[number,number]=>{
  if(side===0){const z=(2*u-1)*D.centre,[a,b]=centreSpan(z);return [T.MathUtils.lerp(a,b,v),z];}
  const x=T.MathUtils.lerp(D.back,sideFront(u),v);return [x,side*T.MathUtils.lerp(deckPadInner(x),deckPadOuter(x),u)];
 };
 function padPiece(side:-1|0|1,rows=40,cols=12){
  const p:number[]=[],uv:number[]=[],idx:number[]=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
   const u=j/cols,v=i/rows,[x,z]=padPoint(side,u,v);
   p.push(x,deckPadSurface(x,z)+.0004,z);uv.push(v,u);
  }
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;if(side<0)idx.push(a,b,a+1,a+1,b,b+1);else idx.push(a,a+1,b,a+1,b+1,b);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 // Its walls, down to the deck all round each piece: the foam reads solid and the kick as a block, not a sheet edge.
 function padWall(side:-1|0|1,rows=40,cols=12){
  const ring:[number,number][]=[];
  for(let i=0;i<rows;i++)ring.push(padPoint(side,0,i/rows));
  for(let j=0;j<cols;j++)ring.push(padPoint(side,j/cols,1));
  for(let i=rows;i>0;i--)ring.push(padPoint(side,1,i/rows));
  for(let j=cols;j>0;j--)ring.push(padPoint(side,j/cols,0));
  const p:number[]=[],idx:number[]=[];
  ring.forEach(([x,z])=>{p.push(x,deckPadSurface(x,z)+.0004,z,x,boardDeck(x,z)-.0005,z);});
  for(let k=0;k<ring.length;k++){const a=k*2,b=((k+1)%ring.length)*2;idx.push(a,a+1,b,b,a+1,b+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 const padSide=eva.clone();padSide.side=T.DoubleSide;materials.push(padSide);
 for(const side of [-1,0,1] as const){mesh(padPiece(side),eva,'three-piece-traction-pad');mesh(padWall(side),padSide,'traction-pad-wall');}
 // Shallow diamond-cut tread, merged into one draw call, on the pieces only (clear of their edges). Dense enough to
 // read close up, thin enough that the pad remains charcoal from the chase camera.
 const onPad=(x:number,z:number)=>{
  const a=Math.abs(z),m=.008;
  if(a<D.centre-m){const [b,f]=centreSpan(z);return x>b+m&&x<f-m;}
  const inner=deckPadInner(x),outer=deckPadOuter(x);if(a<inner+m||a>outer-m)return false;
  return x>D.back+m&&x<sideFront((a-inner)/Math.max(1e-6,outer-inner))-m;
 };
 const tread:T.BufferGeometry[]=[];
 for(let x=D.back+.01;x<D.front-.008;x+=.019)for(let z=-.2;z<.2;z+=.019){
  if(!onPad(x,z))continue;
  const p:number[]=[],d=.0065,w=.0008;
  for(const [dx,dz] of [[-d,0],[0,d],[d,0],[0,-d]])for(const side of [-1,1]){const xx=x+dx*(1+side*w/d),zz=z+dz*(1+side*w/d);p.push(xx,deckPadSurface(xx,zz)+.001,zz);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex([0,1,2,1,3,2,2,3,4,3,5,4,4,5,6,5,7,6,6,7,0,7,1,0]);g.computeVertexNormals();tread.push(g);
 }
 if(tread.length){mesh(mergeGeometries(tread)!,groove,'diamond-eva-tread');tread.forEach(g=>g.dispose());}
 // Swept, tapered thruster foils with camber, rounded leading edges and sharp
 // trailing edges. Root centres remain identical to the hydrodynamic model.
 for(const [i,fin] of THRUSTER_FINS.entries()){
  const g=createThrusterFinGeometry(Math.sign(fin.z));
  const f=mesh(g,carbon,`swept-thruster-${i}`);f.position.set(fin.x,boardBottom(fin.x,fin.z)+.002,fin.z);
  f.rotation.x=-Math.sign(fin.z)*THRUSTER_TEMPLATE.cant;f.rotation.y=Math.sign(fin.z)*.035;
  const box=mesh(new T.BoxGeometry(.118,.002,.018),silver,`fin-box-${i}`);box.position.set(fin.x,boardBottom(fin.x,fin.z)-.001,fin.z);box.rotation.y=f.rotation.y;
 }
 // Original sponsor-style marks rather than extracted game textures/logos.
 // Millimetre layer gaps z-fight at distance (beach/drone cameras sit 100 m+
 // away with a 0.1 m near plane), which showed as speckled holes in the board.
 // A depth-buffer polygon offset is resolution-independent, so art layers win.
 const layered=new Map<T.Material,T.Material>();
 const layer=(m:T.Material)=>{let o=layered.get(m);if(!o){o=m.clone();Object.assign(o,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:m===ink?-2:m===teal?-4:-6});layered.set(m,o);materials.push(o as T.MeshStandardMaterial);}return o;};
 function decal(points:number[][],m:T.Material,name:string,bottom=false){
  const vectors=points.map(([x,z])=>new T.Vector2(x,z));const faces=T.ShapeUtils.triangulateShape(vectors,[]);
  // Tessellate before projecting to the curved deck. Give printed colour layers
  // separate sub-millimetre offsets so their faces cannot z-fight one another.
  const p:number[]=[],height=m===ink?.001:m===teal?.0015:.002;
  function triangle(a:number[],b:number[],c:number[],depth:number){
   if(depth){const mid=(u:number[],v:number[])=>[(u[0]+v[0])/2,(u[1]+v[1])/2],ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);triangle(a,ab,ca,depth-1);triangle(ab,b,bc,depth-1);triangle(ca,bc,c,depth-1);triangle(ab,bc,ca,depth-1);return;}
   for(const [x,z] of bottom?[a,b,c]:[c,b,a])p.push(x,bottom?boardBottom(x,z)-height:boardDeck(x,z)+height,z);
  }
  faces.forEach(([a,b,c])=>triangle(points[a],points[b],points[c],3));
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();const o=mesh(g,layer(m),name);o.castShadow=false;
 }
 for(const bottom of [false,true]){
  decal([[.69,-.052],[.82,0],[.69,.052],[.725,0]],ink,'nose-chevron',bottom);
  decal([[.662,-.037],[.742,0],[.662,.037],[.688,0]],teal,'nose-chevron-inset',bottom);
  decal([[.34,-.047],[.38,-.066],[.465,-.043],[.45,.047],[.38,.061],[.34,.035]],ink,'forward-hex-badge',bottom);
  decal([[.354,-.035],[.388,-.05],[.448,-.031],[.437,.031],[.389,.047],[.354,.026]],teal,'forward-badge-colour',bottom);
  decal([[.37,.024],[.396,-.03],[.411,.006],[.435,-.025],[.416,.035],[.4,.014],[.384,.04]],fiberglass,'breakwater-wave-mark',bottom);
  // Small offset bars give a second decal cluster without obscuring the deck.
  for(let k=0;k<3;k++)decal([[.15+k*.019,.07],[.162+k*.019,.07],[.149+k*.019,.116],[.137+k*.019,.116]],ink,'sponsor-bars',bottom);
 }
 const plug=mesh(new T.CylinderGeometry(.011,.011,.004,24),silver,'leash-plug');plug.position.set(BOARD.tail+.034,boardDeck(BOARD.tail+.034)+.001,0);
 const plugWell=mesh(new T.CylinderGeometry(.0075,.0075,.004,20),ink,'leash-plug-well');plugWell.position.copy(plug.position).y+=.0005;
 root.userData.dimensions={length:BOARD.length,width:BOARD.width};
 // Cache root-space rest vertices once, so changing quiver/flex never
 // compounds prior deformation or shifts the planted centre deck.
 const shells:Array<{mesh:T.Mesh;position:T.BufferAttribute;rest:Float32Array;local:Float32Array;shaped:Float32Array;weights:Float32Array;inverse:T.Matrix4;up:T.Vector3}>=[];
 root.updateMatrixWorld(true);
 root.traverse(o=>{if(!(o instanceof T.Mesh))return;
  const position=o.geometry.getAttribute('position') as T.BufferAttribute,local=new Float32Array(position.array),rest=new Float32Array(local),weights=new Float32Array(position.count),v=new T.Vector3(),inverse=o.matrix.clone().invert();
  for(let i=0;i<position.count;i++){
   v.fromBufferAttribute(position,i).applyMatrix4(o.matrix);rest.set(v.toArray(),i*3);
   const end=Math.max(0,Math.min(1,(Math.abs(v.x)-.43)/.5));weights[i]=(end*end*(3-2*end))**2;
  }
  shells.push({mesh:o,position,rest,local,shaped:new Float32Array(local),weights,inverse,up:new T.Vector3(0,1,0).transformDirection(inverse)});
 });
 // (The mesh as built: the 6'2" shortboard, unshaped.)
 let currentId:BoardId='shortboard',currentLength=MESH_LENGTH,lastFlex=0;
 /** The board's shape and flex: `length` (inches) its real length in this swell (the gun's grows with it). */
 const updateHandlingVisual=(id:BoardId='shortboard',input?:BoardFlexInput,length=boardLength(id))=>{
  const flex=input?boardFlexAmount(id,input):0,changed=id!==currentId||length!==currentLength;
  if(!changed&&Math.abs(flex-lastFlex)<.00015)return;
  const v=new T.Vector3();
  for(const shell of shells){
   if(changed){
    if(id==='shortboard'&&length===MESH_LENGTH)shell.shaped.set(shell.local);
    else for(let i=0;i<shell.position.count;i++){
     const k=i*3,p=boardVisualPoint(shell.rest[k],shell.rest[k+1],shell.rest[k+2],id,0,length);
     v.set(p[0],p[1],p[2]).applyMatrix4(shell.inverse);shell.shaped.set(v.toArray(),k);
    }
   }
   for(let i=0;i<shell.position.count;i++){
    const k=i*3,bend=flex*shell.weights[i];
    shell.position.setXYZ(i,shell.shaped[k]+shell.up.x*bend,shell.shaped[k+1]+shell.up.y*bend,shell.shaped[k+2]+shell.up.z*bend);
   }
   shell.position.needsUpdate=true;
   if(changed){shell.mesh.geometry.computeVertexNormals();shell.mesh.geometry.computeBoundingSphere();}
   if(shell.mesh.name==='swept-thruster-2'||shell.mesh.name==='fin-box-2')shell.mesh.visible=id!=='fish';
   // No deck pad on a longboard (user, Oct 2026: "remove the tail pad from longbaord its best not to use on a longbaord").
   if(/traction-pad|eva-tread/.test(shell.mesh.name))shell.mesh.visible=boardHasDeckPad(id);
  }
  root.name=id==='fish'?'twin-fin-fish':id==='gun'?'big-wave-gun':id==='stepup'?'step-up':id==='longboard'?'longboard':'performance-shortboard';
  root.userData.equipment=id;root.userData.deckPad=boardHasDeckPad(id);root.userData.flex=flex;root.userData.length=length;currentId=id;currentLength=length;lastFlex=flex;
 };
 return {root,updateHandlingVisual,setFinish(color:number){if(Number.isFinite(color))fiberglass.color.setHex(color);},dispose(){root.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}};
}
