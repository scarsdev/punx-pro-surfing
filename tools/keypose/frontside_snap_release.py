"""Frontside snap to tail release, authored from key poses matched to the
player's clip (Oct 2026, ~/Downloads/frontside tailslide gouge.mp4). Timed to the
game's FrontsideSnapRelease contract (surf-frontside-snap.ts SNAP_RELEASE_CLIP):
the snap 0-0.42 s (12 o'clock round to straight down the face on the heel rail),
then the fins biting and riding away 0.42-0.87 s. Authored in the feet frame
facing the toes; the game mirrors the rig so a frontside rider faces the wave.

  climb  compact crouch facing the wave, front arm reaching at the lip
  load   sinking as the heel rail goes in, back arm winding up
  drive  full power into the buried rail (laid ~55 deg over at the lip): folded
         deep with the weight and lean going onto the front foot midway through
         the turn, shoulders leading round, back arm thrown up and back (the clip),
         front hand low in front, down toward the water
  let go the tail breaks free, still folded right down
  control the fins grab: deepest, hips and chest over the front foot, back leg
         long (the clip's stills), still crouched riding out of the foam

  python frontside_snap_release.py out.json          the snap (0.87 s)
  python frontside_snap_release.py out.json slide    the released-tail pose (held)
"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
RAIL=math.radians(55)  # heel rail laid hard over through the snap
WATER_N=np.array([0,math.cos(RAIL),math.sin(RAIL)])  # world up in the feet frame (heels down)
WATER_H=-.04
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
# time, pelvis, torso direction, chest facing, back hand, front hand, back-knee push (0 tucked - 1 driving the tail)
SNAP=[
 # up the face already crouched (the clip)
 (0.00,[-.02,.50,.02],[ .15,.88,.20],[ .10, .00,1],[-.40,.40,.30],[ .50,.70,.40],0),
 # loading the rail: folding deep, chest coming down over the knees, back arm winding up behind
 (0.12,[ .03,.38,.00],[ .30,.76,.35],[ .00,-.15,1],[-.50,.85,-.10],[ .55,.35,.45],.2),
 # the drive, full power into the buried rail: folded right down, and midway
 # through the turn the weight and lean go onto the front foot (hips and chest
 # forward over it), shoulders leading round toward the tail, back arm thrown
 # up and back, front hand low in front (across to the heel side flipped the elbow)
 (0.26,[ .09,.32,.00],[ .42,.68,.40],[-.30,-.20,1],[-.60,1.05,-.30],[ .65,.12,.12],.6),
 # the tail lets go: folded right down, weight going onto the front foot
 (0.42,[ .08,.31,.02],[ .42,.68,.32],[ .05,-.40,1],[-.45,.85,-.10],[ .80,.15,.30],.5),
 # control (the clip's stills): deepest, hips and chest forward over the
 # front foot, back leg driven out long, arms low for balance
 (0.55,[ .14,.29,.04],[ .48,.64,.30],[ .10,-.45,1],[-.35,.55,.10],[ .85,.12,.35],.7),
 (0.70,[ .13,.30,.04],[ .45,.68,.28],[ .12,-.42,1],[-.38,.50,.20],[ .80,.18,.38],.6),
 # still crouched riding out of the foam, only starting to rise
 (0.87,[ .08,.36,.03],[ .35,.78,.25],[ .12,-.25,1],[-.40,.45,.30],[ .70,.30,.40],.3),
]
# The tail loose: folded right down, weight coming forward, back leg kicking
# it round, arms out for balance.
SLIDE=[
 (0.00,[ .10,.31,.00],[ .45,.66,.32],[ .05,-.40,1],[-.50,.95,-.15],[ .80,.18,.22],1),
 (0.10,[ .10,.31,.00],[ .45,.66,.32],[ .05,-.40,1],[-.50,.95,-.15],[ .80,.18,.22],1),
]
KEYS=SLIDE if len(sys.argv)>2 and sys.argv[2]=='slide' else SNAP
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
 # Knees bent forward over the toes, sitting back on the heel rail; pushing
 # the tail, the back knee opens out behind.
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
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: player clip (Oct 2026) frontside snap to tail release'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
