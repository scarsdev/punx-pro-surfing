"""Backside air flight (spread) authored from key poses (docs/references/backside-5:
the board above/beside the rider, nose down toward the landing; both feet on
the board; the rider sits deep over the tail with the front thigh laid along
the board toward the nose and the back knee folded tight, pulling the board up;
the torso stands off the deck with the chest twisted open toward the nose; the
front arm sweeps back past the hip toward the tail over the heel rail, the
back arm out wide like a wing; head tucked, eyes over the front shoulder to the
landing; open hands). Same capture format as top_turn_toe.py.
Timed for the game's air-flight sampling (flight progress 0..1 -> 0..1.0 s):
0.0 just after takeoff (compressed, arms opening), 0.15-0.70 the reference
pose, 0.85-1.0 untwist and extend the legs for the landing, arms still out.
Usage: python air_spread.py out.json"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
# The photo's world-down in the feet frame (the board flies nose-down, deck
# turned partly toward the ground): used for palm frames.
DOWN=n([.84,.335,.429])
# time, pelvis, torso direction, chest facing, hips twist (0 = hips square to
# the stance line, 1 = with the shoulders), back hand, front hand,
# head pitch (deg, - = chin down), back elbow pole, front elbow pole
KEYS=[
 # just off the lip: compressed, arms starting to open
 (0.00,[-.12,.58,-.02],[ .10,.92,.30],[ .25,0,1],.2,[-.52,.80,.30],[ .30,.62,.10],-25,[ .3,-.2,.3],[-.2,-.6,.3]),
 # the reference pose (backside-5)
 (0.15,[-.36,.38,-.18],[ .13,.97,-.20],[ .76,-.24,.62],.45,[-.73,.94,.32],[-.52,.53,-.83],-75,[ .76,.40,.51],[-.86,.31,.40]),
 (0.70,[-.35,.39,-.17],[ .13,.97,-.19],[ .74,-.24,.63],.45,[-.72,.95,.32],[-.52,.54,-.83],-72,[ .76,.40,.51],[-.86,.31,.40]),
 # untwist toward the landing: legs extend, arms still out for balance
 (0.85,[-.18,.56,-.06],[ .16,.98,.12],[ .45,-.05,1],.3,[-.62,.92,.25],[ .10,.80,-.45],-30,[ .5,.1,.4],[-.5,-.2,.4]),
 (1.00,[-.06,.70,.00],[ .08,1,.14],[ .20,0,1],.15,[-.62,.95,.18],[ .62,.92,.12],-18,[ .3,-.2,.3],[-.3,-.5,.3]),
]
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
frames=[];hands=[];palms=[]
T=int(KEYS[-1][0]*FPS)+1
for f in range(T):
 t=f/FPS;pel,tor,face,twist,hb,hf,pitch,rpole,lpole=sample(t);up=n(tor);fc=n(face-up*np.dot(face,up))
 side=n(np.cross(up,fc))  # the rider's left (front) side: up x facing
 # Hips: square to the stance line, turned part way with the shoulders.
 hx=n(np.array([1,0,0])*(1-twist)+side*twist);hx=n(hx-up*np.dot(hx,up)*.5)
 lhip,rhip=pel+hx*.10,pel-hx*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52
 th=math.radians(float(pitch))
 head=neck+(up*math.cos(th)-fc*math.sin(th))*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 # Front knee forward over the front foot (thigh laid along the board); back
 # knee folded tight and driven up toward the chest, pulling the tail up.
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,n([.2,1,-.25]))
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,n([.8,.5,.35]))
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,np.array(lpole),.99)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,np.array(rpole),.99)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J])
 k=ease(min(1,t/.15))
 hands.append([round(.4+.6*k,3),round(.4+.6*k,3)])  # open, flat hands (spread fingers)
 # Back hand: wrist cocked back, fingers up and out like a wing tip, palm to
 # the ground.
 fwd=n(rwr-rel);fing=n(fwd-DOWN*.55);nrm=n(DOWN-fing*np.dot(DOWN,fing))
 w=.8*k*(1-ease(min(1,max(0,(t-.75)/.25))))
 palms.append({'r':{'w':round(w,3),'dir':[round(float(c),4) for c in fing],'normal':[round(float(c),4) for c in nrm]}})
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'palms':palms,'source':'key poses: docs/references/backside-5 (backside air, arms spread)'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
