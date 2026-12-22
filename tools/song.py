# Makes public/audio/flight.ogg from the Suno track "Cleared to Engage": python3 tools/song.py track.wav
# Bars 97.0 s and 22.5 s start the same kind of section, so the song goes round that part once more and passes five minutes.
import subprocess, sys, wave
import numpy as np
w = wave.open(sys.argv[1]); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2).astype(np.float64) / 32768
A, B, END, FADE = 97.00065, 22.53261, 243.95, .2
def low(t, n=int(.5 * sr)): i = int(t * sr); return np.abs(x[i - n:i + n].mean(1))
env = lambda t: np.convolve(low(t), np.ones(240) / 240, 'same')
a = env(A); best = max(range(-1200, 1201, 24), key=lambda d: float(np.corrcoef(a, env(B + d / sr))[0, 1])); b = int(B * sr) + best
print(f'bar lines lined up by moving {1000 * best / sr:.1f} ms')
ia, n = int(A * sr), int(FADE * sr); k = np.linspace(0, np.pi / 2, n)[:, None]
y = np.vstack([x[:ia - n], x[ia - n:ia] * np.cos(k) + x[b - n:b] * np.sin(k), x[b:int(END * sr)]]); m = int(.6 * sr); y[-m:] *= np.linspace(1, 0, m)[:, None]
r = lambda t: 20 * np.log10(np.sqrt((y[int(t * sr):int((t + .1) * sr)] ** 2).mean()) + 1e-9); print('level around the join', [round(r(A + d / 10), 1) for d in range(-8, 9)], f'length {len(y) / sr:.1f} s, peak {np.abs(y).max():.2f}')
raw = (np.clip(y, -1, 1) * 32767).astype('<i2').tobytes()
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '2', '-i', '-', '-af', 'volume=5.5dB,alimiter=limit=0.93:attack=3:release=120:level=false', '-c:a', 'libopus', '-b:a', '112k', 'public/audio/flight.ogg'], input=raw, check=True)
