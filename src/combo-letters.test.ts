import test from 'node:test';
import assert from 'node:assert/strict';
import {COMBO_LETTERS,COMBO_WORD,createComboLetters,letterHit,placeComboLetters,type ComboLetter,type LetterRider} from './combo-letters';

const C=COMBO_LETTERS;
const xs=(letters:readonly ComboLetter[])=>letters.map(l=>l.x);
const rider=(over:Partial<LetterRider>={}):LetterRider=>({x:0,u:.2,grounded:true,airHeight:0,inBarrel:false,...over});
function assertLaidOut(letters:readonly ComboLetter[],startX:number,end:number){
 assert.deepEqual(letters.map(l=>l.char),[...COMBO_WORD]);
 for(const l of letters){assert.ok(l.x>startX&&l.x<=end+1e-9,`${l.char} at ${l.x} inside ${startX}..${end}`);assert.equal(l.collected,false);}
 const sorted=[...xs(letters)].sort((a,b)=>a-b);
 for(let i=1;i<sorted.length;i++)assert.ok(sorted[i]-sorted[i-1]>1,'apart');
}

test('the letters follow the line down the wave: pocket, wall, lip, a barrel section, then a super air off the last air section',()=>{
 const letters=placeComboLetters({startX:100,endX:700,air:[180,420],barrel:[60,260]});
 assert.deepEqual(letters.map(l=>l.spot),['pocket','wall','lip','barrel','super']);
 assert.equal(letters[2].x,180,'the M on the air section in its stretch');
 assert.equal(letters[3].x,260,'the B on the first barrel section ahead (not one behind the start)');
 assert.equal(letters[4].x,420,'the last O high off the last air section past the others');
 assert.deepEqual([...xs(letters)],[...xs(letters)].sort((a,b)=>a-b),'in order down the line');
 assertLaidOut(letters,100,700-C.endMargin);
 const u=Object.fromEntries(letters.map(l=>[l.spot,l.u]));
 assert.ok(u.lip>u.wall&&u.wall>u.pocket,'the lip highest on the face, the wall mid-face, the pocket low');
 assert.ok(u.super>=C.lipU,'the super-air O launches off the lip');
});

test('with no barrel section the B is an air; with no air section the M is at the lip all the same',()=>{
 const letters=placeComboLetters({startX:0,endX:600});
 assert.deepEqual(letters.map(l=>l.spot),['pocket','wall','lip','air','super']);
 assert.equal(letters[2].x,C.at.lip);assertLaidOut(letters,0,600-C.endMargin);
 const onRamp=placeComboLetters({startX:0,endX:600,air:[70,160]});
 assert.equal(onRamp[3].spot,'air');assert.equal(onRamp[3].x,160,'the next air section takes the B');
 assert.ok(onRamp[4].x>onRamp[3].x+C.minGap,'no air section left: the super air further down the line');
});

test('a barrel section crowding another letter is passed over for the next',()=>{
 const letters=placeComboLetters({startX:0,endX:600,barrel:[C.at.wall+2,140]});
 assert.equal(letters[3].spot,'barrel');assert.equal(letters[3].x,140);
});

test('a short break squeezes the letters in, in order and short of its end; the pool spaces them over the usual span',()=>{
 const short=placeComboLetters({startX:0,endX:120});
 assertLaidOut(short,0,120-C.endMargin);assert.deepEqual([...xs(short)],[...xs(short)].sort((a,b)=>a-b));
 const pool=placeComboLetters({startX:40});
 assertLaidOut(pool,40,40+C.span);assert.equal(pool[0].x,40+C.at.pocket);
});

test('taking a letter: face letters on the face at their height, the M at the lip or off it, the B in the tube or the air',()=>{
 const [pocket,,lip]=placeComboLetters({startX:0,endX:600}),tube:ComboLetter={...pocket,spot:'barrel',u:C.u.barrel},air:ComboLetter={...pocket,spot:'air',u:C.u.air};
 assert.ok(letterHit(pocket,rider({x:pocket.x+1,u:pocket.u+.02})));
 assert.ok(!letterHit(pocket,rider({x:pocket.x,u:pocket.u+C.reach.u*2})),'too high up the face');
 assert.ok(!letterHit(pocket,rider({x:pocket.x+C.reach.x*2,u:pocket.u})),'too far along');
 assert.ok(!letterHit(pocket,rider({x:pocket.x,u:pocket.u,grounded:false,airHeight:2})),'flying over it');
 assert.ok(!letterHit(pocket,rider({x:pocket.x,u:pocket.u,inBarrel:true})),'a face letter, not a tube one');
 assert.ok(letterHit(lip,rider({x:lip.x,u:C.lipU+.005})));assert.ok(!letterHit(lip,rider({x:lip.x,u:C.lipU-.04})),'mid-face is short of the lip');
 assert.ok(letterHit(lip,rider({x:lip.x,grounded:false,airHeight:1})),'an air off the lip takes it');
 assert.ok(letterHit(tube,rider({x:tube.x+4,inBarrel:true})));assert.ok(!letterHit(tube,rider({x:tube.x})),'outside the tube');
 assert.ok(letterHit(air,rider({x:air.x,grounded:false,airHeight:C.airHeight+.1})));
 assert.ok(!letterHit(air,rider({x:air.x,grounded:false,airHeight:C.airHeight/2})),'a hop is not an air');
 const high:ComboLetter={...pocket,spot:'super',u:C.u.super};
 assert.ok(letterHit(high,rider({x:high.x+5,grounded:false,airHeight:C.superHeight+.5,superAir:true})));
 assert.ok(!letterHit(high,rider({x:high.x,grounded:false,airHeight:4})),'an ordinary air, however big, can\'t reach it');
 assert.ok(!letterHit(high,rider({x:high.x,grounded:true,superAir:true})),'airborne only');
 assert.ok(!letterHit(pocket,rider({x:NaN})));
});

test('a wave\'s letters: taken one by one, all five ends them, a wipeout loses the ones held',()=>{
 const set=createComboLetters(),letters=placeComboLetters({startX:0,endX:600});
 assert.equal(set.step(rider()).length,0,'nothing out before the wave is ridden');
 set.begin(letters);assert.ok(set.active);
 assert.deepEqual(set.step(rider({x:letters[0].x,u:letters[0].u})).map(l=>l.char),['C']);
 assert.equal(set.step(rider({x:letters[0].x,u:letters[0].u})).length,0,'once each');
 set.step(rider({x:letters[1].x,u:letters[1].u}));assert.equal(set.count,2);
 assert.equal(set.fail(),2);assert.equal(set.count,0);assert.ok(!set.active);
 assert.equal(set.step(rider({x:letters[2].x,u:.25})).length,0,'gone for this wave');
 assert.equal(set.fail(),0);
 const again=createComboLetters(),fresh=placeComboLetters({startX:0,endX:600});again.begin(fresh);
 for(const l of fresh)again.step(l.spot==='super'?rider({x:l.x,grounded:false,airHeight:3,superAir:true}):l.spot==='air'?rider({x:l.x,grounded:false,airHeight:2}):l.spot==='lip'?rider({x:l.x,u:.24}):rider({x:l.x,u:l.u}));
 assert.ok(again.complete);assert.ok(!again.active);assert.equal(again.fail(),0,'a finished set cannot be lost');
});
