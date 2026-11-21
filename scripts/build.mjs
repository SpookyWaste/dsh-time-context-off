// Build the committed artifacts: tsc emits the Host half to lib/, and the
// browser half is a classic script copied as written (it has no module syntax
// and is never imported by the Host build).
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
if (!existsSync(tsc)) {
  console.error('build: typescript is not installed in this package; run `npm install` first')
  process.exit(1)
}
const result = spawnSync(process.execPath, [tsc, '-p', join(root, 'tsconfig.json')], { stdio: 'inherit' })
if (result.status !== 0) process.exit(result.status ?? 1)
mkdirSync(join(root, 'lib'), { recursive: true })
cpSync(join(root, 'src', 'client.js'), join(root, 'lib', 'client.js'))
console.log('build: lib/index.js, lib/rules.js, lib/*.d.ts, lib/client.js')
