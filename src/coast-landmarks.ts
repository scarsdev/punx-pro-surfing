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
export type LandmarkKind='waimea-church'|'point-danger-light'|'bypass-jetty'|'sea-wall';
/** Placement facts a landmark's builder may need: its length (a line landmark) and its foot's ground height. */
export interface LandmarkPlace {length:number;foot:number}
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

/** The footprint a landmark stands on (its own frame: the foot at the origin, the hall along +x),
 * where the mapped buildings it replaces are left out. */
export const LANDMARK_FOOTPRINT:Record<LandmarkKind,{x:[number,number];z:[number,number]}>={'waimea-church':{x:[-6,52],z:[-10,10]},'point-danger-light':{x:[-9,9],z:[-9,9]},'bypass-jetty':{x:[-18,460],z:[-6,6]},'sea-wall':{x:[-1,70],z:[-1.2,1.2]}};
/** How far round a landmark's foot nothing is planted (m): it stands clear (the sea wall's knoll keeps its pandanus). */
export const LANDMARK_CLEAR:Record<LandmarkKind,number>={'waimea-church':34,'point-danger-light':34,'bypass-jetty':34,'sea-wall':0};
/** Height of a landmark's top above its foot (m). */
export const LANDMARK_TOP:Record<LandmarkKind,number>={'waimea-church':30,'point-danger-light':23,'bypass-jetty':11,'sea-wall':1.5};
export const LANDMARKS:Record<LandmarkKind,(material:MaterialFor,geometries:THREE.BufferGeometry[],o?:LandmarkPlace)=>THREE.Group>={'waimea-church':waimeaChurch,'point-danger-light':pointDangerLight,'bypass-jetty':bypassJetty,'sea-wall':seaWall};
