/**
 * The wipeout's page wipe (user, Oct 2026: "instead of a full coloured broadcast blue and white page wipe can we do a
 * more basic gradual wipe like a fast eraser"): the wipeout's last frame held over the screen as a still, the next wave
 * swapped in under it, then the still rubbed away from the left with a soft edge, quickly, onto him paddling in.
 */
export const ERASER={seconds:.55,/** The soft edge's width, % of the sweep. */feather:16,/** Sweep direction (CSS deg, 90 = to the right). */angle:100} as const;
const ease=(t:number)=>t<.5?2*t*t:1-2*(1-t)*(1-t);
/** The still's mask with the eraser `k` (0-1) of the way across: erased behind the edge, kept ahead of it. */
export function eraserMask(k:number){
 const edge=-ERASER.feather+Math.max(0,Math.min(1,k))*(100+ERASER.feather);
 return `linear-gradient(${ERASER.angle}deg,transparent ${edge.toFixed(2)}%,#000 ${(edge+ERASER.feather).toFixed(2)}%)`;
}
export function createEraserWipe(parent:HTMLElement=document.body){
 const still=document.createElement('canvas');still.id='eraser-wipe';still.hidden=true;still.setAttribute('aria-hidden','true');parent.append(still);
 let erasing=-1;
 const mask=(k:number)=>{const m=eraserMask(ease(k));still.style.maskImage=m;still.style.setProperty('-webkit-mask-image',m);};
 return {
  /** The still is over the screen (held, or being rubbed away). */
  get holding(){return !still.hidden;},
  /** Hold the frame just drawn on `source` (call straight after rendering it, before the browser shows it). */
  hold(source:HTMLCanvasElement){
   const r=source.getBoundingClientRect();still.width=source.width;still.height=source.height;
   Object.assign(still.style,{left:`${r.left}px`,top:`${r.top}px`,width:`${r.width}px`,height:`${r.height}px`});
   still.getContext('2d')?.drawImage(source,0,0);mask(0);still.hidden=false;erasing=-1;
  },
  /** Rub the still away (stepped in real seconds by step). */
  erase(){if(!still.hidden)erasing=0;},
  step(dt:number){
   if(erasing<0||!(dt>0))return;erasing+=dt;const k=Math.min(1,erasing/ERASER.seconds);mask(k);
   if(k>=1){still.hidden=true;erasing=-1;}
  },
  clear(){still.hidden=true;erasing=-1;},
  dispose(){still.remove();},
 };
}
export type EraserWipe=ReturnType<typeof createEraserWipe>;
