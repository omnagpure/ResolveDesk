import { useState } from 'react'

export const statuses = ['Open', 'In Progress', 'Resolved']
export const priorities = ['Low', 'Medium', 'High', 'Critical']

export function Options({ values }) {
  return values.map(value => <option key={value}>{value}</option>)
}

export default function TicketForm({ ticket, onSave, cancel, busy }) {
  const [validation, setValidation] = useState('')
  function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    for (const key of Object.keys(fields)) fields[key] = fields[key].trim()
    if (fields.title.length < 3) return setValidation('Enter at least 3 characters for the title.')
    if (fields.description.length < 10) return setValidation('Enter at least 10 characters for the description.')
    setValidation('')
    onSave(fields)
  }
  return <form onSubmit={submit}>
    <label>Title
      <input required minLength={3} maxLength={120} name="title" defaultValue={ticket?.title}
        placeholder="Summarize the incident" />
    </label>
    <label>Description
      <textarea required rows={5} minLength={10} maxLength={2000} name="description"
        defaultValue={ticket?.description} placeholder="What happened and who is affected?" />
    </label>
    <div className="pair">
      <label>Priority<select name="priority" defaultValue={ticket?.priority || 'Medium'}>
        <Options values={priorities} />
      </select></label>
      <label>Status<select name="status" defaultValue={ticket?.status || 'Open'}>
        <Options values={statuses} />
      </select></label>
    </div>
    <label>Assignee (optional)
      <input name="assignee" maxLength={100} defaultValue={ticket?.assignee} placeholder="Team member’s name" />
    </label>
    {validation && <p role="alert">{validation}</p>}
    <footer>
      <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
      <button className="primary" disabled={busy}>{busy ? 'Saving…' : ticket ? 'Save changes' : 'Create ticket'}</button>
    </footer>
  </form>
}
