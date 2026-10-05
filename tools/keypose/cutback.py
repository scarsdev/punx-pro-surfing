"""Frontside and backside roundhouse cutbacks, authored from key poses matched
to the player's clips (Oct 2026, ~/Downloads/FS cutback.mp4 and backside
cutback.mp4). Timed to the game's cutback contract (surf-cutback.ts
CUTBACK_CLIP): the arc 0-1.05 s, the drive at the foam 1.05-1.45 s, the
rebound off it 1.45-2.2 s. Authored in the feet frame (x nose, y deck, z
toes); the game mirrors the rig so a frontside rider faces the wave.

Posed against world up as the game measures it in the feet frame (UP below,
from __breakwaterDev.state().board.up), as the snap to tail release is: the
board lies well over on its rail through the arc, and posed off the deck the
rider lay along it.

  frontside (heels on the rail; FS cutback.mp4)
    sinks back onto his heels, rear hand trailing down at the water, front
    arm sweeping back over his shoulder toward the curl he is turning to;
    deepest round the bottom; then the front arm reaches ahead at the foam as
    he drives at it, compresses into the rebound, arms out, and rises riding
    away
  backside (toes on the rail; backside cutback.mp4)
    folds over his toes and lays right over toward the face, chest down over
    the rail, rear hand reaching down behind to the water, front arm back
    toward the curl and head turned to it; rising out of the bottom, front arm
    ahead at the foam; compresses into the rebound, arms up, rises away

  python cutback.py out.json fs
  python cutback.py out.json bs
"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
# time; world up in the feet frame (measured in game); pelvis (x weight
# fore/aft, height off the deck, share of up's slant in the deck plane the hips
# follow); torso lean from upright (deg toward his chest, deg toward the nose;
# negative: back toward his heels / the tail); chest twist about up (deg, +
# toward the nose); back hand and front hand from their shoulders (m: his
# right, up, his front); back-knee push (0 tucked - 1 driving the tail).
FS=[
 (0.00,[ .06, .82, .56],[ .00,.48,.10],[ 12,  0],  0,[ .35,-.15, .00],[-.35,-.15, .10],.2),
 # the front arm sweeps back up over his head (straight across his body flipped the elbow)
 (0.18,[-.12, .34, .93],[-.02,.44,.05],[ -2,  0], -8,[ .25,-.35,-.15],[ .00, .45, .05],.3),
 (0.35,[-.38, .35, .85],[-.04,.40,.00],[-15,  0],-15,[ .15,-.50,-.25],[ .40, .25,-.10],.4),
 (0.80,[-.23, .91, .32],[-.04,.32,-.05],[-25,  5],-25,[ .10,-.52,-.25],[ .45, .32,-.10],.5),
 (1.05,[-.01, .94, .33],[ .00,.33,-.03],[-20,  5],-10,[ .25,-.45,-.15],[ .10, .15, .20],.5),
 (1.30,[ .06, .99, .10],[ .04,.40,.00],[ -5, 10],  5,[ .32,-.30,-.05],[-.50, .05, .15],.3),
 (1.50,[ .00, .84, .54],[ .02,.34,.00],[  5, 10],  0,[ .35, .10, .00],[-.40, .15, .15],.4),
 (1.85,[ .10, .80, .58],[ .00,.30,.05],[ 15,  5],  0,[ .35, .35,-.05],[-.32, .40, .10],.5),
 (2.20,[ .00, .86, .50],[ .03,.46,.08],[ 12,  5],  5,[ .35,-.20, .00],[-.40,-.10, .10],.2),
]
BS=[
 (0.00,[ .08, .84,-.54],[ .00,.48,.00],[ 10,  0],  0,[ .35,-.15, .00],[-.35,-.15, .10],.2),
 (0.35,[-.41, .38,-.83],[ .00,.40,.06],[ 30,  0],-15,[ .15,-.45, .25],[ .35,-.10, .25],.4),
 (0.70,[-.40, .81,-.44],[ .02,.32,.10],[ 48,  5],-30,[ .15,-.55, .30],[ .55,-.05, .20],.6),
 (0.90,[-.12, .92,-.35],[ .02,.32,.10],[ 45,  5],-30,[ .20,-.55, .25],[ .55, .00, .15],.6),
 (1.05,[-.01, .94,-.34],[ .03,.36,.06],[ 30,  5],-15,[ .30,-.45, .10],[ .20, .05, .20],.4),
 (1.30,[ .05, .99,-.08],[ .04,.42,.02],[ 12, 10],  5,[ .32,-.30,-.05],[-.50, .05, .15],.3),
 (1.50,[ .00, .85,-.52],[ .02,.34,.02],[ 15, 10],  0,[ .35, .10, .00],[-.40, .15, .15],.4),
 (1.85,[ .10, .80,-.58],[ .00,.30,.04],[ 20,  5],  0,[ .35, .35,-.05],[-.32, .40, .10],.5),
 (2.20,[ .00, .86,-.50],[ .03,.46,.02],[ 12,  5],  5,[ .35,-.20, .00],[-.40,-.10, .10],.2),
]
KEYS=BS if len(sys.argv)>2 and sys.argv[2]=='bs' else FS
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
Y,Z=np.array([0,1.,0]),np.array([0,0,1.])
frames=[];hands=[]
T=int(round(KEYS[-1][0]*FPS))+1
for f in range(T):
 t=f/FPS;U,hip,lean,twist,hb,hf,push=sample(t);U=n(U);push=float(push)
 # His front: toward the toes, square to up, twisted about up toward the nose.
 toe=n(Z-U*np.dot(Z,U));tw=math.radians(float(twist));F=n(toe*math.cos(tw)+np.cross(U,toe)*math.sin(tw));R=n(np.cross(F,U))
 # Hips: height off the deck, shifted the way up slants across the deck.
 slant=U-Y*np.dot(U,Y);pel=np.array([hip[0],hip[1],0])+slant*hip[2];pel[1]=hip[1]
 up=n(U+F*math.tan(math.radians(lean[0]))-R*math.tan(math.radians(lean[1])));fc=n(F-up*np.dot(F,up))
 # His left (up x front).
 side=n(np.cross(up,fc))
 hx=n(np.array([1,0,0])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52
 head=neck+up*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 # Knees bent forward over the toes; pushing the tail, the back knee opens out behind.
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,np.array([.15,0,1]))
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,n(np.array([.7,0,1])*(1-push)+np.array([-.2,.1,1])*push))
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # Hands placed in his own upright frame, never through the deck.
 hbp=rsh+R*hb[0]+U*hb[1]+F*hb[2];hfp=lsh+R*hf[0]+U*hf[1]+F*hf[2]
 hbp[1]=max(hbp[1],.06);hfp[1]=max(hfp[1],.06)
 lpole=n(-U*.4-R*.4+F*.5)   # front elbow out and down
 rpole=n(R*.6+U*.2-F*.3)    # back elbow out behind him
 lel,lwr=two_bone(lsh,hfp,UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,hbp,UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.25,.25])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: player clips (Oct 2026) '+('backside' if KEYS is BS else 'frontside')+' roundhouse cutback, posed against measured world up'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
