import test from 'node:test'
import assert from 'node:assert/strict'
import { audienceFor } from '../api/_fcm.js'
import { notificationAudience } from '../api/notify.js'

const admin = { token: 'admin', staff: true }
const author = { token: 'author', review_id: 'review-one' }
const other = { token: 'other', review_id: 'review-two' }
const booking = { token: 'booking', code: 'MCDEMO1' }
const complaint = { token: 'complaint', code: 'SPDEMO1' }
const guest = { token: 'guest' }
const tokens = [admin, guest, author, other, booking, complaint]
const resolve = (body) => audienceFor(tokens, notificationAudience(body))

test('a review reply goes only to the writer', () => {
  assert.deepEqual(resolve({ url:'/reviews', review_id:'review-one' }), [author])
  assert.deepEqual(resolve({ url:'/reviews', review_id:'unsubscribed-review' }), [])
})

test('all customer booking status updates target that booking and no staff device', () => {
  for (const title of ['طلبك وصلنا', 'تم تأكيد الموعد', 'الممرض في الطريق', 'الخدمة خلصت', 'الطلب اتلغى']) {
    assert.deepEqual(resolve({ title, url:'/track?code=MCDEMO1', code:'mcdemo1' }), [booking])
  }
  assert.deepEqual(resolve({ url:'/track?code=UNREGISTERED', code:'UNREGISTERED' }), [])
})

test('a complaint reply targets only its own complaint code', () => {
  assert.deepEqual(resolve({ url:'/support?code=SPDEMO1', code:'SPDEMO1' }), [complaint])
  assert.deepEqual(resolve({ url:'/support?code=OTHER', code:'OTHER' }), [])
})

test('new booking, new complaint, system error and test alerts retain the staff route', () => {
  for (const url of ['/admin','/admin/complaints','/admin/monitoring','/admin/settings']) {
    assert.deepEqual(resolve({ url }), [admin])
  }
})

test('broadcasts retain their existing audience without treating the link as a customer reply', () => {
  assert.deepEqual(resolve({ url:'/' }), [admin])
  assert.deepEqual(resolve({ url:'/support', audience:'broadcast' }), [admin])
})

test('disabled new-review alerts and malformed customer deliveries reach nobody', () => {
  for (const payload of [
    { url:'/admin/reviews' }, { url:'/track' }, { url:'/support' },
    { url:'/reviews' }, { url:'/admin', code:'MCDEMO1' },
    { url:'/track', code:'MCDEMO1', review_id:'review-one' },
  ]) assert.deepEqual(resolve(payload), [])
})

test('a guest device with no booking code never receives staff alerts', () => {
  for (const url of ['/admin', '/admin/complaints', '/admin/monitoring', '/admin/settings', '/']) {
    const reached = resolve({ url })
    assert.deepEqual(reached, [admin])
    assert.ok(!reached.some((row) => row.token === 'guest'))
  }
  assert.deepEqual(resolve({ url:'/support', audience:'broadcast' }), [admin])
})
