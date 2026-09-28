"""Remove leading quiet from prepared location WAVs without changing voice speed.
Usage: python3 scripts/trim-map-callouts.py ORIGINAL_WAV_DIR OUTPUT_WAV_DIR
"""
from pathlib import Path
import array
import sys
import wave

source, destination = map(Path, sys.argv[1:3])
destination.mkdir(parents=True, exist_ok=True)
for filename in ['jbay.wav', 'desert-point.wav', 'hts.wav', 'snapper.wav',
                 'cloudbreak.wav', 'teahupoo.wav', 'wave-pool.wav']:
    with wave.open(str(source / filename), 'rb') as audio:
        params = audio.getparams()
        assert params.sampwidth == 2, 'Expected 16-bit PCM'
        raw = audio.readframes(params.nframes)
    samples = array.array('h', raw)
    if sys.byteorder != 'little':
        samples.byteswap()
    hop = max(1, round(params.framerate * .005))
    stride = hop * params.nchannels
    levels = [(sum(v*v for v in samples[i:i+stride]) / len(samples[i:i+stride]))**.5 / 32768
              for i in range(0, len(samples), stride)]
    threshold = max(10**(-50/20), max(levels) * 10**(-40/20))
    onset = next(i for i, level in enumerate(levels) if level >= threshold) * hop
    # Keep 20ms of pre-roll to retain soft consonants and breaths.
    start = max(0, onset - round(params.framerate * .02))
    with wave.open(str(destination / filename), 'wb') as audio:
        audio.setparams(params)
        audio.writeframes(raw[start * params.nchannels * params.sampwidth:])
    print(f'{filename}: removed {start/params.framerate:.3f}s of leading quiet')
