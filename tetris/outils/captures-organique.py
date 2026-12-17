"""Captures de l'accueil organique (survol, pétales, sous-menu, détacher, redimensionner, palette).
usage : python3 tetris/outils/captures-organique.py <port> <préfixe>"""
import sys
import time
from playwright.sync_api import sync_playwright

port, prefix = sys.argv[1], sys.argv[2]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': 1920, 'height': 970}, service_workers='block')
    page = ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    page.goto(f'http://localhost:{port}/', wait_until='networkidle')
    page.wait_for_selector('.tetris-orbit', timeout=20000)
    time.sleep(2.5)
    shot = lambda name: page.screenshot(path=f'{prefix}-{name}.png')
    shot('1-accueil')

    sats = page.locator('.tetris-orbit__sat')
    print('cartes', sats.count())
    sats.nth(1).hover()          # plateau
    time.sleep(1.2)
    shot('2-survol-plateau')
    petals = page.locator('.tetris-petal[aria-hidden="false"]')
    print('pétales visibles', petals.count(), [petals.nth(i).inner_text() for i in range(petals.count())])
    petals.first.click()
    time.sleep(1.4)
    shot('3-popup-maillage')
    page.click('.tetris-pop button[aria-label="Détacher dans le fond"]')
    time.sleep(1.2)
    page.mouse.move(5, 500)
    time.sleep(1)
    shot('4-detache')

    page.locator('.tetris-orbit__center').hover()
    time.sleep(1.2)
    shot('5-survol-sphere')
    page.mouse.move(5, 500)
    time.sleep(1)

    # redimensionner la dernière fenêtre détachée
    grip = page.locator('section[aria-label$="(détachée)"] [aria-label="Redimensionner (glisser le coin)"]').last
    box = grip.bounding_box()
    print('coin', box)
    if box:
        page.mouse.move(box['x'] + 5, box['y'] + 5)
        page.mouse.down()
        page.mouse.move(box['x'] + 120, box['y'] + 90, steps=8)
        time.sleep(0.3)
        shot('6-redimensionne')
        page.mouse.up()
        time.sleep(0.6)

    page.keyboard.press('/')
    time.sleep(0.5)
    page.keyboard.type('maill')
    time.sleep(0.6)
    shot('7-palette')
    page.keyboard.press('Escape')
    time.sleep(0.4)

    # nom de la machine
    page.click('.tetris-header__title')
    page.keyboard.press('Control+a')
    page.keyboard.type('Nini')
    page.keyboard.press('Enter')
    time.sleep(0.8)
    shot('8-nom')
    print('\n'.join(errors[:40]))
    browser.close()
