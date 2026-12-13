class Component extends DCLogic {
constructor(props) {
super(props);
this.state = {
sheet: 'courbes',
subs: { courbes: 'buse', impression: 'controle', chauffe: 'temps', filament: 'bobines', plateau: 'maillage', entretien: 'nettoyage', fichiers: 'gcodes', machine: 'maj', console: 'journal' },
paused: false,
edit: false,
embedded: ['console', 'chauffe'],
hidden: [],
pos: {},
vals: { speed: 100, flow: 100, fan: 80, nozzle: 215, bed: 60, z: 0, zstep: 0.01 },
log: [
['20:18', 'ok', 'info'], ['19:40', '// buffer : T0 en FEED', 'info'], ['18:54', 'G28 · palpage de chauffe 3/3', 'info'],
['18:53', 'BED_MESH_PROFILE LOAD=default', 'info'], ['18:47', 'Matériau : PLANATURAL | PA = 0.058', 'info'],
['18:47', 'Soak plateau : 5 min (plateau à 45 °C)', 'info'], ['18:47', '[RP2040] Check filament OK — démarrage autorisé', 'info'],
['18:46', '› START_PRINT MATERIAL=PLANATURAL', 'cmd'], ['18:46', '› SDCARD_PRINT_FILE « Aile x 10 »', 'cmd'],
['18:40', 'MCU_VERSIONS : SKR v0.14.0-17 · XIAO 2.1', 'info']
],
range: 'all',
off: {},
hov: {}
};
}
renderVals() {
const Y = '#D4FF00';
// Poids restant des bobines : prêt, mais masqué tant que le nouveau firmware du buffer ne l'envoie pas. Passer à true pour l'afficher.
const SHOW_GRAMS = false;
const st = this.state;
const V = st.vals;

// Dégradé de température : ardoise (froid) → sauge → jaune acide → orange (très chaud)
const STOPS = [[0, [91, 107, 140]], [0.45, [167, 184, 154]], [0.75, [212, 255, 0]], [1, [255, 138, 31]]];
const TG = 'linear-gradient(90deg,#5B6B8C 0%,#A7B89A 45%,#D4FF00 75%,#FF8A1F 100%)';
const heat = (t) => {
t = Math.max(0, Math.min(1, t));
for (let i = 1; i < STOPS.length; i++) {
if (t <= STOPS[i][0]) {
const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i], k = (t - a) / (b - a);
return 'rgb(' + ca.map((v, j) => Math.round(v + (cb[j] - v) * k)).join(',') + ')';
}
}
return 'rgb(255,138,31)';
};
const pct = (v, lo, hi) => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)).toFixed(1) + '%';

const push = (lines, extra) => this.setState(Object.assign({ log: lines.map((l) => ['20:18', l[0], l[1]]).concat(st.log).slice(0, 16) }, extra || {}));
const GUARD = /^(FLASH_|FIRMWARE_RESTART|RESTART|SHUTDOWN|G28|BED_MESH_CALIBRATE|PROBE_|NETTOYAGE_|UNLOAD_FILAMENT|CLEAN_NOZZLE)/;
const send = (macro) => {
if (macro === 'PAUSE') { const m = st.paused ? 'RESUME' : 'PAUSE'; push([['› ' + m, 'cmd']], { paused: !st.paused }); return; }
if (GUARD.test(macro)) { push([['✕ ' + macro + ' refusé — impression en cours', 'err']]); return; }
push([['› ' + macro, 'cmd']]);
};
const setVal = (patch, cmd) => push([['› ' + cmd, 'cmd']], { vals: Object.assign({}, V, patch) });

// Curseur : la piste est découpée en zones cliquables (glisser dans la vraie page), − / + pour le réglage fin
const slider = (o) => {
const v = V[o.key];
const clamp = (x) => Math.max(o.min, Math.min(o.max, Math.round(x)));
const set = (x) => setVal({ [o.key]: x }, o.cmd(x));
const zones = [];
for (let i = 0; i < o.n; i++) {
const x = clamp(o.min + i * (o.max - o.min) / (o.n - 1));
zones.push({ label: o.label + ' : ' + x + o.unit, go: () => set(x) });
}
const isTemp = o.kind === 'temp';
const sub = isTemp
? (v ? 'visée ' + v + ' °C' : 'éteint') + ' · ' + (v > o.actual + 2 ? 'chauffe' : v < o.actual - 2 ? 'refroidit' : 'stable')
: o.sub;
return {
label: o.label, sub, edit: true, zones,
val: isTemp ? o.actual + '°' : v + o.unit,
valStyle: 'font-size:30px;color:' + (isTemp ? heat((o.actual - o.lo) / (o.hi - o.lo)) : '#F0EEE3'),
track: 'position:absolute;left:0;right:0;top:11px;height:6px;border-radius:6px;background:' + (isTemp ? TG : 'rgba(240,238,227,.12)'),
fill: isTemp ? 'display:none' : 'position:absolute;left:0;top:11px;height:6px;border-radius:6px;background:' + Y + ';transition:width .3s;width:' + pct(v, o.min, o.max),
mark: isTemp ? 'position:absolute;top:5px;width:2px;height:18px;margin-left:-1px;border-radius:1px;background:#F0EEE3;opacity:.75;left:' + pct(o.actual, o.min, o.max) : 'display:none',
thumb: 'position:absolute;top:5px;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:#F0EEE3;border:3px solid #0E0F0A;box-shadow:0 0 0 2px ' + Y + ';box-sizing:border-box;pointer-events:none;transition:left .3s cubic-bezier(.2,.8,.2,1);left:' + pct(v, o.min, o.max),
minusLabel: o.label + ' moins ' + o.fine + o.unit, plusLabel: o.label + ' plus ' + o.fine + o.unit,
minus: () => set(clamp(v - o.fine)), plus: () => set(clamp(v + o.fine))
};
};
const readOnly = (label, actual, lo, hi) => ({
label, sub: 'lecture seule', edit: false, zones: [], val: actual + '°',
valStyle: 'font-size:30px;color:' + heat((actual - lo) / (hi - lo)),
track: 'position:absolute;left:0;right:0;top:11px;height:6px;border-radius:6px;opacity:.6;background:' + TG,
fill: 'display:none', thumb: 'display:none',
mark: 'position:absolute;top:5px;width:2px;height:18px;margin-left:-1px;border-radius:1px;background:#F0EEE3;left:' + pct(actual, lo, hi)
});
const ROWS = {
impression: () => [
slider({ key: 'speed', label: 'Vitesse', sub: 'M220 · facteur de vitesse', unit: ' %', min: 10, max: 200, n: 20, fine: 5, cmd: (x) => 'M220 S' + x }),
slider({ key: 'flow', label: 'Débit', sub: 'M221 · facteur d’extrusion', unit: ' %', min: 80, max: 120, n: 21, fine: 1, cmd: (x) => 'M221 S' + x }),
slider({ key: 'fan', label: 'Ventilateur pièce', sub: 'M106 · refroidissement', unit: ' %', min: 0, max: 100, n: 21, fine: 5, cmd: (x) => 'M106 S' + Math.round(x * 2.55) })
],
chauffe: (compact) => [
slider({ key: 'nozzle', kind: 'temp', label: 'Buse', unit: ' °C', min: 0, max: 280, n: 29, fine: 5, actual: 215, lo: 20, hi: 280, cmd: (x) => 'M104 S' + x }),
slider({ key: 'bed', kind: 'temp', label: 'Plateau', unit: ' °C', min: 0, max: 110, n: 23, fine: 5, actual: 60, lo: 20, hi: 110, cmd: (x) => 'M140 S' + x })
].concat(compact ? [] : [readOnly('Carte SKR 1.4', 38, 20, 80), readOnly('Raspberry Pi', 44, 20, 80)])
};

const R = [
{ id: 'impression', label: 'Impression', icon: 'M8 5v14M16 5v14', w: 'controle', subs: [
{ id: 'controle', label: 'Contrôles', desc: 'Vitesse, débit, ventilateur', view: 'controls', rows: 'impression' },
{ id: 'zoffset', label: 'Décalage Z', desc: 'Premières couches en direct', view: 'zoffset' },
{ id: 'couche', label: 'Pause à la couche', desc: 'Prévoir un arrêt', view: 'actions', items: [
['Pause à la couche 400', 'LAYER=400', 'SET_PAUSE_AT_LAYER LAYER=400'], ['Pause à la couche suivante', 'NEXT', 'SET_PAUSE_NEXT_LAYER ENABLE=1'], ['Annuler les pauses prévues', 'OFF', 'SET_PAUSE_AT_LAYER ENABLE=0']] }
] },
{ id: 'chauffe', label: 'Chauffe', icon: 'M10 4a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0zM12 11v6', w: 'temps', subs: [
{ id: 'temps', label: 'Températures', desc: 'Buse, plateau, cartes', view: 'controls', rows: 'chauffe' },
{ id: 'prechauffe', label: 'Préchauffe', desc: 'Par matériau', view: 'actions', items: [
['PLA', '215 / 60', 'PRESET_PLA'], ['Plateau seul 60 °C', 'M140', 'PRESET_BED'], ['Tout couper', 'OFF', 'PRESET_OFF']] }
] },
{ id: 'filament', label: 'Outils & filament', icon: 'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z', w: 'outil', subs: [
{ id: 'bobines', label: 'Bobines & outils', desc: 'État de T0 · T1', view: 'bobines' },
{ id: 'outil', label: "Changer d'outil", desc: 'Servo 175° / 5°', view: 'actions', items: [['Passer sur T0', 'servo 175°', 'T0'], ['Passer sur T1', 'servo 5°', 'T1']] },
{ id: 'decharge', label: 'Décharger', desc: 'Rétracter et libérer', view: 'actions', items: [
['Décharger T0', 'UNLOAD_FILAMENT1', 'UNLOAD_FILAMENT1'], ['Décharger T1', 'UNLOAD_FILAMENT2', 'UNLOAD_FILAMENT2'], ['Nettoyer la buse', 'wiper', 'CLEAN_NOZZLE']] },
{ id: 'buffer', label: 'Buffer', desc: 'XIAO RP2040', view: 'stats', items: [
['Mode', 'FEED', 'pousse T0', Y], ['Verrou', 'LOCK', 'pendant l’impression', '#9C9B8C'], ['Firmware', '2.1', 'à jour', Y]] }
] },
{ id: 'plateau', label: 'Plateau', icon: 'M3 17l5-4 4 3 4-6 5 5M3 21h18', w: 'maillage', subs: [
{ id: 'maillage', label: 'Maillage', desc: '10 × 10 · profil default', view: 'mesh' },
{ id: 'calibration', label: 'Calibration', desc: 'Palpeur, origine', view: 'actions', items: [
['Nouveau maillage', 'BED_MESH', 'BED_MESH_CALIBRATE'], ['Précision du palpeur', '10 mesures', 'PROBE_ACCURACY SAMPLES=10'], ['Régler le décalage Z', 'PROBE_CALIBRATE', 'PROBE_CALIBRATE'], ['Origine des axes', 'G28', 'G28']] }
] },
{ id: 'entretien', label: 'Entretien', icon: 'M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2 8 12.7 4 8.8l5.5-.8z', w: 'nettoyage', subs: [
{ id: 'nettoyage', label: 'Nettoyage des axes', desc: 'X, Y, Z, buse', view: 'actions', items: [
['Nettoyage X', '≈ 45 s', 'NETTOYAGE_X'], ['Nettoyage Y', '≈ 40 s', 'NETTOYAGE_Y'], ['Nettoyage Z', '≈ 4 min', 'NETTOYAGE_Z'], ['Nettoyer la buse', 'wiper', 'CLEAN_NOZZLE']] },
{ id: 'reglages', label: 'Réglages', desc: '_NETTOYAGE_CONFIG', view: 'stats', items: [
['Axe X', '5×', '5 → 428 mm · 100 mm/s', '#9C9B8C'], ['Axe Y', '5×', '5 → 355 mm · 100 mm/s', '#9C9B8C'], ['Axe Z', '5×', '10 → 300 mm · 12 mm/s', '#9C9B8C']] }
] },
{ id: 'fichiers', label: 'Fichiers', icon: 'M6 3h8l4 4v14H6zM14 3v4h4', w: 'gcodes', subs: [
{ id: 'gcodes', label: 'G-codes', desc: 'Prêts à imprimer', view: 'list', items: [
['Aile x 10_PLANATURAL_4h3m.gcode', '4 h 03 · PLA Natural', 'en cours', Y], ['Support moteur Y.gcode', '1 h 12 · PETG', 'ensuite', '#9C9B8C'], ['Test dérive Z.gcode', '0 h 20 · PLA', 'ensuite', '#9C9B8C']] },
{ id: 'config', label: 'Configuration', desc: 'printer.cfg et macros', view: 'list', items: [
['printer.cfg', 'matériel + includes', 'ouvrir', '#9C9B8C'], ['macros/impression.cfg', 'START_PRINT · _MATERIAUX', 'ouvrir', '#9C9B8C'], ['macros/outils.cfg', 'T0 · T1 · déchargement', 'ouvrir', '#9C9B8C'], ['macros/entretien.cfg', 'nettoyages', 'ouvrir', '#9C9B8C']] },
{ id: 'historique', label: 'Historique', desc: 'Impressions passées', view: 'list', items: [['Aile x 10', 'démarré à 18:46 · 37 %', 'en cours', Y]] }
] },
{ id: 'machine', label: 'Machine', icon: 'M14 7a4 4 0 0 0-5 5l-5 5 3 3 5-5a4 4 0 0 0 5-5l-3 3-3-3z', w: 'maj', subs: [
{ id: 'cartes', label: 'Cartes', desc: 'SKR, XIAO, Pi', view: 'stats', items: [
['SKR 1.4', 'v0.14', '0.14.0-17 · à jour', Y], ['XIAO', '2.1', 'buffer · à jour', Y], ['Raspberry Pi', '44°', '2 % CPU · 14 % mém.', '#9C9B8C']] },
{ id: 'maj', label: 'Mises à jour', desc: 'Flash par USB', view: 'actions', items: [
['Vérifier les versions', 'MCU_VERSIONS', 'MCU_VERSIONS'], ['Mettre la SKR à jour', '≈ 2 min', 'FLASH_SKR'], ['Mettre le XIAO à jour', '≈ 30 s', 'FLASH_XIAO']] },
{ id: 'systeme', label: 'Système', desc: 'Redémarrer, éteindre', view: 'actions', items: [
['Redémarrer Klipper', 'RESTART', 'RESTART'], ['Redémarrer le firmware', 'FIRMWARE_RESTART', 'FIRMWARE_RESTART'], ['Éteindre le Pi', 'shutdown', 'SHUTDOWN']] }
] },
{ id: 'courbes', label: 'Courbes', icon: 'M3 20h18M4 16l4-5 4 3 7-9', w: 'buse', subs: [
{ id: 'buse', label: 'Buse & plateau', desc: 'Températures et consignes', view: 'chart', chart: 'main' },
{ id: 'cartes', label: 'Cartes', desc: 'SKR 1.4 et Raspberry Pi', view: 'chart', chart: 'boards' }
] },
{ id: 'console', label: 'Console', icon: 'M4 6l5 6-5 6M12 18h8', w: 'journal', tag: 'klippy · en direct', subs: [
{ id: 'journal', label: 'Journal', desc: 'Commandes et messages', view: 'console' }
] }
];
const byId = {}; R.forEach((r) => { byId[r.id] = r; });

const PRESETS = {
PRESET_PLA: [{ nozzle: 215, bed: 60 }, 'M104 S215 · M140 S60'],
PRESET_BED: [{ bed: 60 }, 'M140 S60'],
PRESET_OFF: [{ nozzle: 0, bed: 0 }, 'TURN_OFF_HEATERS']
};
const run = (macro) => { if (PRESETS[macro]) setVal(PRESETS[macro][0], PRESETS[macro][1]); else send(macro); };

const MESH = [
[-0.271611,-0.169763,-0.105414,-0.035125,0.029712,0.059623,0.049604,0.007919,-0.067934,-0.144619],
[-0.212428,-0.123079,-0.059564,-0.014275,0.040562,0.054640,0.042954,0.009602,-0.066250,-0.162102],
[-0.205744,-0.113895,-0.062880,-0.024258,0.033079,0.034657,0.027138,-0.007881,-0.081233,-0.193751],
[-0.196562,-0.105546,-0.051198,-0.023409,0.015595,0.026339,0.012154,-0.020365,-0.101217,-0.234569],
[-0.211288,-0.120272,-0.072590,-0.037301,-0.001631,0.002447,-0.006739,-0.038424,-0.121776,-0.252628],
[-0.205167,-0.112485,-0.071469,-0.037014,-0.001344,-0.004766,-0.023951,-0.060637,-0.149822,-0.286508],
[-0.196256,-0.111908,-0.071726,-0.043103,-0.007433,-0.005856,-0.028374,-0.064226,-0.155078,-0.295097],
[-0.179507,-0.106825,-0.070809,-0.043854,-0.014850,-0.021606,-0.038291,-0.074143,-0.167495,-0.306681],
[-0.176974,-0.107625,-0.077443,-0.055488,-0.028151,-0.027406,-0.051592,-0.087444,-0.179963,-0.309981],
[-0.164441,-0.089259,-0.066577,-0.049622,-0.034785,-0.044040,-0.067392,-0.116578,-0.214930,-0.340782]
];
const mesh = [];
for (let r = MESH.length - 1; r >= 0; r--) for (let k = 0; k < 10; k++) mesh.push({ style: 'aspect-ratio:1;border-radius:4px;background:' + heat((MESH[r][k] + 0.340782) / 0.400405) });

// Historique des températures : un relevé toutes les 30 s depuis 18:40 (exemple réaliste du print en cours)
const HIST = this._hist || (this._hist = (() => {
const out = [];
let n = 24, b = 22, skr = 31, pi = 41;
for (let i = 0; i <= 196; i++) {
const m = 18 * 60 + 40 + i / 2;
const tb = m < 18 * 60 + 46 ? 0 : m < 18 * 60 + 52 ? 45 : 60;
const tn = m < 18 * 60 + 52 ? 0 : m < 18 * 60 + 55 ? 150 : 215;
b += ((tb || 22) - b) * 0.2 + (tb ? Math.sin(i * 1.7) * 0.25 : 0);
n += ((tn || 24) - n) * (tn ? 0.42 : 0.15) + (tn ? Math.sin(i * 2.3) * 0.6 : 0);
skr += ((m > 18 * 60 + 46 ? 38 : 31) - skr) * 0.05 + Math.sin(i * 0.9) * 0.15;
pi += (44 - pi) * 0.04 + Math.sin(i * 1.3) * 0.2;
const hh = Math.floor(m / 60), mm = Math.floor(m % 60), ss = (m % 1) ? '30' : '00';
out.push({ t: hh + ':' + String(mm).padStart(2, '0'), ts: hh + ':' + String(mm).padStart(2, '0') + ':' + ss, n: Math.round(n * 10) / 10, b: Math.round(b * 10) / 10, tn, tb, skr: Math.round(skr * 10) / 10, pi: Math.round(pi * 10) / 10 });
}
return out;
})());
const RANGES = [['10', '10 min', 20], ['30', '30 min', 60], ['60', '1 h', 120], ['all', 'Depuis le début', HIST.length - 1]];
const C1 = '#D4FF00', C2 = '#9AA9FF';
const chart = (kind, key, compact) => {
const rg = RANGES.find((r) => r[0] === st.range) || RANGES[1];
const pts = HIST.slice(HIST.length - 1 - rg[2]);
const last = pts.length - 1;
const S = kind === 'main'
? [{ id: 'n', label: 'Buse', c: C1, tg: 'tn', live: V.nozzle }, { id: 'b', label: 'Plateau', c: C2, tg: 'tb', live: V.bed }]
: [{ id: 'skr', label: 'SKR 1.4', c: C1 }, { id: 'pi', label: 'Raspberry Pi', c: C2 }];
const lo = kind === 'main' ? 0 : 20, hi = kind === 'main' ? 250 : 60;
const ticks = kind === 'main' ? [0, 50, 100, 150, 200, 250] : [20, 30, 40, 50, 60];
const X = (i) => (i / last) * 1000, Yv = (v) => 100 - (v - lo) / (hi - lo) * 100;
const on = (sid) => !st.off[sid];
const line = (sid) => on(sid) ? pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Yv(p[sid]).toFixed(2)).join(' ') : '';
const target = (srs) => {
if (!srs.tg || !on(srs.id)) return '';
let d = '', prev = null;
pts.forEach((p, i) => {
const v = i === last ? srs.live : p[srs.tg];
if (!v) { prev = null; return; }
d += (prev === null ? 'M' : 'L') + X(i).toFixed(1) + ' ' + (prev === null ? Yv(v) : Yv(prev)).toFixed(2) + ' ';
if (prev !== null && prev !== v) d += 'L' + X(i).toFixed(1) + ' ' + Yv(v).toFixed(2) + ' ';
prev = v;
});
return d.trim();
};
const p1 = line(S[0].id);
const H = compact ? 140 : 190;
const hv = st.hov[key];
const hi2 = hv === undefined || hv === null ? null : Math.min(last, hv);
const pctX = (i) => (i / last * 100).toFixed(2) + '%';
const pctY = (v) => Yv(v).toFixed(2) + '%';
const nz = compact ? 30 : 48;
const zones = [];
for (let z = 0; z < nz; z++) {
const i = Math.round((z + 0.5) / nz * last);
zones.push({ label: pts[i].ts, go: () => this.setState({ hov: Object.assign({}, this.state.hov, { [key]: i }) }) });
}
const visible = S.filter((x) => on(x.id));
return {
aria: (kind === 'main' ? 'Courbes de température de la buse et du plateau' : 'Température des cartes') + ', ' + rg[1] + ', jusqu’à ' + pts[last].t,
box: 'position:relative;height:' + H + 'px;margin:4px 0 0',
c1: C1, c2: C2,
p1, p2: line(S[1].id),
a1: p1 ? p1 + ' L1000 100 L0 100 Z' : '',
t1: target(S[0]), t2: target(S[1]),
grid: ticks.map((v) => ({ label: v + '°', style: 'position:absolute;left:0;right:0;height:0;border-top:1px solid rgba(240,238,227,' + (v === lo ? '.16' : '.06') + ');top:' + pctY(v) })),
ends: visible.map((x) => {
const v = pts[last][x.id];
return { label: x.label + ' ' + Math.round(v) + '°',
style: 'position:absolute;right:0;transform:translateY(-130%);font:600 11px Urbanist,sans-serif;color:#F0EEE3;display:flex;align-items:center;gap:5px;white-space:nowrap;top:' + pctY(v),
dot: 'width:8px;height:8px;border-radius:50%;background:' + x.c };
}),
legend: S.map((x) => ({ label: x.label, on: on(x.id) ? 'true' : 'false', val: Math.round(pts[last][x.id]) + '°',
style: 'display:inline-flex;align-items:center;gap:6px;height:28px;' + (on(x.id) ? '' : 'opacity:.4;text-decoration:line-through'),
dot: 'width:8px;height:8px;border-radius:50%;background:' + x.c,
toggle: () => this.setState({ off: Object.assign({}, st.off, { [x.id]: !st.off[x.id] }) }) })),
ranges: RANGES.map((r) => ({ label: r[1], on: r[0] === rg[0] ? 'true' : 'false',
style: r[0] === rg[0] ? 'border-color:' + Y + ';background:' + Y + ';color:#0E0F0A' : '',
go: () => this.setState({ range: r[0], hov: {} }) })),
xl: [pts[0].t, pts[Math.round(last / 2)].t, 'maintenant'].map((label) => ({ label })),
zones,
leave: () => this.setState({ hov: Object.assign({}, this.state.hov, { [key]: null }) }),
cross: hi2 === null ? 'display:none' : 'position:absolute;top:0;bottom:0;width:1px;background:rgba(240,238,227,.35);pointer-events:none;left:' + pctX(hi2),
dots: hi2 === null ? [] : visible.map((x) => ({ style: 'position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;pointer-events:none;box-shadow:0 0 0 2px #12130E;background:' + x.c + ';left:' + pctX(hi2) + ';top:' + pctY(pts[hi2][x.id]) })),
tip: hi2 === null ? 'display:none' : 'position:absolute;top:6px;white-space:nowrap;padding:9px 12px;border-radius:12px;background:rgba(14,15,10,.92);border:1px solid rgba(240,238,227,.14);pointer-events:none;' + (hi2 / last > 0.6 ? 'right:calc(100% - ' + pctX(hi2) + ' + 12px)' : 'left:calc(' + pctX(hi2) + ' + 12px)'),
tipTime: hi2 === null ? '' : pts[hi2].ts,
tipLines: hi2 === null ? [] : visible.map((x) => ({ label: x.label, val: pts[hi2][x.id].toFixed(1) + '°' + (x.tg ? ' / ' + (pts[hi2][x.tg] || 'off') : ''), dot: 'width:8px;height:8px;border-radius:50%;background:' + x.c }))
};
};
const trows = () => HIST.filter((p, i) => (HIST.length - 1 - i) % 20 === 0).slice(-9).reverse().map((p) => ({ t: p.t, n: p.n.toFixed(1) + ' °C', b: p.b.toFixed(1) + ' °C', tg: (p.tn || '—') + ' / ' + (p.tb || '—') }));

const fmtZ = (z) => (z >= 0 ? '+' : '−') + Math.abs(z).toFixed(3).replace('.', ',');
const r3 = (x) => Math.round(x * 1000) / 1000;
const zData = () => ({
val: fmtZ(V.z), stepTxt: String(V.zstep).replace('.', ','),
note: V.z === 0 ? 'aucun ajustement pendant ce print' : 'appliqué en direct · pas encore enregistré',
steps: [0.005, 0.01, 0.025, 0.05].map((s) => ({ label: String(s).replace('.', ','),
style: s === V.zstep ? 'border-color:' + Y + ';color:#0E0F0A;background:' + Y : '',
go: () => this.setState({ vals: Object.assign({}, V, { zstep: s }) }) })),
up: () => setVal({ z: r3(V.z + V.zstep) }, 'SET_GCODE_OFFSET Z_ADJUST=+' + V.zstep + ' MOVE=1'),
down: () => setVal({ z: r3(V.z - V.zstep) }, 'SET_GCODE_OFFSET Z_ADJUST=-' + V.zstep + ' MOVE=1'),
reset: () => setVal({ z: 0 }, 'SET_GCODE_OFFSET Z=0 MOVE=1'),
save: () => push([['// enregistré au prochain SAVE_CONFIG, après l’impression', 'info'], ['› Z_OFFSET_APPLY_PROBE', 'cmd']])
});

const buildSub = (rub, sub, compact) => {
const out = { v: {}, items: [], top: [], hasTop: false, rows: [], spools: [], mesh: [], logs: [], chips: [], trows: [], ch: {}, z: zData(), linesStyle: '', meshGo: () => send('BED_MESH_CALIBRATE') };
['actions', 'list', 'stats', 'bobines', 'mesh', 'controls', 'zoffset', 'console', 'chart', 'table'].forEach((k) => { out.v[k] = sub.view === k; });
if (sub.view === 'actions') {
out.items = sub.items.map(([label, hint, macro], i) => {
const primary = i === 0;
return { label, hint, style: primary ? 'background:' + Y + ';color:#0E0F0A;border-color:' + Y + ';font-weight:600' : '', hintStyle: primary ? 'color:#3A392F' : '', go: () => run(macro) };
});
} else if (sub.view === 'list') {
out.items = sub.items.map(([label, hint, tag, col]) => ({ label, hint, tag, tagStyle: 'color:' + col, go: () => push([['// ' + label + ' ouvert', 'info']]) }));
} else if (sub.view === 'stats') {
out.items = sub.items.map(([label, value, note, col]) => ({ label, value, note, noteStyle: 'font-size:13px;margin-top:6px;color:' + col }));
} else if (sub.view === 'controls') {
out.rows = ROWS[sub.rows](compact);
if (sub.rows === 'impression' && !compact) {
out.hasTop = true;
out.top = [
{ label: st.paused ? 'Reprendre' : 'Pause', hint: st.paused ? 'RESUME' : 'PAUSE', style: 'background:' + Y + ';color:#0E0F0A;border-color:' + Y + ';font-weight:600', hintStyle: 'color:#3A392F', go: () => send('PAUSE') },
{ label: "Annuler l'impression", hint: 'CANCEL_PRINT', style: '', hintStyle: '', go: () => send('CANCEL_PRINT') }
];
}
} else if (sub.view === 'bobines') {
out.spools = [
{ tool: 'T0', state: 'actif · feed', mat: 'PLA Natural', g: '612', pct: 61, sw: '#E9E1CF', note: '≈ 205 m · suffit pour ce print', servo: 'servo 175° · buffer feed', on: true },
{ tool: 'T1', state: 'rétracté · hold', mat: 'PLA Noir', g: '840', pct: 84, sw: '#16170F', note: '≈ 282 m', servo: 'servo 5° · rétracté', on: false }
].map((b) => ({ tool: b.tool, state: b.state, mat: b.mat, g: b.g, note: SHOW_GRAMS ? b.note : b.servo,
hasG: SHOW_GRAMS, noG: !SHOW_GRAMS, word: b.on ? 'ACTIF' : 'PRÊT',
wordStyle: 'font-size:56px;margin-top:4px;color:' + (b.on ? Y : '#F0EEE3'),
card: 'padding:18px;border-radius:18px;background:rgba(240,238,227,.05);border:1px solid ' + (b.on ? 'rgba(212,255,0,.4)' : 'rgba(240,238,227,.07)'),
tagStyle: 'color:' + (b.on ? Y : '#9C9B8C'),
swatch: 'width:22px;height:22px;border-radius:50%;border:2px solid rgba(240,238,227,.3);background:' + b.sw,
bar: 'width:' + b.pct + '%;height:100%;border-radius:6px;background:' + (b.on ? Y : 'rgba(240,238,227,.55)') }));
} else if (sub.view === 'chart') {
out.ch = chart(sub.chart, (compact ? 'w-' : 'cur-') + rub.id + '-' + sub.id, compact);
} else if (sub.view === 'table') {
out.trows = trows();
} else if (sub.view === 'mesh') {
out.mesh = mesh;
} else if (sub.view === 'console') {
const many = st.embedded.filter((x) => !st.pos[x]).length > 1;
out.logs = st.log.slice(0, compact && many ? 8 : 14).map(([t, txt, kind], i) => ({ t, txt,
style: 'font:400 12.5px/1.45 "JetBrains Mono",monospace;opacity:' + Math.max(0.3, 1 - i * 0.07).toFixed(2) + ';color:' + (kind === 'cmd' ? Y : kind === 'err' ? '#FF8A70' : '#C9C7B8') }));
out.chips = ['M114', 'MCU_VERSIONS', 'QUERY_ENDSTOPS'].map((c) => ({ label: c, go: () => send(c) }));
out.linesStyle = 'margin-top:14px;height:' + (compact ? (many ? 210 : 380) : 240) + 'px;overflow:hidden;display:flex;flex-direction:column;gap:9px;-webkit-mask-image:linear-gradient(180deg,#000 35%,transparent 100%);mask-image:linear-gradient(180deg,#000 35%,transparent 100%)';
}
return out;
};

const without = (arr, id) => arr.filter((x) => x !== id);
const pin = (id, e) => {
rootFrom(e);
this.setState({ embedded: without(st.embedded, id).concat([id]), sheet: st.sheet === id ? null : st.sheet });
Object.keys(this.state.pos).forEach((fid, i) => later(() => resolve(fid), 120 + i * 90));
};
const hide = (id) => this.setState({ hidden: without(st.hidden, id).concat([id]), sheet: st.sheet === id ? null : st.sheet });

const inDock = R.filter((r) => st.embedded.indexOf(r.id) < 0 && st.hidden.indexOf(r.id) < 0);
const dockList = [{ id: null, label: 'Accueil', icon: 'M4 11l8-7 8 7M6 10v10h12V10' }].concat(inDock);
const dock = dockList.map((d, i) => {
const on = d.id === null ? !st.sheet : st.sheet === d.id;
return { label: d.label, icon: d.icon,
wrap: 'position:relative;display:inline-flex' + (st.edit && d.id ? ';animation:wiggle .35s ease-in-out ' + (i % 2 ? '-.17s ' : '') + 'infinite alternate' : ''),
style: on ? 'background:' + Y + ';color:#0E0F0A' : 'background:transparent;color:#C9C7B8',
go: () => this.setState({ sheet: (d.id === null || st.sheet === d.id) ? null : d.id }),
edit: !!(st.edit && d.id),
hide: () => hide(d.id), pin: (e) => pin(d.id, e),
hideLabel: 'Masquer ' + d.label, pinLabel: 'Détacher ' + d.label + ' dans le fond' };
});

// Placement sans chevauchement : on mesure la page, puis on écarte la rubrique des autres rubriques,
// de la sphère, des cartes autour et du dock jusqu'à la place libre la plus proche.
const rootFrom = (e) => {
const el = e && e.currentTarget && e.currentTarget.closest ? e.currentTarget.closest('[data-root]') : null;
if (el) this._root = el;
return this._root || null;
};
const resolve = (id) => {
const root = this._root;
if (!root || !root.querySelector) return;
const rr = root.getBoundingClientRect();
const sc = rr.width / (root.offsetWidth || rr.width) || 1;
const W = root.offsetWidth || rr.width, H = root.offsetHeight || rr.height;
const box = (el) => { const r = el.getBoundingClientRect(); return { l: (r.left - rr.left) / sc, t: (r.top - rr.top) / sc, w: r.width / sc, h: r.height / sc }; };
const meEl = root.querySelector('section.widget[data-wid="' + id + '"]');
if (!meEl) return;
const me = box(meEl);
const others = Array.from(root.querySelectorAll('section.widget')).filter((el) => el !== meEl)
.concat(Array.from(root.querySelectorAll('[data-obs]'))).map(box).filter((o) => o.w > 0 && o.h > 0);
const G = 16, TOP = 110;
const hit = (c) => others.some((o) => c.l < o.l + o.w + G && c.l + me.w + G > o.l && c.t < o.t + o.h + G && c.t + me.h + G > o.t);
const inside = (c) => c.l >= 0 && c.t >= TOP && c.l + me.w <= W && c.t + me.h <= H;
if (inside(me) && !hit(me)) return;
const cands = [];
others.forEach((o) => {
cands.push({ l: me.l, t: o.t + o.h + G }, { l: me.l, t: o.t - me.h - G }, { l: o.l - me.w - G, t: me.t }, { l: o.l + o.w + G, t: me.t },
{ l: o.l - me.w - G, t: o.t }, { l: o.l + o.w + G, t: o.t }, { l: o.l, t: o.t + o.h + G });
});
cands.push({ l: 36, t: TOP + 8 }, { l: W - me.w - 36, t: TOP + 8 });
const ok = cands.map((c) => ({ l: Math.max(0, Math.min(W - me.w, c.l)), t: Math.max(TOP, c.t) })).filter((c) => inside(c) && !hit(c));
const d = (c) => Math.hypot(c.l - me.l, c.t - me.t);
const best = ok.sort((a, b) => d(a) - d(b))[0] || { l: me.l, t: Math.max(TOP, ...others.map((o) => o.t + o.h + G)) };
const side = best.l + me.w / 2 > W / 2 ? 'r' : 'l';
this.setState({ pos: Object.assign({}, this.state.pos, { [id]: { side, x: Math.round(side === 'r' ? W - best.l - me.w : best.l), y: Math.round(best.t) } }) });
};
const later = (fn, ms) => setTimeout(fn, ms || 90);

// Rubriques détachées : empilées à droite par défaut, ou posées librement une fois déplacées
const SLOTS = [{ side: 'r', x: 36, y: 640 }, { side: 'l', x: 36, y: 640 }, { side: 'l', x: 36, y: 260 }, { side: 'l', x: 420, y: 760 }, { side: 'r', x: 36, y: 118 }];
const setPos = (id, p) => this.setState({ pos: Object.assign({}, this.state.pos, { [id]: p }) });
const dropPos = (id) => { const p = Object.assign({}, st.pos); delete p[id]; return p; };
const BG = 'background:radial-gradient(closest-side at 50% 50%,rgba(240,238,227,.065) 0%,rgba(240,238,227,.025) 55%,rgba(240,238,227,0) 100%)';
const BGL = 'background:radial-gradient(closest-side at 50% 50%,rgba(240,238,227,.065) 0%,rgba(240,238,227,.025) 55%,rgba(240,238,227,0) 100%)';
const makeWidget = (id) => {
const rub = byId[id];
const sub = rub.subs.find((s) => s.id === rub.w);
const p = st.pos[id];
return Object.assign(buildSub(rub, sub, true), {
id, title: rub.label, tag: rub.tag || '',
style: (st.dragging === id ? 'outline:1px dashed rgba(212,255,0,.6);outline-offset:4px;border-radius:18px;' : '') + (p
? 'position:absolute;width:360px;padding:16px 20px 18px;pointer-events:auto;box-sizing:border-box;' + (p.side === 'r' ? 'right:' : 'left:') + Math.round(p.x) + 'px;top:' + Math.round(p.y) + 'px;' + (p.side === 'r' ? BG : BGL)
: 'padding:16px 20px 18px;' + BG),
grabLabel: 'Déplacer ' + rub.label + ' (glisser)', moveLabel: 'Changer ' + rub.label + ' de place',
dockLabel: 'Remettre ' + rub.label + ' dans le dock', removeLabel: 'Masquer ' + rub.label,
grab: (e) => {
if (!e || e.clientX === undefined) return;
const root = rootFrom(e);
const sec = e.currentTarget && e.currentTarget.closest ? e.currentTarget.closest('section') : null;
if (!root || !sec) return;
if (e.preventDefault) e.preventDefault();
const rr = root.getBoundingClientRect(), sr = sec.getBoundingClientRect();
const sc = rr.width / (root.offsetWidth || rr.width) || 1;
const cur = this.state.pos[id] || { side: 'r', x: (rr.right - sr.right) / sc, y: (sr.top - rr.top) / sc };
this._drag = { id, sx: e.clientX, sy: e.clientY, sc, p: cur };
this.setState({ dragging: id, pos: Object.assign({}, this.state.pos, { [id]: cur }) });
},
cycle: (e) => {
rootFrom(e);
const p0 = this.state.pos[id];
const i = p0 ? SLOTS.findIndex((q) => q.side === p0.side && q.x === p0.x && q.y === p0.y) : -1;
setPos(id, SLOTS[(i + 1) % SLOTS.length]);
later(() => resolve(id));
},
dock: () => this.setState({ embedded: without(st.embedded, id), pos: dropPos(id) }),
remove: () => this.setState({ embedded: without(st.embedded, id), hidden: without(st.hidden, id).concat([id]), pos: dropPos(id) })
});
};
const stacked = st.embedded.filter((id) => !st.pos[id]).map(makeWidget);
const floating = st.embedded.filter((id) => !!st.pos[id]).map(makeWidget);
const dragMove = (e) => {
const d = this._drag;
if (!d || !e || e.clientX === undefined) return;
const dx = (e.clientX - d.sx) / d.sc, dy = (e.clientY - d.sy) / d.sc;
setPos(d.id, { side: d.p.side, x: Math.max(0, d.p.side === 'r' ? d.p.x - dx : d.p.x + dx), y: Math.max(0, d.p.y + dy) });
};
const dragEnd = () => { const d = this._drag; if (!d) return; this._drag = null; this.setState({ dragging: null }); later(() => resolve(d.id), 30); };

const open = !!st.sheet && !!byId[st.sheet];
const rub = open ? byId[st.sheet] : R[0];
const sub = rub.subs.find((s) => s.id === st.subs[rub.id]) || rub.subs[0];
const subs = rub.subs.map((s, i) => {
const on = s.id === sub.id;
return { label: s.label, desc: s.desc, num: String(i + 1).padStart(2, '0'), current: on ? 'page' : 'false',
numStyle: 'padding-top:3px;color:' + (on ? Y : '#6E6C5C'),
style: 'display:flex;gap:12px;align-items:flex-start;text-align:left;padding:12px 14px;border-radius:14px;cursor:pointer;color:#F0EEE3;transition:all .25s;border:1px solid ' + (on ? 'rgba(212,255,0,.35);background:rgba(212,255,0,.08)' : 'transparent;background:transparent'),
pick: () => this.setState({ subs: Object.assign({}, st.subs, { [rub.id]: s.id }) }) };
});

const col = stacked.length > 0;
const tState = (v, a) => (v ? 'visée ' + v + ' °C' : 'éteint') + (v > a + 2 ? ' · chauffe' : v < a - 2 ? ' · refroidit' : '');
return {
TG, dock, subs, stacked, floating, dragMove, dragEnd,
cur: buildSub(rub, sub, false),
rub: { label: rub.label }, sub: { label: sub.label },
subNavLabel: 'Sous-menu ' + rub.label,
hasSheet: open,
close: () => this.setState({ sheet: null }),
pinCur: (e) => pin(rub.id, e),
edit: st.edit,
toggleEdit: () => this.setState({ edit: !st.edit }),
editStyle: st.edit ? 'background:' + Y + ';color:#0E0F0A' : 'background:transparent;color:#C9C7B8',
hiddenList: st.hidden.map((id) => ({ label: byId[id].label, restore: () => this.setState({ hidden: without(st.hidden, id) }) })),
showGrams: SHOW_GRAMS, noGrams: !SHOW_GRAMS,
colStyle: 'position:absolute;right:36px;top:118px;width:360px;display:flex;flex-direction:column;gap:14px' + (col ? '' : ';display:none'),
mainStyle: 'margin-right:' + (col ? '400px' : '0') + ';transition:margin .5s cubic-bezier(.2,.8,.2,1)',
bottomStyle: 'position:absolute;left:' + (col ? 'calc((100% - 400px) / 2)' : '50%') + ';bottom:26px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:12px;width:' + (col ? 'min(920px,62%)' : 'min(960px,92%)'),
stageStyle: 'position:relative;width:100%;max-width:1000px;height:640px;margin:22px auto 0;transition:transform .6s cubic-bezier(.2,.8,.2,1);transform-origin:50% 0;transform:' + (open ? 'scale(.7)' : 'scale(1) translateY(40px)'),
orbBg: st.paused
? 'radial-gradient(circle at 36% 30%,#F6E6D2 0%,#E2C3A0 28%,#B88B62 58%,#6E4B31 84%,#3A2617 100%)'
: 'radial-gradient(circle at 36% 30%,#F2F0E6 0%,#DAD7C7 28%,#AEAB98 58%,#706E5E 84%,#3B3A30 100%)',
ringColor: st.paused ? '#FF8A3D' : Y,
tNozzle: { color: heat((215 - 20) / 260), pos: pct(215, 0, 280), sub: tState(V.nozzle, 215) },
tBed: { color: heat((60 - 20) / 90), pos: pct(60, 0, 110), sub: tState(V.bed, 60) },
stateLabel: st.paused ? 'EN PAUSE' : 'EN IMPRESSION',
stateChip: 'height:30px;display:inline-flex;align-items:center;padding:0 12px;border-radius:999px;font:500 11px "JetBrains Mono",monospace;letter-spacing:.12em;' + (st.paused ? 'background:#FF8A3D;color:#1A0E05' : 'background:' + Y + ';color:#0E0F0A')
};
}
}
