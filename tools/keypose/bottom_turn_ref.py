"""The frontside bottom turn (BottomTurn), STAB's own, posed to the user's reference (Oct 2026: "I want to refine our
bottom turn now... lets try get ours to be like this or even better", a clip of the bottom turn on their 5202 build,
which plays the Pro Surfer study's there): key poses read off it on our rig (the body on the board as the game shows
it, the root track left to bank the board), joints rounded to 5 cm, on the game's BottomTurn contract
(surf-v4-animation.ts: 2.6 s, loaded by 0.9, held deep to 1.8, exit from 2.05). Through the load he sinks with his
chest coming down over the front knee and the back hand trailing low toward the water; held deep through the drive,
low and leaning into the face, both arms low; then he rises out of it. Smooth (Catmull-Rom) between keys, not eased to
a stop at each one. The baked clip keeps the authored V4 BottomTurn's root track (the board's roll through the turn).

  python bottom_turn_ref.py out.json

Each key: joint positions in the feet frame (x toward the front foot, y off the deck, z toward the toes), the ankles
included. The body is set back 0.2 m against the ankles from where it was read: tools/mocap/bake.ts pins the pelvis to
the ankle midpoint of the rig's Trim pose, and the game then plants the feet about that much further toward the tail,
so this way the planted pose lands where the reference's does (checked in the fixed-board viewer)."""
import sys,json
import numpy as np
FPS=30
DUR=2.6
KEYS=[
 (0.00,{'pelvis':[-.25, .75,-.15],'thigh_l':[-.15, .75,-.20],'thigh_r':[-.35, .75,-.10],'calf_l':[ .05, .50, .05],'calf_r':[-.50, .40, .05],'foot_l':[ .20, .15,-.10],'foot_r':[-.60, .15,-.10],
   'spine_01':[-.25, .85,-.10],'spine_03':[-.15, 1.05, .00],'neck_01':[-.10, 1.25, .10],'Head':[-.05, 1.30, .10],
   'upperarm_l':[ .10, 1.20,-.05],'lowerarm_l':[ .15, .95,-.15],'hand_l':[ .25, .75,-.10],'upperarm_r':[-.25, 1.15, .25],'lowerarm_r':[-.45, 1.00, .25],'hand_r':[-.35, .80, .35]}),
 (0.30,{'pelvis':[-.25, .70,-.10],'thigh_l':[-.15, .75,-.15],'thigh_r':[-.35, .75,-.10],'calf_l':[ .10, .50, .10],'calf_r':[-.50, .35, .05],'foot_l':[ .20, .15,-.10],'foot_r':[-.60, .15,-.10],
   'spine_01':[-.25, .85,-.10],'spine_03':[-.15, 1.00, .05],'neck_01':[-.10, 1.20, .20],'Head':[-.05, 1.25, .20],
   'upperarm_l':[ .10, 1.10, .05],'lowerarm_l':[ .15, .95,-.10],'hand_l':[ .30, .75,-.05],'upperarm_r':[-.25, 1.10, .35],'lowerarm_r':[-.45, .90, .35],'hand_r':[-.30, .70, .45]}),
 (0.60,{'pelvis':[-.25, .70,-.10],'thigh_l':[-.15, .70,-.10],'thigh_r':[-.35, .70,-.05],'calf_l':[ .10, .45, .15],'calf_r':[-.50, .30, .10],'foot_l':[ .20, .15,-.10],'foot_r':[-.60, .15,-.10],
   'spine_01':[-.25, .80,-.05],'spine_03':[-.15, .95, .10],'neck_01':[-.10, 1.10, .25],'Head':[-.05, 1.20, .30],
   'upperarm_l':[ .10, 1.05, .15],'lowerarm_l':[ .20, .90,-.05],'hand_l':[ .35, .70, .00],'upperarm_r':[-.25, 1.00, .40],'lowerarm_r':[-.40, .85, .45],'hand_r':[-.30, .65, .55]}),
 (0.90,{'pelvis':[-.25, .65,-.05],'thigh_l':[-.15, .70,-.10],'thigh_r':[-.35, .65,-.05],'calf_l':[ .10, .40, .15],'calf_r':[-.50, .30, .10],'foot_l':[ .20, .15,-.10],'foot_r':[-.60, .15,-.10],
   'spine_01':[-.25, .75, .00],'spine_03':[-.15, .90, .15],'neck_01':[-.10, 1.05, .35],'Head':[-.05, 1.10, .35],
   'upperarm_l':[ .10, 1.00, .20],'lowerarm_l':[ .25, .85, .05],'hand_l':[ .40, .70, .10],'upperarm_r':[-.25, .95, .50],'lowerarm_r':[-.40, .75, .55],'hand_r':[-.25, .60, .65]}),
 (1.20,{'pelvis':[-.25, .60,-.05],'thigh_l':[-.15, .65,-.05],'thigh_r':[-.35, .60, .00],'calf_l':[ .10, .40, .20],'calf_r':[-.50, .25, .15],'foot_l':[ .20, .15,-.05],'foot_r':[-.60, .15,-.10],
   'spine_01':[-.25, .70, .00],'spine_03':[-.20, .85, .20],'neck_01':[-.15, 1.00, .35],'Head':[-.10, 1.05, .40],
   'upperarm_l':[ .10, .95, .25],'lowerarm_l':[ .20, .85, .10],'hand_l':[ .40, .70, .10],'upperarm_r':[-.35, .90, .50],'lowerarm_r':[-.50, .75, .60],'hand_r':[-.35, .60, .75]}),
 (1.50,{'pelvis':[-.25, .55,-.05],'thigh_l':[-.15, .60,-.05],'thigh_r':[-.35, .60,-.05],'calf_l':[ .15, .35, .20],'calf_r':[-.50, .20, .15],'foot_l':[ .20, .15,-.05],'foot_r':[-.60, .15,-.10],
   'spine_01':[-.25, .65, .00],'spine_03':[-.20, .80, .20],'neck_01':[-.20, .95, .35],'Head':[-.20, 1.05, .40],
   'upperarm_l':[ .05, .95, .30],'lowerarm_l':[ .15, .85, .10],'hand_l':[ .35, .70, .05],'upperarm_r':[-.40, .90, .45],'lowerarm_r':[-.60, .80, .55],'hand_r':[-.55, .75, .80]}),
 (1.80,{'pelvis':[-.25, .55,-.05],'thigh_l':[-.15, .55,-.05],'thigh_r':[-.35, .55,-.05],'calf_l':[ .15, .35, .20],'calf_r':[-.50, .20, .15],'foot_l':[ .20, .15,-.05],'foot_r':[-.60, .15,-.10],
   'spine_01':[-.25, .60, .00],'spine_03':[-.25, .75, .20],'neck_01':[-.25, .90, .35],'Head':[-.25, 1.00, .35],
   'upperarm_l':[ .00, .90, .30],'lowerarm_l':[ .10, .80, .10],'hand_l':[ .30, .70, .00],'upperarm_r':[-.45, .90, .40],'lowerarm_r':[-.70, .90, .45],'hand_r':[-.70, .90, .70]}),
 (2.05,{'pelvis':[-.25, .55,-.05],'thigh_l':[-.15, .55,-.05],'thigh_r':[-.35, .55,-.05],'calf_l':[ .15, .35, .20],'calf_r':[-.50, .20, .15],'foot_l':[ .20, .15,-.05],'foot_r':[-.60, .15,-.10],
   'spine_01':[-.25, .60, .00],'spine_03':[-.25, .75, .20],'neck_01':[-.25, .90, .35],'Head':[-.25, 1.00, .35],
   'upperarm_l':[ .00, .90, .30],'lowerarm_l':[ .10, .80, .10],'hand_l':[ .30, .70, .00],'upperarm_r':[-.45, .90, .40],'lowerarm_r':[-.70, .90, .45],'hand_r':[-.70, .90, .70]}),
 (2.30,{'pelvis':[-.25, .65,-.05],'thigh_l':[-.15, .65,-.05],'thigh_r':[-.35, .65, .00],'calf_l':[ .10, .40, .15],'calf_r':[-.50, .25, .15],'foot_l':[ .20, .15,-.05],'foot_r':[-.60, .15,-.10],
   'spine_01':[-.25, .75, .00],'spine_03':[-.20, .90, .20],'neck_01':[-.10, 1.00, .35],'Head':[-.10, 1.05, .40],
   'upperarm_l':[ .10, .95, .25],'lowerarm_l':[ .25, .85, .05],'hand_l':[ .40, .70, .10],'upperarm_r':[-.30, .90, .50],'lowerarm_r':[-.45, .70, .60],'hand_r':[-.30, .60, .75]}),
]
# Loops back to its first pose (the clip's end matches its start, as the authored one does).
KEYS.append((DUR,KEYS[0][1]))
def n(v):return v/np.linalg.norm(v)
def joints(D):
 D={k:np.array(v,float) for k,v in D.items()}
 # (The ankles as read, so the shins keep the rig's length; the game plants the feet at their spots.)
 lank,rank=D['foot_l'],D['foot_r']
 neck=D['neck_01'];head=neck+n(D['Head']-neck)*.10
 lcol,rcol=neck+(D['upperarm_l']-neck)*.3,neck+(D['upperarm_r']-neck)*.3
 return np.array([D['pelvis'],D['thigh_l'],D['thigh_r'],D['spine_01'],D['calf_l'],D['calf_r'],(D['spine_01']+D['spine_03'])/2,lank,rank,D['spine_03'],
  lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13]),neck,lcol,rcol,head,D['upperarm_l'],D['upperarm_r'],D['lowerarm_l'],D['lowerarm_r'],D['hand_l'],D['hand_r']])
P=[(t,joints(D)) for t,D in KEYS]
def frame(t):
 for i in range(len(P)-1):
  t0,a=P[i];t1,b=P[i+1]
  if t<=t1:
   p0=P[i-1][1] if i>0 else a;p3=P[i+2][1] if i+2<len(P) else b
   u=(t-t0)/(t1-t0)
   return .5*((2*a)+(-p0+b)*u+(2*p0-5*a+4*b-p3)*u*u+(-p0+3*a-3*b+p3)*u*u*u)
 return P[-1][1]
T=int(round(DUR*FPS))+1
frames=[[[round(float(c),4) for c in j] for j in frame(f/FPS)] for f in range(T)]
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':[[.25,.25]]*T,'source':'key poses: the user\'s bottom turn reference (Oct 2026), on the BottomTurn contract'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
