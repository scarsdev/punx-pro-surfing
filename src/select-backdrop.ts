import * as T from 'three';
import {SELECT_CAMERA_AZIMUTH} from './select-show';

/** The pool's rim (m from the pedestal's centre): a small pool, as the concept clip's (the quiver stands in it),
 * so most of what lies round the stage is beach. */
export const SELECT_POOL_RIM=2.9;
/** The night beach's plate (the concept clip's own backdrop: its opening frame, the stage cut away, 720 x 460 drawn
 * double): how much of the horizon it spans, where its sea's horizon lies (px from its top, of its height), and where
 * its middle stands, right of straight behind the surfer, so its house shows at the screen's left (the surfer stands
 * left of the screen's centre). `level`: the height (m) its horizon is hung at, well under the camera's own, so the
 * house and the palms stand whole in a frame that is mostly pool. The wall is `RADIUS` m out. */
const PLATE={url:'/assets/select-stage/night-beach.jpg',span:36*Math.PI/180,width:720,height:460,horizon:350,level:.1,shift:5.5*Math.PI/180},RADIUS=16;
const PPM=PLATE.width/(PLATE.span*RADIUS),HEIGHT=PLATE.height/PPM,TOP=PLATE.level+PLATE.horizon/PPM;

const PANORAMA_VERTEX=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const PANORAMA_FRAGMENT=`
uniform sampler2D map;uniform float uTime,uHorizon;varying vec2 vUv;
const float TILES=10.,TALL=2.4;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
void main(){
 // The plate all the way round the stage, each the last one's mirror image (seen as the camera comes in on the surfer:
 // no way out of the night), and the night sky on up above it.
 float u=mod(vUv.x*TILES-1.,2.),v=vUv.y*TALL;u=u>1.?2.-u:u;
 vec3 c=texture2D(map,vec2(1.-u,min(v,.995))).rgb;
 vec2 cell=floor(vec2(vUv.x*2600.,v*190.));float star=step(.9965,hash(cell))*hash(cell+7.);
 c=mix(c,vec3(.016,.03,.085)+vec3(.8,.85,1.)*star*.7,smoothstep(.9,1.02,v));
 float y=min(v,1.);
 // Alive: its lamps and fires breathe, and a low mist drifts along the beach.
 float warm=clamp((c.r-c.b)*2.2,0.,1.);
 c*=1.+warm*.09*sin(uTime*6.3+vUv.x*190.)*sin(uTime*2.7+vUv.x*77.);
 float band=exp(-pow((y-uHorizon+.03)/.07,2.));
 c+=vec3(.16,.2,.3)*band*(.25+.75*noise(vec2(vUv.x*90.-uTime*.05,y*9.+uTime*.02)))*.5;
 gl_FragColor=vec4(c,1.);
}`;

const GROUND_VERTEX=`
varying vec3 vWorld;
void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const GROUND_FRAGMENT=`
uniform sampler2D map;uniform float uStart,uLength,uJoin,uRim,uTime;uniform vec2 uSea;varying vec3 vWorld;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
vec3 plate(float t){float u=mod(t*3.-1.,2.);u=u>1.?2.-u:u;return texture2D(map,vec2(1.-u,uJoin)).rgb;}
void main(){
 // The beach round the pool, in the plate's own light: each way out from the stage it takes the colour the plate has
 // where the sand meets it (amber toward the house, firelit toward the grove, blue mist between), dimmer and grainier
 // in toward the pool, whose light spills a little way over its rim.
 float r=length(vWorld.xz),t=mod(atan(vWorld.x,vWorld.z)-uStart,6.2832)/uLength;
 vec3 far=(plate(t-.03)+plate(t-.015)+plate(t)+plate(t+.015)+plate(t+.03))/5.;
 float k=smoothstep(uRim,15.5,r),warm=clamp((far.r-far.b)*2.5,0.,1.);
 // Sand, not mist (user: "this doesnt look like the cool beach foreground on the reference clip"): dusky and
 // purple-brown under the night, humped and grainy, combed in fine ripples; the house's lamps and the grove's fires lay
 // amber over it on their sides, the pool's light spills over its rim, and only out by the wall does it run into the
 // plate's own colours.
 float dune=noise(vWorld.xz*.8)*.6+noise(vWorld.xz*2.3)*.4,grain=noise(vWorld.xz*46.),ripple=noise(vec2(vWorld.x*4.+vWorld.z*1.5,vWorld.z*24.));
 vec3 sand=vec3(.27,.19,.2)*(.55+.75*dune)*(.84+.32*grain)*(.88+.24*ripple);
 sand+=vec3(.62,.27,.08)*warm*(.3+.5*dune)*(.8+.4*grain);
 sand+=vec3(.04,.3,.33)*exp(-max(r-uRim-.45,0.)*1.3);
 // The shore (user: "make sure the beach blends into the beach image scene"): the sand runs on up to the house, and
 // the sea comes in beside it, off to the right as the plate has it, its edge slanting away up the beach. There the sand goes
 // dark and glassy where the last wave wet it (the night sky in it), and glowing sheets of lagoon water slide up it and
 // back, one behind the other, each with a lace of foam. Out by the wall, sand and sea alike are lost in the plate's
 // own mist, so there is no line where the ground stops and the picture starts.
 float d=dot(vWorld.xz,uSea),along=dot(vWorld.xz,vec2(uSea.y,-uSea.x)),bay=1.;
 float line=5.6+.02*along*along+.45*sin(along*.8+1.3)+.6*noise(vec2(along*.5,3.)),surge=.7*sin(uTime*.45+along*.12);
 float lip=line+surge,wet=smoothstep(line-2.6,line-.5,d)*bay,water=smoothstep(lip-.05,lip+.35,d)*bay;
 sand=mix(sand,sand*.35+far*.4+vec3(.05,.07,.13),wet);
 float lace=0.;vec3 sea=vec3(.02,.1,.2);
 for(int i=0;i<3;i++){float fi=float(i),edge=lip+fi*2.1+.35*sin(along*.6+fi*2.+uTime*(.5-.1*fi)),behind=d-edge;
  sea+=vec3(.05,.5,.56)*step(0.,behind)*exp(-behind*2.4)*(.45+.55*noise(vec2(along*1.3+fi*5.,uTime*.3)))*(1.-.3*fi);
  lace+=exp(-pow(behind/(.07+.03*fi),2.))*smoothstep(.25,.7,noise(vec2(along*2.2+fi*4.,uTime*.25+fi*9.)))*(.6+.4*noise(vec2(along*9.,uTime*.5)))*(1.-.25*fi);}
 vec3 colour=mix(sand,sea,water)+vec3(.8,.97,1.)*lace*.7*bay;
 colour=mix(colour,far,smoothstep(8.5,15.,r));
 gl_FragColor=vec4(colour,1.);
}`;

/** The select stage's night beach (user, Nov 2026: "why dont we replicate that awesome background the reference has"):
 * the concept clip's own backdrop on a wall round the back of the stage (a lit beach house in the palms, mist over the
 * sea, a firelit grove), and the deck round the pool with its lit waterline. Only its lamps and its mist move. */
export function createSelectBackdrop(){
 const root=new T.Group();root.name='Selection backdrop';
 /* (SEA: how far round from the plate's middle the sea lies, so its edge passes clear of the house.) */
 const SEA=-40*Math.PI/180;
 const START=SELECT_CAMERA_AZIMUTH+Math.PI-PLATE.shift-PLATE.span*1.5;
 const uniforms={map:{value:null as T.Texture|null},uTime:{value:0},uHorizon:{value:1-PLATE.horizon/PLATE.height},uStart:{value:START},uLength:{value:PLATE.span*3},uJoin:{value:(-.31-(TOP-HEIGHT))/HEIGHT+.012},uRim:{value:SELECT_POOL_RIM},uSea:{value:new T.Vector2(Math.sin(START+PLATE.span*1.5+SEA),Math.cos(START+PLATE.span*1.5+SEA))}};
 // (Opposite the camera's wide bearing; seen from inside. Hidden till its plate has loaded.)
 const wall=new T.Mesh(new T.CylinderGeometry(RADIUS,RADIUS,HEIGHT*2.4,128,1,true,START,Math.PI*2),new T.ShaderMaterial({vertexShader:PANORAMA_VERTEX,fragmentShader:PANORAMA_FRAGMENT,uniforms,side:T.BackSide}));
 wall.position.y=TOP-HEIGHT+HEIGHT*1.2;wall.renderOrder=-3;wall.visible=false;root.add(wall);
 let map:T.Texture|undefined,disposed=false;
 new T.TextureLoader().load(PLATE.url,texture=>{if(disposed){texture.dispose();return;}map=texture;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;uniforms.map.value=texture;wall.visible=true;},undefined,()=>console.warn('Selection backdrop unavailable.'));
 // The beach out to the wall (shader above).
 const ground=new T.Mesh(new T.CircleGeometry(RADIUS+.5,96),new T.ShaderMaterial({vertexShader:GROUND_VERTEX,fragmentShader:GROUND_FRAGMENT,uniforms}));ground.rotation.x=-Math.PI/2;ground.position.y=-.31;ground.renderOrder=-3;root.add(ground);
 // The pool's rim.
 const flat=(inner:number,outer:number,colour:number,y:number,opacity=1)=>{const mesh=new T.Mesh(new T.RingGeometry(inner,outer,128),new T.MeshBasicMaterial({color:colour,toneMapped:false,transparent:opacity<1,opacity,depthWrite:opacity>=1}));mesh.rotation.x=-Math.PI/2;mesh.position.y=y;root.add(mesh);return mesh;};
 // (A broad dark coping, a pale bevel along its outer edge where the sand's light catches it, and the waterline lit.)
 const coping=flat(SELECT_POOL_RIM-.02,SELECT_POOL_RIM+.46,0x0a0c13,-.26),bevel=flat(SELECT_POOL_RIM+.4,SELECT_POOL_RIM+.46,0x3a2f33,-.258),waterline=flat(SELECT_POOL_RIM-.08,SELECT_POOL_RIM-.01,0x7ff2e6,-.255,.9);
 return {root,
  /** Whether the plate is up (till then the stage keeps its old open edge). */
  get ready(){return wall.visible;},
  /** `clock`: the stage's running time (s). */
  update(clock:number){uniforms.uTime.value=clock;},
  dispose(){disposed=true;for(const mesh of [wall,ground,coping,bevel,waterline]){mesh.geometry.dispose();(mesh.material as T.Material).dispose();}map?.dispose();},
 };
}
