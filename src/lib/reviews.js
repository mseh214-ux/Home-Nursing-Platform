import { supabase } from './supabase.js'

export async function listReviews() {
  if (!supabase) return []

  const { data, error } = await supabase
    .from('reviews')
    .select('id, name, rating, comment, created_at, user_id')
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
    .select('id, name, rating, comment, approved, created_at')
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

export async function deleteReview(id) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase.from('reviews').delete().eq('id', id)
  if (error) throw error
}
