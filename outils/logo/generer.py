# Génère le logo CASAF (SVG) à partir des contours de glyphes produits par glyphes.py.
# Usage : python3 glyphes.py glyphes.json && python3 generer.py glyphes.json <dossier_sortie>
import json, math, sys
G = json.load(open(sys.argv[1])); out = sys.argv[2]
PURPLE, PURPLE2, GREEN, GREEN2, BLUE, BLUE2, RED = '#5B2A86', '#7B3FB0', '#2E9E44', '#7CC242', '#1E73BE', '#5BB4E5', '#E0252B'

def crescent(cx, cy, rx, ry, a0, a1, thick, steps=60):
    """Croissant effilé (arcs du logo CASAF) : épaisseur nulle aux extrémités, maximale au milieu."""
    outer, inner = [], []
    for i in range(steps + 1):
        t = i / steps; a = math.radians(a0 + (a1 - a0) * t)
        w = thick * math.sin(math.pi * t) ** 0.9
        outer.append((cx + (rx + w / 2) * math.cos(a), cy + (ry + w / 2) * math.sin(a)))
        inner.append((cx + (rx - w / 2) * math.cos(a), cy + (ry - w / 2) * math.sin(a)))
    pts = outer + inner[::-1]
    return 'M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in pts) + ' Z'

def star(cx, cy, r, rot=-18):
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * 0.42
        a = math.radians(rot - 90 + i * 36)
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return 'M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in pts) + ' Z'

defs = f'''<defs>
 <linearGradient id="gv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{GREEN}"/><stop offset="1" stop-color="{GREEN2}"/></linearGradient>
 <linearGradient id="gb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{BLUE}"/><stop offset="1" stop-color="{BLUE2}"/></linearGradient>
 <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{PURPLE2}"/><stop offset="1" stop-color="{PURPLE}"/></linearGradient>
</defs>'''

# --- Variante sombre : violet éclairci pour garder le contraste sur fond noir ---
defs_sombre = defs.replace(PURPLE2, '#D3B1F2').replace(PURPLE, '#B387E0')

# --- Logo complet (320 × 140) ---
cx, cy = 160, 72
w = G['casaf']['w']
logo = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 140" role="img" aria-label="CASAF">{defs}
 <path d="{crescent(cx, cy, 146, 54, 192, 352, 11)}" fill="url(#gv)"/>
 <path d="{crescent(cx, cy + 4, 138, 50, 120, 215, 9)}" fill="url(#gb)"/>
 <g transform="translate({cx - w / 2:.2f},94)"><path d="{G['casaf']['d']}" fill="url(#gp)"/></g>
 <path d="{star(30, 26, 13)}" fill="{RED}"/>
</svg>'''

# --- Icône carrée (64 × 64) : « C » + orbites + étoile ---
cw = G['c']['w']
icone = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="CASAF">{defs}
 <rect width="64" height="64" rx="14" fill="#fff"/>
 <path d="{crescent(32, 33, 25, 17, 188, 352, 5, 40)}" fill="url(#gv)"/>
 <path d="{crescent(32, 34, 23, 16, 115, 215, 4, 40)}" fill="url(#gb)"/>
 <g transform="translate({32 - cw / 2 - 1:.2f},47)"><path d="{G['c']['d']}" fill="url(#gp)"/></g>
 <path d="{star(12, 13, 6.5)}" fill="{RED}"/>
</svg>'''
open(f'{out}/casaf-logo.svg', 'w').write(logo)
open(f'{out}/casaf-logo-sombre.svg', 'w').write(logo.replace(defs, defs_sombre))
# Chemins réutilisés par le composant React (même géométrie partout)
json.dump({
  'logo': {'vert': crescent(cx, cy, 146, 54, 192, 352, 11), 'bleu': crescent(cx, cy + 4, 138, 50, 120, 215, 9),
           'texte': G['casaf']['d'], 'texteX': round(cx - w / 2, 2), 'etoile': star(30, 26, 13)},
  'icone': {'vert': crescent(32, 33, 25, 17, 188, 352, 5, 40), 'bleu': crescent(32, 34, 23, 16, 115, 215, 4, 40),
            'texte': G['c']['d'], 'texteX': round(32 - cw / 2 - 1, 2), 'etoile': star(12, 13, 6.5)},
}, open(f'{out}/chemins.json', 'w'))
open(f'{out}/casaf-icon.svg', 'w').write(icone)
print(len(logo), len(icone))
