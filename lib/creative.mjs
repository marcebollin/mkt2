import { join } from 'node:path'
import { lstatSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dir, read, writeOnce } from './memory.mjs'
import { exact, label } from './measure.mjs'
import { planFrom } from './experiments.mjs'

const limit = 96 * 1024
function filename(lib, code, version, create = false) {
  if (
    typeof code !== 'string' ||
    !/^[A-Z][A-Z0-9-]{1,39}$/.test(code) ||
    !Number.isSafeInteger(version) ||
    version < 1
  )
    throw Error('Use an uppercase placement code and a positive integer version.')
  const folder = join(lib.root, 'creative')
  if (create && !lstatSync(folder, { throwIfNoEntry: false })) {
    mkdirSync(folder, { mode: 0o700 })
    writeOnce(join(dir(folder), '.gitignore'), '*')
  }
  return join(dir(folder), code + '-v' + version + '.json')
}
function validate(lib, data) {
  exact(
    data,
    'schema project campaign experiment placement variant version channel format content assets',
  )
  if (
    data.schema !== 'mkt2.draft/1' ||
    data.project !== lib.project ||
    typeof data.campaign !== 'string' ||
    !/^CAM-\d{3,6}$/.test(data.campaign) ||
    typeof data.experiment !== 'string' ||
    !/^EXP-\d{3,6}$/.test(data.experiment) ||
    !['A', 'B', 'reference'].includes(data.variant) ||
    !label(data.channel) ||
    !label(data.format) ||
    typeof data.content !== 'string' ||
    !data.content.trim() ||
    data.content.length > 32000 ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(data.content) ||
    !Array.isArray(data.assets) ||
    data.assets.length > 32
  )
    throw Error('Invalid creative. Check project, record IDs, channel, version and content.')
  const seen = new Set()
  for (const asset of data.assets) {
    exact(asset, 'name sha256')
    if (
      !label(asset.name, 130) ||
      /[\\/]/.test(asset.name) ||
      seen.has(asset.name) ||
      typeof asset.sha256 !== 'string' ||
      !/^[a-f0-9]{64}$/.test(asset.sha256)
    )
      throw Error(
        'Use unique asset filenames and SHA-256 digests. Never include links or file paths.',
      )
    seen.add(asset.name)
  }
  lib.get(data.campaign)
  if (lib.get(data.experiment).body.includes('## Measurement plan\n\n\x60\x60\x60json')) {
    const plan = planFrom(lib, data.experiment)
    if (plan.campaign !== data.campaign || plan.channel !== data.channel)
      throw Error('The channel or campaign differs from the experiment plan.')
  }
  return data
}
export function getDraft(lib, code, version) {
  const data = validate(lib, JSON.parse(read(filename(lib, code, version), limit)))
  if (data.placement !== code || data.version !== version)
    throw Error('Archived version and request differ.')
  return data
}
export function creative(lib, data, save) {
  validate(lib, data)
  if (data.version > 1) {
    const previous = getDraft(lib, data.placement, data.version - 1)
    if (['campaign', 'experiment', 'variant', 'channel'].some((key) => previous[key] !== data[key]))
      throw Error('Use a new placement when the experiment, arm or channel changes.')
  }
  if (
    typeof data.placement !== 'string' ||
    !/^[A-Z][A-Z0-9-]{1,39}$/.test(data.placement) ||
    !Number.isSafeInteger(data.version) ||
    data.version < 1
  )
    throw Error('Use an uppercase placement code and a positive version.')
  const text = JSON.stringify(data, null, 2)
  if (Buffer.byteLength(text) >= limit) throw Error('Creative too large.')
  const digest = createHash('sha256')
    .update(text + '\n')
    .digest('hex')
  if (save) {
    const file = filename(lib, data.placement, data.version, true)
    if (lstatSync(file, { throwIfNoEntry: false })) {
      if (read(file, limit) !== text)
        throw Error('This version is immutable. Save the next version for a new review.')
    } else writeOnce(file, text, limit)
  }
  return {
    placement: data.placement,
    version: data.version,
    sha256: digest,
    status: 'needs human review',
    saved: save,
  }
}
