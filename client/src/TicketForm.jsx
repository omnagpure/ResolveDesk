import { useState } from 'react'

import { defaults, limits, priorities, statuses } from '../../shared/ticket.mjs'

export function Options({ values }) {
  return values.map(value => <option key={value}>{value}</option>)
}

export default function TicketForm({ ticket, onSave, cancel, busy }) {
  const [validation, setValidation] = useState('')
  function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    for (const key of Object.keys(fields)) fields[key] = fields[key].trim()
    for (const [key, { minLength, maxLength }] of Object.entries(limits)) {
      if (fields[key].length < minLength || fields[key].length > maxLength) {
        return setValidation(`Enter ${minLength}–${maxLength} characters for the ${key}.`)
      }
    }
    setValidation('')
    onSave(fields)
  }
  return <form onSubmit={submit}>
    <label>Title
      <input required {...limits.title} name="title" defaultValue={ticket?.title}
        placeholder="Summarize the incident" />
    </label>
    <label>Description
      <textarea required rows={5} {...limits.description} name="description"
        defaultValue={ticket?.description} placeholder="What happened and who is affected?" />
    </label>
    <div className="pair">
      <label>Priority<select name="priority" defaultValue={ticket?.priority || defaults.priority}>
        <Options values={priorities} />
      </select></label>
      <label>Status<select name="status" defaultValue={ticket?.status || defaults.status}>
        <Options values={statuses} />
      </select></label>
    </div>
    <label>Assignee (optional)
      <input name="assignee" {...limits.assignee} defaultValue={ticket?.assignee} placeholder="Team member’s name" />
    </label>
    {validation && <p role="alert">{validation}</p>}
    <footer>
      <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
      <button className="primary" disabled={busy}>{busy ? 'Saving…' : ticket ? 'Save changes' : 'Create ticket'}</button>
    </footer>
  </form>
}
