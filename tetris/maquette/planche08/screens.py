import html
import math
import re

from gen import page, sheet

esc = html.escape

# ----------------------------------------------------------------------------------------- coloration .cfg
def hl(line):
    if line.strip().startswith('#'):
        return f'<span class="c-com">{esc(line)}</span>'
    m = re.match(r'^(\[)([^\]]+)(\])(.*)$', line)
    if m:
        return f'<span class="c-sec">[{esc(m.group(2))}]</span>{esc(m.group(4))}'
    m = re.match(r'^([a-z_]+)(:)(.*)$', line)
    if m:
        return f'<span class="c-key">{esc(m.group(1))}</span>:<span class="c-str">{esc(m.group(3))}</span>'
    out = ''
    pos = 0
    for t in re.finditer(r'(\{%.*?%\}|\{[^{}]*\})|(#.*$)', line):
        out += cmdword(line[pos:t.start()])
        if t.group(1):
            out += f'<span class="c-jin">{esc(t.group(1))}</span>'
        else:
            out += f'<span class="c-com">{esc(t.group(2))}</span>'
        pos = t.end()
    out += cmdword(line[pos:])
    return out


def cmdword(text):
    m = re.match(r'^(\s*)([A-Z][A-Z0-9_]{2,})(.*)$', text)
    if m:
        rest = re.sub(r'(=)(-?[\d.]+)', lambda x: f'=<span class="c-num">{x.group(2)}</span>', esc(m.group(3)))
        return f'{m.group(1)}<span class="c-cmd">{m.group(2)}</span>{rest}'
    return esc(text)


CFG = r'''# ############################################################################
#  MACROS/IMPRESSION.CFG — début, fin, pause, reprise, annulation
# ############################################################################
#  START_PRINT / END_PRINT, table _MATERIAUX
#  Réglages Mainsail (_CLIENT_VARIABLE), PURGE_AND_CLEAN, CANCEL_EXTRAS

# ----------------------------------------------------------------------------
# START_PRINT — appel depuis OrcaSlicer (Start G-code)
# ----------------------------------------------------------------------------
[gcode_macro START_PRINT]
description: Préparation complète avant impression
gcode:
    # --- Paramètres ---
    {% set bed_temp      = params.BED_TEMP|default(0)|int %}
    {% set extruder_temp = params.EXTRUDER_TEMP|default(200)|int %}
    {% set tool          = params.TOOL|default(0)|int %}
    {% set mat           = params.FILAMENT|default('PLA')|upper %}
    {% set tbl           = printer["gcode_macro _MATERIAUX"].table %}
    {% set p             = tbl[mat] if mat in tbl else tbl['PLA'] %}

    {% if tool not in [0, 1] %}
        {action_raise_error("START_PRINT : TOOL doit etre 0 ou 1")}
    {% endif %}

    # --- Soak : long si le plateau part froid, court s'il est déjà chaud ---
    {% set soak_froid = 12 %}    # minutes, plateau froid
    {% set soak_chaud = 5 %}     # minutes, plateau déjà chaud
    {% set bed_now    = printer.heater_bed.temperature %}

    # --- Préparation ---
    CHECK_FILAMENT
    SET_PIN PIN=ssr_vacuum VALUE=1
    SET_GCODE_OFFSET Z=0
    SET_SKEW CLEAR=1
    SET_PRESSURE_ADVANCE ADVANCE={p['pa']}'''.split('\n')


def editor():
    lines = CFG
    nums = '\n'.join(str(i + 1) for i in range(len(lines)))
    code = '\n'.join(hl(l) if l else ' ' for l in lines)
    cur = 15  # ligne active
    tree = [('config', None, True), ('printer.cfg', 'cfg', False), ('moonraker.conf', 'conf', False),
            ('mainsail.cfg', 'cfg', False), ('macros', None, True), ('impression.cfg', 'cfg', 'on'),
            ('outils.cfg', 'cfg', False), ('entretien.cfg', 'cfg', False), ('filament_tracker.cfg', 'cfg', False),
            ('test_derive.cfg', 'cfg', False), ('ft_variables.cfg', 'cfg', False)]
    t = ''
    for name, kind, state in tree:
        if kind is None:
            t += f'<div class="mono" style="padding:10px 8px 4px;color:#D4FF00">{name}/</div>'
        else:
            on = state == 'on'
            st = 'background:rgba(212,255,0,.08);border:1px solid rgba(212,255,0,.35)' if on else 'border:1px solid transparent'
            dot = '<span style="width:7px;height:7px;border-radius:50%;background:#FF8A1F;margin-left:auto"></span>' if on else ''
            t += (f'<button style="display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;border-radius:10px;{st};'
                  f'background-color:transparent;color:#F0EEE3;font:500 13px Urbanist,sans-serif;cursor:pointer;text-align:left">'
                  f'<span class="mono" style="font-size:9px;color:#6E6C5C">{kind}</span>{name}{dot}</button>')
    structure = ''
    for i, s in enumerate(['START_PRINT', 'END_PRINT', '_MATERIAUX', '_CLIENT_VARIABLE', 'PURGE_AND_CLEAN', 'CANCEL_EXTRAS']):
        on = i == 0
        structure += (f'<div style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:10px;'
                      f'{"background:rgba(212,255,0,.08);" if on else ""}font:500 12.5px JetBrains Mono,monospace;color:{"#D4FF00" if on else "#C9C7B8"}">'
                      f'<span style="color:#6E6C5C">▸</span>{s}<span class="mono" style="margin-left:auto;font-size:9px">l.{[10, 58, 96, 140, 171, 205][i]}</span></div>')
    content = f'''<div style="display:grid;grid-template-columns:200px minmax(0,1fr) 230px;gap:14px;height:100%">
<div style="display:flex;flex-direction:column;gap:2px;overflow:hidden">
<div class="field" style="height:34px;font-size:12px;color:#9C9B8C;margin-bottom:6px">⌕ Chercher un fichier</div>
{t}
<button class="act" style="margin-top:auto;min-height:38px;font-size:13px">+ Nouveau fichier<span class="mono">.cfg</span></button>
</div>
<div style="display:flex;flex-direction:column;min-width:0;border-radius:16px;background:rgba(5,6,4,.55);border:1px solid rgba(240,238,227,.08);overflow:hidden">
<div style="display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid rgba(240,238,227,.07)">
<span class="chip" style="height:26px">printer.cfg</span><span class="chip on" style="height:26px">impression.cfg ●</span>
<span style="flex:1"></span>
<span class="chip" style="height:26px">⌕ Rechercher</span><span class="chip" style="height:26px">? Référence config</span>
</div>
<div style="flex:1;display:flex;gap:14px;padding:10px 12px;overflow:hidden;position:relative">
<div aria-hidden="true" style="position:absolute;left:0;right:0;top:{10 + (cur - 1) * 20.3:.0f}px;height:20px;background:rgba(212,255,0,.06);border-left:2px solid #D4FF00"></div>
<div class="code ln" style="position:relative">{nums}</div>
<div class="code" style="position:relative;overflow:hidden">{code}</div>
</div>
<div style="display:flex;align-items:center;gap:14px;padding:8px 12px;border-top:1px solid rgba(240,238,227,.07)">
<span class="mono" style="font-size:10px">Ln 15, col 28</span><span class="mono" style="font-size:10px">4 espaces</span><span class="mono" style="font-size:10px">UTF-8</span>
<span class="mono" style="font-size:10px;color:#FF8A1F">● modifié</span><span style="flex:1"></span>
<span class="mono" style="font-size:10px;color:#D4FF00">✓ Jinja vérifié · 0 erreur</span>
</div>
</div>
<div style="display:flex;flex-direction:column;gap:10px">
<button class="act pri">Enregistrer<span class="mono">Ctrl+S</span></button>
<button class="act off" title="Refusé pendant l’impression">Enregistrer + redémarrer</button>
<div class="note" style="margin-top:-2px">Grisé pendant l’impression : Klipper ne relit la config qu’au redémarrage.</div>
<div class="mono" style="margin-top:8px">Structure du fichier</div>
<div style="display:flex;flex-direction:column;gap:2px">{structure}</div>
<div class="mono" style="margin-top:8px">Sauvegardes</div>
<div class="note">Copie automatique avant chaque enregistrement · <a href="#">restaurer</a></div>
</div>
</div>'''
    s = sheet('Fichiers', 'Configuration · impression.cfg', [('G-codes', 'Prêts à imprimer'), ('Configuration', 'printer.cfg et macros'),
              ('Visionneuse', 'Aperçu 3D du G-code'), ('Historique', 'Impressions et statistiques')], content, active_sub=1, nav=False)
    return page('H01-Editeur.dc.html', 'Tetris — éditeur de configuration', 'fichiers', s)


# ----------------------------------------------------------------------------------------- macros
def macros():
    groups = [
        ('Impression', [('START_PRINT', True, False), ('END_PRINT', False, False), ('PAUSE', False, False), ('RESUME', False, False), ('CANCEL_PRINT', False, False)]),
        ('Outils & buffer', [('T0', False, True), ('T1', False, True), ('UNLOAD_FILAMENT1', False, True), ('UNLOAD_FILAMENT2', False, True), ('RP2040_STATUS', False, False), ('SPOOL_STATUS', False, False)]),
        ('Entretien', [('CLEAN_NOZZLE', False, True), ('NETTOYAGE_X', False, True), ('NETTOYAGE_Y', False, True), ('NETTOYAGE_Z', False, True)]),
        ('Machine', [('MCU_VERSIONS', False, False), ('FLASH_SKR', False, True), ('FLASH_XIAO', False, True), ('SHAKE_Z', False, True)]),
    ]
    g = ''
    for name, items in groups:
        btns = ''
        for macro, sel, guarded in items:
            cls = 'chip on' if sel else 'chip'
            style = 'height:34px;font-size:11px' + (';opacity:.38' if guarded else '')
            btns += f'<button class="{cls}" style="{style}">{macro}{" ★" if macro in ("START_PRINT", "CLEAN_NOZZLE") else ""}</button>'
        g += f'<div><div class="mono" style="margin-bottom:8px">{name}</div><div class="row">{btns}</div></div>'
    params = [('BED_TEMP', '60', '°C · plateau'), ('EXTRUDER_TEMP', '215', '°C · buse'), ('SOAK', '', 'min · vide = auto')]
    p = ''
    for key, val, hint in params:
        p += (f'<label style="display:grid;grid-template-columns:130px minmax(0,1fr);gap:10px;align-items:center">'
              f'<span class="mono" style="color:#F0EEE3">{key}</span>'
              f'<span class="field" style="justify-content:space-between"><span class="dot" style="font-size:20px">{val or "—"}</span><span class="note">{hint}</span></span></label>')
    content = f'''<div style="display:grid;grid-template-columns:minmax(0,1fr) 420px;gap:18px;height:100%">
<div style="display:flex;flex-direction:column;gap:16px">
<div class="row"><div class="field" style="flex:1;color:#9C9B8C">⌕ Chercher une macro (26)</div><span class="chip on">Toutes</span><span class="chip">★ Favoris</span><span class="chip">Masquées (_)</span></div>
{g}
<div class="note" style="margin-top:auto">Grisé : refusé pendant l’impression. Les macros commençant par « _ » sont internes et masquées par défaut. Les groupes se règlent dans Personnaliser.</div>
</div>
<div class="card" style="display:flex;flex-direction:column;gap:12px;border-color:rgba(212,255,0,.3)">
<div style="display:flex;justify-content:space-between;align-items:baseline"><span class="big" style="font-size:28px">START_PRINT</span><span class="mono" style="color:#D4FF00">★ favori</span></div>
<div class="note">Préparation complète avant impression · macros/impression.cfg, ligne 10 · <a href="#">ouvrir dans l’éditeur</a></div>
{p}
<label style="display:grid;grid-template-columns:130px minmax(0,1fr);gap:10px;align-items:center"><span class="mono" style="color:#F0EEE3">TOOL</span>
<span class="row"><span class="chip on" style="height:34px">T0 · PLA Natural</span><span class="chip" style="height:34px">T1 · PLA Noir</span></span></label>
<label style="display:grid;grid-template-columns:130px minmax(0,1fr);gap:10px;align-items:center"><span class="mono" style="color:#F0EEE3">FILAMENT</span>
<span class="row"><span class="chip on" style="height:34px">PLA</span><span class="chip" style="height:34px">PETG</span><span class="chip" style="height:34px">PLAWOOD</span><span class="chip" style="height:34px">PA12</span></span></label>
<div class="mono" style="margin-top:4px">Commande envoyée</div>
<div class="code" style="padding:10px 12px;border-radius:12px;background:rgba(5,6,4,.6);white-space:normal"><span class="c-cmd">START_PRINT</span> BED_TEMP=<span class="c-num">60</span> EXTRUDER_TEMP=<span class="c-num">215</span> TOOL=<span class="c-num">0</span> FILAMENT=PLA</div>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:auto">
<button class="act off">Envoyer<span class="mono">après le print</span></button><button class="act">Copier<span class="mono">G-code</span></button></div>
</div>
</div>'''
    s = sheet('Macros', 'Toutes les macros', [('Toutes', '26 macros, par groupe'), ('Favoris', 'Tes raccourcis'), ('Variables', 'Valeurs des macros')], content, tag='nouvelle rubrique')
    return page('H02-Macros.dc.html', 'Tetris — macros', 'macros', s)


# ----------------------------------------------------------------------------------------- console
def console():
    log = [
        ('19:42:08', 'cmd', 'SET_GCODE_OFFSET Z_ADJUST=+0.005 MOVE=1'),
        ('19:42:08', 'rep', '// Z offset : +0,015 mm'),
        ('19:31:54', 'rep', '// [RP2040] T0 : buffer FEED'),
        ('19:20:12', 'cmd', 'M220 S100'),
        ('18:58:40', 'err', '!! Move out of range: 434.120 180.000 74.200 [0.000]'),
        ('18:58:39', 'cmd', 'G1 X434.12 F6000'),
        ('18:46:03', 'rep', '// Matériau : PLANATURAL | PA = 0.058'),
        ('18:46:02', 'cmd', 'START_PRINT BED_TEMP=60 EXTRUDER_TEMP=215 TOOL=0 FILAMENT=PLANATURAL'),
        ('18:45:55', 'rep', '// Soak plateau : 12 min (plateau parti froid)'),
        ('18:33:10', 'cmd', 'SDCARD_PRINT_FILE FILENAME="Aile x 10_PLANATURAL_4h3m.gcode"'),
        ('18:33:02', 'rep', '// MCU_VERSIONS : SKR v0.14.0-17 · XIAO 2.1 · à jour'),
        ('18:32:58', 'cmd', 'MCU_VERSIONS'),
        ('18:30:11', 'rep', '// Klipper prêt'),
    ]
    lines = ''
    for i, (t, kind, msg) in enumerate(log):
        color = {'cmd': '#D4FF00', 'err': '#FF8A70', 'rep': '#C9C7B8'}[kind]
        prefix = '› ' if kind == 'cmd' else ''
        lines += (f'<div style="display:flex;gap:12px;padding:5px 8px;border-radius:8px;{"background:rgba(255,90,60,.08);" if kind == "err" else ""}'
                  f'font:400 12.5px/1.45 JetBrains Mono,monospace;color:{color}"><span style="color:#6E6C5C;flex:none">{t}</span>{esc(prefix + msg)}</div>')
    helpers = [('G28', 'Origine des axes'), ('M114', 'Position actuelle'), ('QUERY_ENDSTOPS', 'État des fins de course'),
               ('SET_GCODE_OFFSET', 'Décalage G-code'), ('BED_MESH_PROFILE', 'Profils de maillage'), ('RP2040_STATUS', 'État du buffer'),
               ('SPOOL_STATUS', 'Bobines T0 / T1'), ('HELP', 'Toutes les commandes')]
    h = ''.join(f'<div style="display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid rgba(240,238,227,.06)">'
                f'<span style="font:500 12px JetBrains Mono,monospace;color:#F0EEE3">{c}</span><span class="note">{d}</span></div>' for c, d in helpers)
    content = f'''<div style="display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:18px;height:100%">
<div style="display:flex;flex-direction:column;gap:10px;min-height:0">
<div class="row"><span class="chip on">Tout</span><span class="chip">› Commandes</span><span class="chip">// Réponses</span><span class="chip">!! Erreurs · 1</span>
<span class="chip">Masquer températures</span><span style="flex:1"></span><span class="field" style="height:32px;width:220px;color:#9C9B8C;font-size:12px">⌕ Filtrer le journal</span>
<span class="row" style="gap:6px"><span class="tog on"><i></i></span><span class="mono" style="font-size:10px">défilement auto</span></span></div>
<div style="flex:1;display:flex;flex-direction:column;gap:2px;padding:8px;border-radius:16px;background:rgba(5,6,4,.5);border:1px solid rgba(240,238,227,.07);overflow:hidden">{lines}</div>
<div style="display:flex;align-items:center;gap:10px;padding:0 6px 0 14px;height:48px;border-radius:14px;border:1px solid rgba(212,255,0,.4);background:rgba(240,238,227,.04)">
<span style="font:500 14px JetBrains Mono,monospace;color:#D4FF00">›</span><span style="flex:1;font:13px JetBrains Mono,monospace;color:#F0EEE3">QUERY_END<span style="color:#6E6C5C">STOPS</span></span>
<span class="mono" style="font-size:9px">Tab compléter · ↑↓ historique</span>
<button style="width:34px;height:34px;border-radius:50%;border:none;background:#D4FF00;color:#0E0F0A;font-weight:700;cursor:pointer" aria-label="Envoyer">›</button></div>
</div>
<div style="display:flex;flex-direction:column;gap:12px">
<div class="mono">Aide-mémoire</div><div>{h}</div>
<div class="mono" style="margin-top:6px">Journal complet</div>
<div class="row"><button class="act" style="flex:1;min-height:38px;font-size:13px">klippy.log<span class="mono">↓</span></button><button class="act" style="flex:1;min-height:38px;font-size:13px">moonraker.log<span class="mono">↓</span></button></div>
<div class="note">Les commandes refusées pendant l’impression s’affichent en orange, sans être envoyées.</div>
</div>
</div>'''
    s = sheet('Console', 'Journal complet', [('Journal', 'Commandes et messages'), ('Aide', 'Toutes les commandes')], content, tag='klippy · en direct')
    return page('H03-Console.dc.html', 'Tetris — console complète', 'console', s)


# ----------------------------------------------------------------------------------------- vignettes
def thumb(kind, size=44):
    c = '#D4FF00'
    shapes = {
        'aile': f'<path d="M6 30 C14 14 34 12 40 22 C34 26 16 30 6 30 Z" fill="none" stroke="{c}" stroke-width="2"></path><path d="M10 28 L38 22" stroke="#A7B89A" stroke-width="1"></path>',
        'support': f'<path d="M8 36 V14 H18 V26 H36 V36 Z" fill="none" stroke="{c}" stroke-width="2"></path><circle cx="13" cy="19" r="2" fill="#A7B89A"></circle>',
        'cube': f'<path d="M12 16 L24 10 L36 16 L36 32 L24 38 L12 32 Z M12 16 L24 22 L36 16 M24 22 V38" fill="none" stroke="{c}" stroke-width="2"></path>',
        'z': f'<path d="M10 36 H38 M14 36 V12 M22 36 V18 M30 36 V24" stroke="{c}" stroke-width="2"></path>',
    }
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 48 48" aria-hidden="true" style="flex:none;border-radius:10px;background:rgba(5,6,4,.6)">'
            f'{shapes[kind]}</svg>')


def fichiers():
    rows = [
        ('aile', 'Aile x 10_PLANATURAL_4h3m', '4 h 03', 'PLA · 96 g', '0,24', 'aujourd’hui 18:33', 'en cours', '#D4FF00', True),
        ('support', 'Support moteur Y', '1 h 12', 'PETG · 31 g', '0,24', 'hier 21:05', 'imprimé 2×', '#9C9B8C', False),
        ('z', 'Test dérive Z', '20 min', 'PLA · 6 g', '0,24', '11/12 16:40', 'annulé', '#FF8A1F', False),
        ('cube', 'Cube 39,5', '50 min', 'PLA · 18 g', '0,24', '09/12 10:12', 'imprimé 1×', '#9C9B8C', False),
        ('support', 'Fanduct U 4010', '38 min', 'PETG · 9 g', '0,20', '07/12 19:55', 'nouveau', '#D4FF00', False),
        ('aile', 'Suspension Lotus', '6 h 20', 'PLA · 142 g', '0,24', '05/12 08:02', 'imprimé 4×', '#9C9B8C', False),
    ]
    tr = ''
    for k, name, dur, fil, lh, mod, st, col, sel in rows:
        tr += (f'<tr class="{"sel" if sel else ""}"><td><div style="display:flex;align-items:center;gap:12px">{thumb(k, 40)}<span style="font-weight:600">{name}</span></div></td>'
               f'<td class="dot" style="font-size:17px">{dur}</td><td>{fil}</td><td>{lh} mm</td><td class="note">{mod}</td>'
               f'<td><span class="mono" style="color:{col}">{st}</span></td></tr>')
    meta = [('Durée estimée', '4 h 03'), ('Filament', '32,0 m · 96 g'), ('Couches', '833 × 0,24 mm'), ('Hauteur', '200 mm'),
            ('Trancheur', 'OrcaSlicer 2.3'), ('Outil', 'T0 · PLA')]
    m = ''.join(f'<div><div class="mono" style="font-size:9.5px">{a}</div><div style="font-weight:600;margin-top:3px">{b}</div></div>' for a, b in meta)
    content = f'''<div style="display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:18px;height:100%">
<div style="display:flex;flex-direction:column;gap:12px;min-width:0">
<div class="row"><span class="mono" style="color:#D4FF00">gcodes</span><span class="mono">/</span><span style="flex:1"></span>
<span class="field" style="height:34px;width:230px;color:#9C9B8C;font-size:12px">⌕ Chercher</span>
<button class="act" style="min-height:34px;font-size:13px">↑ Téléverser</button><button class="act" style="min-height:34px;font-size:13px">+ Dossier</button>
<span class="chip">Trier : récents</span></div>
<div style="border-radius:16px;border:1px solid rgba(240,238,227,.07);overflow:hidden">
<table class="tbl"><thead><tr><th>Nom</th><th>Durée</th><th>Filament</th><th>Couche</th><th>Modifié</th><th>État</th></tr></thead><tbody>{tr}</tbody></table></div>
<div style="display:flex;align-items:center;justify-content:center;gap:10px;height:64px;border-radius:16px;border:1px dashed rgba(212,255,0,.35);color:#9C9B8C;font-size:13px">Dépose un .gcode ici pour le téléverser (ou le téléverser et l’imprimer)</div>
<div class="note">Disque du Pi : 9,0 Go libres sur 10 Go · 6 fichiers</div>
</div>
<div class="card" style="display:flex;flex-direction:column;gap:12px">
<div style="height:150px;border-radius:14px;background:radial-gradient(circle at 50% 40%,rgba(212,255,0,.08),rgba(5,6,4,.6));display:flex;align-items:center;justify-content:center">{thumb('aile', 120)}</div>
<div class="big" style="font-size:24px">AILE X 10</div><div class="note" style="margin-top:-8px">PLANATURAL_4h3m.gcode · 1,0 Mo</div>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">{m}</div>
<button class="act pri off" style="opacity:.5">Imprimer<span class="mono">en cours</span></button>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">
<button class="act" style="min-height:38px;font-size:13px">Visionneuse</button><button class="act" style="min-height:38px;font-size:13px">Renommer</button>
<button class="act" style="min-height:38px;font-size:13px">Télécharger</button><button class="act" style="min-height:38px;font-size:13px;color:#FFB8A8">Supprimer</button></div>
</div>
</div>'''
    s = sheet('Fichiers', 'G-codes', [('G-codes', 'Prêts à imprimer'), ('Configuration', 'printer.cfg et macros'),
              ('Visionneuse', 'Aperçu 3D du G-code'), ('Historique', 'Impressions et statistiques')], content)
    return page('H04-Fichiers.dc.html', 'Tetris — fichiers G-code', 'fichiers', s)


# ----------------------------------------------------------------------------------------- lancement (fenêtre)
def lancement():
    opts = [('Timelapse', 'enregistrer cette impression', True), ('Charger le maillage', 'profil « default » (START_PRINT palpe)', False),
            ('Vider le plateau ensuite', 'aspiration ssr_vacuum coupée à la fin', True)]
    o = ''.join(f'<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid rgba(240,238,227,.06)">'
                f'<span class="tog{" on" if on else ""}"><i></i></span><span><b style="font-weight:600">{a}</b><br><span class="note">{b}</span></span></div>' for a, b, on in opts)
    dialog = f'''<div style="position:absolute;inset:0;z-index:5;background:rgba(5,6,4,.62);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center">
<div role="dialog" aria-label="Lancer une impression" style="width:620px;border-radius:28px;background:rgba(16,17,12,.96);border:1px solid rgba(212,255,0,.3);overflow:hidden;box-shadow:0 40px 120px rgba(0,0,0,.6)">
<div style="display:grid;grid-template-columns:230px minmax(0,1fr)">
<div style="background:radial-gradient(circle at 50% 40%,rgba(212,255,0,.1),rgba(5,6,4,.7));display:flex;align-items:center;justify-content:center;min-height:300px">{thumb('support', 160)}</div>
<div style="padding:24px 26px;display:flex;flex-direction:column;gap:12px">
<div class="mono" style="color:#D4FF00">Lancer une impression</div>
<div class="big" style="font-size:34px">SUPPORT MOTEUR Y</div>
<div class="row" style="gap:16px"><span><span class="dot" style="font-size:26px">1 h 12</span><br><span class="mono" style="font-size:9.5px">durée estimée</span></span>
<span><span class="dot" style="font-size:26px">31 g</span><br><span class="mono" style="font-size:9.5px">PETG · 10,3 m</span></span>
<span><span class="dot" style="font-size:26px">T1</span><br><span class="mono" style="font-size:9.5px">outil du G-code</span></span></div>
<div class="note">Le plateau est à 38 °C : soak long (12 min) prévu par START_PRINT.</div>
{o}
</div></div>
<div style="display:flex;justify-content:flex-end;gap:8px;padding:14px 18px;border-top:1px solid rgba(240,238,227,.07)">
<button class="act" style="min-width:140px">Annuler<span class="mono">Échap</span></button><button class="act pri" style="min-width:200px">Imprimer<span class="mono">Entrée</span></button></div>
</div></div>'''
    s = sheet('Fichiers', 'G-codes', [('G-codes', 'Prêts à imprimer'), ('Configuration', 'printer.cfg et macros'),
              ('Visionneuse', 'Aperçu 3D du G-code'), ('Historique', 'Impressions et statistiques')],
              '<div class="note">…</div>')
    return page('H05-Lancement.dc.html', 'Tetris — fenêtre de lancement', 'fichiers', s, printing=False, overlay=dialog)


# ----------------------------------------------------------------------------------------- visionneuse
def iso(x, y, z, ox=330, oy=420, s=1.0):
    return ox + (x - y) * 0.87 * s, oy + (x + y) * 0.5 * s - z * s


def airfoil(n=28, chord=300):
    pts = []
    for i in range(n + 1):
        t = i / n
        x = chord * (1 - math.cos(math.pi * t)) / 2
        yt = 0.12 * chord * 5 * (0.2969 * math.sqrt(max(t, 1e-6)) - 0.126 * t - 0.3516 * t ** 2 + 0.2843 * t ** 3 - 0.1015 * t ** 4)
        pts.append((x, yt))
    up = [(x, y) for x, y in pts]
    lo = [(x, -y) for x, y in reversed(pts)]
    return up + lo


def visionneuse():
    foil = airfoil()
    paths = ''
    layers = 26
    cur = 15
    for L in range(layers):
        z = L * 7
        pts = [iso(x - 40, y * 1.2 + 60, z, ox=360, oy=360) for x, y in foil]
        d = 'M' + ' L'.join(f'{a:.1f} {b:.1f}' for a, b in pts) + ' Z'
        if L < cur:
            paths += f'<path d="{d}" fill="none" stroke="#A7B89A" stroke-width="1.1" opacity="{0.35 + 0.4 * L / cur:.2f}"></path>'
        elif L == cur:
            paths += f'<path d="{d}" fill="rgba(212,255,0,.08)" stroke="#D4FF00" stroke-width="2.4"></path>'
            inner = [iso((x - 40) * 0.9 + 12, (y * 1.2 + 60) * 0.85 + 9, z, ox=360, oy=360) for x, y in foil]
            paths += '<path d="M' + ' L'.join(f'{a:.1f} {b:.1f}' for a, b in inner) + ' Z" fill="none" stroke="#9AA9FF" stroke-width="1.2"></path>'
            for k in range(8):
                xa = 20 + k * 30
                a1 = iso(xa - 40, 40, z, ox=360, oy=360)
                a2 = iso(xa - 10 - 40, 80, z, ox=360, oy=360)
                paths += f'<path d="M{a1[0]:.1f} {a1[1]:.1f} L{a2[0]:.1f} {a2[1]:.1f}" stroke="#FF8A1F" stroke-width="1" opacity=".8"></path>'
        else:
            paths += f'<path d="{d}" fill="none" stroke="#F0EEE3" stroke-width=".7" stroke-dasharray="2 4" opacity=".18"></path>'
    plate = [iso(-120, -40, 0, ox=360, oy=360), iso(320, -40, 0, ox=360, oy=360), iso(320, 220, 0, ox=360, oy=360), iso(-120, 220, 0, ox=360, oy=360)]
    pl = 'M' + ' L'.join(f'{a:.1f} {b:.1f}' for a, b in plate) + ' Z'
    legend = [('#D4FF00', 'Paroi externe'), ('#9AA9FF', 'Paroi interne'), ('#FF8A1F', 'Remplissage'), ('#A7B89A', 'Couches imprimées')]
    lg = ''.join(f'<div style="display:flex;align-items:center;gap:8px;font-size:13px"><span style="width:18px;height:3px;border-radius:2px;background:{c}"></span>{t}</div>' for c, t in legend)
    content = f'''<div style="display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:18px;height:100%">
<div style="position:relative;border-radius:18px;background:radial-gradient(circle at 50% 45%,rgba(240,238,227,.06),rgba(5,6,4,.55));border:1px solid rgba(240,238,227,.07);overflow:hidden">
<svg viewBox="0 0 760 560" style="width:100%;height:100%" role="img" aria-label="Aperçu 3D de l’aile, couche 308 sur 833">
<path d="{pl}" fill="rgba(240,238,227,.03)" stroke="rgba(240,238,227,.18)" stroke-width="1"></path>{paths}</svg>
<div style="position:absolute;left:16px;top:14px" class="mono">Aile x 10 · vue 3D</div>
<div class="row" style="position:absolute;right:14px;top:10px"><span class="chip">Dessus</span><span class="chip on">3D</span><span class="chip">Face</span></div>
<div style="position:absolute;left:16px;right:16px;bottom:14px;display:flex;align-items:center;gap:12px">
<span class="mono">Couche</span><div class="bar" style="flex:1;height:8px"><i style="width:37%"></i></div><span class="dot" style="font-size:22px">308<span style="font-size:13px">/833</span></span></div>
</div>
<div style="display:flex;flex-direction:column;gap:14px">
<div class="row" style="justify-content:space-between"><span style="font-weight:600">Suivre l’impression</span><span class="tog on"><i></i></span></div>
<div class="note" style="margin-top:-8px">La couche affichée suit la couche imprimée.</div>
<div class="mono">Couleur par</div><div class="row"><span class="chip on">Type de ligne</span><span class="chip">Vitesse</span><span class="chip">Outil</span></div>
<div class="mono">Légende</div><div style="display:flex;flex-direction:column;gap:7px">{lg}</div>
<div class="mono">Afficher</div>
<div class="row" style="justify-content:space-between"><span>Déplacements</span><span class="tog"><i></i></span></div>
<div class="row" style="justify-content:space-between"><span>Rétractions</span><span class="tog on"><i></i></span></div>
<div class="row" style="justify-content:space-between"><span>Couches au-dessus (fantôme)</span><span class="tog on"><i></i></span></div>
<button class="act" style="margin-top:auto">Charger un autre fichier<span class="mono">G-codes</span></button>
</div>
</div>'''
    s = sheet('Fichiers', 'Visionneuse', [('G-codes', 'Prêts à imprimer'), ('Configuration', 'printer.cfg et macros'),
              ('Visionneuse', 'Aperçu 3D du G-code'), ('Historique', 'Impressions et statistiques')], content, active_sub=2)
    return page('H06-Visionneuse.dc.html', 'Tetris — visionneuse G-code', 'fichiers', s)


# ----------------------------------------------------------------------------------------- caméra
def camera():
    # scène dessinée : buse + pièce vue de face, faute de vrai flux
    scene = '''<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%" aria-hidden="true">
<defs><radialGradient id="cl" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#3a3a30"></stop><stop offset="1" stop-color="#0b0c09"></stop></radialGradient></defs>
<rect width="960" height="540" fill="url(#cl)"></rect>
<rect x="0" y="430" width="960" height="110" fill="#14150f"></rect><rect x="0" y="428" width="960" height="4" fill="#2b2c23"></rect>
<path d="M300 430 C360 370 600 362 660 400 C600 418 420 430 300 430 Z" fill="#d8d2bd" opacity=".85"></path>
<path d="M320 428 C380 380 590 372 640 402" stroke="#efe9d4" stroke-width="2" fill="none" opacity=".6"></path>
<rect x="455" y="150" width="70" height="170" rx="8" fill="#26271f"></rect><rect x="470" y="320" width="40" height="22" fill="#8b7a4a"></rect>
<path d="M480 342 L490 362 L500 342 Z" fill="#c9a24a"></path><rect x="380" y="200" width="60" height="40" rx="6" fill="#1c1d17"></rect>
<path d="M490 362 L492 372" stroke="#ffd27a" stroke-width="3"></path></svg>'''
    hud = '''<div style="position:absolute;left:16px;top:14px;display:flex;gap:10px;align-items:center"><span style="width:9px;height:9px;border-radius:50%;background:#FF5A3C"></span><span class="mono" style="color:#F0EEE3">Direct · Caméra buse</span></div>
<div style="position:absolute;right:16px;top:14px" class="mono">1280 × 720 · 15 i/s</div>
<div style="position:absolute;left:16px;bottom:14px;display:flex;gap:16px;align-items:center;padding:8px 14px;border-radius:14px;background:rgba(5,6,4,.6)">
<span class="dot" style="font-size:24px;color:#D4FF00">37%</span><span class="mono" style="color:#F0EEE3">couche 308/833</span><span class="mono" style="color:#F0EEE3">buse 215° · plateau 60°</span></div>
<div class="row" style="position:absolute;right:14px;bottom:12px"><button class="chip" style="height:32px;background:rgba(5,6,4,.6)">◐ Capture</button><button class="chip" style="height:32px;background:rgba(5,6,4,.6)">⟲ 90°</button><button class="chip" style="height:32px;background:rgba(5,6,4,.6)">⇋ Miroir</button><button class="chip" style="height:32px;background:rgba(5,6,4,.6)">⤢ Plein écran</button></div>'''
    cams = [('Caméra buse', 'mjpeg · /webcam/', True), ('Caméra plateau', 'non configurée', False)]
    c = ''.join(f'<div class="card" style="display:flex;justify-content:space-between;align-items:center;{"border-color:rgba(212,255,0,.35)" if on else ""}">'
                f'<span><b style="font-weight:600">{a}</b><br><span class="note">{b}</span></span><span class="mono" style="color:{"#D4FF00" if on else "#6E6C5C"}">{"affichée" if on else "+ ajouter"}</span></div>' for a, b, on in cams)
    content = f'''<div style="display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:18px;height:100%">
<div style="position:relative;border-radius:18px;overflow:hidden;border:1px solid rgba(240,238,227,.08)">{scene}{hud}</div>
<div style="display:flex;flex-direction:column;gap:10px">
<div class="mono">Caméras</div>{c}
<div class="mono" style="margin-top:8px">Dans l’accueil</div>
<div class="row" style="justify-content:space-between"><span>Vignette sur la sphère</span><span class="tog on"><i></i></span></div>
<div class="note">Clic sur la vignette = cette vue en grand. Détachable dans le fond (étape 3).</div>
<div class="mono" style="margin-top:8px">Timelapse en cours</div>
<div class="card"><span class="dot" style="font-size:28px">308</span><span class="note"> images · mode couche</span><div class="bar" style="margin-top:10px"><i style="width:37%"></i></div></div>
</div>
</div>'''
    s = sheet('Caméra', 'Direct', [('Direct', 'Flux en temps réel'), ('Timelapse', 'Vidéos et réglages')], content, tag='nouvelle rubrique')
    return page('H07-Camera.dc.html', 'Tetris — caméra', 'camera', s)


def timelapse():
    vids = [('Aile x 10 (en cours)', '308 images', 'rendu à la fin', True), ('Suspension Lotus', '0:42 · 1 260 images', '05/12 · 18 Mo', False),
            ('Support moteur Y', '0:18 · 540 images', 'hier · 7 Mo', False), ('Cube 39,5', '0:12 · 360 images', '09/12 · 4 Mo', False)]
    v = ''
    for t, a, b, on in vids:
        v += (f'<div class="card" style="display:flex;gap:14px;align-items:center;{"border-color:rgba(212,255,0,.35)" if on else ""}">'
              f'<div style="width:120px;height:68px;border-radius:10px;background:linear-gradient(135deg,#2a2b22,#0b0c09);display:flex;align-items:center;justify-content:center;flex:none">'
              f'<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="{"#D4FF00" if not on else "#6E6C5C"}"></path></svg></div>'
              f'<div style="flex:1"><b style="font-weight:600">{t}</b><div class="note">{a} · {b}</div></div>'
              f'<span class="row" style="gap:6px"><button class="chip">↓</button><button class="chip">×</button></span></div>')
    settings = [('Mode', '<span class="row"><span class="chip on">À chaque couche</span><span class="chip">Hyperlapse</span></span>'),
                ('Garer la tête', '<span class="tog on"><i></i></span>'), ('Position de parking', '<span class="field" style="height:34px">X 433 · Y 6 (comme la pause)</span>'),
                ('Images par seconde', '<span class="row" style="gap:10px"><span class="bar" style="width:140px"><i style="width:50%"></i></span><span class="dot" style="font-size:20px">30</span></span>'),
                ('Dernière image prolongée', '<span class="tog on"><i></i></span>'), ('Rendu automatique', '<span class="tog on"><i></i></span>')]
    st = ''.join(f'<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid rgba(240,238,227,.06)"><span>{a}</span>{b}</div>' for a, b in settings)
    content = f'''<div style="display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:18px;height:100%">
<div style="display:flex;flex-direction:column;gap:10px"><div class="mono">Vidéos · 4</div>{v}</div>
<div style="display:flex;flex-direction:column"><div class="mono" style="margin-bottom:4px">Réglages du timelapse</div>{st}
<div class="note" style="margin-top:10px">S’applique à la prochaine impression ; la fenêtre de lancement permet de l’activer ou non pour chaque fichier.</div></div>
</div>'''
    s = sheet('Caméra', 'Timelapse', [('Direct', 'Flux en temps réel'), ('Timelapse', 'Vidéos et réglages')], content, active_sub=1, tag='nouvelle rubrique')
    return page('H08-Timelapse.dc.html', 'Tetris — timelapse', 'camera', s)


# ----------------------------------------------------------------------------------------- maillage 3D
MESH = [
    [-0.271611, -0.169763, -0.105414, -0.035125, 0.029712, 0.059623, 0.049604, 0.007919, -0.067934, -0.144619],
    [-0.212428, -0.123079, -0.059564, -0.014275, 0.040562, 0.05464, 0.042954, 0.009602, -0.06625, -0.162102],
    [-0.205744, -0.113895, -0.06288, -0.024258, 0.033079, 0.034657, 0.027138, -0.007881, -0.081233, -0.193751],
    [-0.196562, -0.105546, -0.051198, -0.023409, 0.015595, 0.026339, 0.012154, -0.020365, -0.101217, -0.234569],
    [-0.211288, -0.120272, -0.07259, -0.037301, -0.001631, 0.002447, -0.006739, -0.038424, -0.121776, -0.252628],
    [-0.205167, -0.112485, -0.071469, -0.037014, -0.001344, -0.004766, -0.023951, -0.060637, -0.149822, -0.286508],
    [-0.196256, -0.111908, -0.071726, -0.043103, -0.007433, -0.005856, -0.028374, -0.064226, -0.155078, -0.295097],
    [-0.179507, -0.106825, -0.070809, -0.043854, -0.01485, -0.021606, -0.038291, -0.074143, -0.167495, -0.306681],
    [-0.176974, -0.107625, -0.077443, -0.055488, -0.028151, -0.027406, -0.051592, -0.087444, -0.179963, -0.309981],
    [-0.164441, -0.089259, -0.066577, -0.049622, -0.034785, -0.04404, -0.067392, -0.116578, -0.21493, -0.340782],
]
STOPS = [(0, (91, 107, 140)), (0.45, (167, 184, 154)), (0.75, (212, 255, 0)), (1, (255, 138, 31))]


def heat(t):
    t = max(0, min(1, t))
    for i in range(1, len(STOPS)):
        if t <= STOPS[i][0]:
            a, ca = STOPS[i - 1]
            b, cb = STOPS[i]
            k = (t - a) / (b - a)
            return 'rgb(' + ','.join(str(round(ca[j] + (cb[j] - ca[j]) * k)) for j in range(3)) + ')'
    return 'rgb(255,138,31)'


def maillage():
    lo, hi = -0.341, 0.060
    n = 10
    cell = 37
    zs = 380  # exagération
    polys = []
    for r in range(n - 1):
        for c in range(n - 1):
            vals = [MESH[r][c], MESH[r][c + 1], MESH[r + 1][c + 1], MESH[r + 1][c]]
            pts = [(c, r), (c + 1, r), (c + 1, r + 1), (c, r + 1)]
            proj = [iso(px * cell, (n - 1 - py) * cell, (v - lo) * zs, ox=400, oy=170) for (px, py), v in zip(pts, vals)]
            depth = (c + (n - 1 - r))
            avg = sum(vals) / 4
            polys.append((depth, proj, heat((avg - lo) / (hi - lo))))
    polys.sort(key=lambda p: p[0])
    svg = ''.join('<path d="M' + ' L'.join(f'{a:.1f} {b:.1f}' for a, b in pr) + f' Z" fill="{col}" stroke="rgba(14,15,10,.55)" stroke-width="1"></path>' for _, pr, col in polys)
    base = [iso(0, 0, 0, ox=400, oy=170), iso(9 * cell, 0, 0, ox=400, oy=170), iso(9 * cell, 9 * cell, 0, ox=400, oy=170), iso(0, 9 * cell, 0, ox=400, oy=170)]
    bp = 'M' + ' L'.join(f'{a:.1f} {b:.1f}' for a, b in base) + ' Z'
    stats = [('Écart max', '0,40', 'mm'), ('Plus bas', '−0,341', 'mm'), ('Plus haut', '+0,060', 'mm'), ('Moyenne', '−0,084', 'mm')]
    st = ''.join(f'<div class="card"><div class="mono" style="font-size:9.5px">{a}</div><div class="dot" style="font-size:30px;margin-top:6px">{b}<span style="font-size:14px"> {c}</span></div></div>' for a, b, c in stats)
    content = f'''<div style="display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:18px;height:100%">
<div style="position:relative;border-radius:18px;background:radial-gradient(circle at 50% 50%,rgba(240,238,227,.06),rgba(5,6,4,.55));border:1px solid rgba(240,238,227,.07);overflow:hidden">
<svg viewBox="0 0 780 600" style="width:100%;height:100%" role="img" aria-label="Maillage 3D du plateau, profil default, écart 0,40 mm">
<path d="{bp}" fill="none" stroke="rgba(240,238,227,.25)" stroke-dasharray="4 5"></path>{svg}
<text x="{base[1][0] + 14:.0f}" y="{base[1][1] + 6:.0f}" fill="#9C9B8C" font-family="JetBrains Mono" font-size="11">X+ (droite)</text>
<text x="{base[3][0] - 8:.0f}" text-anchor="end" y="{base[3][1] + 6:.0f}" fill="#9C9B8C" font-family="JetBrains Mono" font-size="11">Y+ (fond)</text></svg>
<div style="position:absolute;left:16px;top:14px" class="mono">Profil default · 10 × 10 points · relief × 50</div>
<div class="row" style="position:absolute;right:14px;top:10px"><span class="chip">Dessus</span><span class="chip on">3D</span><span class="chip">Palpé</span><span class="chip on">Interpolé</span></div>
<div style="position:absolute;left:16px;bottom:16px;display:flex;align-items:center;gap:10px"><span class="mono">−0,34</span><span style="width:160px;height:6px;border-radius:6px;background:linear-gradient(90deg,#5B6B8C 0%,#A7B89A 45%,#D4FF00 75%,#FF8A1F 100%)"></span><span class="mono">+0,06 mm</span></div>
</div>
<div style="display:flex;flex-direction:column;gap:10px">
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">{st}</div>
<div class="mono" style="margin-top:6px">Profils</div>
<div class="row"><span class="chip on">default</span><span class="chip">chaud_80</span><span class="chip">+ enregistrer sous…</span></div>
<div class="mono" style="margin-top:6px">Relief</div>
<div class="row" style="gap:10px"><span class="bar" style="flex:1"><i style="width:50%"></i></span><span class="dot" style="font-size:20px">×50</span></div>
<button class="act off" style="margin-top:auto">Nouveau maillage<span class="mono">après le print</span></button>
<button class="act off">Effacer le maillage<span class="mono">BED_MESH_CLEAR</span></button>
</div>
</div>'''
    s = sheet('Plateau', 'Maillage 3D', [('Maillage', 'Profil chargé'), ('Maillage 3D', 'Relief du plateau'), ('Calibration', 'Palpeur, origine')], content, active_sub=1)
    return page('H09-Maillage3D.dc.html', 'Tetris — maillage 3D', 'plateau', s)


# ----------------------------------------------------------------------------------------- historique
def historique():
    totals = [('Impressions', '142', ''), ('Temps d’impression', '612', 'h'), ('Filament', '18,4', 'km'), ('Réussite', '87', '%')]
    t = ''.join(f'<div class="card"><div class="mono" style="font-size:9.5px">{a}</div><div class="dot" style="font-size:40px;margin-top:6px">{b}<span style="font-size:16px"> {c}</span></div></div>' for a, b, c in totals)
    weeks = [6, 9, 4, 11, 13, 8, 15, 12, 7, 14, 18, 10]
    fails = [1, 1, 0, 2, 1, 1, 3, 1, 0, 2, 2, 1]
    bars = ''
    for i, (w, f) in enumerate(zip(weeks, fails)):
        x = 30 + i * 58
        h1 = w * 16
        h2 = f * 16
        bars += (f'<rect x="{x}" y="{320 - h1}" width="34" height="{h1 - h2}" rx="4" fill="#D4FF00"></rect>'
                 f'<rect x="{x}" y="{320 - h2}" width="34" height="{h2}" rx="2" fill="#FF8A1F"></rect>'
                 f'<text x="{x + 17}" y="338" fill="#6E6C5C" font-family="JetBrains Mono" font-size="9" text-anchor="middle">S{39 + i}</text>')
    jobs = [('Aile x 10', 'aujourd’hui 18:46', '1 h 33 · en cours', 'en cours', '#D4FF00'), ('Support moteur Y', 'hier 21:05', '1 h 15', 'terminé', '#D4FF00'),
            ('Test dérive Z', '11/12 16:40', '12 min', 'annulé', '#9C9B8C'), ('Cube 39,5', '09/12 10:12', '52 min', 'terminé', '#D4FF00'),
            ('Suspension Lotus', '05/12 08:02', '6 h 24', 'terminé', '#D4FF00'), ('Suspension Onde', '03/12 20:30', '2 h 10', 'arrêt klipper', '#FF8A1F')]
    tr = ''.join(f'<tr><td style="font-weight:600">{a}</td><td class="note">{b}</td><td>{c}</td><td><span class="mono" style="color:{col}">{d}</span></td>'
                 f'<td><button class="chip">↻ Relancer</button></td></tr>' for a, b, c, d, col in jobs)
    content = f'''<div style="display:flex;flex-direction:column;gap:14px;height:100%">
<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px">{t}</div>
<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:14px;align-items:start">
<div class="card"><div class="row" style="justify-content:space-between"><span class="mono">Impressions par semaine</span>
<span class="row" style="gap:12px"><span class="note"><span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:#D4FF00"></span> réussies</span><span class="note"><span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:#FF8A1F"></span> ratées</span></span></div>
<svg viewBox="0 0 720 350" style="width:100%;margin-top:8px" role="img" aria-label="Impressions par semaine sur 12 semaines"><line x1="20" y1="320" x2="710" y2="320" stroke="rgba(240,238,227,.16)"></line>{bars}</svg></div>
<div style="border-radius:16px;border:1px solid rgba(240,238,227,.07);overflow:hidden">
<div class="row" style="padding:10px 12px"><span class="chip on">Toutes</span><span class="chip">Terminées</span><span class="chip">Ratées</span><span style="flex:1"></span><span class="chip">↓ Exporter CSV</span></div>
<table class="tbl"><thead><tr><th>Fichier</th><th>Début</th><th>Durée</th><th>État</th><th></th></tr></thead><tbody>{tr}</tbody></table></div>
</div>
<div class="note">Données d’exemple. Les vraies viennent de l’historique Moonraker.</div>
</div>'''
    s = sheet('Fichiers', 'Historique', [('G-codes', 'Prêts à imprimer'), ('Configuration', 'printer.cfg et macros'),
              ('Visionneuse', 'Aperçu 3D du G-code'), ('Historique', 'Impressions et statistiques')], content, active_sub=3)
    return page('H10-Historique.dc.html', 'Tetris — historique et statistiques', 'fichiers', s)


# ----------------------------------------------------------------------------------------- machine
def machine():
    loads = [('CPU du Pi', 23, '23 %'), ('Mémoire', 41, '1,6 / 3,8 Go'), ('Disque', 12, '9,0 Go libres'), ('Temp. du Pi', 55, '44 °C')]
    ld = ''.join(f'<div class="card"><div class="row" style="justify-content:space-between"><span class="mono" style="font-size:9.5px">{a}</span><span style="font-weight:600;font-size:13px">{c}</span></div>'
                 f'<div class="bar" style="margin-top:10px"><i style="width:{b}%"></i></div></div>' for a, b, c in loads)
    services = [('klipper', 'actif'), ('moonraker', 'actif'), ('crowsnest', 'actif (webcam)'), ('flash_mcu', 'à la demande')]
    sv = ''.join(f'<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid rgba(240,238,227,.06)">'
                 f'<span style="width:8px;height:8px;border-radius:50%;background:#D4FF00"></span><b style="font-weight:600;font:500 13px JetBrains Mono,monospace">{a}</b>'
                 f'<span class="note" style="flex:1">{b}</span><button class="chip" style="opacity:.38">↻</button><button class="chip" style="opacity:.38">■</button></div>' for a, b in services)
    limits = [('Vitesse max', '210', 'mm/s', 70), ('Accélération', '2700', 'mm/s²', 54), ('Vitesse aux angles', '5', 'mm/s', 25), ('Ratio croisière min', '0,50', '', 50)]
    lm = ''.join(f'<div style="display:grid;grid-template-columns:150px minmax(0,1fr) 92px;gap:10px;align-items:center;padding:6px 0">'
                 f'<span style="font-size:13.5px">{a}</span><span class="bar"><i style="width:{p}%"></i></span><span class="dot" style="font-size:20px;text-align:right">{b}<span style="font-size:11px"> {u}</span></span></div>' for a, b, u, p in limits)
    ends = [('X min', 'ouvert'), ('Y min', 'ouvert'), ('Z (sonde)', 'ouvert')]
    en = ''.join(f'<span class="chip" style="height:32px">{a} · {b}</span>' for a, b in ends)
    upd = [('klipper', 'v0.14.0-17 → v0.14.0-21', '4 commits', True), ('moonraker', 'v0.9.3-12', 'à jour', False),
           ('mainsail-tetris', 'v2.19.0-tetris.1', 'à jour', False), ('mainsail', 'v2.19.0', 'à jour', False), ('système', '0 paquet', 'à jour', False)]
    UPD_BTN = '<button class="chip" style="opacity:.38">Mettre à jour</button>'
    up = ''.join(f'<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(240,238,227,.06)">'
                 f'<b style="font:500 13px JetBrains Mono,monospace;width:130px">{a}</b><span class="note" style="flex:1">{b}</span>'
                 + (UPD_BTN if u else f'<span class="mono" style="color:#D4FF00">{c}</span>') + '</div>' for a, b, c, u in upd)
    content = f'''<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;height:100%">
<div style="display:flex;flex-direction:column;gap:12px">
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">{ld}</div>
<div class="mono" style="margin-top:4px">Services</div><div>{sv}</div>
<div class="mono" style="margin-top:4px">Fins de course</div><div class="row">{en}<button class="chip on" style="height:32px">Lire</button></div>
<div class="mono" style="margin-top:4px">Journaux</div>
<div class="row"><button class="act" style="flex:1;min-height:38px;font-size:13px">klippy.log<span class="mono">↓ 2,1 Mo</span></button><button class="act" style="flex:1;min-height:38px;font-size:13px">moonraker.log<span class="mono">↓ 640 ko</span></button><button class="act" style="flex:1;min-height:38px;font-size:13px">crowsnest.log<span class="mono">↓</span></button></div>
</div>
<div style="display:flex;flex-direction:column;gap:8px">
<div class="mono">Limites de mouvement (en direct, non enregistrées)</div><div>{lm}</div>
<div class="mono" style="margin-top:10px">Mises à jour</div><div>{up}</div>
<div class="note">Grisé : en cours d’impression. Le détail des commits s’ouvre au clic sur une ligne.</div>
</div>
</div>'''
    s = sheet('Machine', 'Système', [('Cartes', 'SKR, XIAO, Pi'), ('Mises à jour', 'Flash par USB, logiciels'), ('Système', 'Services, limites, journaux')], content, active_sub=2)
    return page('H11-Machine.dc.html', 'Tetris — machine et système', 'machine', s)


ALL = [editor, macros, console, fichiers, lancement, visionneuse, camera, timelapse, maillage, historique, machine]
