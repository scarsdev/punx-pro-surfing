/** Manual feature trace of the user's 2026-09-12 aerial, normalized to 2048 × 829.
 * Uniform scale and rotation preserve map proportions. No geographic metre claim.
 * Pixel coordinates are kept here so later corrections remain reviewable.
 */
import {SNAPPER_SUPERBANK} from './break-pacing';
export type MapPoint=readonly [number,number];
export const SNAPPER_MAP_ANGLE=.22;
const C=Math.cos(SNAPPER_MAP_ANGLE),S=Math.sin(SNAPPER_MAP_ANGLE);
/** The map spans the takeoff to Kirra over the end of Snapper's point, as it always has (the ride ended there); the
 * ride runs on past it down the Superbank to Kirra itself on the real coast (break-pacing.ts SNAPPER_SUPERBANK). */
export const snapperMapLength=(length:number)=>length*SNAPPER_SUPERBANK.point/SNAPPER_SUPERBANK.length;
export const snapperMapScale=(length:number)=>snapperMapLength(length)/(C*(1760-408)-S*(598-175));
export function snapperMapToWorld(px:number,py:number,length:number){const s=snapperMapScale(length),u=1760-px,v=py-175;return {x:20+s*(C*u-S*v),z:6+s*(S*u+C*v)};}
export function snapperWorldToMap(x:number,z:number,length:number){const s=snapperMapScale(length),u=(x-20)/s,v=(z-6)/s;return {x:1760-(C*u+S*v),y:175-S*u+C*v};}
// Water's edge, west to east. Whitewater offshore is not treated as dry land.
export const SNAPPER_WATERLINE:readonly MapPoint[]=[[-6000,2500],[-2000,1370],[-500,840],[0,705],[95,733],[170,705],[244,651],[320,621],[371,605],[408,598],[462,570],[526,568],[603,587],[706,607],[823,615],[952,607],[1058,588],[1155,558],[1216,525],[1242,484],[1278,461],[1305,465],[1340,466],[1392,446],[1455,428],[1516,401],[1570,369],[1620,337],[1657,305],[1702,283],[1721,245],[1741,205],[1754,176],[1770,191],[1790,264],[1805,315],[1840,354],[1883,390],[1918,443],[1941,492],[1938,534],[1910,575],[1880,624],[1872,683],[1894,752],[1930,822],[1980,930],[2040,1300],[2140,2500]];
export const SNAPPER_LAND:readonly MapPoint[]=[...SNAPPER_WATERLINE,[2400,7000],[-6500,7000]];
// Back of the sand: broad Coolangatta beach, narrower Rainbow beach, grassy points.
export const SNAPPER_BEACH_BACK:readonly MapPoint[]=[[-6000,2550],[-2000,1420],[-500,890],[0,778],[104,791],[189,736],[265,684],[327,644],[373,639],[425,652],[504,684],[611,731],[739,766],[877,796],[1006,804],[1110,783],[1183,745],[1215,706],[1210,666],[1194,623],[1212,568],[1242,511],[1278,480],[1310,490],[1345,512],[1412,501],[1491,475],[1566,439],[1618,404],[1650,366],[1681,335],[1717,319],[1743,307],[1772,317],[1795,351],[1830,394],[1870,437],[1898,491],[1885,540],[1851,597],[1836,668],[1858,743],[1900,824],[1950,940],[2010,1300],[2110,2500]];
const GREEN_LAND:readonly MapPoint[]=[...SNAPPER_BEACH_BACK,[2350,6900],[-6450,6900]];
export const SNAPPER_COAST_ROAD:readonly MapPoint[]=[[0,805],[100,812],[188,754],[265,699],[332,656],[373,662],[406,706],[498,761],[627,809],[770,843],[941,860],[1110,825],[1224,765],[1258,699],[1278,634],[1390,578],[1507,524],[1630,463],[1740,420],[1800,455],[1838,523],[1828,611],[1797,712],[1810,790]];
export const SNAPPER_GROYNE={root:[408,598] as MapPoint,tip:[548,505] as MapPoint};
export const SNAPPER_FEATURES={takeoff:[1754,176],greenmount:[1278,461],kirra:[408,598],pointDanger:[1853,489]} as const;
export function snapperMapLayout(length:number){return {takeoff:snapperMapToWorld(...SNAPPER_FEATURES.takeoff,length).x,greenmount:snapperMapToWorld(...SNAPPER_FEATURES.greenmount,length).x,kirra:snapperMapToWorld(...SNAPPER_FEATURES.kirra,length).x};}
/** Signed distance to a closed polygon; positive inside. */
function signedDistance(px:number,py:number,points:readonly MapPoint[]){let inside=false,d2=Infinity;for(let i=0,j=points.length-1;i<points.length;j=i++){
 const [ax,ay]=points[j],[bx,by]=points[i],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy)));
 d2=Math.min(d2,(px-ax-t*dx)**2+(py-ay-t*dy)**2);
 if((ay>py)!==(by>py)&&px<(bx-ax)*(py-ay)/(by-ay)+ax)inside=!inside;
 }return Math.sqrt(d2)*(inside?1:-1);}
export function snapperMapDistances(px:number,py:number,length:number){const scale=snapperMapScale(length);return {coast:signedDistance(px,py,SNAPPER_LAND)*scale,green:signedDistance(px,py,GREEN_LAND)*scale};}
export function snapperMapShore(x:number,length:number){
 // First intersection in the shoreward direction: compatible with existing placement helpers.
 let z=Infinity;
 for(let i=0;i<SNAPPER_WATERLINE.length-1;i++){
  const a=snapperMapToWorld(...SNAPPER_WATERLINE[i],length),b=snapperMapToWorld(...SNAPPER_WATERLINE[i+1],length);
  if(x>=Math.min(a.x,b.x)&&x<=Math.max(a.x,b.x)&&Math.abs(b.x-a.x)>.0001)z=Math.min(z,a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x));
 }
 return Number.isFinite(z)?z-(6+(x-20)*.53):900;
}
export function snapperMapPark(px:number,py:number){return ((px-1280)/105)**2+((py-565)/133)**2<1||px>1790||((px-330)/115)**2+((py-700)/110)**2<1;}
