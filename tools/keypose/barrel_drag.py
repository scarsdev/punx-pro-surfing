"""Backside barrel drag: a looping hold inside the tube authored from key poses
(docs/references/backside-6.webp, backside-7.png; both goofy riders, compare
MIRRORED). Very low crouch facing out of the tube toward the channel: front
knee high, back knee dropped in toward the deck, chest open to the channel and
leaning out over the front knee, head up looking out of the tube; trailing arm
reaching back along the shoulder line, palm flat on the wave wall (heel side)
and dragging; front arm long and low, hand down by the toe rail ahead of the
front foot. Same capture format as bottom_turn_heel.py; a 2.4 s loop (73
frames, first == last) with small living motion (breathing, the dragging hand
sliding a few cm along the wall, a slight weight shift).
Usage: python barrel_drag.py out.json"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
DUR=2.4
RAIL=math.radians(20)  # heel rail set in the face (the preview's ?rail=-20)
WATER_N=np.array([0,math.cos(RAIL),math.sin(RAIL)])  # world up in the feet frame (heels down)
WATER_H=-.04
# The wave wall: a steep surface on the heel side (-z); points with
# dot(p-WALL_P,WALL_N)<0 are inside the water. It leans in toward the rider
# toward the tail (the tube closing behind).
WALL_P=None  # set from the held hand at frame 0
LOOK=np.array([2.2,2.4,3.6])  # the eyes: up and out of the tube to the channel (the camera in the references)  # the eyes: out of the tube, to the channel ahead
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
WALL_N=n([.45,.15,1])  # the face's local tangent plane at the palm: facing the rider, angled toward the nose (the tube closing behind)
def two_bone(root,target,l1,l2,pole,reach=.999):
 d=target-root;dist=min(np.linalg.norm(d),(l1+l2)*reach);dn=d/np.linalg.norm(d)
 a=(l1*l1+dist*dist-l2*l2)/(2*l1*dist);a=max(-1,min(1,a))
 p=pole-dn*np.dot(pole,dn);p=n(p)
 return root+dn*l1*a+p*l1*math.sqrt(1-a*a),root+dn*dist
flat=lambda v:n(np.array(v,float)-WATER_N*np.dot(v,WATER_N))
onwall=lambda v:n(np.array(v,float)-WALL_N*np.dot(v,WALL_N))
# The held pose: pelvis, torso direction (hips->neck), chest facing, hip yaw (rad, + opens the hips to the nose)
PEL=np.array([-.08,.50,-.08]);TOR=[.38,.68,.62];FACE=[.45,-.30,1];HIPYAW=.15
CURVE=.22  # spine curl (rounded back)
LKNEE=np.array([.14,.55,.34]);RKNEE=np.array([.04,.24,-.20])  # knee targets (poles): front knee high over the toes, back knee down behind the front calf
frames=[];hands=[];palms=[]
T=int(round(DUR*FPS))+1
for f in range(T):
 t=f/FPS;w=2*math.pi*t/DUR  # one cycle per loop (first frame == last frame)
 breath=math.sin(2*w)            # two breaths per loop
 sway=math.sin(w)                # one slow weight shift fore/aft
 pel=PEL+np.array([.015*sway,.008*breath,0])
 up=n(np.array(TOR)+np.array([.02*sway,0,.015*breath]));fc=n(np.array(FACE)-up*np.dot(FACE,up))
 side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 hx=n(np.array([math.cos(HIPYAW),0,-math.sin(HIPYAW)])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 # Rounded back: the lower spine more upright, the upper spine curled forward over the knees.
 lo,hi=n(up-fc*CURVE),n(up+fc*CURVE)
 sp1=pel+lo*.12;sp2=sp1+lo*.13;sp3=sp2+up*.13;neck=sp3+hi*.14
 up=hi;fc=n(fc-up*np.dot(fc,up));side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 g=n(LOOK-neck);th=max(-.3,min(.55,math.atan2(np.dot(g,up),np.dot(g,fc))))
 head=neck+(up*math.cos(th)-fc*math.sin(th))*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 # Front shoulder dropped toward the deck (the low hand), trailing shoulder lifted (the wall arm).
 lsh=lsh-WATER_N*.16;lcol=lcol-WATER_N*.06;rsh=rsh+WATER_N*.06;rcol=rcol+WATER_N*.02
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 # Front knee high and forward over the toes; back knee dropped in low toward the front foot.
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,LKNEE-(lhip+lank)/2)
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,RKNEE-(rhip+rank)/2)
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # Front arm: long and low, near straight down from the dropped shoulder, hand
 # by the toe rail just ahead of the front foot, fingers toward the deck.
 hf=np.array([.66,.14,.20])+np.array([.01*sway,.006*breath,0])
 lpole=-flat([1,0,0])*.6-WATER_N*.2+side*.3
 # Trailing arm: reaching back toward the tail along the shoulder line at
 # shoulder height, elbow soft and down, palm flat on the wall, dragging (the
 # hand slides a few cm along the face and back once per loop).
 along=onwall([1,0,0]);upwall=onwall(WATER_N)
 hb=rsh+n(flat([-1,0,0])-flat([0,0,1])*.25-WATER_N*.42)*(UPPER+FORE)*.985
 if f==0:WALL_P=hb-WALL_N*.03  # the face sits just under the palm (wrist ~3 cm off it)
 hb=hb+along*.035*math.sin(w)+upwall*.012*math.sin(2*w)
 hb=hb+WALL_N*(.03-np.dot(hb-WALL_P,WALL_N))  # held on the wall: the palm lies on the face
 rpole=WATER_N*.35-flat([0,0,1])*.8  # elbow soft, pointing up and back as in the references
 palms.append({'r':{'w':1.0,'dir':[round(float(c),4) for c in n(-along*.75+upwall*.65)],'normal':[round(float(-c),4) for c in WALL_N]}})
 surface=lambda h:np.array(h)+WATER_N*max(0,WATER_H-np.dot(h,WATER_N))
 hf,hb=surface(hf),surface(hb)
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([.35,1.0])  # front hand loose; trailing palm open flat on the wall
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'palms':palms,'source':'key poses: docs/references/backside-6, 7 (barrel, trailing hand dragging on the wall), mirrored to regular'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
