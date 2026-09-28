import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HTS_AERIAL_BANK,HTS_NORTH_REEF,htsDeepChannelMask,getHtsAerialField,htsImageBankSample,htsImageWaterMask,htsRefractedTravel} from './atlas-hts-aerial';

const gradient=(x:number,y:number)=>{
 const h=.002,gx=(htsRefractedTravel(x+h,y)-htsRefractedTravel(x-h,y))/(2*h),gy=(htsRefractedTravel(x,y+h)-htsRefractedTravel(x,y-h))/(2*h);
 const length=Math.hypot(gx,gy);return {x:gx/length,y:gy/length,length};
};
test('HTs separates the two coasts and rejects the peninsula, beach and village',()=>{
 for(const [x,y] of [[.25,.22],[.40,.60],[.55,.55],[.34,.07],[.20,.50],[.59,.90]])
  assert.equal(htsImageWaterMask(x,y),0,`dry coast ${x},${y}`);
 for(const [x,y] of [[.9,.8],[.7,.30],[.08,.50],[.1,.78],[.60,.46]])
  assert.equal(htsImageWaterMask(x,y),1,`ocean ${x},${y}`);
 for(const [x,y] of HTS_AERIAL_BANK)assert.equal(htsImageWaterMask(x,y),1,'main break is in water');
});
test('HTs follows the reference from the outer reef elbow across the bay mouth',()=>{
 const deep=gradient(.9,.5),lip=gradient(.665,.505),bend=gradient(.58,.48),inside=gradient(.485,.370);
 assert.ok(deep.x<-.98&&deep.y>.14&&deep.y<.20,'local fronts follow the reference nearly north-south crests');
 assert.ok(lip.length>deep.length*4,'shelf slows incoming fronts');
 assert.ok(lip.x<-.9&&lip.y>.25,'outer lip turns toward the reef');
 assert.ok(bend.x<-.7&&bend.y>.5,'front turns southwest around the outer elbow');
 assert.ok(inside.x<-.5&&inside.y>.65,'inside crest turns southwest onto the remaining ledge');
 const west=gradient(.07,.70);
 assert.ok(west.x>.65&&west.y<-.65,'western coast still receives southwest swell');
});
test('HTs breaks successively north along the bank, with a short shoreward whitewater corridor',()=>{
 const f=getHtsAerialField();let previous=-Infinity;
 for(const [x,y] of HTS_AERIAL_BANK){
  const arrival=18+(htsRefractedTravel(x,y)-f.start)*f.scale;
  assert.ok(arrival>previous,'right-hand peel advances up the east coast');previous=arrival;
 }
 const first=HTS_AERIAL_BANK[0],last=HTS_AERIAL_BANK.at(-1)!;
 const duration=(htsRefractedTravel(...last)-htsRefractedTravel(...first))*f.scale;
 assert.ok(duration>20&&duration<24,'retains the existing HTs ride pacing');
 assert.ok(htsImageBankSample(.535,.353).distance<0,'offshore remains unbroken');
 assert.ok(htsImageBankSample(.535,.421).distance>0,'whitewater washes toward the reef');
 for(const [x,y] of [[.45,.2],[.70,.9],[.8,.5],[.63,.58]]){
  const i=(Math.round(y*(f.size-1))*f.size+Math.round(x*(f.size-1)))*4;
  assert.equal(f.maskData[i+2],0,'no generic whitewater crossing the other reef flats');
 }
 assert.ok(f.arrival.every(Number.isFinite),'field interpolation has no invalid arrivals');
});

test('the separate northern reef break remains active without reusing the old southern track',()=>{
 const f=getHtsAerialField();
 for(const [x,y] of HTS_NORTH_REEF.slice(1,-1)){
  const i=(Math.round(y*(f.size-1))*f.size+Math.round(x*(f.size-1)))*4;
  assert.ok(f.maskData[i]>.95*255,'northern break remains offshore');
  assert.ok(f.maskData[i+2]>.7*255,'northern reef receives its own breaking band');
 }
 assert.ok(HTS_AERIAL_BANK.every(p=>p[1]<.52),'main surf follows the southern rim of the widened bay mouth');
});

test('the deep channel between the two reefs stays free of breaking whitewater',()=>{
 const f=getHtsAerialField();
 for(const [x,y] of [[.50,.32],[.60,.33],[.67,.42],[.75,.30]]){
  assert.equal(htsDeepChannelMask(x,y),1,'deep channel core');
  const i=(Math.round(y*(f.size-1))*f.size+Math.round(x*(f.size-1)))*4;
  assert.equal(f.maskData[i+2],0,'no breaking coverage in the pass');
  assert.equal(htsImageWaterMask(x,y),1,'unbroken swell can still cross the channel');
 }
 for(const [x,y] of [...HTS_AERIAL_BANK,[.446,.275] as const,[.454,.294] as const])
  assert.equal(htsDeepChannelMask(x,y),0,'both shallow breaking ledges are preserved');
});
