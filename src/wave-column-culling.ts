import * as THREE from 'three';

// The breaking wave's sheet is rebuilt on the CPU column by column (one column per crest sample), every frame.
// Only the columns the camera can see need that: the rest are rebuilt in turn, every `refresh`-th frame, so none is
// more than that many frames old in a reflection or a mirror copy. "In view" is judged from each column's extent when
// it was last built, grown by `margin` metres, against the camera's frustum widened by `widen`: the wave is rebuilt
// before the camera moves in a frame. A camera cut can still bring skipped columns into view; catchUp builds those
// once the camera has moved.
export const WAVE_COLUMN_CULLING={refresh:8,margin:4,widen:1.25};

export function createWaveColumnCulling(columns:number,options=WAVE_COLUMN_CULLING){
 const extent=new Float32Array((columns+1)*6).fill(NaN); // xMin yMin zMin xMax yMax zMax, in the sheet's own space
 const builtTurn=new Int32Array(columns+1).fill(-1);
 const frusta=[new THREE.Frustum(),new THREE.Frustum()],m=new THREE.Matrix4(),box=new THREE.Box3();
 let views=0,turn=0,all=true,lastTime=NaN,built=0;
 function setViews(camera:THREE.Camera,objects:readonly (THREE.Object3D|undefined)[],widen:number){
  views=0;
  for(const o of objects){
   if(!o||!worldVisible(o)||views>=frusta.length)continue;
   m.copy(camera.projectionMatrix);m.elements[0]/=widen;m.elements[5]/=widen;
   frusta[views++].setFromProjectionMatrix(m.multiply(camera.matrixWorldInverse).multiply(o.matrixWorld),camera.coordinateSystem,camera.reversedDepth);
  }
 }
 function inView(i:number){
  const b=i*6,g=options.margin;box.min.set(extent[b]-g,extent[b+1]-g,extent[b+2]-g);box.max.set(extent[b+3]+g,extent[b+4]+g,extent[b+5]+g);
  for(let v=0;v<views;v++)if(frusta[v].intersectsBox(box))return true;
  return false;
 }
 const worldVisible=(o:THREE.Object3D)=>{for(let p:THREE.Object3D|null=o;p;p=p.parent)if(!p.visible)return false;return true;};
 return {
  /** Starts a rebuild seen by `camera` through each visible object drawing the sheet (the wave, its A-frame copy).
   * cull=false (or a jump in time) rebuilds every column. */
  begin(camera:THREE.Camera,objects:readonly (THREE.Object3D|undefined)[],time:number,cull=true){
   turn++;views=0;built=0;
   all=!cull||!(Math.abs(time-lastTime)<.25);lastTime=time;
   if(!all)setViews(camera,objects,options.widen);
  },
  /** Whether column i (of every `step`-th) is rebuilt this time. */
  due(i:number,step=1){
   if(all)return true;
   const b=i*6;if(Number.isNaN(extent[b]))return true;
   if(Math.floor(i/step)%options.refresh===turn%options.refresh)return true;
   return inView(i);
  },
  /** Once the camera has moved this frame: builds (with `build`) each column in its view that this rebuild skipped.
   * Returns how many were built (0 unless a cut brought them into view). */
  catchUp(camera:THREE.Camera,objects:readonly (THREE.Object3D|undefined)[],build:(i:number)=>void,step=1){
   if(all)return 0;
   camera.updateWorldMatrix(true,false);setViews(camera,objects,1);
   let n=0;
   for(let i=0;i<=columns;i+=step)if(builtTurn[i]!==turn&&(Number.isNaN(extent[i*6])||inView(i))){build(i);n++;}
   return n;
  },
  /** Records rebuilt column i's extent from its vertices (xyz triples) in positions[from, to). */
  record(i:number,positions:ArrayLike<number>,from:number,to:number,step=3){
   let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
   for(let k=from;k<to;k+=step){const x=positions[k],y=positions[k+1],z=positions[k+2];
    if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}
   const b=i*6;extent[b]=x0;extent[b+1]=y0;extent[b+2]=z0;extent[b+3]=x1;extent[b+4]=y1;extent[b+5]=z1;builtTurn[i]=turn;built++;
  },
  /** Columns rebuilt since begin (diagnostics). */
  get built(){return built;},
  /** The smallest z any column reached when last built (the sheet's seaward edge). */
  minZ(step=1){let z=Infinity;for(let i=0;i<=columns;i+=step){const v=extent[i*6+2];if(v<z)z=v;}return z;},
 };
}
