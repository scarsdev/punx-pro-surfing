import {chromium} from '../../node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
// Foam audit sweep (src/wave-body-foam.ts): nothing may lay patterned or blotchy white over a standing wave's unbroken
// body, whatever draws it. For each break, water model and water art it rides a seeded wave (virtual clock), stops at
// each AGE and, from a few views round the curl, captures the frame as drawn (kept), the same without the sun's glint
// off the ripples (__breakwaterDev.foamAudit('frame'): a glint is the sun, not a mark on the wave) and the water's audit
// paint (foamAudit('paint'): blue the body more than 6 m ahead of the curl, magenta foam laid on it with no whitewater
// under it, cyan foam over whitewater). A view fails when, as patches (BLOB px or more, 6 px tall and 6 px through: not
// a fleck or a droplet, not a curtain's ragged lip line, not the bright horizon line along a far crest), over more than LIMIT of the body's pixels:
//  - magenta lies: foam invented on clear water; or
//  - white lies in the glint-free frame (brighter than a sky-lit sheen, unsaturated): what paints it straight into the
//    water's colour never reaches foam (the racing-section glisten did, Nov 2026), and only this catches its kind.
// Writes OUT/report.json and, per view, the frame and the paint (OUT/<break>-<model>-<art>-a<age>-<view>[-audit].jpg).
// Exits 1 on any failure.
// Usage: [PORT=5173] [BREAKS=teahupoo,temae,jbay,duranbah] [MODELS=a,b,c,d,e] [ARTS=0,1,2,4,3,6] [AGES=8,20] [ONLY=view,..]
//        [VARIANT=n [SEED=n]] [VIEW='name:px,py,pz,tx,ty,tz,fov' (world)] [QUERY='&barrel=round-real'] [LIMIT=.001]
//        [BLOB=150] [OUT=foam-audit] node tools/foam-audit/sweep.mjs
const env=process.env,list=(v,d)=>(v??d).split(',').filter(Boolean);
const breaks=list(env.BREAKS,'teahupoo,temae,jbay,duranbah'),models=list(env.MODELS,'a,b,c,d,e'),arts=list(env.ARTS,'0,1,2,4,3,6');
const ages=list(env.AGES,'8,20').map(Number),limit=+(env.LIMIT??.001),blob=+(env.BLOB??150),out=env.OUT??'foam-audit';
const extra=env.VIEW?[env.VIEW.split(':')[0],env.VIEW.split(':')[1].split(',').map(Number)]:null;
const names={0:'V1',1:'V2',2:'V3',4:'V4',3:'V5',6:'V6'};
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-gpu','--use-angle=metal']});
const report=[];let failed=0;
try{
 // (Pixels are counted from screenshots in a plain page: a WebGL canvas can't be read back after it presents. Classes
 // go by hue, so E's own picture transform and the grades can't move them.)
 const counter=await browser.newPage();
 const count=(frame,paint)=>counter.evaluate(async ([frame,paint,blob])=>{
  const read=async b64=>{const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();
   const c=new OffscreenCanvas(img.width,img.height),g=c.getContext('2d');g.drawImage(img,0,0);return {w:img.width,h:img.height,d:g.getImageData(0,0,img.width,img.height).data};};
  const f=await read(frame),p=await read(paint),n=f.w*f.h,white=new Uint8Array(n),mark=new Uint8Array(n);
  let body=0,clear=0,torn=0;
  for(let i=0;i<n;i++){const r=p.d[i*4],g=p.d[i*4+1],b=p.d[i*4+2];
   if(b>150&&b>r+90&&b>g+90){body++;clear++;}else if(r>150&&b>150&&r>g+90&&b>g+90){body++;clear++;mark[i]=1;}else if(g>150&&b>150&&g>r+90&&b>r+90){body++;torn++;continue;}else continue;
   const R=f.d[i*4],G=f.d[i*4+1],B=f.d[i*4+2];if(.2126*R+.7152*G+.0722*B>222&&Math.max(R,G,B)-Math.min(R,G,B)<45)white[i]=1;}
  // Patches: 4-connected runs at least `blob` big and a patch, not a line or a fleck (6 px tall, 6 px through on average):
  // the far crest against a bright horizon mirrors it as a long thin strip, V4's and V5's curtains fray a thin ragged line
  // along the lip line just ahead of the curl (streaky barrel foam, theirs by design), and V5's droplets are flecks.
  const patches=mask=>{let total=0,largest=0;const stack=[];
   for(let s=0;s<n;s++){if(mask[s]!==1)continue;let size=0,x0=f.w,x1=0,y0=f.h,y1=0;mask[s]=2;stack.push(s);
    while(stack.length){const i=stack.pop();size++;const x=i%f.w,y=(i-x)/f.w;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
     for(const j of [i-1,i+1,i-f.w,i+f.w]){if(j<0||j>=n||(j===i-1&&x===0)||(j===i+1&&x===f.w-1))continue;if(mask[j]===1){mask[j]=2;stack.push(j);}}}
    if(size<blob||y1-y0<5||size/(x1-x0+1)<6)continue;largest=Math.max(largest,size);total+=size;}
   return [total,largest];};
  const [invented]=patches(mark),[blobs,largest]=patches(white);
  return {body,clear,invented,torn,blobs,largest};},[frame.toString('base64'),paint.toString('base64'),blob]);
 for(const brk of breaks){
  const page=await browser.newPage({viewport:{width:960,height:540}});
  page.on('pageerror',e=>console.error(brk,'page error',e.message));
  await page.addInitScript(()=>{
   let seed=0x5eed1234;window.__reseed=s=>{seed=s;};Math.random=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
   let virtual=false,now=0;const realNow=performance.now.bind(performance),rAF=window.requestAnimationFrame.bind(window),queue=[];
   window.__vt={enable(){now=realNow();virtual=true;},steps(n){for(let i=0;i<n;i++){now+=1000/30;const cbs=queue.splice(0);for(const cb of cbs)cb(now);}}};
   window.requestAnimationFrame=cb=>{if(virtual){queue.push(cb);return queue.length;}return rAF(t=>virtual?queue.push(cb):cb(t));};
   performance.now=()=>virtual?now:realNow();
  });
  await page.goto(`http://127.0.0.1:${env.PORT??5173}/?graphics=4&character=legacy&look=r186&water=1&break=${brk}&seed=1&start=0&mode=freesurf&height=4&board=stepup&waterModel=c&autoPop=1${env.QUERY??''}`,{timeout:300000});
  await page.waitForFunction(()=>window.__breakwaterDev?.state?.()!==null&&window.__breakwaterDev?.foamAudit,null,{timeout:300000});
  await page.evaluate(()=>window.__vt.enable());
  await page.addStyleTag({content:'body>*:not(canvas):not(#app):not(#scene){visibility:hidden!important} canvas{visibility:visible!important}'});
  // (A wave of its own: SEED reseeds the game's randomness before VARIANT picks the break's variant.)
  if(env.VARIANT!==undefined)await page.evaluate(([v,seed])=>{if(seed)window.__reseed(seed);window.__breakwaterDev.variant(v);},[+env.VARIANT,+(env.SEED??0)]);
  // Ride on, kept a little ahead of the curl so the wave runs its course (place() moves the rider, not the wave).
  await page.evaluate(()=>{const d=window.__breakwaterDev;let peak=null;window.__ride=until=>{let st;for(let i=0;i<6000;i++){window.__vt.steps(3);st=d.state();
   if(st&&st.clip!=='Paddle'&&peak===null){d.place(0,0);peak=d.state().x;d.place(st.x-peak,0);}
   if(peak!==null&&i%5===0){const pk=d.peel();st=d.state();if(st&&!st.reason&&st.x<pk.x+9)d.place(pk.x+14-peak,0);}
   if(st&&st.age>=until)break;}return st;};});
  for(const age of ages){
   const st=await page.evaluate(age=>{const d=window.__breakwaterDev;d.timeScale(1);const st=window.__ride(age);d.timeScale(.01);window.__vt.steps(2);return st;},age);
   // Views: in front of the face down the line, behind the back toward the shoulder, high over the shoulder, and from
   // behind onto the sheet's far end, where it tapers into the sea.
   const views=await page.evaluate(()=>{const d=window.__breakwaterDev,x=d.peel().x,W=(x,u)=>d.sample(x,u),L=(p,dy)=>[p[0],p[1]+dy,p[2]];
    const end=d.foamAudit().sheet[1];
    return {front:[...L(W(x-4,.1),3),...L(W(x+55,3/7),0),60],back:[...L(W(x-4,.92),6),...L(W(x+70,.6),0),60],shoulder:[...L(W(x+30,0),14),...L(W(x+110,.5),0),60],
     end:[...L(W(end-110,.9),7),...L(W(end-20,.55),0),60]};});
   if(extra)views[extra[0]]=extra[1];
   if(env.ONLY)for(const k of Object.keys(views))if(!env.ONLY.split(',').includes(k))delete views[k];
   for(const model of models)for(const art of arts){
    await page.evaluate(([model,art])=>{const set=(id,v)=>{const s=document.getElementById(id);if(s&&s.value!==v){s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}));}};
     set('water-art',art);set('water-model',model);window.__vt.steps(4);},[model,art]);
    for(const [view,c] of Object.entries(views)){
     const tag=`${brk}-${model}-${names[art]}-a${age}-${view}`;
     await page.evaluate(c=>{const d=window.__breakwaterDev;d.foamAudit(false);d.view(...c);window.__vt.steps(3);},c);
     fs.writeFileSync(`${out}/${tag}.jpg`,await page.screenshot({type:'jpeg',quality:80}));
     await page.evaluate(()=>{window.__breakwaterDev.foamAudit('frame');window.__vt.steps(3);});
     const frame=await page.screenshot({type:'png'});
     await page.evaluate(()=>{window.__breakwaterDev.foamAudit('paint');window.__vt.steps(3);});
     const paint=await page.screenshot({type:'png'});fs.writeFileSync(`${out}/${tag}-audit.jpg`,await page.screenshot({type:'jpeg',quality:70}));
     await page.evaluate(()=>window.__breakwaterDev.foamAudit(false));
     const n=await count(frame,paint),foam=n.body?n.invented/n.body:0,white=n.clear?n.blobs/n.clear:0,fail=foam>limit||white>limit;failed+=fail?1:0;
     report.push({break:brk,model,art:names[art],age,view,rideAge:st?.age,...n,foam:+foam.toFixed(5),white:+white.toFixed(5),fail});
     console.log(fail?'FAIL':'ok  ',tag,`foam ${(foam*100).toFixed(2)}% white ${(white*100).toFixed(2)}% (largest ${n.largest} px) of ${n.body} body px`);
    }
   }
  }
  await page.close();
 }
}finally{fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,1));await browser.close();}
console.log(failed?`${failed} view(s) with white laid on a wave's unbroken body`:'nothing white on any unbroken wave body');
process.exit(failed?1:0);
