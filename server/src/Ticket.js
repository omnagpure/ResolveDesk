import mongoose from 'mongoose'

export const priorities = ['Low', 'Medium', 'High', 'Critical']
export const statuses = ['Open', 'In Progress', 'Resolved']

const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
  assignee: { type: String, trim: true, maxlength: 100, default: '' },
  priority: { type: String, enum: priorities, default: 'Medium', required: true },
  status: { type: String, enum: statuses, default: 'Open', required: true }
}, { timestamps: true, versionKey: false })

export default mongoose.model('Ticket', schema)
