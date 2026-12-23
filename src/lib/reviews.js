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
    .select('id, name, rating, comment, approved, created_at, admin_reply, admin_reply_at')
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

export async function deleteReview(id) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase.from('reviews').delete().eq('id', id)
  if (error) throw error
}
