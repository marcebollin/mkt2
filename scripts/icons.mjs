// Render the site's own type and wireframe at the exact icon and card sizes.
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
const font = readFileSync('public/fonts/averia-serif-libre-regular.woff2').toString('base64')
const shape = readFileSync('public/shape.svg').toString('base64')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  for (const [name, width, height] of [
    ['favicon-32', 32, 32],
    ['icon-192', 192, 192],
    ['icon-512', 512, 512],
    ['apple-touch-icon', 180, 180],
    ['social-card', 1200, 630],
  ]) {
    const card = width !== height
    await page.setViewportSize({ width, height })
    await page.setContent(`<style>
   @font-face{font-family:Averia;src:url(data:font/woff2;base64,${font})}
   body{margin:0;background:radial-gradient(circle at 50% 24%,#222627 0,#111314 70%);color:white;font-family:Averia;display:grid;place-items:center}
   main{line-height:1;letter-spacing:-.04em;font-size:${card ? '235px' : '78vw'};padding-bottom:.08em;z-index:1}
   sup{color:${card ? 'white' : '#ff925a'};font-size:.47em;position:relative;top:-.19em;left:.03em}
   img{position:absolute;width:770px;top:-80px;opacity:.92}
   footer{position:absolute;bottom:39px;font:500 22px Averia;color:#dadbd9}
  </style>${card ? '<img src="data:image/svg+xml;base64,' + shape + '">' : ''}<main>${card ? '(mkt)' : 'm'}<sup>2</sup></main>${card ? '<footer>Turn campaign results into your next brief.</footer>' : ''}`)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: 'public/' + name + '.png' })
  }
} finally {
  await browser.close()
}
