<template>
    <div class="tetris-tl" :class="{ 'tetris-tl--compact': compact }">
        <div v-if="!available" class="empty">
            Le module timelapse de Moonraker n’est pas installé (section [timelapse] absente de moonraker.conf).
        </div>
        <template v-else>
            <section class="tetris-tl__files">
                <div class="t-row tetris-tl__head">
                    <span class="mono">Vidéos · {{ videos.length }}</span>
                    <span class="note">{{ frameText }}</span>
                </div>
                <div class="scroll tetris-tl__list">
                    <div v-for="video in shownVideos" :key="video.filename" class="card tetris-tl__video">
                        <div class="tetris-tl__thumb">
                            <img
                                v-if="video.thumbnail && !brokenThumbs.includes(video.filename)"
                                :src="video.thumbnail"
                                alt=""
                                @error="brokenThumbs.push(video.filename)" />
                            <span v-else class="mono">mp4</span>
                        </div>
                        <div class="tetris-tl__info">
                            <span class="tetris-tl__name">{{ video.filename }}</span>
                            <span class="mono">{{ video.date }} · {{ video.size }}</span>
                        </div>
                        <div class="t-row">
                            <a class="chip" :href="video.url" target="_blank" rel="noopener">▶ Voir</a>
                            <a v-if="!compact" class="chip" :href="video.url" :download="video.filename">↓</a>
                            <button
                                v-if="!compact"
                                class="chip"
                                :class="{ 'chip--danger': armed === video.filename }"
                                @click="remove(video.filename)">
                                {{ armed === video.filename ? 'Confirmer ?' : '×' }}
                            </button>
                        </div>
                    </div>
                    <div v-if="!videos.length" class="empty">Aucune vidéo pour l’instant.</div>
                </div>
            </section>

            <section v-if="!compact" class="tetris-tl__settings">
                <div class="mono tetris-tl__title">Réglages</div>
                <div v-for="toggle in toggles" :key="toggle.key" class="tetris-tl__setting">
                    <span>
                        {{ toggle.label }}
                        <span class="note">{{ toggle.hint }}</span>
                    </span>
                    <button
                        :class="{ 'tetris-toggle': true, 'tetris-toggle--on': settings[toggle.key] }"
                        :disabled="isBlocked(toggle.key)"
                        :aria-pressed="String(!!settings[toggle.key])"
                        :aria-label="toggle.label"
                        @click="save({ [toggle.key]: !settings[toggle.key] })">
                        <i />
                    </button>
                </div>
                <div class="tetris-tl__setting">
                    <span>Mode</span>
                    <span class="t-row">
                        <button
                            v-for="mode in modes"
                            :key="mode.id"
                            :class="{ chip: true, 'chip--on': settings.mode === mode.id }"
                            :disabled="isBlocked('mode')"
                            @click="save({ mode: mode.id })">
                            {{ mode.label }}
                        </button>
                    </span>
                </div>
                <div class="tetris-tl__setting">
                    <span>
                        Images par seconde
                        <span class="note">{{ settings.variable_fps ? 'calculé (variable)' : 'fixe' }}</span>
                    </span>
                    <span class="t-row">
                        <button
                            class="chip"
                            :disabled="fpsLocked"
                            @click="save({ output_framerate: Math.max(1, settings.output_framerate - 5) })">
                            −
                        </button>
                        <span class="dot tetris-tl__fps">{{ settings.output_framerate }}</span>
                        <button
                            class="chip"
                            :disabled="fpsLocked"
                            @click="save({ output_framerate: Math.min(120, settings.output_framerate + 5) })">
                            +
                        </button>
                    </span>
                </div>
                <div class="tetris-tl__setting">
                    <span>
                        Dernière image répétée
                        <span class="note">pour finir la vidéo sur la pièce</span>
                    </span>
                    <span class="t-row">
                        <button
                            class="chip"
                            :disabled="isBlocked('duplicatelastframe')"
                            @click="save({ duplicatelastframe: Math.max(0, settings.duplicatelastframe - 1) })">
                            −
                        </button>
                        <span class="dot tetris-tl__fps">{{ settings.duplicatelastframe }}</span>
                        <button
                            class="chip"
                            :disabled="isBlocked('duplicatelastframe')"
                            @click="save({ duplicatelastframe: settings.duplicatelastframe + 1 })">
                            +
                        </button>
                    </span>
                </div>

                <div class="grid-actions tetris-tl__actions">
                    <button class="act act--primary" :disabled="!canRender" @click="render">
                        {{ renderText }}
                        <span class="mono">{{ lastFrame.count || 0 }} image(s)</span>
                    </button>
                    <button class="act" :disabled="!lastFrame.count || busy" @click="saveFrames">
                        Garder les images
                        <span class="mono">zip</span>
                    </button>
                </div>
                <p v-if="message" class="note">{{ message }}</p>
            </section>
        </template>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { escapePath, formatFilesize, splitExtension } from '@/plugins/helpers'
import { FileStateDirectoryListing, FileStateFile } from '@/store/files/types'
import { TimelapseSettings, TimelapseWritableSettings } from '@/types/moonraker/TimelapseRPC'
import { ServerTimelapseStateLastFrame, ServerTimelapseStateRendering } from '@/store/server/timelapse/types'

const ROOT = 'timelapse'
const COMPACT_VIDEOS = 3
const CONFIRM_TIMEOUT = 4000

type ToggleKey = 'enabled' | 'autorender' | 'parkhead' | 'variable_fps'

/** Caméra › Timelapse: the videos and the main settings of moonraker-timelapse */
@Component
export default class TetrisTimelapse extends Mixins(TetrisMixin) {
    @Prop({ type: Boolean, default: false }) readonly compact!: boolean

    armed: string | null = null
    brokenThumbs: string[] = []
    armTimer: ReturnType<typeof setTimeout> | null = null
    busy = false
    message = ''

    toggles: { key: ToggleKey; label: string; hint: string }[] = [
        { key: 'enabled', label: 'Timelapse activé', hint: 'prend des images pendant l’impression' },
        { key: 'autorender', label: 'Vidéo automatique', hint: 'montée à la fin de l’impression' },
        { key: 'parkhead', label: 'Garer la tête', hint: 'pour des images sans buse' },
        { key: 'variable_fps', label: 'Durée constante', hint: 'images/s calculées' },
    ]

    modes = [
        { id: 'layermacro', label: 'À chaque couche' },
        { id: 'hyperlapse', label: 'Hyperlapse' },
    ]

    get available(): boolean {
        const components: string[] = this.$store.state.server.components ?? []
        return components.includes('timelapse')
    }

    get settings(): TimelapseSettings {
        return this.$store.state.server.timelapse.settings
    }

    get lastFrame(): ServerTimelapseStateLastFrame {
        return this.$store.state.server.timelapse.lastFrame
    }

    get rendering(): ServerTimelapseStateRendering {
        return this.$store.state.server.timelapse.rendering
    }

    get blocked(): string[] {
        const blocked = (this.settings as unknown as { blockedsettings?: string[] }).blockedsettings
        return Array.isArray(blocked) ? blocked : []
    }

    get fpsLocked(): boolean {
        return this.settings.variable_fps || this.isBlocked('output_framerate')
    }

    get frameText(): string {
        return this.lastFrame.count ? `${this.lastFrame.count} image(s) en attente` : ''
    }

    get canRender(): boolean {
        return this.lastFrame.count > 0 && !this.busy && this.rendering.status !== 'running'
    }

    get renderText(): string {
        if (this.rendering.status === 'running') return `Montage… ${Math.round(this.rendering.progress)} %`
        return 'Monter la vidéo'
    }

    get directory(): FileStateDirectoryListing | null {
        return this.$store.getters['files/getDirectory'](ROOT)
    }

    get allFiles(): FileStateFile[] {
        return this.directory?.items ?? []
    }

    get videos(): { filename: string; url: string; thumbnail: string; date: string; size: string; time: number }[] {
        return this.allFiles
            .filter((file) => !file.isDirectory && file.filename.endsWith('.mp4'))
            .map((file) => {
                const jpg = `${splitExtension(file.filename).name}.jpg`
                const thumb = this.allFiles.find((other) => other.filename === jpg)
                const modified = new Date(file.modified)

                return {
                    filename: file.filename,
                    url: `${this.apiUrl}/server/files/${escapePath(`${ROOT}/${file.filename}`)}`,
                    thumbnail: thumb
                        ? `${this.apiUrl}/server/files/${escapePath(`${ROOT}/${jpg}`)}?timestamp=${new Date(thumb.modified).getTime()}`
                        : '',
                    date: modified.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }),
                    size: formatFilesize(file.size),
                    time: modified.getTime(),
                }
            })
            .sort((a, b) => b.time - a.time)
    }

    get shownVideos() {
        return this.compact ? this.videos.slice(0, COMPACT_VIDEOS) : this.videos
    }

    mounted(): void {
        if (this.available && !this.$store.getters['files/isDirectoryLoaded'](ROOT)) {
            this.$store.dispatch('files/loadDirectory', ROOT)
        }
    }

    beforeDestroy(): void {
        if (this.armTimer) clearTimeout(this.armTimer)
    }

    isBlocked(key: string): boolean {
        return this.blocked.includes(key)
    }

    async save(change: Partial<TimelapseWritableSettings>): Promise<void> {
        try {
            await this.$store.dispatch('server/timelapse/saveSettings', change)
        } catch (e) {
            this.message = 'Réglage refusé par Moonraker.'
            window.console.error('[Tetris] timelapse settings', e)
        }
    }

    async render(): Promise<void> {
        this.busy = true
        this.message = 'Montage lancé, la vidéo apparaîtra dans la liste.'
        try {
            await this.$store.dispatch('server/timelapse/render')
            await this.$store.dispatch('files/loadDirectory', ROOT)
        } catch (e) {
            this.message = 'Le montage a échoué.'
            window.console.error('[Tetris] timelapse render', e)
        } finally {
            this.busy = false
        }
    }

    async saveFrames(): Promise<void> {
        this.busy = true
        try {
            await this.$store.dispatch('server/timelapse/saveFrames')
            this.message = 'Images enregistrées dans un zip (dossier timelapse).'
            await this.$store.dispatch('files/loadDirectory', ROOT)
        } catch (e) {
            this.message = 'Impossible d’enregistrer les images.'
            window.console.error('[Tetris] timelapse saveframes', e)
        } finally {
            this.busy = false
        }
    }

    async remove(filename: string): Promise<void> {
        if (this.armed !== filename) {
            this.armed = filename
            if (this.armTimer) clearTimeout(this.armTimer)
            this.armTimer = setTimeout(() => (this.armed = null), CONFIRM_TIMEOUT)
            return
        }

        this.armed = null
        await this.$store.dispatch('files/deleteFile', { path: `${ROOT}/${filename}` })
        const jpg = `${splitExtension(filename).name}.jpg`
        if (this.allFiles.some((file) => file.filename === jpg)) {
            await this.$store.dispatch('files/deleteFile', { path: `${ROOT}/${jpg}`, silent: true })
        }
    }
}
</script>

<style scoped>
.tetris-tl {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
    gap: 18px;
    height: 100%;
    min-height: 0;
}

.tetris-tl--compact {
    grid-template-columns: minmax(0, 1fr);
}

.tetris-tl__files {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
}

.tetris-tl__head {
    justify-content: space-between;
}

.tetris-tl__list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-y: auto;
    min-height: 0;
    padding-right: 4px;
}

.tetris-tl__video {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: none;
}

.tetris-tl__thumb {
    width: 84px;
    height: 52px;
    border-radius: 10px;
    overflow: hidden;
    background: #0b0c09;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
}

.tetris-tl__thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}

.tetris-tl__info {
    display: flex;
    flex-direction: column;
    gap: 3px;
    flex: 1;
    min-width: 0;
}

.tetris-tl__name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.tetris-tl__video a.chip {
    text-decoration: none;
    display: inline-flex;
    align-items: center;
}

.tetris-tl__settings {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.tetris-tl__title {
    color: #d4ff00 !important;
    margin-bottom: 6px;
}

.tetris-tl__setting {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 9px 0;
    border-bottom: 1px solid rgba(240, 238, 227, 0.06);
}

.tetris-tl__setting .note {
    display: block;
}

.tetris-tl__fps {
    min-width: 34px;
    text-align: center;
    font-size: 22px;
}

.tetris-tl__actions {
    margin-top: 12px;
}
</style>
