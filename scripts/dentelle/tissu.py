"""Du dessin au tissu : léger tombé, reflet des fils, ombre portée, puis les images du site.

python3 scripts/dentelle/tissu.py <dossier où rendre.mjs a posé ses PNG>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

DOSSIER = Path(sys.argv[1])
SORTIE = Path(__file__).resolve().parents[2] / "public" / "media" / "lettre"
hasard = np.random.default_rng(4)

# ombre portée de chaque pan (flou, décalage, force) et largeurs servies (qualité, transparence)
PANS = {
    "dos": {"ombre": [], "largeurs": (640,), "qualite": (38, 30)},
    "rabat": {"ombre": [], "largeurs": (640, 960), "qualite": (45, 40)},
    "devant": {"ombre": [(9, 9, 0.30), (3, 3, 0.2)], "largeurs": (640, 960), "qualite": (45, 40)},
}


def bruit(h, w, pas):
    grain = hasard.random((h // pas + 3, w // pas + 3)).astype("f4")
    return np.asarray(Image.fromarray(grain).resize((w, h), Image.BICUBIC)) * 2 - 1


def flou(a, s):
    image = Image.fromarray((np.clip(a, 0, 1) * 255).astype("u1"))
    return np.asarray(image.filter(ImageFilter.GaussianBlur(s))).astype("f4") / 255


def tissu(pan):
    brut = np.asarray(Image.open(DOSSIER / f"brut-{pan}.png").convert("RGBA")).astype("f4") / 255
    opacite, noir = brut[..., 3], brut[..., 0]
    h, w = opacite.shape
    # tombé du tissu : le rabat ondule un peu plus que l'enveloppe, dont les bords restent droits
    k = 1 if pan == "rabat" else 0.45
    dx = (bruit(h, w, 170) * 4 + bruit(h, w, 46) * 1.5) * k
    dy = (bruit(h, w, 150) * 4 + bruit(h, w, 40) * 1.5) * k
    yy, xx = np.mgrid[0:h, 0:w].astype("f4")
    x, y = np.clip(xx + dx, 0, w - 1.001), np.clip(yy + dy, 0, h - 1.001)
    x0, y0 = x.astype("i4"), y.astype("i4")
    fx, fy = x - x0, y - y0

    def deplace(i):
        haut = i[y0, x0] * (1 - fx) + i[y0, x0 + 1] * fx
        bas = i[y0 + 1, x0] * (1 - fx) + i[y0 + 1, x0 + 1] * fx
        return haut * (1 - fy) + bas * fy

    opacite, noir = deplace(opacite), deplace(noir)
    # reflet des fils : la lumière vient d'en haut à gauche
    gy, gx = np.gradient(flou(opacite * (1 - noir * 0.6), 1.6))
    fin = np.clip((gx * 0.7 + gy) * 5.5, 0, 1) ** 1.15
    gy, gx = np.gradient(flou(opacite, 9))
    large = np.clip((gx + gy) * 16, 0, 0.6)
    ton = 10 / 255 + noir * 0.35 + fin * 0.30 + large * 0.10 + np.clip(bruit(h, w, 90), 0, 1) * 0.035
    ombre = np.zeros_like(opacite)
    for s, d, force in PANS[pan]["ombre"]:
        ombre = np.maximum(ombre, np.roll(np.roll(flou(opacite, s), int(d * 1.1), 0), int(d), 1) * force)
    total = opacite + ombre * (1 - opacite)
    couleur = np.where(total > 1e-3, (ton * opacite + 0.04 * ombre * (1 - opacite)) / np.maximum(total, 1e-3), 0)
    pixels = np.dstack([np.clip(couleur, 0, 1)] * 3 + [np.clip(total, 0, 1)])
    return Image.fromarray((pixels * 255).astype("u1"), "RGBA").resize((w // 2, h // 2), Image.LANCZOS)


SORTIE.mkdir(parents=True, exist_ok=True)
for pan, reglage in PANS.items():
    image = tissu(pan)
    if pan == "dos":
        # le même noir dans l'ouverture, plus léger derrière le devant pour que ses fleurs se lisent
        devant = Image.open(DOSSIER / "brut-devant.png").getchannel("A").resize(image.size, Image.LANCZOS)
        cache = flou(np.asarray(devant).astype("f4") / 255, 16)
        pixels = np.asarray(image).copy()
        pixels[..., 3] = (pixels[..., 3] * (0.94 - 0.52 * np.clip(cache * 1.9, 0, 1))).astype("u1")
        image = Image.fromarray(pixels, "RGBA")
    qualite, transparence = reglage["qualite"]
    for largeur in reglage["largeurs"]:
        fichier = SORTIE / f"{pan}-{largeur}.webp"
        petite = image.resize((largeur, round(image.height * largeur / image.width)), Image.LANCZOS)
        petite.save(fichier, "WEBP", quality=qualite, alpha_quality=transparence, method=6)
        print(fichier.name, petite.size, fichier.stat().st_size // 1024, "Ko")
