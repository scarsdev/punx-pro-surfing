"""Frontside snap off the heel rail, read phase by phase from real J-Bay footage
(Jordy Smith, ~/Downloads "jbay turns and a small barrel at the end", 3.9-5.6 s)
and played at its real timing. Replaces the game's TopCarve (the frontside face
carve): same 2.0 s contract (loaded by 0.55, held to 1.08, exit from 1.45).

 real  clip  phase
 3.9   0.30  drive up the face: knees bent, lead arm reaching ahead to the lip
 4.3   0.55  pivot: board comes vertical, rider compact, back arm rising by the head
 4.55  0.80  snap: tall over the heel rail, back arm thrown high behind, front hand low
 4.85  1.08  release: legs extend as the board swings under, arms spread wide
 5.2   1.45  re-entry: knees bent, arms out wide both sides
 5.5   1.75  compress: deep crouch, chest over the front knee
Usage: python snap_jbay.py out.json"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
RAIL=math.radians(35)  # heel rail engaged (the preview's ?rail=-35)
WATER_N=np.array([0,math.cos(RAIL),math.sin(RAIL)])  # world up in the feet frame (heels down)
WATER_H=-.04
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
# time, pelvis, torso direction, chest facing, back hand, front hand, eyes (look target)
KEYS=[
 (0.00,[-.04,.80,.02],[ .05,1,.18],[ .1,0,1],[-.55,.95,.15],[.62,.98,.20],[3,.6,1]),
 # drive (3.9): bent at the hips over the front knee, lead hand reaching down to the lip, back hand low behind
 (0.30,[ .00,.56,.04],[ .35,.70,.62],[ .4,-.4,.9],[-.45,.45,-.05],[.95,.30,.40],[3,-.4,1.5]),
 # pivot (4.3): compact and low, chest open to the camera, both hands low by the board
 (0.55,[ .00,.48,.00],[ .15,.85,.50],[ .3,-.3,1],[-.40,.55,.25],[.50,.35,.35],[2,.0,1]),
 # snap (4.6): tall over the tail, leaning back, back arm thrown high, front hand down by the knee
 (0.80,[-.04,.66,-.06],[-.22,.95,-.08],[ .2,0,1],[-.45,1.55,-.10],[.30,.42,.25],[2,.2,0]),
 # release (4.8): legs split as the board swings under, back arm up and back, front arm hanging
 (1.08,[ .00,.60,-.04],[ .05,.97,-.05],[ .3,0,1],[-.75,1.25,-.15],[.40,.38,.25],[3,-.2,0]),
 # re-entry (5.2): knees bent, torso forward, arms out wide and low
 (1.45,[ .00,.54,.02],[ .25,.82,.50],[ .3,-.3,1],[-.70,.70,.20],[.80,.62,.25],[3,-.3,1]),
 # compress (5.5): deep crouch, chest over the front knee, hands low in front
 (1.75,[ .02,.46,.06],[ .35,.62,.70],[ .3,-.5,1],[-.20,.40,.35],[.65,.35,.40],[3,-.3,1]),
 (2.00,[-.03,.78,.04],[ .06,1,.2],[ .1,0,1],[-.55,1.00,.15],[.62,.95,.22],[3,.6,1]),
]
def sample(t):
 for a,b in zip(KEYS,KEYS[1:]):
  if t<=b[0]:
   k=ease((t-a[0])/(b[0]-a[0]));return [np.array(x,float)*(1-k)+np.array(y,float)*k for x,y in zip(a[1:],b[1:])]
 return [np.array(x,float) for x in KEYS[-1][1:]]
def two_bone(root,target,l1,l2,pole,reach=.985):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*reach);dn=d/np.linalg.norm(d)
 a=(l1*l1+dist*dist-l2*l2)/(2*l1*dist);a=max(-1,min(1,a))
 p=pole-dn*np.dot(pole,dn);p=n(p)
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
frames=[]
T=int(KEYS[-1][0]*FPS)+1
for f in range(T):
 t=f/FPS;pel,tor,face,hb,hf,look=sample(t);up=n(tor);fc=n(face-up*np.dot(face,up))
 side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,0]))<0:side=-side  # front (left) shoulder toward the nose
 hx=n(np.array([1,0,0])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52
 g=n(look-neck);th=max(-.6,min(.25,math.atan2(np.dot(g,up),np.dot(g,fc))))
 head=neck+(up*math.cos(th)-fc*math.sin(th))*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,np.array([.15,0,1]),.999)
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,np.array([.6,0,1]),.999)
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 surface=lambda h:np.array(h)+WATER_N*max(0,WATER_H+.05-np.dot(h,WATER_N))
 hf,hb=surface(hf),surface(hb)
 # Elbows hang down and out from each side, a fixed direction so they never flip.
 lel,lwr=two_bone(lsh,hf,UPPER,FORE,np.array([.1,-1,.3]))
 rel,rwr=two_bone(rsh,hb,UPPER,FORE,np.array([-.3,-1,.2]))
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':[[.5,.5]]*T,'source':'key poses read from J-Bay footage (Jordy Smith frontside snap), real timing'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
