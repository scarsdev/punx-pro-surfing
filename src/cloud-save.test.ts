import test from 'node:test';
import assert from 'node:assert/strict';
import {CLOUD_SAVE,createCloudSave,localEntries,mark,mergeSaves,packSave,parseSave,readMeta,savedKey} from './cloud-save';

function store(init:Record<string,string>={}){
 const m=new Map(Object.entries(init));
 return {get length(){return m.size;},key:(i:number)=>[...m.keys()][i]??null,getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,String(v));},removeItem:(k:string)=>{m.delete(k);},map:m};
}
/** The site's save service, as punx-site functions/api/save.js answers. */
function site(){
 let rev=0,data:string|null=null,posts=0;const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
 return {get rev(){return rev;},get data(){return data;},get posts(){return posts;},
  fetch:async(_:string,init?:RequestInit)=>{
   if(!init?.method)return json({rev,updated:0,data});
   posts++;const body=JSON.parse(String(init.body)) as {base:number;data:string};
   if(body.base!==rev)return json({error:'conflict',rev,data},409);
   rev++;data=body.data;return json({rev});
  }};
}

test('the career, unlocks and settings are saved; this machine\'s own and the developer\'s are not', () => {
 for(const key of ['breakwater-world-tour-ladder-v1:cletus-rawlins','punx-hueys-v1','punx-ownership-v1','punx-username','punx-shorts-colour','punx-huey-stage','breakwater-stat-points','breakwater.riderSpeed','wave-warriors-flow-difficulty'])assert.ok(savedKey(key),key);
 for(const key of ['breakwater.graphics','punx-paid-preview','punx-unlocks-override',CLOUD_SAVE.meta,'breakwater.devStats','breakwater-menu-loop-bag:sponsor','someone-elses-key'])assert.ok(!savedKey(key),key);
});

test('merging keeps the newer value key by key; a device that never synced takes the online copy', () => {
 const local={'punx-a':{v:'mine',t:5},'punx-b':{v:'old',t:1},'punx-c':{v:'only here',t:2}},remote={'punx-a':{v:'theirs',t:3},'punx-b':{v:'new',t:9},'punx-d':{v:null,t:4}};
 const m=mergeSaves(local,remote);
 assert.deepEqual(m.merged,{'punx-a':local['punx-a'],'punx-b':remote['punx-b'],'punx-c':local['punx-c'],'punx-d':remote['punx-d']});assert.deepEqual(m.apply,['punx-b']);assert.ok(m.send);
 const first=mergeSaves(local,remote,true);
 assert.equal(first.merged['punx-a'].v,'theirs','the online copy wins on a first sync');assert.equal(first.merged['punx-c'].v,'only here');
 assert.equal(mergeSaves(remote,remote).send,false,'nothing to send when they agree');
 assert.deepEqual(parseSave(packSave(m.merged)),m.merged);assert.deepEqual(parseSave('nonsense'),{});
});

test('a changed or deleted key is stamped now; an untouched one keeps its time', () => {
 const s=store({'punx-hueys-v1':'3','punx-username':'ted'}),meta={rev:1,keys:{'punx-hueys-v1':{t:10,h:mark('3')},'punx-username':{t:10,h:mark('bob')},'punx-shorts-colour':{t:10,h:mark('red')}}};
 assert.deepEqual(localEntries(s,meta,99),{'punx-hueys-v1':{v:'3',t:10},'punx-username':{v:'ted',t:99},'punx-shorts-colour':{v:null,t:99}});
});

test('two devices: a career made on one arrives on the other, and each one\'s later changes reach the other', async () => {
 const cloud=site();let now=1000;const clock=()=>now;
 const mac=store({'punx-hueys-v1':'{"held":2}','breakwater-stat-points':'7','breakwater.graphics':'4'}),a=createCloudSave(mac,cloud.fetch,clock);
 await a.sync();assert.equal(a.status,'synced');assert.equal(cloud.rev,1);assert.ok(!cloud.data!.includes('graphics'));
 assert.equal(a.changed(),false);await a.sync();assert.equal(cloud.posts,1,'nothing changed: nothing sent');

 // A fresh browser, with the defaults a first launch writes: the career comes down over them.
 now=2000;const win=store({'punx-hueys-v1':'{"held":3}','breakwater.graphics':'2'}),b=createCloudSave(win,cloud.fetch,clock);
 await b.sync();assert.equal(win.getItem('punx-hueys-v1'),'{"held":2}');assert.equal(win.getItem('breakwater-stat-points'),'7');assert.equal(win.getItem('breakwater.graphics'),'2','its own graphics kept');
 assert.equal(cloud.posts,1,'and nothing of the fresh browser\'s is sent');

 // Played on the second device, then back on the first.
 now=3000;win.setItem('breakwater-stat-points','9');win.removeItem('punx-hueys-v1');assert.ok(b.changed());await b.sync();
 now=4000;mac.setItem('punx-username','ted');await a.sync();
 assert.equal(mac.getItem('breakwater-stat-points'),'9');assert.equal(mac.getItem('punx-hueys-v1'),null,'a deleted key is deleted there too');
 now=5000;await b.sync();assert.equal(win.getItem('punx-username'),'ted');assert.equal(readMeta(win)!.rev,cloud.rev);
});

test('both devices saving at once: the second merges with the first and sends again', async () => {
 const cloud=site();let now=1;const mac=store({'punx-username':'a'}),win=store();
 const a=createCloudSave(mac,cloud.fetch,()=>now),b=createCloudSave(win,cloud.fetch,()=>now);
 await a.sync();await b.sync();
 now=10;mac.setItem('breakwater-stat-points','5');now=11;win.setItem('punx-shorts-colour','red');
 // b reads the site, then a saves before b does.
 let first=true;const racing=async(url:string,init?:RequestInit)=>{if(init?.method&&first){first=false;now=10;await a.sync();now=11;}return cloud.fetch(url,init);};
 const c=createCloudSave(win,racing,()=>now);await c.sync();
 assert.equal(c.status,'synced');const saved=parseSave(cloud.data);assert.equal(saved['breakwater-stat-points'].v,'5');assert.equal(saved['punx-shorts-colour'].v,'red');
 assert.equal(win.getItem('breakwater-stat-points'),'5');
});

test('no save service behind the game (the dev server, signed out, offline): nothing changes', async () => {
 const s=store({'punx-username':'ted'});
 const html=createCloudSave(s,async()=>new Response('<!doctype html>',{headers:{'content-type':'text/html'}}));await html.sync();assert.equal(html.status,'offline');
 const out=createCloudSave(s,async()=>new Response(JSON.stringify({error:'not_activated'}),{status:401,headers:{'content-type':'application/json'}}));await out.sync();assert.equal(out.status,'off');
 const down=createCloudSave(s,async()=>{throw new Error('offline');});await down.sync();assert.equal(down.status,'offline');
 assert.equal(s.getItem('punx-username'),'ted');assert.equal(readMeta(s),undefined);
});
