// Fake Moonraker for visual checks of Tetris: serves dist/ and answers the JSON-RPC calls of Mainsail.
// Usage (depuis la racine du dépôt, après npm run build) :
//   node tetris/outils/faux-moonraker.mjs dist 8090 printing|paused|prep|idle|standby|shutdown
// Pendant l'essai : POST /_etat {status, message} change l'état, GET /_journal liste les commandes reçues,
// POST /_coupure?s=5 coupe la connexion quelques secondes.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { WebSocketServer } = require('ws')

const DIST = path.resolve(process.argv[2] ?? 'dist')
const PORT = Number(process.argv[3] ?? 8090)
const SCENARIO = process.argv[4] ?? 'printing'
// 5e argument « buffer » : simule un futur firmware qui publie ses champs (vide sur la vraie machine au 13/12/2026)
const WITH_BUFFER = process.argv[5] === 'buffer'

const MESH = [
    [-0.271611, -0.169763, -0.105414, -0.035125, 0.029712, 0.059623, 0.049604, 0.007919, -0.067934, -0.144619],
    [-0.212428, -0.123079, -0.059564, -0.014275, 0.040562, 0.05464, 0.042954, 0.009602, -0.06625, -0.162102],
    [-0.205744, -0.113895, -0.06288, -0.024258, 0.033079, 0.034657, 0.027138, -0.007881, -0.081233, -0.193751],
    [-0.196562, -0.105546, -0.051198, -0.023409, 0.015595, 0.026339, 0.012154, -0.020365, -0.101217, -0.234569],
    [-0.211288, -0.120272, -0.07259, -0.037301, -0.001631, 0.002447, -0.006739, -0.038424, -0.121776, -0.252628],
    [-0.205167, -0.112485, -0.071469, -0.037014, -0.001344, -0.004766, -0.023951, -0.060637, -0.149822, -0.286508],
    [-0.196256, -0.111908, -0.071726, -0.043103, -0.007433, -0.005856, -0.028374, -0.064226, -0.155078, -0.295097],
    [-0.179507, -0.106825, -0.070809, -0.043854, -0.01485, -0.021606, -0.038291, -0.074143, -0.167495, -0.306681],
    [-0.176974, -0.107625, -0.077443, -0.055488, -0.028151, -0.027406, -0.051592, -0.087444, -0.179963, -0.309981],
    [-0.164441, -0.089259, -0.066577, -0.049622, -0.034785, -0.04404, -0.067392, -0.116578, -0.21493, -0.340782],
]

const preparing = SCENARIO === 'prep'
const printing = SCENARIO === 'printing' || SCENARIO === 'paused' || preparing
const FILE = 'Aile x 10_PLANATURAL_4h3m.gcode'

const macros = [
    'START_PRINT',
    'END_PRINT',
    'PAUSE',
    'RESUME',
    'CANCEL_PRINT',
    'T0',
    'T1',
    'TOOL_T0',
    'TOOL_T1',
    'UNLOAD_FILAMENT1',
    'UNLOAD_FILAMENT2',
    'CLEAN_NOZZLE',
    'NETTOYAGE_X',
    'UNLOAD_T0',
    'UNLOAD_T1',
    'SHAKE_Z',
    'NETTOYAGE_Y',
    'NETTOYAGE_Z',
    'MCU_VERSIONS',
    'FLASH_SKR',
    'FLASH_XIAO',
    'SET_PAUSE_AT_LAYER',
    'SET_PAUSE_NEXT_LAYER',
    'SET_PRINT_STATS_INFO',
    '_NETTOYAGE_CONFIG',
    '_FT_STATE',
    'SET_SPOOL',
    'SPOOL_STATUS',
]
const builtins = [
    'G28',
    'G1',
    'M104',
    'M140',
    'M106',
    'M220',
    'M221',
    'M114',
    'HELP',
    'RESTART',
    'FIRMWARE_RESTART',
    'SAVE_CONFIG',
    'BED_MESH_CALIBRATE',
    'PID_CALIBRATE',
    'SCREWS_TILT_CALCULATE',
    'BED_MESH_PROFILE',
    'PROBE',
    'PROBE_ACCURACY',
    'PROBE_CALIBRATE',
    'QUERY_ENDSTOPS',
    'SET_GCODE_OFFSET',
    'Z_OFFSET_APPLY_PROBE',
    'SET_HEATER_TEMPERATURE',
    'TURN_OFF_HEATERS',
    'RP2040_STATUS',
    'RP2040_MODE',
    'RP2040_RESET',
    'RP2040_LOAD',
]
const commands = Object.fromEntries([...macros, ...builtins].map((name) => [name, { help: `Aide de ${name}` }]))

const settings = {
    printer: {
        kinematics: 'cartesian',
        max_velocity: 200,
        max_accel: 3000,
        max_z_velocity: 20,
        square_corner_velocity: 5,
        minimum_cruise_ratio: 0.5,
    },
    input_shaper: { shaper_type_x: 'mzv', shaper_freq_x: 41.61, shaper_type_y: 'mzv', shaper_freq_y: 45.94 },
    firmware_retraction: { retract_length: 0.8, retract_speed: 35, unretract_speed: 30 },
    'output_pin ssr_vacuum': { pwm: false, value: 0 },
    extruder: {
        max_temp: 280,
        min_extrude_temp: 170,
        nozzle_diameter: 0.4,
        filament_diameter: 1.75,
        rotation_distance: 22.67,
        pressure_advance_smooth_time: 0.04,
    },
    heater_bed: { max_temp: 110 },
    stepper_z: { endstop_pin: 'probe:z_virtual_endstop' },
    bed_mesh: {},
    virtual_sdcard: {},
    pause_resume: {},
    display_status: {},
    'temperature_sensor raspberry_pi': { sensor_type: 'temperature_host' },
    'servo selecteur': { minimum_pulse_width: 0.001, maximum_pulse_width: 0.002, maximum_servo_angle: 180 },
    'temperature_sensor skr': { sensor_type: 'temperature_mcu', sensor_mcu: 'mcu' },
    ...Object.fromEntries(macros.map((name) => [`gcode_macro ${name.toLowerCase()}`, { gcode: '' }])),
    'gcode_macro start_print': {
        description: 'Démarrage : chauffe, palpage, maillage',
        gcode: '{% set soak_froid = 12 %}\n{% set soak_chaud = 5 %}\n{% set BED = params.BED|default(60)|float %}\n{% set EXTRUDER = params.EXTRUDER|default(215)|float %}\n{% set MATERIAL = params.MATERIAL|default("PLA") %}\nG28',
    },
    'gcode_macro clean_nozzle': { gcode: '{% set PASSES = params.PASSES|default(4)|int %}\nG28' },
    'gcode_macro nettoyage_x': {
        gcode: "{% set cfg = printer['gcode_macro _NETTOYAGE_CONFIG'] %}\n{% set PASSES = params.PASSES|default(cfg.passes)|int %}\nG28",
    },
}

const status = {
    ...Object.fromEntries(macros.filter((n) => !n.startsWith('_')).map((name) => [`gcode_macro ${name}`, {}])),
    webhooks: { state: SCENARIO === 'shutdown' ? 'shutdown' : 'ready', state_message: 'Printer is ready' },
    configfile: {
        config: Object.fromEntries(Object.keys(settings).map((k) => [k, {}])),
        settings,
        save_config_pending: SCENARIO === 'idle',
    },
    gcode: { commands },
    print_stats: {
        state: SCENARIO === 'paused' ? 'paused' : printing ? 'printing' : SCENARIO === 'idle' ? 'complete' : 'standby',
        filename: FILE,
        print_duration: preparing ? 0 : 5580,
        total_duration: preparing ? 700 : 5760,
        filament_used: preparing ? 0 : 31000,
        info: { current_layer: preparing ? 0 : 308, total_layer: 833 },
        message: '',
    },
    virtual_sdcard: {
        progress: preparing ? 0.001 : printing ? 0.37 : 1,
        file_position: printing ? 333063 : 0,
        is_active: printing,
        file_path: FILE,
    },
    display_status: { progress: preparing ? 0 : printing ? 0.37 : 0, message: '' },
    idle_timeout: { state: printing ? 'Printing' : 'Idle', printing_time: 5580 },
    pause_resume: { is_paused: SCENARIO === 'paused' },
    extruder: {
        temperature: preparing ? 140.2 : printing ? 214.6 : 31.2,
        target: preparing ? 140 : printing ? 215 : 0,
        power: 0.4,
        can_extrude: true,
        pressure_advance: 0.058,
        smooth_time: 0.04,
    },
    'output_pin ssr_vacuum': { value: printing ? 1 : 0 },
    firmware_retraction: { retract_length: 0.8, retract_speed: 35, unretract_extra_length: 0, unretract_speed: 35 },
    motion_report: {
        live_velocity: printing && !preparing ? 142.3 : 0,
        live_extruder_velocity: printing && !preparing ? 4.9 : 0,
    },
    'gcode_macro _MATERIAUX': {
        table: {
            PLA: { pa: 0.05, ret: 0.8, rspd: 35, uspd: 35 },
            PLAWOOD: { pa: 0.03, ret: 0.6, rspd: 35, uspd: 35 },
            PLANATURAL: { pa: 0.058, ret: 0.8, rspd: 35, uspd: 35 },
            PETG: { pa: 0.045, ret: 1.0, rspd: 40, uspd: 30 },
            ABS: { pa: 0.025, ret: 0.6, rspd: 35, uspd: 30 },
            ASA: { pa: 0.025, ret: 0.6, rspd: 35, uspd: 30 },
            TPU: { pa: 0.15, ret: 0.2, rspd: 20, uspd: 20 },
        },
    },
    heater_bed: { temperature: printing ? 60.1 : 38.4, target: printing ? 60 : 0, power: 0.3 },
    fan: { speed: printing && !preparing ? 0.8 : 0, rpm: null },
    gcode_move: {
        speed_factor: 1,
        extrude_factor: 1,
        homing_origin: [0, 0, 0.01, 0],
        gcode_position: [200, 180, 74.2, 0],
        position: [200, 180, 74.2, 0],
        absolute_coordinates: true,
    },
    toolhead: {
        homed_axes: 'xyz',
        axis_maximum: [433.5, 360.5, 325.1, 0],
        axis_minimum: [0, 0, -1, 0],
        extruder: 'extruder',
        position: [200, 180, 74.2, 0],
        max_velocity: 210,
        max_accel: 2700,
        square_corner_velocity: 5,
        minimum_cruise_ratio: 0.5,
    },
    heaters: {
        available_heaters: ['extruder', 'heater_bed'],
        available_sensors: ['extruder', 'heater_bed', 'temperature_sensor raspberry_pi', 'temperature_sensor skr'],
        available_monitors: [],
    },
    'temperature_sensor raspberry_pi': { temperature: 44.2, measured_min_temp: 30, measured_max_temp: 50 },
    'temperature_sensor skr': { temperature: 38.1, measured_min_temp: 25, measured_max_temp: 41 },
    mcu: {
        mcu_version: 'v0.14.0-17-g9ef7a5b01',
        mcu_constants: { MCU: 'lpc1768' },
        last_stats: { mcu_task_avg: 0.00002, mcu_task_stddev: 0.00001, freq: 100000000, mcu_awake: 0.01 },
    },
    bed_mesh: {
        profile_name: 'default',
        mesh_min: [10, 10],
        mesh_max: [390, 355],
        probed_matrix: MESH,
        mesh_matrix: MESH,
        profiles: { default: { points: MESH, mesh_params: {} }, chaud_80: { points: MESH, mesh_params: {} } },
    },
    rp2040_buffer: WITH_BUFFER
        ? {
              active_tool: 'T0',
              locked: printing,
              synced: true,
              fw_version: '2.1',
              t0: { mode: 'FEED', filament: true, jam: 'NONE' },
              t1: { mode: 'HOLD', filament: true, jam: 'NONE' },
          }
        : {},
    'gcode_macro _FT_STATE': WITH_BUFFER
        ? {
              active_slot: 'T0',
              t0_material: 'PLA Natural',
              t0_color: 'naturel',
              t1_material: 'PLA Noir',
              t1_color: 'noir',
              t0_remaining_g: 612,
              t1_remaining_g: 840,
          }
        : {},
    'gcode_macro _NETTOYAGE_CONFIG': {
        x: { n: 5, min: 5, max: 428, v: 100 },
        y: { n: 5, min: 5, max: 355, v: 100 },
        z: { n: 5, min: 10, max: 300, v: 20 },
    },
    'gcode_macro SET_PRINT_STATS_INFO': {
        pause_at_layer: { enable: false, layer: 0, call: 'PAUSE' },
        pause_next_layer: { enable: false, call: 'PAUSE' },
    },
    save_variables: {},
    // T0 : servo à 175° → largeur 1,972 ms → valeur PWM 0,0986
    'servo selecteur': { value: 0.09861 },
    system_stats: { sysload: 0.4, cputime: 100, memavail: 500000 },
}

const files = [
    [FILE, 4 * 3600 + 3 * 60, 'PLA'],
    ['Support moteur Y.gcode', 72 * 60, 'PETG'],
    ['Test dérive Z.gcode', 20 * 60, 'PLA'],
    ['Cube 39,5.gcode', 50 * 60, 'PLA'],
].map(([filename, estimated_time, filament_type], i) => ({
    filename,
    estimated_time,
    filament_type,
    modified: Date.now() / 1000 - i * 86400,
    size: 1000000 + i,
}))

const now = Date.now() / 1000
function tempSeries() {
    const n = 1200
    const series = (fn) => Array.from({ length: n }, (_, i) => Math.round(fn(i) * 10) / 10)
    return {
        extruder: {
            temperatures: series((i) =>
                preparing
                    ? Math.min(140, 24 + Math.max(0, i - (n - status.print_stats.total_duration)) * 2)
                    : printing
                      ? i < 300
                          ? 24 + i * 0.6
                          : 215 + Math.sin(i / 3) * 0.6
                      : 31
            ),
            targets: series((i) => (printing ? (i < 200 ? 0 : 215) : 0)),
            powers: series(() => 0.4),
        },
        heater_bed: {
            temperatures: series((i) =>
                preparing
                    ? Math.min(60, 22 + Math.max(0, i - (n - status.print_stats.total_duration)) * 0.085)
                    : printing
                      ? Math.min(60 + Math.sin(i / 5) * 0.3, 22 + i * 0.2)
                      : 38
            ),
            targets: series(() => (printing ? 60 : 0)),
            powers: series(() => 0.3),
        },
        'temperature_sensor raspberry_pi': { temperatures: series((i) => 43 + Math.sin(i / 40)) },
        'temperature_sensor skr': { temperatures: series((i) => 36 + Math.sin(i / 60) * 1.5) },
    }
}

const gcodeStore = [
    ['MCU_VERSIONS : SKR v0.14.0-17 · XIAO 2.1', 'response'],
    ['SDCARD_PRINT_FILE FILENAME="Aile x 10"', 'command'],
    ['START_PRINT MATERIAL=PLANATURAL', 'command'],
    ['// [RP2040] Check filament OK — démarrage autorisé', 'response'],
    ['// Soak plateau : 5 min (plateau à 45 °C)', 'response'],
    ['// Matériau : PLANATURAL | PA = 0.058', 'response'],
    ['BED_MESH_PROFILE LOAD=default', 'command'],
    ['// G28 · palpage de chauffe 3/3', 'response'],
    ['// buffer : T0 en FEED', 'response'],
    ['ok', 'response'],
].map(([message, type], i) => ({ message, type, time: now - 600 + i * 60 }))
if (preparing)
    gcodeStore.push({
        message: '// Soak plateau : 12 min (plateau a 22 C au lancement)',
        type: 'response',
        time: Date.now() / 1000 - status.print_stats.total_duration,
    })

const tetrisDb = {}
const timelapseSettings = {
    enabled: true,
    mode: 'layermacro',
    camera: 'Plateau',
    snapshoturl: '',
    parkhead: false,
    parkpos: 'back_left',
    autorender: true,
    output_framerate: 30,
    variable_fps: false,
    targetlength: 10,
    duplicatelastframe: 5,
    blockedsettings: [],
}

// l'horloge de l'impression avance, comme dans Klipper
if (preparing)
    setInterval(() => (status.print_stats.total_duration = Math.round(status.print_stats.total_duration) + 1), 1000)

// fichiers de config en mémoire : lus, copiés et enregistrés pendant l'essai
const configFiles = {
    'printer.cfg': [
        '# Imprimante de test',
        '[include macros/*.cfg]',
        '',
        '[printer]',
        'kinematics: cartesian',
        'max_velocity: 200',
        'max_accel: 3000   # mm/s2',
        '',
        '[extruder]',
        'nozzle_diameter: 0.4',
        'max_temp: 280',
        '',
        '[gcode_macro START_PRINT]',
        'gcode:',
        '    {% set bed = params.BED_TEMP|default(60)|int %}',
        '    M140 S{bed}',
        '',
    ].join('\n'),
    'moonraker.conf': '[server]\nhost: 0.0.0.0\n',
    'mainsail.cfg': '[virtual_sdcard]\npath: ~/printer_data/gcodes\n',
}
const startLines = {
    [FILE]: 'START_PRINT BED_TEMP=60 EXTRUDER_TEMP=215 TOOL=0 FILAMENT="PLA NATURAL"',
    'Support moteur Y.gcode': 'START_PRINT BED_TEMP=80 EXTRUDER_TEMP=240 TOOL=0 FILAMENT="PETG"',
}
const journal = []
let cutUntil = 0

function broadcast(method, params) {
    const text = JSON.stringify({ jsonrpc: '2.0', method, params })
    wss.clients.forEach((client) => client.send(text))
}

/** Merges a change into the printer status and publishes it, like Moonraker */
function setStatus(change) {
    for (const [name, value] of Object.entries(change)) status[name] = { ...status[name], ...value }
    broadcast('notify_status_update', [change, Date.now() / 1000])
}

const configDirs = new Set(['macros', 'macros/essais'])
for (const name of [
    'moonraker.conf',
    'mainsail.cfg',
    'KlipperScreen.conf',
    'logo.png',
    'printer-20261213_101500.cfg',
    'printer-20261218_164254.cfg',
    'macros/impression.cfg',
    'macros/outils.cfg',
    'macros/entretien.cfg',
    'macros/essais/filament_tracker.cfg',
])
    configFiles[name] ??= `# ${name}\n[gcode_macro EXEMPLE]\ngcode:\n    G28\n`
const strip = (name) => name.replace(/^config\//, '')

function changed(action, name, source) {
    const item = (n) => ({ root: 'config', path: n, modified: Date.now() / 1000, size: 100, permissions: 'rw' })
    broadcast('notify_filelist_changed', [
        { action, item: item(name), ...(source ? { source_item: item(source) } : {}) },
    ])
}

function rpc(method, params) {
    switch (method) {
        case 'server.files.post_directory':
            if (configDirs.has(strip(params.path))) throw { code: 400, message: 'Directory exists' }
            configDirs.add(strip(params.path))
            changed('create_dir', strip(params.path))
            return { item: { path: params.path, root: 'config' }, action: 'create_dir' }
        case 'server.files.copy':
        case 'server.files.move': {
            const [source, dest] = [strip(params.source), strip(params.dest)]
            const isDir = configDirs.has(source)
            if (!isDir && !(source in configFiles)) throw { code: 404, message: 'File does not exist' }
            const moved = Object.keys(configFiles).filter((n) => n === source || n.startsWith(`${source}/`))
            for (const name of moved) {
                configFiles[dest + name.slice(source.length)] = configFiles[name]
                if (method === 'server.files.move') delete configFiles[name]
            }
            if (isDir) configDirs.delete(source) && configDirs.add(dest)
            if (method === 'server.files.copy') changed('create_file', dest)
            else changed(isDir ? 'move_dir' : 'move_file', dest, source)
            return { item: { path: params.dest, root: 'config' }, action: 'create_file' }
        }
        case 'server.files.delete_file':
            delete configFiles[strip(params.path)]
            changed('delete_file', strip(params.path))
            return {}
        case 'server.files.delete_directory': {
            const dir = strip(params.path)
            configDirs.delete(dir)
            for (const name of Object.keys(configFiles)) if (name.startsWith(`${dir}/`)) delete configFiles[name]
            changed('delete_dir', dir)
            return {}
        }
        case 'server.files.zip':
            journal.push(`zip ${params.items.join(' ')}`)
            return { destination: { root: 'config', path: strip(params.dest) }, action: 'zip_files' }
        case 'printer.print.start':
            journal.push(`print.start ${params.filename}`)
            setStatus({
                print_stats: { state: 'printing', filename: params.filename, print_duration: 0, total_duration: 1 },
                extruder: { target: 140 },
                heater_bed: { target: 60 },
            })
            return 'ok'
        case 'server.connection.identify':
            return { connection_id: 1 }
        case 'server.info':
            return {
                klippy_connected: true,
                klippy_state: SCENARIO === 'shutdown' ? 'shutdown' : 'ready',
                components: [
                    'history',
                    'update_manager',
                    'file_manager',
                    'database',
                    'data_store',
                    'machine',
                    'timelapse',
                    'webcam',
                ],
                failed_components: [],
                registered_directories: ['config', 'gcodes', 'logs', 'timelapse', 'timelapse_frames'],
                warnings: [],
                websocket_count: 1,
                moonraker_version: 'v0.9.3-12',
                api_version: [1, 5, 0],
                api_version_string: '1.5.0',
            }
        case 'server.config':
            return { config: { data_store: { temperature_store_size: 1200 }, server: {} }, orig: {}, files: [] }
        case 'machine.system_info':
            return {
                system_info: {
                    cpu_info: { cpu_count: 4, model: 'Raspberry Pi 4', total_memory: 3884000, memory_units: 'kB' },
                    distribution: { name: 'Debian' },
                    available_services: ['klipper', 'moonraker', 'crowsnest', 'KlipperScreen'],
                    service_state: {
                        klipper: { active_state: 'active', sub_state: 'running' },
                        moonraker: { active_state: 'active', sub_state: 'running' },
                        crowsnest: { active_state: 'active', sub_state: 'running' },
                        KlipperScreen: { active_state: 'inactive', sub_state: 'dead' },
                    },
                    virtualization: {},
                    python: {},
                    network: {},
                    canbus: {},
                    instance_ids: {},
                },
            }
        case 'machine.proc_stats':
            return {
                moonraker_stats: [{ time: now, cpu_usage: 2, memory: 40000, mem_units: 'kB' }],
                throttled_state: { bits: 0, flags: [] },
                cpu_temp: 44.1,
                network: {},
                system_cpu_usage: { cpu: 2.3 },
                system_memory: {},
                system_uptime: 5000,
                websocket_connections: 1,
            }
        case 'server.database.list':
            return { namespaces: ['mainsail', 'moonraker', 'tetris'] }
        case 'server.database.post_item':
            if (params?.namespace === 'tetris') tetrisDb[params.key] = params.value
            return { namespace: params?.namespace, key: params?.key, value: params?.value }
        case 'server.database.get_item':
            if (params?.namespace === 'tetris') {
                if (!(params.key in tetrisDb)) throw { code: 404, message: 'Key not found' }
                return { namespace: 'tetris', key: params.key, value: tetrisDb[params.key] }
            }
            if (params?.namespace === 'mainsail' && !params.key) {
                return {
                    namespace: 'mainsail',
                    key: null,
                    value: {
                        general: { language: 'fr', printername: 'Tetris' },
                        presets: {
                            presets: {
                                a: {
                                    name: 'PLA',
                                    gcode: '',
                                    values: {
                                        extruder: { bool: true, type: 'heater', value: 215 },
                                        heater_bed: { bool: true, type: 'heater', value: 60 },
                                    },
                                },
                                b: {
                                    name: 'PETG',
                                    gcode: '',
                                    values: {
                                        extruder: { bool: true, type: 'heater', value: 240 },
                                        heater_bed: { bool: true, type: 'heater', value: 80 },
                                    },
                                },
                            },
                            cooldownGcode: 'TURN_OFF_HEATERS',
                        },
                    },
                }
            }
            throw { code: -32601, message: 'Namespace not found' }
        case 'server.files.get_directory': {
            const p = params?.path ?? ''
            if (p === 'gcodes')
                return {
                    dirs: [],
                    files: files.map(({ filename, modified, size }) => ({
                        filename,
                        modified,
                        size,
                        permissions: 'rw',
                    })),
                    disk_usage: { total: 1e10, used: 1e9, free: 9e9 },
                    root_info: { name: 'gcodes', permissions: 'rw' },
                }
            if (p === 'config' || configDirs.has(strip(p))) {
                const inside = p === 'config' ? '' : `${strip(p)}/`
                const here = (name) => name.startsWith(inside) && !name.slice(inside.length).includes('/')
                const info = { modified: now - 3600, size: 5000, permissions: 'rw' }
                return {
                    dirs: [...configDirs].filter(here).map((n) => ({ dirname: n.slice(inside.length), ...info })),
                    files: Object.keys(configFiles)
                        .filter(here)
                        .map((n) => ({ filename: n.slice(inside.length), ...info })),
                    disk_usage: { total: 1e10, used: 1e9, free: 9e9 },
                    root_info: { name: 'config', permissions: 'rw' },
                }
            }
            if (p === 'timelapse')
                return {
                    dirs: [],
                    files: [
                        { filename: 'timelapse_support_buse_20261212.mp4', modified: now - 86400 * 2, size: 18e6 },
                        { filename: 'timelapse_support_buse_20261212.jpg', modified: now - 86400 * 2, size: 2e5 },
                        { filename: 'timelapse_lotus_xl_20261210.mp4', modified: now - 86400 * 4, size: 42e6 },
                    ].map((f) => ({ ...f, permissions: 'rw' })),
                    disk_usage: { total: 1e10, used: 1e9, free: 9e9 },
                    root_info: { name: 'timelapse', permissions: 'rw' },
                }
            throw { code: 404, message: 'not found' }
        }
        case 'server.files.metadata': {
            const f = files.find((x) => x.filename === params?.filename)
            if (!f) throw { code: 404, message: 'not found' }
            return {
                ...f,
                layer_height: 0.24,
                first_layer_height: 0.24,
                object_height: 200,
                filament_total: 84000,
                filament_weight_total: 251,
                slicer: 'OrcaSlicer',
                gcode_start_byte: 100,
                gcode_end_byte: 900000,
                thumbnails: [{ width: 300, height: 300, size: 4000, relative_path: '.thumbs/piece.svg' }],
            }
        }
        case 'server.gcode_store':
            return { gcode_store: gcodeStore }
        case 'server.temperature_store':
            return tempSeries()
        case 'server.history.list':
            return {
                count: 37,
                jobs: [
                    {
                        job_id: '1',
                        filename: FILE,
                        status: printing ? 'in_progress' : 'completed',
                        start_time: now - 5760,
                        end_time: null,
                        print_duration: 5580,
                        total_duration: 5760,
                        filament_used: 12000,
                        exists: true,
                        metadata: { size: 1000000, modified: files[0].modified },
                    },
                    {
                        job_id: '2',
                        filename: 'Support moteur Y.gcode',
                        status: 'completed',
                        start_time: now - 90000,
                        end_time: now - 85000,
                        print_duration: 4300,
                        total_duration: 4500,
                        filament_used: 9000,
                        exists: true,
                        metadata: {},
                    },
                    {
                        job_id: '3',
                        filename: 'Test dérive Z.gcode',
                        status: 'cancelled',
                        start_time: now - 190000,
                        end_time: now - 189000,
                        print_duration: 700,
                        total_duration: 800,
                        filament_used: 1000,
                        exists: true,
                        metadata: {},
                    },
                    ...Array.from({ length: 34 }, (_, i) => ({
                        job_id: String(10 + i),
                        filename: ['Lotus XL.gcode', 'Onde.gcode', 'Bonbon.gcode', 'Support moteur Y.gcode'][i % 4],
                        status: i % 7 === 3 ? 'error' : i % 9 === 5 ? 'cancelled' : 'completed',
                        start_time: now - 250000 - i * 160000,
                        end_time: now - 240000 - i * 160000,
                        print_duration: 3000 + (i % 5) * 2400,
                        total_duration: 3400 + (i % 5) * 2400,
                        filament_used: 6000 + (i % 4) * 9000,
                        exists: true,
                        metadata: {},
                    })),
                ],
            }
        case 'server.history.totals':
            return {
                job_totals: {
                    total_jobs: 37,
                    total_time: 290000,
                    total_print_time: 268000,
                    total_filament_used: 642000,
                    longest_job: 5580,
                    longest_print: 5580,
                },
                auxiliary_totals: [],
            }
        case 'machine.update.status':
            return {
                busy: false,
                github_rate_limit: 60,
                github_requests_remaining: 55,
                github_limit_reset_time: 0,
                version_info: {
                    klipper: {
                        configured_type: 'git_repo',
                        name: 'klipper',
                        version: 'v0.14.0-17',
                        remote_version: 'v0.14.0-21',
                        full_version_string: 'v0.14.0-17-g9ef7a5b01',
                        commits_behind: [
                            { sha: 'abc', author: 'x', date: String(now), subject: 'fix', message: '', tag: null },
                        ],
                        is_valid: true,
                        is_dirty: false,
                        corrupt: false,
                        detached: false,
                        debug_enabled: false,
                        owner: 'Klipper3d',
                        repo_name: 'klipper',
                        branch: 'master',
                        remote_alias: 'origin',
                        remote_url: '',
                        recovery_url: '',
                        git_messages: [],
                        anomalies: [],
                        warnings: [],
                        info_tags: [],
                        channel: 'dev',
                        pristine: true,
                        current_hash: 'a',
                        remote_hash: 'b',
                        is_shallow: false,
                        rollback_version: '',
                    },
                    moonraker: {
                        configured_type: 'git_repo',
                        name: 'moonraker',
                        version: 'v0.9.3-12',
                        remote_version: 'v0.9.3-12',
                        full_version_string: 'v0.9.3-12',
                        commits_behind: [],
                        is_valid: true,
                        is_dirty: false,
                        corrupt: false,
                        detached: false,
                        debug_enabled: false,
                        owner: 'Arksine',
                        repo_name: 'moonraker',
                        branch: 'master',
                        remote_alias: 'origin',
                        remote_url: '',
                        recovery_url: '',
                        git_messages: [],
                        anomalies: [],
                        warnings: [],
                        info_tags: [],
                        channel: 'dev',
                        pristine: true,
                        current_hash: 'a',
                        remote_hash: 'a',
                        is_shallow: false,
                        rollback_version: '',
                    },
                    mainsail: {
                        configured_type: 'web',
                        name: 'mainsail',
                        channel: 'stable',
                        version: 'v2.19.0-tetris.1',
                        remote_version: 'v2.19.0-tetris.1',
                        rollback_version: '',
                        owner: 'Tesla31180',
                        repo_name: 'mainsail-tetris',
                        info_tags: [],
                        warnings: [],
                        anomalies: [],
                        is_valid: true,
                    },
                    system: { package_count: 0, package_list: [] },
                },
            }
        case 'server.webcams.list':
            return {
                webcams: [
                    {
                        name: 'Plateau',
                        location: 'printer',
                        service: 'mjpegstreamer-adaptive',
                        enabled: true,
                        icon: 'mdiWebcam',
                        target_fps: 15,
                        target_fps_idle: 5,
                        stream_url: '/webcam/?action=stream',
                        snapshot_url: '/webcam/?action=snapshot',
                        flip_horizontal: false,
                        flip_vertical: false,
                        rotation: 0,
                        aspect_ratio: '16:9',
                        extra_data: {},
                        source: 'database',
                        uid: 'cam-1',
                    },
                ],
            }
        case 'machine.timelapse.get_settings':
        case 'machine.timelapse.post_settings':
            Object.assign(timelapseSettings, params ?? {})
            return timelapseSettings
        case 'machine.timelapse.lastframeinfo':
            return { framecount: printing ? 312 : 0, lastframefile: printing ? 'frame000312.jpg' : '' }
        case 'printer.query_endstops.status':
            return { x: 'open', y: 'open', z: 'TRIGGERED' }
        case 'server.announcements.list':
            return { entries: [], feeds: [] }
        case 'printer.info':
            return {
                state: SCENARIO === 'shutdown' ? 'shutdown' : 'ready',
                state_message:
                    SCENARIO === 'shutdown'
                        ? "MCU 'mcu' shutdown: Timer too close\nThis often indicates a host overload."
                        : 'Printer is ready',
                hostname: 'tetris',
                software_version: 'v0.14.0-17-g9ef7a5b01',
                cpu_info: 'Raspberry Pi 4',
                klipper_path: '',
                python_path: '',
                log_file: '',
                config_file: '',
                app: 'Klipper',
            }
        case 'printer.objects.list':
            return { objects: Object.keys(status) }
        case 'printer.objects.subscribe':
        case 'printer.objects.query': {
            const wanted = params?.objects ?? {}
            return {
                eventtime: 1000,
                status: Object.fromEntries(
                    Object.keys(wanted)
                        .filter((k) => k in status)
                        .map((k) => [k, status[k]])
                ),
            }
        }
        case 'printer.gcode.script':
            journal.push(params.script)
            if (params.script === 'SDCARD_RESET_FILE')
                setStatus({ print_stats: { state: 'standby', filename: '' }, virtual_sdcard: { progress: 0 } })
            return 'ok'
        case 'server.sensors.list':
            return { sensors: {} }
        case 'machine.device_power.devices':
            throw { code: 404, message: 'not found' }
        default:
            return {}
    }
}

const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.woff2': 'font/woff2',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.webmanifest': 'application/manifest+json',
}
function body(req) {
    return new Promise((resolve) => {
        const parts = []
        req.on('data', (part) => parts.push(part))
        req.on('end', () => resolve(Buffer.concat(parts).toString()))
    })
}

/** Answers of Moonraker over http, and the controls of the test; false: a file of dist/ */
async function api(req, res, url) {
    const send = (type, text) => {
        res.writeHead(200, { 'Content-Type': type })
        res.end(text)
        return true
    }
    if (url === '/_journal') return send('application/json', JSON.stringify({ journal, configFiles }))
    if (url === '/_etat') {
        const { status: change, message } = JSON.parse(await body(req))
        if (change) setStatus(change)
        if (message) broadcast('notify_gcode_response', [message])
        return send('text/plain', 'ok')
    }
    if (url === '/_coupure') {
        cutUntil = Date.now() + Number(new URL(req.url, 'http://x').searchParams.get('s') ?? 5) * 1000
        wss.clients.forEach((client) => client.terminate())
        return send('text/plain', 'ok')
    }
    if (url === '/server/files/upload') {
        const text = await body(req)
        const field = (name) =>
            new RegExp(
                `name="${name}"(?:; filename="([^"]*)")?[^\\r]*\\r\\n(?:Content-Type[^\\r]*\\r\\n)?\\r\\n([\\s\\S]*?)\\r\\n--`
            ).exec(text)
        const file = field('file')
        const dir = field('path')?.[2] ?? ''
        const name = dir ? `${dir}/${file[1]}` : file[1]
        if ((field('root')?.[2] ?? 'gcodes') === 'config') configFiles[name] = file[2]
        else files.unshift({ filename: name, estimated_time: 0, modified: Date.now() / 1000, size: file[2].length })
        broadcast('notify_filelist_changed', [
            {
                action: 'create_file',
                item: {
                    root: field('root')?.[2] ?? 'gcodes',
                    path: name,
                    modified: Date.now() / 1000,
                    size: 100,
                    permissions: 'rw',
                },
            },
        ])
        return send('application/json', JSON.stringify({ item: { path: name, root: 'config' } }))
    }
    if (url.startsWith('/server/files/config/')) {
        const name = url.slice('/server/files/config/'.length)
        return send('text/plain', configFiles[name] ?? `# ${name}\n[gcode_macro EXEMPLE]\ngcode:\n    G28\n`)
    }
    if (url.endsWith('/piece.svg'))
        return send(
            'image/svg+xml',
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><path d="M60 220 150 60 240 220 150 260z" fill="#F08A00"/><path d="M150 60 240 220 150 260z" fill="#C46812"/></svg>'
        )
    if (url.startsWith('/server/files/gcodes/')) {
        const name = url.slice('/server/files/gcodes/'.length)
        return send('text/plain', `; HEADER\n${'; thumbnail AAAA\n'.repeat(4000)}${startLines[name] ?? 'G28'}\nG1 X1\n`)
    }
    return false
}

const server = http.createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0])
    if (await api(req, res, url)) return
    let file = path.join(DIST, url)
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory())
        file = path.join(DIST, 'index.html')
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
})

const wss = new WebSocketServer({ server, path: '/websocket' })
wss.on('connection', (ws) => {
    if (Date.now() < cutUntil) {
        ws.terminate()
        return
    }
    console.log('conn')
    ws.on('close', (c, r) => {
        console.log('closed', c, String(r))
        clearInterval(timer)
    })
    let tick = 0
    const timer = setInterval(() => {
        tick++
        ws.send(
            JSON.stringify({
                jsonrpc: '2.0',
                method: 'notify_proc_stat_update',
                params: [
                    {
                        moonraker_stats: { time: Date.now() / 1000, cpu_usage: 2, memory: 40000, mem_units: 'kB' },
                        cpu_temp: 44 + Math.sin(tick / 10),
                        network: {},
                        system_cpu_usage: { cpu: 2.3 },
                        system_memory: {},
                        websocket_connections: 1,
                    },
                ],
            })
        )
        if (printing)
            ws.send(
                JSON.stringify({
                    jsonrpc: '2.0',
                    method: 'notify_status_update',
                    params: [
                        {
                            print_stats: { total_duration: status.print_stats.total_duration },
                            extruder: { temperature: status.extruder.temperature + Math.sin(tick / 3) * 0.6 },
                            heater_bed: { temperature: status.heater_bed.temperature + Math.sin(tick / 5) * 0.3 },
                        },
                        1000 + tick,
                    ],
                })
            )
    }, 1000)
    ws.on('message', (data) => {
        const msg = JSON.parse(String(data))
        let reply
        try {
            reply = { jsonrpc: '2.0', id: msg.id, result: rpc(msg.method, msg.params) }
        } catch (error) {
            reply = { jsonrpc: '2.0', id: msg.id, error }
        }
        ws.send(JSON.stringify(reply))
        if (msg.method === 'printer.gcode.script') {
            ws.send(
                JSON.stringify({
                    jsonrpc: '2.0',
                    method: 'notify_gcode_response',
                    params: [`// reçu : ${msg.params.script}`],
                })
            )
        }
    })
})
server.listen(PORT, () => console.log(`mock ${SCENARIO} on ${PORT}`))
