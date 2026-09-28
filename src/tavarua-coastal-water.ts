import type * as T from 'three';
import type {CoastalOcean} from './vendor/coastal-ocean';
import {createCoastalFinishWater} from './coastal-finish-water';
import {COASTAL_WATER_PRESETS} from './coastal-water-presets';
import {tavaruaCoastalBed} from './tavarua-coastal-profile';
import {tavaruaBeachHeight} from './tavarua-island';

export function createTavaruaCoastalWater(parent:T.Group,onReady:(water:CoastalOcean)=>void){
 return createCoastalFinishWater({parent,seaLevel:-tavaruaBeachHeight(0,0),sampleBed:tavaruaCoastalBed,style:COASTAL_WATER_PRESETS.cloudbreak,onReady});
}
