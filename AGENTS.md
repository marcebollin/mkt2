# MKT2

The public project contains a local marketing framework, a Node CLI, agent workflows and a static Astro site. Keep all examples fictional and the runtime free of model APIs, network calls and runtime dependencies. Keep customer data, local paths, private integrations, secrets and production dashboards out of this repository.

- Maintain one project per .marketing library. Preserve project records on update and removal. An observation may suggest another test. It must never authorize publication or rewrite a standing decision.
- Keep the site and CLI prompts identical. Use the same comparison code in the example and CLI.
- Use Node 24 and the pinned pnpm. Run `pnpm install --frozen-lockfile` and `pnpm verify`. For interface work install Chromium and WebKit with Playwright and run `pnpm test:browser`.
- Follow [the release guide](docs/release.md). Keep the Node distribution limited to the reviewed file list. Include an appropriate package version change when shipped files change. Keep the GitHub and Cloudflare deployment controls restricted to main.
