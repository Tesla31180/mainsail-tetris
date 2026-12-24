<template>
    <tetris-editor v-if="opened" :key="opened.path" :path="opened.path" :writable="opened.writable" @close="close" />
    <div v-else class="t-col">
        <nav class="t-path" aria-label="Dossier ouvert">
            <button v-for="step in steps" :key="step.dir" :aria-current="step.dir === dir" @click="enter(step.dir)">
                {{ step.label }}
            </button>
        </nav>
        <div class="t-results">
            <div v-for="item in rows" :key="item.path" class="t-file">
                <button class="t-result" @click="touch(item)">
                    <b>
                        <v-icon v-if="item.isDirectory" size="20" color="currentColor">{{ mdiFolderOutline }}</v-icon>
                        {{ item.name }}
                    </b>
                    <span class="soft">{{ item.hint }}</span>
                </button>
                <button class="act act--small" :aria-label="`Exporter ${item.name}`" @click="exportRow(item)">
                    Exporter
                </button>
                <button
                    class="act act--small"
                    :aria-label="`Autres actions pour ${item.name}`"
                    :aria-expanded="acting === item.path ? 'true' : 'false'"
                    :disabled="!item.writable"
                    @click="acting = acting === item.path ? '' : item.path">
                    ⋯
                </button>
                <div v-if="acting === item.path" class="t-row t-file__more">
                    <template v-if="!item.needed">
                        <button class="act act--small" @click="ask('rename', item)">Renommer</button>
                        <button
                            v-for="target in item.isDirectory ? [] : targets"
                            :key="target.dir"
                            class="act act--small"
                            @click="move(item, target.dir)">
                            Vers {{ target.label }}
                        </button>
                    </template>
                    <button v-if="!item.isDirectory" class="act act--small" @click="ask('duplicate', item)">
                        Dupliquer
                    </button>
                    <button v-if="!item.needed" class="act act--small act--danger" @click="remove(item)">
                        {{ confirming === item.path ? 'Confirmer' : 'Supprimer' }}
                    </button>
                    <span v-else class="note">L’imprimante a besoin de ce nom pour démarrer.</span>
                </div>
            </div>
        </div>
        <div v-if="!rows.length" class="empty">Ce dossier est vide.</div>
        <button v-if="oldCopies" class="t-link" @click="showCopies = !showCopies">
            {{ showCopies ? 'Cacher' : 'Voir' }} les anciennes copies de Klipper ({{ oldCopies }})
        </button>
        <div class="t-row">
            <button class="act" @click="ask('file')">Nouveau fichier</button>
            <button class="act" @click="ask('folder')">Nouveau dossier</button>
            <button class="act" @click="$refs.upload.click()">Importer</button>
            <button class="act" @click="exportAll">Tout exporter</button>
            <input ref="upload" type="file" multiple hidden @change="importFiles" />
        </div>
        <p class="note">
            Touche un fichier pour l’ouvrir. Une copie part dans « sauvegardes » avant chaque enregistrement ou
            suppression.
        </p>
        <tetris-prompt
            :value="question !== null"
            :title="question ? question.title : ''"
            :initial="question ? question.initial : ''"
            :ok-label="question ? question.ok : ''"
            @input="question = null"
            @confirm="answer" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import { mdiFolderOutline } from '@mdi/js'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisPrompt from '@/components/tetris/TetrisPrompt.vue'
import TetrisEditor from '@/components/tetris/views/TetrisEditor.vue'
import { BACKUP_DIR, keepCopy, NEEDED } from '@/components/tetris/editor'
import { tetrisBus } from '@/components/tetris/layout'
import { escapePath } from '@/plugins/helpers'
import { CONFIG_ROOT } from '@/store/files/helpers'
import { joinPath, splitPath } from '@/store/files/helpers'
import { FileStateDirectoryListing, FileStateFile } from '@/store/files/types'

/** other files cannot be read in the editor: they are only exported */
const TEXT = /(^[^.]+|\.(cfg|conf|json|ini|txt|md|py|sh|log|bkp|css|ya?ml))$/i
const KLIPPER_COPY = /^printer-\d{8}_\d{6}\.cfg$/
/** archive that Moonraker writes for « Tout exporter » */
const ARCHIVE = 'config-tetris.zip'

interface Row {
    /** inside config/ */
    path: string
    name: string
    isDirectory: boolean
    writable: boolean
    needed: boolean
    hint: string
}

type Asked = 'file' | 'folder' | 'rename' | 'duplicate'

/** Fichiers › Configuration: the folders and files of config/, opened in the page */
@Component({ components: { TetrisEditor, TetrisPrompt } })
export default class TetrisConfigFiles extends Mixins(TetrisMixin) {
    mdiFolderOutline = mdiFolderOutline

    opened: { path: string; writable: boolean } | null = null
    /** folder shown, inside config/ */
    dir = ''
    /** row whose other actions are shown */
    acting = ''
    showCopies = false
    question: { kind: Asked; row: Row | null; title: string; initial: string; ok: string } | null = null

    listing(dir: string): FileStateFile[] {
        const found: FileStateDirectoryListing | null = this.$store.getters['files/getDirectory'](
            joinPath(CONFIG_ROOT, dir)
        )
        return (found?.items ?? []).filter((item) => !item.filename.startsWith('.') && item.filename !== ARCHIVE)
    }

    get rows(): Row[] {
        return this.listing(this.dir)
            .filter((item) => this.showCopies || !this.isOldCopy(item))
            .map((item) => {
                const path = joinPath(this.dir, item.filename)
                return {
                    path,
                    name: item.filename,
                    isDirectory: item.isDirectory,
                    writable: item.permissions.includes('w'),
                    needed: NEEDED.test(path),
                    hint: item.isDirectory
                        ? 'dossier'
                        : `modifié le ${new Date(item.modified).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`,
                }
            })
            .sort(
                (a, b) =>
                    Number(b.isDirectory) - Number(a.isDirectory) ||
                    Number(b.path === 'printer.cfg') - Number(a.path === 'printer.cfg') ||
                    a.name.localeCompare(b.name)
            )
    }

    /** copies that SAVE_CONFIG leaves next to printer.cfg */
    isOldCopy(item: FileStateFile): boolean {
        return this.dir === '' && KLIPPER_COPY.test(item.filename)
    }

    get oldCopies(): number {
        return this.listing(this.dir).filter(this.isOldCopy).length
    }

    get steps(): { dir: string; label: string }[] {
        const parts = this.dir ? this.dir.split('/') : []
        return [
            { dir: '', label: CONFIG_ROOT },
            ...parts.map((label, i) => ({ dir: parts.slice(0, i + 1).join('/'), label })),
        ]
    }

    /** where a file can go from here: up, or in one of the folders shown */
    get targets(): { dir: string; label: string }[] {
        const up = this.dir ? [{ dir: splitPath(this.dir).dir, label: 'le dossier au-dessus' }] : []
        const folders = this.rows.filter((row) => row.isDirectory && row.path !== BACKUP_DIR)
        return [...up, ...folders.map((row) => ({ dir: row.path, label: row.name }))]
    }

    mounted(): void {
        this.enter('')
    }

    beforeDestroy(): void {
        tetrisBus.editing = false
    }

    enter(dir: string): void {
        this.dir = dir
        this.acting = ''
        this.$store.dispatch('files/openDirectory', joinPath(CONFIG_ROOT, dir))
    }

    touch(row: Row): void {
        if (row.isDirectory) this.enter(row.path)
        else if (TEXT.test(row.name)) this.show(row.path, row.writable)
        else this.exportRow(row)
    }

    show(path: string, writable = true): void {
        this.opened = { path, writable }
        tetrisBus.editing = true
    }

    close(): void {
        this.opened = null
        tetrisBus.editing = false
    }

    exportRow(row: Row): void {
        const path = joinPath(CONFIG_ROOT, row.path)
        if (row.isDirectory) this.zip([], [path])
        else window.open(`${this.apiUrl}/server/files/${escapePath(path)}`)
    }

    exportAll(): void {
        // item by item: the whole folder would put the previous archive in the new one
        const items = this.listing('')
        const paths = (folders: boolean) =>
            items.filter((item) => item.isDirectory === folders).map((item) => joinPath(CONFIG_ROOT, item.filename))
        this.zip(paths(false), paths(true))
    }

    zip(files: string[], directories: string[]): void {
        this.$store.dispatch('files/downloadZip', { files, directories, dest: joinPath(CONFIG_ROOT, ARCHIVE) })
    }

    ask(kind: Asked, row: Row | null = null): void {
        const title = {
            file: 'Nom du nouveau fichier',
            folder: 'Nom du nouveau dossier',
            rename: 'Nouveau nom',
            duplicate: 'Nom de la copie',
        }[kind]
        const initial = kind === 'rename' ? (row?.name ?? '') : ''
        this.question = { kind, row, title, initial, ok: kind === 'rename' ? 'Renommer' : 'Créer' }
    }

    async answer(text: string): Promise<void> {
        if (!this.question) return
        const { kind, row } = this.question
        const isFile = kind !== 'folder' && !row?.isDirectory
        const name = isFile && !/\.\w+$/.test(text) ? `${text}.cfg` : text
        // Moonraker would replace the other one without a word
        if (this.isTaken(this.dir, name)) return

        const path = joinPath(CONFIG_ROOT, this.dir, name)
        const source = row ? joinPath(CONFIG_ROOT, row.path) : ''
        this.acting = ''
        if (kind === 'folder') await this.$store.dispatch('files/createDirectory', path)
        else if (kind === 'rename') await this.$store.dispatch('files/move', { source, dest: path })
        else if (kind === 'duplicate') await this.$store.dispatch('files/copy', { source, dest: path })
        else if (await this.$store.dispatch('files/createFile', path)) this.show(joinPath(this.dir, name))
    }

    isTaken(dir: string, name: string): boolean {
        const taken = this.listing(dir).some((item) => item.filename === name)
        if (taken) this.say(`${name} existe déjà ici.`)
        return taken
    }

    async move(row: Row, dir: string): Promise<void> {
        // the content of the other folder may not be known yet
        await this.$store.dispatch('files/openDirectory', joinPath(CONFIG_ROOT, dir))
        if (this.isTaken(dir, row.name)) return

        this.acting = ''
        await this.$store.dispatch('files/move', {
            source: joinPath(CONFIG_ROOT, row.path),
            dest: joinPath(CONFIG_ROOT, dir, row.name),
        })
    }

    async remove(row: Row): Promise<void> {
        const inside = row.isDirectory ? ' avec tout ce qu’il contient, sans copie' : ''
        if (!this.confirmed(row.path, `Supprimer ${row.name}${inside} ? Touche encore pour confirmer.`)) return

        const path = joinPath(CONFIG_ROOT, row.path)
        this.acting = ''
        if (row.isDirectory) {
            await this.$store.dispatch('files/deleteDirectory', path)
            return
        }
        if (!row.path.startsWith(`${BACKUP_DIR}/`)) {
            try {
                await keepCopy(row.path)
            } catch (e) {
                window.console.error(`[Tetris] no copy of "${row.path}"`, e)
                this.say('Pas supprimé : la copie de sécurité n’a pas pu se faire.')
                return
            }
        }
        await this.$store.dispatch('files/deleteFile', { path })
    }

    async importFiles(event: Event): Promise<void> {
        const input = event.target as HTMLInputElement
        const files = [...(input.files ?? [])]
        input.value = ''
        const names = this.listing(this.dir).map((item) => item.filename)
        const known = files.filter((file) => names.includes(file.name)).map((file) => file.name)
        const question = `${known.join(', ')} existe déjà. Importe encore une fois pour remplacer.`
        if (known.length && !this.confirmed('import', question)) return

        // a replaced file keeps a copy too
        try {
            for (const name of known) await keepCopy(joinPath(this.dir, name))
        } catch (e) {
            window.console.error('[Tetris] no copy before the import', e)
            this.say('Pas importé : la copie de sécurité n’a pas pu se faire.')
            return
        }
        await this.$store.dispatch('files/uploadFiles', {
            files: files.map((file) => ({ file, path: this.dir, root: CONFIG_ROOT })),
        })
    }
}
</script>
