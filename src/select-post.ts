import * as T from 'three';

const VERTEX=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
/** What glows: the frame's brightest parts (the pool's lights, the house's lamps, the lit rims on the surfer), at a quarter size. */
const BRIGHT=`
uniform sampler2D map;uniform vec2 uTexel;varying vec2 vUv;
void main(){
 vec3 c=(texture2D(map,vUv+uTexel*vec2(-1.,-1.)).rgb+texture2D(map,vUv+uTexel*vec2(1.,-1.)).rgb+texture2D(map,vUv+uTexel*vec2(-1.,1.)).rgb+texture2D(map,vUv+uTexel).rgb)*.25;
 gl_FragColor=vec4(c*smoothstep(.72,1.,max(c.r,max(c.g,c.b)))*(1.-.75*smoothstep(.0,.25,c.r-c.b)*step(c.b,c.g)),1.);
}`;
const BLUR=`
uniform sampler2D map;uniform vec2 uStep;varying vec2 vUv;
void main(){
 vec3 c=texture2D(map,vUv).rgb*.227;
 c+=(texture2D(map,vUv+uStep*1.385).rgb+texture2D(map,vUv-uStep*1.385).rgb)*.316;
 c+=(texture2D(map,vUv+uStep*3.231).rgb+texture2D(map,vUv-uStep*3.231).rgb)*.07;
 gl_FragColor=vec4(c,1.);
}`;
/** The finished frame: the glow laid back over it, a film grade (cool shadows, warm lights, a little more contrast), the
 * corners drawn down, a breath of grain. */
const FINISH=`
uniform sampler2D map,glow;uniform float uTime,uAspect;varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
 vec3 c=texture2D(map,vUv).rgb+texture2D(glow,vUv).rgb*.6;
 float l=dot(c,vec3(.3,.59,.11));
 c=mix(c,c*c*(3.-2.*c),.3);
 c*=mix(vec3(.9,.98,1.1),vec3(1.05,1.,.94),smoothstep(.1,.75,l));
 vec2 q=(vUv-.5)*vec2(min(uAspect,1.6)/1.6,1.);
 c*=1.-.42*smoothstep(.34,.82,length(q));
 c+=(hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022;
 gl_FragColor=vec4(c,1.);
}`;

/** The select stage's lens (user, Nov 2026: "can we improve our models to be better like the reference" — the look pass):
 * the drawn frame is taken back off the canvas, its lights are given a glow, and it is graded and vignetted like the
 * concept clip. Only for the night stage, whose frame is whole (no page showing through it). */
export function createSelectPost(renderer:T.WebGLRenderer){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1),size=new T.Vector2();
 const options={depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
 const a=new T.WebGLRenderTarget(1,1,options),b=new T.WebGLRenderTarget(1,1,options);
 let frame:T.FramebufferTexture|undefined;
 const pass=(fragment:string,uniforms:Record<string,T.IUniform>)=>new T.ShaderMaterial({vertexShader:VERTEX,fragmentShader:fragment,uniforms,depthTest:false,depthWrite:false});
 const bright=pass(BRIGHT,{map:{value:null},uTexel:{value:new T.Vector2()}}),blur=pass(BLUR,{map:{value:null},uStep:{value:new T.Vector2()}}),finish=pass(FINISH,{map:{value:null},glow:{value:a.texture},uTime:{value:0},uAspect:{value:1}});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),bright);quad.frustumCulled=false;scene.add(quad);
 const draw=(material:T.ShaderMaterial,target:T.WebGLRenderTarget|null)=>{quad.material=material;renderer.setRenderTarget(target);renderer.render(scene,camera);};
 return {
  /** Finish the frame just drawn to the canvas. `time`: the stage's clock (s). */
  render(time:number){
   renderer.getDrawingBufferSize(size);const width=size.x,height=size.y;if(!width||!height)return;
   if(!frame||frame.image.width!==width||frame.image.height!==height){
    frame?.dispose();frame=new T.FramebufferTexture(width,height);frame.minFilter=frame.magFilter=T.LinearFilter;
    a.setSize(Math.ceil(width/4),Math.ceil(height/4));b.setSize(a.width,a.height);
   }
   renderer.copyFramebufferToTexture(frame);
   bright.uniforms.map.value=frame;bright.uniforms.uTexel.value.set(1/width,1/height);draw(bright,a);
   // (Twice over, the second wider: a tight glow on each light inside a broad soft one.)
   for(const reach of [1,2.4]){
    blur.uniforms.map.value=a.texture;blur.uniforms.uStep.value.set(reach/a.width,0);draw(blur,b);
    blur.uniforms.map.value=b.texture;blur.uniforms.uStep.value.set(0,reach/a.height);draw(blur,a);
   }
   finish.uniforms.map.value=frame;finish.uniforms.uTime.value=time;finish.uniforms.uAspect.value=width/height;draw(finish,null);
  },
  dispose(){frame?.dispose();a.dispose();b.dispose();quad.geometry.dispose();for(const material of [bright,blur,finish])material.dispose();},
 };
}
