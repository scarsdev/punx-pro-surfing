import * as T from 'three';
import type {Encounter} from './wildlife';

/**
 * The hazard warning drawn on the wave face (user, Nov 2026: "we need a visual on the wave warning system for obstacle
 * incoming that sits in the wave at the height of the obstabcle so the user can avoid it better. ATM crashes happen far
 * too often as m[o]st camera angles dont allow user to see obstacles until last second before collision. Write the
 * metres until obstacle number on the wave face also with the alert motion graphic"). The nearest hurdle, shark or bloom
 * of bluebottles still ahead is marked on the face down the line in front of the rider, at its own height on the face
 * (low for the fin and the floats, mid-face for the jet ski, high for the dinghy and the kook, up by the lip for the
 * kayakers and the loose jet ski): a beating warning triangle, the metres to go and chevrons on toward it, so he can pick
 * his line over or under it before it is in view. It rides ahead of him, as far as `lead` m while the camera shows it
 * there, until the hazard is nearer, then sits on the hazard; it shows from `within` m out (as the HUD's countdown to
 * it does) and goes once the hazard is passed, beaten or hit.
 *
 * Laid on the face, it reads from the beach and the channel as drawn. Seen side on (from behind him, above, down the
 * line) it's laid longer along the line and leans up off the water toward the camera, so it still reads there.
 *
 * Cheap on purpose (weak machines): one small grid laid on the face each frame from a few dozen samples of it, one draw,
 * one small texture (the numerals); its own material, never the water's (whose shaders sit at 16 samplers).
 */
export const FACE_MARK={
 /** Shown from this far out (m): every hazard from 100 m (user, Oct 2026: "All obstacles need warning from 100m out"). */
 within:100,
 /** How far ahead of him (m) the numbers sit until the hazard comes nearer: then on it. Elsewhere while the camera
  * wouldn't show them there: the first of these shares of it with all the numbers in the frame, nearer him first (a
  * tight shot from the beach shows a few metres down the line), then further on toward the hazard (a camera down the
  * line looking back at him has the face just ahead of him by its lens); in none, smaller (`shrink`) and as near him as
  * it goes. */lead:18,fit:[1,.8,.62,.48,.36,.25,1.5,2.2,3.2,4.5],shrink:[.75,.55],
 /** Never nearer him than this (m ahead): in the last metres it runs on past the hazard, ahead of his board. */near:2.5,
 /** The chevrons stop this short of the hazard (m). */clear:2,
 /** Metres out at which it turns urgent (flashing), as the HUD's countdown does. */urgent:12,
 /** The face it is drawn on (u): the bluebottles' trough to the lip; the numbers are kept on it. */face:{low:.11,high:.25},
 /** Its height (m): this share of the wave's height where it sits, within these; in a wide shot grown to at least
  * `screen` of the frame's height, up to `most` of the wave's; never more than `face` of the face, trough to lip (so it
  * still shows how high the hazard is). */size:{share:.65,min:1.5,max:3.4,most:1,face:.6},screen:.09,
 /** Off the water (m, along the face's normal). */lift:.14,
 /** Seen along the line (its length on screen foreshortened), it's laid longer along it, up to this many times (a road
  * marking's trick). */stretch:3,
 /** Seen side on (its height on screen foreshortened under `upright` of itself), it leans up off the water toward the
  * camera, up to `most` of the way (pivoting on its foot, so it never sinks). */lean:{upright:.75,range:.5,most:.85},
 /** Seconds to pop up and to go. */fade:{in:.35,out:.3},
 /** Beats a second, far out and on it. */beat:{far:1.1,near:3.2},
 /** Its sounds (user, Nov 2026: "can you give me an audio event for the countdown/warning"): the alert as it pops up, then
  * a beep on every beat, in step with the triangle's ping, its loudness and pitch (playback rate) rising from the first
  * of each pair far out to the second on it, and by `urgent` more within FACE_MARK.urgent m. */
 beep:{gain:[.55,1] as const,rate:[1,1.12] as const,urgent:.06},
} as const;
/** A sound from the warning: `alert` as it pops up for a hazard, `beat` on each beat of it after (`near`: 0 at
 * FACE_MARK.within m, 1 on it). */
export type FaceCue=(kind:'alert'|'beat',near:number,urgent:boolean)=>void;
/** How loud (0-1) and how high (playback rate) a beat's beep plays, `near` the hazard (0 far out, 1 on it). */
export function faceBeep(near:number,urgent:boolean){
 const B=FACE_MARK.beep,k=T.MathUtils.clamp(near,0,1);
 return {gain:B.gain[0]+(B.gain[1]-B.gain[0])*k,rate:B.rate[0]+(B.rate[1]-B.rate[0])*k+(urgent?B.urgent:0)};
}
/** The layout's units, in the numbers' height: the triangle, the gap after it, each numeral, the M, each chevron and
 * how many run on from it. */
export const FACE_GLYPHS={triangle:1.15,gap:.12,digit:.7,m:.62,chevron:.62,chevrons:3} as const;
/** Its colour: orange for the hurdles, red for the shark and the bluebottles (the ride calls' tones). Keyed by species:
 * those not listed (the friendly animals) get none. */
export type FaceTone='rule'|'hazard';
export const FACE_MARK_TONE:Readonly<Record<string,FaceTone>>={jetski:'rule',kayak:'rule',dinghy:'rule',loneski:'rule',kook:'rule',shark:'hazard',jellyfish:'hazard'};
const TONE_COLOUR:Readonly<Record<FaceTone,number>>={rule:0xffb347,hazard:0xff5d6c};

export interface FaceTarget {readonly encounter:Encounter;readonly tone:FaceTone;
 /** Metres down the line to it (a bloom: to its nearest float still ahead). */readonly metres:number;
 /** Where it is: down the line (m) and its height on the face (u; a bloom: the middle of its floats still ahead). */readonly x:number;readonly u:number}
/** The nearest hazard ahead of a rider at `riderX` (wave-local metres down the line) within `within` m, if any. */
export function faceTarget(list:readonly Encounter[],riderX:number,within:number=FACE_MARK.within):FaceTarget|undefined{
 let best:FaceTarget|undefined;
 for(const e of list){
  const tone=FACE_MARK_TONE[e.species];if(!tone||e.done)continue;
  let x=e.x,u=e.u;
  if(e.species==='jellyfish'){
   let near=Infinity,sum=0,n=0;
   for(const m of e.members){const mx=e.x+m.dx;if(m.stung||mx<riderX)continue;near=Math.min(near,mx);sum+=m.du;n++;}
   if(!n)continue;x=near;u=e.u+sum/n;
  }
  const metres=x-riderX;
  if(metres<0||metres>within||best&&metres>=best.metres)continue;
  best={encounter:e,tone,metres,x,u};
 }
 return best;
}
/** The metres written on the face: rounded up as the HUD's (0 on it). */
export const faceMetres=(metres:number)=>Math.max(0,Math.ceil(metres));
/** Whether it is flashing: within FACE_MARK.urgent m. */
export const faceUrgent=(metres:number)=>metres<=FACE_MARK.urgent;
/** The numbers' height (m) on a wave `waveHeight` m high where they sit. */
export const faceMarkHeight=(waveHeight:number)=>T.MathUtils.clamp(waveHeight*FACE_MARK.size.share,FACE_MARK.size.min,FACE_MARK.size.max);
/** The text's length in units of its height: the triangle, `digits` numerals and the M. */
export const faceTextUnits=(digits:number)=>FACE_GLYPHS.triangle+FACE_GLYPHS.gap+digits*FACE_GLYPHS.digit+FACE_GLYPHS.m;
export interface FaceLayout {/** The text's middle (m down the line). */centre:number;
 /** Its ends down the line: the text's toward him, the chevrons' toward the hazard. */start:number;end:number;
 /** The text's length and the chevrons' (m along the line, as laid). */text:number;chevrons:number}
/** Where along the line it is laid for a hazard at `targetX` and him at `riderX`: the text, `text` m long, centred `lead`
 * m ahead of him until the hazard is nearer, then on the hazard, never nearer him than FACE_MARK.near; then the
 * chevrons, up to `chevrons` m, on toward the hazard, stopping FACE_MARK.clear short of it (none once it's on it). */
export function faceLayout(targetX:number,riderX:number,text:number,chevrons:number,lead:number=FACE_MARK.lead):FaceLayout{
 const centre=Math.max(riderX+FACE_MARK.near+text/2,Math.min(riderX+lead,targetX)),start=centre-text/2,end=centre+text/2;
 const laid=T.MathUtils.clamp(targetX-FACE_MARK.clear-end,0,chevrons);
 return {centre,start,end:end+laid,text,chevrons:laid};
}
/** The text's middle on the face (u) for a hazard at `u`, `half` u of it either side: at the hazard's height, kept on
 * the face (its top no higher than the lip, its foot no lower than the trough; on a face too small for it, from the
 * lip down). */
export function faceRow(u:number,half:number){const {low,high}=FACE_MARK.face;return Math.min(high-half,Math.max(low+half,u));}
/** How far toward the camera it leans (0-FACE_MARK.lean.most) when its height is seen foreshortened to `upright` of
 * itself on screen (1 seen square on). */
export function faceLean(upright:number){const L=FACE_MARK.lean;return T.MathUtils.clamp((L.upright-upright)/L.range,0,1)*L.most;}

type Surface=(x:number,u:number)=>readonly [number,number,number];
/** The grid laid on the face: columns down the line, rows up the face. */
const COLUMNS=12,ROWS=4;
/** In the frame with a margin (the furthest a point may be from the middle of the view, 1 at its edge). */
const FRAMED=.84;
/** The numerals 0-9 and M, one cell each: the outline in red, the fill in green (the shader inks and colours them). */
function numeralAtlas(){
 const w=96,h=128,canvas=document.createElement('canvas');canvas.width=w*11;canvas.height=h;
 const g=canvas.getContext('2d')!;g.fillStyle='#000';g.fillRect(0,0,canvas.width,h);
 g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.globalCompositeOperation='lighter';
 for(let i=0;i<11;i++){
  // (The italic M is wide: smaller, and a little left, so its stroke never reaches the canvas's edge.)
  const ch=i<10?String(i):'M',x=w*(i+.5)-(i<10?0:5),y=h*.54;g.font=`italic 900 ${i<10?106:72}px system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif`;
  g.lineWidth=15;g.strokeStyle='#f00';g.strokeText(ch,x,y);g.fillStyle='#0f0';g.fillText(ch,x,y);
 }
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.NoColorSpace;t.anisotropy=4;return t;
}
const vertexShader=`attribute vec2 mark;varying vec2 vMark;
void main(){vMark=mark;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const G=FACE_GLYPHS,f=(n:number)=>n.toFixed(3);
const fragmentShader=`uniform sampler2D numerals;uniform vec3 tone,ink,paper;uniform vec4 digits;
uniform float show,pop,beat,urgent,flip,unit,text,reduced,time;varying vec2 vMark;
float sdTri(vec2 p,float r){const float k=1.7320508;p.x=abs(p.x)-r;p.y+=r/k;if(p.x+k*p.y>0.)p=vec2(p.x-k*p.y,-k*p.x-p.y)*.5;p.x-=clamp(p.x,-2.*r,0.);return -length(p)*sign(p.y);}
float sdBox(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
// Inside d, softened over w (about a pixel, in d's units).
float cover(float d,float w){return 1.-smoothstep(-w,w,d);}
void over(inout vec4 c,vec3 colour,float k){c=c*(1.-k)+vec4(colour,1.)*k;}
void main(){
 // vMark: metres along the line from its end toward him, and up its height (0-1); it pops up from its middle. (Every
 // derivative is taken here, before any branch, and from unbroken coordinates: a pixel's neighbours across the text's
 // edge or a cell's are never garbage, so no seams.)
 float v=(vMark.y-.5)/max(pop,.001)+.5,inside=step(0.,v)*step(v,1.);
 float a=vMark.x,still=step(.5,reduced),k=fract(beat),pulse=(1.-still)*exp(-k*7.);
 float flash=(1.-still)*urgent*step(.5,fract(time*4.));
 vec3 hot=mix(tone,paper,flash),figure=mix(paper,tone,flash);
 // The text, read left to right whichever way the line runs on screen (flip): the triangle, the metres, M.
 float x=(flip>.5?text-a:a)/unit,px=max(fwidth(x),fwidth(v))*.7+1e-4;
 vec2 p=vec2(x-${f(G.triangle/2)},v-.37);
 // A ping going out from the triangle each beat, then the triangle itself, beating: ink, white rim, its colour, ink !.
 float g=1.+k*1.1,ring=(1.-smoothstep(.02,.045+px*g,abs(sdTri(p/g,.4)*g)))*(1.-k)*(1.-k)*.9*(1.-still);
 float s=1.+.1*pulse+.08*urgent*pulse;vec2 q=p/s;
 float d=(sdTri(q,.36)-.06)*s,bang=min(sdBox(q-vec2(0.,.07),vec2(.045,.14))-.012,length(q-vec2(0.,-.16))-.055)*s;
 float nx=x-${f(G.triangle+G.gap)},n=digits.w,i=floor(nx/${f(G.digit)}),em=step(n,i),figures=step(0.,nx)*step(nx,n*${f(G.digit)}+${f(G.m)});
 float cell=em>.5?10.:i<.5?digits.x:i<1.5?digits.y:digits.z,lx=em>.5?(nx-n*${f(G.digit)})/${f(G.m)}:fract(nx/${f(G.digit)});
 vec2 grad=vec2(nx/${f(G.digit)}/11.,v);
 vec3 glyph=textureGrad(numerals,vec2((cell+clamp(lx,0.,1.))/11.,v),dFdx(grad),dFdy(grad)).rgb*figures;
 // The chevrons on from it, pointing at the hazard, a light running along them toward it.
 float ca=(a-text)/unit/${f(G.chevron)},ci=floor(ca),cw=max(fwidth(ca),fwidth(v))*.7+1e-4;vec2 cq=vec2(fract(ca)-.5,v-.5);
 float cd=max(abs(cq.x+abs(cq.y)*1.05-.12)-.085,abs(cq.y)-.3);
 float lit=still>.5?.8:.3+.7*pow(.5+.5*sin(time*7.-ci*1.5),3.);
 vec4 c=vec4(0.);
 if(a<text){
  over(c,tone,ring);over(c,ink,cover(d-.075,px));over(c,paper,cover(d-.035,px));over(c,hot,cover(d+.005,px));over(c,ink,cover(bang,px));
  over(c,ink,glyph.r);over(c,em>.5?tone:figure,glyph.g);
 }else{over(c,ink,cover(cd-.06,cw));over(c,mix(ink,hot,lit),cover(cd,cw));}
 c*=.97*show*inside;
 if(c.a<.004)discard;
 gl_FragColor=c;
}`;

export interface FaceMarkState {visible:boolean;metres:number;digits:string;tone:FaceTone|undefined;
 /** Laid down the line from/to (m), its middle on the face (u), its height (m), how much longer it's laid along the
  * line, how far it leans toward the camera, whether it reads the other way along the line. */
 start:number;end:number;u:number;height:number;stretch:number;lean:number;flip:boolean;
 /** A metre of its length on screen, and of its height square off its length, against one seen square on there (1). */
 seen:{length:number;rise:number}}
/** The warning in the wave's frame (a child of the mirrored wave world, as the wildlife), laid on the face each frame. */
/** `cue`: its sounds, as they fall due (FaceCue). */
export function createHazardFaceMark(parent:T.Object3D,options:{numerals?:T.Texture;cue?:FaceCue}={}){
 const geometry=new T.BufferGeometry(),positions=new Float32Array(COLUMNS*ROWS*3),marks=new Float32Array(COLUMNS*ROWS*2),samples=new Float32Array(COLUMNS*ROWS*3);
 geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('mark',new T.BufferAttribute(marks,2).setUsage(T.DynamicDrawUsage));
 const index:number[]=[];
 for(let j=0;j<COLUMNS-1;j++)for(let i=0;i<ROWS-1;i++){const a=j*ROWS+i,b=a+ROWS;index.push(a,b,a+1,a+1,b,b+1);}
 geometry.setIndex(index);
 const numerals=options.numerals??numeralAtlas();
 const uniforms={numerals:{value:numerals},tone:{value:new T.Color(TONE_COLOUR.rule).multiplyScalar(1.6)},ink:{value:new T.Color(0x060b14)},paper:{value:new T.Color(0xffffff).multiplyScalar(1.5)},
  digits:{value:new T.Vector4()},show:{value:0},pop:{value:0},beat:{value:0},urgent:{value:0},flip:{value:0},unit:{value:1},text:{value:1},reduced:{value:0},time:{value:0}};
 const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,premultipliedAlpha:true,depthWrite:false,side:T.DoubleSide});
 // A transparent effect: never an opaque stand-in in a depth prepass.
 material.allowOverride=false;
 const mesh=new T.Mesh(geometry,material);mesh.name='Hazard face mark';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=5;parent.add(mesh);
 const state:FaceMarkState={visible:false,metres:0,digits:'',tone:undefined,start:0,end:0,u:0,height:0,stretch:1,lean:0,flip:false,seen:{length:1,rise:1}};
 let shown:Encounter|undefined,x=0,u=0,show=0,time=0,beat=0,stretch=1,lean=0,flip=false,ahead:number=FACE_MARK.lead,scale=1,placed=false;
 const along=new T.Vector3(),right=new T.Vector3(),view=new T.Vector3(),at=new T.Vector3(),eye=new T.Vector3(),local=new T.Vector3(),ndc=new T.Vector3();
 const chord=new T.Vector3(),line=new T.Vector3(),sight=new T.Vector3(),upright=new T.Vector3(),inverse=new T.Matrix4();
 // How far out from the middle of this frame's camera's view a point on the face (wave frame) is: under 1 in it, under
 // FRAMED well in; behind the camera, Infinity.
 let lens:T.Camera|undefined;
 const offCentre=(p:readonly [number,number,number])=>{
  ndc.set(p[0],p[1],p[2]).applyMatrix4(mesh.matrixWorld).applyMatrix4(lens!.matrixWorldInverse);if(ndc.z>-.5)return Infinity;
  ndc.applyMatrix4(lens!.projectionMatrix);return Math.max(Math.abs(ndc.x),Math.abs(ndc.y));
 };
 const reduced=()=>typeof document!=='undefined'&&document.documentElement.classList.contains('motion-reduced');
 function hide(){mesh.visible=state.visible=false;}
 return {mesh,state,
  /** Each frame: the hazard to warn of (faceTarget; none: it goes), him `riderX` down the line, the wave's surface now
   * (wave frame), the camera, and the seconds gone (0 paused). */
  update(target:FaceTarget|undefined,riderX:number,surface:Surface,camera:T.Camera,dt:number){
   time+=dt;lens=camera;
   if(target){
    // A new hazard: it pops up, its alert sounds and its beats count from here (the first ping with the pop).
    const fresh=target.encounter!==shown;
    if(fresh){shown=target.encounter;show=0;placed=false;beat=0;uniforms.tone.value.set(TONE_COLOUR[target.tone]).multiplyScalar(1.6);state.tone=target.tone;}
    x=target.x;u=target.u;state.metres=target.metres;show=Math.min(1,show+dt/FACE_MARK.fade.in);
    if(fresh)options.cue?.('alert',1-Math.min(1,Math.max(0,target.metres)/FACE_MARK.within),faceUrgent(target.metres));
   }else{show=Math.max(0,show-dt/FACE_MARK.fade.out);if(show<=0)shown=undefined;}
   if(!shown&&show<=0){hide();return;}
   const metres=Math.max(0,state.metres),near=1-Math.min(1,metres/FACE_MARK.within),was=Math.floor(beat);
   beat+=dt*(FACE_MARK.beat.far+(FACE_MARK.beat.near-FACE_MARK.beat.far)*near);
   // Each beat's beep, with its ping, while there's a hazard ahead (not as it goes).
   if(target&&Math.floor(beat)>was)options.cue?.('beat',near,faceUrgent(metres));
   const digits=String(faceMetres(metres));
   mesh.updateWorldMatrix(true,false);camera.updateMatrixWorld();eye.setFromMatrixPosition(camera.matrixWorld);
   // Its size from the wave's height where it goes (grown in a wide shot), its length from how it's seen (as the last
   // frame's camera saw it).
   const x0=Math.min(riderX+ahead,x),lo=surface(x0,.12),hi=surface(x0,.245),wave=hi[1]-lo[1],optics=camera as T.PerspectiveCamera;
   let height=faceMarkHeight(wave);
   if(optics.isPerspectiveCamera){
    const span=2*Math.tan(T.MathUtils.degToRad(optics.fov)/2)/optics.zoom*at.set(hi[0],(hi[1]+lo[1])/2,hi[2]).applyMatrix4(mesh.matrixWorld).distanceTo(eye);
    height=Math.min(Math.max(height,FACE_MARK.screen*span),Math.max(height,wave*FACE_MARK.size.most));
   }
   const {low,high}=FACE_MARK.face;
   height=Math.min(height,FACE_MARK.size.face*Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/(.245-.12)*(high-low));
   const text=faceTextUnits(digits.length)*height*stretch,uc0=T.MathUtils.clamp(u,low,high);
   // How far ahead: the first place in FACE_MARK.fit with all the numbers in the frame (their corners, and the ping's
   // margin round them); in none, smaller, as near him as it goes; in none of those either (the camera can't see the
   // face ahead of him), wherever shows the most of them. Eased, so a cut settles rather than jumps.
   const rise=height/2/(Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/(.245-.12)),row=faceRow(u,rise);
   let fit=-1,fitScale=1,best=Infinity;
   const tryAt=(c:number,s:number)=>{
    const reach=text*s/2+height*s*.15,a=riderX+c-reach,b=riderX+c+reach,foot=row-rise*s,head=row+rise*s;
    const out=Math.max(offCentre(surface(a,foot)),offCentre(surface(a,head)),offCentre(surface(b,foot)),offCentre(surface(b,head)));
    if(out<FRAMED){fit=c;fitScale=s;return true;}
    if(out<best){best=out;fit=c;fitScale=s;}return false;
   };
   let framed=false;
   for(const share of FACE_MARK.fit){const c=FACE_MARK.lead*share;if(c<FACE_MARK.near+text/2||c>metres&&share>1)continue;if(framed=tryAt(c,1))break;}
   if(!framed)for(const s of [1,...FACE_MARK.shrink])if(tryAt(FACE_MARK.near+text*s/2,s))break;
   if(fit<0)fit=FACE_MARK.near+text/2;
   const ease=placed?Math.min(1,dt*4):1;ahead+=(fit-ahead)*ease;scale+=(fitScale-scale)*ease;placed=true;
   height*=scale;
   const lay=faceLayout(x,riderX,text*scale,FACE_GLYPHS.chevron*FACE_GLYPHS.chevrons*height*stretch,ahead);
   // Up the face: metres of face a unit of u at the hazard's height there, the numbers' middle kept on the face.
   const m1=surface(lay.centre,uc0+.01),m0=surface(lay.centre,uc0-.01);
   const perU=Math.max(1,Math.hypot(m1[0]-m0[0],m1[1]-m0[1],m1[2]-m0[2])/.02),half=height/2/perU,uc=faceRow(u,half);
   for(let j=0;j<COLUMNS;j++){
    const cx=lay.start+(lay.end-lay.start)*j/(COLUMNS-1);
    for(let i=0;i<ROWS;i++){const p=surface(cx,uc+(i/(ROWS-1)-.5)*2*half),k=(j*ROWS+i)*3;samples[k]=p[0];samples[k+1]=p[1];samples[k+2]=p[2];marks[(j*ROWS+i)*2]=cx-lay.start;marks[(j*ROWS+i)*2+1]=i/(ROWS-1);}
   }
   // Lifted off the water along the face's normal: across the line and up the face, turned out toward the beach side
   // (the face's front; under a throwing lip, out of its underside).
   const front=Math.sign(surface(lay.centre,.1)[2]-surface(lay.centre,.9)[2])||1;
   for(let j=0;j<COLUMNS;j++)for(let i=0;i<ROWS;i++){
    const k=(j*ROWS+i)*3,ja=Math.max(0,j-1)*ROWS+i,jb=Math.min(COLUMNS-1,j+1)*ROWS+i,ia=j*ROWS+Math.max(0,i-1),ib=j*ROWS+Math.min(ROWS-1,i+1);
    const ax=samples[jb*3]-samples[ja*3],ay=samples[jb*3+1]-samples[ja*3+1],az=samples[jb*3+2]-samples[ja*3+2];
    const ux=samples[ib*3]-samples[ia*3],uy=samples[ib*3+1]-samples[ia*3+1],uz=samples[ib*3+2]-samples[ia*3+2];
    let nx=ay*uz-az*uy,ny=az*ux-ax*uz,nz=ax*uy-ay*ux;const l=Math.hypot(nx,ny,nz)||1;nx*=front/l;ny*=front/l;nz*=front/l;
    positions[k]=samples[k]+nx*FACE_MARK.lift;positions[k+1]=samples[k+1]+ny*FACE_MARK.lift;positions[k+2]=samples[k+2]+nz*FACE_MARK.lift;
   }
   // How it's seen, at its middle: which way the line runs across the screen (the text reads left to right; flipped
   // only past a margin, so it never flickers seen straight down the line), how long a metre of its length is on screen
   // against one seen square on there (foreshortened, it's laid longer), and a metre of its height square off its
   // length on screen (squashed or sheared flat, it leans up toward the camera).
   const mid=Math.floor(COLUMNS/2)*ROWS*3,top=mid+(ROWS-1)*3;
   along.set(1,0,0).transformDirection(mesh.matrixWorld);right.setFromMatrixColumn(camera.matrixWorld,0).normalize();
   at.set(positions[mid],positions[mid+1],positions[mid+2]).applyMatrix4(mesh.matrixWorld);
   const side=along.dot(right);if(Math.abs(side)>.15)flip=side<0;
   chord.set(positions[top]-positions[mid],positions[top+1]-positions[mid+1],positions[top+2]-positions[mid+2]).transformDirection(mesh.matrixWorld);
   let length=1,square=1;
   if(optics.isPerspectiveCamera){
    const metre=Math.tan(T.MathUtils.degToRad(optics.fov)/2)/optics.zoom*at.distanceTo(eye);view.copy(at).project(camera);
    ndc.copy(at).add(along).project(camera);const ax=(ndc.x-view.x)*optics.aspect*metre,ay=(ndc.y-view.y)*metre;
    ndc.copy(at).add(chord).project(camera);const ux=(ndc.x-view.x)*optics.aspect*metre,uy=(ndc.y-view.y)*metre;
    length=Math.hypot(ax,ay);square=Math.abs(ax*uy-ay*ux)/Math.max(length,1e-6);
   }
   const settle=Math.min(1,dt*5);
   stretch+=(T.MathUtils.clamp(1/Math.max(length,1e-3),1,FACE_MARK.stretch)-stretch)*settle;lean+=(faceLean(square)-lean)*settle;
   state.seen.length=length;state.seen.rise=square;
   if(lean>.005){
    // Each column turned about the line at its foot, its height `lean` of the way from up the face to square on to the
    // camera (the camera brought into the wave's frame).
    local.copy(eye).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
    for(let j=0;j<COLUMNS;j++){
     const foot=j*ROWS*3,head=foot+(ROWS-1)*3,ja=Math.max(0,j-1)*ROWS*3,jb=Math.min(COLUMNS-1,j+1)*ROWS*3;
     line.set(positions[jb]-positions[ja],positions[jb+1]-positions[ja+1],positions[jb+2]-positions[ja+2]).normalize();
     chord.set(positions[head]-positions[foot],positions[head+1]-positions[foot+1],positions[head+2]-positions[foot+2]);
     const reach=chord.length();if(reach<1e-6)continue;chord.divideScalar(reach);
     sight.set(local.x-positions[foot],local.y-positions[foot+1],local.z-positions[foot+2]);sight.addScaledVector(line,-sight.dot(line)).normalize();
     upright.crossVectors(sight,line);if(upright.dot(chord)<0)upright.negate();
     upright.normalize().multiplyScalar(lean).addScaledVector(chord,1-lean).normalize().sub(chord);
     for(let i=1;i<ROWS;i++){
      const k=foot+i*3,d=Math.hypot(positions[k]-positions[foot],positions[k+1]-positions[foot+1],positions[k+2]-positions[foot+2]);
      positions[k]+=upright.x*d;positions[k+1]+=upright.y*d;positions[k+2]+=upright.z*d;
     }
    }
   }
   geometry.attributes.position.needsUpdate=true;geometry.attributes.mark.needsUpdate=true;
   uniforms.digits.value.set(+digits[0],+(digits[1]??0),+(digits[2]??0),digits.length);
   uniforms.show.value=show;uniforms.pop.value=show>=1?1:1+2.2*(show-1)**3+1.2*(show-1)**2;
   uniforms.beat.value=beat;uniforms.urgent.value=faceUrgent(metres)?1:0;uniforms.flip.value=flip?1:0;uniforms.unit.value=height*stretch;uniforms.text.value=lay.text;
   uniforms.reduced.value=reduced()?1:0;uniforms.time.value=time;
   mesh.visible=true;
   Object.assign(state,{visible:true,digits,start:lay.start,end:lay.end,u:uc,height,stretch,lean,flip});
  },
  /** Hidden at once (a new ride, a replay). */
  clear(){shown=undefined;show=0;hide();},
  dispose(){geometry.dispose();material.dispose();if(!options.numerals)numerals.dispose();mesh.removeFromParent();},
 };
}
export type HazardFaceMark=ReturnType<typeof createHazardFaceMark>;
