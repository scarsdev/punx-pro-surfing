import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {AIR_TRICKS,type AirTrickId} from './surf-air-tricks';
import {TRICK_BLUR,TRICK_BLUR_FLIPS,TRICK_BLUR_STORAGE,advanceTrickBlur,readTrickBlur,saveTrickBlur,trickBlurCut,trickBlurTarget,trickBlurTile} from './trick-motion-blur';

test('flips blur most while turning over; other airs and lip moves a touch; none riding',()=>{
 // The player's split (Oct 2026): the flips need the help, the rest only a touch.
 const air={airborne:true,lipMove:false};
 for(const id of ['backflip','rodeo','mctwist','miller-flip','kickflip-indy','varial-sexchange'] as AirTrickId[]){
  assert.equal(trickBlurTarget({...air,trick:{id,phase:'executing'}}),TRICK_BLUR.flips,id);
  assert.equal(trickBlurTarget({...air,trick:{id,phase:'recovering'}}),TRICK_BLUR.flips,id);
  assert.equal(trickBlurTarget({...air,trick:{id,phase:'caught'}}),TRICK_BLUR.others,`${id} caught: back to a touch`);
 }
 for(const id of ['alley-oop','sean-penn','madonna','varial','shoveit','christ','superman','judo'] as AirTrickId[])
  assert.equal(trickBlurTarget({...air,trick:{id,phase:'executing'}}),TRICK_BLUR.others,id);
 assert.equal(trickBlurTarget({...air,trick:{id:null,phase:'idle'}}),TRICK_BLUR.others,'a straight air');
 assert.equal(trickBlurTarget({airborne:false,lipMove:true}),TRICK_BLUR.others,'a lip move');
 assert.equal(trickBlurTarget({airborne:false,lipMove:false,trick:{id:'backflip',phase:'executing'}}),0,'riding: none');
 for(const id of TRICK_BLUR_FLIPS)assert.ok(id in AIR_TRICKS);
});

test('strengths are shares of the original blur: flips 35% lighter, the rest a quarter of it',()=>{
 // The player, Oct 2026: the quarter is of the original strength, not of the flips'.
 assert.equal(TRICK_BLUR.shutter,1,'the original: the whole frame\'s motion');
 assert.equal(TRICK_BLUR.flips,.65);assert.equal(TRICK_BLUR.others,.25);
});

test('the fade is time based: quick in at the start of a trick, gentler out, frozen while paused',()=>{
 let a=0,b=0;for(let i=0;i<6;i++)a=advanceTrickBlur(a,1,1/120);for(let i=0;i<3;i++)b=advanceTrickBlur(b,1,1/60);
 assert.ok(Math.abs(a-b)<1e-12,'the same at any frame rate');
 let x=0;for(let i=0;i<Math.ceil(TRICK_BLUR.fadeIn*60);i++)x=advanceTrickBlur(x,1,1/60);
 assert.equal(x,1,'full within the fade-in');
 const out=advanceTrickBlur(1,0,TRICK_BLUR.fadeOut/2);
 assert.ok(out>.4&&out<.6,'half way out after half the fade-out');
 assert.equal(advanceTrickBlur(.4,1,0),.4);
 for(let i=0;i<Math.ceil(TRICK_BLUR.fadeOut*60)+1;i++)x=advanceTrickBlur(x,0,1/60);
 assert.equal(x,0);
});

test('the longest blur scales with the screen, within bounds',()=>{
 assert.equal(trickBlurTile(1080),36);
 assert.ok(trickBlurTile(2160)>trickBlurTile(1080));
 assert.equal(trickBlurTile(100),8);assert.equal(trickBlurTile(8000),64,'the tile passes read at most 64 pixels');
});

test('on unless switched off; the query string overrides for one visit',()=>{
 const store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);}};
 const none=new URLSearchParams();
 assert.equal(readTrickBlur(storage,none),true);
 saveTrickBlur(storage,false);assert.equal(store.get(TRICK_BLUR_STORAGE),'off');
 assert.equal(readTrickBlur(storage,none),false);
 assert.equal(readTrickBlur(storage,new URLSearchParams('trickBlur=1')),true);
 saveTrickBlur(storage,true);assert.equal(readTrickBlur(storage,new URLSearchParams('trickBlur=0')),false);
 assert.equal(readTrickBlur({getItem:()=>{throw new Error('blocked');},setItem:()=>{}},none),true,'blocked storage');
 assert.equal(readTrickBlur(undefined,none),true);
});

test('a camera cut is a new view, not motion to blur',()=>{
 const a=new Vector3(0,2,10),forward=new Vector3(0,0,-1);
 assert.equal(trickBlurCut(a,new Vector3(.3,2,10),forward,forward),false,'following the rider');
 assert.equal(trickBlurCut(a,new Vector3(0,2,40),forward,forward),true,'jumped');
 assert.equal(trickBlurCut(a,a,forward,new Vector3(1,0,0)),true,'swung round in one frame');
});
