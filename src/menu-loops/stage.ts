import * as T from 'three';
import {PostChain} from './post';
import {stageTargets,type LoopScene} from './kit';
import {MENU_LOOP_SCENES,type MenuLoopId} from './scenes';

/**
 * Authoring + capture stage for the menu background loops.
 *   /debug/menu-loops/?scene=pool-surface           live preview (real time)
 *   ...&capture=1&w=1280&h=720&ss=2                 deterministic frames for tools/menu-loops/capture.mjs
 */
const params=new URLSearchParams(location.search);
const ids=Object.keys(MENU_LOOP_SCENES) as MenuLoopId[];
const id=(ids.includes(params.get('scene') as MenuLoopId)?params.get('scene'):ids[0]) as MenuLoopId;
const capture=params.get('capture')==='1';
const outW=Number(params.get('w')??1280),outH=Number(params.get('h')??720),ss=Number(params.get('ss')??(capture?2:1));
const W=outW*ss,H=outH*ss;
/** Look-dev views: refr | mirror | caustics | raw (no post). */
const debugView=params.get('view');

const canvas=document.querySelector<HTMLCanvasElement>('#loop-canvas')!;
canvas.width=outW;canvas.height=outH;
const renderer=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.setPixelRatio(1);renderer.setSize(outW,outH,false);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
renderer.toneMapping=T.NoToneMapping;

const time={value:0};
const status=document.querySelector<HTMLElement>('#loop-status');
const say=(s:string)=>{if(status)status.textContent=s;};

let loop:LoopScene,post:PostChain,targets:ReturnType<typeof stageTargets>;

function renderAt(t:number){
 time.value=t;loop.update(t);
 const {scene,camera,water}=loop;
 camera.updateMatrixWorld();
 for(const c of loop.caustics??[])c.render(renderer);
 if(water){
  water.meshes.forEach(m=>m.visible=false);
  targets.mirror.y=water.level;targets.mirror.render(renderer,scene,camera);
  renderer.setRenderTarget(targets.refr);renderer.clear();renderer.render(scene,camera);
  water.meshes.forEach(m=>m.visible=true);
  for(const m of water.materials){
   m.uniforms.uMirror.value=targets.mirror.target.texture;m.uniforms.uMirrorMatrix.value.copy(targets.mirror.matrix);
   m.uniforms.uRefr.value=targets.refr.texture;m.uniforms.uRefrDepth.value=targets.refr.depthTexture;
   m.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
  }
 }
 renderer.setRenderTarget(post.hdr);renderer.clear();renderer.render(scene,camera);
 if(debugView){showDebug(debugView);return;}
 post.render(renderer);
}

let debugQuad:T.Mesh|undefined;
function showDebug(view:string){
 const tex=view==='refr'?targets.refr.texture:view==='mirror'?targets.mirror.target.texture:view==='caustics'?loop.caustics?.[0]?.texture:post.hdr.texture;
 if(!debugQuad){debugQuad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{t:{value:null},k:{value:1}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'uniform sampler2D t;uniform float k;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb*k;c=c/(1.+c);gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);}',depthTest:false}));debugQuad.frustumCulled=false;}
 const m=debugQuad.material as T.ShaderMaterial;m.uniforms.t.value=tex;m.uniforms.k.value=view==='caustics'?.3:1;
 const sc=new T.Scene();sc.add(debugQuad);renderer.setRenderTarget(null);renderer.render(sc,new T.OrthographicCamera(-1,1,1,-1,0,1));
}

function readPixels(){
 const gl=renderer.getContext(),buf=new Uint8Array(outW*outH*4);
 renderer.setRenderTarget(null);gl.readPixels(0,0,outW,outH,gl.RGBA,gl.UNSIGNED_BYTE,buf);
 // Flip to top-down rows and base64 in chunks.
 const row=outW*4,flipped=new Uint8Array(buf.length);
 for(let y=0;y<outH;y++)flipped.set(buf.subarray((outH-1-y)*row,(outH-y)*row),y*row);
 let s='';const CH=0x8000;for(let i=0;i<flipped.length;i+=CH)s+=String.fromCharCode.apply(null,flipped.subarray(i,i+CH) as unknown as number[]);
 return btoa(s);
}

async function main(){
 say(`Building ${id}…`);
 loop=await MENU_LOOP_SCENES[id]({renderer,time,width:W,height:H});
 loop.camera.aspect=outW/outH;loop.camera.updateProjectionMatrix();
 // Look-dev: ?post=softFocus:0,aberration:0 overrides numeric post settings for this render.
 const postOverride=Object.fromEntries((params.get('post')??'').split(',').filter(Boolean).map(kv=>{const [k,v]=kv.split(':');return [k,Number(v)];}).filter(([,v])=>Number.isFinite(v)));
 post=new PostChain(W,H,outW,outH,{...loop.post,...postOverride});
 targets=stageTargets(W,H,loop.water?.level??0);
 renderAt(0);
 const frames=Math.round(loop.duration*loop.fps);
 (window as unknown as {__menuLoop:unknown}).__menuLoop={id,duration:loop.duration,fps:loop.fps,frames,width:outW,height:outH,
  renderFrame(i:number){renderAt((i%frames)/loop.fps);const gl=renderer.getContext();gl.finish();return true;},
  renderTime(t:number){renderAt(t);return true;},readPixels};
 document.body.dataset.ready='true';
 if(capture){say('');return;}
 buildUi();
 let start=performance.now(),paused=false,last=performance.now(),fpsAvg=0;
 const tick=(now:number)=>{
  requestAnimationFrame(tick);
  if(paused)return;
  const t=((now-start)/1000)%loop.duration;
  renderAt(t);
  const dt=now-last;last=now;fpsAvg=fpsAvg*.9+(1000/Math.max(dt,1))*.1;
  say(`${id} · t ${t.toFixed(2)} / ${loop.duration}s · ${fpsAvg.toFixed(0)} fps preview`);
 };
 requestAnimationFrame(tick);
 window.addEventListener('keydown',e=>{if(e.key===' '){paused=!paused;if(!paused)start=performance.now()-time.value*1000;}});
}

function buildUi(){
 const ui=document.querySelector<HTMLElement>('#loop-ui');if(!ui)return;
 const select=document.createElement('select');
 for(const s of ids){const o=document.createElement('option');o.value=s;o.textContent=s;o.selected=s===id;select.append(o);}
 select.onchange=()=>{params.set('scene',select.value);location.search=params.toString();};
 ui.prepend(select);
}

main().catch(e=>{console.error(e);say(String(e?.stack??e));document.body.dataset.ready='error';});
