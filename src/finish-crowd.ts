import * as T from 'three';
import {createLicensedFinishCrowd} from './finish-licensed-crowd';
export type GuestRole='fan'|'bikini'|'pro'|'crew'|'judge'|'camera';
export interface Guest {x:number;z:number;y:number;role:GuestRole;seed:number;skin:number;shirt:number;activity?:'selfie'|'filming'|'fishing';appearance?:'mullet-tattoos'}
/** Adult 1.65–1.85 m people. Shared instance batches retain articulated arms
 * and distinct swimwear, crew shirts and judge outfits without hundreds of draws. */
export function createFinishCrowd(guests:Guest[]){
 const root=new T.Group();root.name='Adult spectators, Fiji crew, pros and judges';
 const licensed=createLicensedFinishCrowd(guests);root.add(licensed.root);
 const material=new T.MeshStandardMaterial({roughness:.78});
 // Continuous shoulder/chest/waist profile, rather than a straight tube torso.
 const torso=new T.BufferGeometry(),v:number[]=[],idx:number[]=[],rings=[[-.5,.84],[-.32,.78],[-.1,.80],[.13,.97],[.36,1.05],[.5,.91]];
 for(let r=0;r<rings.length;r++)for(let j=0;j<=24;j++){const a=j/24*Math.PI*2;v.push(Math.cos(a)*rings[r][1],rings[r][0],Math.sin(a)*(rings[r][1]*.95));if(r<rings.length-1&&j<24){const k=r*25+j;idx.push(k,k+25,k+1,k+1,k+25,k+26);}}
 torso.setAttribute('position',new T.Float32BufferAttribute(v,3));torso.setIndex(idx);torso.computeVertexNormals();
 const head=new T.SphereGeometry(1,24,18),hp=head.attributes.position;
 for(let i=0;i<hp.count;i++){const y=hp.getY(i);hp.setX(i,hp.getX(i)*(y<-.2?.80+.20*(y+1)/.8:1));hp.setZ(i,hp.getZ(i)*(y<-.25?.88:1));}head.computeVertexNormals();
 const geometries=[new T.SphereGeometry(1,16,12),new T.CylinderGeometry(.78,1,1,14),new T.BoxGeometry(1,1,1),torso,head];
 const batches=geometries.map(g=>{const m=new T.InstancedMesh(g,material,guests.length*120);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true;root.add(m);return m;});
 const dummy=new T.Object3D(),p=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),dir=new T.Vector3(),up=new T.Vector3(0,1,0),colour=new T.Color();
 let counts=geometries.map(()=>0);
 function piece(kind:number,guest:Guest,pos:number[],size:number[],color:number,q?:T.Quaternion){
  const yaw=Math.atan2(-guest.x,-guest.z),scale=.96+(guest.seed%5)*.014;
  p.set(pos[0],pos[1],pos[2]).multiplyScalar(scale).applyAxisAngle(up,yaw).add(new T.Vector3(guest.x,guest.y,guest.z));dummy.position.copy(p);dummy.scale.set(size[0]*scale,size[1]*scale,size[2]*scale);dummy.quaternion.setFromAxisAngle(up,yaw);if(q)dummy.quaternion.multiply(q);dummy.updateMatrix();
  const m=batches[kind],index=counts[kind]++;m.setMatrixAt(index,dummy.matrix);m.setColorAt(index,colour.setHex(color));
 }
 function limb(g:Guest,from:number[],to:number[],r:number,color:number){a.fromArray(from);b.fromArray(to);dir.copy(b).sub(a);const q=new T.Quaternion().setFromUnitVectors(up,dir.clone().normalize());piece(1,g,a.add(b).multiplyScalar(.5).toArray(),[r,dir.length(),r],color,q);}
 function arm(g:Guest,side:number,target:number[]){
  const shoulder=new T.Vector3(side*.205,1.38,0),to=new T.Vector3(...target),axis=to.clone().sub(shoulder),d=Math.min(.60,Math.max(.10,axis.length()));axis.normalize();to.copy(shoulder).addScaledVector(axis,d);
  const pole=new T.Vector3(side*.8,-.25,.65);pole.addScaledVector(axis,-pole.dot(axis)).normalize();const elbow=shoulder.clone().addScaledVector(axis,d/2).addScaledVector(pole,Math.sqrt(Math.max(0,.32**2-(d/2)**2)));
  const clothed=g.role==='crew'||g.role==='judge'||g.role==='camera'||g.role==='fan';
  // Sleeve covers only the upper shoulder; elbow and forearm stay articulated.
  const sleeve=shoulder.clone().lerp(elbow,.46);
  limb(g,shoulder.toArray(),elbow.toArray(),.073,g.skin);piece(0,g,elbow.toArray(),[.057,.060,.057],g.skin);
  if(clothed)limb(g,shoulder.toArray(),sleeve.toArray(),.083,g.shirt);
  limb(g,elbow.toArray(),to.toArray(),.049,g.skin);
  const handQ=new T.Quaternion().setFromUnitVectors(up,to.clone().sub(elbow).normalize());
  piece(0,g,to.toArray(),[.046,.065,.026],g.skin,handQ);
  for(let digit=0;digit<4;digit++){const finger=new T.Vector3((digit-1.5)*.018,.066,.006).applyQuaternion(handQ).add(to);piece(0,g,finger.toArray(),[.011,.036-Math.abs(digit-1.5)*.004,.011],g.skin,handQ);}
  const thumb=new T.Vector3(side*.049,.004,.012).applyQuaternion(handQ).add(to);piece(0,g,thumb.toArray(),[.018,.035,.017],g.skin,handQ);
 }
 function update(t:number,reveal:number){if(licensed.ready){batches.forEach(m=>m.visible=false);licensed.update(t,reveal);return;}counts.fill(0);
  for(const g of guests){const female=g.role==='bikini',cloth=g.role==='crew'||g.role==='judge'||g.role==='camera'||g.role==='fan',bounce=(g.role==='fan'||female)?Math.max(0,Math.sin(t*2.3+g.seed))*reveal*.035:0;
   const shorts=g.role==='judge'?0xcbb68b:g.role==='crew'?0x235c6a:0x173c50;
   for(const side of [-1,1]){
    const shift=g.seed%3===0&&side<0?.07:0;
    const knee=[side*.12,.50,shift],hip=[side*.12,.89,0],ankle=[side*.13,.13,shift];
    limb(g,ankle,knee,.064,g.skin);piece(0,g,knee,[.070,.075,.072],g.skin);limb(g,knee,hip,.098,g.skin);
    if(!female){limb(g,[side*.12,.58,shift*.5],hip,.109,shorts);piece(0,g,[side*.12,.83,0],[.12,.15,.118],shorts);}
    piece(0,g,[side*.13,.062,shift+.065],[.074,.057,.145],g.role==='crew'||g.role==='judge'?0xe8e1cc:g.skin);
    if(g.role==='crew'||g.role==='judge')piece(2,g,[side*.13,.024,shift+.058],[.145,.025,.26],0xb8a98c);
   }
   piece(0,g,[0,.89+bounce,0],[female?.20:.21,.155,.128],female?g.skin:shorts);
   piece(3,g,[0,1.17+bounce,0],[female?.185:.235,.49,.129],cloth?g.shirt:g.skin);
   // Soft shoulders join the torso to the arm instead of exposed tube ends.
   for(const side of [-1,1])piece(0,g,[side*.19,1.37+bounce,0],[.078,.083,.084],cloth?g.shirt:g.skin);
   if(female){
    for(const side of [-1,1]){piece(0,g,[side*.083,1.27,.097],[.087,.065,.061],g.shirt);limb(g,[side*.102,1.28,.103],[side*.15,1.42,.017],.012,g.shirt);}
    piece(0,g,[0,.88,.006],[.202,.060,.133],g.shirt);
    for(const side of [-1,1])piece(0,g,[side*.183,.91,.016],[.039,.018,.082],g.shirt);
   }else if(cloth){
    for(const side of [-1,1])piece(2,g,[side*.046,1.39,.10],[.070,.075,.018],g.role==='camera'?0x303a39:0xf0e5c9,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),side*.45));
    for(let k=0;k<3;k++)piece(0,g,[0,1.35-k*.052,.126],[.008,.008,.006],0xe5e5d8);
    if(g.role==='crew'||g.role==='camera'){piece(2,g,[.088,1.24,.129],[.065,.085,.010],0xe8dbac);limb(g,[-.06,1.42,.04],[.018,1.19,.139],.009,0x2f444a);limb(g,[.06,1.42,.04],[.018,1.19,.139],.009,0x2f444a);}
   }
   if(g.role==='crew'){
    piece(3,g,[0,.72,0],[.23,.39,.145],0x1d5665);
    for(let band=0;band<3;band++)piece(2,g,[0,.565+band*.034,.148],[.41,.012,.009],0xb1cbb9);
   }
   piece(1,g,[0,1.48+bounce,0],[.062,.14,.060],g.skin);piece(4,g,[0,1.65+bounce,.012],[.116,.153,.118],g.skin);
   piece(0,g,[0,1.74+bounce,-.023],[.120,.090,.111],g.seed%3===0?0x795537:0x292822);
   if(female)for(let lock=0;lock<7;lock++){const a=lock/6*Math.PI;piece(0,g,[Math.cos(a)*.10,1.57+Math.sin(lock*2.4)*.025,-.075-Math.sin(a)*.045],[.043,.18,.049],g.seed%3===0?0x926341:0x352c24);}
   for(const side of [-1,1]){
    piece(0,g,[side*.111,1.635,.016],[.026,.043,.025],g.skin);
    piece(0,g,[side*.045,1.675,.113],[.023,.013,.008],0xefebe0);
    piece(0,g,[side*.045,1.675,.121],[.010,.011,.005],0x392f27);
    piece(0,g,[side*.044,1.695,.111],[.026,.007,.006],0x47372a);
   }
   piece(0,g,[0,1.647,.126],[.021,.032,.028],g.skin);piece(0,g,[0,1.594,.108],[.030,.008,.011],0x8b5d4c);
   if(g.role==='pro'||g.role==='camera'){for(const side of [-1,1])piece(0,g,[side*.046,1.676,.122],[.037,.022,.009],0x183641);piece(2,g,[0,1.676,.123],[.026,.008,.010],0x263739);}
   if(g.role==='crew'||g.role==='judge'){
    const hat=g.role==='judge'?0xd7bb7c:0x146675;
    piece(0,g,[0,1.78,.018],[.125,.052,.120],hat);piece(0,g,[0,1.754,.043],[g.role==='judge'?.185:.133,.012,g.role==='judge'?.175:.163],hat);
   }
   const cheer=reveal*(.7+.3*Math.sin(t*2.4+g.seed));
   for(const side of [-1,1]){
    let hand=[side*.27,1.0,.09];
    if(g.activity==='selfie')hand=[side===1?.51:-.25,side===1?1.65:1.05,.32];
    else if(g.activity==='filming')hand=[side*.16,1.50,.38];
    else if(g.activity==='fishing')hand=[side*.16,1.15,.42];
    else if(g.role==='judge')hand=[side*.24,1.08+reveal*.85,.29];
    else if(g.role==='camera')hand=[side*.19,1.40,.33];
    else if(g.role==='crew')hand=[side*.31,1.16+Math.max(0,side)*cheer*.54,.25];
    else if(g.seed%2===0)hand=[side*(.25+.16*cheer),1.30+.62*cheer,.16];
    else hand=[side*(.055+.16*(.5+.5*Math.sin(t*6+g.seed))),1.28,.31];
    arm(g,side,hand);if(side===1&&(g.activity==='selfie'||g.activity==='filming'))piece(2,g,[hand[0],hand[1]+.05,hand[2]],[.075,.145,.012],0x121a24);
   }
  }
  batches.forEach((m,i)=>{m.count=counts[i];m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;});
 }
 update(0,0);
 return {root,update,dispose(){licensed.dispose();geometries.forEach(g=>g.dispose());material.dispose();root.removeFromParent();}};
}
