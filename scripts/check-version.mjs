import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const base = process.env.BASE_SHA
if (!/^[a-f0-9]{40}$/.test(base)) throw Error('Expected a full base commit SHA.')
const current = JSON.parse(readFileSync('package.json', 'utf8'))
if (!/^\d+\.\d+\.\d+$/.test(current.version)) throw Error('Choose a stable version.')
if (!git('ls-tree', base, '--', 'package.json')) {
  console.log('Initial release ' + current.version)
} else {
  const previous = JSON.parse(git('show', base + ':package.json'))
  const changes = git(
    'diff',
    '--name-only',
    base,
    'HEAD',
    '--',
    'package.json',
    ...new Set([...previous.files, ...current.files]),
  )
  if (changes) {
    const x = previous.version.split('.').map(Number)
    const delta = current.version
      .split('.')
      .map((n, i) => Number(n) - x[i])
      .find((d) => d !== 0)
    if (!(delta > 0))
      throw Error('Choose a higher package.json version for changes to shipped files.')
    console.log(previous.version + ' → ' + current.version)
  } else console.log('No distribution changes.')
}
