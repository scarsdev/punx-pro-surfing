import * as T from 'three';

/**
 * Water thrown on the lens (the user, Oct 2026, of Angourie's close whale: "a huge splash that puts drops [on] the
 * camera view"; then, Oct 24: "current drops on screen are not good enough": they were DOM beads that read as floating
 * bubbles; and "drops on screen should gather and run gravity fed like on a windshield"). Drops on the glass the way
 * rain sits on a windshield: they gather (drops that touch run together into one), and once one is heavy enough it runs
 * down, the heavier the faster, catching on the glass now and then, sweeping up the drops in its path and leaving beads
 * behind it as it goes, till it's too small to run and stops; the small ones cling and slowly dry. Each is a little
 * lens, out of focus on the glass: the picture through it turned over and soft. From a big near splash a sheet of water
 * washes down the picture first, and the glass stays wet a moment.
 * The drops are drawn into a small normal map (this canvas: red/green the drop's slope, blue its thickness), which the
 * picture's last pass refracts the frame through (clearwater-glare.ts, lens water).
 */
export const LENS_DROPS={max:170,
 /** Drops a splash throws (fewest to most) and their radius (share of the screen's height; most small), and the fine
  * spatter with them. */
 count:[14,60] as const,radius:[.006,.042] as const,spatter:[20,90] as const,droplet:[.0035,.008] as const,
 /** A drop this big (radius) runs; how hard it's pulled down once it does (screen heights/s², more the heavier), the
  * glass's drag on it (/s), how often a running drop catches for a moment (/s), how long a thrown drop sits before it
  * can run (s), and its drift sideways (screen heights/s). */
 runs:.016,gravity:1.7,drag:2,catches:1.6,settle:[.08,.35] as const,wander:.03,
 /** A running drop leaves a bead behind every `trail` of its radii it runs (this share of its radius), losing that much
  * water (as old as it: they're the same splash's). */
 trail:2.2,bead:[.12,.24] as const,
 /** Drying: radius lost a second (screen heights; small ones go first), and the longest any drop stays (s). */
 dries:.0018,longest:9,
 /** A near splash's sheet of water (from a splash this strong, washing down in `sheetSeconds`); the glass dries in
  * `dry` s. */
 sheet:.55,sheetSeconds:.75,dry:1.1,
 /** The lens coming up out of the water (a wipeout's hold-down, the user's clip, Nov 1 2026): the water on it drains off
  * down the picture over `drainSeconds`, leaving drops behind it all over (most small and sharp, a few big enough to
  * run) and fine beads; then spray still coming down off the wave that went over lands on it now and then, `drizzle`
  * drops a second (most to fewest) for `drizzleSeconds`, thinning out. */
 surfaced:{count:56,radius:[.005,.036] as const,spatter:96,drainSeconds:1.1,drizzle:[3,.6] as const,drizzleSeconds:4.5},
 /** The normal map's width (px; its height keeps the screen's shape). */width:384} as const;

/** A drop: where (screen heights from the top left), its radius, clock, how long it sits before it can run, its speed
 * (down and across), how far it's run since its last bead, and its shape (`wide`: wider or narrower than round;
 * `lumps`: drops it has run together with, offsets and radii as shares of its radius, so it's a blob). */
interface Drop {x:number;y:number;r:number;age:number;settle:number;vy:number;vx:number;run:number;wide:number;lumps:number[];gone?:boolean}

/** One drop's slope and thickness (red/green the slope out from its middle, blue how thick, alpha its edge). */
function beadSprite(){
 const n=64,canvas=document.createElement('canvas');canvas.width=canvas.height=n;const g=canvas.getContext('2d')!,img=g.createImageData(n,n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const u=(i+.5)/(n/2)-1,v=(j+.5)/(n/2)-1,r=Math.hypot(u,v),o=(j*n+i)*4;if(r>=1){img.data[o+3]=0;continue;}
  // (A drop on glass: flatter on top than a sphere, steepest at its rim; its edge soft, as it's out of focus.)
  const h=Math.pow(1-r*r,.65),k=1/(h+.35);
  img.data[o]=Math.round(128+127*Math.max(-1,Math.min(1,u*k*.75)));img.data[o+1]=Math.round(128+127*Math.max(-1,Math.min(1,v*k*.75)));
  img.data[o+2]=Math.round(255*Math.min(1,h*1.15));img.data[o+3]=Math.round(255*Math.min(1,(1-r)/.3));
 }
 g.putImageData(img,0,0);return canvas;
}

export function createLensDrops(){
 const canvas=document.createElement('canvas'),g=canvas.getContext('2d')!,bead=beadSprite();
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.NoColorSpace;texture.generateMipmaps=false;texture.minFilter=texture.magFilter=T.LinearFilter;
 let live:Drop[]=[];
 let sheet=0,sheetAge=0,sheetFor:number=LENS_DROPS.sheetSeconds,drain=false,shown=false,aspect=0,wet=0,drizzle=-1;
 // Splashes on their way to the lens: seconds till they land, how hard, from which side.
 let coming:{in:number;strength:number;side:number}[]=[];
 const L=LENS_DROPS,between=(r:readonly [number,number],t:number)=>r[0]+(r[1]-r[0])*t;
 // (A splash's sheet thins as it washes down; draining off, the water stays thick below its edge till it's gone.)
 const sheetNow=()=>sheet<=0?0:sheet*(drain?1-Math.max(0,sheetAge/sheetFor-.8)/.2:1-sheetAge/sheetFor);
 const fit=()=>{const a=innerWidth/Math.max(1,innerHeight);if(Math.abs(a-aspect)<.01)return;aspect=a;canvas.width=L.width;canvas.height=Math.max(8,Math.round(L.width/a));};
 const add=(x:number,y:number,r:number,age=0)=>{if(live.length>=L.max)return;
  const lumps:number[]=[];if(r>L.runs*.8)for(let i=Math.floor(Math.random()*3);i>0;i--){const a=Math.random()*Math.PI*2;lumps.push(Math.cos(a)*.5,Math.sin(a)*.5,.4+Math.random()*.3);}
  live.push({x,y,r,age,settle:between(L.settle,Math.random()),vy:0,vx:0,run:0,wide:.85+Math.random()*.3,lumps});};
 /** Two drops that touch run together: the bigger takes the smaller's water (and keeps its shape, a lump the more). */
 function gather(){
  for(let i=0;i<live.length;i++){const a=live[i];if(a.gone||a.age<0)continue;
   for(let j=i+1;j<live.length;j++){const b=live[j];if(b.gone||b.age<0)continue;
    const dx=a.x-b.x,dy=a.y-b.y,reach=(a.r+b.r)*.82;if(dx*dx+dy*dy>reach*reach)continue;
    const [big,small]=a.r>=b.r?[a,b]:[b,a],A=big.r*big.r,B=small.r*small.r,k=B/(A+B);
    big.x+=(small.x-big.x)*k;big.y+=(small.y-big.y)*k;big.vy+=(small.vy-big.vy)*k;big.r=Math.sqrt(A+B);
    if(big.lumps.length<9&&small.r>big.r*.35)big.lumps.push((small.x-big.x)/big.r*.6,(small.y-big.y)/big.r*.6,small.r/big.r);
    small.gone=true;if(small===a)break;
   }
  }
  live=live.filter(d=>!d.gone);
 }
 return {texture,
  /** The drops on the glass now (to look at: tests, the dev readout). */
  get drops():readonly Readonly<Drop>[]{return live;},
  /** A drop put on the glass by hand (to look at: tests). */
  place(x:number,y:number,r:number){fit();add(x,y,r);const d=live[live.length-1];if(d)d.settle=0;},
  /** Water on the lens now (false: nothing; the picture's last pass needn't refract). */
  get on(){return shown;},
  /** How wet the glass is (0-1): the whole picture a touch soft just after a splash, drying in `dry` s. */
  get wet(){return wet;},
  /** A near splash's sheet washing down the picture: its strength 0-1, and how far down it has run (0 top, 1 bottom). */
  get sheet(){return sheetNow();},get sheetAt(){return Math.min(1.3,sheetAge/sheetFor*1.3);},
  /** The sheet is the lens's own water draining off it, wet below its edge (false: a splash's, washing down behind it). */
  get drain(){return drain&&sheet>0;},
  /** Throw drops on the lens: `strength` 0-1 (how near and hard), `side` -1..1 (where on the screen it came from), landing
   * `after` s from now (the water thrown up takes its time to come down on the camera). */
  splash(strength:number,side=0,after=0){
   if(after>0){coming.push({in:after,strength,side});return;}
   const k=Math.max(0,Math.min(1,strength));if(k<=0)return;fit();
   const n=Math.round(between(L.count,k)),spatter=Math.round(between(L.spatter,k)),w=aspect;
   // (Bunched toward the splash's side, scattered over the rest; x in screen heights.)
   const at=()=>{const bias=Math.random()<.65?side*.45:0;return (.5+bias*.5+(Math.random()-.5)*(1-Math.abs(bias)*.6))*w;};
   for(let i=0;i<n;i++)add(at(),.03+Math.random()*.9,between(L.radius,Math.pow(Math.random(),2.2))*(.65+.5*k),-Math.random()*.1);
   for(let i=0;i<spatter;i++)add(Math.random()*w,Math.random()*.97,between(L.droplet,Math.random()),-Math.random()*.08);
   wet=Math.max(wet,k*.8);
   if(k>L.sheet){sheet=Math.max(sheetNow(),(k-L.sheet)/(1-L.sheet));sheetAge=0;sheetFor=L.sheetSeconds;drain=false;}
  },
  /** The lens has come up out of the water: what's on it drains off down the picture, leaving drops behind it all over
   * (each showing as the water's edge goes past it), and spray still coming down lands on it for a while. */
  surface(){
   const U=L.surfaced;fit();const w=aspect;
   sheet=1;sheetAge=0;sheetFor=U.drainSeconds;drain=true;wet=1;drizzle=0;
   // (Each left where the edge has gone past: y/1.3 of the drain, the edge's soft band half past it. Lower down the water
   // gathers: bigger drops.)
   const left=(y:number)=>-(y+.15)/1.3*U.drainSeconds;
   for(let i=0;i<U.count;i++){const y=.02+Math.random()*.96;add(Math.random()*w,y,between(U.radius,Math.pow(Math.random(),2.4))*(.8+.45*y),left(y));}
   for(let i=0;i<U.spatter;i++){const y=Math.random()*.98;add(Math.random()*w,y,between(L.droplet,Math.random()),left(y));}
  },
  /** Advance by dt (s): drops gather, the heavy ones run and leave beads, the small ones dry; the map redrawn while any
   * are on. */
  update(dt:number){
   if(coming.length&&dt>0){const now=coming.filter(c=>(c.in-=dt)<=0);coming=coming.filter(c=>c.in>0);for(const c of now)this.splash(c.strength,c.side);}
   if(sheet>0){sheetAge+=dt;if(sheetAge>=sheetFor){sheet=0;drain=false;}}
   // Spray still coming down after the lens came up: a drop now and then, thinning out (a big one runs).
   if(drizzle>=0&&dt>0){const U=L.surfaced;drizzle+=dt;
    if(drizzle>=U.drizzleSeconds)drizzle=-1;
    else if(Math.random()<between(U.drizzle,drizzle/U.drizzleSeconds)*dt){fit();const x=Math.random()*aspect,y=.03+Math.random()*.9;
     add(x,y,between(L.radius,Math.pow(Math.random(),3))*.8);for(let i=Math.floor(Math.random()*4);i>0;i--)add(x+(Math.random()-.5)*.05,y+(Math.random()-.5)*.05,between(L.droplet,Math.random()));}}
   wet*=Math.exp(-dt/L.dry);
   if(!live.length){shown=false;return;}
   fit();
   if(dt>0){
    for(const d of live){d.age+=dt;if(d.age<0)continue;
     d.r-=L.dries*dt;if(d.r<.0025||d.age>L.longest){d.gone=true;continue;}
     // Heavy enough, it runs: pulled down the harder the heavier, held back by the glass, catching on it now and then.
     if(d.r>L.runs&&d.age>d.settle){d.vy+=(L.gravity*(1-L.runs/d.r)-L.drag*d.vy)*dt;if(Math.random()<L.catches*dt)d.vy*=.3;}
     else d.vy=Math.max(0,d.vy-dt*.6);
     d.vx+=(Math.random()-.5)*L.wander*12*dt;d.vx*=Math.exp(-dt*5);
     d.x+=d.vx*dt;d.y+=d.vy*dt;
     // Running, it leaves beads behind it (they're its water: it shrinks, and slows to a stop once it's small).
     if(d.vy>.01){d.run+=d.vy*dt;if(d.run>d.r*L.trail){d.run=0;const rb=d.r*between(L.bead,Math.random());
      add(d.x+(Math.random()-.5)*d.r*.5,d.y-d.r*1.3,rb,d.age);d.r=Math.sqrt(Math.max(0,d.r*d.r-rb*rb));}}
     if(d.y-d.r>1.02)d.gone=true;
    }
    gather();
   }
   // Redrawn: a level lens (no slope, no water), then each drop, a running one drawn out longer and narrower. (x and y in
   // screen heights: the map's height in px is one.)
   const H=canvas.height,W=canvas.width;
   g.globalAlpha=1;g.fillStyle='rgb(128,128,0)';g.fillRect(0,0,W,H);
   for(const d of live){if(d.age<0)continue;const r=d.r*H;if(r<.5)continue;
    const s=1+Math.min(.7,d.vy*3),rw=r*d.wide/Math.sqrt(s),rh=r*s;
    g.globalAlpha=Math.min(1,d.age/.05);g.drawImage(bead,d.x*H-rw,d.y*H-rh,rw*2,rh*2);
    for(let k=0;k<d.lumps.length;k+=3){const lr=r*d.lumps[k+2];g.drawImage(bead,d.x*H+d.lumps[k]*r-lr,d.y*H+d.lumps[k+1]*rh-lr,lr*2,lr*2);}}
   g.globalAlpha=1;texture.needsUpdate=true;shown=true;
  },
  /** Wipe the lens (a new ride, a cut, the replay studio). */
  clear(){live=[];coming=[];sheet=0;drain=false;drizzle=-1;wet=0;shown=false;}};
}
export type LensDrops=ReturnType<typeof createLensDrops>;
