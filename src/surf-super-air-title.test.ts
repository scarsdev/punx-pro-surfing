import test from 'node:test';
import assert from 'node:assert/strict';
import type {TrickScore} from './surf-scoring';
import {showSuperAirTitle,selectSuperAirDisplay,superAirTitleMarkup} from './surf-super-air-title';

const air:TrickScore={id:1,kind:'air',name:'Super air · Backflip',points:1000,quality:.8,status:'building',rating:'sick bruh',detail:'',tier:3,duration:2,rotation:360,held:0,landingAngle:null,superAir:true,multiplier:2};

test('huge fire headline follows real super-air eligibility, not a trick name or secret cue',()=>{
 assert.equal(showSuperAirTitle(air),true);
 assert.equal(showSuperAirTitle({...air,status:'banked'}),true);
 assert.equal(showSuperAirTitle({...air,superAir:false}),false);
 assert.equal(showSuperAirTitle({...air,superAir:undefined}),false);
 assert.equal(showSuperAirTitle({...air,superAir:false,hiddenPath:true}),false);
 assert.equal(showSuperAirTitle({...air,kind:'barrel'}),false);
 assert.equal(showSuperAirTitle({...air,multiplier:1}),false);
 assert.equal(showSuperAirTitle({...air,multiplier:undefined}),false);
 assert.equal(showSuperAirTitle({...air,status:'bailed'}),false);
});

test('wipeout/disabled display and restart hide the headline without changing the score',()=>{
 const before=structuredClone(air);
 assert.equal(showSuperAirTitle(air,false),false);
 assert.equal(showSuperAirTitle(null),false);
 assert.equal(showSuperAirTitle(air),true);
 assert.deepEqual(air,before);
});

test('flame lettering retains an unbroken accessible title and a decorative fire surface',()=>{
 assert.match(superAirTitleMarkup,/aria-label="Super air" hidden/);
 assert.equal((superAirTitleMarkup.match(/aria-hidden="true"/g)??[]).length,2);
 assert.equal((superAirTitleMarkup.match(/<text /g)??[]).length,1);
 assert.match(superAirTitleMarkup,/<canvas class="super-air-fire" aria-hidden="true"><\/canvas>/);
 assert.match(superAirTitleMarkup,/>SUPER AIR<\/text>/);
 assert.match(superAirTitleMarkup,/lengthAdjust="spacingAndGlyphs"/);
 assert.doesNotMatch(superAirTitleMarkup,/super-air-letter|clip-path|background-clip/);
});

test('new super-air launch immediately takes priority over an earlier move celebration',()=>{
 const previous:TrickScore={...air,kind:'turn',superAir:false,multiplier:1,status:'banked'};
 assert.equal(selectSuperAirDisplay(air,previous),air);
 const ordinary={...air,superAir:false};
 assert.equal(selectSuperAirDisplay(ordinary,previous),previous);
 assert.equal(selectSuperAirDisplay(ordinary,null),ordinary);
 assert.equal(selectSuperAirDisplay(null,previous),previous);
 assert.equal(selectSuperAirDisplay(null,null),null);
});
