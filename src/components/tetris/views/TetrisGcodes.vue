<template>
    <div>
        <input
            v-model="search"
            class="field tetris-files__search"
            placeholder="Chercher un fichier…"
            aria-label="Chercher" />
        <div class="scroll tetris-files__list">
            <button
                v-for="file in shownFiles"
                :key="file.full_filename"
                class="act tetris-files__row"
                :disabled="printerIsPrinting && !isCurrent(file)"
                @click="open(file)">
                <span class="tetris-files__names">
                    <span>{{ displayName(file) }}</span>
                    <span class="mono tetris-files__hint">{{ fileHint(file) }}</span>
                </span>
                <span class="mono" :style="{ color: isCurrent(file) ? '#D4FF00' : '#9C9B8C' }">
                    {{ fileTag(file) }}
                </span>
            </button>
            <div v-if="!shownFiles.length" class="empty">{{ emptyText }}</div>
        </div>
        <p v-if="printerIsPrinting" class="note tetris-files__note">Impression en cours : lancement désactivé.</p>
        <start-print-dialog
            v-if="activeFile"
            v-model="showStartPrintDialog"
            :file="activeFile"
            :current-path="activePath" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import StartPrintDialog from '@/components/dialogs/StartPrintDialog.vue'
import { FileStateGcodefile } from '@/store/files/types'
import { formatDuration } from '@/components/tetris/helpers'

const MAX_FILES = 40

/** Fichiers › G-codes: newest files first, a click opens the start dialog of Mainsail */
@Component({
    components: { StartPrintDialog },
})
export default class TetrisGcodes extends Mixins(TetrisMixin) {
    search = ''
    showStartPrintDialog = false
    activeFile: FileStateGcodefile | null = null

    get files(): FileStateGcodefile[] {
        const files: FileStateGcodefile[] = this.$store.getters['files/allGcodeFiles'] ?? []

        return [...files].sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime())
    }

    get shownFiles(): FileStateGcodefile[] {
        const search = this.search.trim().toLowerCase()
        const files = search
            ? this.files.filter((file) => file.full_filename.toLowerCase().includes(search))
            : this.files

        return files.slice(0, MAX_FILES)
    }

    get emptyText(): string {
        return this.search ? 'Aucun fichier ne correspond.' : 'Aucun G-code sur l’imprimante.'
    }

    get currentFile(): string {
        return this.$store.state.printer.print_stats?.filename ?? ''
    }

    get activePath(): string {
        const path = this.activeFile?.full_filename ?? ''
        return path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''
    }

    isCurrent(file: FileStateGcodefile): boolean {
        return this.printerIsPrinting && file.full_filename === this.currentFile
    }

    displayName(file: FileStateGcodefile): string {
        return file.full_filename.replace(/\.gcode$/i, '')
    }

    fileHint(file: FileStateGcodefile): string {
        const parts: string[] = []
        if (file.estimated_time) parts.push(formatDuration(file.estimated_time))
        if (file.filament_type) parts.push(file.filament_type.split(';')[0])
        if (!parts.length) parts.push(new Date(file.modified).toLocaleDateString('fr-FR'))

        return parts.join(' · ')
    }

    fileTag(file: FileStateGcodefile): string {
        if (this.isCurrent(file)) return 'en cours'
        if (file.count_printed > 0)
            return file.last_status === 'completed' ? `imprimé ${file.count_printed}×` : 'à refaire'

        return 'nouveau'
    }

    open(file: FileStateGcodefile): void {
        if (this.isCurrent(file)) return

        this.activeFile = file
        this.showStartPrintDialog = true
    }
}
</script>

<style scoped>
.tetris-files__search {
    width: 100%;
    height: 40px;
    margin-bottom: 10px;
    font-family: 'Urbanist Variable', sans-serif;
}

.tetris-files__list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 300px;
    padding-right: 4px;
}

.tetris-files__row {
    flex: none;
    min-height: 54px;
}

.tetris-files__names {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.tetris-files__names > span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.tetris-files__hint {
    font-size: 10px;
}

.tetris-files__note {
    margin: 10px 0 0;
}
</style>
