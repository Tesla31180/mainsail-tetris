<template>
    <div class="t-editor" @keydown.ctrl.s.prevent="save(false)" @keydown.meta.s.prevent="save(false)">
        <div class="t-editor__head">
            <button class="act act--small" @click="leave(() => $emit('close'))">Tous les fichiers</button>
            <b>{{ path }}</b>
            <span class="soft" :class="{ 't-editor__changed': changed }">{{ stateText }}</span>
            <label class="t-editor__find">
                <span class="soft">{{ hitsText }}</span>
                <input
                    v-model="words"
                    class="field"
                    type="search"
                    placeholder="Chercher dans le fichier"
                    aria-label="Chercher dans le fichier"
                    @keydown.enter.prevent="nextHit" />
            </label>
        </div>

        <div class="t-editor__body">
            <p v-if="saved === null" class="empty">{{ failed ? 'Ce fichier n’a pas pu être lu.' : 'Lecture…' }}</p>
            <codemirror-async
                v-else
                ref="code"
                v-model="text"
                :name="path"
                :file-extension="extension"
                class="t-editor__code"
                @lineChange="line = $event" />
            <nav v-if="sections.length" class="t-editor__outline scroll" aria-label="Dans ce fichier">
                <h3>Dans ce fichier</h3>
                <button
                    v-for="section in sections"
                    :key="section.line"
                    :aria-current="section.line === currentSection ? 'true' : null"
                    :title="section.name"
                    @click="code.gotoLine(section.line)">
                    {{ section.name }}
                </button>
            </nav>
        </div>

        <div v-if="next" class="t-editor__foot" role="alertdialog" aria-label="Modifications non enregistrées">
            <span>Tu as modifié {{ path }}. On l’enregistre avant de partir ?</span>
            <button ref="ask" class="act act--primary" :disabled="busy" @click="saveAndLeave">Enregistrer</button>
            <button class="act" @click="proceed">Partir sans enregistrer</button>
            <button class="act" @click="next = null">Rester</button>
        </div>
        <div v-else class="t-editor__foot">
            <button class="act act--primary" :disabled="!changed || busy || !writable" @click="save(false)">
                {{ confirming === 'overwrite' ? 'Remplacer quand même' : 'Enregistrer' }}
            </button>
            <button
                v-if="restartable"
                class="act"
                :disabled="busy || printerIsPrinting || !writable"
                @click="save(true)">
                Enregistrer et redémarrer
            </button>
            <button class="act" :disabled="!changed" @click="text = saved">Tout remettre comme avant</button>
            <span class="note">{{ footText }}</span>
        </div>
    </div>
</template>

<script lang="ts">
import axios from 'axios'
import { sha256 } from 'js-sha256'
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import CodemirrorAsync from '@/components/inputs/CodemirrorAsync'
import type Codemirror from '@/components/inputs/Codemirror.vue'
import { escapePath, windowBeforeUnloadFunction } from '@/plugins/helpers'
import { BACKUP_DIR, backupPath, findLines, outline, OutlineItem } from '@/components/tetris/editor'
import { tetrisBus } from '@/components/tetris/layout'

/** Fichiers › Configuration: one file, in the page itself. A copy is kept before each save */
@Component({ components: { CodemirrorAsync } })
export default class TetrisEditor extends Mixins(TetrisMixin) {
    /** inside config/, e.g. « macros/outils.cfg » */
    @Prop({ type: String, required: true }) readonly path!: string
    @Prop({ type: Boolean, default: true }) readonly writable!: boolean
    @Ref('code') readonly code!: Codemirror
    @Ref('ask') readonly ask!: HTMLButtonElement

    text = ''
    /** text on the printer when it was last read or written; null while it is loading */
    saved: string | null = null
    failed = false
    busy = false
    words = ''
    line = 1
    /** what to do once the question about the changes is answered */
    next: (() => void) | null = null

    get extension(): string {
        return this.path.split('.').pop()?.toLowerCase() ?? ''
    }

    get changed(): boolean {
        return this.saved !== null && this.text !== this.saved
    }

    get stateText(): string {
        if (!this.writable) return 'lecture seule'
        return this.changed ? 'modifié, pas enregistré' : 'enregistré'
    }

    get restartable(): boolean {
        return this.extension === 'cfg' || this.path === 'moonraker.conf'
    }

    get footText(): string {
        if (this.printerIsPrinting && this.restartable) return 'Redémarrer attendra la fin de l’impression.'
        return `Une copie de l’ancienne version va dans « ${BACKUP_DIR} ».`
    }

    get sections(): OutlineItem[] {
        return ['cfg', 'conf'].includes(this.extension) ? outline(this.text) : []
    }

    get currentSection(): number {
        return this.sections.filter((section) => section.line <= this.line).pop()?.line ?? 0
    }

    get hits(): number[] {
        return findLines(this.text, this.words)
    }

    get hitsText(): string {
        if (!this.words.trim()) return ''
        const n = this.hits.length
        return n ? `${n} trouvé${n > 1 ? 's' : ''}, Entrée pour le suivant` : 'rien trouvé'
    }

    get url(): string {
        return `${this.apiUrl}/server/files/config/${escapePath(this.path)}?${Date.now()}`
    }

    @Watch('changed')
    onChanged(changed: boolean): void {
        tetrisBus.unsaved = changed
        if (changed) window.addEventListener('beforeunload', windowBeforeUnloadFunction)
        else window.removeEventListener('beforeunload', windowBeforeUnloadFunction)
    }

    async mounted(): Promise<void> {
        this.$root.$on('tetris-leaving', this.leave)
        try {
            this.text = this.saved = await this.read()
        } catch (e) {
            this.failed = true
            window.console.error(`[Tetris] "${this.path}" not read`, e)
        }
    }

    beforeDestroy(): void {
        this.$root.$off('tetris-leaving', this.leave)
        window.removeEventListener('beforeunload', windowBeforeUnloadFunction)
        tetrisBus.unsaved = false
    }

    async read(): Promise<string> {
        const response = await axios.get<Blob>(this.url, { responseType: 'blob' })
        return response.data.text()
    }

    nextHit(): void {
        const line = this.hits.find((hit) => hit > this.line) ?? this.hits[0]
        if (!line) return
        this.line = line
        this.code.gotoLine(line)
    }

    leave(next: () => void): void {
        if (!this.changed) {
            next()
            return
        }
        this.next = next
        this.$nextTick(() => this.ask?.focus())
    }

    proceed(): void {
        const next = this.next
        this.text = this.saved ?? ''
        this.next = null
        // the page must know that nothing is left to save before it changes
        this.$nextTick(() => next?.())
    }

    async saveAndLeave(): Promise<void> {
        const next = this.next
        if (!(await this.save(false))) return
        this.next = null
        this.$nextTick(() => next?.())
    }

    async save(restart: boolean): Promise<boolean> {
        if (this.saved === null || this.busy || !this.writable || (!this.changed && !restart)) return false

        this.busy = true
        try {
            const text = this.text
            if (this.changed) {
                const current = await this.read()
                const question =
                    'Ce fichier a changé sur l’imprimante depuis que tu l’as ouvert. Touche encore pour le remplacer.'
                if (current !== this.saved && !this.confirmed('overwrite', question)) return false

                await this.backup()
                await this.upload(text)
                this.saved = text
            }
            if (restart) this.restart()
            this.say(
                restart
                    ? `${this.path} enregistré, redémarrage.`
                    : `${this.path} enregistré.${this.restartable ? ' Il sera lu au prochain redémarrage.' : ''}`
            )
            return true
        } catch (e) {
            window.console.error(`[Tetris] "${this.path}" not saved`, e)
            this.say('Pas enregistré : l’imprimante a refusé. Ton texte est toujours ici.')
            return false
        } finally {
            this.busy = false
        }
    }

    /** shortcut: copies are never cleaned up, add it if « sauvegardes » grows too much */
    async backup(): Promise<void> {
        // refused when the folder already exists: the copy below tells if something is really wrong
        await this.$socket
            .request('server.files.post_directory', { path: `config/${BACKUP_DIR}` })
            .catch(() => undefined)
        await this.$socket.request('server.files.copy', {
            source: `config/${this.path}`,
            dest: `config/${backupPath(this.path, new Date())}`,
        })
    }

    async upload(text: string): Promise<void> {
        const slash = this.path.lastIndexOf('/')
        const form = new FormData()
        form.append('file', new Blob([text], { type: 'text/plain' }), this.path.slice(slash + 1))
        form.append('root', 'config')
        form.append('path', slash > 0 ? this.path.slice(0, slash) : '')
        form.append('checksum', sha256(text))
        await axios.post(`${this.apiUrl}/server/files/upload`, form)
    }

    restart(): void {
        if (this.path === 'moonraker.conf') {
            this.$socket.request('server.restart').catch((e) => window.console.error('[Tetris] server.restart', e))
            return
        }
        this.sendGcode(this.$store.state.gui?.editor?.klipperRestartMethod ?? 'FIRMWARE_RESTART')
    }
}
</script>
