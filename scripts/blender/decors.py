"""La maison en chantier, le feuillet daté, le drapeau et les illustrations des écrans vides."""
import bpy, math, random
import commun as c
from commun import PI, TOUR, depuis

LARGE, FOND, RANG, RANGS, MUR, TOIT = 3, 2.1, .135, 7, .13, .95
ETAGE = RANGS * RANG
ETAPES = 12
# Ouvertures : mur, centre, largeur, étage, du rang, au rang. Une porte part du sol.
OUVERTURES = [('f', -.05, .5, 0, 0, 5), ('f', -1, .52, 0, 2, 5), ('f', .98, .62, 0, 2, 5), ('f', -1, .5, 1, 2, 5), ('f', 0, .5, 1, 2, 5),
              ('f', 1, .5, 1, 2, 5), ('g', 0, .62, 0, 2, 5), ('g', 0, .62, 1, 2, 5), ('d', 0, .62, 0, 2, 5), ('d', 0, .62, 1, 2, 5)]


def varie(couleur, ecart=.35, r=.8):
    """Une teinte un peu différente pour chaque brique ou tuile."""
    m = c.Matiere('varie ' + couleur, Roughness=r, Base_Color=c.lin(couleur))
    h = m.n('ShaderNodeHueSaturation', Color=c.lin(couleur))
    p = m.n('ShaderNodeMapRange')
    p.inputs['To Min'].default_value, p.inputs['To Max'].default_value = 1 - ecart, 1 + ecart
    m.l(m.n('ShaderNodeObjectInfo').outputs['Random'], p.inputs[0])
    m.l(p.outputs[0], h.inputs['Value'])
    m.l(h.outputs[0], m.b.inputs['Base Color'])
    f = m.n('ShaderNodeTexNoise', Scale=30, Detail=4)
    m.l(m.co, f.inputs[0])
    m.bosse(f.outputs[0], .35, .012)
    return m.m


def copie(modele, pos, rot=(0, 0, 0), ech=(1, 1, 1)):
    o = modele.copy()
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler, o.scale = pos, rot, ech
    return o


def objets(studio, rendre, PLACES):
    def maison():
        random.seed(4)
        s = studio((6.2, 5.2), 720, regard=(.05, 1.28, 0), direction=(-.72, .42, 1), ech=28)
        base = lambda e: .12 + e * (ETAGE + .09)
        brique, creme, tuile = varie('#c4633f'), varie('#f0dcbc', .12), varie('#b8452c', .3, .6)
        pierre, blanc, dore, vert = c.grain('#8d96a8', .3), c.laque('#f7f3ea'), c.or_poli(), c.laque('#0a7f58')
        vitre = c.lumiere('#ffab3d', .75)
        pelouse = c.grain('#3f8f46', .9, 30, .35)
        c.tour([(0, -.22), (2.62, -.22), (2.74, -.16), (2.78, -.08), (2.74, -.01), (2.66, 0), (0, 0)], pelouse, 128)
        c.tour([(0, -.32), (2.5, -.32), (2.66, -.24), (2.66, -.2), (0, -.2)], c.or_brosse((6, 6, 6), .15), 128)
        morceaux = []

        def piece(faire):
            f = depuis()
            faire()
            morceaux.append(f())
        piece(lambda: c.boite(LARGE + .16, .12, FOND + .16, pierre, (0, .06, 0)))
        b0 = {e: c.boite(1, RANG - .012, MUR, m, (0, -9, 0), biseau=.012) for e, m in ((0, brique), (1, creme))}
        for b in b0.values():
            b.hide_render = True

        def rang(e, k):
            y = base(e) + (k + .5) * RANG
            for m in 'fbgd':
                facade = m in 'fb'
                long = LARGE if facade else FOND - MUR * 2
                seg = [(-long / 2, long / 2)]
                for mur, ce, la, et, de, a in OUVERTURES:
                    if mur != m or et != e or not de <= k < a:
                        continue
                    x0, x1 = ce - la / 2, ce + la / 2
                    seg = [q for p, r in seg for q in ([(p, r)] if x1 <= p or x0 >= r else [(p, x0), (x1, r)]) if q[1] - q[0] > .02]
                for p, q in seg:
                    # Appareil décalé d'une demi-brique un rang sur deux.
                    joints = [p] + [x for x in [-long / 2 + (i + (k % 2) / 2) * .3 for i in range(1, 12)] if p + .06 < x < q - .06] + [q]
                    for u, v in zip(joints, joints[1:]):
                        x, l = (u + v) / 2, v - u - .012
                        o = copie(b0[e], (x, y, (1 if m == 'f' else -1) * (FOND - MUR) / 2) if facade else ((-1 if m == 'g' else 1) * (LARGE - MUR) / 2, y, x),
                                  (0, 0 if facade else PI / 2, 0), (l, 1, 1))
                        o.hide_render = False

        def menuiseries(e):
            for m, ce, w, et, a, b in OUVERTURES:
                if et != e:
                    continue
                y, h = base(e) + (a + b) / 2 * RANG, (b - a) * RANG
                tourne = 0 if m == 'f' else (-PI / 2 if m == 'g' else PI / 2)
                n = (0, 0, 1) if m == 'f' else ((-1, 0, 0) if m == 'g' else (1, 0, 0))
                t = (1, 0, 0) if m == 'f' else (0, 0, 1)
                o = (ce, y, FOND / 2) if m == 'f' else (n[0] * LARGE / 2, y, ce)

                def P(u, v, d):
                    return tuple(o[i] + t[i] * u + (v if i == 1 else 0) + n[i] * d for i in range(3))
                if a == 0:
                    c.boite(w - .02, h, .06, vert, P(0, 0, -.05), (0, tourne, 0), .015)
                    for dy in (-.17, .1):
                        c.boite(w * .6, .2, .03, vert, P(0, dy, -.015), (0, tourne, 0), .012)
                    c.boule(.026, dore, P(w * .34, -.03, .01), n=16)
                    c.boite(w + .3, .05, .34, pierre, P(0, h / 2 + .06, .12), (0, tourne, 0))
                else:
                    c.boite(w - .02, h, .03, vitre, P(0, 0, -.07), (0, tourne, 0), .004)
                    for u in (-w / 2 + .02, 0, w / 2 - .02):
                        c.boite(.035, h, .05, blanc, P(u, 0, -.045), (0, tourne, 0), .006)
                    for v in (-h / 2 + .02, 0, h / 2 - .02):
                        c.boite(w, .032, .05, blanc, P(0, v, -.045), (0, tourne, 0), .006)
                    c.boite(w + .1, .045, .16, blanc, P(0, -h / 2 - .02, .03), (0, tourne, 0), .012)
                    for q in (-1, 1):
                        if m == 'f' and w < .6:
                            c.boite(.13, h + .03, .03, vert, P(q * (w / 2 + .075), 0, .02), (0, tourne, 0), .008)

        for e in (0, 1):
            if e:
                piece(lambda: c.boite(LARGE + .1, .09, FOND + .1, pierre, (0, .12 + ETAGE + .045, 0), biseau=.015))
            for k in range(RANGS):
                piece(lambda: rang(e, k))
            piece(lambda: menuiseries(e))
        yt = base(2)
        piece(lambda: c.boite(LARGE + .12, .07, FOND + .12, blanc, (0, yt + .035, 0), biseau=.015))

        def pignon(k):
            w = FOND * (1 - (k + .5) / 4) - .05
            for q in (-1, 1):
                n = max(1, round(w / .3))
                for i in range(n):
                    o = copie(b0[1], (q * (LARGE / 2 - MUR / 2), yt + .07 + (k + .5) * TOIT / 4, -w / 2 + (i + .5) * w / n), (0, PI / 2, 0), (w / n - .012, TOIT / 4 / RANG, 1))
                    o.hide_render = False
        for k in range(4):
            piece(lambda: pignon(k))
        pente = math.atan2(TOIT, FOND / 2)
        rampant = math.hypot(TOIT, FOND / 2) + .24
        NR, NT = 8, 16
        lt = (LARGE + .44) / NT
        t0 = c.tour([(0, 0), (lt * .56, 0), (lt * .56, .02), (lt * .5, rampant / NR + .06), (0, rampant / NR + .06)], tuile, 20, (0, -9, 0))
        t0.hide_render = True

        def tuiles(k):
            for q in (1, -1):
                for i in range(NT):
                    lo = rampant - k * rampant / NR
                    o = copie(t0, (-LARGE / 2 - .22 + (i + .5) * lt, yt + .1 + TOIT - lo * math.sin(pente), q * lo * math.cos(pente)),
                              (-q * (PI / 2 - pente + .08), 0, 0), (1, 1, .55))
                    o.hide_render = False
        for k in range(NR):
            piece(lambda: tuiles(k))
        piece(lambda: c.tige((-LARGE / 2 - .23, yt + .13 + TOIT, 0), (LARGE / 2 + .23, yt + .13 + TOIT, 0), .075, tuile))

        def cheminee():
            for i in range(6):
                for q in (-.075, .075):
                    for z in (-.075, .075):
                        o = copie(b0[0], (.92 + q, yt + .62 + i * .125, -.34 + z), (0, (i % 2) * PI / 2, 0), (.145, .9, 1.05))
                        o.hide_render = False
            c.boite(.4, .07, .4, pierre, (.92, yt + 1.36, -.34))
            c.tour([(.07, 0), (.09, .16), (.06, .16), (.05, 0)], tuile, 24, (.92, yt + 1.39, -.34))
        piece(cheminee)

        def jardin():
            for i in range(5):
                c.tour([(0, 0), (.2, 0), (.19, .035), (0, .04)], pierre, 9, (-.05 + math.sin(i * 2) * .06, 0, 1.32 + i * .27), (0, i, 0), ech=(1.15, 1, .75))
            feuilles = c.grain('#2f8a4e', 1.4, 14, .45)
            nuage = bpy.data.textures.new('feuilles', 'CLOUDS')
            nuage.noise_scale = .1

            def boulede(r, m, p):
                o = c.boule(r, m, p, n=36)
                d = o.modifiers.new('relief', 'DISPLACE')
                d.texture, d.strength, d.mid_level = nuage, r * .7, .5
            for x, z, k in ((-2.05, .75, 1.05), (2.02, -.5, .85)):
                c.tour([(0, 0), (.09 * k, 0), (.055 * k, .25 * k), (.05 * k, .7 * k), (0, .7 * k)], c.laque('#5b3a22', .7, 0), 16, (x, 0, z))
                for dx, dy, dz, r in ((0, .9, 0, .36), (.22, .7, .1, .26), (-.22, .74, -.05, .27), (.02, 1.18, .02, .24), (.05, .8, .24, .22)):
                    boulede(r * k, feuilles, (x + dx * k, dy * k, z + dz * k))
            rose = c.laque('#f08bb4', .6, 0)
            for i in range(9):
                boulede(.16, feuilles, (.75 + i * .14, .11, 1.34 - i * .05))
                for _ in range(3):
                    c.boule(.03, rose, (.75 + i * .14 + random.uniform(-.09, .09), .24 + random.uniform(-.05, .03), 1.42 - i * .05 + random.uniform(-.03, .06)), n=8)
            c.boite(.03, .3, .03, dore, (-.62, .15, 1.75))
            c.boite(.2, .13, .13, vert, (-.62, .34, 1.75), biseau=.03)
        piece(jardin)

        # Le plan bleu de ce qui reste à payer.
        f = depuis()
        trait = c.lumiere('#5fd0ee', 1.1)
        L, F = LARGE / 2 + .01, FOND / 2 + .01

        def cadre(pts, clos=True):
            for a, b in zip(pts, pts[1:] + (pts[:1] if clos else [])):
                c.tige(a, b, .011, trait, 6)
        for e in (0, 1):
            for y in (base(e), base(e) + ETAGE):
                cadre([(-L, y, -F), (L, y, -F), (L, y, F), (-L, y, F)])
            for x in (-L, L):
                for z in (-F, F):
                    cadre([(x, base(e), z), (x, base(e) + ETAGE, z)], False)
        bas, haut, d = yt - .05, yt + TOIT + .17, FOND / 2 + .18
        for x in (-L - .21, L + .21):
            cadre([(x, bas, -d), (x, haut, 0), (x, bas, d)])
        for y, z in ((bas, -d), (haut, 0), (bas, d)):
            cadre([(-L - .21, y, z), (L + .21, y, z)], False)
        for m, ce, w, e, a, b in OUVERTURES:
            y0, y1 = base(e) + a * RANG, base(e) + b * RANG
            q = -L if m == 'g' else L
            cadre([(ce + u, v, F) if m == 'f' else (q, v, ce + u) for u, v in ((-w / 2, y0), (w / 2, y0), (w / 2, y1), (-w / 2, y1))])
        plan = f()
        PLACES['etapes'] = ETAPES
        for i in range(ETAPES + 1):
            n = round(i / ETAPES * len(morceaux))
            for j, m in enumerate(morceaux):
                for o in m:
                    o.hide_render = j >= n
            for o in plan:
                o.hide_render = i == ETAPES
            s.sc.render.filepath = ''
            garder = {o: o.hide_render for o in s.sc.objects}
            rendre(s, f'etape{i:02d}')
            for o, h in garder.items():
                o.hide_render = h

    def calendrier():
        s = studio((2.6, 2.6), 360, regard=(0, 1.05, 0), direction=(-.3, .2, 1), sol=0)
        dore, papier = c.or_poli(), c.laque('#f7f1e4', .55, .1)
        c.boite(2.0, .12, .95, c.or_brosse((3, 10, 10), .2), (0, .06, 0), biseau=.04)
        inc = -.14
        for i in range(5):
            c.boite(1.7, 1.72, .025, papier, (i * .004 - .008, .97 + i * .002, .06 - .12 + i * .032), (inc, 0, i * .004 - .008), .008)
        c.boite(1.72, .42, .2, c.email(c.VERT, c.VERT_CLAIR, 2.4), (0, 1.74, -.1), (inc, 0, 0), .04)
        c.boite(1.76, .03, .22, dore, (0, 1.53, -.065), (inc, 0, 0), .01)
        for x in (-.48, .48):
            c.tore(.13, .035, dore, (x, 1.93, -.13), (0, PI / 2, 0))
        z = lambda y: .098 - (y - .97) * math.tan(-inc)
        PLACES['date'] = [s.place((x, y, z(y))) for x, y in ((-.8, 1.48), (.8, 1.48), (.8, .16), (-.8, .16))]
        z2 = lambda y: .02 - (y - 1.74) * math.tan(-inc)
        PLACES['mois'] = [s.place((x, y, z2(y))) for x, y in ((-.8, 1.92), (.8, 1.92), (.8, 1.56), (-.8, 1.56))]
        rendre(s, 'corps')

    def drapeau():
        s = studio((2.9, 2.9), 360, regard=(.1, 1.0, 0), direction=(-.1, .2, 1), sol=0)
        roche = c.Matiere('roche', Roughness=.85)
        f = roche.n('ShaderNodeTexNoise', Scale=5, Detail=9, Roughness=.65)
        roche.l(roche.co, f.inputs[0])
        g = roche.n('ShaderNodeNewGeometry')
        xyz = roche.n('ShaderNodeSeparateXYZ')
        roche.l(roche.co, xyz.inputs[0])
        som = roche.n('ShaderNodeMath', operation='MULTIPLY_ADD')
        som.inputs[1].default_value = .55
        roche.l(f.outputs[0], som.inputs[0]); roche.l(xyz.outputs['Y'], som.inputs[2])
        roche.rampe(som.outputs[0], [(0, '#2c3a52'), (.72, '#5d6b85'), (.8, '#f4f7fb')])
        roche.bosse(f.outputs[0], .8, .08)
        n = 90
        random.seed(2)
        from mathutils import noise, Vector
        S, F = [], []
        for i in range(n + 1):
            for j in range(n + 1):
                x, z = (i / n - .5) * 2.5, (j / n - .5) * 2.5
                r = math.hypot(x, z)
                h = max(0, 1 - r / 1.15) ** 1.15
                y = h * .95 + h * .5 * noise.turbulence(Vector((x * 2.2 + 3, z * 2.2, 1)), 4, True) * min(1, r * 3) - .02
                S.append((x, y if r < 1.15 else -.02, z))
        for i in range(n):
            for j in range(n):
                q = i * (n + 1) + j
                if S[q][1] > -.02 or S[q + n + 2][1] > -.02:
                    F.append((q, q + 1, q + n + 2, q + n + 1))
        c.ajouter('roche', S, F, roche.m)
        dore = c.or_poli()
        c.tige((0, .75, 0), (0, 2.2, 0), .026, dore)
        c.boule(.065, dore, (0, 2.23, 0))
        S, F = [], []
        for i in range(41):
            u = i / 40
            for j in range(17):
                S.append((.02 + u * .98, 2.13 - j / 16 * .62 - u * .05 + math.sin(u * 7) * .025, math.sin(u * 6.5 + j * .06) * .13 * u ** .6))
        for i in range(40):
            for j in range(16):
                q = i * 17 + j
                F.append((q, q + 1, q + 18, q + 17))
        o = c.ajouter('drapeau', S, F, c.email(c.VERT, c.VERT_CLAIR, 3))
        e = o.modifiers.new('epaisseur', 'SOLIDIFY')
        e.thickness = .02
        rendre(s, 'corps')

    # ── Illustrations des écrans vides : petites, même studio ──
    def illustration(nom, faire, regard=(0, .8, 0), direction=(-.35, .35, 1), cadre=2.5):
        s = studio((cadre, cadre), 280, regard=regard, direction=direction, sol=0)
        faire()
        rendre(s, nom)

    def illustrations():
        def pieces():
            random.seed(1)
            for x, z, n, m in ((-.5, 0, 9, c.or_poli('a')), (.28, -.18, 14, c.or_poli('b')), (.2, .62, 4, c.metal('#dfe6ee', .22))):
                for i in range(n):
                    c.piece(.38, .1, m, (x + random.uniform(-.02, .02), .05 + i * .1, z + random.uniform(-.02, .02)))
            c.piece(.38, .1, c.or_poli('c'), (-.72, .37, .72), (PI / 2 - .25, 0, 0))
        illustration('pieces', pieces)

        def barres():
            c.boite(2, .1, .8, c.laque(c.NUIT_CLAIR), (0, .05, 0), biseau=.04)
            v, o = c.email(c.VERT, c.VERT_CLAIR, 3), c.or_brosse((14, 1, 14), .2)
            for i, h in enumerate((.45, .75, .6, 1.05, 1.4)):
                c.boite(.26, h, .34, o if i % 2 else v, (-.72 + i * .36, .1 + h / 2, 0), biseau=.03)
        illustration('barres', barres)

        def courbe():
            c.boite(2, 1.5, .1, c.laque(c.NUIT_CLAIR), (0, .87, -.1), (-.08, 0, 0), .05)
            for y in (.5, .85, 1.2):
                c.boite(1.7, .012, .02, c.metal('#6f86a5', .4), (0, y, -.01 - (y - .87) * .08), biseau=.003)
            p = [(-.78, .42), (-.45, .72), (-.15, .6), (.2, 1.02), (.45, .92), (.78, 1.38)]
            d = c.or_poli()
            c.tube([(x, y, .07) for x, y in p], .035, d)
            for x, y in p[1:-1]:
                c.boule(.05, d, (x, y, .07), n=20)
            c.boule(.1, c.email(c.VERT, c.VERT_CLAIR, 8), (*p[-1], .07), n=32)
            c.boite(1.4, .1, .5, c.or_brosse(), (0, .06, -.05))
        illustration('courbe', courbe)

        def carnet():
            v = c.laque('#0a6b49', .5, .3)
            q = (-PI / 2 + .95, .0, .12)
            f = depuis()
            c.boite(1.25, 1.65, .05, v, (0, 0, -.12), biseau=.02)
            c.boite(1.18, 1.56, .2, c.laque('#f4ecd9', .7, 0), (.02, 0, 0), biseau=.01)
            c.boite(1.25, 1.65, .05, v, (0, 0, .12), biseau=.02)
            c.boite(.07, 1.67, .3, c.or_poli(), (.42, 0, 0), biseau=.01)
            c.boite(.62, .36, .02, c.or_brosse(), (-.12, .36, .148), biseau=.01)
            groupe = f()
            p = bpy.data.objects.new('p', None)
            bpy.context.scene.collection.objects.link(p)
            for o in groupe:
                o.parent = p
            p.parent, p.location, p.rotation_euler = c.RACINE, (0, .78, 0), (-.38, 0, .08)
            c.tige((-.95, .07, .75), (.35, .1, 1.0), .05, c.or_poli('stylo'))
            c.tour([(0, 0), (.05, .16)], c.laque(c.NUIT), 20, (-1.1, .066, .72), (0, 0, -PI / 2))
        illustration('carnet', carnet)

        def recu():
            S, F = [], []
            for i in range(61):
                y = i / 60
                for x in (-.55, .55):
                    S.append((x, .18 + y * 1.4, math.sin(y * 5) * .07 - .05))
            F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(60)]
            o = c.ajouter('papier', S, F, c.laque('#f7f1e4', .6, .1))
            o.modifiers.new('e', 'SOLIDIFY').thickness = .02
            for i in range(6):
                y = (1.38 - i * .17)
                z = math.sin((y - .18) / 1.4 * 5) * .07 - .03
                c.boite(.45, .045, .02, c.laque('#8494a8'), (-.22, y, z), biseau=.004)
                c.boite(.2, .045, .02, c.or_poli() if i % 2 else c.email(c.VERT, c.VERT_CLAIR, 8), (.33, y, z), biseau=.004)
            c.boite(1.4, .22, .5, c.or_brosse(), (0, .11, -.02), biseau=.05)
            c.boite(1.16, .03, .1, c.laque(c.NUIT), (0, .225, -.02), biseau=.01)
        illustration('recu', recu)

        def cartes():
            for i, m in enumerate((c.email(c.NUIT, c.NUIT_CLAIR, 2), c.email(c.VERT, c.VERT_CLAIR, 2), c.or_brosse((1, 16, 16), .2))):
                r = (-.3, 0, .32 - i * .28)
                f = depuis()
                c.plaque([[(x * .8, y * .5) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]], 0, .05, m, .024)
                c.boite(.22, .17, .02, c.or_poli() if i < 2 else c.metal('#dfe6ee', .25), (-.5, .08, .055), biseau=.01)
                for k in range(3):
                    c.boite(.26, .035, .012, c.metal('#e8edf4', .3), (-.5 + k * .34, -.26, .053), biseau=.004)
                groupe = f()
                p = bpy.data.objects.new('p', None)
                bpy.context.scene.collection.objects.link(p)
                for o in groupe:
                    o.parent = p
                p.parent, p.location, p.rotation_euler = c.RACINE, (.05 * i - .05, .98 - i * .16, -.35 + i * .3), r
        illustration('cartes', cartes)

        def loupe():
            d = c.or_poli()
            v = c.Matiere('verre', Roughness=.02, Base_Color=c.lin('#dff3ff'), Transmission_Weight=1, IOR=1.2)
            c.tore(.55, .075, d, (.12, 1.18, .1))
            c.disque(.53, .06, v.m, (.12, 1.18, .1), (PI / 2, 0, 0), .02)
            a = -PI * .75
            u = (math.cos(a), math.sin(a))
            c.tige((.12 + u[0] * .6, 1.18 + u[1] * .6, .1), (.12 + u[0] * .8, 1.18 + u[1] * .8, .1), .06, d)
            c.tige((.12 + u[0] * .8, 1.18 + u[1] * .8, .1), (.12 + u[0] * 1.45, 1.18 + u[1] * 1.45, .1), .1, c.email(c.VERT, c.VERT_CLAIR, 6))
            c.boule(.11, d, (.12 + u[0] * 1.47, 1.18 + u[1] * 1.47, .1), n=32)
            for i, h in enumerate((.3, .5, .42, .72)):
                c.boite(.2, h, .2, c.or_brosse((12, 1, 12), .2), (-.1 + i * .27, h / 2, -.35), biseau=.02)
        illustration('loupe', loupe)

        def portefeuille():
            cuir = c.grain('#0a5a3f', .35, 40, .12)
            for i, m in enumerate((c.laque('#f4ecd9', .6, 0), c.or_brosse())):
                c.boite(1.3, .7, .02, m, (.05 - i * .1, .95 - i * .1, -.05 + i * .06), (0, 0, .06 - i * .1), .006)
            c.boite(1.75, 1.1, .16, cuir, (0, .56, -.16), biseau=.07)
            c.boite(1.75, 1.02, .16, cuir, (0, .52, .12), biseau=.07)
            c.tube([(x, y, .205) for x, y in ((-.8, .1), (.8, .1), (.8, .95), (-.8, .95), (-.8, .1))], .008, c.or_poli())
            c.boite(.5, .3, .1, cuir, (.68, .55, .2), biseau=.05)
            c.disque(.075, .06, c.or_poli(), (.56, .55, .26), (PI / 2, 0, 0), .02, 32)
        illustration('portefeuille', portefeuille)

    return dict(maison=maison, calendrier=calendrier, drapeau=drapeau, illustrations=illustrations)
