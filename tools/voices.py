"""Turns recorded radio lines into the game's files: trims silence, adds a light radio sound and evens out the level.
The lines are recorded with Eleven v4, one file per line, with the acting notes in tools/direction.txt.
Usage: node tools/lines.mjs | python3 tools/voices.py RECORDINGS_DIR   (files named KEY.mp3)"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
src = sys.argv[1]; out = os.path.join(os.path.dirname(__file__), '../public/audio/radio'); os.makedirs(out, exist_ok=True)
TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse'
RADIO = 'highpass=f=300,lowpass=f=4200,acompressor=threshold=-22dB:ratio=3.5:attack=8:release=120:makeup=5,asoftclip=type=tanh'
MAGPIE = 'highpass=f=180,lowpass=f=6500,aecho=0.85:0.5:55|110:0.28|0.14,acompressor=threshold=-22dB:ratio=3:makeup=4'
def level(p): return float(re.findall(r'mean_volume: (-?[\d.]+)', subprocess.run(['ffmpeg', '-hide_banner', '-i', p, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
def make(l):
    a, t, p = f"{src}/{l['key']}.mp3", f"/tmp/{l['key']}.wav", f"{out}/{l['key']}.ogg"; ghost = l['who'] == 'Magpie'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', a, '-f', 'lavfi', '-i', f'anoisesrc=color=white:amplitude={.001 if ghost else .005}:r=48000', '-filter_complex', f'[0:a]aformat=sample_rates=48000:channel_layouts=mono,{TRIM}[v];[v][1:a]amix=inputs=2:duration=first:normalize=0,{MAGPIE if ghost else RADIO}', '-ac', '1', t], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', t, '-af', f'volume={-17.5 - level(t):.2f}dB,alimiter=limit=0.9:attack=2:release=60:level=false', '-c:a', 'libopus', '-b:a', '40k', p], check=True); os.remove(t)
lines = json.load(sys.stdin)
with ThreadPoolExecutor(4) as ex: list(ex.map(make, lines))
keep = {l['key'] + '.ogg' for l in lines}
for f in os.listdir(out):
    if f not in keep: os.remove(f'{out}/{f}')
print(len(keep), 'lines')
