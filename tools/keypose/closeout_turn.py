"""The frontside closeout turn, authored from key poses (user, 1 Nov 2026, with a photo of a natural-footer's frontside
hit off a closeout on a right; re-posed 2 Nov to the photo's arms and style): he climbs at the section as its lip
pitches and hits the apex; as the board stands up tail high, nose down at the foam, he throws it away from him and
lays out off it toward the beach, hanging off the heel edge (user, 2 Nov: not stacked over the board), and holds it
all the way down: the back leg straight to the tail, driving his hips out past the heel rail, compressed deep on the
front leg with its knee forward under his chest at the front shoulder, not back at the tail, folded at the hips so his
head and shoulders come down over that knee, the head about level with the back knee, chest open, back arm straight up
at the sky with a slight bend at the elbow, front arm straight down at the bottom of the wave, both palms open to the
camera down the line, eyes down on where he lands; he lands standing over the middle of the board, absorbs it (not too
deep: user, 4 Nov 2026, the hips at 0.28 m and the chest over the knees was "a little too compressed ... too squatty",
then 0.42 m "less squatty please": a light knee bend, chest up),
and rises ready to carry the speed on past the section.
Timed to the game's contract (surf-closeout-turn.ts CLOSEOUT_CLIP): the hit 0-0.4 s, off the lip 0.4-1.1 s, the landing
absorbed 1.1-1.45 s, rising to ride on 1.45-1.7 s. Authored in the feet frame (x nose, y deck, z toes); the game mirrors
the rig so a frontside rider faces the wave (a goofy-footer on a left gets the same move). World up is as the game
measures it (__breakwaterDev.state().closeoutUp, J-Bay; read as it comes, its z is the stance mirror's, the other way
to this frame's toes: the photo keys below use world axes measured on the rig): through the hit the board stands on the lip
as on a wall, deck out to the beach, the nose swinging from up it to down it; off the lip nose down toward the beach,
deck up; level on the landing. The body follows the deck through the hit (laid out, as in the photo) and world up again
once he is back over the board.

  clip   the rider
  0.00   driving up the face out of the bottom turn: its own exit pose (bottom_turn.py 2.35 s), back arm swinging up,
         front arm low forward
  0.28   the photo, as the board stands up on the lip: tail high, the board thrown away from him, hanging off the heel
         edge: back leg straight to the tail, hips out past the heel rail, low by the front foot, front leg folded
         deep with its knee forward under the chest and the shin back to the board, folded at the hips over it, head
         level with the back knee, back arm straight up, front arm straight down at the bottom of the wave, palms
         open to the camera down the line, eyes on the landing
  0.36   the photo at the apex, the board upright
  0.48   held as the board comes round nose down
  0.66-  held all the way down (user, 2 Nov: "hold that styling ... until he hits the bottom of the wave"): legs and
  0.98   fold held on the board, back arm kept up at the sky, front arm down at the water, as it levels over it
  1.20   touched down (1.10) coming back over the middle of the board
  1.30   absorbed, a light bend at the knees, chest up, hands forward and low
  1.70   rising, front arm out down the line, back arm low: ready for the bottom turn

  python closeout_turn.py out.json
"""
import sys,json,math
import numpy as np
FPS=30
THIGH,SHIN,UPPER,FORE=.44,.43,.29,.27
ANKLE_X=.38
def n(v):v=np.array(v,float);return v/np.linalg.norm(v)
def ease(t):return t*t*(3-2*t)
# time; world up in the feet frame (measured in game); the share of world up the body stands to (the rest is the deck's
# normal: 0 laid out off the board, 1 upright); pelvis (x fore/aft, height off the deck, share of the body's slant in
# the deck plane the hips follow, toward the toes); torso lean (deg toward his chest, deg toward the nose); chest twist (deg, + toward the
# nose); back hand and front hand from their shoulders (m: his right, up, his front, in the body's frame); back-knee push
# (0 tucked - 1 driving the tail); the back and front elbows' poles (his right, up, his front), kept off the reach; the
# back and front hands' openness (0 relaxed - 1 flat open, fingers spread); the front knee tucked up into the chest (0-1).
side=[-1.0,-.30,-.35];under=[.80,.10,-.50]
def direct(J,op):
 return {'direct':{k:np.array(v,float) for k,v in J.items()},'open':np.array(op,float)}
KEYS=[
 # The start of the hit: the bottom turn's own exit (bottom_turn.py 2.35 s: rising up the face, back arm swinging
 # up, front arm low forward), so the climb into it (the game's bottom turn) runs straight on into the hit.
 (0.00,direct({'pelvis':[-0.18,0.66,0.09],'thigh_l':[-0.08,0.65,0.09],'thigh_r':[-0.28,0.67,0.09],'foot_l':[0.18,0.10,-0.05],'foot_r':[-0.58,0.15,-0.10],'spine_01':[-0.17,0.77,0.13],'spine_03':[-0.13,1.01,0.23],'neck_01':[-0.12,1.14,0.28],'Head':[-0.12,1.23,0.23],'upperarm_l':[0.06,1.08,0.22],'upperarm_r':[-0.31,1.10,0.30],'calf_l':[0.08,0.26,0.21],'calf_r':[-0.31,0.23,0.16],'lowerarm_l':[0.09,0.83,0.09],'hand_l':[0.22,0.74,0.31],'lowerarm_r':[-0.56,1.08,0.15],'hand_r':[-0.80,1.20,0.13]},[.3,.3])),
 # The photo (user, 2 Nov: built on the frontside re-entry's hook-up keys, frontside_snap_release.py REO, then to the
 # user's notes on it): direct joints in the feet frame, the ankles at the game's stance (.76), posed in world terms
 # through the hit (toward the beach, up, down the line: the heel side at the hit), with the rig's axes measured in
 # game. The back leg is straight (.86 of .87); with the narrow stance that hangs his hips out past the heel rail, low
 # by the front foot (.18 m toward the beach, .20 m above it, as in the photo), and the front knee bends forward under
 # the chest, its shin back to the board. He folds at the hips over that knee (user: "compression bringing the head
 # and shoulders closer to the front knee"), shoulders .26 m from it, his head level with the back knee. The hands lie
 # open across each elbow's slight bend, so the elbows bend the way that turns the palms to the camera.
 (0.28,direct({'pelvis':[0.33,0.33,-0.45],'thigh_l':[0.43,0.33,-0.45],'thigh_r':[0.23,0.33,-0.45],'foot_l':[0.18,0.10,-0.05],'foot_r':[-0.58,0.15,-0.10],'spine_01':[0.24,0.41,-0.43],'spine_03':[0.05,0.57,-0.38],'neck_01':[-0.06,0.66,-0.36],'Head':[-0.08,0.74,-0.30],'upperarm_l':[0.05,0.71,-0.22],'upperarm_r':[-0.12,0.58,-0.50],'calf_l':[0.23,0.53,-0.11],'calf_r':[-0.15,0.23,-0.25],'hand_l':[0.42,0.70,0.20],'lowerarm_l':[0.25,0.68,-0.01],'hand_r':[-0.66,0.71,-0.60],'lowerarm_r':[-0.40,0.63,-0.57]},[1.0,1.0])),
 (0.36,direct({'pelvis':[0.21,0.35,-0.67],'thigh_l':[0.31,0.35,-0.67],'thigh_r':[0.11,0.35,-0.67],'foot_l':[0.18,0.10,-0.05],'foot_r':[-0.58,0.15,-0.10],'spine_01':[0.15,0.42,-0.59],'spine_03':[0.02,0.58,-0.43],'neck_01':[-0.04,0.67,-0.35],'Head':[-0.03,0.75,-0.29],'upperarm_l':[0.13,0.71,-0.30],'upperarm_r':[-0.19,0.59,-0.43],'calf_l':[0.30,0.52,-0.26],'calf_r':[-0.19,0.25,-0.36],'hand_l':[0.67,0.70,-0.18],'lowerarm_l':[0.41,0.68,-0.25],'hand_r':[-0.69,0.68,-0.21],'lowerarm_r':[-0.46,0.62,-0.33]},[1.0,1.0])),
 (0.48,direct({'pelvis':[0.28,0.42,-0.50],'thigh_l':[0.38,0.42,-0.50],'thigh_r':[0.18,0.42,-0.50],'foot_l':[0.18,0.10,-0.05],'foot_r':[-0.58,0.15,-0.10],'spine_01':[0.26,0.49,-0.40],'spine_03':[0.22,0.65,-0.20],'neck_01':[0.20,0.73,-0.09],'Head':[0.24,0.78,-0.02],'upperarm_l':[0.37,0.68,-0.06],'upperarm_r':[0.04,0.75,-0.17],'calf_l':[0.46,0.44,-0.06],'calf_r':[-0.17,0.28,-0.27],'hand_l':[0.85,0.41,-0.01],'lowerarm_l':[0.61,0.52,-0.04],'hand_r':[-0.34,1.06,0.10],'lowerarm_r':[-0.17,0.90,-0.05]},[1.0,1.0])),
 # Held all the way down (user, 2 Nov: "hold that styling ... until he hits the bottom of the wave"): the legs and the
 # fold as at 0.48 on the board, the back arm kept up at the sky and the front arm down at the water as the board
 # comes round nose down and levels over it.
 (0.66,direct({'pelvis':[0.28,0.42,-0.50],'thigh_l':[0.38,0.42,-0.50],'thigh_r':[0.18,0.42,-0.50],'foot_l':[0.18,0.10,-0.05],'foot_r':[-0.58,0.15,-0.10],'spine_01':[0.26,0.49,-0.40],'spine_03':[0.22,0.65,-0.20],'neck_01':[0.20,0.73,-0.09],'Head':[0.24,0.77,-0.01],'upperarm_l':[0.37,0.68,-0.06],'upperarm_r':[0.04,0.75,-0.17],'calf_l':[0.46,0.44,-0.06],'calf_r':[-0.17,0.28,-0.27],'hand_l':[0.76,0.28,-0.08],'lowerarm_l':[0.56,0.46,-0.08],'hand_r':[-0.22,1.13,0.14],'lowerarm_r':[-0.12,0.94,-0.02]},[1.0,1.0])),
 (0.84,direct({'pelvis':[0.28,0.42,-0.50],'thigh_l':[0.38,0.42,-0.50],'thigh_r':[0.18,0.42,-0.50],'foot_l':[0.18,0.10,-0.05],'foot_r':[-0.58,0.15,-0.10],'spine_01':[0.26,0.49,-0.40],'spine_03':[0.22,0.65,-0.20],'neck_01':[0.20,0.73,-0.09],'Head':[0.24,0.77,-0.01],'upperarm_l':[0.37,0.68,-0.06],'upperarm_r':[0.04,0.75,-0.17],'calf_l':[0.46,0.44,-0.06],'calf_r':[-0.17,0.28,-0.27],'hand_l':[0.75,0.27,-0.08],'lowerarm_l':[0.55,0.46,-0.08],'hand_r':[-0.21,1.13,0.14],'lowerarm_r':[-0.11,0.94,-0.02]},[1.0,1.0])),
 (0.98,direct({'pelvis':[0.28,0.42,-0.50],'thigh_l':[0.38,0.42,-0.50],'thigh_r':[0.18,0.42,-0.50],'foot_l':[0.18,0.10,-0.05],'foot_r':[-0.58,0.15,-0.10],'spine_01':[0.26,0.49,-0.40],'spine_03':[0.22,0.65,-0.20],'neck_01':[0.20,0.73,-0.09],'Head':[0.23,0.77,-0.00],'upperarm_l':[0.37,0.68,-0.06],'upperarm_r':[0.04,0.75,-0.17],'calf_l':[0.46,0.44,-0.06],'calf_r':[-0.17,0.28,-0.27],'hand_l':[0.67,0.22,-0.08],'lowerarm_l':[0.51,0.43,-0.08],'hand_r':[-0.14,1.17,0.14],'lowerarm_r':[-0.07,0.97,-0.02]},[1.0,1.0])),
 # Touchdown, standing over the middle of the board, absorbed deep, rising to ride on.
 (1.20,[ .00,1.00, .00],1.0,[ .00,.53,.00,.00],[ 12,  4],  0,[ .32,-.15, .15],[-.35,-.10, .30],.35,under,side,[.3,.3],0.),
 (1.30,[ .00,1.00, .00],1.0,[ .00,.50,.00,.00],[ 16,  4],  0,[ .30,-.22, .18],[-.32,-.19, .32],.40,under,side,[.3,.3],0.),
 (1.45,[ .00,1.00, .00],1.0,[ .00,.54,.00,.00],[ 14,  4],  2,[ .30,-.22, .15],[-.32,-.16, .32],.40,under,side,[.3,.3],0.),
 (1.70,[ .00,1.00, .00],1.0,[ .00,.62,.00,.00],[ 10,  3],  5,[ .35,-.16,-.05],[-.40, .06, .25],.35,under,side,[.3,.3],0.),
]
# Eyes down past the front hand at the water he lands on, laid out off the lip all the way down (bake "look", SMPL left
# wrist).
LOOK=[(0.12,0),(0.28,.7),(0.98,.7),(1.20,0)]
def look(t):
 for (a,wa),(b,wb) in zip(LOOK,LOOK[1:]):
  if a<=t<=b:return wa+(wb-wa)*ease((t-a)/(b-a))
 return 0.
isdirect=lambda k:isinstance(k[1],dict)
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
def build(U,w,hip,lean,twist,hb,hf,push,rp,lp,op,tuck):
 U=n(U);push=float(push);tuck=float(tuck)
 # The body stands to world up, or lays out along the deck's normal.
 U=n(Y*(1-float(w))+U*float(w))
 # His front: toward the toes, square to up, twisted about up toward the nose.
 toe=Z-U*np.dot(Z,U)
 # (Up along the toes, standing on the board on the wall: his front is out of the deck's far side, into the lip.)
 toe=n(toe if np.linalg.norm(toe)>.15 else toe+(-Y)*.3)
 tw=math.radians(float(twist));F=n(toe*math.cos(tw)+np.cross(U,toe)*math.sin(tw));R=n(np.cross(F,U))
 # Hips: height off the deck, shifted the way up slants across the deck, and across it toward the toes or heels.
 slant=U-Y*np.dot(U,Y);pel=np.array([hip[0],hip[1],0])+slant*hip[2]+Z*hip[3];pel[1]=hip[1]
 up=n(U+F*math.tan(math.radians(lean[0]))-R*math.tan(math.radians(lean[1])))
 side_=n(np.cross(up,n(F-up*np.dot(F,up))))
 hx=n(np.array([1,0,0])-up*up[0]*.5);lhip,rhip=pel+hx*.10,pel-hx*.10
 sp1,sp2,sp3=pel+up*.12,pel+up*.25,pel+up*.38;neck=pel+up*.52
 head=neck+up*.10
 lcol,rcol=neck-up*.04+side_*.06,neck-up*.04-side_*.06;lsh,rsh=neck-up*.05+side_*.19,neck-up*.05-side_*.19
 lank,rank=np.array([ANKLE_X,.08,0]),np.array([-ANKLE_X,.08,0])
 # Knees bent forward over the toes; pushing the tail, the back knee opens out behind; tucked, the front knee comes up
 # into his chest.
 lknee,lank=two_bone(lhip,lank,THIGH,SHIN,n(np.array([.15,0,1])*(1-tuck)+np.array([.25,.75,.6])*tuck))
 rknee,rank=two_bone(rhip,rank,THIGH,SHIN,n(np.array([.7,0,1])*(1-push)+np.array([-.2,.1,1])*push))
 lfoot,rfoot=lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13])
 # Hands placed in his own upright frame, never through the deck.
 hbp=rsh+R*hb[0]+U*hb[1]+F*hb[2];hfp=lsh+R*hf[0]+U*hf[1]+F*hf[2]
 hbp[1]=max(hbp[1],.06);hfp[1]=max(hfp[1],.06)
 lpole=n(R*lp[0]+U*lp[1]+F*lp[2]);rpole=n(R*rp[0]+U*rp[1]+F*rp[2])
 lel,lwr=two_bone(lsh,hfp,UPPER,FORE,lpole,.985)
 rel,rwr=two_bone(rsh,hbp,UPPER,FORE,rpole,.985)
 return [pel,lhip,rhip,sp1,lknee,rknee,sp2,lank,rank,sp3,lfoot,rfoot,neck,lcol,rcol,head,lsh,rsh,lel,rel,lwr,rwr],np.array(op,float)
def direct_joints(D):
 # (frontside_snap_release.py's: the ankles as read, so the shins keep the rig's length; the game plants the feet.)
 lank,rank=D['foot_l'],D['foot_r'];neck=D['neck_01'];head=neck+n(D['Head']-neck)*.10
 lcol,rcol=neck+(D['upperarm_l']-neck)*.3,neck+(D['upperarm_r']-neck)*.3
 return [D['pelvis'],D['thigh_l'],D['thigh_r'],D['spine_01'],D['calf_l'],D['calf_r'],(D['spine_01']+D['spine_03'])/2,lank,rank,D['spine_03'],
  lank+np.array([0,-.06,.13]),rank+np.array([0,-.06,.13]),neck,lcol,rcol,head,D['upperarm_l'],D['upperarm_r'],D['lowerarm_l'],D['lowerarm_r'],D['hand_l'],D['hand_r']]
keyjoints=lambda k:(direct_joints(k[1]['direct']),k[1]['open']) if isdirect(k) else build(*k[1:])
# Knees and elbows between keys: re-solved at full length from the blended bend direction (a lerped knee cuts the
# corner and folds the limb up as the knee swings round, here from out over the toes up off the deck).
LIMBS=[(1,4,7,THIGH,SHIN),(2,5,8,THIGH,SHIN),(16,18,20,UPPER,FORE),(17,19,21,UPPER,FORE)]
def bend(J,a,b,c):
 ax=n(J[c]-J[a]);o=J[b]-J[a];o=o-ax*np.dot(o,ax);return o/max(np.linalg.norm(o),1e-9)
def frame(t):
 for a,b in zip(KEYS,KEYS[1:]):
  if t<=b[0]:
   if not isdirect(a) and not isdirect(b):return build(*sample(t))
   k=ease((t-a[0])/(b[0]-a[0]));(ja,oa),(jb,ob)=keyjoints(a),keyjoints(b)
   J=[x*(1-k)+y*k for x,y in zip(ja,jb)]
   for r,m,e,l1,l2 in LIMBS:J[m]=two_bone(J[r],J[e],l1,l2,bend(ja,r,m,e)*(1-k)+bend(jb,r,m,e)*k,.9999)[0]
   return J,oa*(1-k)+ob*k
 return keyjoints(KEYS[-1])
frames=[];hands=[];looks=[]
T=int(round(KEYS[-1][0]*FPS))+1
for f in range(T):
 t=f/FPS;J,op=frame(t)
 frames.append([[round(float(c),4) for c in j] for j in J]);hands.append([round(float(op[1]),3),round(float(op[0]),3)])
 looks.append([20,round(look(t),3)])
json.dump({'fps':FPS,'frames':T,'joints':frames,'openHands':hands,'look':looks,'source':'key poses: user photo (Nov 2026) frontside closeout turn, re-posed from the frontside re-entry hook-up to the user\'s notes'},open(sys.argv[1],'w'))
print(sys.argv[1],T,'frames')
