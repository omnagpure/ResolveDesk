import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { Activity, ChevronRight, CircleCheck, CircleDashed, CircleDot, Inbox, Plus,
  RefreshCw, Search, Ticket, Tickets, X } from 'lucide-react'
import { dashboard } from './api'
import { Options } from './TicketForm'
import { priorities, statuses } from '../../shared/ticket.mjs'
import TicketDialog, { Badge } from './TicketDialog'
import './styles.css'

const metrics = [
  ['total', 'Total tickets', Tickets],
  ['open', 'Open', CircleDot],
  ['inProgress', 'In progress', CircleDashed],
  ['resolved', 'Resolved', CircleCheck]
]
const initialFilters = { search: '', status: '', priority: '' }
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function TicketList({ tickets, select }) {
  return <div>
    <div className="grid columns" aria-hidden="true">
      <span>Incident</span><span>Status</span><span>Priority</span><span>Assignee</span><span>Created</span>
    </div>
    {tickets.map(ticket => <button key={ticket._id} className="grid ticket" onClick={() => select(ticket._id)}>
      <span className="summary">
        <strong>{ticket.title}</strong>
        <small>{ticket.description}</small>
      </span>
      <Badge value={ticket.status} />
      <Badge value={ticket.priority} />
      <span className="person">
        {ticket.assignee && <span className="avatar" aria-hidden="true">
          {ticket.assignee.split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('')}
        </span>}
        <span>{ticket.assignee || 'Unassigned'}</span>
      </span>
      <time dateTime={ticket.createdAt}>{date.format(new Date(ticket.createdAt))}</time>
      <ChevronRight />
    </button>)}
  </div>
}

function Dashboard() {
  const [filters, setFilters] = useState(initialFilters)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  const [selected, setSelected] = useState(null)
  const filtered = Object.values(filters).some(Boolean)
  const refresh = () => setRevision(value => value + 1)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const timer = setTimeout(async () => {
      try {
        const result = await dashboard(filters, controller.signal)
        if (!controller.signal.aborted) setData(result)
      } catch (err) {
        if (!controller.signal.aborted) {
          setData(null)
          setError(err.message)
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, filters.search ? 250 : 0)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [filters, revision])

  function change(event) {
    setFilters({ ...filters, [event.target.name]: event.target.value })
  }

  function complete(message) {
    setNotice(message)
    setSelected(null)
    refresh()
  }

  return <>
    <header><div className="wrap row">
      <div className="brand"><span><Activity /></span>ResolveDesk</div>
      <button className="refresh" onClick={refresh} disabled={loading}><RefreshCw />Refresh</button>
    </div></header>
    <main className="wrap">
      <div className="row intro">
        <h1>Incident dashboard</h1>
        <button className="primary" onClick={() => setSelected('')}><Plus />New ticket</button>
      </div>
      <section className="metrics" aria-label="All tickets">
        {metrics.map(([key, name, Icon]) => <article key={key} className={key}>
          <div>{name}<strong>{data?.stats[key] ?? '—'}</strong></div><span><Icon /></span>
        </article>)}
      </section>
      {notice && <div className="notice row" role="status">{notice}
        <button aria-label="Dismiss" className="icon" onClick={() => setNotice('')}><X /></button>
      </div>}
      <section className="panel" aria-label="Tickets">
        <div className="row panel-title">
          <h2>Tickets {data && !loading && <small>{data.tickets.length}</small>}</h2>
          {filtered && <button className="link" onClick={() => setFilters(initialFilters)}>Clear filters</button>}
        </div>
        <div className="filters">
          <div className="search"><Search />
            <input type="search" name="search" maxLength={100} aria-label="Search title or description"
              placeholder="Search title or description" value={filters.search} onChange={change} />
          </div>
          <select aria-label="Status filter" value={filters.status} name="status" onChange={change}>
            <option value="">All statuses</option><Options values={statuses} />
          </select>
          <select aria-label="Priority filter" value={filters.priority} name="priority" onChange={change}>
            <option value="">All priorities</option><Options values={priorities} />
          </select>
        </div>
        {loading ? <div className="empty" role="status">Loading tickets…</div>
          : error ? <div className="empty"><p role="alert">{error}</p><button onClick={refresh}>Try again</button></div>
          : data.tickets.length ? <TicketList tickets={data.tickets} select={setSelected} />
          : <div className="empty" role="status">
            <div className="empty-art" aria-hidden="true">{filtered ? <Search /> : <Inbox />}</div>
            <h3>{filtered ? 'No matching tickets' : 'No incidents yet'}</h3>
            <p>{filtered ? 'Try a different search or clear the filters.' : 'Create your first ticket to track an incident here.'}</p>
            {!filtered && <button className="primary" onClick={() => setSelected('')}><Ticket />Create first ticket</button>}
          </div>}
      </section>
    </main>
    {selected !== null && <TicketDialog id={selected} close={() => setSelected(null)} complete={complete} />}
  </>
}

createRoot(document.getElementById('root')).render(<Dashboard />)
