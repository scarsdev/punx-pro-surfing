import {test} from 'node:test';
import assert from 'node:assert/strict';
import {billowColumn} from './lineup-whitewater';
import {crestSampleX} from './wave-detail';

test('a lineup billow rides the column of its wave\'s mesh that lies so far behind the landing',()=>{
 for(const nx of [80,160])for(const pocket of [-20,140,900])for(const behind of [-2,0,7.5,63,64,65,180,420,600]){
  const x=crestSampleX(billowColumn(behind,nx),nx,pocket);
  assert(Math.abs(x-(pocket-4-behind))<1e-6,`${nx} ${pocket} ${behind}: ${x}`);
 }
});
