import { supabase } from './supabase.js'

/* Reviews written on this device. The bell uses them to tell the visitor when
   the management has answered one of them, whether they were signed in or not. */
const MINE_KEY = 'medcare-my-reviews'
const SEEN_KEY = 'medcare-review-reply-seen'

export function rememberReview(id) {
  if (!id) return
  try {
    const list = myReviewIds().filter((item) => item !== id)
    list.unshift(id)
    localStorage.setItem(MINE_KEY, JSON.stringify(list.slice(0, 20)))
  } catch (e) {
    /* storage blocked, the bell just will not show it */
  }
}

export function forgetReview(id) {
  if (!id) return
  try {
    const list = myReviewIds().filter((item) => item !== id)
    localStorage.setItem(MINE_KEY, JSON.stringify(list))
  } catch (e) {
    /* storage blocked */
  }
}

export function myReviewIds() {
  try {
    const saved = JSON.parse(localStorage.getItem(MINE_KEY) || '[]')
    return Array.isArray(saved) ? saved.filter((item) => typeof item === 'string') : []
  } catch (e) {
    return []
  }
}

export function replySeen() {
  try {
    const saved = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}')
    return saved && typeof saved === 'object' ? saved : {}
  } catch (e) {
    return {}
  }
}

export function markReplySeen(id, at) {
  try {
    const next = { ...replySeen(), [id]: at || new Date().toISOString() }
    localStorage.setItem(SEEN_KEY, JSON.stringify(next))
  } catch (e) {
    /* storage blocked */
  }
}

/* the answers the management wrote on this device's own reviews */
export async function listMyReplies() {
  if (!supabase) return []

  const ids = myReviewIds()
  if (!ids.length) return []

  const { data, error } = await supabase
    .from('reviews')
    .select('id, rating, admin_reply, admin_reply_at')
    .in('id', ids)

  if (error) return []

  return (data || [])
    .filter((row) => row.admin_reply && row.admin_reply_at)
    .sort((a, b) => String(b.admin_reply_at).localeCompare(String(a.admin_reply_at)))
}
