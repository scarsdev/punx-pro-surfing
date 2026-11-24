"""Heel-side (backside) bottom turn authored from key poses, the partner of
bottom_turn.py for turns on the heel rail (the classic console surf game backside
bottom turn: sit low over the heels, knees driven forward, back palm trailing
on the water by the heel rail, front arm leading out over the nose, eyes
over the front shoulder). Same capture format and timing contract as
bottom_turn.py (2.6 s, loaded by 0.9, held deep to 1.8, exit from 2.05).
Usage: python bottom_turn_heel.py out.json"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
RAIL=math.radians(40)  # heel rail buried at the drive (the preview's ?rail=-40)
WATER_N=np.array([0,math.cos(RAIL),math.sin(RAIL)])  # world up in the feet frame (heels down)
WATER_H=-.04
LIP=np.array([3.5,.6,.6])  # the eyes: along the line ahead (references look forward, head level)
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
def window(t,a,b,c,d):return ease(min(1,max(0,(t-a)/(b-a))))*(1-ease(min(1,max(0,(t-c)/(d-c)))))
# time, pelvis, torso direction, chest facing, back hand, front hand
KEYS=[
 (0.00,[-.04,.80,.02],[ .05,1,.18],[ .1,0,1],[-.55,.95,.15],[.62,.98,.20]),
 # load: sink onto the heels, shoulders start to open toward the nose
 (0.35,[-.05,.56,-.08],[ .22,.80,.45],[-.2,0,1],[-.45,.45,-.25],[.70,.80,.25]),
 # drive (three Cloudbreak heel-side references; shoulders wound back toward
 # the tail so the chest faces the toe-tail quarter, trailing arm square to it): hips sit very low between
 # the feet, thighs near level, chest leaning forward over the knees and open
 # to the toes,
 # knees forward, chest open to the nose,
 # front arm leading the line, back hand down to the water by the heel rail
 (0.80,[ .00,.35,-.02],[ .08,.52,.86],[-.45,-.1,1],[-.30,.10,-.50],[.90,.62,.22]),
 (1.80,[ .02,.34,-.02],[ .10,.52,.86],[-.45,-.1,1],[-.20,.10,-.52],[.92,.60,.22]),
 # rise up the face: legs extend, arms lift
 (2.10,[ .02,.55,-.08],[ .22,.80,.45],[ .6,0,1],[-.50,.55,-.30],[.80,.85,.20]),
 (2.35,[ .02,.68,.02],[ .10,1,.12],[ .3,0,1],[-.60,.90,-.10],[.70,.95,.20]),
 (2.60,[-.03,.78,.04],[ .06,1,.2],[ .1,0,1],[-.55,1.00,.15],[.62,.95,.22]),
]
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
flat=lambda v:n(np.array(v,float)-WATER_N*np.dot(v,WATER_N))
frames=[];hands=[];palms=[]
T=int(KEYS[-1][0]*FPS)+1
for f in range(T):
 t=f/FPS;pel,tor,face,hb,hf=sample(t);up=n(tor);fc=n(face-up*np.dot(face,up))
 side=n(np.cross(up,fc))
 if np.dot(side,n([1,0,.6]))<0:side=-side
 hx=n(np.array([1,0,0])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52
 g=n(LIP-neck);th=max(-.3,min(.35,math.atan2(np.dot(g,up),np.dot(g,fc))))
 head=neck+(up*math.cos(th)-fc*math.sin(th))*.10
 lcol,rcol=neck-up*.04+side*.06,neck-up*.04-side*.06;lsh,rsh=neck-up*.05+side*.19,neck-up*.05-side*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 # Knees driven forward over the toes and in toward each other, back knee more.
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,np.array([.15,0,1]))
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,np.array([.9,0,.7]))  # back knee drops in toward the front foot
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 lpole,rpole=-up*.7+side*.6-fc*.2,-up*.5-side*.8-fc*.2
 # Heel-side references (docs/references/heel-side-bottom-turn-*), compared
 # unmirrored. The front shoulder drops toward the water through the drive so
 # the front hand can scrape the surface right alongside the body.
 dropw=window(t,.35,.75,1.85,2.1);lsh=lsh-WATER_N*.10*dropw;lcol=lcol-WATER_N*.05*dropw;rsh=rsh+WATER_N*.03*dropw
 along,toes=flat([1,0,0]),flat([0,0,1])
 # Front arm near straight down, palm scraping the water beside the front hip
 # on the open (toe) side, brushing the surface (the toe-side turn's strum).
 g=window(t,.45,.75,1.85,2.05)
 if g>0:
  # straight down from the shoulder, outside the front hip, to the surface
  reach=lsh+n(-WATER_N+along*.20+toes*.12)*(UPPER+FORE)*.97
  base=reach+WATER_N*(WATER_H+.03-np.dot(reach,WATER_N))*(np.dot(reach,WATER_N)<WATER_H+.03)
  ph=2*math.pi*1.4*t
  wr=base+along*.05*math.sin(ph)+WATER_N*.012*(1-math.cos(2*ph))
  hf=np.array(hf)*(1-g)+wr*g;lpole=lpole*(1-g)+(-along*.5-toes*.5)*g
 palms.append({'l':{'w':round(float(g),3),'dir':[round(float(c),4) for c in n(along*.7+toes*.3)],'normal':[round(float(-c),4) for c in WATER_N]}})
 # Trailing arm out at mid (shoulder) height, 90 degrees to the torso: along
 # the shoulder line, away from the back shoulder, near level.
 k=window(t,.35,.7,1.9,2.2)
 if k>0:
  wr=rsh+n(flat(-side)-WATER_N*.12+toes*.15)*(UPPER+FORE)*.97  # level (not up the tilted shoulder line), a touch forward
  hb=np.array(hb)*(1-k)+wr*k
 rpole=-WATER_N*.7-fc*.3  # one elbow direction in and out of the raised arm (no flip)
 surface=lambda h:np.array(h)+WATER_N*max(0,WATER_H-np.dot(h,WATER_N))
 hf,hb=surface(hf),surface(hb)
 lel,lwr=two_bone(lsh,np.array(hf),UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,np.array(hb),UPPER,FORE,rpole,.985)
 J=[pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr]
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([round(float(g),3),round(float(.6*k),3)])  # front palm open on the water; trailing hand soft
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'palms':palms,'source':'key poses: heel-side bottom turn, the classic console surf game backside'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
