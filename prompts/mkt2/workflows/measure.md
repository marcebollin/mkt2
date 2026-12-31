# Measure

Use the analyst role. Before launch, define one comparison for a single market, channel, audience and offer. Keep distribution, timing and other meaningful conditions comparable. In a plan, declare the variable, A and B, a common denominator, minimum units per arm, outcome windows and practical differences. Put the primary metric first. Each next metric resolves a tie only.

Print `mkt2 example plan` and `mkt2 example results` to see the two inputs. Save the plan with `mkt2 plan --save < plan.json` after review. Keep that EXP immutable. A change of question starts a new experiment.

Use the optional plan field `per` for scaled rates. For 8 subscriptions per thousand visits, record 12 subscriptions from 1500 visits, set `per` to 1000 and use raw visits for minUnits. Use one row per placement. Supply the same kind of units in every row. Example units include production hours, impressions, sends or a single post. Report aggregate values in the planned windows. Count the publication date as day one, in the market's local calendar. The cutoff must be a completed day. Unknown or incomplete is null. A measured zero is 0.

Resolve repeated influence upstream. A person or account may receive at most one credit per milestone. Split that credit only over eligible touches before the event. Use the same attribution rule for both arms and do not send individual identifiers to MKT2.

Preview `mkt2 learn < results.json`. A rate is total outcomes divided by total units. A mature, adequate difference suggests a repeat. The minimum exposure is a practical floor. Statistical significance requires a separate analysis. Report confounders and how a second run could overturn the observation.
