/** The beach camera on a real coast laid along the reef (Temae: real-coast.ts
 * beach and sees): someone filming from the sand who stays put while they can
 * see the rider over open water, and moves on down the beach ahead of the ride
 * (a cut) once the rider is past them, too far off, or the trees and houses on
 * a curve of the beach get in the way (user, Oct 2026: after ~15 s the walking
 * filmer fell behind and filmed through the vegetation). */
export const BEACH_FILM={
 /** Spots tried from `ahead` (m down the line of the rider) back to `nearest`, every `step`. */
 step:30,nearest:24,
 /** A spot is given up once the rider is this far (m) past it down the line, or this far away. */
 behind:40,far:650,
 /** Lining the rider up against a far landmark (filmToward): spots tried this far (m) down the line, the
  * best kept until the line-up drifts this many degrees, or the usual reasons. */
 towardReach:1300,towardDrift:6,
 /** ... and no further (m) from the rider than this (the filmer's long lens keeps them big enough). */
 towardFar:1350,
};
export type FilmPoint=[number,number,number];
export interface BeachFilmCoast {
 /** Where to stand on the sand in from the reef at (x, z). */
 beach(x:number,z:number):FilmPoint|undefined;
 /** Whether the rider is in sight from there over water. */
 sees(from:FilmPoint,to:FilmPoint):boolean;
 /** A far landmark (world point) to frame behind the rider, if any (Temae: Papeete across the channel). */
 toward?:FilmPoint;
 /** Whether the spot and its sightline to the rider are clear of houses and trees (scenery-clearance.ts), if known. */
 clear?(from:FilmPoint,to:FilmPoint):boolean;
}
/** Degrees between the line from `from` to the rider and the line from `from` to the landmark, on the level. */
export function filmAlignment(from:FilmPoint,rider:FilmPoint,toward:FilmPoint){
 const ax=rider[0]-from[0],az=rider[2]-from[2],bx=toward[0]-from[0],bz=toward[2]-from[2];
 const c=(ax*bx+az*bz)/Math.max(1e-9,Math.hypot(ax,az)*Math.hypot(bx,bz));
 return Math.acos(Math.max(-1,Math.min(1,c)))*180/Math.PI;
}
export function createBeachFilm(){
 let spot:FilmPoint|undefined,spotX=0,towardBest=0,calls=0;
 return {
  get spot(){return spot;},
  reset(){spot=undefined;},
  /** The filmer's spot for the rider at wave x `riderX` (world point `rider`); `reefZ` gives the reef's
   * world z at a wave x, `ahead` how far down the line the filmer likes to stand. */
  update(riderX:number,rider:FilmPoint,coast:BeachFilmCoast,reefZ:(x:number)=>number,ahead:number):FilmPoint|undefined{
   const toward=coast.toward,far=toward?BEACH_FILM.towardFar:BEACH_FILM.far;
   // (A spot and its view: over open water, and clear of the houses and palms; the scenery rechecked now and then.)
   const open=(b:FilmPoint)=>coast.sees(b,rider)&&(!coast.clear||coast.clear(b,rider));
   const recheck=++calls%20===0;
   if(spot&&spotX-riderX>-BEACH_FILM.behind&&Math.hypot(spot[0]-rider[0],spot[2]-rider[2])<far&&coast.sees(spot,rider)
    &&(!recheck||!coast.clear||coast.clear(spot,rider))
    &&(!toward||filmAlignment(spot,rider,toward)<towardBest+BEACH_FILM.towardDrift))return spot;
   // With a landmark to frame: the spot on the sand (in sight, not too far) from which the rider stands most nearly
   // in front of it.
   if(toward){
    let best:FilmPoint|undefined,bestX=0,bestAngle=Infinity;
    for(let a=BEACH_FILM.nearest;a<=BEACH_FILM.towardReach;a+=BEACH_FILM.step){
     const x=riderX+a,b=coast.beach(x,reefZ(x));
     if(!b||Math.hypot(b[0]-rider[0],b[2]-rider[2])>=far||!open(b))continue;
     const angle=filmAlignment(b,rider,toward);if(angle<bestAngle){best=b;bestX=x;bestAngle=angle;}
    }
    if(best){spot=best;spotX=bestX;towardBest=bestAngle;return spot;}
   }
   // (Settling for a spot without the line-up, the filmer keeps it until the line-up drifts further still, rather
   // than searching the beach again every frame.)
   const settle=(b:FilmPoint|undefined,x:number)=>{spot=b;spotX=x;if(toward&&b)towardBest=filmAlignment(b,rider,toward);return spot;};
   for(let a=ahead;a>=BEACH_FILM.nearest;a-=BEACH_FILM.step){
    const x=riderX+a,b=coast.beach(x,reefZ(x));
    if(b&&open(b))return settle(b,x);
   }
   // Nowhere in sight: the nearest spot at least clear of the scenery, else as close as the filmer gets.
   for(let a=BEACH_FILM.nearest;a<=ahead;a+=BEACH_FILM.step){const x=riderX+a,b=coast.beach(x,reefZ(x));if(b&&(!coast.clear||coast.clear(b,b)))return settle(b,x);}
   const x=riderX+BEACH_FILM.nearest;return settle(coast.beach(x,reefZ(x)),x);
  },
 };
}
