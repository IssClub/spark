#!/usr/bin/env python3
"""מחבר תיקייה של תמונות (id.jpg) למילים: מעתיק ל-content/img/ ומוסיף שדה photo לכל מילה.
שימוש: python3 tools/add_photos.py <תיקייה> [--force] [--trust-dups]
בודק: שם הקובץ הוא id של מילה קיימת, גודל סביר, ושאין תמונה כמעט זהה לתמונה אחרת (מונע מארזים שבהם התמונות לא תואמות לשמות).
"""
import sys, os, json, glob, shutil
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, 'content', 'img')


def ahash(path, size=16):
    im = Image.open(path).convert('L').resize((size, size))
    px = list(im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()); avg = sum(px) / len(px)
    return [1 if p > avg else 0 for p in px]


def near_dup(a, b, tol=0.04):
    return sum(x != y for x, y in zip(a, b)) / len(a) <= tol


def main():
    src = sys.argv[1]; force = '--force' in sys.argv; trust = '--trust-dups' in sys.argv  # תמונות על רקע לבן דומות ב-aHash; להשתמש רק אחרי בדיקה בעין
    files = {}
    for n in range(1, 6):
        p = os.path.join(ROOT, 'content', f'words-l{n}.json')
        files[n] = json.load(open(p, encoding='utf8'))
    by_id = {w['id']: (n, w) for n, d in files.items() for w in d}
    new = sorted(f for f in os.listdir(src) if f.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')) and not f.startswith('_'))
    hashes = {}
    for f in glob.glob(os.path.join(IMG, '*.jpg')):
        hashes[os.path.basename(f)] = ahash(f)
    problems = []
    ok = []
    batch = {}
    for f in new:
        i = os.path.splitext(f)[0]
        path = os.path.join(src, f)
        if i not in by_id: problems.append(f'{f}: אין מילה עם id "{i}"'); continue
        im = Image.open(path)
        if im.size[0] < 200 or im.size[1] < 200: problems.append(f'{f}: קטנה מדי {im.size}'); continue
        h = ahash(path)
        dup = next((o for o, oh in {**hashes, **batch}.items() if o != f'{i}.jpg' and near_dup(h, oh)), None)
        if dup and not trust: problems.append(f'{f}: נראית זהה כמעט לגמרי ל-{dup} (ייתכן שהתמונה לא תואמת לשם)'); continue
        batch[f'{i}.jpg'] = h; ok.append((f, i))
    if problems and not force:
        print('בעיות (לא חוברו כלום, אפשר --force להתעלם):'); print('\n'.join(problems)); sys.exit(1)
    for f, i in ok:
        im = Image.open(os.path.join(src, f)).convert('RGB')
        im.save(os.path.join(IMG, f'{i}.jpg'), quality=85, optimize=True)
        by_id[i][1]['photo'] = f'{i}.jpg'
    for n, d in files.items():
        json.dump(d, open(os.path.join(ROOT, 'content', f'words-l{n}.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(f'חוברו {len(ok)} תמונות.', f'דולגו {len(problems)}:' if problems else ''); print('\n'.join(problems))


if __name__ == '__main__':
    main()
