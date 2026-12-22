<template>
    <div class="t-col">
        <input
            v-model="search"
            class="field"
            type="search"
            placeholder="Chercher une pièce"
            aria-label="Chercher une pièce" />
        <div class="t-pieces">
            <div v-for="file in shownFiles" :key="file.full_filename" class="t-line">
                <span>
                    <b>{{ displayName(file) }}</b>
                    <span class="soft">{{ fileHint(file) }}</span>
                </span>
                <span v-if="isCurrent(file)" class="t-hot">en cours</span>
                <button v-else class="act" :disabled="printerIsPrinting" @click="openLaunch(file)">Imprimer</button>
            </div>
        </div>
        <div v-if="!shownFiles.length" class="empty">{{ emptyText }}</div>
        <div class="t-row">
            <button class="act" @click="$refs.upload.click()">Ajouter un fichier</button>
            <input ref="upload" type="file" accept=".gcode,.g,.gco,.ufp,.nc" multiple hidden @change="onPicked" />
        </div>
        <p class="note">Ou glisse un G-code n’importe où dans la page.</p>
        <p v-if="printerIsPrinting" class="note">« Imprimer » attend la fin de l’impression en cours.</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { FileStateGcodefile } from '@/store/files/types'
import { getUploadLoadingName } from '@/store/files/helpers'
import { formatDuration } from '@/components/tetris/helpers'

const MAX_FILES = 40

/** Fichiers › À imprimer: newest files first */
@Component
export default class TetrisGcodes extends Mixins(TetrisMixin) {
    search = ''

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

        if (file.count_printed > 0) parts.push(file.last_status === 'completed' ? 'déjà réussie' : 'à refaire')

        return parts.join(', ')
    }

    async onPicked(event: Event): Promise<void> {
        const input = event.target as HTMLInputElement
        const files = [...(input.files ?? [])]
        input.value = ''
        await this.$store.dispatch('files/uploadFiles', {
            files: files.map((file) => ({ file, path: '', root: 'gcodes' })),
            loading: getUploadLoadingName('gcodes'),
        })
    }
}
</script>
