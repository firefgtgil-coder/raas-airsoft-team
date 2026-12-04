#!/usr/bin/env python3
"""Gera os ícones PWA e as fotos do site a partir do logo e das mídias do manual.

Uso: python3 scripts/gen-assets.py
"""
from PIL import Image
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGO = os.path.expanduser('~/workspace/user/media_library/image/0000_OficialLogo.png')
MEDIA = os.path.expanduser('~/workspace/raas-guia/media')
OUT = os.path.join(ROOT, 'public')
os.makedirs(os.path.join(OUT, 'icons'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'images'), exist_ok=True)

# --- logo: o desenho do logo está no quadrado x[43,670] y[343,971] ---
logo = Image.open(LOGO).convert('RGB')
crop = logo.crop((43, 343, 670, 971))  # 627x628, praticamente quadrado

def save(img, path, size):
    img.resize((size, size), Image.LANCZOS).save(path, 'PNG', optimize=True)
    print('gerado', path)

save(crop, os.path.join(OUT, 'icons', 'icon-192.png'), 192)
save(crop, os.path.join(OUT, 'icons', 'icon-512.png'), 512)
save(crop, os.path.join(OUT, 'icons', 'apple-touch-icon.png'), 180)

# maskable: logo centralizado com margem sobre fundo preto
maskable = Image.new('RGB', (512, 512), (0, 0, 0))
small = crop.resize((400, 400), Image.LANCZOS)
maskable.paste(small, (56, 56))
maskable.save(os.path.join(OUT, 'icons', 'maskable-512.png'), 'PNG', optimize=True)
print('gerado', os.path.join(OUT, 'icons', 'maskable-512.png'))

# logo inteiro para o site (cabeçalho e moeda 3D)
logo.save(os.path.join(OUT, 'logo.png'), 'PNG', optimize=True)
print('gerado', os.path.join(OUT, 'logo.png'))

# --- fotos do manual: duas fotos de campo, redimensionadas ---
for src, dst in [('image1.jpg', 'campo-1.jpg'), ('image14.jpg', 'campo-2.jpg')]:
    p = os.path.join(MEDIA, src)
    if not os.path.exists(p):
        print('faltando', p)
        continue
    im = Image.open(p).convert('RGB')
    if im.width > 1200:
        im = im.resize((1200, int(im.height * 1200 / im.width)), Image.LANCZOS)
    im.save(os.path.join(OUT, 'images', dst), 'JPEG', quality=80, optimize=True)
    print('gerado', os.path.join(OUT, 'images', dst), im.size)
