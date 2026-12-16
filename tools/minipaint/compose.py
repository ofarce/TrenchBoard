"""Composition « peintre de figurines » à partir des cartes cuites (valeurs sRGB, tableaux numpy H×W).

base   : couleur de fond de chaque zone
par1   : metal, rough, wash          par2 : hl, grime, rust (recette de la zone)
aux    : courbure (0.5 = plat), orientation vers le haut, masque de salissure
aux2   : bruit de rouille, bruit fin (facultatif)
ao     : occlusion ambiante
Rend (albedo, orm) : couleur peinte et carte occlusion/rugosité/métal.
"""
import numpy as np


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def compose(base, par1, par2, aux, ao, aux2=None):
    c = aux[..., 0] * 2 - 1; upv = aux[..., 1] * 2 - 1; dirt = aux[..., 2]
    metal, rough, wash = par1[..., 0], par1[..., 1], par1[..., 2]
    hl, grime_k = par2[..., 0], par2[..., 1]; rust_k = par2[..., 2] if aux2 is not None else 0 * hl
    cav, edge = np.clip(-c, 0, 1), np.clip(c, 0, 1)
    col = base.copy()
    if aux2 is not None:                                   # rouille : taches brun-orangé surtout dans les creux, vert-de-gris par points
        rn, fine = aux2[..., 0], aux2[..., 1]
        r = (rust_k * sm(0.35, 0.8, rn * (0.75 + 0.5 * cav)))[..., None]
        rust = np.array([0.45, 0.24, 0.11]) * (0.75 + 0.5 * fine[..., None])
        col = col + (rust - col) * r * 0.85
        v = (rust_k * sm(0.72, 0.9, fine) * sm(0.1, 0.5, cav))[..., None]
        col = col + (np.array([0.33, 0.5, 0.45]) - col) * v * 0.7
        metal = metal * (1 - 0.8 * r[..., 0]); rough = rough + (0.85 - rough) * r[..., 0]
    shade = (0.38 + 0.62 * np.clip(ao, 0, 1) ** 1.25) * (1 - 0.5 * sm(0.05, 0.6, cav))   # lavis : creux et occlusions
    col *= (1 - wash + wash * shade)[..., None]
    col *= (0.84 + 0.22 * sm(-0.6, 0.9, upv))[..., None]                                 # éclairage zénithal
    lift = np.minimum(1, base * 1.6 + 0.07)                                               # brossage à sec des arêtes
    k = (sm(0.1, 0.55, edge) * hl)[..., None]; col = col + (lift - col) * k
    g = (grime_k * sm(0.45, 0.95, dirt))[..., None]                                       # salissure brun-ocre, surtout en bas
    col = col * (1 - 0.28 * g) + np.array([0.33, 0.25, 0.16]) * 0.28 * g
    rough_f = np.clip(rough + 0.12 * cav - 0.08 * edge * metal, 0.05, 1)
    return np.clip(col, 0, 1), np.stack([np.ones_like(metal), rough_f, metal], -1)


def curvature(P, N, F, smooth=2, pct=97):
    """Courbure par sommet (-1 creux … 1 arête), à partir des arêtes du maillage."""
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.unique(np.sort(E, 1), axis=0)
    acc = np.zeros(len(P)); cnt = np.zeros(len(P))
    for a, b in ((E[:, 0], E[:, 1]), (E[:, 1], E[:, 0])):
        d = P[b] - P[a]; L = np.linalg.norm(d, axis=1) + 1e-9
        np.add.at(acc, a, -(N[a] * d).sum(1) / L); np.add.at(cnt, a, 1)
    c = acc / np.maximum(cnt, 1)
    for _ in range(smooth):
        s = np.zeros(len(P)); np.add.at(s, E[:, 0], c[E[:, 1]]); np.add.at(s, E[:, 1], c[E[:, 0]])
        c = 0.5 * c + 0.5 * s / np.maximum(cnt, 1)
    return np.clip(c / (np.percentile(np.abs(c), pct) + 1e-9), -1, 1)


def noise3(p, f, seed=0.0):
    g = np.sin(p[:, 0] * f * 1.7 + 1.3 + seed) * np.sin(p[:, 1] * f * 1.1 + 2.1 + seed) * np.sin(p[:, 2] * f * 1.3 + 0.7)
    return g + 0.5 * np.sin(p[:, 0] * f * 3.9 + p[:, 2] * f * 2.3 + seed) * np.sin(p[:, 1] * f * 4.1 + 1.9)
