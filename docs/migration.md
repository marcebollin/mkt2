# Adopt, update or remove MKT2

Run `mkt2 init`, `mkt2 update` or `mkt2 remove` in the intended project to print the instructions and preview. The CLI writes maintenance changes only with `--apply`.

## New project

Run `mkt2 init willow-studio --apply` with your own slug. The library lives in `.marketing`. The managed agent skill lives in `.agents/skills/mkt2`. A relative `.claude/skills/mkt2` link points at the same skill. Systems that do not discover these paths can read the Markdown directly. Filesystem installation requires relative symbolic links and local hard links. You can also work directly from [the skill](../prompts/mkt2/SKILL.md).

## Existing marketing library

A `marketing.sd2/1` library with its own brand, audiences, campaign records and historical observations can use `mkt2 check`, `mkt2 list` and `mkt2 context` before installing anything. Run `mkt2 update --apply` to attach the managed skill without rewriting that history. Keep project-specific exchange formats with their adapters. Never feed a private staff export to the public example.

If a plan is free-form prose, preserve it. Use a new EXP identifier to predeclare measurement for a future comparison. Unknown project schemas stop setup. Preserve originals and migrate a copy deliberately.

## Ownership

The installation receipt records the shipped templates. A modified template blocks replacement or removal. Copy any intentional local additions to an owner-maintained workflow record, reconcile the template, then preview the update again. Keep credentials out of templates. The CLI leaves AGENTS.md, CLAUDE.md and unrelated skills alone.

`mkt2 remove --apply` removes the unmodified managed skill and its relative link. Confirm `mkt2 list` still shows your work. Any route added manually to agent instructions and any global skill remain yours to manage.
