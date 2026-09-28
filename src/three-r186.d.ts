// Narrow bridge until DefinitelyTyped publishes r186. Matches the installed addon.
declare module 'three/addons/lights/SunLight.js' {
 import {Light,LightShadow,OrthographicCamera,ColorRepresentation} from 'three';
 export class SunLight extends Light {
  constructor(color?:ColorRepresentation,intensity?:number);
  readonly isSunLight:true;
  shadow:LightShadow<OrthographicCamera>;
 }
}
