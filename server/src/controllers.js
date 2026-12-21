import Ticket from './Ticket.js'
import { statusLabels } from '../../shared/ticket.mjs'
import { ticketInput, ticketFilter } from './validation.js'
import { RequestError } from './errors.js'
import { ready } from './db.js'

function found(ticket) {
  if (!ticket) throw new RequestError(404, 'Ticket not found.')
  return ticket
}

export function health(req, res) {
  const online = ready()
  res.status(online ? 200 : 503).json(online
    ? { status: 'ok', database: 'connected' }
    : { status: 'unavailable', database: 'disconnected', error: 'Database unavailable.' })
}

export async function list(req, res) {
  res.json(await Ticket.find(ticketFilter(req.query)).sort({ createdAt: -1, _id: -1 }).lean())
}

export async function read(req, res) {
  res.json(found(await Ticket.findById(req.params.id).lean()))
}

export async function create(req, res) {
  res.status(201).json(await Ticket.create(ticketInput(req.body)))
}

export async function update(req, res) {
  const fields = ticketInput(req.body, true)
  const ticket = await Ticket.findByIdAndUpdate(req.params.id, { $set: fields },
    { new: true, runValidators: true })
  res.json(found(ticket))
}

export async function remove(req, res) {
  found(await Ticket.findByIdAndDelete(req.params.id))
  res.sendStatus(204)
}

export async function stats(req, res) {
  const groups = await Ticket.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
  const counts = Object.fromEntries(groups.map(group => [group._id, group.count]))
  const total = groups.reduce((sum, group) => sum + group.count, 0)
  const stats = { total }
  for (const [key, label] of Object.entries(statusLabels)) stats[key] = counts[label] ?? 0
  res.json(stats)
}
