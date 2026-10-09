import * as T from 'three';

/**
 * Sky dome for the menu loops: saturated cobalt gradient, HDR sun (optionally
 * the striped retro sunset disc), and raymarched cumulus whose shapes churn on
 * a closed path through noise space so they loop with the video.
 */
export type CloudLook={
 cover:number;base:number;top:number;
 /** Noise frequency per metre (~1/1500 for puffy fair-weather cumulus). */
 scale:number;density?:number;
 lit:T.Color;shade:T.Color;
 /** How far the noise loop travels (churn amount). */
 churn?:number;
 /** Silver lining strength toward the sun. */
 silver?:number;
 /** Fade distance (m) into the horizon haze. */
 fade?:number;
 steps?:number;
 /** Shifts the cloud field (metres) to frame clouds where the shot wants them. */
 offset?:T.Vector2;
};
export type SkyLook={
 zenith:T.Color;mid:T.Color;horizon:T.Color;
 /** Warm band hugging the horizon (sunset pinks). */
 glow?:T.Color;glowHeight?:number;
 /** Ocean-side colour below the horizon (seen only past the water's edge). */
 below?:T.Color;
 sunDir:T.Vector3;sunColor:T.Color;sunSize?:number;sunGlow?:number;sunHalo?:number;
 showSun?:boolean;retroSun?:boolean;sunEdge?:T.Color;
 /** Brightens the sky around the sun direction. */
 sunAura?:number;
 clouds?:CloudLook;
};

export function createSky(look:SkyLook,time:{value:number},loop:number,radius=1800){
 const c=look.clouds;
 const uniforms={
  uTime:time,uLoop:{value:loop},
  uZenith:{value:look.zenith},uMid:{value:look.mid},uHorizon:{value:look.horizon},uGlow:{value:look.glow??look.horizon},uGlowH:{value:look.glowHeight??.06},
  uBelow:{value:look.below??look.horizon.clone().multiplyScalar(.6)},
  uSunDir:{value:look.sunDir},uSunColor:{value:look.sunColor},uSunSize:{value:look.sunSize??.012},uSunGlow:{value:look.sunGlow??.6},uSunHalo:{value:look.sunHalo??.25},
  uShowSun:{value:look.showSun===false?0:1},uRetro:{value:look.retroSun?1:0},uSunEdge:{value:look.sunEdge??new T.Color(1,.2,.1)},uSunAura:{value:look.sunAura??.15},
  uClouds:{value:c?1:0},uCover:{value:c?.cover??0},uBase:{value:c?.base??1200},uTop:{value:c?.top??2600},uScale:{value:c?.scale??1/1500},uDensity:{value:c?.density??.05},
  uLit:{value:c?.lit??new T.Color(1,1,1)},uShade:{value:c?.shade??new T.Color(.5,.55,.8)},uChurn:{value:c?.churn??.25},uSilver:{value:c?.silver??.6},uFade:{value:c?.fade??30000},uSteps:{value:c?.steps??56},
  uCloudOffset:{value:c?.offset??new T.Vector2()},
 };
 const material=new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,
  vertexShader:/* glsl */`varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader:/* glsl */`
   uniform float uTime,uLoop,uGlowH,uSunSize,uSunGlow,uSunHalo,uShowSun,uRetro,uSunAura,uClouds,uCover,uBase,uTop,uScale,uDensity,uChurn,uSilver,uFade,uSteps;
   uniform vec3 uZenith,uMid,uHorizon,uGlow,uBelow,uSunDir,uSunColor,uSunEdge,uLit,uShade;uniform vec2 uCloudOffset;
   varying vec3 vDir;
   float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
   float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
   float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
   float billow(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*(1.-abs(2.*noise(p)-1.));p=p*2.11+vec3(5.1,1.3,7.7);a*=.5;}return s;}
   vec3 wob;
   float density(vec3 p){
    float h=(p.y-uBase)/(uTop-uBase);if(h<0.||h>1.)return 0.;
    vec3 q=vec3(p.x+uCloudOffset.x,p.y,p.z+uCloudOffset.y)*uScale+wob;
    float cov=smoothstep(1.-uCover,1.-uCover+.28,fbm(q*vec3(.33,0.,.33)+vec3(3.1,0.,7.4)));
    float d=cov-h*h*.85-(1.-billow(q*1.7))*.42;
    return max(d,0.)*smoothstep(0.,.07,h)*uDensity;
   }
   vec3 skyGrad(vec3 d){
    float e=d.y;
    vec3 c=e>0.?mix(uMid,uZenith,smoothstep(.0,.75,pow(e,.7))):uBelow;
    if(e>0.)c=mix(uHorizon,c,smoothstep(0.,.32,e));
    c=mix(c,uGlow,exp(-max(e,0.)/max(uGlowH,1e-3))*step(0.,e));
    float s=max(dot(d,uSunDir),0.);
    vec3 chroma=uSunColor/max(max(uSunColor.r,uSunColor.g),max(uSunColor.b,1e-4));
    c+=chroma*uSunAura*pow(s,8.)*.35;
    return c;
   }
   void main(){
    vec3 d=normalize(vDir);
    vec3 col=skyGrad(d);
    float s=dot(d,uSunDir);
    if(uShowSun>.5){
     float ang=acos(clamp(s,-1.,1.));
     float disc=smoothstep(uSunSize,uSunSize*.94,ang);
     if(uRetro>.5){
      float yy=(d.y-uSunDir.y)/uSunSize; // -1 bottom .. 1 top
      float band=fract(yy*4.5+.15);
      float gap=smoothstep(.15,-.6,yy)*.55;
      disc*=step(gap,band);
      vec3 sc=mix(uSunEdge,uSunColor,smoothstep(-1.1,.9,yy));
      col=mix(col,sc,disc);
      col+=uSunEdge*uSunGlow*.08*exp(-max(ang-uSunSize,0.)/(uSunSize*.9));
     }else{
      col+=uSunColor*disc;
      vec3 chroma=uSunColor/max(max(uSunColor.r,uSunColor.g),max(uSunColor.b,1e-4));
      col+=chroma*uSunGlow*1.5*exp(-max(ang-uSunSize,0.)/(uSunSize*1.6));
     }
     col+=uSunColor/max(max(uSunColor.r,uSunColor.g),max(uSunColor.b,1e-4))*uSunHalo*.6*pow(max(s,0.),60.);
    }
    if(uClouds>.5&&d.y>.004){
     float ph=6.2831853*uTime/uLoop;wob=vec3(cos(ph),sin(ph)*.6,sin(ph))*uChurn;
     float camY=cameraPosition.y;
     float t0=(uBase-camY)/d.y,t1=min((uTop-camY)/d.y,uFade*1.25);
     if(t1>t0){
      int N=int(uSteps);float dt=(t1-t0)/uSteps;
      float jit=hash(vec3(gl_FragCoord.xy,3.7));
      float tr=1.;vec3 acc=vec3(0.);
      float mu=dot(d,uSunDir);
      float hg=.5*((1.-.36)/pow(1.+.36-1.2*mu,1.5))+.5*((1.-.09)/pow(1.+.09+.6*mu,1.5));
      for(int i=0;i<128;i++){
       if(i>=N||tr<.02)break;
       float t=t0+(float(i)+jit)*dt;vec3 p=vec3(0.,camY,0.)+d*t;
       float den=density(p);
       if(den>0.){
        float ld=0.,ls=(uTop-uBase)*.09;
        for(int j=0;j<5;j++)ld+=density(p+uSunDir*ls*(float(j)+.5));
        float trL=exp(-ld*ls*1.2);
        float h=(p.y-uBase)/(uTop-uBase);
        float powder=1.-exp(-den*ls*3.);
        vec3 lum=uLit*trL*(.55+uSilver*hg)*mix(.6,1.,powder)+uShade*(.45+.55*h);
        float a=1.-exp(-den*dt);
        float fade=exp(-t/uFade);
        acc+=tr*a*mix(skyGrad(d),lum,fade);
        tr*=1.-a;
       }
      }
      col=col*tr+acc;
     }
    }
    gl_FragColor=vec4(col,1.);
   }`,
 });
 const mesh=new T.Mesh(new T.SphereGeometry(radius,64,32),material);
 mesh.frustumCulled=false;mesh.renderOrder=-1000;
 return {mesh,material,uniforms};
}
