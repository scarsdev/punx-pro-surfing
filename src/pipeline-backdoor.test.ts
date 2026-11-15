import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,setBreakVariant} from './break-profile';
import {ridingDefaults,waveLineSections} from './wave';
import {lineSectionConfig,sectionLeadAt} from './line-sections';

// Pipeline's backdoor (line-sections.ts LineSectionBreak.soft; user, Oct 2026: "less suddne blend that backdoor barrel
// into the wave more"). Its 4 m ledge edge took the lead from nothing to 26 m in a few metres and its bank's lead
// climbed a metre a metre: the whole section threw at once, a slab with square ends.
test("Pipeline's backdoor rises out of the wave, peels open along its bank and eases back in",()=>{
 assert.ok(lineSectionConfig('pipeline').soft);
 const p=createBreakProfile('pipeline',1);let sections=0;
 for(const height of [2,4,6])for(let variant=1;variant<=60;variant++){
  setBreakVariant(p,variant);
  for(const sec of waveLineSections({...ridingDefaults,height,profile:p})){
   sections++;
   const end=sec.x0+(sec.lead.length-1)*sec.step;let top=sec.peak;
   for(let x=sec.x0;x<=end;x+=.5){
    if(sectionLeadAt(sec,x)>sectionLeadAt(sec,top))top=x;
    // (Before: 11.9 m of lead per metre at its edge, 9 at its end.)
    const slope=(sectionLeadAt(sec,x+.5)-sectionLeadAt(sec,x))/.5;
    assert.ok(slope<5&&slope>-5,`wave ${variant}, ${height} m: lead ${slope.toFixed(2)} m per m at x ${x.toFixed(1)}`);
   }
   // From where it pitches, its barrel runs on down the bank (lead climbing under a metre a metre: faster than the curl,
   // not all at once; it was .91).
   const run=(sectionLeadAt(sec,top)-sec.peakLead)/Math.max(.5,top-sec.peak);
   assert.ok(run<.65,`wave ${variant}, ${height} m: its bank breaks ${run.toFixed(2)} m per m`);
  }
 }
 assert.ok(sections>30,`the backdoor still breaks on a share of waves (${sections} of 180)`);
});
