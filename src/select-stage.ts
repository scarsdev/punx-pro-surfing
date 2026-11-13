import * as T from 'three';
import {SELECT_POOL_RIM} from './select-backdrop';
import {SELECT_CAMERA_AZIMUTH} from './select-show';

/** The pedestal's radius (m): the board (1.8 m) sits inside it. */
export const SELECT_PEDESTAL_RADIUS=1.15;

const NOISE=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// (Periodic across x, so it wraps round the column with no seam.)
float noise(vec2 p,float period){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float x0=mod(i.x,period),x1=mod(i.x+1.,period);
 return mix(mix(hash(vec2(x0,i.y)),hash(vec2(x1,i.y)),f.x),mix(hash(vec2(x0,i.y+1.)),hash(vec2(x1,i.y+1.)),f.x),f.y);}`;
const SPOUT_VERTEX=`
uniform float uTime,uRise,uFall;varying vec2 vUv;varying vec3 vView,vNormal;
// The twister's core: a column of water wound up off the pedestal, broad at its foot, thinning to a wisp, its body
// flattened with a long axis that turns with height (and with time), bent in a slow S that swings round; bursting,
// it swells and drops.
vec3 twister(float a,float h){
 float t=uTime,ragged=.5+.5*sin(a*3.+t*4.)*sin(a*5.-t*2.5);
 float top=(2.1-.4*ragged*h)*uRise*(1.-.85*pow(uFall,1.4));
 float turn=h*3.4-t*4.2;
 float body=.46*(1.-.6*pow(h,1.6))+.34*pow(1.-h,4.)+.07*h*sin(h*7.-t*6.);
 float r=body*(1.+.28*cos(2.*(a-turn)))+.05*sin(a*3.+h*9.-t*7.)+.03*sin(a*7.-h*13.+t*5.);
 r*=(.3+.7*uRise)*(1.+.9*uFall);
 vec2 lean=.24*sin(h*3.1416)*vec2(cos(h*4.2-t*3.4),sin(h*4.2-t*3.4))+.1*h*h*vec2(cos(t*2.3),sin(t*2.3));
 return vec3(lean.x+cos(a)*r,h*top,lean.y+sin(a)*r);
}
void main(){
 vUv=uv;float h=uv.y,a=atan(position.z,position.x);
 vec3 p=twister(a,h);
 vNormal=normalMatrix*normalize(cross(twister(a,h+.01)-p,twister(a+.02,h)-p));
 vec4 mv=modelViewMatrix*vec4(p,1.);vView=mv.xyz;gl_Position=projectionMatrix*mv;
}`;
const SPOUT_FRAGMENT=`
uniform float uTime,uRise,uFall;varying vec2 vUv;varying vec3 vView,vNormal;
${NOISE}
void main(){
 // Fibres of water running up and round the body (one way only: crossed, they read as a net), lit from the spot above:
 // white where the light catches, sea-blue in its folds, the night showing through its thin edges; torn to shreds at
 // the top, along its silhouette and as it bursts.
 float h=vUv.y,u=vUv.x+h*.45,flow=h*2.5-uTime*4.2;
 float fibre=.45*noise(vec2(u*40.,flow*1.4),40.)+.35*noise(vec2(u*90.,flow*3.),90.)+.2*noise(vec2(u*210.,flow*8.),210.);
 float lump=noise(vec2(u*7.,flow*1.2),7.);
 vec3 n=normalize(vNormal);if(dot(n,vView)>0.)n=-n;
 float lit=(.5+.5*dot(n,normalize(vec3(-.25,.8,.55))))*.75+.2*lump+(fibre-.5)*1.1;
 vec3 colour=mix(vec3(.08,.34,.5),vec3(.42,.76,.9),smoothstep(.2,.6,lit));colour=mix(colour,vec3(1.),smoothstep(.62,.95,lit));
 colour+=.6*pow(fibre,4.);
 float facing=abs(normalize(n).z);
 float tear=smoothstep(.35,1.,h)*.8+uFall*1.35-.15+.55*pow(1.-facing,2.);
 float alpha=smoothstep(tear-.08,tear+.1,.6*lump+.4*fibre)*smoothstep(0.,.15,uRise)*(.82+.18*smoothstep(.55,.9,lit));
 if(alpha<.03)discard;
 gl_FragColor=vec4(min(colour,1.),alpha);
}`;
const RIBBON_VERTEX=`
attribute float aRibbon;uniform float uTime,uRise,uFall;varying vec2 vUv;varying float vRibbon;
// Ribbons of water wound round the core: a swirl lying on the pedestal as it starts, each lifting off it in a spiral
// that climbs and tightens as the twister grows, its tip flicking wide; bursting, they unwind outward and fall.
vec3 spine(float q){
 float t=uTime,grow=uRise,phase=aRibbon*6.2832;
 float angle=phase+q*(2.2+4.6*grow)-t*(5.+2.*aRibbon);
 float foot=mix(1.02,.66,grow),tip=mix(.95,.3,grow)+.34*pow(q,5.);
 float r=(mix(foot,tip,smoothstep(0.,.65,q))+.06*sin(q*11.+t*6.+phase))*(1.+1.5*uFall);
 float y=.03+pow(q,1.25)*(2.2+.25*sin(phase*3.))*grow*(1.-.85*pow(uFall,1.4));
 vec2 lean=.24*sin(q*3.1416)*vec2(cos(q*4.2-t*3.4),sin(q*4.2-t*3.4))*grow;
 return vec3(lean.x+cos(angle)*r,y,lean.y+sin(angle)*r);
}
void main(){
 vUv=uv;vRibbon=aRibbon;float q=uv.y;
 vec3 c=spine(q),along=normalize(spine(q+.012)-c),out_=normalize(vec3(c.x,0.,c.z)+1e-4);
 // (The sheet lies against the column, twisting out of it along its length.)
 vec3 across=normalize(cross(along,out_)+out_*.7*sin(q*8.+aRibbon*20.+uTime*3.));
 float width=(.22+.16*sin(aRibbon*40.))*pow(sin(3.1416*clamp(q*1.02,0.,1.)),.55)*(.5+.5*uRise);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(c+across*(uv.x-.5)*2.*width,1.);
}`;
const RIBBON_FRAGMENT=`
uniform float uTime,uRise,uFall;varying vec2 vUv;varying float vRibbon;
${NOISE}
void main(){
 float q=vUv.y,x=abs(vUv.x-.5)*2.,flow=q*9.-uTime*5.;
 float streak=.55*noise(vec2(vUv.x*9.+vRibbon*31.,flow),64.)+.45*noise(vec2(vUv.x*26.+vRibbon*17.,flow*2.3),64.);
 float ragged=noise(vec2(q*22.-uTime*4.,vRibbon*50.),64.);
 // Thick and white along its middle, thinning to torn, glassy edges.
 float body=1.-smoothstep(.35+.5*ragged,.75+.35*ragged,x);
 float alpha=body*(.35+.65*smoothstep(.3,.7,streak))*smoothstep(0.,.06,q)*(1.-smoothstep(.8,1.,q))*smoothstep(0.,.12,uRise)*(1.-smoothstep(.55,1.,uFall));
 if(alpha<.02)discard;
 vec3 colour=mix(vec3(.3,.66,.84),vec3(1.),smoothstep(.35,.8,streak+.25*(1.-x)));
 gl_FragColor=vec4(colour,alpha*.9);
}`;
const SPRAY_VERTEX=`
attribute vec4 aSeed;uniform float uTime,uRise,uSince,uScale;varying float vAlpha;varying float vPuff;
void main(){
 // Climbing round the twister till the swap (uSince < 0), then thrown: out, round and up, falling under gravity.
 float puff=step(aSeed.x,.05),s=max(uSince,0.),burst=step(.0001,s),T=uTime-s;
 float h=fract(aSeed.x*7.+T*(.9+.8*aSeed.y)),a=aSeed.z*6.2832+h*4.+T*3.;
 float r=(.4+.24*aSeed.w)*(1.-.25*h)+.12*aSeed.w*sin(h*3.1416);
 vec3 p=vec3(cos(a)*r,h*2.*uRise,sin(a)*r);
 vec3 v=vec3(cos(a),0.,sin(a))*(.3+1.8*aSeed.y*aSeed.y)+vec3(-sin(a),0.,cos(a))*.8+vec3(0.,.3+2.8*aSeed.w*(1.-.5*h),0.);
 // (Air drag: the throw dies within arm's reach of the twister, a splash and not a snowfall.)
 p+=v*mix(1.,.45,puff)*(1.-exp(-6.*s))/6.;p.y-=4.6*s*s;
 float life=.28+.32*aSeed.z;
 vAlpha=smoothstep(0.,.1,uRise)*smoothstep(1.,.8,h)*smoothstep(0.,.05,h)*(1.-smoothstep(.6,1.,s/life))*smoothstep(-.35,-.1,p.y)*mix(.35*(1.-puff),step(fract(aSeed.z*31.),.8),burst);
 vPuff=puff;
 // Mostly fine spray, a few heavy drops, and soft clouds of mist in the burst.
 float size=mix(.007+.03*pow(aSeed.w,5.)+.005*aSeed.y,(.16+.2*aSeed.w)*(1.+1.2*s),puff);
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=max(1.5,uScale*size/-mv.z);gl_Position=projectionMatrix*mv;
}`;
const SPRAY_FRAGMENT=`
varying float vAlpha;varying float vPuff;
void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,mix(smoothstep(.5,.15,d)*.9,exp(-d*d*16.)*.1*smoothstep(.5,.4,d),vPuff)*vAlpha);}`;
const POOL_VERTEX=`
varying vec2 vP;
void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const POOL_FRAGMENT=`
uniform float uTime,uSwirl,uRadius,uEdge,uRim;varying vec2 vP;
void main(){
 // A lit lagoon pool round the pedestal: slow caustics, brightest by its lights, fading out into the night; as a
 // surfer arrives the water by the pedestal whitens and runs round it.
 float r=length(vP),angle=atan(vP.y,vP.x),t=uTime*.6;
 // (Fine light-nets over a smooth glow: big soft blobs read as a drawing of water.)
 vec2 p=vP*5.4;p+=.35*vec2(sin(p.y*1.4+t),cos(p.x*1.2-t*.9));vec2 f=vP*12.;
 float caustic=.6*pow(.5+.5*sin(p.x*2.1+sin(p.y*1.7+t*1.3))*sin(p.y*2.3+sin(p.x*1.9-t)),3.)+.4*pow(.5+.5*sin(f.x+sin(f.y*1.3-t*1.7))*sin(f.y*1.2+sin(f.x*.9+t*1.1)),4.);
 // (uEdge: the night beach is up behind, and the pool runs lit to its rim; without it, it fades out into the dark.)
 float near=max(smoothstep(4.2,uRadius,r),.5*uEdge);
 vec3 colour=mix(vec3(0.,.16,.23),vec3(.03,.52,.58),.2+.8*near)+vec3(.35,.8,.75)*caustic*(.14+.36*near);
 float gap=6.2832/10.,da=mod(angle+gap*.5,gap)-gap*.5;vec2 q=vec2(da*r,r-uRadius-.8);colour+=vec3(.6,1.,.95)*exp(-dot(q,q)*40.)*.9*(1.-uEdge);
 float streak=.5+.5*sin(angle*9.+r*5.-uTime*9.+2.*sin(r*3.));
 colour=mix(colour,vec3(1.),uSwirl*smoothstep(uRadius+1.9,uRadius+.25,r)*smoothstep(.35,.8,streak));
 float rimGap=6.2832/14.,ra=mod(angle+rimGap*.5,rimGap)-rimGap*.5;vec2 rq=vec2(ra*r,r-uRim+.2);colour+=(vec3(.8,1.,.97)*exp(-dot(rq,rq)*90.)*1.6+vec3(.3,.8,.78)*exp(-dot(rq,rq)*7.)*.35)*uEdge;
 gl_FragColor=vec4(colour,mix(1.-smoothstep(2.2,3.9,r),1.-smoothstep(uRim-.06,uRim,r),uEdge));
}`;
const TOP_VERTEX=`
varying vec3 vWorld;
void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const TOP_FRAGMENT=`
uniform vec3 uFire,uHouse;uniform float uLock,uRadius;varying vec3 vWorld;
void main(){
 // Turned metal: fine rings cut round the pedestal, so each light lies across it as a fan through its centre (the spot
 // overhead toward the eye, the fire's orange from one side, the house's amber from the other); two raised rings by
 // its edge.
 float r=length(vWorld.xz);vec3 out_=vec3(vWorld.x,0.,vWorld.z)/max(r,1e-4),groove=vec3(-out_.z,0.,out_.x),V=normalize(cameraPosition-vWorld);
 #define FAN(L,n) pow(max(0.,1.-pow(dot(groove,normalize(L+V)),2.)),n)
 vec3 colour=vec3(.115,.105,.1)*(.9+.1*sin(r*230.));
 colour+=vec3(1.,.95,.88)*FAN(normalize(vec3(0.,1.,.12)),70.)*.5;
 colour+=vec3(1.,.47,.16)*FAN(uFire,26.)*.75+vec3(1.,.7,.4)*FAN(uHouse,26.)*.45;
 float edge=r/uRadius,ring=exp(-pow((edge-.93)/.006,2.))+exp(-pow((edge-.975)/.006,2.));
 colour=mix(colour,colour*.35,smoothstep(.9,.915,edge)*(1.-smoothstep(.985,1.,edge))*.5)+vec3(1.,.9,.8)*ring*.35;
 colour+=vec3(.1,.5,.42)*uLock*.3;
 gl_FragColor=vec4(colour,1.);
}`;
const BEAM_VERTEX=`
varying float vH;varying float vFacing;
void main(){vH=uv.y;vec4 mv=modelViewMatrix*vec4(position,1.);vFacing=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}`;
const BEAM_FRAGMENT=`
uniform float uLevel;varying float vH;varying float vFacing;
void main(){gl_FragColor=vec4(vec3(1.,.95,.86)*uLevel*pow(vFacing,1.6)*(.25+.75*vH),0.);}`;

/** The select screen's stage, around the surfer: a metal pedestal in a lit lagoon pool under a soft overhead spot, the
 * twister of whitewater every surfer arrives in, and the lock-in (a ring running out across the pedestal, SURFER
 * LOCKED written on it). `font`: the menus' display face, for the words. */
export function createSelectStage(font:string){
 const root=new T.Group();root.name='Selection stage';
 const R=SELECT_PEDESTAL_RADIUS,WARM=0xff9648,LAGOON=0x7dffd6;
 // The pedestal: a brushed top a hair under the floor that takes the shadows, a bright lip, a lit band, a dark step.
 const metal=new T.MeshStandardMaterial({color:0x100e0d,roughness:.9,metalness:0,envMapIntensity:.15});
 const disc=new T.Mesh(new T.CylinderGeometry(R,R,.12,96),metal);disc.position.y=-.062;disc.receiveShadow=true;root.add(disc);
 // (Its top, turned: shader above. The fire stands right of the wide camera and behind the stage, the house left.)
 const right=new T.Vector3(Math.cos(SELECT_CAMERA_AZIMUTH),0,-Math.sin(SELECT_CAMERA_AZIMUTH)),behind=new T.Vector3(-Math.sin(SELECT_CAMERA_AZIMUTH),0,-Math.cos(SELECT_CAMERA_AZIMUTH));
 const topUniforms={uFire:{value:right.clone().multiplyScalar(.8).addScaledVector(behind,.5).setY(.3).normalize()},uHouse:{value:right.clone().multiplyScalar(-.7).addScaledVector(behind,.6).setY(.35).normalize()},uLock:{value:0},uRadius:{value:R}};
 const top=new T.Mesh(new T.CircleGeometry(R,96),new T.ShaderMaterial({vertexShader:TOP_VERTEX,fragmentShader:TOP_FRAGMENT,uniforms:topUniforms,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));top.rotation.x=-Math.PI/2;top.position.y=-.0019;root.add(top);
 const lip=new T.Mesh(new T.TorusGeometry(R,.022,10,128),new T.MeshStandardMaterial({color:0xd8c8b0,roughness:.25,metalness:1}));lip.rotation.x=Math.PI/2;lip.position.y=-.02;root.add(lip);
 const grooves=new T.Mesh(new T.RingGeometry(R*.9,R*.915,96),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.35,depthWrite:false}));grooves.rotation.x=-Math.PI/2;grooves.position.y=-.001;root.add(grooves);
 const edge=new T.Mesh(new T.CylinderGeometry(R+.012,R+.012,.05,96,1,true),new T.MeshBasicMaterial({color:WARM,toneMapped:false}));edge.position.y=-.147;root.add(edge);
 const step=new T.Mesh(new T.CylinderGeometry(R+.24,R+.3,.16,96),new T.MeshStandardMaterial({color:0x040507,roughness:1,metalness:0,envMapIntensity:.1}));step.position.y=-.25;root.add(step);
 const uniforms={uTime:{value:0},uRise:{value:0},uFall:{value:0},uSince:{value:-1},uScale:{value:600}};
 const poolUniforms={uTime:{value:0},uSwirl:{value:0},uRadius:{value:R+.3},uEdge:{value:0},uRim:{value:SELECT_POOL_RIM}};
 const waterGeometry=new T.RingGeometry(R+.28,SELECT_POOL_RIM,96,6);waterGeometry.rotateX(-Math.PI/2);
 const water=new T.Mesh(waterGeometry,new T.ShaderMaterial({vertexShader:POOL_VERTEX,fragmentShader:POOL_FRAGMENT,uniforms:poolUniforms,transparent:true,depthWrite:false}));water.position.y=-.3;water.renderOrder=-1;root.add(water);
 // The spot's pool on the pedestal, and a faint beam down to it (added light: nothing where there is none).
 const poolCanvas=document.createElement('canvas');poolCanvas.width=poolCanvas.height=256;const pc=poolCanvas.getContext('2d')!;
 const glow=pc.createRadialGradient(128,128,0,128,128,128);glow.addColorStop(0,'rgba(255,226,190,.5)');glow.addColorStop(.6,'rgba(255,200,150,.16)');glow.addColorStop(1,'rgba(255,170,110,0)');pc.fillStyle=glow;pc.fillRect(0,0,256,256);
 const poolMap=new T.CanvasTexture(poolCanvas);poolMap.colorSpace=T.SRGBColorSpace;
 const pool=new T.Mesh(new T.CircleGeometry(R,72),new T.MeshBasicMaterial({map:poolMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.4}));pool.rotation.x=-Math.PI/2;pool.position.y=-.0015;root.add(pool);
 const beamGeometry=new T.CylinderGeometry(R*.72,.08,4.4,48,1,true);beamGeometry.rotateX(Math.PI);beamGeometry.translate(0,2.2,0);
 const beam=new T.Mesh(beamGeometry,new T.ShaderMaterial({vertexShader:BEAM_VERTEX,fragmentShader:BEAM_FRAGMENT,uniforms:{uLevel:{value:.045}},transparent:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,depthWrite:false,side:T.DoubleSide}));beam.renderOrder=1;root.add(beam);
 // The twister and its spray, and the spot flaring through its top as the surfer changes behind it.
 const sheet=new T.Mesh(new T.CylinderGeometry(1,1,1,112,56,true),new T.ShaderMaterial({vertexShader:SPOUT_VERTEX,fragmentShader:SPOUT_FRAGMENT,uniforms,transparent:true,side:T.DoubleSide}));sheet.frustumCulled=false;sheet.renderOrder=3;sheet.visible=false;root.add(sheet);
 const RIBBONS=5;
 const ribbonGeometry=new T.BufferGeometry();{
  const ACROSS=6,ALONG=90,position:number[]=[],uv:number[]=[],which:number[]=[],index:number[]=[];
  for(let r=0;r<RIBBONS;r++){const base=position.length/3;
   for(let i=0;i<=ALONG;i++)for(let j=0;j<=ACROSS;j++){position.push(0,0,0);uv.push(j/ACROSS,i/ALONG);which.push((r+.37*(r%2))/RIBBONS);}
   for(let i=0;i<ALONG;i++)for(let j=0;j<ACROSS;j++){const a=base+i*(ACROSS+1)+j,b=a+ACROSS+1;index.push(a,a+1,b,a+1,b+1,b);}
  }
  ribbonGeometry.setAttribute('position',new T.Float32BufferAttribute(position,3));ribbonGeometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));ribbonGeometry.setAttribute('aRibbon',new T.Float32BufferAttribute(which,1));ribbonGeometry.setIndex(index);
 }
 const ribbons=new T.Mesh(ribbonGeometry,new T.ShaderMaterial({vertexShader:RIBBON_VERTEX,fragmentShader:RIBBON_FRAGMENT,uniforms,transparent:true,depthWrite:false,side:T.DoubleSide}));ribbons.frustumCulled=false;ribbons.renderOrder=4;ribbons.visible=false;root.add(ribbons);
 const COUNT=5200,seeds=new Float32Array(COUNT*4);let s=7;const random=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let i=0;i<seeds.length;i++)seeds[i]=random();
 const sprayGeometry=new T.BufferGeometry();sprayGeometry.setAttribute('position',new T.BufferAttribute(new Float32Array(COUNT*3),3));sprayGeometry.setAttribute('aSeed',new T.BufferAttribute(seeds,4));
 const spray=new T.Points(sprayGeometry,new T.ShaderMaterial({vertexShader:SPRAY_VERTEX,fragmentShader:SPRAY_FRAGMENT,uniforms,transparent:true,depthWrite:false}));spray.frustumCulled=false;spray.renderOrder=5;spray.visible=false;root.add(spray);
 const flareCanvas=document.createElement('canvas');flareCanvas.width=flareCanvas.height=256;const fc=flareCanvas.getContext('2d')!;
 const core=fc.createRadialGradient(128,128,0,128,128,128);core.addColorStop(0,'rgba(255,255,255,1)');core.addColorStop(.12,'rgba(235,246,255,.75)');core.addColorStop(.45,'rgba(190,225,255,.16)');core.addColorStop(1,'rgba(190,225,255,0)');fc.fillStyle=core;fc.fillRect(0,0,256,256);
 const flareMap=new T.CanvasTexture(flareCanvas);flareMap.colorSpace=T.SRGBColorSpace;
 const flare=new T.Sprite(new T.SpriteMaterial({map:flareMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,opacity:0}));flare.position.y=2.1;flare.scale.setScalar(1.8);flare.renderOrder=6;flare.visible=false;root.add(flare);
 // Locked in: a ring running out to the pedestal's edge, and the words on it, facing the camera's side.
 const ring=new T.Mesh(new T.RingGeometry(.9,1,128),new T.MeshBasicMaterial({color:LAGOON,toneMapped:false,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.002;ring.visible=false;root.add(ring);
 const wordsCanvas=document.createElement('canvas');wordsCanvas.width=1024;wordsCanvas.height=256;const wordsMap=new T.CanvasTexture(wordsCanvas);wordsMap.colorSpace=T.SRGBColorSpace;wordsMap.anisotropy=8;
 function write(){
  const ctx=wordsCanvas.getContext('2d')!;ctx.clearRect(0,0,1024,256);ctx.font=`400 70px ${font}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  try{(ctx as CanvasRenderingContext2D&{letterSpacing:string}).letterSpacing='6px';}catch{}
  // (A glow under them, then the letters, a stroke heavier than the face is cut.)
  // (Drawn tall: lying on the pedestal under a low camera, they read at their true height, as road markings do.)
  ctx.save();ctx.scale(1,2.6);ctx.shadowColor='rgba(125,255,214,.9)';ctx.shadowBlur=22;ctx.fillStyle=ctx.strokeStyle='#fffaf2';ctx.fillText('SURFER LOCKED',512+4,50);
  ctx.shadowBlur=0;ctx.lineWidth=3.5;ctx.strokeText('SURFER LOCKED',512+4,50);ctx.fillText('SURFER LOCKED',512+4,50);ctx.restore();wordsMap.needsUpdate=true;
 }
 write();try{void document.fonts.load(`400 70px ${font}`).then(write);}catch{}
 const words=new T.Mesh(new T.PlaneGeometry(1.46,.53),new T.MeshBasicMaterial({map:wordsMap,toneMapped:false,transparent:true,opacity:0,depthWrite:false}));words.visible=false;root.add(words);
 const warm=new T.Color(WARM),lagoon=new T.Color(LAGOON);
 return {root,
  /** The words lie on the pedestal in front of the board as the camera at this bearing sees it (a little to its right:
   * the athlete stands left of the screen's centre), reading upright from there. */
  face(azimuth:number){words.rotation.set(-Math.PI/2,azimuth,0,'YXZ');words.position.set(Math.sin(azimuth)*.56+Math.cos(azimuth)*.14,.003,Math.cos(azimuth)*.56-Math.sin(azimuth)*.14);},
  /** `clock`: the stage's running time (the pool); `age`/`since`: seconds since the spout began and since the swap
   * behind it (-1 before), with `rise`/`fall` from select-show.ts; `drop`: the lock-in's drop to the feet, 0 to 1;
   * `pixels`: the canvas's height in device pixels with the camera's vertical field of view in radians, for the spray;
   * `open`: the night beach is up behind (select-backdrop.ts). */
  update(o:{open:boolean;clock:number;age:number;since:number;rise:number;fall:number;drop:number;pixels:number;fov:number}){
   const wet=o.rise>0;sheet.visible=ribbons.visible=wet&&o.fall<1;spray.visible=wet;
   uniforms.uTime.value=o.age;uniforms.uRise.value=o.rise;uniforms.uFall.value=o.fall;uniforms.uSince.value=o.since;uniforms.uScale.value=o.pixels*.5/Math.tan(o.fov/2);
   poolUniforms.uTime.value=o.clock;poolUniforms.uEdge.value=o.open?1:0;poolUniforms.uSwirl.value=wet?o.rise*(1-o.fall):0;
   const flash=wet?Math.max(0,(o.rise-.7)/.3)*Math.max(0,1-o.fall/.4):0;flare.visible=flash>0;(flare.material as T.SpriteMaterial).opacity=.95*flash;
   ring.visible=words.visible=o.drop>0;
   // One ring out to the edge as the camera drops; the band and the pedestal's top light as it arrives, the words landing.
   const run=Math.min(1,o.drop*1.25);ring.scale.setScalar(.35+.81*run);(ring.material as T.MeshBasicMaterial).opacity=Math.sin(run*Math.PI)**.6*(o.drop>0?1:0);
   (edge.material as T.MeshBasicMaterial).color.copy(warm).lerp(lagoon,o.drop);(pool.material as T.MeshBasicMaterial).opacity=.4+.2*o.drop;topUniforms.uLock.value=o.drop;
   (words.material as T.MeshBasicMaterial).opacity=Math.min(1,o.drop*1.8);words.scale.setScalar(1.3-.3*Math.min(1,o.drop*1.5));
  },
  dispose(){for(const mesh of [disc,top,lip,grooves,edge,step,water,pool,beam,sheet,ribbons,spray,ring,words]){mesh.geometry.dispose();(mesh.material as T.Material).dispose();}flare.material.dispose();poolMap.dispose();flareMap.dispose();wordsMap.dispose();},
 };
}
