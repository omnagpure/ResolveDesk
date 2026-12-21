import mongoose from 'mongoose'
import { limits, priorities, statuses } from '../../shared/ticket.mjs'
import { RequestError } from './errors.js'

const options = { priority: priorities, status: statuses }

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
    } else if (Object.hasOwn(limits, key)) {
      const { minLength: min, maxLength: max } = limits[key]
      if (value.trim().length < min || value.trim().length > max) {
        invalid('Expected ' + min + '–' + max + ' characters for ' + key + '.')
      }
    } else {
      if (/^[a-zA-Z_][a-zA-Z0-9_]{0,49}$/.test(key)) invalid('Unknown ticket field: ' + key + '.')
      invalid('Unknown ticket field.')
    }
    fields[key] = value.trim()
  }
  return fields
}

export function ticketFilter(query) {
  const filter = {}
  for (const [key, value] of Object.entries(query)) {
    if (typeof value !== 'string') invalid('Use one value per filter.')
    if (key === 'search') {
      const search = value.trim()
      if (search.length > 100) invalid('Search is limited to 100 characters.')
      if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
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
