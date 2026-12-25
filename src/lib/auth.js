import { supabase } from './supabase.js'

/* Thin wrappers around Supabase auth so the pages never talk to the client
   directly, and so a missing configuration fails in one predictable place. */

export const authReady = () => Boolean(supabase)

export async function currentSession() {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session || null
}

export function onAuthChange(handler) {
  if (!supabase) return () => {}
  const { data } = supabase.auth.onAuthStateChange((_event, session) => handler(session))
  return () => data.subscription.unsubscribe()
}

export async function signUpAccount({ name, phone, governorate, email, password }) {
  if (!supabase) throw new Error('auth-not-configured')
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: name, phone, governorate },
      emailRedirectTo: `${window.location.origin}/`,
    },
  })
  if (error) throw error
  return data
}

/* the six digit code from the confirmation email confirms the account and
   signs the person in, without leaving the site */
export async function verifySignupCode(email, token) {
  if (!supabase) throw new Error('auth-not-configured')
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: 'signup',
  })
  if (error) throw error
  return data
}

export async function signInAccount(email, password) {
  if (!supabase) throw new Error('auth-not-configured')
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

/* the account is not usable until the confirmation link is opened, so the same
   message can be sent again from the sign-in screen */
export async function resendConfirmation(email) {
  if (!supabase) throw new Error('auth-not-configured')
  const { error } = await supabase.auth.resend({ type: 'signup', email })
  if (error) throw error
}

export async function signOutAccount() {
  if (!supabase) return
  await supabase.auth.signOut()
}

/* نتيجة فحص الصلاحية بتتحفظ للتاب، عشان التنقل بين صفحات الإدارة ما يعيدش
   الفحص ويوري شاشة انتظار في كل مرة */
const ADMIN_KEY = 'medcare-admin-flag'

export function cachedAdminFlag(userId) {
  if (!userId) return null
  try {
    const raw = sessionStorage.getItem(ADMIN_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data || data.id !== userId) return null
    return Boolean(data.ok)
  } catch (e) {
    return null
  }
}

export function rememberAdminFlag(userId, ok) {
  if (!userId) return
  try {
    sessionStorage.setItem(ADMIN_KEY, JSON.stringify({ id: userId, ok: Boolean(ok) }))
  } catch (e) {
    /* private mode: the check just runs again */
  }
}

/* true only for the accounts listed in the admins table, so the site can keep
   the admin entrance out of sight for everyone else */
export async function isAdminAccount() {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('is_admin')
  if (error) return false
  return Boolean(data)
}

export function accountName(user) {
  if (!user) return ''
  const meta = user.user_metadata || {}
  return meta.full_name || meta.name || ''
}

export function accountPhone(user) {
  if (!user) return ''
  const meta = user.user_metadata || {}
  return meta.phone || ''
}

/* the raw Supabase errors are English and technical, so each one the user can
   actually hit gets a sentence they can act on */
export function authErrorText(error, ar) {
  const code = String((error && (error.code || error.message)) || '').toLowerCase()
  if (code.includes('auth-not-configured')) {
    return ar ? 'تسجيل الدخول مش متظبط حاليًا.' : 'Sign-in is not configured right now.'
  }
  if (code.includes('invalid_credentials') || code.includes('invalid login')) {
    return ar ? 'الإيميل أو كلمة السر غلط.' : 'Wrong email or password.'
  }
  if (code.includes('otp') || code.includes('token has expired') || code.includes('invalid token')) {
    return ar
      ? 'الكود غلط أو انتهت صلاحيته. اتأكد من الأرقام، أو ابعت كود جديد.'
      : 'That code is wrong or has expired. Check the digits, or send a new code.'
  }
  if (code.includes('email_not_confirmed') || code.includes('email not confirmed')) {
    return ar
      ? 'الإيميل ده لسه مش متفعل. اكتب كود التفعيل اللي بعتناه على الإيميل، أو ابعت كود جديد.'
      : 'This email is not activated yet. Type the code we emailed you, or send a new code.'
  }
  if (code.includes('already registered') || code.includes('user_already_exists')) {
    return ar ? 'الإيميل ده مسجل عندنا بالفعل. جرب تدخل.' : 'This email is already registered. Try signing in.'
  }
  if (code.includes('weak_password') || code.includes('password should be')) {
    return ar ? 'كلمة السر ضعيفة، خليها 8 حروف على الأقل.' : 'That password is too weak. Use at least 8 characters.'
  }
  if (code.includes('email_address_invalid') || code.includes('invalid email')) {
    return ar ? 'الإيميل مش صحيح.' : 'That email does not look right.'
  }
  if (code.includes('over_email_send_rate_limit') || code.includes('rate limit')) {
    return ar ? 'جربت كتير في وقت قصير. استنى دقيقة وجرب تاني.' : 'Too many tries in a short time. Wait a minute and try again.'
  }
  return ar ? 'حصلت مشكلة، جرب تاني.' : 'Something went wrong. Try again.'
}

/* Deleting the account removes the auth user and, by cascade, the profile and
   the medical file. It runs as a database function because a browser session
   can never touch auth.users directly. */
export async function deleteAccount() {
  if (!supabase) throw new Error('auth-not-configured')
  const { error } = await supabase.rpc('delete_my_account')
  if (error) throw error
  await supabase.auth.signOut()
}

/* «نسيت كلمة السر»: Supabase بيبعت لينك، واللينك بيرجع على /reset-password
   وجواه التوكن اللي بيفتح جلسة استرجاع */
export async function requestPasswordReset(email) {
  if (!supabase) throw new Error('auth-not-configured')
  const redirectTo = `${window.location.origin}/reset-password`
  const { error } = await supabase.auth.resetPasswordForEmail(String(email).trim(), { redirectTo })
  if (error) throw error
}

export async function setNewPassword(password) {
  if (!supabase) throw new Error('auth-not-configured')
  const { data, error } = await supabase.auth.updateUser({ password })
  if (error) throw error
  return data
}

export async function recoverySession() {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data?.session || null
}
