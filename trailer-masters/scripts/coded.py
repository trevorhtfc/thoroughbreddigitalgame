# The numbered copy of the film: each clip's code top left and a clock top right, from profile_sheet.SECTIONS.  python3 coded.py
import subprocess, sys
sys.argv = ["x"]
import profile_sheet as P
FONT = subprocess.run(["fc-match", "-f", "%{file}", "DejaVu Sans:bold"], capture_output=True, text=True).stdout
f = []
for code, title, rows in P.SECTIONS:
    for i, r in enumerate(rows):
        f.append(f"drawtext=fontfile={FONT}:text='{code}.{i + 1}':x=24:y=24:fontsize=40:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=10:enable='between(t,{r[0]:.3f},{r[1] - 0.001:.3f})'")
f.append(f"drawtext=fontfile={FONT}:text='%{{pts\\:gmtime\\:0\\:%M\\\\\\:%S}}':x=w-tw-24:y=24:fontsize=32:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=10")
open("/tmp/coded.txt", "w").write(",\n".join(f))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "web/story26.mp4", "-filter_complex_script", "/tmp/coded.txt", "-c:v", "libx264", "-preset", "veryfast", "-b:v", "650k", "-maxrate", "900k", "-bufsize", "1800k",
                "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", "web/_coded.mp4"], check=True)
import os; os.replace("web/_coded.mp4", "web/story26_coded.mp4"); print("coded", os.path.getsize("web/story26_coded.mp4") / 1e6)
