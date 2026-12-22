/**
 * Tetris: what the machine is doing, in the words shown on the sphere (planche 17).
 * Pure function of what Klipper and Moonraker publish.
 */
import type { DustMode } from '@/components/tetris/dust'
import { formatDuration } from '@/components/tetris/helpers'
import { clamp } from '@/components/tetris/stage'

/** below this bed temperature (°C) a finished part comes off without effort */
export const BED_COLD = 35
/** START_PRINT probes with the nozzle at 140 °C: above, it is heating up to print */
const PROBING_TEMP = 150
const TOLERANCE = 3
/** message of START_PRINT before its G4 (macros/impression.cfg) */
const SOAK = /soak plateau\s*:\s*(\d+(?:[.,]\d+)?)\s*min/i
const PROBE = /probe at -?[\d.]+,/i

export interface Heater {
    temperature: number
    target: number
}

export interface StatusInput {
    connected: boolean
    /** seconds since the connection was lost */
    lostFor: number
    klipper: string
    klipperMessage: string
    state: string
    message: string
    name: string
    progress: number
    layer: number
    layers: number
    /** both in seconds; printDuration stays at 0 until the first extrusion */
    printDuration: number
    totalDuration: number
    /** seconds left, and end time already formatted */
    remaining: number
    eta: string
    nozzle: Heater
    bed: Heater
    events: { date: Date; message: string }[]
    now: number
}

export interface PrepStep {
    label: string
    detail: string
    state: 'done' | 'now' | 'next'
}

export interface MachineStatus {
    mode: DustMode
    /** replaces the percentage; empty while printing */
    word: string
    rest: string
    note: string
    steps: PrepStep[]
    /** seconds left before Klipper listens again, 0 when it listens */
    deaf: number
    soakMinutes: number
    heat: number
    cooling: boolean
    /** plain explanation of an error, empty when unknown */
    reason: string
    /** raw first line of the error */
    raw: string
    title: string
}

const REASONS: [RegExp, string][] = [
    [/move out of range/i, 'Un mouvement du G-code sort du plateau. Retranche la pièce avant de la relancer.'],
    [/must home/i, 'La tête ne connaît pas sa position. Fais l’origine des axes.'],
    [
        /not heating at expected rate/i,
        'La chauffe n’avance pas comme prévu. Vérifie la cartouche, la sonde et leurs fils.',
    ],
    [/adc out of range/i, 'Une sonde de température donne une valeur impossible. Vérifie ses fils.'],
    [/lost communication with mcu/i, 'Une carte ne répond plus. Vérifie son câble USB et son alimentation.'],
    [/timer too close|rescheduled timer/i, 'Une carte n’a pas suivi le rythme. Redémarre le firmware.'],
    [/emergency stop|m112|shutdown due to webhooks/i, 'Tu as demandé l’arrêt d’urgence. Tout est coupé.'],
    [/no trigger on|probe triggered prior|bltouch/i, 'Le palpeur n’a pas répondu comme prévu. Regarde s’il sort bien.'],
    [/filament|runout|jam/i, 'Le filament ne passe plus. Regarde la bobine et le buffer.'],
]

export function explain(message: string): string {
    return REASONS.find(([rule]) => rule.test(message))?.[1] ?? ''
}

interface Preparation {
    step: number
    left: number
    minutes: number
    heat: number
}

/** Where START_PRINT is. Klipper does not say it: its messages and its targets do */
export function preparation(input: StatusInput): Preparation {
    const since = input.now - input.totalDuration * 1000 - 30000
    const events = input.events.filter((event) => event.date.getTime() >= since)
    const soak = [...events].reverse().find((event) => SOAK.test(event.message))
    const minutes = soak ? Number((SOAK.exec(soak.message)?.[1] ?? '0').replace(',', '.')) : 0
    const end = soak ? soak.date.getTime() + minutes * 60000 : 0
    const left = soak ? Math.max(0, (end - input.now) / 1000) : 0

    if (left > 0) return { step: 1, left, minutes, heat: 0.25 + 0.6 * (1 - left / (minutes * 60)) }
    if (input.nozzle.target > PROBING_TEMP) {
        const hot = input.nozzle.temperature >= input.nozzle.target - TOLERANCE
        return { step: hot ? 5 : 4, left, minutes, heat: hot ? 1 : 0.95 }
    }
    if (soak) {
        const probing = events.some((event) => event.date.getTime() >= end && PROBE.test(event.message))
        return { step: probing ? 3 : 2, left, minutes, heat: probing ? 0.92 : 0.88 }
    }

    const ratio = input.bed.target > 0 ? input.bed.temperature / input.bed.target : 0
    return { step: 0, left, minutes, heat: 0.06 + 0.19 * clamp(ratio, 0, 1) }
}

const STEP_REST = [
    'le plateau et la buse chauffent',
    'le plateau se stabilise',
    'origine des axes',
    'palpage du plateau',
    'la buse finit de chauffer',
    'purge et brosse',
]

function prepSteps(prep: Preparation, input: StatusInput): PrepStep[] {
    const bed = input.bed.target > 0 ? `plateau ${Math.round(input.bed.target)}°` : 'plateau'
    const nozzle = input.nozzle.target > PROBING_TEMP ? `${Math.round(input.nozzle.target)}°` : ''
    const details: [string, string][] = [
        ['Chauffer', `${bed}, buse 140°`],
        ['Stabiliser le plateau', prep.left > 0 ? `encore ${Math.ceil(prep.left / 60)} min` : ''],
        ['Trouver l’origine', ''],
        ['Palper le plateau', ''],
        ['Chauffer la buse', nozzle],
        ['Purger et brosser', ''],
    ]

    return details.map(([label, detail], i) => ({
        label,
        detail: i < prep.step ? 'fait' : detail,
        state: i < prep.step ? 'done' : i === prep.step ? 'now' : 'next',
    }))
}

export function readStatus(input: StatusInput): MachineStatus {
    const base: MachineStatus = {
        mode: 'idle',
        word: 'Prête',
        rest: 'Tout va bien',
        note: '',
        steps: [],
        deaf: 0,
        soakMinutes: 0,
        heat: 0,
        cooling: false,
        reason: '',
        raw: '',
        title: 'Prête',
    }
    const named = (text: string) => (input.name ? `${text}, ${input.name}` : text)

    if (!input.connected) {
        const ago = input.lostFor < 90 ? `${Math.round(input.lostFor)} s` : formatDuration(input.lostFor)
        return {
            ...base,
            mode: 'off',
            word: 'Hors ligne',
            rest: `plus de nouvelles depuis ${ago}`,
            note: 'nouvel essai en cours',
            title: 'Hors ligne',
        }
    }

    if (input.klipper === 'startup') {
        return { ...base, word: 'Démarrage', rest: 'Klipper se prépare', title: 'Démarrage' }
    }
    if (input.klipper !== 'ready' || input.state === 'error') {
        const stopped = input.klipper === 'disconnected'
        const message = (input.klipper !== 'ready' ? input.klipperMessage : input.message) || input.message
        const raw = message.split('\n')[0].trim()
        return {
            ...base,
            mode: 'err',
            word: 'Erreur',
            rest: stopped
                ? 'Klipper est arrêté'
                : input.progress > 0
                  ? `arrêtée à ${Math.floor(input.progress * 100)} %`
                  : 'Klipper a tout arrêté',
            note: 'détails dans Impression',
            reason: stopped ? 'Klipper ne tourne plus sur le Raspberry Pi.' : explain(message),
            raw,
            title: named('Erreur'),
        }
    }

    const running = input.state === 'printing' || input.state === 'paused'
    // END_PRINT keeps the vacuum one minute after the end: Klipper still says « printing »
    const ending =
        input.state === 'printing' &&
        input.printDuration > 0 &&
        input.progress > 0.9 &&
        input.nozzle.target === 0 &&
        input.bed.target === 0
    if (input.state === 'complete' || ending) {
        const cooling = input.bed.temperature > BED_COLD
        return {
            ...base,
            mode: 'done',
            word: 'Terminée',
            rest: cooling ? 'le plateau refroidit' : 'tu peux retirer la pièce',
            note: cooling ? 'attends pour la décoller' : input.name,
            cooling,
            title: named('Terminée'),
        }
    }

    if (running && input.state === 'printing' && input.printDuration <= 0) {
        const prep = preparation(input)
        const word = prep.step === 0 ? 'Chauffe' : prep.step === 1 ? `${Math.ceil(prep.left / 60)} min` : 'Bientôt'
        return {
            ...base,
            mode: 'prep',
            word,
            rest: STEP_REST[prep.step],
            note: 'avant la première couche',
            steps: prepSteps(prep, input),
            deaf: prep.left,
            soakMinutes: prep.minutes,
            heat: prep.heat,
            title: named(prep.step === 1 ? word : 'Prépare'),
        }
    }

    if (running) {
        const percent = `${Math.floor(input.progress * 100)} %`
        const layer = input.layers > 0 ? `couche ${input.layer} sur ${input.layers}` : ''
        const paused = input.state === 'paused'
        return {
            ...base,
            mode: paused ? 'pause' : 'print',
            word: '',
            rest: paused
                ? 'en pause'
                : input.remaining > 0
                  ? `encore ${formatDuration(input.remaining)}`
                  : 'c’est parti',
            note: paused ? layer : input.remaining > 0 && input.eta ? `fini à ${input.eta}` : layer,
            title: named(paused ? `Pause ${percent}` : percent),
        }
    }

    if (input.state === 'cancelled') return { ...base, note: 'dernière pièce annulée' }
    return base
}
