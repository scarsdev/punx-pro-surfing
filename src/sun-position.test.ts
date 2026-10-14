import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BREAK_CONFIG,BREAK_IDS} from './break-profile';
import {BREAK_COMPASS,SKY_TIMES,breakSkySun,compassToScene,skyCompass,solarDeclination} from './sun-position';
import {lightingPresets} from './water';

const OCT=new Date(Date.UTC(2026,9,14)),deg=180/Math.PI;
/** Compass bearing (deg) of an (east, north, …) direction. */
const bearing=(v:readonly number[])=>(Math.atan2(v[0],v[1])*deg+360)%360;
/** How far (cos) a scene direction points out to sea (world -z), on the level. */
const outToSea=(v:readonly number[])=>-v[2]/Math.hypot(v[0],v[2]);

test('each break\'s compass is the coast build\'s own frame',()=>{
 for(const id of BREAK_IDS){
  const f=JSON.parse(readFileSync(`public/assets/terrain/${id}/meta.json`,'utf8')).frame,c=BREAK_COMPASS[id];
  assert.ok(Math.abs(c.lat-f.lat0)<.001,`${id}: latitude`);
  for(let i=0;i<2;i++){assert.ok(Math.abs(c.downLine[i]-f.c[i])<.001,`${id}: down the line`);assert.ok(Math.abs(c.shoreward[i]-f.s[i])<.001,`${id}: shoreward`);}
 }
});

// (user, Oct 2026: "Atm im at snapper and the sun is setting in the east lol".)
test('Snapper: the sun rises out of the Pacific and sets in the west over Kirra, not out to sea',()=>{
 const c=BREAK_COMPASS.snapper;
 for(const time of ['golden','afternoon'] as const){
  const b=bearing(skyCompass(c,time,OCT));assert.ok(b>240&&b<300,`${time} in the west (${b.toFixed(0)} deg)`);
  const v=breakSkySun('snapper',BREAK_CONFIG.snapper.hand,time,OCT),old=lightingPresets[time].sun;
  assert.ok(outToSea(v)<.2,`${time}: not out over the sea (${outToSea(v).toFixed(2)})`);
  assert.ok(outToSea(old)>.6,'(where the preset had it)');
 }
 const m=bearing(skyCompass(c,'morning',OCT));assert.ok(m>60&&m<120,`morning in the east (${m.toFixed(0)} deg)`);
});
test('an east coast\'s morning sun is out to sea and its sunset over the land; a west coast\'s the other way round',()=>{
 const j=(t:'morning'|'afternoon')=>outToSea(breakSkySun('jbay',-1,t,OCT));
 assert.ok(j('morning')>.6,`J-Bay mornings out to sea (${j('morning').toFixed(2)})`);assert.ok(j('afternoon')<-.6,`J-Bay sunsets behind the land (${j('afternoon').toFixed(2)})`);
 for(const id of ['pipeline','teahupoo','skeleton-bay','cloudbreak'] as const){
  const set=outToSea(breakSkySun(id,BREAK_CONFIG[id].hand,'afternoon',OCT)),rise=outToSea(breakSkySun(id,BREAK_CONFIG[id].hand,'morning',OCT));
  assert.ok(set>.3,`${id}: sunset out to sea (${set.toFixed(2)})`);assert.ok(rise<0,`${id}: the morning sun behind the land (${rise.toFixed(2)})`);
 }
});
test('the sun stands at each time of day\'s height; noon is the real noon sun, north of a southern break and south of a northern one',()=>{
 for(const id of BREAK_IDS)for(const time of ['morning','golden','afternoon','moonlight'] as const){
  const v=breakSkySun(id,BREAK_CONFIG[id].hand,time,OCT);
  assert.ok(Math.abs(Math.hypot(...v)-1)<1e-9,`${id} ${time}: a unit direction`);
  assert.ok(Math.abs(Math.asin(v[1])*deg-SKY_TIMES[time].elevation)<.01,`${id} ${time}: at its height`);
 }
 const dec=solarDeclination(OCT);assert.ok(dec<-6&&dec>-10,`mid-October the sun is ~8 deg south (${dec.toFixed(1)})`);
 for(const id of BREAK_IDS){
  const c=BREAK_COMPASS[id],v=skyCompass(c,'midday',OCT);
  assert.ok(Math.abs(Math.asin(v[2])*deg-(90-Math.abs(c.lat-dec)))<.01,`${id}: noon height`);
  assert.ok(Math.abs(v[0])<1e-9,`${id}: due north or south at noon`);
  if(c.lat<dec)assert.ok(v[1]>0,`${id}: the noon sun to the north`);else assert.ok(v[1]<0,`${id}: the noon sun to the south`);
 }
});
test('the moon rides low on whichever side of the night is out to sea',()=>{
 for(const id of ['snapper','jbay','pipeline','lowers'] as const){
  const v=breakSkySun(id,BREAK_CONFIG[id].hand,'moonlight',OCT);
  assert.ok(outToSea(v)>-.2,`${id}: the moon over the sea side (${outToSea(v).toFixed(2)})`);
 }
});
test('the compass turns into the scene the way the coast does: down the line is the peel (+x times the hand), shoreward +z',()=>{
 const c=BREAK_COMPASS.snapper,along=[c.downLine[0],c.downLine[1],0] as const,shore=[c.shoreward[0],c.shoreward[1],0] as const;
 const near=(a:readonly number[],b:readonly number[])=>a.every((n,i)=>Math.abs(n-b[i])<1e-3);
 assert.ok(near(compassToScene(c,-1,along),[-1,0,0]),'down the line: the peel');
 assert.ok(near(compassToScene(c,-1,shore),[0,0,1]),'shoreward: +z');
 // The seasons move it: Snapper's sunset swings north of west in winter (June), south of it in summer (December).
 const june=bearing(skyCompass(c,'afternoon',new Date(Date.UTC(2026,5,21)))),dec=bearing(skyCompass(c,'afternoon',new Date(Date.UTC(2026,11,21))));
 assert.ok(june>285&&june<305&&dec>235&&dec<255,`June ${june.toFixed(0)}, December ${dec.toFixed(0)} deg`);
});
