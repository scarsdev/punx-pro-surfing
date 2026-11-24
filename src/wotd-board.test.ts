import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD_SHOWN,boardName,memoryBoardKV,playerKey,wotdBoardResponse,type Board} from './wotd-board';
import {DAY_MS,wotdBreak} from './wotd-calendar';

const DAY=20767,NOW=DAY*DAY_MS+10*3600_000,URL_='https://stab-world-tour.pages.dev/api/wotd';
const post=(kv:ReturnType<typeof memoryBoardKV>,email:string,body:Record<string,unknown>,now=NOW)=>wotdBoardResponse({method:'POST',url:URL_,email,kv,body:{day:DAY,breakId:wotdBreak(DAY),surferId:'cletus-rawlins',board:'shortboard',attempts:1,...body},now});
const get=(kv:ReturnType<typeof memoryBoardKV>,email:string,query='',now=NOW)=>wotdBoardResponse({method:'GET',url:URL_+query,email,kv,now});

test('names come from the email, and no email is kept',async()=>{
 assert.equal(boardName('jo.bloggs+surf@gmail.com'),'JO BLOGGS SURF');
 assert.equal(boardName('definancier@gmail.com'),'DEFINANCIER');
 assert.equal(boardName('@x.com'),'SURFER');
 const kv=memoryBoardKV();await post(kv,'Me@Example.com',{score:6.1,points:4000});
 const key=(await kv.list({prefix:'wotd:'})).keys[0].name;
 assert.equal(key,`wotd:${DAY}:${await playerKey('me@example.com')}`,'the same surfer whatever the case');
 assert.doesNotMatch(JSON.stringify(await kv.get(key)),/example/i);
});

test('your best stays, your tries count up, and the board ranks everyone',async()=>{
 const kv=memoryBoardKV();
 await post(kv,'a@x.com',{score:5.5,points:3000,attempts:1});
 await post(kv,'b@x.com',{score:7.25,points:100,attempts:4});
 const worse=await post(kv,'a@x.com',{score:4,points:9000,attempts:3});
 const b=worse.body as Board;
 assert.equal(worse.status,200);assert.equal(b.total,2);assert.equal(b.breakId,wotdBreak(DAY));
 assert.deepEqual(b.entries.map(e=>[e.rank,e.name,e.score,e.attempts,e.you]),[[1,'B',7.25,4,false],[2,'A',5.5,3,true]]);
 const better=(await post(kv,'a@x.com',{score:8.106,points:50,attempts:5})).body as Board;
 assert.deepEqual(better.entries.map(e=>[e.rank,e.name,e.score]),[[1,'A',8.11],[2,'B',7.25]]);
 const read=(await get(kv,'b@x.com')).body as Board;
 assert.deepEqual(read.entries.map(e=>e.you),[false,true]);
});

test('points break a tie; a dead heat shares the rank',async()=>{
 const kv=memoryBoardKV();
 await post(kv,'a@x.com',{score:6,points:100});await post(kv,'b@x.com',{score:6,points:900});await post(kv,'c@x.com',{score:6,points:100},NOW+1000);
 const b=(await get(kv,'a@x.com')).body as Board;
 assert.deepEqual(b.entries.map(e=>[e.name,e.rank]),[['B',1],['A',2],['C',2]]);
});

test('only the day\'s break, today or yesterday, and a real score',async()=>{
 const kv=memoryBoardKV(),e='a@x.com';
 assert.equal((await post(kv,e,{score:5,points:1,breakId:wotdBreak(DAY+1)})).status,400);
 assert.deepEqual((await post(kv,e,{score:5,points:1,day:DAY+1,breakId:wotdBreak(DAY+1)})).body,{error:'bad-day'});
 assert.equal((await post(kv,e,{score:5,points:1,day:DAY-1,breakId:wotdBreak(DAY-1)})).status,200,'a session over midnight');
 assert.equal((await post(kv,e,{score:5,points:1,day:DAY-2,breakId:wotdBreak(DAY-2)})).status,400);
 for(const score of [0,-1,10.5,Number.NaN,'7'])assert.deepEqual((await post(kv,e,{score,points:1})).body,{error:'bad-score'});
 assert.deepEqual((await post(kv,e,{score:5,points:-5})).body,{error:'bad-points'});
 const odd=(await post(kv,e,{score:5,points:1,surferId:'<script>',board:'x'.repeat(40)})).body as Board;
 assert.equal(odd.entries[0].surferId,'');assert.equal(odd.entries[0].board,'');
});

test('signed out, not set up, or the wrong method',async()=>{
 const kv=memoryBoardKV();
 assert.equal((await get(kv,'')).status,401);
 assert.equal((await wotdBoardResponse({method:'GET',url:URL_,email:'a@x.com',kv:undefined})).status,503);
 assert.equal((await wotdBoardResponse({method:'DELETE',url:URL_,email:'a@x.com',kv})).status,405);
 assert.equal((await get(kv,'a@x.com','?day=abc')).status,400);
 assert.equal((await get(kv,'a@x.com',`?day=${DAY+1}`)).status,400,'no peeking at tomorrow');
 assert.equal(((await get(kv,'a@x.com',`?day=${DAY-1}`)).body as Board).total,0,'yesterday\'s board reads');
});

test('a big day shows the top and still shows you, and reads every page of keys',async()=>{
 const seed:Record<string,{value:string;metadata:unknown}>={};
 for(let i=0;i<1200;i++){const entry={name:`S${i}`,score:9-i/200,points:0,surferId:'',board:'',attempts:1,at:NOW};seed[`wotd:${DAY}:k${String(i).padStart(5,'0')}`]={value:JSON.stringify(entry),metadata:entry};}
 const kv=memoryBoardKV(seed);
 const b=(await post(kv,'last@x.com',{score:.01,points:0})).body as Board;
 assert.equal(b.total,1201);assert.equal(b.entries.length,BOARD_SHOWN+1);
 assert.deepEqual([b.entries.at(-1)?.you,b.entries.at(-1)?.rank],[true,1201]);
});
