"""Daily Activity Puzzle branding assets. No text in any image (house rule).
Run: python3 assets/branding/make_branding.py
"""
from PIL import Image, ImageDraw
import math, os

OUT = os.path.dirname(os.path.abspath(__file__))
CREAM = (254, 243, 199)
YELLOW = (250, 204, 21)
ORANGE = (234, 88, 12)
BLUE = (37, 99, 235)
GREEN = (22, 163, 74)
RED = (239, 68, 68)
INK = (30, 41, 59)
WHITE = (255, 255, 255)

def gradient(w, h, top, bottom):
    img = Image.new('RGB', (w, h), top)
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / max(h - 1, 1)
        d.line([(0, y), (w, y)], fill=tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return img

def confetti(d, w, h, seed=7):
    colors = [ORANGE, BLUE, GREEN, RED, (168, 85, 247)]
    x = seed
    for i in range(60):
        x = (x * 1103515245 + 12345) % (2**31)
        cx, cy = x % w, (x // 97) % h
        r = 6 + (x // 13) % 14
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=colors[i % len(colors)])

def puzzle_piece(size, color):
    """Orange puzzle piece with knob + notch, transparent bg."""
    s = size * 2
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    m = s // 5
    d.rounded_rectangle([m, m, s - m, s - m], radius=s // 10, fill=color + (255,))
    knob = s // 4
    d.ellipse([s // 2 - knob // 2, m - knob // 2, s // 2 + knob // 2, m + knob // 2], fill=color + (255,))
    # notch cut on right side
    cut = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    cd = ImageDraw.Draw(cut)
    cd.ellipse([s - m - knob // 2, s // 2 - knob // 2, s - m + knob // 2, s // 2 + knob // 2], fill=(0, 0, 0, 255))
    img.paste((0, 0, 0, 0), (0, 0), cut)
    return img.resize((size, size), Image.LANCZOS)

def book(w):
    """Open activity book, transparent bg, width w."""
    h = int(w * 0.72)
    img = Image.new('RGBA', (w * 2, h * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    W, H = w * 2, h * 2
    # cover
    d.rounded_rectangle([W*0.04, H*0.10, W*0.96, H*0.94], radius=W//18, fill=BLUE + (255,))
    # pages
    d.polygon([(W*0.50, H*0.20), (W*0.10, H*0.12), (W*0.10, H*0.86), (W*0.50, H*0.94)], fill=WHITE + (255,))
    d.polygon([(W*0.50, H*0.20), (W*0.90, H*0.12), (W*0.90, H*0.86), (W*0.50, H*0.94)], fill=(255, 251, 235, 255))
    d.line([(W*0.50, H*0.20), (W*0.50, H*0.94)], fill=(203, 213, 225, 255), width=max(4, W//120))
    # abstract activity marks (no text): maze path left, dots right
    lw = max(6, W // 90)
    pts = [(W*0.17, H*0.30), (W*0.36, H*0.30), (W*0.36, H*0.48), (W*0.20, H*0.48),
           (W*0.20, H*0.66), (W*0.40, H*0.66), (W*0.40, H*0.80)]
    d.line(pts, fill=ORANGE + (255,), width=lw, joint='curve')
    d.ellipse([W*0.14, H*0.25, W*0.20, H*0.35], fill=GREEN + (255,))
    star = [(W*0.40, H*0.74), (W*0.43, H*0.83), (W*0.46, H*0.74), (W*0.40, H*0.79), (W*0.46, H*0.79)]
    d.polygon(star, fill=YELLOW + (255,))
    dots = [(0.62, 0.28), (0.78, 0.24), (0.84, 0.44), (0.70, 0.52), (0.60, 0.68), (0.80, 0.72)]
    d.line([(W*x, H*y) for x, y in dots], fill=BLUE + (255,), width=lw, joint='curve')
    for x, y in dots:
        r = W * 0.022
        d.ellipse([W*x - r, H*y - r, W*x + r, H*y + r], fill=RED + (255,))
    return img.resize((w, h), Image.LANCZOS)

def mark(size):
    """Book + puzzle piece logo mark, transparent."""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    b = book(int(size * 0.92))
    img.alpha_composite(b, (int(size * 0.04), int(size * 0.20)))
    p = puzzle_piece(int(size * 0.42), ORANGE)
    img.alpha_composite(p, (int(size * 0.56), int(size * 0.02)))
    return img

def canvas(w, h, mark_scale=0.62, cx=0.5, cy=0.5):
    img = gradient(w, h, CREAM, (253, 224, 71)).convert('RGBA')
    d = ImageDraw.Draw(img)
    confetti(d, w, h)
    size = int(min(w, h) * mark_scale) if w >= h else int(w * mark_scale)
    m = mark(size)
    img.alpha_composite(m, (int(w * cx - size / 2), int(h * cy - size / 2)))
    return img.convert('RGB')

def banner(w, h):
    img = gradient(w, h, CREAM, (253, 224, 71)).convert('RGBA')
    d = ImageDraw.Draw(img)
    confetti(d, w, h, seed=13)
    # repeating mini marks, center-safe
    size = int(h * 0.86)
    m = mark(size)
    step = int(size * 1.55)
    x = -step // 2
    while x < w:
        img.alpha_composite(m, (x, int(h * 0.07)))
        x += step
    return img.convert('RGB')

assets = {
    'icon-1024.png': canvas(1024, 1024, 0.88),
    'subreddit-icon-512.png': canvas(512, 512, 0.88),
    'tile-560x256.png': canvas(560, 256, 0.92),
    'fallback-1500x1000.png': canvas(1500, 1000, 0.80),
    'share-1200x627.png': canvas(1200, 627, 0.86),
    'banner-desktop-4000x640.png': banner(4000, 640),
    'banner-mobile-1600x480.png': banner(1600, 480),
}
for name, img in assets.items():
    img.save(os.path.join(OUT, name), optimize=True)
    print(name, img.size)
mark(1024).save(os.path.join(OUT, 'logo-mark-1024.png'), optimize=True)
print('logo-mark-1024.png', (1024, 1024))
