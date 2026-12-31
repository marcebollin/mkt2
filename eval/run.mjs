import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const root = mkdtempSync(join(tmpdir(), 'mkt2-eval-'))
try {
  const cli = fileURLToPath(new URL('../bin/mkt2.mjs', import.meta.url))
  const run = (args, input = '') =>
    execFileSync(process.execPath, [cli, ...args], { cwd: root, input, encoding: 'utf8' })
  const read = (file) =>
    readFileSync(new URL('../examples/retail/' + file + '.json', import.meta.url))
  run(['init', 'tide-linen', '--apply'])
  run(['add', 'CAM-001', 'First orders'], 'Compare size guidance for first orders.')
  run(['plan', '--save'], read('plan'))
  run(['learn', '--save'], read('results'))
  const brief = run(['context', 'analyst', 'CAM-001', 'EXP-001'])
  assert.match(brief, /Repeat B/)
  assert.match(brief, /0.04/)
  assert.ok(brief.length <= 6500)
  assert.doesNotMatch(run(['read', 'DECISIONS']), /Repeat B/)
  run(['remove', '--apply'])
  assert.equal(brief, run(['context', 'analyst', 'CAM-001', 'EXP-001']))
  console.log(
    'A fresh analyst sees the lower return rate. The decision file is unchanged and history survives deactivation.',
  )
} finally {
  rmSync(root, { recursive: true, force: true })
}
