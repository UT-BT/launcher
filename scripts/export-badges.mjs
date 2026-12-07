import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from '@playwright/test'

const root = fileURLToPath(new URL('..', import.meta.url))
const badgesDir = join(root, 'app', 'components', 'pages', 'recap', 'badges')
const size = 512

async function main() {
  const { values } = parseArgs({ options: { out: { type: 'string' } } })
  if (!values.out) throw new Error('usage: node scripts/export-badges.mjs --out <dir>')
  const outDir = resolve(values.out)
  await mkdir(outDir, { recursive: true })
  const files = (await readdir(badgesDir)).filter(file => file.endsWith('.svg')).sort()
  if (files.length === 0) throw new Error(`no badges in ${badgesDir}`)

  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
    for (const file of files) {
      const svg = await readFile(join(badgesDir, file))
      const src = `data:image/svg+xml;base64,${svg.toString('base64')}`
      await page.setContent(
        `<!doctype html><style>html,body{margin:0;background:transparent}img{display:block;width:${size}px;height:${size}px}</style><img src="${src}">`,
      )
      await page.locator('img').evaluate(image => image.decode())
      const target = join(outDir, `${basename(file, '.svg')}.png`)
      await writeFile(target, await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } }))
      console.log(target)
    }
  } finally {
    await browser.close()
  }
}

await main()
