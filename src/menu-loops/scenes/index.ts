import type {SceneBuilder} from '../kit';

/** Every menu background loop, by the id its video is published under
 * (public/assets/menu-loops/<id>.mp4). */
export const MENU_LOOP_SCENES={
 'pool-surface':ctx=>import('./top-water').then(m=>m.topWater(ctx,'aqua')),
 'deep-surface':ctx=>import('./top-water').then(m=>m.topWater(ctx,'deep')),
 'sand-caustics':ctx=>import('./sand-floor').then(m=>m.sandFloor(ctx)),
 'lazy-river':ctx=>import('./lazy-river').then(m=>m.lazyRiver(ctx,'classic')),
 'rainbow-river':ctx=>import('./lazy-river').then(m=>m.lazyRiver(ctx,'rainbow')),
 'arch-steps':ctx=>import('./arch-steps').then(m=>m.archSteps(ctx)),
 'colonnade':ctx=>import('./colonnade').then(m=>m.colonnade(ctx)),
 'sunset-pool':ctx=>import('./sunset-pool').then(m=>m.sunsetPool(ctx)),
 'moon-pool':ctx=>import('./moon-pool').then(m=>m.moonPool(ctx)),
 'ruins-path':ctx=>import('./ruins-path').then(m=>m.ruinsPath(ctx)),
 'grotto-falls':ctx=>import('./grotto-falls').then(m=>m.grottoFalls(ctx)),
 'teahupoo-reef':ctx=>import('./teahupoo-reef').then(m=>m.teahupooReef(ctx,'beach')),
 'teahupoo-reef-top':ctx=>import('./teahupoo-reef').then(m=>m.teahupooReef(ctx,'top')),
 'lagoon-falls':ctx=>import('./lagoon-falls').then(m=>m.lagoonFalls(ctx)),
 'retro-hills':ctx=>import('./retro-hills').then(m=>m.retroHills(ctx)),
 'retro-lagoon':ctx=>import('./retro-lagoon').then(m=>m.retroLagoon(ctx)),
 'jungle-float':ctx=>import('./jungle-float').then(m=>m.jungleFloat(ctx)),
 'canyon-falls':ctx=>import('./canyon-falls').then(m=>m.canyonFalls(ctx)),
 'neon-falls':ctx=>import('./neon-falls').then(m=>m.neonFalls(ctx)),
 'cobalt-cove':ctx=>import('./cobalt-cove').then(m=>m.cobaltCove(ctx)),
 'sparkle-shore':ctx=>import('./sparkle-shore').then(m=>m.sparkleShore(ctx)),
 'split-view':ctx=>import('./split-view').then(m=>m.splitView(ctx)),
 'palm-island':ctx=>import('./palm-island').then(m=>m.palmIsland(ctx)),
 'dusk-palm':ctx=>import('./dusk-palm').then(m=>m.duskPalm(ctx)),
} satisfies Record<string,SceneBuilder>;
export type MenuLoopId=keyof typeof MENU_LOOP_SCENES;
