// Usage: node --import tsx bench/fx-timing.bench.ts <path-to-src> (compare two trees).
import {createBreakProfile} from '../src/break-profile';
const root=process.argv[2];
const {ridingDefaults}=await import(root+'/wave.ts');const {createWhitewater}=await import(root+'/whitewater.ts');const {createCrestSpray}=await import(root+'/crest-spray.ts');const {createArcadeCrest}=await import(root+'/arcade-crest.ts');
const s={...ridingDefaults,profile:createBreakProfile('jbay')};const ww=createWhitewater(),cs=createCrestSpray(),ac=createArcadeCrest();
for(let i=0;i<10;i++){ww.update(60+i/30,s,1,undefined,0,true);cs.update(60+i/30,s,1,undefined,true);ac.update(60+i/30,s,undefined,true);}
const t0=performance.now();for(let i=0;i<40;i++){ww.update(61+i/30,s,1,undefined,0,true);}const t1=performance.now();for(let i=0;i<40;i++){cs.update(61+i/30,s,1,undefined,true);ac.update(61+i/30,s,undefined,true);}const t2=performance.now();
console.log(root.split('/').at(-2),'whitewater',((t1-t0)/40).toFixed(2),'ms  crest+arcade',((t2-t1)/40).toFixed(2),'ms');
