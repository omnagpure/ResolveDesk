import mongoose from 'mongoose'
import { priorities, statuses } from './Ticket.js'
import { RequestError } from './errors.js'

const options = { priority: priorities, status: statuses }
const lengths = { title: [3, 120], description: [10, 2000], assignee: [0, 100] }

function invalid(message) {
  throw new RequestError(400, message)
}

export function validateId(req, res, next, id) {
  if (!mongoose.isObjectIdOrHexString(id)) invalid('Invalid ticket ID.')
  next()
}

function checkOption(key, value) {
  if (!options[key].includes(value)) invalid('Invalid ' + key + '.')
}

export function ticketInput(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length) {
    invalid('Provide ticket fields.')
  }
  if (!partial && (!Object.hasOwn(body, 'title') || !Object.hasOwn(body, 'description'))) {
    invalid('Title and description are required.')
  }
  const fields = {}
  for (const [key, value] of Object.entries(body)) {
    if (typeof value !== 'string') invalid('Ticket fields must be strings.')
    if (Object.hasOwn(options, key)) {
      checkOption(key, value)
    } else if (Object.hasOwn(lengths, key)) {
      const [min, max] = lengths[key]
      if (value.trim().length < min || value.trim().length > max) {
        invalid('Expected ' + min + '–' + max + ' characters for ' + key + '.')
      }
    } else invalid('Unknown ticket field.')
    fields[key] = value.trim()
  }
  return fields
}

export function ticketFilter(query) {
  const filter = {}
  for (const [key, value] of Object.entries(query)) {
    if (typeof value !== 'string') invalid('Use one value per filter.')
    if (key === 'search') {
      if (value.length > 100) invalid('Search is limited to 100 characters.')
      const escaped = value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      if (escaped) {
        const pattern = new RegExp(escaped, 'i')
        filter.$or = [{ title: pattern }, { description: pattern }]
      }
    } else if (Object.hasOwn(options, key)) {
      checkOption(key, value)
      filter[key] = value
    } else invalid('Unknown filter.')
  }
  return filter
}
