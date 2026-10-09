import base from '../../vite.config';
import {defineConfig,mergeConfig} from 'vite';

/** Dev server for authoring + offline loop capture: no HMR client, so edits elsewhere never
 * reload a page mid-render (the watcher still invalidates, so new loads get new code). */
export default mergeConfig(base,defineConfig({root:new URL('../..',import.meta.url).pathname,server:{hmr:false,port:5195,strictPort:true}}));
