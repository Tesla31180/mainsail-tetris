<template>
    <component :is="component" v-bind="options" class="tetris-view" />
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import type { VueConstructor } from 'vue'
import type { TetrisPart, TetrisViewName } from '@/components/tetris/rubriques'
import TetrisNow from '@/components/tetris/views/TetrisNow.vue'
import TetrisPauseLayer from '@/components/tetris/views/TetrisPauseLayer.vue'
import TetrisWebcam from '@/components/tetris/views/TetrisWebcam.vue'
import TetrisTimelapse from '@/components/tetris/views/TetrisTimelapse.vue'
import TetrisChart from '@/components/tetris/views/TetrisChart.vue'
import TetrisNozzle from '@/components/tetris/views/TetrisNozzle.vue'
import TetrisSpools from '@/components/tetris/views/TetrisSpools.vue'
import TetrisExtrude from '@/components/tetris/views/TetrisExtrude.vue'
import TetrisTune from '@/components/tetris/views/TetrisTune.vue'
import TetrisBuffer from '@/components/tetris/views/TetrisBuffer.vue'
import TetrisPid from '@/components/tetris/views/TetrisPid.vue'
import TetrisBed from '@/components/tetris/views/TetrisBed.vue'
import TetrisMesh from '@/components/tetris/views/TetrisMesh.vue'
import TetrisMesh3d from '@/components/tetris/views/TetrisMesh3d.vue'
import TetrisActions from '@/components/tetris/views/TetrisActions.vue'
import TetrisToolhead from '@/components/tetris/views/TetrisToolhead.vue'
import TetrisCleaning from '@/components/tetris/views/TetrisCleaning.vue'
import TetrisMacros from '@/components/tetris/views/TetrisMacros.vue'
import TetrisMacroVariablesAll from '@/components/tetris/views/TetrisMacroVariablesAll.vue'
import TetrisConsole from '@/components/tetris/views/TetrisConsole.vue'
import TetrisConsoleHelp from '@/components/tetris/views/TetrisConsoleHelp.vue'
import TetrisMachineHome from '@/components/tetris/views/TetrisMachineHome.vue'
import TetrisBoards from '@/components/tetris/views/TetrisBoards.vue'
import TetrisUpdates from '@/components/tetris/views/TetrisUpdates.vue'
import TetrisSystem from '@/components/tetris/views/TetrisSystem.vue'
import TetrisGcodes from '@/components/tetris/views/TetrisGcodes.vue'
import TetrisFiles from '@/components/tetris/views/TetrisFiles.vue'
import TetrisHistory from '@/components/tetris/views/TetrisHistory.vue'
import TetrisViewer from '@/components/tetris/views/TetrisViewer.vue'
import TetrisConfigFiles from '@/components/tetris/views/TetrisConfigFiles.vue'
import TetrisLaunch from '@/components/tetris/views/TetrisLaunch.vue'
import TetrisSearch from '@/components/tetris/views/TetrisSearch.vue'

const VIEWS: Record<TetrisViewName, VueConstructor> = {
    now: TetrisNow,
    'pause-layer': TetrisPauseLayer,
    webcam: TetrisWebcam,
    timelapse: TetrisTimelapse,
    chart: TetrisChart,
    nozzle: TetrisNozzle,
    spools: TetrisSpools,
    extrude: TetrisExtrude,
    tune: TetrisTune,
    buffer: TetrisBuffer,
    pid: TetrisPid,
    bed: TetrisBed,
    mesh: TetrisMesh,
    mesh3d: TetrisMesh3d,
    actions: TetrisActions,
    toolhead: TetrisToolhead,
    cleaning: TetrisCleaning,
    macros: TetrisMacros,
    'macro-vars-all': TetrisMacroVariablesAll,
    console: TetrisConsole,
    'console-help': TetrisConsoleHelp,
    'machine-home': TetrisMachineHome,
    boards: TetrisBoards,
    updates: TetrisUpdates,
    system: TetrisSystem,
    gcodes: TetrisGcodes,
    files: TetrisFiles,
    history: TetrisHistory,
    viewer: TetrisViewer,
    'config-files': TetrisConfigFiles,
    launch: TetrisLaunch,
    search: TetrisSearch,
}

/** Content of a part of a page */
@Component
export default class TetrisView extends Vue {
    @Prop({ type: Object, required: true }) readonly part!: TetrisPart

    get component(): VueConstructor {
        return VIEWS[this.part.view]
    }

    get options(): Record<string, unknown> {
        const { view, option, actions } = this.part
        if (view === 'actions') return { actions, firstPrimary: false }
        if (view === 'chart' || view === 'tune') return { kind: option }
        if (view === 'pid') return { heater: option }
        return view === 'console' ? { full: true } : {}
    }
}
</script>
