"""Dessins de Nova OS 1.2 (générés une fois, rangés dans le dépôt) :
- fond d'écran 1920x1080 et écran de connexion (usr/share/backgrounds/nova/nova.png)
- sphère animée du démarrage (Plymouth) : 48 images sphere-NN.png + titre.png
- fond du menu de la clé (GRUB de l'image et thème Ventoy)
Sphère de points répartis en spirale de Fibonacci (comme Majordome), qui tourne sur elle-même.
Lancer : python3 dessins.py  (pycairo)"""
import cairo, math, os

ICI = os.path.dirname(os.path.abspath(__file__))
PLY = os.path.join(ICI, 'fichiers/usr/share/plymouth/themes/nova')
FOND = os.path.join(ICI, 'fichiers/usr/share/backgrounds/nova')
os.makedirs(PLY, exist_ok=True); os.makedirs(FOND, exist_ok=True)
os.makedirs(os.path.join(ICI, 'iso'), exist_ok=True); os.makedirs(os.path.join(ICI, 'ventoy/theme'), exist_ok=True)

CYAN = (111 / 255, 246 / 255, 255 / 255)
N = 420
PTS = []
for i in range(N):
    y = 1 - (i + .5) / N * 2
    r = math.sqrt(1 - y * y)
    a = i * math.pi * (3 - math.sqrt(5))
    PTS.append((math.cos(a) * r, y, math.sin(a) * r))


def sphere(c, cx, cy, R, angle, halo=True):
    if halo:
        g = cairo.RadialGradient(cx, cy, R * .1, cx, cy, R * 1.7)
        g.add_color_stop_rgba(0, CYAN[0], CYAN[1], CYAN[2], .28)
        g.add_color_stop_rgba(.5, CYAN[0], CYAN[1], CYAN[2], .08)
        g.add_color_stop_rgba(1, CYAN[0], CYAN[1], CYAN[2], 0)
        c.set_source(g); c.arc(cx, cy, R * 1.7, 0, 2 * math.pi); c.fill()
    ca, sa = math.cos(angle), math.sin(angle)
    inc = .35; ci, si = math.cos(inc), math.sin(inc)
    proj = []
    for x, y, z in PTS:
        x2, z2 = x * ca + z * sa, -x * sa + z * ca
        y2, z3 = y * ci - z2 * si, y * si + z2 * ci
        proj.append((z3, x2, y2))
    proj.sort()
    for z, x, y in proj:
        p = (z + 1) / 2
        c.set_source_rgba(CYAN[0] * (.55 + .45 * p), CYAN[1], CYAN[2], .18 + .82 * p)
        c.arc(cx + x * R, cy + y * R, R * (.012 + .018 * p), 0, 2 * math.pi); c.fill()
    # cœur lumineux
    g = cairo.RadialGradient(cx, cy, 0, cx, cy, R * .55)
    g.add_color_stop_rgba(0, 1, 1, 1, .85)
    g.add_color_stop_rgba(.25, CYAN[0], CYAN[1], CYAN[2], .45)
    g.add_color_stop_rgba(1, CYAN[0], CYAN[1], CYAN[2], 0)
    c.set_source(g); c.arc(cx, cy, R * .55, 0, 2 * math.pi); c.fill()


def ciel(c, W, H):
    g = cairo.RadialGradient(W * .5, H * .42, 50, W * .5, H * .42, W * .85)
    g.add_color_stop_rgb(0, 0x12 / 255, 0x24 / 255, 0x46 / 255)
    g.add_color_stop_rgb(.55, 0x0a / 255, 0x12 / 255, 0x26 / 255)
    g.add_color_stop_rgb(1, 0x04 / 255, 0x07 / 255, 0x12 / 255)
    c.set_source(g); c.paint()
    import random
    rnd = random.Random(7)
    for _ in range(int(W * H / 9000)):
        c.set_source_rgba(1, 1, 1, rnd.uniform(.15, .6))
        c.arc(rnd.uniform(0, W), rnd.uniform(0, H), rnd.choice([.6, .8, 1, 1.4]), 0, 2 * math.pi); c.fill()


def texte(c, t, x, y, taille, gras=True, alpha=.95, centre=True):
    c.select_font_face('DejaVu Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if gras else cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(taille)
    e = c.text_extents(t)
    c.move_to(x - e.x_advance / 2 if centre else x, y)
    c.set_source_rgba(1, 1, 1, alpha); c.show_text(t)


# ---------- fond d'écran ----------
W, H = 1920, 1080
s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); c = cairo.Context(s)
ciel(c, W, H)
for i, r in enumerate([430, 330, 250]):
    c.set_line_width(2 + i); c.set_source_rgba(CYAN[0], CYAN[1], CYAN[2], .05 + i * .03)
    c.arc(W * .5, H * .44, r, 0, 2 * math.pi); c.stroke()
sphere(c, W * .5, H * .44, 190, .6)
texte(c, 'Nova OS', W * .5, H * .44 + 330, 64)
texte(c, 'Votre système, partout avec vous', W * .5, H * .44 + 380, 24, False, .55)
s.write_to_png(os.path.join(FOND, 'nova.png'))

# ---------- démarrage (Plymouth) : sphère qui tourne ----------
for k in range(48):
    S = 320
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); c = cairo.Context(s)
    sphere(c, S / 2, S / 2, 100, k / 48 * 2 * math.pi)
    s.write_to_png(os.path.join(PLY, 'sphere-%02d.png' % k))
s = cairo.ImageSurface(cairo.FORMAT_ARGB32, 520, 110); c = cairo.Context(s)
texte(c, 'Nova OS', 260, 58, 48)
texte(c, 'Démarrage…', 260, 96, 20, False, .55)
s.write_to_png(os.path.join(PLY, 'titre.png'))

# ---------- menu de la clé : fond du menu (GRUB de l'image et thème Ventoy) ----------
for dest, sous in [(os.path.join(ICI, 'iso/fond.png'), 'Choisissez avec les flèches, validez avec Entrée'),
                   (os.path.join(ICI, 'ventoy/theme/fond.png'), 'Clé Nova : choisissez un système')]:
    W, H = 1024, 768
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); c = cairo.Context(s)
    ciel(c, W, H)
    sphere(c, W * .5, 140, 80, .9)
    texte(c, 'Nova OS', W * .5, 272, 34)
    texte(c, sous, W * .5, H - 36, 16, False, .5)
    s.write_to_png(dest)
print('dessins faits')
