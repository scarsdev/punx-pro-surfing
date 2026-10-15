import test from 'node:test';
import assert from 'node:assert/strict';
import {BEACH_FILM,createBeachFilm,filmAlignment,type BeachFilmCoast,type FilmPoint} from './beach-film';

// A straight beach 80 m in from the reef along z = 0; the rider rides along x.
const reefZ=()=>0;
const coast=(blocked:(from:FilmPoint,to:FilmPoint)=>boolean=()=>false):BeachFilmCoast=>({beach:(x,z)=>[x,2,z+80],sees:(a,b)=>!blocked(a,b)});

test('the beach filmer stays put while the rider is in sight, then moves on ahead once the rider is past',()=>{
 const film=createBeachFilm(),c=coast();
 const first=film.update(0,[0,0,0],c,reefZ,240)!;
 assert.deepEqual(first,[240,2,80],'down the line, on the sand');
 assert.equal(film.update(150,[150,0,0],c,reefZ,240),first,'holds the shot as the rider comes');
 assert.equal(film.update(240+BEACH_FILM.behind-1,[279,0,0],c,reefZ,240),first,'and as they go past');
 assert.deepEqual(film.update(240+BEACH_FILM.behind+1,[281,0,0],c,reefZ,240),[281+240,2,80],'then cuts ahead');
});

test('trees and houses on a curve of the beach send the filmer closer, where the rider is in sight',()=>{
 // A bulge of beach more than 150 m down the line of the rider hides them from there.
 const film=createBeachFilm(),c=coast((from,to)=>from[0]-to[0]>150);
 const spot=film.update(0,[0,0,0],c,reefZ,240)!;
 assert.ok(spot[0]<=150&&spot[0]>=BEACH_FILM.nearest,`at ${spot[0]} m`);
 // Hidden everywhere: as close as the filmer gets rather than nowhere.
 assert.deepEqual(createBeachFilm().update(0,[0,0,0],coast(()=>true),reefZ,240),[BEACH_FILM.nearest,2,80]);
});

test('with a far landmark the filmer goes up the beach to line the rider up in front of it, clear of the scenery',()=>{
 // The landmark far out to sea, back up the line: lined up from about 500 m down the beach.
 const toward:FilmPoint=[-50400,0,-8000],film=createBeachFilm();
 const c={...coast(),toward};
 const spot=film.update(0,[0,0,0],c,reefZ,80)!;
 assert.ok(filmAlignment(spot,[0,0,0],toward)<4,`lined up (${filmAlignment(spot,[0,0,0],toward).toFixed(1)} deg)`);
 assert.ok(spot[0]>BEACH_FILM.nearest&&spot[0]<=BEACH_FILM.towardReach);
 // A house in the way of the best spot: the next best.
 const clear=(from:FilmPoint)=>Math.abs(from[0]-spot[0])>1;
 const other=createBeachFilm().update(0,[0,0,0],{...c,clear},reefZ,80)!;
 assert.notEqual(other[0],spot[0]);
 assert.ok(filmAlignment(other,[0,0,0],toward)<filmAlignment([BEACH_FILM.nearest,2,80],[0,0,0],toward));
});

test('with no line-up to be had, the filmer settles on a spot and holds it rather than searching every frame',()=>{
 const toward:FilmPoint=[-50400,0,-8000],film=createBeachFilm();
 let searches=0;const c:BeachFilmCoast={...coast(),toward,clear:()=>{searches++;return false;}};
 const spot=film.update(0,[0,0,0],c,reefZ,80);
 const after=searches;
 for(let n=1;n<10;n++)assert.equal(film.update(n*.1,[n*.1,0,0],c,reefZ,80),spot);
 assert.ok(searches-after<=1,'held');
});
