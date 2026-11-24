import test from 'node:test';
import assert from 'node:assert/strict';
import {SURFER_IDS,SURFERS,formerSurferId,migrateSurferIds,surferForName,SURFER_ID_MIGRATION_KEY} from './surf-roster';
import {validateAssignments} from './audio-allocations';

// The roster's earlier ids and names, written backwards: they are nobody the game may name, and are kept out of it
// (surf-roster.ts knows them only by hash). Slot for slot with SURFER_IDS.
const back=(text:string)=>[...text].reverse().join('');
const OLD_IDS=['retals-yllek','nerruc-mot','anidem-leirbag','ayimam-norrab','gniwe-nahte','yrneh-enad','zenitram-ybbob','tnayrb-yrrah'].map(back);
const OLD_NAMES=['retalS ylleK','I A','anideM leirbaG','ayimaM norraB','gniwE nahtE','yrneH enaD','zenitraM ybboB','tnayrB yrraH'].map(back);
const LAST_NAMES=['edalS ymmiJ','seniB ydnaR','aidneM ybbaR','ayimaT JB','gnilweY notE','yrneD enaH','zenitraB ybboM','tnaryH yrraB'].map(back);

function store(seed:Record<string,string>){
 const data=new Map(Object.entries(seed));
 return {data,get length(){return data.size;},key:(i:number)=>[...data.keys()][i]??null,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>void data.set(k,v),removeItem:(k:string)=>void data.delete(k)};
}

test('the ids from before the rename find their surfer, slot for slot, and nothing else does',()=>{
 OLD_IDS.forEach((id,i)=>assert.equal(formerSurferId(id),SURFER_IDS[i]));
 for(const id of [...SURFER_IDS,'fantasy-queen','','surfer'])assert.equal(formerSurferId(id),undefined);
 for(const id of SURFER_IDS)assert.ok(!OLD_IDS.includes(id),`${id} is a new id`);
});
test('heats saved under either set of earlier names still find their surfer',()=>{
 OLD_NAMES.forEach((name,i)=>assert.equal(surferForName(name)?.id,SURFER_IDS[i]));
 LAST_NAMES.forEach((name,i)=>assert.equal(surferForName(name)?.id,SURFER_IDS[i]));
 SURFERS.forEach(s=>assert.equal(surferForName(s.name)?.id,s.id));
 assert.equal(surferForName('Nobody Atall'),undefined);
});
test('a browser\'s saves move to the new ids once: keys and values, never over something newer',()=>{
 const s=store({'breakwater-selected-surfer':OLD_IDS[1],[`breakwater-career-v1:${OLD_IDS[0]}`]:'{"wins":3}',[`breakwater-career-v1:${OLD_IDS[2]}`]:'old',[`breakwater-career-v1:${SURFER_IDS[2]}`]:'new',
  stats:JSON.stringify({[OLD_IDS[6]]:{air:2},'fantasy-queen':{air:1}}),other:'left-alone and well-known',camera:back('wollof-yllek')});
 assert.equal(migrateSurferIds(s),5);
 assert.equal(s.getItem('camera'),'lip-follow','the camera view once named after a surfer');
 assert.equal(s.getItem('breakwater-selected-surfer'),SURFER_IDS[1]);
 assert.equal(s.getItem(`breakwater-career-v1:${SURFER_IDS[0]}`),'{"wins":3}');assert.equal(s.getItem(`breakwater-career-v1:${OLD_IDS[0]}`),null);
 assert.equal(s.getItem(`breakwater-career-v1:${SURFER_IDS[2]}`),'new','what was saved under the new id is kept');assert.equal(s.getItem(`breakwater-career-v1:${OLD_IDS[2]}`),null);
 assert.deepEqual(JSON.parse(s.getItem('stats')!),{[SURFER_IDS[6]]:{air:2},'fantasy-queen':{air:1}});
 assert.equal(s.getItem('other'),'left-alone and well-known');assert.equal(s.getItem(SURFER_ID_MIGRATION_KEY),'1');
 s.setItem('late',OLD_IDS[3]);assert.equal(migrateSurferIds(s),0,'once only');assert.equal(s.getItem('late'),OLD_IDS[3]);
});
test('a surfer\'s select sound assigned under his old id is his under the new one, unless he has a newer one',()=>{
 const old={clip:null,volume:.5},fresh={clip:null,volume:1};
 const a=validateAssignments({[`ui:surfer-${OLD_IDS[0]}`]:old,[`ui:surfer-${OLD_IDS[4]}`]:old,[`ui:surfer-${SURFER_IDS[4]}`]:fresh});
 assert.equal(a[`ui:surfer-${SURFER_IDS[0]}`]?.volume,.5);assert.equal(a[`ui:surfer-${SURFER_IDS[4]}`]?.volume,1);
 assert.equal(Object.keys(a).some(k=>OLD_IDS.some(id=>k.endsWith(id))),false,'no old id left');
});
