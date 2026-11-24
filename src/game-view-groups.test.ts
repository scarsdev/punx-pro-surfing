import test from 'node:test';
import assert from 'node:assert/strict';
import {GAME_CAMERA_OPTIONS,isCarparkView} from './game-camera';
import {GAME_VIEW_COLUMNS,GAME_VIEW_GROUPS,GAME_VIEW_INFO,groupGameViews} from './game-view-groups';

const flat=(options:readonly {value:string;label:string}[])=>groupGameViews(options).flatMap(g=>g.views.map(v=>v.value));

test('the picker offers every view the ‹ › cycler does, each exactly once',()=>{
 const cycler=GAME_CAMERA_OPTIONS.map(o=>o.value),picker=flat(GAME_CAMERA_OPTIONS);
 assert.deepEqual([...picker].sort(),[...cycler].sort());
 assert.equal(new Set(picker).size,picker.length,'no view twice');
});

test('a location without the Carpark view leaves it out of the picker too',()=>{
 const shown=GAME_CAMERA_OPTIONS.filter(o=>!isCarparkView(o.value));
 assert.deepEqual([...flat(shown)].sort(),shown.map(o=>o.value).sort());
 assert.ok(!flat(shown).includes('carpark'));
});

test('every game view sits in a family, with its own name and line',()=>{
 const groups=groupGameViews(GAME_CAMERA_OPTIONS);
 assert.ok(!groups.some(g=>g.id==='other'),`not in a family: ${groups.find(g=>g.id==='other')?.views.map(v=>v.value).join(', ')}`);
 for(const o of GAME_CAMERA_OPTIONS){const info=GAME_VIEW_INFO[o.value];assert.ok(info?.name&&info.line,`${o.value} needs a name and a line`);}
 const listed=GAME_VIEW_GROUPS.flatMap(g=>g.views);
 assert.equal(new Set(listed).size,listed.length,'a view listed in two families');
 assert.deepEqual(GAME_VIEW_COLUMNS.flat().sort(),GAME_VIEW_GROUPS.map(g=>g.id).sort(),'every family has a column');
});

test('a view no family lists still shows, under Other, named from its label',()=>{
 const groups=groupGameViews([...GAME_CAMERA_OPTIONS,{value:'new-view',label:'New view · from somewhere'},{value:'new-view',label:'New view · again'}]);
 const other=groups.find(g=>g.id==='other');
 assert.deepEqual(other?.views.map(v=>[v.value,v.name,v.line]),[['new-view','New view','from somewhere']]);
});
