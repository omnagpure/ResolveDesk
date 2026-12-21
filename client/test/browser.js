import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import app from '../../server/src/app.js'
import { connect } from '../../server/src/db.js'

const db = 'resolvedesk_ui_' + randomUUID().replaceAll('-', '')
const uri = 'mongodb://127.0.0.1:27017/' + db
const mongo = await connect(uri)
let api, web, browser
async function startApi() {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server))
    server.on('error', reject)
  })
}

try {
  api = await startApi()
  const target = 'http://127.0.0.1:' + api.address().port
  web = await preview({ preview: { host: '127.0.0.1', proxy: { '/api': target } } })
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 } })
  page.setDefaultTimeout(10000)
  const button = name => page.getByRole('button', { name, exact: true })
  const text = value => page.getByText(value, { exact: true }).first()
  const field = name => page.locator('dialog [name="' + name + '"]')
  const screenshot = async name => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.screenshot({ path: 'screenshots/' + name + '.png', fullPage: true })
  }
  await page.goto(web.resolvedUrls.local[0])
  await text('No incidents yet').waitFor()
  await screenshot('empty')
  await page.setViewportSize({ width: 320, height: 640 })
  await screenshot('empty-small')
  await page.setViewportSize({ width: 1366, height: 850 })
  const samples = [
    ['Lobby printer offline', 'Printer queue stalled after a paper jam.', 'Low', 'Resolved', 'Riley K.'],
    ['Shared drive access', 'Finance team cannot open the shared folder.', 'Medium', 'Open', ''],
    ['VPN connection drops', 'Remote users disconnect every ten minutes.', 'High', 'In Progress', 'Alex R.'],
    ['Checkout service unavailable', 'Payment requests are timing out across all regions.', 'Critical', 'Open', 'Sam P.']
  ]
  for (const [title, description, priority, status, assignee] of samples) {
    await button('New ticket').click()
    await field('title').fill(title)
    await field('description').fill(description)
    await field('priority').selectOption(priority)
    await field('status').selectOption(status)
    await field('assignee').fill(assignee)
    await button('Create ticket').click()
    await text(title).waitFor()
  }
  await page.reload()
  await text(samples[3][0]).waitFor()
  assert.equal(await page.locator('.total strong').innerText(), '4')
  await screenshot('dashboard')
  await page.setViewportSize({ width: 320, height: 640 })
  await screenshot('queue-small')
  assert.ok(await page.locator('.ticket').evaluateAll(rows => rows.every(row => row.scrollWidth <= row.clientWidth)))
  await page.setViewportSize({ width: 390, height: 844 })
  await screenshot('mobile')
  await page.getByLabel('Status filter').selectOption('In Progress')
  await page.getByLabel('Priority filter').selectOption('High')
  await page.getByRole('searchbox').fill('ten minutes')
  await text(samples[2][0]).waitFor()
  assert.equal(await page.locator('.ticket').count(), 1)
  assert.equal(await page.locator('.total strong').innerText(), '4')
  await button('Clear filters').click()
  await text(samples[0][0]).waitFor()
  const original = page.waitForResponse(res => res.request().method() === 'GET' && res.url().includes('/api/tickets/'))
  await text(samples[2][0]).click()
  const before = await (await original).json()
  await button('Edit ticket').waitFor()
  await screenshot('details')
  await button('Edit ticket').click()
  await field('title').fill('VPN restored')
  const updatedDescription = 'Remote connections are stable again.'
  await field('description').fill(updatedDescription)
  await field('status').selectOption('Resolved')

  // Only interrupt the first save. The retry must reach the real API.
  await page.route('**/api/tickets/*', route => route.abort('failed'), { times: 1 })
  await button('Save changes').click()
  const alert = page.getByRole('alert')
  await alert.waitFor()
  assert.match(await alert.innerText(), /Cannot reach ResolveDesk/)
  await page.locator('[role="alert"]:focus').waitFor()
  assert.ok(await button('Save changes').isEnabled())
  assert.equal(await field('title').inputValue(), 'VPN restored')
  assert.equal(await field('description').inputValue(), updatedDescription)
  assert.equal(await field('status').inputValue(), 'Resolved')

  async function confirmDiscard(action, discard) {
    const confirmation = page.waitForEvent('dialog')
    const pendingAction = action()
    const prompt = await confirmation
    const message = prompt.message()
    if (discard) await prompt.accept()
    else await prompt.dismiss()
    await pendingAction
    assert.match(message, /Discard your unsaved changes/)
  }
  await confirmDiscard(() => page.keyboard.press('Escape'), false)
  await confirmDiscard(() => button('Cancel').click(), false)
  await confirmDiscard(() => button('Close').click(), false)
  assert.equal(await field('title').inputValue(), 'VPN restored')
  await field('title').fill('   ')
  await button('Save changes').click()
  await text('Enter 3–120 characters for the title.').waitFor()
  assert.equal(await alert.count(), 1)
  await field('title').fill('VPN restored')
  const retry = page.waitForResponse(res => res.request().method() === 'PATCH')
  await button('Save changes').click()
  const after = await (await retry).json()
  assert.equal(after._id, before._id)
  assert.ok(Date.parse(after.updatedAt) > Date.parse(before.updatedAt))
  await text('Changes saved.').waitFor()
  await text('VPN restored').waitFor()
  assert.equal(await page.locator('.resolved strong').innerText(), '2')
  await text('VPN restored').click()
  assert.equal(await page.locator('dialog .description').innerText(), updatedDescription)
  await button('Edit ticket').click()
  await field('assignee').fill('Casey')
  await page.route('**/api/tickets/*', route => route.fulfill({
    status: 404, json: { error: 'Ticket not found.' }
  }), { times: 1 })
  await button('Save changes').click()
  await alert.waitFor()
  assert.match(await alert.innerText(), /no longer exists/)
  assert.equal(await field('assignee').inputValue(), 'Casey')
  await confirmDiscard(() => button('Cancel').click(), true)
  await button('Delete').click()
  await button('Cancel').click()
  await button('Delete').click()
  await button('Delete ticket').click()
  await text('Ticket deleted.').waitFor()
  await text(samples[0][0]).waitFor()
  assert.equal(await page.locator('.ticket').count(), 3)

  await button('New ticket').click()
  await field('title').fill('Draft ticket')
  await field('description').fill('A draft that will be discarded.')
  await page.route('**/api/tickets', route => route.abort('failed'), { times: 1 })
  await button('Create ticket').click()
  await alert.waitFor()
  assert.match(await alert.innerText(), /may have been saved/)
  await confirmDiscard(() => button('Cancel').click(), true)
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.ticket').count(), 3)
  console.log('Browser checks passed')
} finally {
  await browser?.close()
  web?.httpServer.close()
  api?.close()
  if (mongo.connection.name === db) await mongo.connection.dropDatabase()
  await mongo.disconnect()
}
