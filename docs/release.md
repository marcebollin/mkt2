# Release MKT2

The default branch is main. A pull request verifies the CLI, examples, packed installation, site and browser behavior. A push to main deploys the site through Cloudflare Workers Builds and runs the [release workflow](https://github.com/marcebollin/mkt2/blob/main/.github/workflows/release.yml) separately.

## Site

Use the mkt2 Worker and mkt2.marcebollin.com custom domain. The production connection uses the repository root, Node 24 and pnpm 10.33.2. Build with `pnpm run verify` and deploy with `pnpm exec wrangler deploy && pnpm run verify:deployment`. Enable only main. The site is static. It has no customer database, write endpoint, project uploads or agent credentials. Keep the Workers Builds token in Cloudflare.

Each deployment includes the CLI archive, its checksum, the version, all public JSON schemas, sample inputs and the three plain-text prompts. The verification script compares the deployed pages and assets with the local build and checks the 404 and caching behavior. For an approved manual recovery, use the intended checkout and `pnpm deploy` via `pnpm run deploy`. Verify the public result again before announcing it.

## CLI

Choose a new semantic version in package.json for a distribution change. Keep the same version for site-only edits. CI checks that a changed package has a higher version. The release job reuses an existing release or verifies an already published public archive before continuing. It publishes mkt2 on npm with the GitHub trusted publisher for marcebollin/mkt2, workflow release.yml, and a scoped copy under @marcebollin/mkt2 in GitHub Packages. GitHub uses the job's temporary package permission. Do not add an npm token to the repository.

The initial public package requires authorization by the package owner. For the trusted publisher use `npm trust github mkt2 --repo marcebollin/mkt2 --file release.yml --allow-publish` from an authenticated maintainer session. Confirm the entry with `npm trust list mkt2`. Keep the workflow restricted to main and avoid executing dependencies in the publishing job.

## Recovery

Review a failed step, fix the cause and rerun the release workflow on the intended main revision. Do not reuse a published version with different content. For a bad package, ship a corrected version and deprecate the affected one according to the maintainer's release policy. To undo a site change, restore a known good Worker deployment and revert the source change through a pull request.
