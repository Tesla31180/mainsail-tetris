<template>
    <div class="t-col">
        <input
            v-model="query"
            data-focus
            class="field"
            type="search"
            placeholder="babystep, macro, caméra, une pièce…"
            aria-label="Que cherches-tu ?"
            @keydown.down.prevent="move(1)"
            @keydown.up.prevent="move(-1)"
            @keydown.enter.prevent="run(results[index])" />
        <div class="t-results">
            <button
                v-for="(item, i) in results"
                :key="item.key"
                class="t-result"
                :class="{ 't-result--on': i === index }"
                @click="run(item)">
                <span>{{ item.label }}</span>
                <span class="soft">{{ item.hint }}</span>
            </button>
        </div>
        <p class="note" role="status">{{ results.length ? '' : 'Rien à ce nom. Essaie un mot plus court.' }}</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { RUBRIQUES } from '@/components/tetris/rubriques'
import { tetrisBus } from '@/components/tetris/layout'
import type { FileStateGcodefile } from '@/store/files/types'

const MAX_RESULTS = 8

interface Result {
    key: string
    label: string
    hint: string
    words: string
    run: () => void
}

/** Lower case, without accents */
function plain(text: string): string {
    return text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
}

/** Rechercher (« / » or Ctrl + K): pages by any of their names, G-codes, commands */
@Component
export default class TetrisSearch extends Mixins(TetrisMixin) {
    query = ''
    index = 0

    get pages(): Result[] {
        return RUBRIQUES.flatMap((rubrique) =>
            rubrique.subs
                .filter((sub) => !sub.hidden)
                .map((sub) => ({
                    key: `${rubrique.id}/${sub.id}`,
                    label: sub.label,
                    hint: `dans ${rubrique.label}`,
                    words: plain(
                        [sub.label, rubrique.label, sub.words, ...sub.parts.map((part) => part.label)].join(' ')
                    ),
                    run: () => this.openPage(`${rubrique.id}/${sub.id}`),
                }))
        )
    }

    get files(): Result[] {
        const files: FileStateGcodefile[] = this.$store.getters['files/allGcodeFiles'] ?? []
        return files.map((file) => ({
            key: `file:${file.full_filename}`,
            label: file.filename.replace(/\.gcode$/i, ''),
            hint: 'pièce à lancer',
            words: plain(file.full_filename),
            run: () => this.openLaunch(file),
        }))
    }

    get commands(): Result[] {
        return Object.keys(this.gcodeCommands)
            .filter((name) => !name.startsWith('_'))
            .map((name) => ({
                key: `command:${name}`,
                label: name,
                hint: 'commande, dans la console',
                words: plain(name),
                run: () => {
                    tetrisBus.consoleDraft = `${name} `
                    this.openPage('machine/console')
                },
            }))
    }

    get results(): Result[] {
        const terms = plain(this.query.trim()).split(/\s+/)
        if (!terms[0]) return this.pages.slice(0, MAX_RESULTS)

        return [...this.pages, ...this.files, ...this.commands]
            .filter((item) => terms.every((term) => item.words.includes(term)))
            .map((item) => ({ item, rank: plain(item.label).startsWith(terms[0]) ? 0 : 1 }))
            .sort((a, b) => a.rank - b.rank)
            .map(({ item }) => item)
            .slice(0, MAX_RESULTS)
    }

    @Watch('query')
    onQuery(): void {
        this.index = 0
    }

    move(step: number): void {
        const n = this.results.length
        if (n) this.index = (this.index + step + n) % n
    }

    run(item: Result | undefined): void {
        item?.run()
    }
}
</script>
