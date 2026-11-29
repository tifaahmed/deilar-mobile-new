#!/usr/bin/env python3
"""Draws every app icon (Android, iOS, Play listing) from assets/icon/app-icon-source.png. Needs ImageMagick.
Run from the project root: python3 scripts/app-icons.py <play-icon-512.png>"""
import math, subprocess, sys, tempfile, os

SRC = 'assets/icon/app-icon-source.png'
RES = 'android/app/src/main/res'
IOS = 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'
W = 1254
CX, CY = 627, 622                      # centre of the rounded square in the source
X0, Y0, X1, Y1, R = 70, 75, 1186, 1170, 245   # inside its bevelled rim
CANVAS = 1888                          # = the 108dp adaptive layer: the lettering stays in the 66dp safe circle
IOS_SIDE = 1240

def run(*a):
    subprocess.run(['convert', *a], check=True)

raw = subprocess.run(['convert', SRC, '-depth', '8', 'rgba:-'], check=True, capture_output=True).stdout
assert len(raw) == W * W * 4, 'unexpected source size'

# Full-bleed square: outside the inner shape every pixel repeats the nearest one on its edge, so no launcher mask shows a gap.
out = bytearray(CANVAS * CANVAS * 3)
ox, oy = CX - CANVAS // 2, CY - CANVAS // 2
i = 0
for j in range(CANVAS):
    y = j + oy
    for k in range(CANVAS):
        x = k + ox
        ax = min(max(x, X0 + R), X1 - R)
        ay = min(max(y, Y0 + R), Y1 - R)
        dx, dy = x - ax, y - ay
        d = math.hypot(dx, dy)
        if d > R:
            sx, sy = round(ax + dx * R / d), round(ay + dy * R / d)
        else:
            sx, sy = x, y
        p = (sy * W + sx) * 4
        out[i:i + 3] = raw[p:p + 3]
        i += 3

with tempfile.TemporaryDirectory() as tmp:
    full = os.path.join(tmp, 'full.png')
    subprocess.run(['convert', '-size', f'{CANVAS}x{CANVAS}', '-depth', '8', 'rgb:-', full], input=bytes(out), check=True)
    off = (CANVAS - IOS_SIDE) // 2
    square = os.path.join(tmp, 'square.png')
    run(full, '-crop', f'{IOS_SIDE}x{IOS_SIDE}+{off}+{off}', '+repage', square)
    opaque = ['-alpha', 'off', '-strip', '-depth', '8']
    run(square, '-resize', '1024x1024', *opaque, 'PNG24:' + IOS)          # iOS rounds it itself; no transparency allowed
    if len(sys.argv) > 1:
        run(square, '-resize', '512x512', '-strip', 'PNG32:' + sys.argv[1])   # Play Console rounds it itself
    # Old Android (< 8): the shape as drawn, with the stray pixels around it cut away; the round one is a circle.
    shaped = os.path.join(tmp, 'shaped.png')
    run(SRC, '(', '-size', f'{W}x{W}', 'xc:black', '-fill', 'white', '-draw', 'roundrectangle 43,48 1213,1197 270,270', ')',
        '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', '-crop', '1180x1180+37+32', '+repage', shaped)
    circle = os.path.join(tmp, 'circle.png')
    vis = CANVAS * 72 // 108
    c = (vis - 1) / 2
    run(full, '-gravity', 'center', '-crop', f'{vis}x{vis}+0+0', '+repage',
        '(', '-size', f'{vis}x{vis}', 'xc:black', '-fill', 'white', '-draw', f'circle {c},{c} {c},1', ')',
        '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', circle)
    for name, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
        d = f'{RES}/mipmap-{name}'
        fg, legacy = int(108 * k), int(48 * k)
        run(full, '-resize', f'{fg}x{fg}', '-strip', 'PNG32:' + f'{d}/ic_launcher_foreground.png')
        run(shaped, '-resize', f'{legacy}x{legacy}', '-strip', 'PNG32:' + f'{d}/ic_launcher.png')
        run(circle, '-resize', f'{legacy}x{legacy}', '-strip', 'PNG32:' + f'{d}/ic_launcher_round.png')
print('icons written')
