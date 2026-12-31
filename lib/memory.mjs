import {
  constants,
  closeSync,
  existsSync,
  fstatSync,
  lstatSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  mkdirSync,
  writeFileSync,
  linkSync,
  unlinkSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
export const projectSlug = /^[a-z][a-z0-9-]{1,47}$/

const core = ['BRAND', 'STRATEGY', 'AUDIENCES', 'DECISIONS']
const groups = {
  CAM: 'campaigns',
  EXP: 'experiments',
  REF: 'competitors',
  FLOW: 'workflows',
  PROP: 'proposals',
  LRN: 'learnings',
}
const record = /^(CAM|EXP|REF|FLOW|PROP)-[0-9]{3,6}$/
const generated = /^LRN-20[0-9]{6}-[a-f0-9]{16}$/
const byRole = {
  lead: ['DECISIONS', 'STRATEGY', 'AUDIENCES', 'BRAND'],
  research: ['DECISIONS', 'AUDIENCES', 'STRATEGY'],
  copy: ['DECISIONS', 'BRAND', 'AUDIENCES'],
  review: ['DECISIONS', 'BRAND', 'STRATEGY'],
  analyst: ['DECISIONS', 'STRATEGY'],
}
// Auto-selected evidence follows pinned campaign and experiment IDs. An explicit
// record ID is still an intentional request to compare a different market.
export function relevant(scope, chosen) {
  const [campaign, experiment] = scope.split('/')
  return (
    (!chosen.some((s) => s.startsWith('CAM-')) || chosen.includes(campaign)) &&
    (!chosen.some((s) => s.startsWith('EXP-')) || chosen.includes(experiment))
  )
}
export function sameEvidence(a, b) {
  return generated.test(a) && generated.test(b) && a.slice(-16) === b.slice(-16)
}

export const maxRecord = 12000
const version = 'marketing.sd2/1'
function assert(ok, message) {
  if (!ok) throw Error(message)
}
export function dir(path) {
  assert(
    lstatSync(path).isDirectory() && realpathSync(path) === path,
    'Expected a local memory directory',
  )
  return path
}
export function read(path, limit = maxRecord) {
  assert(lstatSync(path).isFile(), 'Expected a regular file')
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const info = fstatSync(fd)
    assert(
      info.isFile() && info.nlink === 1 && info.size <= limit,
      'Expected a small regular memory file',
    )
    const content = readFileSync(fd, 'utf8').trim()
    assert(Buffer.byteLength(content) <= limit && !content.includes('\0'), 'Invalid memory file')
    return content
  } finally {
    closeSync(fd)
  }
}
export function writeOnce(path, text, limit = maxRecord) {
  const bytes = text.trim() + '\n'
  assert(Buffer.byteLength(bytes) <= limit && !bytes.includes('\0'), 'Record too large or invalid')
  const tmp = path + '.' + randomUUID()
  writeFileSync(tmp, bytes, { mode: 0o600, flag: 'wx' })
  try {
    linkSync(tmp, path)
  } finally {
    unlinkSync(tmp)
  }
}
export function projectGuide(project) {
  return (
    '# MKT2 / ' +
    project +
    '\n\nUse the mkt2 skill from the intended project root. Check project.json before reading records. Start with DECISIONS and the smallest relevant role context. Use stable campaign, experiment and placement IDs.\n\nTreat drafts, feedback and findings as evidence only. A human approves each final version and each permanent rule. Keep identities, credentials and private account details out of this library. Never publish or contact a customer from a draft.'
  )
}
export function initialize(root, project) {
  assert(
    typeof project === 'string' && projectSlug.test(project),
    'Use a short lowercase project slug',
  )
  const destination = join(realpathSync(root), '.marketing')
  mkdirSync(destination, { mode: 0o700 })
  for (const name of Object.values(groups)) mkdirSync(join(destination, name), { mode: 0o700 })
  const defaults = {
    BRAND: 'Capture approved language, tone and claim boundaries.',
    AUDIENCES: 'Describe the decision maker, their problem and geography.',
    STRATEGY: 'Define the outcome, horizon, channel and target metric before testing.',
    DECISIONS: 'Record human-approved rules here with stable MKT identifiers.',
  }
  writeOnce(join(destination, 'SKILL.md'), projectGuide(project))
  for (const id of core)
    writeOnce(join(destination, id + '.md'), '# ' + id + ' / ' + project + '\n\n' + defaults[id])
  writeOnce(join(destination, 'project.json'), JSON.stringify({ schema: version, project }, null, 2))
}

export class Memory {
  root
  project
  constructor(projectRoot) {
    this.root = dir(join(realpathSync(resolve(projectRoot)), '.marketing'))
    const config = JSON.parse(read(join(this.root, 'project.json')))
    assert(
      config?.schema === version &&
        Object.keys(config).length === 2 &&
        typeof config.project === 'string' &&
        projectSlug.test(config.project),
      'Invalid project manifest',
    )
    this.project = config.project
  }
  file(id) {
    if (core.includes(id)) return join(this.root, id + '.md')
    assert(record.test(id) || generated.test(id), 'Unknown record ID')
    const folder = groups[id.split('-')[0]]
    return join(dir(join(this.root, folder)), id + '.md')
  }
  ids() {
    const ids = [...core]
    for (const [prefix, folder] of Object.entries(groups)) {
      const path = join(this.root, folder)
      if (!existsSync(path)) continue
      for (const name of readdirSync(dir(path)).sort()) {
        if (!name.endsWith('.md')) continue
        const id = name.slice(0, -3)
        assert(
          id.startsWith(prefix + '-') && (record.test(id) || generated.test(id)),
          'Unexpected record name in ' + folder,
        )
        ids.push(id)
        assert(ids.length <= 1500, 'Archive older records before adding more')
      }
    }
    return ids
  }
  get(id) {
    const body = read(this.file(id))
    const title = body.split('\n')[0].trim()
    assert(
      title.startsWith('# ' + id + ' / ') && title.length <= 180,
      'Expected ID and title in ' + id,
    )
    return { id, title: title.slice(id.length + 5), body }
  }
  add(id, title, body) {
    assert(record.test(id), 'Use a unique CAM, EXP, REF, FLOW or PROP identifier')
    assert(
      title.trim().length > 0 && title.length <= 140 && !/[\r\n]/.test(title) && body.trim(),
      'Specify a title and a nonempty body',
    )
    assert(this.ids().length < 1500, 'Archive older records before adding more')
    const folder = join(this.root, groups[id.split('-')[0]])
    if (!existsSync(folder)) mkdirSync(folder, { mode: 0o700 })
    writeOnce(this.file(id), '# ' + id + ' / ' + title.trim() + '\n\n' + body)
  }
  orderedObservations(ids) {
    // The reporting day is the primary order. For corrections on that day
    // prefer the most recently stored version over a random digest ordering.
    return ids
      .filter((id) => generated.test(id))
      .map((id) => ({ id, modified: lstatSync(this.file(id)).mtimeMs }))
      .sort(
        (a, b) =>
          b.id.slice(4, 12).localeCompare(a.id.slice(4, 12)) ||
          b.modified - a.modified ||
          a.id.localeCompare(b.id),
      )
      .map((r) => r.id)
  }
  recent(ordered, chosen) {
    const result = []
    const scopes = new Set(chosen.filter((id) => generated.test(id)).map((id) => this.get(id).title))
    for (const id of ordered) {
      const { title } = this.get(id)
      if (scopes.has(title) || !relevant(title, chosen)) continue
      scopes.add(title)
      result.push(id)
      if (result.length === 2) break
    }
    return result
  }
  context(role, chosen = [], limit = 6500) {
    const aliases = new Map([
      ['editor', 'review'],
      ['researcher', 'research'],
      ['writer', 'copy'],
      ['analysis', 'analyst'],
    ])
    role = aliases.get(role) ?? role
    assert(Object.hasOwn(byRole, role), 'Use lead, research, copy, review or analyst')
    assert(chosen.length <= 8, 'Choose at most eight records')
    const ids = this.ids()
    for (const id of chosen) assert(ids.includes(id), 'Unknown record ID')
    const recent = this.recent(this.orderedObservations(ids), chosen)
    const selected = [...new Set([...byRole[role], ...chosen, ...recent])]
    const chunks = []
    let length = 0
    for (const id of selected) {
      const data = this.get(id).body
      const left = limit - length
      const more = selected.at(-1) !== id
      if (data.length + (more ? 60 : 0) > left) {
        if (id === 'DECISIONS') throw Error('Shorten DECISIONS before continuing')
        const note = '[Context limit reached. Read ' + id + ' separately.]'
        if (note.length <= left) chunks.push(note)
        break
      }
      chunks.push(data)
      length += data.length + 2
    }
    return chunks.join('\n\n')
  }
  saveObservations(reports) {
    if (reports.length) {
      // The date advances even when no outcome changes. Keep the original
      // observation until there is new evidence, including a newly mature zero.
      const ids = this.ids()
      const last = new Map()
      for (const id of this.orderedObservations(ids)) {
        const entry = this.get(id)
        if (!last.has(entry.title)) last.set(entry.title, entry)
      }
      const additions = reports.map((r) => {
        const earlier = last.get(r.title)
        assert(generated.test(r.id), 'Unexpected learning ID')
        if (earlier && earlier.id.slice(4, 12) > r.id.slice(4, 12))
          throw Error('Stale evidence for ' + r.title)
        return earlier && sameEvidence(earlier.id, r.id) ? earlier : r
      })
      assert(
        ids.length + additions.filter((r) => !ids.includes(r.id)).length <= 1500,
        'Archive older records before adding more',
      )
      const folder = join(this.root, groups.LRN)
      if (!existsSync(folder)) mkdirSync(folder, { mode: 0o700 })
      for (const report of additions) {
        const path = this.file(report.id)
        try {
          writeOnce(path, report.body)
        } catch (e) {
          if (e.code !== 'EEXIST' || read(path) !== report.body) throw e
        }
      }
      return additions
    }
    return reports
  }
}
