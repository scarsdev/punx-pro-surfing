import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {JET_SKI_WAKE,createJetSkiWake,type JetSkiPose} from './jet-ski-wake';

/** A ski on flat water at the origin, heading +x. */
const pose=(speed:number,extra:Partial<JetSkiPose>={}):JetSkiPose=>({at:new T.Vector3(),forward:new T.Vector3(1,0,0),up:new T.Vector3(0,1,0),speed,...extra});
function parts(wake:ReturnType<typeof createJetSkiWake>){
 const [trail,spray]=wake.group.children as [T.Mesh,T.Points];
 const read=(o:T.Mesh|T.Points,name:string)=>Array.from((o.geometry.getAttribute(name) as T.BufferAttribute).array as Float32Array);
 const at=read(spray,'position'),strength=read(spray,'strength'),drops=strength.map((s,i)=>({s,x:at[i*3],y:at[i*3+1],z:at[i*3+2]})).filter(d=>d.s>0);
 const p=read(trail,'position'),fade=read(trail,'wake').filter((_,i)=>i%2===0);
 return {trail,spray,drops,points:Array.from({length:p.length/3},(_,i)=>({x:p[i*3],y:p[i*3+1],z:p[i*3+2],fade:fade[i]}))};
}

test('under way, its trail runs back from the stern and its spray fans out off both sides, above the water',()=>{
 const wake=createJetSkiWake(new T.Group());wake.update(12.3,pose(JET_SKI_WAKE.full));
 const {trail,spray,drops,points}=parts(wake),R=JET_SKI_WAKE.trail;
 assert.ok(trail.visible&&spray.visible);
 assert.ok(points.every(p=>p.x<=-R.behind+1e-6),'all behind the stern');
 const far=Math.min(...points.map(p=>p.x));
 assert.ok(Math.abs(-far-(R.behind+Math.min(R.longest,JET_SKI_WAKE.full*R.life)))<1e-3,`as long as it ran in the trail's life: ${-far}`);
 assert.ok(points.every(p=>Math.abs(p.y-.04)<1e-6),'laid on the water');
 assert.ok(drops.length>JET_SKI_WAKE.spray.count*.5,`most drops aloft: ${drops.length}`);
 assert.ok(drops.filter(d=>d.z>.3).length>20&&drops.filter(d=>d.z<-.3).length>20,'off both sides');
 assert.ok(drops.every(d=>d.y>=-.03),'none under the water');
 assert.ok(drops.every(d=>d.x<1.5),'thrown back from the bow, none ahead of it');
 assert.ok(drops.some(d=>d.y>.8),'some thrown well up');
});

test('the same moment draws the same wake (a replay or a scrub matches live)',()=>{
 const a=createJetSkiWake(new T.Group()),b=createJetSkiWake(new T.Group());
 b.update(3,pose(5));b.update(40.7,pose(11,{travelled:220}));a.update(40.7,pose(11,{travelled:220}));
 assert.deepEqual(parts(a).drops,parts(b).drops);assert.deepEqual(parts(a).points,parts(b).points);
 // And moments apart, the drops fly on: not one frozen sheet.
 a.update(40.75,pose(11,{travelled:220.55}));
 assert.notDeepEqual(parts(a).drops,parts(b).drops);
});

test('a ski idling throws nothing; a faster one a longer trail, up to its longest',()=>{
 const wake=createJetSkiWake(new T.Group());
 wake.update(1,pose(JET_SKI_WAKE.idle*.5));assert.equal(parts(wake).trail.visible,false);assert.equal(parts(wake).spray.visible,false);
 const length=(speed:number)=>{wake.update(1,pose(speed));return -Math.min(...parts(wake).points.map(p=>p.x));};
 assert.ok(length(4)<length(8)&&length(8)<length(11));
 assert.ok(Math.abs(length(40)-(JET_SKI_WAKE.trail.behind+JET_SKI_WAKE.trail.longest))<1e-3);
});

test('stopped, it throws no more spray and its trail fades out',()=>{
 const wake=createJetSkiWake(new T.Group()),S=JET_SKI_WAKE.spray;
 wake.update(7,pose(9));const going=parts(wake);
 wake.update(7.4,pose(9,{stopped:.4}));const stopping=parts(wake);
 assert.ok(stopping.drops.length<going.drops.length,'only drops already in the air');
 assert.ok(stopping.drops.length>0,'they fall on');
 assert.ok(stopping.points.reduce((n,p)=>n+p.fade,0)<going.points.reduce((n,p)=>n+p.fade,0),'the trail fainter');
 wake.update(7+JET_SKI_WAKE.trail.life,pose(9,{stopped:JET_SKI_WAKE.trail.life}));
 assert.equal(parts(wake).trail.visible,false);assert.equal(parts(wake).spray.visible,false);
 assert.ok(S.life[1]<JET_SKI_WAKE.trail.life,'the spray is down before the trail is gone');
});

test('on a sloping face it sprays off the face and lays its trail on it',()=>{
 // A face tilted up toward -z (up the face), the ski running along it (+x).
 const up=new T.Vector3(0,1,1).normalize(),across=new T.Vector3(0,1,-1).normalize();
 const face=(behind:number,side:number,out:T.Vector3)=>out.set(-behind,0,0).addScaledVector(across,side);
 const wake=createJetSkiWake(new T.Group());wake.update(5,pose(8,{up}),face);
 const {drops,points}=parts(wake);
 assert.ok(points.every(p=>Math.abs(new T.Vector3(p.x,p.y,p.z).dot(up)-.04)<1e-6),'on the face');
 assert.ok(drops.length>20&&drops.every(d=>new T.Vector3(d.x,d.y,d.z).dot(up)>=-.03),'above it');
});
