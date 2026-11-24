import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute,Matrix4,Quaternion,Vector3} from 'three';
import {ridingDefaults,sampleTravellingWave} from './wave';
import {faceContact} from './surf-contact';
import {RAIL_BITE,planingBoardContact} from './surf-planing-contact';
import {createRenderedFaceProjector} from './surf-rendered-contact';
import {THRUSTER_TEMPLATE} from './surf-fin';
import {readFileSync} from 'node:fs';
test('grounded trim and either rail stay wet on curved faces without submerging the nose',t=>{
 // Pin the pre-wave-pacing peel (21 Sep: 10.5->5 m/s, 18->24 km/h): at the new pace this x=24,t=12 sample sits under the curling lip, not on an open face.
 const s={...ridingDefaults,speed:10.5,waveSpeed:18};
 let maxGap=-Infinity,minGap=Infinity,minNose=Infinity,worst='';
 for(const u of [.10,.14,.18,.22,.25])for(const bank of [-.65,0,.65])for(const heading of [-.5,0,.7])for(const pitch of [-.18,0,.18]){
 const c=faceContact(24,u,12,s),forward=c.along.clone().multiplyScalar(Math.cos(heading)).addScaledVector(c.across,Math.sin(heading)).normalize(),up=c.normal.clone().applyAxisAngle(forward,-bank),side=new Vector3().crossVectors(forward,up);
 const q=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward,up,side)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),pitch));
 const before=q.toArray(),result=planingBoardContact(c,q,12,s,Math.abs(bank)/.65);
 assert.deepEqual(q.toArray(),before);assert.deepEqual(planingBoardContact(c,q,12,s,Math.abs(bank)/.65),result,'No accumulated sinking while paused');
 if(result.railGap>maxGap){maxGap=result.railGap;worst=JSON.stringify({u,bank,heading,pitch});}minGap=Math.min(minGap,result.railGap);minNose=Math.min(minNose,result.noseGap);
 }
 t.diagnostic(JSON.stringify({maxGap,minGap,minNose,worst}));assert(maxGap<.025,'Working rail cannot hover above the water');assert(minGap>-.16,'Rail bite buries the inside rail, never the whole board');assert(minNose>.001);
});
test('a loaded carve bites: fins and the tail of the inside rail go under, trim is unchanged',t=>{
 const s={...ridingDefaults,speed:10.5,waveSpeed:18},c=faceContact(24,.14,12,s);
 const at=(bank:number)=>{const up=c.normal.clone().applyAxisAngle(c.along,-bank),side=new Vector3().crossVectors(c.along,up);return planingBoardContact(c,new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(c.along,up,side)),12,s,Math.abs(bank)/.65);};
 const flat=at(0),carve=at(.75),back=at(-.75);
 t.diagnostic(JSON.stringify({flat:[flat.railGap,flat.keelGap,flat.bite],carve:[carve.railGap,carve.keelGap,carve.bite],back:[back.railGap,back.keelGap]}));
 assert.equal(flat.bite,0,'trim keeps the old planing depth');assert(flat.railGap>-.04);
 for(const r of [carve,back]){
  assert(r.bite>.95);assert(r.keelGap<RAIL_BITE.keelGap+.01,'the base under the fins reaches the waterline');
  assert(r.keelGap-THRUSTER_TEMPLATE.height*Math.cos(.75)<-.05,'centre fin tip well under water');
  assert(r.railGap<-.08&&r.railGap>-.16,'inside rail buried, not the deck');assert(r.noseGap>.001);
 }
});
test('on the lip line the board never runs off: drawn water facing away from the face is never stepped toward',()=>{
 // (Snapper, Nov 2026: at u ~.28 the drawn sheet's nearest water was the curl over the board, facing away from the face;
 // each step along the face normal overshot more than the last, and the board went kilometres off for a frame.)
 const nx=40,nu=280,time=6,x0=-20,s=ridingDefaults,g=new BufferGeometry(),p=new Float32Array((nx+1)*(nu+1)*3),indices:number[]=[];
 for(let i=0;i<=nx;i++)for(let j=0;j<=nu;j++)p.set(sampleTravellingWave(x0+i*.5,j/nu,time,s),(i*(nu+1)+j)*3);
 for(let i=0;i<nx;i++)for(let j=0;j<nu;j++){const a=i*(nu+1)+j,b=a+nu+1;indices.push(a,b,a+1,b,b+1,a+1);}
 g.setAttribute('position',new Float32BufferAttribute(p,3));g.setIndex(indices);const drawn=createRenderedFaceProjector(g,nx,nu);
 let most=0;
 for(const x of [-15,-10,-5])for(const u of [.26,.275,.28,.283,2/7])for(const bank of [-1,-.3,0,.3,1])for(const heading of [-1.2,0,1.2]){
  const c=faceContact(x,u,time,s),forward=c.along.clone().multiplyScalar(Math.cos(heading)).addScaledVector(c.across,Math.sin(heading)).normalize();
  const up=c.normal.clone().applyAxisAngle(forward,bank),side=new Vector3().crossVectors(forward,up).normalize();
  const r=planingBoardContact(c,new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward,up,side)),time,s,Math.abs(bank)/.65,drawn);
  assert.ok(Number.isFinite(r.lift)&&Number.isFinite(r.railGap)&&Number.isFinite(r.noseGap),JSON.stringify({x,u,bank,heading}));most=Math.max(most,Math.abs(r.lift));
 }
 g.dispose();assert.ok(most<2,`the board lifted ${most} m off the face`);
});
test('the game applies support to the rigid assembly and skips it for free flight',()=>{
 const source=readFileSync(new URL('./surfer-lab.ts',import.meta.url),'utf8');assert(source.includes('if(!air||!isAirborne(air)){'));assert(source.includes('position.fromArray(air.position)'));assert(source.includes('boardGroup.position.copy(position)'));assert(!source.includes('backsideRailLoad('));
});
