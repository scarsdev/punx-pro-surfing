import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHANGE_KINDS,GAME_CHANGELOG,GAME_VERSION,changelogCount} from './game-changelog';

const lines=GAME_CHANGELOG.flatMap(a=>CHANGE_KINDS.flatMap(k=>a.changes[k.kind]));
test('the changelog: every area has lines, each a plain sentence said once',()=>{
 assert.ok(GAME_CHANGELOG.length>=8);assert.equal(changelogCount(),lines.length);
 for(const a of GAME_CHANGELOG)assert.ok(changelogCount([a])>0,`${a.title} has changes`);
 assert.equal(new Set(GAME_CHANGELOG.map(a=>a.id)).size,GAME_CHANGELOG.length);
 assert.equal(new Set(lines).size,lines.length,'no line twice');
 for(const l of lines){assert.match(l,/^[A-Z].*[.!]$/,l);assert.ok(l.length<=200,l);}
});
test('the changelog carries no dates and no one else’s names',()=>{
 for(const l of lines){
  assert.doesNotMatch(l,/\b(20\d\d|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b/,l);
  assert.doesNotMatch(l,/STAB\b|PlayStation|DualSense|\bPS[1-5]\b|Sony|Kelly|Slater|THPS|Madden|\bWSL\b|Instagram/,l);
 }
});
test('the version on the Credits tab is the package’s',()=>{
 assert.match(GAME_VERSION,/^\d+\.\d+\.\d+$/);
 assert.equal(GAME_VERSION,JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version);
});
