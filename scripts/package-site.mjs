import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, renameSync, cpSync } from 'node:fs'
import { instructions, version } from '../lib/setup.mjs'
cpSync('schema', 'dist/schema', { recursive: true })
cpSync('examples', 'dist/examples', { recursive: true })
const packed = JSON.parse(
  execFileSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', 'dist'], {
    encoding: 'utf8',
  }),
)[0]
if (packed.name !== '@marcebollin/mkt2' || packed.version !== version)
  throw Error('Unexpected package identity')
for (const { path } of packed.files) {
  if (
    !/^(bin|docs|examples|lib|prompts|schema)\/|^(package\.json|LICENSE|README\.md|PROMPT\.md)$/.test(
      path,
    ) ||
    /(^|\/)\.|(\.pem|\.zip|\.sqlite|\.tgz|\.key|\.log)$/i.test(path)
  )
    throw Error('Review packed file ' + path)
}
renameSync('dist/' + packed.filename, 'dist/mkt2.tgz')
const sha = createHash('sha256').update(readFileSync('dist/mkt2.tgz')).digest('hex')
writeFileSync('dist/mkt2.tgz.sha256', sha + '  mkt2.tgz\n')
writeFileSync(
  'dist/version.json',
  JSON.stringify({ name: packed.name, version, sha256: sha }, null, 2) + '\n',
)
for (const action of ['init', 'update', 'remove']) {
  const served = readFileSync('dist/' + action + '-prompt.txt', 'utf8')
  if (served !== instructions(action) + '\n') throw Error(action + ' prompt differs from the CLI')
}
console.log(
  'Included ' + packed.name + '@' + version + ' with ' + packed.files.length + ' files and matching agent prompts.',
)
