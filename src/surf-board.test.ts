import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {BOARD,TAIL_PAD,boardDeck,boardBottom,boardRidingSurface,boardRocker,boardWidth,createBoardGeometry} from './surf-board';
import {createSurfBoard} from './surf-board-visual';
import {createThrusterFinGeometry,finProfile,THRUSTER_TEMPLATE} from './surf-fin';
test('JJF-style thrusters use a conventional raked outline and the published medium dimensions',()=>{
 const {height,base,cant}=THRUSTER_TEMPLATE;
 assert.equal(height,4.56*.0254);assert.equal(base,4.45*.0254);
 assert.ok(Math.abs(cant*180/Math.PI-6.5)<1e-8);
 let area=0,previousLeading=Infinity;
 for(let i=0;i<1000;i++){
  const p=finProfile((i+.5)/1000);
  assert.ok(p.leading<=previousLeading,'Leading edge sweeps aft without a wing/forward projection');previousLeading=p.leading;
  assert.ok(p.leading>p.trailing&&p.leading-p.trailing<=base,'No broad delta or tip wing');
  area+=(p.leading-p.trailing)*height/1000;
 }
 assert.ok(Math.abs(area/(.0254**2)-14.98)<.6,'Photo-reconstructed area remains close to the published template');
 for(const sign of [-1,0,1]){
  const g=createThrusterFinGeometry(sign),p=g.attributes.position,n=g.attributes.normal,b=g.boundingBox!;
  assert.ok(Math.abs(b.min.y+height)<1e-7&&Math.abs(b.max.y)<1e-7);
  assert.ok(Array.from(p.array).every(Number.isFinite));assert.ok(Array.from(n.array).every(Number.isFinite));
  if(sign===1)assert.equal(b.min.z,0);else if(sign===-1)assert.equal(b.max.z,0);else assert.ok(Math.abs(b.min.z+b.max.z)<1e-8);
  const sheet=p.count/2;assert.ok(n.getZ(10*33+10)>.5&&n.getZ(sheet+10*33+10)<-.5,'Foil faces point outward');
  g.dispose();
 }
});
test('finished hull measures 6 feet 2 inches, including its tips',()=>{
 const g=createBoardGeometry(),b=g.boundingBox!;
 assert.ok(Math.abs(b.max.x-b.min.x-1.8796)<1e-6);
 assert.equal(BOARD.length,74*.0254);
 assert.ok(Array.from(g.attributes.position.array).every(Number.isFinite));g.dispose();
});
test('shaped hull has a nineteen inch wide point, thin foiled rails and no inverted deck',()=>{
 const g=createBoardGeometry(),b=g.boundingBox!;
 assert.ok(Math.abs(b.max.z-b.min.z-BOARD.width)<.001);
 for(let i=1;i<100;i++){
  const t=i/100,x=BOARD.tail+t*BOARD.length;
  assert.ok(boardWidth(t)>0&&boardWidth(t)<=BOARD.width/2+.00001);
  assert.ok(boardDeck(x)>boardBottom(x));
  assert.ok(boardDeck(x,boardWidth(t)*.98)-boardBottom(x,boardWidth(t)*.98)<.02,'Rails taper');
 }
 const p=g.attributes.position,n=g.attributes.normal;
 for(let i=0;i<p.count;i++)if(p.getY(i)>boardRocker(p.getX(i))+.01)assert.ok(n.getY(i)>0,'Deck normal faces out');
 g.dispose();
});
test('complete asset includes swept thruster foils, three-piece pad, decals and disposal',()=>{
 const board=createSurfBoard(),names:string[]=[],disposals=new Set<T.EventDispatcher>();
 let meshes=0;board.root.traverse(o=>{names.push(o.name);if(o instanceof T.Mesh){meshes++;for(const v of [o.geometry,...(Array.isArray(o.material)?o.material:[o.material])])v.addEventListener('dispose',()=>disposals.add(v));}});
 assert.equal(names.filter(n=>n.startsWith('swept-thruster')).length,3);
 assert.equal(names.filter(n=>n==='three-piece-traction-pad').length,3);
 assert.ok(names.includes('diamond-eva-tread')&&names.includes('nose-chevron')&&names.includes('leash-plug'));
 assert.ok(meshes<35,'Small reusable board asset, no per-frame mesh spawning');
 const rear=TAIL_PAD.back+.18;assert.ok(boardRidingSurface(rear)>boardDeck(rear)+.004);
 assert.equal(boardRidingSurface(.5),boardDeck(.5));
 board.dispose();assert.ok(disposals.size>=meshes,'Owned GPU resources disposed');
});
test('continuous asymmetric rocker and pointed nose replace the flat oval',()=>{
 assert.equal(boardRocker(0),0);assert.ok(boardRocker(BOARD.nose)>.1);
 assert.ok(boardRocker(BOARD.tail)>.04);assert.ok(boardRocker(BOARD.tail)<boardRocker(BOARD.nose));
 assert.equal(boardWidth(1),0);assert.ok(boardWidth(.5)>boardWidth(.85));
});

// (user, Oct 2026: "the deck pad needs to fit the tail shape like they do irl heres a template".)
test('the deck pad fits the tail: inside the rail all round, three pieces apart, a kick at the tail, an arched centre',async()=>{
 const {createSurfBoard}=await import('./surf-board-visual');
 const {DECK_PAD,deckPadInner,deckPadOuter,deckPadSurface}=await import('./surf-board');
 const board=createSurfBoard();let pieces=0;
 board.root.traverse(o=>{const m=o as import('three').Mesh;if(!m.isMesh||m.name!=='three-piece-traction-pad')return;pieces++;const pos=m.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),t=(x-BOARD.tail)/BOARD.length;
   assert.ok(Math.abs(z)<=boardWidth(t)-.015,`inside the rail at x ${x.toFixed(3)}, z ${z.toFixed(3)}`);assert.ok(x>=BOARD.tail+.025);}});
 assert.equal(pieces,3);
 for(let x=DECK_PAD.back;x<=DECK_PAD.front;x+=.01){assert.ok(deckPadInner(x)<deckPadOuter(x)-.03,`side pieces have width at ${x.toFixed(2)}`);if(x>DECK_PAD.back+DECK_PAD.centreFoot+.03)assert.ok(deckPadInner(x)>=DECK_PAD.centre+DECK_PAD.gap-1e-9,'clear of the centre piece');}
 assert.ok(deckPadInner(DECK_PAD.back)<.004,'the side pieces nearly meet at the tail');
 assert.ok(deckPadOuter(DECK_PAD.front)-deckPadOuter(DECK_PAD.back)>.02,'wider up the deck, as the rail is');
 assert.ok(deckPadSurface(DECK_PAD.back+.005,.08)-boardDeck(DECK_PAD.back+.005,.08)>.018,'the kick at the tail');
 assert.equal(boardRidingSurface(.5),boardDeck(.5),'(the feet\'s riding surface is unchanged)');
 board.dispose();
});
test('no deck pad on the longboard; every other board keeps it',async()=>{
 const {createSurfBoard}=await import('./surf-board-visual');
 const board=createSurfBoard(),pads=()=>{const v:boolean[]=[];board.root.traverse(o=>{if(/traction-pad|eva-tread/.test(o.name))v.push(o.visible);});return v;};
 assert.ok(pads().length>=7);
 for(const id of ['fish','shortboard','stepup','gun','longboard'] as const){board.updateHandlingVisual(id);assert.ok(pads().every(v=>v===(id!=='longboard')),id);}
 board.dispose();
});
