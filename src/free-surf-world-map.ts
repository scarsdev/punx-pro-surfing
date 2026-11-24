/**
 * Free Surf's world map: a flat map across the top half of the screen, zoomed in on the chosen
 * destination. Choosing another flies the plane there and the map pans under it, so the plane holds the
 * centre and the destination arrives there. Mercator, so a heading on screen is the true compass heading.
 * It lies over the destination's satellite without hiding it: no panel, just bright coastlines (the edge of
 * the land, not country borders) with a dark halo that reads over sand or sea, a faint wash of land, a faint
 * graticule with the equator and tropics, quiet ocean names; destinations are DOM buttons (clickable,
 * crisp) placed over it. At rest it steps back (data-rest) until the next move.
 */
export type LonLat=readonly [lon:number,lat:number];
const RAD=Math.PI/180;

/** Mercator northing in degrees (equal to latitude near the equator). */
export const mercator=(lat:number)=>Math.log(Math.tan(Math.PI/4+Math.max(-85,Math.min(85,lat))*RAD/2))/RAD;
export const inverseMercator=(y:number)=>(2*Math.atan(Math.exp(y*RAD))-Math.PI/2)/RAD;
/** A longitude difference wrapped into [-180,180). */
export const wrapLon=(d:number)=>((d+180)%360+360)%360-180;

/**
 * The plane's path from a to b, the short way round: the rhumb line (straight on this map), bowed
 * poleward the way a great circle looks on a flat map. At share `t`: longitude (continuous from a's, so it
 * may pass ±180), Mercator northing, and the heading (degrees clockwise from north).
 */
export function flightPoint(a:LonLat,b:LonLat,t:number){
 const ay=mercator(a[1]),dx=wrapLon(b[0]-a[0]),dy=mercator(b[1])-ay,len=Math.hypot(dx,dy);
 if(len<1e-9)return {lon:a[0],y:ay,heading:0,length:0};
 // The normal on the pole's side of the line (north on the equator).
 let nx=-dy/len,ny=dx/len;if((ny<0)!==((a[1]+b[1])<0)&&Math.abs(ny)>1e-9){nx=-nx;ny=-ny;}
 const bow=Math.min(len*.14,9),k=4*t*(1-t),dk=4*(1-2*t);
 const vx=dx+nx*bow*dk,vy=dy+ny*bow*dk;
 return {lon:a[0]+dx*t+nx*bow*k,y:ay+dy*t+ny*bow*k,heading:Math.atan2(vx,vy)/RAD,length:len};
}
/** Flight time (ms) for a hop of `degrees` across the map: long hauls take longer, within bounds. */
export const flightMs=(degrees:number)=>Math.min(3200,Math.max(1300,700+degrees*14));
/** Nudges overlapping markers apart on screen (px) so each stays clickable; deterministic. */
export function spreadScreen(points:{x:number;y:number}[],gap:number){
 for(let it=0;it<40;it++){let moved=false;
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
   let dx=points[j].x-points[i].x,dy=points[j].y-points[i].y,d=Math.hypot(dx,dy);if(d>=gap)continue;
   if(d<1e-6){const a=(i*7+j*13)%12/12*Math.PI*2;dx=Math.cos(a);dy=Math.sin(a);d=1;}
   const push=(gap-d)/2;dx/=d;dy/=d;points[i].x-=dx*push;points[i].y-=dy*push;points[j].x+=dx*push;points[j].y+=dy*push;moved=true;}
  if(!moved)break;}
 return points;
}
export interface Box{l:number;t:number;r:number;b:number}
/** Where a name goes beside its dot: right, left, then above or below to the right or left. */
export const LABEL_SIDES=['r','l','ru','rd','lu','ld'] as const;
export type LabelSide=typeof LABEL_SIDES[number];
/** The box (px) a name `w` wide takes on `side` of a dot at `p` (front-menus.css places .sm-atlas-name to match). */
export function labelBox(side:LabelSide,p:{x:number;y:number},w:number):Box{
 const right=side[0]==='r',inline=side.length===1,dy=side[1]==='u'?-16:side[1]==='d'?16:0,gap=inline?16:10;
 const l=right?p.x+gap:p.x-gap-w;return {l,r:l+w,t:p.y+dy-10,b:p.y+dy+10};
}
/** The first side whose box overlaps none of `taken` and stays on the map (`bounds`), or undefined. */
export function labelSpot(p:{x:number;y:number},w:number,taken:readonly Box[],bounds:{w:number;h:number}){
 for(const side of LABEL_SIDES){
  const box=labelBox(side,p,w);
  if(box.l<0||box.r>bounds.w||box.t<0||box.b>bounds.h)continue;
  if(!taken.some(q=>box.l<q.r&&box.r>q.l&&box.t<q.b&&box.b>q.t))return {side,box};
 }
 return undefined;
}
/**
 * Where each point sits on the map centred on `center` (px from the centre, `k` px per degree), the short
 * way round and nudged `gap` apart. The markers are placed, and the stick and arrows move, by this, so Left
 * always means what looks left (and the world wraps: there is always somewhere further west).
 */
export function mapLayout(center:{lon:number;y:number},points:readonly LonLat[],k:number,gap=18){
 return spreadScreen(points.map(([lon,lat])=>({x:wrapLon(lon-center.lon)*k,y:-(mercator(lat)-center.y)*k})),gap);
}

export interface MapDestination{id:string;name:string;lonLat:LonLat}
export interface FreeSurfWorldMapOptions{
 destinations:readonly MapDestination[];selected:string;
 /** A destination button was pressed. */
 onPick(id:string):void;
 /** Whether the map may fly (the menus' motion setting); otherwise it cuts. */
 motion():boolean;
 onFlight?(durationMs:number,startedAt:number):void;onArrive?(id:string):void;
}
export interface FreeSurfWorldMapHandle{
 select(id:string):void;setLand(polygons:readonly {name:string;points:readonly LonLat[]}[]):void;
 /** Each destination's place as seen from the chosen one (see mapLayout), for the stick and arrows. */
 navPoints():[number,number][];
 /** Brings the map forward (it steps back a moment after each landing). */
 wake():void;
 readonly flying:boolean;dispose():void;
}

const PLANE='M16 2c1.1 0 1.8 1.2 1.8 2.7v7.6L29 19.4v3l-11.2-3.6v6l3.6 2.8V30L16 28.1 10.6 30v-2.4l3.6-2.8v-6L3 22.4v-3l11.2-7.1V4.7C14.2 3.2 14.9 2 16 2Z';
const CREAM='244,238,230';
const OCEANS:readonly [string,number,number][]=[['PACIFIC OCEAN',-150,4],['PACIFIC OCEAN',-172,-30],['INDIAN OCEAN',72,-6],['ATLANTIC OCEAN',-28,4],['CORAL SEA',156,-14],['TASMAN SEA',162,-40]];
/** How long the map stays forward after a landing or a move before stepping back (ms). */
const REST_MS=2200;
const ease=(t:number)=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
type Land={xy:Float64Array;minLon:number;maxLon:number;minY:number;maxY:number};

export function createFreeSurfWorldMap(stage:HTMLElement,o:FreeSurfWorldMapOptions):FreeSurfWorldMapHandle{
 const canvas=document.createElement('canvas');canvas.className='sm-atlas-canvas';canvas.setAttribute('aria-hidden','true');
 const coast=document.createElement('canvas');
 const g=canvas.getContext('2d')!,cg=coast.getContext('2d')!;
 const plane=document.createElement('div');plane.className='sm-atlas-plane';plane.setAttribute('aria-hidden','true');plane.innerHTML=`<svg viewBox="0 0 32 32"><path d="${PLANE}"/></svg>`;
 const markers=o.destinations.map(d=>{
  const b=document.createElement('button');b.type='button';b.className='sm-atlas-dest';b.dataset.stop=d.id;b.setAttribute('aria-label',d.name);
  b.innerHTML=`<i class="sm-atlas-dot"></i><span class="sm-atlas-name">${d.name.toUpperCase().replace(/[&<>"]/g,'')}</span>`;
  b.addEventListener('click',()=>o.onPick(d.id));
  return {d,b,name:b.querySelector<HTMLElement>('.sm-atlas-name')!};
 });
 stage.append(canvas,...markers.map(m=>m.b),plane);
 let land:Land[]=[],selected=o.selected;
 const at=(id:string)=>o.destinations.find(d=>d.id===id)!.lonLat;
 const home=(id:string)=>({lon:at(id)[0],y:mercator(at(id)[1])});
 let camera=home(selected);
 let flight:{from:LonLat;to:LonLat;id:string;start:number;ms:number}|undefined,raf=0,disposed=false;
 let W=0,H=0,ratio=1,k=8,cy=0;
 function size(){
  const r=stage.getBoundingClientRect();ratio=Math.min(2,devicePixelRatio||1);W=Math.max(1,r.width);H=Math.max(1,r.height);
  canvas.width=coast.width=Math.round(W*ratio);canvas.height=coast.height=Math.round(H*ratio);
  // Zoomed in: about 150° of longitude across, or 44° of latitude down, whichever is closer.
  k=Math.max(W/150,H/44);
  // Where the chosen destination sits down the stage (--atlas-centre; a little above the middle by default).
  cy=H*(parseFloat(getComputedStyle(stage).getPropertyValue('--atlas-centre'))||.42);
 }
 const sx=(lon:number)=>W/2+(lon-camera.lon)*k,sy=(y:number)=>cy-(y-camera.y)*k;
 function traceLand(ctx:CanvasRenderingContext2D,l:Land,off:number){
  ctx.moveTo(sx(l.xy[0]+off),sy(l.xy[1]));
  for(let i=2;i<l.xy.length;i+=2)ctx.lineTo(sx(l.xy[i]+off),sy(l.xy[i+1]));
  ctx.closePath();
 }
 /** The land's copies (one world west, here, one east) that fall on the stage. */
 function landPath(ctx:CanvasRenderingContext2D){
  ctx.beginPath();
  for(const l of land){
   if(sy(l.minY)<-20||sy(l.maxY)>H+20)continue;
   const base=360*Math.round((camera.lon-(l.minLon+l.maxLon)/2)/360);
   for(const off of [base-360,base,base+360])if(sx(l.maxLon+off)>-20&&sx(l.minLon+off)<W+20)traceLand(ctx,l,off);
  }
 }
 function draw(now=performance.now()){
  const t=flight?Math.min(1,(now-flight.start)/flight.ms):1;
  let heading=0,lift=0;
  if(flight){const p=flightPoint(flight.from,flight.to,ease(t));camera={lon:p.lon,y:p.y};heading=p.heading;lift=Math.sin(Math.PI*t);}
  // Landed: this frame is drawn without the plane or its trail.
  let arrived:string|undefined;
  if(flight&&t>=1){arrived=flight.id;camera=home(flight.id);flight=undefined;stage.dataset.flying='false';wake();}
  g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,W,H);
  // Graticule every 15°: the equator brighter, the tropics dashed.
  g.lineWidth=.8;g.strokeStyle=`rgba(${CREAM},.08)`;g.beginPath();
  const west=camera.lon-W/2/k;
  for(let lon=Math.floor(west/15)*15;sx(lon)<W;lon+=15){g.moveTo(sx(lon),0);g.lineTo(sx(lon),H);}
  for(let lat=-75;lat<=75;lat+=15)if(lat){g.moveTo(0,sy(mercator(lat)));g.lineTo(W,sy(mercator(lat)));}
  g.stroke();
  g.strokeStyle=`rgba(${CREAM},.24)`;g.beginPath();g.moveTo(0,sy(0));g.lineTo(W,sy(0));g.stroke();
  g.setLineDash([2,6]);g.strokeStyle=`rgba(${CREAM},.2)`;g.beginPath();
  for(const lat of [23.44,-23.44]){g.moveTo(0,sy(mercator(lat)));g.lineTo(W,sy(mercator(lat)));}
  g.stroke();g.setLineDash([]);
  // Ocean names, quiet and wide.
  g.font=`400 9px Michroma, Arial, sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=`rgba(${CREAM},.42)`;g.shadowColor='rgba(2,10,24,.9)';g.shadowBlur=5;
  if('letterSpacing' in g)(g as CanvasRenderingContext2D&{letterSpacing:string}).letterSpacing='5px';
  for(const [name,lon,lat] of OCEANS){const x=W/2+wrapLon(lon-camera.lon)*k,y=sy(mercator(lat));if(x>-150&&x<W+150&&y>0&&y<H)g.fillText(name,x,y);}
  g.shadowBlur=0;
  // Land: a faint wash, then coastlines only (stroke every outline, then cut away everything inside land:
  // borders between countries vanish, the outer half of the coastline stays), haloed dark to read over
  // bright sand and surf.
  g.fillStyle=`rgba(${CREAM},.09)`;landPath(g);g.fill();
  cg.setTransform(ratio,0,0,ratio,0,0);cg.globalCompositeOperation='source-over';cg.clearRect(0,0,W,H);
  cg.strokeStyle=`rgba(${CREAM},.95)`;cg.lineWidth=3;cg.lineJoin='round';landPath(cg);cg.stroke();
  cg.globalCompositeOperation='destination-out';cg.fillStyle='#000';landPath(cg);cg.fill();
  g.setTransform(1,0,0,1,0,0);g.shadowColor='rgba(2,10,24,.9)';g.shadowBlur=7*ratio;g.drawImage(coast,0,0);g.shadowBlur=0;g.setTransform(ratio,0,0,ratio,0,0);
  // The trail: the path flown so far.
  if(flight){
   g.setLineDash([3,5]);g.strokeStyle=`rgba(${CREAM},.95)`;g.lineWidth=1.4;g.shadowColor='rgba(2,10,24,.9)';g.shadowBlur=5;g.beginPath();
   const e=ease(t),n=40;for(let i=0;i<=n;i++){const p=flightPoint(flight.from,flight.to,e*i/n);if(i)g.lineTo(sx(p.lon),sy(p.y));else g.moveTo(sx(p.lon),sy(p.y));}
   g.stroke();g.setLineDash([]);g.shadowBlur=0;
  }
  placeMarkers();
  // The plane holds the centre, the map turning beneath it; a little higher mid-flight, its shadow further off.
  if(flight){
   plane.style.opacity=String(Math.max(0,Math.min(1,t/.08,(1-t)/.1)));
   plane.style.transform=`translate(${W/2}px,${cy}px) translate(-50%,-50%) rotate(${heading}deg) scale(${1+.3*lift})`;
   plane.style.setProperty('--lift',String(lift));
  }else plane.style.opacity='0';
  if(arrived)o.onArrive?.(arrived);
 }
 function placeMarkers(){
  const pts=mapLayout(camera,markers.map(m=>m.d.lonLat),k);
  // Names: the chosen one always; others where they fit, nearest the centre first. Each tries the right of its dot,
  // then the left, then above and below (labelSpot), clear of the other names and dots: Snapper, Duranbah and
  // Angourie sit a few pixels apart, and with names only on the right, Duranbah's never showed (the user, Oct 2026).
  const order=markers.map((m,i)=>i).sort((a,b)=>Math.hypot(pts[a].x,pts[a].y)-Math.hypot(pts[b].x,pts[b].y));
  const sel=markers.findIndex(m=>m.d.id===selected);if(sel>=0){order.splice(order.indexOf(sel),1);order.unshift(sel);}
  const at=markers.map((_,i)=>({x:W/2+pts[i].x,y:cy+pts[i].y}));
  const placed:Box[]=[];
  for(const i of order){
   const m=markers[i],{x,y}=at[i],inside=x>-20&&x<W+20&&y>-20&&y<H+20;
   m.b.style.transform=`translate(${x}px,${y}px)`;m.b.hidden=!inside;
   const on=m.d.id===selected;m.b.classList.toggle('selected',on);m.b.setAttribute('aria-pressed',String(on));
   if(!inside)continue;
   // (Each dot as drawn, ~10 px: a looser box pushed a name off its own row, beside a neighbour's dot, where it read as that one's.)
   const dots=at.filter((_,j)=>j!==i&&!markers[j].b.hidden).map(p=>({l:p.x-5,t:p.y-5,r:p.x+5,b:p.y+5}));
   const spot=labelSpot({x,y},m.d.name.length*(on?11:10)+12,[...placed,...dots],{w:W,h:H});
   const side=spot?.side??(on?'r':undefined);
   m.name.hidden=!side;if(side){m.name.dataset.side=side;placed.push(spot?.box??labelBox(side,{x,y},m.d.name.length*11+12));}
  }
 }
 let restTimer=0;
 function wake(){
  stage.dataset.rest='false';clearTimeout(restTimer);
  restTimer=window.setTimeout(()=>{if(!flight&&!disposed)stage.dataset.rest='true';},REST_MS);
 }
 stage.addEventListener('pointermove',wake);
 function loop(now:number){if(disposed)return;draw(now);raf=flight?requestAnimationFrame(loop):0;}
 const kick=()=>{if(!raf&&!disposed)raf=requestAnimationFrame(loop);};
 const ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>{size();draw();}):undefined;ro?.observe(stage);
 size();draw();wake();
 return {
  get flying(){return !!flight;},wake,
  setLand(polygons){
   land=polygons.filter(p=>!p.name.toLowerCase().includes('antarct')&&p.points.length>2).map(p=>{
    const xy=new Float64Array(p.points.length*2);let minLon=Infinity,maxLon=-Infinity,minY=Infinity,maxY=-Infinity;
    p.points.forEach(([lon,lat],i)=>{const y=mercator(lat);xy[i*2]=lon;xy[i*2+1]=y;minLon=Math.min(minLon,lon);maxLon=Math.max(maxLon,lon);minY=Math.min(minY,y);maxY=Math.max(maxY,y);});
    return {xy,minLon,maxLon,minY,maxY};
   });
   draw();
  },
  navPoints:()=>mapLayout(home(selected),markers.map(m=>m.d.lonLat),k).map(p=>[p.x,p.y] as [number,number]),
  select(id){
   if(id===selected&&!flight)return;
   const from:LonLat=[camera.lon,inverseMercator(camera.y)],to=at(id);selected=id;
   if(!o.motion()){flight=undefined;camera=home(id);draw();wake();o.onArrive?.(id);return;}
   const ms=flightMs(flightPoint(from,to,0).length),start=performance.now();
   flight={from,to,id,start,ms};stage.dataset.flying='true';wake();
   o.onFlight?.(ms,start);kick();
  },
  dispose(){disposed=true;cancelAnimationFrame(raf);clearTimeout(restTimer);stage.removeEventListener('pointermove',wake);ro?.disconnect();canvas.remove();plane.remove();markers.forEach(m=>m.b.remove());},
 };
}
