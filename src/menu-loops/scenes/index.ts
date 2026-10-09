import type {SceneBuilder} from '../kit';

/** Every menu background loop, by the id its video is published under
 * (public/assets/menu-loops/<id>.mp4). */
export const MENU_LOOP_SCENES={
 'pool-surface':ctx=>import('./pool-surface').then(m=>m.poolSurface(ctx,'aqua')),
 'deep-surface':ctx=>import('./pool-surface').then(m=>m.poolSurface(ctx,'cobalt')),
 'sand-caustics':ctx=>import('./pool-surface').then(m=>m.poolSurface(ctx,'sand')),
 'lazy-river':ctx=>import('./lazy-river').then(m=>m.lazyRiver(ctx,'classic')),
 'rainbow-river':ctx=>import('./lazy-river').then(m=>m.lazyRiver(ctx,'rainbow')),
 'arch-steps':ctx=>import('./arch-steps').then(m=>m.archSteps(ctx)),
 'colonnade':ctx=>import('./colonnade').then(m=>m.colonnade(ctx)),
 'sunset-pool':ctx=>import('./sunset-pool').then(m=>m.sunsetPool(ctx)),
 'moon-pool':ctx=>import('./moon-pool').then(m=>m.moonPool(ctx)),
 'ruins-path':ctx=>import('./ruins-path').then(m=>m.ruinsPath(ctx)),
 'grotto-falls':ctx=>import('./grotto-falls').then(m=>m.grottoFalls(ctx)),
 'lagoon-falls':ctx=>import('./lagoon-falls').then(m=>m.lagoonFalls(ctx)),
} satisfies Record<string,SceneBuilder>;
export type MenuLoopId=keyof typeof MENU_LOOP_SCENES;
