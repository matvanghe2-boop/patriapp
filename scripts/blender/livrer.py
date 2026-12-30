"""Convertit les rendus en WebP pour l'appli, chacun recadré sur son dessin.

  python scripts/blender/livrer.py <dossier des PNG>

Écrit src/components/volume/rendus/*.webp et places.json : pour chaque objet, le
cadre de la caméra, les points utiles (0 à 1) et le rectangle de chaque calque.
"""
import sys, os, glob, json
import numpy as np
from PIL import Image

SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'components', 'volume', 'rendus')
FONDU = 0.3


def eteindre_ombre(im):
    """L'ombre s'éteint avant le bord du cadre : sur fond clair, elle s'arrêtait net, en rectangle."""
    a = np.asarray(im).astype(float)
    h, w = a.shape[:2]
    x, y = (np.arange(w) + .5) / w, (np.arange(h) + .5) / h
    bord = np.minimum(np.minimum(x, 1 - x)[None, :], np.minimum(y, 1 - y)[:, None])
    t = np.clip(bord / FONDU, 0, 1)
    t = t * t * (3 - 2 * t)
    # Seule l'ombre est à la fois noire et transparente : l'objet, lui, ne bouge pas.
    ombre = np.clip((40 - a[..., :3].max(axis=2)) / 25, 0, 1) * (a[..., 3] < 250)
    a[..., 3] *= 1 - ombre * (1 - .7 * t)
    return Image.fromarray(a.round().astype('uint8'), 'RGBA')


def foncer_filaire(im):
    """Le cyan du chantier s'effaçait sur fond clair : un ton lisible sur les deux."""
    a = np.asarray(im).astype(float)
    r, v, b = a[..., 0], a[..., 1], a[..., 2]
    # Autant de bleu que de vert : la porte et les volets, verts, gardent leur couleur.
    cyan = (np.clip((np.minimum(v, b) - r) / 60, 0, 1) * np.clip((b / np.maximum(v, 1) - .8) / .12, 0, 1))[..., None]
    a[..., :3] = a[..., :3] * (1 - cyan) + np.array([20, 165, 190]) * cyan
    return Image.fromarray(a.round().astype('uint8'), 'RGBA')


places, total = {}, 0
for j in sorted(glob.glob(os.path.join(sys.argv[1], '*.json'))):
    nom = os.path.basename(j)[:-5]
    p = json.load(open(j))
    p['calques'] = {}
    for f in sorted(glob.glob(os.path.join(sys.argv[1], f'{nom}-*.png'))):
        calque = os.path.basename(f)[len(nom) + 1:-4]
        im = Image.open(f).convert('RGBA')
        if nom != 'coffre':
            im = eteindre_ombre(im)
        if nom == 'maison':
            im = foncer_filaire(im)
        # Sous 1 %, l'ombre ne se voit plus et agrandirait l'image pour rien.
        x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 2 else 0).getbbox()
        W, H = im.size
        p['calques'][calque] = [round(v, 5) for v in (x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H)]
        sortie = os.path.join(SORTIE, f'{nom}-{calque}.webp')
        im.crop((x0, y0, x1, y1)).save(sortie, quality=80, alpha_quality=100, method=6)
        total += os.path.getsize(sortie)
    places[nom] = p
with open(os.path.join(SORTIE, 'places.json'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in places.items()) + '\n}\n')
print(f'{total // 1024} Ko en tout')
