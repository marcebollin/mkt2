import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compare, validatePlan } from '../lib/measure.mjs'
function pair(folder = 'studio') {
  return ['plan', 'results'].map((file) =>
    JSON.parse(
      readFileSync(new URL('../examples/' + folder + '/' + file + '.json', import.meta.url)),
    ),
  )
}
test('different products define their own outcomes, required units, direction and time window', () => {
  const [plan, results] = pair()
  const { metrics, variant } = compare(plan, results)
  assert.equal(variant, 'A')
  assert.equal(metrics[0].A.rate, 4)
  assert.equal(metrics[0].B.rate, 2)
  assert.equal(compare(...pair('retail')).variant, 'B')
  plan.minUnits = 2
  assert.equal(compare(plan, results).state, 'insufficient')
})
test('pool units across placements and use the planned tie-breaker only on a practical tie', () => {
  const [plan, data] = pair()
  data.rows.push({
    ...data.rows[0],
    placement: 'EXTRA',
    units: 9,
    values: { bookings: 6, attendances: 2 },
  })
  assert.equal(compare(plan, data).variant, 'B')
  data.rows[2].values.bookings = 16
  assert.equal(compare(plan, data).metric, 'attendances')
  data.rows[2].values.attendances = null
  assert.equal(compare(plan, data).state, 'pending')
  data.rows[2].values.attendances = 9.49
  assert.equal(compare(plan, data).state, 'inconclusive')
  data.rows[2].values.bookings = 18.5
  assert.equal(compare(plan, data).variant, 'A')
})
test('preserve measured zero, never infer a missing value, reject early or impossible dates', () => {
  const [plan, data] = pair()
  data.rows[0].values.bookings = 0
  assert.equal(compare(plan, data).variant, 'B')
  data.rows[0].values.bookings = null
  assert.equal(compare(plan, data).state, 'pending')
  data.asOf = '2026-07-06'
  assert.throws(() => compare(plan, data), /incomplete/)
  data.asOf = '2026-07-07'
  for (const row of data.rows) row.values.attendances = null
  data.rows[0].values.bookings = 3
  assert.equal(compare(plan, data).variant, 'A')
  data.rows[0].units = null
  assert.equal(compare(plan, data).state, 'pending')
  assert.throws(() => compare(plan, { ...data, asOf: '2026-02-30' }))
  assert.throws(() => compare(plan, { ...data, asOf: '2026-07-09' }, '2026-07-08'))
})
test('reject duplicate placements, individual fields, mixed cohorts and unplanned metrics', () => {
  const [p, d] = pair()
  for (const key of ['project', 'market', 'channel', 'campaign', 'audience', 'experiment'])
    assert.throws(() => compare(p, { ...d, [key]: 'different' }))
  assert.throws(() => validatePlan(p, 'somewhere-else'))
  for (const bad of [
    { email: 'not retained' },
    { values: { bookings: 12, likes: 2 } },
    { variant: 'C' },
    { units: 0 },
    { units: -1 },
    { values: { bookings: NaN, attendances: 0 } },
  ])
    assert.throws(() => compare(p, { ...d, rows: [{ ...d.rows[0], ...bad }, d.rows[1]] }))
  assert.throws(() => compare(p, { ...d, rows: [...d.rows, d.rows[1]] }))
  assert.equal(compare(p, { ...d, rows: [d.rows[0]] }).state, 'pending')
  assert.throws(() => validatePlan({ ...p, metrics: [p.metrics[0], p.metrics[0]] }, p.project))
})

test('raw visits scale to subscriptions per thousand without changing eligibility', () => {
  const [plan, data] = pair('newsletter')
  const outcome = compare(plan, data)
  assert.equal(outcome.metrics[0].A.units, 1500)
  assert.equal(outcome.metrics[0].A.rate, 8)
  assert.equal(outcome.metrics[0].B.rate, 6)
  assert.equal(outcome.variant, 'A')
  assert.equal(compare({ ...plan, minUnits: 1501 }, data).state, 'insufficient')
  assert.equal(
    compare({ ...plan, metrics: [{ ...plan.metrics[0], minDifference: 3 }] }, data).state,
    'inconclusive',
  )
  assert.throws(() => compare({ ...plan, per: 0 }, data))
})
