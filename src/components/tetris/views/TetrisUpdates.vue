<template>
    <div class="tetris-updates">
        <section>
            <div class="mono tetris-updates__title">Cartes · flash par USB (flash_mcu)</div>
            <tetris-actions :actions="flashActions" />
        </section>
        <section>
            <div class="mono tetris-updates__title">Logiciels du Pi · gestionnaire de mises à jour</div>
            <div class="grid-stats">
                <div v-for="item in software" :key="item.name" class="card tetris-updates__card">
                    <div class="mono">{{ item.name }}</div>
                    <div class="tetris-updates__version">{{ item.version }}</div>
                    <div class="tetris-updates__state" :style="{ color: item.color }">{{ item.state }}</div>
                </div>
                <div v-if="systemPackages > 0" class="card tetris-updates__card">
                    <div class="mono">système</div>
                    <div class="tetris-updates__version">{{ systemPackages }} paquets</div>
                    <div class="tetris-updates__state" :style="{ color: orange }">à mettre à jour</div>
                </div>
            </div>
            <button class="act tetris-updates__open" @click="$router.push('/config')">
                {{ updatableCount ? `Installer les ${updatableCount} mise(s) à jour` : 'Vérifier / installer' }}
                <span class="mono">page Machine de Mainsail</span>
            </button>
        </section>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisActions from '@/components/tetris/views/TetrisActions.vue'
import { FLASH_ACTIONS } from '@/components/tetris/rubriques'
import { ServerUpdateManagerStateSoftware } from '@/store/server/updateManager/types'
import { hasUpdate } from '@/store/server/updateManager/helpers'
import { MUTED, ORANGE, YELLOW } from '@/components/tetris/helpers'

/** Machine › Mises à jour: flashing the boards (flash_mcu macros) and the Moonraker update manager */
@Component({
    components: { TetrisActions },
})
export default class TetrisUpdates extends Mixins(TetrisMixin) {
    flashActions = FLASH_ACTIONS
    orange = ORANGE

    get software(): { name: string; version: string; state: string; color: string }[] {
        const software: ServerUpdateManagerStateSoftware[] =
            this.$store.getters['server/updateManager/sortedSoftware'] ?? []

        return software.map((item) => {
            const update = hasUpdate(item)
            const remote = 'remote_version' in item ? item.remote_version : ''
            return {
                name: item.name,
                version: 'version' in item && item.version ? String(item.version) : '—',
                state: update ? `→ ${remote || 'nouvelle version'}` : 'à jour',
                color: update ? ORANGE : 'version' in item && item.version ? YELLOW : MUTED,
            }
        })
    }

    get updatableCount(): number {
        return (this.$store.getters['server/updateManager/updatableSoftware'] ?? []).length
    }

    get systemPackages(): number {
        return this.$store.state.server.updateManager?.system?.package_count ?? 0
    }
}
</script>

<style scoped>
.tetris-updates {
    display: flex;
    flex-direction: column;
    gap: 18px;
}

.tetris-updates__title {
    margin-bottom: 8px;
    color: #d4ff00;
}

.tetris-updates__card {
    padding: 12px 14px;
}

.tetris-updates__version {
    margin-top: 6px;
    font:
        500 13px 'JetBrains Mono Variable',
        monospace;
    word-break: break-all;
}

.tetris-updates__state {
    margin-top: 4px;
    font-size: 13px;
}

.tetris-updates__open {
    width: 100%;
    margin-top: 10px;
}
</style>
