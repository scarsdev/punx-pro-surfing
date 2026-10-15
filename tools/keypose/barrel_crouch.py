"""Frontside barrel, compressed: a looping hold inside the tube authored from key poses (the user, Oct 2026: "we need
a button to compress in the barrel, he cant stand tall and stiff through such turbulence"). Refined to the
user's two frontside tube photos (images 50 and 51). Facing the wall with the toe rail set in the face: a deep,
compact crouch, hips dropped low over the feet, the back knee down near the deck and tucked in behind the front calf,
the chest folded forward over the front knee with the head up, eyes down the tube to the exit; the front arm bent, its fist forward at
waist-to-chest height ahead of the front knee, the forearm across; the trailing arm hanging down by the back knee, the hand just over the toe
rail. Same capture format as barrel_wide.py; a 2.4 s loop (73 frames, first == last) with living motion (the
knees soaking up the chop, breathing, the arms balancing).
Usage: python barrel_crouch.py out.json"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
DUR=2.4
RAIL=math.radians(15)  # toe rail set in the face
WATER_N=np.array([0,math.cos(RAIL),-math.sin(RAIL)])  # world up in the feet frame (toes down)
LOOK=np.array([3.2,1.1,1.1])  # the eyes: up and down the tube toward the exit ahead of the nose
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def two_bone(root,target,l1,l2,pole,reach=.999):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*reach);dn=d/np.linalg.norm(d)
 a=(l1*l1+dist*dist-l2*l2)/(2*l1*dist);a=max(-1,min(1,a))
 p=pole-dn*np.dot(pole,dn);p=n(p)
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
flat=lambda v:n(np.array(v,float)-WATER_N*np.dot(v,WATER_N))
PEL=np.array([.05,.41,.0]);TOR=[.3,.6,.74];FACE=[.45,-.28,1];HIPYAW=.2
CURVE=.24  # a rounded, braced back
LKNEE=np.array([.3,.4,.72]);RKNEE=np.array([.38,-.08,.42])  # front knee forward over the toes; back knee dropped low and in behind the front calf
frames=[];hands=[]
T=int(round(DUR*FPS))+1
for f in range(T):
 t=f/FPS;w=2*math.pi*t/DUR
 breath=math.sin(2*w);sway=math.sin(w);soak=math.sin(3*w+.4)
 pel=PEL+np.array([.012*sway,.005*breath-.022*soak,0])
 up=n(np.array(TOR)+np.array([.02*sway,0,.015*breath]));fc=n(np.array(FACE)-up*np.dot(FACE,up))
 side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 hx=n(np.array([math.cos(HIPYAW),0,-math.sin(HIPYAW)])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 lo,hi=n(up-fc*CURVE),n(up+fc*CURVE)
 sp1=pel+lo*.12;sp2=sp1+lo*.13;sp3=sp2+up*.13;neck=sp3+hi*.14
 up=hi;fc=n(fc-up*np.dot(fc,up));side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 g=n(LOOK-neck);th=max(-.3,min(.85,math.atan2(np.dot(g,up),np.dot(g,fc))))
 head=neck+(up*math.cos(th)-fc*math.sin(th))*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lsh,rsh=lsh+WATER_N*.03,rsh+WATER_N*.03  # shoulders a little up (braced)
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,LKNEE-(lhip+lank)/2)
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,RKNEE-(rhip+rank)/2)
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # The front fist low and forward over the front knee; the trailing hand down by the back knee over the toe rail.
 hf=lsh+flat(fc)*.27+flat([1,0,0])*.08-WATER_N*.16-side*.06  # the front fist forward at waist-to-chest height ahead of the front knee, forearm across (level, not along the folded chest)
 hb=np.array([-.06,.14,.31])  # the trailing hand down by the back knee, just over the toe rail
 bal=math.sin(w+.8)
 hf=hf+WATER_N*.03*bal+flat([1,0,0])*.012*breath;hb=hb-WATER_N*.02*bal
 lpole=-up*.55+side*.55-fc*.2;rpole=-flat([1,0,0])*.4+WATER_N*.2-flat([0,0,1])*.2
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.15,.45])  # the front hand a loose fist, the trailing hand soft
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'source':'key poses: frontside tube crouch (compressed)'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
