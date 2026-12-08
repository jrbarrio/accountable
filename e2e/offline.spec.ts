import { expect, keyboardDrag, test } from './fixtures'

test('saving carries on when the browser says it is offline (R4, R5)', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(page.locator('article').first()).toBeVisible()
  // What the browser announces when Wi-Fi goes off. The server on this computer still answers.
  await page.evaluate(() => window.dispatchEvent(new Event('offline')))

  const card = page.locator('article', { hasText: 'Booking journey redesign' })
  await keyboardDrag(page, card, ['ArrowRight'])

  await card.getByRole('link').click()
  await page.getByLabel('What happened?').fill('Logged with no internet')
  await page.getByRole('button', { name: 'Log call' }).click()
  const timeline = page.getByRole('region', { name: 'Timeline' })
  await expect(timeline).toContainText('Logged with no internet')

  await page.reload()
  await expect(timeline).toContainText('Logged with no internet')
  await expect(timeline).toContainText('Moved from New to Qualified')
})

test('every section works with the internet blocked, in the brand fonts (R5)', async ({ page, context }) => {
  const outside: string[] = []
  await context.route('**/*', (route) => {
    const url = route.request().url()
    if (['localhost', '127.0.0.1'].includes(new URL(url).hostname)) return route.continue()
    outside.push(url)
    return route.abort()
  })
  const sections = page.getByRole('navigation', { name: 'Sections' })

  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Recent activity' })).toBeVisible()
  const sentenceFont = await page.getByRole('heading', { level: 1 }).evaluate((h) => getComputedStyle(h).fontFamily)
  expect(sentenceFont).toContain('Instrument Serif')

  for (const [section, sign] of [
    ['Organizations', '12 organizations'],
    ['Contacts', '35 contacts'],
    ['Deals', '45 deals'],
    ['Pipeline', 'Where the open value sits'],
  ]) {
    await sections.getByRole('link', { name: section }).click()
    await expect(page.getByText(sign)).toBeVisible()
  }

  const fonts = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, ''))
  })
  for (const family of ['Instrument Sans Variable', 'Instrument Serif', 'JetBrains Mono Variable']) {
    expect(fonts).toContain(family)
  }
  expect(outside).toEqual([])
})
