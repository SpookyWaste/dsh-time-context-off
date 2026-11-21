// Run every test/test-*.mjs in name order, then report the failures together.
import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const testDir = fileURLToPath(new URL('../test/', import.meta.url))
const files = readdirSync(testDir).filter(name => /^test-.*\.mjs$/.test(name)).sort()
const failures = []
for (const file of files) {
  const result = spawnSync(process.execPath, [join(testDir, file)], { stdio: 'inherit' })
  if (result.status !== 0) failures.push(file)
}
if (failures.length > 0) {
  console.error(`\n${failures.length} of ${files.length} test file(s) failed: ${failures.join(', ')}`)
  process.exit(1)
}
console.log(`\n${files.length} test file(s) passed`)
