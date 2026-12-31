import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdtempSync,
  symlinkSync,
  realpathSync,
  rmSync,
  mkdirSync,
  linkSync,
  readdirSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { initialize, Memory } from '../lib/memory.mjs'
const cli = fileURLToPath(new URL('../bin/mkt2.mjs', import.meta.url))
function sample(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'mkt2-'))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  function run(args, input, success = true) {
    const r = spawnSync(process.execPath, [cli, '--cwd', cwd, ...args.split(' ')], {
      encoding: 'utf8',
      input: typeof input === 'object' ? JSON.stringify(input) : input || '',
    })
    if (success) assert.equal(r.status, 0, r.stderr)
    else {
      assert.equal(r.status, 1, r.stdout)
      assert.equal(r.stdout, '')
      return r.stderr
    }
    return r.stdout.trim()
  }
  const fail = (args, input) => run(args, input, false)
  const path = (...parts) => join(cwd, ...parts)
  const read = (file) => readFileSync(path(file), 'utf8')
  return { cwd, run, fail, path, read }
}
test('maintenance previews do not write, updates preserve decisions and removal keeps all project material', (t) => {
  const { cwd, run, path, read } = sample(t)
  writeFileSync(path('AGENTS.md'), 'Company instructions\n')
  writeFileSync(path('CLAUDE.md'), 'Company guidance\n')
  for (const cmd of ['init', 'update', 'remove']) assert.match(run(cmd), /MKT2/)
  assert.deepEqual(readdirSync(cwd).sort(), ['AGENTS.md', 'CLAUDE.md'])
  run('init willow-studio --apply')
  const canon = path('.agents/skills/mkt2')
  assert.equal(realpathSync(path('.claude/skills/mkt2')), realpathSync(canon))
  assert.equal(JSON.parse(run('check --json')).count, 4)
  run('add CAM-001 Workshop', 'Ask first-time visitors what they need.')
  run('add PROP-001 Review', 'Do not change established rules.')
  writeFileSync(path('.marketing/DECISIONS.md'), '# DECISIONS / Willow\n\nOwner decision.\n')
  writeFileSync(join(canon, 'custom.md'), 'Keep me.')
  const before = run('list --json')
  run('update --apply')
  assert.equal(before, run('list --json'))
  assert.equal(run('context editor CAM-001'), run('context review CAM-001'))
  assert.match(run('context lead CAM-001'), /Owner decision/)
  assert.doesNotMatch(run('context lead CAM-001'), /Do not change established/)
  run('remove --apply')
  assert.equal(before, run('list --json'))
  assert.ok(!existsSync(join(canon, 'SKILL.md')))
  assert.ok(!existsSync(path('.claude/skills/mkt2')))
  assert.equal(read('.agents/skills/mkt2/custom.md'), 'Keep me.')
  assert.equal(read('AGENTS.md'), 'Company instructions\n')
  assert.equal(read('CLAUDE.md'), 'Company guidance\n')
})
test('a compatible memory-only project can attach the skill without rewriting its files', (t) => {
  const { cwd, run, fail, path, read } = sample(t)
  initialize(cwd, 'sample-brand')
  const lib = new Memory(cwd)
  lib.add('CAM-004', 'A campaign', 'A whole year of work')
  const prior = read('.marketing/SKILL.md')
  fail('init other-brand --apply')
  run('update --apply')
  assert.match(run('read CAM-004'), /A whole year/)
  assert.equal(prior, read('.marketing/SKILL.md'))
  writeFileSync(path('.agents/skills/mkt2/SKILL.md'), 'Local customizations')
  for (const cmd of ['update --apply', 'remove --apply', 'check'])
    assert.match(fail(cmd), /Preserve local changes/)
  assert.equal(read('.agents/skills/mkt2/SKILL.md'), 'Local customizations')
})
test('a draft is version bound, review cannot be forged, and only the scoped finding enters a fresh brief', (t) => {
  const { run, fail, path, read } = sample(t)
  run('init willow-studio --apply')
  run('add CAM-001 Workshop', 'New visitors')
  const plan = JSON.parse(run('example plan'))
  const packet = JSON.parse(run('example results'))
  const draft = JSON.parse(run('example draft'))
  run('plan', plan)
  assert.ok(!existsSync(path('.marketing/experiments/EXP-001.md')))
  run('plan --save', plan)
  fail('plan --save', plan)
  fail('draft --save', { ...draft, approval: 'approved' })
  fail('draft --save', { ...draft, channel: 'Other' })
  fail('draft --save', { ...draft, assets: [{ name: '../no', sha256: '0'.repeat(64) }] })
  run('draft', draft)
  assert.ok(!existsSync(path('.marketing/creative')))
  const status = JSON.parse(run('draft --save', draft))
  assert.equal(status.status, 'needs human review')
  assert.deepEqual(status, JSON.parse(run('draft --save', draft)))
  fail('draft --save', { ...draft, content: 'Edited' })
  fail('draft --save', { ...draft, version: 3 })
  run('draft --save', { ...draft, content: 'Edited', version: 2 })
  assert.deepEqual(JSON.parse(run('show STUDIO-A 1')), draft)
  assert.equal(JSON.parse(run('show STUDIO-A 2')).content, 'Edited')
  assert.equal(read('.marketing/creative/.gitignore').trim(), '*')
  const before = read('.marketing/DECISIONS.md')
  assert.match(run('learn', packet), /Repeat A/)
  assert.deepEqual(readdirSync(path('.marketing/learnings')), [])
  const first = run('learn --save', packet)
  assert.equal(first, run('learn --save', { ...packet, asOf: '2026-08-06' }))
  assert.match(run('context analyst CAM-001 EXP-001'), /Repeat A/)
  run('add CAM-002 Other', 'Second campaign')
  assert.doesNotMatch(run('context analyst CAM-002'), /Repeat A/)
  packet.rows[1].values.bookings = 32
  assert.match(run('learn --save', { ...packet, asOf: '2026-08-07' }), /Repeat B/)
  assert.match(fail('learn --save', packet), /Stale evidence/)
  assert.equal(before, read('.marketing/DECISIONS.md'))
  assert.equal(readdirSync(path('.marketing/learnings')).length, 2)
  assert.match(run('context analyst CAM-001'), /Repeat B/)
  assert.doesNotMatch(run('context analyst CAM-001'), /Repeat A/)
  run('check')
})
test('no changes escape a project through links and no invalid ID is written', (t) => {
  const { run, fail, path } = sample(t)
  mkdirSync(path('foreign'))
  symlinkSync(path('foreign'), path('.agents'), 'dir')
  fail('init studio --apply')
  assert.deepEqual(readdirSync(path('foreign')), [])
  assert.ok(!existsSync(path('.marketing')))
  rmSync(path('.agents'))
  run('init studio --apply')
  fail('add ../bad Exploit', 'Text')
  fail('add CAM-021 --save', 'Text')
  fail('context constructor')
  fail('add LRN-20260707-abcdabcdabcdabcd Forgery', 'fake')
  const brand = path('.marketing/BRAND.md')
  linkSync(brand, path('foreign/linked.md'))
  fail('read BRAND')
  rmSync(path('foreign/linked.md'))
  symlinkSync(brand, path('.marketing/campaigns/CAM-011.md'))
  fail('check')
  assert.match(fail('add CAM-011 Existing', 'Text'), /already exists/)
})
test('install helper rejects invalid slugs and paths before making a library', (t) => {
  const { cwd, fail } = sample(t)
  fail('init --apply')
  fail('init ../../other --apply')
  fail('init SAMPLE --apply')
  assert.deepEqual(readdirSync(cwd), [])
  assert.match(
    execFileSync(process.execPath, [cli, '--version'], { encoding: 'utf8' }),
    /^\d+\.\d+\.\d+\s*$/,
  )
})
