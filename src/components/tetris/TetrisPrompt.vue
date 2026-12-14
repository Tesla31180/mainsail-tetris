<template>
    <div v-if="value" class="tetris-prompt" role="dialog" aria-modal="true" :aria-label="title" @click.self="cancel">
        <form class="tetris-prompt__box" @submit.prevent="confirm">
            <div class="mono tetris-prompt__title">{{ title }}</div>
            <input ref="input" v-model="text" class="field tetris-prompt__input" :aria-label="title" />
            <div class="tetris-prompt__actions">
                <button type="button" class="act act--small" @click="cancel">Annuler</button>
                <button type="submit" class="act act--small act--primary" :disabled="!valid">{{ okLabel }}</button>
            </div>
        </form>
    </div>
</template>

<script lang="ts">
import { Component, Prop, Ref, Vue, Watch } from 'vue-property-decorator'

/** Small question with a text field, in the Tetris style (rename, new folder…) */
@Component
export default class TetrisPrompt extends Vue {
    @Prop({ type: Boolean, default: false }) readonly value!: boolean
    @Prop({ type: String, required: true }) readonly title!: string
    @Prop({ type: String, default: '' }) readonly initial!: string
    @Prop({ type: String, default: 'Valider' }) readonly okLabel!: string

    @Ref('input') readonly input!: HTMLInputElement

    text = ''

    get valid(): boolean {
        const text = this.text.trim()
        return text !== '' && !text.includes('/') && text !== this.initial
    }

    @Watch('value')
    onValueChanged(open: boolean): void {
        if (!open) return

        this.text = this.initial
        window.addEventListener('keydown', this.onKeydown)
        this.$nextTick(() => {
            this.input?.focus()
            const dot = this.text.lastIndexOf('.')
            this.input?.setSelectionRange(0, dot > 0 ? dot : this.text.length)
        })
    }

    beforeDestroy(): void {
        window.removeEventListener('keydown', this.onKeydown)
    }

    onKeydown(event: KeyboardEvent): void {
        if (event.key === 'Escape') {
            event.stopPropagation()
            this.cancel()
        }
    }

    cancel(): void {
        window.removeEventListener('keydown', this.onKeydown)
        this.$emit('input', false)
    }

    confirm(): void {
        if (!this.valid) return

        this.$emit('confirm', this.text.trim())
        this.cancel()
    }
}
</script>

<style scoped>
.tetris-prompt {
    position: fixed;
    inset: 0;
    z-index: 70;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(5, 6, 4, 0.55);
    backdrop-filter: blur(4px);
}

.tetris-prompt__box {
    width: min(460px, 92vw);
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 20px;
    border-radius: 22px;
    background: rgba(16, 17, 12, 0.97);
    border: 1px solid rgba(212, 255, 0, 0.3);
    animation: tetris-sheet 0.3s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.tetris-prompt__title {
    color: #d4ff00 !important;
}

.tetris-prompt__input {
    width: 100%;
    font-family: 'Urbanist Variable', sans-serif;
}

.tetris-prompt__actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
}
</style>
