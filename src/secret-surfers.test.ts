import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {CHEAT_CODES,DEV_UNLOCKED_SURFERS,UNLOCKS_KEY,createCheatEntry,createPadCheatReader,isUnlocked,keyCheatInput,readSelectedRider,readUnlocks,unlockCheat,unlockedSecretSurfers} from './secret-surfers';
import {SECRET_RIDER_KEY,SECRET_SURFERS,SURFERS,SURFER_IDS,isRiderId,isSurferId,riderProfile,saveSelectedRider} from './surf-roster';
import {readStatPoints,findPickup,STAT_POINTS_KEY} from './stat-points';
import {lockedPlaces} from './player-select-input';

const memory=()=>{const data=new Map<string,string>();return {data,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};};
const queen=CHEAT_CODES.find(c=>c.surfer==='fantasy-queen')!;

test('the secret surfer stays off the tour: its field is still the eight',()=>{
 assert.equal(SURFER_IDS.length,8);
 for(const s of SECRET_SURFERS){assert.equal(isSurferId(s.id),false);assert.equal(isRiderId(s.id),true);assert.equal(riderProfile(s.id),s);}
 assert.equal(riderProfile('cletus-rawlins').id,'cletus-rawlins');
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
 saveSelectedRider('spike-dooley',storage);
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
 assert.deepEqual(readStatPoints(storage,'cletus-rawlins').found,[]);
 assert.ok(JSON.parse(storage.getItem(STAT_POINTS_KEY)!)['fantasy-queen']);
});

test('every secret surfer has a code of their own, and none hides inside another',()=>{
 for(const s of SECRET_SURFERS)assert.equal(CHEAT_CODES.filter(c=>c.surfer===s.id).length,1,s.id);
 // (Entry fires on the last presses: a code ending another would fire first.)
 for(const a of CHEAT_CODES)for(const b of CHEAT_CODES)if(a!==b)assert.notDeepEqual(b.code.slice(-a.code.length),a.code,`${a.id} ends ${b.id}`);
 for(const c of CHEAT_CODES){const entry=createCheatEntry();assert.deepEqual(c.code.map(i=>entry.press(i)).filter(Boolean),[c]);}
});

test('every secret surfer has a place on Select Surfer, a portrait, a cut-out and a rigged model',()=>{
 const places=lockedPlaces(SURFERS.length,SECRET_SURFERS.length);
 assert.ok(places>=SECRET_SURFERS.length);assert.equal((SURFERS.length+places)%4,0,'whole rows of four');
 const pub=(url:string)=>new URL('../public'+url,import.meta.url);
 for(const s of SECRET_SURFERS)for(const url of [s.portrait,s.silhouette,s.nativeModel])assert.ok(url&&existsSync(pub(url)),`${s.id}: ${url}`);
});

test('the dev unlock opens the surfers still being made without saving them; without it only their codes do',()=>{
 const storage=memory();
 assert.ok(DEV_UNLOCKED_SURFERS.length);
 assert.deepEqual(unlockedSecretSurfers(storage,false),[],'a production build: all locked');
 assert.deepEqual(unlockedSecretSurfers(storage,true),[...DEV_UNLOCKED_SURFERS]);
 assert.equal(storage.getItem(UNLOCKS_KEY),null,'nothing saved');
 const id=DEV_UNLOCKED_SURFERS[0];
 saveSelectedRider(id,storage);
 assert.equal(readSelectedRider(storage,true),id);assert.equal(isSurferId(readSelectedRider(storage,false)),true,'locked again without it');
 unlockCheat(CHEAT_CODES.find(c=>c.surfer===id)!,storage);
 assert.equal(isUnlocked(id,storage,false),true,'its code unlocks it for good');
});
