"""Rebuilds the fonts, pictures and QR code of site/. Needs: pip install fonttools brotli segno pillow
Run it after changing any words on the site: the fonts hold only the letters the site uses.
python3 tools/site-assets.py [folder with goal.png, log.png, ideas.png, mates.png from tools/store-images/make.cjs]"""
import subprocess, sys
from pathlib import Path
from PIL import Image
import segno
root = Path(__file__).resolve().parent.parent
site, app = root / 'site', root / 'app-rn/assets'
text = ''.join((site / name).read_text('utf8') for name in ('index.html', 'main.js', 'delete-account.html')) + ''.join(map(chr, range(32, 127)))
for weight, name in ((500, 'Medium'), (700, 'Bold'), (800, 'ExtraBold')):
    subprocess.run([sys.executable, '-m', 'fontTools.subset', app / f'fonts/Pretendard-{name}.otf', '--text=' + text, '--flavor=woff2',
                    '--layout-features=kern,liga,tnum', f'--output-file={site}/fonts/{weight}.woff2'], check=True)
Image.open(app / 'icon.png').convert('RGB').resize((192, 192), Image.LANCZOS).save(site / 'img/icon.png')
Image.open(app / 'example-log.jpg').save(site / 'img/photos.webp', quality=80)
Image.open(root / 'store-assets/play/feature-graphic-1024x500.png').save(site / 'img/share.png')
if len(sys.argv) > 1:
    for name in ('goal', 'log', 'ideas', 'mates'):
        Image.open(Path(sys.argv[1]) / f'{name}.png').convert('RGB').resize((780, 1688), Image.LANCZOS).save(site / f'img/{name}.webp', quality=84)
segno.make('https://apps.apple.com/kr/app/id6849752161', error='m').save(site / 'img/qr.svg', scale=4, border=0, dark='#14170c')
