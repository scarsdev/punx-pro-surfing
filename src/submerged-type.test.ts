import test from 'node:test';
import assert from 'node:assert/strict';
import {coverFraction,typePixelRatio} from './submerged-type';

test('a cover-fitted loop shows the whole of its narrower axis and crops the other',()=>{
 // 16:9 video on a 16:9 screen: all of it.
 assert.deepEqual(coverFraction(16/9,16/9),[1,1]);
 // Wider screen: full width, the top and bottom cropped; taller screen: full height, the sides cropped.
 const [wx,wy]=coverFraction(16/9,21/9);assert.equal(wx,1);assert.ok(wy<1&&wy>.7);
 const [tx,ty]=coverFraction(16/9,9/16);assert.equal(ty,1);assert.ok(tx<.35);
});

test('the type is drawn at the screen\'s density, at most 2x, capped near 5 megapixels for weak machines',()=>{
 assert.equal(typePixelRatio(1,1440,900),1);
 assert.equal(typePixelRatio(2,1440,900),Math.min(2,Math.sqrt(5.3e6/(1440*900))));
 assert.equal(typePixelRatio(3,800,600),2);
 // A 4K window at 2x would be 33 MP: held to the cap, never below 0.75.
 const r=typePixelRatio(2,3840,2160);assert.ok(r*r*3840*2160<=5.31e6&&r>=.75);
 assert.equal(typePixelRatio(0,1280,720),1);
});
