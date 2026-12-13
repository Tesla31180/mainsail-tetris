# Génère Orbite2.dc.html (planche finale) — les vues sont écrites une fois et servent au panneau et aux widgets du fond.
import sys
OUT = sys.argv[1]

def views(P):
    return f'''
<sc-if value="{{{{{P}.v.actions}}}}" hint-placeholder-val="{{{{true}}}}">
<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px">
<sc-for list="{{{{{P}.items}}}}" as="it" hint-placeholder-count="4">
<button class="act" style="{{{{it.style}}}}" onClick="{{{{it.go}}}}">{{{{it.label}}}}<span class="mono" style="{{{{it.hintStyle}}}}">{{{{it.hint}}}}</span></button>
</sc-for>
</div>
</sc-if>

<sc-if value="{{{{{P}.v.controls}}}}" hint-placeholder-val="{{{{false}}}}">
<sc-if value="{{{{{P}.hasTop}}}}" hint-placeholder-val="{{{{true}}}}">
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:12px">
<sc-for list="{{{{{P}.top}}}}" as="tp" hint-placeholder-count="2">
<button class="act" style="{{{{tp.style}}}}" onClick="{{{{tp.go}}}}">{{{{tp.label}}}}<span class="mono" style="{{{{tp.hintStyle}}}}">{{{{tp.hint}}}}</span></button>
</sc-for>
</div>
</sc-if>
<div style="display:flex;flex-direction:column;gap:10px">
<sc-for list="{{{{{P}.rows}}}}" as="r" hint-placeholder-count="3">
<div class="card" style="padding:12px 14px;border-radius:16px;background:rgba(240,238,227,.04);border:1px solid rgba(240,238,227,.06)">
<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:10px"><span style="display:flex;flex-direction:column;gap:2px"><span style="font:600 15px Urbanist,sans-serif">{{{{r.label}}}}</span><span class="mono" style="font-size:10px">{{{{r.sub}}}}</span></span><span class="dot" style="{{{{r.valStyle}}}}">{{{{r.val}}}}</span></div>
<div style="display:flex;align-items:center;gap:10px;margin-top:8px">
<sc-if value="{{{{r.edit}}}}" hint-placeholder-val="{{{{true}}}}"><button class="step" aria-label="{{{{r.minusLabel}}}}" onClick="{{{{r.minus}}}}">−</button></sc-if>
<div style="position:relative;flex:1;height:28px">
<span style="{{{{r.track}}}}"></span><span style="{{{{r.fill}}}}"></span><span style="{{{{r.mark}}}}"></span><span style="{{{{r.thumb}}}}"></span>
<div style="position:absolute;inset:0;display:flex">
<sc-for list="{{{{r.zones}}}}" as="zn" hint-placeholder-count="20">
<button aria-label="{{{{zn.label}}}}" title="{{{{zn.label}}}}" onClick="{{{{zn.go}}}}" style="flex:1;height:100%;border:none;padding:0;background:transparent;cursor:pointer"></button>
</sc-for>
</div>
</div>
<sc-if value="{{{{r.edit}}}}" hint-placeholder-val="{{{{true}}}}"><button class="step" aria-label="{{{{r.plusLabel}}}}" onClick="{{{{r.plus}}}}">+</button></sc-if>
</div>
</div>
</sc-for>
</div>
</sc-if>

<sc-if value="{{{{{P}.v.zoffset}}}}" hint-placeholder-val="{{{{false}}}}">
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;align-items:start">
<div>
<div class="mono">Décalage Z en cours</div>
<div class="dot" style="font-size:50px;margin-top:8px;color:#F0EEE3">{{{{{P}.z.val}}}}<span style="font-size:20px"> mm</span></div>
<div style="font-size:13px;color:#9C9B8C;margin-top:4px">{{{{{P}.z.note}}}}</div>
<div class="mono" style="margin-top:14px">Pas</div>
<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
<sc-for list="{{{{{P}.z.steps}}}}" as="zs" hint-placeholder-count="4">
<button class="chip" style="{{{{zs.style}}}}" onClick="{{{{zs.go}}}}">{{{{zs.label}}}}</button>
</sc-for>
</div>
</div>
<div style="display:flex;flex-direction:column;gap:8px">
<button class="act" onClick="{{{{{P}.z.up}}}}">Buse plus haut<span class="mono">+{{{{{P}.z.stepTxt}}}}</span></button>
<button class="act" onClick="{{{{{P}.z.down}}}}">Buse plus bas<span class="mono">−{{{{{P}.z.stepTxt}}}}</span></button>
<button class="act" onClick="{{{{{P}.z.reset}}}}">Remettre à zéro<span class="mono">Z=0</span></button>
<button class="act" style="background:#D4FF00;color:#0E0F0A;border-color:#D4FF00;font-weight:600" onClick="{{{{{P}.z.save}}}}">Garder pour les prochaines<span class="mono" style="color:#3A392F">probe</span></button>
</div>
</div>
</sc-if>

<sc-if value="{{{{{P}.v.list}}}}" hint-placeholder-val="{{{{false}}}}">
<div style="display:flex;flex-direction:column;gap:6px">
<sc-for list="{{{{{P}.items}}}}" as="it" hint-placeholder-count="3">
<button class="act" onClick="{{{{it.go}}}}"><span style="display:flex;flex-direction:column;gap:2px"><span>{{{{it.label}}}}</span><span class="mono" style="font-size:10px">{{{{it.hint}}}}</span></span><span class="mono" style="{{{{it.tagStyle}}}}">{{{{it.tag}}}}</span></button>
</sc-for>
</div>
</sc-if>

<sc-if value="{{{{{P}.v.stats}}}}" hint-placeholder-val="{{{{false}}}}">
<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">
<sc-for list="{{{{{P}.items}}}}" as="it" hint-placeholder-count="3">
<div class="card" style="padding:16px;border-radius:16px;background:rgba(240,238,227,.05);border:1px solid rgba(240,238,227,.07)"><div class="mono">{{{{it.label}}}}</div><div class="dot" style="font-size:34px;margin-top:8px">{{{{it.value}}}}</div><div style="{{{{it.noteStyle}}}}">{{{{it.note}}}}</div></div>
</sc-for>
</div>
</sc-if>

<sc-if value="{{{{{P}.v.bobines}}}}" hint-placeholder-val="{{{{false}}}}">
<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px">
<sc-for list="{{{{{P}.spools}}}}" as="b" hint-placeholder-count="2">
<div class="card" style="{{{{b.card}}}}">
<div style="display:flex;justify-content:space-between;align-items:center"><span class="mono" style="{{{{b.tagStyle}}}}">{{{{b.tool}}}} · {{{{b.state}}}}</span><span style="{{{{b.swatch}}}}"></span></div>
<div style="font:600 16px Urbanist,sans-serif;margin-top:10px">{{{{b.mat}}}}</div>
<sc-if value="{{{{b.hasG}}}}" hint-placeholder-val="{{{{false}}}}"><div class="dot" style="font-size:54px;margin-top:4px">{{{{b.g}}}}<span style="font-size:22px"> g</span></div><div style="height:6px;border-radius:6px;background:rgba(240,238,227,.12);margin-top:8px"><div style="{{{{b.bar}}}}"></div></div></sc-if>
<sc-if value="{{{{b.noG}}}}" hint-placeholder-val="{{{{true}}}}"><div class="big" style="{{{{b.wordStyle}}}}">{{{{b.word}}}}</div></sc-if>
<div class="mono" style="margin-top:8px">{{{{b.note}}}}</div>
</div>
</sc-for>
</div>
</sc-if>

<sc-if value="{{{{{P}.v.mesh}}}}" hint-placeholder-val="{{{{false}}}}">
<div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">
<div role="img" aria-label="Maillage du plateau, 10 × 10 points, écart 0,40 mm" style="display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:3px;width:220px">
<sc-for list="{{{{{P}.mesh}}}}" as="c" hint-placeholder-count="100">
<span style="{{{{c.style}}}}"></span>
</sc-for>
</div>
<div style="flex:1 1 180px;display:flex;flex-direction:column;gap:10px">
<div><div class="mono">Écart max · profil default</div><div class="dot" style="font-size:44px;margin-top:6px">0,40<span style="font-size:20px"> mm</span></div><div style="font-size:13px;color:#9C9B8C">bas à gauche (ardoise) · haut au centre (jaune)</div></div>
<button class="act" onClick="{{{{{P}.meshGo}}}}">Nouveau maillage<span class="mono">après le print</span></button>
</div>
</div>
</sc-if>

<sc-if value="{{{{{P}.v.chart}}}}" hint-placeholder-val="{{{{false}}}}">
<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
<div style="display:flex;gap:6px;flex-wrap:wrap">
<sc-for list="{{{{{P}.ch.legend}}}}" as="lg" hint-placeholder-count="2">
<button class="chip" aria-pressed="{{{{lg.on}}}}" style="{{{{lg.style}}}}" onClick="{{{{lg.toggle}}}}"><span style="{{{{lg.dot}}}}"></span>{{{{lg.label}}}} <span class="dot" style="font-size:13px;margin-left:4px;color:#F0EEE3">{{{{lg.val}}}}</span></button>
</sc-for>
</div>
<div role="group" aria-label="Période" style="display:flex;gap:4px">
<sc-for list="{{{{{P}.ch.ranges}}}}" as="rg" hint-placeholder-count="4">
<button class="chip" aria-pressed="{{{{rg.on}}}}" style="{{{{rg.style}}}}" onClick="{{{{rg.go}}}}">{{{{rg.label}}}}</button>
</sc-for>
</div>
</div>
<div role="img" aria-label="{{{{{P}.ch.aria}}}}" style="{{{{{P}.ch.box}}}}">
<sc-for list="{{{{{P}.ch.grid}}}}" as="g" hint-placeholder-count="5">
<div style="{{{{g.style}}}}"><span class="mono" style="font-size:9px;position:absolute;left:0;top:-14px">{{{{g.label}}}}</span></div>
</sc-for>
<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true" style="position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible">
<path d="{{{{{P}.ch.t1}}}}" fill="none" stroke="{{{{{P}.ch.c1}}}}" stroke-width="1" stroke-dasharray="5 5" opacity=".5" vector-effect="non-scaling-stroke"/>
<path d="{{{{{P}.ch.t2}}}}" fill="none" stroke="{{{{{P}.ch.c2}}}}" stroke-width="1" stroke-dasharray="5 5" opacity=".5" vector-effect="non-scaling-stroke"/>
<path d="{{{{{P}.ch.a1}}}}" fill="{{{{{P}.ch.c1}}}}" opacity=".07"/>
<path d="{{{{{P}.ch.p2}}}}" fill="none" stroke="{{{{{P}.ch.c2}}}}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
<path d="{{{{{P}.ch.p1}}}}" fill="none" stroke="{{{{{P}.ch.c1}}}}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
</svg>
<sc-for list="{{{{{P}.ch.ends}}}}" as="en" hint-placeholder-count="2">
<div style="{{{{en.style}}}}"><span style="{{{{en.dot}}}}"></span>{{{{en.label}}}}</div>
</sc-for>
<div style="{{{{{P}.ch.cross}}}}"></div>
<sc-for list="{{{{{P}.ch.dots}}}}" as="hd" hint-placeholder-count="0">
<span style="{{{{hd.style}}}}"></span>
</sc-for>
<div style="{{{{{P}.ch.tip}}}}">
<div class="mono" style="font-size:10px;color:#D4FF00">{{{{{P}.ch.tipTime}}}}</div>
<sc-for list="{{{{{P}.ch.tipLines}}}}" as="tl" hint-placeholder-count="0">
<div style="display:flex;align-items:center;gap:6px;font:500 12px Urbanist,sans-serif;margin-top:4px"><span style="{{{{tl.dot}}}}"></span>{{{{tl.label}}}}<span class="dot" style="margin-left:auto;padding-left:10px;font-size:14px">{{{{tl.val}}}}</span></div>
</sc-for>
</div>
<div style="position:absolute;inset:0;display:flex" onPointerLeave="{{{{{P}.ch.leave}}}}">
<sc-for list="{{{{{P}.ch.zones}}}}" as="zn" hint-placeholder-count="40">
<div role="button" tabindex="0" aria-label="{{{{zn.label}}}}" onPointerEnter="{{{{zn.go}}}}" onClick="{{{{zn.go}}}}" style="flex:1;height:100%;cursor:crosshair"></div>
</sc-for>
</div>
</div>
<div style="display:flex;justify-content:space-between;margin-top:8px">
<sc-for list="{{{{{P}.ch.xl}}}}" as="xl" hint-placeholder-count="3">
<span class="mono" style="font-size:9px">{{{{xl.label}}}}</span>
</sc-for>
</div>
</sc-if>

<sc-if value="{{{{{P}.v.table}}}}" hint-placeholder-val="{{{{false}}}}">
<div role="table" aria-label="Relevés de température" style="display:flex;flex-direction:column">
<div role="row" class="mono" style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px;padding:0 4px 8px;border-bottom:1px solid rgba(240,238,227,.12)"><span role="columnheader">Heure</span><span role="columnheader">Buse</span><span role="columnheader">Plateau</span><span role="columnheader">Consignes</span></div>
<sc-for list="{{{{{P}.trows}}}}" as="tr" hint-placeholder-count="8">
<div role="row" style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px;padding:9px 4px;border-bottom:1px solid rgba(240,238,227,.06);font:400 13px 'JetBrains Mono',monospace;color:#C9C7B8"><span role="cell">{{{{tr.t}}}}</span><span role="cell" style="color:#F0EEE3">{{{{tr.n}}}}</span><span role="cell" style="color:#F0EEE3">{{{{tr.b}}}}</span><span role="cell">{{{{tr.tg}}}}</span></div>
</sc-for>
</div>
</sc-if>

<sc-if value="{{{{{P}.v.console}}}}" hint-placeholder-val="{{{{false}}}}">
<div style="display:flex;align-items:center;gap:10px;padding-bottom:10px;border-bottom:1px solid rgba(240,238,227,.14)"><span style="font:500 14px 'JetBrains Mono',monospace;color:#D4FF00">›</span><input aria-label="Commande G-code" placeholder="Tape une commande…" style="flex:1;min-width:0;background:transparent;border:none;color:#F0EEE3;font:13px 'JetBrains Mono',monospace;outline:none"><button aria-label="Envoyer" style="width:28px;height:28px;border-radius:50%;border:none;background:#D4FF00;color:#0E0F0A;cursor:pointer;font-weight:700">›</button></div>
<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
<sc-for list="{{{{{P}.chips}}}}" as="ch" hint-placeholder-count="3">
<button class="chip" onClick="{{{{ch.go}}}}">{{{{ch.label}}}}</button>
</sc-for>
</div>
<div style="{{{{{P}.linesStyle}}}}">
<sc-for list="{{{{{P}.logs}}}}" as="l" hint-placeholder-count="8">
<div style="{{{{l.style}}}}"><span style="color:#6E6C5C;margin-right:10px">{{{{l.t}}}}</span>{{{{l.txt}}}}</div>
</sc-for>
</div>
</sc-if>
'''

hexa = '<svg class="ring" style="transform:rotateY({a}deg)" viewBox="0 0 100 100"><polygon points="50,3 90.7,26.5 90.7,73.5 50,97 9.3,73.5 9.3,26.5" fill="{f}" stroke="#050604" stroke-width="1.2"/></svg>'
rings = ''.join(hexa.format(a=a, f=('rgba(5,6,4,.10)' if i % 2 else 'none')) for i, a in enumerate(range(0, 180, 30)))
faces = ''.join('<div class="face" style="transform:%s translateZ(135px)"></div>' % t for t in ['rotateY(0deg)', 'rotateY(90deg)', 'rotateY(180deg)', 'rotateY(-90deg)', 'rotateX(90deg)', 'rotateX(-90deg)'])
nodes = ''.join('<span style="position:absolute;left:{x}px;top:{y}px;width:18px;height:18px;background:#050604;transform:translateZ({z}px) rotate(45deg);animation:pulse {d}s ease-in-out infinite"></span>'.format(x=x, y=y, z=z, d=d)
                for x, y, z, d in [(-420, -10, 0, 4), (390, -250, 160, 5), (-210, 360, -220, 6), (80, -450, 60, 4.5), (280, 330, -120, 5.5), (-380, -300, 90, 6.5)])
NANO = ('<div style="position:absolute;left:50%;top:50%;width:0;height:0;animation:roam 96s ease-in-out infinite">'
        '<div style="width:0;height:0">'
        '<div style="perspective:1800px;width:0;height:0">'
        '<div style="position:relative;width:0;height:0;transform-style:preserve-3d;animation:nanoSpin 70s linear infinite">'
        + rings +
        '<svg class="ring" style="transform:rotateX(90deg)" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#050604" stroke-width=".8" stroke-dasharray="3 4"/></svg>'
        '<div style="position:absolute;width:0;height:0;transform-style:preserve-3d;animation:cubeSpin 46s linear infinite">' + faces + '</div>'
        + nodes + '</div></div></div></div>')

BARCODE = ''.join('<rect x="%d" width="%d" height="14"/>' % (x, w) for x, w in [(0,2),(4,1),(7,3),(12,1),(15,2),(19,1),(22,4),(28,1),(31,2),(35,1),(38,3),(43,1),(46,2),(50,1),(53,4),(59,1),(62,2),(66,1),(69,3)])

HTML = '''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>06 Orbite × Lime — planche finale Tetris</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Doto:wght,ROND@100..900,0..100&family=Urbanist:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
body{margin:0;background:#0A0B08}
.mono{font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#9C9B8C}
.big{font-family:'Big Shoulders Display',sans-serif;font-weight:800;line-height:.9}
.dot{font-family:Doto,monospace;font-weight:520;font-variation-settings:'ROND' 100;line-height:.95;letter-spacing:.01em}
.sat{position:absolute;padding:16px 20px;border-radius:22px;background:rgba(18,19,14,.55);border:1px solid rgba(240,238,227,.09);backdrop-filter:blur(16px);transition:transform .4s cubic-bezier(.2,.8,.2,1),border-color .4s}
.sat:hover{transform:translateY(-4px);border-color:rgba(212,255,0,.35)}
.dock{width:54px;height:54px;border-radius:18px;border:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:all .3s cubic-bezier(.2,.8,.2,1)}
.dock:hover{transform:translateY(-6px)}
.badge{position:absolute;width:22px;height:22px;border-radius:50%;border:none;font:700 12px Urbanist,sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.4)}
.act{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:48px;padding:0 16px;border:1px solid rgba(240,238,227,.07);border-radius:14px;background:rgba(240,238,227,.05);color:#F0EEE3;font:500 15px Urbanist,sans-serif;cursor:pointer;text-align:left;transition:background .25s,border-color .25s}
.act:hover{background:rgba(240,238,227,.1);border-color:rgba(212,255,0,.3)}
.step{width:30px;height:30px;flex:none;border-radius:50%;border:1px solid rgba(240,238,227,.18);background:transparent;color:#F0EEE3;font:500 17px Urbanist,sans-serif;cursor:pointer;transition:all .2s}
.step:hover{border-color:#D4FF00;color:#D4FF00}
.chip{height:26px;padding:0 10px;border-radius:999px;border:1px solid rgba(240,238,227,.14);background:transparent;color:#C9C7B8;font:500 10px 'JetBrains Mono',monospace;letter-spacing:.1em;cursor:pointer;transition:all .25s}
.chip:hover{border-color:#D4FF00;color:#D4FF00}
.mini{width:26px;height:26px;border-radius:50%;border:1px solid rgba(240,238,227,.16);background:transparent;color:#C9C7B8;cursor:pointer;font:600 13px Urbanist,sans-serif;transition:all .2s}
.mini:hover{border-color:#D4FF00;color:#D4FF00}
.inlay .card{background:transparent!important;border-color:transparent!important;border-radius:0!important;padding-left:0!important;padding-right:0!important;border-bottom:1px solid rgba(240,238,227,.08)!important}
.inlay .act{background:transparent!important;border-color:transparent!important;border-bottom:1px solid rgba(240,238,227,.08)!important;border-radius:0!important;color:#F0EEE3!important;padding:0 2px!important}
.inlay .act:hover{border-bottom-color:#D4FF00!important;color:#D4FF00!important}
.grab{width:26px;height:26px;border-radius:50%;border:1px solid rgba(240,238,227,.16);background:transparent;color:#C9C7B8;cursor:grab;touch-action:none;font:600 13px Urbanist,sans-serif}
.grab:active{cursor:grabbing;border-color:#D4FF00;color:#D4FF00}
.sheet{animation:sheet .45s cubic-bezier(.2,.8,.2,1) both}
.fade{animation:fade .35s ease both}
.widget{animation:fade .45s ease both}
.cross{position:absolute;width:14px;height:14px}
.cross:before,.cross:after{content:"";position:absolute;background:#9C9B8C}
.cross:before{left:6px;top:0;width:1px;height:14px}
.cross:after{top:6px;left:0;width:14px;height:1px}
.ring{position:absolute;left:-380px;top:-380px;width:760px;height:760px}
.face{position:absolute;left:-135px;top:-135px;width:270px;height:270px;background:rgba(5,6,4,.62);border:2px solid #050604;box-sizing:border-box}
@keyframes sheet{from{opacity:0;transform:translateY(24px) scale(.97)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0;transform:translateX(8px)}to{opacity:1;transform:none}}
@keyframes nanoSpin{from{transform:rotateX(18deg) rotateY(0deg) rotateZ(8deg)}to{transform:rotateX(18deg) rotateY(360deg) rotateZ(8deg)}}
@keyframes cubeSpin{from{transform:rotateX(0deg) rotateY(0deg) rotateZ(0deg)}to{transform:rotateX(360deg) rotateY(-720deg) rotateZ(360deg)}}
@keyframes pulse{0%,100%{opacity:.55}50%{opacity:.95}}
@keyframes roam{0%{transform:translate(-560px,-160px) scale(.55);filter:blur(20px);opacity:.38}16%{transform:translate(80px,-280px) scale(.7);filter:blur(16px);opacity:.5}34%{transform:translate(480px,-40px) scale(1.15);filter:blur(5px);opacity:.85}50%{transform:translate(260px,260px) scale(.8);filter:blur(13px);opacity:.58}68%{transform:translate(-240px,300px) scale(1.25);filter:blur(4px);opacity:.9}84%{transform:translate(-600px,100px) scale(.6);filter:blur(18px);opacity:.42}100%{transform:translate(-560px,-160px) scale(.55);filter:blur(20px);opacity:.38}}
@keyframes wiggle{0%{transform:rotate(-3deg)}100%{transform:rotate(3deg)}}
@keyframes breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.015)}}
</style>
</helmet>
<div data-root="1" onPointerMove="{{dragMove}}" onPointerUp="{{dragEnd}}" onPointerLeave="{{dragEnd}}" style="min-height:100vh;position:relative;overflow:hidden;background:linear-gradient(180deg,#07080A 0%,#0F110D 28%,#22241B 58%,#4A4A3D 82%,#6E6C5C 100%);color:#F0EEE3;font-family:Urbanist,sans-serif;padding:26px 36px 460px;box-sizing:border-box">

<div aria-hidden="true" style="position:absolute;inset:0;pointer-events:none">
<div style="position:absolute;left:50%;top:58%;width:1500px;height:900px;margin:-450px 0 0 -750px;background:radial-gradient(50% 50% at 50% 50%,rgba(236,233,214,.30) 0%,rgba(200,198,176,.14) 40%,rgba(0,0,0,0) 72%)"></div>
@@NANO@@
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,11,8,.55) 0%,rgba(30,31,24,.12) 55%,rgba(120,118,100,.10) 100%);backdrop-filter:blur(4px)"></div>
<svg style="position:absolute;inset:0;width:100%;height:100%;opacity:.16;mix-blend-mode:overlay"><filter id="grainBg"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#grainBg)"/></svg>
</div>

<header style="position:relative;display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap">
<div>
<div style="display:flex;align-items:flex-start;gap:4px"><span class="big" style="font-size:54px;letter-spacing:.02em;color:#F0EEE3">TETRIS</span><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style="margin-top:4px"><circle cx="8" cy="8" r="6.5" fill="none" stroke="#D4FF00" stroke-width="3"/></svg></div>
<div style="display:flex;align-items:center;gap:14px;margin-top:8px">
<svg width="74" height="14" viewBox="0 0 74 14" aria-hidden="true"><g fill="#9C9B8C">@@BARCODE@@</g></svg>
<span class="mono">Klipper v0.14.0-17 · 400 × 400</span>
<span class="mono" style="color:#D4FF00">« Aile x 10 »</span>
</div>
</div>
<div style="display:flex;gap:10px;align-items:center">
<span class="mono">20:18</span>
<span style="{{stateChip}}">{{stateLabel}}</span>
<button style="height:42px;padding:0 18px;border-radius:999px;border:1px solid #FF5A3C;background:rgba(255,90,60,.12);color:#FFB8A8;font:600 12px 'JetBrains Mono',monospace;letter-spacing:.12em;cursor:pointer">ARRÊT D'URGENCE</button>
</div>
</header>

<aside aria-label="Rubriques détachées dans le fond" style="{{colStyle}}">
<sc-for list="{{stacked}}" as="w" hint-placeholder-count="2">
<section class="widget inlay" data-wid="{{w.id}}" aria-label="{{w.title}}" style="{{w.style}}">
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><span style="display:flex;gap:8px;align-items:center"><button class="grab" aria-label="{{w.grabLabel}}" title="{{w.grabLabel}}" onPointerDown="{{w.grab}}">⠿</button><span class="mono" style="color:#D4FF00">{{w.title}}</span></span><span style="display:flex;gap:6px;align-items:center"><span class="mono" style="font-size:10px">{{w.tag}}</span><button class="mini" aria-label="{{w.moveLabel}}" title="{{w.moveLabel}}" onClick="{{w.cycle}}">⤧</button><button class="mini" aria-label="{{w.dockLabel}}" title="{{w.dockLabel}}" onClick="{{w.dock}}">↙</button><button class="mini" aria-label="{{w.removeLabel}}" title="{{w.removeLabel}}" onClick="{{w.remove}}">×</button></span></div>
@@VIEWS_W@@
</section>
</sc-for>
</aside>

<div style="{{mainStyle}}">
<div style="{{stageStyle}}">
<span class="cross" style="left:-4px;top:-4px"></span><span class="cross" style="right:-4px;top:-4px"></span><span class="cross" style="left:-4px;bottom:-4px"></span><span class="cross" style="right:-4px;bottom:-4px"></span>
<div aria-hidden="true" data-obs="1" style="position:absolute;left:50%;top:50%;width:380px;height:380px;margin:-190px 0 0 -190px;border-radius:50%;overflow:hidden;background:{{orbBg}};box-shadow:inset -34px -46px 90px rgba(0,0,0,.55),inset 10px 14px 40px rgba(255,255,255,.08),0 30px 80px rgba(0,0,0,.45);animation:breathe 9s ease-in-out infinite;transition:background 1s">
<svg style="position:absolute;inset:0;width:100%;height:100%;opacity:.5;mix-blend-mode:multiply"><filter id="grainOrb"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#grainOrb)"/></svg>
</div>
<svg style="position:absolute;left:50%;top:50%;width:480px;height:480px;margin:-240px 0 0 -240px" viewBox="0 0 480 480" role="img" aria-label="Progression 37 %"><circle cx="240" cy="240" r="226" fill="none" stroke="rgba(240,238,227,.16)" stroke-width="2" stroke-dasharray="2 10"/><circle cx="240" cy="240" r="226" fill="none" stroke="{{ringColor}}" stroke-width="4" stroke-linecap="round" stroke-dasharray="525 1420" transform="rotate(-90 240 240)"/><circle cx="440" cy="345" r="8" fill="{{ringColor}}"/></svg>
<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;color:#0E0F0A">
<div class="mono" style="color:#3A392F">PROGRESSION</div>
<div class="dot" style="font-size:128px;margin-top:6px">37</div>
<div style="font-size:17px;font-weight:600;margin-top:6px">% · couche 308 / 833</div>
<div style="font-size:14px;color:#3A392F;margin-top:3px">encore 2 h 33 · fin 22:51</div>
</div>
<div class="sat" data-obs="1" style="left:0;top:36px;min-width:200px"><div class="mono">Buse</div><div class="dot" style="font-size:50px;margin-top:8px;color:{{tNozzle.color}}">215°</div><div style="position:relative;height:5px;border-radius:5px;margin-top:10px;background:{{TG}}"><span style="position:absolute;top:-4px;width:3px;height:13px;border-radius:2px;background:#F0EEE3;left:{{tNozzle.pos}}"></span></div><div class="mono" style="margin-top:8px">{{tNozzle.sub}}</div></div>
<div class="sat" data-obs="1" style="left:0;bottom:56px;min-width:200px"><div class="mono">Plateau</div><div class="dot" style="font-size:50px;margin-top:8px;color:{{tBed.color}}">60°</div><div style="position:relative;height:5px;border-radius:5px;margin-top:10px;background:{{TG}}"><span style="position:absolute;top:-4px;width:3px;height:13px;border-radius:2px;background:#F0EEE3;left:{{tBed.pos}}"></span></div><div class="mono" style="margin-top:8px">{{tBed.sub}}</div></div>
<div class="sat" data-obs="1" style="right:0;top:36px;min-width:200px"><div class="mono">T0 · PLA Natural</div>
<sc-if value="{{showGrams}}" hint-placeholder-val="{{false}}"><div class="dot" style="font-size:50px;margin-top:8px">612<span style="font-size:24px">g</span></div><div style="height:5px;border-radius:5px;background:rgba(240,238,227,.12);margin-top:10px"><div style="width:61%;height:100%;border-radius:5px;background:#D4FF00"></div></div><div class="mono" style="margin-top:8px;color:#D4FF00">actif · feed</div></sc-if>
<sc-if value="{{noGrams}}" hint-placeholder-val="{{true}}"><div class="big" style="font-size:52px;margin-top:6px;color:#D4FF00">ACTIF</div><div class="mono" style="margin-top:8px;color:#D4FF00">servo 175° · buffer feed</div></sc-if>
</div>
<div class="sat" data-obs="1" style="right:0;bottom:56px;min-width:200px"><div class="mono">T1 · PLA Noir</div>
<sc-if value="{{showGrams}}" hint-placeholder-val="{{false}}"><div class="dot" style="font-size:50px;margin-top:8px">840<span style="font-size:24px">g</span></div><div style="height:5px;border-radius:5px;background:rgba(240,238,227,.12);margin-top:10px"><div style="width:84%;height:100%;border-radius:5px;background:rgba(240,238,227,.55)"></div></div><div class="mono" style="margin-top:8px">rétracté · hold</div></sc-if>
<sc-if value="{{noGrams}}" hint-placeholder-val="{{true}}"><div class="big" style="font-size:52px;margin-top:6px;color:#F0EEE3">PRÊT</div><div class="mono" style="margin-top:8px">en attente · rétracté</div></sc-if>
</div>
</div>
</div>

<div data-obs="1" style="{{bottomStyle}}">
<sc-if value="{{hasSheet}}" hint-placeholder-val="{{true}}">
<div class="sheet" style="width:100%;border-radius:28px;background:rgba(16,17,12,.84);border:1px solid rgba(240,238,227,.1);backdrop-filter:blur(24px);box-sizing:border-box;overflow:hidden">
<div style="display:flex;justify-content:space-between;align-items:center;padding:14px 18px 12px 22px;border-bottom:1px solid rgba(240,238,227,.07)">
<div style="display:flex;align-items:baseline;gap:10px"><span class="big" style="font-size:30px;letter-spacing:.02em;text-transform:uppercase">{{rub.label}}</span><span class="mono">› {{sub.label}}</span></div>
<div style="display:flex;gap:8px;align-items:center"><button class="chip" style="height:32px" onClick="{{pinCur}}">↗ Détacher dans le fond</button><button aria-label="Fermer le panneau" onClick="{{close}}" style="width:34px;height:34px;border-radius:50%;border:1px solid rgba(240,238,227,.18);background:transparent;color:#F0EEE3;cursor:pointer;font-size:16px">×</button></div>
</div>
<div style="display:grid;grid-template-columns:220px minmax(0,1fr)">
<nav aria-label="{{subNavLabel}}" style="display:flex;flex-direction:column;gap:4px;padding:12px;border-right:1px solid rgba(240,238,227,.07)">
<sc-for list="{{subs}}" as="s" hint-placeholder-count="3">
<button aria-current="{{s.current}}" style="{{s.style}}" onClick="{{s.pick}}"><span class="mono" style="{{s.numStyle}}">{{s.num}}</span><span style="display:flex;flex-direction:column;gap:2px"><span style="font:600 15px Urbanist,sans-serif">{{s.label}}</span><span style="font-size:12px;color:#9C9B8C">{{s.desc}}</span></span></button>
</sc-for>
</nav>
<div class="fade" style="padding:16px 18px;min-height:240px;box-sizing:border-box">
@@VIEWS_CUR@@
</div>
</div>
</div>
</sc-if>

<sc-if value="{{edit}}" hint-placeholder-val="{{false}}">
<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;padding:10px 16px;border-radius:18px;background:rgba(16,17,12,.7);border:1px dashed rgba(212,255,0,.4)">
<span class="mono" style="color:#D4FF00">Personnaliser</span><span style="font-size:13px;color:#C9C7B8">↗ détache une rubrique dans le fond · × la masque</span>
<sc-for list="{{hiddenList}}" as="h" hint-placeholder-count="1">
<button class="chip" onClick="{{h.restore}}">+ {{h.label}}</button>
</sc-for>
</div>
</sc-if>

<nav aria-label="Navigation principale" style="display:flex;gap:6px;padding:8px;border-radius:26px;background:rgba(16,17,12,.6);border:1px solid rgba(240,238,227,.1);backdrop-filter:blur(20px)">
<sc-for list="{{dock}}" as="d" hint-placeholder-count="7">
<div style="{{d.wrap}}">
<button class="dock" aria-label="{{d.label}}" title="{{d.label}}" style="{{d.style}}" onClick="{{d.go}}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{{d.icon}}"/></svg></button>
<sc-if value="{{d.edit}}" hint-placeholder-val="{{false}}">
<button class="badge" style="top:-7px;right:-7px;background:#2A2B22;color:#F0EEE3" aria-label="{{d.hideLabel}}" title="{{d.hideLabel}}" onClick="{{d.hide}}">×</button>
<button class="badge" style="bottom:-7px;right:-7px;background:#D4FF00;color:#0E0F0A" aria-label="{{d.pinLabel}}" title="{{d.pinLabel}}" onClick="{{d.pin}}">↗</button>
</sc-if>
</div>
</sc-for>
<span aria-hidden="true" style="width:1px;margin:10px 2px;background:rgba(240,238,227,.14)"></span>
<button class="dock" aria-label="Personnaliser le dock" title="Personnaliser le dock" style="{{editStyle}}" onClick="{{toggleEdit}}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4"/></svg></button>
</nav>
</div>

<div aria-label="Rubriques déplacées" style="position:absolute;inset:0;pointer-events:none">
<sc-for list="{{floating}}" as="w" hint-placeholder-count="0">
<section class="widget inlay" data-wid="{{w.id}}" aria-label="{{w.title}}" style="{{w.style}}">
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><span style="display:flex;gap:8px;align-items:center"><button class="grab" aria-label="{{w.grabLabel}}" title="{{w.grabLabel}}" onPointerDown="{{w.grab}}">⠿</button><span class="mono" style="color:#D4FF00">{{w.title}}</span></span><span style="display:flex;gap:6px;align-items:center"><span class="mono" style="font-size:10px">{{w.tag}}</span><button class="mini" aria-label="{{w.moveLabel}}" title="{{w.moveLabel}}" onClick="{{w.cycle}}">⤧</button><button class="mini" aria-label="{{w.dockLabel}}" title="{{w.dockLabel}}" onClick="{{w.dock}}">↙</button><button class="mini" aria-label="{{w.removeLabel}}" title="{{w.removeLabel}}" onClick="{{w.remove}}">×</button></span></div>
@@VIEWS_W@@
</section>
</sc-for>
</div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1440,"height":1240}}'>
@@JS@@
</script>
</body>
</html>
'''

JS = open('/home/claude/gen/orbite2_logic.js').read()
html = (HTML.replace('@@NANO@@', NANO).replace('@@BARCODE@@', BARCODE)
        .replace('@@VIEWS_W@@', views('w')).replace('@@VIEWS_CUR@@', views('cur')).replace('@@JS@@', JS))
open(OUT, 'w').write(html)
print('écrit', OUT, len(html))
