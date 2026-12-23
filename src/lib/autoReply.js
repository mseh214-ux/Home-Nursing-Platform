import { requestAutoReply } from './reviews'
import { supabase } from './supabase.js'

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

/* A review left on a page that was closed before its minute never got an
   answer. Any visit to the site finishes those, so no review sits without the
   management's reply even when nobody opens the admin panel. The endpoint
   skips anything that already has a reply or a draft, so repeating is safe. */
const SWEEP_KEY = 'medcare-late-reply-sweep'

export async function sweepLateReplies() {
  if (!supabase) return

  try {
    const last = Number(localStorage.getItem(SWEEP_KEY) || 0)
    if (Date.now() - last < 5 * 60 * 1000) return
    localStorage.setItem(SWEEP_KEY, String(Date.now()))
  } catch (e) {
    /* storage blocked, sweeping every load is still harmless */
  }

  const cutoff = new Date(Date.now() - 60 * 1000).toISOString()

  const { data, error } = await supabase
    .from('reviews')
    .select('id, created_at, admin_reply, admin_reply_draft')
    .is('admin_reply', null)
    .lt('created_at', cutoff)
    .order('created_at', { ascending: true })
    .limit(3)

  if (error || !data) return

  for (const row of data) {
    if (!row.admin_reply_draft) requestAutoReply(row.id)
  }
}
