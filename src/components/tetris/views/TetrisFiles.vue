<template>
    <tetris-gcodes v-if="compact" />
    <div
        v-else
        class="tetris-files"
        @dragover.prevent="dragOver = true"
        @dragleave.self="dragOver = false"
        @drop.prevent="onDrop">
        <div class="tetris-files__main">
            <div class="t-row tetris-files__toolbar">
                <nav class="tetris-files__crumbs" aria-label="Dossier">
                    <button class="mono tetris-files__crumb" @click="goTo('')">gcodes</button>
                    <template v-for="(crumb, index) in crumbs">
                        <span :key="'s' + index" class="mono">/</span>
                        <button :key="'c' + index" class="mono tetris-files__crumb" @click="goTo(crumb.path)">
                            {{ crumb.name }}
                        </button>
                    </template>
                </nav>
                <span class="tetris-files__spacer" />
                <input
                    v-model="search"
                    class="field tetris-files__search"
                    placeholder="Chercher…"
                    aria-label="Chercher un fichier" />
                <button class="act act--small" @click="pickUpload">↑ Téléverser</button>
                <button class="act act--small" @click="newFolder">+ Dossier</button>
                <button class="chip" :title="'Trier'" @click="cycleSort">Trier : {{ sortLabel }}</button>
                <input ref="upload" type="file" accept=".gcode,.g,.gco,.ufp,.nc" multiple hidden @change="onPicked" />
            </div>
            <div class="tetris-files__table scroll">
                <table class="tbl">
                    <thead>
                        <tr>
                            <th>Nom</th>
                            <th>Durée</th>
                            <th>Filament</th>
                            <th>Couche</th>
                            <th>Modifié</th>
                            <th>État</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="path !== ''" @click="goUp">
                            <td colspan="6">
                                <span class="tetris-files__name">
                                    <span class="tetris-files__icon">↰</span>
                                    Dossier parent
                                </span>
                            </td>
                        </tr>
                        <tr
                            v-for="file in shownFiles"
                            :key="file.full_filename"
                            :class="{ sel: selected && selected.full_filename === file.full_filename }"
                            @click="select(file)"
                            @dblclick="file.isDirectory ? goTo(file.full_filename) : openStart(file)">
                            <td>
                                <span class="tetris-files__name">
                                    <img
                                        v-if="smallThumb(file)"
                                        class="tetris-files__thumb"
                                        :src="smallThumb(file)"
                                        alt="" />
                                    <span v-else class="tetris-files__icon">{{ file.isDirectory ? '▸' : '◇' }}</span>
                                    {{ displayName(file) }}
                                </span>
                            </td>
                            <td class="dot tetris-files__dur">{{ file.isDirectory ? '' : duration(file) }}</td>
                            <td>{{ file.isDirectory ? '' : filament(file) }}</td>
                            <td>{{ file.layer_height ? formatLayer(file.layer_height) : '' }}</td>
                            <td class="note">{{ modified(file) }}</td>
                            <td>
                                <span class="mono" :style="{ color: tagColor(file) }">{{ tag(file) }}</span>
                            </td>
                        </tr>
                        <tr v-if="!shownFiles.length">
                            <td colspan="6" class="empty">
                                {{ search ? 'Aucun fichier ne correspond.' : 'Dossier vide.' }}
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <div class="tetris-files__drop" :class="{ 'tetris-files__drop--on': dragOver }">
                Dépose des .gcode ici pour les téléverser dans « {{ path || 'gcodes' }} »
            </div>
            <div class="note">{{ diskText }}</div>
        </div>

        <aside class="card tetris-files__detail">
            <template v-if="selected && !selected.isDirectory">
                <div class="tetris-files__preview">
                    <img v-if="bigThumb(selected)" :src="bigThumb(selected)" alt="" />
                    <span v-else class="mono">pas d’aperçu</span>
                </div>
                <div class="big tetris-files__title">{{ displayName(selected) }}</div>
                <div class="note">{{ selected.filename }} · {{ formatSize(selected.size) }}</div>
                <div class="tetris-files__meta">
                    <div v-for="item in meta" :key="item.label">
                        <div class="mono">{{ item.label }}</div>
                        <div class="tetris-files__meta-value">{{ item.value }}</div>
                    </div>
                </div>
                <button class="act act--primary" :disabled="printerIsPrinting" @click="openStart(selected)">
                    Imprimer
                    <span class="mono">{{ printerIsPrinting ? 'impression en cours' : 'Entrée' }}</span>
                </button>
                <div class="tetris-files__buttons">
                    <button class="act act--small" @click="openViewer(selected)">Visionneuse</button>
                    <button class="act act--small" @click="rename(selected)">Renommer</button>
                    <button class="act act--small" @click="download(selected)">Télécharger</button>
                    <button
                        class="act act--small act--danger"
                        :class="{ 'act--confirm': deleteArmed }"
                        :disabled="isCurrent(selected)"
                        @click="remove(selected)">
                        {{ deleteArmed ? 'Confirmer ?' : 'Supprimer' }}
                    </button>
                </div>
            </template>
            <template v-else-if="selected && selected.isDirectory">
                <div class="big tetris-files__title">{{ selected.filename }}</div>
                <div class="note">Dossier</div>
                <button class="act act--primary" @click="goTo(selected.full_filename)">Ouvrir</button>
                <div class="tetris-files__buttons">
                    <button class="act act--small" @click="rename(selected)">Renommer</button>
                    <button
                        class="act act--small act--danger"
                        :class="{ 'act--confirm': deleteArmed }"
                        @click="remove(selected)">
                        {{ deleteArmed ? 'Confirmer ?' : 'Supprimer' }}
                    </button>
                </div>
            </template>
            <div v-else class="empty">Choisis un fichier pour voir ses détails. Double-clic : imprimer.</div>
        </aside>

        <tetris-start-dialog v-model="showStart" :file="startFile" />
        <tetris-prompt
            v-model="prompt.open"
            :title="prompt.title"
            :initial="prompt.initial"
            :ok-label="prompt.ok"
            @confirm="onPromptConfirm" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisGcodes from '@/components/tetris/views/TetrisGcodes.vue'
import TetrisStartDialog from '@/components/tetris/views/TetrisStartDialog.vue'
import TetrisPrompt from '@/components/tetris/TetrisPrompt.vue'
import { FileStateGcodefile } from '@/store/files/types'
import { escapePath, formatFilesize } from '@/plugins/helpers'
import { tetrisBus } from '@/components/tetris/layout'
import { formatDuration, formatNumber, MUTED, ORANGE, YELLOW } from '@/components/tetris/helpers'

const CONFIRM_TIMEOUT = 4000
const SMALL_THUMB_MAX = 64
type SortMode = 'recent' | 'name' | 'duration'
const SORT_LABELS: Record<SortMode, string> = { recent: 'récents', name: 'nom', duration: 'durée' }

/** Fichiers › G-codes: the whole gcode manager (folders, upload, start, viewer, rename, delete) */
@Component({
    components: { TetrisGcodes, TetrisStartDialog, TetrisPrompt },
})
export default class TetrisFiles extends Mixins(TetrisMixin) {
    @Prop({ type: Boolean, default: false }) readonly compact!: boolean

    @Ref('upload') readonly uploadInput!: HTMLInputElement

    path = ''
    search = ''
    sort: SortMode = 'recent'
    selectedName: string | null = null
    deleteArmed = false
    deleteTimer: ReturnType<typeof setTimeout> | null = null
    dragOver = false
    showStart = false
    startFile: FileStateGcodefile | null = null
    prompt: { open: boolean; title: string; initial: string; ok: string; target: FileStateGcodefile | null } = {
        open: false,
        title: '',
        initial: '',
        ok: '',
        target: null,
    }

    get files(): FileStateGcodefile[] {
        return this.$store.getters['files/getGcodeFiles'](this.path) ?? []
    }

    get shownFiles(): FileStateGcodefile[] {
        const search = this.search.trim().toLowerCase()
        const list = this.files.filter((file) => file.filename !== 'thumbs' && !file.filename.startsWith('.'))
        const filtered = search ? list.filter((file) => file.filename.toLowerCase().includes(search)) : list

        const compare = (a: FileStateGcodefile, b: FileStateGcodefile): number => {
            if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
            if (this.sort === 'name') return a.filename.localeCompare(b.filename)
            if (this.sort === 'duration') return (b.estimated_time ?? 0) - (a.estimated_time ?? 0)
            return b.modified.getTime() - a.modified.getTime()
        }

        return [...filtered].sort(compare)
    }

    get selected(): FileStateGcodefile | null {
        return this.files.find((file) => file.full_filename === this.selectedName) ?? null
    }

    get crumbs(): { name: string; path: string }[] {
        const parts = this.path.split('/').filter(Boolean)
        return parts.map((name, index) => ({ name, path: parts.slice(0, index + 1).join('/') }))
    }

    get sortLabel(): string {
        return SORT_LABELS[this.sort]
    }

    get diskText(): string {
        const listing = this.$store.getters['files/getDirectory'](this.path ? `gcodes/${this.path}` : 'gcodes')
        const usage = listing?.disk_usage
        const count = this.files.filter((file) => !file.isDirectory).length
        if (!usage) return `${count} fichier(s)`

        return `Disque du Pi : ${formatFilesize(usage.free)} libres sur ${formatFilesize(usage.total)} · ${count} fichier(s)`
    }

    get meta(): { label: string; value: string }[] {
        const file = this.selected
        if (!file) return []

        const items = [
            { label: 'Durée estimée', value: this.duration(file) },
            { label: 'Filament', value: this.filament(file) },
            { label: 'Couche', value: file.layer_height ? this.formatLayer(file.layer_height) : '' },
            { label: 'Hauteur', value: file.object_height ? `${formatNumber(file.object_height, 1)} mm` : '' },
            { label: 'Trancheur', value: [file.slicer, file.slicer_version].filter(Boolean).join(' ') },
            { label: 'Imprimé', value: file.count_printed ? `${file.count_printed} fois` : 'jamais' },
        ]

        return items.filter((item) => item.value)
    }

    @Watch('path', { immediate: true })
    onPathChanged(path: string): void {
        const full = path ? `gcodes/${path}` : 'gcodes'
        if (!this.$store.getters['files/isDirectoryLoaded'](full)) this.$store.dispatch('files/loadDirectory', full)
        this.selectedName = null
    }

    beforeDestroy(): void {
        if (this.deleteTimer) clearTimeout(this.deleteTimer)
    }

    isCurrent(file: FileStateGcodefile): boolean {
        return this.printerIsPrinting && file.full_filename === this.$store.state.printer.print_stats?.filename
    }

    displayName(file: FileStateGcodefile): string {
        return file.filename.replace(/\.gcode$/i, '')
    }

    duration(file: FileStateGcodefile): string {
        return file.estimated_time ? formatDuration(file.estimated_time) : ''
    }

    filament(file: FileStateGcodefile): string {
        const type = (file.filament_type ?? '').split(';')[0]
        const weight = file.filament_weight_total ? `${formatNumber(file.filament_weight_total)} g` : ''
        return [type, weight].filter(Boolean).join(' · ')
    }

    formatLayer(value: number): string {
        return `${formatNumber(value, 2)} mm`
    }

    formatSize(size: number): string {
        return formatFilesize(size)
    }

    modified(file: FileStateGcodefile): string {
        return file.modified.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
    }

    tag(file: FileStateGcodefile): string {
        if (file.isDirectory) return 'dossier'
        if (this.isCurrent(file)) return 'en cours'
        if (file.count_printed > 0)
            return file.last_status === 'completed' ? `imprimé ${file.count_printed}×` : 'à refaire'

        return 'nouveau'
    }

    tagColor(file: FileStateGcodefile): string {
        if (this.isCurrent(file) || this.tag(file) === 'nouveau') return YELLOW
        if (this.tag(file) === 'à refaire') return ORANGE

        return MUTED
    }

    thumbUrl(file: FileStateGcodefile, big: boolean): string {
        const thumbs = [...(file.thumbnails ?? [])].sort((a, b) => (big ? b.width - a.width : a.width - b.width))
        const thumb = big ? thumbs[0] : (thumbs.find((t) => t.width <= SMALL_THUMB_MAX) ?? thumbs[0])
        if (!thumb?.relative_path) return ''

        const dir = file.full_filename.includes('/')
            ? file.full_filename.slice(0, file.full_filename.lastIndexOf('/') + 1)
            : ''
        return `${this.apiUrl}/server/files/gcodes/${escapePath(dir + thumb.relative_path)}?timestamp=${file.modified.getTime()}`
    }

    smallThumb(file: FileStateGcodefile): string {
        return file.isDirectory ? '' : this.thumbUrl(file, false)
    }

    bigThumb(file: FileStateGcodefile): string {
        return this.thumbUrl(file, true)
    }

    select(file: FileStateGcodefile): void {
        this.selectedName = file.full_filename
        this.deleteArmed = false
        if (!file.isDirectory && !file.hasMetadata) this.$store.dispatch('files/fetchMetadata', file.full_filename)
    }

    goTo(path: string): void {
        this.path = path
    }

    goUp(): void {
        this.path = this.path.split('/').slice(0, -1).join('/')
    }

    cycleSort(): void {
        const modes: SortMode[] = ['recent', 'name', 'duration']
        this.sort = modes[(modes.indexOf(this.sort) + 1) % modes.length]
    }

    openStart(file: FileStateGcodefile): void {
        if (file.isDirectory || this.printerIsPrinting) return

        this.startFile = file
        this.showStart = true
    }

    openViewer(file: FileStateGcodefile): void {
        tetrisBus.viewerFile = file.full_filename
        this.$root.$emit('tetris-open', { rubrique: 'fichiers', sub: 'visionneuse' })
    }

    download(file: FileStateGcodefile): void {
        window.open(`${this.apiUrl}/server/files/gcodes/${escapePath(file.full_filename)}`)
    }

    rename(file: FileStateGcodefile): void {
        this.prompt = { open: true, title: 'Renommer', initial: file.filename, ok: 'Renommer', target: file }
    }

    newFolder(): void {
        this.prompt = { open: true, title: 'Nouveau dossier', initial: '', ok: 'Créer', target: null }
    }

    async onPromptConfirm(name: string): Promise<void> {
        const file = this.prompt.target
        if (!file) {
            await this.$store.dispatch('files/createDirectory', `gcodes/${this.path ? this.path + '/' : ''}${name}`)
            return
        }

        const dir = file.full_filename.slice(0, file.full_filename.length - file.filename.length)
        const ok = await this.$store.dispatch('files/move', {
            source: `gcodes/${file.full_filename}`,
            dest: `gcodes/${dir}${name}`,
        })
        if (ok) this.selectedName = `${dir}${name}`
    }

    async remove(file: FileStateGcodefile): Promise<void> {
        if (!this.deleteArmed) {
            this.deleteArmed = true
            this.deleteTimer = setTimeout(() => (this.deleteArmed = false), CONFIRM_TIMEOUT)
            return
        }

        this.deleteArmed = false
        const action = file.isDirectory ? 'files/deleteDirectory' : 'files/deleteFile'
        const payload = file.isDirectory ? `gcodes/${file.full_filename}` : { path: `gcodes/${file.full_filename}` }
        const ok = await this.$store.dispatch(action, payload)
        if (ok) this.selectedName = null
    }

    pickUpload(): void {
        this.uploadInput?.click()
    }

    onPicked(event: Event): void {
        const input = event.target as HTMLInputElement
        this.upload(Array.from(input.files ?? []))
        input.value = ''
    }

    onDrop(event: DragEvent): void {
        this.dragOver = false
        this.upload(Array.from(event.dataTransfer?.files ?? []))
    }

    async upload(files: File[]): Promise<void> {
        if (!files.length) return

        await this.$store.dispatch('files/uploadFiles', {
            files: files.map((file) => ({ file, root: 'gcodes', path: this.path })),
        })
    }
}
</script>

<style scoped>
.tetris-files {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: 18px;
    height: 100%;
    min-height: 0;
}

.tetris-files__main {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    min-height: 0;
}

.tetris-files__toolbar {
    flex-wrap: wrap;
}

.tetris-files__crumbs {
    display: flex;
    gap: 6px;
    align-items: center;
}

.tetris-files__crumb {
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    color: #ffb01f !important;
}

.tetris-files__spacer {
    flex: 1;
}

.tetris-files__search {
    height: 36px;
    width: 220px;
    font-family: 'Urbanist Variable', sans-serif;
}

.tetris-files__table {
    flex: 1;
    min-height: 0;
    overflow: auto;
    border-radius: 16px;
    border: 1px solid rgba(243, 235, 221, 0.07);
}

.tetris-files__name {
    display: flex;
    align-items: center;
    gap: 12px;
    font-weight: 600;
}

.tetris-files__thumb {
    width: 36px;
    height: 36px;
    border-radius: 8px;
    object-fit: contain;
    background: rgba(5, 4, 2, 0.6);
}

.tetris-files__icon {
    width: 36px;
    height: 36px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    background: rgba(5, 4, 2, 0.6);
    color: #ffb01f;
}

.tetris-files__dur {
    font-size: 17px;
    white-space: nowrap;
}

.tetris-files__drop {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 54px;
    border-radius: 16px;
    border: 1px dashed rgba(255, 176, 31, 0.35);
    color: #a89b85;
    font-size: 13px;
    transition: background 0.25s;
}

.tetris-files__drop--on {
    background: rgba(255, 176, 31, 0.1);
    color: #f3ebdd;
}

.tetris-files__detail {
    display: flex;
    flex-direction: column;
    gap: 12px;
    overflow-y: auto;
}

.tetris-files__preview {
    height: 160px;
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(circle at 50% 40%, rgba(255, 176, 31, 0.08), rgba(5, 4, 2, 0.6));
}

.tetris-files__preview img {
    max-width: 90%;
    max-height: 150px;
}

.tetris-files__title {
    font-size: 24px;
    text-transform: uppercase;
    word-break: break-word;
}

.tetris-files__meta {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
}

.tetris-files__meta .mono {
    font-size: 9.5px;
}

.tetris-files__meta-value {
    font-weight: 600;
    margin-top: 3px;
}

.tetris-files__buttons {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
}
</style>
