import * as T from 'three';
import type {FinishVenueKit} from './finish-venue-kit';
/** Reserved venue asset for the future Teahupoo break. Not enabled in Cloudbreak. */
export function buildTeahupooFinishBoat({part,box,rod,canopy,sign}:FinishVenueKit){
  const outline=new T.Shape();outline.moveTo(-12,-5.5);outline.lineTo(10,-5.5);outline.quadraticCurveTo(17,-4,18,0);outline.quadraticCurveTo(17,4,10,5.5);outline.lineTo(-12,5.5);outline.closePath();
  const deck=new T.ExtrudeGeometry(outline,{depth:.35,bevelEnabled:true,bevelThickness:.12,bevelSize:.14,bevelSegments:2,steps:1,curveSegments:12});deck.rotateX(Math.PI/2);part(deck,0xe7e4d2,[0,-.02,0]);
  // Twin tapered displacement hulls, rubbed rails and an open stern boarding ramp.
  for(const z of [-3.9,3.9]){const hull=new T.SphereGeometry(1,18,9);hull.scale(14,1.35,1.5);part(hull,0xf6f0df,[2,-1.0,z]);box([24,.17,.16],[1,-.50,z+Math.sign(z)*1.38],0x137d88);}
  const ramp=new T.BoxGeometry(7,.14,2.9);ramp.rotateZ(.205);part(ramp,0x938770,[-15.2,-.72,0]);
  for(let x=-11;x<13;x+=2)for(const z of [-5.3,5.3]){rod([x,0,z],[x,1.02,z],.033,0xc2d1d0);if(x<11)rod([x,1.02,z],[x+2,1.02,z],.031,0xc2d1d0);}
  for(let x=-10;x<13;x+=.65)box([.018,.008,10.2],[x,.01,0],0xb3ae9e);
  box([4.5,2.5,3.6],[12,1.25,0],0xe1e6dc);box([4.6,.95,.07],[12,1.80,-1.85],0x234552);box([4.6,.95,.07],[12,1.80,1.85],0x234552);box([5.1,.12,4.2],[12,2.62,0],0x173f54);
  for(const z of [-4.7,4.7])for(const x of [-7,7]){const ring=new T.TorusGeometry(.32,.065,7,20);part(ring,0xf0a346,[x,.72,z]);}
  canopy(4,-2.6,8,4.8,'TEAHUPOO PRO');
  sign('BREAKWATER  //  TAHITI',8,1.05,[-2,-.63,5.58]);
  box([2,.7,1.1],[-8,.36,-3.4],0x28a2a4);box([2.1,.09,1.2],[-8,.76,-3.4],0xf0eddb);
  for(let i=0;i<4;i++){const board=new T.SphereGeometry(1,12,6);board.scale(.25,1.0,.045);board.rotateZ(-.15);part(board,[0xebbf6e,0xb7e1d4,0xd88375,0xeae4c9][i],[-5+i*.55,1.10,4.9]);}
 }
