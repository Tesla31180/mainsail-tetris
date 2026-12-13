<template>
    <div class="tetris-system">
        <section>
            <div class="mono tetris-system__title">Klipper</div>
            <tetris-actions :actions="klipperActions" :first-primary="false" />
        </section>
        <section>
            <div class="mono tetris-system__title">Raspberry Pi</div>
            <div class="grid-actions">
                <button
                    v-for="action in hostActions"
                    :key="action.id"
                    :class="{ act: true, 'act--confirm': armed === action.id }"
                    :disabled="printerIsPrinting"
                    @click="runHost(action.id)">
                    {{ armed === action.id ? 'Confirmer ?' : action.label }}
                    <span class="mono">{{ armed === action.id ? 'cliquer encore' : action.hint }}</span>
                </button>
            </div>
        </section>
        <section>
            <div class="mono tetris-system__title">Mainsail classique · tout ce qui n’est pas encore habillé</div>
            <div class="tetris-system__links">
                <button v-for="link in links" :key="link.path" class="chip" @click="$router.push(link.path)">
                    {{ link.label }}
                </button>
            </div>
        </section>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisActions from '@/components/tetris/views/TetrisActions.vue'
import { KLIPPER_ACTIONS } from '@/components/tetris/rubriques'
import { ROUTE_PATHS } from '@/routes/paths'

const CONFIRM_TIMEOUT = 4000

type HostAction = 'reboot' | 'shutdown'

/** Machine › Système: restarts, host power and the way back to the classic Mainsail pages */
@Component({
    components: { TetrisActions },
})
export default class TetrisSystem extends Mixins(TetrisMixin) {
    klipperActions = KLIPPER_ACTIONS
    armed: HostAction | null = null
    armTimer: ReturnType<typeof setTimeout> | null = null

    hostActions: { id: HostAction; label: string; hint: string }[] = [
        { id: 'reboot', label: 'Redémarrer le Pi', hint: 'reboot' },
        { id: 'shutdown', label: 'Éteindre le Pi', hint: 'shutdown' },
    ]

    links = [
        { label: 'Tableau de bord', path: ROUTE_PATHS.dashboard },
        { label: 'Machine & config', path: ROUTE_PATHS.machine },
        { label: 'Webcam', path: ROUTE_PATHS.webcam },
        { label: 'Console complète', path: ROUTE_PATHS.console },
        { label: 'Fichiers', path: ROUTE_PATHS.gcodefiles },
        { label: 'Visionneuse G-code', path: ROUTE_PATHS.gcodeviewer },
        { label: 'Historique', path: ROUTE_PATHS.history },
        { label: 'Timelapse', path: ROUTE_PATHS.timelapse },
        { label: 'Maillage 3D', path: ROUTE_PATHS.heightmap },
    ]

    beforeDestroy(): void {
        if (this.armTimer) clearTimeout(this.armTimer)
    }

    async runHost(action: HostAction): Promise<void> {
        if (this.armed !== action) {
            this.armed = action
            if (this.armTimer) clearTimeout(this.armTimer)
            this.armTimer = setTimeout(() => (this.armed = null), CONFIRM_TIMEOUT)
            return
        }

        this.armed = null
        try {
            await this.$socket.request(action === 'reboot' ? 'machine.reboot' : 'machine.shutdown')
        } catch (e) {
            window.console.error(`[Tetris] machine.${action} failed`, e)
        }
    }
}
</script>

<style scoped>
.tetris-system {
    display: flex;
    flex-direction: column;
    gap: 18px;
}

.tetris-system__title {
    margin-bottom: 8px;
    color: #d4ff00;
}

.tetris-system__links {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}

.tetris-system__links .chip {
    height: 32px;
    font-size: 11px;
}
</style>
