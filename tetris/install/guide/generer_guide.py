# Générateur du PDF « Installer Tetris » (reportlab). À lancer depuis ce dossier : python3 generer_guide.py
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle,
                                Image, PageBreak, KeepTogether, NextPageTemplate, CondPageBreak)
from PIL import Image as PILImage

pdfmetrics.registerFont(TTFont('Title', 'BigShoulders-800.ttf'))
pdfmetrics.registerFont(TTFont('Sans', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('Sans-Bold', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
pdfmetrics.registerFont(TTFont('Sans-Oblique', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf'))
pdfmetrics.registerFont(TTFont('Mono', '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'))
pdfmetrics.registerFont(TTFont('Mono-Bold', '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'))
from reportlab.pdfbase.pdfmetrics import registerFontFamily
registerFontFamily('Sans', normal='Sans', bold='Sans-Bold', italic='Sans-Oblique', boldItalic='Sans-Bold')
registerFontFamily('Mono', normal='Mono', bold='Mono-Bold', italic='Mono', boldItalic='Mono-Bold')

INK = colors.HexColor('#0E0F0A')
DARK = colors.HexColor('#16170F')
YELLOW = colors.HexColor('#D4FF00')
WHITE = colors.HexColor('#F0EEE3')
MUTED = colors.HexColor('#6E6C5C')
SOFT = colors.HexColor('#F4F3EC')
ORANGE = colors.HexColor('#E8771E')
LINE = colors.HexColor('#D9D7CB')

W, H = A4
M = 18 * mm

body = ParagraphStyle('body', fontName='Sans', fontSize=10.5, leading=15.5, textColor=INK, spaceAfter=6)
small = ParagraphStyle('small', parent=body, fontSize=9, leading=13, textColor=MUTED)
h1 = ParagraphStyle('h1', fontName='Title', fontSize=30, leading=30, textColor=INK, spaceBefore=4, spaceAfter=10)
h2 = ParagraphStyle('h2', fontName='Sans-Bold', fontSize=12.5, leading=17, textColor=INK, spaceBefore=10, spaceAfter=5)
caption = ParagraphStyle('cap', parent=small, fontSize=8.5, leading=11, spaceBefore=3, spaceAfter=10)
codestyle = ParagraphStyle('code', fontName='Mono', fontSize=9, leading=13, textColor=WHITE)
cell = ParagraphStyle('cell', parent=body, fontSize=9.5, leading=13.5, spaceAfter=0)
cellb = ParagraphStyle('cellb', parent=cell, fontName='Sans-Bold')
stepnum = ParagraphStyle('num', fontName='Title', fontSize=20, leading=20, textColor=INK)

story = []


def P(text, style=body):
    story.append(Paragraph(text, style))


def H1(text, num=None):
    story.append(CondPageBreak(60 * mm))
    if num:
        t = Table([[Paragraph(num, ParagraphStyle('n', fontName='Title', fontSize=30, leading=30, textColor=INK)),
                    Paragraph(text, h1)]], colWidths=[16 * mm, None])
        t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'MIDDLE'), ('BACKGROUND', (0, 0), (0, 0), YELLOW),
                               ('ALIGN', (0, 0), (0, 0), 'CENTER'), ('LEFTPADDING', (1, 0), (1, 0), 10),
                               ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 2)]))
        story.append(t)
        story.append(Spacer(1, 8))
    else:
        P(text, h1)


def H2(text):
    story.append(Paragraph(text, h2))


def esc(text):
    return text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def code(lines, label=None):
    rows = []
    for line in lines:
        txt = esc(line).replace(' ', '&nbsp;')
        if line.startswith('$ '):
            txt = '<font color="#D4FF00">$</font>' + txt[1:]
        rows.append([Paragraph(txt or '&nbsp;', codestyle)])
    t = Table(rows, colWidths=[W - 2 * M])
    style = [('BACKGROUND', (0, 0), (-1, -1), DARK), ('LEFTPADDING', (0, 0), (-1, -1), 10),
             ('RIGHTPADDING', (0, 0), (-1, -1), 10), ('TOPPADDING', (0, 0), (-1, -1), 1.2),
             ('BOTTOMPADDING', (0, 0), (-1, -1), 1.2), ('TOPPADDING', (0, 0), (-1, 0), 8),
             ('BOTTOMPADDING', (0, -1), (-1, -1), 8)]
    t.setStyle(TableStyle(style))
    parts = []
    if label:
        parts.append(Paragraph(label, ParagraphStyle('lab', parent=small, textColor=MUTED, spaceAfter=3)))
    parts.append(t)
    parts.append(Spacer(1, 8))
    story.append(KeepTogether(parts))


def box(kind, text):
    colors_ = {'attention': (colors.HexColor('#FFF1E4'), ORANGE, 'ATTENTION'),
               'astuce': (colors.HexColor('#F5FFD1'), colors.HexColor('#7A9400'), 'ASTUCE'),
               'info': (SOFT, MUTED, 'À SAVOIR')}
    bg, bar, title = colors_[kind]
    t = Table([[Paragraph(f'<font name="Sans-Bold" size="8" color="{bar.hexval().replace("0x", "#")}">{title}</font><br/>{text}',
                          ParagraphStyle('bx', parent=body, fontSize=9.8, leading=14.5, spaceAfter=0))]],
              colWidths=[W - 2 * M])
    t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), bg), ('LINEBEFORE', (0, 0), (0, -1), 3, bar),
                           ('LEFTPADDING', (0, 0), (-1, -1), 10), ('RIGHTPADDING', (0, 0), (-1, -1), 10),
                           ('TOPPADDING', (0, 0), (-1, -1), 7), ('BOTTOMPADDING', (0, 0), (-1, -1), 8)]))
    story.append(KeepTogether([t, Spacer(1, 8)]))


def steps(items):
    rows = []
    for i, text in enumerate(items, 1):
        rows.append([Paragraph(str(i), ParagraphStyle('sn', fontName='Title', fontSize=15, leading=15, textColor=INK, alignment=1)),
                     Paragraph(text, ParagraphStyle('st', parent=body, spaceAfter=0))])
    t = Table(rows, colWidths=[9 * mm, W - 2 * M - 9 * mm])
    st = [('VALIGN', (0, 0), (-1, -1), 'TOP'), ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
          ('LEFTPADDING', (0, 0), (0, -1), 0), ('LEFTPADDING', (1, 0), (1, -1), 6)]
    for r in range(len(rows)):
        st.append(('BACKGROUND', (0, r), (0, r), YELLOW))
        st.append(('LINEBELOW', (1, r), (1, r), 0.4, LINE))
    t.setStyle(TableStyle(st))
    story.append(t)
    story.append(Spacer(1, 8))


def image(path, width, text=None):
    w, h = PILImage.open(path).size
    img = Image(path, width=width, height=width * h / w)
    t = Table([[img]], colWidths=[width])
    t.setStyle(TableStyle([('BOX', (0, 0), (-1, -1), 0.6, LINE), ('LEFTPADDING', (0, 0), (-1, -1), 0),
                           ('RIGHTPADDING', (0, 0), (-1, -1), 0), ('TOPPADDING', (0, 0), (-1, -1), 0),
                           ('BOTTOMPADDING', (0, 0), (-1, -1), 0)]))
    parts = [t]
    if text:
        parts.append(Paragraph(text, caption))
    else:
        parts.append(Spacer(1, 10))
    story.append(KeepTogether(parts))


def table(rows, widths, header=True):
    data = [[Paragraph(c, cellb if (header and i == 0) else cell) for c in row] for i, row in enumerate(rows)]
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    st = [('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LINEBELOW', (0, 0), (-1, -1), 0.4, LINE),
          ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
          ('LEFTPADDING', (0, 0), (-1, -1), 5)]
    if header:
        st += [('BACKGROUND', (0, 0), (-1, 0), YELLOW), ('LINEBELOW', (0, 0), (-1, 0), 0.8, INK)]
    t.setStyle(TableStyle(st))
    story.append(t)
    story.append(Spacer(1, 10))


def k(text):
    """touche / bouton"""
    return f'<font name="Sans-Bold">{text}</font>'


def c(text):
    """code en ligne"""
    return f'<font name="Mono" size="9.2" backColor="#ECEBE3">&nbsp;{esc(text)}&nbsp;</font>'


# ------------------------------------------------------------------------------------------------- couverture
def cover(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(INK)
    canvas.rect(0, 0, W, H, stroke=0, fill=1)
    canvas.drawImage('cover.jpg', M, 22 * mm, width=W - 2 * M, height=(W - 2 * M) * 850 / 1320, mask='auto')
    canvas.setFillColor(WHITE)
    canvas.setFont('Title', 76)
    canvas.drawString(M, H - 62 * mm, 'TETRIS')
    tw = pdfmetrics.stringWidth('TETRIS', 'Title', 76)
    canvas.setStrokeColor(YELLOW)
    canvas.setLineWidth(5)
    canvas.circle(M + tw + 9 * mm, H - 40 * mm, 4.5 * mm, stroke=1, fill=0)
    canvas.setFont('Title', 30)
    canvas.setFillColor(YELLOW)
    canvas.drawString(M, H - 78 * mm, 'GUIDE D’INSTALLATION')
    canvas.setFont('Sans', 11.5)
    canvas.setFillColor(WHITE)
    canvas.drawString(M, H - 90 * mm, 'L’interface Tetris sur ton imprimante Klipper, pas à pas — version 2.19.0-tetris.1')
    canvas.setFont('Mono', 9)
    canvas.setFillColor(colors.HexColor('#9C9B8C'))
    canvas.drawString(M, H - 98 * mm, 'Raspberry Pi 192.168.1.53  ·  dépôt Tesla31180/mainsail-tetris  ·  13/12/2026')
    canvas.setFont('Sans', 8)
    canvas.drawString(M, 10 * mm, 'Capture : Tetris branché sur une imprimante simulée (les valeurs sont des exemples).')
    canvas.restoreState()


def page(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(YELLOW)
    canvas.rect(0, H - 4, W, 4, stroke=0, fill=1)
    canvas.setFont('Title', 11)
    canvas.setFillColor(INK)
    canvas.drawString(M, 10 * mm, 'TETRIS')
    canvas.setFont('Sans', 8)
    canvas.setFillColor(MUTED)
    canvas.drawString(M + 15 * mm, 10 * mm, 'Guide d’installation · 2.19.0-tetris.1')
    canvas.drawRightString(W - M, 10 * mm, str(doc.page))
    canvas.restoreState()


doc = BaseDocTemplate('../Installer Tetris.pdf', pagesize=A4, leftMargin=M, rightMargin=M, topMargin=16 * mm,
                      bottomMargin=18 * mm, title='Tetris — guide d’installation', author='Claude pour Clémence Le Bervet',
                      subject='Installation de l’interface Tetris (Mainsail) sur le Raspberry Pi')
frame = Frame(M, 18 * mm, W - 2 * M, H - 34 * mm, id='f', leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
doc.addPageTemplates([PageTemplate(id='cover', frames=[frame], onPage=cover),
                      PageTemplate(id='page', frames=[frame], onPage=page)])

story.append(NextPageTemplate('page'))
story.append(PageBreak())

# ------------------------------------------------------------------------------------------------- sommaire
H1('Avant de commencer')
P('Ce guide installe <b>Tetris</b> sur le Raspberry Pi de l’imprimante. Tetris prend la place de Mainsail '
  'à l’adresse habituelle (<b>http://192.168.1.53</b>) ; <b>Mainsail d’origine reste disponible</b> sur une '
  'autre adresse, et un retour arrière complet se fait en une commande. Rien n’est supprimé.')
table([
    ['Étape', 'Où', 'Durée'],
    ['1. Publier la version 2.19.0-tetris.1', 'Navigateur, site GitHub', '5 min'],
    ['2. Se connecter au Raspberry Pi', 'Terminal (Konsole ou PowerShell)', '2 min'],
    ['3. Lancer le script d’installation', 'Terminal', '2 min'],
    ['4. Ouvrir Tetris', 'Navigateur', '1 min'],
    ['5. Faire le tour de l’interface', 'Navigateur', '—'],
    ['6. Mettre à jour plus tard', 'Tetris / Mainsail', '—'],
    ['7. Revenir à Mainsail d’origine (si besoin)', 'Terminal', '1 min'],
], [95 * mm, 55 * mm, 24 * mm])
H2('Ce qu’il te faut')
steps([
    'Le <b>PC de la maison</b> (Arch, KDE) ou celui de l’atelier (Windows), sur le même réseau que l’imprimante.',
    'L’imprimante allumée, <b>sans impression en cours</b> (le script refuse de travailler pendant une impression).',
    'Le <b>nom d’utilisateur</b> et le <b>mot de passe</b> du Raspberry Pi (sur MainsailOS, l’utilisateur est souvent '
    + c('pi') + ' ; c’est celui choisi à l’installation du Pi).',
    'Ton <b>compte GitHub</b> Tesla31180, connecté dans le navigateur (pour l’étape 1 seulement).',
])
box('info', 'Les commandes à taper sont dans des cadres noirs. Le signe ' + c('$') + ' au début de la ligne '
    'n’est pas à taper : il indique simplement « ici, une commande ». Copie-colle les commandes plutôt que de les '
    'retaper : une seule lettre fausse suffit à les faire échouer.')

# ------------------------------------------------------------------------------------------------- 1. publier
H1('Publier la version sur GitHub', '1')
P('Le Raspberry Pi télécharge Tetris depuis la page « Releases » du dépôt. Cette page est encore vide : il faut '
  'demander une première fois à GitHub d’assembler l’interface. À faire <b>une seule fois</b> pour cette version.')
steps([
    'Ouvre <b>https://github.com/Tesla31180/mainsail-tetris/actions</b> dans le navigateur.',
    'Si un bandeau jaune parle de workflows désactivés sur une copie (« fork »), clique sur le bouton vert '
    + k('I understand my workflows, go ahead and enable them') + '.',
    'Dans la colonne de gauche, clique sur ' + k('Tetris — publier une version') + '.',
    'À droite, clique sur le bouton ' + k('Run workflow') + '. Un petit menu s’ouvre.',
    'Laisse ' + k('Branch: develop') + '. Dans la case ' + k('Numéro de version') + ', tape exactement : '
    + c('2.19.0-tetris.1') + ' (sans « v » devant).',
    'Clique sur le bouton vert ' + k('Run workflow') + ' du menu.',
    'Attends quelques secondes puis recharge la page (' + k('F5') + ') : une ligne « Tetris v2.19.0-tetris.1 » apparaît '
    'avec un rond jaune qui tourne. Au bout de 3 à 5 minutes, il devient une <b>coche verte</b>.',
    'Vérifie sur <b>https://github.com/Tesla31180/mainsail-tetris/releases</b> : la version « Tetris v2.19.0-tetris.1 » '
    'contient les fichiers ' + c('mainsail-tetris.zip') + ', ' + c('mainsail.zip') + ' et ' + c('install_tetris.sh') + '.',
])
box('attention', 'Si une <b>croix rouge</b> apparaît à la place de la coche : clique sur la ligne, puis sur l’étape en rouge, '
    'et envoie-moi le texte affiché. Ne passe pas à la suite : le Pi n’aurait rien à télécharger.')

# ------------------------------------------------------------------------------------------------- 2. ssh
H1('Se connecter au Raspberry Pi', '2')
P('On parle au Raspberry Pi par une fenêtre de commandes (un « terminal »), grâce à SSH.')
H2('Ouvrir le terminal')
table([
    ['Sur le PC', 'Ouvrir le terminal', 'Coller une commande'],
    ['Maison (Arch, KDE)', 'Menu des applications › <b>Konsole</b>', k('Ctrl + Maj + V') + ' (pas Ctrl + V)'],
    ['Atelier (Windows)', 'Touche Windows, taper <b>PowerShell</b>, Entrée', k('Clic droit') + ' dans la fenêtre'],
], [40 * mm, 72 * mm, 62 * mm])
H2('Se connecter')
P('Tape la commande suivante, en remplaçant ' + c('pi') + ' par ton nom d’utilisateur s’il est différent, puis ' + k('Entrée') + ' :')
code(['$ ssh pi@192.168.1.53'])
steps([
    '<b>Première connexion seulement</b> : la question ' + c('Are you sure you want to continue connecting (yes/no/[fingerprint])?')
    + ' apparaît. Tape ' + c('yes') + ' puis ' + k('Entrée') + '.',
    'Tape le <b>mot de passe</b> du Pi puis ' + k('Entrée') + '. <b>Rien ne s’affiche pendant la frappe</b> (ni points, ni étoiles) : c’est normal.',
    'Tu es connectée quand la ligne se termine par quelque chose comme ' + c('pi@mainsailos:~ $') + '.',
])
box('astuce', 'Pour quitter le Pi à la fin, tape ' + c('exit') + '. Fermer la fenêtre fonctionne aussi.')

# ------------------------------------------------------------------------------------------------- 3. script
H1('Lancer l’installation', '3')
P('Toujours dans le terminal connecté au Pi, colle ces deux commandes, <b>l’une après l’autre</b> (' + k('Entrée') + ' après chacune) :')
code(['$ curl -fsSL -o install_tetris.sh https://github.com/Tesla31180/mainsail-tetris/releases/latest/download/install_tetris.sh',
      '$ bash install_tetris.sh'],
     label='La première télécharge le script, la seconde le lance (la première ligne est longue : copie-la en entier).')
P('Si le script demande ' + c('[sudo] password for pi:') + ', tape le <b>même mot de passe</b> que pour la connexion '
  '(toujours invisible) puis ' + k('Entrée') + '. Ne lance <b>pas</b> le script avec « sudo » devant : il le refuse.')
H2('Ce que le script fait, étape par étape')
table([
    ['Étape affichée', 'Ce qui se passe'],
    ['1/6 Vérification', 'Il demande à Moonraker si une impression tourne. Si oui, il s’arrête sans rien toucher.'],
    ['2/6 Recherche', 'Il trouve la configuration du serveur web (nginx) qui affiche Mainsail, et le fichier moonraker.conf.'],
    ['3/6 Sauvegarde', 'Il copie ces fichiers dans un dossier ' + c('~/tetris_sauvegarde_<date>') + '.'],
    ['4/6 Téléchargement', 'Il récupère la dernière version de Tetris sur GitHub et la range dans ' + c('~/mainsail-tetris') + '.'],
    ['5/6 nginx', 'Tetris passe sur l’adresse habituelle (port 80). Mainsail d’origine est servi à côté, sur le port 8080 '
     '— ou 8081 si la webcam utilise déjà 8080. Si nginx refuse la nouvelle configuration, tout est remis comme avant.'],
    ['6/6 Moonraker', 'Il ajoute la section des mises à jour de Tetris à moonraker.conf et redémarre Moonraker '
     '(quelques secondes, Klipper n’est pas arrêté).'],
], [38 * mm, 136 * mm])
H2('Ce que tu dois voir à la fin')
code(['▶ 5/6 Configuration de nginx (Tetris sur le port 80, Mainsail d’origine à côté)',
      '  ! Le port 8080 est déjà pris (souvent par la webcam) : Mainsail d’origine sera sur le port 8081.',
      '  Tetris      : port 80 (adresse habituelle)',
      '  Mainsail    : port 8081',
      '',
      '▶ 6/6 Mises à jour de Tetris dans Moonraker',
      '  Section [update_manager mainsail-tetris] ajoutée à moonraker.conf.',
      '  Moonraker redémarre (quelques secondes).',
      '',
      '=== Terminé ===',
      '  Tetris            : http://192.168.1.53/',
      '  Mainsail d’origine : http://192.168.1.53:8081/'],
     label='Exemple de fin d’installation (la ligne « ! » n’apparaît que si le port 8080 est déjà utilisé).')
box('attention', '<b>Note le port</b> affiché sur la ligne « Mainsail d’origine » (8080 ou 8081) : c’est là que tu retrouveras '
    'Mainsail tel que tu le connais. Si le script s’arrête sur une ligne rouge commençant par ✖, rien n’a été cassé : '
    'copie-moi le message.')

# ------------------------------------------------------------------------------------------------- 4. ouvrir
H1('Ouvrir Tetris', '4')
steps([
    'Dans le navigateur, va sur <b>http://192.168.1.53</b> comme d’habitude.',
    'Le navigateur garde l’ancien Mainsail en mémoire : recharge <b>en forçant</b> avec ' + k('Ctrl + Maj + R')
    + ' (ou ' + k('Ctrl + F5') + '). Si Mainsail revient encore, recharge une deuxième fois.',
    'Pour Mainsail d’origine : <b>http://192.168.1.53:8080</b> (ou <b>:8081</b>, selon le port noté à l’étape 3). '
    'Pense à l’ajouter aux favoris.',
])
image('home.jpg', W - 2 * M, 'L’accueil de Tetris pendant une impression (imprimante simulée) : progression dans la sphère, '
      'buse et plateau à gauche, outils T0 / T1 à droite, dock en bas.')
box('info', 'Tetris et Mainsail d’origine partagent les mêmes réglages (préréglages de chauffe, macros, historique…) : '
    'ce que tu modifies dans l’un se retrouve dans l’autre.')

# ------------------------------------------------------------------------------------------------- 5. visite
H1('Faire le tour de Tetris', '5')
P('Chaque icône du dock, en bas, ouvre un panneau ; ses sous-menus sont à gauche du panneau. ' + k('Échap')
  + ' ou la croix referme le panneau.')
table([
    ['Rubrique', 'Sous-menus'],
    ['Impression', 'Contrôles (pause, annuler, vitesse, débit, ventilateur) · Décalage Z · Pause à la couche'],
    ['Chauffe', 'Températures (buse, plateau, cartes) · Préchauffe (préréglages de Mainsail, tout couper)'],
    ['Outils & filament', 'Bobines & outils · Changer d’outil (T0 / T1) · Décharger · Buffer'],
    ['Plateau', 'Maillage (profils, nouveau maillage, vue 3D) · Calibration'],
    ['Entretien', 'Nettoyage des axes · Réglages (_NETTOYAGE_CONFIG)'],
    ['Fichiers', 'G-codes (lancer une impression) · Configuration (éditeur) · Historique'],
    ['Machine', 'Cartes · Mises à jour (FLASH_SKR, FLASH_XIAO, logiciels) · Système (redémarrages, Mainsail classique)'],
    ['Courbes', 'Buse & plateau · Cartes (10 min, 30 min, 1 h, depuis le début — environ 20 min gardées)'],
    ['Console', 'Journal, commandes rapides, historique des commandes (flèches ↑ ↓)'],
], [38 * mm, 136 * mm])
image('impression.jpg', W - 2 * M, 'Le panneau Impression ouvert : la sphère se réduit, les curseurs envoient une seule commande au relâchement.')
H2('Les règles à connaître')
steps([
    '<b>Pendant une impression</b>, les boutons risqués sont grisés : origine (G28), maillage, palpage, nettoyages, '
    'déchargement, changement d’outil, flash, redémarrages, SAVE_CONFIG. La console de Tetris les refuse aussi.',
    'Les actions lourdes (redémarrer, flasher, annuler l’impression, éteindre le Pi) demandent un <b>deuxième clic</b> : '
    'le bouton devient orange « Confirmer ? » pendant 4 secondes.',
    'Un bouton dont la commande n’existe pas dans ta configuration Klipper est <b>masqué</b> (la liste est indiquée sous les boutons).',
    'Tout ce qui n’est pas encore habillé (webcam, timelapse, visionneuse G-code…) est dans '
    + k('Machine › Système › Mainsail classique') + '. Dans ces pages, le lien <b>TETRIS</b> en haut du menu ramène à l’accueil.',
])
image('Outils_et_filament.jpg', 150 * mm, 'Outils & filament : l’outil actif est lu sur l’angle du servo (175° = T0, 5° = T1).')
box('info', 'Ton buffer ne publie encore aucune donnée (résultat de ta requête du 13/12 : objets vides). Tetris lit donc '
    'l’outil actif sur le servo. Dès que le module du buffer publiera ses champs (mode, filament, poids…), ils '
    's’afficheront tout seuls dans ' + k('Outils & filament › Buffer') + ', sans rien réinstaller.')

# ------------------------------------------------------------------------------------------------- 6. mises à jour
H1('Mettre Tetris à jour', '6')
P('Quand je publie une nouvelle version (étapes 2 et 3 du projet), elle apparaît dans le gestionnaire de mises à jour, '
  'sous le nom <b>mainsail-tetris</b>, à côté de Klipper, Moonraker et Mainsail.')
steps([
    'Dans Tetris : ' + k('Machine › Mises à jour') + '. La carte <b>mainsail-tetris</b> indique « à jour » ou la nouvelle version.',
    'Clique sur le bouton du bas (' + k('Installer les … mise(s) à jour') + ') : il ouvre la page Machine de Mainsail.',
    'Dans le cadre « Gestionnaire de mise à jour », clique sur ' + k('MISE À JOUR') + ' sur la ligne <b>mainsail-tetris</b>.',
    'Une fois terminé, ferme la fenêtre de mise à jour : la page se recharge toute seule.',
])
image('Machine.jpg', W - 2 * M, 'Machine › Mises à jour dans Tetris (exemple : une mise à jour de Klipper disponible).')
image('maj.jpg', 110 * mm, 'Le gestionnaire de mises à jour de Mainsail : la ligne mainsail-tetris est ajoutée par l’installation.')
box('info', '<b>mainsail</b> met à jour Mainsail d’origine (port 8080/8081) ; <b>mainsail-tetris</b> met à jour Tetris. '
    'Les deux sont indépendants.')

# ------------------------------------------------------------------------------------------------- 7. retour
H1('Revenir à Mainsail d’origine', '7')
P('Si Tetris ne te convient pas, ou en cas de souci, connecte-toi au Pi (étape 2) et tape :')
code(['$ bash install_tetris.sh --retour'])
steps([
    'Mainsail d’origine revient sur l’adresse habituelle (http://192.168.1.53), l’adresse « :8080 » disparaît.',
    'La section des mises à jour de Tetris est retirée de moonraker.conf (une copie est gardée à côté).',
    'Recharge la page avec ' + k('Ctrl + Maj + R') + '.',
    'Pour remettre Tetris plus tard : ' + c('bash install_tetris.sh') + '.',
])

# ------------------------------------------------------------------------------------------------- 8. dépannage
H1('En cas de problème', '8')
table([
    ['Ce que tu vois', 'Ce qu’il faut faire'],
    ['Toujours l’ancien Mainsail à l’adresse habituelle', 'Recharger avec ' + k('Ctrl + Maj + R') + ', deux fois si besoin. '
     'Sinon : vider le cache du site (icône cadenas à gauche de l’adresse › effacer les données).'],
    [c('Permission denied') + ' à la connexion SSH', 'Mauvais nom d’utilisateur ou mot de passe. Réessayer en remplaçant '
     + c('pi') + ' par le bon nom.'],
    [c('Connection timed out') + ' ou ' + c('No route to host'), 'Le Pi est éteint ou l’adresse a changé : vérifier que '
     'http://192.168.1.53 répond dans le navigateur.'],
    ['✖ Une impression est en cours', 'Attendre la fin de l’impression et relancer ' + c('bash install_tetris.sh') + '.'],
    ['✖ Téléchargement impossible', 'L’étape 1 n’est pas terminée (pas de version publiée) ou le Pi n’a pas internet. '
     'Vérifier la page Releases, puis relancer.'],
    ['✖ nginx refuse la nouvelle configuration', 'Tout a été remis comme avant. M’envoyer le texte affiché au-dessus.'],
    ['Tetris s’affiche mais tout est vide ou « hors ligne »', 'Moonraker redémarre : attendre 30 secondes et recharger.'],
    ['La webcam ne s’affiche plus dans Mainsail d’origine', 'Elle reste disponible à l’adresse habituelle. Me prévenir : '
     'le port choisi pour Mainsail d’origine est peut-être en conflit.'],
], [62 * mm, 112 * mm])
H2('Ce que l’installation a modifié (pour information)')
table([
    ['Fichier ou dossier', 'Modification'],
    [c('/etc/nginx/sites-available/mainsail'), 'La ligne ' + c('root') + ' pointe vers ' + c('~/mainsail-tetris') + ' au lieu de ' + c('~/mainsail') + '.'],
    [c('/etc/nginx/sites-available/mainsail-classique'), 'Nouveau : copie du site d’origine, sur le port 8080 (ou 8081).'],
    [c('~/printer_data/config/moonraker.conf'), 'Section ' + c('[update_manager mainsail-tetris]') + ' ajoutée à la fin.'],
    [c('~/mainsail-tetris'), 'Nouveau : les fichiers de Tetris.'],
    [c('~/tetris_sauvegarde_<date>'), 'Copies des fichiers d’avant l’installation.'],
    [c('~/.tetris_installation'), 'Mémo du port choisi, utilisé par ' + c('--retour') + ' et les réinstallations.'],
], [84 * mm, 90 * mm])
P('Le dossier ' + c('~/mainsail') + ' (Mainsail d’origine) n’est pas modifié.', small)

doc.build(story)
print('ok')
