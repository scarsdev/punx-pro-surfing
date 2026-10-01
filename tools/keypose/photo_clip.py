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
   if t<=tb:k=ease((t-ta)/(tb-ta)) if tb>ta else 1;frames.append(a*(1-k)+b*k);break
  else:frames.append(keys[-1][1])
 write(out,frames,*op)
