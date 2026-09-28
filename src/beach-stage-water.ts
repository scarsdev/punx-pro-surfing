import * as T from 'three';
/** A stylised, shallow rolling beach break. Real displaced geometry, depth-tested
 * against bathers and terrain, with breaking crests and receding foam. */
export function createBeachStageWater(){
 const root=new T.Group();root.name='Rolling turquoise beach break';
 // d increases offshore: positive time in d*k + time*w moves crests toward shore.
 const uniforms={time:{value:0}};
 const material=new T.ShaderMaterial({uniforms,transparent:true,side:T.DoubleSide,vertexShader:`
 uniform float time;varying vec3 p;varying vec3 wp;
 float coast(float z){float d=clamp(-z,-35.,100.);return z>0.?-3.-.15*z-.003*z*z:-3.+.4*d-.008*d*d;}
 void main(){p=position;float d=p.x-coast(p.z);float phase=d*.78+p.z*.016+sin(p.z*.31)*.42+sin(p.z*.73+p.x*.15)*.18+time*1.05;float amp=smoothstep(3.,7.,d)*(1.-smoothstep(8.,100.,d));
 p.y=.033+amp*(.055*sin(phase)+.28*pow(max(0.,cos(phase)),5.))+.004*smoothstep(1.,4.,d)*sin(p.z*2.1+p.x*1.8-time*1.3);
 wp=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
 fragmentShader:`
 uniform float time;varying vec3 p;varying vec3 wp;
 // Layered, directional surface ripples give highlights a flowing shape.
 float ripple(vec2 q){return sin(q.x*3.1+q.y*1.8+time*.9)*.50+sin(q.x*5.3-q.y*3.7-time*1.2)*.24+sin(q.x*9.1+q.y*5.1+time*1.5)*.10;}
 float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){float z=clamp(-p.z,-35.,100.),edge=p.z>0.?-3.-.15*p.z-.003*p.z*p.z:-3.+.4*z-.008*z*z,d=p.x-edge;float floorHeight=d>0.?.025-d*.038-max(0.,d-32.)*.15:.025+min(.6,-d*.025);float wet=p.y-floorHeight;if(wet<-.04)discard;
 float depth=max(.02,p.y-floorHeight),phase=d*.78+p.z*.016+sin(p.z*.31)*.42+sin(p.z*.73+p.x*.15)*.18+time*1.05;vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));if(N.y<0.)N=-N;
 float r=ripple(p.xz);N=normalize(N+vec3((ripple(p.xz+vec2(.04,0.))-r)*1.1,0.,(ripple(p.xz+vec2(0.,.04))-r)*1.1));vec3 V=normalize(cameraPosition-wp);
 float n=noise(p.xz*2.7+vec2(time*.11,-time*.18));float lace=noise(p.xz*5.5+n*3.);
 vec3 deep=vec3(.003,.065,.28),shallow=vec3(.003,.28,.31);vec3 color=mix(shallow,deep,smoothstep(.7,7.,depth));color*=.90+.17*noise(p.xz*.38+vec2(0.,time*.03));
 float swellFace=sin(phase)*smoothstep(3.,7.,d)*(1.-smoothstep(24.,65.,d));
 color*=1.+swellFace*.18; color+=vec3(.008,.045,.033)*max(0.,swellFace);
 float cells=noise(p.xz*2.4+vec2(sin(time*.4)*.3,time*.10));float caustic=(1.-smoothstep(.035,.11,abs(cells-.49)))*(.45+.55*noise(p.xz*5.));color+=vec3(.06,.13,.085)*caustic*exp(-depth*.85);
 color=mix(vec3(.54,.48,.28),color,smoothstep(.01,.20,depth));
 float fresnel=pow(1.-max(0.,dot(N,V)),4.);color=mix(color,vec3(.018,.21,.42),fresnel*.23);
 float crest=pow(max(0.,cos(phase+.28)),22.)*smoothstep(.5,2.,d)*(1.-smoothstep(16.,30.,d));
 float trailing=pow(max(0.,cos(phase-.85)),3.)*smoothstep(.1,2.,d)*(1.-smoothstep(9.,20.,d));
 float shore=exp(-pow((d-(.5+.5*sin(time*.9-p.z*.02))*.8)/.55,2.));
 float web=smoothstep(.40,.62,lace)*(.45+.55*noise(p.xz*1.4-time*.11));float foam=clamp(crest*smoothstep(.15,.65,noise(p.xz*.65+time*.07))*(.50+.75*lace)+trailing*web*.85+shore*(.4+.5*lace),0.,.95);color=mix(color,vec3(.87,.96,.91),foam);
 vec3 H=normalize(V+normalize(vec3(.32,.48,-.82)));
 float sparkle=pow(max(0.,dot(N,H)),95.);float sheen=pow(max(0.,dot(N,H)),20.);
 color+=vec3(.90,.87,.68)*sparkle*(.35+.65*noise(p.xz*7.))+vec3(.015,.033,.030)*sheen;
 float fog=1.-exp(-pow(length(cameraPosition-wp)*.0045,2.));color=mix(color,vec3(.38,.57,.70),fog);gl_FragColor=vec4(color,smoothstep(-.04,.04,wet));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const nearGeo=new T.PlaneGeometry(280,330,300,340);nearGeo.rotateX(-Math.PI/2);nearGeo.translate(35,0,-105);const near=new T.Mesh(nearGeo,material);near.frustumCulled=false;root.add(near);
 const farGeo=new T.PlaneGeometry(2800,3000,80,80);farGeo.rotateX(-Math.PI/2);farGeo.translate(0,-.15,-1770);root.add(new T.Mesh(farGeo,material));
 return{root,update(t:number){uniforms.time.value=t;},dispose(){nearGeo.dispose();farGeo.dispose();material.dispose();root.removeFromParent();}};
}
