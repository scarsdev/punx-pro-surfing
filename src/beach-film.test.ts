import test from 'node:test';
import assert from 'node:assert/strict';
import {BEACH_FILM,createBeachFilm,type BeachFilmCoast,type FilmPoint} from './beach-film';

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
