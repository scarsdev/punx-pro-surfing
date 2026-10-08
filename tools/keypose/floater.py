"""Frontside and backside floaters, authored from key poses matched to the player's clip (Oct 2026,
~/Downloads/floater example.mp4: a backside floater on a right). Timed to the game's floater contract
(surf-floater.ts FLOATER_CLIP): up over the crest onto the roof 0-0.3 s, along the roof 0.3-1.4 s, down with
the lip 1.4-2.2 s, the landing absorbed 2.2-2.7 s. Authored in the feet frame (x nose, y deck, z toes); the
game mirrors the rig so a frontside rider faces the wave. On the roof and on the way down the board is flat
under him (world up is the deck's); only the climb on is tilted, nose up the face on its rail.

  clip   clip(s)  the rider
  0.00   4.6      climbing the face at the section, compressed, arms low
  0.30   4.8-5.0  over the crest onto the roof: board flat, knees bent, arms going out
  0.70   5.2-5.6  along the roof: upright, knees soft, arms out wide for balance
  1.40   6.2      the lip starts to fall
  1.65   6.4      down with the lip: standing tall, arms raised
  1.95   6.6-6.8  falling with it, legs long, arms out high
  2.20   7.0      touchdown: folding deep over his knees
  2.45   7.2-7.6  absorbed, deepest, arms forward
  2.70   7.8      rising, riding away

  python floater.py out.json fs
  python floater.py out.json bs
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
def keys(rail):
 # time; world up in the feet frame; pelvis (x fore/aft, height off the deck, share of up's slant it follows);
 # torso lean (deg toward his chest, deg toward the nose); chest twist (deg); back hand and front hand from their
 # shoulders (m: his right, up, his front); back-knee push. (rail: + toes down the face frontside, - backside.)
 return [
 (0.00,[ .30, .85, .40*rail],[ .00,.40,.30],[ 18,  8], -5,[ .30,-.25, .05],[-.30,-.05, .30],.45),
 (0.18,[ .18, .93, .30*rail],[ .02,.38,.30],[ 15,  5],  0,[ .45, .00, .00],[-.40, .10, .25],.40),
 (0.30,[ .02,1.00, .02*rail],[ .02,.42,.00],[ 10,  6],  0,[ .55, .18,-.05],[-.50, .22, .15],.30),
 (0.70,[ .04,1.00, .00],[ .03,.46,.00],[  6,  8],  5,[ .55, .28,-.10],[-.55, .25, .10],.25),
 (1.05,[ .02,1.00, .00],[ .02,.44,.00],[ 10,  5], -5,[ .50, .12,-.05],[-.55, .32, .15],.30),
 (1.40,[ .06,1.00, .00],[ .02,.45,.00],[  8,  6],  0,[ .50, .25,-.05],[-.50, .28, .12],.30),
 (1.65,[ .12, .99, .00],[ .00,.60,.00],[  0,  0],  0,[ .40, .50,-.10],[-.35, .60, .10],.15),
 (1.95,[ .10, .99, .00],[ .00,.62,.00],[ -3,  0],  0,[ .45, .40,-.05],[-.45, .45, .10],.15),
 # (the arms swing down and forward to the landing, each on its own side: across, the elbow flipped through)
 (2.08,[ .04,1.00, .00],[ .01,.48,.00],[ 15,  6],  0,[ .40, .10, .05],[-.45, .12, .22],.30),
 (2.20,[ .00,1.00, .00],[ .02,.30,.00],[ 35, 12],  0,[ .32,-.25, .12],[-.35,-.25, .30],.50),
 (2.45,[ .00,1.00, .00],[ .02,.28,.00],[ 38, 10],  0,[ .30,-.28, .15],[-.35,-.25, .32],.55),
 (2.70,[ .00,1.00, .00],[ .00,.42,.00],[ 18,  5],  0,[ .35,-.10, .00],[-.35, .00, .15],.35),
 ]
KEYS=keys(-1 if len(sys.argv)>2 and sys.argv[2]=='bs' else 1)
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
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: player clip (Oct 2026) '+('backside' if len(sys.argv)>2 and sys.argv[2]=='bs' else 'frontside')+' floater, posed against world up (flat on the roof and on the way down)'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
