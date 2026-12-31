# File formats

The executable examples in [the studio](../examples/studio/) and [retail](../examples/retail/) illustrate every required field. The [schema directory](../schema/) describes the portable documents. The CLI additionally verifies project ownership, references, dates, versions, thresholds and enrollment across files.

## Project

`.marketing/project.json` contains `schema` equal to `marketing.sd2/1` and `project` equal to a lowercase slug of 2–48 ASCII characters. Keep one project per root. Use a private repository if you store sensitive business strategy. No runtime credential or external connection is necessary.

Four short Markdown files hold BRAND, AUDIENCES, STRATEGY and DECISIONS. Each starts with `# ID / Title`. Stable IDs identify individual CAM campaigns, EXP experiments, PROP proposals, REF research sources and FLOW workflows. Use a dash and three to six digits after each prefix. Generated LRN files use the reporting date and a digest. Each record can use up to 12,000 UTF-8 bytes. Archive old material before the library reaches 1,500 records.

The suggested order is a human decision, a campaign, a comparison, one or more review versions, a dated observation and a proposal. Do not let a self-generated proposal replace a decision. The CLI never sends a message or changes a channel.

## Campaign and experiment

Use `add CAM-001 "First class"` with the campaign body on stdin. Then save a [plan](../examples/studio/plan.json) with `plan --save`. Its EXP file holds a Markdown summary and a JSON measurement plan. Create another EXP record for a material change to the experiment. Older free-form EXP notes remain readable and cannot silently become measurement contracts.

One experiment compares two arms using the same offer, market, channel, audience and unit. Use the optional plan field `per` for a reporting scale such as 100 or 1000. Enter raw units and define the minimum difference on the displayed scale. For example, [Paper Kite](../examples/newsletter/) records 12 subscriptions from 1,500 visits as 8 subscriptions per 1,000 visits. Choose labels, the one variable being changed and the expected effect. Units might be hours, orders, sends or thousands of page views. Use 1 per placement for raw outcomes per post. For each metric define a name, time window of 1–366 days, whether higher or lower is better, and a minimum meaningful difference in outcome per unit. Supply the primary metric first. Up to four others can break a practical tie.

## Creative versions

Use a [draft](../examples/studio/draft.json) for one placement, version and channel. A static image, an article, a film and a live event can all use the same input. Assets use filenames and lowercase SHA-256 digests of the reviewed files. No assets are uploaded or downloaded. The CLI records what was supplied. It cannot verify that the agency or publisher uses those files.

The first version is 1. A new version keeps the placement, campaign, channel and variant stable. Each version needs human review. Drafts are stored under `.marketing/creative/` and ignored by Git on creation. Keep the source files and actual approvals in the team's approved review system.

## Results

Use [aggregate results](../examples/studio/results.json) with a maximum of 1,000 placements. One uppercase placement code identifies a single row. Keep private records, links, identities, and comments out of the input. The date is the last complete reporting day in the chosen market. Include the publication day in the window. Use null for missing effort, immature outcomes or incomplete coverage. Use zero for an observed zero.

Each row supplies an object keyed by the plan's exact metric names. Resolve duplicate conversions and fractional credit upstream. Supply values for the planned window only. A 7-day result still means the first seven days when the report is 30 days old. A later conversion should never change which interactions were eligible for an earlier event.

MKT2 compares total outcomes divided by total units for each arm. Missing data for the deciding metric keeps the result pending. Inadequate exposure in either arm blocks a recommendation. An absolute gap below the practical threshold is a tie. Exact ties advance to the next measure too. A lead only suggests a repeat. Account for selection, seasonality, audience mix, paid distribution and uncertainty before you change anything permanently.

The record ID depends on the reviewed plan and aggregate evidence. Refreshing an unchanged cutoff reuses a finding. Corrections can create another record. The latest finding for each relevant scope enters a brief, up to two scopes and 6,500 characters overall. Read an omitted record separately.
