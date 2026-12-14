#!/usr/bin/env bash
# =====================================================================================================
#  install_tetris.sh — installe l'interface Tetris (basée sur Mainsail) sur le Raspberry Pi
#
#  bash install_tetris.sh           installe Tetris (ou le remet à jour / le répare)
#  bash install_tetris.sh --retour  revient à Mainsail d'origine, comme avant l'installation
#
#  Ce que fait l'installation :
#   1. vérifie qu'aucune impression n'est en cours ;
#   2. sauvegarde la config nginx et moonraker.conf dans ~/tetris_sauvegarde_<date> ;
#   3. télécharge la dernière version de Tetris (GitHub) dans ~/mainsail-tetris ;
#   4. Tetris prend la place de Mainsail à l'adresse habituelle (port 80) ;
#   5. Mainsail d'origine reste disponible sur un autre port (8080, ou le premier libre ensuite) ;
#   6. ajoute [update_manager mainsail-tetris] à moonraker.conf : les mises à jour de Tetris
#      apparaissent ensuite dans Mainsail / Tetris, comme celles de Mainsail.
#  Rien n'est supprimé : ~/mainsail (Mainsail d'origine) n'est pas touché.
# =====================================================================================================
set -euo pipefail

REPO="Tesla31180/mainsail-tetris"
ZIP_URL="${TETRIS_ZIP_URL:-https://github.com/${REPO}/releases/latest/download/mainsail-tetris.zip}"
TETRIS_DIR="${HOME}/mainsail-tetris"
MAINSAIL_DIR="${HOME}/mainsail"
NGINX_DIR="${TETRIS_NGINX_DIR:-/etc/nginx}"
MOONRAKER_URL="${TETRIS_MOONRAKER_URL:-http://127.0.0.1:7125}"
CLASSIC_NAME="mainsail-classique"
CLASSIC_PORTS=(8080 8081 8082 8888)
STATE_FILE="${HOME}/.tetris_installation"
SECTION="update_manager mainsail-tetris"

VERT='\033[1;32m'
JAUNE='\033[1;33m'
ROUGE='\033[1;31m'
NORMAL='\033[0m'

etape() { echo -e "\n${VERT}▶ $*${NORMAL}"; }
info() { echo "  $*"; }
attention() { echo -e "  ${JAUNE}! $*${NORMAL}"; }
stop() {
    echo -e "\n${ROUGE}✖ $*${NORMAL}"
    echo "  Rien n'a été cassé : tu peux recopier ce message à Claude."
    exit 1
}

# -----------------------------------------------------------------------------------------------------
#  Vérifications communes
# -----------------------------------------------------------------------------------------------------

verifier_utilisateur() {
    if [ "$(id -u)" -eq 0 ]; then
        stop "Lance le script avec ton utilisateur habituel (sans « sudo » devant) : il demandera le mot de passe quand il en aura besoin."
    fi
}

verifier_outils() {
    local manquants=()
    for outil in curl unzip python3; do
        command -v "$outil" >/dev/null 2>&1 || manquants+=("$outil")
    done
    if [ "${#manquants[@]}" -gt 0 ]; then
        etape "Installation des outils manquants : ${manquants[*]}"
        sudo apt-get update -qq
        sudo apt-get install -y -qq "${manquants[@]}"
    fi
}

verifier_pas_d_impression() {
    local etat
    etat="$(curl -fsS --max-time 5 "${MOONRAKER_URL}/printer/objects/query?print_stats=state" 2>/dev/null |
        python3 -c 'import json,sys; print(json.load(sys.stdin)["result"]["status"]["print_stats"]["state"])' 2>/dev/null ||
        echo "inconnu")"
    case "$etat" in
        printing | paused)
            stop "Une impression est en cours (état : ${etat}). Relance le script quand elle est terminée."
            ;;
        inconnu)
            attention "Impossible de lire l'état de l'imprimante (Klipper arrêté ?). On continue : vérifie qu'aucune impression ne tourne."
            ;;
        *)
            info "Imprimante au repos (état : ${etat})."
            ;;
    esac
}

trouver_moonraker_conf() {
    local candidat
    for candidat in "${HOME}/printer_data/config/moonraker.conf" "${HOME}/klipper_config/moonraker.conf"; do
        if [ -f "$candidat" ]; then
            echo "$candidat"
            return
        fi
    done
    echo ""
}

# Fichier de site nginx (dans sites-available) qui sert ~/mainsail ou ~/mainsail-tetris sur le port 80
trouver_site_nginx() {
    local lien cible
    for lien in "${NGINX_DIR}"/sites-enabled/*; do
        [ -e "$lien" ] || continue
        cible="$(readlink -f "$lien")"
        [ "$(basename "$cible")" = "$CLASSIC_NAME" ] && continue
        if grep -Eq "^[[:space:]]*root[[:space:]]+(${MAINSAIL_DIR}|${TETRIS_DIR})/?[[:space:]]*;" "$cible"; then
            echo "$cible"
            return
        fi
    done
    echo ""
}

port_libre() {
    ! ss -ltnH "( sport = :$1 )" 2>/dev/null | grep -q .
}

redemarrer_moonraker() {
    if curl -fsS --max-time 10 -X POST "${MOONRAKER_URL}/server/restart" >/dev/null 2>&1; then
        info "Moonraker redémarre (quelques secondes)."
    else
        sudo systemctl restart moonraker
        info "Service moonraker redémarré."
    fi
}

recharger_nginx() {
    # shellcheck disable=SC2024 # le journal du test est écrit par l'utilisateur, exprès
    if ! sudo nginx -t >/tmp/tetris_nginx_test.log 2>&1; then
        cat /tmp/tetris_nginx_test.log
        return 1
    fi
    sudo systemctl reload nginx
}

# -----------------------------------------------------------------------------------------------------
#  Installation
# -----------------------------------------------------------------------------------------------------

installer() {
    echo -e "${VERT}=== Installation de Tetris ===${NORMAL}"
    verifier_utilisateur
    verifier_outils

    etape "1/6 Vérification de l'imprimante"
    verifier_pas_d_impression

    etape "2/6 Recherche de Mainsail et de sa configuration"
    local site moonraker_conf
    site="$(trouver_site_nginx)"
    [ -n "$site" ] || stop "Je ne trouve pas la configuration nginx qui sert ${MAINSAIL_DIR} (dossier ${NGINX_DIR}/sites-enabled)."
    info "Site nginx : ${site}"
    moonraker_conf="$(trouver_moonraker_conf)"
    [ -n "$moonraker_conf" ] || stop "Je ne trouve pas moonraker.conf (ni dans ~/printer_data/config, ni dans ~/klipper_config)."
    info "moonraker.conf : ${moonraker_conf}"
    [ -d "$MAINSAIL_DIR" ] || stop "Le dossier de Mainsail d'origine ${MAINSAIL_DIR} n'existe pas."

    etape "3/6 Sauvegarde"
    local sauvegarde
    sauvegarde="${HOME}/tetris_sauvegarde_$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$sauvegarde"
    cp -a "$site" "${sauvegarde}/site_nginx_$(basename "$site")"
    cp -a "$moonraker_conf" "${sauvegarde}/moonraker.conf"
    if [ -f "${NGINX_DIR}/sites-available/${CLASSIC_NAME}" ]; then
        cp -a "${NGINX_DIR}/sites-available/${CLASSIC_NAME}" "${sauvegarde}/site_nginx_${CLASSIC_NAME}"
    fi
    info "Sauvegarde : ${sauvegarde}"

    etape "4/6 Téléchargement de Tetris"
    local temp
    temp="$(mktemp -d)"
    curl -fL --progress-bar -o "${temp}/tetris.zip" "$ZIP_URL" || stop "Téléchargement impossible (${ZIP_URL}). Le Pi a-t-il accès à internet ?"
    mkdir -p "${temp}/tetris"
    unzip -q "${temp}/tetris.zip" -d "${temp}/tetris" || stop "L'archive téléchargée est abîmée."
    [ -f "${temp}/tetris/index.html" ] && [ -f "${temp}/tetris/release_info.json" ] ||
        stop "L'archive ne contient pas Tetris (index.html ou release_info.json manquant)."
    local version
    version="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' "${temp}/tetris/release_info.json")"
    # Moonraker doit télécharger mainsail-tetris.zip et pas la 1re pièce jointe de la Release (versions ≤ tetris.2)
    python3 - "${temp}/tetris/release_info.json" <<'PY' || stop "release_info.json illisible."
import json, sys
path = sys.argv[1]
info = json.load(open(path))
if info.get("asset_name") != "mainsail-tetris.zip":
    info["asset_name"] = "mainsail-tetris.zip"
    json.dump(info, open(path, "w"))
PY
    if [ -d "$TETRIS_DIR" ]; then
        mv "$TETRIS_DIR" "${sauvegarde}/mainsail-tetris_precedent"
    fi
    mv "${temp}/tetris" "$TETRIS_DIR"
    rm -rf "$temp"
    info "Tetris ${version} installé dans ${TETRIS_DIR}"

    etape "5/6 Configuration de nginx (Tetris sur le port 80, Mainsail d'origine à côté)"
    local port=""
    if [ -f "$STATE_FILE" ]; then
        # shellcheck disable=SC1090
        port="$(. "$STATE_FILE" && echo "${PORT_CLASSIQUE:-}")"
    fi
    if [ -z "$port" ] || [ ! -f "${NGINX_DIR}/sites-available/${CLASSIC_NAME}" ]; then
        port=""
        for candidat in "${CLASSIC_PORTS[@]}"; do
            if port_libre "$candidat"; then
                port="$candidat"
                break
            fi
        done
        [ -n "$port" ] || stop "Aucun port libre parmi ${CLASSIC_PORTS[*]} pour Mainsail d'origine."
        [ "$port" = "8080" ] || attention "Le port 8080 est déjà pris (souvent par la webcam) : Mainsail d'origine sera sur le port ${port}."

        # copie du site d'origine, servie sur l'autre port, toujours vers ~/mainsail
        sed -E \
            -e "s#^([[:space:]]*listen[[:space:]]+)(\[::\]:)?80([[:space:]]+default_server)?[[:space:]]*;#\1\2${port};#" \
            -e "s#^([[:space:]]*root[[:space:]]+)${TETRIS_DIR}/?[[:space:]]*;#\1${MAINSAIL_DIR};#" \
            "$site" | sudo tee "${NGINX_DIR}/sites-available/${CLASSIC_NAME}" >/dev/null
        sudo ln -sf "${NGINX_DIR}/sites-available/${CLASSIC_NAME}" "${NGINX_DIR}/sites-enabled/${CLASSIC_NAME}"
    fi
    grep -Eq "listen[[:space:]]+${port}[[:space:]]*;" "${NGINX_DIR}/sites-available/${CLASSIC_NAME}" ||
        stop "La copie du site pour Mainsail d'origine n'écoute pas sur le port ${port} (fichier ${NGINX_DIR}/sites-available/${CLASSIC_NAME})."

    # le site principal sert désormais Tetris
    sudo sed -i -E "s#^([[:space:]]*root[[:space:]]+)${MAINSAIL_DIR}/?[[:space:]]*;#\1${TETRIS_DIR};#" "$site"

    if ! recharger_nginx; then
        sudo cp -a "${sauvegarde}/site_nginx_$(basename "$site")" "$site"
        sudo rm -f "${NGINX_DIR}/sites-enabled/${CLASSIC_NAME}" "${NGINX_DIR}/sites-available/${CLASSIC_NAME}"
        recharger_nginx || true
        stop "nginx refuse la nouvelle configuration : tout a été remis comme avant."
    fi
    info "Tetris      : port 80 (adresse habituelle)"
    info "Mainsail    : port ${port}"

    etape "6/6 Mises à jour de Tetris dans Moonraker"
    if grep -Eq "^\[${SECTION}\]" "$moonraker_conf"; then
        info "La section [${SECTION}] existe déjà."
    else
        cat >>"$moonraker_conf" <<EOF

# --- Tetris (interface basée sur Mainsail) : ajouté par install_tetris.sh ---
[${SECTION}]
type: web
channel: stable
repo: ${REPO}
path: ~/mainsail-tetris
EOF
        info "Section [${SECTION}] ajoutée à moonraker.conf."
    fi
    redemarrer_moonraker

    cat >"$STATE_FILE" <<EOF
SITE="${site}"
PORT_CLASSIQUE="${port}"
MOONRAKER_CONF="${moonraker_conf}"
SAUVEGARDE="${sauvegarde}"
EOF

    local ip
    ip="$(hostname -I 2>/dev/null | awk '{print $1}')"
    echo -e "\n${VERT}=== Terminé ===${NORMAL}"
    echo "  Tetris            : http://${ip:-<adresse du Pi>}/"
    echo "  Mainsail d'origine : http://${ip:-<adresse du Pi>}:${port}/"
    echo "  Dans le navigateur, recharge la page avec Ctrl+Maj+R (ou Ctrl+F5) pour quitter l'ancien Mainsail."
    echo "  Retour à Mainsail d'origine : bash install_tetris.sh --retour"
}

# -----------------------------------------------------------------------------------------------------
#  Retour à Mainsail d'origine
# -----------------------------------------------------------------------------------------------------

retirer_section_moonraker() {
    python3 - "$1" "$SECTION" <<'PY'
import re, sys
path, section = sys.argv[1], sys.argv[2]
lines = open(path, encoding='utf-8').read().split('\n')
out, skip = [], False
for line in lines:
    if re.match(r'^\[' + re.escape(section) + r'\]\s*$', line):
        skip = True
        if out and out[-1].startswith('# --- Tetris'):
            out.pop()
        continue
    if skip and re.match(r'^\[', line):
        skip = False
    if not skip:
        out.append(line)
open(path, 'w', encoding='utf-8').write('\n'.join(out).rstrip('\n') + '\n')
PY
}

retour() {
    echo -e "${VERT}=== Retour à Mainsail d'origine ===${NORMAL}"
    verifier_utilisateur
    verifier_outils

    etape "1/4 Vérification de l'imprimante"
    verifier_pas_d_impression

    etape "2/4 nginx : Mainsail d'origine revient sur le port 80"
    local site moonraker_conf
    site="$(trouver_site_nginx)"
    [ -n "$site" ] || stop "Je ne trouve pas la configuration nginx de Tetris / Mainsail."
    sudo cp -a "$site" "/tmp/tetris_retour_$(basename "$site")"
    sudo sed -i -E "s#^([[:space:]]*root[[:space:]]+)${TETRIS_DIR}/?[[:space:]]*;#\1${MAINSAIL_DIR};#" "$site"
    sudo rm -f "${NGINX_DIR}/sites-enabled/${CLASSIC_NAME}" "${NGINX_DIR}/sites-available/${CLASSIC_NAME}"
    if ! recharger_nginx; then
        sudo cp -a "/tmp/tetris_retour_$(basename "$site")" "$site"
        stop "nginx refuse la configuration : le site a été remis comme il était."
    fi
    info "Mainsail d'origine : port 80 (adresse habituelle)."

    etape "3/4 moonraker.conf"
    moonraker_conf="$(trouver_moonraker_conf)"
    if [ -n "$moonraker_conf" ] && grep -Eq "^\[${SECTION}\]" "$moonraker_conf"; then
        cp -a "$moonraker_conf" "${moonraker_conf}.avant_retour_tetris"
        retirer_section_moonraker "$moonraker_conf"
        info "Section [${SECTION}] retirée (copie : ${moonraker_conf}.avant_retour_tetris)."
        redemarrer_moonraker
    else
        info "Rien à retirer."
    fi

    etape "4/4 Nettoyage"
    rm -f "$STATE_FILE"
    info "Le dossier ${TETRIS_DIR} est conservé (inutilisé). Pour le supprimer : rm -rf ~/mainsail-tetris"

    echo -e "\n${VERT}=== Terminé : Mainsail d'origine est revenu ===${NORMAL}"
    echo "  Recharge la page avec Ctrl+Maj+R (ou Ctrl+F5)."
    echo "  Pour remettre Tetris : bash install_tetris.sh"
}

case "${1:-}" in
    --retour | retour) retour ;;
    "" | --installer) installer ;;
    *)
        echo "Usage : bash install_tetris.sh           (installer Tetris)"
        echo "        bash install_tetris.sh --retour  (revenir à Mainsail d'origine)"
        exit 1
        ;;
esac
