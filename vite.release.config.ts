import base from './vite.config';
import {defineConfig,mergeConfig,type Plugin} from 'vite';

/**
 * The SOLD build (npm run build:release, into dist-release/): the game and its results pages only, with nothing
 * borrowed in it. The dev build plays commercial songs and another game's soundtrack (src/dev-audio.ts); here that
 * file is swapped for src/shipped-audio.ts (silence), and the built-in clip list loses the same files. The files
 * themselves are left out when the sales site packs this build (punx-site/tools/make-release.mjs), which also
 * refuses a build that still names any of them.
 */
const BORROWED_FILES=/^\/audio\/(music|extra)\/|^\/audio\/arcade\/menu\/(ryu|guile|player-select)-theme/;
function shippedAudio():Plugin{
 return {name:'punx-shipped-audio',enforce:'pre',
  async resolveId(source,importer){
   if(!importer||!/(^|\/)dev-audio(\.ts)?$/.test(source))return null;
   return this.resolve(source.replace(/dev-audio(\.ts)?$/,'shipped-audio.ts'),importer,{skipSelf:true});
  },
  transform(code,id){
   if(!/\/src\/audio-library\.ts$/.test(id.split('?')[0]))return null;
   const from=code.indexOf('['),to=code.lastIndexOf(']');
   const clips=JSON.parse(code.slice(from,to+1)) as {id:string;name:string}[];
   const kept=clips.filter(clip=>!BORROWED_FILES.test(clip.id));
   if(kept.length===clips.length)this.warn('no borrowed clips found in audio-library.ts: has its shape changed?');
   return {code:code.slice(0,from)+JSON.stringify(kept)+code.slice(to+1),map:null};
  }};
}
const config=mergeConfig(base,defineConfig({plugins:[shippedAudio()],build:{outDir:'dist-release',emptyOutDir:true}}));
config.build!.rollupOptions={input:{main:'index.html',results:'results/index.html',eventDraw:'results/event/index.html'}};
export default config;
