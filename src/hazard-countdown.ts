import type {Encounter,Species} from './wildlife';

/**
 * Hazard countdown (user, Oct 2026: "we need an indicator counting down to obstacles like kayaks as most views dont
 * allow the user to see them until last second and then its usually a collision"): the nearest hurdle or shark still
 * ahead, in metres down the line, from `within` m out until the rider is past it or it's beaten. Its name, where on the
 * face it sits (`lane`) and how to beat it (`beat`) go with it. Every one from 100 m out (user, Oct 2026: "All obstacles
 * need warning from 100m out"; first kayakers 45 m, the dinghy 65 m, a shark 80 m). The dinghy is called that on screen
 * (the user's pick over "inflatable").
 */
export const HAZARD_COUNTDOWN:Readonly<Partial<Record<Species,{within:number;name:string;lane:string;beat:string}>>>={
 kayak:{within:100,name:'KAYAKERS',lane:'ON THE LIP',beat:'AIR THEM OR SPRAY THEM'},
 dinghy:{within:100,name:'DINGHY',lane:'HIGH ON THE FACE',beat:'AIR IT OR SPRAY IT'},
 shark:{within:100,name:'SHARK',lane:'FIN LOW ON THE FACE',beat:'GO HIGH OR AIR IT'},
 jetski:{within:100,name:'JET SKI',lane:'COMING UP THE FACE',beat:'AIR IT OR SPRAY IT'},
 loneski:{within:100,name:'JET SKI',lane:'ON THE LIP',beat:'AIR IT OR SPRAY IT'},
 kook:{within:100,name:'KOOK',lane:'ON THE SHOULDER',beat:'AIR OVER THEM'},
};
/** Metres out at which the countdown turns urgent (it pulses). */
export const HAZARD_URGENT=12;

export interface HazardTarget {species:Species;/** Metres down the line to it. */metres:number;/** 1 as it comes in range, 0 on it. */share:number}

/** The nearest counted-down hazard ahead of a rider at `riderX` (wave-local metres down the line), if one is in range. */
export function hazardCountdown(list:readonly Encounter[],riderX:number):HazardTarget|undefined{
 let best:HazardTarget|undefined;
 for(const e of list){
  const c=HAZARD_COUNTDOWN[e.species];if(!c||e.done)continue;
  const metres=e.x-riderX;
  if(metres<0||metres>c.within||best&&metres>=best.metres)continue;
  best={species:e.species,metres,share:metres/c.within};
 }
 return best;
}

/** The placard: shadowed text on the scene in the game's HUD style (hazard-countdown.css). */
export function createHazardCountdown(parent:HTMLElement=document.body){
 const el=document.createElement('div');el.id='hazard-countdown';el.hidden=true;el.setAttribute('role','status');el.setAttribute('aria-live','polite');
 el.innerHTML='<small><i aria-hidden="true">▲</i><span class="hc-name"></span><em class="hc-lane"></em></small><strong><span class="hc-metres"></span><b>M</b></strong><span class="hc-bar"><span></span></span><span class="hc-beat"></span>';
 parent.append(el);
 const q=<T extends HTMLElement>(s:string)=>el.querySelector(s) as T;
 const name=q('.hc-name'),lane=q('.hc-lane'),metres=q('.hc-metres'),fill=q<HTMLElement>('.hc-bar>span'),beat=q('.hc-beat');
 let shown:Species|undefined,lastMetres=-1;
 return {el,
  /** Each frame: the hazard to count down to, or none. */
  update(target:HazardTarget|undefined){
   if(!target){if(shown){el.hidden=true;shown=undefined;lastMetres=-1;}return;}
   const c=HAZARD_COUNTDOWN[target.species]!;
   if(shown!==target.species){shown=target.species;name.textContent=c.name;lane.textContent=c.lane;beat.textContent=c.beat;el.dataset.species=target.species;el.dataset.tone=target.species==='shark'?'hazard':'rule';el.hidden=false;}
   const m=Math.max(0,Math.ceil(target.metres));
   if(m!==lastMetres){lastMetres=m;metres.textContent=String(m);el.dataset.urgent=String(target.metres<=HAZARD_URGENT);}
   fill.style.transform=`scaleX(${Math.max(0,Math.min(1,target.share)).toFixed(3)})`;
  },
  dispose(){el.remove();}};
}
