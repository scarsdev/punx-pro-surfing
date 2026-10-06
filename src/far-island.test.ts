import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {farIslandGeometry,FAR_ISLAND} from './far-island';
import {REAL_COASTS} from './real-coast';

test('a distant island is drawn as land only, its summit where the data puts it',()=>{
 // A 5x5 grid: one hill in the middle, sea all round.
 const meta={x0:0,z0:0,step:100,nx:5,nz:5},heights=new Float32Array(25).fill(-1);
 heights[12]=1800;heights[7]=heights[11]=heights[13]=heights[17]=400;
 const g=farIslandGeometry(meta,heights),pos=g.getAttribute('position'),index=g.getIndex()!;
 assert.ok(index.count>0&&index.count<4*4*6,'only the cells touching land');
 // Each drawn cell (two triangles) has a corner on land.
 for(let t=0;t<index.count;t+=6){let land=false;for(let k=0;k<6;k++)land||=pos.getY(index.getX(t+k))>FAR_ISLAND.sea;assert.ok(land);}
 assert.equal(pos.getY(12),1800);assert.equal(pos.getX(12),200);assert.equal(pos.getZ(12),200);
 assert.equal(pos.getY(0),-1,'sea stays just below the waterline');
});

test('Temae shows Tahiti across the channel: a real height grid with its summit, out to sea and up the line from the takeoff',()=>{
 const look=REAL_COASTS.temae!;assert.equal(look.far?.name,'Tahiti');
 const dir=new URL('../public/assets/terrain/temae/',import.meta.url),far=JSON.parse(readFileSync(new URL('far.json',dir),'utf8')),coast=JSON.parse(readFileSync(new URL('meta.json',dir),'utf8'));
 assert.equal(far.max,2241,'Orohena');
 // Up the line (-x) and out to sea (-z) of the break, kilometres away, clear of the coast's own grid.
 assert.ok(far.x1<0&&far.z0<-20000&&far.x0<-40000);
 const png=readFileSync(new URL('far.png',dir));assert.equal(png.readUInt32BE(16),far.nx);assert.equal(png.readUInt32BE(20),far.nz);
 assert.ok(coast.frame.zp>coast.shore[0]+coast.shore[1]*coast.frame.xp,'the beach just behind the game shoreline');
});
