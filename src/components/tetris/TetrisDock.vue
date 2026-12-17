<template>
    <div class="tetris-dock-wrap">
        <div v-if="editing" class="tetris-dock__edit">
            <span class="mono tetris-dock__edit-title">Personnaliser</span>
            <span class="tetris-dock__edit-text">
                ↗ détache dans le fond · × masque · la disposition est gardée sur l’imprimante
            </span>
            <button v-for="item in hiddenItems" :key="item.id" class="chip" @click="$emit('restore', item.id)">
                + {{ item.label }}
            </button>
            <button class="chip" @click="$emit('reset')">Disposition d’origine</button>
        </div>
        <nav aria-label="Navigation principale" class="tetris-dock">
            <div
                v-for="(item, index) in items"
                :key="item.id || 'home'"
                class="tetris-dock__slot"
                :class="{ 'tetris-dock__slot--wiggle': editing && item.id, 'tetris-dock__slot--odd': index % 2 }">
                <button
                    class="tetris-dock__btn"
                    :class="{ 'tetris-dock__btn--on': isOn(item.id) }"
                    :aria-label="item.label"
                    :title="item.label"
                    @click="$emit('open', item.id)">
                    <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.7"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true">
                        <path :d="item.icon" />
                    </svg>
                </button>
                <button
                    v-if="editing && item.id"
                    class="tetris-dock__badge tetris-dock__badge--detach"
                    :aria-label="`Détacher ${item.label} dans le fond`"
                    :title="`Détacher ${item.label} dans le fond`"
                    @click="$emit('detach', item.id)">
                    ↗
                </button>
                <button
                    v-if="editing && item.id"
                    class="tetris-dock__badge"
                    :aria-label="`Masquer ${item.label}`"
                    :title="`Masquer ${item.label}`"
                    @click="$emit('hide', item.id)">
                    ×
                </button>
            </div>
            <span aria-hidden="true" class="tetris-dock__sep" />
            <button
                class="tetris-dock__btn"
                :class="{ 'tetris-dock__btn--on': editing }"
                aria-label="Personnaliser le dock"
                title="Personnaliser le dock"
                @click="$emit('toggle-edit')">
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.7"
                    stroke-linecap="round"
                    aria-hidden="true">
                    <path :d="customizeIcon" />
                </svg>
            </button>
        </nav>
    </div>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import { CUSTOMIZE_ICON, DOCK_RUBRIQUES, HOME_ICON, TetrisRubrique } from '@/components/tetris/rubriques'

interface DockItem {
    id: string | null
    label: string
    icon: string
}

/** Dock at the bottom: Accueil + Fichiers, Caméra, Courbes, Historique, Console, and the customise button */
@Component
export default class TetrisDock extends Vue {
    @Prop({ type: String, default: null }) readonly current!: string | null
    @Prop({ type: Array, default: () => [] }) readonly hidden!: string[]
    /** sections detached in the background: not in the dock any more */
    @Prop({ type: Array, default: () => [] }) readonly detached!: string[]
    @Prop({ type: Boolean, default: false }) readonly editing!: boolean

    customizeIcon = CUSTOMIZE_ICON

    get items(): DockItem[] {
        const rubriques = DOCK_RUBRIQUES.filter(
            (rubrique) => !this.hidden.includes(rubrique.id) && !this.detached.includes(rubrique.id)
        )

        return [{ id: null, label: 'Accueil', icon: HOME_ICON }, ...rubriques]
    }

    get hiddenItems(): TetrisRubrique[] {
        return DOCK_RUBRIQUES.filter((rubrique) => this.hidden.includes(rubrique.id))
    }

    isOn(id: string | null): boolean {
        return id === this.current
    }
}
</script>

<style scoped>
.tetris-dock-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
}

.tetris-dock {
    display: flex;
    gap: 6px;
    padding: 8px;
    border-radius: 26px;
    background: rgba(22, 16, 8, 0.6);
    border: 1px solid rgba(243, 235, 221, 0.1);
    backdrop-filter: blur(20px);
}

.tetris-dock__slot {
    position: relative;
    display: inline-flex;
}

.tetris-dock__slot--wiggle {
    animation: tetris-wiggle 0.35s ease-in-out infinite alternate;
}

.tetris-dock__slot--wiggle.tetris-dock__slot--odd {
    animation-delay: -0.17s;
}

.tetris-dock__btn {
    width: 54px;
    height: 54px;
    border-radius: 18px;
    border: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    background: transparent;
    color: #d8cdb9 !important;
    transition: all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.tetris-dock__btn:hover {
    transform: translateY(-6px);
    color: #f3ebdd !important;
}

.tetris-dock__btn--on,
.tetris-dock__btn--on:hover {
    background: #ffb01f;
    color: #1a1206 !important;
}

.tetris-dock__badge {
    position: absolute;
    top: -7px;
    right: -7px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: none;
    background: #2e2416;
    color: #f3ebdd !important;
    font:
        700 12px 'Urbanist Variable',
        sans-serif !important;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
}

.tetris-dock__badge--detach {
    right: auto;
    left: -7px;
    background: #ffb01f;
    color: #1a1206 !important;
}

.tetris-dock__sep {
    width: 1px;
    margin: 10px 2px;
    background: rgba(243, 235, 221, 0.14);
}

.tetris-dock__edit {
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
    justify-content: center;
    padding: 10px 16px;
    border-radius: 18px;
    background: rgba(22, 16, 8, 0.7);
    border: 1px dashed rgba(255, 176, 31, 0.4);
}

.tetris-dock__edit-title {
    color: #ffb01f;
}

.tetris-dock__edit-text {
    font-size: 13px;
    color: #d8cdb9;
}

@keyframes tetris-wiggle {
    0% {
        transform: rotate(-3deg);
    }
    100% {
        transform: rotate(3deg);
    }
}
</style>
