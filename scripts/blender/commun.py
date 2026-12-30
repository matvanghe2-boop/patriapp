"""Atelier commun des objets de Patrium, rendus une fois pour toutes dans Blender.

Repère des objets : celui des scènes three.js (x à droite, y en haut, z vers
l'oeil). `RACINE` fait la conversion vers celui de Blender.
Lancement : voir scripts/blender/rendre.py.
"""
import bpy, math, mathutils
from mathutils import Vector as Vec

PI, TOUR = math.pi, 2 * math.pi
RACINE = None


def lin(h, a=1):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (a,)


def monde(p):
    return Vec((p[0], -p[2], p[1]))


# ── Matières ────────────────────────────────────────────────────────────────
class Matiere:
    def __init__(s, nom, **k):
        s.m = bpy.data.materials.new(nom)
        s.m.use_nodes = True
        s.t = s.m.node_tree
        s.b = s.t.nodes['Principled BSDF']
        for a, v in k.items():
            s.b.inputs[a.replace('_', ' ')].default_value = v
        s.co = s.n('ShaderNodeTexCoord').outputs['Object']

    def n(s, genre, **k):
        x = s.t.nodes.new(genre)
        for a, v in k.items():
            if a in x.inputs:
                x.inputs[a].default_value = v
            else:
                setattr(x, a, v)
        return x

    def l(s, a, b):
        s.t.links.new(a, b)

    def etirer(s, ech, rot=(0, 0, 0)):
        x = s.n('ShaderNodeMapping')
        x.inputs['Scale'].default_value = ech
        x.inputs['Rotation'].default_value = rot
        s.l(s.co, x.inputs[0])
        return x.outputs[0]

    def rampe(s, f, stops, vers='Base Color'):
        x = s.n('ShaderNodeValToRGB')
        e = x.color_ramp.elements
        while len(e) < len(stops):
            e.new(.5)
        for q, (p, c) in zip(e, stops):
            q.position = p
            q.color = lin(c)
        s.l(f, x.inputs[0])
        if vers:
            s.l(x.outputs[0], s.b.inputs[vers])
        return x.outputs[0]

    def bosse(s, f, force, dist):
        x = s.n('ShaderNodeBump', Strength=force, Distance=dist)
        s.l(f, x.inputs['Height'])
        s.l(x.outputs[0], s.b.inputs['Normal'])


def or_poli(nom='or poli', c='#fcc458', r=.17):
    m = Matiere(nom, Metallic=1, Roughness=r, Base_Color=lin(c))
    f = m.n('ShaderNodeTexNoise', Scale=6, Detail=5)
    m.l(m.co, f.inputs[0])
    m.bosse(f.outputs[0], .1, .02)
    return m.m


def or_brosse(ech=(.6, 22, 22), force=.35):
    m = Matiere('or brosse', Metallic=1, Roughness=.28, Base_Color=lin('#f2b13a'))
    f = m.n('ShaderNodeTexNoise', Scale=5, Detail=7)
    m.l(m.etirer(ech), f.inputs[0])
    m.bosse(f.outputs[0], force, .02)
    return m.m


def metal(c, r=.3, ech=None, force=.25):
    m = Matiere('metal ' + c, Metallic=1, Roughness=r, Base_Color=lin(c))
    if ech:
        f = m.n('ShaderNodeTexNoise', Scale=5, Detail=7)
        m.l(m.etirer(ech), f.inputs[0])
        m.bosse(f.outputs[0], force, .02)
    return m.m


def tourne_poli(c, r=.3, freq=9):
    """Métal tourné : des cercles fins autour de l'axe y de l'objet."""
    m = Matiere('tourne ' + c, Metallic=1, Roughness=r, Base_Color=lin(c))
    w = m.n('ShaderNodeTexWave', wave_type='RINGS', rings_direction='Y', Scale=freq)
    m.l(m.co, w.inputs[0])
    m.bosse(w.outputs['Fac'], .18, .02)
    return m.m


def email(c, clair=None, freq=2.6, axe='Y', force=.25):
    """Émail translucide sur un métal guilloché."""
    m = Matiere('email ' + c, Metallic=.7, Roughness=.24, Coat_Weight=1, Coat_Roughness=.03, Base_Color=lin(c))
    w = m.n('ShaderNodeTexWave', wave_type='RINGS', rings_direction=axe, Scale=freq)
    m.l(m.co, w.inputs[0])
    m.bosse(w.outputs['Fac'], force, .03)
    if clair:
        m.rampe(w.outputs['Fac'], [(0, c), (1, clair)])
    return m.m


VERT, VERT_CLAIR = '#06704b', '#17b07c'
NUIT, NUIT_CLAIR = '#0b2340', '#15446c'


def porcelaine(c='#f6ecdc'):
    return Matiere('porcelaine', Roughness=.22, Base_Color=lin(c), Coat_Weight=1, Coat_Roughness=.04,
                   Subsurface_Weight=.15, Subsurface_Radius=(.3, .2, .1)).m


def laque(c, r=.35, coat=.7):
    return Matiere('laque ' + c, Roughness=r, Base_Color=lin(c), Coat_Weight=coat, Coat_Roughness=.08).m


def grain(c, force=.5, ech=24, variation=.25):
    m = Matiere('grain ' + c, Roughness=.85, Base_Color=lin(c))
    f = m.n('ShaderNodeTexNoise', Scale=ech, Detail=4)
    m.l(m.co, f.inputs[0])
    m.bosse(f.outputs[0], force, .03)
    x = m.n('ShaderNodeHueSaturation', Color=lin(c))
    v = m.n('ShaderNodeMapRange')
    v.inputs['From Min'].default_value, v.inputs['From Max'].default_value = .3, .7
    v.inputs['To Min'].default_value, v.inputs['To Max'].default_value = 1 - variation, 1 + variation
    m.l(f.outputs[0], v.inputs[0])
    m.l(v.outputs[0], x.inputs['Value'])
    m.l(x.outputs[0], m.b.inputs['Base Color'])
    return m.m


def lumiere(c, force):
    m = Matiere('lumiere ' + c, Base_Color=lin(c), Emission_Color=lin(c), Emission_Strength=force)
    return m.m


# ── Formes ──────────────────────────────────────────────────────────────────
def ajouter(nom, sommets, faces, mat, lisse=True, biseau=0, segments=3, pos=(0, 0, 0), rot=(0, 0, 0), ech=(1, 1, 1)):
    me = bpy.data.meshes.new(nom)
    me.from_pydata(sommets, [], faces)
    me.validate()
    return poser(nom, me, mat, lisse, biseau, segments, pos, rot, ech)


def poser(nom, me, mat, lisse=True, biseau=0, segments=3, pos=(0, 0, 0), rot=(0, 0, 0), ech=(1, 1, 1)):
    if mat:
        me.materials.append(mat)
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = RACINE
    o.location, o.rotation_euler, o.scale = pos, rot, ech
    if biseau:
        b = o.modifiers.new('biseau', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = biseau, segments, 'ANGLE', math.radians(35)
        b.harden_normals = False
    if lisse:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(38))
    return o


def boite(w, h, d, mat, pos=(0, 0, 0), rot=(0, 0, 0), biseau=.03, nom='boite'):
    a, b, c = w / 2, h / 2, d / 2
    s = [(x, y, z) for x in (-a, a) for y in (-b, b) for z in (-c, c)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return ajouter(nom, s, f, mat, True, biseau, 3, pos, rot)


def tour(profil, mat, n=96, pos=(0, 0, 0), rot=(0, 0, 0), biseau=0, nom='tour', ech=(1, 1, 1)):
    """Profil [(rayon, y)] tourné autour de l'axe y."""
    s, f = [], []
    for r, y in profil:
        for i in range(n):
            a = i / n * TOUR
            s.append((max(r, 1e-4) * math.cos(a), y, max(r, 1e-4) * math.sin(a)))
    for j in range(len(profil) - 1):
        for i in range(n):
            k = (i + 1) % n
            f.append((j * n + i, (j + 1) * n + i, (j + 1) * n + k, j * n + k))
    return ajouter(nom, s, f, mat, True, biseau, 3, pos, rot, ech)


def disque(r, h, mat, pos=(0, 0, 0), rot=(0, 0, 0), biseau=.02, n=64):
    b = min(biseau, h / 2.2, r / 2)
    p = [(0, -h / 2), (r - b, -h / 2)]
    for i in range(1, 5):
        a = i / 4 * PI / 2
        p.append((r - b + b * math.sin(a), -h / 2 + b - b * math.cos(a)))
    for i in range(0, 5):
        a = i / 4 * PI / 2
        p.append((r - b + b * math.cos(a), h / 2 - b + b * math.sin(a)))
    p.append((0, h / 2))
    return tour(p, mat, n, pos, rot)


def tore(R, r, mat, pos=(0, 0, 0), rot=(0, 0, 0), arc=TOUR, debut=0, n=96, m=16):
    """Anneau dans le plan xy."""
    clos = arc >= TOUR - 1e-6
    s, f = [], []
    N = n if clos else n + 1
    for i in range(N):
        a = debut + i / n * arc
        for j in range(m):
            b = j / m * TOUR
            s.append(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
    for i in range(n):
        k = (i + 1) % N
        for j in range(m):
            q = (j + 1) % m
            f.append((i * m + j, k * m + j, k * m + q, i * m + q))
    return ajouter('tore', s, f, mat, True, 0, 3, pos, rot)


def boule(r, mat, pos=(0, 0, 0), ech=(1, 1, 1), rot=(0, 0, 0), n=48):
    p = [(r * math.sin(i / n * PI), -r * math.cos(i / n * PI)) for i in range(n + 1)]
    return tour(p, mat, n * 2, pos, rot, ech=ech)


def tige(a, b, r, mat, n=20):
    a, b = Vec(a), Vec(b)
    d = b - a
    o = tour([(0, 0), (r, 0), (r, d.length), (0, d.length)], mat, n)
    o.location = a
    o.rotation_euler = Vec((0, 1, 0)).rotation_difference(d).to_euler()
    return o


def tube(points, r, mat, n=12):
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    s = cu.splines.new('POLY')
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points):
        p.co = (*q, 1)
    cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = r, n // 4, True
    cu.materials.append(mat)
    o = bpy.data.objects.new('tube', cu)
    bpy.context.scene.collection.objects.link(o)
    o.parent = RACINE
    return o


def plaque(boucles, z0, z1, mat, biseau=.03, pos=(0, 0, 0), rot=(0, 0, 0)):
    """Contour(s) dans le plan xy, épais de z0 à z1, bords arrondis."""
    cu = bpy.data.curves.new('plaque', 'CURVE')
    cu.dimensions, cu.fill_mode = '2D', 'BOTH'
    for b in boucles:
        s = cu.splines.new('POLY')
        s.points.add(len(b) - 1)
        for p, (x, y) in zip(s.points, b):
            p.co = (x, y, 0, 1)
        s.use_cyclic_u = True
    cu.extrude = (z1 - z0) / 2 - biseau
    cu.bevel_depth, cu.bevel_resolution, cu.offset = biseau, 4, -biseau
    cu.materials.append(mat)
    o = bpy.data.objects.new('plaque', cu)
    bpy.context.scene.collection.objects.link(o)
    o.parent = RACINE
    m = mathutils.Euler(rot).to_matrix()
    o.location = Vec(pos) + m @ Vec((0, 0, (z0 + z1) / 2))
    o.rotation_euler = rot
    return o


def cercle(r, n=96, cx=0, cy=0):
    return [(cx + r * math.cos(i / n * TOUR), cy + r * math.sin(i / n * TOUR)) for i in range(n)]


def lingot(L, H, W, mat, pos=(0, 0, 0), rot=(0, 0, 0), biseau=.03):
    a, b, c, d = L / 2, W / 2, L / 2 - H * .42, W / 2 - H * .42
    h = H / 2
    s = [(-a, -h, -b), (a, -h, -b), (a, -h, b), (-a, -h, b), (-c, h, -d), (c, h, -d), (c, h, d), (-c, h, d)]
    f = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    return ajouter('lingot', s, f, mat, True, biseau, 4, pos, rot)


def piece(r, h, mat, pos=(0, 0, 0), rot=(0, 0, 0), n=72):
    """Pièce à rebord et tranche cannelée, à plat."""
    p = [(0, -h / 2 + h * .12), (r * .8, -h / 2 + h * .12), (r * .84, -h / 2), (r * .97, -h / 2), (r, -h / 2 + h * .1),
         (r, h / 2 - h * .1), (r * .97, h / 2), (r * .84, h / 2), (r * .8, h / 2 - h * .12), (0, h / 2 - h * .12)]
    return tour(p, mat, n, pos, rot, biseau=h * .05)


# ── Studio ──────────────────────────────────────────────────────────────────
def lampe(loc, taille, energie, c, tailley=None, vise=(0, 0, 0)):
    l = bpy.data.lights.new('lampe', 'AREA')
    l.energy, l.color, l.size = energie, c, taille
    if tailley:
        l.shape, l.size_y = 'RECTANGLE', tailley
    o = bpy.data.objects.new('lampe', l)
    o.location = monde(loc)
    o.rotation_euler = (monde(vise) - monde(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


class Studio:
    """Caméra SANS perspective : chaque calque se superpose au suivant, et un
    point de l'objet a une place exacte dans l'image, que l'appli peut calculer."""

    def __init__(s, cadre, regard=(0, 0, 0), direction=(0, 0, 1), px=640, ech=40, k=1, sol=None, fond=.95):
        global RACINE
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = s.sc = bpy.context.scene
        RACINE = bpy.data.objects.new('racine', None)
        RACINE.rotation_euler = (PI / 2, 0, 0)
        sc.collection.objects.link(RACINE)
        s.cadre, s.regard = cadre, Vec(regard)
        s.dir = Vec(direction).normalized()
        s.droite = Vec((0, 1, 0)).cross(s.dir).normalized()
        s.haut = s.dir.cross(s.droite)
        c = bpy.data.cameras.new('c')
        c.type, c.ortho_scale, c.clip_end = 'ORTHO', max(cadre), 200
        o = bpy.data.objects.new('c', c)
        o.location = monde(s.regard + s.dir * 40)
        d, h, a = monde(s.droite), monde(s.haut), monde(s.dir)
        o.rotation_euler = mathutils.Matrix((d, h, a)).transposed().to_euler()
        sc.collection.objects.link(o)
        sc.camera = o
        r = sc.render
        r.engine, r.film_transparent = 'CYCLES', True
        sc.cycles.film_transparent_glass = True
        r.resolution_x, r.resolution_y = px, round(px * cadre[1] / cadre[0])
        sc.cycles.samples, sc.cycles.use_denoising = ech, True
        sc.cycles.max_bounces, sc.cycles.caustics_reflective, sc.cycles.caustics_refractive = 8, False, False
        sc.view_settings.view_transform, sc.view_settings.look = 'Standard', 'None'
        sc.view_settings.exposure = -.3
        r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'
        # Panneaux lumineux du studio, à l'échelle de l'objet.
        e = max(cadre) / 6 * k
        v = tuple(s.regard)
        P = lambda x, y, z: (v[0] + x * e, v[1] + y * e, v[2] + z * e)
        q = e * e
        lampe(P(-6, 8, 7), 4.5 * e, 1100 * q, (1, .93, .82), vise=v)
        lampe(P(8, 3, 4), 2 * e, 380 * q, (.75, .87, 1), 7 * e, v)
        lampe(P(0, -3, 9), 7 * e, 230 * q, (1, .88, .7), 2 * e, v)
        lampe(P(-8, 1, -4), 2 * e, 420 * q, (.85, .95, 1), 6 * e, v)
        w = bpy.data.worlds.new('w')
        sc.world = w
        w.use_nodes = True
        t = w.node_tree
        co = t.nodes.new('ShaderNodeTexCoord')
        on = t.nodes.new('ShaderNodeTexWave')
        on.bands_direction = 'DIAGONAL'
        on.inputs['Scale'].default_value, on.inputs['Distortion'].default_value = .55, 1.5
        cr = t.nodes.new('ShaderNodeValToRGB')
        cr.color_ramp.elements[0].color, cr.color_ramp.elements[0].position = (.1, .1, .11, 1), .35
        cr.color_ramp.elements[1].color = (.95, .88, .78, 1)
        t.links.new(co.outputs['Generated'], on.inputs[0])
        t.links.new(on.outputs['Fac'], cr.inputs[0])
        t.links.new(cr.outputs[0], t.nodes['Background'].inputs[0])
        t.nodes['Background'].inputs[1].default_value = fond
        if sol is not None:
            g = 60
            p = ajouter('sol', [(-g, 0, -g), (g, 0, -g), (g, 0, g), (-g, 0, g)], [(0, 3, 2, 1)], None, False, pos=(0, sol, 0))
            p.is_shadow_catcher = True
            s.sol = p

    def place(s, p):
        """Place d'un point dans l'image, de 0 à 1 depuis le coin haut gauche."""
        d = Vec(p) - s.regard
        return [round(.5 + d.dot(s.droite) / s.cadre[0], 5), round(.5 - d.dot(s.haut) / s.cadre[1], 5)]

    def rendre(s, fichier, montrer=None, ombres=True):
        """`montrer` : les seuls objets visibles ; les autres gardent leurs ombres si `ombres`."""
        for o in s.sc.objects:
            if o.type in ('MESH', 'CURVE', 'FONT', 'META'):
                vu = montrer is None or o in montrer
                o.visible_camera = vu
                if not ombres:
                    o.hide_render = not vu
        s.sc.render.filepath = fichier
        bpy.ops.render.render(write_still=True)
        for o in s.sc.objects:
            if o.type in ('MESH', 'CURVE', 'FONT', 'META'):
                o.visible_camera, o.hide_render = True, False


def depuis():
    """Les objets ajoutés depuis cet appel : `f = depuis() ; … ; f()`."""
    avant = set(bpy.data.objects)
    return lambda: [o for o in bpy.data.objects if o not in avant]
