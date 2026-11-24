"""Project OpenStreetMap features (Overpass JSON, (c) OpenStreetMap contributors,
ODbL) into a break's frame, using the same placement as build_coast.py
(meta.json 'frame'). Writes public/assets/terrain/<id>/osm.json:
 buildings: [[x,z,...], height, kind]   footprint polygon (break-frame metres)
 roads:     [[x,z,...], width, kind]
 rail:      [[x,z,...]]
 areas:     [[x,z,...], kind]           sand / beach / scrub / wood / grass / residential / park / water / wetland
 trees:     [x,z, ...]
 cliffs:    [[x,z,...]]
Usage: python tools/terrain/build_osm.py <id> <overpass.json> <terrain_dir> [overture.json]"""
import sys,json,math

# Unsealed roads (OSM surface): painted as the land's gravel (coast-features.ts), not built as tarmac. Yuraygir
# National Park's are all dirt (the user, Oct 23).
UNSEALED={'compacted','unpaved','dirt','gravel','fine_gravel','ground','sand','earth'}
ROAD_W={'motorway':24,'trunk':16,'primary':12,'secondary':10,'tertiary':8,'residential':6.5,'unclassified':6,'service':4,
 'motorway_link':8,'trunk_link':7,'primary_link':7,'living_street':5,'track':3,'path':1.6,'footway':1.6,'cycleway':2.2,'steps':1.6,'pedestrian':4}
AREA={('natural','sand'):'sand',('natural','beach'):'beach',('natural','scrub'):'scrub',('natural','wood'):'wood',('landuse','forest'):'wood',
 ('natural','grassland'):'grass',('landuse','grass'):'grass',('landuse','meadow'):'grass',('landuse','residential'):'residential',
 ('leisure','park'):'park',('natural','water'):'water',('natural','wetland'):'wetland',('landuse','farmland'):'farm',('landuse','retail'):'paved',
 ('landuse','commercial'):'paved',('natural','bare_rock'):'rock',('natural','rock'):'rock',('leisure','pitch'):'grass',('amenity','parking'):'paved',('landuse','industrial'):'paved'}

def stitch_rings(parts,tol=1e-7):
 # Member ways (lists of {lat, lon}) joined end to end into closed rings; an open remainder is dropped.
 key=lambda q:(q['lat'],q['lon']);same=lambda a,b:abs(a['lat']-b['lat'])<tol and abs(a['lon']-b['lon'])<tol
 parts=[list(g) for g in parts if len(g)>1];rings=[]
 while parts:
  ring=parts.pop()
  while not same(ring[0],ring[-1]):
   for i,g in enumerate(parts):
    if same(ring[-1],g[0]):ring+=g[1:];break
    if same(ring[-1],g[-1]):ring+=g[::-1][1:];break
   else:break
   parts.pop(i)
  if same(ring[0],ring[-1]) and len(ring)>=4:rings.append(ring)
 return rings

# Land cover OpenStreetMap doesn't map, traced from NSW Spatial Services imagery (reference): (kind, [(lat, lon), ...]).
# Angourie Point: the outcrop's open grassy dome (OSM leaves it blank, so it was planted as heath) and the flat
# rock shelf at its tip, where the sets break (the user's flat-day photo: a grassy dome with a few windswept trees);
# Angourie Point Beach the length of its sand (OSM maps a stub) (the user, Oct 2026: "there should be more sand as per
# google maps"); the neck between it and the Back Beach, the tombolo out to the point, low dune scrub in patches with
# sand tracks and blowouts between them (the user's aerial, Oct 23: "partial sectional vegetation patches through the
# joining section ... ours shows sand").
# The long rock shelf from Spooky Point past the Blue and Green Pools to Point Beach and the sand behind it below the
# Blue Pool (the user's aerial, Oct 23 2026: "the long rock shelf buffer that stretches between spooky point and
# Angourie point"; traced from the NSW imagery: OSM maps a narrow strip of it). The pools are OSM's (coast-profiles.ts
# pools).
# NSW imagery px (the 2048 px reference image over 1200 m about -29.4825, 153.3655, north up) to (lat, lon); a
# polygon of them; and a polyline as a strip `w` m wide.
NSW_M=1200/2048
def nsw_px(x,y):return (round(-29.4825-(y-1024)*NSW_M/111320,6),round(153.3655+(x-1024)*NSW_M/96916,6))
def nsw_poly(pts):return [nsw_px(x,y) for x,y in pts]
def nsw_strip(pts,w):
 h=w/2/NSW_M;left=[];right=[]
 for i,(x,y) in enumerate(pts):
  ax,ay=pts[max(0,i-1)];bx,by=pts[min(len(pts)-1,i+1)];dx,dy=bx-ax,by-ay;l=math.hypot(dx,dy) or 1
  left.append((x-dy/l*h,y+dx/l*h));right.append((x+dy/l*h,y-dx/l*h))
 return nsw_poly(left+right[::-1])
# The neck's dune scrub: its edge along the top of Point Beach (north, west to east) and of the Back Beach (south).
NECK_N=[(885,1050),(930,1058),(960,1070),(1000,1088),(1040,1100),(1080,1110),(1120,1118),(1160,1125),(1200,1130),(1222,1140)]
NECK_S=[(1215,1205),(1180,1192),(1140,1182),(1100,1176),(1060,1180),(1020,1182),(980,1180),(950,1180),(925,1190),(905,1198),(885,1192)]
NECK_SCRUB=nsw_poly(NECK_N+NECK_S)
ANGOURIE_SHELF=[(-29.478163, 153.364085), (-29.478689, 153.364297), (-29.479216, 153.364418), (-29.479637, 153.364629), (-29.480058, 153.36475), (-29.480479, 153.364811), (-29.480847, 153.364871), (-29.481374, 153.36475), (-29.481795, 153.36466), (-29.482005, 153.364569), (-29.482005, 153.364448), (-29.481742, 153.364539), (-29.481321, 153.364599), (-29.480847, 153.364599), (-29.480479, 153.364629), (-29.480058, 153.364599), (-29.479637, 153.364508), (-29.479426, 153.364146), (-29.479216, 153.364085), (-29.478794, 153.363964), (-29.478689, 153.363783), (-29.478373, 153.363662), (-29.478163, 153.363723)]
EXTRA_AREAS={'angourie':[('rock',ANGOURIE_SHELF),
 # The strip between the pools and the sand flat: grass with low bushes and pandanus round the Green Pool (the user,
 # Oct 25 2026: "the sand slopes slowly up to the grass beside the green pool"; their photos IMG_7984-7989), under the
 # sand where they meet; the sand flat down to the foot of the shelf's rock ledge.
 ('grass',[(-29.478926,153.363795),(-29.478926,153.364001),(-29.479268,153.364097),(-29.479426,153.364128),(-29.479742,153.364061),(-29.480058,153.364116),(-29.480321,153.364182),(-29.480584,153.364279),(-29.480795,153.364388),(-29.480837,153.364418),(-29.48091,153.364236),(-29.480858,153.364146),(-29.4804,153.363995),(-29.480084,153.363916),(-29.479847,153.363813),(-29.479452,153.363795)]),
 # The Green Pool's quarry walls: the same dark rock as the shelf, round its edge (IMG_7986-7988).
 ('rock',[(-29.480152, 153.36374), (-29.480139, 153.363818), (-29.480042, 153.363852), (-29.480062, 153.363916), (-29.480376, 153.363991), (-29.480763, 153.364125), (-29.480875, 153.364177), (-29.480949, 153.364158), (-29.480954, 153.364071), (-29.480955, 153.363992), (-29.480945, 153.363937), (-29.480567, 153.363791), (-29.480464, 153.363799), (-29.480345, 153.363742)]),
 ('sand',[(-29.479452, 153.364085), (-29.479489, 153.364357), (-29.479568, 153.364436), (-29.479742, 153.36446), (-29.4799, 153.364478), (-29.480058, 153.364502), (-29.480216, 153.364527), (-29.480374, 153.364545), (-29.480531, 153.364557), (-29.480689, 153.364563), (-29.480805, 153.364557), (-29.480816, 153.364418), (-29.480637, 153.364315), (-29.480426, 153.364218), (-29.480163, 153.364146), (-29.4799, 153.364085), (-29.479689, 153.364061)]),
 ('beach',[(-29.481995, 153.364654), (-29.482058, 153.36469), (-29.482242, 153.364841), (-29.4824, 153.365053), (-29.482532, 153.365355), (-29.482647, 153.365718), (-29.482742, 153.36608), (-29.482821, 153.366383), (-29.482874, 153.366564), (-29.482953, 153.366564), (-29.482926, 153.366262), (-29.4829, 153.365839), (-29.482858, 153.365476), (-29.482742, 153.365174), (-29.482611, 153.364962), (-29.482453, 153.364781), (-29.482268, 153.364629), (-29.482058, 153.364545), (-29.481995, 153.364521)]),
 # Point Beach's north end: big rounded boulders over the sand from the end of the shelf, on out into the water (the
 # user's photos from there, Oct 25 2026: IMG_7973-7975, 7994); the sand starts below them.
 ('rock',[(-29.481958, 153.364448), (-29.481742, 153.36446), (-29.481558, 153.364521), (-29.481558, 153.364781), (-29.481742, 153.365264), (-29.481874, 153.365294), (-29.481963, 153.365083), (-29.482058, 153.364932), (-29.482032, 153.364781), (-29.482005, 153.364654), (-29.482016, 153.364496)]),
 # The neck (tombolo) and the national park's picnic area behind it, traced on the NSW imagery in its pixels (nsw_px)
 # (the user's close aerial, Oct 23: low dune scrub over most of it, a sand blowout and tracks through the middle, a
 # strip of grass along the top of Point Beach): the scrub, then sand over it along both beaches, the tracks and the
 # blowout; the gravel car park and its loop (OSM maps the road and a parking node), the paths to it and to the
 # timber lookout (OSM: Angourie Walk and the lookout path).
 ('scrub',NECK_SCRUB),
 ('sand',nsw_poly([(x,y-25) for x,y in NECK_N]+NECK_N[::-1])),('sand',nsw_poly(NECK_S+[(x,y+22) for x,y in NECK_S[::-1]])),
 ('sand',nsw_strip([(917,1028),(949,1043),(948,1060),(942,1072),(929,1101),(908,1123),(907,1146),(909,1173),(955,1215)],4)),
 ('sand',nsw_strip([(1000,1086),(1015,1105),(1030,1125),(1045,1150),(1058,1182)],5)),
 ('sand',nsw_poly([(1012,1130),(1032,1124),(1050,1142),(1058,1178),(1022,1182),(1004,1160)])),
 ('sand',nsw_strip([(930,1160),(960,1158),(1010,1158),(1040,1162)],3)),
 ('sand',nsw_strip([(1060,1105),(1075,1125),(1094,1146),(1125,1158),(1150,1164),(1185,1172)],3)),
 ('sand',nsw_strip([(1140,1126),(1146,1145),(1150,1164)],2.5)),
 ('sand',nsw_strip([(907,1146),(894,1149),(874,1135),(851,1148),(818,1140),(773,1145),(770,1132),(775,1121),(748,1108),(726,1099)],2.5)),
 ('sand',nsw_strip([(796,1232),(773,1218),(762,1204),(752,1185),(745,1167),(716,1154)],2.5)),
 # The neck's deepest sand chutes, floor and walls, cut as gullies (coast-profiles.ts gullies; the user's IMG_8002).
 ('sand',nsw_strip([(1000,1086),(1015,1105),(1030,1125),(1045,1150),(1058,1182)],9)),
 ('sand',nsw_strip([(1156,1102),(1166,1125),(1178,1148),(1190,1170)],7)),('sand',nsw_strip([(1058,1100),(1075,1125),(1094,1146)],7)),
 # Angourie Walk, the dirt track from the main car park down to Point Beach (OSM way 181255052; sleeper steps,
 # coast-profiles.ts steps): painted, as OSM's trails are not.
 ('sand',nsw_strip([(715,818),(736,839),(746,865),(742,891),(745,910),(757,942),(772,957),(789,970),(805,974),(823,975),(837,988),(862,1006),(883,1006),(917,1028)],2)),
 ('paved',nsw_poly([(690,1072),(720,1068),(738,1080),(745,1105),(735,1120),(716,1121),(700,1110),(688,1095)])),
 ('paved',nsw_strip([(702,1087),(715,1089),(726,1099),(730,1115),(727,1130),(716,1154),(676,1236),(661,1241),(629,1225),(572,1197)],9)),
 # Point Beach's wet sand, from the traced beach on out under the water: the point's dark rock shore painted it as a
 # flat of rock at the water (the user, Oct 23: "Remove this foreground patch of rocks on the beach").
 ('sand',nsw_poly([(890,940),(915,975),(950,1005),(1000,1030),(1060,1052),(1120,1070),(1170,1085),(1181,1063),(1131,1048),(1071,1030),(1011,1008),(961,983),(926,953),(901,918)])),
 # The main car park at the end of Pacific Street above Point Beach (the user's Google map, Oct 23): a sealed loop
 # round a planted island, cars nose in along its east side, and its lane down to the toilets.
 # (Sealed: painted as road.)
 ('road',nsw_strip([(670,812),(672,786),(690,772),(712,768),(728,776),(733,790),(733,815),(726,826),(700,827),(678,826),(670,812)],9)),
 ('road',nsw_strip([(666,826),(660,854),(655,866),(645,870)],8)),
 # The open grassy dune face below the national park's lookout, down to the Back Beach (the user's aerial).
 ('grass',nsw_poly([(775,1222),(800,1203),(840,1198),(880,1194),(905,1200),(900,1230),(870,1250),(840,1262),(805,1262),(780,1245)])),
 ('grass',[(-29.483242, 153.366745), (-29.483163, 153.367229), (-29.483242, 153.367652), (-29.483426, 153.367924), (-29.483637, 153.367985), (-29.4839, 153.367955), (-29.484111, 153.367894), (-29.48419, 153.367652), (-29.484269, 153.36735), (-29.484216, 153.367048), (-29.484058, 153.366866), (-29.483847, 153.366776), (-29.483532, 153.366715)]),
 # Grass on down the dome's north side toward the neck, to the boulders (the user's photos from there, Oct 25 2026:
 # IMG_8003-8010; the NSW imagery).
 ('grass',[(-29.483226, 153.366594), (-29.483121, 153.366637), (-29.483063, 153.366794), (-29.483079, 153.366987), (-29.483111, 153.367169), (-29.483174, 153.367338), (-29.483163, 153.367229), (-29.483242, 153.366745)]),
 ('rock',[(-29.483426, 153.367924), (-29.483242, 153.368136), (-29.483295, 153.368348), (-29.483505, 153.368559), (-29.483742, 153.36862), (-29.484058, 153.368529), (-29.484321, 153.368378), (-29.484453, 153.368196), (-29.484426, 153.367894), (-29.484269, 153.367652), (-29.484111, 153.367894), (-29.483847, 153.367985), (-29.483611, 153.368015)])]}

# Mapped areas left out (way ids): Angourie's Blue and Green Pools and the shelf's rock pool, cut in the ground at run
# time (coast-profiles.ts pools); painted as water, their outlines tinted the quarries' sheer walls blue.
AREA_SKIP={390573743,390573744,390573752}

# Mapped roads that end sooner than OpenStreetMap runs them (way id: nodes kept): Angourie's Pacific Street runs on
# through the main car park's planted island; it ends at the car park's loop.
ROAD_END={392887359:6}

# Trees OpenStreetMap doesn't map, (lat, lon). (Angourie Point's she-oaks on the dome were here; they are placed
# with their species and heights in coast-profiles.ts now, from the imagery and the user's photos, Oct 25 2026.)
EXTRA_TREES={}

def main(bid,src,tdir,overture=None):
 meta=json.load(open(f'{tdir}/meta.json'));F=meta['frame']
 lat0,lon0=F['lat0'],F['lon0'];mlat=111320.;mlon=111320.*math.cos(math.radians(lat0))
 c,s,wc,th,xp,zp=F['c'],F['s'],F['wc'],F['th'],F['xp'],F['zp'];ct,st=math.cos(th),math.sin(th)
 def to_frame(lat,lon):
  e=(lon-lon0)*mlon;n=(lat-lat0)*mlat;u=e*c[0]+n*c[1];w=e*s[0]+n*s[1]
  return xp+u*ct-(w-wc)*st,zp+u*st+(w-wc)*ct
 X0,X1,Z0,Z1=-3500,5500,-400,4500
 def pts(geom):
  out=[];inside=False
  for g in geom:
   x,z=to_frame(g['lat'],g['lon']);out+= [round(x,1),round(z,1)]
   inside|=X0<=x<=X1 and Z0<=z<=Z1
  return out if inside else None
 res={'buildings':[],'roads':[],'rail':[],'areas':[],'trees':[],'cliffs':[],'source':'OpenStreetMap contributors (ODbL)'}
 for el in json.load(open(src))['elements']:
  t=el.get('tags',{})
  if el['type']=='node':
   if t.get('natural')=='tree':
    x,z=to_frame(el['lat'],el['lon'])
    if X0<=x<=X1 and Z0<=z<=Z1:res['trees']+=[round(x,1),round(z,1)]
   continue
  # (A multipolygon's outer ways are pieces of its rings: joined end to end first. Each closed on itself
  # cut a polygon across the land: the Tweed River painted over Letitia Spit.)
  geoms=[el['geometry']] if 'geometry' in el else stitch_rings([m['geometry'] for m in el.get('members',[]) if m.get('role')=='outer' and 'geometry' in m])
  for geom in geoms:
   if el.get('id') in ROAD_END:geom=geom[:ROAD_END[el['id']]]
   p=pts(geom)
   if not p:continue
   if t.get('historic')=='ruins':continue # (a heiau's stone platform, a ruin: not a standing building)
   if 'building' in t:
    try:h=float(str(t.get('height','')).split()[0])
    except (ValueError,IndexError):h=0
    if not h:
     lv=t.get('building:levels');h=float(lv)*3.2+1.2 if lv and lv.replace('.','').isdigit() else (5.5 if t['building'] in ('house','residential','detached','yes') else 7.5)
    res['buildings'].append([p,round(h,1),t['building']])
   elif t.get('railway')=='rail':res['rail'].append(p)
   elif 'highway' in t and t['highway'] in ROAD_W:res['roads'].append([p,ROAD_W[t['highway']],'dirt' if t.get('surface') in UNSEALED and ROAD_W[t['highway']]>=4 else t['highway']])
   elif t.get('natural')=='cliff':res['cliffs'].append(p)
   else:
    kind=next((v for (k,val),v in AREA.items() if t.get(k)==val),None)
    if kind and len(p)>=6 and el.get('id') not in AREA_SKIP:res['areas'].append([p,kind])
 for q in EXTRA_TREES.get(bid,[]):res['trees']+=[round(v,1) for v in to_frame(*q)]
 for kind,ring in EXTRA_AREAS.get(bid,[]):res['areas'].append([[round(v,1) for q in ring for v in to_frame(*q)],kind])
 if overture:add_overture(overture,res,to_frame,X0,X1,Z0,Z1)
 photo_towers(res,to_frame)
 json.dump(res,open(f'{tdir}/osm.json','w'),separators=(',',':'))
 print(bid,{k:len(v) for k,v in res.items() if isinstance(v,list)},'trees',len(res['trees'])//2)

# Where OpenStreetMap maps the towers but not their heights, or not at all (Coolangatta, Point Danger,
# Rainbow Bay): districts of apartment blocks, as (south, west, north, east).
TOWER_DISTRICTS=[(-28.1672,153.5440,-28.1628,153.5505),(-28.1700,153.5360,-28.1660,153.5445),(-28.1690,153.5280,-28.1660,153.5360)]
# Towers in photographs of Rainbow Bay and Point Danger that OSM has no storeys for: a point (latitude,
# longitude) inside the footprint, storeys counted in the photographs (with a camera solved from the
# lighthouse, the surf club and the towers OSM gives levels for) and checked against the satellite's
# roof lean and shadows; a fifth value is the tower's own area (m2) where the outline takes in more (it is
# drawn shrunk to it about its centre). Coolangatta's and Kirra's towers have their levels in OSM.
# (Rainbow Bay's gold tower and the cream one with the yellow crown are painted in coast-profiles.ts.)
PHOTO_TOWERS=[(-28.165247,153.548515,15,'Rainbow Commodore, 255 Boundary Street (listed 15 storeys)'),
 (-28.164606,153.548501,10,'the curved white tower west of the lighthouse: a slender tower (its mapped outline takes in the podium)',330),
 (-28.165559,153.545448,13,'the curved white tower on Greenmount Hill'),
 (-28.166369,153.548468,9,'the broad cream block on Boundary Street'),
 (-28.163919,153.549287,5,'above the Snapper Rocks car park'),
 (-28.164638,153.550156,7,'below the lighthouse')]
def photo_towers(res,to_frame):
 def inside(px,pz,p):
  c=False;n=len(p)//2;j=n-1
  for i in range(n):
   xi,zi,xj,zj=p[2*i],p[2*i+1],p[2*j],p[2*j+1]
   if (zi>pz)!=(zj>pz) and px<(xj-xi)*(pz-zi)/(zj-zi+1e-12)+xi:c=not c
   j=i
  return c
 for lat,lon,storeys,_,*own in PHOTO_TOWERS:
  x,z=to_frame(lat,lon)
  for b in res['buildings']:
   p=b[0]
   if abs(p[0]-x)<120 and abs(p[1]-z)<120 and inside(x,z,p):
    b[1]=round(storeys*3.1+1.5,1);b[2]='apartments'
    n=len(p)//2;a=abs(sum(p[2*i]*p[2*((i+1)%n)+1]-p[2*((i+1)%n)]*p[2*i+1] for i in range(n)))/2
    if own and a>own[0]:
     cx,cz=sum(p[0::2])/n,sum(p[1::2])/n;k=(own[0]/a)**.5
     b[0]=[round(cx+(p[i]-cx)*k,1) if i%2==0 else round(cz+(p[i]-cz)*k,1) for i in range(len(p))]
    break
def add_overture(path,res,to_frame,X0,X1,Z0,Z1):
 # Overture Maps buildings (OSM + Microsoft ML footprints, CDLA Permissive 2.0): the footprints OSM lacks.
 # Microsoft's height estimates are flat (800 m2 blocks at 5-7 m), so in the districts a compact
 # footprint of 250-1800 m2 is given storeys from a stable draw: low and mid-rise apartments (55% 2-3,
 # 35% 4-5, 10% 6-7), as in photographs of Point Danger, Rainbow Bay and Coolangatta, whose towers are
 # OSM's own (with levels) and PHOTO_TOWERS; elsewhere a house or shop (3-9 m).
 import hashlib
 osm=[b[0] for b in res['buildings']]
 def inside(px,pz,p):
  c=False;n=len(p)//2;j=n-1
  for i in range(n):
   xi,zi,xj,zj=p[2*i],p[2*i+1],p[2*j],p[2*j+1]
   if (zi>pz)!=(zj>pz) and px<(xj-xi)*(pz-zi)/(zj-zi+1e-12)+xi:c=not c
   j=i
  return c
 cents=[(sum(p[0::2])/(len(p)//2),sum(p[1::2])/(len(p)//2)) for p in osm]
 added=towers=0
 for b in json.load(open(path)):
  if b.get('src')!='Microsoft ML Buildings':continue
  g=b['geom'];ring=g['coordinates'][0] if g['type']=='Polygon' else g['coordinates'][0][0]
  pts=[];inb=False
  for lon,lat in ring:
   x,z=to_frame(lat,lon);pts+=[round(x,1),round(z,1)];inb|=X0<=x<=X1 and Z0<=z<=Z1
  if not inb or len(pts)<8:continue
  cx,cz=sum(pts[0::2])/(len(pts)//2),sum(pts[1::2])/(len(pts)//2)
  # (Already mapped: its centre in an OSM footprint, or one's centre in it.)
  if any(inside(cx,cz,p) for p in osm if abs(p[0]-cx)<80 and abs(p[1]-cz)<80) or any(inside(ox,oz,pts) for ox,oz in cents if abs(ox-cx)<60 and abs(oz-cz)<60):continue
  xs,zs=pts[0::2],pts[1::2];a=abs(sum(xs[i]*zs[i+1]-xs[i+1]*zs[i] for i in range(len(xs)-1)))/2
  w=max(xs)-min(xs);d=max(zs)-min(zs);aspect=max(w,d)/max(1,min(w,d))
  lat=sum(q[1] for q in ring)/len(ring);lon=sum(q[0] for q in ring)/len(ring)
  district=any(s<=lat<=n and w_<=lon<=e for s,w_,n,e in TOWER_DISTRICTS)
  r=int(hashlib.md5(b['id'].encode()).hexdigest()[:8],16)/2**32
  if district and 250<=a<=1800 and aspect<2.6:
   fl=2+int(r/.55*2) if r<.55 else 4+int((r-.55)/.35*2) if r<.9 else 6+int((r-.9)/.1*2)
   res['buildings'].append([pts,round(fl*3.1+1.5,1),'apartments']);towers+=1
  else:res['buildings'].append([pts,round(min(9,max(3,b.get('height') or 5.5)),1),'yes'])
  added+=1
 if added:res['source']+='; buildings also Overture Maps (Microsoft ML Building Footprints, CDLA Permissive 2.0)'
 print(f'  overture: {added} footprints added ({towers} towers in the districts)')

if __name__=='__main__':main(*sys.argv[1:5])
