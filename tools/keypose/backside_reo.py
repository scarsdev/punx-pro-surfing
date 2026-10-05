"""Backside re-entry ("reo"), authored from key poses matched to the player's
reo clips (Oct 2026) and docs/references/backside-1, 4 and 8. Timed to the
game's BacksideReo contract (surf-backside-reo.ts REO_CLIP): the hit 0-0.40 s
(stab up into the lip and the pivot round to straight down the face), then the
drop and landing 0.40-0.85 s.

  stab   compact crouch under the vertical board, front arm reaching up the
         board at the lip, back arm low behind
  rip    the shoulders lead the pivot: chest twisting round toward the tail,
         back arm thrown up high behind (backside-4), front arm reaching down
         the face where the nose is going
  round  board pointing down, weight over the front foot, chest over the toe
         rail, back arm still high for balance
  land   folded deep to absorb the drop, arms coming down and forward
  exit   rising out of it, ready to set the next bottom turn

The head is left level: the game's gaze overlay aims it at the lip, then the
landing, in world space.

  python backside_reo.py out.json          the reo (0.85 s)
  python backside_reo.py out.json slide    the tailslide push pose (held)
"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
RAIL=math.radians(30)  # toe rail through the hit
WATER_N=np.array([0,math.cos(RAIL),-math.sin(RAIL)])  # world up in the feet frame (toes down)
WATER_H=-.04
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
# time, pelvis, torso direction, chest facing, back hand, front hand, back-knee push (0 tucked - 1 driving the tail)
REO=[
 (0.00,[-.02,.58,.05],[ .12,.92,.25],[ .15, .00,1],[-.35,.40,.45],[ .45,.78,.42],0),
 (0.12,[ .00,.48,.06],[ .05,.86,.45],[-.35,-.10,1],[-.55,1.12,-.05],[ .55,.38,.62],.3),
 (0.28,[ .03,.46,.07],[ .18,.80,.45],[-.25,-.25,1],[-.60,1.02,-.12],[ .75,.30,.55],.5),
 (0.40,[ .06,.47,.07],[ .30,.78,.45],[ .05,-.30,1],[-.50,.95,-.08],[ .80,.35,.45],.4),
 (0.62,[ .02,.40,.06],[ .25,.75,.40],[ .20,-.35,1],[-.35,.45,.40],[ .70,.30,.50],0),
 (0.85,[-.02,.58,.05],[ .10,.92,.30],[ .15,-.10,1],[-.45,.55,.35],[ .60,.60,.40],0),
]
# The tailslide push: weight on the front foot, hips over the toe rail, the
# back leg driving the tail on round, front hand low toward the face.
SLIDE=[
 (0.00,[ .10,.44,.10],[ .35,.70,.55],[ .10,-.40,1],[-.45,.85,.20],[ .85,.22,.55],1),
 (0.10,[ .10,.44,.10],[ .35,.70,.55],[ .10,-.40,1],[-.45,.85,.20],[ .85,.22,.55],1),
]
KEYS=SLIDE if len(sys.argv)>2 and sys.argv[2]=='slide' else REO
def sample(t):
 for a,b in zip(KEYS,KEYS[1:]):
  if t<=b[0]:
   k=ease((t-a[0])/(b[0]-a[0]));return [np.array(x,float)*(1-k)+np.array(y,float)*k for x,y in zip(a[1:],b[1:])]
 return [np.array(x,float) for x in KEYS[-1][1:]]
def two_bone(root,target,l1,l2,pole,reach=.999):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*reach);dn=d/np.linalg.norm(d)
 a=(l1*l1+dist*dist-l2*l2)/(2*l1*dist);a=max(-1,min(1,a))
 p=pole-dn*np.dot(pole,dn);p=n(p)
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
surface=lambda h:np.array(h)+WATER_N*max(0,WATER_H-np.dot(h,WATER_N))
frames=[];hands=[]
T=int(round(KEYS[-1][0]*FPS))+1
for f in range(T):
 t=f/FPS;pel,tor,face,hb,hf,push=sample(t);push=float(push);up=n(tor);fc=n(face-up*np.dot(face,up))
 side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 hx=n(np.array([1,0,0])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52
 head=neck+up*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 # Front knee folds over the toes; the back knee drives in and, pushing the
 # tail, opens out behind.
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,np.array([.15,0,1]))
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,n(np.array([.7,0,1])*(1-push)+np.array([-.2,.1,1])*push))
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 lpole=n(-WATER_N*.5+np.array([.3,0,.6]))   # front elbow out over the toe rail
 rpole=n(np.array([-.6,.2,-.3])+side*-.3)   # back elbow up and behind
 hf,hb=surface(hf),surface(hb)
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.25,.25])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: player reo clips (Oct 2026), docs/references/backside-1,4,8 (backside re-entry)'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
