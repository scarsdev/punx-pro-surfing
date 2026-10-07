import test from 'node:test';
import assert from 'node:assert/strict';
import {Object3D,PerspectiveCamera} from 'three';
import {createWaveColumnCulling} from './wave-column-culling';

// A sheet of 41 columns along x (column i at x=10i), each a 10 m tall strip at z 0..20.
const columns=40,rows=5;
function sheetPositions(){
 const p=new Float32Array((columns+1)*rows*3);
 for(let i=0;i<=columns;i++)for(let j=0;j<rows;j++){const k=(i*rows+j)*3;p[k]=i*10;p[k+1]=j*2.5;p[k+2]=j*5;}
 return p;
}
/** A camera at x looking along -z at the sheet from 60 m away: sees roughly x±30. */
function cameraAt(x:number){
 const c=new PerspectiveCamera(40,1,.1,1000);c.position.set(x,5,80);c.lookAt(x,5,0);c.updateMatrixWorld(true);return c;
}
const sheet=new Object3D();sheet.updateMatrixWorld(true);
function rebuild(culling:ReturnType<typeof createWaveColumnCulling>,camera:PerspectiveCamera,time:number,positions:Float32Array,cull=true){
 culling.begin(camera,[sheet],time,cull);const built:number[]=[];
 for(let i=0;i<=columns;i++)if(culling.due(i)){culling.record(i,positions,i*rows*3,(i+1)*rows*3);built.push(i);}
 return built;
}

test('every column is built until its extent is known, and whenever culling is off or time jumps',()=>{
 const culling=createWaveColumnCulling(columns),p=sheetPositions(),camera=cameraAt(200);
 assert.equal(rebuild(culling,camera,10,p).length,columns+1);
 assert.ok(rebuild(culling,camera,10+1/60,p).length<columns+1);
 assert.equal(rebuild(culling,camera,10+2/60,p,false).length,columns+1,'not culling');
 assert.equal(rebuild(culling,camera,12,p).length,columns+1,'a jump in time');
});

test('columns in view are built every frame; the rest in turn, so none waits more than `refresh` frames',()=>{
 const refresh=8,culling=createWaveColumnCulling(columns,{refresh,margin:4,widen:1.25}),p=sheetPositions(),camera=cameraAt(200);
 rebuild(culling,camera,0,p);
 const last=new Array(columns+1).fill(0);
 for(let f=1;f<=3*refresh;f++){
  const built=rebuild(culling,camera,f/60,p);
  for(const i of built)last[i]=f;
  for(let i=0;i<=columns;i++)if(Math.abs(i*10-200)<=20)assert.ok(built.includes(i),`column ${i} in view, frame ${f}`);
  for(let i=0;i<=columns;i++)assert.ok(f-last[i]<refresh,`column ${i} waited ${f-last[i]} frames`);
  assert.ok(built.length<columns/2,'most of the sheet is out of view');
 }
});

test('after a camera cut, catchUp builds what came into view that this frame skipped',()=>{
 const culling=createWaveColumnCulling(columns),p=sheetPositions();
 rebuild(culling,cameraAt(50),0,p);rebuild(culling,cameraAt(50),1/60,p);
 const built=new Set(rebuild(culling,cameraAt(50),2/60,p));
 const caught:number[]=[];
 assert.ok(culling.catchUp(cameraAt(350),[sheet],i=>{caught.push(i);culling.record(i,p,i*rows*3,(i+1)*rows*3);})>0);
 for(let i=0;i<=columns;i++)if(Math.abs(i*10-350)<=20)assert.ok(built.has(i)||caught.includes(i),`column ${i} at the new view`);
 for(const i of caught)assert.ok(!built.has(i),'nothing is built twice');
 assert.equal(culling.catchUp(cameraAt(350),[sheet],()=>assert.fail('already built')),0);
});

test('the seaward edge comes from every column, built this frame or not',()=>{
 const culling=createWaveColumnCulling(columns),p=sheetPositions();
 p[(30*rows)*3+2]=-7; // column 30's toe reaches furthest seaward
 rebuild(culling,cameraAt(50),0,p);rebuild(culling,cameraAt(50),1/60,p);
 assert.equal(culling.minZ(),-7);
});
