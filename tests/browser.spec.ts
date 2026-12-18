import { test, expect, type Page } from '@playwright/test'
import { tone } from './synthetic'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const click = (page: Page, name: string) => button(page, name).click()
const shot = async (page: Page, name: string) => {
  if (process.env.SCREENSHOTS) await page.screenshot({ path: 'docs/' + name + '.png' })
}
async function monitor(page: Page) {
  const errors: string[] = [],
    requests: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 160))
  })
  await page.goto('./', { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  page.on('request', (req) => requests.push(req.method() + ' ' + req.url()))
  page.on('websocket', (ws) => requests.push(ws.url()))
  return async () => {
    expect(errors).toEqual([])
    expect(requests).toEqual([])
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Violet Skies')
  }
}
test('file picker, waveform, clip bounds, preview, fullscreen, pause and privacy', async ({ page }) => {
  const verify = await monitor(page)
  await shot(page, 'welcome')
  const picker = page.waitForEvent('filechooser')
  await click(page, 'Select Song')
  await (await picker).setFiles(tone(94))
  await expect(page.getByText('Violet Skies.wav')).toBeVisible()
  const slider = page.getByLabel('Clip duration')
  await expect(slider).toHaveValue('30')
  await slider.press('End')
  await expect(slider).toHaveValue('40')
  for (let i = 0; i < 5; i++) await slider.press('ArrowLeft')
  await expect(slider).toHaveValue('35')
  await click(page, 'Next segment')
  await expect(page.locator('.times')).toHaveText('0:35.0 – 1:10.0')
  await click(page, 'Zoom in')
  await click(page, 'Zoom out')
  await click(page, 'Play preview')
  await page.waitForTimeout(650)
  await click(page, 'Pause preview')
  const paused = await page.locator('.transport span').innerText()
  expect(paused).not.toBe('0:00.0')
  await page.waitForTimeout(180)
  await expect(page.locator('.transport span')).toHaveText(paused)
  await shot(page, 'editor')
  await click(page, 'Play preview')
  await click(page, 'Start Experience')
  const canvas = page.locator('.visual canvas')
  await expect(canvas).toHaveAttribute('data-counter', /\d+/)
  await click(page, 'Fullscreen')
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true)
  await click(page, 'Exit fullscreen')
  await page.waitForTimeout(850)
  await shot(page, 'simulation')
  await click(page, 'Pause')
  const n = Number(await canvas.getAttribute('data-counter'))
  expect(n).toBeLessThan(2000)
  await page.waitForTimeout(350)
  expect(Number(await canvas.getAttribute('data-counter'))).toBe(n)
  await click(page, 'Play')
  await click(page, 'Hide controls')
  await canvas.click()
  await click(page, 'Restart')
  await click(page, 'Change Segment')
  await click(page, 'Change Song')
  await verify()
})
test('mobile drag/drop, invalid file, settings, short loop, finale and replay', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const verify = await monitor(page)
  await page.locator('input[type=file]').setInputFiles({ ...tone(1), buffer: Buffer.from('invalid') })
  await expect(page.getByRole('alert')).toBeVisible()
  await click(page, 'Dismiss')
  await click(page, 'Settings')
  await page.getByLabel('Muffled intro').uncheck()
  await click(page, 'Reset to Reference Style')
  await expect(page.getByLabel('Muffled intro')).toBeChecked()
  await click(page, 'Close settings')
  await page.evaluate((base64) => {
    const d = new DataTransfer()
    d.items.add(
      new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], 'Violet Skies.wav', {
        type: 'audio/wav',
      }),
    )
    document
      .querySelector('.shell')!
      .dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: d }))
  }, tone(2).buffer.toString('base64'))
  await expect(page.getByText(/shorter than/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await click(page, 'Loop preview')
  await click(page, 'Play preview')
  await page.waitForTimeout(2400)
  await expect(button(page, 'Pause preview')).toBeVisible()
  await click(page, 'Start Experience')
  await expect(page.locator('.visual canvas')).toHaveAttribute('data-counter', '0')
  await page.waitForTimeout(230)
  await shot(page, 'burst')
  await click(page, 'Replay')
  await click(page, 'Change Segment')
  await verify()
})
test('loading state and pointer editing of both boundaries and the window', async ({ page }) => {
  await page.addInitScript(() => {
    const read = File.prototype.arrayBuffer
    File.prototype.arrayBuffer = async function () {
      await new Promise<void>((resolve) =>
        window.addEventListener('allow-read', () => resolve(), { once: true }),
      )
      return read.call(this)
    }
  })
  const verify = await monitor(page)
  await page.locator('input[type=file]').setInputFiles(tone(96))
  await expect(page.getByText('Reading audio locally')).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('allow-read')))
  await expect(page.locator('.window')).toBeVisible()
  async function drag(selector: string, offset: number) {
    const rect = (await page.locator(selector).boundingBox())!
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + offset, y, { steps: 8 })
    await page.mouse.up()
  }
  await drag('[data-mode=end]', 120)
  await expect(page.locator('.times')).toHaveText('0:00.0 – 0:40.0')
  await drag('[data-mode=start]', 120)
  await expect(page.locator('.times')).toHaveText('0:10.0 – 0:40.0')
  await drag('.window', -130)
  await expect(page.locator('.times')).toHaveText('0:00.0 – 0:30.0')
  await verify()
})
test('30-second clip ends on the Web Audio clock with the full-band dry path', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    const audit: {
      duration?: number
      offset?: number
      node?: AudioBufferSourceNode
      filter?: BiquadFilterNode
    } = {}
    Object.assign(window, { audit })
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      Object.assign(audit, { duration, offset, node: this })
      start.call(this, when, offset, duration)
    }
    const create = AudioContext.prototype.createBiquadFilter
    AudioContext.prototype.createBiquadFilter = function () {
      return (audit.filter = create.call(this))
    }
  })
  const verify = await monitor(page)
  await page.locator('input[type=file]').setInputFiles(tone(75))
  await click(page, 'Next segment')
  await click(page, 'Start Experience')
  const read = () =>
    page.evaluate(() => {
      const a = (
        window as unknown as { audit: { duration: number; offset: number; filter: BiquadFilterNode } }
      ).audit
      return [a.offset, a.duration, a.filter.frequency.value]
    })
  const [start, length, hz] = await read()
  expect([start, length]).toEqual([30, 30])
  expect(hz).toBeLessThan(500)
  await page.waitForTimeout(15000)
  const mid = (await read())[2]
  expect(mid).toBeGreaterThan(1000)
  expect(mid).toBeLessThan(15000)
  await expect(page.locator('.visual canvas')).toHaveAttribute('data-counter', '0', { timeout: 19000 })
  expect((await read())[2]).toBeGreaterThan(18000)
  await expect(button(page, 'Replay')).toBeVisible()
  await verify()
})
