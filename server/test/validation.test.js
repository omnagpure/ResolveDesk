import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import app from '../src/app.js'
import Ticket from '../src/Ticket.js'
import { ticketFilter, ticketInput } from '../src/validation.js'

const valid = { title: '  VPN down  ', description: 'Unable to connect' }

test('schema trims title and applies defaults before a write', async () => {
  const ticket = new Ticket(valid)
  await ticket.validate()
  assert.equal(ticket.title, 'VPN down')
  assert.equal(ticket.status, 'Open')
  assert.equal(ticket.priority, 'Medium')
  assert.equal(ticket.assignee, '')
  ticket.status = 'Closed'
  await assert.rejects(ticket.validate(), { name: 'ValidationError' })
})

test('schema and API agree at the trimmed boundaries in the ticket contract', async () => {
  for (const [field, min, max] of [['title', 3, 120], ['description', 10, 2000], ['assignee', 0, 100]]) {
    for (const size of [min, max]) {
      const value = 'x'.repeat(size)
      const input = { ...valid, [field]: '  ' + value + '  ' }
      const ticket = new Ticket(input)
      await ticket.validate()
      assert.equal(ticket[field], value)
      assert.equal(ticketInput(input)[field], value)
    }
    for (const size of [min - 1, max + 1].filter(n => n >= 0)) {
      const input = { ...valid, [field]: '  ' + 'x'.repeat(size) + '  ' }
      await assert.rejects(new Ticket(input).validate(), error => Boolean(error.errors?.[field]))
      assert.throws(() => ticketInput(input), { status: 400 })
    }
  }
})

test('direct model writes reject unknown properties and invalid priority', async () => {
  assert.throws(() => new Ticket({ ...valid, extra: 'oops' }), { name: 'StrictModeError' })
  await assert.rejects(new Ticket({ ...valid, priority: 'P1' }).validate(), { name: 'ValidationError' })
})

test('create and partial update enforce allowed fields and trimmed lengths', () => {
  assert.equal(ticketInput(valid).title, 'VPN down')
  assert.deepEqual(ticketInput({ assignee: '   ' }, true), { assignee: '' })
  for (const body of [null, [], {}, { title: '   ab' }, { title: 'a'.repeat(121) },
    { description: 'short' }, { description: 'x'.repeat(2001) }, { priority: 'Urgent' },
    { status: 'Closed' }, { title: 123 }, { assignee: 'a'.repeat(101) },
    { createdAt: 'today' }, { $set: {} }, { constructor: 'oops' }]) {
    assert.throws(() => ticketInput(body, true), { status: 400 })
  }
  assert.throws(() => ticketInput({ status: 'Open' }), { status: 400 })
})

test('creation requires a nonblank title and description', () => {
  for (const body of [{ title: valid.title }, { description: valid.description },
    { ...valid, title: '' }, { ...valid, description: '   ' }]) {
    assert.throws(() => ticketInput(body), { status: 400 })
  }
})

test('unknown field errors identify short field names without echoing arbitrary text', () => {
  assert.throws(() => ticketInput({ assignee2: 'Sam' }, true),
    { status: 400, message: 'Unknown ticket field: assignee2.' })
  assert.throws(() => ticketInput({ ['x'.repeat(1000)]: 'Sam' }, true),
    { status: 400, message: 'Unknown ticket field.' })
})

test('search trims before applying the limit and treats punctuation literally', () => {
  assert.deepEqual(ticketFilter({ search: ' '.repeat(101) }), {})
  const term = 'x'.repeat(100)
  assert.ok(ticketFilter({ search: ' ' + term + ' ' }).$or[0].title.test(term))
  for (const search of ['\\', '$', '(', ')', '[', ']', '|', '{2}', '.', '*', '+', '?', '^', '/']) {
    const pattern = ticketFilter({ search }).$or[0].title
    assert.ok(pattern.test('before' + search + 'after'), search)
    assert.equal(pattern.test('ordinary text'), false, search)
  }
})

test('search is literal, case insensitive and bounded', () => {
  const pattern = ticketFilter({ search: '[VPN].*' }).$or[0].title
  assert.ok(pattern.test('a [vpn].* alert'))
  assert.equal(pattern.test('VPN'), false)
  for (const query of [{ search: 'a'.repeat(101) }, { search: ['x'] }, { status: 'closed' },
    { priority: 'Severe' }, { 'status[$ne]': 'Open' }]) {
    assert.throws(() => ticketFilter(query), { status: 400 })
  }
})

test('disconnected health and ticket requests return JSON without stack traces', async () => {
  const result = await request(app).get('/api/health').expect(503)
  assert.equal(result.body.database, 'disconnected')
  const response = await request(app).get('/api/tickets').expect(503)
  assert.deepEqual(Object.keys(response.body), ['error'])
})

test('malformed and oversized JSON are rejected before hitting MongoDB', async () => {
  await request(app).post('/api/tickets').type('json').send('{').expect(400)
  await request(app).post('/api/tickets').send({ title: 'a'.repeat(25000) }).expect(413)
})
