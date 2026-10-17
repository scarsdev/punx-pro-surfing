# Seamless call beds for the wildlife on the wave (procedural, original; prop-audio.ts): dolphins' chattering laugh and
# squeals, a humpback-style song of moans and a whoop, and orcas' pulsed calls. Each call sits inside the bed with its
# own envelope, and the soft tail is a circular convolution, so the loop point has no click.
#   python3 -I tools/synth-wildlife-calls.py public/audio/wildlife
import numpy as np, wave, sys
rng=np.random.default_rng(16)
# (The dolphins draw from their own generator.)
drng=np.random.default_rng(17)
def save(path,x,sr):
    x=x/np.max(np.abs(x))*0.5
    with wave.open(path,'wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32767).astype('<i2').tobytes())
def env(n,attack=.08,release=.2):
    t=np.linspace(0,1,n);return np.clip(t/attack,0,1)*np.clip((1-t)/release,0,1)
def place(bed,sr,at,sig):
    i=int(at*sr);bed[i:i+len(sig)]+=sig[:max(0,len(bed)-i)]
def tail(bed,sr,seconds,bright,g=None):
    # A soft, short tail (the water and the distance): circular, so it wraps round the loop point.
    n=len(bed);k=np.zeros(n);m=int(seconds*sr);k[:m]=(g or rng).standard_normal(m)*np.exp(-np.linspace(0,6,m));k[0]=1/bright
    return np.fft.irfft(np.fft.rfft(bed)*np.fft.rfft(k),n)
def sweep(sr,dur,contour,harm=(1,),vib=0.0,vibrate=6.0):
    n=int(dur*sr);t=np.arange(n)/sr;f=np.interp(np.linspace(0,1,n),np.linspace(0,1,len(contour)),contour)*(1+vib*np.sin(2*np.pi*vibrate*t))
    ph=2*np.pi*np.cumsum(f)/sr;return sum(np.sin(h*ph)/h**1.3 for h in harm)*env(n)
out=sys.argv[1]
# Dolphins: the TV dolphin (user, Oct 2026: "the tv sounding dolphin noises", not sonar). Bouts of chattering laughter:
# quick squeaky notes, each yelping up and dropping back, the bout climbing and then falling away like a laugh, rasped
# by a burst-pulse buzz; squealing whistles with a fast warble between; one squawk. No echolocation clicks.
SR=44100;N=SR*6;bed=np.zeros(N)
def yelp(f,dur,rasp):
    n=int(dur*SR);t=np.arange(n)/SR;u=np.linspace(0,1,n)
    ph=2*np.pi*np.cumsum(f*np.interp(u,[0,.3,.6,1],[.9,1.28,1.1,.86]))/SR
    tone=sum(a*np.sin(h*ph) for h,a in zip(range(1,7),[1,.85,.6,.38,.22,.12]))
    tone*=1-rasp*(.5+.5*np.tanh(3*np.sin(2*np.pi*230*t)))
    return tone*np.clip(t/.004,0,1)*np.exp(-t/(dur*.45))
def chatter(at,notes,pitch,rate,level=1.0):
    t=at
    for i in range(notes):
        u=i/max(1,notes-1);f=np.interp(u,[0,.3,.55,1],pitch)*drng.uniform(.96,1.04)
        place(bed,SR,t+drng.uniform(-.006,.006),level*np.interp(u,[0,.25,.7,1],[.6,1,.85,.45])*yelp(f,drng.uniform(.045,.06),.35))
        t+=1/np.interp(u,[0,1],rate)
for at,notes,pitch,rate,level in [(.2,12,[2100,2900,2600,1700],[13,16],1.0),(2.1,16,[2400,3300,2900,1900],[14,18],1.0),(4.5,9,[1900,2500,2100,1500],[12,14],.8)]:
    chatter(at,notes,pitch,rate,level)
for at,dur,contour in [(1.3,.6,[3800,5200,6400,5600]),(3.9,.45,[4200,5600,7000])]:
    place(bed,SR,at,.55*sweep(SR,dur,contour,harm=(1,2),vib=.05,vibrate=14))
n=int(.35*SR);tt=np.arange(n)/SR
place(bed,SR,3.4,.7*sweep(SR,.35,[1600,1350,1100],harm=(1,2,3,4))*(.4+.6*(np.sin(2*np.pi*90*tt)>0)))
bed=tail(bed,SR,.18,3,drng)
save(f'{out}/dolphin-calls.wav',bed,SR)
# (The old dolphin bed's 108 clicks and tail drew 13833 normals from the shared generator: drawn here, so the whale's
# and orcas' beds come out exactly as committed.)
rng.standard_normal(108*int(.0006*44100)+int(.25*44100))
# Whale: 22.05 kHz, 12 s. Low moans gliding up and down with their harmonics, a long rising whoop, and a groan.
SR=22050;N=SR*12;bed=np.zeros(N)
for at,dur,contour,vib in [(.4,2.6,[180,260,210,150],.01),(3.6,1.8,[420,560,380],.02),(5.9,3.2,[90,120,300,420],.008),(9.6,1.9,[240,170,130],.015)]:
    place(bed,SR,at,sweep(SR,dur,contour,harm=(1,2,3,4,5),vib=vib,vibrate=4))
bed=tail(bed,SR,.9,2)
save(f'{out}/whale-song.wav',bed,SR)
# Orcas: 22.05 kHz, 8 s. Pulsed calls: a tone pulsed a few hundred times a second, its pitch leaping mid-call,
# and a short whistle between.
SR=22050;N=SR*8;bed=np.zeros(N)
def pulsed(dur,contour,rate):
    n=int(dur*SR);t=np.arange(n)/SR;tone=sweep(SR,dur,contour,harm=(1,2,3))
    return tone*(.55+.45*np.sign(np.sin(2*np.pi*rate*t)))
for at,dur,contour,rate in [(.5,.9,[1100,1100,2300,2100],380),(2.3,.7,[900,1600,1500],460),(4.4,1.1,[1300,1300,2600,1800],420),(6.4,.6,[1700,1200],520)]:
    place(bed,SR,at,pulsed(dur,contour,rate))
place(bed,SR,3.4,.5*sweep(SR,.5,[4000,6500,5200]))
bed=tail(bed,SR,.4,2)
save(f'{out}/orca-calls.wav',bed,SR)
print('ok')
