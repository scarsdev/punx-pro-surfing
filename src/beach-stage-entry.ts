const scene=new URLSearchParams(location.search).get('scene');
if(scene==='ill-v3'){
 void import('./beach-stage-illustrated-v3');
}else if(scene==='snapper'){
 void import('./snapper-stage');
}else if(scene==='cloudbreak'||scene==='jbay'||scene==='hts'||scene==='teahupoo'){
 void import('./arcade-stage');
}else{
 void import('./beach-stage');
}
export {};
