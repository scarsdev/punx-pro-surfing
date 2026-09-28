import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JBAY_AERIAL_BANK,getJbayAerialField,jbayImageBankSample,jbayImageShoreline,jbayImageWaterMask,jbayRefractedTravel} from './atlas-jbay-aerial';

const gradient=(x:number,y:number)=>{
 const h=.002,gx=(jbayRefractedTravel(x+h,y)-jbayRefractedTravel(x-h,y))/(2*h),gy=(jbayRefractedTravel(x,y+h)-jbayRefractedTravel(x,y-h))/(2*h);
 const length=Math.hypot(gx,gy);return {x:gx/length,y:gy/length,length};
};
test('J-Bay keeps the point, houses, sand and coastal rocks out of the water pass',()=>{
 for(const [x,y] of [[.35,.5],[.575,.435],[.48,.60],[.49,.85],[.40,.1]])
  assert.equal(jbayImageWaterMask(x,y),0,`dry point ${x},${y}`);
 for(const [x,y] of JBAY_AERIAL_BANK)assert.equal(jbayImageWaterMask(x,y),1,'the racing line stays over the coastal reef');
 for(let i=0;i<=100;i++){
  const y=i/100,x=jbayImageShoreline(y);
  assert.equal(jbayImageWaterMask(x-.005,y),0,'no foam inland of the shoreline');
  assert.equal(jbayImageWaterMask(x+.02,y),1,'exposed water remains active along the full beach');
 }
});
test('local J-Bay swell enters from the lower right then slows and turns onto the shelf',()=>{
 const offshore=gradient(.9,.6),point=gradient(.67,.44),upper=gradient(.615,.27),beach=gradient(.57,.72);
 assert.ok(offshore.x<-.55&&offshore.x>-.60&&offshore.y<-.80,'local incident fronts travel northwest');
 assert.ok(point.length>offshore.length*4,'point shelf slows the arriving swell');
 assert.ok(point.x<-.97&&Math.abs(point.y)<.20,'fronts turn west onto the point');
 assert.ok(upper.x<-.98&&upper.y>-.1,'upper racing wall refracts onto the coastal reef');
 assert.ok(beach.x<-.9&&beach.length>offshore.length*2,'southern beaches receive refracted swell too');
});
test('the J-Bay right-hand peel progresses north without reversing at the point',()=>{
 const field=getJbayAerialField();let previous=-Infinity;
 for(const [x,y] of JBAY_AERIAL_BANK){
  const arrival=(jbayRefractedTravel(x,y)-field.start)*field.scale;
  assert.ok(arrival>previous,'successive sections break northward');previous=arrival;
 }
 const duration=(jbayRefractedTravel(...JBAY_AERIAL_BANK.at(-1)!)-jbayRefractedTravel(...JBAY_AERIAL_BANK[0]))*field.scale;
 assert.ok(duration>60&&duration<68,'the full racing line retains the long J-Bay ride pacing');
 assert.ok(jbayImageBankSample(.695,.44).distance<0,'offshore wave faces stay unbroken');
 assert.ok(jbayImageBankSample(.645,.44).distance>0,'whitewater washes shoreward of the reef lip');
});
test('packed J-Bay field retains a finite continuous phase and excludes offshore breaking',()=>{
 const f=getJbayAerialField();assert.ok(f.arrival.every(Number.isFinite));
 for(const [x,y] of [[.90,.60],[.80,.45],[.80,.85],[.652,.44],[.516,.75]]){
  const i=Math.round(y*(f.size-1))*f.size+Math.round(x*(f.size-1)),q=i*4;
  const arrival=(f.travelData[q]*256+f.travelData[q+1])/65535*3-1.5;
  assert.ok(Math.abs(arrival-f.arrival[i])<.00005,'16-bit texture keeps the computed phase');
  const d=(f.travelData[q+2]*256+f.travelData[q+3])/65535*.8-.4;
  if(x>.7)assert.ok(d<-.05,'deep water never receives whitewater');
  else assert.ok(d>0,'the shallow coastal band breaks');
 }
});
