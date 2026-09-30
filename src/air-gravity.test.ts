import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AIR_G,AIR_HANG_SPEED,PLAIN_AIR,airApexHeight,airGravity,airProfile,airTimeToDrop,profiledLaunchSpeed,stepAirVertical,type AirProfile} from './air-gravity';

const fly=(v0:number,p:AirProfile,scale=1,dt=1/240)=>{let y=0,v=profiledLaunchSpeed(v0,p,scale),t=0,apex=0,apexT=0;const samples:[number,number,number][]=[];
 while(t<12){[y,v]=stepAirVertical(y,v,dt,p,scale);t+=dt;samples.push([t,y,v]);if(y>apex){apex=y;apexT=t;}if(y<0&&v<0)break;}
 return {apex,apexT,time:t,samples};};

for(const v0 of [4,8.2,9.4,10.6,16,24])test(`a ${v0} m/s air keeps the plain arc's apex and airtime`,()=>{
 const p=airProfile(v0),f=fly(v0,p);
 assert(Math.abs(f.apex/(v0*v0/(2*AIR_G))-1)<.01,`apex ${f.apex}`);
 assert(Math.abs(f.time/(2*v0/AIR_G)-1)<.01,`airtime ${f.time} vs ${2*v0/AIR_G}`);
 if(v0>=8)assert(p.strong>AIR_G&&p.hang<AIR_G,"lip airs get the rocket/hang/fall shape");
});
test('an ordinary air: rocket out, hang at the top, and an accelerating fall',()=>{
 const v0=9.4,p=airProfile(v0),f=fly(v0,p),apex=v0*v0/(2*AIR_G);
 assert(p.strong>1.5*AIR_G,String(p.strong/AIR_G));
 assert(profiledLaunchSpeed(v0,p)>v0*1.2,'leaves the lip faster');
 const up80=f.samples.find(([,y])=>y>=.8*f.apex)![0],oldUp80=(v0-Math.sqrt(v0*v0-2*AIR_G*.8*apex))/AIR_G;
 assert(up80<oldUp80*.86,`${up80} vs ${oldUp80}`);
 const nearApex=f.samples.filter(([,y])=>y>f.apex-.25).length/240,oldNear=2*Math.sqrt(2*.25/AIR_G);
 assert(nearApex>oldNear*1.3,`${nearApex} vs ${oldNear}: hangs at the top`);
 const falling=f.samples.filter(([t,,v])=>t>f.apexT&&v<-AIR_HANG_SPEED).map(([,,v])=>-v);
 for(let i=1;i<falling.length;i++)assert(falling[i]>falling[i-1]);
 assert(falling.at(-1)!>v0*1.2,'lands faster than it would have');
});
test('tiny hops stay plain; super-air stretch lengthens airtime by its scale',()=>{
 assert.deepEqual(airProfile(1.5),PLAIN_AIR);
 const p=airProfile(9.4);assert(airGravity(0,p)<airGravity(5,p)&&airGravity(-5,p)===airGravity(5,p));
 assert(Math.abs(fly(9.4,p,1.3).time/fly(9.4,p).time-1.3)<.02);
});
test('time-to-drop and apex height agree with the stepped flight',()=>{
 const p=airProfile(9.4);
 for(const [v,h] of [[9,0],[3,1.5],[0,2],[-4,.5],[1,0]] as [number,number][]){
  let y=0,vy=v,t=0;while(y>-h-1e-9||t===0){[y,vy]=stepAirVertical(y,vy,1/2400,p);t+=1/2400;if(t>6)break;}
  assert(Math.abs(airTimeToDrop(v,h,p)-t)<.01,`${v},${h}`);
 }
 for(const v0 of [.8,3,9.4,14])for(const scale of [1,1.3]){const q=airProfile(v0);assert(Math.abs(airApexHeight(profiledLaunchSpeed(v0,q,scale),q,scale)-v0*v0/(2*AIR_G/scale))<1e-9);}
});
