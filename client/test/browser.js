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
  await text(samples[2][0]).click()
  await button('Edit ticket').waitFor()
  await screenshot('details')
  await button('Edit ticket').click()
  await field('title').fill('VPN restored')
  await field('status').selectOption('Resolved')
  await button('Save changes').click()
  await text('VPN restored').waitFor()
  assert.equal(await page.locator('.resolved strong').innerText(), '2')
  await text('VPN restored').click()
  await button('Delete').click()
  await button('Cancel').click()
  await button('Delete').click()
  await button('Delete ticket').click()
  await text('Ticket deleted.').waitFor()
  await text(samples[0][0]).waitFor()
  assert.equal(await page.locator('.ticket').count(), 3)
  console.log('Browser checks passed')
} finally {
  await browser?.close()
  web?.httpServer.close()
  api?.close()
  if (mongo.connection.name === db) await mongo.connection.dropDatabase()
  await mongo.disconnect()
}
