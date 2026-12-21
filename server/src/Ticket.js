import mongoose from 'mongoose'

import { defaults, limits, priorities, statuses } from '../../shared/ticket.mjs'

const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, ...limits.title },
  description: { type: String, required: true, trim: true, ...limits.description },
  assignee: { type: String, trim: true, default: '', ...limits.assignee },
  priority: { type: String, enum: priorities, default: defaults.priority, required: true },
  status: { type: String, enum: statuses, default: defaults.status, required: true }
}, { timestamps: true, versionKey: false, strict: 'throw' })

// Match the full newest-first sort, including ties within a millisecond.
schema.index({ createdAt: -1, _id: -1 })
schema.index({ status: 1, createdAt: -1, _id: -1 })
schema.index({ priority: 1, createdAt: -1, _id: -1 })

export default mongoose.model('Ticket', schema)
