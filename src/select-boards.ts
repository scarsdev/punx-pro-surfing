import * as T from 'three';
import {createSurfBoard} from './surf-board-visual';
import {QUIVER_ORDER} from './surf-quiver';
import {SELECT_CAMERA_AZIMUTH} from './select-show';

const RAD=Math.PI/180,clamp=(x:number)=>Math.max(0,Math.min(1,x));
/** Overshooting ease: the boards land past their place and settle back. */
const back=(t:number)=>{const c=1.7,u=t-1;return 1+(c+1)*u*u*u+c*u*u;};
/** Where a board stands round the pedestal (radians round from the camera's bearing), `k` places along the quiver from
 * the chosen one: the chosen board front right of the surfer, the next bigger on round behind him to the right, the
 * next smaller front left and on round the other way. */
export const boardBearing=(k:number)=>(k>=0?48+52*k:48-100*clamp(-k)+50*Math.min(0,k+1))*RAD;

/** The select screen's board stage (user, Nov 2026: "build the board select to appear like the reference"): the quiver
 * standing on end in the pool round the pedestal, whipped in one after another once the surfer is locked; the chosen
 * board comes round to the front, lit, the rest stepped back; locked, it flares. */
export function createSelectBoards(){
 const root=new T.Group();root.name='Selection quiver';root.visible=false;
 // (Nose up, deck out: the board's length, deck normal and width become up, out and round.)
 const upright=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,1,1).normalize(),Math.PI*2/3);
 const standMaterial=new T.MeshStandardMaterial({color:0x0b0d10,roughness:.5,metalness:.4,envMapIntensity:.3}),standGeometry=new T.CylinderGeometry(.12,.2,.12,32);
 const glowMaterial=new T.MeshBasicMaterial({color:0x7dffd6,toneMapped:false,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}),glowGeometry=new T.RingGeometry(.2,.34,48);
 const racks=QUIVER_ORDER.map(id=>{
  const board=createSurfBoard();board.updateHandlingVisual(id);board.root.quaternion.copy(upright);
  const box=new T.Box3().setFromObject(board.root);board.root.position.y=.1-box.min.y;
  board.root.traverse(o=>{if(o instanceof T.Mesh)o.frustumCulled=false;});
  const lean=new T.Group();lean.rotation.x=-.09;lean.add(board.root);
  const turn=new T.Group();turn.add(lean);
  const stand=new T.Mesh(standGeometry,standMaterial);stand.position.y=.04;
  const glow=new T.Mesh(glowGeometry,glowMaterial.clone());glow.rotation.x=-Math.PI/2;glow.position.y=.012;
  const holder=new T.Group();holder.add(turn,stand,glow);root.add(holder);
  return {id,board,holder,turn,glow,height:box.max.y-box.min.y,finish:-1};
 });
 const haloCanvas=document.createElement('canvas');haloCanvas.width=haloCanvas.height=128;const hc=haloCanvas.getContext('2d')!;
 const gradient=hc.createRadialGradient(64,64,0,64,64,64);gradient.addColorStop(0,'rgba(170,255,232,.9)');gradient.addColorStop(.4,'rgba(110,240,214,.3)');gradient.addColorStop(1,'rgba(110,240,214,0)');hc.fillStyle=gradient;hc.fillRect(0,0,128,128);
 const haloMap=new T.CanvasTexture(haloCanvas);haloMap.colorSpace=T.SRGBColorSpace;
 const halo=new T.Sprite(new T.SpriteMaterial({map:haloMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0}));halo.renderOrder=2;root.add(halo);
 const lit=new T.Color(0xf5f3e9),dim=new T.Color(0x6f767f),shut=new T.Color(0x24272d),colour=new T.Color();
 return {root,
  /** `presence`: 0 away to 1 on stage; `age`: seconds since they were called in; `place`: the chosen board's place in
   * the quiver (fractional as the ring turns to it); `owned`: which boards the player has; `lock`: seconds since the
   * board was locked (-1 before); `time`: the stage's running time. */
  update(o:{presence:number;age:number;place:number;owned:readonly boolean[];lock:number;time:number}){
   root.visible=o.presence>.01;if(!root.visible)return;
   const flash=o.lock<0?0:Math.sin(Math.PI*clamp(o.lock/.45));
   racks.forEach((rack,i)=>{
    const k=i-o.place,chosen=clamp(1-Math.abs(k)),arrive=back(clamp((o.age-i*.09)/.55)),away=(1-arrive)+(1-o.presence)*1.2;
    const round=boardBearing(k),bearing=SELECT_CAMERA_AZIMUTH+round+away*1.5,radius=1.9+.1*chosen+away*4.6;
    rack.holder.visible=o.age>i*.09;
    rack.holder.position.set(Math.sin(bearing)*radius,-.3+.06*chosen,Math.cos(bearing)*radius);rack.holder.rotation.y=bearing;
    rack.holder.scale.setScalar(1+.1*chosen+.08*flash*chosen);
    // (Spinning as it comes in; the chosen one turns a little each way, showing its rails.)
    // (Each turned most of the way back to face the camera, not the way it stands on the ring.)
    rack.turn.rotation.y=away*5-round*.8+chosen*.22*Math.sin(o.time*1.1);
    colour.copy(o.owned[i]?dim:shut).lerp(lit,o.owned[i]?chosen:0);const hex=colour.getHex();if(hex!==rack.finish){rack.finish=hex;rack.board.setFinish(hex);}
    (rack.glow.material as T.MeshBasicMaterial).opacity=(.25+.75*chosen)*o.presence*(o.owned[i]?1:.2);
   });
   const nearest=racks[Math.max(0,Math.min(racks.length-1,Math.round(o.place)))];
   halo.position.copy(nearest.holder.position);halo.position.y+=nearest.height*.55;halo.scale.set(1.5+flash,nearest.height*(1.5+.6*flash),1);
   halo.material.opacity=o.presence*(.3+.6*flash)*clamp(o.age-.5);
  },
  dispose(){for(const rack of racks){rack.board.dispose();(rack.glow.material as T.Material).dispose();}standGeometry.dispose();standMaterial.dispose();glowGeometry.dispose();glowMaterial.dispose();halo.material.dispose();haloMap.dispose();},
 };
}
