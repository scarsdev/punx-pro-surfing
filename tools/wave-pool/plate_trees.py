"""python3 tools/wave-pool/plate_trees.py public/assets/atlas/wave-pool-california-satellite-v1.png src/wave-pool-plate-trees.ts

Finds the trees on the wave pool's satellite plate (dark green canopy blobs) and writes them as a TS data
module: plate pixel position and canopy radius, palms told apart from orchard/landscape trees by region."""
import sys,json
from PIL import Image
import numpy as np,cv2
src,out=sys.argv[1],sys.argv[2]
a=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
H,W=a.shape[:2];S=W/1000
r,g,b=a[...,0],a[...,1],a[...,2];lum=(r+g+b)/3
tree=((g>r*0.98)&(g>b*1.08)&(lum<95)&(lum>18)).astype(np.uint8)*255
tree=cv2.morphologyEx(tree,cv2.MORPH_OPEN,np.ones((2,2),np.uint8))
n,lab,stats,cent=cv2.connectedComponentsWithStats(tree,8)
palmZones=[(70,585,935,725),(255,252,770,302),(20,300,70,600),(930,330,990,600)]  # in 1000-px plate units
palms,trees=[],[]
for i in range(1,n):
    A=stats[i][4]
    if not 6<=A<=900:continue
    x,y=cent[i];rad=max(1.2,(A/np.pi)**.5)
    u,v=x/S,y/S
    isPalm=any(x0<=u<=x1 and y0<=v<=y1 for x0,y0,x1,y1 in palmZones)
    (palms if isPalm else trees).append([round(float(x),1),round(float(y),1),round(float(rad),1)])
flat=lambda L:','.join(f'{x},{y},{r}' for x,y,r in L)
open(out,'w').write(f"""/**
 * Trees on the wave pool's satellite plate (public/assets/atlas/wave-pool-california-satellite-v1.png,
 * {W} x {H}), found by tools/wave-pool/plate_trees.py (re-run it if the plate changes): dark green canopy blobs, as plate pixel x, y and
 * canopy radius, three numbers each. Palms are the ones in the lawns and along the stands; the rest are
 * orchard and landscape trees. wave-pool-stage.ts stands them up in 3D where the plate shows them.
 */
export const PLATE_SIZE={W};
export const PLATE_PALMS=[{flat(palms)}] as const;
export const PLATE_TREES=[{flat(trees)}] as const;
""")
print('palms',len(palms),'trees',len(trees))
