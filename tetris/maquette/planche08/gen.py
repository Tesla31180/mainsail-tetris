"""Génère la planche 08 (Tetris · tout habillé) : un .dc.html par écran."""
import math
import os

R = '/mnt/user-data/outputs/artifacts/2f80515b-affb-40e8-b7bc-b6af3f12bd46/project'
H = 1000

CSS = """
body{margin:0;background:#0A0B08}
.t{position:relative;box-sizing:border-box;width:100%;height:1000px;overflow:hidden;padding:26px 36px 24px;color:#F0EEE3;font:400 15px/1.35 Urbanist,sans-serif;background:linear-gradient(180deg,#07080a 0%,#0f110d 28%,#22241b 58%,#4a4a3d 82%,#6e6c5c 100%);display:flex;flex-direction:column;gap:14px}
.t *{box-sizing:border-box}
.haze{position:absolute;left:50%;top:58%;width:1500px;height:900px;margin:-450px 0 0 -750px;background:radial-gradient(50% 50% at 50% 50%,rgba(236,233,214,.22) 0%,rgba(200,198,176,.1) 40%,rgba(0,0,0,0) 72%);pointer-events:none}
.nano{position:absolute;right:-120px;top:120px;width:620px;height:620px;opacity:.35;filter:blur(14px);pointer-events:none}
.grain{position:absolute;inset:0;width:100%;height:100%;opacity:.14;mix-blend-mode:overlay;pointer-events:none}
.layer{position:relative;z-index:2}
.mono{font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#9C9B8C}
.big{font-family:'Big Shoulders Display',sans-serif;font-weight:800;line-height:.9}
.dot{font-family:Doto,monospace;font-weight:520;font-variation-settings:'ROND' 100;line-height:.95;letter-spacing:.01em}
.hd{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
.logo{display:flex;align-items:flex-start;gap:4px}
.meta{display:flex;align-items:center;gap:14px;margin-top:6px}
.right{display:flex;gap:10px;align-items:center}
.pill{height:30px;display:inline-flex;align-items:center;padding:0 12px;border-radius:999px;font:500 11px 'JetBrains Mono',monospace;letter-spacing:.12em}
.stop{height:42px;padding:0 18px;border-radius:999px;border:1px solid #FF5A3C;background:rgba(255,90,60,.12);color:#FFB8A8;font:600 12px 'JetBrains Mono',monospace;letter-spacing:.12em;cursor:pointer}
.mini{display:flex;align-items:center;gap:10px;height:42px;padding:0 14px 0 6px;border-radius:999px;background:rgba(18,19,14,.55);border:1px solid rgba(240,238,227,.1)}
.sheet{flex:1;display:flex;flex-direction:column;border-radius:28px;background:rgba(16,17,12,.86);border:1px solid rgba(240,238,227,.1);backdrop-filter:blur(24px);overflow:hidden;min-height:0}
.sh{display:flex;justify-content:space-between;align-items:center;padding:14px 18px 12px 22px;border-bottom:1px solid rgba(240,238,227,.07)}
.sh .ttl{display:flex;align-items:baseline;gap:10px}
.sh .tools{display:flex;gap:8px;align-items:center}
.round{width:34px;height:34px;border-radius:50%;border:1px solid rgba(240,238,227,.18);background:transparent;color:#F0EEE3;cursor:pointer;font:500 14px Urbanist,sans-serif;display:inline-flex;align-items:center;justify-content:center}
.sb{flex:1;display:grid;grid-template-columns:220px minmax(0,1fr);min-height:0}
.nav{display:flex;flex-direction:column;gap:4px;padding:12px;border-right:1px solid rgba(240,238,227,.07)}
.sub{display:flex;gap:12px;align-items:flex-start;text-align:left;padding:12px 14px;border-radius:14px;cursor:pointer;color:#F0EEE3;border:1px solid transparent;background:transparent;font:inherit}
.sub.on{border-color:rgba(212,255,0,.35);background:rgba(212,255,0,.08)}
.sub .n{padding-top:3px;color:#6E6C5C}
.sub.on .n{color:#D4FF00}
.sub b{display:block;font-weight:600;font-size:15px}
.sub small{display:block;font-size:12px;color:#9C9B8C;margin-top:2px}
.ct{padding:16px 18px;min-width:0;min-height:0;overflow:hidden}
.act{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:44px;padding:0 16px;border:1px solid rgba(240,238,227,.07);border-radius:14px;background:rgba(240,238,227,.05);color:#F0EEE3;font:500 14px Urbanist,sans-serif;cursor:pointer;text-align:left}
.act .mono{flex:none;white-space:nowrap}
.act.pri{background:#D4FF00;color:#0E0F0A;border-color:#D4FF00;font-weight:600}
.act.pri .mono{color:#3A392F}
.act.off{opacity:.38;cursor:not-allowed}
.chip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 11px;border-radius:999px;border:1px solid rgba(240,238,227,.14);background:transparent;color:#C9C7B8;font:500 10px 'JetBrains Mono',monospace;letter-spacing:.1em;cursor:pointer;white-space:nowrap}
.chip.on{border-color:#D4FF00;background:#D4FF00;color:#0E0F0A}
.card{padding:14px 16px;border-radius:16px;background:rgba(240,238,227,.05);border:1px solid rgba(240,238,227,.07)}
.field{height:40px;padding:0 14px;border-radius:12px;border:1px solid rgba(240,238,227,.12);background:rgba(240,238,227,.04);color:#F0EEE3;font:500 13px Urbanist,sans-serif;display:flex;align-items:center}
.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.note{font-size:12.5px;color:#9C9B8C}
.dock{display:flex;justify-content:center}
.dk{display:flex;gap:6px;padding:8px;border-radius:26px;background:rgba(16,17,12,.6);border:1px solid rgba(240,238,227,.1);backdrop-filter:blur(20px)}
.db{position:relative;width:50px;height:50px;border-radius:17px;border:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;background:transparent;color:#C9C7B8}
.db.on{background:#D4FF00;color:#0E0F0A}
.db .new{position:absolute;top:5px;right:6px;width:7px;height:7px;border-radius:50%;background:#D4FF00;box-shadow:0 0 0 2px #12130E}
.sep{width:1px;margin:10px 2px;background:rgba(240,238,227,.14)}
.tog{width:38px;height:22px;border-radius:999px;background:rgba(240,238,227,.14);position:relative;flex:none}
.tog i{position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#C9C7B8}
.tog.on{background:#D4FF00}.tog.on i{left:19px;background:#0E0F0A}
.bar{height:6px;border-radius:6px;background:rgba(240,238,227,.12);position:relative;overflow:hidden}
.bar i{position:absolute;left:0;top:0;bottom:0;border-radius:6px;background:#D4FF00}
.tbl{width:100%;border-collapse:collapse;font-size:13.5px}
.tbl th{text-align:left;font:500 10px 'JetBrains Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:#9C9B8C;padding:8px 10px;border-bottom:1px solid rgba(240,238,227,.1)}
.tbl td{padding:9px 10px;border-bottom:1px solid rgba(240,238,227,.06);vertical-align:middle}
.tbl tr.sel td{background:rgba(212,255,0,.07)}
.code{font:400 12.5px/1.62 'JetBrains Mono',monospace;white-space:pre;color:#E6E4D8}
.ln{color:#4E4D42;text-align:right;user-select:none}
.c-com{color:#6E6C5C}.c-sec{color:#D4FF00}.c-key{color:#A7B89A}.c-jin{color:#FF8A1F}.c-str{color:#C9B98A}.c-num{color:#9AA9FF}.c-cmd{color:#F0EEE3;font-weight:500}
a{color:#D4FF00}a:hover{color:#E8FF66}
"""

FONTS = ('<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800&amp;'
         'family=Doto:wght,ROND@100..900,0..100&amp;family=Urbanist:wght@400;500;600;700&amp;'
         'family=JetBrains+Mono:wght@400;500;600&amp;display=swap" rel="stylesheet">')

ICONS = [
    ('accueil', 'Accueil', 'M4 11l8-7 8 7M6 10v10h12V10', False),
    ('impression', 'Impression', 'M8 5v14M16 5v14', False),
    ('chauffe', 'Chauffe', 'M10 4a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0zM12 11v6', False),
    ('filament', 'Outils &amp; filament', 'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z', False),
    ('plateau', 'Plateau', 'M3 17l5-4 4 3 4-6 5 5M3 21h18', False),
    ('entretien', 'Entretien', 'M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2 8 12.7 4 8.8l5.5-.8z', False),
    ('fichiers', 'Fichiers', 'M6 3h8l4 4v14H6zM14 3v4h4', False),
    ('macros', 'Macros', 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 16h7M16.5 12.5v7', True),
    ('camera', 'Caméra', 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7z', True),
    ('machine', 'Machine', 'M14 7a4 4 0 0 0-5 5l-5 5 3 3 5-5a4 4 0 0 0 5-5l-3 3-3-3z', False),
    ('courbes', 'Courbes', 'M3 20h18M4 16l4-5 4 3 7-9', False),
    ('console', 'Console', 'M4 6l5 6-5 6M12 18h8', False),
]


def svg_icon(path, size=22, sw=1.7):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{path}"></path></svg>')


def dock(active):
    items = ''
    for key, label, path, new in ICONS:
        cls = 'db on' if key == active else 'db'
        badge = '<span class="new"></span>' if new else ''
        items += f'<button class="{cls}" aria-label="{label}" title="{label}">{svg_icon(path)}{badge}</button>'
    items += '<span class="sep" aria-hidden="true"></span>'
    items += ('<button class="db" aria-label="Personnaliser le dock" title="Personnaliser">'
              + svg_icon('M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4') + '</button>')
    return f'<div class="dock layer"><nav class="dk" aria-label="Navigation principale">{items}</nav></div>'


BARCODE = ''.join(f'<rect x="{x}" width="{w}" height="14"></rect>' for x, w in
                  [(0, 2), (4, 1), (7, 3), (12, 1), (15, 2), (19, 1), (22, 4), (28, 1), (31, 2), (35, 1), (38, 3),
                   (43, 1), (46, 2), (50, 1), (53, 4), (59, 1), (62, 2), (66, 1), (69, 3)])


def header(printing=True):
    mini = ''
    if printing:
        circ = 2 * math.pi * 15
        mini = ('<div class="mini" title="Accueil : la sphère réduite pendant qu’un grand panneau est ouvert">'
                '<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">'
                '<circle cx="17" cy="17" r="13" fill="#CFCBB8"></circle>'
                f'<circle cx="17" cy="17" r="15" fill="none" stroke="rgba(240,238,227,.16)" stroke-width="2"></circle>'
                f'<circle cx="17" cy="17" r="15" fill="none" stroke="#D4FF00" stroke-width="2.5" stroke-linecap="round" '
                f'stroke-dasharray="{0.37 * circ:.1f} {circ:.1f}" transform="rotate(-90 17 17)"></circle></svg>'
                '<span class="dot" style="font-size:24px">37<span style="font-size:13px">%</span></span>'
                '<span class="mono" style="font-size:10px">couche 308/833 · encore 2 h 41</span></div>')
    state = ('<span class="pill" style="background:#D4FF00;color:#0E0F0A">EN IMPRESSION</span>' if printing else
             '<span class="pill" style="color:#F0EEE3;box-shadow:inset 0 0 0 1px rgba(240,238,227,.25)">PRÊTE</span>')
    file = '<span class="mono" style="color:#D4FF00">« Aile x 10_PLANATURAL_4h3m »</span>' if printing else ''
    return f'''<header class="hd layer">
<div>
<div class="logo"><span class="big" style="font-size:50px;letter-spacing:.02em">TETRIS</span>
<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style="margin-top:4px"><circle cx="8" cy="8" r="6.5" fill="none" stroke="#D4FF00" stroke-width="3"></circle></svg></div>
<div class="meta"><svg width="74" height="14" viewBox="0 0 74 14" aria-hidden="true"><g fill="#9C9B8C">{BARCODE}</g></svg>
<span class="mono">Klipper v0.14.0-17 · 434 × 361</span>{file}</div>
</div>
<div class="right">{mini}<span class="mono">19:42</span>{state}<button class="stop">ARRÊT D’URGENCE</button></div>
</header>'''


def backdrop():
    rings = ''.join(
        f'<ellipse cx="310" cy="310" rx="{abs(math.cos(math.radians(a))) * 270 + 20:.0f}" ry="270" fill="none" '
        f'stroke="#050604" stroke-width="3" transform="rotate(18 310 310)"></ellipse>' for a in range(0, 180, 30))
    return ('<div class="haze" aria-hidden="true"></div>'
            f'<svg class="nano" viewBox="0 0 620 620" aria-hidden="true">{rings}'
            '<rect x="215" y="215" width="190" height="190" fill="rgba(5,6,4,.6)" stroke="#050604" stroke-width="3" transform="rotate(32 310 310)"></rect></svg>'
            '<svg class="grain" aria-hidden="true"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"></feTurbulence>'
            '<feColorMatrix type="saturate" values="0"></feColorMatrix></filter><rect width="100%" height="100%" filter="url(#g)"></rect></svg>')


def sheet(title, sub, subs, content, tag='', active_sub=0, nav=True):
    navhtml = ''
    if nav:
        b = ''
        for i, (lab, desc) in enumerate(subs):
            on = ' on' if i == active_sub else ''
            b += (f'<button class="sub{on}"><span class="mono n">{i + 1:02d}</span>'
                  f'<span><b>{lab}</b><small>{desc}</small></span></button>')
        navhtml = f'<nav class="nav" aria-label="Sous-menu {title}">{b}</nav>'
    tagh = f'<span class="mono" style="font-size:10px">{tag}</span>' if tag else ''
    body = f'<div class="sb">{navhtml}<div class="ct">{content}</div></div>' if nav else f'<div class="ct" style="flex:1">{content}</div>'
    return f'''<section class="sheet layer" aria-label="{title}">
<div class="sh"><div class="ttl"><span class="big" style="font-size:30px;letter-spacing:.02em;text-transform:uppercase">{title}</span><span class="mono">› {sub}</span></div>
<div class="tools">{tagh}<button class="round" aria-label="Détacher dans le fond" title="Détacher dans le fond">↗</button><button class="round" aria-label="Réduire en panneau" title="Réduire">⤡</button><button class="round" aria-label="Fermer">×</button></div></div>
{body}
</section>'''


def page(name, title, active, sheet_html, printing=True, overlay=''):
    html = f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>{CSS}</style>
</helmet>
<div class="t">
{backdrop()}
{header(printing)}
{sheet_html}
{dock(active)}
{overlay}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1440,"height":{H}}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''
    with open(os.path.join(R, name), 'w', encoding='utf-8') as f:
        f.write(html)
    return name
