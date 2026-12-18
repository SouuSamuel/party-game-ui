"""Original sound effects for GroupGames, synthesized from scratch (no samples). CC0 by construction."""
import numpy as np, wave, sys, os
SR = 44100
rng = np.random.default_rng(7)

def t(d): return np.arange(int(SR*d))/SR
def env(n, a=0.002, d=0.2, curve=1.0):
    x = np.arange(n)/SR
    att = np.clip(x/a, 0, 1) if a > 0 else np.ones(n)
    return att*np.exp(-x/d)**curve
def place(buf, sig, at):
    i = int(at*SR); end = min(len(buf), i+len(sig)); buf[i:end] += sig[:end-i]; return buf
def silence(d): return np.zeros(int(SR*d))
def lp(x, cutoff):
    # one-pole lowpass, cutoff may be array
    a = np.exp(-2*np.pi*np.asarray(cutoff, float)/SR) * np.ones(len(x))
    y = np.zeros_like(x); s = 0.0
    for i in range(len(x)):
        s = (1-a[i])*x[i] + a[i]*s; y[i] = s
    return y
def hp(x, cutoff): return x - lp(x, cutoff)
def reverb(x, mix=0.18, size=1.0):
    out = np.concatenate([x, silence(0.6*size)])
    wet = np.zeros_like(out)
    for dly, g in [(0.0297,0.72),(0.0371,0.70),(0.0411,0.68),(0.0437,0.66)]:
        d = int(dly*SR*size); y = out.copy()
        for i in range(d, len(y)): y[i] += g*y[i-d]
        wet += y
    wet = lp(wet/4, 5000)
    return out*(1-mix) + wet*mix
def finish(x, peak=0.89):
    x = np.tanh(x*1.2)/np.tanh(1.2)
    # trim trailing silence
    idx = np.where(np.abs(x) > 1e-3)[0]
    x = x[:idx[-1]+int(0.02*SR)] if len(idx) else x
    fade = min(len(x), int(0.015*SR)); x[-fade:] *= np.linspace(1,0,fade)
    return x/np.max(np.abs(x))*peak
def note(n): return 440*2**((n-69)/12)

# ---------- voices ----------
def mallet(f, d=0.35, bright=1.0):
    x = t(d)
    s = np.sin(2*np.pi*f*x)*env(len(x),0.001,d*0.45)
    s += 0.35*bright*np.sin(2*np.pi*f*3.99*x)*env(len(x),0.001,d*0.08)
    s += 0.15*bright*np.sin(2*np.pi*f*9.2*x)*env(len(x),0.0005,d*0.03)
    return s
def bell(f, d=0.9):
    x = t(d); s = np.zeros(len(x))
    for r, a, dd in [(1,1,0.5),(2.0,0.45,0.32),(3.01,0.25,0.18),(4.17,0.18,0.1),(5.43,0.08,0.06)]:
        s += a*np.sin(2*np.pi*f*r*x)*env(len(x),0.001,d*dd)
    return s
def pluck(f, d=0.4):
    x = t(d)
    mod = np.sin(2*np.pi*f*2*x)*3*env(len(x),0,0.05)
    return np.sin(2*np.pi*f*x + mod)*env(len(x),0.001,d*0.3)
def bubble(f0, f1, d=0.12):
    x = t(d); f = f0*(f1/f0)**(x/d)
    ph = 2*np.pi*np.cumsum(f)/SR
    return np.sin(ph)*env(len(x),0.002,d*0.4)
def noise(d): return rng.standard_normal(int(SR*d))
def square(f, d, duty=0.5):
    x = t(d); ph = (f*x) % 1.0
    return np.where(ph < duty, 1.0, -1.0)
def tri(f, d):
    x = t(d); ph = (f*x) % 1.0
    return 4*np.abs(ph-0.5)-1

# ================= PACK POP (soft, rounded, marimba/bubble) =================
def pop_tap():
    s = bubble(1500, 900, 0.04)*0.9
    c = hp(noise(0.006),3000)*env(int(SR*0.006),0,0.002)*0.25
    return finish(place(np.concatenate([s, silence(0.02)]), c, 0), 0.6)
def pop_select():
    b = silence(0.25); place(b, bubble(900,1300,0.06), 0); place(b, bubble(1300,1900,0.07), 0.055)
    return finish(reverb(b,0.12), 0.65)
def pop_start():
    b = silence(0.7)
    for i,n in enumerate([72,76,79,84]): place(b, mallet(note(n),0.45)*(0.8+0.1*i), i*0.075)
    return finish(reverb(b,0.2))
def pop_correct():
    b = silence(0.9); place(b, bell(note(88),0.7)*0.8, 0); place(b, bell(note(95),0.8), 0.09)
    return finish(reverb(b,0.22))
def pop_wrong():
    b = silence(0.6)
    for i,(f0,f1) in enumerate([(330,300),(247,200)]):
        x = t(0.22); f = f0*(f1/f0)**(x/0.22); ph = 2*np.pi*np.cumsum(f)/SR
        s = (np.sin(ph)+0.3*np.sin(2*ph))*env(len(x),0.005,0.12)
        place(b, lp(s,1800), i*0.14)
    return finish(reverb(b,0.12), 0.8)
def pop_tick():
    x = t(0.05); s = np.sin(2*np.pi*1850*x)*env(len(x),0,0.008) + 0.5*np.sin(2*np.pi*2750*x)*env(len(x),0,0.004)
    return finish(s, 0.55)
def pop_tick_final():
    x = t(0.08); s = np.sin(2*np.pi*2350*x)*env(len(x),0,0.014) + 0.5*np.sin(2*np.pi*3500*x)*env(len(x),0,0.006)
    return finish(s, 0.7)
def pop_time_up():
    d = 0.75; x = t(d); s = np.zeros(len(x))
    for f in [note(55), note(55)*1.007, note(58), note(62)*0.996]:
        ph = (f*x) % 1.0; s += (2*ph-1)
    s = lp(s*env(len(x),0.01,0.4), 1400)
    b = silence(1.0); place(b, s, 0)
    place(b, bell(note(79),0.6)*0.15, 0)
    return finish(reverb(b,0.15), 0.85)
def pop_turn():
    d = 0.32; n = noise(d); x = t(d)
    sweep = lp(n, 400+3000*np.sin(np.pi*x/d)**2)*np.sin(np.pi*x/d)**2*0.6
    b = silence(0.6); place(b, sweep, 0); place(b, pluck(note(79),0.35)*0.7, 0.2); place(b, pluck(note(84),0.35)*0.6, 0.27)
    return finish(reverb(b,0.18), 0.8)
def pop_reveal():
    d = 0.55; x = t(d); n = noise(d)
    sweep = lp(n, 300+6000*(x/d)**2)*(x/d)**1.5*0.5
    b = silence(1.4); place(b, sweep, 0)
    for i,nn in enumerate([84,88,91,96]): place(b, bell(note(nn),0.6)*0.5, d-0.02+i*0.045)
    return finish(reverb(b,0.28))
def pop_victory():
    b = silence(2.4)
    seq = [(72,0),(76,0.11),(79,0.22),(84,0.36)]
    for n,at in seq: place(b, mallet(note(n),0.5), at)
    for n in [72,76,79,84,88]: place(b, bell(note(n),1.6)*0.35, 0.52)
    place(b, pluck(note(48),1.2)*0.6, 0.52)
    for i in range(6): place(b, bell(note(96+[0,4,7,12,7,4][i]),0.3)*0.12, 0.7+i*0.06)
    return finish(reverb(b,0.3,1.2))
def pop_splash():
    b = silence(1.6)
    for i,at in enumerate([0.0,0.06,0.11,0.19]):  # dice rattle
        c = lp(hp(noise(0.03),800),4000)*env(int(SR*0.03),0,0.006)*(0.5+0.1*i)
        place(b, c, at); place(b, bubble(700+i*90,600,0.03)*0.3, at)
    place(b, bubble(300,1400,0.14)*1.0, 0.28)             # pop
    for i,n in enumerate([79,84,88]): place(b, bell(note(n),0.9)*0.45, 0.62+i*0.05)  # lock chime
    return finish(reverb(b,0.25), 0.75)

# ================= PACK ARCADE (chiptune) =================
def chip(f, d, duty=0.25, decay=None):
    s = square(f,d,duty)*(env(int(SR*d),0.001,decay) if decay else np.ones(int(SR*d)))
    return lp(s, 6000)*0.5
def arc_seq(notes, step, d=None, duty=0.25, decay=0.08):
    b = silence(step*len(notes)+0.3)
    for i,n in enumerate(notes): place(b, chip(note(n), d or step, duty, decay), i*step)
    return b
def arc_tap(): return finish(chip(1400,0.025,0.5,0.01), 0.45)
def arc_select(): return finish(arc_seq([84,91],0.045,decay=0.04),0.55)
def arc_start(): return finish(arc_seq([72,76,79,84],0.07,decay=0.1),0.75)
def arc_correct(): return finish(arc_seq([88,95],0.08,d=0.2,duty=0.125,decay=0.12),0.75)
def arc_wrong():
    d=0.35; x=t(d); f=300*(120/300)**(x/d); ph=(np.cumsum(f)/SR)%1
    return finish(lp(np.where(ph<0.5,1.,-1.)*env(len(x),0.002,0.2),3000),0.7)
def arc_tick(): return finish(lp(hp(noise(0.02),2000),8000)*env(int(SR*0.02),0,0.004),0.5)
def arc_tick_final(): return finish(chip(1760,0.05,0.5,0.015),0.55)
def arc_time_up():
    b = silence(0.9)
    for i in range(3): place(b, chip(note(52),0.18,0.5,0.15)+chip(note(53),0.18,0.5,0.15), i*0.2)
    return finish(b,0.8)
def arc_turn(): return finish(arc_seq([79,84,79,91],0.045,decay=0.05),0.6)
def arc_reveal():
    b = silence(1.0); x=t(0.4); f=200*(2000/200)**(x/0.4); ph=(np.cumsum(f)/SR)%1
    place(b, lp(np.where(ph<0.25,1.,-1.),5000)*0.35*(x/0.4), 0)
    place(b, arc_seq([84,88,91,96],0.05,decay=0.1), 0.4)
    return finish(b,0.75)
def arc_victory():
    b = silence(1.8)
    place(b, arc_seq([72,76,79,84,79,84],0.09,decay=0.08), 0)
    place(b, chip(note(88),0.7,0.125,0.35)+chip(note(84),0.7,0.25,0.35)+tri(note(48),0.7)*0.4*env(int(SR*0.7),0.001,0.3), 0.56)
    return finish(b,0.85)
def arc_splash():
    b = silence(1.3)
    for i in range(4): place(b, arc_tick()*0.6, i*0.06)
    x=t(0.12); f=300*(1500/300)**(x/0.12); ph=(np.cumsum(f)/SR)%1
    place(b, lp(np.where(ph<0.5,1.,-1.),5000)*0.4*env(len(x),0.002,0.06), 0.28)
    place(b, arc_seq([79,84,91],0.06,decay=0.12), 0.62)
    return finish(b,0.7)


# ================= PACK SOFT (gentle: sine/marimba only, low-passed, slow attack, short) =================
def soft_tone(f, d, a=0.006, decay=None):
    x = t(d); s = np.sin(2*np.pi*f*x) + 0.12*np.sin(2*np.pi*f*2*x)
    return s*env(len(x), a, decay or d*0.35)
def soft_mallet(f, d=0.3):
    x = t(d)
    s = np.sin(2*np.pi*f*x)*env(len(x),0.004,d*0.4) + 0.12*np.sin(2*np.pi*f*3.99*x)*env(len(x),0.003,d*0.06)
    return lp(s, 2600)
def soft_seq(notes, step, d=0.3, gain=1.0):
    b = silence(step*len(notes)+d)
    for i,n in enumerate(notes): place(b, soft_mallet(note(n), d)*gain, i*step)
    return b
def soft_tap(): return finish(lp(soft_tone(520,0.05,0.004,0.012),1500), 0.22)
def soft_select(): return finish(soft_seq([72,79],0.06,0.18), 0.35)
def soft_start(): return finish(reverb(soft_seq([67,72,76],0.09,0.35),0.15), 0.5)
def soft_correct(): return finish(reverb(soft_seq([76,83],0.09,0.4),0.18), 0.55)
def soft_wrong():
    b = silence(0.5)
    for i,n in enumerate([60,55]): place(b, lp(soft_tone(note(n),0.25,0.008,0.09),1200), i*0.13)
    return finish(b, 0.5)
def soft_tick(): return finish(lp(soft_tone(880,0.04,0.002,0.008),2500), 0.2)
def soft_tick_final(): return finish(lp(soft_tone(1046,0.05,0.002,0.012),2800), 0.28)
def soft_time_up():
    b = silence(0.9)
    for i,n in enumerate([69,65]): place(b, soft_mallet(note(n),0.5), i*0.18)
    return finish(reverb(b,0.15), 0.55)
def soft_turn(): return finish(soft_seq([72,76],0.08,0.25), 0.4)
def soft_reveal(): return finish(reverb(soft_seq([67,71,74,79],0.07,0.4,0.8),0.2), 0.55)
def soft_victory():
    b = silence(1.6)
    place(b, soft_seq([67,72,76,79],0.11,0.4), 0)
    for n in [72,76,79]: place(b, soft_mallet(note(n),0.9)*0.4, 0.46)
    return finish(reverb(b,0.22), 0.6)
def soft_splash(): return finish(reverb(soft_seq([72,76,79],0.08,0.45),0.2), 0.45)

NAMES = ['tap','select','start','correct','wrong','tick','tick_final','time_up','turn','reveal','victory','splash']
PACKS = {'pop': globals(), 'arcade': globals()}
def write(path, x):
    pcm = (np.clip(x,-1,1)*32767).astype('<i2')
    with wave.open(path,'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
if __name__ == '__main__':
    out = sys.argv[1]
    for pack, prefix in [('pop','pop_'),('arcade','arc_'),('soft','soft_')]:
        os.makedirs(f'{out}/{pack}', exist_ok=True)
        for n in NAMES:
            x = globals()[prefix+n](); write(f'{out}/{pack}/{n}.wav', x)
            print(pack, n, f'{len(x)/SR:.2f}s')
