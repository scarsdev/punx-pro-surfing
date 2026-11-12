import test from 'node:test';
import assert from 'node:assert/strict';
import {COMBO_LETTERS,COMBO_WORD,LETTER_HINTS,createComboLetters,inPocket,letterHit,placeComboLetters,type ComboLetter,type LetterRider,type LetterSpot} from './combo-letters';

const C=COMBO_LETTERS;
const xs=(letters:readonly ComboLetter[])=>letters.map(l=>l.x);
const rider=(over:Partial<LetterRider>={}):LetterRider=>({x:0,u:.2,grounded:true,airHeight:0,inBarrel:false,curl:20,...over});
function assertLaidOut(letters:readonly ComboLetter[],startX:number,end:number){
 assert.deepEqual(letters.map(l=>l.char),[...COMBO_WORD]);
 for(const l of letters){assert.ok(l.x>startX&&l.x<=end+1e-9,`${l.char} at ${l.x} inside ${startX}..${end}`);assert.equal(l.collected,false);}
 assert.deepEqual([...xs(letters)],[...xs(letters)].sort((a,b)=>a-b),'C-O-M-B-O down the line');
 for(let i=1;i<letters.length;i++)assert.ok(letters[i].x-letters[i-1].x>1,'apart');
 assert.equal(letters.at(-1)!.spot,'super','the super air last');
}
/** Doing just what a place asks, right at it. */
const doing=(l:ComboLetter):LetterRider=>({
 critical:rider({x:l.x,u:C.criticalU+.01,curl:3}),high:rider({x:l.x,grounded:false,airHeight:C.highHeight+.3}),
 floater:rider({x:l.x,u:.28,floater:true}),deep:rider({x:l.x,inBarrel:true,barrelDepth:C.deepDepth+.1,curl:-4}),
 super:rider({x:l.x,grounded:false,airHeight:C.superHeight+1,superAir:true}),
} as Record<LetterSpot,LetterRider>)[l.spot];

test('every letter asks for something hard: the lip in the pocket, a big air, a floater, deep in the tube, a super air',()=>{
 const letters=placeComboLetters({startX:100,endX:700,air:[150,420,560],barrel:[260],sections:[200]});
 assert.deepEqual(letters.map(l=>l.spot),['critical','high','floater','deep','super']);
 assert.equal(letters[0].x,100+C.at.critical,'the C just after the drop');
 assert.equal(letters[1].x,150,'the big air off the first air section');
 assert.equal(letters[2].x,200,'the floater on the section down the line');
 assert.equal(letters[3].x,260,'deep in the barrel section');
 assert.equal(letters[4].x,560,'the super air off the last air section past the others');
 assertLaidOut(letters,100,700-C.endMargin);
 for(const l of letters)assert.ok(LETTER_HINTS[l.spot],`${l.spot} has a hint`);
});

test('riding the open face past them takes none: not low, not mid-face, not a top turn out on the shoulder',()=>{
 const letters=placeComboLetters({startX:0,endX:600,air:[60,400],barrel:[150],sections:[100]});
 for(const l of letters){
  for(const u of [.16,.2,.245,.27])assert.ok(!letterHit(l,rider({x:l.x,u,curl:15})),`${l.char} (${l.spot}) on the face at ${u}, 15 m out on the shoulder`);
  assert.ok(!letterHit(l,rider({x:l.x,grounded:false,airHeight:.9,curl:15})),`${l.char} (${l.spot}): a hop on the shoulder`);
  assert.ok(letterHit(l,doing(l)),`${l.char} (${l.spot}) doing what it asks`);
  assert.ok(!letterHit(l,{...doing(l),x:l.x+C.reach[l.spot]+.5}),`${l.char} (${l.spot}) too far along`);
 }
});

test('the critical C: a hit at the top of the lip, or an air off it, in the pocket by the curl only',()=>{
 const [c]=placeComboLetters({startX:0,endX:600});
 assert.equal(c.spot,'critical');
 assert.ok(letterHit(c,rider({x:c.x,u:C.criticalU,curl:C.pocket.ahead})),'at the top of the lip, 7 m out in front of the curl');
 assert.ok(letterHit(c,rider({x:c.x,u:.27,curl:-2})),'under the lip, just behind the curl');
 assert.ok(letterHit(c,rider({x:c.x,grounded:false,airHeight:.5,curl:4})),'an air off the lip in the pocket');
 assert.ok(!letterHit(c,rider({x:c.x,u:.28,curl:C.pocket.ahead+1})),'out on the shoulder');
 assert.ok(!letterHit(c,rider({x:c.x,u:.28,curl:-C.pocket.behind-1})),'behind the curl in the whitewater');
 assert.ok(!letterHit(c,rider({x:c.x,u:C.criticalU-.02,curl:2})),'mid-face in the pocket is short of the lip');
 assert.ok(!letterHit(c,rider({x:c.x,u:.27,curl:undefined})),'no curl, never in the pocket');
 assert.ok(!letterHit(c,rider({x:c.x,u:.27,curl:2,inBarrel:true})),'in the tube is the B\'s');
 assert.ok(inPocket({curl:0})&&!inPocket({curl:NaN}));
});

test('the big air, the floater, the tube and the super air each want the real thing',()=>{
 const [,high,floater,deep,sup]=placeComboLetters({startX:0,endX:700,air:[60,500],barrel:[180],sections:[110]});
 assert.deepEqual([high.spot,floater.spot,deep.spot,sup.spot],['high','floater','deep','super']);
 assert.ok(!letterHit(high,rider({x:high.x,grounded:false,airHeight:C.highHeight-.2})),'an ordinary air is short of it');
 assert.ok(!letterHit(floater,rider({x:floater.x,u:.28})),'at the section\'s lip, not floating it');
 assert.ok(letterHit(floater,rider({x:floater.x+C.reach.floater-.5,floater:true})),'along the section on the floater');
 assert.ok(!letterHit(deep,rider({x:deep.x,inBarrel:true,barrelDepth:.15})),'at the tube\'s mouth');
 assert.ok(!letterHit(deep,rider({x:deep.x,barrelDepth:.9})),'outside the tube');
 assert.ok(!letterHit(sup,rider({x:sup.x,grounded:false,airHeight:4})),'an ordinary air, however big, can\'t reach it');
 assert.ok(!letterHit(sup,rider({x:sup.x,grounded:true,superAir:true})),'airborne only');
 assert.ok(!letterHit(high,rider({x:NaN,grounded:false,airHeight:3})));
});

test('a wave with no barrel or section to float gives a big air in its place; the letters still read C-O-M-B-O down the line',()=>{
 const plain=placeComboLetters({startX:0,endX:600});
 assert.deepEqual(plain.map(l=>l.spot),['critical','high','high','high','super']);assertLaidOut(plain,0,600-C.endMargin);
 const ramps=placeComboLetters({startX:0,endX:600,air:[50,130,200,470],barrel:[90]});
 assert.deepEqual(ramps.map(l=>l.spot),['critical','high','deep','high','super']);
 assert.deepEqual(xs(ramps),[C.at.critical,50,90,130,470],'big airs off the air sections, clear of the tube');
 const crowded=placeComboLetters({startX:0,endX:600,barrel:[C.at.critical+3,140]});
 assert.equal(crowded.find(l=>l.spot==='deep')!.x,140,'a barrel section crowding the C is passed over for the next');
});

test('a short break squeezes the letters in, in order and short of its end; the pool spaces them over the usual span',()=>{
 const short=placeComboLetters({startX:0,endX:120,air:[40],barrel:[70],sections:[55]});
 assertLaidOut(short,0,120-C.endMargin);
 const pool=placeComboLetters({startX:40});
 assertLaidOut(pool,40,40+C.span);assert.equal(pool[0].x,40+C.at.critical);
});

test('a wave\'s letters: taken one by one, all five ends them, a wipeout loses the ones held',()=>{
 const set=createComboLetters(),letters=placeComboLetters({startX:0,endX:600,air:[60,500],barrel:[180],sections:[110]});
 assert.equal(set.step(rider()).length,0,'nothing out before the wave is ridden');
 set.begin(letters);assert.ok(set.active);
 assert.deepEqual(set.step(doing(letters[0])).map(l=>l.char),['C']);
 assert.equal(set.step(doing(letters[0])).length,0,'once each');
 set.step(doing(letters[1]));assert.equal(set.count,2);
 assert.equal(set.fail(),2);assert.equal(set.count,0);assert.ok(!set.active);
 assert.equal(set.step(doing(letters[2])).length,0,'gone for this wave');
 assert.equal(set.fail(),0);
 const again=createComboLetters(),fresh=placeComboLetters({startX:0,endX:600,air:[60,500],barrel:[180],sections:[110]});again.begin(fresh);
 for(const l of fresh)again.step(doing(l));
 assert.ok(again.complete);assert.ok(!again.active);assert.equal(again.fail(),0,'a finished set cannot be lost');
});
