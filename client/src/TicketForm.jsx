import { defaults, limits, priorities, statuses } from '../../shared/ticket.mjs'

export function Options({ values }) {
  return values.map(value => <option key={value}>{value}</option>)
}

export default function TicketForm({ ticket, onSave, cancel, busy, onChange, onError }) {
  const initial = ticket || { ...defaults, title: '', description: '', assignee: '' }

  function changed(event) {
    const values = new FormData(event.currentTarget)
    onChange(Array.from(values).some(([key, value]) => value !== initial[key]))
  }

  function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    for (const key of Object.keys(fields)) fields[key] = fields[key].trim()
    for (const [key, { minLength, maxLength }] of Object.entries(limits)) {
      if (fields[key].length < minLength || fields[key].length > maxLength) {
        return onError(`Enter ${minLength}–${maxLength} characters for the ${key}.`)
      }
    }
    onSave(fields)
  }
  return <form onSubmit={submit} onChange={changed} onInvalid={() => onError('')}>
    <label>Title
      <input required {...limits.title} name="title" defaultValue={initial.title} disabled={busy}
        placeholder="Summarize the incident" />
    </label>
    <label>Description
      <textarea required rows={5} {...limits.description} name="description"
        defaultValue={initial.description} disabled={busy} placeholder="What happened and who is affected?" />
    </label>
    <div className="pair">
      <label>Priority<select name="priority" defaultValue={initial.priority} disabled={busy}>
        <Options values={priorities} />
      </select></label>
      <label>Status<select name="status" defaultValue={initial.status} disabled={busy}>
        <Options values={statuses} />
      </select></label>
    </div>
    <label>Assignee (optional)
      <input name="assignee" {...limits.assignee} defaultValue={initial.assignee} disabled={busy} placeholder="Team member’s name" />
    </label>
    <footer>
      <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
      <button className="primary" disabled={busy}>{busy ? 'Saving…' : ticket ? 'Save changes' : 'Create ticket'}</button>
    </footer>
  </form>
}
