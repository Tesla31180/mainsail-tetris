/**
 * Tetris: the five sections of the bottom menu and their pages (planches 13 and 16).
 * A page shows one or several parts; each screen and each command exists in one place only (tested).
 */

export interface TetrisAction {
    label: string
    hint: string
    gcode: string
    /** asks for a second click before sending (restarts, flashing…) */
    confirm?: boolean
}

export type TetrisViewName =
    | 'now'
    | 'pause-layer'
    | 'webcam'
    | 'timelapse'
    | 'chart'
    | 'nozzle'
    | 'spools'
    | 'extrude'
    | 'tune'
    | 'buffer'
    | 'pid'
    | 'bed'
    | 'mesh'
    | 'mesh3d'
    | 'actions'
    | 'toolhead'
    | 'cleaning'
    | 'macros'
    | 'macro-vars-all'
    | 'console'
    | 'console-help'
    | 'machine-home'
    | 'boards'
    | 'updates'
    | 'system'
    | 'gcodes'
    | 'files'
    | 'history'
    | 'viewer'
    | 'config-files'
    | 'launch'
    | 'search'

export interface TetrisPart {
    id: string
    label: string
    view: TetrisViewName
    /** chart kind, heater or settings kind, depending on the view */
    option?: string
    actions?: TetrisAction[]
}

export interface TetrisSub {
    id: string
    label: string
    /** other words that find this page: former names, usual words */
    words: string
    parts: TetrisPart[]
    /** a wide page: the sphere shrinks above the sub-menus */
    large?: boolean
    /** reached from another page, not listed in the sub-menus */
    hidden?: boolean
}

export interface TetrisRubrique {
    id: string
    label: string
    subs: TetrisSub[]
}

export const SEARCH = 'recherche'

export const RUBRIQUES: TetrisRubrique[] = [
    {
        id: 'impression',
        label: 'Impression',
        subs: [
            {
                id: 'en-cours',
                label: 'En cours',
                words: 'pause reprendre annuler vitesse debit flow ventilateur fan erreur preparation soak',
                parts: [{ id: 'etat', label: 'En cours', view: 'now' }],
            },
            {
                id: 'couche',
                label: 'Pause à la couche',
                words: 'insert changer couleur layer',
                parts: [{ id: 'couche', label: 'Pause à la couche', view: 'pause-layer' }],
            },
            {
                id: 'camera',
                label: 'Caméra',
                words: 'webcam video image timelapse',
                large: true,
                parts: [
                    { id: 'direct', label: 'En direct', view: 'webcam' },
                    { id: 'timelapse', label: 'Timelapses', view: 'timelapse' },
                ],
            },
            {
                id: 'courbes',
                label: 'Courbes',
                words: 'temperature graphique historique',
                large: true,
                parts: [
                    { id: 'buse', label: 'Buse et plateau', view: 'chart', option: 'main' },
                    { id: 'cartes', label: 'Cartes et Raspberry Pi', view: 'chart', option: 'boards' },
                ],
            },
        ],
    },
    {
        id: 'matiere',
        label: 'Matière',
        subs: [
            {
                id: 'buse',
                label: 'Buse',
                words: 'temperature prechauffe chauffer pla petg abs nettoyer eteindre hotend',
                parts: [{ id: 'buse', label: 'Buse', view: 'nozzle' }],
            },
            {
                id: 'bobines',
                label: 'Bobines',
                words: 'filament t0 t1 outil charger decharger matiere servo',
                parts: [{ id: 'bobines', label: 'Bobines', view: 'spools' }],
            },
            {
                id: 'extrudeur',
                label: 'Extrudeur',
                words: 'pousser tirer pressure advance retraction rotation distance reglages',
                parts: [
                    { id: 'pousser', label: 'Pousser, tirer', view: 'extrude' },
                    { id: 'reglages', label: 'Réglages', view: 'tune', option: 'extruder' },
                ],
            },
            {
                id: 'buffer',
                label: 'Buffer',
                words: 'xiao rp2040 tracker',
                parts: [{ id: 'buffer', label: 'Buffer', view: 'buffer' }],
            },
            {
                id: 'pid',
                label: 'PID de la buse',
                words: 'calibrer temperature oscille',
                parts: [{ id: 'pid', label: 'PID de la buse', view: 'pid', option: 'extruder' }],
            },
        ],
    },
    {
        id: 'plateau',
        label: 'Plateau',
        subs: [
            {
                id: 'chaleur',
                label: 'Chaleur et Z',
                words: 'babystep decalage hauteur offset vide pompe vacuum temperature premiere couche',
                parts: [{ id: 'chaleur', label: 'Chaleur et Z', view: 'bed' }],
            },
            {
                id: 'maillage',
                label: 'Maillage',
                words: 'bed mesh relief 3d profil planeite',
                large: true,
                parts: [
                    { id: 'relief', label: 'Relief', view: 'mesh' },
                    { id: 'profils', label: 'Détail et profils', view: 'mesh3d' },
                ],
            },
            {
                id: 'calibrer',
                label: 'Calibrer',
                words: 'vis palpeur probe bltouch precision stabiliser shake',
                parts: [
                    {
                        id: 'calibrer',
                        label: 'Calibrer',
                        view: 'actions',
                        actions: [
                            { label: 'Stabiliser Z', hint: 'quelques oscillations avant de palper', gcode: 'SHAKE_Z' },
                            {
                                label: 'Vis du plateau',
                                hint: 'dit quelle vis tourner, et de combien',
                                gcode: 'SCREWS_TILT_CALCULATE',
                            },
                            {
                                label: 'Précision du palpeur',
                                hint: '10 mesures au même endroit',
                                gcode: 'PROBE_ACCURACY SAMPLES=10',
                            },
                            {
                                label: 'Hauteur du palpeur',
                                hint: 'avec une feuille de papier',
                                gcode: 'PROBE_CALIBRATE',
                            },
                        ],
                    },
                ],
            },
            {
                id: 'pid',
                label: 'PID du plateau',
                words: 'calibrer temperature oscille lit',
                parts: [{ id: 'pid', label: 'PID du plateau', view: 'pid', option: 'heater_bed' }],
            },
        ],
    },
    {
        id: 'machine',
        label: 'Machine',
        subs: [
            {
                id: 'deplacer',
                label: 'Déplacer',
                words: 'toolhead tete origine g28 home axes moteurs m84',
                parts: [{ id: 'deplacer', label: 'Déplacer', view: 'toolhead' }],
            },
            {
                id: 'entretien',
                label: 'Entretien',
                words: 'nettoyage axes x y z guidage vis graisse',
                parts: [{ id: 'entretien', label: 'Entretien', view: 'cleaning' }],
            },
            {
                id: 'macros',
                label: 'Macros',
                words: 'favoris lancer variables start_print',
                large: true,
                parts: [
                    { id: 'toutes', label: 'Lancer', view: 'macros' },
                    { id: 'variables', label: 'Variables', view: 'macro-vars-all' },
                ],
            },
            {
                id: 'mouvement',
                label: 'Mouvement',
                words: 'acceleration vitesse square corner input shaper cruise',
                parts: [{ id: 'mouvement', label: 'Mouvement', view: 'tune', option: 'motion' }],
            },
            {
                id: 'console',
                label: 'Console',
                words: 'gcode commande journal messages aide',
                large: true,
                parts: [
                    { id: 'journal', label: 'Journal', view: 'console' },
                    { id: 'aide', label: 'Aide', view: 'console-help' },
                ],
            },
            {
                id: 'systeme',
                label: 'Système',
                words: 'mainsail classique dashboard mise a jour flash skr redemarrer firmware journaux log son prevenir services limites fin de course eteindre verre opacite fond affichage',
                large: true,
                parts: [
                    { id: 'essentiel', label: 'Essentiel', view: 'machine-home' },
                    { id: 'maj', label: 'Mises à jour', view: 'updates' },
                    { id: 'cartes', label: 'Cartes', view: 'boards' },
                    { id: 'pi', label: 'Raspberry Pi', view: 'system' },
                ],
            },
        ],
    },
    {
        id: 'fichiers',
        label: 'Fichiers',
        subs: [
            {
                id: 'a-imprimer',
                label: 'À imprimer',
                words: 'gcode piece lancer televerser dossier',
                large: true,
                parts: [
                    { id: 'pieces', label: 'Pièces', view: 'gcodes' },
                    { id: 'ranger', label: 'Ranger', view: 'files' },
                ],
            },
            {
                id: 'historique',
                label: 'Historique',
                words: 'impressions statistiques refaire',
                large: true,
                parts: [{ id: 'historique', label: 'Historique', view: 'history' }],
            },
            {
                id: 'visionneuse',
                label: 'Visionneuse',
                words: '3d couches apercu viewer',
                large: true,
                parts: [{ id: 'visionneuse', label: 'Visionneuse', view: 'viewer' }],
            },
            {
                id: 'configuration',
                label: 'Configuration',
                words: 'printer.cfg editeur fichier cfg macros moonraker',
                large: true,
                parts: [{ id: 'configuration', label: 'Configuration', view: 'config-files' }],
            },
            {
                id: 'lancer',
                label: 'Lancer',
                words: '',
                large: true,
                hidden: true,
                parts: [{ id: 'lancer', label: 'Lancer', view: 'launch' }],
            },
        ],
    },
]

/** The search page: opened by the menu, « / » or Ctrl + K */
export const SEARCH_SUB: TetrisSub = {
    id: SEARCH,
    label: 'Rechercher',
    words: '',
    parts: [{ id: SEARCH, label: 'Rechercher', view: 'search' }],
}

export interface OpenPage {
    rubrique: TetrisRubrique | null
    sub: TetrisSub
}

/** Page for a key such as « plateau/chaleur » (or « recherche ») */
export function findPage(key: string | null): OpenPage | null {
    if (key === null) return null
    if (key === SEARCH) return { rubrique: null, sub: SEARCH_SUB }

    const [rubriqueId, subId] = key.split('/')
    const rubrique = RUBRIQUES.find((item) => item.id === rubriqueId)
    const sub = rubrique?.subs.find((item) => item.id === subId)
    return rubrique && sub ? { rubrique, sub } : null
}

export const KLIPPER_ACTIONS: TetrisAction[] = [
    { label: 'Redémarrer Klipper', hint: 'relit la configuration', gcode: 'RESTART', confirm: true },
    { label: 'Redémarrer le firmware', hint: 'après une erreur', gcode: 'FIRMWARE_RESTART', confirm: true },
]
