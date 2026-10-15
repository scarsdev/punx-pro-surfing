import {BOARD_PLANS,SWALLOW_DEPTH,QUIVER,QUIVER_ORDER,boardFit,boardLength,boardPlanShare,feetInches,getBoardHandling,isBoardId,recommendedBoard,type BoardId} from './surf-quiver';

/**
 * Free Surf's board select, after the wave height (user, Oct 2026: "we need a board select screen after wave height
 * select screen", "and 5 audio events"): the quiver smallest to biggest (surf-quiver.ts), opening on the board made for
 * the chosen swell; each board's own call as the picker lands on it.
 */
export const FREE_SURF_BOARDS=QUIVER_ORDER;
/** The audio slot for a board's call (audio-allocations.ts). */
export const freeSurfBoardEvent=(id:BoardId)=>`ui:board-${id}`;
/** The board's name on the picker: STEP-UP 6'4" (the gun's length in this swell). */
export const freeSurfBoardName=(id:BoardId,height?:number)=>`${id==='stepup'?'STEP-UP':id.toUpperCase()} ${feetInches(boardLength(id,height))}`;
/** The board's feel in a line. */
export const FREE_SURF_BOARD_FEEL:Readonly<Record<BoardId,string>>={
 fish:'Squirty bursts of speed · turns anywhere · spins fastest',
 shortboard:'Responsive rails · full air lift · precise in the tube',
 stepup:'More drive to reach the bigger sections · a little less snap',
 gun:'Big drive and a calm line in heavy water · long turns',
 longboard:'Gliding trim · smooth rail arcs · slow rotations',
};
/** One step along the quiver (no wrap, as the swell picker). */
export function stepFreeSurfBoard(id:BoardId,direction:number):BoardId{
 const i=Math.max(0,FREE_SURF_BOARDS.indexOf(id)),next=Math.max(0,Math.min(FREE_SURF_BOARDS.length-1,i+Math.sign(direction)));
 return FREE_SURF_BOARDS[next];
}
/** The board a stage URL asks for (?board=), if any. */
export const freeSurfBoardFromQuery=(query:URLSearchParams):BoardId|undefined=>{const v=query.get('board');return isBoardId(v)?v:undefined;};
/** How the board sits in this swell: made for it, too small (short of drive), or too big (stiff to turn). */
export function freeSurfBoardFit(id:BoardId,height:number):'made'|'small'|'big'|'ok'{
 if(recommendedBoard(height)===id)return 'made';
 const f=boardFit(id,height);return f.drive<1?'small':f.turn<1?'big':'ok';
}
/** The board's drive, turn and air spin in this swell (0-1 bars, the fit included). */
export function freeSurfBoardStats(id:BoardId,height:number){
 const b=getBoardHandling(id,height),f=boardFit(id,height),bar=(v:number,lo:number,hi:number)=>Math.max(.04,Math.min(1,(v-lo)/(hi-lo)));
 return {drive:bar(b.drive*f.drive,.7,1.25),turn:bar(b.rail/b.yawInertia*f.turn,.35,1.35),spin:bar(b.spin,.45,1.3)};
}
/** A board's outline seen from above (SVG path, nose to the right), at its true length and width, centred in a box
 * `width` wide and `height` tall at `scale` px an inch. */
export function freeSurfBoardOutline(id:BoardId,boardHeight:number,width=600,height=130,scale=5.3){
 const S=BOARD_PLANS[id],len=boardLength(id,boardHeight),half=S.width*scale/2,L=len*scale,x0=(width-L)/2,cy=height/2,N=48;
 const f=(t:number)=>boardPlanShare(id,t);
 const top:string[]=[],bottom:string[]=[];
 // (Points crowd toward the nose and tail, so a round nose stays round.)
 for(let i=0;i<=N;i++){const t=.5-.5*Math.cos(Math.PI*i/N),x=x0+t*L,w=f(t)*half;top.push(`${x.toFixed(1)} ${(cy-w).toFixed(1)}`);bottom.unshift(`${x.toFixed(1)} ${(cy+w).toFixed(1)}`);}
 const notch=S.swallow?` L${(x0+L*SWALLOW_DEPTH).toFixed(1)} ${cy.toFixed(1)}`:'';
 const outline=`M${top.join(' L')} L${bottom.join(' L')}${notch} Z`;
 // Fins near the tail: a twin (the fish), a thruster, or a single (the log).
 const fin=(t:number,off:number)=>`M${(x0+t*L).toFixed(1)} ${(cy+off*half).toFixed(1)} l${(-5*scale/5.3).toFixed(1)} 0`;
 const fins=S.fins==='twin'?[fin(.1,-.55),fin(.1,.55)]:S.fins==='single'?[fin(.07,0)]:[fin(.12,-.58),fin(.12,.58),fin(.05,0)];
 return {outline,stringer:`M${(x0+L*.03).toFixed(1)} ${cy} L${(x0+L*.97).toFixed(1)} ${cy}`,fins:fins.join(' '),length:len};
}

export const freeSurfBoardMadeFor=(id:BoardId)=>QUIVER[id].madeFor;
