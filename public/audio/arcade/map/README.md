# Map plane travel sound

Source: user-supplied `19-amb-plane2.mp3` (2026-09-14), copied unchanged as `plane-original.mp3`.
Source is 5.450023 seconds, 22050 Hz mono. The trailing 0.25 seconds of silence is excluded.

`plane-1440.wav` through `plane-3000.wav` are pitch-preserving tempo-compressed versions of the audible pass. Each uses chained FFmpeg atempo filters no faster than 2x per stage, then exact duration padding/trimming and short fades. PCM 16-bit mono at 22050 Hz, non-looping. Nine runtime files total less than 900 KB.

Runtime: Free Surf map destination changes. Choose the nearest duration, make a small playback-rate correction (within about 7%), fade out at the plane animation deadline. Map flights currently range from 1440 to 3000 milliseconds according to the actual screen distance. Rapid changes replace the previous sound; Sound off, hidden pages, player select, and scene disposal cancel it. No sound when map motion is disabled. Mix gain 0.7.

Rebuild with `python3 scripts/prepare-plane-audio.py /path/to/19-amb-plane2.mp3 public/audio/arcade/map`.
