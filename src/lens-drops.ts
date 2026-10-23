/**
 * Water thrown on the lens (the user, Oct 2026, of Angourie's close whale: "a huge splash that puts drops [on] the
 * camera view"): beads of water over the picture that run down and fade, more and bigger the nearer and harder the
 * splash, weighted to the side of the screen it came from. A pointer-free layer over the canvas; the drops are a pool
 * of DOM beads (a highlight, a dark rim, the picture behind blurred through them), reused.
 */
export const LENS_DROPS={max:70,count:[8,54] as const,radius:[9,40] as const,life:[1.8,3.6] as const,run:[8,70] as const} as const;

interface Drop {el:HTMLDivElement;x:number;y:number;r:number;run:number;age:number;life:number;stretch:number}

export function createLensDrops(parent:HTMLElement=document.body){
 const layer=document.createElement('div');layer.className='lens-drops';layer.setAttribute('aria-hidden','true');
 layer.style.cssText='position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:4';
 parent.appendChild(layer);
 const pool:HTMLDivElement[]=[],live:Drop[]=[];
 const bead=()=>{const el=pool.pop()??document.createElement('div');
  el.style.cssText='position:absolute;left:0;top:0;border-radius:50%;will-change:transform,opacity;'+
   'background:radial-gradient(circle at 34% 30%,rgba(255,255,255,.62),rgba(255,255,255,.1) 34%,rgba(205,228,238,.05) 62%,rgba(255,255,255,.26) 100%);'+
   'box-shadow:inset 0 -3px 4px rgba(0,28,48,.28),inset 0 2px 2px rgba(255,255,255,.35),0 1px 3px rgba(0,0,0,.2);'+
   'backdrop-filter:blur(2.5px) brightness(1.1) saturate(1.15);-webkit-backdrop-filter:blur(2.5px) brightness(1.1) saturate(1.15)';
  layer.appendChild(el);return el;};
 const between=(r:readonly [number,number],t:number)=>r[0]+(r[1]-r[0])*t;
 return {layer,
  /** Throw drops on the lens: `strength` 0-1 (how near and hard), `side` -1..1 (where on the screen it came from). */
  splash(strength:number,side=0){
   const k=Math.max(0,Math.min(1,strength));if(k<=0)return;
   const n=Math.round(between(LENS_DROPS.count,k)),w=innerWidth,h=innerHeight;
   for(let i=0;i<n&&live.length<LENS_DROPS.max;i++){
    // (Bunched toward the splash's side, scattered over the rest.)
    const bias=Math.random()<.65?side*.45:0,x=(.5+bias*.5+(Math.random()-.5)*(1-Math.abs(bias)*.6))*w,y=(.08+Math.random()*.84)*h;
    const r=between(LENS_DROPS.radius,Math.pow(Math.random(),1.6))*(.65+.55*k);
    live.push({el:bead(),x,y,r,run:between(LENS_DROPS.run,Math.random())*(r/20),age:-Math.random()*.12,life:between(LENS_DROPS.life,Math.random()),stretch:1+Math.random()*.35});
   }
  },
  /** Advance by dt (s): the drops run down, stretch and fade. */
  update(dt:number){
   for(let i=live.length-1;i>=0;i--){const d=live[i];d.age+=dt;
    const t=d.age/d.life;
    if(t>=1){d.el.remove();pool.push(d.el);live.splice(i,1);continue;}
    const shown=d.age>=0,y=d.y+Math.max(0,d.age)*d.run*(1+Math.max(0,d.age)),s=d.stretch+Math.max(0,d.age)*.25;
    d.el.style.width=d.el.style.height=`${(d.r*2).toFixed(1)}px`;
    d.el.style.transform=`translate(${(d.x-d.r).toFixed(1)}px,${(y-d.r).toFixed(1)}px) scale(${(1/Math.sqrt(s)).toFixed(3)},${s.toFixed(3)})`;
    d.el.style.opacity=shown?(Math.min(1,d.age/.06)*(1-Math.pow(t,2.2))).toFixed(3):'0';
   }
  },
  /** Wipe the lens (a new ride, a cut). */
  clear(){for(const d of live){d.el.remove();pool.push(d.el);}live.length=0;}};
}
