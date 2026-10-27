import test from 'node:test';
import assert from 'node:assert/strict';
import {SKATE_FITS,SKATE_FIT_KEY,SKATE_FIT_UNLOCKS_KEY,SURF_FIT_ID,readSkateFit,saveSkateFit,unlockSkateFit,unlockedSkateFits} from './skate-fits';

function memory(seed:Record<string,string>={}){const items=new Map(Object.entries(seed));return {getItem:(k:string)=>items.get(k)??null,setItem:(k:string,v:string)=>{items.set(k,v);},items};}

test('SURF comes first and wears nothing new; every other fit is a whole look of the game\'s own pieces',()=>{
 assert.equal(SKATE_FITS[0].id,SURF_FIT_ID);
 const surf=SKATE_FITS[0];assert.ok(!surf.top&&!surf.bottom&&!surf.hat&&!surf.shades&&!surf.backpack);
 assert.equal(new Set(SKATE_FITS.map(f=>f.id)).size,SKATE_FITS.length,'ids are unique');
 for(const fit of SKATE_FITS.slice(1)){
  const pieces=[fit.top,fit.bottom,fit.hat,fit.shades,fit.backpack].filter(Boolean).length;
  assert.ok(pieces>=2,`${fit.id} is more than one piece`);
  assert.match(fit.name,/^[A-Z ]+$/);assert.match(fit.blurb,/\.$/);
 }
});
test('no fit is named or described after a brand, a band or another game (the ReSkate mods are reference only)',()=>{
 const banned=/supreme|balenciaga|louis|vuitton|gucci|burberry|bape|kaws|margiela|north face|nuptse|fear of god|essentials|realtree|raiders|ray-?ban|nike|adidas|vans|thrasher|carhartt|shrek|mickey|disney|tony hawk|counter-?strike|n\.?w\.?a|doom|wu-?tang/i;
 for(const fit of SKATE_FITS)assert.doesNotMatch(`${fit.name} ${fit.blurb}`,banned,fit.id);
});
test('a player has SURF until a fit is earned; a dev build has them all',()=>{
 const storage=memory();
 assert.deepEqual([...unlockedSkateFits(storage)],[SURF_FIT_ID]);
 assert.equal(unlockedSkateFits(storage,true).size,SKATE_FITS.length);
 unlockSkateFit(storage,'street');unlockSkateFit(storage,'not-a-fit');unlockSkateFit(storage,'street');
 assert.deepEqual([...unlockedSkateFits(storage)],[SURF_FIT_ID,'street']);
 assert.deepEqual(JSON.parse(storage.items.get(SKATE_FIT_UNLOCKS_KEY)!),['street'],'SURF is never saved as earned');
});
test('only a fit the player has is worn; a locked or unknown saved fit reads as SURF',()=>{
 const storage=memory();
 assert.equal(saveSkateFit(storage,'hood-up'),false,'locked: not kept');assert.equal(readSkateFit(storage).id,SURF_FIT_ID);
 unlockSkateFit(storage,'hood-up');assert.equal(saveSkateFit(storage,'hood-up'),true);assert.equal(readSkateFit(storage).id,'hood-up');
 assert.equal(readSkateFit(memory({[SKATE_FIT_KEY]:'denim'})).id,SURF_FIT_ID,'saved but never earned');
 assert.equal(readSkateFit(memory({[SKATE_FIT_KEY]:'denim'}),true).id,'denim','a dev build has it');
 assert.equal(readSkateFit(memory({[SKATE_FIT_KEY]:'gone'}),true).id,SURF_FIT_ID);
 assert.equal(readSkateFit(undefined).id,SURF_FIT_ID,'no storage');
});
