/**
 * Free Surf's destinations on a flat chart (chart units x 0..CHART_W, y 0..CHART_H): the stick and arrows
 * move between them by these positions, west to east, while the globe (free-surf-globe.ts) shows them.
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

/** Each destination's name in katakana (as Japanese surf media write them), under its Latin name. */
export const DESTINATION_KANA:Record<string,string>={
 cloudbreak:'クラウドブレイク',jbay:'ジェフリーズベイ',snapper:'スナッパーロックス',hts:'エイチティーズ','desert-point':'デザートポイント',teahupoo:'チョープー',
 'skeleton-bay':'スケルトンベイ','g-land':'Gランド',nias:'ニアス',temae:'テマエ',sunset:'サンセットビーチ',pipeline:'パイプライン',waimea:'ワイメアベイ',
 duranbah:'ドゥランバ',lowers:'ロウワーズ',macaronis:'マカロニーズ',beran:'ベラン',angourie:'アンゴーリー','wave-pool':'ウェーブプール',
};
