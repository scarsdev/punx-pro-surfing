# Seamless 4 s loops for the props in the water (procedural, original): a filming drone's four-rotor buzz and a
# motor yacht's diesel idle. Every partial completes whole cycles in the loop, and the noise is made periodic,
# so the loop point has no click.
import numpy as np, wave, sys
SR=22050; DUR=4.0; N=int(SR*DUR); t=np.arange(N)/SR
rng=np.random.default_rng(7)
def periodic_noise(lo,hi,tilt=0.0):
    spec=np.zeros(N//2+1,complex); f=np.fft.rfftfreq(N,1/SR); band=(f>=lo)&(f<=hi)
    spec[band]=np.exp(1j*rng.uniform(0,2*np.pi,band.sum()))*(np.maximum(f[band],1)**(-tilt))
    x=np.fft.irfft(spec,N); return x/np.max(np.abs(x))
def save(path,x):
    x=x/np.max(np.abs(x))*0.5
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
print('ok')
