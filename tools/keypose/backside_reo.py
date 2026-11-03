"""Backside re-entry ("reo"), authored from key poses matched to the player's
reo clips (Oct 2026) and docs/references/backside-1, 4 and 8. Timed to the
game's BacksideReo contract (surf-backside-reo.ts REO_CLIP): the hit 0-0.40 s
(stab up into the lip and the pivot round to straight down the face), then the
drop and landing 0.40-0.85 s.

  stab   compact crouch under the vertical board, front arm reaching up the
         board at the lip, back arm low behind
  rip    the shoulders lead the pivot, compressing hard: hips sinking and
         sliding over the front foot, chest folding toward the nose
  round  board pointing down, deep in the crouch with the weight over the
         front half of the board, chest over the front knee, head low, front
         hand reaching toward the nose, back leg driving the tail
  hang   (the held slide pose) hung in the lip the same way: compressed over
         the front half while the tail flares out the top and the back leg
         extends to control its release (user's reo photos, 6 Oct 2026: he
         stood too erect, tall and stiff)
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
 (0.00,[-.01,.54,.05],[ .20,.90,.28],[ .15, .00,1],[-.35,.40,.45],[ .45,.78,.42],0),
 (0.12,[ .05,.43,.06],[ .45,.72,.42],[-.30,-.15,1],[-.42,.78,-.02],[ .62,.30,.60],.45),
 (0.28,[ .20,.48,.07],[ .68,.50,.42],[-.15,-.30,1],[-.10,.58,-.12],[ .90,.12,.50],.8),
 (0.40,[ .23,.50,.08],[ .85,.05,.28],[ .10,-.50,1],[ .35,.28,.08],[ .60,.08,.42],1),
 (0.62,[ .08,.36,.06],[ .52,.64,.40],[ .20,-.35,1],[-.20,.42,.30],[ .75,.22,.50],.3),
 (0.85,[-.02,.56,.05],[ .12,.92,.30],[ .15,-.10,1],[-.45,.55,.35],[ .60,.60,.40],0),
]
# Hung in the lip through the fin release, until the hang lets go (user's
# reo photo, 6 Oct 2026): fully compressed. The front knee folded deep
# (~55 deg) and driven up into the chest (touching it), the head close
# beyond the knee, the back foot on the tail pad with the knee bent (~105 deg
# on the game's planted stance, surf-v4-contact.ts) feeling the tail through
# the hang, both hands down by the front foot.
SLIDE=[
 (0.00,[ .25,.46,.08],[ .85,-.10,.25],[ .10,-.55,1],[ .48,.14,.10],[ .58,.05,.42],1),
 (0.10,[ .25,.46,.08],[ .85,-.10,.25],[ .10,-.55,1],[ .48,.14,.10],[ .58,.05,.42],1),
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
# The front palm down toward the board (the player, 3 Nov 2026, of the Triangle lip hit's first half: "the front hand's
# palm is twisted so far around that it's beyond possible irl. The front hand should be always facing down toward the
# surfboard"). The rig's forearm keeps the palm square to the elbow's bend, so wherever the arm reached the palm turned
# with the elbow, up off the board or out: the front elbow turns about the line from the shoulder to the wrist until
# the palm lies over the board (the wrist where it was), then the wrist cocks back to lay it toward the deck, at most
# 50 deg back (30 forward). `w` 0-1 eases it in and out.
def palm_down(J,w):
 if w<=0:return J,{}
 sh,el,wr=J[16],J[18],J[20];deck=np.array([np.clip(wr[0],-.95,.95),0,np.clip(wr[2],-.25,.25)])-wr
 N=n(deck) if np.linalg.norm(deck)>.05 else np.array([0,-1.,0])
 A=n(wr-sh);Np=N-A*np.dot(N,A)
 if np.linalg.norm(Np)>.1:
  old=n((el-sh)-A*np.dot(el-sh,A));new=n(np.cross(A,Np));a=math.atan2(np.dot(np.cross(old,new),A),np.dot(old,new))*w
  el,wr=two_bone(sh,wr,UPPER,FORE,old*math.cos(a)+np.cross(A,old)*math.sin(a),.985)
 fore=n(wr-el);Nf=N-fore*np.dot(N,fore)
 N0=n(Nf) if np.linalg.norm(Nf)>.1 else n(np.cross(n((el-sh)-A*np.dot(el-sh,A)),fore))
 e=math.asin(max(-.5,min(.766,np.dot(N,fore))))
 R4=lambda v:[round(float(c),4) for c in v]
 return J[:18]+[el,J[19],wr,J[21]],{'l':{'w':round(float(w),3),'dir':R4(fore*math.cos(e)-N0*math.sin(e)),'normal':R4(N0*math.cos(e)+fore*math.sin(e))}}
# Through the hit, the stab and the pivot round (to 0.40 s), eased out through the drop (0.62 s), and the hang.
palm_w=lambda t:1. if KEYS is SLIDE else 1-ease(min(1,max(0,(t-.40)/.22)))
frames=[];hands=[];palms=[]
T=int(round(KEYS[-1][0]*FPS))+1
# Which way the shoulders lie. Pitched right down along the board the old
# fixed check flipped them mid-move (an arm whipped 58 deg in a frame), so
# each frame keeps the side of the one before; the held hang pose starts from
# the reo's own side at the end of the hit (0.40 s), so the two blend.
def side_of(keys_t,prev):
 _,tor,face,*_r=keys_t;up=n(tor);fc=n(face-up*np.dot(face,up));side=n(np.cross(up,fc))
 if prev is None:
  if np.dot(side,n([1,0,.6]))<0:side=-side
 elif np.dot(side,prev)<0:side=-side
 return side
prev_side=None
if KEYS is SLIDE:
 _keys=KEYS;KEYS=REO
 for f in range(int(round(.40*FPS))+1):prev_side=side_of(sample(f/FPS),prev_side)
 KEYS=_keys
for f in range(T):
 t=f/FPS;pel,tor,face,hb,hf,push=sample(t);push=float(push);up=n(tor);fc=n(face-up*np.dot(face,up))
 side=prev_side=side_of((pel,tor,face),prev_side)
 hx=n(np.array([1,0,0])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52
 # Pitched below level along the board, the head drops toward the deck: the
 # face almost touching it at the nose in the hang.
 head=neck+n(up*(1-.6*min(1,max(0,-up[1])/.3))+np.array([0,-1,0])*.6*min(1,max(0,-up[1])/.3))*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 # Front knee folds over the toes; the back knee drives in and, pushing the
 # tail, opens out behind.
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,n(np.array([.15,0,1])*(1-push)+np.array([.4,.8,.5])*push))
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,n(np.array([.7,0,1])*(1-push)+np.array([-.2,.1,1])*push))
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 lpole=n(-WATER_N*.5+np.array([.3,0,.6]))   # front elbow out over the toe rail
 rpole=n(np.array([-.6,.2,-.3])+side*-.3)   # back elbow up and behind
 hf,hb=surface(hf),surface(hb)
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 J,p=palm_down(J,palm_w(f/FPS));palms.append(p)
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.25,.25])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,**({'palms':palms} if any(palms) else {}),'source':'key poses: player reo clips (Oct 2026), docs/references/backside-1,4,8 (backside re-entry)'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
