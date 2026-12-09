import { supabase } from './supabase.js'

/* Support tickets: one row per message, tied to the account that sent it.
   Row level security keeps each account to its own tickets. */

export async function createTicket({ userId, name, phone, subject, body }) {
  if (!supabase || !userId) throw new Error('auth-not-configured')
  const { error } = await supabase.from('support_tickets').insert({
    user_id: userId,
    name: name || null,
    phone: phone || null,
    subject: subject || null,
    body: body || null,
  })
  if (error) throw error
  return true
}

export async function myTickets(userId) {
  if (!supabase || !userId) return []
  const { data, error } = await supabase
    .from('support_tickets')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data || []
}
