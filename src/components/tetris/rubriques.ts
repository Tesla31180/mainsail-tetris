/**
 * Tetris: the dock sections ("rubriques") and their sub-menus, as validated in the mock-up (planche 07).
 */

export interface TetrisAction {
    label: string
    hint: string
    gcode: string
    /** asks for a second click before sending (restarts, flashing…) */
    confirm?: boolean
}

export type TetrisView =
    | 'actions'
    | 'print-controls'
    | 'zoffset'
    | 'pause-layer'
    | 'heaters'
    | 'presets'
    | 'spools'
    | 'buffer'
    | 'mesh'
    | 'macro-variables'
    | 'gcodes'
    | 'config-files'
    | 'history'
    | 'boards'
    | 'updates'
    | 'system'
    | 'chart'
    | 'console'
    | 'console-help'
    | 'files'
    | 'viewer'
    | 'mesh3d'
    | 'macros'
    | 'macro-vars-all'
    | 'webcam'
    | 'timelapse'

export interface TetrisSub {
    id: string
    label: string
    desc: string
    view: TetrisView
    actions?: TetrisAction[]
    /** chart kind or macro name, depending on the view */
    option?: string
    /** opens as a large panel (whole height, the sphere shrinks into the header) */
    large?: boolean
}

export interface TetrisRubrique {
    id: string
    label: string
    icon: string
    tag?: string
    subs: TetrisSub[]
}

export const HOME_ICON = 'M4 11l8-7 8 7M6 10v10h12V10'
export const CUSTOMIZE_ICON = 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4'

export const RUBRIQUES: TetrisRubrique[] = [
    {
        id: 'impression',
        label: 'Impression',
        icon: 'M8 5v14M16 5v14',
        subs: [
            { id: 'controle', label: 'Contrôles', desc: 'Vitesse, débit, ventilateur', view: 'print-controls' },
            { id: 'zoffset', label: 'Décalage Z', desc: 'Premières couches en direct', view: 'zoffset' },
            { id: 'couche', label: 'Pause à la couche', desc: 'Prévoir un arrêt', view: 'pause-layer' },
        ],
    },
    {
        id: 'chauffe',
        label: 'Chauffe',
        icon: 'M10 4a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0zM12 11v6',
        subs: [
            { id: 'temps', label: 'Températures', desc: 'Buse, plateau, cartes', view: 'heaters' },
            { id: 'prechauffe', label: 'Préchauffe', desc: 'Préréglages Mainsail', view: 'presets' },
        ],
    },
    {
        id: 'filament',
        label: 'Outils & filament',
        icon: 'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z',
        subs: [
            { id: 'bobines', label: 'Bobines & outils', desc: 'État de T0 · T1', view: 'spools' },
            {
                id: 'outil',
                label: "Changer d'outil",
                desc: 'Servo 175° / 5°',
                view: 'actions',
                actions: [
                    { label: 'Passer sur T0', hint: 'servo 175°', gcode: 'T0' },
                    { label: 'Passer sur T1', hint: 'servo 5°', gcode: 'T1' },
                ],
            },
            {
                id: 'decharge',
                label: 'Décharger',
                desc: 'Rétracter et libérer',
                view: 'actions',
                actions: [
                    { label: 'Décharger T0', hint: 'UNLOAD_FILAMENT1', gcode: 'UNLOAD_FILAMENT1' },
                    { label: 'Décharger T1', hint: 'UNLOAD_FILAMENT2', gcode: 'UNLOAD_FILAMENT2' },
                    { label: 'Nettoyer la buse', hint: 'wiper', gcode: 'CLEAN_NOZZLE' },
                ],
            },
            { id: 'buffer', label: 'Buffer', desc: 'XIAO RP2040 · tracker', view: 'buffer' },
        ],
    },
    {
        id: 'plateau',
        label: 'Plateau',
        icon: 'M3 17l5-4 4 3 4-6 5 5M3 21h18',
        subs: [
            { id: 'maillage', label: 'Maillage', desc: 'Profil chargé', view: 'mesh' },
            { id: 'maillage3d', label: 'Maillage 3D', desc: 'Relief du plateau', view: 'mesh3d', large: true },
            {
                id: 'calibration',
                label: 'Calibration',
                desc: 'Palpeur, origine',
                view: 'actions',
                actions: [
                    { label: 'Nouveau maillage', hint: 'BED_MESH', gcode: 'BED_MESH_CALIBRATE' },
                    { label: 'Précision du palpeur', hint: '10 mesures', gcode: 'PROBE_ACCURACY SAMPLES=10' },
                    { label: 'Régler le décalage Z', hint: 'PROBE_CALIBRATE', gcode: 'PROBE_CALIBRATE' },
                    { label: 'Origine des axes', hint: 'G28', gcode: 'G28' },
                ],
            },
        ],
    },
    {
        id: 'entretien',
        label: 'Entretien',
        icon: 'M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2 8 12.7 4 8.8l5.5-.8z',
        subs: [
            {
                id: 'nettoyage',
                label: 'Nettoyage des axes',
                desc: 'X, Y, Z, buse',
                view: 'actions',
                actions: [
                    { label: 'Nettoyage X', hint: '≈ 45 s', gcode: 'NETTOYAGE_X' },
                    { label: 'Nettoyage Y', hint: '≈ 40 s', gcode: 'NETTOYAGE_Y' },
                    { label: 'Nettoyage Z', hint: '≈ 4 min', gcode: 'NETTOYAGE_Z' },
                    { label: 'Nettoyer la buse', hint: 'wiper', gcode: 'CLEAN_NOZZLE' },
                ],
            },
            {
                id: 'reglages',
                label: 'Réglages',
                desc: '_NETTOYAGE_CONFIG',
                view: 'macro-variables',
                option: '_NETTOYAGE_CONFIG',
            },
        ],
    },
    {
        id: 'fichiers',
        label: 'Fichiers',
        icon: 'M6 3h8l4 4v14H6zM14 3v4h4',
        subs: [
            { id: 'gcodes', label: 'G-codes', desc: 'Prêts à imprimer', view: 'files', large: true },
            { id: 'config', label: 'Configuration', desc: 'printer.cfg et macros', view: 'config-files' },
            { id: 'visionneuse', label: 'Visionneuse', desc: 'Aperçu 3D du G-code', view: 'viewer', large: true },
            {
                id: 'historique',
                label: 'Historique',
                desc: 'Impressions et statistiques',
                view: 'history',
                large: true,
            },
        ],
    },
    {
        id: 'machine',
        label: 'Machine',
        icon: 'M14 7a4 4 0 0 0-5 5l-5 5 3 3 5-5a4 4 0 0 0 5-5l-3 3-3-3z',
        subs: [
            { id: 'cartes', label: 'Cartes', desc: 'SKR, XIAO, Pi', view: 'boards' },
            { id: 'maj', label: 'Mises à jour', desc: 'Flash par USB, logiciels', view: 'updates' },
            { id: 'systeme', label: 'Système', desc: 'Services, limites, journaux', view: 'system', large: true },
        ],
    },
    {
        id: 'macros',
        label: 'Macros',
        icon: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 16h7M16.5 12.5v7',
        subs: [
            { id: 'toutes', label: 'Toutes', desc: 'Par groupe, avec paramètres', view: 'macros', large: true },
            { id: 'favoris', label: 'Favoris', desc: 'Tes raccourcis', view: 'macros', option: 'favoris' },
            { id: 'variables', label: 'Variables', desc: 'Valeurs des macros', view: 'macro-vars-all' },
        ],
    },
    {
        id: 'camera',
        label: 'Caméra',
        icon: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7z',
        subs: [
            { id: 'direct', label: 'Direct', desc: 'Flux en temps réel', view: 'webcam', large: true },
            { id: 'timelapse', label: 'Timelapse', desc: 'Vidéos et réglages', view: 'timelapse', large: true },
        ],
    },
    {
        id: 'courbes',
        label: 'Courbes',
        icon: 'M3 20h18M4 16l4-5 4 3 7-9',
        subs: [
            { id: 'buse', label: 'Buse & plateau', desc: 'Températures et consignes', view: 'chart', option: 'main' },
            { id: 'cartes', label: 'Cartes', desc: 'SKR 1.4 et Raspberry Pi', view: 'chart', option: 'boards' },
        ],
    },
    {
        id: 'console',
        label: 'Console',
        icon: 'M4 6l5 6-5 6M12 18h8',
        tag: 'klippy · en direct',
        subs: [
            { id: 'journal', label: 'Journal', desc: 'Commandes et messages', view: 'console', large: true },
            { id: 'aide', label: 'Aide', desc: 'Toutes les commandes', view: 'console-help' },
        ],
    },
]

export const FLASH_ACTIONS: TetrisAction[] = [
    { label: 'Vérifier les versions', hint: 'MCU_VERSIONS', gcode: 'MCU_VERSIONS' },
    { label: 'Mettre la SKR à jour', hint: '≈ 2 min', gcode: 'FLASH_SKR', confirm: true },
    { label: 'Mettre le XIAO à jour', hint: '≈ 30 s', gcode: 'FLASH_XIAO', confirm: true },
]

export const KLIPPER_ACTIONS: TetrisAction[] = [
    { label: 'Redémarrer Klipper', hint: 'RESTART', gcode: 'RESTART', confirm: true },
    { label: 'Redémarrer le firmware', hint: 'FIRMWARE_RESTART', gcode: 'FIRMWARE_RESTART', confirm: true },
]
