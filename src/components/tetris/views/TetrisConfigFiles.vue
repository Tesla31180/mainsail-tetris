<template>
    <div>
        <div class="scroll tetris-config__list">
            <button v-for="file in files" :key="file.path" class="act tetris-config__row" @click="open(file)">
                <span class="tetris-config__names">
                    <span>{{ file.path }}</span>
                    <span class="mono tetris-config__hint">{{ file.hint }}</span>
                </span>
                <span class="mono">ouvrir</span>
            </button>
            <div v-if="!files.length" class="empty">Aucun fichier de configuration chargé.</div>
        </div>
        <p class="note tetris-config__note">
            L’éditeur de Mainsail s’ouvre par-dessus. Pour les autres dossiers (logs, sauvegardes) : Machine › Système ›
            Mainsail classique.
        </p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { FileStateDirectoryListing, FileStateFile } from '@/store/files/types'

const CONFIG_ROOT = 'config'
const CONFIG_EXTENSIONS = /\.(cfg|conf|json|ini|txt|md|py|sh)$/i

interface ConfigRow {
    path: string
    dir: string
    file: FileStateFile
    hint: string
}

/** Fichiers › Configuration: config files (root and first-level folders), opened in the Mainsail editor */
@Component
export default class TetrisConfigFiles extends Mixins(TetrisMixin) {
    get subDirectories(): string[] {
        const root: FileStateDirectoryListing | null = this.$store.getters['files/getDirectory'](CONFIG_ROOT)

        return (root?.items ?? [])
            .filter((item) => item.isDirectory && !item.filename.startsWith('.'))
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

    open(row: ConfigRow): void {
        this.$store.dispatch('editor/openFile', {
            root: CONFIG_ROOT,
            path: row.dir,
            filename: row.file.filename,
            size: row.file.size,
            permissions: row.file.permissions,
        })
    }
}
</script>

<style scoped>
.tetris-config__list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 320px;
    padding-right: 4px;
}

.tetris-config__row {
    flex: none;
    min-height: 52px;
}

.tetris-config__names {
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.tetris-config__hint {
    font-size: 10px;
}

.tetris-config__note {
    margin: 10px 0 0;
}
</style>
