import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {gableRoof} from './coast-buildings';

/**
 * Landmarks particular to a place, modelled rather than left to the house builder.
 *
 * Waimea: Saints Peter and Paul Mission on the bluff above Waimea Point. Its bell tower is the
 * 1930 quarry's concrete rock silo, made a church in 1953: a ~100 ft (30 m) square white shaft
 * with corner piers and ribs down each face, a ledge under the belfry, three arched openings a
 * face and a low terracotta hip roof with a small cap; the long white church hall runs inland
 * from it under a brown roof, with a smaller wing at the far end. Seen from the lineup it stands
 * over the point, behind the takeoff.
 */
export type LandmarkKind='waimea-church'|'point-danger-light'|'bypass-jetty'|'sea-wall'|'waimea-rock'|'timber-lookout'|'teahupoo-footbridge';
/** Placement facts a landmark's builder may need: its length (a line landmark), its foot's ground height and how far
 * the ground rises across its foot (m above the foot's lowest). */
export interface LandmarkPlace {length:number;foot:number;rise?:number}
type MaterialFor=(opts:THREE.MeshStandardMaterialParameters,key:string)=>THREE.Material;

const box=(w:number,h:number,d:number,x:number,y:number,z:number)=>new THREE.BoxGeometry(w,h,d).translate(x,y+h/2,z);
/** Unit hip roof: a square pyramid (base 1 x 1 at y=0, apex at y=1). */
const hip=()=>new THREE.ConeGeometry(Math.SQRT1_2,1,4,1).rotateY(Math.PI/4).translate(0,.5,0);
/** Arched opening: a slab with a round head, its face toward +z (w wide, h to the springing). */
function arch(w:number,h:number,depth:number){
 const r=w/2,shape=new THREE.Shape();shape.moveTo(-r,0);shape.lineTo(r,0);shape.lineTo(r,h);shape.absarc(0,h,r,0,Math.PI,false);shape.lineTo(-r,0);
 return new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:8}).translate(0,0,-depth/2);
}
const merged=(parts:THREE.BufferGeometry[])=>{const g=mergeGeometries(parts.map(p=>{const n=p.index?p.toNonIndexed():p;n.deleteAttribute('uv');return n;}))!;parts.forEach(p=>p.dispose());g.computeVertexNormals();return g;};

/** The church, its tower's foot at the origin, the hall running along +x. */
export function waimeaChurch(material:MaterialFor,geometries:THREE.BufferGeometry[]){
 const group=new THREE.Group();group.name='Landmark: Saints Peter and Paul Mission (Waimea)';
 const S=7,H=26.4; // tower side, height to the eaves (~30 m with the roof)
 const white:THREE.BufferGeometry[]=[],dark:THREE.BufferGeometry[]=[],tile:THREE.BufferGeometry[]=[],brown:THREE.BufferGeometry[]=[];
 // Shaft: the silo's core with corner piers, and two ribs down each face (the vertical shadow lines).
 white.push(box(S-.5,22.4,S-.5,0,-1.5,0));
 for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]])white.push(box(1,22.4,1,sx*(S/2-.5),-1.5,sz*(S/2-.5)));
 for(const f of [0,1,2,3]){const a=f*Math.PI/2;for(const o of [-1.15,1.15]){const r=box(.42,21.2,.3,o,-.3,S/2-.25);r.rotateY(a);white.push(r);}}
 // The ledge under the belfry (a slab over a thinner band) and the belfry's piers.
 white.push(box(S+.25,.3,S+.25,0,20.6,0),box(S+.8,.45,S+.8,0,20.9,0));
 white.push(box(S-.4,H-21.35,S-.4,0,21.35,0));
 for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]])white.push(box(1.1,H-21.35,1.1,sx*(S/2-.55),21.35,sz*(S/2-.55)));
 // Three arched openings a face, set into the wall (dark: the bell chamber).
 for(const f of [0,1,2,3]){const a=f*Math.PI/2;for(const o of [-1.75,0,1.75]){const g=arch(.95,2.5,.3).translate(o,22.35,S/2-.2-.14);g.rotateY(a);dark.push(g);}}
 // Eaves and the low hip roof, a small square cap on top.
 white.push(box(S+1.5,.32,S+1.5,0,H,0));
 tile.push(hip().scale(S+1.9,2.7,S+1.9).translate(0,H+.3,0));
 white.push(box(1.1,.9,1.1,0,H+2.3,0));tile.push(hip().scale(1.5,.55,1.5).translate(0,H+3.2,0));
 // The hall (38 x 13 m) running inland from the tower, tall windows down both sides, gable roof;
 // the wing at the far end under a hip roof. Walls run 3 m into the ground for the slope.
 const L=38,Wd=13,hx=S/2+L/2-1.5,wallH=6.6;
 white.push(box(L,wallH+3,Wd,hx,-3,0));
 for(let i=0;i<8;i++){const x=hx-L/2+3.2+i*(L-6.4)/7;for(const sz of [-1,1])dark.push(box(1.25,3.1,.2,x,1.6,sz*(Wd/2+.02)));}
 brown.push(gableRoof().scale(L+.6,3.6,Wd+.4).translate(hx,wallH,0));
 white.push(box(8.5,5+3,8.5,S/2+L-1.5+3.2,-3,0));brown.push(hip().scale(9.6,2.6,9.6).translate(S/2+L-1.5+3.2,5,0));
 const parts:[THREE.BufferGeometry[],THREE.MeshStandardMaterialParameters,string][]=[
  [white,{color:0xf1eee6,roughness:.88},'landmark-church-white'],
  [dark,{color:0x161616,roughness:.95},'landmark-church-openings'],
  [tile,{color:0xa2502e,roughness:.72},'landmark-church-tile'],
  [brown,{color:0x5b4636,roughness:.8},'landmark-church-roof']];
 for(const [list,opts,key] of parts){const g=merged(list);geometries.push(g);const m=new THREE.Mesh(g,material(opts,key));m.name=group.name+' · '+key.slice(16);group.add(m);}
 return group;
}

/** Point Danger: the Captain Cook Memorial lighthouse (1971) on the headland's top: four slender
 * white concrete pillars ~20 m tall, set on the cardinal points, joined at the top by an abstract
 * bronze sculpture over the light room. */
export function pointDangerLight(material:MaterialFor,geometries:THREE.BufferGeometry[]){
 const group=new THREE.Group();group.name='Landmark: Captain Cook Memorial Lighthouse (Point Danger)';
 const white:THREE.BufferGeometry[]=[],dark:THREE.BufferGeometry[]=[],bronze:THREE.BufferGeometry[]=[];
 white.push(box(10,.7,10,0,-1,0),box(7.4,.35,7.4,0,-.3,0)); // the plinth
 // Pillars: broad faces across the radius, on the cardinal points, leaning in a little toward the top.
 for(let k=0;k<4;k++){const g=box(2.5,20.4,.95,0,0,0);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const t=p.getY(i)/20.4;p.setX(i,p.getX(i)*(1-.25*t));p.setZ(i,p.getZ(i)+3.2-1.1*t);}
  g.computeVertexNormals();g.rotateY(k*Math.PI/2);white.push(g);}
 // The light room between their heads (dark glass under a white ring) and the bronze crown over it.
 dark.push(new THREE.CylinderGeometry(1.25,1.25,2,12).translate(0,18.6,0));
 white.push(new THREE.CylinderGeometry(1.9,1.9,.45,16).translate(0,19.8,0));
 const crown=new THREE.IcosahedronGeometry(1.7,1);crown.scale(1.25,.8,1.25).translate(0,21.2,0);bronze.push(crown);
 bronze.push(new THREE.ConeGeometry(.9,2.8,7).rotateY(.4).translate(.3,23.2,-.2),new THREE.ConeGeometry(.55,2,5).rotateZ(.35).translate(-.9,22.6,.6));
 const parts:[THREE.BufferGeometry[],THREE.MeshStandardMaterialParameters,string][]=[
  [white,{color:0xf2f1ec,roughness:.82},'landmark-light-white'],
  [dark,{color:0x1a2228,roughness:.2},'landmark-light-glass'],
  [bronze,{color:0x6a4a2c,roughness:.45,metalness:.6},'landmark-light-bronze']];
 for(const [list,opts,key] of parts){const g=merged(list);geometries.push(g);const m=new THREE.Mesh(g,material(opts,key));m.name=group.name+' · '+key.slice(15);group.add(m);}
 return group;
}

/** The Tweed River sand bypassing jetty on Letitia Spit (2001): a ~450 m trestle out through the surf, its
 * deck ~9 m above the sea on pile bents every 11 m (two concrete piles under a headstock), railed both
 * sides, a slurry pipe along one side, and the pump house on the dune at its root. White and pale grey. */
export function bypassJetty(material:MaterialFor,geometries:THREE.BufferGeometry[],o?:LandmarkPlace){
 const group=new THREE.Group();group.name='Landmark: Tweed River sand bypassing jetty';
 const L=o?.length??440,deck=9.6-(o?.foot??0),W=3.4,white:THREE.BufferGeometry[]=[],grey:THREE.BufferGeometry[]=[],dark:THREE.BufferGeometry[]=[];
 // (A light trestle: the sea and the sky show between its bents, as in the photographs.)
 white.push(box(L,.55,W,L/2,deck-.55,0));
 for(const sz of [-1,1]){white.push(box(L,.12,.12,L/2,deck+1,sz*(W/2-.08)),box(L,.1,.1,L/2,deck+.5,sz*(W/2-.08)));
  for(let x=0;x<=L;x+=3)white.push(box(.1,1.05,.1,x,deck,sz*(W/2-.08)));}
 // Bents: from the deck down to the seabed (and into the dune at the root).
 const pile=(x:number,z:number)=>new THREE.CylinderGeometry(.42,.46,deck+9,8).translate(x,(deck-9)/2-.55,z);
 for(let x=6;x<=L;x+=12){white.push(pile(x,-1.5),pile(x,1.5),box(.8,.8,W+1,x,deck-1.35,0));
  // (Cross bracing between the piles, below the deck.)
  const brace=box(.22,.22,Math.hypot(3,4.5),0,0,0);brace.translate(0,-.11,0);brace.rotateX(Math.atan2(4.5,3));brace.translate(x,deck-4.2,0);grey.push(brace);}
 dark.push(new THREE.CylinderGeometry(.3,.3,L,8).rotateZ(Math.PI/2).translate(L/2,deck-1.25,W/2+.35));
 // The pump house on the dune, and the platform at the end.
 white.push(box(14,7,8,-9,-1,0));grey.push(hip().scale(15,2.2,9).translate(-9,6,0),box(8,.7,W+3,L-3,deck-.7,0));
 const parts:[THREE.BufferGeometry[],THREE.MeshStandardMaterialParameters,string][]=[
  [white,{color:0xeeeee8,roughness:.8},'landmark-jetty-white'],[grey,{color:0xc9c6bd,roughness:.85},'landmark-jetty-grey'],[dark,{color:0x55585a,roughness:.6},'landmark-jetty-pipe']];
 for(const [list,opts,key] of parts){const g=merged(list);geometries.push(g);const m=new THREE.Mesh(g,material(opts,key));m.name=group.name+' · '+key.slice(15);group.add(m);}
 return group;
}

/** Snapper Rocks' sea wall: a straight concrete wall along the path's sea side, out toward the rocks, its
 * top level 3.7 m above the sea (a metre over the path behind it), a coping along the top; its foot sunk
 * below the sand and the rock pools, so it stands taller over them toward its far end. */
export function seaWall(material:MaterialFor,geometries:THREE.BufferGeometry[],o?:LandmarkPlace){
 const group=new THREE.Group();group.name='Landmark: Snapper Rocks sea wall';
 const L=o?.length??66,top=3.7-(o?.foot??2.5),foot=-2.5-(o?.foot??2.5);
 const parts:[THREE.BufferGeometry,THREE.MeshStandardMaterialParameters,string][]=[
  [box(L,top-.2-foot,1.2,L/2,foot,0),{color:0xa8a194,roughness:.94},'landmark-sea-wall'],
  [box(L+.3,.24,1.45,L/2,top-.24,0),{color:0xc4beb2,roughness:.88},'landmark-sea-wall-coping']];
 for(const [g,opts,key] of parts){g.deleteAttribute('uv');geometries.push(g);const m=new THREE.Mesh(g,material(opts,key));m.name=group.name;m.castShadow=true;group.add(m);}
 return group;
}

/** Angourie's lookout in Yuraygir National Park (the user's aerial, Oct 23; OSM's viewpoint): a timber deck on the
 * dune crest above the Back Beach, at the end of the path from the picnic area's car park. Weathered hardwood: a
 * 5 x 6 m deck held level on posts out over the slope toward the sea (+x), railed on three sides, open to the path
 * behind with a step down to it. */
export function timberLookout(material:MaterialFor,geometries:THREE.BufferGeometry[],o?:LandmarkPlace){
 const group=new THREE.Group();group.name='Landmark: Angourie lookout';
 const F=(o?.rise??1)+.75,deck:THREE.BufferGeometry[]=[],frame:THREE.BufferGeometry[]=[],rail:THREE.BufferGeometry[]=[];
 deck.push(box(5,.14,6,1.5,F-.14,0));
 for(const x of [-.8,1.5,3.8]){frame.push(box(.2,.24,6.1,x,F-.38,0));for(const z of [-2.85,0,2.85])frame.push(box(.2,F-.3,.2,x,0,z));}
 // (Railed on the three sides out over the slope: posts every ~1.5 m, a top rail and a mid rail.)
 const side=(x0:number,z0:number,x1:number,z1:number)=>{const L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L/1.5)),ax=(x1-x0)/L,az=(z1-z0)/L;
  for(let i=0;i<=n;i++)rail.push(box(.12,1.05,.12,x0+ax*L*i/n,F,z0+az*L*i/n));
  for(const [y,t] of [[F+.98,.1],[F+.5,.07]] as const){const g=box(L,t,.09,0,y,0);g.rotateY(-Math.atan2(az,ax));g.translate((x0+x1)/2,0,(z0+z1)/2);rail.push(g);}};
 side(-.95,-2.95,3.95,-2.95);side(3.95,-2.95,3.95,2.95);side(3.95,2.95,-.95,2.95);
 frame.push(box(1.2,.14,2.4,-1.6,F-.55,0)); // (the step down to the path)
 const parts:[THREE.BufferGeometry[],number,string][]=[[deck,0x8c7458,'landmark-lookout-deck'],[frame,0x5e4c3c,'landmark-lookout-frame'],[rail,0x9c8a74,'landmark-lookout-rail']];
 for(const [list,color,key] of parts){const g=mergeGeometries(list.map(b=>{b.deleteAttribute('uv');return b;}));list.forEach(b=>b.dispose());geometries.push(g);
  const m=new THREE.Mesh(g,material({color,roughness:.9},key));m.name=group.name;m.castShadow=true;group.add(m);}
 return group;
}

/** The Rock's outline along its length (as a share of it): the edges across it (m, + toward the bay's
 * north) and its top's height above the sea; shared with the environment, which makes it solid to the wave. */
export const WAIMEA_ROCK={
 lo:[[0,-3.5],[.09,-4.8],[.2,-6.8],[.38,-9.5],[.5,-8.8],[.56,-8.3],[.65,-5.8],[.75,-4.2],[.84,-2.8],[.93,-1.5],[1,-.6]],
 hi:[[0,.6],[.09,4.1],[.2,5.5],[.38,5.6],[.5,4],[.56,3.6],[.65,3.2],[.75,1.6],[.84,1.6],[.93,1.9],[1,1]],
 crest:[[0,2.6],[.1,4.6],[.24,7.4],[.42,9],[.58,9.5],[.7,8.6],[.8,6.4],[.88,4.6],[.95,3.1],[1,1.8]],
} as const;
/** A rock table at t (share of the length), eased between its stations. */
export function rockTableAt(table:readonly (readonly number[])[],t:number){let i=0;while(i<table.length-2&&t>table[i+1][0])i++;const [t0,a]=table[i],[t1,b]=table[i+1],k=Math.min(1,Math.max(0,(t-t0)/(t1-t0))),s=k*k*(3-2*k);return a+(b-a)*s;}
/** A landmark standing in the surf: its outline tables (as WAIMEA_ROCK's) along its local +x for `length` m. */
export interface LandmarkSolid {length:number;lo:readonly (readonly number[])[];hi:readonly (readonly number[])[];crest:readonly (readonly number[])[]}
/** Waimea Bay's jump rock, "the Rock": a ~44 m outcrop of black lava running from the south-west end
 * of the beach straight out into the bay, ~15 m across, its top ~9.5 m above the sea where the
 * jumpers stand (a little seaward of its middle), stepping down to the sand at its root and to a low
 * knob at its tip. Its outline is OpenStreetMap's cliff ring round it (12 m terrain smooths it away).
 * Built along +x from its root on the beach (the foot) to the tip, its base sunk under the sand and
 * the seabed; weathered, faceted basalt, darker and wet along the waterline. */
export function waimeaRock(material:MaterialFor,geometries:THREE.BufferGeometry[],o?:LandmarkPlace){
 const group=new THREE.Group();group.name='Landmark: the Rock (Waimea Bay jump rock)';
 const L=o?.length??44.3,foot=o?.foot??0,sink=-5; // (heights below are above the sea; the group stands at the foot)
 group.userData.solid={length:L,...WAIMEA_ROCK} satisfies LandmarkSolid;
 const at=rockTableAt,{lo,hi,crest}=WAIMEA_ROCK;
 // Weathered lava: lumps, ledges and cracks (deterministic).
 const hash=(a:number,b:number)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s);};
 const noise=(a:number,b:number)=>{const i=Math.floor(a),j=Math.floor(b),fa=a-i,fb=b-j,u=fa*fa*(3-2*fa),v=fb*fb*(3-2*fb);
  return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;};
 const rough=(x:number,z:number)=>noise(x*.16,z*.16)*2.4+noise(x*.42+7,z*.42+3)*1.4+noise(x*1.1+11,z*1.1+5)*.6+noise(x*2.6+19,z*2.6+2)*.22-2.3;
 // Blocky ledges on its top and flanks (jointed lava breaks into steps, not a smooth dome).
 const ledge=(x:number,z:number)=>{const v=noise(x*.3+31,z*.3+17)*3;return (Math.floor(v)-1)*.9+(v-Math.floor(v))*.25;};
 const NX=88,NA=36,pos:number[]=[],col:number[]=[],idx:number[]=[];
 // (Dark grey in the sun, as in the photos; pitch dark it read as a black cut-out.)
 const basalt=new THREE.Color(0x4a4743),weathered=new THREE.Color(0x766c60),wet=new THREE.Color(0x2a2826),c=new THREE.Color();
 for(let i=0;i<=NX;i++){
  const t=i/NX,x=t*L,z0=at(lo,t),z1=at(hi,t),zc=(z0+z1)/2,hw=Math.max(.6,(z1-z0)/2),top=at(crest,t);
  for(let j=0;j<=NA;j++){
   // Round the cross-section from the foot of one side, over the top, to the other's: steep sides, a broken top.
   const phi=Math.PI*j/NA,cz=-Math.cos(phi),cy=Math.sin(phi),side=Math.sign(cz)*Math.pow(Math.abs(cz),.32),lift=Math.pow(cy,.28);
   let z=zc+hw*side,y=sink+(top-sink)*lift;
   const r=rough(x,z+y*.6);y+=(r+ledge(x,z)*cy)*lift*(.45+.55*cy);z+=(r*.55+ledge(x+5,y)*.6)*(1-cy)*Math.sign(cz||1);
   const xx=x+(noise(x*.4+3,y*.5)-.5)*1.2*(i>0&&i<NX?1:0);
   pos.push(xx,y-foot,z);
   // Wet and darker along the waterline, weathered brown-grey patches up top, deep cracks darker.
   const crack=noise(x*.9+z*.4,y*.7+5);
   c.copy(basalt).lerp(weathered,Math.max(0,noise(x*.13+2,z*.13+9)-.35)*1.3*Math.min(1,Math.max(0,(y-1.5)/4)));
   if(y<1.2)c.lerp(wet,Math.min(1,(1.2-y)/1.4)*.85);
   c.multiplyScalar(.82+.36*crack);col.push(c.r,c.g,c.b);
  }
 }
 const ring=NA+1;
 // (Wound so the faces look out: x runs root to tip, the section from one side over the top to the other.)
 for(let i=0;i<NX;i++)for(let j=0;j<NA;j++){const a=i*ring+j,b=a+ring;idx.push(a,a+1,b,a+1,b+1,b);}
 // Close the root and the tip.
 for(const i of [0,NX]){const centre=pos.length/3;let sx=0,sy=0,sz=0;for(let j=0;j<=NA;j++){const k=(i*ring+j)*3;sx+=pos[k];sy+=pos[k+1];sz+=pos[k+2];}
  pos.push(sx/ring,(sy/ring+sink-foot)/2,sz/ring);col.push(wet.r,wet.g,wet.b);
  for(let j=0;j<NA;j++){const a=i*ring+j;if(i===0)idx.push(centre,a+1,a);else idx.push(centre,a,a+1);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 g.setIndex(idx);g.computeVertexNormals();geometries.push(g);
 const m=new THREE.Mesh(g,material({color:0xffffff,vertexColors:true,flatShading:true,roughness:.96},'landmark-waimea-rock'));
 m.name=group.name;m.castShadow=true;m.receiveShadow=true;group.add(m);
 return group;
}

/** Teahupo'o's footbridge at the end of the road (OSM way 1282955126): a single 45 m span of green-painted steel
 * truss across the river's mouth beside the road-end car park, where the walk on along the coast begins. A deck
 * ~3 m over the water between two Warren trusses ~2.6 m high (top chord, diagonals, end posts raked in), braced
 * across their tops; concrete abutments on both banks. */
export function teahupooFootbridge(material:MaterialFor,geometries:THREE.BufferGeometry[],o?:LandmarkPlace){
 const group=new THREE.Group();group.name="Landmark: Teahupo'o footbridge (road's end)";
 const L=o?.length??45,deck=3.1-(o?.foot??1.2),W=2.4,H=2.6,steel:THREE.BufferGeometry[]=[],concrete:THREE.BufferGeometry[]=[],boards:THREE.BufferGeometry[]=[];
 // A steel member from a to b (in the truss's plane, x and y), t thick.
 const bar=(ax:number,ay:number,bx:number,by:number,z:number,t=.16)=>{const len=Math.hypot(bx-ax,by-ay);
  return new THREE.BoxGeometry(len,t,t).rotateZ(Math.atan2(by-ay,bx-ax)).translate((ax+bx)/2,(ay+by)/2,z);};
 boards.push(box(L+1,.22,W,L/2,deck-.22,0));
 const panels=Math.max(6,Math.round(L/3.75)),p=L/panels,top=deck+H;
 for(const z of [-W/2-.08,W/2+.08]){
  steel.push(bar(0,deck,L,deck,z,.24),bar(p,top,L-p,top,z,.22),bar(0,deck,p,top,z,.2),bar(L-p,top,L,deck,z,.2));
  // Warren diagonals down and up between the chords, a vertical at every panel point of the top chord.
  for(let i=1;i<panels-1;i++){const x0=i*p,x1=(i+1)*p;steel.push(i%2?bar(x0,top,x1,deck,z,.14):bar(x0,deck,x1,top,z,.14),bar(x0,deck,x0,top,z,.12));}
  steel.push(bar((panels-1)*p,deck,(panels-1)*p,top,z,.12));
  // The handrail inside each truss.
  steel.push(bar(0,deck+1.05,L,deck+1.05,z*.96,.06));
 }
 // Braced across the top chords (portal at each end), and cross-beams under the deck.
 for(let i=1;i<panels;i++){const x=i*p;steel.push(box(.14,.14,W+.3,x,top-.07,0),box(.2,.28,W+.4,x,deck-.5,0));}
 // Abutments on both banks, down into the river bed.
 for(const x of [-1.4,L+1.4])concrete.push(box(2.8,deck+2,W+1.4,x,-2.2,0));
 const parts:[THREE.BufferGeometry[],THREE.MeshStandardMaterialParameters,string][]=[
  [steel,{color:0x3f7650,roughness:.55,metalness:.35},'landmark-footbridge-steel'],[boards,{color:0x8a8478,roughness:.9},'landmark-footbridge-deck'],
  [concrete,{color:0xa9a59b,roughness:.92},'landmark-footbridge-abutments']];
 for(const [list,opts,key] of parts){const g=merged(list);geometries.push(g);const m=new THREE.Mesh(g,material(opts,key));m.name=group.name+' · '+key.slice(20);m.castShadow=true;group.add(m);}
 return group;
}

/** The footprint a landmark stands on (its own frame: the foot at the origin, the hall along +x),
 * where the mapped buildings it replaces are left out. */
export const LANDMARK_FOOTPRINT:Record<LandmarkKind,{x:[number,number];z:[number,number]}>={'waimea-rock':{x:[-2,46],z:[-10,6]},'waimea-church':{x:[-6,52],z:[-10,10]},'point-danger-light':{x:[-9,9],z:[-9,9]},'bypass-jetty':{x:[-18,460],z:[-6,6]},'sea-wall':{x:[-1,70],z:[-1.2,1.2]},'timber-lookout':{x:[-2.5,4.5],z:[-3.5,3.5]},'teahupoo-footbridge':{x:[-4,49],z:[-2.5,2.5]}};
/** How far round a landmark's foot nothing is planted (m): it stands clear (the sea wall's knoll keeps its pandanus). */
export const LANDMARK_CLEAR:Record<LandmarkKind,number>={'waimea-rock':10,'waimea-church':34,'point-danger-light':34,'bypass-jetty':34,'sea-wall':0,'timber-lookout':6,'teahupoo-footbridge':6};
/** Height of a landmark's top above its foot (m). */
export const LANDMARK_TOP:Record<LandmarkKind,number>={'waimea-rock':9.5,'waimea-church':30,'point-danger-light':23,'bypass-jetty':11,'sea-wall':1.5,'timber-lookout':3,'teahupoo-footbridge':5.7};
export const LANDMARKS:Record<LandmarkKind,(material:MaterialFor,geometries:THREE.BufferGeometry[],o?:LandmarkPlace)=>THREE.Group>={'waimea-rock':waimeaRock,'waimea-church':waimeaChurch,'point-danger-light':pointDangerLight,'bypass-jetty':bypassJetty,'sea-wall':seaWall,'timber-lookout':timberLookout,'teahupoo-footbridge':teahupooFootbridge};
