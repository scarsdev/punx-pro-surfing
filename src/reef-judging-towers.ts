import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {breakPosition,type BreakId} from './break-profile';
import {sampleReef} from './reef-topography';
import {pocketArrivalTime} from './ride-geography';
import {sampleTravellingWave,type WaveSettings} from './wave';
import {fillSignLine} from './stab-logo';

/**
 * The judges' towers out on the reef at Cloudbreak and Teahupoʻo (the user, Oct 28 2026: "next we need to add in the
 * judging towers at cloudbreak and at teahupoo", from their photos). Both stand on the reef flat inside the end
 * section, beside the channel: Cloudbreak's (the satellite, ESRI World Imagery: a white roof about 11 x 9 m at
 * 17.8851 S 177.1895 E, ~120 m in from the breaking edge at the inside end of the reef) a three-storey scaffold of dark
 * piles, a bannered upper box and a hut on the roof; Teahupoʻo's ("same kind of spot inside the end section 80m or so";
 * swell destroyed it, so no map has it) the old timber tower, cross-braced, guyed out to the reef, a heat-light mast at
 * its corner. Brought in from the real ones (the user: "bring the towers closer so they look cool when surfing not just a
 * distant spec on the screen"): onto the end section itself, `along` the ride, in from the wave's breaking line there
 * (where its lip pitches as the curl passes; the reef's edge sits further in, the ride fit clearing the whitewater's
 * carry) just far enough to stand `clear` m from its face's foot, so the ride runs at it and past it and the curl's
 * whitewater swallows its legs, as in the Teahupoʻo photos. It faces the wave, turned `turn` up the line toward the
 * peel. Placed per ride in the wave's own frame like the channel boats (channel-boats.ts); the broadcast's judges'
 * tower shot films from `eye` m up it (main.ts, broadcast-director.ts).
 */
export interface ReefTowerSpot {
 /** Where along the ride (its share, break-profile.ts breakPosition). */along:number;
 /** Metres from the tower's middle to the nearest foot of the wave's face as the curl passes (its front, ~5 m, and a
  * margin): the face never reaches it. */clear:number;
 /** Its front turned this far (radians) from straight out at the wave toward the peel coming up the line. */turn:number;
 /** The judges' camera above the water (m), on the tower's front edge. */eye:number;
 /** How far in front of the front face (m) the camera arm holds it. */out:number;
 /** Its middle stands `along` the ride itself (walked in from further down the line, by the way the line slants),
  * not just in from there. */aim?:boolean;
 /** Metres up the line from `along` it stands (at most 30% of the ride, so a short one keeps it on its last stretch). */back?:number;
}
/** Metres up the line from its `along` a tower stands (ReefTowerSpot.back). */
export const towerBack=(spot:ReefTowerSpot,length:number)=>Math.min(spot.back??0,.3*length);
export const REEF_TOWERS:Readonly<Partial<Record<BreakId,ReefTowerSpot>>>={
 cloudbreak:{along:.8,clear:11,turn:.85,eye:11.3,out:4.6},
 // (Teahupoʻo's by the end of the ride, near the reef's corner at the pass, as on the map of the break: the end bowl
 // closes out past it (break-profile.ts TEAHUPOO_END_BOWL). It stands `back` m up the line, where the West Bowl's bend
 // gets going (crest-bend.ts), ~40 m in from the wave: further down, the wave bending round toward it pushed it out. The
 // rider rides past it into the bending barrel, and on past the bowl if they make it (the user, Oct 29 2026: "let the
 // surfer keep going past the tower as it looks so cool"; "shift it all back 40m up the point").)
 teahupoo:{along:1,clear:10,turn:.85,eye:9.8,out:3.9,aim:true,back:110},
};

/** The wave's breaking line at x along the ride: where its lip is as the curl passes (ride-geography.ts); past the end of
 * the ride, carried on along the end section's own slant. */
export function breakingLineZ(s:WaveSettings,x:number){
 const p=s.profile!,m={...s,secret:undefined},end=breakPosition(p,1),lip=(x:number)=>sampleTravellingWave(x,3/7,pocketArrivalTime(p,x,m),m)[2];
 if(x<=end)return lip(x);
 const at=lip(end);return at+(at-lip(end-20))/20*(x-end);
}

/** How far in from the breaking line a tower may go (m) to clear the face. */
export const REEF_TOWER_REACH=90;

export interface ReefTowerPlacement {x:number;z:number;
 /** Turn about y (radians) that faces the front (local -z) out at the wave, turned up the line. */yaw:number;
 /** The reef under the tower (m, negative: below the still water). */bed:number}
/**
 * Where a break's tower stands for this ride (`s`, its profile the break), in the wave's own frame (unmirrored).
 * `worldZ` is the break scenery's ride fit (break-environment.ts worldZ): the reef's reference cross-reef coordinate to
 * the wave's z, for the reef under it.
 */
export function reefTowerPlacement(s:WaveSettings,worldZ:(x:number,z:number)=>number):ReefTowerPlacement|undefined{
 const profile=s.profile,spot=profile&&REEF_TOWERS[profile.id];if(!profile||!spot)return undefined;
 const m={...s,secret:undefined},aim=breakPosition(profile,spot.along)-towerBack(spot,profile.length);
 // In along the line's inward normal (it slants shoreward down the line) until the face's foot, as the curl passes each
 // spot up and down the line of it, is `clear` m off.
 const walk=(x0:number)=>{
  const line=breakingLineZ(s,x0),slope=(breakingLineZ(s,x0+10)-breakingLineZ(s,x0-10))/20,n=Math.hypot(slope,1),foot:number[]=[];
  // (Every metre: where the crest bends round (crest-bend.ts) the foot swings metres shoreward from one stride to the next.)
  for(let x=x0-80;x<=x0+40;x+=1)foot.push(x,sampleTravellingWave(x,0,pocketArrivalTime(profile,x,m),m)[2]);
  const gap=(px:number,pz:number)=>{let d=Infinity;for(let i=0;i<foot.length;i+=2)d=Math.min(d,Math.hypot(px-foot[i],pz-foot[i+1]));return d;};
  // (Shoreward of the foot, not out on the face: the foot's z at px, from its nearest sample.)
  const inside=(px:number,pz:number)=>pz>foot[2*Math.max(0,Math.min(foot.length/2-1,Math.round(px-x0+80)))+1];
  let x=x0,z=line;
  for(let d=0;d<=REEF_TOWER_REACH&&!(inside(x,z)&&gap(x,z)>=spot.clear);d+=1){x=x0-d*slope/n;z=line+d/n;}
  return {x,z,slope,n};
 };
 let w=walk(aim);if(spot.aim)w=walk(aim+(aim-w.x));
 const {x,z,slope,n}=w;
 // Out at the wave: the line's seaward normal, turned up the line.
 const fx=slope/n*Math.cos(spot.turn)-1/n*Math.sin(spot.turn),fz=-1/n*Math.cos(spot.turn)-slope/n*Math.sin(spot.turn);
 // (worldZ is linear across the reef at a given x: back to the reference coordinate the reef is sampled in.)
 const shift=worldZ(x,0),r=sampleReef(profile.id,x,(z-shift)/(worldZ(x,1)-shift),profile.length);
 return {x,z,yaw:Math.atan2(-fx,-fz),bed:Math.min(-.4,r.floor??r.height)};
}

// ---- Building them: every part goes into one vertex-coloured mesh per material (a few draw calls a tower).

/** The piles reach at most this far down (m): past it the water has faded them out (UNDERWATER). */
const REEF_TOWER_PILES=6;
/** Below the water (y, m) the structure fades `amount` into the reef water's `tint` (linear), from `from` down to `to`. */
const UNDERWATER={tint:['0.025','0.13','0.15'],from:.05,to:-1.6,amount:.86};

type V3=readonly [number,number,number];
interface Banner {w:number;h:number;draw:(ctx:CanvasRenderingContext2D,w:number,h:number)=>void}
class TowerBuild {
 readonly solid:T.BufferGeometry[]=[];readonly lit:T.BufferGeometry[]=[];readonly under:T.BufferGeometry[]=[];
 readonly wires:number[]=[];readonly banners:{banner:Banner;at:V3;yaw:number}[]=[];
 private readonly c=new T.Color();
 private paint(g:T.BufferGeometry,color:number,list:T.BufferGeometry[]){
  // (Indexed or not, every part carries position, normal, uv and colour, so they all merge.)
  const n=g.attributes.position.count,a=new Float32Array(n*3);this.c.setHex(color);
  for(let i=0;i<n;i++){a[i*3]=this.c.r;a[i*3+1]=this.c.g;a[i*3+2]=this.c.b;}
  g.setAttribute('color',new T.BufferAttribute(a,3));list.push(g.index?g.toNonIndexed():g);
 }
 part(g:T.BufferGeometry,color:number){this.paint(g,color,this.solid);}
 box(size:V3,at:V3,color:number,yaw=0,list=this.solid){const g=new T.BoxGeometry(...size);if(yaw)g.rotateY(yaw);g.translate(...at);this.paint(g,color,list);}
 /** A square-section member (timber, a steel post) from `a` to `b`. */
 beam(a:V3,b:V3,t:number,color:number,list=this.solid){
  const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=d.length();if(len<1e-3)return;
  const g=new T.BoxGeometry(t,len,t);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
  g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);this.paint(g,color,list);
 }
 rod(a:V3,b:V3,r:number,color:number){
  const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=d.length();if(len<1e-3)return;
  const g=new T.CylinderGeometry(r,r,len,6,1,true);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
  g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);this.paint(g,color,this.solid);
 }
 /** A vertical pile from the water down to the bed: a unit length (0 to -1), stretched to the depth per ride. */
 pile(x:number,z:number,t:number,color:number){const g=new T.BoxGeometry(t,1,t);g.translate(x,-.5,z);this.paint(g,color,this.under);}
 wire(a:V3,b:V3){this.wires.push(...a,...b);}
 /** A cloth banner on a dark backing, facing out along `yaw` (0: toward -z, the tower's front). */
 banner(banner:Banner,at:V3,yaw:number){
  this.box([banner.w,banner.h,.05],[at[0],at[1],at[2]],0x141414,yaw);
  const o=.035;this.banners.push({banner,at:[at[0]-Math.sin(yaw)*o,at[1],at[2]-Math.cos(yaw)*o],yaw});
 }
 /** A person standing at `at` (feet), facing along `yaw`: shirt, shorts, head. */
 person(at:V3,shirt:number,skin=0x9a6a4a){
  const [x,y,z]=at,body=new T.CapsuleGeometry(.2,.62,3,6);body.translate(x,y+1.18,z);this.paint(body,shirt,this.solid);
  const legs=new T.CapsuleGeometry(.17,.55,3,6);legs.translate(x,y+.48,z);this.paint(legs,0x1d2228,this.solid);
  const head=new T.SphereGeometry(.13,8,6);head.translate(x,y+1.72,z);this.paint(head,skin,this.solid);
 }
}

/** Banner art (canvas), the game's venue lettering (ride-finish-scene.ts signs): "STAB ..." lines lead with the logo. */
function lettering(ctx:CanvasRenderingContext2D,text:string,cx:number,cy:number,px:number,max:number,color:string,italic=true){
 ctx.fillStyle=color;ctx.font=`${italic?'italic ':''}900 ${Math.round(px)}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';fillSignLine(ctx,text,cx,cy,Math.round(px),max);
}
const NAVY='#153c4f',TEAL='#13a69b',YELLOW='#edc75c',CREAM='#fff2c8';
const teahupooMain:Banner={w:7,h:1.9,draw(ctx,w,h){
 ctx.fillStyle='#101114';ctx.fillRect(0,0,w,h);
 lettering(ctx,'TEAHUPOʻO',w/2,h*.42,h*.5,w*.9,'#f3c623');
 lettering(ctx,'STAB  WORLD TOUR  ·  TAHITI',w/2,h*.8,h*.16,w*.7,'#f4f1e8',false);
}};
const teahupooFascia:Banner={w:7.6,h:.66,draw(ctx,w,h){ctx.fillStyle='#0c0d10';ctx.fillRect(0,0,w,h);lettering(ctx,'STAB  WORLD TOUR',w/2,h*.54,h*.58,w*.5,'#f4f1e8');}};
const teahupooSide:Banner={w:5.4,h:1.5,draw(ctx,w,h){
 ctx.fillStyle='#101114';ctx.fillRect(0,0,w,h);lettering(ctx,'STAB',w/2,h*.4,h*.46,w*.5,'#f3c623');lettering(ctx,'TEAHUPOʻO',w/2,h*.8,h*.2,w*.8,'#f4f1e8',false);
}};
const cloudbreakBand=(w:number):Banner=>({w,h:.95,draw(ctx,cw,ch){
 ctx.fillStyle=TEAL;ctx.fillRect(0,0,cw,ch);
 // (The band's yellow chevron, as the 2005 tower's middle band.)
 ctx.fillStyle=YELLOW;ctx.beginPath();ctx.moveTo(cw*.62,0);ctx.lineTo(cw*.72,0);ctx.lineTo(cw*.66,ch);ctx.lineTo(cw*.56,ch);ctx.fill();
 ctx.fillStyle=NAVY;ctx.fillRect(0,ch*.86,cw,ch*.14);
 lettering(ctx,'STAB  WORLD TOUR',cw*.3,ch*.47,ch*.5,cw*.5,NAVY);lettering(ctx,'FIJI',cw*.86,ch*.47,ch*.52,cw*.2,'#ffffff');
}});
const cloudbreakBox=(w:number,big:string,small:string):Banner=>({w,h:2.9,draw(ctx,cw,ch){
 ctx.fillStyle=NAVY;ctx.fillRect(0,0,cw,ch);ctx.fillStyle=TEAL;ctx.fillRect(0,ch*.8,cw,ch*.12);ctx.fillStyle=YELLOW;ctx.fillRect(0,ch*.92,cw,ch*.08);
 lettering(ctx,big,cw/2,ch*.38,ch*.36,cw*.86,CREAM);lettering(ctx,small,cw/2,ch*.66,ch*.12,cw*.6,'#ffffff',false);
}});
const cloudbreakHut:Banner={w:4.2,h:.9,draw(ctx,w,h){ctx.fillStyle=TEAL;ctx.fillRect(0,0,w,h);lettering(ctx,'STAB',w/2,h*.52,h*.62,w*.6,'#ffffff');}};

/** Teahupoʻo: the timber tower (front -z, toward the wave), deck 5.2 m up, roof 8.1 m, heat lights to 12 m. */
function buildTeahupoo(b:TowerBuild){
 const wood=[0x7a5a36,0x6c5132,0x86643c,0x5f4a30],W=(i:number)=>wood[i%wood.length];
 const xs=[-3.5,-1.2,1.2,3.5],zs=[-2.9,0,2.9],DECK=5.2,ROOF=8.1;let k=0;
 for(const x of xs)for(const z of zs){
  const inner=Math.abs(x)<2&&z===0,top=inner?DECK:ROOF;
  b.beam([x,0,z],[x,top,z],.26,W(k++));b.pile(x,z,.26,0x4a3a28);
 }
 // Walers round the frame and across its middle, two tiers of X-braces in every bay below the deck.
 for(const y of [.6,2.85,DECK-.2]){
  for(const z of zs)b.beam([xs[0],y,z],[xs[3],y,z],.18,W(k++));
  for(const x of [xs[0],xs[3]])b.beam([x,y,zs[0]],[x,y,zs[2]],.18,W(k++));
 }
 for(const [y0,y1] of [[.6,2.85],[2.85,DECK-.2]]){
  for(const z of [zs[0],zs[2]])for(let i=0;i<3;i++){b.beam([xs[i],y0,z],[xs[i+1],y1,z],.13,W(k++));b.beam([xs[i+1],y0,z],[xs[i],y1,z],.13,W(k++));}
  for(const x of [xs[0],xs[3]])for(let i=0;i<2;i++){b.beam([x,y0,zs[i]],[x,y1,zs[i+1]],.13,W(k++));b.beam([x,y0,zs[i+1]],[x,y1,zs[i]],.13,W(k++));}
 }
 // Raking props splayed out from the corners and the channel side (the photos' long diagonals to the reef).
 for(const sx of [-1,1])for(const sz of [-1,1])b.beam([sx*3.5,4.3,sz*2.9],[sx*5.9,-.7,sz*4.6],.2,W(k++));
 b.beam([3.5,4.6,0],[6.4,-.7,0],.2,W(k++));b.beam([-3.5,4.6,0],[-6.4,-.7,0],.2,W(k++));
 // The deck, its joists, the judges' booth, the roof and its rail.
 b.box([8.3,.22,7.1],[0,DECK,0],0x6a5134);
 for(const x of [-2.4,0,2.4])b.beam([x,DECK-.2,-3.5],[x,DECK-.2,3.5],.2,W(k++));
 b.box([3.1,2.3,2.3],[0,DECK+1.26,1.25],0xe6e2d8);b.box([2.9,.62,.04],[0,DECK+1.75,.05],0x1d262c);
 for(const z of [-1.8,1.2])b.box([.9,.75,.6],[2.4,DECK+.5,z],0x2a2c30);
 b.box([8.7,.16,7.5],[0,ROOF,0],0x2a2622);b.box([8.7,.3,.08],[0,ROOF-.2,-3.74],0x15130f);
 for(const [x0,z0,x1,z1] of [[-4.2,-3.6,4.2,-3.6],[4.2,-3.6,4.2,3.6],[4.2,3.6,-4.2,3.6],[-4.2,3.6,-4.2,-3.6]]){
  b.rod([x0,ROOF+.95,z0],[x1,ROOF+.95,z1],.035,0x8e8a80);
  for(let t=0;t<=1.001;t+=.25)b.rod([x0+(x1-x0)*t,ROOF,z0+(z1-z0)*t],[x0+(x1-x0)*t,ROOF+.95,z0+(z1-z0)*t],.03,0x8e8a80);
 }
 // The upper level's rail behind the banners, and its banners: fascia under the roof, the main front, the sides.
 for(const x of [xs[0],xs[3]])b.beam([x,DECK+1.05,zs[0]],[x,DECK+1.05,zs[2]],.1,W(k++));
 b.beam([xs[0],DECK+1.05,zs[2]],[xs[3],DECK+1.05,zs[2]],.1,W(k++));
 b.banner(teahupooFascia,[0,ROOF-.48,-3.06],0);
 b.banner(teahupooMain,[0,DECK+1.13,-3.06],0);
 b.banner(teahupooSide,[3.66,DECK+.95,0],-Math.PI/2);b.banner(teahupooSide,[-3.66,DECK+.95,0],Math.PI/2);
 // Heat lights: a mast up the front corner, the stack of coloured lamps facing the lineup.
 b.beam([3.5,ROOF,-2.9],[3.5,12.4,-2.9],.14,0x3a3a3a);b.box([.7,2.5,.32],[3.5,10.9,-3.12],0x1a1a1a);
 [0x4dff73,0xf6f6ee,0xf6f6ee,0x3f82ff,0xff4a3c].forEach((c,i)=>b.box([.56,.36,.08],[3.5,11.9-i*.47,-3.31],c,0,b.lit));
 // Flags on the back corners, people on the roof and in the booth's doorway.
 for(const sx of [-1,1]){b.rod([sx*4.1,ROOF,3.5],[sx*4.1,ROOF+2.9,3.5],.04,0x9a968c);b.box([.04,.62,.95],[sx*4.1,ROOF+2.5,4],0x111111);}
 b.person([-1.6,ROOF+.08,-2.4],0x24384c);b.person([.9,ROOF+.08,-2.6],0xd8d2c4);b.person([-2.6,DECK+.11,-1.9],0x1f2a33);
 // Guy wires out to anchors on the reef, fanned to the sides and back as the photos show (none out front, over the wave).
 const anchors:[V3,V3][]=[
  [[3.5,ROOF-.3,-2.9],[16,-.2,-3]],[[3.5,ROOF-.3,2.9],[17,-.2,9]],[[3.5,DECK,0],[19,-.2,2]],
  [[-3.5,ROOF-.3,-2.9],[-16,-.2,-3]],[[-3.5,ROOF-.3,2.9],[-17,-.2,9]],[[-3.5,DECK,0],[-18,-.2,1]],
  [[3.5,DECK,2.9],[12,-.2,16]],[[-3.5,DECK,2.9],[-11,-.2,16]],[[1.2,ROOF-.3,2.9],[4,-.2,19]],
 ];
 for(const [a,c] of anchors)b.wire(a,c);
}

/** Cloudbreak: dark piles to a deck at 3.2 m, a bannered box from 6.4 m, the white roof deck at 9.6 m and its hut. */
function buildCloudbreak(b:TowerBuild){
 const steel=0x2f2b27,xs=[-5,-2.5,0,2.5,5],zs=[-3.6,0,3.6],D1=3.2,D2=6.4,R=9.6;
 for(const x of xs)for(const z of zs){
  const inner=Math.abs(x)<4&&z===0;b.beam([x,0,z],[x,inner?D2:R,z],.3,steel);b.pile(x,z,.3,0x262320);
 }
 // Steel X-bracing under the first deck.
 for(const z of [zs[0],zs[2]])for(let i=0;i<4;i++){b.rod([xs[i],.4,z],[xs[i+1],D1-.25,z],.05,0x3a3631);b.rod([xs[i+1],.4,z],[xs[i],D1-.25,z],.05,0x3a3631);}
 for(const x of [xs[0],xs[4]])for(let i=0;i<2;i++){b.rod([x,.4,zs[i]],[x,D1-.25,zs[i+1]],.05,0x3a3631);b.rod([x,.4,zs[i+1]],[x,D1-.25,zs[i]],.05,0x3a3631);}
 for(const z of zs)b.beam([xs[0],.4,z],[xs[4],.4,z],.16,steel);
 // Decks; the first level open behind a rail, the second boxed in banners, the white roof deck over it.
 b.box([10.9,.26,8.1],[0,D1,0],0x3b352e);b.box([10.9,.26,8.1],[0,D2,0],0x3b352e);b.box([11.3,.26,8.7],[0,R,0],0xf1efe8);
 b.box([10.3,2.9,7.5],[0,D2+1.6,0],0xd9d3c4);
 for(const [x0,z0,x1,z1] of [[-5.4,-4,5.4,-4],[5.4,-4,5.4,4],[5.4,4,-5.4,4],[-5.4,4,-5.4,-4]]){
  b.rod([x0,D1+1.05,z0],[x1,D1+1.05,z1],.04,0x6e6a62);b.rod([x0,D1+.55,z0],[x1,D1+.55,z1],.03,0x6e6a62);
  b.rod([x0*1.03,R+1.05,z0*1.05],[x1*1.03,R+1.05,z1*1.05],.04,0xdcdad2);
  for(let t=0;t<=1.001;t+=.2)b.rod([(x0+(x1-x0)*t)*1.03,R,(z0+(z1-z0)*t)*1.05],[(x0+(x1-x0)*t)*1.03,R+1.05,(z0+(z1-z0)*t)*1.05],.03,0xdcdad2);
 }
 // Bands round the first deck's edge; the upper box's banners all round.
 b.banner(cloudbreakBand(10.9),[0,D1-.42,-4.09],0);b.banner(cloudbreakBand(10.9),[0,D1-.42,4.09],Math.PI);
 b.banner(cloudbreakBand(8.1),[5.49,D1-.42,0],-Math.PI/2);b.banner(cloudbreakBand(8.1),[-5.49,D1-.42,0],Math.PI/2);
 b.banner(cloudbreakBox(10.3,'CLOUDBREAK','STAB  FIJI INVITATIONAL'),[0,D2+1.6,-3.8],0);
 b.banner(cloudbreakBox(10.3,'CLOUDBREAK','STAB  FIJI INVITATIONAL'),[0,D2+1.6,3.8],Math.PI);
 b.banner(cloudbreakBox(7.5,'FIJI','STAB  WORLD TOUR'),[5.2,D2+1.6,0],-Math.PI/2);b.banner(cloudbreakBox(7.5,'FIJI','STAB  WORLD TOUR'),[-5.2,D2+1.6,0],Math.PI/2);
 // The judges' hut on the roof: cream walls, a window band to the lineup, a white lid, an aerial.
 b.box([4.2,2.6,3.2],[0,R+1.43,1.6],0xefe6cf);b.box([3.9,.7,.04],[0,R+1.95,-.01],0x1b252b);
 b.banner(cloudbreakHut,[0,R+.75,-.05],0);
 b.box([4.7,.16,3.7],[0,R+2.82,1.6],0xf4f2ec);b.rod([1.7,R+2.9,2.6],[1.7,R+6.2,2.6],.035,0xa8a49a);
 // The stair up the channel side from the boat landing, the landing's fenders.
 b.box([3.2,.32,2.2],[7.1,.45,2.4],0x34383b);
 for(const z of [1.5,3.3]){const g=new T.TorusGeometry(.34,.14,6,12);g.rotateY(Math.PI/2);g.translate(8.75,.4,z);b.part(g,0x0d0d0d);}
 for(const x of [5.75,6.65])b.beam([x,.6,2.4],[x,D1,-1.4],.12,0x3a3631);
 for(let i=0;i<=9;i++){const t=i/9;b.box([.9,.06,.32],[6.2,.6+(D1-.6)*t,2.4-3.8*t],0x5a554d);}
 // People: two on the roof deck at its front, one on the first deck.
 b.person([-3.2,R+.13,-3.6],0x1f2f3a);b.person([-2.4,R+.13,-3.7],0xe8e3d6);b.person([3.8,D1+.13,-3.4],0x14585c);
}

export interface ReefTowers {
 readonly group:T.Group;
 /** The judges' camera on this ride's tower (wave-local, unmirrored), or none at this break. */
 readonly eye:T.Vector3|undefined;
 /** Each frame (cheap when nothing changed): the ride (none: no tower), the scenery's ride fit, the wave world's mirror, shown. */
 sync(ride:WaveSettings|undefined,worldZ:(x:number,z:number)=>number,handedness:number,visible:boolean):void;
 dispose():void;
}
export function createReefTowers(parent:T.Object3D):ReefTowers{
 const group=new T.Group();group.name='Reef judges’ tower';parent.add(group);
 const built=new Map<BreakId,{root:T.Group;under:T.Mesh}>(),disposables:{dispose():void}[]=[],eye=new T.Vector3();
 let shown:BreakId|undefined,length=NaN,fitA=NaN,fitB=NaN,speed=NaN,travel=NaN,hasEye=false;
 function build(id:BreakId){
  const b=new TowerBuild();if(id==='cloudbreak')buildCloudbreak(b);else buildTeahupoo(b);
  const root=new T.Group();root.name=`Judges’ tower · ${id}`;
  const solidM=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0});
  // Under the water (the reef's optics are the water's own, not the scene's depth): piles and props fade into its blue.
  solidM.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float vTowerY;').replace('#include <project_vertex>','#include <project_vertex>\n vTowerY=(modelMatrix*vec4(transformed,1.)).y;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vTowerY;').replace('#include <opaque_fragment>',`#include <opaque_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(${UNDERWATER.tint.join(',')}),smoothstep(${UNDERWATER.from.toFixed(2)},${UNDERWATER.to.toFixed(2)},vTowerY)*${UNDERWATER.amount.toFixed(2)});`);
  };
  solidM.customProgramCacheKey=()=>'reef-tower-underwater-v1';
  const litM=new T.MeshBasicMaterial({vertexColors:true});
  const solid=new T.Mesh(mergeGeometries(b.solid)!,solidM);solid.castShadow=solid.receiveShadow=true;solid.name='Tower structure';
  const lit=b.lit.length?new T.Mesh(mergeGeometries(b.lit)!,litM):undefined;if(lit)lit.name='Tower heat lights';
  const under=new T.Mesh(mergeGeometries(b.under)!,solidM);under.name='Tower piles';
  root.add(solid,under);if(lit)root.add(lit);disposables.push(solidM,litM,solid.geometry,under.geometry);if(lit)disposables.push(lit.geometry);
  if(b.wires.length){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.wires,3));
   const m=new T.LineBasicMaterial({color:0x26231f,transparent:true,opacity:.62});const lines=new T.LineSegments(g,m);lines.name='Tower guy wires';root.add(lines);disposables.push(g,m);
  }
  // The banners on one canvas at 96 px a metre: shelves, tallest first, each banner on the first shelf it fits.
  if(b.banners.length&&typeof document!=='undefined'){
   const S=96,W=2048,rects:{x:number;y:number;w:number;h:number}[]=[],shelves:{y:number;h:number;x:number}[]=[];
   const order=b.banners.map((_,i)=>i).sort((i,j)=>b.banners[j].banner.h-b.banners[i].banner.h||b.banners[j].banner.w-b.banners[i].banner.w);
   for(const i of order){
    const {banner}=b.banners[i],w=Math.min(W,Math.round(banner.w*S)),h=Math.round(w*banner.h/banner.w);
    let shelf=shelves.find(s=>s.h>=h&&s.x+w<=W);
    if(!shelf){const last=shelves[shelves.length-1];shelf={y:last?last.y+last.h:0,h,x:0};shelves.push(shelf);}
    rects[i]={x:shelf.x,y:shelf.y,w,h};shelf.x+=w;
   }
   const last=shelves[shelves.length-1],canvas=document.createElement('canvas');canvas.width=W;canvas.height=T.MathUtils.ceilPowerOfTwo(last.y+last.h);const ctx=canvas.getContext('2d')!;
   const planes:T.BufferGeometry[]=[];
   b.banners.forEach(({banner,at,yaw},i)=>{
    const r=rects[i];ctx.save();ctx.translate(r.x,r.y);ctx.beginPath();ctx.rect(0,0,r.w,r.h);ctx.clip();banner.draw(ctx,r.w,r.h);ctx.restore();
    const g=new T.PlaneGeometry(banner.w,banner.h),uv=g.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,(r.x+uv.getX(j)*r.w)/W,1-(r.y+(1-uv.getY(j))*r.h)/canvas.height);
    // (The plane faces +z; the banner faces out along yaw, 0 being the front, -z.)
    g.rotateY(Math.PI+yaw);g.translate(...at);planes.push(g);
   });
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   const m=new T.MeshStandardMaterial({map,roughness:.9,metalness:0});const mesh=new T.Mesh(mergeGeometries(planes)!,m);mesh.name='Tower banners';mesh.castShadow=true;root.add(mesh);
   disposables.push(map,m,mesh.geometry);
  }
  root.visible=false;group.add(root);const entry={root,under};built.set(id,entry);return entry;
 }
 return {
  group,
  get eye(){return hasEye?eye:undefined;},
  sync(ride,worldZ,handedness,visible){
   const profile=ride?.profile,id=profile&&REEF_TOWERS[profile.id]?profile.id:undefined;
   group.visible=visible&&!!id;hasEye=group.visible;
   if(!ride||!profile||!id){if(shown){built.get(shown)!.root.visible=false;shown=undefined;}hasEye=false;return;}
   // (The fit read at two points: it changes with every ride's wave, and only then does the tower move.)
   const a=worldZ(0,0),c=worldZ(100,100);
   if(id===shown&&profile.length===length&&a===fitA&&c===fitB&&ride.speed===speed&&ride.waveSpeed===travel)return;
   if(shown&&shown!==id)built.get(shown)!.root.visible=false;
   shown=id;length=profile.length;fitA=a;fitB=c;speed=ride.speed;travel=ride.waveSpeed;
   const tower=built.get(id)??build(id),at=reefTowerPlacement(ride,worldZ)!,spot=REEF_TOWERS[id]!;
   // (Against the wave world's mirror, so the banners read the right way at a mirrored break.)
   tower.root.visible=true;tower.root.position.set(at.x,0,at.z);tower.root.rotation.set(0,at.yaw,0);tower.root.scale.set(Math.sign(handedness)||1,1,1);
   tower.under.scale.y=Math.min(-at.bed,REEF_TOWER_PILES);
   // The judges' camera: on its arm out in front of the tower's front face, looking up the line.
   eye.set(at.x-Math.sin(at.yaw)*spot.out,spot.eye,at.z-Math.cos(at.yaw)*spot.out);
  },
  dispose(){group.removeFromParent();for(const d of disposables)d.dispose();built.clear();},
 };
}
