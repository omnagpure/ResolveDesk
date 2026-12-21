async function request(path, options) {
  let response
  try {
    response = await fetch('/api/' + path, options)
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Cannot reach ResolveDesk. Check your connection and try again.')
  }
  if (response.status === 204) return
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) {
    throw new Error(body?.error || 'Cannot reach the API. Check that the server is running.')
  }
  return body
}

export async function dashboard(filters, signal) {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value))
  const [tickets, stats] = await Promise.all([
    request('tickets?' + params, { signal }), request('stats', { signal })
  ])
  return { tickets, stats }
}

export const getTicket = (id, signal) => request('tickets/' + id, { signal })
export const deleteTicket = id => request('tickets/' + id, { method: 'DELETE' })
export const saveTicket = (id, fields) => request(id ? 'tickets/' + id : 'tickets', {
  method: id ? 'PATCH' : 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(fields)
})
