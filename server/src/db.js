import mongoose from 'mongoose'

export function connect(uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/resolvedesk') {
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
}

export function ready() {
  return mongoose.connection.readyState === 1
}
