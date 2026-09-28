/** Low-resolution heat advection, fuelled by the actual SUPER AIR glyphs.
 * The existing HUD clock owns it: no independent loop, no work while hidden,
 * and pause/reduced-motion leave a fully formed, readable frozen wordmark.
 */
export function createSuperAirTitleFire(title:HTMLElement){
 const canvas=title.querySelector<HTMLCanvasElement>('.super-air-fire')!;
 const width=400,height=125,step=1/30;
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');
 let heat=new Float32Array(width*height),next=new Float32Array(width*height);
 let mask:Uint8ClampedArray|undefined,image:ImageData|undefined;
 const cap=new Uint8Array(width),fuel=new Float32Array(width);
 const sparks=Array.from({length:18},(_,i)=>({x:0,y:0,life:-i*.07,drift:0}));
 let time=0,accumulator=0,ready=false,preparing=false,disposed=false,randomSeed=0x5a17;
 const random=()=>{randomSeed^=randomSeed<<13;randomSeed^=randomSeed>>>17;randomSeed^=randomSeed<<5;return (randomSeed>>>0)/4294967296;};
 function prepare(){
  if(!ctx)return;
  preparing=true;
  // Rasterise the same SVG textLength/italic outline as the visible title.
  // Canvas measureText uses different kerning, especially at small HUD scales.
  const svg=title.querySelector('svg')!.cloneNode(true) as SVGSVGElement;
  svg.setAttribute('xmlns','http://www.w3.org/2000/svg');svg.setAttribute('width','800');svg.setAttribute('height','250');
  const glyph=svg.querySelector('text')!;
  glyph.setAttribute('style',`font:${getComputedStyle(title.querySelector('.super-air-glyphs')!).font}`);
  glyph.setAttribute('fill','#fff');glyph.setAttribute('stroke','none');
  const source=new Image();
  source.onload=()=>{
   if(disposed)return;
   const buffer=document.createElement('canvas');buffer.width=width;buffer.height=height;
   const ink=buffer.getContext('2d',{willReadFrequently:true});if(!ink)return;
   ink.drawImage(source,0,0,width,height);
   mask=ink.getImageData(0,0,width,height).data;image=ctx.createImageData(width,height);
   cap.fill(height);
   for(let x=0;x<width;x++)for(let y=0;y<height;y++)if(mask[(y*width+x)*4+3]>100){cap[x]=y;break;}
   ready=true;
   // Start already alight; a brief airborne cue must not wait for ignition.
   for(let i=0;i<32;i++)advance();
   paint();
  };
  source.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
 }
 function advance(){
  if(!mask)return;
  time+=step;
  for(let x=0;x<width;x++)fuel[x]=.78+.22*Math.sin(x*.09-time*7)+.16*Math.sin(x*.27+time*11);
  for(let y=0;y<height-2;y++){
   const drift=Math.round(Math.sin(y*.15-time*5)+.6*Math.sin(y*.33+time*3));
   for(let x=2;x<width-2;x++){
    const i=y*width+x,below=(y+2)*width+x+drift;
    let value=(heat[below]*2+heat[below-1]+heat[below+1]+heat[below-width])/5;
    value=Math.max(0,value-.011-random()*.025);
    if(mask[i*4+3])value=Math.max(value,(.54+y/height*.3)*fuel[x]+random()*.1);
    next[i]=value;
   }
  }
  [heat,next]=[next,heat];
  for(const spark of sparks){
   spark.life-=step;
   if(spark.life<=0){
    const x=20+Math.floor(random()*(width-40));
    if(cap[x]>=height)continue;
    spark.x=x;spark.y=cap[x];spark.life=.45+random()*.65;spark.drift=(random()-.5)*14;
   }else{spark.y-=step*38;spark.x+=step*(spark.drift+Math.sin(time*9+spark.y)*5);}
  }
 }
 function paint(){
  if(!ctx||!image||!mask)return;
  const pixels=image.data;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=y*width+x,p=i*4,t=heat[i],ink=mask[p+3]/255;
   // Preserve the counters and gaps: fire escapes above each glyph's edge.
   const plume=y<Math.min(cap[x],52)?Math.min(1,Math.max(0,(t-.12)*2.7)):0;
   const alpha=Math.max(ink,plume)*Math.min(1,y/9);
   pixels[p]=255;
   pixels[p+1]=Math.min(255,Math.max(18,(t-.15)*360));
   pixels[p+2]=Math.min(210,Math.max(0,(t-.58)*620));
   pixels[p+3]=alpha*255;
  }
  ctx.putImageData(image,0,0);
  ctx.lineWidth=.7;
  for(const spark of sparks)if(spark.life>0&&spark.y>2){
   ctx.strokeStyle=`rgba(255,220,117,${Math.min(.8,spark.life)})`;
   ctx.beginPath();ctx.moveTo(spark.x,spark.y);ctx.lineTo(spark.x-spark.drift*.02,spark.y+1.6);ctx.stroke();
  }
 }
 return {
  update(dt:number,visible:boolean,paused=false,reducedMotion=false){
   if(!visible){accumulator=0;return;}
   if(!ready&&!preparing)prepare();
   if(!ready||paused||reducedMotion)return;
   accumulator+=Number.isFinite(dt)?Math.min(.1,Math.max(0,dt)):0;
   if(accumulator<step)return;
   while(accumulator>=step){advance();accumulator-=step;}
   paint();
  },
  dispose(){disposed=true;heat=new Float32Array(0);next=new Float32Array(0);mask=undefined;image=undefined;canvas.width=0;canvas.height=0;}
 };
}
