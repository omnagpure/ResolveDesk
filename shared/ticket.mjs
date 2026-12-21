// Keep this module dependency-free so both React and Node can import it.
export const limits = Object.freeze({
  title: Object.freeze({ minLength: 3, maxLength: 120 }),
  description: Object.freeze({ minLength: 10, maxLength: 2000 }),
  assignee: Object.freeze({ minLength: 0, maxLength: 100 })
})

export const priorities = Object.freeze(['Low', 'Medium', 'High', 'Critical'])
export const statusLabels = Object.freeze({
  open: 'Open',
  inProgress: 'In Progress',
  resolved: 'Resolved'
})
export const statuses = Object.freeze(Object.values(statusLabels))
export const defaults = Object.freeze({ priority: 'Medium', status: statusLabels.open })
