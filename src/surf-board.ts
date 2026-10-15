import {BufferGeometry,Float32BufferAttribute} from 'three';

// Tip-to-tail projected length, metres. Outline/rocker are a visual reconstruction
// of the KS shortboard, not dimensions recovered from its original asset.
export const BOARD={length:74*.0254,width:19*.0254,tail:-74*.0254/2,nose:74*.0254/2} as const;
/** Board-space ankle stations. Sole centring is handled separately from the
 * ankle joint: toes extend predominantly to one side of that joint. */
const stanceExtension=2*.0254; // Two inches farther out at each foot.
export const RIDER_STANCE={rearX:BOARD.tail+.24-stanceExtension,frontX:BOARD.tail+.90+stanceExtension,gap:.66+2*stanceExtension} as const;
export const TAIL_PAD={back:BOARD.tail+.065,front:BOARD.tail+.48,width:.255} as const;
/** Shared rendered and simulated thruster centres: noseward x, lateral z. */
export const THRUSTER_FINS=[
 {x:BOARD.tail+.39,z:-.14,weight:.32},
 {x:BOARD.tail+.39,z:.14,weight:.32},
 {x:BOARD.tail+.20,z:0,weight:.36},
] as const;
const outlineStations=[[0,.113],[.015,.140],[.07,.168],[.20,.217],[.39,BOARD.width/2],[.52,.235],[.68,.198],[.82,.139],[.93,.064],[1,0]];
const outlineSlopes=outlineStations.map((p,k)=>{
 const slope=(a:number,b:number)=>(outlineStations[b][1]-outlineStations[a][1])/(outlineStations[b][0]-outlineStations[a][0]);
 if(k===0)return slope(0,1);if(k===outlineStations.length-1)return slope(k-1,k);
 const l=slope(k-1,k),r=slope(k,k+1);return l*r<=0?0:2*l*r/(l+r);
});
export function boardWidth(t:number){
 // A rounded squash tail, wide point just aft of centre, and a pulled-in nose.
 // Monotone interpolation avoids the pinched/overshooting spline silhouette.
 const stations=outlineStations;
 t=Math.max(0,Math.min(1,t));
 let i=0;while(i<stations.length-2&&t>stations[i+1][0])i++;
 const [x,a]=stations[i],[y,b]=stations[i+1],h=y-x,u=(t-x)/h;
 return (2*u*u*u-3*u*u+1)*a+(u*u*u-2*u*u+u)*h*outlineSlopes[i]+(-2*u*u*u+3*u*u)*b+(u*u*u-u*u)*h*outlineSlopes[i+1];
}
export function boardRocker(x:number){
 const q=x/(BOARD.length/2);
 return q>=0?.115*q*q*q:.045*q*q;
}
function thickness(t:number){return .007+.022*Math.pow(Math.sin(Math.PI*t),.65);}
export function boardDeck(x:number,z=0){
 const t=Math.max(0,Math.min(1,(x-BOARD.tail)/BOARD.length)),w=boardWidth(t);
 return boardRocker(x)+thickness(t)*Math.sqrt(Math.max(0,1-Math.pow(z/Math.max(1e-6,w),4)));
}
export function boardBottom(x:number,z=0){
 const t=Math.max(0,Math.min(1,(x-BOARD.tail)/BOARD.length)),w=boardWidth(t),r=Math.min(1,Math.abs(z)/Math.max(1e-6,w));
 return boardRocker(x)-thickness(t)*Math.sqrt(Math.max(0,1-r*r))+.002*Math.sin(Math.PI*t)*(1-r*r);
}
/** EVA base, modest arch bar, and tail kick. Shared by rendering and sole IK. `padded`: the board carries a deck pad (not
 * the longboard, surf-quiver.ts boardHasDeckPad): without one the feet stand on the bare deck. */
export function boardRidingSurface(x:number,z=0,padded=true){
 if(!padded)return boardDeck(x,z);
 let pad=0;
 if(x>=TAIL_PAD.back&&x<=TAIL_PAD.front&&Math.abs(z)<=TAIL_PAD.width/2){
  const kick=Math.max(0,1-(x-TAIL_PAD.back)/.055);
  const arch=Math.max(0,1-Math.abs(z)/.033)*Math.sin(Math.PI*(x-TAIL_PAD.back)/(TAIL_PAD.front-TAIL_PAD.back));
  pad=.004+.018*kick+.006*arch;
 }
 return boardDeck(x,z)+pad;
}
/** The deck pad as drawn (user, Oct 2026: "the deck pad needs to fit the tail shape like they do irl", from a three-piece
 * template): from 3 cm off the tail to 36 cm up the deck; its outer edges follow the rail, 2 cm in at the tail and 6.5 cm
 * in at its front; a centre piece with an arched top and a rounded U foot 10 cm off the back; two side pieces whose tops
 * slope back to rounded outer corners, running on past the centre piece to the tail where they nearly meet; a kick at
 * the tail. Drawn on the mesh's own board, each board's reshaping (surf-quiver.ts boardVisualPoint) carries it to that
 * board's rails and tail. (The feet stand on boardRidingSurface, unchanged.) */
export const DECK_PAD={back:BOARD.tail+.03,front:BOARD.tail+.36,centre:.042,gap:.005,centreFoot:.10,inset:[.02,.065],slope:.06,corner:.022,kick:.055} as const;
const padClamp=(v:number)=>Math.max(0,Math.min(1,v));
/** The pad's outer edge (|z|, m) at x: the rail, inset. */
export function deckPadOuter(x:number){
 const t=padClamp((x-BOARD.tail)/BOARD.length),s=padClamp((x-DECK_PAD.back)/(DECK_PAD.front-DECK_PAD.back));
 return boardWidth(t)-(DECK_PAD.inset[0]+(DECK_PAD.inset[1]-DECK_PAD.inset[0])*s);
}
/** The centre piece's rounded U foot: how far (m) above the back its foot reaches at z. */
export const DECK_PAD_FOOT_RISE=.022;
/** A side piece's inner edge (|z|, m) at x: a gap off the centre piece, round its U foot, and below it in to a hairline
 * gap at the stringer, the two sides meeting at the tail (the template's). */
export function deckPadInner(x:number){
 const foot=DECK_PAD.back+DECK_PAD.centreFoot,u=padClamp((x-foot)/DECK_PAD_FOOT_RISE);
 return x<foot?DECK_PAD.gap/2:DECK_PAD.centre*Math.sqrt(u)+DECK_PAD.gap;
}
/** The drawn pad's top: its foam, the kick at the tail, the centre's arch bar (as the riding surface's). */
/** Whether the board frame the feet are fitted to carries a deck pad (its userData.deckPad, set as its board is shown;
 * padded unless told otherwise). */
export const framePadded=(frame?:{userData:Record<string,unknown>})=>frame?.userData.deckPad!==false;
export function deckPadSurface(x:number,z=0){
 const kick=Math.max(0,1-(x-DECK_PAD.back)/DECK_PAD.kick);
 const arch=Math.max(0,1-Math.abs(z)/.033)*Math.max(0,Math.sin(Math.PI*(x-TAIL_PAD.back)/(TAIL_PAD.front-TAIL_PAD.back)));
 return boardDeck(x,z)+.004+.018*kick+.006*arch;
}
/** Longitudinal rings give the deck, bottom and rails the same continuous rocker. */
export function createBoardGeometry(){
 const rows=144,around=48,p:number[]=[],uv:number[]=[],idx:number[]=[];
 for(let i=0;i<=rows;i++){
  const t=i/rows,x=BOARD.tail+BOARD.length*t,w=boardWidth(t);
  for(let j=0;j<=around;j++){
   const a=j/around*Math.PI*2;
   const z=w*Math.cos(a);
   p.push(x,Math.sin(a)>=0?boardDeck(x,z):boardBottom(x,z),z);uv.push(t,j/around);
  }
 }
 for(let i=0;i<rows;i++)for(let j=0;j<around;j++){
  const a=i*(around+1)+j,b=a+around+1;
  idx.push(a,b,a+1,a+1,b,b+1);
 }
 for(const i of [0,rows]){
  const center=p.length/3,x=BOARD.tail+BOARD.length*i/rows;
  p.push(x,boardRocker(x),0);
  uv.push(i/rows,.5);
  for(let j=0;j<around;j++){
   const a=i*(around+1)+j;
   if(i===0)idx.push(center,a,a+1);else idx.push(center,a+1,a);
  }
 }
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));
 g.setAttribute('uv',new Float32BufferAttribute(uv,2));
 g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
