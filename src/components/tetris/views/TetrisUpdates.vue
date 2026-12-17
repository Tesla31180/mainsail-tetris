<template>
    <div class="tetris-updates">
        <section>
            <div class="mono tetris-updates__title tetris-updates__title--block">
                Cartes · flash par USB (flash_mcu)
            </div>
            <tetris-actions :actions="flashActions" />
        </section>
        <section>
            <div class="t-row tetris-updates__head">
                <span class="mono tetris-updates__title">Logiciels du Pi · gestionnaire de mises à jour</span>
                <button class="chip" :disabled="refreshing || printerIsPrinting" @click="refresh">
                    {{ refreshing ? 'Vérification…' : '⟳ Vérifier' }}
                </button>
            </div>
            <div class="grid-stats">
                <div v-for="item in software" :key="item.name" class="card tetris-updates__card">
                    <div class="mono">{{ item.name }}</div>
                    <div class="tetris-updates__version">{{ item.version }}</div>
                    <div class="tetris-updates__state" :style="{ color: item.color }">{{ item.state }}</div>
                    <button
                        v-if="item.update"
                        class="chip tetris-updates__btn"
                        :class="{ 'chip--danger': armed === item.name }"
                        :disabled="printerIsPrinting"
                        @click="upgrade(item.name)">
                        {{ armed === item.name ? 'Confirmer ?' : 'Mettre à jour' }}
                    </button>
                </div>
                <div v-if="systemPackages > 0" class="card tetris-updates__card">
                    <div class="mono">système</div>
                    <div class="tetris-updates__version">{{ systemPackages }} paquets</div>
                    <div class="tetris-updates__state" :style="{ color: orange }">à mettre à jour</div>
                    <button
                        class="chip tetris-updates__btn"
                        :class="{ 'chip--danger': armed === 'system' }"
                        :disabled="printerIsPrinting"
                        @click="upgrade('system')">
                        {{ armed === 'system' ? 'Confirmer ?' : 'Mettre à jour' }}
                    </button>
                </div>
            </div>
            <button
                v-if="updatableCount > 1"
                class="act act--primary tetris-updates__open"
                :class="{ 'act--confirm': armed === 'all' }"
                :disabled="printerIsPrinting"
                @click="upgrade('all')">
                {{ armed === 'all' ? 'Confirmer ?' : `Tout mettre à jour (${updatableCount})` }}
                <span class="mono">
                    {{ printerIsPrinting ? 'après l’impression' : 'le suivi s’affiche en direct' }}
                </span>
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

    armed: string | null = null
    armTimer: ReturnType<typeof setTimeout> | null = null
    refreshing = false

    beforeDestroy(): void {
        if (this.armTimer) clearTimeout(this.armTimer)
    }

    async refresh(): Promise<void> {
        this.refreshing = true
        try {
            await this.$store.dispatch('server/updateManager/refresh')
        } finally {
            this.refreshing = false
        }
    }

    /** First click arms, second click (within 4 s) starts the update; Mainsail's update dialog shows the progress */
    async upgrade(name: string): Promise<void> {
        if (this.armed !== name) {
            this.armed = name
            if (this.armTimer) clearTimeout(this.armTimer)
            this.armTimer = setTimeout(() => (this.armed = null), 4000)
            return
        }

        this.armed = null
        try {
            if (name === 'all') await this.$store.dispatch('server/updateManager/upgradeAll')
            else await this.$store.dispatch('server/updateManager/upgrade', name)
        } catch (e) {
            window.console.error(`[Tetris] update ${name} failed`, e)
        }
    }

    get software(): { name: string; version: string; state: string; color: string; update: boolean }[] {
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
                update,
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
    color: #ffb01f !important;
}

.tetris-updates__title--block {
    margin-bottom: 8px;
}

.tetris-updates__head {
    justify-content: space-between;
    margin-bottom: 8px;
}

.tetris-updates__btn {
    margin-top: 8px;
    height: 28px;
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
