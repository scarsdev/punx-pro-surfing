import {audioProjectPlugin} from './scripts/audio-project-store';
import {moveRecorderPlugin} from './scripts/move-recorder-plugin';
import {highScoresPlugin} from './scripts/high-scores-plugin';
import {musicKitTokenPlugin} from './scripts/musickit-token-plugin';
import {wotdBoardPlugin} from './scripts/wotd-board-plugin';
import {defineConfig,type Plugin} from 'vite';
import {cp} from 'node:fs/promises';
import path from 'node:path';

/** Vite copies public/ wholesale, which put ~1.4 GB of user-uploaded videos from the
 * audio editor into every build. Copy public/ ourselves and leave uploaded videos out
 * unless BREAKWATER_INCLUDE_USER_VIDEO=1. Uploaded audio and the manifest are kept. */
function publicAssets():Plugin{
 let root='',outDir='';
 const includeVideo=process.env.BREAKWATER_INCLUDE_USER_VIDEO==='1';
 const userVideo=/[\\/]audio[\\/]user-library[\\/][^\\/]+\.(mp4|mov|m4v|webm)$/i;
 return {name:'breakwater-public-assets',apply:'build',
  configResolved(config){root=config.root;outDir=path.resolve(config.root,config.build.outDir);},
  async writeBundle(){
   let skipped=0;
   // (Dereferenced: public/audio/user-library is a symlink in worktrees, and copied as one the filter never saw its videos.)
   await cp(path.join(root,'public'),outDir,{recursive:true,force:true,dereference:true,filter:source=>{const skip=!includeVideo&&userVideo.test(source);if(skip)skipped++;return !skip;}});
   if(skipped)this.warn(`left ${skipped} uploaded video file(s) out of dist (set BREAKWATER_INCLUDE_USER_VIDEO=1 to include them)`);
  }};
}
/** Cross-origin isolated pages (SharedArrayBuffer), so the wave sheet is built in a worker within the frame
 * (src/wave-sheet-host.ts). Every asset is same-origin; public/_headers sends the same on Cloudflare Pages. */
const isolated={'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'};
export default defineConfig({cacheDir:'.vite-cache',resolve:{dedupe:['three']},optimizeDeps:{exclude:['@dgreenheck/ez-tree']},plugins:[audioProjectPlugin(),moveRecorderPlugin(),highScoresPlugin(),musicKitTokenPlugin(),wotdBoardPlugin(),publicAssets()],server:{proxy:{'/community':{target:'http://127.0.0.1:5193',changeOrigin:true}},host:'127.0.0.1',port:5173,strictPort:true,headers:isolated,watch:{ignored:['**/audio/user-library/**','**/.audio-project/**']}},preview:{headers:isolated},build:{target:'es2022',copyPublicDir:false,rollupOptions:{input:{audioSettings:'settings/audio/index.html',beachStage:'debug/beach-stage/index.html',contest:'debug/contest/index.html',pigdog:'debug/pigdog/index.html',results:'results/index.html',eventDraw:'results/event/index.html',resultsReview:'debug/results/index.html',heat:'debug/heat/index.html',playerSelect:'debug/player-select/index.html',reefs:'debug/reefs/index.html',main:'index.html',powerClip:'power-clip.html',animation:'animation.html',motion:'motion.html',lighting:'lighting.html',tourGlobe:'debug/tour-globe/index.html'}}}});
