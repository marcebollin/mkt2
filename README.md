# (mkt)²

**MKT2 turns campaign results into the next brief.** Keep your audience, creative versions, experiments and decisions in plain files. Work with a person, a coding agent or an editorial team. Choose the industry, channel, language, tools and outcomes yourself.

[Visit the site](https://mkt2.marcebollin.com/) / [Try the example](https://mkt2.marcebollin.com/#example) / [Read the prompts](https://mkt2.marcebollin.com/how/) / [Inspect the CLI](bin/mkt2.mjs)

## Give this to your agent

> Run npx @marcebollin/mkt2@latest init and follow the instructions

MKT2 checks the current directory and prints a setup guide. It leaves the project unchanged until the installation is applied. Node.js 22.18 or later is required. The CLI has zero runtime dependencies and makes no network requests. Downloading the package requires a connection. Install from [npm](https://www.npmjs.com/package/@marcebollin/mkt2) or the [GitHub release](https://github.com/marcebollin/mkt2/releases/latest).

Run the same command with `update` to check for a skill update or `remove` to deactivate it. These operations preserve campaign data. The [portable archive](https://mkt2.marcebollin.com/mkt2.tgz) includes the CLI, skill, schemas and examples. Compare it against the [published SHA-256](https://mkt2.marcebollin.com/mkt2.tgz.sha256).

## Run a campaign in an empty folder

The fictional Willow Studio wants to fill a pottery class. A photo guide generated four bookings in an hour of work. A studio tour generated eight bookings in four hours. Which email should the team try again?

```sh
mkdir willow-studio
cd willow-studio
npm install --global @marcebollin/mkt2
mkt2 init willow-studio --apply
printf '%s\n' 'Fill a first pottery class. Compare two emails with the same offer.' | mkt2 add CAM-001 "Saturday class"
mkt2 example plan | mkt2 plan --save
mkt2 example draft | mkt2 draft --save
mkt2 show STUDIO-A 1
mkt2 example results | mkt2 learn --save
mkt2 context copy CAM-001 EXP-001
mkt2 check
```

The guide delivered four bookings per production hour against two for the tour. The next brief suggests a matched repeat. The owner’s permanent decisions stay intact. Another [retailer](examples/retail/) uses fewer returns per order as its goal. A [newsletter](examples/newsletter/) reports subscriptions per 1,000 visits using raw visit counts.

To avoid a global install, run the same commands with `npx @marcebollin/mkt2@latest` in place of `mkt2`. From a source checkout use `node /path/to/mkt2/bin/mkt2.mjs --cwd /path/to/project` followed by the command. Use one separate library per business or brand.

## Your workflow

| Job | Start here | What remains |
| --- | --- | --- |
| Lead | “Brief our first class campaign for first-time visitors.” | A campaign and a testable hypothesis |
| Research | “What can we borrow from the format when we have a smaller audience?” | A source, a limitation and a proposed test |
| Copy | “Draft the two versions with the same offer.” | Creative versions waiting for a reviewer |
| Review | “Verify claims, consent and the exact files.” | A human decision on one version |
| Analysis | “Compare the result with effort, then propose a repeat.” | A dated observation for a future brief |

The roles are lenses on one library. MKT2 does not call a model, create agents, post messages, publish or spend money. Your team supplies its own analytics and authorization.

## Commands

| Command | Behavior |
| --- | --- |
| `init [slug]`, `update`, `remove` | Preview first. Add `--apply` to make the change. New projects require a slug. |
| `check`, `list`, `read ID` | Check local records and managed files, list titles or open one record. |
| `add ID "Title"` | Read Markdown from stdin. Write a new CAM, EXP, REF, FLOW or PROP record. |
| `context ROLE [ID ...]` | Load a lead, research, copy, review or analyst brief. Editor, researcher, writer and analysis also work. |
| `plan`, `draft`, `learn` | Read JSON from stdin. Preview the result or use `--save` to write. |
| `show CODE VERSION` | Retrieve the exact creative version. |
| `example plan`, `example draft`, `example results` | Print a fictional input for the studio. |
| `prompt init`, `prompt update`, `prompt remove` | Print the same prompts that the site serves. |

Use `--cwd DIR` to select a project and `--json` for structured output. A missing value is different from zero. MKT2 compares complete windows, enforces minimum exposure, respects higher or lower goals, and keeps ties unresolved unless a planned secondary outcome settles them.

## Project layout

```text
.marketing/
  project.json
  BRAND.md  AUDIENCES.md  STRATEGY.md  DECISIONS.md
  campaigns/  experiments/  competitors/  workflows/
  learnings/  proposals/  creative/
.agents/skills/mkt2/
  SKILL.md  workflows/  agents/  .mkt2.json
.claude/skills/mkt2   →   ../../.agents/skills/mkt2
```

Use [the skill](prompts/mkt2/SKILL.md) directly in other agent tools. Keep raw exports, identities and credentials outside this library. The local creative archive is ignored by Git. Review your remaining files before sharing them. [Formats and measurement](docs/format.md) / [Migration and removal](docs/migration.md) / [Release guide](docs/release.md)

## Contributing

Use Node 24 and pnpm 10.33.2. Run `pnpm install --frozen-lockfile`, then `pnpm verify`. For browser checks use `pnpm exec playwright install --with-deps chromium webkit` and `pnpm test:browser`. Run the site with `pnpm dev`.

MKT2 adapts the MIT-licensed [SD2](https://github.com/marcebollin/simplest-sdd) installation pattern, visual system and site components. The CLI and measurement model are specific to marketing. See [LICENSE](LICENSE) and the [font license](public/fonts/OFL.txt).
