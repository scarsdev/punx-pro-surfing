import test from 'node:test';
import assert from 'node:assert/strict';
import * as dev from './dev-audio';
import * as shipped from './shipped-audio';

// The sold build swaps dev-audio.ts for shipped-audio.ts (vite.release.config.ts), so the two must fit the same
// slots, and the shipped one must carry nothing borrowed.
test('the shipped audio fills every slot the dev audio has',()=>{
 assert.deepEqual(Object.keys(shipped).sort(),Object.keys(dev).sort());
 for(const name of ['EXTRA_AUDIO_URLS','EXTRA_AUDIO_SOURCES','ARCADE_AUDIO_URLS','ARCADE_AUDIO_SOURCES'] as const)
  assert.deepEqual(Object.keys(shipped[name]).sort(),Object.keys(dev[name]).sort(),name);
 for(const name of ['SOUNDTRACK','MAIN_MENU_TRACKS','KANZUKI_BEACH_TRACKS','FREE_SURF_TRACKS'] as const)assert.ok(shipped[name].length>=1,`${name}: the players need at least one track`);
});

test('the shipped audio names nobody else\'s work and points at no borrowed file',()=>{
 const text=JSON.stringify(Object.values(shipped));
 for(const borrowed of ['/audio/music/','/audio/extra/','-theme.mp3','Downloads','/Users/'])assert.ok(!text.includes(borrowed),borrowed);
 // No word of any dev track's title, or of any borrowed file's name, survives.
 const words=new Set<string>();
 for(const track of [...dev.SOUNDTRACK,...dev.MAIN_MENU_TRACKS,...dev.FREE_SURF_TRACKS])for(const word of track.title.toLowerCase().match(/[a-z]{5,}/g)??[])words.add(word);
 for(const url of Object.values(dev.EXTRA_AUDIO_URLS))for(const word of url.toLowerCase().match(/[a-z]{5,}/g)??[])words.add(word);
 for(const own of ['audio','music','extra','version','theme','times','round','beach','results','select','character','continue','versus','stage'])words.delete(own);
 const lower=text.toLowerCase();
 for(const word of words)assert.ok(!lower.includes(word),`"${word}" is from a borrowed track`);
 const urls=[...Object.values(shipped.EXTRA_AUDIO_URLS),...Object.values(shipped.ARCADE_AUDIO_URLS),...shipped.SOUNDTRACK.map(t=>t.url),...shipped.MAIN_MENU_TRACKS.map(t=>t.url)];
 for(const url of urls)assert.ok(url==='/audio/silence.mp3'||/^\/audio\/soundtrack\/[a-z0-9-]+\.mp3$/.test(url)||/^\/audio\/arcade\/(action\/superman-air|menu\/credit-confirm|ui\/game-over-confirm)\.mp3$/.test(url),url);
});

test('the sold game has its own soundtrack: every song is a file in public/audio/soundtrack',async()=>{
 const {existsSync}=await import('node:fs');
 const songs=[...shipped.SOUNDTRACK,...shipped.MAIN_MENU_TRACKS,...shipped.FREE_SURF_TRACKS,...shipped.KANZUKI_BEACH_TRACKS];
 assert.equal(shipped.SOUNDTRACK.length,33,'twelve songs and the 21 Deep Ark cuts');
 assert.deepEqual(shipped.MAIN_MENU_TRACKS.map(t=>t.url).sort(),shipped.SOUNDTRACK.map(t=>t.url).sort(),'any song can play anywhere');assert.equal(new Set(shipped.SOUNDTRACK.map(t=>t.url)).size,shipped.SOUNDTRACK.length);
 for(const t of songs){assert.match(t.url,/^\/audio\/soundtrack\//);assert.ok(existsSync('public'+t.url),t.url);assert.ok(t.title.length>2);}
});
