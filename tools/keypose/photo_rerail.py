"""Re-rail a photo_fit pose for the game: the photo's board may be far more on
edge than the game banks it, and the rider stands to the world, not the deck.
Rotate the body about the ankle line (the board's long axis, so both feet stay
planted) so that the photo's up (world up) sits at the game's rail angle.
Usage: python photo_rerail.py fit.json out.json <game rail deg, + = toes down>"""
import sys,json,math
import numpy as np
f=json.load(open(sys.argv[1]));game=math.radians(float(sys.argv[3]))
J=np.array(f['joints']);up=np.array(f['camera_up'])
photo=math.atan2(-up[2],up[1])  # world up tilted toward -z (heels) = toes-down rail
d=game-photo;c,s=math.cos(d),math.sin(d)
R=np.array([[1,0,0],[0,c,s],[0,-s,c]])
f['joints']=(J@R.T).round(4).tolist();f['rail_photo_deg']=round(math.degrees(photo),1);f['rail_game_deg']=float(sys.argv[3])
f['camera_up']=(R@up).round(4).tolist();f['camera_dir']=(R@np.array(f['camera_dir'])).round(4).tolist()
json.dump(f,open(sys.argv[2],'w'),indent=1);print(sys.argv[1],'photo rail',round(math.degrees(photo)),'-> game',sys.argv[3])
