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
};
export type FilmPoint=[number,number,number];
export interface BeachFilmCoast {
 /** Where to stand on the sand in from the reef at (x, z). */
 beach(x:number,z:number):FilmPoint|undefined;
 /** Whether the rider is in sight from there over water. */
 sees(from:FilmPoint,to:FilmPoint):boolean;
}
export function createBeachFilm(){
 let spot:FilmPoint|undefined,spotX=0;
 return {
  get spot(){return spot;},
  reset(){spot=undefined;},
  /** The filmer's spot for the rider at wave x `riderX` (world point `rider`); `reefZ` gives the reef's
   * world z at a wave x, `ahead` how far down the line the filmer likes to stand. */
  update(riderX:number,rider:FilmPoint,coast:BeachFilmCoast,reefZ:(x:number)=>number,ahead:number):FilmPoint|undefined{
   if(spot&&spotX-riderX>-BEACH_FILM.behind&&Math.hypot(spot[0]-rider[0],spot[2]-rider[2])<BEACH_FILM.far&&coast.sees(spot,rider))return spot;
   for(let a=ahead;a>=BEACH_FILM.nearest;a-=BEACH_FILM.step){
    const x=riderX+a,b=coast.beach(x,reefZ(x));
    if(b&&coast.sees(b,rider)){spot=b;spotX=x;return spot;}
   }
   // Nowhere in sight: as close as the filmer gets.
   const x=riderX+BEACH_FILM.nearest;spot=coast.beach(x,reefZ(x));spotX=x;return spot;
  },
 };
}
