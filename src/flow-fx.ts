/**
 * The flow meter's fire (user, Oct 2026: "I want fireball, explosions of points energy hammering the meter and then
 * leaving the effected meter cells sizzling and smoking"): a particle system on its own canvas over the HUD. The points
 * fly in as a fireball (a white-hot core trailing flame, sparks and smoke); where they land a quick run of explosions
 * hammers the meter (a flash, a burst of flame, a shockwave, sparks and embers thrown off, smoke rolling up); then the
 * cells they filled stay hot, glowing and spitting sparks with smoke curling off them, until they cool. Fire is drawn
 * additively from pre-rendered soft sprites, smoke over it normally; nothing is drawn (or cleared) while it's idle.
 * The meter itself never moves.
 */
export const FLOW_FX={
 /** Most particles alive at once. */max:1400,
 /** Explosions per hit: one, plus one per this many HUD fill units, up to `blasts`; `gap` (s) between them. */perBlast:5,blasts:4,gap:.075,
 /** How long a hit cell stays hot (s). */sizzle:2.8,
 /** Canvas resolution cap (device pixels per CSS pixel). */dpr:1.5,
};
type Kind='fire'|'smoke'|'spark'|'ember'|'flash'|'ring';
interface Particle {kind:Kind;x:number;y:number;vx:number;vy:number;age:number;life:number;size:number;grow:number;drag:number;gravity:number;spin:number;heat:number}
export interface FlowCell {x:number;y:number;angle:number;length:number;width:number}
interface HotCell extends FlowCell {age:number;seed:number}

const TEMPS=10;
/** Soft round sprites: fire from white-hot to deep red, and smoke. */
function sprites(){
 const make=(paint:(g:CanvasRenderingContext2D,s:number)=>void,s=64)=>{const c=document.createElement('canvas');c.width=c.height=s;paint(c.getContext('2d')!,s);return c;};
 const fire=Array.from({length:TEMPS},(_,i)=>{const t=i/(TEMPS-1);
  // white -> yellow -> orange -> red -> ember
  const r=255,g=Math.round(255-t*200),b=Math.round(Math.max(0,235-t*520)),inner=`rgba(${r},${Math.min(255,g+40)},${Math.min(255,b+60)},1)`,mid=`rgba(${r},${g},${b},${.75-.25*t})`;
  return make((x,s)=>{const gr=x.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);gr.addColorStop(0,inner);gr.addColorStop(.35,mid);gr.addColorStop(1,'rgba(255,60,0,0)');x.fillStyle=gr;x.fillRect(0,0,s,s);});
 });
 const smoke=make((x,s)=>{const gr=x.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);gr.addColorStop(0,'rgba(58,52,48,.55)');gr.addColorStop(.5,'rgba(70,64,60,.28)');gr.addColorStop(1,'rgba(80,74,70,0)');x.fillStyle=gr;x.fillRect(0,0,s,s);});
 return {fire,smoke};
}

export function createFlowFx(){
 const canvas=document.createElement('canvas');canvas.id='flow-fx';canvas.setAttribute('aria-hidden','true');
 Object.assign(canvas.style,{position:'fixed',left:'0',top:'0',width:'100vw',height:'100vh',pointerEvents:'none',zIndex:'10'});
 document.body.append(canvas);
 const g=canvas.getContext('2d')!;const art=sprites();
 const pool:Particle[]=[];let alive=0,dirty=false,clock=0,ratio=1;
 const hot:HotCell[]=[];const queued:{at:number;x:number;y:number;power:number}[]=[];
 function size(){ratio=Math.min(FLOW_FX.dpr,devicePixelRatio||1);const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}}
 size();addEventListener('resize',size);
 const rnd=(a:number,b:number)=>a+Math.random()*(b-a);
 function emit(kind:Kind,x:number,y:number,vx:number,vy:number,life:number,size:number,o:Partial<Particle>={}){
  if(alive>=FLOW_FX.max)return;
  const p=pool[alive]??(pool[alive]={} as Particle);alive++;
  Object.assign(p,{kind,x,y,vx,vy,age:0,life,size,grow:0,drag:0,gravity:0,spin:0,heat:0},o);
 }
 /** One explosion of the points' energy at (x, y) (CSS px), `power` 0-1. */
 function blast(x:number,y:number,power:number){
  const k=.6+.6*power;
  emit('flash',x,y,0,0,.16,120*k);
  emit('ring',x,y,0,0,.38,14,{grow:300*k});
  // The fireball: a hot core, slow billows rolling out and up, and fast fingers of flame shooting through them.
  for(let i=0;i<Math.round(34*k);i++){const a=rnd(0,Math.PI*2),v=rnd(40,240)*k;
   emit('fire',x+Math.cos(a)*rnd(0,6),y+Math.sin(a)*rnd(0,6),Math.cos(a)*v,Math.sin(a)*v-rnd(0,40),rnd(.32,.75),rnd(10,24)*k,{grow:rnd(30,80),drag:rnd(3.5,6),gravity:-60,heat:rnd(0,.25)});}
  for(let i=0;i<Math.round(10*k);i++){const a=rnd(0,Math.PI*2),v=rnd(30,90)*k;
   emit('fire',x+rnd(-8,8),y+rnd(-8,8),Math.cos(a)*v,Math.sin(a)*v-rnd(40,90),rnd(.6,1),rnd(18,30)*k,{grow:rnd(20,45),drag:2.4,gravity:-110,heat:rnd(.15,.35)});}
  for(let f=0;f<Math.round(7*k);f++){const a=rnd(0,Math.PI*2),v=rnd(380,720)*k;
   for(let j=0;j<5;j++)emit('fire',x,y,Math.cos(a)*v*(1-j*.13),Math.sin(a)*v*(1-j*.13),rnd(.22,.4),rnd(5,9)*k*(1-j*.12),{grow:rnd(10,30),drag:rnd(5,7),gravity:-30,heat:.1+j*.08});}
  for(let i=0;i<Math.round(26*k);i++){const a=rnd(0,Math.PI*2),v=rnd(260,620)*k;
   emit('spark',x,y,Math.cos(a)*v,Math.sin(a)*v,rnd(.25,.6),rnd(1.4,2.6),{drag:2.2,gravity:620});}
  for(let i=0;i<Math.round(12*k);i++){const a=rnd(-Math.PI,0),v=rnd(90,260)*k;
   emit('ember',x,y,Math.cos(a)*v,Math.sin(a)*v,rnd(.8,1.6),rnd(2,3.6),{drag:1.6,gravity:260});}
  for(let i=0;i<Math.round(7*k);i++)
   emit('smoke',x+rnd(-10,10),y+rnd(-10,10),rnd(-30,30),rnd(-90,-40),rnd(1.1,1.9),rnd(14,24)*k,{grow:rnd(30,55),drag:1.2,gravity:-30,age:-rnd(.05,.25)});
  dirty=true;
 }
 const busy=()=>alive>0||hot.length>0||queued.length>0;
 function step(dt:number){
  clock+=dt;
  for(let i=queued.length-1;i>=0;i--)if(clock>=queued[i].at){const q=queued[i];queued.splice(i,1);blast(q.x,q.y,q.power);}
  // The hot cells: glow (drawn below), sizzle sparks and curls of smoke while they cool.
  for(let i=hot.length-1;i>=0;i--){const c=hot[i];c.age+=dt;const heat=1-c.age/FLOW_FX.sizzle;if(heat<=0){hot.splice(i,1);continue;}
   const along=()=>{const s=rnd(-.5,.5)*c.length;return [c.x+Math.cos(c.angle)*s,c.y+Math.sin(c.angle)*s] as const;};
   if(Math.random()<dt*28*heat){const [x,y]=along();const a=rnd(-Math.PI*.9,-Math.PI*.1),v=rnd(60,220);emit('spark',x,y,Math.cos(a)*v,Math.sin(a)*v,rnd(.15,.4),rnd(1,1.8),{drag:2,gravity:500});}
   if(Math.random()<dt*10*heat){const [x,y]=along();emit('smoke',x,y,rnd(-12,12),rnd(-60,-30),rnd(1.2,2.2),rnd(6,11),{grow:rnd(22,40),drag:.8,gravity:-24,spin:rnd(-1,1)});}
   if(Math.random()<dt*6*heat*heat){const [x,y]=along();emit('fire',x,y,rnd(-8,8),rnd(-50,-20),rnd(.2,.4),rnd(5,9),{grow:10,drag:2,gravity:-80,heat:.35});}
  }
  for(let i=0;i<alive;i++){const p=pool[i];p.age+=dt;
   if(p.age>=p.life){alive--;const last=pool[alive];pool[alive]=p;pool[i]=last;i--;continue;}
   if(p.age<0)continue;
   const d=Math.exp(-p.drag*dt);p.vx*=d;p.vy=p.vy*d+p.gravity*dt;
   if(p.kind==='smoke')p.vx+=Math.sin(clock*2.3+p.y*.04+p.spin*3)*14*dt;
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.size+=p.grow*dt;
  }
 }
 function draw(){
  if(!dirty)return;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);
  if(!alive&&!hot.length){dirty=false;return;}
  g.setTransform(ratio,0,0,ratio,0,0);
  // Smoke first, normally, so the fire burns in front of it.
  g.globalCompositeOperation='source-over';
  for(let i=0;i<alive;i++){const p=pool[i];if(p.kind!=='smoke'||p.age<0)continue;const t=p.age/p.life,a=Math.sin(Math.min(1,t*4)*Math.PI/2)*(1-t);g.globalAlpha=a*.9;const s=p.size;g.drawImage(art.smoke,p.x-s,p.y-s,s*2,s*2);}
  g.globalCompositeOperation='lighter';
  // The hot cells' glow: white-orange cooling to red, flickering.
  for(const c of hot){const heat=Math.max(0,1-c.age/FLOW_FX.sizzle),flicker=.78+.22*Math.sin(clock*31+c.seed)*Math.sin(clock*17+c.seed*2.1);
   const spr=art.fire[Math.min(TEMPS-1,Math.floor((1-heat)*(TEMPS-3))+1)];g.globalAlpha=Math.min(1,heat*1.15)*flicker;
   for(let k=-1;k<=1;k++){const x=c.x+Math.cos(c.angle)*k*c.length*.32,y=c.y+Math.sin(c.angle)*k*c.length*.32,s=c.width*(.9+.5*heat);g.drawImage(spr,x-s,y-s,s*2,s*2);}}
  for(let i=0;i<alive;i++){const p=pool[i];if(p.age<0)continue;const t=p.age/p.life;
   if(p.kind==='fire'){const temp=Math.min(TEMPS-1,Math.floor((p.heat+t*(1-p.heat))*TEMPS));g.globalAlpha=(1-t)*(t<.08?t/.08:1);const s=p.size;g.drawImage(art.fire[temp],p.x-s,p.y-s,s*2,s*2);}
   else if(p.kind==='flash'){g.globalAlpha=(1-t)*(1-t);const s=p.size*(.6+.6*t);g.drawImage(art.fire[0],p.x-s,p.y-s,s*2,s*2);}
   else if(p.kind==='ember'){g.globalAlpha=(1-t)*(.7+.3*Math.sin(clock*40+i));const s=p.size*3;g.drawImage(art.fire[2+Math.floor(t*5)],p.x-s,p.y-s,s*2,s*2);}
  }
  // Sparks and the shockwave as strokes.
  g.lineCap='round';
  for(let i=0;i<alive;i++){const p=pool[i];if(p.age<0)continue;const t=p.age/p.life;
   if(p.kind==='spark'){g.globalAlpha=1-t;g.strokeStyle=t<.35?'#fff6d0':t<.7?'#ffc04a':'#ff6a1f';g.lineWidth=p.size;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-p.vx*.028,p.y-p.vy*.028);g.stroke();}
   else if(p.kind==='ring'){g.globalAlpha=(1-t)*(1-t);g.strokeStyle='#ffd27a';g.lineWidth=10*(1-t)+1;g.beginPath();g.arc(p.x,p.y,p.size,0,Math.PI*2);g.stroke();}
  }
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
 }
 return {
  get busy(){return busy();},
  /** A fireball at (x, y) this frame, having come from (px, py) since the last (CSS px), `power` 0-1, over `dt` (s): a
   * white-hot head and a continuous trail of flame (laid all along the way it came, not just where it is), sparks and
   * smoke. */
  fireball(x:number,y:number,px:number,py:number,power:number,dt:number){
   const k=.7+.6*power,dx=x-px,dy=y-py,way=Math.hypot(dx,dy),ux=way>1e-3?dx/way:1,uy=way>1e-3?dy/way:0;
   // The head: a cluster of white-hot flame round it.
   for(let i=0;i<3;i++)emit('fire',x+rnd(-3,3),y+rnd(-3,3),rnd(-20,20),rnd(-20,20),rnd(.07,.12),rnd(12,18)*k,{grow:40,heat:0});
   emit('flash',x,y,0,0,.05,34*k);
   // The trail, every few pixels back along the way it came, hottest at the head.
   const n=Math.max(2,Math.min(40,Math.round(way/3.5)));
   for(let i=0;i<n;i++){const t=i/n,ex=x-dx*t+rnd(-2.5,2.5),ey=y-dy*t+rnd(-2.5,2.5);
    emit('fire',ex,ey,-ux*rnd(30,110)+rnd(-28,28),-uy*rnd(30,110)+rnd(-28,28)-rnd(0,25),rnd(.22,.5),rnd(6,12)*k,{grow:rnd(18,46),drag:3.2,gravity:-50,heat:.05+.25*t});}
   if(Math.random()<dt*70)emit('spark',x,y,-ux*rnd(80,220)+rnd(-110,110),-uy*rnd(80,220)+rnd(-110,110),rnd(.2,.45),rnd(1.2,2.2),{drag:2,gravity:320});
   if(Math.random()<dt*30)emit('smoke',x-ux*16,y-uy*16,-ux*25+rnd(-10,10),-uy*25-rnd(10,30),rnd(.8,1.4),rnd(6,11)*k,{grow:30,drag:1,gravity:-22,spin:rnd(-1,1)});
   dirty=true;
  },
  /** The points land: explosions hammer the meter along `points` (CSS px, in order) a beat apart; `power` 0-1. */
  hammer(points:readonly {x:number;y:number}[],power:number){
   points.forEach((p,i)=>queued.push({at:clock+i*FLOW_FX.gap,x:p.x,y:p.y,power:i===points.length-1?power:power*.75}));dirty=true;
  },
  /** These cells (CSS px) go hot: they glow, spit sparks and smoke until they cool (FLOW_FX.sizzle). */
  heat(cells:readonly FlowCell[]){for(const c of cells){const old=hot.find(h=>Math.hypot(h.x-c.x,h.y-c.y)<2);if(old)old.age=0;else hot.push({...c,age:0,seed:Math.random()*100});}dirty=true;},
  update(dt:number){if(!(dt>0)){draw();return;}if(!busy()&&!dirty)return;step(Math.min(dt,.05));draw();},
  clear(){alive=0;hot.length=0;queued.length=0;dirty=true;draw();},
  dispose(){removeEventListener('resize',size);canvas.remove();},
 };
}
