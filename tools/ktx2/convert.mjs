// GPU-compressed copies of the models a break loads (after Solstice's block-compressed scenes): every image in a .glb
// or .gltf becomes a KTX2 (UASTC LDR 4x4, mipmapped, zstd), which the browser transcodes to ASTC (Apple, phones) or
// BC7 (PCs): 1 byte a texel on the GPU instead of 4. The originals stay; each copy sits beside its model as
// <name>.ktx2.glb / <name>.ktx2.gltf, and src/ktx2-assets.ts lists them for src/ktx2-textures.ts to swap in.
// Needs basisu (Basis Universal 2.x: `brew install basis_universal`).
// Usage: node tools/ktx2/convert.mjs [--quality 75] [--etc1s] public/assets/x.glb public/assets/y.gltf ...
// --etc1s: colour and data maps as ETC1S (far smaller files, 0.5-1 byte a texel on the GPU, softer), normal maps still
// UASTC: for props seen small; the surfer, seen close, keeps UASTC throughout.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,basename,relative,resolve} from 'node:path';

const args=process.argv.slice(2);let quality=75,etc1s=false;
const files=[];for(let i=0;i<args.length;i++){if(args[i]==='--quality')quality=+args[++i];else if(args[i]==='--etc1s')etc1s=true;else files.push(args[i]);}
const root=resolve(dirname(new URL(import.meta.url).pathname),'../..');
const work=mkdtempSync(join(tmpdir(),'ktx2-'));

/** What each image is used as: colour (sRGB) unless only ever a normal map or data (linear). */
function roles(json){
 const role=new Map(),texImage=t=>imageOf(json.textures?.[t]);
 const mark=(info,kind)=>{if(!info)return;const img=texImage(info.index);if(img===undefined)return;const was=role.get(img);role.set(img,was==='srgb'||kind==='srgb'?'srgb':was==='normal'||kind==='normal'?'normal':'linear');};
 for(const m of json.materials??[]){const p=m.pbrMetallicRoughness??{};
  mark(p.baseColorTexture,'srgb');mark(m.emissiveTexture,'srgb');mark(m.normalTexture,'normal');mark(p.metallicRoughnessTexture,'linear');mark(m.occlusionTexture,'linear');
  for(const e of Object.values(m.extensions??{}))for(const [k,v] of Object.entries(e??{}))if(v&&typeof v==='object'&&'index' in v)mark(v,/color|Color|sheenColor|specularColor/.test(k)?'srgb':'linear');}
 return role;
}
/** One image to KTX2 bytes. */
function encode(bytes,ext,role,name){
 let src=join(work,`${name}.${ext}`);const out=join(work,`${name}.ktx2`);writeFileSync(src,bytes);
 // (basisu reads PNG and JPEG, not WebP: ffmpeg turns those into PNG first.)
 if(ext==='webp'){const png=join(work,`${name}.png`);execFileSync('ffmpeg',['-loglevel','error','-y','-i',src,png]);src=png;}
 const flags=role==='srgb'?['-srgb','-mip_srgb']:role==='normal'?['-linear','-normal_map','-mip_linear']:['-linear','-mip_linear'];
 const codec=etc1s&&role!=='normal'?['-etc1s','-quality',String(quality)]:['-uastc','-quality',String(quality)];
 try{execFileSync('basisu',[...codec,'-effort','3','-mipmap','-ktx2',...flags,'-output_file',out,src],{stdio:'pipe'});}
 catch(e){throw new Error(`basisu failed on ${name}: ${String(e.stderr??e).trim().split('\n').pop()}`);}
 return readFileSync(out);
}
/** A texture's image: its own source, or one an image-format extension (WebP, AVIF) names. */
const IMAGE_EXTENSIONS=['EXT_texture_webp','EXT_texture_avif','KHR_texture_basisu'];
function imageOf(t){if(!t)return undefined;for(const e of IMAGE_EXTENSIONS)if(t.extensions?.[e]?.source!==undefined)return t.extensions[e].source;return t.source;}
/** Textures read the KTX2 through KHR_texture_basisu (required: the copy has no other image). */
function useBasisu(json){
 for(const t of json.textures??[]){const image=imageOf(t);if(image===undefined)continue;
  const extensions={...t.extensions};for(const e of IMAGE_EXTENSIONS)delete extensions[e];
  t.extensions={...extensions,KHR_texture_basisu:{source:image}};delete t.source;}
 for(const k of ['extensionsUsed','extensionsRequired']){const list=(json[k]??[]).filter(e=>!IMAGE_EXTENSIONS.includes(e));json[k]=[...list,'KHR_texture_basisu'];}
}
const pad=(n,a=4)=>(n+a-1)&~(a-1);
const extOf=mime=>mime==='image/jpeg'?'jpg':mime==='image/webp'?'webp':'png';

function convertGlb(path){
 const d=readFileSync(path);if(d.readUInt32LE(0)!==0x46546c67)throw new Error(`${path}: not a GLB`);
 const jsonLen=d.readUInt32LE(12),json=JSON.parse(d.subarray(20,20+jsonLen).toString('utf8'));
 const binStart=20+jsonLen+8,binLen=d.readUInt32LE(20+jsonLen),bin=d.subarray(binStart,binStart+binLen);
 const role=roles(json),replaced=new Map();
 (json.images??[]).forEach((img,i)=>{if(img.bufferView===undefined)return;const v=json.bufferViews[img.bufferView];
  replaced.set(img.bufferView,encode(bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength),extOf(img.mimeType),role.get(i)??'srgb',`${basename(path)}-${i}`));img.mimeType='image/ktx2';});
 // The buffer rebuilt view by view, each 8-byte aligned, the images replaced.
 const parts=[];let at=0;
 json.bufferViews.forEach((v,i)=>{const bytes=replaced.get(i)??bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);
  const start=pad(at,8);if(start>at)parts.push(Buffer.alloc(start-at));v.byteOffset=start;v.byteLength=bytes.length;parts.push(bytes);at=start+bytes.length;});
 const newBin=Buffer.concat([...parts,Buffer.alloc(pad(at)-at)]);json.buffers[0].byteLength=at;
 useBasisu(json);
 let js=Buffer.from(JSON.stringify(json),'utf8');js=Buffer.concat([js,Buffer.alloc(pad(js.length)-js.length,0x20)]);
 const head=Buffer.alloc(12);head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(12+8+js.length+8+newBin.length,8);
 const ch=(len,type)=>{const b=Buffer.alloc(8);b.writeUInt32LE(len,0);b.writeUInt32LE(type,4);return b;};
 const out=path.replace(/\.glb$/,'.ktx2.glb');
 writeFileSync(out,Buffer.concat([head,ch(js.length,0x4e4f534a),js,ch(newBin.length,0x004e4942),newBin]));
 return out;
}
function convertGltf(path){
 const json=JSON.parse(readFileSync(path,'utf8')),role=roles(json),dir=dirname(path);
 (json.images??[]).forEach((img,i)=>{if(!img.uri||img.uri.startsWith('data:'))return;
  const file=join(dir,decodeURIComponent(img.uri)),ktx=file.replace(/\.(png|jpe?g|webp)$/i,'.ktx2');
  writeFileSync(ktx,encode(readFileSync(file),file.split('.').pop(),role.get(i)??'srgb',`${basename(path)}-${i}`));
  img.uri=encodeURI(relative(dir,ktx));img.mimeType='image/ktx2';});
 useBasisu(json);
 const out=path.replace(/\.gltf$/,'.ktx2.gltf');writeFileSync(out,JSON.stringify(json));return out;
}

const done=[];
try{
 for(const f of files){
  if(!existsSync(f))throw new Error(`${f}: missing`);
  const out=f.endsWith('.glb')?convertGlb(f):convertGltf(f);
  done.push('/'+relative(join(root,'public'),resolve(f)).split('\\').join('/'));
  console.log(`${f} -> ${out} (${(readFileSync(f).length/1048576).toFixed(1)} MB -> ${(readFileSync(out).length/1048576).toFixed(1)} MB${f.endsWith('.gltf')?' + .ktx2 images':''})`);
 }
}finally{rmSync(work,{recursive:true,force:true});}
// The list the game swaps from (merged with what was there).
const listFile=join(root,'src/ktx2-assets.ts');
const prev=existsSync(listFile)?[...readFileSync(listFile,'utf8').matchAll(/'(\/[^']+)'/g)].map(m=>m[1]):[];
const all=[...new Set([...prev,...done])].sort();
writeFileSync(listFile,`// Generated by tools/ktx2/convert.mjs: models with a GPU-compressed copy beside them (<name>.ktx2.glb / .ktx2.gltf),
// which src/ktx2-textures.ts loads in their place. Re-run the tool after changing one of these models.
export const KTX2_ASSETS:ReadonlySet<string>=new Set([
${all.map(p=>` '${p}',`).join('\n')}
]);
`);
console.log(`src/ktx2-assets.ts: ${all.length} models`);
