"""Turn photo_fit.py poses into a clip capture.
 loop:  python photo_clip.py loop <pose.json> <seconds> <out.json> [openL openR]
   a held stance with a gentle breathing bob; first frame == last frame.
 move:  python photo_clip.py move <out.json> <seconds> t0:pose.json t1:pose.json ... [--open L,R]
   eases joint positions between timed key poses (the retargeter keeps bone lengths)."""
import sys,json,math
import numpy as np
FPS=30
def ease(t):return t*t*(3-2*t)
def load(p):return np.array(json.load(open(p))['joints'],float)
def write(out,frames,openL,openR):
 json.dump({'fps':FPS,'frames':len(frames),'joints':[[[round(float(c),4) for c in j] for j in f] for f in frames],
  'openHands':[[openL,openR]]*len(frames),'source':'photo_fit.py (copied joint by joint from the reference photo)'},open(out,'w'))
# Limbs (root, mid, end): blending raw positions lets a knee or elbow pass
# through the straight line and flip; instead each limb keeps its bone lengths
# and its bend direction turns smoothly from one pose to the next.
LIMBS=[(1,4,7),(2,5,8),(16,18,20),(17,19,21)]
def _n(v):l=np.linalg.norm(v);return v/l if l>1e-9 else v
def _pole(J,r,m,e):
 ax=_n(J[e]-J[r]);off=J[m]-J[r];return _n(off-ax*np.dot(off,ax))
# Each bone turns from one pose's direction to the next (slerp) at its own
# length, chained out from the pelvis, so no limb sweeps through the body.
PARENT=[-1,0,0,0,1,2,3,4,5,6,7,8,9,9,9,12,13,14,16,17,18,19]
def _slerp(u,v,k):
 u,v=_n(u),_n(v);c=max(-1,min(1,float(np.dot(u,v))))
 if c>.9995:return _n(u*(1-k)+v*k)
 th=np.arccos(c)
 if c<-.98:  # opposite: turn through a perpendicular, not through zero
  w=_n(np.cross(u,[0,1,0]) if abs(u[1])<.9 else np.cross(u,[1,0,0]));v2=_n(u*np.cos(np.pi/2)+w)
  return _slerp(u,v2,k*2) if k<.5 else _slerp(v2,v,k*2-1)
 return (np.sin((1-k)*th)*u+np.sin(k*th)*v)/np.sin(th)
def blend(a,b,k):
 F=np.zeros_like(a);F[0]=a[0]*(1-k)+b[0]*k
 for i in range(1,len(a)):
  p=PARENT[i];la,lb=np.linalg.norm(a[i]-a[p]),np.linalg.norm(b[i]-b[p])
  F[i]=F[p]+_slerp(a[i]-a[p],b[i]-b[p],k)*(la*(1-k)+lb*k)
 # The upper body turns as one piece: neck, collars, shoulders and head ride a
 # single rotation (quaternion slerp of the torso frame), so the shoulder line
 # sweeps smoothly instead of each shoulder taking its own short path.
 def frame(J):
  up=_n(J[12]-J[0]);x=J[16]-J[17];x=_n(x-up*np.dot(x,up));return np.array([x,up,np.cross(x,up)]).T
 from scipy.spatial.transform import Rotation,Slerp
 Ra,Rb=frame(a),frame(b);rots=Rotation.from_matrix([Ra,Rb]);Rk=Slerp([0,1],rots)([k]).as_matrix()[0]
 for i in (13,14,15,16,17):
  la=Ra.T@(a[i]-a[12]);lb=Rb.T@(b[i]-b[12]);F[i]=F[12]+Rk@(la*(1-k)+lb*k)
 for sh,el,wr in [(16,18,20),(17,19,21)]:
  F[el]=F[sh]+_slerp(a[el]-a[sh],b[el]-b[sh],k)*(np.linalg.norm(a[el]-a[sh])*(1-k)+np.linalg.norm(b[el]-b[sh])*k)
  F[wr]=F[el]+_slerp(a[wr]-a[el],b[wr]-b[el],k)*(np.linalg.norm(a[wr]-a[el])*(1-k)+np.linalg.norm(b[wr]-b[el])*k)
 # A dead-straight arm gives the retargeter no elbow direction and it flips:
 # keep at least 18 degrees of bend, folding the forearm toward the body's front.
 for sh,el,wr in [(16,18,20),(17,19,21)]:
  u,f=F[el]-F[sh],F[wr]-F[el];ang=np.arccos(np.clip(np.dot(_n(u),_n(f)),-1,1))
  if ang<np.radians(18):
   front=_n(np.cross(F[16]-F[17],F[12]-F[0]))  # chest normal
   ax=_n(np.cross(u,front)) if np.linalg.norm(np.cross(u,front))>1e-6 else _n(np.cross(u,[0,1,0]))
   d=np.radians(18)-ang;fl=np.linalg.norm(f);fn=_n(f)
   fr=fn*np.cos(d)+np.cross(ax,fn)*np.sin(d)+ax*np.dot(ax,fn)*(1-np.cos(d))
   F[wr]=F[el]+fr*fl
 return F
mode=sys.argv[1]
if mode=='loop':
 J=load(sys.argv[2]);T=float(sys.argv[3]);n=int(round(T*FPS))+1;frames=[]
 for f in range(n):
  ph=2*math.pi*f/(n-1);b=.012*math.sin(ph)
  F=J.copy();upper=[3,6,9,12,13,14,15,16,17,18,19,20,21]
  F[0]+=[0,b*.5,0];F[upper]+=[0,b,0]  # breathing: chest and arms rise a touch
  frames.append(F)
 write(sys.argv[4],frames,*(float(a) for a in (sys.argv[5:7] or [0,0])))
else:
 out,T=sys.argv[2],float(sys.argv[3]);keys=[];op=[0,0]
 for a in sys.argv[4:]:
  if a.startswith('--open'):continue
  if ',' in a and ':' not in a:op=[float(x) for x in a.split(',')];continue
  t,p=a.split(':',1);keys.append((float(t),load(p)))
 n=int(round(T*FPS))+1;frames=[]
 for f in range(n):
  t=f/FPS
  for (ta,a),(tb,b) in zip(keys,keys[1:]):
   if t<=tb:k=ease((t-ta)/(tb-ta)) if tb>ta else 1;frames.append(blend(a,b,k));break
  else:frames.append(keys[-1][1])
 # Elbows and knees: the bend direction is smoothed across frames (and kept
 # from reversing) then each limb is re-solved, so a near-straight limb
 # never snaps its elbow or knee to the other side.
 for r,m,e in LIMBS:
  P=[];prev=None
  for F in frames:
   p=_pole(F,r,m,e)
   if np.linalg.norm(p)<1e-6:p=prev if prev is not None else np.array([0,-1.,0])
   if prev is not None and np.dot(p,prev)<0:p=-p
   P.append(p);prev=p
  W=9;S=[_n(sum(P[max(0,i-W):i+W+1])) for i in range(len(P))]
  for F,p in zip(frames,S):
   l1,l2=np.linalg.norm(F[m]-F[r]),np.linalg.norm(F[e]-F[m]);d=F[e]-F[r];dist=min(np.linalg.norm(d),(l1+l2)*.985);dn=_n(d)
   ca=max(-1,min(1,(l1*l1+dist*dist-l2*l2)/(2*l1*dist)));q=_n(p-dn*np.dot(p,dn))
   F[m]=F[r]+dn*l1*ca+q*l1*np.sqrt(1-ca*ca);F[e]=F[r]+dn*dist
 write(out,frames,*op)
