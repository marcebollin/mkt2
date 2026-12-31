import { execFileSync } from 'node:child_process'
import { readFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const here = mkdtempSync(join(tmpdir(), 'mkt2-package-'))
const archive = resolve(process.argv[2] ?? 'dist/mkt2.tgz')
const meta = JSON.parse(readFileSync('dist/version.json', 'utf8'))
const checksum = createHash('sha256').update(readFileSync(archive)).digest('hex')
assert.equal(meta.sha256, checksum)
try {
  execFileSync('tar', ['-xzf', archive, '-C', here])
  const pkg = JSON.parse(readFileSync(join(here, 'package/package.json'), 'utf8'))
  assert.equal(meta.name, '@marcebollin/mkt2')
  assert.equal(pkg.name, meta.name)
  assert.equal(pkg.version, meta.version)
  assert.deepEqual(pkg.bin, { mkt2: 'bin/mkt2.mjs' })
  const cwd = join(here, 'project')
  mkdirSync(cwd)
  const cli = join(here, 'package/bin/mkt2.mjs')
  const run = (args, input = '') =>
    execFileSync(process.execPath, [cli, ...args.split(' ')], { input, encoding: 'utf8', cwd })
  assert.equal(run('--version').trim(), meta.version)
  for (const name of ['init', 'update', 'remove']) {
    assert.equal(run('prompt ' + name), readFileSync('dist/' + name + '-prompt.txt', 'utf8'))
  }
  run('init willow-studio --apply')
  run('add CAM-001 Studio', 'Compare two emails.')
  for (const command of ['plan', 'draft', 'learn'])
    run(command + ' --save', run('example ' + (command === 'learn' ? 'results' : command)))
  run('update --apply')
  assert.match(run('check'), /7 valid records/)
  assert.match(run('context analyst EXP-001'), /Repeat A/)
  run('remove --apply')
  assert.match(run('check'), /memory only/)
  console.log('Packed CLI passed the complete studio campaign without a dependency install.')
} finally {
  rmSync(here, { recursive: true, force: true })
}
