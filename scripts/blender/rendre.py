"""Rend les objets de Patrium en calques PNG transparents.

  blender -b --factory-startup -P scripts/blender/rendre.py -- <objet> <dossier> [--essai] [calque…]

Puis `python scripts/blender/livrer.py <dossier>` les convertit en WebP dans
src/components/volume/rendus/ et réunit les places calculées par la caméra.
`--essai` : petit et bruité, pour juger une forme.
"""
import sys, os, json, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import commun as c
from commun import PI, TOUR, Studio, depuis

args = sys.argv[sys.argv.index('--') + 1:]
ESSAI = '--essai' in args
args = [a for a in args if a != '--essai']
OBJET, DOSSIER, VOULUS = args[0], args[1], args[2:]
PLACES = {}


def studio(cadre, px, **k):
    ech = k.pop('ech', 40)
    s = Studio(cadre, px=round(px * (.5 if ESSAI else 1)), ech=10 if ESSAI else ech, **k)
    PLACES['cadre'] = list(cadre)
    return s


def rendre(s, calque, montrer=None, ombres=True):
    if VOULUS and calque not in VOULUS:
        return
    s.rendre(os.path.join(DOSSIER, f'{OBJET}-{calque}.png'), montrer, ombres)


# ── Lingot ──────────────────────────────────────────────────────────────────
def lingot():
    s = studio((2.5, 1.72), 520, regard=(0, .14, 0), direction=(.2, 2, 1), sol=0)
    c.lingot(1.8, .46, 1.04, c.or_brosse((.5, 20, 20), .3), (0, .23, 0), biseau=.045)
    # Cadre creusé autour du texte.
    y = .462
    for w, d in ((1.24, .5),):
        for sx in (-1, 1):
            c.boite(.016, .012, d, c.or_poli(), (sx * w / 2, y, 0), biseau=.005)
        for sz in (-1, 1):
            c.boite(w, .012, .016, c.or_poli(), (0, y, sz * d / 2), biseau=.005)
    PLACES['texte'] = [s.place((x, y, z)) for x, z in ((-.6, -.24), (.6, -.24), (.6, .24), (-.6, .24))]
    rendre(s, 'corps')


# ── Tirelire ────────────────────────────────────────────────────────────────
def tirelire():
    a = -.25
    s = studio((3.1, 2.6), 520, regard=(.02, 1.08, 0), direction=(.28 + .25, .22, 1), sol=0)
    peau, dore, noir = c.porcelaine(), c.or_poli(), c.laque('#14101c', .12)
    f = depuis()
    # Corps, tête et cou fondus par des métaboules : aucun joint visible.
    import bpy
    mb = bpy.data.metaballs.new('corps')
    mb.resolution = mb.render_resolution = .04
    mb.threshold = .3
    for co, r, e in (((-.12, 1.0, 0), 1.24, (1.14, .94, .95)), ((.62, 1.1, 0), .76, (1, .98, 1)), ((.98, 1.04, 0), .4, (1, .9, .95)),
                     ((-.62, .42, .42), .37, (.8, 1.1, .8)), ((-.62, .42, -.42), .37, (.8, 1.1, .8)),
                     ((.46, .42, .42), .37, (.8, 1.1, .8)), ((.46, .42, -.42), .37, (.8, 1.1, .8))):
        e_ = mb.elements.new(type='ELLIPSOID')
        e_.co, e_.radius = co, r
        e_.size_x, e_.size_y, e_.size_z = e
    mb.materials.append(peau)
    o = bpy.data.objects.new('corps', mb)
    bpy.context.scene.collection.objects.link(o)
    o.parent = c.RACINE
    for z in (-1, 1):
        for x in (-.62, .46):
            c.tour([(0, 0), (.155, 0), (.175, .03), (.18, .16), (.165, .2), (0, .2)], dore, 40, (x, 0, z * .42))
        # L'œil du fond sortait du profil comme une bille détachée.
        if z > 0:
            c.boule(.05, noir, (1.06, 1.28, z * .3))
            c.boule(.014, c.lumiere('#ffffff', 3), (1.103, 1.302, z * .312))
        ore = [(-.17, 0), (-.13, .2), (0, .4), (.1, .22), (.15, 0), (0, -.05)]
        c.plaque([ore], -.035, .035, peau, .03, (.6, 1.6, z * .3), (z * .35, z * -.5 + .5, -.15))
        c.plaque([[(p * .55, q * .62 + .03) for p, q in ore]], -.02, .046, dore, .015, (.6, 1.6, z * .3), (z * .35, z * -.5 + .5, -.15))
    c.disque(.215, .2, dore, (1.3, 1.04, 0), (0, 0, PI / 2 - .06), .05)
    for z in (-.075, .075):
        c.boule(.034, noir, (1.4, 1.05, z), (.5, 1.35, 1))
    c.tube([(-1.12 - .012 * i, 1.16 + math.sin(i / 25 * TOUR * 1.6) * .09, math.cos(i / 25 * TOUR * 1.6) * .09) for i in range(40)], .032, dore)
    # La fente, bordée d'or.
    c.boite(.56, .05, .17, dore, (-.12, 1.79, 0), biseau=.02)
    c.boite(.44, .05, .075, noir, (-.12, 1.802, 0), biseau=.01)
    corps = f() + [s.sol]
    f = depuis()
    c.piece(.26, .055, c.or_poli('piece'), (-.12, 2.05, 0), (PI / 2, 0, 0))
    m = f()
    for o in m:
        o.hide_render = True
    PLACES['fente'] = s.place((-.12, 1.815, 0))
    PLACES['piece'] = s.place((-.12, 2.05, 0))
    rendre(s, 'corps', corps, False)
    rendre(s, 'piece', m, False)


# ── Balance ─────────────────────────────────────────────────────────────────
def balance():
    HF, BRAS = 2.42, 1.6
    s = studio((5, 3.5), 720, regard=(0, 1.3, 0), direction=(0, .17, 1), sol=0)
    dore, brosse, vert = c.or_poli(), c.or_brosse((2, 14, 14), .25), c.email(c.VERT, c.VERT_CLAIR, 3, 'Y')
    f = depuis()
    c.tour([(0, 0), (1.12, 0), (1.16, .03), (1.16, .1), (1.1, .15), (0, .15)], vert, 128, biseau=.012)
    c.tore(1.13, .022, dore, (0, .155, 0), (PI / 2, 0, 0))
    c.tour([(0, .15), (.8, .15), (.8, .2), (.72, .24), (.66, .24), (.5, .3), (.3, .36), (.17, .5), (.11, .78), (.085, 1.2), (.09, 1.26),
            (.17, 1.32), (.17, 1.4), (.09, 1.46), (.08, 1.6), (.07, 2.16), (.13, 2.24), (.15, 2.3), (.13, 2.36), (.07, 2.44), (.07, 2.62), (.1, 2.66),
            (.125, 2.74), (.1, 2.82), (.04, 2.87), (.03, 2.93), (0, 2.97)], dore, 96)
    for i in range(12):
        a = i / 12 * TOUR
        c.tige((math.cos(a) * .082, 1.52, math.sin(a) * .082), (math.cos(a) * .074, 2.14, math.sin(a) * .074), .012, brosse, 8)
    c.tore(.62, .02, dore, (0, HF, .13), arc=PI * .36, debut=-PI / 2 - PI * .18, n=40)
    for i in range(-4, 5):
        a = -PI / 2 + i * PI * .04
        c.boite(.012 if i % 4 else .022, .05 if i % 4 else .1, .014, dore if i else c.lumiere('#34d399', 1.2),
                (math.cos(a) * .67, HF + math.sin(a) * .67, .13), (0, 0, a + PI / 2), .004)
    pied = f() + [s.sol]
    f = depuis()
    haut = [(x, .03 + .125 * max(0, math.cos(x / 1.64 * PI / 2)) ** 1.6) for x in [-1.64 + i * .082 for i in range(41)]]
    bas = [(x, -.03 - .085 * max(0, math.cos(x / 1.64 * PI / 2)) ** 1.6) for x in [1.64 - i * .082 for i in range(41)]]
    ajour = [[(sx * x, y) for x, y in ((.22, .055), (.95, .022), (.95, -.018), (.22, -.04))] for sx in (-1, 1)]
    c.plaque([haut + bas] + ajour, -.05, .05, dore, .014, (0, HF, 0))
    c.disque(.13, .26, brosse, (0, HF, 0), (PI / 2, 0, 0), .03)
    c.boule(.06, vert, (0, HF, .14))
    for sx in (-1, 1):
        c.boule(.055, dore, (sx * 1.62, HF, 0))
    c.tour([(0, -.62), (.03, 0), (0, .01)], c.laque('#e11d48'), 20, (0, HF - .02, .17))
    fleau = f()
    f = depuis()
    P = (0, HF - .03, 0)
    c.tore(.045, .013, dore, (0, P[1] - .03, 0))
    for i in range(3):
        a = i / 3 * TOUR + PI / 6
        c.tige((0, P[1] - .07, 0), (math.cos(a) * .67, P[1] - 1.19, math.sin(a) * .67), .009, dore, 8)
    c.tour([(0, -1.41), (.3, -1.39), (.55, -1.31), (.72, -1.19), (.735, -1.175), (.715, -1.165), (.54, -1.27), (.3, -1.35), (0, -1.365)], c.metal('#cdd6e0', .28), 128, (0, P[1], 0))
    plateau = f()
    f = depuis()
    # Mêmes couleurs que les piles d'à côté : livrets turquoise, bourse or.
    livret = c.metal('#2dd4bf', .3)
    LIEU = (0, HF - .03 - 1.285, 0)
    c.lingot(.42, .115, .18, livret, LIEU, biseau=.012)
    li = f(); f = depuis()
    c.lingot(.42, .115, .18, livret, LIEU, (0, PI / 2, 0), biseau=.012)
    lt = f(); f = depuis()
    c.piece(.17, .072, c.or_poli('bourse'), LIEU)
    pi = f()
    PLACES.update(axe=s.place((0, HF, 0)), unite=[round(s.droite.x / s.cadre[0], 5), round(s.haut.y / s.cadre[1], 5), round(-s.haut.z / s.cadre[1], 5)], bras=BRAS)
    for nom, m in (('pied', pied), ('fleau', fleau), ('plateau', plateau), ('lingot', li), ('lingot-travers', lt), ('piece', pi)):
        rendre(s, nom, m, False)


# ── Coffre ──────────────────────────────────────────────────────────────────
def coffre():
    s = studio((10.4, 7.4), 1000, regard=(-.6, .02, 0), direction=(.2, .1, 1), k=.75)
    acier, dore, vert = c.tourne_poli('#aab4c4', .26, 5), c.or_poli(), c.email(c.VERT, c.VERT_CLAIR, 2.2)
    nuit = c.metal('#1d3a5f', .34, (.5, 14, 14), .3)
    f = depuis()
    g = 16
    c.plaque([[(-g, -g), (g, -g), (g, g), (-g, g)], c.cercle(2.06, 160)], -.8, 0, nuit, .02)
    # Joints du mur blindé, et ses rivets.
    for x in (-5.0, 3.6):
        c.boite(.05, 20, .03, dore, (x, 0, .005), biseau=.01)
    c.tour([(2.02, -.6), (2.02, .12), (2.1, .2), (2.34, .2), (2.44, .12), (2.46, 0)], acier, 160, rot=(PI / 2, 0, 0))
    c.tore(2.46, .035, dore, (0, 0, .03))
    for i in range(24):
        a = i / 24 * TOUR
        c.disque(.075, .1, dore, (math.cos(a) * 2.72, math.sin(a) * 2.72, .03), (PI / 2, 0, 0), .035, 32)
    ch = c.tour([(2.05, -4.1), (2.05, 0)], c.metal('#25507c', .4), 128, rot=(PI / 2, 0, 0))
    for z in (-.9, -1.7, -2.5, -3.3):
        c.tore(2.02, .04, dore, (0, 0, z))
    c.disque(2.05, .05, c.metal('#1b3f66', .42, (.6, 12, 12)), (0, 0, -4.05), (PI / 2, 0, 0))
    c.boite(3.5, .12, 3.2, c.laque('#3a2113', .4), (0, -1.2, -2.3))
    for z in (-.72, -3.88):
        c.boite(3.5, .15, .04, dore, (0, -1.2, z), biseau=.01)
    c.lampe((0, 1.5, -1.6), 1.6, 130, (1, .8, .5), vise=(0, -1, -2))
    mur = f(); f = depuis()
    c.lingot(.76, .25, .6125, c.or_brosse((1, 20, 20), .22), (0, 0, -1.3), biseau=.025)
    un = f()
    import bpy
    # La porte tourne autour du gond gauche.
    f = depuis()
    pivot = bpy.data.objects.new('pivot', None)
    bpy.context.scene.collection.objects.link(pivot)
    pivot.parent, pivot.location = c.RACINE, (-2.2, 0, .16)
    k = (PI / 2, 0, 0)
    vus = depuis()
    c.disque(1.95, .6, acier, (0, 0, -.22), k, .05, 128)
    c.disque(2.32, .2, nuit, (0, 0, .12), k, .05, 160)
    c.tore(2.2, .03, dore, (0, 0, .22))
    c.disque(1.74, .14, acier, (0, 0, .25), k, .04, 128)
    c.disque(1.3, .12, vert, (0, 0, .34), k, .03, 128)
    c.tore(1.31, .035, dore, (0, 0, .39))
    c.disque(.5, .12, acier, (0, 0, .43), k, .04)
    for i in range(16):
        a = i / 16 * TOUR
        c.disque(.065, .09, dore, (math.cos(a) * 2.0, math.sin(a) * 2.0, .23), k, .03, 24)
    c.tore(1.5, .05, dore, (0, 0, -.53))
    c.disque(.55, .1, vert, (0, 0, -.56), k, .03)
    for i in range(8):
        q, r = math.cos(i / 8 * TOUR), math.sin(i / 8 * TOUR)
        c.disque(.08, .1, dore, (q * 1.74, r * 1.74, -.55), k, .03, 24)
        c.tige((q * .5, r * .5, -.55), (q * 1.46, r * 1.46, -.55), .045, dore, 16)
    fixes = vus(); vus = depuis()
    c.tore(.8, .075, dore, (0, 0, .7))
    for i in range(5):
        q, r = math.cos(i / 5 * TOUR), math.sin(i / 5 * TOUR)
        c.tige((q * .15, r * .15, .7), (q * .98, r * .98, .7), .045, dore, 16)
        c.boule(.1, dore, (q, r, .7), n=20)
    c.tour([(0, -.25), (.22, -.25), (.2, .08), (.12, .16), (0, .17)], acier, 48, (0, 0, .7), k)
    volant = vus()
    axe = bpy.data.objects.new('axe', None)
    bpy.context.scene.collection.objects.link(axe)
    axe.parent, axe.location = pivot, (2.2, 0, 0)
    for o in volant:
        o.parent = axe
    for o in fixes:
        o.parent = pivot
        o.location.x += 2.2
    penes = []
    for i in range(12):
        e = bpy.data.objects.new('pene', None)
        bpy.context.scene.collection.objects.link(e)
        e.parent, e.location, e.rotation_euler = pivot, (2.2, 0, -.3), (0, 0, i / 12 * TOUR)
        b = c.disque(.12, .5, dore, (0, 0, 0), (0, 0, PI / 2), .03, 24)
        b.parent = e
        penes.append(b)
    for y in (-1.05, 1.05):
        c.disque(.16, .72, acier, (-2.5, y, .2), biseau=.03, n=32)
    porte = [o for o in f() if o.type == 'MESH']

    def lisser(x):
        x = max(0, min(1, x))
        return x * x * (3 - 2 * x)

    def ouvrir(u):
        axe.rotation_euler = (0, 0, -lisser(u / .4) * TOUR * 1.25)
        for b in penes:
            b.location.x = 1.62 + .38 * (1 - lisser((u - .2) / .25))
        pivot.rotation_euler = (0, -lisser((u - .4) / .6) * 1.95, 0)
    PLACES.update(centre=s.place((0, 0, -1.3)), unite=[round(s.droite.x / s.cadre[0], 5), round(s.droite.z / s.cadre[0], 5), round(s.haut.x / s.cadre[1], 5), round(s.haut.y / s.cadre[1], 5), round(s.haut.z / s.cadre[1], 5)])
    ouvrir(1)
    rendre(s, 'mur', mur, False)
    rendre(s, 'lingot', un, False)
    for o in un:
        o.hide_render = True
    rendre(s, 'ouverte', porte, False)
    ouvrir(0)
    rendre(s, 'fermee', porte, False)
    s.sc.render.resolution_percentage = 50
    s.sc.cycles.samples = min(s.sc.cycles.samples, 16)
    for i in range(16):
        ouvrir((i + .5) / 16)
        rendre(s, f'porte{i:02d}', porte, False)


# ── Sablier ─────────────────────────────────────────────────────────────────
H = 1.5
MILIEU = 1.76


def rayon(y):
    a = max(0, min(1, abs(y) / H))
    return .055 + .8 * math.sin(min(1, a * 1.12) * PI / 2) ** 1.55 * (1 - (a - .9) * .9 if a > .9 else 1)


def sablier():
    s = studio((2.9, 4.05), 560, regard=(0, MILIEU, 0), direction=(0, .05, 1), sol=0)
    dore, vert = c.or_poli(), c.email(c.VERT, c.VERT_CLAIR, 3, 'Y')
    f = depuis()
    for y, q in ((.09, 1), (MILIEU * 2 - .09, -1)):
        c.tour([(0, -.09), (1.12, -.09), (1.17, -.05), (1.17, .05), (1.12, .09), (0, .09)], vert, 128, (0, y, 0), biseau=.01)
        c.tore(1.15, .025, dore, (0, y + q * .095, 0), (PI / 2, 0, 0))
        c.tour([(0, 0), (.62, 0), (.62, .05), (.56, .11), (.5, .13), (0, .13)], dore, 96, (0, y + q * .09, 0), (0 if q > 0 else PI, 0, 0))
    prof = [(0, 0), (.1, 0), (.1, .05), (.05, .1), (.045, 1.1), (.08, 1.2), (.1, 1.55), (.105, 1.6), (.1, 1.65), (.08, 2), (.045, 2.1), (.05, 3.1), (.1, 3.15), (.1, 3.2), (0, 3.2)]
    derriere, devant = [], []
    for i in range(3):
        a = i / 3 * TOUR + PI / 2 + .5
        z = math.sin(a) * .98
        (devant if z > 0 else derriere).append(c.tour(prof, dore, 32, (math.cos(a) * .98, .18, z)))
    c.tore(.1, .03, dore, (0, MILIEU, 0), (PI / 2, 0, 0))
    fond = [o for o in f() if o not in devant]
    # Le verre : seulement ses reflets et son bord, le sable passe dessous.
    import bpy
    v = c.Matiere('verre', Roughness=.03, Base_Color=(1, 1, 1, 1), Metallic=0)
    v.m.surface_render_method = 'BLENDED'
    fr = v.n('ShaderNodeLayerWeight', Blend=.32)
    tr, br, mi = v.n('ShaderNodeBsdfTransparent'), v.n('ShaderNodeBsdfGlossy', Roughness=.03), v.n('ShaderNodeMixShader')
    br.inputs['Color'].default_value = (.86, .94, 1, 1)
    pu = v.n('ShaderNodeMath', operation='MULTIPLY_ADD')
    pu.inputs[1].default_value, pu.inputs[2].default_value = .75, .05
    v.l(fr.outputs['Facing'], pu.inputs[0])
    v.l(pu.outputs[0], mi.inputs[0]); v.l(tr.outputs[0], mi.inputs[1]); v.l(br.outputs[0], mi.inputs[2])
    v.l(mi.outputs[0], v.t.nodes['Material Output'].inputs[0])
    f = depuis()
    c.tour([(rayon(-H + i / 80 * 2 * H), -H + i / 80 * 2 * H) for i in range(81)], v.m, 128, (0, MILIEU, 0))
    verre = f()
    rendre(s, 'fond', fond + [s.sol], False)
    rendre(s, 'verre', verre + devant, False)
    # Chaque sable remplit tout son bulbe : l'appli le découpe à la bonne hauteur.
    for nom, coul, y0, y1 in (('verse', '#4a6cf5', -H, 0), ('gagne', '#f7a823', -H, 0), ('reserve', '#f7a823', 0, H)):
        f = depuis()
        c.tour([(0, y0)] + [(rayon(y0 + i / 40 * (y1 - y0)) * .965, y0 + i / 40 * (y1 - y0)) for i in range(41)] + [(0, y1)], c.grain(coul, .7, 26, .3), 96, (0, MILIEU, 0))
        rendre(s, nom, f(), False)
        for o in f():
            bpy.data.objects.remove(o)
    PLACES.update(milieu=s.place((0, MILIEU, 0)), unite=[round(1 / s.cadre[0], 5), round(s.haut.y / s.cadre[1], 5)])


# ── Boussole ────────────────────────────────────────────────────────────────
def boussole():
    s = studio((2.75, 2.45), 480, regard=(0, .06, -.12), direction=(0, 1.15, 1), sol=-.2)
    dore, brosse, noir = c.or_poli(), c.tourne_poli('#f2b13a', .28, 7), c.laque('#0c2138')
    f = depuis()
    c.tour([(0, -.2), (1.0, -.2), (1.12, -.12), (1.15, 0), (1.14, .12), (1.09, .2), (1.02, .22), (.97, .17), (.97, .06), (0, .06)], dore, 160)
    for i in range(72):
        a = i / 72 * TOUR
        c.tige((math.cos(a) * 1.15, -.06, math.sin(a) * 1.15), (math.cos(a) * 1.15, .08, math.sin(a) * 1.15), .014, dore, 6)
    cad = c.disque(.965, .02, c.email('#0a2d50', '#14568a', 3.4, 'Y'), (0, .062, 0), biseau=.004, n=128)
    p = lambda r, a: (r * math.sin(a), r * math.cos(a))
    couche = (-PI / 2, 0, 0)
    for i in range(72):
        a = i / 72 * TOUR
        l = .1 if i % 9 == 0 else .05
        c.boite(.016 if i % 9 == 0 else .008, .012, l, dore, (math.sin(a) * (.92 - l / 2), .077, math.cos(a) * (.92 - l / 2)), (0, a, 0), .002)
    for petite in (True, False):
        for i in range(4):
            a = i * PI / 2 + (PI / 4 if petite else 0)
            R, r = (.42, .1) if petite else (.66, .13)
            for q, m in ((1, c.email(c.VERT, c.VERT_CLAIR, 5) if not petite else brosse), (-1, dore)):
                pts = [(0, 0), p(R, a), p(r, a + q * PI / 4)]
                c.plaque([pts if q > 0 else pts[::-1]], 0, .03 if petite else .045, m, .004, (0, .072, 0), couche)
    import bpy
    for t, a in (('N', 0), ('E', PI / 2), ('S', PI), ('O', -PI / 2)):
        cu = bpy.data.curves.new(t, 'FONT')
        cu.body, cu.size, cu.align_x, cu.align_y, cu.extrude, cu.bevel_depth = t, .2, 'CENTER', 'CENTER', .01, .003
        cu.materials.append(dore)
        o = bpy.data.objects.new(t, cu)
        bpy.context.scene.collection.objects.link(o)
        o.parent, o.rotation_euler = c.RACINE, couche
        x, y = p(.755, a)
        o.location = (x, .085, -y)
    c.disque(.12, .26, dore, (0, 0, -1.24), (PI / 2, 0, 0), .03, 32)
    c.tore(.23, .035, dore, (0, .02, -1.42), (PI / 2 - .15, 0, 0))
    boitier = f() + [s.sol]
    PLACES['axe'] = s.place((0, .16, 0))
    PLACES['aplati'] = round(-s.haut.z, 5)
    rendre(s, 'boitier', boitier, False)
    s2 = studio((2.75, 2.75), 480, regard=(0, 0, 0), direction=(0, 1, .0001))
    for q, m in ((1, c.laque('#e11d48')), (-1, c.metal('#dfe6ee', .22))):
        c.plaque([[(-.085, 0), (0, q * .74), (.085, 0)][::-q or 1]], .1, .13, m, .008, rot=(-PI / 2, 0, 0))
    c.tour([(0, 0), (.1, 0), (.1, .05), (.05, .09), (0, .1)], c.or_poli(), 48, (0, .12, 0))
    rendre(s2, 'aiguille')
    PLACES['cadre'] = [2.75, 2.45]


OBJETS = {k: v for k, v in globals().items() if k in ('lingot', 'tirelire', 'balance', 'coffre', 'sablier', 'boussole')}
if OBJET == 'maison' or OBJET not in OBJETS:
    import decors
    OBJETS.update(decors.objets(studio, rendre, PLACES))
OBJETS[OBJET]()
with open(os.path.join(DOSSIER, f'{OBJET}.json'), 'w') as fichier:
    json.dump(PLACES, fichier)
