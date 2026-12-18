import { test, expect, type Page } from '@playwright/test'
import { tone, tagged, artwork } from './synthetic'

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
  await (await picker).setFiles(tagged(94, await artwork(page)))
  await expect(page.getByRole('heading', { name: 'Violet Skies' })).toBeVisible()
  await expect(page.getByText('Nova Arc')).toBeVisible()
  await expect(page.getByText(/Afterglow/)).toBeVisible()
  await expect(page.getByLabel('Song artwork')).toBeVisible()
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
  await click(page, 'Start Visualization')
  const canvas = page.locator('.visual canvas')
  await expect(canvas).toHaveAttribute('data-remaining', /\d+/)
  await click(page, 'Fullscreen')
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true)
  await click(page, 'Exit fullscreen')
  await page.waitForTimeout(500)
  await shot(page, 'simulation')
  await click(page, 'Pause')
  const n = Number(await canvas.getAttribute('data-remaining'))
  expect(n).toBeLessThanOrEqual(2000)
  await page.waitForTimeout(350)
  expect(Number(await canvas.getAttribute('data-remaining'))).toBe(n)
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
  await page
    .locator('input[accept^=audio]')
    .setInputFiles({ ...tone(1), buffer: Buffer.from('invalid') })
  await expect(page.getByRole('alert')).toBeVisible()
  await click(page, 'Dismiss')
  await click(page, 'Settings')
  await expect(page.getByRole('slider', { name: 'Number of rings' })).toHaveValue('2000')
  await page.getByLabel('Textured rings').check()
  await click(page, 'Reset to Defaults')
  await expect(page.getByLabel('Textured rings')).not.toBeChecked()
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
  await click(page, 'Start Visualization')
  await page.waitForFunction(
    () => document.querySelector('canvas[data-remaining]')?.getAttribute('data-remaining') === '0',
  )
  await page.waitForTimeout(40)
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
  await page.locator('input[accept^=audio]').setInputFiles(tone(96))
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
test('embedded cover, custom artwork, restore and all background modes stay local', async ({ page }) => {
  const verify = await monitor(page)
  await page.locator('input[accept^=audio]').setInputFiles(tagged(45, await artwork(page)))
  await expect(page.getByLabel('Song artwork')).toBeVisible()
  const pixel = () =>
    page
      .locator('.ambient')
      .evaluate((el) =>
        Array.from((el as HTMLCanvasElement).getContext('2d')!.getImageData(150, 200, 1, 1).data),
      )
  const original = await pixel()
  await page
    .getByLabel('Custom artwork')
    .setInputFiles({ name: 'custom.png', mimeType: 'image/png', buffer: await artwork(page, true) })
  await expect.poll(pixel).not.toEqual(original)
  await click(page, 'Restore original artwork')
  await expect.poll(pixel).toEqual(original)
  await page.getByLabel('Background mode').selectOption('Artwork Blur')
  await expect.poll(pixel).not.toEqual(original)
  await page.getByLabel('Background mode').selectOption('Solid Gradient')
  await expect(page.getByLabel('Primary color')).toBeVisible()
  await click(page, 'Change Song')
  await page.locator('input[accept^=audio]').setInputFiles(tone(30))
  await expect(page.getByRole('heading', { name: 'Violet Skies.wav' })).toBeVisible()
  await expect(page.getByLabel('Song artwork')).toHaveCount(0)
  await verify()
})
test('30-second source is bounded and physical gain reaches unity before it ends', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    const a: { nodes: GainNode[]; initial?: number; startedAt?: number } = { nodes: [] }
    const schedule = AudioParam.prototype.setValueAtTime
    AudioParam.prototype.setValueAtTime = function (value, time) {
      if (this === a.nodes[1]?.gain && a.initial === undefined) a.initial = value
      return schedule.call(this, value, time)
    }
    Object.assign(window, { audit: a })
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      Object.assign(a, { offset, duration, startedAt: when })
      start.call(this, when, offset, duration)
    }
    const make = AudioContext.prototype.createGain
    AudioContext.prototype.createGain = function () {
      const g = make.call(this)
      a.nodes.push(g)
      return g
    }
  })
  const verify = await monitor(page)
  await page.locator('input[accept^=audio]').setInputFiles(tagged(75, await artwork(page)))
  await click(page, 'Next segment')
  await click(page, 'Start Visualization')
  const read = () =>
    page.evaluate(() => {
      const a = (window as unknown as { audit: { offset: number; duration: number; nodes: GainNode[] } })
        .audit
      return [a.offset, a.duration, a.nodes[1].gain.value, a.nodes[0].gain.value]
    })
  // AudioParam.value may still report its default until the context renders.
  await page.waitForFunction(() => {
    const { audit } = window as unknown as { audit: { nodes: GainNode[]; startedAt: number } }
    return audit.nodes[1].context.currentTime - audit.startedAt >= 0.04
  }, undefined, { timeout: 3000 })
  const initial = await page.evaluate(() => (window as unknown as { audit: { initial: number } }).audit.initial)
  expect(initial).toBeCloseTo(0.12)
  const [start, length, gain, master] = await read()
  expect([start, length]).toEqual([30, 30])
  expect(gain).toBeLessThan(0.6)
  expect(master).toBeCloseTo(0.72)
  await expect(page.locator('.visual canvas')).toHaveAttribute('data-remaining', '0', { timeout: 30000 })
  await expect.poll(async () => (await read())[2]).toBeCloseTo(1, 3)
  await page.waitForTimeout(710)
  await shot(page, 'release')
  await expect(button(page, 'Pause')).toBeVisible()
  await expect(button(page, 'Replay')).toBeVisible()
  await verify()
})
