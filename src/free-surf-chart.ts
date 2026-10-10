/**
 * Free Surf's chart, in the menus' minimal style: a hairline world chart that lies under the water of the
 * loop (drawn in by submerged-type.ts as an image), the destinations as small squares, and the plane's
 * arcing flight between them. Chart units: x 0..CHART_W, y 0..CHART_H.
 */
export const CHART_W=1000,CHART_H=250;
/** Longitude at the chart's left edge (mid-Atlantic: Africa on the left, the Americas on the right),
 * and the latitudes it spans (the surf belt). */
export const CHART_LON0=-30,CHART_LAT_TOP=45,CHART_LAT_BOTTOM=-45;

export function chartPoint(lon:number,lat:number):[number,number]{
 const x=((((lon-CHART_LON0)%360)+360)%360)/360*CHART_W;
 return [x,(CHART_LAT_TOP-lat)/(CHART_LAT_TOP-CHART_LAT_BOTTOM)*CHART_H];
}

/** Nudges destinations that share a spot (Oʻahu's three breaks are within a pixel) apart until they are
 * at least `gap` chart units from each other, moving each as little as possible. Deterministic. */
export function spreadChartPoints(points:readonly (readonly [number,number])[],gap=15,iterations=80):[number,number][]{
 const p=points.map(([x,y])=>[x,y] as [number,number]);
 for(let it=0;it<iterations;it++){
  let moved=false;
  for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){
   let dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1],d=Math.hypot(dx,dy);
   if(d>=gap)continue;
   // Coincident points part along a fixed direction per pair.
   if(d<1e-6){const a=(i*7+j*13)%12/12*Math.PI*2;dx=Math.cos(a);dy=Math.sin(a);d=1;}
   const push=(gap-d)/2;dx/=d;dy/=d;
   p[i][0]-=dx*push;p[i][1]-=dy*push;p[j][0]+=dx*push;p[j][1]+=dy*push;moved=true;
  }
  if(!moved)break;
 }
 for(const q of p){q[0]=Math.min(CHART_W-4,Math.max(4,q[0]));q[1]=Math.min(CHART_H-4,Math.max(4,q[1]));}
 return p;
}

/** The land as a hairline SVG (coastlines, a whisper of fill) with the equator and the tropics dashed. */
export function chartLandSvg(polygons:readonly {name:string;points:readonly (readonly [number,number])[]}[],color='#f4eee6'){
 const paths:string[]=[];
 for(const poly of polygons){
  if(poly.name.toLowerCase().includes('antarct'))continue;
  for(const shift of [-1,0,1]){
   const d=poly.points.map(([lon,lat],i)=>{const x=(lon-CHART_LON0)/360*CHART_W+shift*CHART_W,y=(CHART_LAT_TOP-lat)/(CHART_LAT_TOP-CHART_LAT_BOTTOM)*CHART_H;return `${i?'L':'M'}${x.toFixed(1)} ${y.toFixed(1)}`;}).join('');
   paths.push(`<path d="${d}Z"/>`);
  }
 }
 const lat=(l:number)=>((CHART_LAT_TOP-l)/(CHART_LAT_TOP-CHART_LAT_BOTTOM)*CHART_H).toFixed(1);
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CHART_W} ${CHART_H}" width="${CHART_W*2}" height="${CHART_H*2}">`
  +`<g stroke="${color}" stroke-width=".6" fill="none" stroke-opacity=".28"><path d="M0 ${lat(0)}H${CHART_W}"/></g>`
  +`<g stroke="${color}" stroke-width=".5" fill="none" stroke-opacity=".2" stroke-dasharray="2 4"><path d="M0 ${lat(23.44)}H${CHART_W}M0 ${lat(-23.44)}H${CHART_W}"/></g>`
  // Coastlines only: the polygons are countries, so the outline is the edge of their union (land minus
  // itself eroded), not each border; then a whisper of fill.
  // (The land fades out toward the chart's top and bottom, so where it runs off the edge it doesn't end in a line.)
  +`<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".16" stop-color="#fff"/><stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="edges" maskUnits="userSpaceOnUse" x="0" y="0" width="${CHART_W}" height="${CHART_H}"><rect width="${CHART_W}" height="${CHART_H}" fill="url(#fade)"/></mask>`
  +`<filter id="coast" x="0" y="0" width="100%" height="100%"><feMorphology in="SourceAlpha" operator="erode" radius=".55" result="inner"/><feComposite in="SourceAlpha" in2="inner" operator="out" result="edge"/><feFlood flood-color="${color}" flood-opacity=".78"/><feComposite in2="edge" operator="in"/></filter></defs>`
  +`<g mask="url(#edges)"><g fill="${color}" fill-opacity=".09">${paths.join('')}</g><g fill="#fff" filter="url(#coast)">${paths.join('')}</g></g></svg>`;
}

/** The plane's route: a gentle arc lifted above the straight line (a flight on a flat chart), sampled with
 * the heading at each point (degrees, 0 = up the screen). Chart units are square on screen (4:1 box). */
export function flightPath(from:readonly [number,number],to:readonly [number,number],samples=24){
 const [x0,y0]=from,[x1,y1]=to,dist=Math.hypot(x1-x0,y1-y0);
 // Lift toward the top of the chart, a fifth of the distance.
 const cx=(x0+x1)/2,cy=Math.max(4,(y0+y1)/2-dist*.2);
 const at=(t:number):[number,number]=>[(1-t)*(1-t)*x0+2*(1-t)*t*cx+t*t*x1,(1-t)*(1-t)*y0+2*(1-t)*t*cy+t*t*y1];
 const points:{x:number;y:number;heading:number;t:number}[]=[];
 for(let i=0;i<=samples;i++){
  const t=i/samples,[x,y]=at(t),[ax,ay]=at(Math.min(1,t+.01)),[bx,by]=at(Math.max(0,t-.01));
  let heading=Math.atan2(ay-by,ax-bx)*180/Math.PI+90;
  // Continuous along the path (the plane would spin a full turn where the angle wraps), starting in ±180.
  const prev=points.at(-1)?.heading;
  if(prev===undefined)heading=((heading+180)%360+360)%360-180;
  else{while(heading-prev>180)heading-=360;while(heading-prev<-180)heading+=360;}
  points.push({x,y,t,heading});
 }
 return {points,length:dist,d:`M${x0.toFixed(1)} ${y0.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`};
}

/** Each destination's name in katakana (as Japanese surf media write them), under its Latin name. */
export const DESTINATION_KANA:Record<string,string>={
 cloudbreak:'クラウドブレイク',jbay:'ジェフリーズベイ',snapper:'スナッパーロックス',hts:'エイチティーズ','desert-point':'デザートポイント',teahupoo:'チョープー',
 'skeleton-bay':'スケルトンベイ','g-land':'Gランド',nias:'ニアス',temae:'テマエ',sunset:'サンセットビーチ',pipeline:'パイプライン',waimea:'ワイメアベイ',
 duranbah:'ドゥランバ',lowers:'ロウワーズ',macaronis:'マカロニーズ',beran:'ベラン','wave-pool':'ウェーブプール',
};
