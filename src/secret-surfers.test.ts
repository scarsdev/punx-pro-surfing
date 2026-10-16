import test from 'node:test';
import assert from 'node:assert/strict';
import {CHEAT_CODES,UNLOCKS_KEY,createCheatEntry,createPadCheatReader,isUnlocked,keyCheatInput,readSelectedRider,readUnlocks,unlockCheat} from './secret-surfers';
import {SECRET_RIDER_KEY,SECRET_SURFERS,SURFER_IDS,isRiderId,isSurferId,riderProfile,saveSelectedRider} from './surf-roster';
import {readStatPoints,findPickup,STAT_POINTS_KEY} from './stat-points';

const memory=()=>{const data=new Map<string,string>();return {data,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};};
const queen=CHEAT_CODES.find(c=>c.surfer==='fantasy-queen')!;

test('the secret surfer stays off the tour: its field is still the eight',()=>{
 assert.equal(SURFER_IDS.length,8);
 for(const s of SECRET_SURFERS){assert.equal(isSurferId(s.id),false);assert.equal(isRiderId(s.id),true);assert.equal(riderProfile(s.id),s);}
 assert.equal(riderProfile('kelly-slater').id,'kelly-slater');
});

test('the code fires on its last press, after any presses before it, and starts again after',()=>{
 const entry=createCheatEntry();
 const fire=(inputs:readonly string[])=>inputs.map(i=>entry.press(i as never)).filter(Boolean);
 assert.deepEqual(fire(['left','r1',...queen.code]),[queen]);
 assert.deepEqual(fire(queen.code.slice(0,-1)),[],'one press short');
 assert.deepEqual(fire(['r1']),[queen]);
 assert.deepEqual(fire(queen.code.slice(1)),[],'the record started again after the hit');
});

test('keyboard: the arrows, L for L1, R for R1; the pad: d-pad and shoulders, only fresh presses',()=>{
 assert.deepEqual(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyL','KeyR','KeyX'].map(keyCheatInput),['up','down','left','right','l1','r1',undefined]);
 const pad=createPadCheatReader(),buttons=(...down:number[])=>({buttons:Array.from({length:17},(_,i)=>({pressed:down.includes(i)}))});
 assert.deepEqual(pad.read(buttons(12)),[],'held as the pause opened');
 assert.deepEqual(pad.read(buttons(12)),[]);
 assert.deepEqual(pad.read(buttons()),[]);
 assert.deepEqual(pad.read(buttons(12,4)),['up','l1']);
 assert.deepEqual(pad.read(buttons(12,4)),[],'held, not pressed again');
});

test('unlocks are kept, once; the picked secret surfer rides Free Surf only once unlocked',()=>{
 const storage=memory();
 saveSelectedRider('fantasy-queen',storage);
 assert.equal(storage.getItem(SECRET_RIDER_KEY),'fantasy-queen');
 assert.equal(isSurferId(readSelectedRider(storage)),true,'picked but still locked: the tour surfer rides');
 assert.equal(unlockCheat(queen,storage),true);assert.equal(unlockCheat(queen,storage),false);
 assert.deepEqual(readUnlocks(storage).secretSurfers,['fantasy-queen']);assert.equal(isUnlocked('fantasy-queen',storage),true);
 assert.equal(readSelectedRider(storage),'fantasy-queen');
 saveSelectedRider('tom-curren',storage);
 assert.equal(storage.getItem(SECRET_RIDER_KEY),null,'one of the eight picked clears her');
 assert.equal(isSurferId(readSelectedRider(storage)),true);
 storage.setItem(UNLOCKS_KEY,'{"secretSurfers":["nobody","fantasy-queen","fantasy-queen"]}');
 assert.deepEqual(readUnlocks(storage).secretSurfers,['fantasy-queen'],'unknown and repeated ids dropped');
 storage.setItem(UNLOCKS_KEY,'not json');assert.deepEqual(readUnlocks(storage).secretSurfers,[]);
});

test('a secret surfer has her own stat points',()=>{
 const storage=memory();
 assert.equal(findPickup(storage,'fantasy-queen','teahupoo:1'),true);
 assert.deepEqual(readStatPoints(storage,'fantasy-queen').found,['teahupoo:1']);
 assert.deepEqual(readStatPoints(storage,'kelly-slater').found,[]);
 assert.ok(JSON.parse(storage.getItem(STAT_POINTS_KEY)!)['fantasy-queen']);
});
