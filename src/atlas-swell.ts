import * as THREE from 'three';
import type {BreakId} from './break-profile';
import {sampleReef} from './reef-topography';
import {snapperWorldToMap,snapperMapDistances} from './snapper-map';
import {sampleSwellRoute,sampleSwellSurface,SWELL_STUDIES,swellCycle,swellArrivalTime} from './atlas-swell-profile';

/** A coherent crest peels along the authored break, then leaves a whitewater fan.
 * Geometry and land/deep-channel masks are baked once; only time changes.
 */
export function createAtlasSwell(id:BreakId,length:number){
  const study=SWELL_STUDIES[id],columns=288,rows=112,offshore=190,inshore=study.washReach;
  const positions:number[]=[],coordinates:number[]=[],wetness:number[]=[],indices:number[]=[];
  for(let i=0;i<=columns;i++){
    const u=-.2+i/columns*1.4,r=sampleSwellRoute(id,length,u);
    for(let j=0;j<=rows;j++){
      const distance=-offshore+j/rows*(offshore+inshore),{x,z}=sampleSwellSurface(id,length,u,distance);
      let depth=Math.max(0,-sampleReef(id,x,z,length).height);
      if(id==='snapper'){
        // The topography deliberately leaves room under the separate rock
        // fingers. Use the traced land outline too, so lifted foam cannot
        // paint over those exposed rocks as if they were submerged reef.
        const map=snapperWorldToMap(x,z,length);
        depth=Math.min(depth,Math.max(0,-snapperMapDistances(map.x,map.y,length).coast)*.5);
      }
      positions.push(x,.6,z);
      coordinates.push(u,distance,swellArrivalTime(id,length,u,distance),r.power);
      // Deep water can carry a swell face but cannot spontaneously break.
      // Channel exits attenuate the existing wash rather than restart a crest.
      wetness.push(depth,study.exit==='channel'&&distance>0?Math.max(0,Math.min(1,(18-depth)/10)):1);
      if(i<columns&&j<rows){const a=i*(rows+1)+j,b=a+rows+1;indices.push(a,b,a+1,b,b+1,a+1);}
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('swellCoord',new THREE.Float32BufferAttribute(coordinates,4));
  geometry.setAttribute('wetness',new THREE.Float32BufferAttribute(wetness,2));
  geometry.setIndex(indices);geometry.computeBoundingSphere();
  const time={value:0};
  const shared=`
    uniform float swellTime,cycle,interval,heightScale,reach,snapper;
    float pulse(float t){return mod(t+cycle*10.,cycle);}
    float breakingMask(float u,float d){return smoothstep(mix(-.012,-.018,snapper),mix(.015,.002,snapper),u)*(1.-smoothstep(.97,1.035,u))*smoothstep(mix(-.5,-.8,snapper),mix(2.,.6,snapper),d);}
  `;
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{swellTime:time,cycle:{value:swellCycle(id)},interval:{value:study.interval},heightScale:{value:study.height},reach:{value:inshore},doubleUp:{value:id==='hts'?1:0},snapper:{value:id==='snapper'?1:0}},
    vertexShader:`${shared}
      attribute vec4 swellCoord;attribute vec2 wetness;
      varying vec4 coord;varying vec2 wet;varying vec2 seaPosition;
      void main(){coord=swellCoord;wet=wetness;seaPosition=position.xz;vec3 p=position;
        float lift=0.;
        for(int k=0;k<3;k++){
          float age=pulse(swellTime-float(k)*interval)-swellCoord.z;
          lift+=exp(-pow(age/.8,2.))*(k==1?1.:.78);
        }
        float edge=smoothstep(-.2,-.06,swellCoord.x)*(1.-smoothstep(1.06,1.2,swellCoord.x));
        // The shallow Snapper rock shelf pitches a strong lip; dry rock still
        // has zero displacement and is discarded by the same wet mask below.
        p.y+=lift*heightScale*swellCoord.w*edge*smoothstep(mix(.3,.08,snapper),mix(2.,.6,snapper),wetness.x)*exp(-max(0.,swellCoord.y)/reach*2.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`${shared}
      uniform float doubleUp;varying vec4 coord;varying vec2 wet;varying vec2 seaPosition;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main(){
        float u=coord.x,d=coord.y,edge=smoothstep(-.2,-.07,u)*(1.-smoothstep(1.07,1.2,u));
        float wetMask=smoothstep(mix(.25,.08,snapper),mix(1.2,.45,snapper),wet.x);if(wetMask*edge<.01)discard;
        float grain=noise(seaPosition*.8+vec2(swellTime*.15,-swellTime*.2));
        float broken=breakingMask(u,d)*wet.y;
        float turbulence=noise(seaPosition*.23+vec2(0.,swellTime*.33));
        float foam=0.,face=0.,glint=0.;
        float heavy=snapper*clamp((coord.w-.9)/1.9,0.,1.)*smoothstep(-45.,0.,d);
        for(int k=0;k<3;k++){
          float age=pulse(swellTime-float(k)*interval)-coord.z;
          float strength=k==1?1.:.78;
          float raggedAge=age+(grain-.5)*.28*broken;
          float lip=exp(-pow(raggedAge/(.43+.32*heavy),2.));
          // Behind the moving broken crest, only on the already-broken side of
          // the takeoff line. This makes a wedge, not a closed contour ring.
          float wake=smoothstep(-.18,.4,raggedAge)*(1.-smoothstep(5.+3.*heavy,12.+5.*heavy,age));
          float decay=exp(-max(0.,d)/reach*1.35)*(1.-smoothstep(reach*.8,reach,d));
          float foamEnergy=mix(min(1.5,coord.w),min(1.35,.75+.22*coord.w),snapper);
          float aeration=mix(.5+.35*grain+.15*turbulence,.15+.7*grain+.15*turbulence,snapper);
          foam+=(lip*.95+wake*aeration)*broken*decay*strength*foamEnergy;
          face+=exp(-pow((age+.55)/(.7+.65*heavy),2.))*(1.-broken*.3)*strength*(1.+.7*heavy);
          // An unbroken face is a dark blue swell ridge. Keep its optional
          // white spray as a much narrower, sparse hairline instead of a
          // broad capped band; full foam remains owned by the foam channel.
          float unbrokenSpray=exp(-pow(raggedAge/(.09+.025*heavy),2.));
          float sprayGrain=smoothstep(.48,.74,noise(seaPosition*1.7+vec2(swellTime*.18,-swellTime*.14)+vec2(float(k)*7.31,float(k)*3.17)));
          glint+=unbrokenSpray*(1.-broken)*(.08+.01*sprayGrain)*strength*sprayGrain;
          // HT's secondary wall catches the first at the double-up zone.
          float separation=2.5*(1.-smoothstep(-60.,0.,d));
          float doubleUpSpray=exp(-pow((age+separation)/(.10+.02*heavy),2.));
          glint+=doubleUp*doubleUpSpray*(1.-broken)*(1.-smoothstep(-8.,0.,d))*(.07+.02*sprayGrain)*strength*sprayGrain;
        }
        float offshoreFade=smoothstep(-190.,-155.,d);
        float alpha=(foam*.88+face*.27+glint)*wetMask*edge*offshoreFade;
        if(alpha<.008)discard;
        vec3 color=(vec3(.025,.14,.18)*face*.27+vec3(.68,.86,.84)*glint+vec3(.9,.97,.95)*foam*.88)/max(.001,face*.27+glint+foam*.88);
        gl_FragColor=vec4(color,min(.94,alpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const root=new THREE.Group();root.name=`${id}: authored peeling swell study`;
  const mesh=new THREE.Mesh(geometry,material);mesh.name='Incoming face, travelling lip and whitewater fan';mesh.frustumCulled=false;root.add(mesh);
  let disposed=false;
  return {root,update(seconds:number){time.value=seconds;},dispose(){if(disposed)return;disposed=true;root.clear();geometry.dispose();material.dispose();}};
}
