import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {WIPEOUT_UPSET,createWipeoutUpset,wipeoutBoardSink,wipeoutSettle,wipeoutUpset} from './wipeout-upset';

test('a breath first, then the chin drops and he shakes his head, dying away, breathing hard throughout',()=>{
 const U=WIPEOUT_UPSET;
 assert.deepEqual(wipeoutUpset(-1),{shake:0,droop:0,breath:0});
 assert.equal(wipeoutUpset(U.delay*.9).shake,0);assert.equal(wipeoutUpset(U.delay*.9).droop,0);
 let flips=0,last=0,widest=0;
 for(let t=U.delay;t<U.delay+U.shakeFor;t+=1/120){const {shake}=wipeoutUpset(t);if(shake*last<0)flips++;if(shake)last=shake;widest=Math.max(widest,Math.abs(shake));}
 assert.ok(flips>=4&&flips<=8,`side to side a few times (${flips} swings)`);
 assert.ok(widest>U.shake*.5&&widest<=U.shake,'a real shake, never past its widest');
 assert.equal(wipeoutUpset(U.delay+U.shakeFor+.01).shake,0,'done shaking');
 assert.ok(Math.abs(wipeoutUpset(U.delay+U.droopIn+.1).droop-U.droop)<1e-9,'chin down');
 assert.ok(wipeoutUpset(U.delay+U.shakeFor+1).droop<U.droop*(1-U.lift*.9),'lifts it a little after');
 const breaths=[0,.5,.9,1.4].map(t=>wipeoutUpset(t).breath);assert.ok(Math.max(...breaths)>U.breath*.6,'his back heaving');
});

/** Neck and head on a chest, shoulders either side, lying face down along +x with the head up a little. */
function rig(mirror=false){
 const model=new T.Group(),bone=(name:string,parent:T.Object3D,x:number,y:number,z:number)=>{const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);return b;};
 if(mirror)model.scale.z=-1;
 const chest=bone('spine_03',model,0,.3,0),neck=bone('neck_01',chest,.25,.05,0),head=bone('Head',neck,.12,.06,0);
 // (The face looks out along +x: Head's +z turned to it.)
 head.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2);
 bone('upperarm_l',chest,.15,0,.2);bone('upperarm_r',chest,.15,0,-.2);
 model.updateMatrixWorld(true);return {model,head};
}
for(const mirror of [false,true])test(`on the rig${mirror?' (mirrored)':''}: the chin goes down, the head turns side to side, nothing before`,()=>{
 const {model,head}=rig(mirror),upset=createWipeoutUpset(model),face=()=>{model.updateMatrixWorld(true);return new T.Vector3(0,0,1).transformDirection(head.matrixWorld);};
 const rest=face(),saved=new Map<T.Object3D,T.Quaternion>();model.traverse(o=>saved.set(o,o.quaternion.clone()));
 const reset=()=>saved.forEach((q,o)=>o.quaternion.copy(q));
 upset.apply(0);assert.ok(face().angleTo(rest)<.02,'a breath first: barely moved');reset();
 // (Chin down: at the bottom of the shake's swing it's the droop alone.)
 const U=WIPEOUT_UPSET,still=U.delay+1/U.rate;upset.apply(still);const down=face();reset();
 assert.ok(down.y<rest.y-.15,`chin down (${rest.y.toFixed(2)} → ${down.y.toFixed(2)})`);
 const swing=U.delay+1.25/U.rate;upset.apply(swing);const one=face();reset();upset.apply(swing+.5/U.rate);const other=face();reset();
 assert.ok(Math.sign(one.z-down.z)!==Math.sign(other.z-down.z)&&Math.abs(one.z-other.z)>.2,'turning one way, then the other');
});

test('frame after frame on a held clip it never piles up, and gives the clip its pose back',()=>{
 const {model,head}=rig(),upset=createWipeoutUpset(model),chest=model.getObjectByName('spine_03')!,rest=chest.quaternion.clone(),restHead=head.quaternion.clone();
 const at=.9;upset.apply(at);const once=head.quaternion.clone(),chestOnce=chest.quaternion.clone();
 for(let t=0;t<2;t+=1/60)upset.apply(t);upset.apply(at);
 assert.ok(head.quaternion.angleTo(once)<1e-6&&chest.quaternion.angleTo(chestOnce)<1e-6,'the same pose for the same moment');
 upset.release();assert.ok(head.quaternion.angleTo(restHead)<1e-9&&chest.quaternion.angleTo(rest)<1e-9,'back to the clip');
});

test('his weight comes down onto the deck like a fall, slow then faster; the board takes him, bobs and settles',()=>{
 const U=WIPEOUT_UPSET;assert.equal(wipeoutSettle(0),0);assert.equal(wipeoutSettle(U.settle),1);assert.equal(wipeoutSettle(5),1);
 const early=wipeoutSettle(U.settle*.5)-wipeoutSettle(0),late=wipeoutSettle(U.settle)-wipeoutSettle(U.settle*.5);
 assert.ok(late>early*2,'gathering speed as he falls');
 assert.ok(Math.abs(wipeoutBoardSink(U.settle*.5)-wipeoutSettle(U.settle*.5))<1e-9,'the board follows him down');
 let deepest=0;for(let t=U.settle;t<U.settle+1;t+=1/120)deepest=Math.max(deepest,wipeoutBoardSink(t));
 assert.ok(deepest>1.1&&deepest<1+U.bob,'pushed a little deeper as he lands');
 assert.ok(Math.abs(wipeoutBoardSink(U.settle+1.5)-1)<.01,'then riding steady with him on it');
 assert.ok(U.delay>=U.settle,'down on the deck before he shakes his head');
});

test('a pose something else has written since (the lying pose) is taken as it is, not undone',()=>{
 const {model,head}=rig(),upset=createWipeoutUpset(model),at=.9;
 upset.apply(at);const shaken=head.quaternion.clone();
 // (The lying pose turns his head up after this frame's overlay...)
 const lifted=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),.3);head.quaternion.copy(lifted);
 upset.apply(at);
 assert.ok(head.quaternion.angleTo(shaken)>.1,'not put back to before the lying pose');
 upset.release();assert.ok(head.quaternion.angleTo(lifted)<1e-6,'the lying pose given back');
});
