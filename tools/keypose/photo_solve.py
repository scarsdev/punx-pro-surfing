"""Solve one frame's 3D pose against its photo marks and surfing physics at once.

Unknowns: every joint in the feet frame (front ankle +x, toes +z, deck normal
y) and the photo camera (rotation, scale, offset). Both ankles are fixed on
the deck at the game's stance. Minimised together:
  - reprojection: each joint lands on its photo mark (orthographic camera)
  - bone lengths: the rig's own lengths
  - surfing priors: hips over the feet and above the deck, knees bending
    forward over the toes, chest toward the toes (frontside), nothing below
    the deck, elbows bending naturally
Starts from a photo_fit.py result (its chosen front/back reading) and writes
the same format, so photo_clip.py / photo_rerail.py work unchanged.
Usage: python photo_solve.py spec.json fit_in.json fit_out.json"""
import sys,json,math
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
ANK=.38
NAMES=['pelvis','l_hip','r_hip','l_knee','r_knee','l_ankle','r_ankle','neck','head','l_shoulder','r_shoulder','l_elbow','r_elbow','l_wrist','r_wrist']
BONES=[('pelvis','l_hip',.10),('pelvis','r_hip',.10),('l_hip','l_knee',.44),('r_hip','r_knee',.44),('l_knee','l_ankle',.43),('r_knee','r_ankle',.43),
 ('pelvis','neck',.52),('neck','head',.24),('neck','l_shoulder',.19),('neck','r_shoulder',.19),('l_shoulder','l_elbow',.29),('r_shoulder','r_elbow',.29),
 ('l_elbow','l_wrist',.27),('r_elbow','r_wrist',.27),('l_hip','r_hip',.20),('l_shoulder','r_shoulder',.38)]
J22={'pelvis':0,'l_hip':1,'r_hip':2,'l_knee':4,'r_knee':5,'l_ankle':7,'r_ankle':8,'neck':12,'head':15,'l_shoulder':16,'r_shoulder':17,'l_elbow':18,'r_elbow':19,'l_wrist':20,'r_wrist':21}
FREE=[k for k in NAMES if not k.endswith('ankle')]
def n(v):return v/max(1e-9,np.linalg.norm(v))
def marks_for(spec,fit):
 # photo_fit may have swapped the arm labels (and mirrored): use the fit's marks
 M={k:np.array(v,float) for k,v in fit['marks'].items()}
 return M
def unpack(x):
 X={k:x[3*i:3*i+3] for i,k in enumerate(FREE)}
 X['l_ankle']=np.array([ANK,0.,0.]);X['r_ankle']=np.array([-ANK,0.,0.])
 r=x[3*len(FREE):3*len(FREE)+3];s,tx,ty=x[3*len(FREE)+3:]
 return X,Rotation.from_rotvec(r).as_matrix(),s,np.array([tx,ty])
def residuals(x,M,frontside,w,face=None,cam_side=None):
 X,R,s,t=unpack(x);res=[]
 for k in NAMES:
  if k in M:
   p=R@X[k];res+=list((np.array([p[0],-p[1]])*s+t-M[k])/w['px'])
 for a,b,l in BONES:res.append((np.linalg.norm(X[a]-X[b])-l)/w['bone'])
 P=X['pelvis'];res+=[max(0,abs(P[2])-.18)/w['prior'],max(0,.45-P[1])/w['prior'],max(0,P[1]-.95)/w['prior'],max(0,abs(P[0])-.25)/w['prior']]
 for s_ in 'lr':
  h,k_,a=X[s_+'_hip'],X[s_+'_knee'],X[s_+'_ankle'];ax=n(a-h);off=k_-h-ax*np.dot(k_-h,ax)
  res.append(max(0,.04-off[2])/w['prior'])  # knees bend forward over the toes
 sh=X['l_shoulder']-X['r_shoulder'];sp=X['neck']-X['pelvis'];ch=n(np.cross(sh,sp))
 res.append(max(0,(.1 if frontside else .1)-ch[2])/w['soft'])  # chest toward the toes
 res.append(max(0,-sh[0])/w['soft'])  # front shoulder toward the nose
 if face is not None:res.append(max(0,.3-np.dot(ch,R[2])*(1 if face else -1))/w['prior'])  # chest to/away from the camera, as confirmed
 res.append(max(0,.05-R[2][1])/w['prior'])  # the camera is on shore, above the deck
 if cam_side=='toes':res.append(max(0,.2-R[2][2])/w['prior'])
 if cam_side=='heels':res.append(max(0,.2+R[2][2])/w['prior'])
 if face is not None:
  hf=n(np.cross(X['l_hip']-X['r_hip'],[0,1,0]));res.append(max(0,.2-np.dot(hf,R[2])*(1 if face else -1))/w['prior'])  # hips follow the same facing
 res.append(max(0,-np.dot(n(sp),[0,1,0])+.1)/w['prior'])  # torso not upside down
 for k in FREE:res.append(max(0,.04-X[k][1])/w['prior'])  # nothing below the deck
 # Spine twist: shoulders within ~50 degrees of the hips; hips within ~60 of the board.
 ax=n(sp);h0=X['l_hip']-X['r_hip'];hf=n(h0-ax*np.dot(h0,ax));sf=n(sh-ax*np.dot(sh,ax))
 tw=math.atan2(np.dot(np.cross(hf,sf),ax),np.dot(hf,sf));res.append(max(0,abs(tw)-math.radians(45))/w['twist'])
 h=n(np.array([h0[0],0,h0[2]]))
 res.append(max(0,math.acos(max(-1,min(1,h[0])))-math.radians(60))/w['twist'])
 res.append(max(0,X['neck'][1]-X['head'][1]+.05)/w['soft'])  # head above the neck
 return np.array(res)
def solve(spec,fit,init=None):
 M=marks_for(spec,fit);J=np.array((init or fit)['joints'])
 X0={k:J[J22[k]].copy() for k in NAMES}
 # move the fit into the game's stance: centre and scale so the ankles sit at +-ANK
 mid=(X0['l_ankle']+X0['r_ankle'])/2;sc=2*ANK/max(.3,np.linalg.norm(X0['l_ankle']-X0['r_ankle']))
 for k in X0:X0[k]=(X0[k]-mid)*sc
 c=n(np.array(fit['camera_dir']));u=np.array(fit['camera_up']);u=n(u-c*np.dot(u,c));r=np.cross(u,c)
 R0=np.array([r,u,c]);rv=Rotation.from_matrix(R0).as_rotvec()
 s0=fit['scale'];ref=(M['l_ankle']+M['r_ankle'])/2
 x0=np.concatenate([np.concatenate([X0[k] for k in FREE]),rv,[s0],ref])
 w={'px':4.,'bone':.01,'prior':.02,'soft':.08,'twist':.02}
 # Try the camera from the fit and its turns about the vertical: keep the best that honours the facing.
 best=None
 for yaw in [0,90,180,270]:
  Ry=Rotation.from_euler('y',yaw,degrees=True).as_matrix()
  x1=x0.copy();x1[3*len(FREE):3*len(FREE)+3]=Rotation.from_matrix(R0@Ry.T).as_rotvec()
  sol=least_squares(residuals,x1,args=(M,True,w,spec.get('face'),spec.get('cam_side')),max_nfev=4000)
  if best is None or sol.cost<best.cost:best=sol
 sol=best
 X,R,s,t=unpack(sol.x)
 err={k:round(float(np.linalg.norm(np.array([(R@X[k])[0],-(R@X[k])[1]])*s+t-M[k])),1) for k in NAMES if k in M}
 return X,R,s,err
if __name__=='__main__':
 spec=json.load(open(sys.argv[1]));fit=json.load(open(sys.argv[2]))
 init=json.load(open(sys.argv[4])) if len(sys.argv)>4 else None
 X,R,s,err=solve(spec,fit,init)
 F=X;sp=lambda a:F['pelvis']+(F['neck']-F['pelvis'])*a
 J=[F['pelvis'],F['l_hip'],F['r_hip'],sp(.23),F['l_knee'],F['r_knee'],sp(.48),F['l_ankle']+[0,.08,0],F['r_ankle']+[0,.08,0],sp(.73),
    F['l_ankle']+[0,.02,.13],F['r_ankle']+[0,.02,.13],F['neck'],F['neck']+(F['l_shoulder']-F['neck'])*.3,F['neck']+(F['r_shoulder']-F['neck'])*.3,
    F['head'],F['l_shoulder'],F['r_shoulder'],F['l_elbow'],F['r_elbow'],F['l_wrist'],F['r_wrist']]
 # (ankle joints sit 8 cm above the deck as in every key-pose clip)
 out=dict(fit);out['joints']=[[round(float(c),4) for c in j] for j in J]
 out['camera_dir']=[round(float(c),4) for c in R[2]];out['camera_up']=[round(float(c),4) for c in R[1]];out['scale']=float(s)
 out['solve_px_error']=err
 json.dump(out,open(sys.argv[3],'w'),indent=1)
 print('px error',err,'mean',round(np.mean(list(err.values())),1),'pelvis',np.round(F['pelvis'],2))
