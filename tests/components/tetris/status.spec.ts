import { describe, expect, it } from 'vitest'
import { explain, readStatus, settledAt, StatusInput } from '@/components/tetris/status'

const NOW = new Date('2026-12-22T09:00:00').getTime()

function input(change: Partial<StatusInput> = {}): StatusInput {
    return {
        connected: true,
        lostFor: 0,
        klipper: 'ready',
        klipperMessage: '',
        state: 'printing',
        message: '',
        name: 'Aile x 10',
        progress: 0.37,
        layer: 308,
        layers: 833,
        printDuration: 5580,
        totalDuration: 5760,
        remaining: 9360,
        eta: '12:04',
        nozzle: { temperature: 215, target: 215 },
        bed: { temperature: 60, target: 60 },
        events: [],
        settledAt: 0,
        soakGuess: 0,
        now: NOW,
        ...change,
    }
}

const at = (secondsAgo: number, message: string) => ({ date: new Date(NOW - secondsAgo * 1000), message })
const soak = (secondsAgo: number) => at(secondsAgo, '// Soak plateau : 12 min (plateau a 22 C au lancement)')
const preparing = { printDuration: 0, totalDuration: 900, progress: 0, nozzle: { temperature: 140, target: 140 } }

describe('readStatus', () => {
    it('prints, then pauses', () => {
        expect(readStatus(input())).toMatchObject({
            mode: 'print',
            word: '',
            rest: 'encore 2 h 36',
            note: 'fini à 12:04',
        })
        expect(readStatus(input({ state: 'paused' }))).toMatchObject({ mode: 'pause', note: 'couche 308 sur 833' })
    })

    it('heats first, whatever the message of the wait says: Klipper sends it at the launch', () => {
        const heating = readStatus(input({ ...preparing, bed: { temperature: 41, target: 60 }, events: [soak(250)] }))
        expect(heating).toMatchObject({
            mode: 'prep',
            word: 'Chauffe',
            note: 'puis 12 min pour stabiliser le plateau',
            waiting: 0,
            deaf: true,
        })
        expect(heating.steps[1]).toMatchObject({ state: 'next', detail: '12 min' })
    })

    it('counts the wait down from the end of the heating', () => {
        const status = readStatus(input({ ...preparing, events: [soak(700)], settledAt: NOW - 250000 }))
        expect(status).toMatchObject({ mode: 'prep', word: '8 min', soakMinutes: 12, deaf: true })
        expect(status.waiting).toBeCloseTo(470)
        expect(status.steps.map((step) => step.state)).toEqual(['done', 'now', 'next', 'next', 'next', 'next'])
        // the message is gone from the console: the macro itself tells
        expect(readStatus(input({ ...preparing, soakGuess: 5, settledAt: NOW - 60000 })).word).toBe('4 min')
    })

    it('finds the end of the heating: the bed first, then the nozzle, both steady', () => {
        const run = (bed: (i: number) => number, nozzle: (i: number) => number) =>
            Array.from({ length: 900 }, (_, i) => ({ date: NOW + i * 1000, bed: bed(i), nozzle: nozzle(i) }))
        const slow = run(
            (i) => Math.min(60, 22 + i * 0.1),
            (i) => Math.min(140, 25 + i * 2)
        )
        expect((settledAt(slow, NOW, 60, 140) - NOW) / 1000).toBeGreaterThan(365)
        expect((settledAt(slow, NOW, 60, 140) - NOW) / 1000).toBeLessThan(390)
        // bed already hot, only the nozzle heats
        const hot = run(
            () => 60,
            (i) => Math.min(140, 25 + i * 2)
        )
        expect((settledAt(hot, NOW, 60, 140) - NOW) / 1000).toBeLessThan(65)
        // crossing the target at full speed is not holding it
        expect(settledAt(slow.slice(0, 300), NOW, 60, 140)).toBe(0)
        // what the heaters did before this print does not count
        expect(settledAt(hot, NOW + 899500, 60, 140)).toBe(0)
        expect(settledAt(hot, NOW, 0, 140)).toBe(0)
    })

    it('follows the next steps, and ignores the wait of an earlier print', () => {
        const step = (change: Partial<StatusInput>) =>
            readStatus(input({ ...preparing, ...change })).steps.findIndex((item) => item.state === 'now')
        const settled = NOW - 730000
        expect(step({ events: [] })).toBe(0)
        expect(readStatus(input({ ...preparing, totalDuration: 60, events: [soak(600)] })).soakMinutes).toBe(0)
        expect(step({ events: [soak(800)], settledAt: settled })).toBe(2)
        const probe = at(5, '// probe at 200.000,150.000 is z=0.0125')
        expect(step({ events: [soak(800), probe], settledAt: settled })).toBe(3)
        const heating = { events: [soak(800)], settledAt: settled }
        expect(step({ ...heating, nozzle: { temperature: 180, target: 215 } })).toBe(4)
        expect(step({ ...heating, nozzle: { temperature: 214, target: 215 } })).toBe(5)
    })

    it('says when the part can be taken off', () => {
        const off = { temperature: 46, target: 0 }
        expect(readStatus(input({ state: 'complete', bed: off }))).toMatchObject({ mode: 'done', cooling: true })
        expect(readStatus(input({ state: 'complete', bed: { temperature: 34, target: 0 } }))).toMatchObject({
            cooling: false,
            rest: 'tu peux retirer la pièce',
        })
        // END_PRINT waits a minute before it cuts the vacuum: the print is over all the same
        expect(readStatus(input({ progress: 1, bed: off, nozzle: off })).mode).toBe('done')
        expect(readStatus(input({ progress: 0.5, bed: off, nozzle: off })).mode).toBe('print')
    })

    it('explains errors, and never shows old figures as true', () => {
        const error = readStatus(
            input({ klipper: 'shutdown', klipperMessage: "MCU 'mcu' shutdown: Timer too close\nmore" })
        )
        expect(error).toMatchObject({ mode: 'err', raw: "MCU 'mcu' shutdown: Timer too close" })
        expect(error.reason).toContain('firmware')
        expect(explain('something never seen')).toBe('')
        expect(readStatus(input({ connected: false, lostFor: 40 }))).toMatchObject({
            mode: 'off',
            rest: 'plus de nouvelles depuis 40 s',
        })
    })
})
