/** Plateau › Maillage: the mesh as a net of light, seen from above at an angle */
const SHADES = [
    'rgba(140,84,30,.7)',
    'rgba(206,110,22,.75)',
    'rgba(255,160,28,.8)',
    'rgba(255,200,96,.9)',
    'rgba(255,240,205,1)',
]
/** the net is drawn finer than the probed points */
const DETAIL = 26

type Node = [number, number, number]

/** Height between the probed points, 0 (lowest) to 1 (highest). u: left to right, v: front to back */
export function heightAt(matrix: number[][], u: number, v: number): number {
    const rows = matrix.length - 1
    const columns = matrix[0].length - 1
    const x = Math.min(Math.max(u, 0), 1) * columns
    const y = Math.min(Math.max(v, 0), 1) * rows
    const [i, j] = [Math.min(Math.floor(x), Math.max(0, columns - 1)), Math.min(Math.floor(y), Math.max(0, rows - 1))]
    const at = (r: number, c: number) => matrix[Math.min(r, rows)][Math.min(c, columns)]
    const front = at(j, i) + (at(j, i + 1) - at(j, i)) * (x - i)
    const back = at(j + 1, i) + (at(j + 1, i + 1) - at(j + 1, i)) * (x - i)
    const values = matrix.flat()
    const lo = Math.min(...values)

    return (front + (back - front) * (y - j) - lo) / (Math.max(...values) - lo || 1)
}

export function drawRelief(canvas: HTMLCanvasElement, matrix: number[][], angle: number): void {
    const g = canvas.getContext('2d')
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!g || !matrix.length || !width) return

    const density = Math.min(2, window.devicePixelRatio || 1)
    if (canvas.width !== Math.round(width * density) || canvas.height !== Math.round(height * density)) {
        canvas.width = Math.round(width * density)
        canvas.height = Math.round(height * density)
    }
    g.setTransform(density, 0, 0, density, 0, 0)
    g.clearRect(0, 0, width, height)
    g.globalCompositeOperation = 'lighter'

    const size = Math.min(width / 2.5, height / 1.7)
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    const net: Node[][] = []
    for (let j = 0; j <= DETAIL; j++) {
        net.push(
            Array.from({ length: DETAIL + 1 }, (_, i): Node => {
                const z = heightAt(matrix, i / DETAIL, j / DETAIL)
                const x = (i / DETAIL) * 2 - 1
                const y = 1 - (j / DETAIL) * 2
                return [
                    width / 2 + (x * c - y * s) * size,
                    height * 0.6 + (x * s + y * c) * size * 0.45 - z * size * 0.8,
                    z,
                ]
            })
        )
    }
    const lines: Node[][] = SHADES.map(() => [])
    net.forEach((row, j) =>
        row.forEach((node, i) => {
            const shade = lines[Math.min(4, Math.floor(node[2] * 5))]
            if (i < DETAIL) shade.push(node, row[i + 1])
            if (j < DETAIL && i % 2 === 0) shade.push(node, net[j + 1][i])
        })
    )
    lines.forEach((nodes, index) => {
        g.strokeStyle = SHADES[index]
        g.lineWidth = index > 2 ? 1.3 : 1
        g.beginPath()
        for (let i = 0; i < nodes.length; i += 2) {
            g.moveTo(nodes[i][0], nodes[i][1])
            g.lineTo(nodes[i + 1][0], nodes[i + 1][1])
        }
        g.stroke()
    })
    g.globalCompositeOperation = 'source-over'
}
