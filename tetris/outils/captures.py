"""Ouvre toutes les pages de Tetris contre la fausse imprimante, en captures et avec les erreurs du navigateur.

    npm run build
    node tetris/outils/faux-moonraker.mjs dist 8091 printing &
    python3 tetris/outils/captures.py 8091 1440x900 /tmp/captures

Signale aussi les textes de moins de 14 px, les boutons trop petits au doigt et les pages qui débordent.
"""

import pathlib
import re
import sys
import time

from playwright.sync_api import sync_playwright

port, taille, sortie = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3])
largeur, hauteur = map(int, taille.split("x"))
sortie.mkdir(parents=True, exist_ok=True)

RACINE = pathlib.Path(__file__).resolve().parents[2]
source = (RACINE / "src/components/tetris/rubriques.ts").read_text()
source = source[source.index("export const RUBRIQUES") : source.index("export const SEARCH_SUB")]
pages = ["recherche"]
rubrique = page = None
for espaces, partie, nom in re.findall(r"^( *)(parts: \[)?(?:\{ )?id: '([\w-]+)'", source, re.M):
    if len(espaces) == 8:
        rubrique = nom
    elif len(espaces) == 16 and not partie:
        page = f"{rubrique}/{nom}"
    else:
        pages.append(f"{page}:{nom}")

CONTROLE = """(doigt) => {
    const out = new Set(), scene = document.querySelector('.tetris__stage')
    const k = new DOMMatrix(getComputedStyle(scene).transform).a
    for (const e of scene.querySelectorAll('.t-panel *, .t-nav *, .t-readout *')) {
        if (!e.offsetParent) continue
        const texte = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
        const px = parseFloat(getComputedStyle(e).fontSize) * k
        const nom = e.className + ' ' + e.textContent.trim().slice(0, 20)
        if (texte && px < 13.9) out.add(`texte ${px.toFixed(1)} px : ${nom}`)
        const h = e.getBoundingClientRect().height
        if (e.tagName === 'BUTTON' && h < (doigt ? 36 : 26)) out.add(`bouton ${h.toFixed(0)} px : ${nom}`)
    }
    const corps = scene.querySelector('.t-panel__body')
    if (corps && corps.scrollWidth > corps.clientWidth + 2) out.add('déborde en largeur')
    return [...out].slice(0, 8)
}"""

with sync_playwright() as p:
    navigateur = p.chromium.launch(args=["--no-sandbox"], channel="chrome")
    onglet = navigateur.new_context(
        viewport={"width": largeur, "height": hauteur}, service_workers="block"
    ).new_page()
    onglet.on("pageerror", lambda e: print("ERREUR", e))
    onglet.goto(f"http://127.0.0.1:{port}/")
    onglet.wait_for_selector(".t-nav")
    time.sleep(2.5)
    onglet.screenshot(path=sortie / "accueil.png")
    for cle in pages:
        nom, _, partie = cle.partition(":")
        onglet.evaluate(
            "([a, b]) => void document.querySelector('#app').__vue__.$root.$emit('tetris-open', a, b)", [nom, partie]
        )
        time.sleep(1.8)
        onglet.screenshot(path=sortie / (re.sub(r"[/:]", "_", cle) + ".png"))
        for souci in onglet.evaluate(CONTROLE, largeur < 900):
            print(cle, ":", souci)
    print(len(pages), "pages")
    navigateur.close()
