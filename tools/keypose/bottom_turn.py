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
LIP=np.array([1.6,2.6,3.2])  # where the eyes stay: the lip up the face ahead, toe side
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
# Key poses: time (s), pelvis, torso direction (hips->neck), facing (chest front), back hand, front hand (wrist targets).
KEYS=[
 # 0.00 trim: tall-ish compact crouch, arms relaxed out wide
 (0.00,[-.04,.80,.02],[ .05,1,.18],[ .1,0,1],[-.55,.95,.15],[.62,.98,.20]),
 # 0.35 load: sink, chest drops toward the toes, rear hand reaching for the face, front arm gathering in
 (0.35,[-.06,.56,.14],[ .15,.85,.55],[ .3,0,1],[-.45,.30,.75],[.30,.62,.30]),
 # 0.80-1.10 drive (reference image + user notes): hips very low out over the toe
 # rail, chest to the toes, rear arm locked straight with the palm gliding along
 # the face (target past arm's reach so the elbow locks; it slides forward through
 # the turn), front arm tucked beside the body bent at the elbow
 (0.80,[ .02,.42,.18],[ .74,.56,.36],[ .55,.05,.85],[-.15,-.06,1.05],[.32,.52,.36]),
 (1.10,[ .04,.40,.20],[ .76,.54,.36],[ .55,.05,.85],[ .30,-.06,1.10],[.34,.52,.38]),
 # 1.40 rise and drive up the face: legs extend, back arm swings up (Kelly), front arm low forward
 (1.25,[ .03,.52,.22],[ .25,.70,.60],[ .35,0,1],[-.40,.40,.75],[.40,.56,.40]),
 (1.55,[ .02,.66,.14],[ .12,.92,.36],[ .2,0,1],[-.70,1.40,.10],[.42,.74,.36]),
 # 1.70 settle back toward trim
 (1.90,[-.03,.78,.04],[ .06,1,.2],[ .1,0,1],[-.55,1.00,.15],[.62,.95,.22]),
]
def ease(t):return t*t*(3-2*t)
def sample(t):
 for a,b in zip(KEYS,KEYS[1:]):
  if t<=b[0]:
   k=ease((t-a[0])/(b[0]-a[0]));return [np.array(x)*(1-k)+np.array(y)*k for x,y in zip(a[1:],b[1:])]
 return [np.array(x) for x in KEYS[-1][1:]]
def two_bone(root,target,l1,l2,pole,reach=.999):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*reach);dn=d/np.linalg.norm(d)
 a=(l1*l1+dist*dist-l2*l2)/(2*l1*dist);a=max(-1,min(1,a))
 p=pole-dn*np.dot(pole,dn);p=n(p)
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
frames=[]
T=int(KEYS[-1][0]*FPS)+1
for f in range(T):
 pel,tor,face,hb,hf=sample(f/FPS);up=n(tor);fc=n(face-up*np.dot(face,up))
 # Shoulder line: across the chest; sign chosen to stay continuous (front shoulder ~ +x / toe side).
 side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 # Hips stay along the stance (board) line; only the upper body twists.
 hx=n(np.array([1,0,0])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52;g=n(LIP-neck);th=max(-.3,min(.9,math.atan2(np.dot(g,up),np.dot(g,fc))))
 head=neck+(up*math.cos(th)-fc*math.sin(th))*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,np.array([-.15,0,1]))  # front knee: slightly in toward the back knee
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,np.array([.7,0,1]))  # back knee: knocked in toward the front
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # Hand targets are relative to the feet frame (hb back/right hand, hf front/left hand).
 # Elbow poles ride with the chest (down and out to each side) so they never swing through the arm.
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,-up*.7+side*.6-fc*.2,.985)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,-up*.5-side*.8-fc*.2,.985)  # locked, with the bend the retargeter needs to read the elbow
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J])
json.dump({'fps':FPS,'frames':T,'joints':frames,'source':'key poses: docs/references bottom-turn image + Kelly Slater Pro Surfer'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
