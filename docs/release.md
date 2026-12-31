# Release MKT2

The default branch is main. A pull request verifies the CLI, examples, packed installation, site and browser behavior. A push to main deploys the site through Cloudflare Workers Builds and runs the [release workflow](https://github.com/marcebollin/mkt2/blob/main/.github/workflows/release.yml) separately.

## Site

Use the mkt2 Worker and mkt2.marcebollin.com custom domain. The production connection uses the repository root, Node 24 and pnpm 10.33.2. Build with `pnpm run verify` and deploy with `pnpm exec wrangler deploy && pnpm run verify:deployment`. Enable only main. The site is static. It has no customer database, write endpoint, project uploads or agent credentials. Keep the Workers Builds token in Cloudflare.

Each deployment includes the CLI archive, its checksum, the version, all public JSON schemas, sample inputs and the three plain-text prompts. The verification script compares the deployed pages and assets with the local build and checks the 404 and caching behavior. For an approved manual recovery, use the intended checkout and `pnpm run deploy`. Verify the public result again before announcing it.

## CLI

Use a new semantic version in package.json for changes to the published files. Keep the version for site-only edits. The CLI command is `mkt2`. Both registries use the package name `@marcebollin/mkt2`.

The workflow runs the tests, packages the CLI once and attaches the archive and its checksum to a GitHub release. It submits the same archive to npm and GitHub Packages. A retry verifies the contents of existing downloads before continuing. The GitHub job token is only used for GitHub. Keep npm tokens out of the repository.

The npm trusted publisher is `marcebollin/mkt2` with the workflow `release.yml`. Run `npm trust list @marcebollin/mkt2` to confirm it. The GitHub repository variable `MKT2_NPM_PUBLISH=true` enables public npm releases after verification on main. The initial 0.1.0 GitHub archive retained its original package name. Its npm copy used the scoped name with the same CLI and data formats.

After npm finishes processing, verify `npx @marcebollin/mkt2@latest --version` from a clean folder. The site uses this npm package by default. For a registry outage, set `MKT2_USE_NPM=0` in the site build and redeploy to offer the GitHub archive command.

## Recovery

Review a failed step, fix the cause and rerun the release workflow on the intended main revision. Do not reuse a published version with different content. For a bad package, ship a corrected version and deprecate the affected one according to the maintainer's release policy. To undo a site change, restore a known good Worker deployment and revert the source change through a pull request.
