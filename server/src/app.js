import express from 'express'
import cors from 'cors'
import routes from './routes.js'
import { errors } from './errors.js'

const app = express()
app.disable('x-powered-by')
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
app.use(express.json({ limit: '24kb' }))
app.use('/api', routes)
app.use((req, res) => res.status(404).json({ error: 'Route not found.' }))
app.use(errors)
export default app
