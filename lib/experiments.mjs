import { createHash } from 'node:crypto'
import { compare, display, recommendation, validatePlan } from './measure.mjs'

const fence = '\x60\x60\x60json\n'
const end = '\n\x60\x60\x60'
export function planBody(lib, plan) {
  validatePlan(plan, lib.project)
  lib.get(plan.campaign)
  return (
    'Compare ' +
    plan.variants.A +
    ' with ' +
    plan.variants.B +
    '.\n\n' +
    '## Measurement plan\n\n' +
    fence +
    JSON.stringify(plan, null, 2) +
    end
  )
}
export function planFrom(lib, id) {
  const { body, title } = lib.get(id)
  const start = body.indexOf(fence)
  if (start < 0 || !body.endsWith(end))
    throw Error(
      'Select a structured EXP plan. Keep existing notes and create a new EXP record to measure them.',
    )
  const plan = JSON.parse(body.slice(start + fence.length, -end.length))
  validatePlan(plan, lib.project)
  if (plan.experiment !== id || plan.title !== title)
    throw Error('The experiment identity differs from its file')
  lib.get(plan.campaign)
  return plan
}
export function learn(lib, packet, save) {
  if (typeof packet?.experiment !== 'string' || !/^EXP-\d{3,6}$/.test(packet.experiment))
    throw Error('Select an EXP plan.')
  const plan = planFrom(lib, packet.experiment)
  const result = compare(plan, packet)
  const scope = [plan.campaign, plan.experiment, plan.market].join('/')
  const format = (arm) =>
    arm ? display(arm.rate) + ' (' + display(arm.value) + ' / ' + display(arm.units) + ')' : 'pending'
  const details = [
    plan.title + ' — ' + plan.audience + ' on ' + plan.channel + '.',
    'A = ' + plan.variants.A + '. B = ' + plan.variants.B + '.',
    ...result.metrics.map(
      (m) =>
        m.name +
        ' per ' +
        (plan.per > 1 ? plan.per + ' ' : '') +
        plan.unit +
        ' after ' +
        m.days +
        'd — A ' +
        format(m.A) +
        ', B ' +
        format(m.B) +
        '.',
    ),
    recommendation(plan, result),
    'Keep permanent decisions unchanged. Reverse this proposal if a matched repeat misses the planned difference.',
  ].join('\n\n')
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([plan, result]))
    .digest('hex')
    .slice(0, 16)
  const id = 'LRN-' + packet.asOf.replaceAll('-', '') + '-' + fingerprint
  const record = {
    id,
    title: scope,
    body:
      '# ' +
      id +
      ' / ' +
      scope +
      '\n\nObservation only. Reporting cutoff ' +
      packet.asOf +
      '.\n\n' +
      details,
  }
  return save ? lib.saveObservations([record])[0] : record
}
