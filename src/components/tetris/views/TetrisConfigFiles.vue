<template>
    <tetris-editor v-if="opened" :key="opened.path" :path="opened.path" :writable="opened.writable" @close="close" />
    <div v-else class="t-col">
        <p class="note">Touche un fichier pour l’ouvrir en grand. Une copie est gardée avant chaque enregistrement.</p>
        <div class="t-results">
            <button v-for="file in files" :key="file.path" class="t-result" @click="open(file)">
                <b>{{ file.path }}</b>
                <span class="soft">modifié le {{ file.hint }}</span>
            </button>
        </div>
        <div v-if="!files.length" class="empty">Aucun fichier de configuration.</div>
        <div class="t-row">
            <button class="act" @click="naming = true">Nouveau fichier</button>
            <button class="act" @click="$refs.upload.click()">Importer</button>
            <button class="act" :disabled="!files.length" @click="backupAll">Tout télécharger</button>
            <input ref="upload" type="file" multiple hidden @change="importFiles" />
        </div>
        <tetris-prompt v-model="naming" title="Nom du nouveau fichier" ok-label="Créer" @confirm="create" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisPrompt from '@/components/tetris/TetrisPrompt.vue'
import TetrisEditor from '@/components/tetris/views/TetrisEditor.vue'
import { BACKUP_DIR } from '@/components/tetris/editor'
import { tetrisBus } from '@/components/tetris/layout'
import { FileStateDirectoryListing, FileStateFile } from '@/store/files/types'

const CONFIG_ROOT = 'config'
const CONFIG_EXTENSIONS = /\.(cfg|conf|json|ini|txt|md|py|sh)$/i

interface ConfigRow {
    path: string
    dir: string
    file: FileStateFile
    hint: string
}

/** Fichiers › Configuration: config files (root and first-level folders), opened in the page */
@Component({ components: { TetrisEditor, TetrisPrompt } })
export default class TetrisConfigFiles extends Mixins(TetrisMixin) {
    opened: { path: string; writable: boolean } | null = null
    naming = false

    get subDirectories(): string[] {
        const root: FileStateDirectoryListing | null = this.$store.getters['files/getDirectory'](CONFIG_ROOT)

        return (root?.items ?? [])
            .filter((item) => item.isDirectory && !item.filename.startsWith('.') && item.filename !== BACKUP_DIR)
            .map((item) => item.filename)
    }

    get files(): ConfigRow[] {
        const rows: ConfigRow[] = []

        for (const dir of ['', ...this.subDirectories]) {
            const listing: FileStateDirectoryListing | null = this.$store.getters['files/getDirectory'](
                dir ? `${CONFIG_ROOT}/${dir}` : CONFIG_ROOT
            )

            const items = listing?.items ?? []
            items
                .filter((item) => !item.isDirectory && CONFIG_EXTENSIONS.test(item.filename))
                .filter((item) => !item.filename.startsWith('.') && !/^printer-\d{8}_\d{6}\.cfg$/.test(item.filename))
                .forEach((item) =>
                    rows.push({
                        path: dir ? `${dir}/${item.filename}` : item.filename,
                        dir,
                        file: item,
                        hint: new Date(item.modified).toLocaleString('fr-FR', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                        }),
                    })
                )
        }

        const rank = (row: ConfigRow): number => (row.path === 'printer.cfg' ? 0 : row.dir === '' ? 1 : 2)
        return rows.sort((a, b) => rank(a) - rank(b) || a.path.localeCompare(b.path))
    }

    mounted(): void {
        this.subDirectories.forEach((dir) => {
            if (!this.$store.getters['files/isDirectoryLoaded'](`${CONFIG_ROOT}/${dir}`)) {
                this.$store.dispatch('files/loadDirectory', `${CONFIG_ROOT}/${dir}`)
            }
        })
    }

    beforeDestroy(): void {
        tetrisBus.editing = false
    }

    open(row: ConfigRow): void {
        this.show(row.path, row.file.permissions.includes('w'))
    }

    show(path: string, writable = true): void {
        this.opened = { path, writable }
        tetrisBus.editing = true
    }

    close(): void {
        this.opened = null
        tetrisBus.editing = false
    }

    async create(name: string): Promise<void> {
        const filename = /\.\w+$/.test(name) ? name : `${name}.cfg`
        if (this.files.some((file) => file.path === filename)) {
            this.say(`${filename} existe déjà.`)
            return
        }
        await this.upload([new File([''], filename)])
        this.show(filename)
    }

    async importFiles(event: Event): Promise<void> {
        const input = event.target as HTMLInputElement
        const files = [...(input.files ?? [])]
        input.value = ''
        const known = files.filter((file) => this.files.some((row) => row.path === file.name)).map((file) => file.name)
        const question = `${known.join(', ')} existe déjà. Importe encore une fois pour remplacer.`
        if (known.length && !this.confirmed('import', question)) return

        await this.upload(files)
    }

    async upload(files: File[]): Promise<void> {
        await this.$store.dispatch('files/uploadFiles', {
            files: files.map((file) => ({ file, path: '', root: CONFIG_ROOT })),
        })
    }

    async backupAll(): Promise<void> {
        await this.$store.dispatch('files/downloadZip', {
            files: this.files.map((file) => `${CONFIG_ROOT}/${file.path}`),
            directories: [],
            dest: `${CONFIG_ROOT}/config-tetris.zip`,
        })
    }
}
</script>
