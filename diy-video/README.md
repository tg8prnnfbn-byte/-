# DIY-відео: довге відео + 10 Shorts з англійськими субтитрами

Сценарій → англійська озвучка (Kokoro, офлайн, безкоштовно) → субтитри →
довге відео 16:9 → 10 вертикальних Shorts 9:16.

## Файли
- `script.json` — сценарій англійською (10 уроків; кожен урок = один Short).
- `tts.py` — озвучка + таймінги субтитрів.
- `make_video.py` — монтаж довгого відео й Shorts.
- `youtube_description.md` — готові назви, опис, теги.

## Запуск
```bash
pip install kokoro-onnx soundfile
mkdir -p models && cd models
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
cd ..
python3 tts.py script.json models build/audio 0.85
python3 make_video.py --script script.json --audio build/audio --out output
# з власними кліпами замість анімованого фону:
python3 make_video.py --script script.json --audio build/audio --out output --clips my_clips
```

`--clips` — будь-яка папка з відео (mp4/webm/mov). Кліпи нарізаються по 5 с
і підставляються фоном; субтитри тоді йдуть унизу.

Голоси Kokoro: `am_michael`, `am_adam`, `af_heart`, `af_bella` тощо — поле `voice` у `script.json`.
Модель Kokoro має ліцензію Apache 2.0 (можна для монетизованих відео).
