import * as THREE from 'three';

/**
 * Firelight in the trees by night (moonlight; the user's clip "moonlit stage 2", Oct 2026: "add the warm firelight in
 * the trees"): a few small fires glowing orange among the trees just behind the beach near the break, as the clip's
 * firelit bushes beside the sand. Each is a soft additive glow (the light it throws on the trunks, leaves and sand round
 * it) about a small bright core (the flame), flickering. Built with the coast, drawn only while lit (setLit): by day it
 * costs nothing.
 */
export const FIRELIGHT={
 /** At most this many, from `reach` m up the line of the peak to its far end, `spacing` m apart (each a random step). */
 count:8,reach:[-450,750] as const,spacing:[90,190] as const,
 /** Metres in from the waterline (the trees behind the sand), and the flame's height off the ground. */
 inland:[12,28] as const,height:[1.6,2.4] as const,
 /** Low dry ground only: not up a cliff or a hillside. */
 ground:[.3,18] as const,
 /** Glow (its height; 1.35x as wide, centred a little above the flame, up into the leaves) and core widths (m), and their linear colours (the glow's kept under the tone curve's shoulder: orange, not cream). */
 glow:18,core:1.8,glowColor:[.75,.3,.07] as const,coreColor:[1.6,.85,.32] as const,
};

export interface FireSpot {x:number;y:number;z:number;/** 0..1: its own flicker. */seed:number}

/**
 * Where the fires stand, in the coast's own frame: along its shore line z = a + b x, from `xPeak` + reach, each at the
 * waterline nearest the line (the first ground above the sea going inland) and `inland` m on, on low dry ground.
 * `height` is the ground height at (x, z), undefined off the coast's grid.
 */
export function fireSpots(height:(x:number,z:number)=>number|undefined,shore:readonly [number,number],xPeak:number,seed=7):FireSpot[]{
 const F=FIRELIGHT,[a,b]=shore,l=Math.hypot(1,b),nx=-b/l,nz=1/l;
 let s=seed>>>0||1;const rng=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
 const ground=(x:number,z:number,t:number)=>height(x+nx*t,z+nz*t);
 const out:FireSpot[]=[];
 for(let x=xPeak+F.reach[0];x<=xPeak+F.reach[1]&&out.length<F.count;x+=F.spacing[0]+rng()*(F.spacing[1]-F.spacing[0])){
  const z=a+b*x;let edge:number|undefined;
  // The waterline nearest the shore line: sea one step, land the next going inland (+n).
  for(let k=0;k<300&&edge===undefined;k++)for(const t of k?[k*3,-k*3]:[0]){
   const sea=ground(x,z,t),land=ground(x,z,t+3);
   if(sea!==undefined&&land!==undefined&&sea<=0&&land>0){edge=t+3;break;}
  }
  if(edge===undefined)continue;
  const t=edge+F.inland[0]+rng()*(F.inland[1]-F.inland[0]),h=ground(x,z,t),behind=ground(x,z,t+8);
  if(h===undefined||behind===undefined||h<F.ground[0]||h>F.ground[1]||behind<=0)continue;
  out.push({x:x+nx*t,y:h+F.height[0]+rng()*(F.height[1]-F.height[0]),z:z+nz*t,seed:rng()});
 }
 return out;
}

/** A soft round falloff, white: the sprites take their colour from the material. */
function glowTexture(){
 const size=64,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const g=canvas.getContext('2d')!,r=g.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
 r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.18,'rgba(255,255,255,.55)');r.addColorStop(.45,'rgba(255,255,255,.16)');r.addColorStop(1,'rgba(255,255,255,0)');
 g.fillStyle=r;g.fillRect(0,0,size,size);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.NoColorSpace;return texture;
}

/** The fires at `spots` (coast frame: add the group to the coast's root). */
export function createFirelight(spots:readonly FireSpot[]){
 const F=FIRELIGHT,group=new THREE.Group();group.name='Firelight in the trees';group.visible=false;
 const map=typeof document==='undefined'?null:glowTexture();
 const material=(color:readonly number[])=>new THREE.SpriteMaterial({map,color:new THREE.Color().fromArray(color),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false});
 const glowMaterial=material(F.glowColor),coreMaterial=material(F.coreColor);
 const fires=spots.map(p=>{
  const glow=new THREE.Sprite(glowMaterial),core=new THREE.Sprite(coreMaterial);
  glow.position.set(p.x,p.y+.8,p.z);core.position.set(p.x,p.y,p.z);glow.frustumCulled=core.frustumCulled=false;
  group.add(glow,core);return {glow,core,seed:p.seed};
 });
 let lit=0;
 return {group,
  /** 0 (day: not drawn) to 1 (moonlight). */
  setLit(k:number){lit=THREE.MathUtils.clamp(k,0,1);group.visible=lit>0&&fires.length>0;glowMaterial.opacity=coreMaterial.opacity=lit;},
  /** Each frame: the flames flicker (two incommensurate wobbles and a quick flutter each). */
  update(t:number){
   if(!group.visible)return;
   for(const f of fires){
    const w=t*(1+f.seed),flick=.82+.1*Math.sin(w*2.3+f.seed*40)+.06*Math.sin(w*5.9+f.seed*17)+.04*Math.sin(w*13.7);
    const size=F.glow*(.85+.3*f.seed)*flick;f.glow.scale.set(size*1.35,size,1); // wider than tall: it lights the tree linef.core.scale.set(F.core*flick,F.core*1.35*flick,1);
   }
  },
  dispose(){map?.dispose();glowMaterial.dispose();coreMaterial.dispose();group.clear();}};
}
