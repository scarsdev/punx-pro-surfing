import test from 'node:test';
import assert from 'node:assert/strict';
import {COMBO_LETTERS,COMBO_WORD,createComboLetters,createLetterMisses,letterHint,letterHit,placeComboLetters,type ComboLetter,type LetterRider,type LetterSpot} from './combo-letters';

const C=COMBO_LETTERS;
const xs=(letters:readonly ComboLetter[])=>letters.map(l=>l.x);
const rider=(over:Partial<LetterRider>={}):LetterRider=>({x:0,u:.2,grounded:true,airHeight:0,inBarrel:false,...over});
function assertLaidOut(letters:readonly ComboLetter[],startX:number,end:number){
 assert.deepEqual(letters.map(l=>l.char),[...COMBO_WORD]);
 for(const l of letters){assert.ok(l.x>startX&&l.x<=end+1e-9,`${l.char} at ${l.x} inside ${startX}..${end}`);assert.equal(l.collected,false);}
 assert.deepEqual([...xs(letters)],[...xs(letters)].sort((a,b)=>a-b),'C-O-M-B-O down the line');
 for(let i=1;i<letters.length;i++)assert.ok(letters[i].x-letters[i-1].x>1,'apart');
 assert.equal(letters.at(-1)!.spot,'super','the super air last');
}
/** Doing just what a place asks, right at it. */
const doing=(l:ComboLetter):LetterRider=>({
 critical:rider({x:l.x,u:C.criticalU+.01}),high:rider({x:l.x,grounded:false,airHeight:C.highHeight+.3}),
 floater:rider({x:l.x,u:.28,floater:true}),deep:rider({x:l.x,inBarrel:true,barrelDepth:C.deepDepth+.1}),
 super:rider({x:l.x,grounded:false,airHeight:C.superHeight+1,superAir:true}),
} as Record<LetterSpot,LetterRider>)[l.spot];

test('every letter asks for something hard: the top of the lip, a big air, a floater, deep in the tube, a super air',()=>{
 const letters=placeComboLetters({startX:100,endX:700,air:[150,420,560],barrel:[260],sections:[200]});
 assert.deepEqual(letters.map(l=>l.spot),['critical','high','floater','deep','super']);
 assert.equal(letters[0].x,100+C.at.critical,'the C just after the drop');
 assert.equal(letters[1].x,150,'the big air off the first air section');
 assert.equal(letters[2].x,200,'the floater on the section down the line');
 assert.equal(letters[3].x,260,'deep in the barrel section');
 assert.equal(letters[4].x,560,'the super air off the last air section past the others');
 assertLaidOut(letters,100,700-C.endMargin);
 for(const l of letters)assert.ok(letterHint(l).startsWith(`TO GET ${l.char} `),`${l.spot} has a hint`);
});

test('riding the open face past them takes none: not low, not mid-face, not short of the lip',()=>{
 const letters=placeComboLetters({startX:0,endX:600,air:[60,400],barrel:[150],sections:[100]});
 for(const l of letters){
  for(const u of [.16,.2,.245])assert.ok(!letterHit(l,rider({x:l.x,u})),`${l.char} (${l.spot}) on the face at ${u}`);
  if(l.spot!=='critical'){
   assert.ok(!letterHit(l,rider({x:l.x,u:.27})),`${l.char} (${l.spot}): a turn at the top of the lip is the C's`);
   assert.ok(!letterHit(l,rider({x:l.x,grounded:false,airHeight:.9})),`${l.char} (${l.spot}): a hop`);
  }
  assert.ok(letterHit(l,doing(l)),`${l.char} (${l.spot}) doing what it asks`);
  assert.ok(!letterHit(l,{...doing(l),x:l.x+C.reach[l.spot]+.5}),`${l.char} (${l.spot}) too far along`);
 }
});

test('the critical C: a hit at the very top of the lip right under it, or an air through it, however far the curl is back',()=>{
 // (The user at Cloudbreak, Nov 13 2026: airs right at the C 17-40 m ahead of the curl, "nearly touched it 15 times and
 // it still hasnt collected"; it needed the curl within 7 m.)
 const [c]=placeComboLetters({startX:0,endX:600});
 assert.equal(c.spot,'critical');
 assert.ok(letterHit(c,rider({x:c.x,u:C.criticalU})),'at the top of the lip');
 assert.ok(letterHit(c,rider({x:c.x+C.reach.critical-.5,grounded:false,airHeight:.5})),'an air through it');
 assert.ok(letterHit(c,rider({x:c.x,grounded:false,airHeight:6.3})),'the user\'s usual air at Cloudbreak, 6.3 m above the lip');
 assert.ok(!letterHit(c,rider({x:c.x,u:C.criticalU-.02})),'short of the lip');
 assert.ok(!letterHit(c,rider({x:c.x+C.reach.critical+.5,grounded:false,airHeight:3})),'an air beside it');
 assert.ok(!letterHit(c,rider({x:c.x,u:.27,inBarrel:true})),'in the tube is the B\'s');
});

test('the hints say what each letter asks in plain words with the real numbers, short enough for the strip',()=>{
 const [c,high,floater,deep,sup]=placeComboLetters({startX:0,endX:700,air:[60,500],barrel:[180],sections:[110]});
 assert.equal(letterHint(c),'TO GET C HIT THE LIP OR AIR RIGHT AT IT');
 assert.equal(letterHint(high),`TO GET O LAUNCH AN AIR ${C.highHeight}M ABOVE THE LIP`);
 assert.equal(letterHint(floater),'TO GET M FLOAT THE SECTION: △ AT ITS LIP');
 assert.equal(letterHint(deep),`TO GET B GET ${Math.round(C.deepDepth*100)}% DEEP IN THE TUBE`);
 assert.equal(letterHint(sup),'TO GET O SUPER AIR IT: FLOW AT HOT');
 for(const l of [c,high,floater,deep,sup])assert.ok(letterHint(l).length<=40,letterHint(l));
});

test('a try for a letter that misses says why once he goes on: off to one side, short of the lip, too low an air, not deep enough',()=>{
 const letters=placeComboLetters({startX:0,endX:700,air:[60,500],barrel:[180],sections:[110]}),[c,high,floater,deep,sup]=letters;
 /** The rider along a path of steps; the misses said on the way. */
 const ride=(steps:LetterRider[])=>{const misses=createLetterMisses(),said:string[]=[];for(const r of steps){const m=misses.step(letters,r);if(m)said.push(m.reason);}return said;};
 const along=(from:number,to:number,at:(x:number)=>Partial<LetterRider>)=>{const out:LetterRider[]=[];for(let x=from;x<=to;x+=.5)out.push(rider({x,...at(x)}));return out;};
 const away={x:-100};
 // An air that lands 6 m short of the C, then rides on past it low.
 assert.deepEqual(ride(along(c.x-20,c.x+20,x=>x>c.x-14&&x<=c.x-10?{grounded:false,airHeight:3}:{}).concat(rider(away))),['C · 6M SHORT OF IT']);
 // Up the face at it but short of the top of the lip.
 assert.deepEqual(ride(along(c.x-15,c.x+15,x=>Math.abs(x-c.x)<2?{u:.24}:{}).concat(rider(away))),['C · HIT HIGHER: THE TOP OF THE LIP']);
 // Riding past low at the bottom: no try, nothing said (the hint already says it).
 assert.deepEqual(ride(along(c.x-15,c.x+15,()=>({})).concat(rider(away))),[]);
 // An air too low for the big air.
 assert.deepEqual(ride(along(high.x-15,high.x+15,x=>Math.abs(x-high.x)<3?{grounded:false,airHeight:1.2}:{}).concat(rider(away))),[`O · 1.2M UP · NEEDS ${C.highHeight}M`]);
 // An air at the section to float.
 assert.deepEqual(ride(along(floater.x-15,floater.x+15,x=>Math.abs(x-floater.x)<3?{grounded:false,airHeight:3}:{}).concat(rider(away))),["M · FLOAT IT, DON'T AIR IT"]);
 // In the tube, not deep enough.
 assert.deepEqual(ride(along(deep.x-15,deep.x+15,x=>Math.abs(x-deep.x)<5?{inBarrel:true,barrelDepth:.25}:{}).concat(rider(away))),[`B · 25% DEEP · NEEDS ${Math.round(C.deepDepth*100)}%`]);
 // An ordinary air at the super air's letter.
 assert.deepEqual(ride(along(sup.x-15,sup.x+15,x=>Math.abs(x-sup.x)<3?{grounded:false,airHeight:5}:{}).concat(rider(away))),['O · NEEDS A SUPER AIR: FLOW AT HOT']);
 // Taken: nothing said.
 const misses=createLetterMisses(),set=createComboLetters();set.begin(placeComboLetters({startX:0,endX:700,air:[60,500],barrel:[180],sections:[110]}));
 for(const r of along(set.letters[0].x-15,set.letters[0].x+15,x=>Math.abs(x-set.letters[0].x)<2?{grounded:false,airHeight:3}:{}).concat(rider(away))){set.step(r);assert.equal(misses.step(set.letters,r),undefined);}
 assert.equal(set.count,1);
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

test('touching a letter as drawn takes it wherever he is; out of its zone with no touch, nothing',()=>{
 const letters=placeComboLetters({startX:0,endX:600,air:[60,500],barrel:[180],sections:[110]}),[c,high]=letters;
 const over=rider({x:high.x,u:.2,grounded:false,airHeight:.9});
 assert.ok(!letterHit(high,over),'a hop under it');
 assert.ok(letterHit(high,{...over,touches:l=>l===high}),'touching it as drawn');
 assert.ok(!letterHit(high,{...over,touches:()=>false}),'not touching it');
 assert.ok(letterHit(c,rider({x:c.x,u:.2,touches:l=>l===c})),'the C touched, however far the curl is back');
 assert.ok(!letterHit(c,rider({x:c.x,u:.2,touches:()=>false})),'the C, not touched, low on the face');
 const set=createComboLetters();set.begin(placeComboLetters({startX:0,endX:600,air:[60,500],barrel:[180],sections:[110]}));
 assert.deepEqual(set.step({...rider({x:-100}),touches:l=>l.index===3}).map(l=>l.char),['B'],'only the one he touches');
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
