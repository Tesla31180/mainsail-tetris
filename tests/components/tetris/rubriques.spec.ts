import { describe, expect, it } from 'vitest'
import { findPage, RUBRIQUES, SEARCH } from '@/components/tetris/rubriques'

const subs = RUBRIQUES.flatMap((rubrique) => rubrique.subs.map((sub) => ({ key: `${rubrique.id}/${sub.id}`, sub })))

describe('rubriques', () => {
    it('shows each screen in one place only', () => {
        const seen = new Set<string>()
        for (const { key, sub } of subs) {
            for (const part of sub.parts) {
                const screen = `${part.view}|${part.option ?? ''}`
                expect(seen.has(screen), `${key} répète ${screen}`).toBe(false)
                seen.add(screen)
            }
        }
    })

    it('puts each command button in one place only', () => {
        const commands = subs.flatMap(({ sub }) => sub.parts.flatMap((part) => part.actions ?? []))
        const names = commands.map((action) => action.gcode)
        expect(new Set(names).size).toBe(names.length)
    })

    it('finds a page by its key, and nothing for an unknown one', () => {
        for (const { key, sub } of subs) expect(findPage(key)?.sub).toBe(sub)
        expect(findPage(SEARCH)?.rubrique).toBeNull()
        expect(findPage('plateau/inconnu')).toBeNull()
        expect(findPage('console')).toBeNull()
        expect(findPage(null)).toBeNull()
    })
})
