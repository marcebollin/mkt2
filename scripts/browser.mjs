import { chromium, webkit } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import assert from 'node:assert/strict'
const root = 'https://mkt2.marcebollin.com'
const expectedCommand =
  process.env.MKT2_USE_NPM === '0'
    ? 'npx https://github.com/marcebollin/mkt2/releases/latest/download/mkt2.tgz'
    : 'npx @marcebollin/mkt2@latest'
const csp = readFileSync('dist/_headers', 'utf8').match(/Content-Security-Policy: (.+)/)[1]
const captures = process.env.MKT2_SCREEN_DIR
for (const engine of [chromium, webkit]) {
  // An optional WPE library path supports Linux machines without system-wide GTK.
  const local = engine === webkit && process.platform === 'linux' && process.env.MKT2_WEBKIT_LIBS
  const wpe = join(dirname(engine.executablePath()), 'minibrowser-wpe')
  const browser = await engine.launch(
    local
      ? {
          executablePath: join(wpe, 'bin/MiniBrowser'),
          env: {
            ...process.env,
            WEBKIT_FORCE_COMPLEX_TEXT: '1',
            WEBKIT_EXEC_PATH: join(wpe, 'bin'),
            WEBKIT_INJECTED_BUNDLE_PATH: join(wpe, 'lib'),
            WEBKIT_INSPECTOR_RESOURCES_PATH: join(wpe, 'share'),
            LD_LIBRARY_PATH: [join(wpe, 'lib'), join(wpe, 'sys/lib'), local].join(':'),
          },
        }
      : {},
  )
  try {
    for (const [width, height] of [
      [320, 650],
      [393, 852],
      [1024, 768],
      [1440, 900],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height },
        reducedMotion: 'reduce',
      })
      await context.route('**/*', async (route) => {
        const url = new URL(route.request().url())
        if (url.origin !== root) return route.abort()
        const target = resolve(
          'dist',
          '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''),
        )
        if (!target.startsWith(resolve('dist') + '/')) return route.abort()
        if (!existsSync(target)) return route.fulfill({ status: 404, path: 'dist/404.html' })
        await route.fulfill({ path: target, headers: { 'Content-Security-Policy': csp } })
      })
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: async (text) => {
              window.clip = text
            },
          },
        })
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', (err) => errors.push(err.message))
      page.on('console', (m) => {
        if (m.type() === 'error' && /Content Security Policy|Refused to/.test(m.text()))
          errors.push(m.text())
      })
      async function check(view) {
        await page.evaluate(() => document.fonts.ready)
        const clipped = await page.evaluate(() =>
          Array.from(document.querySelectorAll('h1,h2,button,a,p,table,.title-phase--final'))
            .filter((el) => {
              const box = el.getBoundingClientRect()
              return (
                box.width > 0 &&
                !el.classList.contains('sr-only') &&
                (box.left < -2 || box.right > innerWidth + 2)
              )
            })
            .map((el) => el.tagName + ': ' + el.textContent.trim().slice(0, 55)),
        )
        if (captures && engine === chromium)
          await page.screenshot({
            caret: 'initial',
            path: join(captures, engine.name() + '-' + view + '-' + width + '.png'),
          })
        assert.deepEqual(
          clipped,
          [],
          view + ' / ' + width + ' / ' + engine.name() + ' ' + JSON.stringify(clipped),
        )
        assert.deepEqual(errors, [])
        if (engine === chromium && [320, 1440].includes(width)) {
          const result = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze()
          const issues = result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])
          assert.deepEqual(issues, [], view + ' / ' + width + ' ' + JSON.stringify(issues))
        }
      }
      await page.goto(root + '/')
      await check('home')
      for (const action of ['update', 'remove', 'init']) {
        await page.locator('[data-action="' + action + '"]').click()
        await page.locator('[data-copy-button]').click()
        assert.equal(
          await page.evaluate(() => window.clip),
          `Run ${expectedCommand} ${action} and follow the instructions`,
        )
        assert.equal(
          await page.evaluate(() => window.clip),
          await page
            .locator('.usage-instruction')
            .evaluate((e) => e.textContent.trim().replace(/\s+/g, ' ')),
        )
      }
      await page.getByRole('button', { name: /Try an example/ }).click()
      await page.getByRole('dialog').waitFor()
      await check('demo')
      const range = page.getByRole('slider')
      await range.press('Home')
      assert.match(await page.locator('.result').innerText(), /studio tour/)
      await range.press('ArrowRight')
      assert.match(await page.locator('.result').innerText(), /day 21/)
      await page.keyboard.press('Escape')
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.getByRole('button', { name: 'Pause animation' }).click()
      assert.equal(await page.locator('.landing--paused').count(), 1)
      await page.goto(root + '/about/')
      await check('about')
      await page.goto(root + '/how/?prompt=update')
      await check('how')
      await page.getByRole('tab', { name: 'Update', selected: true }).press('ArrowRight')
      await page.getByRole('tab', { name: 'Remove', selected: true }).waitFor()
      assert.equal(new URL(page.url()).searchParams.get('prompt'), 'remove')
      await page.locator('[data-prompt-panel="remove"] [data-copy-button]').click()
      assert.equal(
        await page.evaluate(() => window.clip),
        `Run ${expectedCommand} remove and follow the instructions`,
      )
      assert.deepEqual(errors, [])
      await context.close()
      console.log(engine.name(), width, 'passed')
    }
  } finally {
    await browser.close()
  }
}
