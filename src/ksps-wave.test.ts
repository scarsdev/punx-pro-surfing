import {test} from 'node:test';
import assert from 'node:assert/strict';
import {KSPS_WAVE,clearKspsGrids,kspsColumnAt,kspsColumnFit,kspsFitWeight,kspsPointAt,kspsSection,parseKspsWave,registerKspsGrid} from './ksps-wave';
import {setWaveModel} from './ksps-modes';
import {createBreakProfile} from './break-profile';
import {peelPosition,ridingDefaults,sampleWave,type WaveSettings} from './wave';

// A made-up grid in the .WAVE layout (no game data in the repo): 15 columns along a breaking cycle that grows to a
// barrel and fades, 15 rows around a cross-section whose lip throws out further in the barrel columns.
const COLS=[-60,-50,-35,-22,-10,2,4,6,9,13,20,43,76,116,137];
function syntheticGrid(){
 const lines=['00000000, 2','15, 15'];
 COLS.forEach((x,c)=>{
  const grow=Math.sin(Math.PI*Math.min(1,c/9))**2*(c>9?Math.max(0,1-(c-9)/5):1),throwOut=c>=2&&c<=9?(c-1)/8:0;
  for(let r=0;r<15;r++){
   const a=r/14*Math.PI*2;
   const y=grow*4*Math.max(0,Math.sin(a*.5))*(r<=9?1:.9);
   const z=-25+50*r/14-(r>=6&&r<=9?throwOut*6:0);
   lines.push(`${x}, ${y.toFixed(4)}, ${z.toFixed(4)}, ${r}, 0, 128, 128, 128, 128`);
  }
 });
 return lines.join('\r\n');
}
const grid=parseKspsWave('SYNTH',syntheticGrid());

test('the grid parses: its columns, points and reference height',()=>{
 assert.equal(grid.cols,15);assert.equal(grid.rows,15);
 assert.deepEqual([...grid.x],COLS);
 assert.ok(grid.height>3&&grid.height<=4);
});
test('the spline along the breaking cycle passes through every column, scaled to the wave and turned to STAB\'s frame',()=>{
 const h=6,k=h/grid.height;
 for(const c of [0,3,8,14]){
  const s=kspsSection(grid,c,h);
  for(const r of [0,5,9,14]){
   assert.ok(Math.abs(s[r*2+1]-grid.y[c*15+r]*k)<1e-9,`height c${c} r${r}`);
   assert.ok(Math.abs(s[r*2]+(grid.z[c*15+r]-grid.crestZ)*k)<1e-9,`z c${c} r${r}: +z at the beach`);
  }
 }
});
test('between columns the surface moves smoothly',()=>{
 let last=kspsSection(grid,0,5).slice();
 for(let q=.02;q<=14;q+=.02){
  const s=kspsSection(grid,q,5);
  for(let i=0;i<s.length;i++)assert.ok(Math.abs(s[i]-last[i])<.5,`q ${q.toFixed(2)} value ${i}`);
  last=s.slice();
 }
});
test('a column\'s place on the cycle climbs with its distance behind the curl, and the lip contact sits on the landing column',()=>{
 const scale=1.2,contact=4;
 let last=-1;
 for(let d=-200;d<=300;d+=.5){const q=kspsColumnAt(grid,d,contact,scale);assert.ok(q>=last);last=q;}
 assert.ok(Math.abs(kspsColumnAt(grid,contact,contact,scale)-KSPS_WAVE.anchorColumn)<1e-9);
 assert.equal(kspsColumnAt(grid,-500,contact,scale),0);
 assert.equal(kspsColumnAt(grid,900,contact,scale),14);
});
test('across the wave, STAB\'s u landmarks land on the grid rows they stand for',()=>{
 const s=kspsSection(grid,6,5);
 KSPS_WAVE.uKnots.forEach((u,i)=>{
  const r=KSPS_WAVE.rowKnots[i];if(r!==Math.round(r))return;
  const [z,y]=kspsPointAt(s,u);
  assert.ok(Math.abs(z-s[r*2])<1e-9&&Math.abs(y-s[r*2+1])<1e-9,`u ${u.toFixed(3)} -> row ${r}`);
 });
});
test('?wave=ksps renders and rides the grid\'s surface; STAB\'s own wave is untouched',()=>{
 const s:WaveSettings={...ridingDefaults,height:4,profile:createBreakProfile('pipeline',1)};
 const t=20,x=peelPosition(t,s)-4;
 const stab=sampleWave(x,.3,t,s);
 try{
  registerKspsGrid({...grid,name:'PIPELINE'});
  assert.deepEqual(sampleWave(x,.3,t,s),stab,'the switch off: STAB\'s shape even with a grid loaded');
  setWaveModel('ksps');
  const k=sampleWave(x,.3,t,s);
  assert.ok(k.every(Number.isFinite));
  assert.notDeepEqual(k,stab);
 }finally{setWaveModel('stab');clearKspsGrids();}
 assert.deepEqual(sampleWave(x,.3,t,s),stab);
});

test("'fit' puts the grid on STAB's timeline: the lip lands on STAB's contact and the foam ball comes where STAB's tube closes",()=>{
 const l={lip:-16,contact:4,closure:20,closureLength:12};
 let last=-1;for(let d=-120;d<=400;d+=.5){const q=kspsColumnFit(d,l);assert.ok(q>=last);last=q;}
 assert.equal(kspsColumnFit(l.contact,l),8);assert.equal(kspsColumnFit(l.closure,l),9);assert.equal(kspsColumnFit(0,l),5);
});
test("'fit' is STAB's own wave out on the shoulder and before the wave breaks, so there is a face to catch",()=>{
 assert.equal(kspsFitWeight(-60,-16,1),0,'out on the shoulder');
 assert.equal(kspsFitWeight(10,-16,.5),0,'before the break');
 assert.equal(kspsFitWeight(10,-16,1),1,'in the curl, once broken');
 const w=kspsFitWeight(-24,-16,1);assert.ok(w>0&&w<1,'blending in ahead of the lip');
});
test("'fit' sizes each column to the wave's own height, so its lip starts throwing at full height; low columns stay low",()=>{
 const crest=(q:number)=>{const s=kspsSection(grid,q,6,undefined,true);let top=0;for(let r=0;r<15;r++)top=Math.max(top,s[r*2+1]);return top;};
 // (The made-up grid is tall in columns 3-6 and low by its flat end.)
 for(const q of [3,4,5])assert.ok(Math.abs(crest(q)-6)<1e-9,`column ${q}: crest ${crest(q).toFixed(3)}`);
 assert.ok(crest(13)<6*.5,'a fading column is not blown up to full height');
});
