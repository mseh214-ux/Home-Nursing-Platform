import { supabase } from './supabase.js'

export async function listReviews() {
  if (!supabase) return []

  const { data, error } = await supabase
    .from('reviews')
    .select('id, name, rating, comment, created_at, user_id, admin_reply, admin_reply_at')
    .order('created_at', { ascending: false })
    .limit(60)

  if (error) throw error
  return data || []
}

export async function createReview({ name, rating, comment }) {
  if (!supabase) throw new Error('supabase is not configured')

  const { data, error } = await supabase.rpc('create_review', {
    p_name: name,
    p_rating: rating,
    p_comment: comment,
  })

  if (error) throw error
  return data
}

export async function updateReview(id, { rating, comment }) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase
    .from('reviews')
    .update({ rating, comment })
    .eq('id', id)

  if (error) throw error
}

export async function listAllReviews() {
  if (!supabase) return []

  const { data, error } = await supabase
    .from('reviews')
    .select('id, name, rating, comment, approved, created_at, admin_reply, admin_reply_at, admin_reply_draft, admin_reply_draft_at')
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) throw error
  return data || []
}

export async function setReviewApproved(id, approved) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase
    .from('reviews')
    .update({ approved })
    .eq('id', id)

  if (error) throw error
}

/* the management's answer to a review, shown under it on the site; an empty
   text removes it again */
export async function setReviewReply(id, reply) {
  if (!supabase) throw new Error('supabase is not configured')

  const text = String(reply || '').trim().slice(0, 600)

  const { error } = await supabase
    .from('reviews')
    .update({
      admin_reply: text || null,
      admin_reply_at: text ? new Date().toISOString() : null,
    })
    .eq('id', id)

  if (error) throw error
}

/* the site writes a formal answer itself; four and five star reviews go out
   straight away, the rest wait here as a draft */
export async function requestAutoReply(reviewId, mode) {
  if (!reviewId) return null

  try {
    const response = await fetch('/api/review-reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mode ? { reviewId, mode } : { reviewId }),
    })

    if (!response.ok) return null
    return await response.json()
  } catch (error) {
    return null
  }
}

/* publishing a draft answers the review and clears the draft in one go */
export async function publishReviewDraft(id, text) {
  if (!supabase) throw new Error('supabase is not configured')

  const clean = String(text || '').trim().slice(0, 600)
  if (!clean) throw new Error('empty reply')

  const { error } = await supabase
    .from('reviews')
    .update({
      admin_reply: clean,
      admin_reply_at: new Date().toISOString(),
      admin_reply_draft: null,
      admin_reply_draft_at: null,
    })
    .eq('id', id)

  if (error) throw error
}

/* a reply the admin asked the site to write but has not published yet */
export async function saveReviewDraft(id, text) {
  if (!supabase) throw new Error('supabase is not configured')

  const clean = String(text || '').trim().slice(0, 600)
  if (!clean) throw new Error('empty reply')

  const { error } = await supabase
    .from('reviews')
    .update({ admin_reply_draft: clean, admin_reply_draft_at: new Date().toISOString() })
    .eq('id', id)

  if (error) throw error
}

export async function clearReviewDraft(id) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase
    .from('reviews')
    .update({ admin_reply_draft: null, admin_reply_draft_at: null })
    .eq('id', id)

  if (error) throw error
}

export async function deleteReview(id) {
  if (!supabase) throw new Error('supabase is not configured')

  /* الحذف بيوديه سلة المحذوفات، ومنها يترجع أو يتمسح نهائي */
  const { error } = await supabase.rpc('admin_trash', { p_kind: 'review', p_id: id })
  if (error) throw error
}

/* the day a review was written, the way it is shown under it on the site */
export function reviewDate(iso, ar) {
  try {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return ''
    const options = { day: 'numeric', month: 'long' }
    if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric'
    return date.toLocaleDateString(ar ? 'ar-EG' : 'en-GB', options)
  } catch (e) {
    return ''
  }
}
