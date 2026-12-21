import { useEffect, useRef, useState } from 'react'
import { Pencil, Trash2, X } from 'lucide-react'
import TicketForm from './TicketForm'
import { getTicket, deleteTicket, saveTicket } from './api'

export function Badge({ value }) {
  return <span className={'badge ' + value.split(' ')[0]}>{value}</span>
}

export default function TicketDialog({ id, close, complete }) {
  const dialog = useRef(null)
  const alert = useRef(null)
  const dirty = useRef(false)
  const [ticket, setTicket] = useState(null)
  const [mode, setMode] = useState(id ? 'details' : 'create')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (error) alert.current?.focus()
  }, [error])

  useEffect(() => {
    const controller = new AbortController()
    const element = dialog.current
    element.showModal()
    if (id) getTicket(id, controller.signal).then(setTicket).catch(err => {
      if (!controller.signal.aborted) setError(err.message)
    })
    return () => {
      controller.abort()
      element.close()
    }
  }, [id])

  async function submit(fields) {
    setBusy(true)
    setError('')
    try {
      if (mode === 'delete') await deleteTicket(id)
      else await saveTicket(id, fields)
      complete({ delete: 'Ticket deleted.', create: 'Ticket created.', edit: 'Changes saved.' }[mode])
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  function leaveForm(action) {
    if (busy) return
    if (dirty.current && !window.confirm('Discard your unsaved changes?')) return
    dirty.current = false
    setError('')
    action()
  }

  function cancel() {
    leaveForm(id ? () => setMode('details') : close)
  }

  function dismiss() {
    leaveForm(close)
  }

  function formChanged(changed) {
    dirty.current = changed
    setError('')
  }
  return <dialog ref={dialog} aria-labelledby="heading" onCancel={event => {
    event.preventDefault()
    dismiss()
  }}>
    <div className="row">
      <h2 id="heading">{{ details: 'Ticket details', create: 'New ticket', edit: 'Edit ticket', delete: 'Delete ticket?' }[mode]}</h2>
      <button aria-label="Close" className="icon" onClick={dismiss} disabled={busy}><X /></button>
    </div>
    {error && <p ref={alert} role="alert" tabIndex={-1}>{error}</p>}
    {mode === 'details' && (ticket ? <>
      <h3>{ticket.title}</h3>
      <p className="description">{ticket.description}</p>
      <dl>
        <dt>Status</dt><dd><Badge value={ticket.status} /></dd>
        <dt>Priority</dt><dd><Badge value={ticket.priority} /></dd>
        <dt>Assignee</dt><dd>{ticket.assignee || 'Unassigned'}</dd>
        <dt>Created</dt><dd>{new Date(ticket.createdAt).toLocaleString()}</dd>
        <dt>Updated</dt><dd>{new Date(ticket.updatedAt).toLocaleString()}</dd>
      </dl>
      <footer>
        <button className="danger" onClick={() => setMode('delete')}><Trash2 />Delete</button>
        <button className="primary" onClick={() => setMode('edit')}><Pencil />Edit ticket</button>
      </footer>
    </> : !error && <p role="status">Loading ticket…</p>)}
    {mode === 'delete' && <>
      <p>“{ticket.title}” will be permanently removed. This cannot be undone.</p>
      <footer>
        <button disabled={busy} onClick={cancel}>Cancel</button>
        <button className="destructive" disabled={busy} onClick={() => submit()}>{busy ? 'Deleting…' : 'Delete ticket'}</button>
      </footer>
    </>}
    {(mode === 'create' || mode === 'edit') &&
      <TicketForm ticket={ticket} busy={busy} cancel={cancel} onSave={submit}
        onChange={formChanged} onError={setError} />}
  </dialog>
}
