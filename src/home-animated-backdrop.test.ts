import assert from 'node:assert/strict';
import test from 'node:test';
import {homeBackdropSceneParam,homeBackdropUrl,pickHomeBackdropScene} from './home-animated-backdrop';

test('home backdrop chooses each authored scene deterministically',()=>{
 assert.equal(pickHomeBackdropScene(()=>.1),'cloudbreak');
 assert.equal(pickHomeBackdropScene(()=>.9),'desert-point');
 assert.equal(homeBackdropSceneParam('cloudbreak'),'cloudbreak');
 assert.equal(homeBackdropSceneParam('desert-point'),'ill-v3');
});

test('home backdrop URL targets the existing animated stage entry',()=>{
 assert.equal(homeBackdropUrl('cloudbreak'),'/debug/beach-stage/index.html?scene=cloudbreak&presentation=home');
 assert.equal(homeBackdropUrl('desert-point'),'/debug/beach-stage/index.html?scene=ill-v3&presentation=home');
});
