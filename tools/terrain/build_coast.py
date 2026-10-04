"""Real coastline terrain from open elevation data (AWS Terrain Tiles,
Mapzen terrarium; public domain / open data).

Places the land behind a break in the game's own break frame: x runs down
the line (the way the wave peels), z shoreward, metres. The real coastline
nearest the break is fitted with a line and rotated so it lies along the
game's shoreline (z = a + b*x, sampled from reef-topography), so the real
hills, valleys and headlands sit where the game's coast is.

Writes public/assets/terrain/<id>/height.png (RGB: v=R*256+G, metres = v/65535*range+min)
and meta.json (grid extents). Usage:
  python tools/terrain/build_coast.py <id> <dem_dir> <out_dir>
"""
import sys,json,math,glob,os
import numpy as np
from PIL import Image

# Break: peak (lat, lon), hand (+1 left / -1 right, as BREAK_CONFIG), game shoreline fit (a, b) and the x of the peak.
BREAKS={
 'teahupoo':dict(lat=-17.8705,lon=-149.2560,hand=1,a=492.8,b=.494,x_peak=40,L=312),
 'jbay':dict(lat=-34.0317,lon=24.9290,hand=-1,a=110.8,b=.571,x_peak=40,L=624),
 'pipeline':dict(lat=21.6650,lon=-158.0530,hand=1,a=106.8,b=.485,x_peak=40,L=286),
 # Lowers: the railway runs ~30 m behind the waterline; keep it on land.
 'lowers':dict(lat=33.3828,lon=-117.5893,hand=-1,a=137.0,b=.538,x_peak=40,L=416,inland=18,margin=4),
 'snapper':dict(lat=-28.1638,lon=153.5498,hand=-1,a=71.7,b=.493,x_peak=40,L=546),
 # North Shore neighbours of Pipeline (its DEM tiles), Duranbah beside Snapper (its tiles).
 'sunset':dict(lat=21.6800,lon=-158.0445,hand=-1,a=222.0,b=.527,x_peak=40,L=520),
 'waimea':dict(lat=21.6445,lon=-158.0675,hand=-1,a=315.8,b=.578,x_peak=40,L=416),
 'duranbah':dict(lat=-28.1690,lon=153.5568,hand=-1,a=131.2,b=.560,x_peak=40,L=390),
}
# Local grid: x from X0 to X1, z from Z0 to Z1 (metres, break frame), spacing.
EXTENT=dict(sunset=(-4000,6000,-300,6000,12),waimea=(-4000,6000,-300,6000,12),duranbah=(-6000,9000,-300,9000,16),pipeline=(-4000,6000,-300,6000,12),lowers=(-4000,6000,-300,6000,12),teahupoo=(-6000,9000,-400,14000,20),jbay=(-5000,9000,-300,9000,16),snapper=(-6000,9000,-300,9000,16))

def mosaic(d,z):
 fs=glob.glob(f'{d}/{z}/*.png');xs=sorted({int(os.path.basename(f).split('_')[0]) for f in fs});ys=sorted({int(os.path.basename(f).split('_')[1][:-4]) for f in fs})
 H=np.zeros((256*len(ys),256*len(xs)),np.float32)
 for i,y in enumerate(ys):
  for j,x in enumerate(xs):
   a=np.asarray(Image.open(f'{d}/{z}/{x}_{y}.png').convert('RGB')).astype(np.float32)
   H[i*256:(i+1)*256,j*256:(j+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
 return H,xs[0],ys[0],z

def to_px(lat,lon,z,x0,y0):
 n=2**z;x=(lon+180)/360*n;y=(1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n
 return (x-x0)*256,(y-y0)*256

def bilinear(H,px,py):
 px=np.clip(px,0,H.shape[1]-1.001);py=np.clip(py,0,H.shape[0]-1.001)
 i=np.floor(py).astype(int);j=np.floor(px).astype(int);fy=py-i;fx=px-j
 return (H[i,j]*(1-fx)*(1-fy)+H[i,j+1]*fx*(1-fy)+H[i+1,j]*(1-fx)*fy+H[i+1,j+1]*fx*fy)

def grow(m,within):
 while True:
  g=m|np.roll(m,1,0)|np.roll(m,-1,0)|np.roll(m,1,1)|np.roll(m,-1,1);g&=within
  if (g==m).all():return m
  m=g
def sea_of(h):
 # The open sea: below 0.5 m and connected to the grid border (rivers, lagoons and
 # inland dips that never reach the border stay land).
 low=h<.5;b=np.zeros_like(low);b[0]=b[-1]=True;b[:,0]=b[:,-1]=True
 return grow(b&low,low)
def erode(m,k):
 for _ in range(k):m=m&np.roll(m,1,0)&np.roll(m,-1,0)&np.roll(m,1,1)&np.roll(m,-1,1)
 return m
def osm_coast(path,lat0,lon0):
 # OpenStreetMap natural=coastline ways (land on the left of the way) as local (E,N) segments.
 mlat=111320.;mlon=111320.*math.cos(math.radians(lat0));segs=[]
 for el in json.load(open(path))['elements']:
  geoms=[el['geometry']] if 'geometry' in el else [m['geometry'] for m in el.get('members',[]) if 'geometry' in m]
  if el.get('tags',{}).get('natural')!='coastline':continue
  for g in geoms:
   pts=[((q['lon']-lon0)*mlon,(q['lat']-lat0)*mlat) for q in g]
   segs+=[(pts[i],pts[i+1]) for i in range(len(pts)-1)]
 return segs
def coast_side(segs,E,N):
 # Signed distance to the OSM coastline: >0 on the land side (left of the way).
 best=np.full(E.shape,1e9);sign=np.ones(E.shape)
 for (ax,ay),(bx,by) in segs:
  dx,dy=bx-ax,by-ay;L2=dx*dx+dy*dy or 1e-9
  t=np.clip(((E-ax)*dx+(N-ay)*dy)/L2,0,1);px,py=ax+t*dx,ay+t*dy;d=np.hypot(E-px,N-py)
  cr=dx*(N-ay)-dy*(E-ax);m=d<best;best=np.where(m,d,best);sign=np.where(m,np.where(cr>0,1,-1),sign)
 return best*sign
def main(bid,dem_root,out,osm_path=None):
 B=BREAKS[bid];H,x0,y0,z=mosaic(f'{dem_root}/{bid}',13);H11,x011,y011,z11=mosaic(f'{dem_root}/{bid}',11)
 lat0,lon0=B['lat'],B['lon'];mlat=111320.;mlon=111320.*math.cos(math.radians(lat0))
 def geo(e,n):return lat0+n/mlat,lon0+e/mlon
 def height(e,n):
  lat,lon=geo(e,n);px,py=to_px(lat,lon,z,x0,y0);h=bilinear(H,px,py)
  qx,qy=to_px(lat,lon,z11,x011,y011);far=bilinear(H11,qx,qy)
  inside=(px>2)&(px<H.shape[1]-3)&(py>2)&(py<H.shape[0]-3)
  return np.where(inside,h,far)
 # The peak must be in the open ocean (some tiles hold the sea as flat 0 m, with
 # no bathymetry): snap a coordinate on the rocks or in a river to the nearest
 # sea cell at least two cells off the land, then re-centre there.
 E,N=np.meshgrid(np.arange(-4000,4001,20.),np.arange(-4000,4001,20.));h=height(E,N);ocean=sea_of(h)
 if not ocean[200,200]:
  k=np.argmin(np.where(erode(ocean,2),np.hypot(E,N),1e9));de,dn=E.flat[k],N.flat[k]
  lat0,lon0=geo(de,dn);print(f'{bid}: peak moved {math.hypot(de,dn):.0f} m to sea at {lat0:.5f},{lon0:.5f}')
  E,N=np.meshgrid(np.arange(-4000,4001,20.),np.arange(-4000,4001,20.));h=height(E,N);ocean=sea_of(h)
 # Coastline near the break: land cells within 4 km.
 sea=ocean;land=~sea
 segs=osm_coast(osm_path,lat0,lon0) if osm_path else []
 if segs:
  # The DEM's coastline can sit hundreds of metres off (reef flats read as land):
  # use the mapped coastline instead.
  sd=coast_side(segs,E,N);land=sd>0;sea=~land;print(f'{bid}: coastline from OpenStreetMap ({len(segs)} segments)')
 coast=land&(np.roll(sea,1,0)|np.roll(sea,-1,0)|np.roll(sea,1,1)|np.roll(sea,-1,1))
 ce,cn=E[coast],N[coast];d=np.hypot(ce,cn);k=np.argmin(d);p0=np.array([ce[k],cn[k]])
 if segs:
  # Exact nearest point on the mapped coastline (not the 20 m grid cell).
  best=None
  for (ax,ay),(bx,by) in segs:
   dx,dy=bx-ax,by-ay;t=max(0,min(1,(-ax*dx-ay*dy)/(dx*dx+dy*dy or 1e-9)));q=np.array([ax+t*dx,ay+t*dy]);dd=float(np.hypot(*q))
   if best is None or dd<best[0]:best=(dd,q)
  p0=best[1];d=np.array([best[0]]);k=0
 near=np.hypot(ce-p0[0],cn-p0[1])<1500;P=np.stack([ce[near],cn[near]],1)
 P=P-P.mean(0);_,_,vt=np.linalg.svd(P,full_matrices=False);c=vt[0]
 s=p0/np.linalg.norm(p0);s=s-c*np.dot(s,c);s/=np.linalg.norm(s)  # shoreward, perpendicular to the coast
 # Down the line: right of shoreward for a right-hander (hand -1), left for a left.
 right=np.array([s[1],-s[0]]);D=right if B['hand']==-1 else -right
 if np.dot(c,D)<0:c=-c
 print(f'{bid}: break h {float(height(np.array(0.),np.array(0.))):.1f} m, coast {d[k]:.0f} m away, down-the-line bearing {math.degrees(math.atan2(c[0],c[1]))%360:.0f} deg, shoreward {math.degrees(math.atan2(s[0],s[1]))%360:.0f} deg')
 # Break-frame placement: the coast point p0 lands on the game shore at x_peak,
 # the coast direction along the game's shoreline slope b.
 th=math.atan(B['b']);xp=B['x_peak'];zp=B['a']+B['b']*xp+B.get('inland',0);wc=float(np.dot(p0,s))
 X0,X1,Z0,Z1,step=EXTENT[bid];xs=np.arange(X0,X1+1,step,dtype=np.float64);zs=np.arange(Z0,Z1+1,step,dtype=np.float64)
 Xg,Zg=np.meshgrid(xs,zs)
 # Invert: x-xp = u cos - (w-wc) sin ; z-zp = u sin + (w-wc) cos
 dx,dz=Xg-xp,Zg-zp;u=dx*math.cos(th)+dz*math.sin(th);w=-dx*math.sin(th)+dz*math.cos(th)+wc
 e=u*c[0]+w*s[0];n=u*c[1]+w*s[1]
 Hl=height(e,n).astype(np.float32)
 Hl=np.maximum(Hl,-80) # void cells in some tiles read as -1400 m
 sea=sea_of(Hl)
 if segs:
  sdg=coast_side(segs,e,n);sea=sdg<=0
  # Land rises from the mapped waterline; the sea side drops away.
  # A real beach profile from the mapped waterline: ~1:16 to the berm, never a bluff.
  Hl=np.where(sea,Hl,np.clip(Hl,np.minimum(.4+sdg*.04,2.5),.4+sdg*.065+np.maximum(sdg-60,0)*.2))
  Hl=np.where(sea&(Hl>-.5),-.5-np.minimum(-sdg,40)*.06,Hl)
  # The mapped coast sits on a low coastal plain: no DEM cliffs within ~600 m of it.
  Hl=np.where(~sea&(sdg<700),np.minimum(Hl,3+np.maximum(sdg-50,0)*.06+np.maximum(sdg-600,0)*1.5),Hl)
 d=np.zeros_like(Hl);m=~sea
 for i in range(30):m2=m|np.roll(m,1,0)|np.roll(m,-1,0)|np.roll(m,1,1)|np.roll(m,-1,1);d+=~m2;m=m2
 Hl=np.where(sea,np.minimum(Hl,-.5-d*.4),np.maximum(Hl,.6))  # ~12 m deep a few hundred metres out
 # Soften the stair-stepped coast (DEM cells and the land/sea clamp) into a
 # smooth beach slope where it crosses sea level.
 def blur(A,k=2):
  for _ in range(k):A=(A+np.roll(A,1,0)+np.roll(A,-1,0)+np.roll(A,1,1)+np.roll(A,-1,1))/5
  return A
 Hs=blur(Hl,18);band=np.clip(1-(np.abs(Hl)-4)/8,0,1);Hl=Hl*(1-band)+Hs*band
 # The ride is the game's own reef and beach: real land that juts seaward of the
 # game's shoreline along the ride (and 600 m either side, fading) sinks under the sea.
 L=B['L'];w=np.clip(1-np.maximum(0,np.maximum(-150-Xg,Xg-(L+150)))/600,0,1);sw=(B['a']+B['b']*Xg)-Zg+B.get('margin',25)
 # Smooth weight across the cut (a hard sw>0 test left a 12 m stair-step coast).
 ws=w*np.clip(sw/12,0,1)
 Hl=Hl*(1-ws)+np.minimum(Hl,-1.5-np.maximum(sw,0)*.05)*ws
 # Final smoothing at the waterline, after the cut.
 # Only ever lowers: rounds off stair-stepped land, never lifts reef above the sea.
 Hs=blur(Hl,10);band=np.clip(1-(np.abs(Hl)-3)/6,0,1);Hl=np.minimum(Hl,Hl*(1-band)+Hs*band)
 lo,hi=float(Hl.min()),float(Hl.max());q=np.round((Hl-lo)/(hi-lo)*65535).astype(np.uint16)
 os.makedirs(out,exist_ok=True)
 # 8-bit RGB (R high byte, G low byte): browsers decode 16-bit PNGs to 8 bits.
 Image.fromarray(np.stack([q>>8,q&255,np.zeros_like(q)],-1).astype(np.uint8)).save(f'{out}/height.png')
 json.dump({'id':bid,'x0':X0,'x1':X1,'z0':Z0,'z1':Z1,'step':step,'nx':len(xs),'nz':len(zs),'min':lo,'max':hi,
  'source':'AWS Terrain Tiles (Mapzen terrarium), open data','peak':[lat0,lon0],'frame':{'lat0':lat0,'lon0':lon0,'c':[float(c[0]),float(c[1])],'s':[float(s[0]),float(s[1])],'wc':wc,'th':th,'xp':xp,'zp':zp},'shore':[B['a'],B['b']],'xPeak':B['x_peak'],'downLineBearing':math.degrees(math.atan2(c[0],c[1]))%360},open(f'{out}/meta.json','w'),indent=1)
 prev=np.clip((Hl-0)/max(1,hi),0,1);img=np.stack([prev*255,np.where(Hl>0,80+prev*175,30),np.where(Hl>0,0,120)],-1).astype(np.uint8)
 Image.fromarray(img[::-1]).resize((600,int(600*len(zs)/len(xs)))).save(os.environ.get('PREVIEW',f'/tmp/{bid}-terrain-preview.png'))
 print(f'  grid {len(xs)}x{len(zs)} heights {lo:.0f}..{hi:.0f} m')

if __name__=='__main__':main(*sys.argv[1:5])
