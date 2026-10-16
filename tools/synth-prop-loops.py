# Seamless 4 s loops for the props in the water (procedural, original): a filming drone's four-rotor buzz, a
# motor yacht's diesel idle, a tandem kayak's paddle strokes and a dinghy's two-stroke outboard. Every partial
# completes whole cycles in the loop, the noise is made periodic and events wrap round the loop point, so it has no click.
import numpy as np, wave, sys
SR=22050; DUR=4.0; N=int(SR*DUR); t=np.arange(N)/SR
rng=np.random.default_rng(7)
def periodic_noise(lo,hi,tilt=0.0):
    spec=np.zeros(N//2+1,complex); f=np.fft.rfftfreq(N,1/SR); band=(f>=lo)&(f<=hi)
    spec[band]=np.exp(1j*rng.uniform(0,2*np.pi,band.sum()))*(np.maximum(f[band],1)**(-tilt))
    x=np.fft.irfft(spec,N); return x/np.max(np.abs(x))
def save(path,x,drive=0.0):
    x=x/np.max(np.abs(x))
    # (A soft limit for the splashy ones, so a peak doesn't set the whole loop's level.)
    if drive: x=np.tanh(drive*x)/np.tanh(drive)
    x=x*0.5
    pcm=(x*32767).astype('<i2')
    with wave.open(path,'wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes(pcm.tobytes())
out=sys.argv[1]
# Drone: four rotors' blade-pass tones (multiples of .25 Hz: whole cycles in 4 s), a buzzy saw spectrum each,
# beating against one another, a slow whole-loop surge in the motors, and a thin hiss of air.
rotors=[172.0,176.5,181.0,185.5]; drone=np.zeros(N)
# (The surge is phase modulation by periodic terms, so every partial still wraps cleanly at the loop.)
surge=0.9*np.sin(2*np.pi*0.5*t)+0.5*np.sin(2*np.pi*1.25*t+1)
for i,f in enumerate(rotors):
    ph=rng.uniform(0,2*np.pi)
    for k in range(1,11):
        drone+=np.sin(2*np.pi*k*f*t+k*surge*(1+.2*i)+ph*k)/(k**1.15)*(1 if k%2 else .7)
drone*=0.85+0.15*np.sin(2*np.pi*4.5*t)  # the rotors' beat, heard as a flutter
drone+=0.35*periodic_noise(1500,7000,0.3)
save(f'{out}/drone-buzz.wav',drone)
# Diesel idle: firing pulses at 26 Hz (whole cycles), the 2nd and 3rd harmonics strongest, a knock of upper partials,
# a low rumble of filtered noise, and the hull's slow lift on the swell in the level.
f0=26.0; boat=np.zeros(N)
amps={1:.6,2:1.0,3:.85,4:.45,5:.35,6:.22,8:.12,10:.08,12:.05}
for k,a in amps.items(): boat+=a*np.sin(2*np.pi*k*f0*t+rng.uniform(0,2*np.pi))
knock=np.clip(np.sin(2*np.pi*f0*t),0,None)**8
boat+=0.5*knock*periodic_noise(400,1800,0.5)
boat+=0.6*periodic_noise(30,220,0.8)
boat*=0.88+0.12*np.sin(2*np.pi*0.25*t)
save(f'{out}/boat-idle.wav',boat)
# Events (a stroke, a firing) are placed round the loop: a tail running past the end wraps to the start.
def place(buf,at,x):
    i=(int(round(at*SR))+np.arange(len(x)))%N; np.add.at(buf,i,x)
def burst(n,lo,hi):
    # A short burst of band-passed noise (not periodic: it's placed whole).
    m=1<<int(np.ceil(np.log2(n*2))); spec=np.fft.rfft(rng.standard_normal(m)); f=np.fft.rfftfreq(m,1/SR)
    spec[(f<lo)|(f>hi)]=0; x=np.fft.irfft(spec,m)[:n]; return x/np.max(np.abs(x))
def env(n,attack,decay):
    k=np.arange(n)/SR; return np.minimum(1,k/max(attack,1e-4))*np.exp(-np.maximum(0,k-attack)/decay)
def bubble(f0,decay,rise=.25,length=None):
    # A bubble's ring: a damped sine whose pitch rises as it closes (a blade's plunk, a drip).
    n=int((length or decay*6)*SR); k=np.arange(n)/SR
    return np.sin(2*np.pi*np.cumsum(f0*(1+rise*k/max(decay*6,1e-3)))/SR)*np.exp(-k/decay)
# Kayak: two paddlers in a tandem, each stroking side to side every .8 s, a little out of step with each other.
# A stroke is the blade's catch (a plunk and a slap of spray), the pull (water rushing past the blade), the exit
# (a smaller splash) and drips off the raised blade; under it all the hull's slap and lap.
kayak=np.zeros(N)
for paddler,(offset,level) in enumerate([(0.0,1.0),(0.31,.8)]):
    for i in range(5):
        at=offset+i*.8+rng.uniform(-.035,.035); side=.85 if i%2 else 1.0; g=level*side*rng.uniform(.85,1.1)
        n=int(.06*SR); place(kayak,at,g*1.1*burst(n,700,5000)*env(n,.002,.012))
        place(kayak,at+.004,g*.9*bubble(rng.uniform(320,520),.018))
        n=int(.5*SR); place(kayak,at+.03,g*.42*burst(n,250,2200)*env(n,.12,.16))
        n=int(.09*SR); place(kayak,at+.42,g*.55*burst(n,1200,6500)*env(n,.004,.02))
        for d in range(rng.integers(4,8)):
            place(kayak,at+.46+rng.uniform(0,.3),g*rng.uniform(.12,.3)*bubble(rng.uniform(900,2600),rng.uniform(.006,.014),rise=.6))
lap=periodic_noise(70,500,0.6)*(0.6+0.4*np.sin(2*np.pi*0.5*t+0.4)*np.sin(2*np.pi*0.25*t))
kayak+=0.05*lap
save(f'{out}/kayak-paddle.wav',kayak,drive=3.0)
# Dinghy outboard: a small two-stroke at idle. A firing every 1/20 s (80 in the loop), each an exhaust pop with
# a ring in the cowling; an uneven idle (some firings weak, a few missed: the two-stroke's burble); the reed-valve
# rattle above it, the exhaust bubbling out under the water and the hull slapping as it drifts.
f0=20.0; motor=np.zeros(N)
for i in range(int(DUR*f0)):
    at=i/f0+rng.uniform(-.0015,.0015); amp=rng.uniform(.65,1.0)*(.25 if rng.random()<.08 else 1)
    n=int(.045*SR); place(motor,at,amp*burst(n,120,1600)*env(n,.0008,.008))
    place(motor,at,amp*.55*bubble(rng.uniform(105,118),.012,rise=-.1))
    n=int(.03*SR); place(motor,at+.004,amp*.22*burst(n,2500,7000)*env(n,.001,.006))
for k in range(1,30):
    motor+=.07*np.sin(2*np.pi*k*f0*t+rng.uniform(0,2*np.pi))/k**.9
motor+=0.3*periodic_noise(50,280,0.7)*(0.75+0.25*np.sin(2*np.pi*f0*t))
motor+=0.12*periodic_noise(90,600,0.5)*(0.5+0.5*np.sin(2*np.pi*0.75*t)**2)
motor*=0.92+0.08*np.sin(2*np.pi*0.5*t+1.2)
save(f'{out}/dinghy-outboard.wav',motor,drive=2.0)
print('ok')
