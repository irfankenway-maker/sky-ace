"""Composes the orchestral score as MIDI and renders it with FluidSynth and the FluidR3 soundfont (MIT licence).
Usage: python tools/music.py SOUNDFONT.sf2"""
import os, subprocess, sys, random
import mido
SF = sys.argv[1]; OUT = os.path.join(os.path.dirname(__file__), '../public/audio'); T = 480; random.seed(4)
# name: (program, channel, pan, volume)
INS = dict(vln=(48, 0, 40, 92), vln2=(49, 1, 78, 84), vc=(42, 2, 84, 104), cb=(43, 3, 90, 108), horn=(60, 4, 44, 118), tpt=(56, 5, 78, 88), tbn=(57, 6, 84, 106), choir=(52, 7, 64, 92), timp=(47, 8, 60, 118), harp=(46, 10, 34, 84), trem=(44, 11, 64, 82), brass=(61, 12, 70, 98), flute=(73, 13, 56, 76), tuba=(58, 14, 88, 104), taiko=(116, 15, 64, 122))
N = {n: i for i, n in enumerate(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'])}
def m(s): return N[s[:-1]] + 12 * (int(s[-1]) + 1)
class Score:
    def __init__(s, bpm): s.bpm = bpm; s.ev = []
    def n(s, ins, t, d, p, v=90):
        ch = INS[ins][1]; j = random.randint(0, 9); p = m(p) if isinstance(p, str) else p; v = max(1, min(127, int(v + random.randint(-6, 6))))
        s.ev += [(int(t * T) + j, 1, ch, p, v), (int((t + d) * T) - 6 + j, 0, ch, p, 0)]
    def drum(s, t, p, v): s.ev += [(int(t * T), 1, 9, p, v), (int(t * T) + 200, 0, 9, p, 0)]
    def render(s, name, beats, loop=True, rate='72k'):
        ev = list(s.ev)
        if loop: ev += [(a + int(beats * T), *r) for a, *r in s.ev]
        mf = mido.MidiFile(ticks_per_beat=T); tr = mido.MidiTrack(); mf.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(s.bpm)))
        for p, c, pan, vol in INS.values():
            tr.append(mido.Message('program_change', channel=c, program=p)); tr.append(mido.Message('control_change', channel=c, control=10, value=pan)); tr.append(mido.Message('control_change', channel=c, control=7, value=vol)); tr.append(mido.Message('control_change', channel=c, control=91, value=70))
        tr.append(mido.Message('program_change', channel=9, program=48)); last = 0
        for a, on, c, p, v in sorted(ev, key=lambda e: (e[0], e[1])): tr.append(mido.Message('note_on' if on else 'note_off', channel=c, note=p, velocity=v, time=a - last)); last = a
        mf.save('/tmp/s.mid'); L = beats * 60 / s.bpm
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', '.55', '-r', '48000', '-o', 'synth.reverb.room-size=0.82', '-o', 'synth.reverb.level=0.75', '-o', 'synth.reverb.width=1.0', '-F', '/tmp/s.wav', SF, '/tmp/s.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        # a loop is cut from the second pass, so its start already carries the reverb of its end
        cut = ['-ss', f'{L:.5f}', '-t', f'{L:.5f}'] if loop else ['-t', f'{L + 3:.3f}']
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/s.wav', *cut, '-af', 'highpass=f=32,acompressor=threshold=-16dB:ratio=2.2:attack=25:release=220:makeup=2,volume=2dB,alimiter=limit=0.89:level=false' + ('' if loop else f',afade=t=out:st={L + 1:.2f}:d=2'), '-c:a', 'libopus', '-b:a', rate, f'{OUT}/{name}.ogg'], check=True); print(name, round(L, 1), 's')

CH = {'Dm': ('D', 'F', 'A'), 'Bb': ('Bb', 'D', 'F'), 'F': ('F', 'A', 'C'), 'C': ('C', 'E', 'G'), 'Gm': ('G', 'Bb', 'D'), 'A': ('A', 'Db', 'E'), 'D': ('D', 'Gb', 'A'), 'G': ('G', 'B', 'D'), 'Eb': ('Eb', 'G', 'Bb'), 'Cm': ('C', 'Eb', 'G'), 'Ab': ('Ab', 'C', 'Eb'), 'Fm': ('F', 'Ab', 'C'), 'Db': ('Db', 'F', 'Ab')}
def tri(c, lo):   # chord tones upwards from a floor note
    r = [N[x] for x in CH[c]]; return sorted(p for p in range(lo, lo + 24) if p % 12 in r)
def low(c, o=2): p = N[CH[c][0]] + 12 * (o + 1); return p if p <= m(f'Ab{o}') else p - 12
def line(s, ins, t, txt, v=100, oct=0, legato=1.0):
    for w in txt.split():
        p, d = w.split(':'); d = float(d)
        if p != '-':
            for i in ins: s.n(i, t, d * legato, m(p) + 12 * oct, v)
        t += d
THEME = 'D4:2 A4:2 Bb4:3 A4:1 A4:2 F4:1 G4:1 G4:3 E4:1 F4:2 D5:2 D5:3 C5:1 Bb4:2 G4:1 Bb4:1 A4:4'; TCH = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A']
BRIDGE = 'D5:2 F5:2 E5:3 C5:1 D5:1 C5:1 A4:2 A4:4 D5:2 F5:2 G5:3 E5:1 F5:2 E5:2 Db5:4'; BCH = ['Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'F', 'A']

def menu():
    s = Score(76); bars = TCH + BCH
    for b, c in enumerate(bars):
        t = b * 4; full = b >= 8; q = tri(c, m('A3'))
        for p in q[:4]: s.n('vln', t, 4.1, p, 58 + 14 * full); s.n('choir', t, 4.1, p - 12 * (b < 4), 44 + 22 * full)
        s.n('cb', t, 4, low(c, 1), 84); s.n('vc', t, 4, low(c), 80)
        h = tri(c, m('D4')); [s.n('harp', t + i * .5, 1.5, h[[0, 2, 4, 5, 4, 2, 3, 1][i] % len(h)], 62) for i in range(8)]
        if full: s.n('timp', t, 1.5, low(c), 78); [s.n('tbn', t, 3.9, p, 62) for p in tri(c, m('F3'))[:3]]
    line(s, ['horn'], 0, THEME, 84); line(s, ['horn', 'vln2'], 32, BRIDGE, 92); line(s, ['tpt'], 32, BRIDGE, 56); [s.drum(31.5 + i * .125, 59 if i % 2 else 49, 30 + i * 8) for i in range(1)]; s.drum(32, 49, 88)
    s.render('menu', len(bars) * 4)

def battle():
    s = Score(144); form = [(TCH, None, 0), (TCH, THEME, 1), (BCH, BRIDGE, 2), (TCH, THEME, 3)]; t0 = 0
    pat = [0, 0, 1, 0, 2, 0, 1, 0]
    for chords, mel, lv in form:
        for b, c in enumerate(chords):
            t = t0 + b * 4; r = low(c); q = tri(c, m('D4')); o = [r + 12, r + 24, tri(c, r + 13)[1]]
            for i in range(8): a = i % 8 in (0, 3, 6); s.n('vc', t + i * .5, .3, o[pat[i]], 112 if a else 84); s.n('cb', t + i * .5, .3, r, 108 if a else 72)
            for i in range(16):
                if lv: s.n('vln', t + i * .25, .2, q[[0, 1, 2, 1, 3, 2, 1, 2][i % 8]] + 12 * (lv == 3), 88 if i % 4 == 0 else 62)
            for x, v in ((0, 116), (1.5, 96), (3, 104)) if lv else ((0, 108), (3, 84)): s.n('taiko', t + x, .5, 45, v); s.n('timp', t + x, .5, r, v - 8)
            if lv >= 1: [s.drum(t + x, 38, v) for x, v in ((1, 58), (2.5, 42), (2.75, 48), (3, 66))]
            if lv != 0: [s.n('tbn', t + x, d, p, 92) for x, d in ((0, .6), (1.5, .4), (3, .6)) for p in tri(c, m('A2'))[:3]]; s.n('tuba', t, 1.2, r - 12 if r > 36 else r, 100)
            if lv == 2: [s.n('choir', t, 4, p, 96) for p in q[:4]]
            if lv == 0: [s.n('trem', t, 4, p, 50 + b * 7) for p in q[:3]]
        if mel:
            line(s, ['horn', 'brass'] if lv != 2 else ['horn', 'vln2', 'tpt'], t0, mel, 112); 
            if lv == 3: line(s, ['tpt'], t0, mel, 98, 0); line(s, ['vln2'], t0, mel, 96, 1)
        else: line(s, ['horn'], t0 + 16, 'D4:3 E4:1 F4:3 D4:1 G4:3 F4:1 E4:4', 98)
        s.drum(t0, 49, 104); [s.drum(t0 + 30 + i * .25, 38, 40 + i * 9) for i in range(8)]; t0 += 32
    s.render('battle', t0)

def boss():
    s = Score(156); A = ['Cm', 'Cm', 'Db', 'Cm', 'Ab', 'Fm', 'Db', 'G']; B = ['Fm', 'Cm', 'Db', 'Ab', 'Fm', 'Cm', 'Db', 'G']
    M1 = 'C4:3 Db4:1 C4:2 G4:2 Ab4:3 F4:1 G4:4 Eb5:2 C5:2 Ab4:3 F4:1 F4:2 Ab4:2 G4:4'; M2 = 'C5:2 Ab4:2 G4:3 Eb4:1 F4:2 Ab4:2 C5:4 Db5:2 C5:2 Eb5:3 C5:1 Db5:2 F5:2 D5:4'; t0 = 0
    for chords, mel, lv in ((A, None, 0), (A, M1, 1), (B, M2, 2), (A, M1, 3)):
        for b, c in enumerate(chords):
            t = t0 + b * 4; r = low(c); q = tri(c, m('C4'))
            for i, p in enumerate([r, r, r + 12, r, r + 1, r, r + 12, r]): s.n('vc', t + i * .5, .3, p + 12, 114 if i % 3 == 0 else 86); s.n('cb', t + i * .5, .3, p, 104); s.n('tbn', t + i * .5, .25, p + 12, 78) if i in (0, 3, 6) else 0
            for x, v in ((0, 122), (.75, 88), (1.5, 108), (2.5, 92), (3, 116), (3.5, 96)): s.n('taiko', t + x, .5, 43, v)
            s.n('timp', t, .6, r, 112); s.n('timp', t + 3, .6, r, 100); s.n('tuba', t, 3.6, r, 96)
            if lv: [s.n('choir', t, 3.9, p, 108) for p in q[:4]]; [s.n('vln', t + i * .25, .2, q[[2, 1, 0, 1][i % 4]] + 12, 84 if i % 4 == 0 else 60) for i in range(16)]
            else: [s.n('trem', t, 4, p, 60 + 5 * b) for p in q[:3]]
            if lv > 1: [s.drum(t + x, 38, 64) for x in (1, 3, 3.5)]
        if mel: line(s, ['brass', 'horn'], t0, mel, 116); line(s, ['tpt'] if lv > 1 else ['tbn'], t0, mel, 92, 0 if lv > 1 else -1)
        s.drum(t0, 49, 112); s.drum(t0 + 16, 49, 80); [s.drum(t0 + 30 + i * .25, 38, 44 + i * 9) for i in range(8)]; t0 += 32
    s.render('boss', t0)

def win():
    s = Score(104)
    for b, c in enumerate(['Bb', 'C', 'D', 'D']):
        for p in tri(c, m('D4'))[:4]: s.n('vln', b * 4, 4, p, 92); s.n('choir', b * 4, 4, p, 88); s.n('tbn', b * 4, 4, p - 12, 86)
        s.n('cb', b * 4, 4, low(c, 1), 104); s.n('tuba', b * 4, 4, low(c), 90); s.n('timp', b * 4, 1, low(c), 110)
    line(s, ['horn', 'tpt', 'brass'], 0, 'D4:1 F4:1 Bb4:2 G4:1 C5:1 E5:2 D5:1 A4:1 D5:1 E5:1 Gb5:4', 108); s.drum(0, 49, 100); s.drum(8, 49, 116); s.render('win', 16, False)
def lose():
    s = Score(66)
    for b, c in enumerate(['Gm', 'Dm']):
        for p in tri(c, m('G3'))[:4]: s.n('vln', b * 4, 4, p, 66)
        s.n('cb', b * 4, 4, low(c, 1), 88); s.n('timp', b * 4, 1, low(c), 66)
    line(s, ['horn'], 0, 'D4:2 Bb3:1 G3:1 A3:4', 82); s.render('lose', 8, False)
if __name__ == '__main__':
    for f in (menu, battle, boss, win, lose): f()
