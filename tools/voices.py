"""Records every radio line in src/campaign.js with the Kokoro speech model, then adds a radio effect.
Needs: pip install kokoro-onnx soundfile, the model files from the kokoro-onnx GitHub releases, and ffmpeg.
Usage: node tools/lines.mjs | python tools/voices.py MODEL_DIR"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
d = sys.argv[1]; out = os.path.join(os.path.dirname(__file__), '../public/audio/radio'); os.makedirs(out, exist_ok=True)
k = Kokoro(f'{d}/kokoro.onnx', f'{d}/voices.bin')
CAST = {'Sable': ('bf_emma', 1.12, 'en-gb'), 'Rook': ('am_michael', 1.06, 'en-us'), 'Juno': ('af_nova', 1.16, 'en-us'), 'Brick': ('am_onyx', 1.08, 'en-us'), 'Magpie': ('af_nicole', 1.0, 'en-us')}
FX = 'highpass=f=380,lowpass=f=3300,acompressor=threshold=-24dB:ratio=6:makeup=9,asoftclip=type=tanh,loudnorm=I=-17:TP=-2'
GHOST = 'highpass=f=240,lowpass=f=5200,aecho=0.8:0.5:46|92:0.35|0.2,vibrato=f=5:d=0.12'
rng = np.random.default_rng(1); keep = set()
for l in json.load(sys.stdin):
    keep.add(l['key'] + '.ogg'); p = f"{out}/{l['key']}.ogg"
    if os.path.exists(p): continue
    v, s, lang = CAST[l['who']]; a, sr = k.create(l['text'], voice=v, speed=s, lang=lang)
    n = int(.09 * sr); hiss = lambda m, g: rng.normal(0, g, m).astype('float32')
    a = np.concatenate([hiss(n, .05), a + hiss(len(a), .0035 if l['who'] != 'Magpie' else .001), hiss(n, .05)]); sf.write('/tmp/l.wav', a, sr)
    if l['who'] == 'Magpie':   # the echo confuses loudnorm on short lines, so level these by hand
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/l.wav', '-af', GHOST, '/tmp/g.wav'], check=True)
        g, sr = sf.read('/tmp/g.wav'); v = g[int(.15 * sr):-int(.15 * sr)]; g = np.tanh(g * .16 / np.sqrt(np.mean(v ** 2))) * .85; sf.write('/tmp/l.wav', g, sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/l.wav', '-af', 'anull' if l['who'] == 'Magpie' else FX, '-ar', '24000', '-ac', '1', '-c:a', 'libopus', '-b:a', '24k', p], check=True)
for f in os.listdir(out):
    if f not in keep: os.remove(f'{out}/{f}')
print(len(keep), 'lines')
