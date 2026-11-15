import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';

// The splash's textures are drawn on a canvas: enough of one for node.
(globalThis as {document?:unknown}).document??={createElement:()=>({width:0,height:0,getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillStyle:''})})};
const {createWhaleSplash,whaleSplashSeconds,WHALE_SPLASH}=await import('./whale-splash');

/** One splash `age` s old at the origin: its white water's points (x, y, z, alpha) and the foam/ripple patches showing. */
function frame(kind:'land'|'launch',age:number,seed=7){
 const parent=new T.Group(),splash=createWhaleSplash(parent);splash.begin();splash.add(kind,0,0,0,0,age,seed);splash.end();
 const g=splash.points.geometry,p=g.attributes.position.array,a=g.attributes.pAlpha.array,n=g.drawRange.count,points:number[][]=[];
 for(let i=0;i<n;i++)if(a[i]>0)points.push([p[i*3],p[i*3+1],p[i*3+2],a[i]]);
 const patches=parent.children.filter(c=>(c as T.Mesh).isMesh&&c.visible).map(c=>((c as T.Mesh).material as T.ShaderMaterial).uniforms.opacity.value as number);
 return {points,patches,shown:splash.points.visible};
}
const top=(f:ReturnType<typeof frame>)=>Math.max(0,...f.points.map(p=>p[1]));

test('the same splash at the same age is drawn the same (a replay or a scrub shows it as it was)',()=>{
 assert.deepEqual(frame('land',1.3).points,frame('land',1.3).points);
 assert.notDeepEqual(frame('land',1.3,1).points,frame('land',1.3,2).points,'each splash its own');
});

test('crashing down it throws white water high in a column and a crown, mist hangs, foam is left; then it is gone',()=>{
 const rising=frame('land',.9),late=frame('land',4);
 assert.ok(rising.points.length>120,`a burst of white water (${rising.points.length})`);
 assert.ok(top(rising)>10,`thrown high (${top(rising).toFixed(1)} m)`);
 assert.ok(Math.max(...rising.points.map(p=>Math.hypot(p[0],p[2])))>8,'and out round it');
 assert.ok(top(frame('land',.9))>top(frame('launch',.9)),'far bigger than its burst out of the water');
 assert.ok(late.points.length>0&&late.patches.some(o=>o>.3),'mist still hanging, foam on the water');
 const end=frame('land',whaleSplashSeconds('land')+.1);
 assert.equal(end.points.length,0);assert.equal(end.patches.length,0);assert.equal(end.shown,false);
 assert.ok(frame('land',WHALE_SPLASH.foam.seconds*.9).patches.every(o=>o<.3),'its foam fading out');
});
