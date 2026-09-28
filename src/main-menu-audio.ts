import {createSurfSoundtrack,type MusicMedia} from './surf-soundtrack';
import {MAIN_MENU_MUSIC} from './extra-audio';

/** Dedicated menu playlist. The current wave laboratory has no menu surface;
 * this controller is registered for the future menu rather than attaching
 * menu music to the ride soundtrack or the tour globe transition. */
export function createMainMenuAudio(media:MusicMedia,tracks:readonly {url:string;title:string}[]=MAIN_MENU_MUSIC){
 return createSurfSoundtrack(media,tracks,'screen:main-menu');
}
