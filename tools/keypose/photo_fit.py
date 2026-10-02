"""Copy a pose straight off a reference photo.

Each joint is marked on the photo (pixel x,y); the 3D pose is rebuilt bone by
bone from the rig's bone lengths (scaled orthographic, Taylor 2000): a bone's
on-photo length gives how far it runs toward or away from the camera, and the
spec gives that direction's sign. The pose is then expressed in the feet frame
(front foot +x, deck normal y, toes +z) and written as a capture JSON for
tools/mocap/bake.ts, with the preview camera that reproduces the photo.

Spec (JSON): {"image":..., "mirror":bool, "scale":px_per_m,
 "deck_normal":[x,y,z] (camera frame: x right, y up, z toward camera),
 "joints":{"pelvis":[x,y],"neck":..,"head":..,"r_hip":..,"l_hip":..,
   "r_knee","l_knee","r_ankle","l_ankle","r_shoulder","l_shoulder",
   "r_elbow","l_elbow","r_wrist","l_wrist"},
 "depth":{"<child>":+1|-1|0 toward(+)/away(-) from camera relative to parent},
 "dz":{"<child>":metres} optional set depth for a bone,
 "front":"r"|"l" (the photo rider's front foot; mapped to the rig's left)}
Usage: python photo_fit.py spec.json out_pose.json"""
import sys,json,math
import numpy as np
L={'hip':.10,'thigh':.44,'shin':.43,'torso':.52,'head':.24,  # head = crown of the head (sets head tilt)
 'shoulder':.19,'upper':.29,'fore':.27}
PARENT={'r_hip':('pelvis','hip'),'l_hip':('pelvis','hip'),'r_knee':('r_hip','thigh'),'l_knee':('l_hip','thigh'),
 'r_ankle':('r_knee','shin'),'l_ankle':('l_knee','shin'),'neck':('pelvis','torso'),'head':('neck','head'),
 'r_shoulder':('neck','shoulder'),'l_shoulder':('neck','shoulder'),'r_elbow':('r_shoulder','upper'),'l_elbow':('l_shoulder','upper'),
 'r_wrist':('r_elbow','fore'),'l_wrist':('l_elbow','fore')}
ORDER=['r_hip','l_hip','r_knee','l_knee','r_ankle','l_ankle','neck','head','r_shoulder','l_shoulder','r_elbow','l_elbow','r_wrist','l_wrist']
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def fit(spec):
 s=spec['scale']
 if spec.get('auto_scale'):
  # Taylor (2000): the smallest scale at which no limb bone is longer on the
  # photo than it is in life, so every bone gets a real depth.
  M={k:np.array(v,float) for k,v in spec['joints'].items()}
  s=max(np.linalg.norm(M[k]-M[PARENT[k][0]])/L[PARENT[k][1]] for k in PARENT if PARENT[k][1] in ('thigh','shin','upper','fore','torso'))*1.01
  spec['scale']=s
 P={k:np.array([v[0],-v[1]],float)/s for k,v in spec['joints'].items()}  # metres, y up
 X={'pelvis':np.array([*P['pelvis'],0.])};report={}
 for k in ORDER:
  par,bone=PARENT[k];d=P[k]-P[par];l=L[bone];r=np.linalg.norm(d)
  dz=math.sqrt(max(0,l*l-r*r))*spec['depth'].get(k,1)
  # A set depth (metres toward the camera) overrides the length rule where the
  # photo's perspective makes it unreliable (only directions reach the rig).
  if k in spec.get('dz',{}):dz=spec['dz'][k]
  report[k]=round(r/l,2)  # >1: marked longer than the bone (scale too small or misplaced)
  X[k]=X[par]+np.array([d[0],d[1],dz])
 if spec.get('mirror'):
  X={(('l_' if k.startswith('r_') else 'r_')+k[2:] if k[:2] in ('r_','l_') else k):v*np.array([-1,1,1]) for k,v in X.items()}
 front=spec['front'];front=('l' if front=='r' else 'r') if spec.get('mirror') else front
 if front=='r':X={(('l_' if k.startswith('r_') else 'r_')+k[2:] if k[:2] in ('r_','l_') else k):v for k,v in X.items()}
 dn=np.array(spec['deck_normal'],float)*(np.array([-1,1,1]) if spec.get('mirror') else 1)
 # Feet frame: x front ankle - back ankle (in the deck plane), y deck normal, z = x cross y.
 # Both feet stand on the deck: the ankle line lies in it, so the deck normal is
 # the hint made perpendicular to that line.
 origin=(X['l_ankle']+X['r_ankle'])/2;x=n(X['l_ankle']-X['r_ankle']);y=n(dn-x*np.dot(dn,x));z=np.cross(x,y)
 R=np.array([x,y,z]);F={k:R@(v-origin) for k,v in X.items()}
 if F['l_knee'][2]+F['r_knee'][2]+F['neck'][2]<0:  # toes (+z) are the side the knees and chest lean to
  pass
 cam=R@np.array([0,0,1.])  # direction to the camera in the feet frame
 camup=R@np.array([0,1.,0])  # the photo's up, in the feet frame
 return F,cam,report,camup
def joints22(F):
 pel,lh,rh,lk,rk,la,ra,nk,hd,ls,rs,le,re,lw,rw=[F[k] for k in ['pelvis','l_hip','r_hip','l_knee','r_knee','l_ankle','r_ankle','neck','head','l_shoulder','r_shoulder','l_elbow','r_elbow','l_wrist','r_wrist']]
 sp=lambda a:pel+(nk-pel)*a
 # Feet: toes along +z on the deck, below the ankle.
 lf,rf=la+np.array([0,-.06,.13]),ra+np.array([0,-.06,.13])
 return [pel,lh,rh,sp(.23),lk,rk,sp(.48),la,ra,sp(.73),lf,rf,nk,nk+(ls-nk)*.3,nk+(rs-nk)*.3,hd,ls,rs,le,re,lw,rw]
def fit_stance(spec,width=.7):
 # Both feet stand on the board a stance apart: when the photo cannot show the
 # legs' depth, pick the knee/ankle depth signs that give a real stance width.
 import itertools
 legs=['l_knee','l_ankle','r_knee','r_ankle'];best=None
 for signs in itertools.product([1,-1],repeat=4):
  sp=json.loads(json.dumps(spec));sp['depth'].update(dict(zip(legs,signs)))
  F,cam=fit(sp)[:2];err=abs(np.linalg.norm(F['l_ankle']-F['r_ankle'])-width)
  # 'nose':+1/-1 keeps the board's nose toward/away from the camera, as the photo shows.
  if spec.get('nose') and np.sign(cam[0])!=spec['nose']:continue
  if best is None or err<best[0]:best=(err,sp)
 return best[1]
def anatomy(F):
 # Surfing priors (feet frame, toes +z, nose +x): the photo fixes 2D, these
 # pick depth: chest toward the toes, front shoulder toward the nose, knees
 # bending forward over the toes, elbows bending down/back not up-and-over.
 sp=F['neck']-F['pelvis'];sh=F['l_shoulder']-F['r_shoulder'];ch=n(np.cross(sh,sp))
 pen=max(0,.2-ch[2])*3+max(0,-n(sh)[0])*2
 for s in 'lr':
  h,k,a=F[s+'_hip'],F[s+'_knee'],F[s+'_ankle'];ax=n(a-h);off=k-h-ax*np.dot(k-h,ax)
  pen+=max(0,-off[2])*4
 # The body stands on the deck: nothing but the feet below it, the hips well above.
 pen+=sum(max(0,.05-F[k][1]) for k in F if not k.endswith('ankle'))*20+max(0,.35-F['pelvis'][1])*10
 # Balance: the hips stay roughly over the feet (a rider can't hang 0.7 m off the rail).
 pen+=max(0,abs(F['pelvis'][2])-.25)*10+max(0,.4-F['pelvis'][1])*10
 return pen
def fit_auto(spec,width=.7):
 import itertools
 keys=['neck','l_shoulder','r_shoulder','l_elbow','r_elbow','l_wrist','r_wrist','l_knee','l_ankle','r_knee','r_ankle']
 best=None
 def swapped(spec,parts):
  sp=json.loads(json.dumps(spec));J=sp['joints']
  for a in parts:J['l_'+a],J['r_'+a]=J['r_'+a],J['l_'+a]
  return sp
 bases=[spec,swapped(spec,['shoulder','elbow','wrist'])]
 for base,signs in itertools.product(bases,itertools.product([1,-1],repeat=len(keys))):
  sp=json.loads(json.dumps(base));sp['depth'].update(dict(zip(keys,signs)))
  F,cam=fit(sp)[:2];w=np.linalg.norm(F['l_ankle']-F['r_ankle'])
  if F['l_ankle'][1]!=F['l_ankle'][1]:continue
  # 'face': true when the photo shows his face (chest toward the camera), false for his back.
  if 'face' in spec:
   ch=n(np.cross(F['l_shoulder']-F['r_shoulder'],F['neck']-F['pelvis']))
   if (np.dot(ch,cam)>0)!=spec['face']:continue
  score=anatomy(F)*3+abs(w-width)
  if best is None or score<best[0]:best=(score,sp)
 print('anatomy score',round(best[0],3));return best[1]
if __name__=='__main__':
 spec=json.load(open(sys.argv[1]))
 if spec.get('auto'):spec=fit_auto(spec,spec.get('stance',.7))
 elif spec.get('stance'):spec=fit_stance(spec,spec['stance']);print('leg depths',{k:spec['depth'][k] for k in ['l_knee','l_ankle','r_knee','r_ankle']})
 F,cam,rep,camup=fit(spec)
 # Snap the ankles to the stance used by every clip (+-0.38 on the deck).
 J=joints22(F)
 json.dump({'joints':[[round(float(c),4) for c in j] for j in J],'camera_dir':[round(float(c),4) for c in cam],'camera_up':[round(float(c),4) for c in camup],'scale':spec['scale'],'marks':spec['joints'],'mirror':spec.get('mirror',False),'image':spec['image'],'bone_ratio':rep},open(sys.argv[2],'w'),indent=1)
 print('camera dir (feet frame):',np.round(cam,3));print('marked/bone length:',rep)
 print('ankles',np.round(F['l_ankle'],2),np.round(F['r_ankle'],2))
