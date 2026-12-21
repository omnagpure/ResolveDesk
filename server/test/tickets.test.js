import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import request from 'supertest'
import { connect } from '../src/db.js'
import app from '../src/app.js'
import Ticket from '../src/Ticket.js'

// Only use a fresh database on a local test server. Never read MONGODB_URI.
const database = 'resolvedesk_test_' + randomUUID().replaceAll('-', '')
const uri = 'mongodb://127.0.0.1:27017/' + database
const api = request(app)
const payload = { title: ' VPN offline ', description: 'Remote staff cannot connect [vpn].' }

test('MongoDB ticket lifecycle', async t => {
  await connect(uri)
  t.after(async () => {
    try {
      if (mongoose.connection.name === database) await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  })
  await api.get('/api/health').expect(200)
  await api.get('/api/stats').expect(200, { total: 0, open: 0, inProgress: 0, resolved: 0 })

  await t.test('reject invalid input and distinguish invalid IDs from missing records', async () => {
    for (const bad of [{}, { ...payload, title: 'a' }, { ...payload, priority: 'P1' },
      { ...payload, assignee: [] }, { ...payload, updatedAt: 'yesterday' }]) {
      await api.post('/api/tickets').send(bad).expect(400)
    }
    for (const method of ['get', 'patch', 'delete']) {
      await api[method]('/api/tickets/bad').send({ status: 'Open' }).expect(400)
      await api[method]('/api/tickets/0123456789abcdef01234567').send({ status: 'Open' }).expect(404)
    }
    await api.get('/api/tickets?status=Closed').expect(400)
    await api.get('/api/tickets?priority=P1').expect(400)
    await api.get('/api/tickets').query({ search: 'a'.repeat(101) }).expect(400)
  })

  const { body: first } = await api.post('/api/tickets').send(payload).expect(201)
  const path = '/api/tickets/' + first._id
  await t.test('reject the entire PATCH when a protected key accompanies an allowed change', async () => {
    const forbidden = [
      { _id: '0123456789abcdef01234567' }, { createdAt: 'yesterday' }, { updatedAt: 'today' },
      { __v: '2' }, { constructor: 'x' }, JSON.parse('{"__proto__":"x"}'),
      { $set: { title: 'Changed' } }, { $unset: { description: 1 } }, { $inc: { __v: 1 } }
    ]
    for (const fields of forbidden) {
      // Send raw JSON so the HTTP client cannot discard an own __proto__ key.
      const body = JSON.stringify({ status: 'Resolved', ...fields })
      await api.patch(path).type('json').send(body).expect(400)
      await api.get(path).expect(200, first)
    }
  })
  await t.test('HTTP search trims whitespace and matches literal punctuation in MongoDB', async () => {
    const list = '/api/tickets'
    await api.get(list).query({ search: ' '.repeat(99) + '[VPN]. ' }).expect(200, [first])
    await api.get(list).query({ search: '   ' }).expect(200, [first])
    await api.get(list).query({ search: '.*' }).expect(200, [])
    await api.get(list + '?status=Open&status=Resolved').expect(400)
    await api.get(list + '?status%5B%24ne%5D=Open').expect(400)
  })
  await t.test('MongoDB has indexes for newest-first lists and both filters', async () => {
    await Ticket.init()
    const indexes = await Ticket.listIndexes()
    for (const prefix of [{}, { status: 1 }, { priority: 1 }]) {
      const expected = { ...prefix, createdAt: -1, _id: -1 }
      assert.ok(indexes.some(index => JSON.stringify(index.key) === JSON.stringify(expected)))
    }
  })
  await t.test('Mongoose update validation rejects invalid priority without modifying the record', async () => {
    await assert.rejects(Ticket.findByIdAndUpdate(first._id, { priority: 'P1' },
      { runValidators: true }).exec(), { name: 'ValidationError' })
    await api.get(path).expect(200, first)
  })
  await t.test('trim, apply defaults and persist after reconnecting', async () => {
    assert.equal(first.title, 'VPN offline')
    assert.equal(first.priority, 'Medium')
    assert.equal(first.status, 'Open')
    assert.ok(first.createdAt && first.updatedAt)
    await mongoose.disconnect()
    await connect(uri)
    await api.get(path).expect(200, first)
  })

  await t.test('patch selected fields and validate updates', async () => {
    await api.patch(path).send({}).expect(400)
    await api.patch(path).send({ status: 'Fixed' }).expect(400)
    const result = await api.patch(path).send({ status: 'In Progress', assignee: ' Casey ' }).expect(200)
    assert.equal(result.body.assignee, 'Casey')
    assert.equal(result.body.description, first.description)
    assert.equal(result.body.status, 'In Progress')
  })

  const { body: second } = await api.post('/api/tickets').send({
    title: 'Printer jam', description: 'Paper feed is blocked', priority: 'High', status: 'Resolved'
  }).expect(201)
  await t.test('sort newest first and combine filters without changing totals', async () => {
    const all = await api.get('/api/tickets').expect(200)
    assert.deepEqual(all.body.map(ticket => ticket._id), [second._id, first._id])
    const match = await api.get('/api/tickets').query({
      search: '[VPN].', priority: 'Medium', status: 'In Progress'
    }).expect(200)
    assert.deepEqual(match.body.map(ticket => ticket._id), [first._id])
    await api.get('/api/tickets?search=print').expect(200, [second])
    await api.get('/api/tickets?search=.*').expect(200, [])
    await api.get('/api/stats').expect(200, { total: 2, open: 0, inProgress: 1, resolved: 1 })
  })
  await t.test('delete and refresh totals', async () => {
    await api.delete(path).expect(204)
    await api.get(path).expect(404)
    await api.get('/api/stats').expect(200, { total: 1, open: 0, inProgress: 0, resolved: 1 })
  })
})
