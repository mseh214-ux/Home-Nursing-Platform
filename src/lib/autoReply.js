import { requestAutoReply } from './reviews'

/* The answer is written a minute after the review is posted, so it does not
   land in the same breath as the visitor's tap. If they close the page before
   the minute is up, the next visit finishes the job. */
const KEY = 'medcare-pending-reply'
const DELAY = 60 * 1000

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(saved) ? saved.filter((row) => row && row.id && row.at) : []
  } catch (e) {
    return []
  }
}

function write(rows) {
  try {
    localStorage.setItem(KEY, JSON.stringify(rows))
  } catch (e) {
    /* storage blocked, the reply is only late, never lost */
  }
}

function forget(id) {
  write(read().filter((row) => row.id !== id))
}

export function queueAutoReply(id) {
  if (!id) return

  const rows = read().filter((row) => row.id !== id)
  rows.push({ id, at: Date.now() + DELAY })
  write(rows)

  window.setTimeout(() => {
    requestAutoReply(id).finally(() => forget(id))
  }, DELAY)
}

/* anything queued on an earlier visit that is already due */
export function runDueAutoReplies() {
  const now = Date.now()

  read().forEach((row) => {
    if (row.at > now) {
      window.setTimeout(() => {
        requestAutoReply(row.id).finally(() => forget(row.id))
      }, row.at - now)
      return
    }

    requestAutoReply(row.id).finally(() => forget(row.id))
  })
}
