"""Rebuild map flight sounds from the user-supplied plane pass (requires ffmpeg)."""
from pathlib import Path
import math
import shutil
import subprocess
import sys
import tempfile
import wave

source = Path(sys.argv[1]).resolve()
destination = Path(sys.argv[2]).resolve()
destination.mkdir(parents=True, exist_ok=True)
if source != destination / 'plane-original.mp3':
    shutil.copy2(source, destination / 'plane-original.mp3')
# End before the long, nearly inaudible departure tail. Stretch the useful pass
# to the icon's duration, rather than padding a short atempo result with silence.
audible_seconds = 3.8
with tempfile.TemporaryDirectory(prefix='breakwater-plane-') as temporary:
    stretched = Path(temporary) / 'stretched.wav'
    for milliseconds in [1440, 1640, 1840, 2040, 2240, 2440, 2640, 2840, 3000]:
        seconds = milliseconds / 1000
        tempo = audible_seconds / seconds
        for attempt in range(10):
            stages = max(1, math.ceil(abs(math.log2(tempo))))
            filters = [f'atrim=0:{audible_seconds}', 'asetpts=PTS-STARTPTS']
            filters += [f'atempo={tempo ** (1 / stages):.10f}'] * stages
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(source), '-map', '0:a:0',
                            '-map_metadata', '-1', '-af', ','.join(filters), '-ac', '1', '-ar', '22050',
                            '-c:a', 'pcm_s16le', str(stretched)], check=True)
            with wave.open(str(stretched), 'rb') as audio:
                actual = audio.getnframes() / audio.getframerate()
            if seconds <= actual <= seconds + .025:
                break
            # atempo's sample windows affect the output length; measure it and
            # leave only a tiny trim, never a padded quiet tail.
            tempo *= actual / (seconds + .012)
        else:
            raise RuntimeError(f'Could not fit plane pass to {milliseconds}ms')
        filters = [f'atrim=0:{seconds}', 'afade=t=in:st=0:d=0.015',
                   f'afade=t=out:st={seconds-.045}:d=0.045']
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(stretched),
                        '-map_metadata', '-1', '-af', ','.join(filters), '-c:a', 'pcm_s16le',
                        str(destination / f'plane-{milliseconds}.wav')], check=True)
print('Prepared 9 pitch-preserving plane clips with no padded arrival gap (1440–3000ms).')
