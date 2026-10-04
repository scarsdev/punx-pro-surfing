"""Project OpenStreetMap features (Overpass JSON, (c) OpenStreetMap contributors,
ODbL) into a break's frame, using the same placement as build_coast.py
(meta.json 'frame'). Writes public/assets/terrain/<id>/osm.json:
 buildings: [[x,z,...], height, kind]   footprint polygon (break-frame metres)
 roads:     [[x,z,...], width, kind]
 rail:      [[x,z,...]]
 areas:     [[x,z,...], kind]           sand / beach / scrub / wood / grass / residential / park / water / wetland
 trees:     [x,z, ...]
 cliffs:    [[x,z,...]]
Usage: python tools/terrain/build_osm.py <id> <overpass.json> <terrain_dir>"""
import sys,json,math

ROAD_W={'motorway':24,'trunk':16,'primary':12,'secondary':10,'tertiary':8,'residential':6.5,'unclassified':6,'service':4,
 'motorway_link':8,'trunk_link':7,'primary_link':7,'living_street':5,'track':3,'path':1.6,'footway':1.6,'cycleway':2.2,'steps':1.6,'pedestrian':4}
AREA={('natural','sand'):'sand',('natural','beach'):'beach',('natural','scrub'):'scrub',('natural','wood'):'wood',('landuse','forest'):'wood',
 ('natural','grassland'):'grass',('landuse','grass'):'grass',('landuse','meadow'):'grass',('landuse','residential'):'residential',
 ('leisure','park'):'park',('natural','water'):'water',('natural','wetland'):'wetland',('landuse','farmland'):'farm',('landuse','retail'):'paved',
 ('landuse','commercial'):'paved',('natural','bare_rock'):'rock',('natural','rock'):'rock',('leisure','pitch'):'grass',('amenity','parking'):'paved',('landuse','industrial'):'paved'}

def main(bid,src,tdir):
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
  geoms=[el['geometry']] if 'geometry' in el else [m['geometry'] for m in el.get('members',[]) if m.get('role')=='outer' and 'geometry' in m]
  for geom in geoms:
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
   elif 'highway' in t and t['highway'] in ROAD_W:res['roads'].append([p,ROAD_W[t['highway']],t['highway']])
   elif t.get('natural')=='cliff':res['cliffs'].append(p)
   else:
    kind=next((v for (k,val),v in AREA.items() if t.get(k)==val),None)
    if kind and len(p)>=6:res['areas'].append([p,kind])
 json.dump(res,open(f'{tdir}/osm.json','w'),separators=(',',':'))
 print(bid,{k:len(v) for k,v in res.items() if isinstance(v,list)},'trees',len(res['trees'])//2)

if __name__=='__main__':main(*sys.argv[1:4])
