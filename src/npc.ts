import type {SurferLook} from './surfer-looks';
import type {BoardshortPanel} from './select-boardshorts';
import type {Beard,HairBack,Ink,Scar,Top} from './surfer-look-parts';

/**
 * NPC surfers (user, Nov 24 2026: "Create an NPC with variable kit/garment and looks so game can create multiple unique
 * NPCs"). One NPC is a seed: from it come a made-up name and country, a stance, a look built from the same parts the
 * eight roster surfers are dressed in (surfer-look-parts.ts: the cut and its dye, what hangs at the back, beard, ink,
 * scars, sunburn, skin, cap, what he wears over the chest, the boardshorts' print and cloth), and a kit (his tee's
 * colour and the board's finish, surfer-lab.ts setKit). The same seed always gives the same NPC; createNpcs gives a
 * field of them with no two alike. Nobody real: names are drawn from made-up lists. Pure data (no three.js), so the
 * node tests can read it; surfer-lab.ts setLook wears it.
 */
export interface Npc {id:string;seed:number;name:string;country:string;flag:string;stance:'regular'|'goofy';look:SurferLook;kit:{/** His tee. */tee:number;/** The board's finish. */board:number}}

/** A small seeded generator (mulberry32): the same seed, the same surfer. */
function rng(seed:number){let s=seed>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
/** A seed from a name (an event's wildcard is one name, one NPC). */
export function npcSeed(text:string){let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return h>>>0;}

const PLACES=[
 {country:'Australia',flag:'au',first:['Rusty','Baz','Macka','Jacko','Dingo','Shane-o','Nugget','Blue'],last:['Mackle','Kettering','Pruitt','Hargrave','Tolley','Winmill','Baines','Crabb']},
 {country:'New Zealand',flag:'nz',first:['Tane','Wiremu','Hemi','Rangi','Kauri','Mako'],last:['Wirihana','Paewai','Tukaki','Rewiti','Hohaia','Marino']},
 {country:'France',flag:'fr',first:['Jojo','Remy','Lulu','Titouan','Gaspard','Mathis'],last:['Baptiste','Castaing','Lafargue','Duhalde','Etcheverry','Moreau']},
 {country:'Hawaii',flag:'haw',first:['Kimo','Koa','Keoni','Makana','Nalu','Ikaika'],last:['Halvorsen','Makani','Kealoha','Nakoa','Kahale','Pauole']},
 {country:'Brazil',flag:'br',first:['Deco','Beto','Juca','Caio','Dudu','Neco'],last:['Farias','Carvalho','Pimentel','Sardinha','Bragança','Toledo']},
 {country:'South Africa',flag:'za',first:['Sipho','Dirk','Kobus','Thabo','Jaco','Bongani'],last:['Dlamini','Venter','Botha','Mokoena','Pretorius','Khumalo']},
 {country:'Indonesia',flag:'id',first:['Wayan','Made','Ketut','Gede','Putu','Komang'],last:['Putra','Wijaya','Suardana','Artana','Sukadana','Mahendra']},
 {country:'Japan',flag:'jp',first:['Kenji','Daiki','Ryo','Sota','Haru','Taiga'],last:['Morita','Ishikura','Tanabe','Kuroda','Onishi','Hamada']},
 {country:'USA',flag:'us',first:['Chet','Dusty','Skeeter','Bodhi','Ray-Ray','Trip'],last:['Wozniak','Hollister','Pruett','Gandy','Loomis','Marsh']},
] as const;

const SKIN=[0xffffff,0xffe9de,0xffddd0,0xf2d9c4,0xe9cdb4,0xd9b99a,0xc49a78,0xa97c5c];
const NATURAL=[0x15151b,0x1c1714,0x2a1d14,0x3a2a1c,0x5b4028,0x7a5a34,0xb5522a,0xd9b56a,0xe6d28f,0x9a9a96];
const GREY=0x9a9a96;
const DYE=[0x7be02c,0x2f7bff,0xff3fa4,0xff6a1a,0xd8f02c,0x8f4dff,0x2fe0c8,0xf2f2ee,0xffd23a];
const CLOTH=[0xc7302b,0xf2d23a,0xff4fa0,0x15110d,0xf2f2ee,0x141518,0xffd23a,0x2d5f9e,0xb3261e,0xd9a441,0x5a6b3a,0x2fe0c8,0x8f4dff,0xff6a1a,0x3f7a4f];
const DENIMS=[0x34506f,0x7393b4,0x2f4666,0x1d2433];
const TEES=[0x344a59,0x1d2433,0x5a2a2a,0x2f5d46,0x6a3f7a,0x8a5a1c,0xc9c4b4,0x2d5f9e,0x7a1f2b];
const BOARDS=[0xf6efdc,0xfdfdf8,0xe9f2ee,0xf4dfc0,0xdfe9f4,0xf2e2ea,0xe6ecc8];
const PRINTS:readonly BoardshortPanel['style'][]=['solid','twin','pinstripes','chevron','check','diagonal','dots','zigzag','tartan','leopard','camo','hazard','patches'];
const BEARDS:readonly Beard[]=['goatee','full','chops','handlebar','chinstrap','long'];
const INK:readonly Ink[]=['sleeve-l','sleeve-r','bands-l','bands-r','shins','chest','back-web','neck','bolts','belly-star'];
const SCARS:readonly Scar[]=['brow','cheek','chest','bite'];
const TOPS:readonly Top[]=['singlet','flannel','overalls'];
const BACKS:readonly HairBack[]=['rat-tail','skullet'];

/** The NPC a seed makes. `identity`: a name and country already chosen for him (an event's wildcard). */
export function createNpc(seed:number,identity?:{name:string;country:string;flag:string}):Npc{
 const r=rng(seed),pick=<T>(list:readonly T[])=>list[Math.floor(r()*list.length)],chance=(p:number)=>r()<p;
 const place=pick(PLACES),name=`${pick(place.first)} ${pick(place.last)}`,stance=chance(.3)?'goofy' as const:'regular' as const;
 const hair=pick(NATURAL),look:SurferLook={hair,crop:1,panel:{style:'solid',width:.14,color:0,color2:0}};
 // The hair: a plain crop, a mullet, a shaved or buzzed head, or a mohawk, bihawk or spikes with dyed ends.
 const cut=r();
 if(cut<.3){/* a crop, as modelled */}
 else if(cut<.48)look.mullet=true;
 else if(cut<.66){look.cut='none';look.buzz={color:hair,...(chance(.25)?{spots:pick(DYE)}:{})};if(chance(.35))look.back=pick(BACKS);}
 else{look.cut=cut<.8?'mohawk':cut<.9?'spikes':'bihawk';look.tips=pick(DYE);look.buzz={color:hair};}
 // (Dyed all over, his own colour showing in the brows and beard.)
 if(!look.cut&&chance(.15)){look.roots=hair;look.hair=pick(DYE);}
 if(chance(.55))look.beard=pick(BEARDS);else if(chance(.45))look.stubble=true;
 const ink=INK.filter(()=>chance(.2)).slice(0,3);if(ink.length)look.ink=ink;
 if(chance(.3))look.scars=[pick(SCARS)];
 if(chance(.25))look.burn=true;
 look.skin=pick(SKIN);
 if(!look.cut&&chance(.18))look.cap={front:pick(CLOTH),back:pick(CLOTH)};
 // His garments: something over the chest, or just the tee; the boardshorts' print, in jean shorts for some.
 if(chance(.4)){const style=pick(TOPS);look.top={style,color:style==='overalls'?pick(DENIMS):pick(CLOTH),color2:pick(CLOTH)};}
 const color=pick(CLOTH);let color2=pick(CLOTH);if(color2===color)color2=CLOTH[(CLOTH.indexOf(color)+5)%CLOTH.length];
 look.panel={style:pick(PRINTS),width:.12+Math.floor(r()*4)*.01,color,color2,...(chance(.25)?{cloth:pick(DENIMS)}:{})};
 return {id:`npc-${seed>>>0}`,seed:seed>>>0,name:identity?.name??name,country:identity?.country??place.country,flag:identity?.flag??place.flag,stance,look,kit:{tee:pick(TEES),board:pick(BOARDS)}};
}
/** What makes one NPC look unlike another: everything he wears and shows (not his name). */
export const npcSignature=(n:Npc)=>JSON.stringify([n.look,n.kit]);
/** A field of NPCs, no two alike in looks or in name: `count` of them from `seed` on. */
export function createNpcs(count:number,seed=1):Npc[]{
 const out:Npc[]=[],looks=new Set<string>(),names=new Set<string>();
 for(let s=seed>>>0,tries=0;out.length<count&&tries<count*50+200;s=(s+0x9e3779b1)>>>0,tries++){
  const n=createNpc(s),sig=npcSignature(n);if(looks.has(sig)||names.has(n.name))continue;
  looks.add(sig);names.add(n.name);out.push(n);
 }
 return out;
}
/** An event's wildcard as an NPC: his own name and flag, his look from his name. */
export const wildcardNpc=(w:{name:string;country:string;flag:string})=>createNpc(npcSeed(w.name),w);
/** A GROM series rival (surf-roster.ts GROM_FIELD) as an NPC: a kid, so no beard, stubble, ink or scars. */
export function gromNpc(g:{name:string;country:string;flag:string}):Npc{
 const n=createNpc(npcSeed(g.name),g),{beard:_beard,stubble:_stubble,ink:_ink,scars:_scars,...look}=n.look;
 // (Nor grey hair: sun-bleached instead.)
 const young=(c:number|undefined)=>c===GREY?0xd9b56a:c;
 look.hair=young(look.hair);if(look.roots!==undefined)look.roots=young(look.roots);if(look.buzz)look.buzz={...look.buzz,color:young(look.buzz.color)!};
 return {...n,id:`grom-${n.seed}`,look};
}
