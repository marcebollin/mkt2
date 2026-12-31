#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Memory } from '../lib/memory.mjs'
import { setup, inspect, instructions, version } from '../lib/setup.mjs'
import { planBody, planFrom, learn } from '../lib/experiments.mjs'
import { creative, getDraft } from '../lib/creative.mjs'

const usage = `MKT2 — campaign memory and marketing experiments

  mkt2 init [project-slug] [--apply]   Inspect or install a library and agent skill
  mkt2 update [--apply]               Inspect or refresh a project skill
  mkt2 remove [--apply]               Deactivate the skill, keeping all marketing records
  mkt2 check                          Validate the library and installed templates
  mkt2 list | read ID                 Find or read a Markdown record
  mkt2 add ID "Title" < note.md        Write a CAM, REF, EXP, FLOW or PROP record once
  mkt2 context ROLE [ID ...]          Brief a lead, research, copy, editor, review or analyst role
  mkt2 plan [--save] < plan.json       Define an experiment before collecting results
  mkt2 draft [--save] < draft.json     Prepare an immutable review version
  mkt2 show CODE VERSION              Retrieve an exact draft for a human
  mkt2 learn [--save] < results.json   Compare outcomes and propose a follow-up
  mkt2 example plan|draft|results      Print one fictional input
  mkt2 prompt init|update|remove       Print the agent instructions

Options: --cwd DIR, --json, --help, --version. No network calls, approvals or publishing.
Use --apply for maintenance and --save for data imports. Without these flags they only preview.`

async function input() {
  let content = ''
  process.stdin.setEncoding('utf8')
  if (process.stdin.isTTY) throw Error('Pipe input into this command.')
  for await (const chunk of process.stdin) {
    content += chunk
    if (Buffer.byteLength(content) > 4 * 1024 * 1024) throw Error('Input exceeds 4 MiB.')
  }
  return content.trim()
}
function json(source) {
  try {
    return JSON.parse(source)
  } catch {
    throw Error('Expected a valid JSON document on standard input.')
  }
}
async function main() {
  const {
    values,
    positionals: [cmd, ...args],
  } = parseArgs({
    allowPositionals: true,
    options: {
      cwd: { type: 'string' },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
      save: { type: 'boolean' },
      apply: { type: 'boolean' },
    },
  })
  const root = resolve(values.cwd ?? '.')
  if (values.version) return console.log(version)
  if (values.help || !cmd) return console.log(usage)
  const count = (min, max = min) => {
    if (args.length < min || args.length > max)
      throw Error('Unexpected arguments for ' + cmd + '. See mkt2 --help.')
  }
  const emit = (data, text) =>
    console.log(values.json || text === undefined ? JSON.stringify(data, null, 2) : text)
  const save = Boolean(values.save)
  const maintenance = ['init', 'update', 'remove'].includes(cmd)
  if ((save && !['plan', 'draft', 'learn'].includes(cmd)) || (values.apply && !maintenance))
    throw Error('Use --save for imports and --apply for maintenance.')
  if (maintenance) {
    count(0, cmd === 'init' ? 1 : 0)
    const summary = setup(root, cmd, args[0], values.apply)
    const prompt = values.apply ? null : instructions(cmd)
    return emit({ summary, prompt }, [summary, prompt].filter(Boolean).join('\n\n'))
  }
  if (cmd === 'prompt') {
    count(1)
    const prompt = instructions(args[0])
    return emit({ prompt }, prompt)
  }
  if (cmd === 'example') {
    count(1)
    if (!['plan', 'results', 'draft'].includes(args[0])) throw Error('Choose plan, draft or results.')
    return emit(
      json(readFileSync(new URL('../examples/studio/' + args[0] + '.json', import.meta.url), 'utf8')),
    )
  }
  const lib = new Memory(root)
  switch (cmd) {
    case 'check': {
      count(0)
      const ids = lib.ids()
      for (const id of ids) {
        const entry = lib.get(id)
        if (id.startsWith('EXP-') && entry.body.includes('## Measurement plan\n\n\x60\x60\x60json'))
          planFrom(lib, id)
      }
      const skill = inspect(root)
      return emit(
        { project: lib.project, count: ids.length, skill },
        lib.project + ' — ' + ids.length + ' valid records, ' + skill + '.',
      )
    }
    case 'list': {
      count(0)
      const records = lib.ids().map((id) => ({ id, title: lib.get(id).title }))
      return emit(records, records.map((r) => r.id + '  ' + r.title).join('\n'))
    }
    case 'read': {
      count(1)
      const record = lib.get(args[0])
      return emit(record, record.body)
    }
    case 'add': {
      count(2)
      lib.add(args[0], args[1], await input())
      return emit({ id: args[0] }, 'Created ' + args[0] + '.')
    }
    case 'context': {
      count(1, 9)
      const brief = lib.context(args[0], args.slice(1))
      return emit({ project: lib.project, brief }, brief)
    }
    case 'plan': {
      count(0)
      const plan = json(await input())
      const body = planBody(lib, plan)
      if (save) lib.add(plan.experiment, plan.title, body)
      return emit(
        { saved: save, plan },
        (save ? 'Recorded ' : 'Preview ') + plan.experiment + ' — ' + plan.title + '\n\n' + body,
      )
    }
    case 'draft':
      count(0)
      return emit(creative(lib, json(await input()), save))
    case 'show':
      count(2)
      return emit(getDraft(lib, args[0], Number(args[1])))
    case 'learn': {
      count(0)
      const record = learn(lib, json(await input()), save)
      return emit(
        { saved: save, record },
        (save ? 'Saved or reused' : 'Preview only') + '\n\n' + record.body,
      )
    }
    default:
      throw Error('Unknown command. See mkt2 --help.')
  }
}
main().catch((error) => {
  const message =
    error.code === 'EEXIST'
      ? 'That file already exists. Use a new ID or inspect the existing version.'
      : error.code === 'ENOENT'
        ? 'Library or requested record missing. Check --cwd and the ID. Run mkt2 init to get started.'
        : error instanceof SyntaxError
          ? 'Malformed project file. Repair the JSON before continuing.'
          : error.message
  console.error('mkt2 — ' + message)
  process.exitCode = 1
})
