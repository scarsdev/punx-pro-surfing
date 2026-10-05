/** Dev only: films the player's lip moves (frames and ride numbers) with a
 * short run-up and run-out, and posts each one to the dev server
 * (scripts/move-recorder-plugin.ts) for review. Frames are copied into a ring
 * of small canvases (a GPU copy, no encoding) and only JPEG-encoded once the
 * move has been ridden out. */
export type MoveRecorderData=Record<string,number|string|boolean|null|undefined>;
export function createMoveRecorder(source:HTMLCanvasElement,options:{every?:number;before?:number;after?:number;width?:number;maxFrames?:number}={}){
 const every=options.every??2,before=options.before??1.3,after=options.after??1,width=options.width??560,maxFrames=options.maxFrames??140;
 const pool:HTMLCanvasElement[]=[];
 let frames:{t:number;data:MoveRecorderData;canvas?:HTMLCanvasElement}[]=[],count=0,active=false,endAt=-1,name='move';
 const take=()=>{const c=pool.pop()??document.createElement('canvas'),h=Math.round(width*source.height/Math.max(1,source.width));if(c.width!==width||c.height!==h){c.width=width;c.height=h;}c.getContext('2d')!.drawImage(source,0,0,width,h);return c;};
 const release=(f:{canvas?:HTMLCanvasElement})=>{if(f.canvas)pool.push(f.canvas);f.canvas=undefined;};
 // Encoded off the main thread (toBlob): encoding every frame at once with
 // toDataURL froze the game for a second or more on a slow machine.
 const encode=(c:HTMLCanvasElement)=>new Promise<string|undefined>(done=>c.toBlob(b=>{if(!b)return done(undefined);const r=new FileReader();r.onload=()=>done(r.result as string);r.onerror=()=>done(undefined);r.readAsDataURL(b);},'image/jpeg',.75));
 function send(){
  const batch=frames,label=name;frames=[];
  Promise.all(batch.map(async f=>{const image=f.canvas?await encode(f.canvas):undefined;release(f);return {t:+f.t.toFixed(3),...f.data,image};}))
   .then(out=>fetch('/__move-recorder',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:label,frames:out})}))
   .then(r=>r.json()).then(r=>console.info('[move-recorder] saved',r)).catch(e=>console.warn('[move-recorder] not saved',e));
 }
 return {
  /** Call right after the frame renders; `move` names the lip move while one runs. */
  capture(t:number,data:MoveRecorderData,move?:string){
   count++;
   if(move&&!active){active=true;name=move;}
   if(move)endAt=-1;else if(active&&endAt<0)endAt=t+after;
   frames.push({t,data,canvas:count%every===0?take():undefined});
   if(!active)while(frames.length&&frames[0].t<t-before)release(frames.shift()!);
   while(frames.length>maxFrames)release(frames.shift()!);
   if(active&&endAt>=0&&t>=endAt){active=false;send();}
  },
  clear(){frames.forEach(release);frames=[];active=false;},
 };
}
