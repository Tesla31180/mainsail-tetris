import { describe, expect, it } from 'vitest'
import { RUBRIQUES } from '@/components/tetris/rubriques'
import { BLOOMS } from '@/components/tetris/organic'
import { findSub } from '@/components/tetris/rubriques'

describe('rubriques', () => {
    it('shows each screen in one place only', () => {
        const seen = new Map<string, string>()
        for (const rubrique of RUBRIQUES) {
            for (const sub of rubrique.subs) {
                if (sub.view === 'actions') continue
                const key = `${sub.view}|${sub.option ?? ''}`
                expect(seen.get(key), `${rubrique.id}/${sub.id} répète ${seen.get(key)}`).toBeUndefined()
                seen.set(key, `${rubrique.id}/${sub.id}`)
            }
        }
    })

    it('puts each command button in one place only', () => {
        const seen = new Map<string, string>()
        for (const rubrique of RUBRIQUES) {
            for (const sub of rubrique.subs) {
                for (const action of sub.actions ?? []) {
                    expect(seen.get(action.gcode), `${action.gcode} en double`).toBeUndefined()
                    seen.set(action.gcode, `${rubrique.id}/${sub.id}`)
                }
            }
        }
    })

    it('every petal opens an existing sub-menu', () => {
        for (const petals of Object.values(BLOOMS)) {
            for (const petal of petals) expect(findSub(petal.rubrique, petal.sub)).toBeTruthy()
        }
    })
})
