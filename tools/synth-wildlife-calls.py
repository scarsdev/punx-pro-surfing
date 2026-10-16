# Seamless call beds for the wildlife on the wave (procedural, original; prop-audio.ts): dolphins' whistles and click
# trains, a humpback-style song of moans and a whoop, and orcas' pulsed calls. Each call sits inside the bed with its
# own envelope, and the soft tail is a circular convolution, so the loop point has no click.
#   python3 -I tools/synth-wildlife-calls.py public/audio/wildlife
import numpy as np, wave, sys
rng=np.random.default_rng(16)
def save(path,x,sr):
    x=x/np.max(np.abs(x))*0.5
    with wave.open(path,'wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32767).astype('<i2').tobytes())
def env(n,attack=.08,release=.2):
    t=np.linspace(0,1,n);return np.clip(t/attack,0,1)*np.clip((1-t)/release,0,1)
def place(bed,sr,at,sig):
    i=int(at*sr);bed[i:i+len(sig)]+=sig[:max(0,len(bed)-i)]
def tail(bed,sr,seconds,bright):
    # A soft, short tail (the water and the distance): circular, so it wraps round the loop point.
    n=len(bed);k=np.zeros(n);m=int(seconds*sr);k[:m]=rng.standard_normal(m)*np.exp(-np.linspace(0,6,m));k[0]=1/bright
    return np.fft.irfft(np.fft.rfft(bed)*np.fft.rfft(k),n)
def sweep(sr,dur,contour,harm=(1,),vib=0.0,vibrate=6.0):
    n=int(dur*sr);t=np.arange(n)/sr;f=np.interp(np.linspace(0,1,n),np.linspace(0,1,len(contour)),contour)*(1+vib*np.sin(2*np.pi*vibrate*t))
    ph=2*np.pi*np.cumsum(f)/sr;return sum(np.sin(h*ph)/h**1.3 for h in harm)*env(n)
out=sys.argv[1]
# Dolphins: 44.1 kHz for the whistles' height. Whistles rising, falling and wavering; trains of clicks speeding up
# into a buzz.
SR=44100;N=SR*6;bed=np.zeros(N)
for at,dur,contour in [(.3,.55,[7000,11500,9000]),(1.4,.8,[9000,6500,8000,12500]),(2.6,.45,[12000,8000]),(3.4,.9,[6000,9500,7000,10000,8500]),(4.7,.5,[8000,13000])]:
    place(bed,SR,at,.7*sweep(SR,dur,contour,harm=(1,2),vib=.04,vibrate=9))
for at,count,start,end in [(.9,24,25,70),(2.2,40,40,180),(4.1,30,30,110),(5.3,14,20,45)]:
    t=at
    for c in range(count):
        n=int(.0006*SR);click=rng.standard_normal(n)*np.exp(-np.linspace(0,8,n));place(bed,SR,t,1.4*click)
        t+=1/(start+(end-start)*c/max(1,count-1))
bed=tail(bed,SR,.25,3)
save(f'{out}/dolphin-calls.wav',bed,SR)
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
