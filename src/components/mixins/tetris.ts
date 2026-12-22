import Component from 'vue-class-component'
import { Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { commandName, humanize, PRINT_GUARD } from '@/components/tetris/helpers'
import {
    BufferSources,
    isPlainObject,
    PlainObject,
    readTool,
    TetrisTool,
    ToolName,
    TOOLS,
    toolFromServo,
} from '@/components/tetris/buffer'
import { tetrisBus, tetrisLayout } from '@/components/tetris/layout'
import type { FileStateGcodefile } from '@/store/files/types'

const CONFIRM_TIMEOUT = 4000

/** Common logic of the Tetris components: printer access, command existence and the print guard */
@Component
export default class TetrisMixin extends Mixins(BaseMixin) {
    /** action waiting for its second click */
    confirming: string | null = null

    get gcodeCommands(): Record<string, unknown> {
        return (this.$store.state.printer.gcode?.commands ?? {}) as Record<string, unknown>
    }

    get isPaused(): boolean {
        return this.printer_state === 'paused'
    }

    get bufferSources(): BufferSources {
        return {
            buffer: this.printerObject('rp2040_buffer'),
            tracker: this.printerObject('gcode_macro _FT_STATE'),
            saved: this.printerObject('save_variables').variables as PlainObject,
            servoTool: this.servoTool,
        }
    }

    /** Tool selected by the first [servo] of the config, null when unknown (servo off or absent) */
    get servoTool(): ToolName | null {
        const printer = this.$store.state.printer as Record<string, unknown>
        const settings = (this.$store.state.printer.configfile?.settings ?? {}) as Record<string, unknown>
        const key = Object.keys(printer).find((name) => name.startsWith('servo '))
        if (!key) return null

        const status = printer[key]
        const config = settings[key.toLowerCase()]

        return isPlainObject(status) ? toolFromServo(status, isPlainObject(config) ? config : {}) : null
    }

    /** T0 and T1; the material declared in Bobines is used while the buffer does not publish one */
    get tools(): TetrisTool[] {
        return TOOLS.map((name) => {
            const tool = readTool(this.bufferSources, name)
            return { ...tool, material: tool.material ?? tetrisLayout.layout.materials[name] ?? null }
        })
    }

    /** Temperature sensors that are not heaters (MCU boards, Raspberry Pi, chamber…) */
    get boardSensors(): { key: string; label: string; temperature: number }[] {
        const heaters: string[] = this.$store.state.printer.heaters?.available_heaters ?? []
        const sensors: string[] = this.$store.state.printer.heaters?.available_sensors ?? []

        return sensors
            .filter((key) => !heaters.includes(key) && !key.startsWith('temperature_fan'))
            .filter((key) => !key.slice(key.indexOf(' ') + 1).startsWith('_'))
            .map((key) => {
                const temperature = this.printerObject(key).temperature
                return {
                    key,
                    label: humanize(key.slice(key.indexOf(' ') + 1)),
                    temperature: typeof temperature === 'number' ? temperature : 0,
                }
            })
    }

    printerObject(name: string): PlainObject {
        const printer = this.$store.state.printer as Record<string, unknown>
        const exact = printer[name]
        if (isPlainObject(exact)) {
            if (name === 'save_variables' && !isPlainObject(exact.variables)) return { variables: {} }
            return exact
        }

        const lower = name.toLowerCase()
        const key = Object.keys(printer).find((k) => k.toLowerCase() === lower)
        const value = key ? printer[key] : null
        if (isPlainObject(value)) return value

        return name === 'save_variables' ? { variables: {} } : {}
    }

    /** true when the command exists in Klipper (built-in command or macro) */
    hasCommand(script: string): boolean {
        return commandName(script) in this.gcodeCommands
    }

    /** true when the command is refused because a print is running */
    isGuarded(script: string): boolean {
        return this.printerIsPrinting && PRINT_GUARD.test(commandName(script))
    }

    /** true on the second click: the first one only asks for it */
    confirmed(id: string, question = 'Touche encore pour confirmer.'): boolean {
        if (this.confirming === id) {
            this.confirming = null
            return true
        }
        this.confirming = id
        this.say(question)
        setTimeout(() => {
            if (this.confirming === id) this.confirming = null
        }, CONFIRM_TIMEOUT)
        return false
    }

    /** a short message at the top of the page, with « Annuler » when the G-code that undoes the action is given */
    say(text: string, undo?: string): void {
        this.$root.$emit('tetris-say', { text, undo })
    }

    openPage(key: string, part?: string): void {
        this.$root.$emit('tetris-open', key, part)
    }

    openLaunch(file: FileStateGcodefile): void {
        tetrisBus.launchFile = file
        this.openPage('fichiers/lancer')
    }

    async sendGcode(script: string): Promise<void> {
        if (this.isGuarded(script)) {
            await this.$store.dispatch('server/addEvent', {
                message: `!! ${commandName(script)} refusé — impression en cours`,
                type: 'error',
            })
            return
        }

        await this.$store.dispatch('printer/sendGcode', script)
    }
}
