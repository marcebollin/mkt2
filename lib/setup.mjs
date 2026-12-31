import {
  lstatSync,
  mkdirSync,
  readlinkSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmdirSync,
  symlinkSync,
  unlinkSync,
} from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash, randomUUID } from 'node:crypto'
import { Memory, dir, initialize, projectSlug, read, writeOnce } from './memory.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const templates = join(root, 'prompts', 'mkt2')
const manifest = '.mkt2.json'
const files = [
  'SKILL.md',
  'agents/openai.yaml',
  'workflows/brief.md',
  'workflows/research.md',
  'workflows/create.md',
  'workflows/measure.md',
  'workflows/learn.md',
]
const stat = (path) => lstatSync(path, { throwIfNoEntry: false })
const digest = (content) =>
  createHash('sha256')
    .update(content.trim() + '\n')
    .digest('hex')
// Package managers may hard-link installed package files. Strict reads are for project data only.
const bundled = (file) => readFileSync(file, 'utf8').trim()
export const version = JSON.parse(bundled(join(root, 'package.json'))).version

function directory(parent, subpath, create = false) {
  let path = parent
  for (const name of subpath.split('/')) {
    path = join(path, name)
    if (stat(path)) dir(path)
    else if (create) mkdirSync(path, { mode: 0o755 })
  }
  return path
}
function locations(projectRoot) {
  const base = realpathSync(projectRoot)
  const skill = directory(base, '.agents/skills/mkt2')
  const claude = join(directory(base, '.claude/skills'), 'mkt2')
  const link = relative(dirname(claude), skill)
  if (stat(claude) && (!stat(claude).isSymbolicLink() || readlinkSync(claude) !== link))
    throw Error('Existing Claude skill is not the MKT2 link. Preserve it and reconcile manually.')
  return { base, skill, claude, link }
}
function state(projectRoot) {
  const paths = locations(projectRoot)
  const { skill, claude } = paths
  const info = join(skill, manifest)
  const installed = stat(info) ? JSON.parse(read(info)) : null
  if (
    installed &&
    (installed.schema !== 'mkt2.install/1' ||
      typeof installed.version !== 'string' ||
      !installed.files ||
      Object.keys(installed.files).some((file) => !files.includes(file)))
  )
    throw Error('Unrecognized skill manifest. Keep existing files and review the migration.')
  const changes = []
  const hashes = {}
  for (const file of files) {
    const parent = dirname(file)
    if (parent !== '.') directory(skill, parent)
    const target = join(skill, file)
    const source = bundled(join(templates, file))
    hashes[file] = digest(source)
    const current = stat(target) ? read(target) : null
    if (current !== null && digest(current) !== installed?.files[file])
      throw Error('Preserve local changes in ' + file + ' before updating or removing the skill.')
    if (current !== source) changes.push({ file, target, source, current })
  }
  if (!installed && (stat(claude) || stat(skill)))
    throw Error('An unmanaged mkt2 skill already exists. Preserve it and reconcile ownership.')
  return { ...paths, info, installed, changes, hashes }
}
export function inspect(projectRoot) {
  const { installed, changes, claude } = state(projectRoot)
  if (!installed) return 'memory only'
  if (changes.length || !stat(claude) || installed.version !== version)
    throw Error('Skill update needed. Preview mkt2 update.')
  return 'skill ' + version
}
function syncFile(path, data, previous) {
  if (previous === null) return writeOnce(path, data)
  if (read(path) !== previous) throw Error('The installation changed. Please review it again.')
  const tmp = path + '.' + randomUUID()
  writeOnce(tmp, data)
  try {
    renameSync(tmp, path)
  } finally {
    if (stat(tmp)) unlinkSync(tmp)
  }
}
function removeSkill({ skill, info, claude, installed }) {
  if (!installed) return
  if (stat(claude)) unlinkSync(claude)
  for (const file of files) {
    const target = join(skill, file)
    if (stat(target) && digest(read(target)) === installed.files[file]) unlinkSync(target)
  }
  unlinkSync(info)
  for (const folder of [join(skill, 'workflows'), join(skill, 'agents'), skill]) {
    if (stat(folder) && !readdirSync(dir(folder)).length) rmdirSync(folder)
  }
}
// Only files enumerated by this release can be managed, even for an untrusted checkout.
export function setup(projectRoot, action, slug, apply = false) {
  if (!['init', 'update', 'remove'].includes(action)) throw Error('Unknown maintenance operation')
  const base = realpathSync(projectRoot)
  const exists = Boolean(stat(join(base, '.marketing')))
  const memory = exists ? new Memory(base) : null
  if (memory) for (const id of memory.ids()) memory.get(id)
  const { installed, skill, claude, info, changes, hashes, link } = state(base)
  if (slug !== undefined && (!projectSlug.test(slug) || (memory && memory.project !== slug)))
    throw Error(
      'Choose the same project slug as the library, using lowercase letters, numbers and dashes.',
    )
  if (action === 'remove') {
    if (apply) removeSkill({ skill, info, claude, installed })
    return installed
      ? apply
        ? 'Removed MKT2 activation. Kept the project library.'
        : 'Would remove only the managed skill and Claude link. Keep all project files.'
      : 'No managed activation found. Project files unchanged.'
  }
  if (action === 'update' && !exists && apply) throw Error('Initialize a project first.')
  if (!apply)
    return [
      'Preview only. ' +
        (memory
          ? 'Found ' + memory.project + ' with ' + memory.ids().length + ' records.'
          : 'No existing library.'),
      'Skill ' +
        (installed?.version ?? 'absent') +
        ' → ' +
        version +
        '. ' +
        changes.length +
        ' file changes. Claude link ' +
        (stat(claude) ? 'present.' : 'missing.'),
    ].join('\n')
  if (!exists) {
    if (!slug) throw Error('Run mkt2 init project-slug --apply to create a library.')
    if (installed)
      throw Error('A managed skill exists without its library. Restore the project first.')
    initialize(base, slug)
  }
  directory(base, '.agents/skills/mkt2', true)
  directory(base, '.claude/skills', true)
  for (const { target, source, current, file } of changes) {
    if (dirname(file) !== '.') directory(skill, dirname(file), true)
    syncFile(target, source, current)
  }
  const receipt = JSON.stringify({ schema: 'mkt2.install/1', version, files: hashes }, null, 2)
  if (!installed || read(info) !== receipt) syncFile(info, receipt, installed ? read(info) : null)
  if (!stat(claude)) symlinkSync(link, claude, 'dir')
  return (
    'MKT2 ' +
    version +
    ' ready for ' +
    (memory?.project || slug) +
    '. Project records are yours. Run mkt2 check.'
  )
}

export function instructions(action) {
  if (!['init', 'update', 'remove'].includes(action)) throw Error('Unknown instructions')
  const parts = [bundled(join(root, 'prompts', action + '.md'))]
  if (action !== 'remove') parts.push(bundled(join(root, 'prompts', 'contract.md')))
  return parts.join('\n\n').replaceAll('{{version}}', version)
}
