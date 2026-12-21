<template>
    <div class="tetris-view" :class="{ 'tetris-view--compact': compact }">
        <tetris-actions v-if="sub.view === 'actions'" :actions="sub.actions || []" />
        <tetris-print-controls v-else-if="sub.view === 'print-controls'" />
        <tetris-z-offset v-else-if="sub.view === 'zoffset'" />
        <tetris-pause-layer v-else-if="sub.view === 'pause-layer'" />
        <tetris-heaters v-else-if="sub.view === 'heaters'" />
        <tetris-presets v-else-if="sub.view === 'presets'" />
        <tetris-spools v-else-if="sub.view === 'spools'" :only="sub.option || ''" />
        <tetris-buffer v-else-if="sub.view === 'buffer'" />
        <tetris-mesh v-else-if="sub.view === 'mesh'" />
        <tetris-mesh3d v-else-if="sub.view === 'mesh3d'" :compact="compact" />
        <tetris-macro-variables v-else-if="sub.view === 'macro-variables'" :macro="sub.option || ''" />
        <tetris-macro-variables-all v-else-if="sub.view === 'macro-vars-all'" />
        <tetris-macros
            v-else-if="sub.view === 'macros'"
            :favorites-only="sub.option === 'favoris'"
            :compact="compact" />
        <tetris-files v-else-if="sub.view === 'files'" :compact="compact" />
        <tetris-gcodes v-else-if="sub.view === 'gcodes'" />
        <tetris-config-files v-else-if="sub.view === 'config-files'" />
        <tetris-viewer v-else-if="sub.view === 'viewer'" />
        <tetris-history v-else-if="sub.view === 'history'" :compact="compact" />
        <tetris-boards v-else-if="sub.view === 'boards'" />
        <tetris-updates v-else-if="sub.view === 'updates'" />
        <tetris-system v-else-if="sub.view === 'system'" :compact="compact" />
        <tetris-chart v-else-if="sub.view === 'chart'" :kind="sub.option === 'boards' ? 'boards' : 'main'" />
        <tetris-console v-else-if="sub.view === 'console'" :full="!compact" :height="compact ? 200 : 260" />
        <tetris-console-help v-else-if="sub.view === 'console-help'" />
        <tetris-webcam v-else-if="sub.view === 'webcam'" :compact="compact" />
        <tetris-timelapse v-else-if="sub.view === 'timelapse'" :compact="compact" />
        <tetris-print-state v-else-if="sub.view === 'print-state'" />
        <tetris-toolhead v-else-if="sub.view === 'toolhead'" />
        <tetris-extrude v-else-if="sub.view === 'extrude'" />
        <tetris-cleaning v-else-if="sub.view === 'cleaning'" />
        <tetris-tune v-else-if="sub.view === 'tune'" :kind="sub.option || 'motion'" />
        <tetris-pid v-else-if="sub.view === 'pid'" :heater="sub.option || 'extruder'" />
    </div>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import { TetrisSub } from '@/components/tetris/rubriques'
import TetrisActions from '@/components/tetris/views/TetrisActions.vue'
import TetrisPrintControls from '@/components/tetris/views/TetrisPrintControls.vue'
import TetrisZOffset from '@/components/tetris/views/TetrisZOffset.vue'
import TetrisPauseLayer from '@/components/tetris/views/TetrisPauseLayer.vue'
import TetrisHeaters from '@/components/tetris/views/TetrisHeaters.vue'
import TetrisPresets from '@/components/tetris/views/TetrisPresets.vue'
import TetrisSpools from '@/components/tetris/views/TetrisSpools.vue'
import TetrisBuffer from '@/components/tetris/views/TetrisBuffer.vue'
import TetrisMesh from '@/components/tetris/views/TetrisMesh.vue'
import TetrisMesh3d from '@/components/tetris/views/TetrisMesh3d.vue'
import TetrisMacroVariables from '@/components/tetris/views/TetrisMacroVariables.vue'
import TetrisMacroVariablesAll from '@/components/tetris/views/TetrisMacroVariablesAll.vue'
import TetrisMacros from '@/components/tetris/views/TetrisMacros.vue'
import TetrisFiles from '@/components/tetris/views/TetrisFiles.vue'
import TetrisGcodes from '@/components/tetris/views/TetrisGcodes.vue'
import TetrisConfigFiles from '@/components/tetris/views/TetrisConfigFiles.vue'
import TetrisViewer from '@/components/tetris/views/TetrisViewer.vue'
import TetrisHistory from '@/components/tetris/views/TetrisHistory.vue'
import TetrisBoards from '@/components/tetris/views/TetrisBoards.vue'
import TetrisUpdates from '@/components/tetris/views/TetrisUpdates.vue'
import TetrisSystem from '@/components/tetris/views/TetrisSystem.vue'
import TetrisChart from '@/components/tetris/views/TetrisChart.vue'
import TetrisConsole from '@/components/tetris/views/TetrisConsole.vue'
import TetrisConsoleHelp from '@/components/tetris/views/TetrisConsoleHelp.vue'
import TetrisWebcam from '@/components/tetris/views/TetrisWebcam.vue'
import TetrisTimelapse from '@/components/tetris/views/TetrisTimelapse.vue'
import TetrisPrintState from '@/components/tetris/views/TetrisPrintState.vue'
import TetrisToolhead from '@/components/tetris/views/TetrisToolhead.vue'
import TetrisExtrude from '@/components/tetris/views/TetrisExtrude.vue'
import TetrisPid from '@/components/tetris/views/TetrisPid.vue'
import TetrisCleaning from '@/components/tetris/views/TetrisCleaning.vue'
import TetrisTune from '@/components/tetris/views/TetrisTune.vue'

/** Content of a sub-menu, shared by the sub-menus of the home page, the panels and the detached sections */
@Component({
    components: {
        TetrisActions,
        TetrisPrintControls,
        TetrisZOffset,
        TetrisPauseLayer,
        TetrisHeaters,
        TetrisPresets,
        TetrisSpools,
        TetrisBuffer,
        TetrisMesh,
        TetrisMesh3d,
        TetrisMacroVariables,
        TetrisMacroVariablesAll,
        TetrisMacros,
        TetrisFiles,
        TetrisGcodes,
        TetrisConfigFiles,
        TetrisViewer,
        TetrisHistory,
        TetrisBoards,
        TetrisUpdates,
        TetrisSystem,
        TetrisChart,
        TetrisConsole,
        TetrisConsoleHelp,
        TetrisWebcam,
        TetrisTimelapse,
        TetrisPrintState,
        TetrisToolhead,
        TetrisExtrude,
        TetrisPid,
        TetrisCleaning,
        TetrisTune,
    },
})
export default class TetrisView extends Vue {
    @Prop({ type: Object, required: true }) readonly sub!: TetrisSub
    /** smaller layout, for the sections detached in the background */
    @Prop({ type: Boolean, default: false }) readonly compact!: boolean
}
</script>

<style scoped>
.tetris-view {
    height: 100%;
    min-height: 0;
}
</style>
