<template>
    <div class="tetris-viewer">
        <viewer ref="viewer" @hook:mounted="onViewerReady" />
    </div>
</template>

<script lang="ts">
import { Component, Ref, Vue, Watch } from 'vue-property-decorator'
import { tetrisBus } from '@/components/tetris/layout'

interface ViewerApi {
    loadFile: (filename: string) => Promise<void>
}

/** Fichiers › Visionneuse: the G-code viewer of Mainsail, in the Tetris skin */
@Component({
    // loaded on demand: the viewer library is heavy and only needed when this panel opens
    components: { Viewer: () => import('@/components/gcodeviewer/Viewer.vue') },
})
export default class TetrisViewer extends Vue {
    @Ref('viewer') readonly viewer!: Vue & ViewerApi

    ready = false

    get requestedFile(): string {
        return tetrisBus.viewerFile
    }

    @Watch('requestedFile')
    onRequestedFile(file: string): void {
        if (file && this.ready) this.load(file)
    }

    onViewerReady(): void {
        this.ready = true
        if (this.requestedFile) this.$nextTick(() => this.load(this.requestedFile))
    }

    async load(file: string): Promise<void> {
        tetrisBus.viewerFile = ''
        await this.viewer?.loadFile(`gcodes/${file}`)
    }
}
</script>

<style scoped>
.tetris-viewer {
    height: 100%;
}
</style>
