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
