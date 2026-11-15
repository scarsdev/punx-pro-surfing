import * as T from 'three';
import {sampleTravellingWave,type WaveSettings} from './wave';
/** Sparse paddlers use fixed world sections, so hazards are readable before
 * the rider arrives. They never spawn on the surfer or chase their line. */
export function createSessionCrowd(){
 const root=new T.Group();root.name='session-lineup';
 const boardGeometry=new T.SphereGeometry(1,16,8),bodyGeometry=new T.CapsuleGeometry(.13,.55,4,8),headGeometry=new T.SphereGeometry(.105,10,8);
 const boardMaterial=new T.MeshStandardMaterial({color:0xdfd5bc,roughness:.6}),suitMaterial=new T.MeshStandardMaterial({color:0x273a3c,roughness:.85}),skinMaterial=new T.MeshStandardMaterial({color:0xa2785f,roughness:.85});
 const paddlers=Array.from({length:3},(_,i)=>{const group=new T.Group(),board=new T.Mesh(boardGeometry,boardMaterial),body=new T.Mesh(bodyGeometry,suitMaterial),head=new T.Mesh(headGeometry,skinMaterial);board.scale.set(1.05,.04,.27);body.rotation.z=Math.PI/2;body.position.set(0,.18,0);head.position.set(.46,.23,0);group.add(board,body,head);group.userData.index=i;root.add(group);return group;});
 let danger=0;return {root,update(time:number,s:WaveSettings,x:number,u:number,enabled:boolean){root.visible=enabled;danger=0;if(!enabled)return '';const seed=s.conditions?.seed??1,cell=Math.floor(x/150);for(let i=0;i<paddlers.length;i++){const at=(cell+i-1)*150+72+Math.sin(seed*.73+(cell+i)*11)*26;const lane=.105+.024*Math.sin(at*.08);const xyz=sampleTravellingWave(at,lane,time,s);paddlers[i].position.fromArray(xyz);paddlers[i].position.y+=.07;paddlers[i].rotation.y=.25*Math.sin(time*.35+i);const dx=at-x;if(Math.abs(dx)<2.5&&Math.abs(u-lane)<.014)danger=1;if(dx>0&&dx<32&&Math.abs(u-lane)<.055)danger=Math.max(danger,.5);}return danger===1?'Paddler collision':danger?'Paddler ahead — take the high line':'';},get collision(){return danger===1;},
  /** Where the paddlers are (world), when shown. */
  paddlers(out:T.Vector3[]){if(root.visible)for(const p of paddlers)out.push(p.getWorldPosition(new T.Vector3()));return out;},dispose(){root.removeFromParent();for(const g of [boardGeometry,bodyGeometry,headGeometry])g.dispose();for(const m of [boardMaterial,suitMaterial,skinMaterial])m.dispose();}};
}
