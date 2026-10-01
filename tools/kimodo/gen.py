"""Generate surf-turn takes with kimodo.cpp (Metal build). Usage: KIMODO_DIR=... python gen.py OUTDIR
Then: python rank.py OUTDIR; python extract.py OUTDIR/<take> out.json; turn into src/kimodo-carve-track.ts."""
import subprocess,sys,time
from pathlib import Path
import os
KC=Path(os.environ.get("KIMODO_DIR","~/dev/biblical/pipeline/tools/kimodo.cpp")).expanduser();S=Path(sys.argv[1] if len(sys.argv)>1 else "kimodo-takes")
clips=[
 ("bt","A person stands sideways with feet wide apart and planted, like riding a surfboard, and never moves their feet. They sink into a very deep squat and lean their whole body far to one side, back arm swinging high behind them and front hand reaching down low to the ground, then push up and extend the legs while staying in place.",90),
 ("pc","A person stands sideways with feet wide apart and planted, like riding a surfboard, feet never moving. They lean their hips far down to one side and straighten the legs as if pushing something away with their feet, throw the back arm straight up above the head and stretch the front arm out low to the side, twist the torso around hard, then return to a low crouch with both arms out wide.",90),
 ("sn","A person stands sideways in a low wide crouch with feet planted, like on a surfboard, feet never moving. They whip the hips and shoulders around sharply, arms flinging with the twist, then settle back into the low crouch with arms out wide for balance.",75),
]
srv=subprocess.Popen([str(KC/"build/metal/kmd-generate"),"--server",str(KC/"weights/models/kimodo-soma-rp-v1.1-f32.gguf"),str(KC/"weights/Llama-3-Kimodo-Q8_0.gguf")],stderr=subprocess.DEVNULL,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,bufsize=1)
for name,prompt,frames in clips:
  for seed in range(11,21):
    d=S/f"{name}_s{seed}";d.mkdir(parents=True,exist_ok=True);(d/"prompt.txt").write_text(prompt)
    t=time.time();srv.stdin.write(f"10\t50\t{seed}\t{d}\t{frames}\t{d/'prompt.txt'}\n");srv.stdin.flush()
    r=srv.stdout.readline().strip();print(name,seed,r[:60],f"{time.time()-t:.0f}s",flush=True)
    if r.startswith("OK"):
      subprocess.run([sys.executable,str(KC/"scripts/export_glb.py"),"--motion-dir",str(d),"--output",str(d/f"{name}.glb")],check=True,stdout=subprocess.DEVNULL)
srv.stdin.close();srv.wait()
