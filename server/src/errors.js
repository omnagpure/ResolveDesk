export class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function errors(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (error instanceof RequestError) return res.status(error.status).json({ error: error.message })
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large.' })
  if (error.name === 'ValidationError' || (error.status >= 400 && error.status < 500)) {
    return res.status(400).json({ error: 'Invalid request. Check the ticket fields and JSON format.' })
  }
  res.status(500).json({ error: 'An unexpected server error occurred.' })
}
