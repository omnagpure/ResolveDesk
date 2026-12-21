import { Router } from 'express'
import * as tickets from './controllers.js'
import { validateId } from './validation.js'
import { ready } from './db.js'
import { RequestError } from './errors.js'

const router = Router()
router.get('/health', tickets.health)
router.use((req, res, next) => {
  if (!ready()) throw new RequestError(503, 'Database unavailable. Try again shortly.')
  next()
})
router.param('id', validateId)
router.get('/stats', tickets.stats)
router.route('/tickets').get(tickets.list).post(tickets.create)
router.route('/tickets/:id').get(tickets.read).patch(tickets.update).delete(tickets.remove)
export default router
