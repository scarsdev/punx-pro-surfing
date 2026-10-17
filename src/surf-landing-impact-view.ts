import type {TrickScore} from './surf-scoring';
import {createLandingImpactTracker,landingImpactFrame,LANDING_IMPACTS,type LandingRotation} from './surf-landing-impact';
import './surf-landing-impact.css';
import {reducedMotionQuery} from './motion-preference';

const tau=Math.PI*2;
const random=(n:number)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
/** A bounded canvas burst; no textures, timers or work after the impact ends.
 * The game owns the clock and the banked score. The review page uses this same
 * renderer at a held time, without injecting results into gameplay. */
export function createSurfLandingImpact(viewport:HTMLElement|null){
 const root=document.createElement('div');root.id='surf-landing-impact';root.hidden=true;
 root.innerHTML='<canvas aria-hidden="true"></canvas><div class="landing-impact-title"><span class="landing-impact-kicker" aria-hidden="true">LANDED</span><strong class="landing-impact-number"></strong><b class="landing-impact-word">ROTATION</b><span class="landing-impact-rule" aria-hidden="true"></span></div><span class="landing-impact-announcement" role="status" aria-live="polite" aria-atomic="true"></span>';
 root.querySelector('.landing-impact-title')!.setAttribute('aria-hidden','true');
 document.body.append(root);
 const canvas=root.querySelector('canvas')!,ctx=canvas.getContext('2d');
 const title=root.querySelector<HTMLElement>('.landing-impact-title')!,number=root.querySelector('strong')!;
 const announcement=root.querySelector('.landing-impact-announcement')!;
 const tracker=createLandingImpactTracker(),motion=reducedMotionQuery;
 let active:LandingRotation|null=null,age=0,width=0,height=0,dpr=0,triggers=0;
 const restoreWorld=()=>{viewport?.classList.remove('rotation-impact-world');viewport?.style.removeProperty('--impact-x');viewport?.style.removeProperty('--impact-y');viewport?.style.removeProperty('--impact-scale');};
 const clear=()=>{active=null;root.hidden=true;announcement.textContent='';restoreWorld();};
 const visibility=()=>{if(document.hidden)clear();};
 document.addEventListener('visibilitychange',visibility);
 function paint(degrees:LandingRotation,t:number,reduced:boolean){
  const frame=landingImpactFrame(degrees,t,reduced),config=LANDING_IMPACTS[degrees];
  if(!frame.active){clear();return;}
  root.hidden=false;root.dataset.rotation=String(degrees);root.dataset.reducedMotion=String(reduced);
  root.style.opacity=String(frame.opacity);
  title.style.transform=`translate(${frame.x*.25}px,${frame.y*.25}px) rotate(-4deg) scale(${frame.scale})`;
  number.textContent=String(degrees);
  if(viewport&&!reduced){
   viewport.classList.add('rotation-impact-world');viewport.style.setProperty('--impact-x',`${frame.x}px`);viewport.style.setProperty('--impact-y',`${frame.y}px`);viewport.style.setProperty('--impact-scale',String(Math.max(frame.worldScale,1+2*Math.max(Math.abs(frame.x)/innerWidth,Math.abs(frame.y)/innerHeight)+.004)));
  }else restoreWorld();
  if(!ctx)return;
  const ratio=Math.min(1.5,devicePixelRatio||1);
  if(width!==innerWidth||height!==innerHeight||dpr!==ratio){width=innerWidth;height=innerHeight;dpr=ratio;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
  const cx=width*.5,cy=height*.48,extent=Math.hypot(width,height)*.5;
  // A single warm ignition, then dissipating colour; no repeated flashes.
  const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,extent*.9);
  glow.addColorStop(0,'rgba(255,202,93,.4)');glow.addColorStop(.35,'rgba(255,75,28,.2)');glow.addColorStop(1,'rgba(3,16,31,.44)');
  ctx.globalAlpha=reduced?.35:Math.max(.2,1-t/config.duration);ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);ctx.globalAlpha=1;
  if(reduced)return;
  ctx.save();ctx.translate(cx+frame.x*.35,cy+frame.y*.35);
  // Jagged blast silhouette and burning rays expand out of the landing stamp.
  const expansion=1-Math.exp(-t*5),radius=extent*(.12+expansion*.8)*config.power;
  ctx.globalAlpha=Math.max(0,1-t/.95)*.8;
  ctx.fillStyle='#ff8a35';ctx.beginPath();
  for(let i=0;i<96;i++){const a=i/96*tau,r=radius*(i%2?.28+random(i+21)*.14:.55+random(i+9)*.45);ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r*.75);}
  ctx.closePath();ctx.fill();
  for(let ring=0;ring<config.rings;ring++){
   const rt=t-ring*.065;if(rt<0)continue;
   const reach=(1-Math.exp(-rt*3.7))*extent*(.95+ring*.08)*config.power;
   ctx.globalAlpha=Math.max(0,1-rt/1.15)*.7;ctx.lineWidth=Math.max(1,(1-rt)*6);
   ctx.strokeStyle=ring%2?'#ffae4e':'#a1ffef';ctx.beginPath();ctx.ellipse(0,0,reach,reach*(.52+ring*.04),-.12,0,tau);ctx.stroke();
  }
  for(let i=0;i<config.particles;i++){
   const a=random(i+1)*tau,life=.45+random(i+30)*.8;if(t>life)continue;
   const speed=(.25+random(i+60)*.85)*extent*config.power;
   const r=30+speed*(1-Math.exp(-t*2.8)),tail=(12+random(i+90)*54)*Math.max(.05,1-t/life);
   const x=Math.cos(a)*r,y=Math.sin(a)*r*.82+t*t*90;
   ctx.globalAlpha=Math.pow(1-t/life,.6);ctx.strokeStyle=i%3?'#ffbd65':'#b2fff0';ctx.lineWidth=1+random(i+120)*3;
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-Math.cos(a)*tail,y-Math.sin(a)*tail);ctx.stroke();
   if(i%5===0){ctx.fillStyle='#fff0c9';ctx.fillRect(x,y,3,3);}
  }
  // Four-turn landings send fissures and shock streaks to all screen edges.
  if(degrees===1440){
   ctx.globalAlpha=Math.max(0,1-t/1.3)*.85;
   for(let i=0;i<18;i++){
    const a=i/18*tau,r=extent*(.22+expansion*.27),end=extent*1.5;
    ctx.strokeStyle=i%2?'#91ffe4':'#ffd786';ctx.lineWidth=i%3?2:4;ctx.beginPath();
    for(let j=0;j<=5;j++){const d=r+(end-r)*j/5,angle=a+(j%2?1:-1)*random(i*9+j)*.08;ctx.lineTo(Math.cos(angle)*d,Math.sin(angle)*d);}
    ctx.stroke();
   }
  }
  ctx.restore();ctx.globalAlpha=1;
 }
 return {root,
  update(score:TrickScore|null,dt:number,enabled=true,reduced=motion.matches){
   const next=tracker.consume(score);
   // Consume scores while obscured too, so returning from pause/hidden never
   // produces a stale explosion. This overlay never changes simulation time.
   if(!enabled||document.hidden){clear();return;}
   if(next){active=next;age=0;root.dataset.triggers=String(++triggers);announcement.textContent=`${next} rotation landed!`;}
   else age+=Number.isFinite(dt)?Math.max(0,dt):0;
   if(active)paint(active,age,reduced);
  },
  preview(degrees:LandingRotation,time:number,reduced=motion.matches){paint(degrees,time,reduced);},
  clear,
  reset(){clear();tracker.reset();},
  dispose(){clear();document.removeEventListener('visibilitychange',visibility);root.remove();},
 };
}
