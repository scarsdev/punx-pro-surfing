"""Bottom turn authored from key poses matched to the references
(docs/references/bottom-turn-style-and-spray-origin.webp; Kelly Slater's Pro
Surfer bottom turn 3.0-4.2 s). Writes a tools/mocap capture JSON (22 SMPL-order
joints, feet frame: front/left foot +x, toes +z = inside rail, y up, metres)
for tools/mocap/bake.ts.   Usage: python bottom_turn.py out.json"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38        # half the game's stance gap
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
# Key poses: time (s), pelvis, torso direction (hips->neck), facing (chest front), back hand, front hand (wrist targets).
KEYS=[
 # 0.00 trim: tall-ish compact crouch, arms relaxed out wide
 (0.00,[-.04,.80,.02],[ .05,1,.18],[ .1,0,1],[-.55,.95,.15],[.62,.98,.20]),
 # 0.35 load: sink, chest drops toward the toes, arms gathering
 (0.35,[-.06,.56,.14],[ .15,.85,.55],[ .3,0,1],[-.45,.72,.35],[.55,.70,.45]),
 # 0.80 drive (reference image): hips very low and out over the toe rail,
 # chest over the front knee, trailing hand on the water, front hand forward over the rail
 (0.80,[ .00,.40,.30],[ .40,.48,.78],[ .5,-.1,1],[-.10,.04,.78],[.80,.36,.62]),
 # 1.10 hold the drive, slightly deeper reach
 (1.10,[ .02,.40,.32],[ .42,.46,.78],[ .5,-.1,1],[-.05,.03,.80],[.84,.34,.64]),
 # 1.40 rise and drive up the face: legs extend, back arm swings up (Kelly), front arm low forward
 (1.25,[ .03,.52,.22],[ .25,.70,.60],[ .35,0,1],[-.45,.80,.45],[.74,.48,.55]),
 (1.55,[ .02,.66,.14],[ .12,.92,.36],[ .2,0,1],[-.40,1.55,.10],[.62,.62,.45]),
 # 1.70 settle back toward trim
 (1.90,[-.03,.78,.04],[ .06,1,.2],[ .1,0,1],[-.55,1.00,.15],[.62,.95,.22]),
]
def ease(t):return t*t*(3-2*t)
def sample(t):
 for a,b in zip(KEYS,KEYS[1:]):
  if t<=b[0]:
   k=ease((t-a[0])/(b[0]-a[0]));return [np.array(x)*(1-k)+np.array(y)*k for x,y in zip(a[1:],b[1:])]
 return [np.array(x) for x in KEYS[-1][1:]]
def two_bone(root,target,l1,l2,pole):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*.999);dn=d/np.linalg.norm(d)
 a=(l1*l1+dist*dist-l2*l2)/(2*l1*dist);a=max(-1,min(1,a))
 p=pole-dn*np.dot(pole,dn);p=n(p)
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
frames=[]
T=int(KEYS[-1][0]*FPS)+1
for f in range(T):
 pel,tor,face,hb,hf=sample(f/FPS);up=n(tor);fc=n(face-up*np.dot(face,up));side=np.cross(up,fc)  # side ~ +x (front)
 if side[0]<0:side=-side
 lhip,rhip=pel+side*.10,pel-side*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52;head=neck+up*.10+fc*.06
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,np.array([.25,0,1]))
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,np.array([.1,0,1]))
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # Hand targets are relative to the feet frame (hb back/right hand, hf front/left hand).
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,np.array([.2,-1,-.3]))
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,np.array([-.2,-1,-.3]))
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J])
json.dump({'fps':FPS,'frames':T,'joints':frames,'source':'key poses: docs/references bottom-turn image + Kelly Slater Pro Surfer'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
