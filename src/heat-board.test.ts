import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eventTopWaves,heatBoardName,heatRoundLabel} from './heat-board';
import {newSurfHeat,type HeatState} from './surf-heat';

const wave=(id:string,score:number)=>({id,number:1,score}) as unknown as HeatState['entrants'][number]['waves'][number];

test('the board names surfers as the broadcast does: first initial and surname',()=>{
 assert.equal(heatBoardName('Cletus Rawlins'),'C. Rawlins');
 assert.equal(heatBoardName('BJ Tibbs'),'B. Tibbs');
 assert.equal(heatBoardName('Conner O’Leary'),'C. O’Leary');
 assert.equal(heatBoardName('Cletus'),'Cletus','a single name stays whole');
});

test('the round label: QF/SF with the heat number, FINAL alone, R1 H1 for a single heat',()=>{
 assert.deepEqual(heatRoundLabel({round:0,heat:3}),['QF','H3']);
 assert.deepEqual(heatRoundLabel({round:1,heat:2}),['SF','H2']);
 assert.deepEqual(heatRoundLabel({round:2,heat:1}),['FINAL','']);
 assert.deepEqual(heatRoundLabel({}),['R1','H1']);
});

test('the event’s top five waves come from every heat so far, best first, this heat’s surfers marked',()=>{
 const live=newSurfHeat('cloudbreak',1,1,'cletus-rawlins'),earlier=newSurfHeat('cloudbreak',1,2,'tico-navalha');
 // (An earlier heat between two surfers who are not in this one.)
 earlier.entrants[1].surferId='makoa-grimes';earlier.entrants[1].name='Makoa Grimes';
 live.entrants[0].waves=[wave('a',6.5),wave('b',9)];live.entrants[1].waves=[wave('c',2.33)];
 earlier.entrants[0].waves=[wave('d',9.5),wave('e',8.67)];earlier.entrants[1].waves=[wave('f',8.5),wave('g',0)];
 const top=eventTopWaves(live,[earlier]);
 assert.deepEqual(top.map(w=>w.score),[9.5,9,8.67,8.5,6.5]);
 assert.deepEqual(top.map(w=>w.inHeat),[false,true,false,false,true]);
 assert.equal(top[1].name,'C. Rawlins');
 assert.equal(eventTopWaves(newSurfHeat('cloudbreak',1,3,'cletus-rawlins')).length,0,'no waves yet, nothing to show');
});
