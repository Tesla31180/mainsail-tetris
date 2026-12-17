<template>
    <transition name="tetris-night">
        <div v-if="asleep" class="tetris-night" role="status" aria-label="Veilleuse : bouger la souris pour réveiller">
            <span class="mono tetris-night__clock">{{ clock }}</span>
            <div class="tetris-night__sphere" :class="{ 'tetris-night__sphere--off': !printerIsPrinting }" />
            <div v-if="printerIsPrinting" class="dot tetris-night__pct">{{ percent }} %</div>
            <div class="mono tetris-night__hint">{{ hint }}</div>
        </div>
    </transition>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { formatClock, formatDuration } from '@/components/tetris/helpers'

const IDLE_DELAY = 10 * 60 * 1000
const CHECK_INTERVAL = 15 * 1000
const ACTIVITY_EVENTS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']

/**
 * Veilleuse: after 10 minutes without a gesture, everything fades out but the sphere and the clock,
 * barely lit, like a street lamp at night. Any gesture wakes the page up.
 */
@Component
export default class TetrisNight extends Mixins(TetrisMixin) {
    /** false while something needs the screen (an editor, a dialog…) */
    @Prop({ type: Boolean, default: true }) readonly enabled!: boolean

    asleep = false
    lastActivity = Date.now()
    now = Date.now()
    timer: ReturnType<typeof setInterval> | null = null

    get clock(): string {
        return formatClock(new Date(this.now))
    }

    get percent(): string {
        return String(Math.floor((this.$store.getters['printer/printPercent'] ?? 0) * 100))
    }

    get hint(): string {
        if (!this.printerIsPrinting) return 'veilleuse · un geste pour réveiller'

        const remaining: number = this.$store.getters['printer/estimatedTimeAvg'] ?? 0
        return remaining > 0 ? `encore ${formatDuration(remaining)}` : 'impression en cours'
    }

    @Watch('enabled')
    onEnabled(enabled: boolean): void {
        if (!enabled) this.wake()
    }

    mounted(): void {
        ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, this.wake, { passive: true }))
        this.timer = setInterval(this.check, CHECK_INTERVAL)
    }

    beforeDestroy(): void {
        ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, this.wake))
        if (this.timer) clearInterval(this.timer)
    }

    wake(): void {
        this.lastActivity = Date.now()
        if (this.asleep) this.asleep = false
    }

    check(): void {
        this.now = Date.now()
        const busy = !this.enabled || document.querySelector('.v-dialog--active') !== null
        if (!busy && this.now - this.lastActivity > IDLE_DELAY) this.asleep = true
    }
}
</script>

<style scoped>
.tetris-night {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    background: #030302;
    cursor: none;
}

.tetris-night__clock {
    position: absolute;
    right: 28px;
    top: 24px;
    color: rgba(168, 155, 133, 0.5) !important;
}

.tetris-night__sphere {
    width: 150px;
    height: 150px;
    border-radius: 50%;
    background: radial-gradient(circle at 36% 30%, #8a6a35 0%, #4e3410 55%, #120c04 100%);
    box-shadow: 0 0 80px rgba(255, 160, 20, 0.18);
    animation: tetris-night-glow 8s ease-in-out infinite;
}

.tetris-night__sphere--off {
    background: radial-gradient(circle at 36% 30%, #3a332a 0%, #1c1813 55%, #080705 100%);
    box-shadow: 0 0 60px rgba(255, 160, 20, 0.06);
}

.tetris-night__pct {
    font-size: 34px;
    color: rgba(255, 176, 31, 0.6);
}

.tetris-night__hint {
    color: rgba(168, 155, 133, 0.45) !important;
}

.tetris-night-enter-active {
    transition: opacity 2.5s ease;
}

.tetris-night-leave-active {
    transition: opacity 0.4s ease;
}

.tetris-night-enter,
.tetris-night-leave-to {
    opacity: 0;
}

@keyframes tetris-night-glow {
    0%,
    100% {
        opacity: 0.8;
    }
    50% {
        opacity: 1;
    }
}

@media (prefers-reduced-motion: reduce) {
    .tetris-night__sphere {
        animation: none;
    }
}
</style>
