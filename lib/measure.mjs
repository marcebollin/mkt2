// Shared by the CLI and the browser example. No environment-specific integrations.
function expect(condition, message) {
  if (!condition) throw new Error(message)
}
export function exact(value, keys) {
  const expected = keys.split(' ')
  expect(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).length === expected.length &&
      expected.every((key) => Object.hasOwn(value, key)),
    'Expected only these fields — ' + keys,
  )
}
export function label(value, max = 90) {
  return (
    typeof value === 'string' &&
    value.length <= max &&
    value.trim().length > 0 &&
    value === value.trim() &&
    !/[\p{Cc}\p{Cf}<>]/u.test(value)
  )
}
export function day(value) {
  return (
    typeof value === 'string' &&
    /^20\d\d-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  )
}
const valid = (n) =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1e12 && (n === 0 || n >= 0.000001)
const code = (s) => typeof s === 'string' && /^[A-Z][A-Z0-9-]{1,39}$/.test(s)

export function validatePlan(plan, project) {
  exact(
    plan,
    'schema project campaign experiment title market channel audience hypothesis variable variants unit minUnits metrics' +
      (plan && Object.hasOwn(plan, 'per') ? ' per' : ''),
  )
  if (Object.hasOwn(plan, 'per'))
    expect(
      Number.isInteger(plan.per) && plan.per >= 1 && plan.per <= 1_000_000,
      'Use a whole reporting scale from 1 to 1,000,000',
    )
  expect(
    plan.schema === 'mkt2.plan/1' &&
      plan.project === project &&
      typeof project === 'string' &&
      /^[a-z][a-z0-9-]{1,47}$/.test(project),
    'Plan belongs to another project or schema',
  )
  expect(
    typeof plan.campaign === 'string' &&
      /^CAM-\d{3,6}$/.test(plan.campaign) &&
      typeof plan.experiment === 'string' &&
      /^EXP-\d{3,6}$/.test(plan.experiment),
    'Use CAM and EXP record IDs',
  )
  exact(plan.variants, 'A B')
  expect(
    [
      plan.title,
      plan.market,
      plan.audience,
      plan.channel,
      plan.variable,
      plan.variants.A,
      plan.variants.B,
    ].every((x) => label(x)) &&
      plan.variants.A !== plan.variants.B &&
      label(plan.hypothesis, 400) &&
      label(plan.unit, 50) &&
      valid(plan.minUnits) &&
      plan.minUnits > 0,
    'Specify one market, audience, channel, hypothesis and two different variants with a minimum exposure',
  )
  expect(
    Array.isArray(plan.metrics) && plan.metrics.length > 0 && plan.metrics.length <= 5,
    'Choose one primary metric and at most four tie breakers',
  )
  const names = new Set()
  for (const m of plan.metrics) {
    exact(m, 'name days goal minDifference')
    expect(
      label(m.name, 50) &&
        !names.has(m.name.toLowerCase()) &&
        Number.isInteger(m.days) &&
        m.days >= 1 &&
        m.days <= 366 &&
        ['higher', 'lower'].includes(m.goal) &&
        valid(m.minDifference),
      'Metrics need distinct names, 1–366 days, higher or lower, and a minimum difference',
    )
    names.add(m.name.toLowerCase())
  }
  return plan
}

function validateResults(plan, data, today) {
  exact(data, 'schema project campaign experiment market channel audience asOf rows')
  expect(
    data.schema === 'mkt2.results/1' &&
      ['project', 'campaign', 'experiment', 'market', 'channel', 'audience'].every(
        (key) => data[key] === plan[key],
      ),
    'Check the project, campaign, experiment, market, channel and audience against the plan',
  )
  expect(
    day(data.asOf) &&
      data.asOf <= today &&
      Array.isArray(data.rows) &&
      data.rows.length > 0 &&
      data.rows.length <= 1000,
    'Supply a real cutoff and 1–1000 placements',
  )
  const seen = new Set()
  for (const row of data.rows) {
    exact(row, 'placement variant published units values')
    expect(
      code(row.placement) &&
        !seen.has(row.placement) &&
        ['A', 'B'].includes(row.variant) &&
        day(row.published) &&
        row.published <= data.asOf &&
        (row.units === null || (valid(row.units) && row.units > 0)),
      'Check placement codes, duplicates, variants, dates and positive units',
    )
    seen.add(row.placement)
    exactMetricNames(row.values, plan.metrics)
    const elapsed = (Date.parse(data.asOf) - Date.parse(row.published)) / 86400000 + 1
    for (const m of plan.metrics) {
      const value = row.values[m.name]
      expect(
        value === null || (valid(value) && elapsed >= m.days),
        'Use null for incomplete windows and nonnegative numbers for observed outcomes',
      )
    }
  }
}
function exactMetricNames(values, metrics) {
  expect(
    values &&
      typeof values === 'object' &&
      !Array.isArray(values) &&
      Object.keys(values).length === metrics.length &&
      metrics.every((m) => Object.hasOwn(values, m.name)),
    'Match each planned outcome by name, with null for missing evidence',
  )
}

// Each arm is a ratio of sums. Averaging rates would give a tiny placement the same
// influence as a large placement. Keep comparisons unrounded until presentation.
function rate(rows, metric, minimum, per = 1) {
  if (!rows.length || rows.some((r) => r.units === null || r.values[metric.name] === null))
    return null
  const units = rows.reduce((s, r) => s + r.units, 0)
  const value = rows.reduce((s, r) => s + r.values[metric.name], 0)
  return { units, value, rate: (value / units) * per, enough: units >= minimum }
}
export function compare(plan, data, today = new Date().toISOString().slice(0, 10)) {
  validatePlan(plan, plan.project)
  validateResults(plan, data, today)
  const metrics = plan.metrics.map((m) => ({
    ...m,
    A: rate(
      data.rows.filter((r) => r.variant === 'A'),
      m,
      plan.minUnits,
      plan.per,
    ),
    B: rate(
      data.rows.filter((r) => r.variant === 'B'),
      m,
      plan.minUnits,
      plan.per,
    ),
  }))
  for (const m of metrics) {
    if (!m.A || !m.B) return { state: 'pending', metric: m.name, metrics }
    if (!m.A.enough || !m.B.enough) return { state: 'insufficient', metric: m.name, metrics }
    const diff = m.A.rate - m.B.rate
    const noise = Number.EPSILON * 8 * Math.max(Math.abs(m.A.rate), Math.abs(m.B.rate))
    if (Math.abs(diff) <= noise || Math.abs(diff) + noise < m.minDifference) continue
    const variant = diff > 0 === (m.goal === 'higher') ? 'A' : 'B'
    return { state: 'repeat', variant, metric: m.name, metrics }
  }
  return { state: 'inconclusive', metrics }
}
export function recommendation(plan, result) {
  if (result.state === 'pending')
    return (
      'Wait for both variants to finish the ' + result.metric + ' window and fill missing totals.'
    )
  if (result.state === 'insufficient')
    return 'Collect at least ' + plan.minUnits + ' units per variant before choosing a repeat.'
  if (result.state === 'inconclusive')
    return 'No clear difference. Repeat both variants or test a different variable.'
  return (
    'Repeat ' +
    result.variant +
    ' (' +
    plan.variants[result.variant] +
    ') against the same control on ' +
    result.metric +
    '. The result still needs confirmation.'
  )
}
export function display(value) {
  if (value === null) return 'pending'
  return Number(value.toPrecision(6)).toString()
}
