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
 # Teahupo'o: the peak on the reef's rim ~200 m up the line of its corner at Havae pass (Sentinel-2, Esri imagery),
 # the left running 303 deg along the rim into the pass. Copernicus GLO-30 (dem 'glo30': the terrain tiles' SRTM
 # filled the steep valleys into domes), the coast at its true distance behind the lagoon (~850 m) and the
 # mountains' height kept to the water (relief); the reef, lagoon and pass from Sentinel-2 (reef.png, build_reef.py).
 # (The first build snapped to a coast the old data drew along the reef's rim: land over the whole lagoon.)
 'teahupoo':dict(lat=-17.8678,lon=-149.2514,hand=1,a=492.8,b=.494,x_peak=40,L=312,shoreward=33,inland='real',relief=True,keep_peak=True,sink=False,dem='glo30',reef=True,water=True),
 'jbay':dict(lat=-34.0317,lon=24.9290,hand=-1,a=110.8,b=.571,x_peak=40,L=624),
 'pipeline':dict(lat=21.6650,lon=-158.0530,hand=1,a=106.8,b=.485,x_peak=40,L=286),
 # Lowers: the railway runs ~30 m behind the waterline; keep it on land.
 'lowers':dict(lat=33.3828,lon=-117.5893,hand=-1,a=137.0,b=.538,x_peak=40,L=416,inland=18,margin=4),
 # Snapper: the peak ~45 m off Snapper Rocks (OSM bare_rock -28.16222,153.54991), the wave running
 # west along Rainbow Bay; Point Danger's 30 m headland kept (relief), placed by its peak in the game.
 'snapper':dict(lat=-28.1618,lon=153.5498,hand=-1,a=71.7,b=.493,x_peak=40,L=546,shoreward=197,inland='real',relief=True,keep_peak=True,sink=False,water=True),
 # North Shore neighbours of Pipeline (its DEM tiles), Duranbah beside Snapper (its tiles).
 'sunset':dict(lat=21.6800,lon=-158.0445,hand=-1,a=222.0,b=.527,x_peak=40,L=520),
 # Waimea: the peak ~170 m off Waimea Point (OSM cape 21.64332,-158.06482) straight out along the swell,
 # so the point and the church on it stand behind the takeoff; the coast at its true distance, and the
 # steep valley sides and Pupukea bluff kept (relief).
 'waimea':dict(lat=21.64378,lon=-158.06639,hand=-1,a=315.8,b=.578,x_peak=40,L=416,shoreward=107.5,inland='real',relief=True,keep_peak=True,
  sink=False),  # (placed by its peak in the game, alignPeak: the game's shoreline means nothing here)
 # Duranbah: the peak ~110 m off the south-middle of D'Bah beach (OSM coastline), square to the beach
 # (it runs 337.6 deg from the Tweed wall to Point Danger), placed by its peak; Point Danger's height kept.
 # (Fitted to the coast before, the frame took the training wall's mapped outline for the shore.)
 'duranbah':dict(lat=-28.16720,lon=153.55352,hand=-1,a=131.2,b=.560,x_peak=40,L=390,shoreward=247.6,inland='real',relief=True,keep_peak=True,sink=False,water=True),
 # Reef breaks: inland = how far behind the game's shoreline the real coast sits (Tavarua is ~1.5 km off Cloudbreak).
 'cloudbreak':dict(lat=-17.873,lon=177.186,hand=1,a=111.3,b=.512,x_peak=40,L=468,inland=1900,shoreward=40),
 # Temae breaks close to its beach (user's photos, Oct 2026): the beach 10 m behind the frame's
 # shoreline (it was 250 m), and the game lays that shoreline along the reef (real-coast.ts alongReef).
 'temae':dict(lat=-17.494,lon=-149.761,hand=-1,a=224.9,b=.476,x_peak=40,L=338,inland=10),
 'hts':dict(lat=-2.395,lon=99.858,hand=-1,a=179.0,b=.433,x_peak=40,L=312,inland=80),
 'macaronis':dict(lat=-2.788,lon=99.9915,hand=1,a=191.4,b=.448,x_peak=40,L=416),
 'g-land':dict(lat=-8.735,lon=114.353,hand=1,a=187.0,b=.442,x_peak=40,L=780,inland=120),
 'nias':dict(lat=.5715,lon=97.7285,hand=-1,a=193.8,b=.493,x_peak=40,L=364),
 'desert-point':dict(lat=-8.745,lon=115.826,hand=1,a=166.6,b=.236,x_peak=40,L=702),
 'skeleton-bay':dict(lat=-22.94,lon=14.42,hand=1,a=90.9,b=.361,x_peak=40,L=910),
 # Beran Island: the peak at the north rim's reef corner by the pass (Sentinel-2 2021-12-30), the right peeling
 # west along the rim (276 deg): shoreward given, as the islet's small round coast says nothing of the reef's line.
 'beran':dict(lat=7.47588,lon=168.68425,hand=-1,a=274.0,b=.483,x_peak=40,L=600,shoreward=186),
 # Angourie Point: the peak ~40 m off the ledge at the very tip of the point's rock outcrop (the user, Oct 2026: "run
 # moreso from the tip down ... 'the ledge' section at the very tip"), the right wrapping the north-east corner and
 # peeling north-west (300 deg, between the corner's ~330 and the north side's ~288) along the boulder shelf to Angourie Point Beach,
 # then on up the rocks past the Blue and Green Pools. Placed by its peak, as Snapper (the same set-up); the
 # outcrop and the headland's height kept (relief), Lake Wooloweyah and the Clarence carved as water.
 'angourie':dict(lat=-29.48401,lon=153.36921,hand=-1,a=190.0,b=.5,x_peak=40,L=430,shoreward=210,inland='real',relief=True,keep_peak=True,sink=False,water=True,
  # Deep water off the tip (the user: "water off the end of the tip of the headland is quite deep irl"): the sea floor
  # falls ~2.2 m per 16 m cell from the rocks round the tip (~3 m beside them, ~13 m 80 m out), easing to the 1:40 the
  # bays keep over 380 m; laid again after the waterline blur, which lifted it onto the data's smeared outcrop.
  deep=dict(lat=-29.4841,lon=153.3690,radius=380,slope=2.2),
  # (The Blue and Green Pools and the shelf's rock pool are cut at run time, real-coast.ts poolSculpt: carved in this
  # grid, `pools` m round the peak, they came out squared off and the rock pool raised out by the shelf.)
  # The rock shelf from Spooky Point to Point Beach stands just out of the water, where OSM draws it as sea (traced, as
  # build_osm.py's ANGOURIE_SHELF), and the sand behind it below the Blue Pool: land at least this high (m).
  shelves=[dict(ring=[(-29.478163, 153.364085), (-29.478689, 153.364297), (-29.479216, 153.364418), (-29.479637, 153.364629), (-29.480058, 153.36475), (-29.480479, 153.364811), (-29.480847, 153.364871), (-29.481374, 153.36475), (-29.481795, 153.36466), (-29.482005, 153.364569), (-29.482005, 153.364448), (-29.481742, 153.364539), (-29.481321, 153.364599), (-29.480847, 153.364599), (-29.480479, 153.364629), (-29.480058, 153.364599), (-29.479637, 153.364508), (-29.479426, 153.364146), (-29.479216, 153.364085), (-29.478794, 153.363964), (-29.478689, 153.363783), (-29.478373, 153.363662), (-29.478163, 153.363723)],height=1.0),dict(ring=[(-29.479479, 153.364146), (-29.479584, 153.364508), (-29.480058, 153.364599), (-29.480479, 153.364629), (-29.480821, 153.364581), (-29.480821, 153.364388), (-29.480479, 153.364218), (-29.480058, 153.364146)],height=2.2),
   # The neck (tombolo) to the point: a low dune above both beaches, its scrub patches clear of the sand line.
   dict(ring=[(-29.4829, 153.365355), (-29.482953, 153.366564), (-29.483268, 153.366745), (-29.483374, 153.366443), (-29.483321, 153.365839), (-29.483268, 153.365294), (-29.483111, 153.365113)],height=5.2,soft=9)]),
}
# Local grid: x from X0 to X1, z from Z0 to Z1 (metres, break frame), spacing.
EXTENT=dict(angourie=(-6000,9000,-300,9000,16),beran=(-5000,8000,-300,9000,16),cloudbreak=(-14000,9000,-9000,16000,24),temae=(-5000,8000,-300,10000,16),hts=(-5000,8000,-300,9000,16),macaronis=(-5000,8000,-300,9000,16),**{'g-land':(-5000,9000,-300,9000,16),'desert-point':(-5000,9000,-300,9000,16),'skeleton-bay':(-6000,9000,-300,9000,16)},nias=(-5000,8000,-300,9000,16),sunset=(-4000,6000,-300,6000,12),waimea=(-4000,6000,-1500,6000,12),duranbah=(-6000,9000,-300,9000,16),pipeline=(-4000,6000,-300,6000,12),lowers=(-4000,6000,-300,6000,12),teahupoo=(-6000,9000,-1400,14000,20),jbay=(-5000,9000,-300,9000,16),snapper=(-6000,9000,-300,9000,16))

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
def beach_mask(path,lat0,lon0,e,n,grow=24.):
 # Cells inside the mapped beaches and sand (natural=beach/sand), grown by `grow` m: where a real coast
 # has a beach profile. Rasterised at 4 m in (E,N) and sampled at the grid's cells.
 from PIL import ImageDraw
 mlat=111320.;mlon=111320.*math.cos(math.radians(lat0));polys=[]
 for el in json.load(open(path))['elements']:
  if el.get('tags',{}).get('natural') not in ('beach','sand'):continue
  geoms=[el['geometry']] if 'geometry' in el else [m['geometry'] for m in el.get('members',[]) if 'geometry' in m]
  for g in geoms:polys.append([((q['lon']-lon0)*mlon,(q['lat']-lat0)*mlat) for q in g])
 e0,e1,n0,n1=float(e.min())-50,float(e.max())+50,float(n.min())-50,float(n.max())+50;r=4.
 W,H=int((e1-e0)/r)+1,int((n1-n0)/r)+1;img=Image.new('L',(W,H),0);dr=ImageDraw.Draw(img)
 for poly in polys:
  if len(poly)>=3:dr.polygon([((x-e0)/r,(y-n0)/r) for x,y in poly],fill=255)
 m=np.array(img)>0
 for _ in range(int(grow/r)):m=m|np.roll(m,1,0)|np.roll(m,-1,0)|np.roll(m,1,1)|np.roll(m,-1,1)
 i=np.clip(((e-e0)/r).astype(int),0,W-1);j=np.clip(((n-n0)/r).astype(int),0,H-1)
 return m[j,i]
def stitch(segs,tol=1.):
 # Polylines joined end to end into closed rings (a multipolygon's member ways).
 rings=[];segs=[list(s) for s in segs if len(s)>1]
 while segs:
  ring=segs.pop()
  while math.dist(ring[0],ring[-1])>tol:
   for i,s2 in enumerate(segs):
    if math.dist(ring[-1],s2[0])<=tol:ring+=s2[1:];break
    if math.dist(ring[-1],s2[-1])<=tol:ring+=s2[::-1][1:];break
   else:break
   segs.pop(i)
  if len(ring)>=3:rings.append(ring)
 return rings
def water_mask(path,lat0,lon0,e,n):
 # Mapped water (natural=water ways and multipolygons, the river behind a coastline's closing line across
 # its mouth), rasterised at 4 m (outer rings filled, inner rings, the islands, cleared) and sampled at the grid.
 from PIL import ImageDraw
 mlat=111320.;mlon=111320.*math.cos(math.radians(lat0));P=lambda g:[((q['lon']-lon0)*mlon,(q['lat']-lat0)*mlat) for q in g]
 outers=[];inners=[]
 for el in json.load(open(path))['elements']:
  t=el.get('tags',{})
  if t.get('natural')!='water' and t.get('waterway')!='riverbank':continue
  if el['type']=='way' and 'geometry' in el:outers.append(P(el['geometry']))
  elif el['type']=='relation':
   for role,dst in (('outer',outers),('inner',inners)):dst+=stitch([P(m['geometry']) for m in el.get('members',[]) if m.get('role')==role and 'geometry' in m])
 e0,e1,n0,n1=float(e.min())-50,float(e.max())+50,float(n.min())-50,float(n.max())+50;r=4.
 W,H=int((e1-e0)/r)+1,int((n1-n0)/r)+1;img=Image.new('L',(W,H),0);dr=ImageDraw.Draw(img)
 for ring in outers:dr.polygon([((x-e0)/r,(y-n0)/r) for x,y in ring],fill=255)
 for ring in inners:dr.polygon([((x-e0)/r,(y-n0)/r) for x,y in ring],fill=0)
 m=np.array(img)>0
 # (Closed by 12 m: adjacent water polygons, the river's sections, leave a sliver of land along their
 # shared edges, and it stood up as a strip of land with trees across the river.)
 sh=lambda a,f:f(f(f(a,np.roll(a,1,0)),np.roll(a,-1,0)),f(np.roll(a,1,1),np.roll(a,-1,1)))
 c=m.copy()
 for _ in range(3):c=sh(c,np.logical_or)
 for _ in range(3):c=sh(c,np.logical_and)
 m=m|c;i=np.clip(((e-e0)/r).astype(int),0,W-1);j=np.clip(((n-n0)/r).astype(int),0,H-1)
 return m[j,i]
def coast_side(segs,E,N):
 # Signed distance to the OSM coastline: >0 on the land side (left of the way).
 best=np.full(E.shape,1e9);sign=np.ones(E.shape)
 for (ax,ay),(bx,by) in segs:
  dx,dy=bx-ax,by-ay;L2=dx*dx+dy*dy or 1e-9
  t=np.clip(((E-ax)*dx+(N-ay)*dy)/L2,0,1);px,py=ax+t*dx,ay+t*dy;d=np.hypot(E-px,N-py)
  cr=dx*(N-ay)-dy*(E-ax);m=d<best;best=np.where(m,d,best);sign=np.where(m,np.where(cr>0,1,-1),sign)
 return best*sign
def glo30(path):
 # Copernicus DEM GLO-30 (1 arc-second; (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018
 # provided under COPERNICUS by the European Union and ESA): a GeoTIFF tile in lat/lon, sampled bilinearly.
 import rasterio
 with rasterio.open(path) as r:A=r.read(1).astype(np.float32);T=~r.transform
 def at(lat,lon):return bilinear(A,T.a*lon+T.b*lat+T.c-.5,T.d*lon+T.e*lat+T.f-.5)
 return at
def main(bid,dem_root,out,osm_path=None):
 B=BREAKS[bid];lat0,lon0=B['lat'],B['lon'];mlat=111320.;mlon=111320.*math.cos(math.radians(lat0))
 def geo(e,n):return lat0+n/mlat,lon0+e/mlon
 if B.get('dem')=='glo30':
  dem=glo30(glob.glob(f'{dem_root}/{bid}/*.tif')[0])
  def height(e,n):return dem(*geo(e,n))
 else:
  H,x0,y0,z=mosaic(f'{dem_root}/{bid}',13);H11,x011,y011,z11=mosaic(f'{dem_root}/{bid}',11)
  def height(e,n):
   lat,lon=geo(e,n);px,py=to_px(lat,lon,z,x0,y0);h=bilinear(H,px,py)
   qx,qy=to_px(lat,lon,z11,x011,y011);far=bilinear(H11,qx,qy)
   inside=(px>2)&(px<H.shape[1]-3)&(py>2)&(py<H.shape[0]-3)
   return np.where(inside,h,far)
 # The peak must be in the open ocean (some tiles hold the sea as flat 0 m, with
 # no bathymetry): snap a coordinate on the rocks or in a river to the nearest
 # sea cell at least two cells off the land, then re-centre there.
 E,N=np.meshgrid(np.arange(-4000,4001,20.),np.arange(-4000,4001,20.));h=height(E,N);ocean=sea_of(h)
 # (keep_peak: the elevation data reads the reef flats off a point as land; the mapped coastline decides.)
 if not ocean[200,200] and not B.get('keep_peak'):
  k=np.argmin(np.where(erode(ocean,2),np.hypot(E,N),1e9));de,dn=E.flat[k],N.flat[k]
  lat0,lon0=geo(de,dn);print(f'{bid}: peak moved {math.hypot(de,dn):.0f} m to sea at {lat0:.5f},{lon0:.5f}')
  E,N=np.meshgrid(np.arange(-4000,4001,20.),np.arange(-4000,4001,20.));h=height(E,N);ocean=sea_of(h)
 # Coastline near the break: land cells within 4 km.
 sea=ocean;land=~sea;river=np.zeros(1,bool)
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
 if segs:
  # The local direction of the mapped coast (within 600 m of the break): over 1.5 km of grid
  # cells a curving coast's headlands, bays and islets skew it (Macaronis came out ~60 deg off).
  Q=np.array([p for (a_,b_) in segs for p in (a_,b_) if math.hypot(p[0]-p0[0],p[1]-p0[1])<600])
  if len(Q)>=4:P=Q
 P=P-P.mean(0);_,_,vt=np.linalg.svd(P,full_matrices=False);c=vt[0]
 s=p0/np.linalg.norm(p0);s=s-c*np.dot(s,c);s/=np.linalg.norm(s)  # shoreward, perpendicular to the coast
 if 'shoreward' in B:
  # An offshore reef doesn't run along the nearest island's coast: the wave travels the way the
  # swell does. Shoreward is given (compass bearing) and down the line follows from it.
  sb=math.radians(B['shoreward']);s=np.array([math.sin(sb),math.cos(sb)]);c=np.array([s[1],-s[0]])
 # Down the line: right of shoreward for a right-hander (hand -1), left for a left.
 right=np.array([s[1],-s[0]]);D=right if B['hand']==-1 else -right
 if np.dot(c,D)<0:c=-c
 print(f'{bid}: break h {float(height(np.array(0.),np.array(0.))):.1f} m, coast {d[k]:.0f} m away, down-the-line bearing {math.degrees(math.atan2(c[0],c[1]))%360:.0f} deg, shoreward {math.degrees(math.atan2(s[0],s[1]))%360:.0f} deg')
 # Break-frame placement: the coast point p0 lands on the game shore at x_peak,
 # the coast direction along the game's shoreline slope b.
 th=math.atan(B['b']);xp=B['x_peak'];wc=float(np.dot(p0,s))
 # inland 'real': the coast at its true distance from the wave (a point close to the peak).
 zp=wc if B.get('inland')=='real' else B['a']+B['b']*xp+B.get('inland',0)
 # Keep a built location where it is (its houses, planting and shore were laid out on it): reuse the
 # existing build's frame, so a rebuild changes only the grid; REFIT=1 fits the coast afresh.
 OLD=json.load(open(f'{out}/meta.json')) if os.path.exists(f'{out}/meta.json') and not os.environ.get('REFIT') else None
 if OLD:
  F=OLD.get('frame')
  if F:
   lat0,lon0=F['lat0'],F['lon0'];c=np.array(F['c']);s=np.array(F['s']);wc=F['wc'];th=F['th'];xp=F['xp'];zp=F['zp']
   segs=osm_coast(osm_path,lat0,lon0) if osm_path else [] # (the mapped coast about the kept peak)
   print(f'{bid}: kept the existing frame (REFIT=1 to fit afresh)')
 X0,X1,Z0,Z1,step=EXTENT[bid]
 # The real coast runs across the grid along the game's shoreline (slope b): far up the line it lies
 # well seaward of a fixed z0, and the grid's edge cut through the land there (Sunset: the hills toward
 # Waimea stood in the sky as a cut cross-section). Reach 600 m out past the coast at the grid's end.
 # (In whole steps from the existing grid's edge, so its rows carry over exactly.)
 target=zp+B['b']*(X0-xp)-600;Z0=OLD['z0'] if OLD and OLD.get('step')==step else Z0
 open_sea=False # (an existing grid whose seaward edge is already open sea needs no more)
 if OLD and os.path.exists(f'{out}/height.png'):
  _e=np.array(Image.open(f'{out}/height.png').convert('RGB'))[0].astype(np.float64);_e=(_e[:,0]*256+_e[:,1])/65535*(OLD['max']-OLD['min'])+OLD['min'];open_sea=not (_e>1).any()
 if not os.environ.get('NOEXTEND') and not open_sea and target<Z0:Z0=Z0-step*math.ceil((Z0-target)/step)
 xs=np.arange(X0,X1+1,step,dtype=np.float64);zs=np.arange(Z0,Z1+1,step,dtype=np.float64)
 Xg,Zg=np.meshgrid(xs,zs)
 # Invert: x-xp = u cos - (w-wc) sin ; z-zp = u sin + (w-wc) cos
 dx,dz=Xg-xp,Zg-zp;u=dx*math.cos(th)+dz*math.sin(th);w=-dx*math.sin(th)+dz*math.cos(th)+wc
 e=u*c[0]+w*s[0];n=u*c[1]+w*s[1]
 Hl=height(e,n).astype(np.float32)
 Hl=np.maximum(Hl,-80) # void cells in some tiles read as -1400 m
 sea=sea_of(Hl);pools_mask=None
 if segs:
  sdg=coast_side(segs,e,n)
  # The mapped coastline only exists inside the OpenStreetMap download (+-0.035 deg lat,
  # +-0.0385 deg lon around the break): beyond it the nearest mapped segment's side means
  # nothing (it sank Viti Levu at Cloudbreak and drew a flat slab at HT's). Use it inside, a
  # little in from the edge; the elevation data's own coast outside.
  mlat0=111320.;mlon0=111320.*math.cos(math.radians(B['lat']))
  ce0,cn0=(B['lon']-lon0)*mlon0,(B['lat']-lat0)*mlat0
  inside=(np.abs(e-ce0)<.0385*mlon0-400)&(np.abs(n-cn0)<.035*mlat0-400)
  sea=np.where(inside,sdg<=0,sea)
  sdg=np.where(inside,sdg,np.where(sea,-1e6,1e6));Hdem=Hl
  # Land rises from the mapped waterline; the sea side drops away.
  # A real beach profile from the mapped waterline: ~1:16 to the berm, never a bluff.
  lo=np.minimum(.4+sdg*.04,2.5)
  if B.get('relief'):
   # A rocky coast (Point Danger's cliffs, Waimea's lava point) keeps its height to the water; the
   # gentle beach profile only on the mapped beaches.
   bm=beach_mask(osm_path,lat0,lon0,e,n);Hl=np.where(sea,Hl,np.where(bm,np.clip(Hl,lo,.4+sdg*.065+np.maximum(sdg-60,0)*.2),np.maximum(Hl,lo)))
  else:Hl=np.where(sea,Hl,np.clip(Hl,lo,.4+sdg*.065+np.maximum(sdg-60,0)*.2))
  Hl=np.where(sea&(Hl>-.5),-.5-np.minimum(-sdg,40)*.06,Hl)
  # The mapped coast sits on a low coastal plain: no DEM cliffs within ~600 m of it.
  if not B.get('relief'):Hl=np.where(~sea&(sdg<700),np.minimum(Hl,3+np.maximum(sdg-50,0)*.06+np.maximum(sdg-600,0)*1.5),Hl)
  Hl=np.where(~inside&~sea,np.maximum(Hdem,.6),Hl) # beyond the map: the elevation data's own land
  if B.get('relief'):
   # (Kept relief keeps the elevation data's single-cell spikes too, a building or a tree in the radar:
   # a 20 m pyramid stood on Waimea Point. Low ground takes its 3x3 median where it stands above it.)
   from numpy.lib.stride_tricks import sliding_window_view
   win=sliding_window_view(np.pad(Hl,1,mode='edge'),(3,3)).reshape(Hl.shape+(9,));ring=np.delete(win,4,axis=-1)
   # (Only a cell above all eight of its neighbours: a cliff's edge has its plateau beside it and stays.)
   med=np.median(ring,axis=-1);Hl=np.where((Hl-ring.max(-1)>4)&(med<40),med,Hl)
  if B.get('water'):
   # The mapped estuary (the Tweed behind its mouth's closing line) is water, not the low land the
   # coastline makes it: low-lying mapped water is carved 2.2 m below the sea, its banks smoothed below.
   wm=water_mask(osm_path,lat0,lon0,e,n)&((Hdem<3)|(np.hypot(e,n)<B.get('pools',0)));river=wm&~sea;sea=sea|wm;Hl=np.where(wm,np.minimum(Hl,-2.2),Hl)
   if B.get('pools'):pools_mask=wm&(Hdem>=3) # (re-laid after the waterline blur, which lifts them back into the land)
   print(f'{bid}: carved mapped water ({int(wm.sum())} cells)')
 d=np.zeros_like(Hl);m=~sea
 for i in range(30):m2=m|np.roll(m,1,0)|np.roll(m,-1,0)|np.roll(m,1,1)|np.roll(m,-1,1);d+=~m2;m=m2
 Hl=np.where(sea,np.minimum(Hl,-.5-d*.4),np.maximum(Hl,.6))  # ~12 m deep a few hundred metres out
 deep_floor=None
 if B.get('deep'):
  # A steeper sea floor round a place (deep: lat, lon, radius m, slope m a cell), fading out over its radius.
  D=B['deep'];de,dn=(D['lon']-lon0)*mlon,(D['lat']-lat0)*mlat;du,dw=de*c[0]+dn*c[1],de*s[0]+dn*s[1]
  dx,dz=xp+du*math.cos(th)-(dw-wc)*math.sin(th),zp+du*math.sin(th)+(dw-wc)*math.cos(th)
  wt=np.clip(1-np.hypot(Xg-dx,Zg-dz)/D['radius'],0,1);wt=wt*wt*(3-2*wt)
  deep_floor=np.where(sea&(wt>0),-.5-d*(.4+(D['slope']-.4)*wt),np.inf)
  Hl=np.where(sea,np.minimum(Hl,deep_floor),Hl)
 # Soften the stair-stepped coast (DEM cells and the land/sea clamp) into a
 # smooth beach slope where it crosses sea level.
 def blur(A,k=2):
  for _ in range(k):A=(A+np.roll(A,1,0)+np.roll(A,-1,0)+np.roll(A,1,1)+np.roll(A,-1,1))/5
  return A
 Hs=blur(Hl,18);band=np.clip(1-(np.abs(Hl)-4)/8,0,1);Hl=Hl*(1-band)+Hs*band
 if deep_floor is not None:Hl=np.minimum(Hl,deep_floor) # (the blur lifted the deep water by the rocks)
 # (The pools are flooded quarries 15-20 m deep: dark water, steep sides, no sandy rim.)
 if pools_mask is not None:Hl=np.where(pools_mask,np.minimum(Hl,-15.),Hl)
 for sh in B.get('shelves',[]):
  # (Rasterised at the grid's cells: inside the ring the ground is raised to the shelf's height, never lowered; with
  # `soft`, a dune, rising to it over that many metres in from the ring's edge.)
  from matplotlib.path import Path as _P
  ring=[((q[1]-lon0)*mlon,(q[0]-lat0)*mlat) for q in sh['ring']];inside=_P(ring).contains_points(np.stack([e.ravel(),n.ravel()],1)).reshape(e.shape)
  rise=np.where(inside,sh['height'],-1e9)
  if sh.get('soft'):
   R=np.array(ring);pts=np.stack([e[inside],n[inside]],1);dmin=np.full(len(pts),np.inf)
   for a,b in zip(R,np.roll(R,-1,0)):
    ab=b-a;t=np.clip(((pts-a)@ab)/(ab@ab),0,1);dmin=np.minimum(dmin,np.hypot(*(pts-(a+t[:,None]*ab)).T))
   k=np.clip(dmin/sh['soft'],0,1);rise[inside]=sh['height']*k*k*(3-2*k)
  Hl=np.maximum(Hl,rise)
 # The ride is the game's own reef and beach: real land that juts seaward of the
 # game's shoreline along the ride (and 600 m either side, fading) sinks under the sea.
 L=B['L'];w=np.clip(1-np.maximum(0,np.maximum(-150-Xg,Xg-(L+150)))/600,0,1);sw=(B['a']+B['b']*Xg)-Zg+B.get('margin',25)
 # Smooth weight across the cut (a hard sw>0 test left a 12 m stair-step coast).
 # (Only the water around the ride: land far out behind the lineup, Viti Levu off Cloudbreak, stays.)
 ws=w*np.clip(sw/12,0,1)*np.clip((Zg+1500)/700,0,1)*(1 if B.get('sink',True) else 0)
 Hl=Hl*(1-ws)+np.minimum(Hl,-1.5-np.maximum(sw,0)*.05)*ws
 # Land running off the grid's seaward edge (Waimea's coast north of the point) dips into the sea over
 # the last 300 m: a cut there showed as a slab of land floating over the horizon.
 if not os.environ.get('NOTAPER'):edge=np.clip((Zg-Z0)/300,0,1);Hl=np.where(Hl>-3,Hl*edge-(1-edge)*6,Hl)
 # Final smoothing at the waterline, after the cut.
 # Only ever lowers: rounds off stair-stepped land, never lifts reef above the sea.
 Hs=blur(Hl,10);band=np.clip(1-(np.abs(Hl)-3)/6,0,1);Hl=np.minimum(Hl,Hl*(1-band)+Hs*band)
 if B.get('reef') and os.path.exists(f'{out}/reef.json') and not os.environ.get('NOREEF'):
  # The reef, its lagoon and the pass (Sentinel-2, build_reef.py) on the sea's cells inside its rectangle: eased
  # in from the waterline over ~40 m, and into the open sea's over the rectangle's last 200 m.
  R=json.load(open(f'{out}/reef.json'));rim=np.array(Image.open(f'{out}/reef.png').convert('RGB')).astype(np.float64)
  rh=(rim[...,0]*256+rim[...,1])/65535*(R['max']-R['min'])+R['min']
  fx=(Xg-R['x0'])/R['step'];fz=(Zg-R['z0'])/R['step'];inr=(fx>=0)&(fx<=R['nx']-1)&(fz>=0)&(fz<=R['nz']-1)
  edge=np.clip(np.minimum.reduce([Xg-R['x0'],R['x1']-Xg,Zg-R['z0'],R['z1']-Zg])/200,0,1)*np.clip((d-.5)/2,0,1)
  # (At least a metre of water: the game never bares its reef, and the coast's ground draws above -0.6 m (real-coast.ts);
  # the reef's land cells, 1 m, that the mapped coastline puts in the sea, go under with it.)
  bed=np.minimum(bilinear(rh,fx,fz),-1.)
  at=sea&inr&~river # (not up the mapped rivers: their beds stay carved)
  Hl=np.where(at,Hl*(1-edge)+bed*edge,Hl);print(f'{bid}: reef bathymetry on {int(at.sum())} cells')
 # A rebuild keeps the existing terrain as it was (its layout was fitted and approved on it; the script
 # has changed since several were built): only the new area beyond its edge comes from this build,
 # blended in over 200 m inside the old edge.
  # (FRESH=1 builds the whole terrain anew, keeping only the frame.)
 if OLD and not os.environ.get('FRESH') and OLD.get('frame') and OLD.get('step')==step and OLD.get('x0')==X0 and OLD.get('nx')==len(xs) and os.path.exists(f'{out}/height.png'):
  oim=np.array(Image.open(f'{out}/height.png').convert('RGB')).astype(np.float64)
  ov=(oim[...,0]*256+oim[...,1])/65535*(OLD['max']-OLD['min'])+OLD['min']
  k=int(round((OLD['z0']-Z0)/step))
  if k>=0 and k+ov.shape[0]==Hl.shape[0]:
   wgt=np.clip(np.arange(ov.shape[0])/(200/step),0,1)[:,None];Hl[k:]=Hl[k:]*(1-wgt)+ov*wgt
   print(f'{bid}: kept the existing terrain; {k} new rows seaward')
 lo,hi=float(Hl.min()),float(Hl.max());q=np.round((Hl-lo)/(hi-lo)*65535).astype(np.uint16)
 os.makedirs(out,exist_ok=True)
 # 8-bit RGB (R high byte, G low byte): browsers decode 16-bit PNGs to 8 bits.
 Image.fromarray(np.stack([q>>8,q&255,np.zeros_like(q)],-1).astype(np.uint8)).save(f'{out}/height.png')
 json.dump({'id':bid,'x0':X0,'x1':X1,'z0':Z0,'z1':Z1,'step':step,'nx':len(xs),'nz':len(zs),'min':lo,'max':hi,
  'source':'Copernicus DEM GLO-30 (ESA; DLR, Airbus)' if B.get('dem')=='glo30' else 'AWS Terrain Tiles (Mapzen terrarium), open data','peak':[lat0,lon0],'frame':{'lat0':lat0,'lon0':lon0,'c':[float(c[0]),float(c[1])],'s':[float(s[0]),float(s[1])],'wc':wc,'th':th,'xp':xp,'zp':zp},'shore':[B['a'],B['b']],'xPeak':B['x_peak'],'downLineBearing':math.degrees(math.atan2(c[0],c[1]))%360},open(f'{out}/meta.json','w'),indent=1)
 prev=np.clip((Hl-0)/max(1,hi),0,1);img=np.stack([prev*255,np.where(Hl>0,80+prev*175,30),np.where(Hl>0,0,120)],-1).astype(np.uint8)
 Image.fromarray(img[::-1]).resize((600,int(600*len(zs)/len(xs)))).save(os.environ.get('PREVIEW',f'/tmp/{bid}-terrain-preview.png'))
 print(f'  grid {len(xs)}x{len(zs)} heights {lo:.0f}..{hi:.0f} m')

if __name__=='__main__':main(*sys.argv[1:5])
