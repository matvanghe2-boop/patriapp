"""Fabrique les icônes de public/ à partir des rendus de logo.py.

  python scripts/blender/icones.py <cadre.png> <marque.png>

De 16 à 48 px, le relief devient du bruit : ces tailles viennent du dessin
simplifié (public/logo.svg), tracé ici en grand puis réduit.
"""
import sys, os, math
from PIL import Image, ImageDraw, ImageFilter

RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
PUBLIC = os.path.join(RACINE, 'public')
cadre, marque = (Image.open(p).convert('RGBA') for p in sys.argv[1:3])
taille = lambda im, n: im.resize((n, n), Image.LANCZOS)


def ecrire(im, nom):
    """256 couleurs choisies sur l'image, transparence intacte : trois fois plus léger."""
    c = im.convert('RGB').quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    if im.mode == 'RGBA':
        c.putalpha(im.getchannel('A'))
    c.save(os.path.join(PUBLIC, nom), optimize=True)


boite = cadre.getbbox()
cote = max(boite[2] - boite[0], boite[3] - boite[1])
cx, cy = (boite[0] + boite[2]) // 2, (boite[1] + boite[3]) // 2
cadre = cadre.crop((cx - cote // 2, cy - cote // 2, cx - cote // 2 + cote, cy - cote // 2 + cote))


def plein(n, part):
    """Le P sur un fond guilloché jusqu'aux bords ; `part` : sa hauteur dans l'image."""
    k = n * 2
    f = Image.radial_gradient('L').resize((k, k))
    im = Image.composite(Image.new('RGB', (k, k), '#061425'), Image.new('RGB', (k, k), '#1a4a78'), f)
    rais = Image.new('L', (k, k))
    d = ImageDraw.Draw(rais)
    for i in range(72):
        a, b = i / 72 * math.tau, (i + .45) / 72 * math.tau
        d.polygon([(k / 2, k / 2), (k / 2 + k * math.cos(a), k / 2 + k * math.sin(a)), (k / 2 + k * math.cos(b), k / 2 + k * math.sin(b))], fill=26)
    im.paste('#7fb2e0', (0, 0), rais.filter(ImageFilter.GaussianBlur(k / 220)))
    p = marque.crop(marque.getbbox())
    p = p.resize((round(k * part * p.width / p.height), round(k * part)), Image.LANCZOS)
    ou = ((k - p.width) // 2, (k - p.height) // 2)
    ombre = Image.new('L', (k, k))
    ombre.paste(p.getchannel('A'), (ou[0] + k // 60, ou[1] + k // 40))
    # Les rainures du P gardent un fond sombre : l'ombre les bouche.
    im.paste('#020a14', (0, 0), ombre.filter(ImageFilter.GaussianBlur(k / 50)))
    im.paste(p, ou, p)
    return im.resize((n, n), Image.LANCZOS)



def encadre(n):
    """Le même fond, dans le cadre d'or du rendu."""
    k = 1024
    im, dedans, coin = taille(cadre, k), plein(k, .77).convert('RGBA'), Image.new('L', (k, k))
    ImageDraw.Draw(coin).rounded_rectangle((29, 29, k - 30, k - 30), 116, fill=255)
    creux = Image.new('L', (k, k), 255)
    ImageDraw.Draw(creux).rounded_rectangle((44, 52, k - 36, k - 30), 110, fill=0)
    fond = Image.composite(Image.new('RGBA', (k, k), '#020a14'), dedans, creux.filter(ImageFilter.GaussianBlur(14)))
    im.paste(fond, (0, 0), coin.filter(ImageFilter.GaussianBlur(1)))
    return taille(im, n)


for n in (192, 512):
    ecrire(encadre(n), f'icon-{n}.png')
ecrire(plein(512, .64), 'icon-maskable.png')
ecrire(plein(180, .76), 'apple-touch-icon.png')
b = marque.getbbox()
marque.crop(b).resize((round(420 * (b[2] - b[0]) / (b[3] - b[1])), 420), Image.LANCZOS).save(
    os.path.join(RACINE, 'src', 'components', 'volume', 'rendus', 'logo.webp'), quality=86, method=6)

# ── Dessin simplifié, repère 0-64 ──
OR, VERT, FOND = '#eebb4d', '#1fb380', '#0b1f36'
K = 16


def dessin(rond):
    im = Image.new('RGBA', (64 * K, 64 * K))
    d = ImageDraw.Draw(im)
    if rond:
        d.rounded_rectangle((0, 0, 64 * K - 1, 64 * K - 1), 14 * K, fill=FOND)
    p = Image.new('RGBA', im.size)
    q = ImageDraw.Draw(p)
    q.rectangle((16 * K, 9 * K, 36 * K, 55 * K), fill=VERT)
    q.ellipse((20 * K, 9 * K, 52 * K, 41 * K), fill=VERT)
    q.rectangle((16 * K, 9 * K, 36 * K, 41 * K), fill=VERT)
    q.rectangle((30 * K, 41 * K, 36 * K, 55 * K), fill=(0, 0, 0, 0))
    masque = Image.new('L', im.size)
    ImageDraw.Draw(masque).polygon([(x * K, y * K) for x, y in ((0, 0), (64, 0), (52, 9), (32, 32), (25, 27), (0, 47))], fill=255)
    ors = Image.new('RGBA', im.size, OR)
    ors.putalpha(Image.composite(p.getchannel('A'), Image.new('L', im.size), masque))
    p.alpha_composite(ors)
    ImageDraw.Draw(p).line([(x * K, y * K) for x, y in ((8, 40.6), (25, 27), (32, 32), (56, 4.4))], fill=(0, 0, 0, 0), width=round(4.2 * K), joint='curve')
    im.alpha_composite(p)
    return im


petit = dessin(True)
images = [taille(petit, n) for n in (48, 32, 16)]
images[0].save(os.path.join(PUBLIC, 'favicon.ico'), sizes=[(48, 48), (32, 32), (16, 16)], append_images=images[1:])
with open(os.path.join(PUBLIC, 'logo.svg'), 'w', encoding='utf-8', newline='\n') as f:
    f.write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <mask id="t"><path fill="#fff" d="M0 0h64v64H0z"/><path fill="none" stroke="#000" stroke-width="4.2" stroke-linejoin="round" d="M8 40.600 25 27l7 5L56 4.400"/></mask>
    <clipPath id="p"><path d="M16 9h20a16 16 0 0 1 0 32h-6v14H16z"/></clipPath>
  </defs>
  <rect width="64" height="64" rx="14" fill="{FOND}"/>
  <g clip-path="url(#p)" mask="url(#t)"><path fill="{VERT}" d="M0 0h64v64H0z"/><path fill="{OR}" d="M0 0h64L52 9 32 32l-7-5L0 47z"/></g>
</svg>
''')
with open(os.path.join(PUBLIC, 'logo-mono.svg'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <mask id="t"><path fill="#fff" d="M0 0h64v64H0z"/><path fill="none" stroke="#000" stroke-width="4.2" stroke-linejoin="round" d="M8 40.600 25 27l7 5L56 4.400"/></mask>
  <path mask="url(#t)" d="M16 9h20a16 16 0 0 1 0 32h-6v14H16z"/>
</svg>
''')
