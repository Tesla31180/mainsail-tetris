import fs from 'fs'
import path from 'path'
import pkg from '../../package.json' with { type: 'json' }
import type { PluginOption } from 'vite'

/**
 * Custom build plugin to write the version in a dedicated release_info.json file after bundling
 */

export default function buildReleaseInfo(): PluginOption {
    // Tetris : la version publiée est fournie par le workflow « Tetris — publier une version »
    const version = process.env.TETRIS_VERSION || pkg.version

    return {
        name: 'build-release_info',
        writeBundle: () => {
            setImmediate(async () => {
                const releaseInfoFile = await fs.promises.open(
                    path.resolve(import.meta.dirname, '../../dist/release_info.json'),
                    'w'
                )
                await releaseInfoFile.writeFile(
                    JSON.stringify({
                        project_name: 'mainsail-tetris',
                        project_owner: 'Tesla31180',
                        version: `v${version}`,
                    })
                )
                await releaseInfoFile.close()
            })
        },
    }
}
