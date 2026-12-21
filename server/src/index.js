import app from './app.js'
import { connect } from './db.js'
import mongoose from 'mongoose'

const port = Number(process.env.PORT || 4000)
try {
  await connect()
  app.listen(port, '127.0.0.1', () => console.log('ResolveDesk API listening on port ' + port))
    .on('error', async () => {
      console.error('Unable to listen. Check PORT.')
      await mongoose.disconnect()
      process.exitCode = 1
    })
} catch {
  console.error('MongoDB connection failed. Check MONGODB_URI and database availability.')
  process.exitCode = 1
}
