import * as THREE from 'three';
import {createLineupWindow,LINEUP_WINDOW_GLSL,type LineupWindow} from './lineup-window';
import {followLight} from './effect-light';
import {foamRadianceGLSL} from './foam';

/**
 * The whitewater of the lineup's waves (lineup-waves.ts): the broken water behind each one's pocket, as a
 * long point's set shows it from the beach. A tall, lumpy white wall where the lip lands, a plume thrown
 * up and shoreward off it, then a white bore with a ragged top back up the point. Billows like the ridden
 * wave's (whitewater.ts), but bigger and far fewer (1,600 a wave, not 24,000), and moved on the GPU: each
 * frame only the wave's broken section is described, per column of its mesh (`anchors`: the bore's front,
 * its top and its back, the barrel's depth there, the wave's height and how strongly it is breaking).
 */
export const LINEUP_BILLOWS=1600;
/** Rows per wave in `anchors`: the bore's front (u .19), top (u 3/7) and back (u .6). */
export const ANCHOR_ROWS=3;
/** The (fractional) column of a wave's mesh a billow so far behind the lip's landing (4 m behind the
 * pocket) rides on: crestSampleX (wave-detail.ts) inverted. The billows' shader does the same. */
export function billowColumn(behind:number,nx:number){
 const f=-behind;
 return Math.min(nx-.001,Math.max(0,(f>=-64?.15+.7*(f+64)/160:.15*(f+600)/536)*nx));
}

/** `clearWindow`: the beach cameras' clear window round the rider (lineup-window.ts). */
export function createLineupWhitewater(waves:number,nx:number,foamTint:{value:THREE.Color},clearWindow?:LineupWindow){
 const columns=nx+1,anchors=new Float32Array(columns*waves*ANCHOR_ROWS*4);
 const texture=new THREE.DataTexture(anchors,columns,waves*ANCHOR_ROWS,THREE.RGBAFormat,THREE.FloatType);
 texture.minFilter=texture.magFilter=THREE.NearestFilter;texture.needsUpdate=true;
 const count=waves*LINEUP_BILLOWS,point=new Float32Array(count*3),seed=new Float32Array(count*4);
 const random=(n:number)=>{const v=Math.sin(n*127.1+17.7)*43758.5453;return v-Math.floor(v);};
 for(let k=0;k<waves;k++)for(let j=0;j<LINEUP_BILLOWS;j++){
  const i=k*LINEUP_BILLOWS+j,f=j/LINEUP_BILLOWS,r=random(i*4+1);
  // Lumps along the whole broken bore's top (thinning back up the point), billows tumbling off it (dense by
  // the pocket) and the plume where the lip lands.
  const kind=f<.42?0:f<.74?1:2;
  const behind=kind===0?-2+602*Math.pow(r,1.6):kind===1?-1+301*Math.pow(r,2.2):-1+46*Math.pow(r,1.5);
  point.set([k,behind,kind],i*3);
  seed.set([random(i*4+2),r,random(i*4+3),random(i*4+4)],i*4);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(point,3));
 geometry.setAttribute('billowSeed',new THREE.BufferAttribute(seed,4));
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
  uniforms:{anchors:{value:texture},waveOn:{value:new Array<number>(waves).fill(0)},foamTime:{value:0},pixelScale:{value:700},foamTint,...(clearWindow??createLineupWindow())},
  defines:{WAVES:waves,NX:nx.toFixed(1)},
  vertexShader:`uniform sampler2D anchors;uniform float waveOn[WAVES];uniform float foamTime,pixelScale;
 attribute vec4 billowSeed;varying float opacity;varying float seed;varying vec3 ghostAt;
 float sm(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
 void main(){
  int k=int(position.x+.5);float behind=position.y,kind=position.z;
  // This billow's column of the wave's mesh (as billowColumn).
  float f=-behind;
  float c=clamp((f>=-64.?.15+.7*(f+64.)/160.:.15*(f+600.)/536.)*NX,0.,NX-.001);
  int i=int(c);float bl=c-float(i);int row=k*${ANCHOR_ROWS};
  vec4 F=mix(texelFetch(anchors,ivec2(i,row),0),texelFetch(anchors,ivec2(i+1,row),0),bl);
  vec4 T=mix(texelFetch(anchors,ivec2(i,row+1),0),texelFetch(anchors,ivec2(i+1,row+1),0),bl);
  vec4 B=mix(texelFetch(anchors,ivec2(i,row+2),0),texelFetch(anchors,ivec2(i+1,row+2),0),bl);
  float strength=F.w*waveOn[k],H=T.w,depth=B.w,closure=max(4.,depth*.9);
  opacity=0.;seed=billowSeed.y;
  if(strength<=.001||H<=.01){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
  // As whitewaterEnergy (wave.ts): explosive at the landing, settling over 80 m.
  float impact=sm(0.,20.,behind),settling=sm(20.,80.,behind);
  float spray=1.65-.65*impact-.8*settling,roller=1.3-.3*impact-.3*settling;
  float collapsed=sm(depth,depth+closure,behind),coat=sm(depth*.45,depth+closure,behind);
  vec3 land=mix(T.xyz,F.xyz,collapsed);
  float a=billowSeed.x,q=billowSeed.z,v=billowSeed.w;
  vec3 p;float size,alpha;
  if(kind<.5){
   // The broken bore's ragged top: lumps of white water over its upper face and crest.
   float age=fract(foamTime*.45+a),roll=age*6.283+q*6.283;
   vec3 base=q<.8?mix(F.xyz,T.xyz,.35+.65*q/.8):mix(T.xyz,B.xyz,(q-.8)/.2);
   float extent=H*(.15+.19*v)*(.6+.4*roller/1.3);
   // (Out of the water's surface: shoreward on the face, up on top, seaward down the back.)
   vec3 away=normalize(vec3(0.,1.,q<.8?.9*(1.-q/.8):-.9*(q-.8)/.2));
   p=base+vec3(-age*H*.12,0.,.25*extent*cos(roll))+away*extent*(.3+.3*sin(roll));
   size=extent*(2.4+.9*v);
   alpha=coat*(.7+.2*sin(roll));
  }else if(kind<1.5){
   // Billows tumbling shoreward off the top: the rolling foam ball, high by the pocket, lower farther back.
   float age=fract(foamTime*1.05+a),roll=age*6.283+q*6.283;
   float radius=H*(.1+.24*v)*(.35+.65*sm(-1.,8.,behind))*sqrt(roller);
   p=land+vec3(-age*H*.13,radius*(1.+sin(roll))+.22*H*age*(1.-.5*collapsed),.08+radius*(1.+cos(roll))+H*age*.6*(1.-.6*collapsed));
   size=H*(.14+.2*v)*(.7+.5*age)*(1.+.5*collapsed);
   alpha=.8*roller/1.3*pow(sin(3.1416*age),.65)*sm(-.25,.25,behind);
  }else{
   // The plume: the lip's landing throws white water up and shoreward, a soft cloud that spreads as it falls.
   float age=fract(foamTime*.7+a);
   float rise=H*4.2*age*(1.-age)*sqrt(spray/1.65)*(.6+.7*v);
   p=land+vec3(-age*H*.3*q,rise,.1+H*age*(.45+.8*v));
   size=H*(.26+.34*v)*(.6+1.1*age);
   alpha=.85*sqrt(spray/1.65)*pow(sin(3.1416*age),.6)*(1.-sm(26.,45.,behind))*sm(-.5,.5,behind);
  }
  opacity=min(1.,alpha*strength);
  vec4 view=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*view;
  ghostAt=vec3(gl_Position.xy/gl_Position.w,-view.z);
  gl_PointSize=clamp(size*pixelScale/max(.5,-view.z),1.,160.);
  // (A billow under a pixel fades rather than sparkling.)
  opacity*=sm(.5,2.5,size*pixelScale/max(.5,-view.z));
 }`,
  fragmentShader:`varying float opacity;varying float seed;varying vec3 ghostAt;uniform float foamTime;uniform vec3 foamTint;
 ${LINEUP_WINDOW_GLSL}
 ${foamRadianceGLSL}
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.||opacity<=.002)discard;
  float angle=seed*6.283+foamTime*(.3+.4*seed);float c=cos(angle),s=sin(angle);
  vec2 uv=mat2(c,-s,s,c)*p;
  float lump=noise(uv*3.+seed*91.),detail=noise(uv*9.+seed*53.);
  float edge=1.-smoothstep(.42,1.,r+(lump-.5)*.4);
  vec3 n=normalize(vec3(p.x,-p.y,sqrt(max(.01,1.-r*r))));
  float shade=clamp(.2+.6*clamp(dot(n,normalize(vec3(-.4,.65,.65))),0.,1.)+.2*lump,0.,1.);
  // (Inside the beach cameras' window round the rider, a billow in front of him clears as a whole.)
  gl_FragColor=vec4(foamRadiance(shade,detail,foamTint),edge*(.6+.4*smoothstep(.15,.65,detail))*opacity*ghostWindowAlpha(ghostAt.xy,ghostAt.z));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 followLight(material);
 const mesh=new THREE.Points(geometry,material);mesh.name='Lineup whitewater';mesh.frustumCulled=false;mesh.renderOrder=1;
 return {mesh,material,anchors,texture,
  /** Show or hide wave k's billows (its mesh's visibility). */
  show(k:number,on:boolean){material.uniforms.waveOn.value[k]=on?1:0;},
  update(time:number,pixelScale:number){material.uniforms.foamTime.value=time;material.uniforms.pixelScale.value=pixelScale;},
  dispose(){geometry.dispose();material.dispose();texture.dispose();mesh.removeFromParent();}};
}
