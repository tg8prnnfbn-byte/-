"""Озвучка сценарію англійською (Kokoro, офлайн) + таймінги субтитрів.

Використання: python3 tts.py script.json models_dir out_dir [speed]
Для кожного сегмента створює seg_XX.wav і seg_XX.json зі списком
субтитрів [{start, end, text}] (секунди від початку сегмента).
"""
import json, re, sys, os
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

script, models, out = sys.argv[1:4]
speed = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
os.makedirs(out, exist_ok=True)
cfg = json.load(open(script))
k = Kokoro(os.path.join(models, 'kokoro-v1.0.onnx'), os.path.join(models, 'voices-v1.0.bin'))
PAUSE = 0.25  # пауза між реченнями, с

def chunks(sentence, max_words=6):
    """Ділить речення на короткі рядки субтитрів (до max_words слів)."""
    w = sentence.split()
    n = max(1, -(-len(w) // max_words))
    size = -(-len(w) // n)
    return [' '.join(w[i:i + size]) for i in range(0, len(w), size)]

for i, seg in enumerate(cfg['segments']):
    sentences = [s for s in re.split(r'(?<=[.!?])\s+', seg['text'].strip()) if s]
    audio, subs, t = [], [], 0.0
    for s in sentences:
        samples, sr = k.create(s, voice=cfg.get('voice', 'am_michael'), speed=speed, lang='en-us')
        dur = len(samples) / sr
        parts = chunks(s)
        total = sum(len(p) for p in parts)
        pt = t
        for p in parts:  # час рядка пропорційний його довжині
            d = dur * len(p) / total
            subs.append({'start': round(pt, 3), 'end': round(pt + d, 3), 'text': p})
            pt += d
        audio += [samples, np.zeros(int(sr * PAUSE), dtype=samples.dtype)]
        t += dur + PAUSE
    sf.write(os.path.join(out, f'seg_{i:02d}.wav'), np.concatenate(audio), sr)
    json.dump(subs, open(os.path.join(out, f'seg_{i:02d}.json'), 'w'), indent=1)
    print(f'seg {i:02d}: {t:5.1f}s  {seg["short_title"]}', flush=True)
