const uncertainCreate = 'Could not confirm creation. The ticket may have been saved. Refresh the list before creating it again.'

async function request(path, options) {
  let response
  try {
    response = await fetch('/api/' + path, options)
  } catch (error) {
    if (error.name === 'AbortError') throw error
    if (options?.method === 'POST') throw new Error(uncertainCreate)
    throw new Error('Cannot reach ResolveDesk. Check your connection and try again.')
  }
  if (response.status === 204) return
  const body = await response.json().catch(() => null)
  if (response.status === 404 && options?.method === 'PATCH') {
    throw new Error('This ticket no longer exists. Copy your edits before closing the dialog.')
  }
  if (options?.method === 'POST' && (!body || response.status >= 500)) {
    throw new Error(uncertainCreate)
  }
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
