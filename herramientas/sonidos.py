#!/usr/bin/env python3
"""Sonidos de trabajo de Prenzao. Síntesis modal (cómo vibra de verdad un timbre, una tablilla de madera).
Cada sonido significa UNA cosa. Ninguno suena por tocar la pantalla.
  nuevo      timbre de mostrador, doble golpe: entró un pedido (cocina). Agudo a propósito: pasa por encima de la campana.
  listo      madera, dos notas que suben: un pedido salió de la cocina (caja).
  domicilio  madera, tres notas iguales: hay un domicilio para llevar.
  cobrado    madera y metal, seco: la plata quedó registrada.
  pendiente  dos golpes graves de madera: algo lleva mucho esperando.
  no         un golpe sordo: eso no se puede.
"""
import numpy as np, wave, subprocess
from pathlib import Path
APP = Path(__file__).resolve().parent.parent
SR = 44100
rng = np.random.default_rng(7)
def modos(f0, razones, amps, t60s, dur, ataque=.0012):
    t = np.arange(int(SR * dur)) / SR
    y = sum(a * np.sin(2 * np.pi * f0 * r * t + rng.uniform(0, 6.28)) * np.exp(-6.91 * t / d) for r, a, d in zip(razones, amps, t60s) if f0 * r < 17000)
    return y * np.minimum(1, t / ataque)
def golpe(dur, f, q=.7):
    n = int(SR * dur); x = rng.standard_normal(n) * np.exp(-np.arange(n) / (SR * dur / 5))
    X = np.fft.rfft(x); fr = np.fft.rfftfreq(n, 1 / SR); return np.fft.irfft(X * np.exp(-((np.log2(np.maximum(fr, 1) / f)) / q) ** 2), n)
def timbre(f=2093):  # casquete de latón: parciales inarmónicos con batimiento leve
    y = modos(f, [1, 1.004, 2.71, 2.722, 5.18, 8.3], [1, .6, .5, .28, .22, .08], [1.5, 1.35, .75, .7, .32, .15], 1.9)
    g = golpe(.012, 5200); y[:len(g)] += .35 * g; return y
def madera(f, t=.42):  # tablilla de marimba: 1 : 3.93 : 9.6
    y = modos(f, [1, 3.93, 9.6], [1, .26, .07], [t, t * .28, t * .1], t * 2.1, .0018)
    g = golpe(.016, 1500); y[:len(g)] += .22 * g; return y
def armar(dur, *partes):
    y = np.zeros(int(SR * dur))
    for t0, s, g in partes:
        i = int(SR * t0); s = s[:len(y) - i]; y[i:i + len(s)] += g * s
    return y
def sala(y, humedo=.10, t60=.32):  # un local pequeño, no una catedral
    n = int(SR * t60); ir = rng.standard_normal(n) * np.exp(-6.91 * np.arange(n) / n)
    k = np.ones(9) / 9; ir = np.convolve(ir, k, 'same'); ir /= np.sqrt((ir ** 2).sum())
    N = len(y) + n; w = np.fft.irfft(np.fft.rfft(y, N) * np.fft.rfft(ir, N), N)
    return np.pad(y, (0, n)) + humedo * w
def guardar(nombre, y, pico):
    y = sala(y); m = max(1, int(SR * .06)); y[-m:] *= np.linspace(1, 0, m)
    y = y / np.abs(y).max() * pico; b = (y * 32767).astype('<i2').tobytes(); r = Path(f'/tmp/{nombre}.wav')
    with wave.open(str(r), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(b)
    d = APP / 'public/sonidos'; d.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(r), '-ac', '1', '-b:a', '96k', str(d / f'{nombre}.mp3')], check=True); return r
G5, C6, E5, C5, G4, C4 = 783.99, 1046.5, 659.26, 523.25, 392.0, 261.63
rs = {
 'nuevo': guardar('nuevo', armar(2.2, (0, timbre(), 1), (.21, timbre(), .92)), .95),
 'listo': guardar('listo', armar(1.1, (0, madera(G5), .9), (.13, madera(C6, .55), 1)), .8),
 'domicilio': guardar('domicilio', armar(1.2, (0, madera(E5), .9), (.15, madera(E5), .9), (.30, madera(E5, .55), 1)), .85),
 'cobrado': guardar('cobrado', armar(1.0, (0, madera(C5, .25), .9), (.075, timbre(3136)[:int(SR * .7)] * np.exp(-np.arange(int(SR * .7)) / (SR * .16)), .4)), .7),
 'pendiente': guardar('pendiente', armar(1.0, (0, madera(G4, .4), 1), (.24, madera(G4, .4), .95)), .85),
 'no': guardar('no', armar(.4, (0, madera(C4 * .75, .14), 1)), .6),
}
raw = APP / 'android/app/src/main/res/raw'
for o, n in (('nuevo', 'pedido_nuevo'), ('listo', 'pedido_listo'), ('pendiente', 'cobro_pendiente')): (raw / f'{n}.wav').write_bytes(rs[o].read_bytes())
for v in ('campana.wav', 'cobro.wav'): (raw / v).unlink(missing_ok=True)
