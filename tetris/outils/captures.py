"""Captures de Tetris contre le faux Moonraker (Playwright).
usage : python3 tetris/outils/captures.py <port> <préfixe> ["Rubrique/Sous-menu" ...]"""
import sys
import time
from playwright.sync_api import sync_playwright

port, prefix = sys.argv[1], sys.argv[2]
targets = sys.argv[3:]
W, H = int(1920), int(970)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': W, 'height': H}, service_workers='block')
    page = ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    page.goto(f'http://localhost:{port}/', wait_until='networkidle')
    page.wait_for_selector('.tetris-orbit', timeout=20000)
    time.sleep(2.5)
    page.screenshot(path=f'{prefix}-home.png')
    for target in targets:
        rub, _, sub = target.partition('/')
        dock_button = f'nav[aria-label="Navigation principale"] button[aria-label="{rub}"]'
        if not page.locator(dock_button).count():
            # rubrique détachée dans le fond : la remettre dans le dock pour la capture
            page.hover(f'section[aria-label="{rub} (détachée)"]')
            time.sleep(0.4)
            page.click(f'section[aria-label="{rub} (détachée)"] button[aria-label="Remettre dans le dock"]')
            time.sleep(0.6)
        page.click(dock_button)
        time.sleep(0.6)
        if sub:
            page.click(f'.tetris-sheet__nav button:has-text("{sub}")')
            time.sleep(0.8)
        name = (rub + '-' + sub).replace(' ', '_').replace('&', 'et').replace("'", '')
        page.screenshot(path=f'{prefix}-{name}.png')
        page.click('button[aria-label="Fermer le panneau"]')
        time.sleep(0.5)
    print('\n'.join(errors[:40]))
    browser.close()
