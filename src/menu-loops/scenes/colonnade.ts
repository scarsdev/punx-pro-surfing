import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {canvasTexture,skyEnvironment,sunLight,loopSin,type BuildContext,type LoopScene} from '../kit';
import {roundedBlock,withUv,plasterMaterial} from './forms';

/**
 * An open pavilion of lavender-white mosaic columns standing in a shallow
 * turquoise pool that spills over an infinity edge into a violet sea. Tiled
 * beams frame the sky; pale cracked paving and long column shadows in the
 * foreground. The camera trucks sideways exactly one column spacing (SPACING)
 * per loop; columns, beams, paving, pool tiles, ripples and shadows all repeat
 * every SPACING metres along x, so the loop is seamless.
 */
const SPACING=6;
/** Mosaic texture period (m): 16 tiles of ~4.7 cm; divides SPACING. */
const MOSAIC=.75;

function mosaicTexture(){
 return canvasTexture(512,512,g=>{
  const r=rng(41);
  g.fillStyle='#cfcadb';g.fillRect(0,0,512,512);
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
   const v=r(),l=232+v*20,tint=r()<.12?-12:0;
   g.fillStyle=`rgb(${l-4+tint|0},${l+tint|0},${Math.min(255,l+10)|0})`;
   g.fillRect(x*32+2,y*32+2,28,28);
   g.fillStyle='rgba(255,255,255,.18)';g.fillRect(x*32+3,y*32+3,26,6);
  }
 });
}

/** Seamless cracked flagstones (torus-wrapped Voronoi) covering 3 m x 3 m. */
function pavingTexture(size=1024){
 const r=rng(77),N=7,pts:[number,number,number][]=[];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++)pts.push([(i+.15+r()*.7)/N,(j+.15+r()*.7)/N,r()]);
 const crack=rng(91);const cracks:[number,number,number,number][]=[];
 for(let k=0;k<26;k++){const x=crack(),y=crack(),a=crack()*Math.PI*2,l=.03+crack()*.08;cracks.push([x,y,x+Math.cos(a)*l,y+Math.sin(a)*l]);}
 return canvasTexture(size,size,g=>{
  const img=g.createImageData(size,size),d=img.data,nr=rng(5);
  for(let py=0;py<size;py++)for(let px=0;px<size;px++){
   // Warp the lookup (periodic sines) so the stone edges wander like real flags.
   const u=px/size+.012*Math.sin(py/size*Math.PI*2*5+1.3)+.006*Math.sin(px/size*Math.PI*2*11),v=py/size+.012*Math.sin(px/size*Math.PI*2*4+.4)+.006*Math.sin(py/size*Math.PI*2*13);let d1=9,d2=9,id=0;
   for(const [x,y,c] of pts)for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){
    const dx=u-(x+ox),dy=v-(y+oy),dd=dx*dx+dy*dy;
    if(dd<d1){d2=d1;d1=dd;id=c;}else if(dd<d2)d2=dd;
   }
   const edge=Math.sqrt(d2)-Math.sqrt(d1);
   const grout=Math.min(1,Math.max(0,(edge-.0016)/.005));
   const n=(nr()-.5)*12,tone=222+id*22+n;
   const bevel=Math.min(1,Math.max(0,(edge-.004)/.03));
   const k=(.72+.28*grout)*(.9+.1*bevel);
   const i=(py*size+px)*4;d[i]=tone*k;d[i+1]=(tone-4)*k;d[i+2]=(tone-2+id*6)*k;d[i+3]=255;
  }
  g.putImageData(img,0,0);
  g.strokeStyle='rgba(120,110,120,.55)';g.lineWidth=1.6;
  for(const [x0,y0,x1,y1] of cracks)for(const ox of [-1,0,1])for(const oy of [-1,0,1]){
   g.beginPath();g.moveTo((x0+ox)*size,(y0+oy)*size);
   const mx=(x0+x1)/2+(crack()-.5)*.02,my=(y0+y1)/2+(crack()-.5)*.02;g.lineTo((mx+ox)*size,(my+oy)*size);g.lineTo((x1+ox)*size,(y1+oy)*size);g.stroke();
  }
 });
}

function poolTileTexture(){
 return canvasTexture(512,512,g=>{
  const r=rng(13);g.fillStyle='#bfd8e0';g.fillRect(0,0,512,512);
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){const l=232+r()*20;g.fillStyle=`rgb(${l-10|0},${l|0},${Math.min(255,l+6)|0})`;g.fillRect(x*32+2,y*32+2,28,28);}
 });
}

/** Fluted column on a moulded base with an echinus capital; UVs wrap whole
 * mosaic tiles around and along it. Returns geometry with its base at y=0. */
function columnGeometry(){
 const prof:[number,number][]=[ // (y, radius)
  [0,.52],[.04,.54],[.09,.52],[.13,.46],[.16,.42],[.2,.44],[.25,.46],[.3,.42],[.34,.385],[.4,.37],
  [3.95,.33],[4,.355],[4.06,.355],[4.1,.34],[4.22,.37],[4.34,.44],[4.42,.51],[4.46,.53]];
 const SHAFT0=.42,SHAFT1=3.95,FLUTES=20,SEG=160,Nu=4;
 const ys:number[]=[];for(let i=0;i<prof.length-1;i++){const [y0]=prof[i],[y1]=prof[i+1],n=Math.max(1,Math.ceil((y1-y0)/.04));for(let k=0;k<n;k++)ys.push(y0+(y1-y0)*k/n);}ys.push(prof[prof.length-1][0]);
 const rAt=(y:number)=>{for(let i=0;i<prof.length-1;i++)if(y<=prof[i+1][0]){const t=(y-prof[i][0])/(prof[i+1][0]-prof[i][0]||1);return prof[i][1]+(prof[i+1][1]-prof[i][1])*t;}return prof[prof.length-1][1];};
 const pos:number[]=[],uv:number[]=[],col:number[]=[],idx:number[]=[];
 for(const y of ys){
  const R=rAt(y),fl=y>SHAFT0&&y<SHAFT1?Math.min(1,(y-SHAFT0)/.06,(SHAFT1-y)/.06):0;
  const band=y>2.85&&y<3.7?1:0;
  for(let j=0;j<=SEG;j++){
   const a=j/SEG*Math.PI*2,c=.5+.5*Math.cos(a*FLUTES),r=R*(1-.045*fl*c*c);
   pos.push(Math.cos(a)*r,y,Math.sin(a)*r);
   uv.push(j/SEG*Nu,y/MOSAIC*(band?2:1));
   const k=band?.94:1;col.push(k,k*.97,k);
  }
 }
 const W=SEG+1;
 for(let i=0;i<ys.length-1;i++)for(let j=0;j<SEG;j++){const a=i*W+j,b=a+1,c=a+W,d=c+1;idx.push(a,c,b,b,c,d);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
 g.setIndex(idx);g.computeVertexNormals();
 return g;
}

/** Soft flowing cirrus/stratus streaks painted on a camera-centred dome, lit
 * warm on the sun side and turning pink-magenta toward the horizon. They
 * churn on a closed loop through noise space. */
function cloudLayer(time:{value:number},loop:number,sunDir:T.Vector3){
 const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,transparent:true,
  uniforms:{uTime:time,uLoop:{value:loop},uSun:{value:sunDir},
   uLit:{value:new T.Color(1.9,1.75,1.7)},uShade:{value:new T.Color(.42,.42,.85)},uPinkLit:{value:new T.Color(1.9,.85,1.2)},uPinkShade:{value:new T.Color(.62,.3,.72)}},
  vertexShader:/* glsl */`varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader:/* glsl */`
   uniform float uTime,uLoop;uniform vec3 uSun,uLit,uShade,uPinkLit,uPinkShade;varying vec3 vDir;
   float h2(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
   float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
   float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(3.1,1.7);a*=.5;}return s;}
   float field(vec2 p,vec2 w){
    vec2 q=p+vec2(fbm(p*.7+w),fbm(p*.7+vec2(5.2,1.3)-w))*1.4;
    return fbm(q*vec2(.55,1.7));
   }
   void main(){
    vec3 d=normalize(vDir);
    if(d.y<.002){gl_FragColor=vec4(0.);return;}
    float ph=6.2831853*uTime/uLoop;vec2 w=vec2(cos(ph),sin(ph))*.12;
    vec2 p=d.xz/(d.y+.08)*1.25;
    float c=.5,s=.866;p=mat2(c,-s,s,c)*p;
    float f=field(p,w);
    vec2 sp=normalize(uSun.xz+1e-4);sp=mat2(c,-s,s,c)*sp;
    float fl=field(p+sp*.18,w);
    float hor=1.-smoothstep(.03,.32,d.y);
    float cover=mix(.55,.37,hor);
    float a=smoothstep(cover,cover+.2,f)*smoothstep(.0,.05,d.y);
    a*=mix(.85,1.,hor);
    float lit=clamp(.55+(f-fl)*5.,0.,1.);
    vec3 cl=mix(mix(uShade,uLit,lit),mix(uPinkShade,uPinkLit,lit),hor);
    float sunK=pow(max(dot(d,uSun),0.),6.);
    cl+=uLit*sunK*.6*lit;
    gl_FragColor=vec4(cl*a,a);
   }`,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor});
 const mesh=new T.Mesh(new T.SphereGeometry(1700,64,32),material);mesh.frustumCulled=false;mesh.renderOrder=-999;
 return mesh;
}

export async function colonnade(ctx:BuildContext):Promise<LoopScene>{
 const duration=10,fps=24;
 const scene=new T.Scene();
 const sunDir=new T.Vector3(-.62,.58,-.53).normalize(),sunColor=new T.Color(1,.86,.74);
 const sky=createSky({
  zenith:new T.Color(.025,.06,.33),mid:new T.Color(.08,.17,.7),horizon:new T.Color(.36,.22,.92),glow:new T.Color(1.05,.3,.78),glowHeight:.07,below:new T.Color(.15,.08,.4),
  sunDir,sunColor:new T.Color(40,32,26),sunSize:.014,showSun:true,sunAura:.3,sunHalo:.1,
 },ctx.time,duration);
 scene.add(sky.mesh);
 const clouds=cloudLayer(ctx.time,duration,sunDir);scene.add(clouds);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.7;

 const camera=new T.PerspectiveCamera(56,16/9,.05,5000);

 const LEVEL=0,DEPTH=.55,DECK=.12,EDGE_Z=-2.3,INF_Z=-18;
 const ROWS=[2.6,-3.6,-9.6];
 const spectrum=waveSpectrum({seed:64,tile:3,loop:duration,minCycles:1,maxCycles:14,slope:.13,speed:.42,direction:Math.PI*.3,spread:1});
 const caustics=createCaustics(spectrum,ctx.time,{depth:DEPTH,sunDir,size:1024,grid:440,dispersion:.014,maxGain:40});
 const absorb=new T.Vector3(.55,.085,.05);
 const cu=causticUniforms(caustics,LEVEL,{absorb,blur:1});
 const X0=-48,X1=54;

 // Pool floor (white-aqua mosaic) up to the infinity edge, then the deep sea bed.
 const poolTex=poolTileTexture();poolTex.repeat.set(1,1);
 const worldUv=(g:T.BufferGeometry,period:number,axes:'xz'|'xy'|'zy')=>{const p=g.attributes.position,uv:number[]=[];for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(axes==='xz')uv.push(x/period,-z/period);else if(axes==='xy')uv.push(x/period,y/period);else uv.push(z/period,y/period);}g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return g;};
 const floorMat=withCaustics(new T.MeshStandardMaterial({map:poolTex,color:new T.Color(.95,1,1),roughness:.5}),cu);
 const poolFloor=new T.Mesh(worldUv(new T.PlaneGeometry(X1-X0,EDGE_Z-INF_Z+1).rotateX(-Math.PI/2).translate((X0+X1)/2,-DEPTH,(EDGE_Z+INF_Z)/2),.75,'xz'),floorMat);
 poolFloor.receiveShadow=true;scene.add(poolFloor);
 // Infinity edge: a thin tiled lip just under the surface, the wall dropping away beyond.
 const lipMat=withCaustics(new T.MeshStandardMaterial({map:poolTex,color:new T.Color(.9,.95,1),roughness:.45}),cu);
 const lip=new T.Mesh(worldUv(new T.BoxGeometry(X1-X0,DEPTH+.0-.02,.3).translate((X0+X1)/2,-DEPTH/2-.01,INF_Z),.75,'xy'),lipMat);scene.add(lip);
 const seaBed=new T.Mesh(new T.PlaneGeometry(4000,4000).rotateX(-Math.PI/2).translate(0,-40,-2000),new T.MeshBasicMaterial({color:0x000000}));scene.add(seaBed);

 // Deck paving with a rounded coping along the pool edge.
 const paveTex=pavingTexture();
 const paveMat=new T.MeshStandardMaterial({map:paveTex,bumpMap:paveTex,bumpScale:1.2,color:new T.Color(1,.97,.98),roughness:.82});
 const deck=new T.Mesh(worldUv(new T.PlaneGeometry(X1-X0,12).rotateX(-Math.PI/2).translate((X0+X1)/2,DECK,EDGE_Z+6),3,'xz'),paveMat);deck.receiveShadow=true;scene.add(deck);
 const mosaic=mosaicTexture();
 const tileMat=withCaustics(plasterMaterial(mosaic,{color:new T.Color(.86,.9,1),scale:1/MOSAIC,bump:.45,bumpFade:16,contrast:1,mean:.8,roughness:.35,key:'mosaic'}),causticUniforms(caustics,LEVEL,{absorb,reflect:.08,blur:1}));
 const coping=new T.Mesh(withUv(roundedBlock(new T.Vector3(X1-X0,.26,.36),.09,.08).translate((X0+X1)/2,DECK-.1,EDGE_Z)),tileMat);coping.receiveShadow=coping.castShadow=true;scene.add(coping);
 const deckWall=new T.Mesh(withUv(new T.BoxGeometry(X1-X0,DEPTH+DECK,.3).translate((X0+X1)/2,(DECK-DEPTH)/2,EDGE_Z-.06)),tileMat);deckWall.receiveShadow=true;scene.add(deckWall);

 // Columns on square plinths (in the pool) or straight on the deck, beams over each row and across.
 const colGeo=columnGeometry();
 const colMap=mosaic.clone();colMap.needsUpdate=true;
 const colMat=withCaustics(new T.MeshStandardMaterial({map:colMap,bumpMap:colMap,bumpScale:.8,color:new T.Color(.86,.9,1),roughness:.35,vertexColors:true}),causticUniforms(caustics,LEVEL,{absorb,blur:1}));
 const PLINTH_TOP=.3,COL_H=4.46,ABACUS=.24,BEAM_H=.72;
 const beamY=PLINTH_TOP+COL_H+ABACUS;
 // Paved piers carry the front row out into the pool.
 const PIER=new T.Vector3(2.5,DEPTH+DECK+.02,2.6);
 const pierGeo=withUv(roundedBlock(PIER,.09,.08).translate(0,(DECK-.004)-PIER.y/2,-.1));
 const pierTop=new T.PlaneGeometry(PIER.x-.16,PIER.z-.16).rotateX(-Math.PI/2).translate(0,DECK,-.1);
 const plinthGeo=withUv(roundedBlock(new T.Vector3(1.2,PLINTH_TOP+DEPTH+.05,1.2),.06,.08).translate(0,(PLINTH_TOP-DEPTH-.05)/2,0));
 const abacusGeo=withUv(roundedBlock(new T.Vector3(1.14,ABACUS,1.14),.04,.06).translate(0,ABACUS/2,0));
 for(const z of ROWS){
  const inPool=z<EDGE_Z,onPier=z===ROWS[1];
  for(let x=X0+0;x<=X1;x+=SPACING){
   const base=inPool&&!onPier?PLINTH_TOP:DECK;
   const c=new T.Mesh(colGeo,colMat);c.position.set(x,base,z);c.castShadow=c.receiveShadow=true;scene.add(c);
   const ab=new T.Mesh(abacusGeo,tileMat);ab.position.set(x,base+COL_H,z);ab.castShadow=ab.receiveShadow=true;scene.add(ab);
   if(onPier){const b=new T.Mesh(pierGeo,tileMat);b.position.set(x,0,z);b.castShadow=b.receiveShadow=true;scene.add(b);const tp=new T.Mesh(worldUv(pierTop.clone().translate(x,0,z),3,'xz'),paveMat);tp.receiveShadow=true;scene.add(tp);}
   else if(inPool){const p=new T.Mesh(plinthGeo,tileMat);p.position.set(x,0,z);p.castShadow=p.receiveShadow=true;scene.add(p);}
  }
  // Beams don't cast: their long low-sun shadows would stripe the whole pool.
  const beam=new T.Mesh(withUv(roundedBlock(new T.Vector3(X1-X0,BEAM_H,.92),.05,.12).translate((X0+X1)/2,beamY+BEAM_H/2,z)),tileMat);beam.receiveShadow=true;scene.add(beam);
 }
 const crossLen=ROWS[0]-ROWS[ROWS.length-1]+1.05;
 const crossGeo=withUv(roundedBlock(new T.Vector3(.84,BEAM_H*.92,crossLen),.05,.12).translate(0,beamY+BEAM_H*.46,(ROWS[0]+ROWS[ROWS.length-1])/2));
 for(let x=X0;x<=X1;x+=SPACING){const b=new T.Mesh(crossGeo,tileMat);b.position.x=x;b.receiveShadow=true;scene.add(b);}

 const light=sunLight(sunDir,sunColor,4.6,new T.Vector3(),22,4096);scene.add(light,light.target);
 // Light bounced up off the bright pool and paving.
 scene.add(new T.HemisphereLight(new T.Color(.02,.02,.04),new T.Color(.75,.95,1),.6));

 // Water sparkle from a lower, more frontal sun than the key light, so the
 // glints dance across the pool instead of falling below the frame.
 const glintSun=new T.Vector3(-.45,.3,-.84).normalize();
 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.04,.03,.32),refraction:.025,mirrorDistort:.03,glint:25,glintPower:2600,sheen:.9,sheenPower:200,glintSpread:0,
  reflectivity:.25,reflectTint:new T.Color(.62,.7,1.1),glitter:{size:.025,tilt:.4,amount:.05,intensity:90,power:2400},glitterWrap:true},{dir:glintSun,color:new T.Color(1,.9,.8)});
 const surface=new T.Mesh(new T.PlaneGeometry(6000,6000).rotateX(-Math.PI/2),water);scene.add(surface);

 return {duration,fps,scene,camera,water:{meshes:[surface],level:LEVEL,materials:[water]},caustics:[caustics],
  post:{exposure:1.05,bloom:.07,stars:.5,starThreshold:3,starLength:.25,halation:.45,softFocus:.3,saturation:1.4,split:.06,haze:0,vignette:.3,aberration:.0022},
  update(t){
   const x=SPACING*(.5+t/duration);
   camera.position.set(x,1.5+.04*loopSin(t,duration,1,.5),.9);
   camera.lookAt(x+1.2,1.5+12*Math.tan(3*Math.PI/180)+.06*loopSin(t,duration,1,1.4),-12);
   sky.mesh.position.copy(camera.position);clouds.position.copy(camera.position);
   const focus=new T.Vector3(x,0,-4);
   light.target.position.copy(focus);light.position.copy(focus).addScaledVector(sunDir,44);light.target.updateMatrixWorld();
  }};
}
