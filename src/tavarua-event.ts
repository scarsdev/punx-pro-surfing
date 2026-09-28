import * as T from 'three';
import type {FinishVenueKit} from './finish-venue-kit';
import {tavaruaBeachHeight} from './tavarua-island';

/** A world-tour beach compound, framed around the ceremony and open reef view. */
export function buildTavaruaEvent(kit:FinishVenueKit){
 const {part,box,rod,sign}=kit,base=tavaruaBeachHeight(0,0),ground=(x:number,z:number)=>tavaruaBeachHeight(x,z)-base;
 const flags:T.Mesh[]=[],clock={value:0};
 // Open judges' pavilion: slim truss, woven sunshade, visible scorecards beneath.
 const floor=ground(0,-5);
 for(const side of [-1,1]){
  const x=side*4.3;
  for(const z of [-6.9,-3.2]){const y=ground(x,z);rod([x,y,z],[x,floor+3.55,z],.045,0xc6dad5);}
  rod([x,floor+3.5,-6.9],[x,floor+3.5,-3.2],.040,0xcee0dd);
 }
 for(const y of [3.45,3.7])rod([-4.4,floor+y,-3.2],[4.4,floor+y,-3.2],.035,0xc6dad5);
 for(let i=0;i<18;i++){const x=-4.4+i*.49;rod([x,floor+3.45,-3.2],[x+.49,floor+3.7,-3.2],.016,0x81999d);}
 const roof=new T.BufferGeometry();roof.setAttribute('position',new T.Float32BufferAttribute([-4.6,3.70,-7.2,4.6,3.70,-7.2,-4.6,3.75,-3,4.6,3.75,-3,-4.6,4.10,-5.1,4.6,4.10,-5.1],3));roof.setIndex([0,4,1,1,4,5,4,2,5,5,2,3]);roof.computeVertexNormals();part(roof,0xf2e4b4,[0,floor,0]);
 sign('FIJI  INVITATIONAL',8.7,.52,[0,floor+3.44,-3.12],'#073c52','#fff2c8');
 sign('BREAKWATER  WORLD TOUR',5.8,.27,[0,floor+2.99,-3.13],'#13a69b','#fff9df');
 // Two flanking media towers leave the breaking line visible between them.
 for(const side of [-1,1]){
  const x=side*9.3,z=-2.5,y=ground(x,z);
  box([1.05,3.5,.55],[x,y+1.75,z],0x153c4f);
  sign(side<0?'WORLD':'TOUR',1.02,.42,[x,y+2.92,z+.29],'#edc75c','#163a48');
  for(let row=0;row<3;row++){const g=new T.CylinderGeometry(.29,.29,.02,20);g.rotateX(Math.PI/2);part(g,0x0b2531,[x,y+.62+row*.70,z+.30]);}
  rod([x,y+3.5,z],[x,y+6,z],.035,0xc1d1cf);
  const banner=sign(side<0?'FIJI  /  FINALS':'LIVE  /  FIJI',1.7,.62,[x+side*.87,y+5.45,z],'#dc7546','#fff1be');flags.push(banner);
 }
 // Country-coded team pennants and the ocean-side hospitality zone.
 const countries=['FIJ','AUS','BRA','USA','RSA','JPN'],colours=['#51b9d5','#184b78','#208657','#cb5d55','#deba47','#e8e3d3'];
 countries.forEach((country,i)=>{
  const x=-15+i*1.05,z=1.5+i*.28,y=ground(x,z);rod([x,y,z],[x,y+5.8,z],.026,0xb9d1ca);
  const f=sign(country,.82,1.40,[x+.43,y+4.6,z],colours[i],i===5?'#bf403c':'#fff6d9');flags.push(f);
 });
 // Competition barriers create a clear athlete lane through the crowd.
 for(const side of [-1,1])for(let i=0;i<3;i++){
  const x=side*(7.7+i*.20),z=1.6+i*2.0,y=ground(x,z);
  for(const dz of [-.80,.80])rod([x,y,z+dz],[x,y+.95,z+dz],.025,0xc6d8d1);
  rod([x,y+.95,z-.82],[x,y+.95,z+.82],.025,0xc6d8d1);
  const board=sign(i===1?'WORLD TOUR':'BREAKWATER',1.7,.52,[x,y+.60,z],'#047c88','#fff1be');board.rotation.y=side*Math.PI/2;
 }
 // Broadcast camera crane, counterweight and suspended camera head.
 const cx=10.5,cz=-1,cy=ground(cx,cz);
 for(const dx of [-.65,.65])rod([cx+dx,cy,cz+.40],[cx,cy+1.8,cz],.055,0x21343d);
 rod([cx,cy,cz-.8],[cx,cy+1.8,cz],.055,0x21343d);
 const pivot=[cx,cy+1.8,cz],tip=[cx-3.8,cy+4.0,cz-1.2],back=[cx+1.8,cy+.96,cz+.65];
 rod(back,tip,.045,0x35505a);rod([back[0],back[1]+.22,back[2]], [tip[0],tip[1]+.22,tip[2]],.045,0x71898d);
 for(let i=0;i<9;i++){const t=i/9,u=(i+1)/9;rod(back.map((v,j)=>v+(tip[j]-v)*t),back.map((v,j)=>v+(tip[j]-v)*u+(j===1?.22:0)),.022,0x84979a);}
 box([.66,.38,.65],back,0x152e39);rod(tip,[tip[0],tip[1]-.50,tip[2]],.039,0x435861);box([.42,.26,.54],[tip[0],tip[1]-.54,tip[2]],0x182d36);
 sign('BWT  /  LIVE',.34,.15,[tip[0],tip[1]-.52,tip[2]+.28],'#e75c4b','#fff8df');
 // Printed cable mats, equipment cases and a staffed press canopy to the right.
 box([1.0,.035,4.3],[8.9,ground(8.9,3.8)+.02,3.8],0x315458);
 for(let i=0;i<3;i++){const x=10.3+i*.85,z=3.9,y=ground(x,z);box([.75,.58,.54],[x,y+.29,z],0x2f464d);box([.70,.04,.56],[x,y+.49,z],0x9daeb0);box([.19,.07,.03],[x,y+.29,z+.29],0xc4d5d0);}
 // Light cloth flutter affects only the team flags, never the camera or scenery.
 flags.forEach(f=>{const m=f.material as T.MeshBasicMaterial;m.onBeforeCompile=shader=>{shader.uniforms.flagTime=clock;shader.vertexShader='uniform float flagTime;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z+=sin(position.x*4.+flagTime*2.2+position.y)*.055;');};m.customProgramCacheKey=()=> 'finish-team-flag-v1';});
 return {update(t:number){clock.value=t;}};
}
