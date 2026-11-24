import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createAudioProjectStore,defaultListLimit,projectMediaMiddleware} from './audio-project-store';
import {createServer} from 'node:http';
import {once} from 'node:events';
const clip='/audio/actions/air-landing.mp3';
async function fixture(fn:(store:ReturnType<typeof createAudioProjectStore>,root:string)=>Promise<void>){const root=await mkdtemp(path.join(tmpdir(),'bw-audio-test-'));try{await fn(createAudioProjectStore(root),root);}finally{await rm(root,{recursive:true,force:true});}}
async function* data(value='sample audio'){yield Buffer.from(value);}
test('files and assignments survive a fresh store; snapshot saves preserve prior state',()=>fixture(async(s,root)=>{await s.upload('upload:test','test.mp3','audio/mpeg',data());await s.save({baseAssignments:{},assignments:{'ui:pause':{clip:'upload:test',volume:.6}}});const reopened=createAudioProjectStore(root),state=await reopened.read();assert.equal(state.assignments['ui:pause'].volume,.6);assert.equal(await readFile(path.join(root,'public',state.assets['upload:test'].url),'utf8'),'sample audio');assert.equal((await readdir(path.join(root,'.audio-project/backups'))).length,2);}));
test('concurrent servers merge unrelated changes and reject stale conflicting edits',()=>fixture(async(s,root)=>{const other=createAudioProjectStore(root);await Promise.all([s.save({baseAssignments:{},assignments:{'ui:a':{clip,volume:1}}}),other.save({baseAssignments:{},assignments:{'ui:b':{clip,volume:.5}}})]);assert.equal(Object.keys((await s.read()).assignments).length,2);await assert.rejects(s.save({baseAssignments:{},assignments:{'ui:a':{clip:null,volume:1}}}),/changed in another tab/);assert.equal((await s.read()).assignments['ui:a'].clip,clip);}));
test('recovery never overwrites authored choices and snapshots missing references',()=>fixture(async(s,root)=>{await s.save({baseAssignments:{},assignments:{'ui:a':{clip,volume:1}}});await s.recover({origin:'http://127.0.0.1:5174',assignments:{'ui:a':{clip:null,volume:1},'ui:b':{clip,volume:.3},'ui:c':{clip:'upload:missing',volume:1}}});const state=await s.read();assert.equal(state.assignments['ui:a'].clip,clip);assert.equal(state.assignments['ui:b'].volume,.3);assert.equal(state.assignments['ui:c'],undefined);const files=await readdir(path.join(root,'.audio-project/backups'));assert.match(await readFile(path.join(root,'.audio-project/backups',files.find(f=>f.startsWith('recovered-'))!),'utf8'),/upload:missing/);}));
test('failed/incomplete uploads leave no manifest or temporary file',()=>fixture(async(s,root)=>{async function* broken(){yield Buffer.from('part');throw Error('connection lost');}await assert.rejects(s.upload('upload:broken','clip.mp3','audio/mpeg',broken()),/connection lost/);assert.deepEqual((await s.read()).assets,{});assert.deepEqual(await readdir(path.join(root,'public/audio/user-library')),[]);}));
test('invalid assignment and traversal uploads cannot alter saved game',()=>fixture(async(s)=>{await assert.rejects(s.upload('../../outside','x.mp3','audio/mpeg',data()),/Invalid/);await assert.rejects(s.save({baseAssignments:{},assignments:{'ui:a':{clip:'upload:missing',volume:1}}}),/Missing clip/);assert.equal((await s.read()).revision,0);}));
test('movies persist by channel and stale replacement preserves the current movie',()=>fixture(async(s)=>{await s.upload('upload:movie','movie.mp4','video/mp4',data('video'));const state=await s.video({channel:1,assetId:'upload:movie',previousRevision:null});assert.equal(state.videos[1].assetId,'upload:movie');await assert.rejects(s.video({channel:1,assetId:'upload:movie',previousRevision:null}),/changed/);assert.deepEqual((await s.read()).videos,state.videos);}));
test('reset-to-default removes only the changed assignment',()=>fixture(async(s)=>{const initial={'ui:a':{clip,volume:1}};await s.save({baseAssignments:{},assignments:initial});await s.save({baseAssignments:initial,assignments:{...initial,'ui:b':{clip,volume:.8}}});await s.save({baseAssignments:initial,assignments:{}});assert.deepEqual(Object.keys((await s.read()).assignments),['ui:b']);}));
test('corrupt manifest blocks saving instead of resetting user work',()=>fixture(async(s,root)=>{await s.save({baseAssignments:{},assignments:{'ui:a':{clip,volume:1}}});const file=path.join(root,'public/audio/user-library/manifest.json');await writeFile(file,'broken');await assert.rejects(s.save({baseAssignments:{},assignments:{}}));assert.equal(await readFile(file,'utf8'),'broken');}));

test('fresh uploads are served immediately with correct MIME and video range support',()=>fixture(async(s,root)=>{
 const server=createServer(projectMediaMiddleware(root));server.listen(0,'127.0.0.1');await once(server,'listening');
 const base=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
 try{
  const state=await s.upload('upload:fresh','fresh.mp3','audio/mpeg',data('0123456789'));
  const url=base+'/'+path.basename(state.assets['upload:fresh'].url),response=await fetch(url);
  assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'audio/mpeg');assert.equal(await response.text(),'0123456789');
  const range=await fetch(url,{headers:{Range:'bytes=2-5'}});assert.equal(range.status,206);assert.equal(range.headers.get('content-range'),'bytes 2-5/10');assert.equal(await range.text(),'2345');
  const suffix=await fetch(url,{headers:{Range:'bytes=-3'}});assert.equal(await suffix.text(),'789');
  assert.equal((await fetch(url,{headers:{Range:'bytes=100-'}})).status,416);
  assert.equal((await fetch(base+'/missing.mp3')).status,404);
  const manifest=await fetch(base+'/manifest.json');assert.equal(manifest.headers.get('cache-control'),'no-store');assert.equal((await manifest.json()).assets['upload:fresh'].name,'fresh.mp3');
 }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
}));

test('legacy recovery cannot resurrect an assignment deliberately reset to default',()=>fixture(async(s)=>{
 const assignment={'ui:a':{clip,volume:.5}};
 await s.save({baseAssignments:{},assignments:assignment});await s.save({baseAssignments:assignment,assignments:{}});
 await s.recover({origin:'http://localhost:5173',assignments:assignment});assert.deepEqual((await s.read()).assignments,{});
}));

test('score precursor variants persist across reopening without allowing playlists on number slots',()=>fixture(async(s,root)=>{
 await s.upload('upload:precursor-a','intro-a.mp3','audio/mpeg',data());await s.upload('upload:precursor-b','intro-b.mp3','audio/mpeg',data());
 const assignments={'score-voice:precursor':{clip:'upload:precursor-a',clips:['upload:precursor-a','upload:precursor-b'],shuffle:true,volume:.8},'score-voice:6':{clip,volume:1}};
 await s.save({baseAssignments:{},assignments});assert.deepEqual((await createAudioProjectStore(root).read()).assignments,assignments);
 await assert.rejects(s.save({baseAssignments:assignments,assignments:{...assignments,'score-voice:6':{clip,clips:[clip],shuffle:true,volume:1}}}),/Invalid playlist/);
 assert.deepEqual((await s.read()).assignments,assignments);
}));

test('a call\'s variations save when the game lists the event (the hold gauge\'s dead centre), within its limit',()=>fixture(async(s,root)=>{
 await s.upload('upload:perfect','perfect.mp3','audio/mpeg',data());
 const event='sfx:hold-perfect-centre',limit=(id:string)=>id===event?4:defaultListLimit(id);
 const assignments={[event]:{clip:'upload:perfect',volume:1,clips:['upload:perfect'],shuffle:true}}; // (in the order the editor and store write)
 await assert.rejects(s.save({baseAssignments:{},assignments}),/Invalid playlist/,'unknown to the store alone');
 await s.save({baseAssignments:{},assignments},limit);assert.deepEqual((await createAudioProjectStore(root).read()).assignments,assignments);
 await assert.rejects(s.save({baseAssignments:assignments,assignments:{[event]:{clip,clips:[clip,'upload:perfect',clip+'?2',clip+'?3',clip+'?4'],shuffle:true,volume:1}}},limit),/Invalid playlist/);
 // Screen playlists still save without the game's list.
 await s.save({baseAssignments:assignments,assignments:{...assignments,'screen:pause':{clip,clips:[clip],shuffle:false,volume:1}}},limit);
}));

test('SFX offsets persist across reopening and reject invalid timing without damaging assignments',()=>fixture(async(s,root)=>{
 const assignments={'sfx:orb-filling':{clip,volume:.8,offsetSeconds:-1},'ui:pause':{clip,volume:.4,offsetSeconds:.6}};
 await s.save({baseAssignments:{},assignments});assert.deepEqual((await createAudioProjectStore(root).read()).assignments,assignments);
 for(const offsetSeconds of [-3.1,3.1,NaN,'1'])await assert.rejects(s.save({baseAssignments:assignments,assignments:{...assignments,'ui:pause':{clip,volume:.4,offsetSeconds}}}),/offset/);
 assert.deepEqual((await s.read()).assignments,assignments);
}));

test('music mix persists across reloads and assignment-only saves preserve it',()=>fixture(async(s,root)=>{
 const baseline={boost:0,airLevel:.1},mix={boost:50,airLevel:.55};
 await s.save({assignments:{'ui:a':{clip,volume:.42}},baseAssignments:{},musicMix:mix,baseMusicMix:baseline});
 const reopened=createAudioProjectStore(root);assert.deepEqual((await reopened.read()).musicMix,mix);
 await reopened.save({assignments:{'ui:b':{clip,volume:.3}},baseAssignments:{}});
 const state=await reopened.read();assert.deepEqual(state.musicMix,mix);assert.equal(state.assignments['ui:a'].volume,.42);
}));
test('music mix merges independent fields, rejects stale conflicts and validates without partial saves',()=>fixture(async(s)=>{
 const base={boost:0,airLevel:.1};
 await s.save({assignments:{},baseAssignments:{},musicMix:{...base,boost:50},baseMusicMix:base});
 await s.save({assignments:{},baseAssignments:{},musicMix:{...base,airLevel:.5},baseMusicMix:base});
 assert.deepEqual((await s.read()).musicMix,{boost:50,airLevel:.5});
 await assert.rejects(s.save({assignments:{'ui:a':{clip,volume:1}},baseAssignments:{},musicMix:{...base,airLevel:.8},baseMusicMix:base}),/changed in another tab/);
 for(const airLevel of [-1,1.01,NaN,'50'])await assert.rejects(s.save({assignments:{},baseAssignments:{},musicMix:{boost:50,airLevel},baseMusicMix:base}),/Invalid music mix/);
 const state=await s.read();assert.deepEqual(state.musicMix,{boost:50,airLevel:.5});assert.equal(state.assignments['ui:a'],undefined);
}));

test('scaled boosts save every option, migrate legacy on/off and reject unsupported steps',()=>fixture(async(s,root)=>{
 let base={boost:0,airLevel:.1};
 for(const boost of [10,20,30,50,0]){
  const musicMix={...base,boost};await s.save({assignments:{},baseAssignments:{},musicMix,baseMusicMix:base});
  assert.deepEqual((await createAudioProjectStore(root).read()).musicMix,musicMix);base=musicMix;
 }
 await s.save({assignments:{},baseAssignments:{},musicMix:{boost:true,airLevel:.1},baseMusicMix:{boost:false,airLevel:.1}});
 assert.equal((await s.read()).musicMix?.boost,50);
 for(const boost of [-10,5,40,100,'20',null])await assert.rejects(s.save({assignments:{},baseAssignments:{},musicMix:{boost,airLevel:.1},baseMusicMix:base}),/Invalid music mix/);
 assert.equal((await s.read()).musicMix?.boost,50);
}));
test('a sound saved under a renamed id can be replaced or cleared under its new id',()=>fixture(async(s)=>{
 const renamed=(id:string)=>id==='ui:surfer-old-name'?'ui:surfer-new-name':undefined,old={clip,volume:1};
 await s.save({baseAssignments:{},assignments:{'ui:surfer-old-name':old,'ui:a':{clip,volume:1}}});
 // (The editor reads the old id as the new one, so that is its baseline.)
 const base={'ui:surfer-new-name':old,'ui:a':{clip,volume:1}};
 await assert.rejects(s.save({baseAssignments:base,assignments:{...base,'ui:surfer-new-name':{clip,volume:.5}}}),/changed in another tab/,'without the rename it is a conflict');
 await s.save({baseAssignments:base,assignments:{...base,'ui:surfer-new-name':{clip,volume:.5}}},defaultListLimit,renamed);
 assert.equal((await s.read()).assignments['ui:surfer-new-name'].volume,.5);
 const next={...base,'ui:surfer-new-name':{clip,volume:.5}};
 await s.save({baseAssignments:next,assignments:{'ui:a':{clip,volume:1}}},defaultListLimit,renamed);
 assert.deepEqual(Object.keys((await s.read()).assignments),['ui:a'],'cleared: the old one does not come back');
}));
