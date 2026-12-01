import json, subprocess, pathlib, sys
from pathlib import Path
out=Path("out/start-with-nothing")
out.mkdir(parents=True, exist_ok=True)
# Short original dialogue, timed to the physical scenes. No copyrighted audio.
lines=[
 (0.30,3.55,"en-US-GuyNeural","I have nothing left. How do I even start?"),
 (4.20,9.40,"en-US-GuyNeural","Every night, I wasted hours scrolling. Nothing changed."),
 (10.20,15.35,"en-US-GuyNeural","Then I traded one hour of scrolling for one hour of learning."),
 (16.20,18.80,"en-US-JennyNeural","Sorry. This is not what we need."),
 (19.10,21.70,"en-US-GuyNeural","Okay. I'll improve it."),
 (22.30,27.25,"en-US-GuyNeural","I practiced. I fixed my mistakes. And I tried again."),
 (28.20,30.45,"en-US-JennyNeural","This is great. I'll buy it."),
 (30.70,33.50,"en-US-GuyNeural","My first twenty-five dollars!"),
 (34.20,40.15,"en-US-GuyNeural","I saved some, invested in my skills, and kept finding customers."),
 (41.20,47.40,"en-US-GuyNeural","You don't need to be rich to start. Start small. Keep going.")
]
ffmpeg=subprocess.check_output(["node","-p","require('ffmpeg-static')"],text=True).strip()
ffprobe=subprocess.check_output(["node","-p","require('ffprobe-static').path"],text=True).strip()
clips=[]
for i,(start,end,voice,words) in enumerate(lines):
    p=out/f"voice-{i}.mp3"
    subprocess.run([sys.executable,"-m","edge_tts","--voice",voice,"--text",words,"--write-media",str(p)],check=True,timeout=90)
    dur=float(subprocess.check_output([ffprobe,"-v","error","-show_entries","format=duration","-of","default=nw=1:nk=1",str(p)],text=True).strip())
    if dur<=0: raise RuntimeError(f"Empty voice clip {i}")
    speed=max(1.0,dur/(end-start-.15))
    if speed>2: raise RuntimeError(f"Dialogue too long: {i}")
    clips.append((p,start,speed))
cmd=[ffmpeg,"-hide_banner","-loglevel","error","-y","-i",str(out/"visual.mp4")]
for p,_,_ in clips: cmd+=["-i",str(p)]
filters=[]
for i,(_,start,speed) in enumerate(clips,1):
    filters.append(f"[{i}:a]atempo={speed:.5f},aresample=48000,adelay={round(start*1000)}:all=1[v{i}]")
filters.append("".join(f"[v{i}]" for i in range(1,len(clips)+1))+f"amix=inputs={len(clips)}:normalize=0:dropout_transition=0,apad=whole_dur=48,atrim=duration=48,alimiter=limit=0.9[a]")
cmd+=["-filter_complex",";".join(filters),"-map","0:v:0","-map","[a]","-c:v","copy","-c:a","aac","-b:a","160k","-movflags","+faststart","-t","48",str(out/"Start_With_Nothing.mp4")]
subprocess.run(cmd,check=True)
