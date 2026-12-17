"""Монтаж: довге відео 16:9 + Shorts 9:16 з англійськими субтитрами.

Використання:
  python3 make_video.py --script script.json --audio AUDIO_DIR --out OUT_DIR [--clips CLIPS_DIR]

AUDIO_DIR — результат tts.py (seg_XX.wav + seg_XX.json).
CLIPS_DIR — необов'язково: папка з відеокліпами (mp4/webm/ogv/mov).
            Без неї фоном буде анімований градієнт із заголовком.
Результат у OUT_DIR:
  long_video.mp4       — усі сегменти підряд (16:9)
  shorts/short_XX.mp4  — по одному Shorts на сегмент (9:16, до 60 с)
  chapters.txt         — таймкоди розділів для опису на YouTube
"""
import argparse, glob, json, os, subprocess, tempfile

INTRO, TAIL, FPS = 3.0, 1.0, 30
FONT_DIR = '/usr/share/fonts/opentype/inter'
FONT_FILE = os.path.join(FONT_DIR, 'Inter-ExtraBold.otf')
FORMATS = {'16x9': (1920, 1080), '9x16': (1080, 1920)}


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def duration(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                          '-of', 'csv=p=0', path], capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


def ts(t):
    h, m, s = int(t // 3600), int(t % 3600 // 60), t % 60
    return f'{h}:{m:02d}:{s:05.2f}'


def write_ass(path, subs, w, h, offset, center=False):
    vertical = h > w
    size, outline, margin = (78, 6, 560) if vertical else (62, 4, 80)
    align = 2
    if center:  # без кліпів: великі субтитри по центру екрана
        size, align, margin = (104 if vertical else 92), 5, 0
    lines = [
        '[Script Info]', 'ScriptType: v4.00+', f'PlayResX: {w}', f'PlayResY: {h}', 'WrapStyle: 0', '',
        '[V4+ Styles]',
        'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, '
        'Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, '
        'Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
        f'Style: Main,Inter,{size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,'
        f'-1,0,0,0,100,100,0,0,1,{outline},2,{align},80,80,{margin},1', '',
        '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ]
    subs = [dict(s) for s in subs]
    for cur, nxt in zip(subs, subs[1:]):  # без блимання в коротких паузах
        if nxt['start'] - cur['end'] < 0.6:
            cur['end'] = nxt['start']
    for s in subs:
        lines.append(f'Dialogue: 0,{ts(s["start"] + offset)},{ts(s["end"] + offset)},Main,,0,0,0,,{s["text"]}')
    open(path, 'w').write('\n'.join(lines) + '\n')


def background_inputs(clips, state, total, w, h, piece=5.0):
    """Вхідні файли та фільтр, що склеюють шматки кліпів по `piece` секунд."""
    args, filt, labels, t, n = [], [], [], 0.0, 0
    while t < total:
        d = min(piece, total - t)
        clip, dur = clips[state['i'] % len(clips)]
        start = state['pos'].get(clip, 0.0)
        if start + d > dur:
            start = 0.0
        state['pos'][clip] = start + d
        state['i'] += 1
        args += ['-ss', f'{start:.2f}', '-t', f'{d:.2f}', '-i', clip]
        filt.append(f'[{n}:v]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},'
                    f'fps={FPS},setsar=1,trim=duration={d:.2f},setpts=PTS-STARTPTS[p{n}]')
        labels.append(f'[p{n}]')
        t += d
        n += 1
    filt.append(f'{"".join(labels)}concat=n={n}:v=1:a=0[bg]')
    return args, filt, n


def render_segment(idx, seg, wav, subs, w, h, clips, state, out_path, tmp):
    total = INTRO + duration(wav) + TAIL
    ass = os.path.join(tmp, f'seg_{idx:02d}_{w}x{h}.ass')
    write_ass(ass, subs, w, h, INTRO, center=not clips)
    title_file = os.path.join(tmp, f'title_{idx:02d}.txt')
    open(title_file, 'w').write(seg['short_title'])
    num_file = os.path.join(tmp, f'num_{idx:02d}.txt')
    open(num_file, 'w').write(f'LESSON {idx + 1}')

    if clips:
        args, filt, n = background_inputs(clips, state, total, w, h)
        bg = '[bg]'
    else:
        args = ['-f', 'lavfi', '-i', f'gradients=s={w}x{h}:c0=0x1e130b:c1=0x6b4423:c2=0x2e1c10:'
                f'nb_colors=3:speed=0.008:d={total:.2f}:r={FPS}']
        filt, n, bg = [], 1, '[0:v]'

    vertical = h > w
    tsize, nsize = (88, 48) if vertical else (96, 44)
    fade = f"if(lt(t,{INTRO - 0.5}),1,max(0,({INTRO}-t)/0.5))"
    box = 'box=1:boxcolor=black@0.45:boxborderw=24'
    # Заголовок у центрі під час інтро, потім маленька плашка зверху.
    draw = (f"drawtext=fontfile={FONT_FILE}:textfile={num_file}:fontsize={nsize}:fontcolor=0xF2B544:"
            f"x=(w-tw)/2:y=h/2-th-{tsize}:alpha='{fade}',"
            f"drawtext=fontfile={FONT_FILE}:textfile={title_file}:fontsize={tsize}:fontcolor=white:"
            f"x=(w-tw)/2:y=h/2-th/2:{box}:alpha='{fade}',"
            f"drawtext=fontfile={FONT_FILE}:textfile={title_file}:fontsize={nsize}:fontcolor=white:"
            f"x=(w-tw)/2:y={260 if vertical else 50}:{box}:enable='gte(t,{INTRO})'")
    filt.append(f"{bg}{draw},subtitles={ass}:fontsdir={FONT_DIR}[v]")
    delay = int(INTRO * 1000)
    filt.append(f'[{n}:a]adelay={delay}|{delay},apad,atrim=duration={total:.2f}[a]')
    cmd = ['ffmpeg', '-y', '-v', 'error'] + args + ['-i', wav, '-filter_complex', ';'.join(filt),
           '-map', '[v]', '-map', '[a]', '-t', f'{total:.2f}',
           '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', str(FPS),
           '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', out_path]
    run(cmd)
    return total


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--script', required=True)
    ap.add_argument('--audio', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--clips')
    a = ap.parse_args()

    cfg = json.load(open(a.script))
    os.makedirs(os.path.join(a.out, 'shorts'), exist_ok=True)
    clips = []
    if a.clips:
        for ext in ('mp4', 'webm', 'ogv', 'mov', 'mkv'):
            clips += sorted(glob.glob(os.path.join(a.clips, f'*.{ext}')))
        clips = [(c, duration(c)) for c in clips]
    tmp = tempfile.mkdtemp(prefix='diyvid_')
    state = {'i': 0, 'pos': {}}
    parts, chapters, t = [], [], 0.0
    for i, seg in enumerate(cfg['segments']):
        wav = os.path.join(a.audio, f'seg_{i:02d}.wav')
        subs = json.load(open(os.path.join(a.audio, f'seg_{i:02d}.json')))
        long_part = os.path.join(tmp, f'part_{i:02d}.mp4')
        d = render_segment(i, seg, wav, subs, *FORMATS['16x9'], clips, state, long_part, tmp)
        short = os.path.join(a.out, 'shorts', f'short_{i + 1:02d}.mp4')
        render_segment(i, seg, wav, subs, *FORMATS['9x16'], clips, state, short, tmp)
        parts.append(long_part)
        chapters.append(f'{int(t // 60)}:{int(t % 60):02d} {seg["short_title"]}')
        t += d
        print(f'segment {i + 1:2d}/{len(cfg["segments"])}: {d:5.1f}s {"(!) over 60s" if d > 60 else ""}', flush=True)

    lst = os.path.join(tmp, 'list.txt')
    open(lst, 'w').write(''.join(f"file '{p}'\n" for p in parts))
    run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy',
         '-movflags', '+faststart', os.path.join(a.out, 'long_video.mp4')])
    open(os.path.join(a.out, 'chapters.txt'), 'w').write('\n'.join(chapters) + '\n')
    print(f'long video: {t / 60:.1f} min -> {a.out}/long_video.mp4')


if __name__ == '__main__':
    main()
