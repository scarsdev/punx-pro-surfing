"""Distant islands seen from a break, from open elevation data (AWS Terrain
Tiles, Mapzen terrarium; open data): a coarse height grid in the break's own
frame (its meta.json 'frame', as build_coast.py and build_osm.py place
things), far beyond its coast grid. Temae: Tahiti across the channel, filling
the horizon behind the wave as in the user's photos (Oct 2026).

Zoom-11 tiles from cached DEM folders (each holding 11/<x>_<y>.png). Cells no
tile covers take a smooth fill of the island's massifs (FILL), blended into
the real data, so a missing tile leaves no gap in the skyline.

Writes public/assets/terrain/<id>/far.png (RGB like height.png: v=R*256+G,
metres = v/65535*range+min; B the share of the cell built on, 0-255: the towns
(TOWNS) with houses climbing the hills behind them, and the houses along the
coast road everywhere else) and far.json (grid extents). Usage:
  python tools/terrain/build_far.py temae <dem_dir> [<dem_dir> ...]
"""
import sys,json,math,os,glob
import numpy as np
from PIL import Image

# Per break: the islands' bounding box (lat, lon), grid spacing (m), the real
# summit (m: zoom-11 tiles average sharp peaks down, Orohena's 2241 m to ~1700),
# the massifs filling cells no tile covers (lat, lon, radius north-south and
# east-west in km, summit metres), land west of `west` dropped (the break's own
# island, drawn by its coast grid), and the towns (lat, lon, radius km, density).
FAR={
 # (All of Tahiti is cached: tiles 173-175 x 1125-1128, Temae's and Teahupo'o's, plus Tahiti Nui's
 # north-east round the Papenoo valley, 174/175_1125, fetched Oct 2026. The fill covers a fresh setup
 # missing any of them: Tahiti Nui's far side from Temae, behind its central massif.)
 'temae':dict(name='Tahiti',lat=(-17.92,-17.46),lon=(-149.65,-149.10),step=100,summit=2241,
  fill=[(-17.64,-149.43,13.5,15.5,1250),(-17.79,-149.23,6.5,9,1000)],west=-149.69,
  # Papeete to Mahina face Moorea across the channel (the user's long-lens photos: white blocks along
  # the waterfront, houses up the hills behind); Faa'a and Punaauia down the west coast; the villages
  # round the coast road.
  towns=[(-17.537,-149.566,2.0,1),(-17.535,-149.541,1.6,.9),(-17.523,-149.514,1.5,.75),(-17.505,-149.485,1.4,.6),
   (-17.553,-149.597,1.8,.8),(-17.612,-149.607,2.2,.6),(-17.690,-149.585,1.4,.35),(-17.750,-149.520,1.4,.3),
   (-17.505,-149.420,.9,.3),(-17.530,-149.350,.8,.25),(-17.735,-149.310,1.4,.35)]),
}
Z=11

def tiles(dirs):
 out={}
 for d in dirs:
  for f in glob.glob(f'{d}/{Z}/*.png'):
   x,y=os.path.basename(f)[:-4].split('_');out.setdefault((int(x),int(y)),f)
 return out

def main(bid,*dirs):
 F=FAR[bid];out=f'public/assets/terrain/{bid}';meta=json.load(open(f'{out}/meta.json'));fr=meta['frame']
 lat0,lon0=fr['lat0'],fr['lon0'];c,s,wc,th,xp,zp=fr['c'],fr['s'],fr['wc'],fr['th'],fr['xp'],fr['zp']
 mlat=111320.;mlon=111320.*math.cos(math.radians(lat0));ct,st=math.cos(th),math.sin(th)
 det=c[0]*s[1]-c[1]*s[0]
 def to_frame(lat,lon):
  e=(lon-lon0)*mlon;n=(lat-lat0)*mlat;u=e*c[0]+n*c[1];w=e*s[0]+n*s[1]-wc
  return xp+u*ct-w*st,zp+u*st+w*ct
 def to_geo(x,z):
  dx,dz=x-xp,z-zp;u=dx*ct+dz*st;w=-dx*st+dz*ct+wc
  e=(u*s[1]-w*c[1])/det;n=(w*c[0]-u*s[0])/det
  return lat0+n/mlat,lon0+e/mlon
 # The grid: the islands' box in the break frame, squared off, with a margin.
 corners=[to_frame(a,b) for a in F['lat'] for b in F['lon']]
 xs=[p[0] for p in corners];zs=[p[1] for p in corners];step=F['step']
 X0=math.floor((min(xs)-2000)/step)*step;X1=math.ceil((max(xs)+2000)/step)*step
 Z0=math.floor((min(zs)-2000)/step)*step;Z1=math.ceil((max(zs)+2000)/step)*step
 gx=np.arange(X0,X1+1,step,dtype=np.float64);gz=np.arange(Z0,Z1+1,step,dtype=np.float64)
 Xg,Zg=np.meshgrid(gx,gz);lat,lon=to_geo(Xg,Zg)
 # Sample the tiles as one mosaic (bilinear across tile edges; NaN where no tile is cached).
 T=tiles(dirs);n=2**Z
 txs=[k[0] for k in T];tys=[k[1] for k in T];tx0,ty0=min(txs),min(tys)
 M=np.full(((max(tys)-ty0+1)*256,(max(txs)-tx0+1)*256),np.nan)
 for (tx,ty),f in T.items():
  im=np.asarray(Image.open(f).convert('RGB')).astype(np.float64)
  M[(ty-ty0)*256:(ty-ty0+1)*256,(tx-tx0)*256:(tx-tx0+1)*256]=im[...,0]*256+im[...,1]+im[...,2]/256-32768
 px=(lon+180)/360*n*256-tx0*256;r=np.radians(lat);py=(1-np.log(np.tan(r)+1/np.cos(r))/math.pi)/2*n*256-ty0*256
 ok=(px>=0)&(py>=0)&(px<M.shape[1]-1)&(py<M.shape[0]-1)
 x0=np.clip(np.floor(px).astype(int),0,M.shape[1]-2);y0=np.clip(np.floor(py).astype(int),0,M.shape[0]-2);fx=px-x0;fy=py-y0
 H=M[y0,x0]*(1-fx)*(1-fy)+M[y0,x0+1]*fx*(1-fy)+M[y0+1,x0]*(1-fx)*fy+M[y0+1,x0+1]*fx*fy
 H[~ok]=np.nan
 missing=np.isnan(H)
 # Back to the real summit: the high ground lifted most, the coast untouched.
 if F.get('summit'):
  top=float(np.nanmax(H));k=F['summit']/top-1;H=np.where(H>0,H*(1+k*np.clip(H/top,0,1)**2),H)
  print(f'{bid}: summit {top:.0f} m in the tiles, lifted to {F["summit"]} m')
 # The massifs where no tile reaches: domes roughened with ridged noise (a
 # smooth dome read as fake on the skyline), blended into the data over ~3 km.
 rng=np.random.default_rng(7)
 def value_noise(scale):
  g=rng.random((int(Xg.shape[0]*step/scale)+3,int(Xg.shape[1]*step/scale)+3))
  qy=np.arange(Xg.shape[0])*step/scale;qx=np.arange(Xg.shape[1])*step/scale;QX,QY=np.meshgrid(qx,qy)
  i=QY.astype(int);j=QX.astype(int);a=QY-i;b=QX-j;a=a*a*(3-2*a);b=b*b*(3-2*b)
  return g[i,j]*(1-a)*(1-b)+g[i,j+1]*(1-a)*b+g[i+1,j]*a*(1-b)+g[i+1,j+1]*a*b
 ridges=sum(w*(1-np.abs(value_noise(sc)*2-1)) for sc,w in [(2600,.5),(1100,.32),(480,.18)])
 fill=np.zeros(Xg.shape)
 for flat,flon,rn,re,top in F['fill']:
  q=np.hypot((lat-flat)*111.32/rn,(lon-flon)*111.32*math.cos(math.radians(flat))/re)
  fill=np.maximum(fill,top*np.clip(1-q*q,0,1)**1.3*(.3+.9*ridges))
 if missing.any():
  w=missing.astype(np.float64)
  for _ in range(int(3000/step)):  # spread the fill's weight a little into the data
   w=np.maximum(w,.25*(np.roll(w,1,0)+np.roll(w,-1,0)+np.roll(w,1,1)+np.roll(w,-1,1))*.98)
  H=np.where(missing,fill,H*(1-w)+fill*w)
  print(f'{bid}: {missing.mean()*100:.1f}% of the far grid had no tile: filled from {len(F["fill"])} massifs')
 H=np.maximum(H,-1)
 # Nothing where the break's own coast grid already draws the land (Moorea, at Temae), nor anywhere
 # else on that island (its far side reached into this grid, and moved with the island, `nearer`).
 H[(Xg>=meta['x0'])&(Xg<=meta['x1'])&(Zg>=meta['z0'])&(Zg<=meta['z1'])]=-1
 if F.get('west') is not None:H[lon<F['west']]=-1
 # Built-up share: the towns, their houses climbing the hills (to ~450 m, in clusters), and a band of
 # houses along the coast road (within ~500 m of the sea, below 40 m) round the rest of the island.
 land=H>.5;town=np.zeros(H.shape)
 for tlat,tlon,rk,w in F.get('towns',[]):
  q=np.hypot((lat-tlat)*111.32,(lon-tlon)*111.32*math.cos(math.radians(tlat)))/rk
  town=np.maximum(town,w*np.exp(-q*q))
 hills=np.clip((450-H)/410,0,1)**1.5*(.45+.9*value_noise(700))
 near=~land
 for _ in range(int(500/step)):near=near|np.roll(near,1,0)|np.roll(near,-1,0)|np.roll(near,1,1)|np.roll(near,-1,1)
 road=.22*(near&(H<40))*(.5+value_noise(400))
 built=np.clip(np.maximum(town*np.where(H<40,1,hills),road),0,1)*land
 # Only the land and a margin of sea around it.
 land=np.argwhere(H>1);r0,c0=np.maximum(land.min(0)-6,0);r1,c1=np.minimum(land.max(0)+6,np.array(H.shape)-1)
 H=H[r0:r1+1,c0:c1+1];gx=gx[c0:c1+1];gz=gz[r0:r1+1];X0,X1,Z0,Z1=float(gx[0]),float(gx[-1]),float(gz[0]),float(gz[-1])
 lo,hi=float(H.min()),float(H.max());v=np.round((H-lo)/(hi-lo)*65535).astype(np.uint32)
 built=built[r0:r1+1,c0:c1+1]
 img=np.zeros(H.shape+(3,),np.uint8);img[...,0]=v>>8;img[...,1]=v&255;img[...,2]=np.round(built*255)
 Image.fromarray(img,'RGB').save(f'{out}/far.png',optimize=True)
 json.dump({'id':bid,'name':F['name'],'x0':X0,'x1':X1,'z0':Z0,'z1':Z1,'step':step,'nx':len(gx),'nz':len(gz),'min':lo,'max':hi,
  'source':'AWS Terrain Tiles (Mapzen terrarium), open data','frame':'meta.json'},open(f'{out}/far.json','w'),indent=1)
 print(f'{bid}: {F["name"]} grid {len(gx)}x{len(gz)} at {step} m, x {X0}..{X1}, z {Z0}..{Z1}, heights {lo:.0f}..{hi:.0f} m, built-up cells {int((built>.05).sum())}')

if __name__=='__main__':main(*sys.argv[1:])
